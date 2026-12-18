import { usableLogo } from '../../logo-guard.js';

// LOCKED POP-UP TEMPLATES (4 layouts). The card is the pop-up: no website chrome, no modal, no ×.
// Everything that varies per brand is a token (fonts, palette, rounding, products, offer); everything that
// could overlap or drift is fixed here: corner zones, hard size caps, type scale, spacing, button geometry.
// Brand-independent rules, enforced by code and unit-tested:
//   - corner products live in two fixed safe zones (top-left, bottom-right), capped in size, and never come within
//     12px (at 450 wide) of the logo, offer, question, inputs, buttons or legal text (bounding-box check);
//   - corner products are chosen by luminance + hue contrast against the card background, two different products;
//   - cutouts are cleaned (loose fragments and shadow strips removed, edge softened) and get a soft natural shadow;
//   - plain text offer: no highlight or marker behind it;
//   - quiz answers are rounded solid buttons in the brand pop colour.
import { esc, parseColor } from '../../util.js';
import { normColors, fontFaceCss, fontCssStack, fontFamilyName, usesBrandFile, googleFamilies } from '../../palette.js';
import { brandPalette, ctaColors as paletteCta } from '../../brand-palette.js';
import { offerAmount, offerWords } from '../../popup-v2.js';
import { POPUP_LIB_SRC } from './lib-src.js';

