// t401u: the brand's highlight colour read from three pages (home, a collection, a product page), not from the first saturated CSS
// colour. Ridge's stored accent was #ff5e5e, the red of its "Holiday Sale" link, so the gift page highlighted words in sale red
// while the site itself reads olive. Steps:
//   1. screenshot each page below the announcement bar / navigation (top 130px cut), after closing pop-ups
//   2. collect the CSS colours of sale / promo / badge / announcement elements on each page (never an accent)
//   3. histogram the screenshots' saturated pixels in the browser (no image library in the Worker), merge near colours
//   4. the vision model picks the brand highlight from those exact swatches (or none); code checks the pick is one of them
// Result cached per prospect. The caller applies it only with the accuracy switch on, and keeps the previous accent for undo.
import { visionJson, toBase64 } from '../../vision.js';
import { dismissOverlays } from '../../overlays.js';

const CACHE = (id) => `design-lib:accent-read:${id}`;

export function pagesFor(t = {}) {
  const base = String(t.url || '').replace(/\/$/, '');
  const nav = Array.isArray(t.nav) ? t.nav : [];
  const coll = (nav.find((x) => /\/collections\//.test(String(x.href || '')) && !/sale|gift|new|bundle|clearance|outlet/i.test(`${x.label} ${x.href}`)) || nav.find((x) => /\/collections\//.test(String(x.href || ''))) || {}).href || (base ? base + '/collections/all' : '');
  const prods = (Array.isArray(t.products) ? t.products : []).filter((x) => x && x.url && !x.hidden);
  const prod = (prods.find((x) => x.bestseller) || prods[0] || {}).url || '';
  return [base, coll, prod].filter(Boolean).filter((u, i, a) => a.indexOf(u) === i).slice(0, 3);
}

// in-page: CSS colours of elements that are sale / promo / badge / announcement (excluded from accent candidates)
const PROMO_JS = `() => {
  const out = new Set();
  const re = /(sale|promo|badge|announcement|discount|banner-bar|marquee|countdown|urgency|ribbon)/i;
  for (const el of document.querySelectorAll('*')) {
    const cls = (el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className) || '';
    const txt = el.children.length === 0 ? (el.textContent || '').trim() : '';
    if (!(re.test(String(cls)) || re.test(el.id || '') || /^(sale|save|\\d+% off|on sale|limited|holiday sale)/i.test(txt))) continue;
    const cs = getComputedStyle(el);
    for (const c of [cs.color, cs.backgroundColor, cs.borderTopColor]) if (c && !/rgba\\(0, 0, 0, 0\\)|transparent/.test(c)) out.add(c);
  }
  return [...out].slice(0, 60);
}`;

// in-page histogram of saturated pixels for several screenshots (data URIs). Returns [{ hex, share, pages }]
const HIST_JS = `async (list) => {
  const bins = new Map();
  let total = 0;
  for (let pi = 0; pi < list.length; pi++) {
    const im = new Image(); await new Promise((res, rej) => { im.onload = res; im.onerror = rej; im.src = list[pi]; });
    const w = 240, h = Math.round(240 * im.naturalHeight / im.naturalWidth);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data;
    for (let q = 0; q < d.length; q += 4) {
      const r = d[q], g = d[q + 1], b = d[q + 2];
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 510, s = mx === mn ? 0 : (mx - mn) / (255 - Math.abs(mx + mn - 255));
      total++;
      if (s < 0.22 || l < 0.12 || l > 0.9) continue;
      const k = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      let e = bins.get(k); if (!e) { e = { n: 0, r: 0, g: 0, b: 0, pages: new Set() }; bins.set(k, e); }
      e.n++; e.r += r; e.g += g; e.b += b; e.pages.add(pi);
    }
  }
  const arr = [...bins.values()].map((e) => ({ r: e.r / e.n, g: e.g / e.n, b: e.b / e.n, n: e.n, pages: [...e.pages] })).sort((a, b) => b.n - a.n);
  const merged = [];
  for (const e of arr) {
    const m = merged.find((x) => Math.abs(x.r - e.r) + Math.abs(x.g - e.g) + Math.abs(x.b - e.b) < 60);
    if (m) { const n = m.n + e.n; m.r = (m.r * m.n + e.r * e.n) / n; m.g = (m.g * m.n + e.g * e.n) / n; m.b = (m.b * m.n + e.b * e.n) / n; m.n = n; m.pages = [...new Set([...m.pages, ...e.pages])]; }
    else merged.push({ ...e });
  }
  const hx = (v) => Math.round(v).toString(16).padStart(2, '0');
  return merged.sort((a, b) => b.n - a.n).slice(0, 10).map((m) => ({ hex: '#' + hx(m.r) + hx(m.g) + hx(m.b), share: +(m.n / total).toFixed(4), pages: m.pages }));
}`;

const toRgb = (h) => { const m = String(h || '').replace('#', '').match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i); return m ? [1, 2, 3].map((i) => parseInt(m[i], 16)) : null; };
const parseCss = (c) => { const m = String(c || '').match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/); return m ? [+m[1], +m[2], +m[3]] : toRgb(c); };
export const colourDist = (a, b) => { const x = Array.isArray(a) ? a : toRgb(a); const y = Array.isArray(b) ? b : toRgb(b); return x && y ? Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2]) : 999; };

