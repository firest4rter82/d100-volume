#!/usr/bin/env node
// intake.mjs: first-pass brand intake from a public website. Node 18+ (global fetch). No dependencies.
// Optional: if puppeteer/playwright is installed it also reads COMPUTED styles from the live page.
//
//   node intake.mjs https://brand.com [--out intake] [--no-browser] [--chrome /path/to/chrome]
//
// Writes <out>/intake.json and prints a summary:
//   - meta (title, description, og:image, theme-color), platform guess (Shopify / WooCommerce / other)
//   - colours: CSS custom properties that look like colours, most-used hex values, and (browser) computed colours of
//     body / h1 / header / footer / primary button / links
//   - fonts: every @font-face (family, weight, resolved src URLs, licensed-looking host) + font-family declarations by frequency
//   - logo candidates (inline <svg> in header, <img> with "logo" in src/alt/class), favicon, nav links, social links
//   - review widget detection (Okendo, Yotpo, Judge.me, Junip, Stamped, Loox, Reviews.io, Trustpilot, Shopify Product Reviews)
//   - Shopify: /products.json (paginated, capped), with a "usable" flag after the standard catalogue filters
// It is a starting point. You still LOOK at the site (screenshots) and decide; see SKILL.md section 1.
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const target = argv.find((a) => /^https?:\/\//.test(a));
if (!target) { console.error('usage: node intake.mjs https://brand.com [--out intake] [--no-browser]'); process.exit(1); }
const origin = new URL(target).origin;
const out = opt('out', 'intake');
fs.mkdirSync(out, { recursive: true });
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';
const get = async (u, asJson) => { try { const r = await fetch(u, { headers: { 'user-agent': UA, accept: '*/*' }, redirect: 'follow' }); if (!r.ok) return null; return asJson ? await r.json() : await r.text(); } catch { return null; } };
const abs = (u, base) => { try { return new URL(u.replace(/&amp;/g, '&'), base).href; } catch { return null; } };
const uniq = (a) => [...new Set(a.filter(Boolean))];

const html = (await get(target)) || '';
if (!html) { console.error('could not fetch ' + target); process.exit(1); }

// ---- meta ----
const dec = (t) => t && t.replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&nbsp;/g, ' ');
const meta = (re) => dec((html.match(re) || [])[1]);
const metaInfo = {
  title: meta(/<title[^>]*>([^<]*)<\/title>/i)?.replace(/\s+/g, ' ').trim(),
  description: meta(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)/i),
  ogImage: abs(meta(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']*)/i) || '', target),
  themeColor: meta(/<meta[^>]+name=["']theme-color["'][^>]+content=["']([^"']*)/i),
  favicon: abs(meta(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]+href=["']([^"']*)/i) || '', target),
};
const platform = /cdn\.shopify\.com|Shopify\.theme|shopify-section/i.test(html) ? 'shopify' : /wp-content|woocommerce/i.test(html) ? 'wordpress/woocommerce' : /squarespace/i.test(html) ? 'squarespace' : /wixstatic/i.test(html) ? 'wix' : 'unknown';

// ---- stylesheets ----
const sheets = uniq([...html.matchAll(/<link[^>]+rel=["']stylesheet["'][^>]*>/gi)].map((m) => abs((m[0].match(/href=["']([^"']+)/) || [])[1] || '', target))).slice(0, 14);
const inline = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => ({ base: target, css: m[1] }));
const cssBlobs = [...inline];
for (const s of sheets) { const css = await get(s); if (css) cssBlobs.push({ base: s, css }); }

// ---- fonts ----
const fontFaces = [];
for (const { base, css } of cssBlobs) {
  for (const m of css.matchAll(/@font-face\s*{([^}]*)}/gi)) {
    const body = m[1];
    const family = ((body.match(/font-family\s*:\s*([^;]+)/i) || [])[1] || '').replace(/["']/g, '').trim();
    const weight = ((body.match(/font-weight\s*:\s*([^;]+)/i) || [])[1] || '').trim();
    const style = ((body.match(/font-style\s*:\s*([^;]+)/i) || [])[1] || '').trim();
    const urls = [...body.matchAll(/url\(\s*["']?([^)"']+)["']?\s*\)/gi)].map((u) => abs(u[1], base)).filter((u) => u && !u.startsWith('data:'));
    if (family && urls.length) fontFaces.push({ family, weight, style, urls: uniq(urls) });
  }
}
const googleFonts = uniq([...html.matchAll(/fonts\.googleapis\.com\/css2?\?([^"')\s]+)/g)].map((m) => { try { return decodeURIComponent(m[1].replace(/&amp;/g, '&')); } catch { return null; } }).filter((x) => x && !/[${}]/.test(x)));
const fontFamilyCount = {};
for (const { css } of cssBlobs) for (const m of css.matchAll(/font-family\s*:\s*([^;}{]+)/gi)) { const first = m[1].replace(/!important/g, '').split(',')[0].replace(/["']/g, '').trim(); if (first && !/^(inherit|initial|var\()/.test(first)) fontFamilyCount[first] = (fontFamilyCount[first] || 0) + 1; }
const fontsByUse = Object.entries(fontFamilyCount).sort((a, b) => b[1] - a[1]).slice(0, 10);

// ---- colours ----
const normHex = (h) => { h = h.toLowerCase(); return h.length === 4 ? '#' + [...h.slice(1)].map((c) => c + c).join('') : h.slice(0, 7); };
const hexCount = {};
const cssVars = [];
for (const { css } of cssBlobs) {
  for (const m of css.matchAll(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g)) { const h = normHex(m[0]); hexCount[h] = (hexCount[h] || 0) + 1; }
  for (const m of css.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{3,8}\b|rgba?\([^)]+\))/g)) cssVars.push([m[1], m[2]]);
}
for (const m of html.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{3,8}\b|rgba?\([^)]+\))/g)) cssVars.push([m[1], m[2]]);
const topHex = Object.entries(hexCount).sort((a, b) => b[1] - a[1]).slice(0, 16);
const brandVars = cssVars.filter(([n]) => /color|colour|brand|primary|secondary|accent|button|btn|bg|background|text|foreground/i.test(n) && !/^--(oke|yotpo|jdgm|junip|stamped|loox|shopify|swiper|tw-)/i.test(n)).slice(0, 40);

// ---- logo / nav / socials ----
const header = ([...html.matchAll(/<header[\s\S]*?<\/header>|<nav[\s\S]*?<\/nav>/gi)].map((m) => m[0]).join('\n')) || html.slice(0, 30000);
const headerSvgs = [...header.matchAll(/<svg[\s\S]*?<\/svg>/gi)].map((m) => m[0]).filter((x) => x.length > 400 && x.length < 80000 && /viewBox/i.test(x));
headerSvgs.slice(0, 3).forEach((x, i) => fs.writeFileSync(path.join(out, `header-svg-${i + 1}.svg`), x.includes('xmlns') ? x : x.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')));
const logoCandidates = uniq([
  ...[...html.matchAll(/<img[^>]+>/gi)].map((m) => m[0]).filter((t) => /logo/i.test(t)).map((t) => abs((t.match(/\bsrc=["']([^"']+)/) || t.match(/data-src=["']([^"']+)/) || [])[1] || '', target)),
  ...[...html.matchAll(/<img[^>]+(?:data-src|srcset)=["']([^"' ]+)/gi)].filter((m) => /logo/i.test(m[0])).map((m) => abs(m[1], target)),
]).slice(0, 8);
const inlineSvgInHeader = headerSvgs.length > 0;
const nav = uniq([...header.matchAll(/<a[^>]+href=["']([^"'#][^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi)].map((m) => { const t = m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); return t && t.length < 30 ? `${t} -> ${abs(m[1], target)}` : null; })).slice(0, 14);
const socialRe = /https?:\/\/(?:www\.)?(instagram|tiktok|pinterest|facebook|youtube|twitter|x)\.com\/[^"'\s<>]+/gi;
const socials = {};
for (const m of html.matchAll(socialRe)) { const k = m[1].toLowerCase(); if (!/sharer|intent|share\?/.test(m[0]) && !socials[k]) socials[k] = m[0].replace(/&amp;/g, '&'); }

// ---- review widgets ----
const widgets = Object.entries({ okendo: /okendo/i, yotpo: /yotpo/i, judgeme: /judge\.me|jdgm/i, junip: /junip/i, stamped: /stamped\.io/i, loox: /loox\.io/i, reviewsio: /reviews\.io/i, trustpilot: /trustpilot/i, shopifyReviews: /spr-|shopify-product-reviews/i, bazaarvoice: /bazaarvoice/i }).filter(([, re]) => re.test(html)).map(([k]) => k);

// ---- Shopify catalogue ----
let products = [];
if (platform === 'shopify' || true) {
  for (let page = 1; page <= 4; page++) {
    const j = await get(`${origin}/products.json?limit=250&page=${page}`, true);
    if (!j || !j.products || !j.products.length) break;
    products.push(...j.products);
    if (j.products.length < 250) break;
  }
}
const prices = products.map((p) => parseFloat(p.variants?.[0]?.price)).filter((n) => n > 0).sort((a, b) => a - b);
const median = prices.length ? prices[Math.floor(prices.length / 2)] : 0;
const BAD = /gift ?card|sample|custom|build[- ]your|wholesale|\bpr\b|insurance|shipping protection|route/i;
const MERCH = /\b(hat|cap|tote|bag|shirt|tee|hoodie|sticker|pin|mug|case)\b/i;
const catalogue = products.map((p) => {
  const price = parseFloat(p.variants?.[0]?.price) || 0;
  const reasons = [];
  if (!price) reasons.push('$0');
  if (BAD.test(p.title) || BAD.test(p.product_type || '')) reasons.push('gift-card/sample/custom/wholesale');
  if (MERCH.test(p.title) || MERCH.test(p.product_type || '')) reasons.push('merch');
  if (price >= 1000 || (price > 150 && median && price > median * 6)) reasons.push('absurd price');
  if (!p.images?.length) reasons.push('no image');
  return { title: p.title, handle: p.handle, url: `${origin}/products/${p.handle}`, price, type: p.product_type, images: (p.images || []).slice(0, 6).map((i) => ({ src: i.src, w: i.width, h: i.height })), usable: reasons.length === 0, skipReasons: reasons, description: (p.body_html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 400) };
});

// ---- computed styles (optional) ----
let computed = null;
if (!argv.includes('--no-browser')) {
  try {
    let launcher;
    try { launcher = (await import('puppeteer')).default; } catch { launcher = (await import('puppeteer-core')).default; }
    const browser = await launcher.launch({ args: ['--no-sandbox', '--disable-gpu'], ...(opt('chrome', process.env.CHROME_PATH) ? { executablePath: opt('chrome', process.env.CHROME_PATH) } : {}) });
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });
    await page.setUserAgent(UA);
    await page.goto(target, { waitUntil: 'networkidle2', timeout: 45000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 1500));
    computed = await page.evaluate(() => {
      const cs = (el) => el && getComputedStyle(el);
      const effBg = (el) => { for (let a = el; a; a = a.parentElement) { const b = cs(a).backgroundColor; if (b !== 'rgba(0, 0, 0, 0)') return b; } return 'rgb(255, 255, 255)'; };
      const pick = (sel) => { const el = document.querySelector(sel); if (!el) return null; const s = cs(el); return { color: s.color, background: effBg(el), font: s.fontFamily, size: s.fontSize, weight: s.fontWeight, radius: s.borderRadius, transform: s.textTransform, letterSpacing: s.letterSpacing }; };
      const solid = (e) => cs(e).backgroundColor !== 'rgba(0, 0, 0, 0)';
      const btn = [...document.querySelectorAll('a,button')].filter((e) => solid(e) && /shop|buy|add|get|order|start|subscribe/i.test(e.textContent) && e.textContent.trim().length < 28)[0] || [...document.querySelectorAll('a[class*=btn],a[class*=button],button[class*=btn],button[class*=button]')].filter((e) => solid(e) && e.textContent.trim().length < 28)[0];
      const btnS = btn && cs(btn);
      return {
        body: pick('body'), h1: pick('h1'), h2: pick('h2'), header: pick('header'), footer: pick('footer'), link: pick('main a, a'),
        primaryButton: btn ? { text: btn.textContent.trim(), background: btnS.backgroundColor, color: btnS.color, radius: btnS.borderRadius, font: btnS.fontFamily, size: btnS.fontSize, weight: btnS.fontWeight, transform: btnS.textTransform, letterSpacing: btnS.letterSpacing, border: btnS.border } : null,
        fontsLoaded: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight} ${f.style}`),
        rootVars: (() => { const o = {}; const r = cs(document.documentElement); for (const sh of document.styleSheets) { try { for (const rule of sh.cssRules) if (rule.style && rule.selectorText === ':root') for (const n of rule.style) if (n.startsWith('--') && /^(#|rgb)/.test(rule.style.getPropertyValue(n).trim())) o[n] = rule.style.getPropertyValue(n).trim(); } catch { /* cross-origin sheet */ } } return o; })(),
      };
    });
    await page.screenshot({ path: path.join(out, 'home-1440.png'), fullPage: false });
    await page.setViewport({ width: 390, height: 844, isMobile: true });
    await page.reload({ waitUntil: 'networkidle2' }).catch(() => {});
    await page.screenshot({ path: path.join(out, 'home-390.png'), fullPage: false });
    await browser.close();
  } catch (e) { computed = { skipped: String(e.message).slice(0, 120) }; }
}

const result = { url: target, meta: metaInfo, platform, colours: { cssVars: brandVars, topHex, computed }, fonts: { fontFaces, googleFonts, byUse: fontsByUse, loadedInBrowser: computed?.fontsLoaded }, logo: { candidates: logoCandidates, inlineSvgInHeader }, nav, socials, reviewWidgets: widgets, catalogue: { count: catalogue.length, usable: catalogue.filter((c) => c.usable).length, medianPrice: median, products: catalogue } };
fs.writeFileSync(path.join(out, 'intake.json'), JSON.stringify(result, null, 2));

const line = (s) => console.log(s);
line(`\n== ${metaInfo.title || target} (${platform}) ==`);
line(`description: ${metaInfo.description || '-'}`);
line(`og:image: ${metaInfo.ogImage || '-'}   theme-color: ${metaInfo.themeColor || '-'}`);
line(`\nCOLOURS  css vars: ${brandVars.slice(0, 10).map(([n, v]) => `${n}=${v}`).join('  ') || '(none)'}`);
line(`  most-used hex: ${topHex.slice(0, 10).map(([h, n]) => `${h}(${n})`).join(' ')}`);
if (computed && !computed.skipped) {
  line(`  computed body bg/text: ${computed.body?.background} / ${computed.body?.color}`);
  line(`  computed primary button: ${JSON.stringify(computed.primaryButton)}`);
  line(`  h1: ${computed.h1?.font} ${computed.h1?.size} ${computed.h1?.transform}   footer bg: ${computed.footer?.background}`);
} else line('  (computed styles skipped: install puppeteer or puppeteer-core to enable)');
line(`\nFONTS  @font-face: ${fontFaces.map((f) => `${f.family} ${f.weight}`).slice(0, 8).join(', ') || '(none found in fetched CSS; check Shopify theme assets / Adobe Fonts / Typekit)'}`);
line(`  google fonts: ${googleFonts.join(' | ') || '-'}`);
line(`  most declared: ${fontsByUse.map(([f, n]) => `${f}(${n})`).join(', ')}`);
line(`\nLOGO candidates (header SVGs saved as header-svg-N.svg): ${logoCandidates.slice(0, 3).join('  ') || '-'}   inline svg in header: ${inlineSvgInHeader}`);
line(`NAV: ${nav.slice(0, 8).join(' | ')}`);
line(`SOCIALS: ${Object.entries(socials).map(([k, v]) => `${k}=${v}`).join('  ') || '(none found; check footer in browser)'}`);
line(`REVIEW WIDGETS: ${widgets.join(', ') || '(none detected in static HTML; may load via JS, check in browser)'}`);
line(`CATALOGUE: ${catalogue.length} products, ${catalogue.filter((c) => c.usable).length} usable after filters, median price $${median}`);
for (const c of catalogue.filter((x) => x.usable).slice(0, 8)) line(`  - ${c.title} $${c.price}  ${c.url}`);
line(`\nwrote ${path.join(out, 'intake.json')}${computed && !computed.skipped ? ' + home-1440.png, home-390.png' : ''}`);
