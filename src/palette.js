// Palette + font picking, ported from scripts/brand_scrape.py (pick_palette, font_role).
import { parseColor, hex, lum, contrast, dist, sat, rgbToHls, hlsToRgb } from './util.js';

export function pickPalette(d) {
  const bgs = {};
  let bodyBg = null;
  for (const [bg, area, tag] of d.bgs || []) {
    const c = parseColor(bg); if (!c || c[3] < 0.9) continue;
    const k = hex(c); bgs[k] = (bgs[k] || 0) + area;
  }
  for (const [bg, , tag] of d.bgs || []) if (String(tag).startsWith('body')) bodyBg = parseColor(bg);
  const ranked = Object.entries(bgs).sort((a, b) => b[1] - a[1]);
  let bg = ranked.length ? parseColor(ranked[0][0]) : (bodyBg || [255, 255, 255, 1]);
  if (bodyBg && bodyBg[3] > 0.9) bg = (bgs[hex(bodyBg)] || 0) > 0.25 * (ranked.length ? ranked[0][1] : 1) ? bodyBg : bg;
  let text = parseColor(d.textColor) || [17, 17, 17, 1];
  if (contrast(text, bg) < 4.5) text = lum(bg) > 0.4 ? [17, 17, 17, 1] : [250, 250, 250, 1];
  const btn = {};
  for (const b of d.buttons || []) {
    for (const [key, w] of [['bg', 1.0], ['border', 0.35]]) {
      const c = parseColor(b[key]); if (!c || c[3] < 0.9) continue;
      if (key === 'border' && (b.bw === '0px' || !b.bw)) continue;
      if (dist(c, bg) < 30) continue;
      const k = hex(c); btn[k] = (btn[k] || 0) + b.area * w;
    }
  }
  const vcol = {};
  for (const [name, v] of Object.entries(d.vars || {})) {
    const c = parseColor(v); if (!c || c[3] < 0.9) continue;
    let w = 1;
    if (/button|btn|primary|accent|brand|highlight|sale|badge/i.test(name)) w = 4;
    if (/shadow|overlay|border|error|success|warning|focus|input|placeholder/i.test(name)) w = 0.2;
    const k = hex(c); vcol[k] = (vcol[k] || 0) + w;
  }
  const primC = Object.entries(btn).sort((a, b) => b[1] - a[1]).map(x => x[0]).filter(k => contrast(parseColor(k), bg) >= 2.2);
  let primary = primC.length ? parseColor(primC[0]) : text;
  const visible = new Set([...Object.keys(btn), ...Object.keys(bgs), ...(d.links || []).map(parseColor).filter(Boolean).map(hex)]);
  const pool = {};
  for (const [src, mult] of [[btn, 1e-3], [vcol, 30], [bgs, 2e-5]]) {
    for (let [k, w] of Object.entries(src)) {
      if (src === vcol && !visible.has(k)) w *= 0.02;
      const c = parseColor(k);
      if (sat(c) < 0.18) continue;
      if (Math.min(dist(c, primary), dist(c, bg), dist(c, text)) < 45) continue;
      pool[k] = (pool[k] || 0) + w * mult * (0.5 + sat(c));
    }
  }
  const tc = parseColor((d.meta || {}).themeColor || '');
  if (tc && sat(tc) > 0.18 && Math.min(dist(tc, primary), dist(tc, bg)) > 45) pool[hex(tc)] = (pool[hex(tc)] || 0) + 50;
  let accent = Object.keys(pool).length ? parseColor(Object.entries(pool).sort((a, b) => b[1] - a[1])[0][0]) : null;
  let surface = null;
  for (const [k] of ranked.slice(1)) { const c = parseColor(k); if (dist(c, bg) > 6 && dist(c, bg) < 120 && Math.abs(lum(c) - lum(bg)) < 0.35) { surface = c; break; } }
  if (!surface) { const f = lum(bg) > 0.5 ? -12 : 14; surface = bg.slice(0, 3).map(v => Math.max(0, Math.min(255, v + f))); }
  if (!accent) { const [h, l, s] = rgbToHls(primary[0] / 255, primary[1] / 255, primary[2] / 255); accent = hlsToRgb(h, Math.min(0.85, l + 0.45), s).map(v => Math.round(v * 255)); }
  const onPrimary = contrast([255, 255, 255], primary) >= contrast([17, 17, 17], primary) ? [255, 255, 255] : [17, 17, 17];
  const onAccent = contrast([255, 255, 255], accent) >= contrast([17, 17, 17], accent) ? [255, 255, 255] : [17, 17, 17];
  let radius = '0px';
  const rs = (d.buttons || []).map(b => b.radius).filter(Boolean);
  if (rs.length) {
    const cnt = {}; rs.forEach(r => cnt[r] = (cnt[r] || 0) + 1);
    radius = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0];
    const px = parseFloat(radius); if (!isNaN(px) && px > 40) radius = '999px';
    if (radius.includes(' ')) radius = radius.split(' ')[0];
  }
  return { background: hex(bg), surface: hex(surface), text: hex(text), primary: hex(primary), on_primary: hex(onPrimary), accent: hex(accent), accent_on_button: Object.keys(btn).some(k => dist(parseColor(k), accent) < 12), on_accent: hex(onAccent), button_radius: radius };
}