// v264 (Taffy pjab8suo8cf): muted text (.legal consent, .field placeholder) was color-mix(deep 62%, paper). On Taffy's #191621/#FFFBF5
// that is rgb(130,127,140) = 3.8:1 on its OWN paper, below 4.5:1 for 12px text, so no scrim could ever make step 3's consent line
// readable on the card's own ground. Code keeps the 62% look when it already reaches 4.6:1 and otherwise moves toward the ink
// until it does, returning a plain hex (no color-mix() for the page to parse). Same for every brand.
const _lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const _lum = (c) => 0.2126 * _lin(c[0]) + 0.7152 * _lin(c[1]) + 0.0722 * _lin(c[2]);
const _cr = (a, b) => { const x = _lum(a), y = _lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export function mutedInk(deep, paper, min = 4.6) {
  const d = parseColor(deep), pp = parseColor(paper);
  if (!d || !pp) return `color-mix(in srgb, ${deep} 62%, ${paper})`;
  for (let w = 0.62; w <= 1.0001; w += 0.02) {
    const c = [0, 1, 2].map((i) => Math.round(d[i] * w + pp[i] * (1 - w)));
    if (_cr(c, pp) >= min || w > 0.99) return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  }
  return deep;
}

export const POPUP_W = 450;
export const POPUP_H = 720;
// v264 (the owner 12:17 PM Dec 16): the ONE corner render (the brand's AI render, generated once per gift) is placed TWICE, top-left and
// bottom-right, identical on all four steps. v263 had dropped the bottom-right slot, which is why pjab8suo8cf showed no bottom-right image.
// The bottom-right copy is fitted (shrunk, then nudged) away from the opt-out line and the consent text; it is never hidden.
export const SAME_CORNERS = [{ corner: 'tl', use: 'first' }, { corner: 'br', use: 'first' }];
export const POPUP_LAYOUTS = [
  { id: 'P1', name: 'Quiz + offer', step: 0, corners: SAME_CORNERS },
  { id: 'P2', name: 'Offer + email', step: 1, corners: SAME_CORNERS },
  { id: 'P3', name: 'Phone / SMS', step: 2, corners: SAME_CORNERS },
  { id: 'P4', name: 'Confirmation', step: 3, corners: SAME_CORNERS },
];

// ---------- brand tokens ----------
export function popupTokens(t) {
  const pal = brandPalette(t);
  const cta = paletteCta(pal);
  const c = normColors(t.colors || {});
  const radiusPx = parseFloat(String(t.colors?.button_radius || '').replace('px', ''));
  const hF = t.fonts?.display || t.fonts?.heading, bF = t.fonts?.body || t.fonts?.ui;
  const display = fontFamilyName(hF) || 'Hanken Grotesk';
  const body = fontFamilyName(bF) || display;
  const fams = googleFamilies({ display: t.fonts?.display, heading: t.fonts?.heading, body: t.fonts?.body, ui: t.fonts?.ui });
  if (!fams.length && !usesBrandFile(hF) && !usesBrandFile(bF)) fams.push(display, body);
  const href = fams.length ? 'https://fonts.googleapis.com/css2?' + [...new Set(fams)].map(f => 'family=' + encodeURIComponent(f).replace(/%20/g, '+') + ':ital,wght@0,400;0,500;0,600;0,700;1,400').join('&') + '&display=swap' : '';
  const dispFaces = fontFaceCss('BrandDisplay', hF), bodyFaces = fontFaceCss('BrandBody', bF);
  const dispCat = hF?.category || (/serif|caslon|garamond|times|baskerville|didot|bodoni|recoleta|canela|tiempos|playfair|lora|freight|cooper|cormorant|domaine|reckless|fraunces|exposure/i.test(display) && !/sans/i.test(display) ? 'serif' : 'sans');
  const CAT_FALLBACK = { serif: "Georgia,'Times New Roman',serif", sans: 'system-ui,-apple-system,Helvetica,Arial,sans-serif' };
  // t57 v243 (the owner t491u): headings are REGULAR weight (400), never the scraped bold. A brand file font that only ships heavier faces uses its lightest face.
  const dispWeight = (() => { const ws = (hF?.faces || []).map((x) => (/\s/.test(String(x.weight)) ? 400 : (/^bold$/i.test(String(x.weight)) ? 700 : (parseInt(x.weight, 10) || 400)))).filter((n) => n >= 100 && n <= 900); if (!ws.length || !usesBrandFile(hF)) return 400; const le = ws.filter((n) => n <= 400); return le.length ? Math.max(...le) : Math.min(...ws); })();
  const monoHref = 'https://fonts.googleapis.com/css2?family=Courier+Prime:ital,wght@0,400;0,700;1,400&display=swap';
  return {
    mono: 'Courier Prime', monoHref, dispFaces, bodyFaces, dispCat, dispWeight, hasDispFace: !!dispFaces, hasBodyFace: !!bodyFaces,
    dispFallback: CAT_FALLBACK[dispCat] || CAT_FALLBACK.sans,
    dispStack: usesBrandFile(hF) ? fontCssStack('BrandDisplay', { ...hF, category: dispCat }, dispCat) : `'${String(display).replace(/'/g, '')}',${CAT_FALLBACK[dispCat] || CAT_FALLBACK.sans}`,
    bodyStack: usesBrandFile(bF) ? fontCssStack('BrandBody', bF, bF?.category || 'sans') : `'${String(body).replace(/'/g, '')}',system-ui,-apple-system,Helvetica,Arial,sans-serif`,
    paper: pal.paper, ink: pal.deep, pop: cta.bg, popInk: cta.fg,
    muted: mutedInk(pal.deep, pal.paper),
    radius: radiusPx > 0 && radiusPx < 12 ? 14 : 999,
    display, body, href,
    bg: parseColor(pal.paper) || [255, 249, 240],
  };
}

// ---------- corner candidates (server side picks the pool; the page does the pixel work and the contrast pick) ----------
// t61 (the owner t417u): apparel brands show their garments in the corners too; only gift cards / stickers / posters stay out
// rebuild: product singles / bundles come from the vision labels (library corner pool); the theme fallback keeps the product-type rule only
export const NOT_A_SINGLE = /\b(bundle|gift ?card|e-?gift)\b/i;
const imgKey = (u) => String(u || '').split('?')[0].replace(/^https?:\/\/[^/]+/, '').toLowerCase();
export function cornerCandidates(t, abs = (u) => u, limit = 14) {
  // t381u: a library pool (ranked clean photos from the whole catalogue) widens the search; the page stops at the first usable few
  if (Array.isArray(t._lib_corner_pool) && t._lib_corner_pool.length && limit === 14) limit = 30;
  const out = []; const seen = new Set();
  const small = (u) => /cdn\.shopify\.com/.test(u) ? u.replace(/([?&])width=\d+/, '$1width=700') : u; // the page only needs ~640px
  const take = (id, title, src, ready, variant = false) => {
    const k = imgKey(src); if (!src || seen.has(k)) return; seen.add(k);
    out.push({ id, key: String(title || id).toLowerCase().replace(/[^a-z]+/g, ' ').trim(), title: title || '', src: ready ? src : small(src), ready: !!ready, variant });
  };
  const preset = (t.popup_cutouts || []).filter(u => typeof u === 'string' && u);
  preset.forEach((u, i) => take('preset-' + i, 'preset ' + i, abs(u), true));
  // t57 v247 (the owner t509u): front-of-pack first. The library pool drops set / bundle / kit looking files and side / flag / back views when
  // front or plain photos exist; the same product rules apply to the products below. Anything that would leave nothing keeps the old list.
  const libAll = (t._lib_corner_pool || []).filter(Boolean);
  const frontish = () => true; // rebuild: views come from vision labels upstream (the library pool is already label-picked)
  const libSingles = libAll; // rebuild: the label-picked pool never holds bundles; no file-name filter
  const libFronts = libSingles.filter(frontish);
  // pool entries are urls or { url, key } (key = the product, so the page still prefers two different products)
  (libFronts.length ? libFronts : libSingles.length ? libSingles : libAll).forEach((u, i) => { const url = typeof u === 'string' ? u : u && u.url; if (url) take('lib-' + i, (u && u.key) || 'library clean image ' + i, abs(url), false); });
  if (!preset.length && !t._lib_corners_only) {
    const live = (t.products || []).filter(p => p && !p.hidden && !NOT_A_SINGLE.test(`${p.title || ''} ${p.handle || ''}`));
    const cores = live.filter(p => !p.merch && !p.bundle);
    const prods = cores.length ? cores : live;
    // a product whose main image is a side / flag / back view uses its first front or plain gallery image instead (side only when no front exists)
    const mainOf = (p) => {
      if (typeof p.cutout === 'string' && p.cutout) return [abs(p.cutout), true];
      const m = p.image; if (!m || frontish(m)) return [abs(m), false];
      const alt = (p.images || []).find((g) => g && frontish(g) && !/dynamic|lifestyle|model|hero|banner|group/i.test(String(g)));
      return [abs(alt || m), false];
    };
    // first pass: each product's main image; second pass: its other angles and scents (same product, different colour)
    for (const p of prods) { if (out.length >= limit) break; const [src, ready] = mainOf(p); take(p.handle || p.title, p.title, src, ready); }
    for (const p of prods) {
      for (const [gi, g] of (p.images || []).slice(1, 3).entries()) {
        if (out.length >= limit) break;
        if (/dynamic|lifestyle|model|hero|banner|group/i.test(String(g))) continue;
        if (!frontish(g)) continue;
        take(`${p.handle || p.title}#${gi + 2}`, p.title, abs(g), false, true);
      }
    }
  }
  return out.slice(0, limit);
}

// ---------- copy (same slots the Worker already fills: t._copy.popup[step]) ----------
function copyOf(t, step, offer) {
  const amt = offerAmount(offer), ow = offerWords(offer), brand = t.name || 'us'; // v242: shared offer wording (absent -> "Claim My Offer")
  const slots = Array.isArray(t._copy?.popup) ? t._copy.popup : [];
  const c = slots[0] || {};
  const optout = "No thanks, I'd rather pay full price";
  // P2–P4 are locked template copy (same wording for every brand). Only the offer and brand name are filled in. DeepSeek writes the P1 quiz only.
  const locked = [
    { kicker: ow.kicker0, question: c.question || `What brings you to ${brand}?`, answers: (c.answers && c.answers.length ? c.answers : ['Just browsing', "I'm looking for a gift", "I'm ready to buy"]).slice(0, 3), optout },
    { kicker: ow.kicker1, sub: 'Tell us where to send your discount', field: 'Your email address', cta: ow.takeCta, optout },
    { headline: 'Finish Signing Up', sub: ow.activateSub, cta: ow.activateCta, legal: `By tapping Activate, you agree to receive recurring automated marketing texts from ${brand} at the number provided. Msg & data rates may apply. Reply STOP to cancel, HELP for help. Consent is not a condition of purchase.`, optout },
    { kicker: "You're In", headline: 'Reply “Y”', sub: 'To our text to activate your discount', sub2: ow.codeLine, cta: 'Shop Now', optout: 'Close form' },
  ];
  return locked[step];
}

const offerSize = (s) => { const n = String(s).length; return n <= 8 ? 84 : n <= 10 ? 72 : n <= 13 ? 60 : 48; };

// Four layouts. Each is a stack of three groups (top, middle, foot) so spacing is even at any card height.
function layoutInner(idx, c, offer, t, tok) {
  const amt = offerAmount(offer);
  const logo = t.logo ? `<img class="logo" src="${esc(t.logo)}" alt="${esc(t.name)}">` : `<div class="logo-word">${esc(t.name)}</div>`;
  const opt = `<button class="optout" type="button">${esc(c.optout)}</button>`;
  const offerEl = (txt) => `<h1 class="offer" style="font-size:calc(var(--u)*${offerSize(txt)})">${esc(txt)}</h1>`;
  if (idx === 0) { // P1 quiz + offer
    const answers = (c.answers || []).slice(0, 3).map(a => `<button type="button">${esc(a)}</button>`).join('');
    return `<div class="top">${logo}<div class="kicker">${esc(c.kicker)}</div>${offerEl(amt)}</div><div class="spc s1"></div><div class="mid"><p class="q">${esc(c.question)}</p><div class="answers${t.popup_outlined_quiz ? ' outlined' : ''}">${answers}</div></div><div class="spc s2"></div><div class="foot">${opt}</div>`;
  }
  if (idx === 1) { // P2 offer + email
    return `<div class="top">${logo}<div class="kicker">${esc(c.kicker)}</div>${offerEl(amt)}</div><div class="spc s1"></div><div class="mid"><p class="sub">${esc(c.sub)}</p><div class="field"><span class="ph">${esc(c.field)}</span></div><button class="cta" type="button">${esc(c.cta)}</button></div><div class="spc s2"></div><div class="foot">${opt}</div>`;
  }
  if (idx === 2) { // P3 phone / sms
    return `<div class="top">${logo}</div><div class="spc s0"></div><div class="mid"><h1 class="display">${esc(c.headline)}</h1><p class="sub">${esc(c.sub)}</p><div class="field"><span class="flag" aria-hidden="true">🇺🇸</span><span class="prefix">+1</span><span class="ph">Phone number</span></div><button class="cta" type="button">${esc(c.cta)}</button><p class="legal">${esc(c.legal)}</p></div><div class="spc s2"></div><div class="foot">${opt}</div>`;
  }
  return `<div class="top">${logo}<div class="kicker">${esc(c.kicker)}</div>${offerEl(c.headline)}</div><div class="spc s1"></div><div class="mid"><p class="sub-wrap"><span>${esc(c.sub)}</span><span>${esc(c.sub2)}</span></p><button class="cta" type="button">${esc(c.cta)}</button></div><div class="spc s2"></div><div class="foot">${opt}</div>`;
}

function rgba(hex, a) { const c = parseColor(hex); return c ? `rgba(${c[0]},${c[1]},${c[2]},${a})` : `color-mix(in srgb, ${hex} ${Math.round(a * 100)}%, transparent)`; }
const u = (n) => `calc(var(--u)*${n})`;

function css(tok, W, H) {
  const { paper, ink, pop, popInk, muted, display, body, radius, mono, dispFaces, bodyFaces, dispWeight, hasDispFace, hasBodyFace, dispFallback, dispStack, bodyStack } = tok;
  const MONO = bodyStack || `${hasBodyFace ? "'BrandBody'," : ''}'${String(body).replace(/'/g, '')}',system-ui,sans-serif`; /* t61 (the owner t417u): brand body font, never Courier */ const DISP = dispStack || `${hasDispFace ? "'BrandDisplay'," : ''}'${String(display).replace(/'/g, '')}',${dispFallback}`, BODYF = bodyStack || `${hasBodyFace ? "'BrandBody'," : ''}'${String(body).replace(/'/g, '')}',system-ui,sans-serif`;
  const bgGrad = `radial-gradient(85% 55% at 90% 6%, color-mix(in srgb, ${pop} 13%, ${paper}) 0%, transparent 72%), radial-gradient(120% 80% at 4% 96%, color-mix(in srgb, ${paper} 84%, ${ink}) 0%, transparent 68%), ${paper}`;
  const R = radius >= 100 ? '999px' : u(radius);
  return `${dispFaces}${bodyFaces}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${W}px;height:${H}px;margin:0;background:${paper};overflow:hidden}
.frame{position:relative;width:${W}px;height:${H}px;container-type:size;overflow:hidden;background:${bgGrad};color:${ink};--u:calc(100cqw/450)}
.shell{position:relative;width:100%;height:100%}
.step{position:relative;z-index:4;height:100%;display:flex;flex-direction:column;align-items:center;text-align:center;padding:${u(92)} ${u(36)} ${u(74)}}
.top,.mid,.foot{display:flex;flex-direction:column;align-items:center;width:100%}
.spc{flex:1 1 0}.s1{flex:0 0 ${u(30)}}.s0{flex:0 0 ${u(30)}}.s2{flex:1 1 0}
.logo{height:${u(60)};width:auto;max-width:${u(250)};object-fit:contain;display:block;margin:0 auto ${u(16)}}
.logo-word{font-family:${DISP};font-weight:700;font-size:${u(26)};letter-spacing:.02em;line-height:1;margin:0 auto ${u(16)}}
.kicker{font-family:${MONO};font-weight:700;font-size:${u(20)};letter-spacing:.24em; /* t64r5 (the owner t432u): eyebrow clearly readable, still secondary to the offer */text-transform:uppercase;color:${ink};margin:0 0 ${u(14)};white-space:nowrap}
.offer,.display{font-family:${DISP};font-weight:${dispWeight};font-stretch:condensed;line-height:.92;letter-spacing:-.035em;color:${ink};white-space:nowrap}
.offer{margin:0}
.display{font-size:${u(48)};margin:0 0 ${u(12)};white-space:normal;text-wrap:balance}
.q,.sub{font-family:${MONO};font-weight:400;font-size:${u(21)};line-height:1.35;color:${ink};margin:0 0 ${u(22)};text-wrap:balance}
.q{font-weight:700}
.sub{font-weight:700} /* t64r5 (t432u): subcopy bold on every step */
.sub-wrap{font-family:${MONO};font-weight:700;font-size:${u(18)}; /* t64r5 (t432u): confirmation subcopy bold */line-height:1.45;color:${ink};margin:0 0 ${u(22)};display:flex;flex-direction:column;align-items:center;gap:${u(5)}}
.sub-wrap span{display:block;text-wrap:balance}
.answers{width:100%;max-width:${u(312)};margin:0 auto;display:flex;flex-direction:column;gap:${u(10)}} /* t57 v228 (the owner t457u): quiz buttons centred with side margin so the corner products never have to shrink on Step 1 */
.answers button,.cta{appearance:none;-webkit-appearance:none;width:100%;min-height:${u(54)};padding:${u(14)} ${u(20)};border:0;border-radius:${R};background:${pop};color:${popInk};font-family:${BODYF};font-weight:700;font-size:${u(19)};line-height:1.2;letter-spacing:.01em;text-align:center;cursor:default}
.cta{margin-top:${u(12)}}
.answers button{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-left:${u(14)};padding-right:${u(14)}} /* t57 v225: one line, equal height; v228: equal width, text fitted */
.answers.outlined button{background:transparent;color:${ink};border:${u(1.5)} solid ${ink}}
.field{width:100%;min-height:${u(54)};padding:0 ${u(18)};border:${u(1.5)} solid ${ink};border-radius:${R};background:${paper};display:flex;align-items:center;gap:${u(10)};text-align:left;color:${muted};font-family:${MONO};font-size:${u(15)}}
.field .flag{font-size:${u(18)};line-height:1;flex:none}
.field .prefix{color:${ink};flex:none;padding-right:${u(10)};border-right:1px solid ${rgba(ink, .28)}}
.legal{margin:${u(12)} auto 0;max-width:${u(300)};padding:0 ${u(12)};font-family:${MONO};font-size:${u(12)};line-height:1.45;color:${muted};text-wrap:pretty}
.optout{appearance:none;border:0;background:transparent;padding:${u(8)};font-family:${MONO};font-size:${u(14)};line-height:1.3;color:${ink};text-decoration:underline;text-underline-offset:3px;cursor:default;white-space:nowrap}
.corner{position:absolute;z-index:2;display:block;height:auto;pointer-events:none;object-fit:contain;filter:drop-shadow(0 ${u(1.5)} ${u(1.5)} ${rgba(ink, .10)}) drop-shadow(0 ${u(7)} ${u(9)} ${rgba(ink, .15)})}
`;
}

function pageScript() {
  return POPUP_LIB_SRC + String.raw`
window.__popupReady = (async function () {
  var frame = document.querySelector('.frame'), C = POPUP_CFG;
  try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch (e) { }
  await Promise.all(Array.prototype.map.call(document.images, function (i) { return i.complete ? 0 : new Promise(function (r) { i.onload = i.onerror = r; }); }));
  var data = JSON.parse(document.getElementById('popup-data').textContent);
  var fr = frame.getBoundingClientRect(), card = { w: fr.width, h: fr.height };
  var qa = { layout: data.layout, card: card, slots: [], picks: [], rejected: [], cache: [], fixes: [], violations: [], low: false, hidden: !!data.hide, ok: true };
  function rectOf(el) { var r = el.getBoundingClientRect(); return { x: r.left - fr.left, y: r.top - fr.top, w: r.width, h: r.height }; }
  function inkOf(el) { var rg = document.createRange(); rg.selectNodeContents(el); var rs = rg.getClientRects(), x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (var i = 0; i < rs.length; i++) { var r = rs[i]; if (r.width < 1 || r.height < 1) continue; x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom); } return x1 < 0 ? rectOf(el) : { x: x0 - fr.left, y: y0 - fr.top, w: x1 - x0, h: y1 - y0 }; }
  function protectedRects() {
    var out = [];
    var boxes = ['.logo', '.field', '.cta', '.answers button'], texts = ['.logo-word', '.kicker', '.offer', '.display', '.q', '.sub', '.sub-wrap span', '.legal', '.optout'];
    boxes.forEach(function (s) { Array.prototype.forEach.call(document.querySelectorAll(s), function (el, i) { out.push({ name: s.replace(/^\./, '').replace(' button', '-button') + (i ? '-' + (i + 1) : ''), rect: rectOf(el) }); }); });
    texts.forEach(function (s) { Array.prototype.forEach.call(document.querySelectorAll(s), function (el, i) { out.push({ name: s.replace(/^\./, '').replace(' span', '') + (i ? '-' + (i + 1) : ''), rect: inkOf(el) }); }); });
    return out;
  }
  // the offer is sized to the reference proportion (about 56% of the card width) whatever the brand font's width
  (function () { var o = document.querySelector('.offer'); if (!o) return; var r = inkOf(o), base = parseFloat(getComputedStyle(o).fontSize); if (r && r.w > 8) { var k = Math.max(0.55, Math.min(1.35, (0.56 * card.w) / r.w)); o.style.fontSize = (base * k).toFixed(1) + 'px'; } })();
  // t57 v228 (the owner t457u "I want a glow foundation" button too big): every quiz answer is the same width and height; when one
  // answer would not fit on one line, ALL answers step their font down together (never a 2-line or truncated button)
  (function () { var bs = Array.prototype.slice.call(document.querySelectorAll('.answers button')); if (!bs.length) return; var fs0 = parseFloat(getComputedStyle(bs[0]).fontSize), fs = fs0; var over = function () { return bs.some(function (b) { return b.scrollWidth > b.clientWidth + 0.5; }); }; while (over() && fs > fs0 * 0.7) { fs -= 0.5; bs.forEach(function (b) { b.style.fontSize = fs.toFixed(1) + 'px'; }); } qa.answer_fit = { base: fs0, fs: fs, over: over(), widths: bs.map(function (b) { return Math.round(b.getBoundingClientRect().width); }), heights: bs.map(function (b) { return Math.round(b.getBoundingClientRect().height); }) }; })();
  var preload = {};
  function load(src) { return new Promise(function (res) { var im = new Image(); im.crossOrigin = 'anonymous'; im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = src; }); }
  async function process(c) {
    if (c.cached) return c.cached;
    var im = preload[c.src] || await load(c.src);
    if (!im || !im.naturalWidth) return { id: c.id, key: c.key, bad: 'image did not load' };
    var s = Math.min(1, 640 / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(8, Math.round(im.naturalWidth * s)), h = Math.max(8, Math.round(im.naturalHeight * s));
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0, w, h);
    var pix; try { pix = cx.getImageData(0, 0, w, h); } catch (e) { return { id: c.id, key: c.key, bad: 'image is cross-origin (cannot read pixels)' }; }
    var r = cleanCutout(pix.data, w, h);
    if (!r.ok) return { id: c.id, key: c.key, bad: r.reason };
    cx.putImageData(pix, 0, 0);
    var b = r.box, tw = b.x1 - b.x0 + 3, th = b.y1 - b.y0 + 3, o = document.createElement('canvas'); o.width = tw; o.height = th;
    o.getContext('2d').drawImage(cv, b.x0 - 1, b.y0 - 1, tw, th, 0, 0, tw, th);
    return { id: c.id, key: c.key, title: c.title, url: o.toDataURL('image/png'), aspect: tw / th, mean: r.sw.mean, edge: r.sw.edge, fill: +r.fill.toFixed(2), log: r.log.join('; ') };
  }
  var done = [], failedBase = {};
  // t381u: candidates are cut out in chunks of 6 and the search stops once 5 usable cut-outs exist, so a big library pool (all the
  // catalogue's photos, not only each product's main flat-lay) costs nothing on brands whose first photos already work.
  var CHUNK = 6, STOP_AT = 5;
  for (var s0 = 0; s0 < data.cands.length; s0 += CHUNK) {
    var chunk = data.cands.slice(s0, s0 + CHUNK);
    await Promise.all(chunk.map(function (c) { return c.cached ? 0 : load(c.src).then(function (im) { preload[c.src] = im; }); }));
    for (var i = 0; i < chunk.length; i++) {
      var c0 = chunk[i], p = await process(c0);
      if (p.bad) { qa.rejected.push({ id: p.id, why: p.bad }); if (String(p.id).indexOf('#') < 0) failedBase[p.id] = 1; } else done.push(p);
      delete preload[c0.src];
    }
    if (done.length >= STOP_AT) break;
  }
  done = done.filter(function (d) { var b = String(d.id).split('#')[0]; if (String(d.id).indexOf('#') >= 0 && failedBase[b]) { qa.rejected.push({ id: d.id, why: 'variant of a product whose main image could not be cut out' }); return false; } return true; });
  qa.cache = done.map(function (d) { return { id: d.id, key: d.key, title: d.title, url: d.url, aspect: d.aspect, mean: d.mean, edge: d.edge, fill: d.fill, log: d.log }; });
  var pick = pickCorners(done, data.bg);
  qa.low = pick.low; qa.ranked = pick.ranked.map(function (r) { return { id: r.id, score: +r.score.toFixed(1), dEe: +r.dEe.toFixed(1), qualified: r.qualified }; });
  pick.rejected.forEach(function (r) { qa.rejected.push(r); });
  var byId = {}; done.forEach(function (d) { byId[d.id] = d; });
  var chosen = { first: pick.first && byId[pick.first.id], second: pick.second && byId[pick.second.id] };
  // v263: removed the t348u mirror (both corners showing one product: one corner now) and the t381u framed-photo last resort (white-framed
  // real photos when nothing cut out). The corner pool is the ONE AI render on a seamless white ground (route.js), which cuts out; a
  // rejection now fails the corner gate instead of shipping a framed photo.
  var slots = [];
  if (!data.hide) data.corners.forEach(function (s) {
    var prod = chosen[s.use] || null;
    if (!prod) return;
    var img = document.createElement('img'); img.className = 'corner corner-' + s.corner; img.alt = ''; img.src = prod.url; frame.appendChild(img);
    slots.push({ corner: s.corner, img: img, prod: prod, scale: 1, nudge: 0, hidden: false });
    qa.picks.push({ corner: s.corner, id: prod.id, title: prod.title, mean: prod.mean, edge: prod.edge });
  });
  // P2–P4 start from P1's fitted scale/nudge so the same two products sit in the same place; the safe-zone loop may still shrink if this step's copy would overlap.
  if (data.fixedSlots) data.fixedSlots.forEach(function (saved) {
    var s = slots.filter(function (x) { return x.corner === saved.corner; })[0];
    if (!s) return;
    if (saved.scale != null) s.scale = saved.scale;
    if (saved.nudge != null) s.nudge = saved.nudge;
  });
  // t57 v228 (the owner t457u: Step 1 corner product smaller than Steps 2-4): data.lockSlots = Step 1's fitted scale/nudge per corner.
  // A locked step places both corner products at exactly that size and anchor and never re-fits them, so all four steps match.
  var locked = !!(data.lockSlots && data.lockSlots.length);
  if (locked) data.lockSlots.forEach(function (saved) { var s = slots.filter(function (x) { return x.corner === saved.corner; })[0]; if (!s) return; if (saved.scale != null) s.scale = +saved.scale; if (saved.nudge != null) s.nudge = +saved.nudge; });
  qa.locked = locked;
  await Promise.all(slots.map(function (s) { return s.img.complete ? 0 : new Promise(function (r) { s.img.onload = s.img.onerror = r; }); }));
  function place(s) {
    var capW = C.cap.w * card.w, capH = C.cap.h * card.h;
    var w = Math.min(capW, capH * s.prod.aspect) * s.scale, h = w / s.prod.aspect, n = s.nudge * 0.012 * card.w, off = 0.06 * w; // t62: pulled inward (was 0.05 / 0.30), the product is never clipped by the card edge
    s.img.style.width = w.toFixed(1) + 'px'; s.img.style.height = h.toFixed(1) + 'px';
    if (s.corner === 'tl') { s.img.style.left = (-off - n).toFixed(1) + 'px'; s.img.style.top = (0.014 * card.h - n).toFixed(1) + 'px'; s.img.style.transform = 'rotate(-8deg)'; }
    else { s.img.style.right = (-off - n).toFixed(1) + 'px'; s.img.style.bottom = (0.014 * card.h - n).toFixed(1) + 'px'; s.img.style.transform = 'rotate(6deg)'; }
    s.img.style.display = s.hidden ? 'none' : 'block';
  }
  slots.forEach(place);
  var guard = 0;
  while (!locked && guard++ < 24) {
    var live = slots.filter(function (s) { return !s.hidden; });
    var res = checkSafeZones(card, live.map(function (s) { return { corner: s.corner, rect: rectOf(s.img) }; }), protectedRects());
    if (guard === 1) qa.first = { ok: res.ok, violations: res.violations, rects: live.map(function (s) { var r = rectOf(s.img); return { corner: s.corner, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) }; }) };
    if (res.ok) { qa.violations = []; break; }
    qa.violations = res.violations;
    var v = res.violations[0], s = slots.filter(function (x) { return x.corner === v.corner && !x.hidden; })[0];
    if (!s) break;
    var nf = nextFit(s, v);
    qa.fixes.push({ corner: s.corner, how: nf.how, because: v.type + (v.name ? ':' + v.name : ''), scale: nf.scale });
    s.scale = nf.scale; s.nudge = nf.nudge; s.hidden = nf.hide; place(s);
    if (nf.how === 'keep') break;
  }
  var finalLive = slots.filter(function (s) { return !s.hidden; });
  var fin = checkSafeZones(card, finalLive.map(function (s) { return { corner: s.corner, rect: rectOf(s.img) }; }), protectedRects());
  qa.ok = fin.ok; qa.violations = fin.violations;
  qa.slots = slots.map(function (s) { var r = rectOf(s.img); return { corner: s.corner, id: s.prod.id, hidden: s.hidden, scale: s.scale, nudge: s.nudge, rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) }, w_pct: +(r.w / card.w).toFixed(3), h_pct: +(r.h / card.h).toFixed(3) }; });
  window.__popupQa = qa;
})();`;
}

// popupHtml(t, abs, step, offer): same signature the Worker already calls. step is 1-4 (popup-1 .. popup-4).
// t.popup_size = { w, h } renders another card size (mobile preview); t._popup_cache = candidates already cleaned (reuse across steps); t._popup_slots = P1's fitted corner scale/nudge so P2–P4 match.
export function popupHtml(t, abs, step, offer) {
  const idx = Math.max(0, Math.min(3, step > 0 ? step - 1 : step));
  const W = Math.round(t.popup_size?.w || POPUP_W), H = Math.round(t.popup_size?.h || POPUP_H);
  const theme = { ...t, name: t.display_name || t.name || 'Brand', logo: usableLogo(t) ? abs(t.logo) : '' };   // t438u: product photo / solid block -> brand-font wordmark
  const tok = popupTokens(theme);
  const layout = POPUP_LAYOUTS[idx];
  const hide = t.popup_plan?.corners === 'hide';
  const cache = Array.isArray(t._popup_cache) ? t._popup_cache : null;
  const cands = hide ? [] : (cache ? cache.map(c => ({ id: c.id, key: c.key, title: c.title, src: '', cached: c })) : cornerCandidates(t, abs));
  const c = copyOf(theme, idx, offer);
  const data = { layout: layout.id, hide, corners: layout.corners, cands, bg: tok.bg, fixedSlots: Array.isArray(t._popup_slots) ? t._popup_slots : null, lockSlots: Array.isArray(t._popup_lock) && t._popup_lock.length ? t._popup_lock : null };
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  const link = (tok.href ? `<link rel="stylesheet" href="${esc(tok.href)}">` : '') + `<link rel="stylesheet" href="${esc(tok.monoHref)}">`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=${W}">${link}<style>${css(tok, W, H)}</style></head>
<body><div class="frame" data-layout="${layout.id}"><div class="shell"><main class="step step-${idx + 1}">${layoutInner(idx, c, offer, theme, tok)}</main></div></div>
<script type="application/json" id="popup-data">${json}</script><script>${pageScript()}</script></body></html>`;
}

// QA rule for runQaLoop: the in-page fit loop already shrinks, nudges and hides; this rule only decides pass / flag,
// and its single fallback is to hide the corner products for this pop-up (better none than one touching copy).
export function popupSafeZoneRule(slotLabel) {
  return {
    id: 'R5-popup-safe-zones', label: 'Pop-up corner products stay in their safe zones',
    check: async (state) => {
      if (state.plan.corners === 'hide') return { pass: true, detail: `${slotLabel}: corners hidden` };
      const m = state.metrics = await state.measure(state.plan);
      if (!m) return { pass: false, trigger: `${slotLabel}: pop-up did not report safe-zone measurements` };
      if (!m.ok) return { pass: false, trigger: `${slotLabel}: ${m.violations.map(v => `${v.corner} ${v.detail}`).join('; ')}` };
      const fixed = (m.fixes || []).length;
      const picks = (m.picks || []).map(p => p.title || p.id).join(' + ') || 'none';
      return { pass: true, detail: `${slotLabel}: ${m.slots.filter(s => !s.hidden).length} corner(s) clear (${picks})${fixed ? `, ${fixed} auto-fit step(s)` : ''}${m.low ? ', low-contrast pool' : ''}` };
    },
    chain: [{ id: 'hide-corners', final: true, apply: (state) => { state.plan = { ...state.plan }; return 'corners kept: products always show in both corners (t61)'; } }],
  };
}

// Dashboard QA rows for one pop-up, from the page's own safe-zone report (same shape as the other qa-gate checks).
export function popupChecks(qa, label = 'P') {
  const out = [];
  if (!qa) return [{ id: `popup-safe-zone-${label}`, pass: false, message: `${label}: no safe-zone report from the pop-up` }];
  const name = { tl: 'top-left', br: 'bottom-right' };
  if (qa.hidden) return [{ id: `popup-safe-zone-${label}`, pass: true, message: `${label}: corner products hidden (flagged)`, fallback: true }];
  if (!qa.slots.length) return [{ id: `popup-safe-zone-${label}`, pass: true, message: `${label}: no corner product passed the cutout and contrast tests, so none is shown`, fallback: true }];
  for (const s of qa.slots) {
    const bad = (qa.violations || []).filter(v => v.corner === s.corner);
    out.push({
      id: `popup-corner-${s.corner}`, pass: !s.hidden && !bad.length, fallback: !!s.hidden,
      message: s.hidden ? `${label} ${name[s.corner]} corner product hidden: it could not fit without touching copy`
        : bad.length ? `${label} ${name[s.corner]} corner: ${bad.map(v => v.detail).join('; ')}`
        : `${label} ${name[s.corner]} corner is ${(s.w_pct * 100).toFixed(0)}% × ${(s.h_pct * 100).toFixed(0)}% of the card and clear of copy, inputs and buttons`,
      w_pct: s.w_pct * 100, h_pct: s.h_pct * 100, scale: s.scale,
    });
  }
  return out;
}