// pure: drop promo-coloured swatches and tiny ones; exported for tests
export function candidateSwatches(hist, promoColours = [], { minShare = 0.004 } = {}) {
  const promo = (Array.isArray(promoColours) ? promoColours : []).map(parseCss).filter(Boolean);
  return (Array.isArray(hist) ? hist : (hist && Array.isArray(hist.colours) ? hist.colours : [])).filter((h) => h && h.share >= minShare && !promo.some((p) => colourDist(p, h.hex) < 70));
}

export async function readAccent(env, browser, p, { refresh = false } = {}) {
  const t = p.theme || {};
  const key = p.id ? CACHE(p.id) : null;
  if (key && !refresh) { const c = await env.KV.get(key, { type: 'json' }).catch(() => null); if (c) return { ...c, cached: true }; }
  const urls = pagesFor(t);
  if (!urls.length) return { accent: null, reason: 'no site url' };
  const page = await browser.newPage();
  const shots = []; const promo = new Set(); const seen = [];
  try {
    await page.setViewport({ width: 1280, height: 1100, deviceScaleFactor: 1 });
    for (const u of urls) {
      try {
        await page.goto(u, { waitUntil: 'domcontentloaded', timeout: 30000 });
        try { await page.waitForNetworkIdle({ idleTime: 600, timeout: 6000 }); } catch (e) { }
        try { await dismissOverlays(page); } catch (e) { }
        for (const c of await page.evaluate('(' + PROMO_JS + ')()').catch(() => [])) promo.add(c);
        const buf = await page.screenshot({ type: 'jpeg', quality: 70, clip: { x: 0, y: 130, width: 1280, height: 970 } });
        shots.push(toBase64(new Uint8Array(buf))); seen.push(u);
      } catch (e) { }
    }
    if (!shots.length) return { accent: null, reason: 'no page could be screenshotted', pages: urls };
    await page.goto('about:blank');
    const hist = await page.evaluate('(' + HIST_JS + ')', shots.map((b) => `data:image/jpeg;base64,${b}`)).catch(() => []);
    const swatches = candidateSwatches(hist, [...promo]);
    const current = (t.colors || {}).accent || null;
    const currentIsPromo = !!current && [...promo].some((c) => colourDist(parseCss(c), current) < 40);
    let pick = null, why = '', cost = 0;
    if (swatches.length) {
      const v = await visionJson(env, {
        label: 'accent-read', maxTokens: 400, timeoutMs: 25000,
        system: 'You pick a brand\'s highlight colour for its marketing (highlighted words, small accents). You see screenshots of the brand\'s own site (home, a collection, a product page) and a numbered list of colour swatches measured from them. Choose the swatch that is the brand\'s consistent identity / campaign colour. Never a colour that only belongs to one product\'s finish, a photo background, a sale badge or an announcement bar. If none fits, answer none. Reply JSON only: {"pick": swatch number or null, "why": "short reason"}.',
        content: [{ type: 'text', text: `Brand: ${p.brand_name || t.name || ''}. Current stored accent: ${current || 'none'}${currentIsPromo ? ' (also used by sale / promo elements)' : ''}.\nSwatches (share of saturated pixels, pages seen on, 0=home 1=collection 2=product):\n${swatches.map((s, i) => `${i + 1}. ${s.hex} share ${(s.share * 100).toFixed(1)}% pages ${s.pages.join(',')}`).join('\n')}` },
          ...shots.map((b) => ({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${b}` } }))],
        validate: (j) => j && ('pick' in j),
      });
      cost = v.cost || 0;
      const n = v.json && Number(v.json.pick);
      if (n >= 1 && n <= swatches.length) { pick = swatches[n - 1].hex; why = String(v.json.why || '').slice(0, 160); }
      else why = v.json ? `model chose none: ${String(v.json.why || '').slice(0, 120)}` : `vision failed: ${v.error || ''}`;
    } else why = 'no saturated brand colour on the pages (monochrome site)';
    const out = { accent: pick, previous: current, current_is_promo: currentIsPromo, why, pages: seen, swatches: swatches.slice(0, 6), promo: [...promo].slice(0, 8), cost, at: new Date().toISOString() };
    if (key) await env.KV.put(key, JSON.stringify(out), { expirationTtl: 86400 * 60 }).catch(() => { });
    return out;
  } finally { try { await page.close(); } catch (e) { } }
}

// decide whether the read replaces the stored accent: only when the stored one is a sale / promo colour or is not on the pages at all
// t57 v225: accent null on a monochrome site + a saturated stale accent -> the brand's own dark neutral (never a random green pill)
// t57 v260 (rule PAGE-COLOUR, the owner t604u): "no saturated colour on the pages" is NOT monochrome when the brand's own palette has a vivid
// colour (Taffy: primary / CTA #817DB7 lavender was missed and the accent became #111111). The vivid brand colour then becomes the accent.
export function vividBrandColour(colours = {}, bp = {}) {
  const ok = (c) => /^#[0-9a-f]{6}$/i.test(String(c || ''));
  for (const c of [bp.primary, bp.cta, colours.primary, bp.accent, colours.accent].filter(ok)) {
    const r = c.slice(1).match(/../g).map((x) => parseInt(x, 16)); const mx = Math.max(...r), mn = Math.min(...r);
    const l = (0.2126 * r[0] + 0.7152 * r[1] + 0.0722 * r[2]) / 255;
    if (mx && (mx - mn) / mx >= 0.25 && l > 0.12 && l < 0.85) return c.toUpperCase();
  }
  return null;
}
export function monochromeAccentFix(read, colours = {}, bp = null) {
  if (!read || read.accent || !/monochrome/i.test(String(read.why || read.reason || ''))) return null;
  const cur = String(colours.accent || '');
  if (bp) { const v = vividBrandColour(colours, bp); if (v) { if (cur.toUpperCase() === v) return null; const r = v.slice(1).match(/../g).map((x) => parseInt(x, 16)); const lum = (0.2126 * r[0] + 0.7152 * r[1] + 0.0722 * r[2]) / 255; return { accent: v, on_accent: lum > 0.55 ? '#111111' : '#ffffff', vivid: true }; } }
  const m = cur.match(/^#?([0-9a-f]{6})$/i); if (!m) return null;
  const rgb = m[1].match(/../g).map((x) => parseInt(x, 16)); const mx = Math.max(...rgb), mn = Math.min(...rgb);
  if (!mx || (mx - mn) / mx < 0.25) return null; // already neutral
  const cands = [colours.primary, colours.text, colours.ink, '#1a1a1a'].map((c) => String(c || '')).filter((c) => /^#[0-9a-f]{6}$/i.test(c));
  const neutral = cands.find((c) => { const r = c.slice(1).match(/../g).map((x) => parseInt(x, 16)); const a = Math.max(...r), b = Math.min(...r); return !a || (a - b) / a < 0.2; }) || '#1a1a1a';
  const r2 = neutral.slice(1).match(/../g).map((x) => parseInt(x, 16)); const lum = (0.2126 * r2[0] + 0.7152 * r2[1] + 0.0722 * r2[2]) / 255;
  return { accent: neutral, on_accent: lum > 0.55 ? '#111111' : '#ffffff' };
}
export function shouldReplaceAccent(read, colours = {}) {
  if (!read || !read.accent) return false;
  const cur = colours.accent;
  if (!cur) return true;
  if (colourDist(cur, read.accent) < 40) return false;
  if (read.current_is_promo) return true;
  const onPages = (read.swatches || []).some((s) => colourDist(s.hex, cur) < 60);
  return !onPages;
}