// Scrape stores background/surface/text; email/pop-up engines historically used bg/canvas/fg.
// Always expose both so any brand palette stays contrast-safe and on-brand.
export function normColors(c = {}) {
  const fg = c.fg || c.text || c.ink || '#1a1a1a';
  const bg = c.bg || c.background || '#ffffff';
  const canvas = c.canvas || c.surface || bg;
  return {
    ...c,
    fg, bg, canvas,
    text: c.text || fg,
    background: c.background || bg,
    surface: c.surface || canvas,
    primary: c.primary || fg,
    accent: c.accent || c.primary || fg,
    on_primary: c.on_primary || '#ffffff',
    on_accent: c.on_accent || fg,
  };
}


const GENERIC = new Set(['serif', 'sans-serif', 'system-ui', '-apple-system', 'blinkmacsystemfont', 'helvetica', 'arial', 'helvetica neue', 'segoe ui', 'ui-sans-serif', 'monospace', 'cursive', 'times new roman', 'georgia', 'apple color emoji', 'segoe ui emoji', 'segoe ui symbol', 'noto color emoji']);
const firstFamily = (stack) => { for (let f of String(stack || '').split(',')) { f = f.trim().replace(/^['"]|['"]$/g, ''); if (f && !GENERIC.has(f.toLowerCase())) return f; } return null; };
const isSerif = (stack) => /(^|,)\s*serif/.test(stack || '') && !String(stack || '').split(',').pop().includes('sans');
const SERIF_NAMES = /serif|caslon|garamond|times|baskerville|didot|bodoni|recoleta|canela|tiempos|playfair|lora|freight|ogg|editorial|chronicle|cooper|cormorant|domaine|gt super|reckless|lyon|signifier|portrait|span/i;
const SOFT_SERIF = /cooper|recoleta|windsor|souvenir|goudy|bookman/i;
async function googleHas(family) {
  for (const q of [':wght@400;700', '']) {
    try { const r = await fetch('https://fonts.googleapis.com/css2?family=' + encodeURIComponent(family).replace(/%20/g, '+') + q + '&display=swap'); if (r.ok) return true; } catch (e) { }
  }
  return false;
}
export async function fontRole(stack, role, faces = [], opts = {}) {
  const fam = firstFamily(stack);
  const clean = fam ? fam.replace(/[-_](regular|bold|medium|light|book|semibold|webfont|web).*$/i, '').trim() : null;
  const serif = isSerif(stack) || !!(fam && SERIF_NAMES.test(fam) && !/sans/i.test(fam));
  const usable = (Array.isArray(faces) ? faces : []).filter(x => x && x.url);
  const hasGoogle = opts.googleHas || googleHas;
  if (clean && await hasGoogle(clean)) return { source_family: fam, family: clean, google: true, match: 'exact', category: serif ? 'serif' : 'sans', faces: usable };
  // Prefer the brand's own font files (even paid/custom) over a stand-in. The stand-in is only used when there is no file URL.
  if (usable.length) return { source_family: fam, family: fam || clean, google: false, match: 'file', category: serif ? 'serif' : 'sans', faces: usable };
  let sub;
  if (serif && fam && SOFT_SERIF.test(fam)) sub = role === 'heading' ? 'Young Serif' : 'Source Serif 4';
  else if (/condensed|compressed|narrow/i.test(fam || '')) sub = role === 'heading' ? 'Barlow Condensed' : 'Barlow';
  else sub = role === 'heading' ? (serif ? 'Libre Caslon Text' : 'Hanken Grotesk') : (serif ? 'Source Serif 4' : 'Hanken Grotesk');
  return { source_family: fam, family: sub, google: true, match: 'substitute', category: serif ? 'serif' : 'sans', faces: [] };
}

export function fontFaces(f) {
  return (f && Array.isArray(f.faces) ? f.faces : []).filter(x => x && x.url);
}
export function usesBrandFile(f) { return fontFaces(f).length > 0; }
export function fontFamilyName(f) {
  if (!f) return '';
  if (typeof f === 'string') return f;
  if (usesBrandFile(f) || f.match === 'file') return f.source_family || f.detected || f.family || '';
  return f.family || f.source_family || '';
}
// v83: every face lists ALL its candidate files (x.urls, then x.url) in one src, so a dead relative URL falls through to the next file
// exactly like the brand's own site does (Curie's woff2 404s at the site root; its .ttf on the Shopify CDN loads).
const fmtOf = (u, raw) => { raw = String(raw || (String(u).match(/\.(woff2|woff|ttf|otf)(\?|$)/i) || [])[1] || '').toLowerCase(); return raw ? ` format("${/^(woff2|woff)$/.test(raw) ? raw : (raw === 'otf' || raw === 'opentype' ? 'opentype' : 'truetype')}")` : ''; };
export function fontFaceCss(alias, f) {
  return fontFaces(f).map(x => {
    const list = []; const seen = new Set();
    for (const c of [...(Array.isArray(x.urls) ? x.urls : []), { url: x.url, format: x.format }]) { const u = typeof c === 'string' ? c : c && c.url; if (!u || seen.has(u)) continue; seen.add(u); list.push({ url: u, format: typeof c === 'string' ? '' : c.format }); }
    // Prefer the file whose name matches this face's weight: Hiya lists FilsonProBook.woff first for its 700 face, so the
    // browser loaded Book for bold headings and headlines rendered thin (the owner t327u).
    const w = parseInt(String(x.weight), 10) || (/bold/i.test(String(x.weight)) ? 700 : 400);
    const score = (u) => { const f = String(u).toLowerCase(); const bold = /bold|black|heavy|extrabold/.test(f), book = /book|regular|light|thin/.test(f), med = /medium|semibold/.test(f);
      if (w >= 600) return bold ? 0 : med ? 1 : book ? 3 : 2;
      if (w >= 500) return med ? 0 : book ? 1 : 2;
      return book ? 0 : med ? 1 : bold ? 3 : 2; };
    list.sort((a, b) => score(a.url) - score(b.url));
    const src = list.map(c => `url("${String(c.url).replace(/"/g, '%22')}")${fmtOf(c.url, c.format)}`).join(',');
    const weight = /\s/.test(String(x.weight)) ? '100 900' : (/^normal$/i.test(String(x.weight)) ? 400 : /^bold$/i.test(String(x.weight)) ? 700 : (x.weight || 400));
    const style = x.style || 'normal';
    return `@font-face{font-family:'${String(alias).replace(/'/g, '')}';src:${src};font-weight:${weight};font-style:${style};font-display:block}`;
  }).join('');
}
// Repair faces saved by older scrapes: a font file resolved against the site root (https://shop.com/Font.woff2) is usually a relative URL from a
// theme stylesheet. For Shopify brands add the same file name on the shop's CDN files folder (taken from its own product images) in woff2/woff/ttf,
// and the theme assets folder when known. The browser tries each in order; nothing is fetched here.
export function repairFontFaces(fonts, t = {}) {
  if (!fonts || typeof fonts !== 'object') return fonts;
  const img = (t.products || []).map(p => String(p && p.image || '')).find(u => /cdn\.shopify\.com\/s\/files\/[\d/]+\/files\//.test(u));
  const filesBase = img ? img.match(/^(https:\/\/cdn\.shopify\.com\/s\/files\/[\d/]+\/files\/)/)[1] : '';
  let origin = ''; try { origin = new URL(t.url || '').origin; } catch (e) { }
  const fixFace = (x) => {
    if (!x || !x.url) return x;
    let u; try { u = new URL(x.url); } catch (e) { return x; }
    const rootFile = origin && u.origin === origin && /^\/[^/]+\.(woff2?|ttf|otf)$/i.test(u.pathname);
    if (!rootFile || !filesBase) return x;
    const stem = u.pathname.slice(1).replace(/\.(woff2?|ttf|otf)$/i, '');
    const urls = [...(x.urls || []), ...['woff2', 'woff', 'ttf'].map(ext => ({ url: filesBase + stem + '.' + ext, format: ext === 'ttf' ? 'truetype' : ext })), { url: x.url, format: x.format }];
    return { ...x, urls };
  };
  const out = { ...fonts };
  for (const k of ['heading', 'display', 'body', 'ui']) if (out[k] && Array.isArray(out[k].faces)) out[k] = { ...out[k], faces: out[k].faces.map(fixFace) };
  return out;
}
// t57 v229 (the owner t458u, Nguyen Coffee Supply): email body copy never uses a heavy display face. Nguyen's scrape stored the heading
// file (agrandir-tight, labelled "BebasNeue") as the BODY font too, so every paragraph rendered bold / chunky. A body font that is a
// known display / black face, or that has no regular (<= 500) weight, is swapped for a clean regular-weight Google sans (Inter; serif
// brands get Source Serif 4). Headings keep the brand's own display file.
export const HEAVY_DISPLAY_RE = /bebas|anton(?![a-z])|oswald|bowlby|shrikhand|cooper|archivo[-_ ]?black|alfa[-_ ]?slab|abril[-_ ]?fatface|league[-_ ]?gothic|knockout|druk|agrandir[-_ ]?(tight|grand|wide)|titan[-_ ]?one|lilita|luckiest|bungee|passion[-_ ]?one|fjalla|monoton|black[-_ ]?ops|(^|[^a-z])(black|heavy|ultra|extra[-_ ]?bold|fat|poster|compressed|condensed)([^a-z]|$)/i;
export function heavyBodyReason(b) {
  if (!b) return '';
  if (typeof b === 'string') return HEAVY_DISPLAY_RE.test(b) ? 'heavy display face (' + b + ')' : '';
  const faces = Array.isArray(b.faces) ? b.faces : [];
  const names = [b.family, b.source_family, b.detected, ...faces.flatMap((x) => [x && x.url, ...((x && x.urls) || []).map((u) => u && u.url)])].filter(Boolean).map((x) => String(x).split('?')[0]);
  const hit = names.find((x) => HEAVY_DISPLAY_RE.test(x.replace(/^.*\//, '')));
  if (hit) return 'heavy display face (' + hit.replace(/^.*\//, '').slice(0, 60) + ')';
  const ws = faces.map((x) => String((x && x.weight) || '')).filter(Boolean);
  if (ws.length && ws.every((w) => !/\s/.test(w.trim()) && parseInt(w, 10) >= 600)) return 'no regular weight (only ' + ws.join(', ') + ')';
  return '';
}
export function safeBodyFonts(fonts) {
  if (!fonts || typeof fonts !== 'object') return fonts;
  const key = fonts.body ? 'body' : (fonts.ui ? 'ui' : null);
  if (!key) return fonts;
  const b = fonts[key], why = heavyBodyReason(b);
  if (!why) return fonts;
  const serif = b && typeof b === 'object' && b.category === 'serif';
  const family = serif ? 'Source Serif 4' : 'Inter';
  const out = { ...fonts, body: { family, source_family: family, google: true, match: 'google', category: serif ? 'serif' : 'sans', faces: [], weight: '400', swapped_from: (b && (b.family || b)) || '', swap_reason: why } };
  if (fonts.ui) out.ui = out.body;
  out.body_stack = "'" + family + "'," + (serif ? "Georgia,'Times New Roman',serif" : 'system-ui,-apple-system,Helvetica,Arial,sans-serif');
  return out;
}
export function fontCssStack(alias, f, kind = 'sans') {
  const name = fontFamilyName(f);
  const q = name ? `'${String(name).replace(/'/g, '')}',` : '';
  const file = usesBrandFile(f) ? `'${String(alias).replace(/'/g, '')}',` : '';
  const cat = (f && f.category) || kind;
  const fb = cat === 'serif' ? "Georgia,'Times New Roman',serif" : 'system-ui,-apple-system,Helvetica,Arial,sans-serif';
  return `${file}${q}${fb}`;
}
export function googleFamilies(fonts = {}) {
  const out = [];
  for (const f of [fonts.display, fonts.heading, fonts.body, fonts.ui]) {
    if (!f || typeof f === 'string') { if (typeof f === 'string' && f) out.push(f); continue; }
    if (f.google && f.match !== 'file' && !usesBrandFile(f) && f.family) out.push(f.family);
    else if (f.google && f.match === 'exact' && f.family) out.push(f.family);
  }
  return [...new Set(out)];
}
