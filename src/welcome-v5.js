// Mobile-first welcome emails (600px canvas, rendered at 2x).
// Type floor: body/reviews/SMS/compare 18-20px; CTA/code 15-16px; labels 13-14px min; headlines 44-56px.
import { esc } from './util.js';
import { fontFaceCss, fontCssStack, fontFamilyName, usesBrandFile, googleFamilies } from './palette.js';
import { reviewPhotoAllowed, reviewPhotoScore, withUsableReviewPhoto } from './review-media.js';
import { letterParagraphs } from './copy-guard.js';
import { brandPalette, ctaColors, hexRgb as bpHex } from './brand-palette.js';
import { quoteForHero, usableReviews, normImg as qaNorm } from './qa-loop.js';
import { signatureModuleHtml, moduleCss } from './variation.js';

const W = 600;
export const WELCOME_NAMES = [
  'Welcome + offer',
  'Founder story',
  "How we're different",
  'How it works',
  'Social proof',
  'Bestsellers',
  'FAQ',
  'Last call',
];

function hexRgb(hex) {
  const h = String(hex || '').replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function stack(family, kind = 'sans') {
  const name = fontName(family) || (kind === 'serif' ? 'Georgia' : 'Helvetica Neue');
  const f = "'" + String(name).replace(/'/g, '') + "'";
  return kind === 'serif' ? `${f}, Georgia, "Times New Roman", serif` : `${f}, "Helvetica Neue", Helvetica, Arial, sans-serif`;
}
function fontName(f) { return fontFamilyName(f); }
// rgba() from a palette hex, so shadows and scrims stay in brand colour
function rgbaOf(hex, a) { const c = bpHex(hex) || [0, 0, 0]; return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }
// Palette lock: every surface comes from the brand palette (paper, tints, primary, CTA, deep).
// Near-black is used for body text only, never for a background.
function palOf(t) {
  const bp = brandPalette(t);
  const cta = ctaColors(bp);
  return { ink: bp.text, cream: bp.paper, dark: bp.deep, onDark: bp.paper, accent: cta.bg, onAccent: cta.fg, tint: bp.tint, tint2: bp.tint2, primary: bp.primary, muted: bp.deep, bp };
}
function productsOf(t) { return (t.products || []).filter(p => p && !p.hidden && p.image); }
function reviewsOf(t) {
  return (t.reviews || [])
    .filter(r => r && r.quote && (r.rating == null || Number(r.rating) >= 4))
    .map(withUsableReviewPhoto)
    .sort((a, b) => reviewPhotoScore(b) - reviewPhotoScore(a) || (Number(b.rating) || 0) - (Number(a.rating) || 0));
}
function reviewPhoto(r, fallback) {
  const u = r?.photo || r?.image || '';
  if (u && reviewPhotoAllowed({ w: r?.photo_w, h: r?.photo_h, alt: r?.photo_alt, url: u })) return u;
  return fallback || '';
}
// Category words: food brands keep kitchen language, everyone else gets neutral, routine-based words.
export function isFoodBrand(t) {
  const blob = [t.description, t.tagline, ...(t.products || []).slice(0, 12).map(p => `${p.type || ''} ${p.title || ''}`)].join(' ').toLowerCase();
  return /\b(olive oil|cooking oil|sauce|spice|seasoning|snack|coffee|chocolate|pasta|honey|vinegar|kitchen|cook|recipe|food|grocery|pantry|baking|salsa|condiment|beverage|drink)\b/.test(blob);
}
export function vocab(t) {
  const food = isFoodBrand(t);
  return food ? {
    proofKicker: 'How People Cook', proofHead: 'From Real Kitchens', reachHead: 'The Bottles For This', insteadHead: 'What To Cook With Instead',
    hostKicker: 'For The Table', hostHead: 'How To Host This.', partOf: 'Make It Part Of The Table', firstStep: 'From The First Step To The Table.',
    w4Head: 'Sizzle For The Pan. Drizzle For The Plate.', starsLine: 'Stars, From Real Kitchens.',
  } : {
    proofKicker: 'How People Use It', proofHead: 'From Real Customers', reachHead: 'The Products For This', insteadHead: 'What To Switch To Instead',
    hostKicker: 'The Routine', hostHead: 'How To Make It Stick.', partOf: 'Make It Part Of The Routine', firstStep: 'From The First Step To Every Day.',
    w4Head: `How To Get The Most From ${t.name || 'It'}.`, starsLine: 'Stars, From Real Customers.',
  };
}
// Only promise "Real Photos" when the reviews actually carry customer photos.
export function reviewBridgeTitle(t) {
  const revs = reviewsOf(t);
  if (!revs.length) return 'Why People Switch';
  return revs.some(r => reviewPhoto(r)) ? 'Real Reviews, Real Photos' : 'Real Reviews, Real Words';
}
function isCutoutAsset(t, u) {
  const k = normImg(u);
  if (!k) return true;
  if (/logo|wordmark|icon|favicon|cut.?out/i.test(k)) return true;
  for (const p of productsOf(t)) {
    if (!p.cutout) continue;
    if (normImg(p.image) === k) return true;
    if ((p.images || []).some(im => normImg(im) === k)) return true;
  }
  return false;
}
function lifestyle(t) {
  if (t.heroes && t.heroes.lifestyle && !isCutoutAsset(t, t.heroes.lifestyle)) return t.heroes.lifestyle;
  const pool = uniqueLifestyle(t);
  return pool[0] || t.home || '';
}
function productHero(t, i = 0) {
  const cand = (t.heroes && (t.heroes.product || t.heroes.lifestyle)) || productsOf(t)[i]?.image || productsOf(t)[0]?.image || lifestyle(t);
  return cand && !isCutoutAsset(t, cand) ? cand : lifestyle(t);
}
function founderPhoto(t) { return (t.heroes && t.heroes.founder) || t.founder?.photo || ''; }
function normImg(u) { return String(u || '').split('?')[0]; }
export const BAKED_TEXT = /pdp[-_]?de(?:si|is)gn|design|infographic|banner|graphic|text|chart|compar|how[-_]?to|benefit|ingredient|[-_]vs[-_]|badge|callout|size[-_]?guide|review|quote|before[-_]?after|award|press/i;
function uniqueLifestyle(t) {
  const seen = new Set();
  const out = [];
  const skip = new Set([normImg(t.heroes && t.heroes.founder), normImg(t.founder && t.founder.photo), normImg(t.logo), normImg(t.logo_on_dark)].filter(Boolean));
  const add = (u) => {
    if (!u || typeof u !== 'string') return;
    const k = normImg(u);
    if (!k || seen.has(k) || skip.has(k) || /logo|wordmark|icon|favicon/i.test(k)) return;
    if ((t.excluded_images || []).some(x => normImg(x) === k)) return;
    if (/\.png(\?|$)/i.test(k) && /logo|icon|mark/i.test(k)) return;
    seen.add(k);
    out.push(u);
  };
  for (const u of (t.ai_lifestyle || [])) add(u);
  const h = t.heroes || {};
  for (const k of ['lifestyle', 'welcome', 'kitchen', 'social', 'bundle', 'faq', 'product']) add(h[k]);
  for (const [k, v] of Object.entries(h)) {
    if (/founder|logo|wordmark/i.test(k)) continue;
    add(v);
  }
  for (const prod of productsOf(t)) {
    if (!prod.cutout) add(prod.image);
    for (const im of prod.images || []) {
      const f = String(im).split('?')[0].split('/').pop();
      // gallery "designs" carry baked-in text that gets cropped in a hero (e.g. "...n Drenched")
      if (/\.png$/i.test(f) || BAKED_TEXT.test(f)) continue;
      add(im);
    }
  }
  add(t.home);
  const product = new Set();
  for (const prod of productsOf(t)) {
    for (const u of [prod.image, prod.cutout, ...(prod.images || [])]) if (u) product.add(normImg(u));
  }
  const life = out.filter(u => !product.has(normImg(u)));
  const stills = out.filter(u => product.has(normImg(u)));
  return life.length ? life.concat(stills) : out;
}
function heroFor(t, key, fallback) {
  if (t.heroes && t.heroes[key]) return t.heroes[key];
  const order = { welcome: 0, lifestyle: 0, product: 1, kitchen: 2, social: 3, bundle: 4, faq: 5 };
  const pool = uniqueLifestyle(t);
  if (pool.length) {
    const i = order[key] ?? 0;
    // Prefer an unused slot so each non-founder email can get a distinct photo.
    const usedIdx = new Set(Object.keys(order).filter(k => k !== key && t.heroes && t.heroes[k]).map(k => {
      const u = t.heroes[k];
      return pool.findIndex(x => normImg(x) === normImg(u));
    }).filter(n => n >= 0));
    if (pool[i] && !usedIdx.has(i)) return pool[i];
    const fresh = pool.find((_, n) => !usedIdx.has(n));
    if (fresh) return fresh;
    return pool[i % pool.length];
  }
  const pick = fallback || lifestyle(t);
  return pick && !isCutoutAsset(t, pick) ? pick : (uniqueLifestyle(t)[0] || '');
}
function safeHeroFor(t, key) {
  const raw = heroFor(t, key, '');
  if (raw && !isCutoutAsset(t, raw)) return raw;
  return uniqueLifestyle(t).find(u => !isCutoutAsset(t, u)) || '';
}
function slot(copy, i) { return (copy && copy[i]) || {}; }
function clipText(s, n = 220) {
  const t = String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (t.length <= n) return t;
  const cut = t.slice(0, n);
  const i = Math.max(cut.lastIndexOf(' '), cut.lastIndexOf('.'));
  return (i > n * 0.6 ? cut.slice(0, i) : cut).replace(/[ ,;:]+$/, '') + '.';
}
function titleCase(s) {
  return String(s || '').replace(/[A-Za-z][A-Za-z']*/g, (w) => {
    if (/^[A-Z0-9]{2,}$/.test(w) && w === w.toUpperCase()) return w;
    return w.charAt(0).toUpperCase() + w.slice(1);
  });
}
function headlineHtml(s, fallback) {
  const raw = s || fallback || '';
  if (/<[a-z][\s\S]*>/i.test(raw)) return raw;
  const parts = String(raw).split(/(?<=\.)\s+/).filter(Boolean);
  if (parts.length >= 2 && parts[0].length < 48 && parts[1].length < 60) {
    return `${esc(titleCase(parts[0]))}<em>${esc(titleCase(parts[1]))}</em>`;
  }
  return esc(titleCase(raw));
}
function h2(s) { return esc(titleCase(s)); }
function reviewsFor(t, emailIndex, count) {
  const all = reviewsOf(t);
  if (!all.length) return [];
  // Unique window per email/campaign so the same quote or photo never leads two neighboring sends.
  const start = (Math.max(0, emailIndex) * 3) % all.length;
  const out = [];
  for (let k = 0; k < all.length && out.length < count; k++) {
    const r = all[(start + k) % all.length];
    if (!out.some(x => x.quote === r.quote)) out.push(r);
  }
  return out;
}
function stars(color, n = 5, size = 16) {
  const p = `<svg width="${size}" height="${size}" viewBox="0 0 14 14" fill="${color}"><path d="M7 0.8l1.7 3.5 3.9.6-2.8 2.7.7 3.8L7 9.6 3.5 11.4l.7-3.8L1.4 4.9l3.9-.6L7 .8z"/></svg>`;
  return `<span class="stars" aria-label="${n} stars">${Array.from({ length: n }, () => p).join('')}</span>`;
}
function wave(fill, dir = 'down', from = 'transparent') {
  const d = dir === 'down'
    ? 'M0,0 L0,48 L600,48 L600,0 Q450,32 300,10 T0,0 Z'
    : 'M0,48 L0,22 Q150,0 300,26 T600,18 L600,48 Z';
  const bg = from && from !== 'transparent' ? `background:${from};` : '';
  return `<svg class="wave" viewBox="0 0 600 48" preserveAspectRatio="none" aria-hidden="true" style="${bg}display:block;margin:0;padding:0"><path d="${d}" fill="${fill}"/></svg>`;
}

function css(t, pal) {
  const fonts = t.fonts || {};
  const hF = fonts.display || fonts.heading, bF = fonts.body, uF = fonts.ui || fonts.sans || fonts.body;
  const display = usesBrandFile(hF) ? fontCssStack('BrandDisplay', hF, hF?.category || 'serif') : stack(fontName(hF), 'serif');
  const body = usesBrandFile(bF) ? fontCssStack('BrandBody', bF, bF?.category || 'sans') : stack(fontName(bF) || fontName(hF), 'sans');
  const ui = usesBrandFile(uF) ? fontCssStack('BrandBody', uF, 'sans') : stack(fontName(uF) || fontName(bF), 'sans');
  const fileCss = fontFaceCss('BrandDisplay', hF) + fontFaceCss('BrandBody', bF);
  const g = googleFamilies(fonts);
  const link = g.length ? `<link href="https://fonts.googleapis.com/css2?${g.map(x => 'family=' + encodeURIComponent(x).replace(/%20/g, '+') + ':ital,wght@0,400;0,600;0,700;1,400').join('&')}&display=swap" rel="stylesheet">` : '';
  return `${link}<style>${fileCss}
    .v5,.v5 *{box-sizing:border-box}
    .v5{width:${W}px;margin:0 auto;overflow:hidden;color:${pal.ink};background:${pal.cream};font-family:${body};font-size:19px;line-height:1.45;-webkit-font-smoothing:antialiased}
    .v5 img{display:block;max-width:100%;border:0}
    .v5 a{text-decoration:none;color:inherit}
    .v5 q{quotes:none}
    .v5 .announcement{font-family:${ui};font-weight:700;font-size:14px;letter-spacing:.14em;text-transform:uppercase;text-align:center;padding:16px 28px 0;line-height:1.3}
    .v5 .logo-img{height:44px;width:auto;max-width:200px;margin:18px auto 18px;display:block}
    .v5 .logo-type{font-family:${display};font-size:44px;line-height:1;text-align:center;margin:16px 0 18px;font-weight:400}
    .v5 h2{font-family:${display};font-weight:400;font-size:44px;line-height:1.05;text-align:center;margin:0 0 20px}
    .v5 .sec-head{text-align:center;margin:0 auto 24px;max-width:520px}
    .v5 .sec-head h2{margin:0 0 8px;text-align:center}
    .v5 .kicker{font-family:${ui};font-weight:700;font-size:14px;letter-spacing:.14em;text-transform:uppercase;text-align:center;margin:0 0 10px}
    .v5 .display{font-family:${display};font-weight:400;font-size:50px;line-height:.96;letter-spacing:-.02em;text-align:center;margin:0 28px 14px}
    .v5 .display em{font-style:italic;display:block}
    .v5 .subhead{font-family:${body};font-size:19px;line-height:1.45;text-align:center;margin:0 auto 20px;max-width:460px;padding:0 28px}
    .v5 .hero-offer{text-align:center;margin:0 28px 22px}
    .v5 .code-row{display:flex;align-items:center;justify-content:center;gap:10px;margin:0 auto 14px}
    .v5 .code-label{font-family:${ui};font-weight:700;font-size:14px;letter-spacing:.14em;text-transform:uppercase}
    .v5 .code-pill{font-family:${ui};font-weight:700;font-size:16px;letter-spacing:.12em;text-transform:uppercase;border:1.5px dashed currentColor;border-radius:100px;padding:9px 16px 8px;background:transparent}
    .v5 .cta{display:inline-block;background:${pal.accent};color:${pal.onAccent};font-family:${ui};font-weight:700;font-size:16px;letter-spacing:.12em;text-transform:uppercase;text-align:center;padding:16px 36px 15px;border-radius:100px;line-height:1}
    .v5 .photo-hero{position:relative;width:600px;height:740px;overflow:hidden;background:${pal.cream};color:${pal.dark}}
    .v5 .photo-hero-img{position:absolute;left:0;top:0;width:600px;height:820px;object-fit:cover;object-position:50% 22%}
    .v5 .photo-hero-scrim-top{position:absolute;left:0;right:0;top:0;height:58%;background:linear-gradient(180deg,${rgbaOf(pal.cream, .94)} 0%,${rgbaOf(pal.cream, .84)} 40%,${rgbaOf(pal.cream, .5)} 74%,${rgbaOf(pal.cream, 0)} 100%);pointer-events:none}
    .v5 .photo-hero-scrim-bottom{position:absolute;left:0;right:0;bottom:0;height:30%;background:linear-gradient(180deg,${rgbaOf(pal.cream, 0)} 0%,${pal.cream}00 28%,${pal.cream}80 70%,${pal.cream} 100%);pointer-events:none}
    .v5 .photo-hero-content{position:relative;z-index:2;text-align:center;padding:18px 36px 0;color:${pal.dark}}
    .v5 .photo-hero-content .announcement{color:${pal.dark};padding:0 0 12px;text-shadow:0 1px 12px ${rgbaOf(pal.cream, .9)}}
    .v5 .photo-hero-content .kicker,.v5 .photo-hero-content .display,.v5 .photo-hero-content .subhead,.v5 .photo-hero-content .code-label,.v5 .photo-hero-content .code-pill{color:${pal.dark};text-shadow:0 1px 2px ${rgbaOf(pal.cream, .8)},0 2px 18px ${rgbaOf(pal.cream, .9)}}
    .v5 .photo-hero-content .subhead{opacity:.96}
    .v5 .photo-hero-content .hero-offer{margin:0 0 0}
    .v5 .hero-bleed{width:600px;height:480px;overflow:hidden;background:${pal.dark}}
    .v5 .hero-bleed img{width:600px;height:480px;object-fit:cover;object-position:50% 50%}
    .v5 .hero-flow{position:relative;width:600px;height:520px;overflow:hidden;background:${pal.dark};margin:0;padding:0;line-height:0}
    .v5 .hero-flow.from-cream{background:${pal.cream}}
    .v5 .hero-flow img{width:600px;height:520px;object-fit:cover;object-position:50% 50%;display:block}
    .v5 .hero-flow-fade{position:absolute;left:0;right:0;top:0;height:220px;pointer-events:none;z-index:1}
    .v5 .hero-flow-fade.dark{background:linear-gradient(180deg,${pal.dark} 0%,${pal.dark} 10%,${pal.dark}e8 28%,${pal.dark}99 58%,${pal.dark}00 100%)}
    .v5 .hero-flow-fade.light{background:linear-gradient(180deg,${pal.cream} 0%,${pal.cream}e6 22%,${pal.cream}99 55%,${pal.cream}00 100%)}
    .v5 .hero-flow .wave{position:absolute;left:0;bottom:0;width:600px;height:48px;z-index:2;margin:0}
    .v5 .sec-cta{text-align:center;padding:28px 28px 48px}
    .v5 .sec > .sec-cta{padding:28px 0 48px}
    .v5 .dark-head .hero-offer,.v5 .light-head .hero-offer{margin:0}
    .v5 .portrait{position:relative;width:600px;height:480px;overflow:hidden;background:${pal.tint}}
    .v5 .portrait img{width:600px;height:480px;object-fit:cover;object-position:50% 40%}
    .v5 .portrait-fade{position:absolute;left:0;right:0;bottom:0;height:80px;background:linear-gradient(180deg,transparent 0%,${pal.cream} 100%);pointer-events:none}
    .v5 .wave{display:block;width:600px;height:48px;position:relative;z-index:2;margin:0;padding:0;line-height:0;vertical-align:top}
    .v5 .bridge{padding:36px 40px 36px;text-align:center}
    .v5 .bridge h2{font-family:${display};font-weight:400;font-size:44px;line-height:1.05;margin:0 0 14px}
    .v5 .bridge h2 em{font-style:italic}
    .v5 .bridge p{font-size:19px;line-height:1.5;margin:0}
    .v5 .sec{padding:32px 28px 28px}
    .v5 .sec h2{font-family:${display};font-weight:400;font-size:44px;line-height:1.05;text-align:center;margin:0 0 20px}
    .v5 .notebook,.v5 .letter,.v5 .thread,.v5 .steps,.v5 .use,.v5 .row,.v5 .step{text-align:left}
    .v5 .notebook h2{text-align:left}
    .v5 .sec h2 em{font-style:italic}
    .v5 .on-dark{background:${pal.dark};color:${pal.onDark}}
    .v5 .on-dark .kicker{color:${pal.accent}}
    .v5 .on-cream{background:${pal.cream};color:${pal.ink}}
    .v5 .on-tint{background:${pal.tint};color:${pal.ink}}
    .v5 .compare{border-radius:24px;overflow:hidden;background:${pal.dark};color:${pal.onDark}}
    .v5 .cmp-head,.v5 .cmp-row{display:flex}
    .v5 .cmp-head>div,.v5 .cmp-row>div{flex:1;padding:14px 16px;font-size:18px;line-height:1.4}
    .v5 .cmp-head>div:last-child,.v5 .cmp-row>div:last-child{background:${pal.primary};color:${pal.dark}}
    .v5 .cmp-head>div{font-family:${ui};font-weight:700;font-size:14px;letter-spacing:.12em;text-transform:uppercase;padding-top:18px;padding-bottom:12px}
    .v5 .cmp-head>div:last-child{color:${pal.accent}}
    .v5 .cmp-head>div:first-child{opacity:.7}
    .v5 .cmp-row{border-top:1px solid ${rgbaOf(pal.cream, .14)}}
    .v5 .cmp-row>div:first-child{opacity:.75}
    .v5 .thread{background:${pal.cream};color:${pal.ink};border-radius:28px;padding:22px 20px;text-align:left;box-shadow:0 18px 40px ${rgbaOf(pal.dark, .18)}}
    .v5 .thread-top{font-family:${ui};font-weight:700;font-size:14px;letter-spacing:.08em;text-transform:uppercase;text-align:center;margin-bottom:16px;padding-bottom:14px;border-bottom:1px solid ${rgbaOf(pal.dark, .12)}}
    .v5 .bubble{max-width:86%;margin-bottom:12px;padding:12px 16px;border-radius:20px;font-size:18px;line-height:1.4}
    .v5 .bubble.in{background:${pal.tint};border-bottom-left-radius:6px}
    .v5 .bubble.out{background:${pal.accent};color:${pal.onAccent};margin-left:auto;border-bottom-right-radius:6px}
    .v5 .steps{background:${pal.cream};color:${pal.ink};border-radius:24px;padding:8px 26px;text-align:left;box-shadow:0 18px 40px ${rgbaOf(pal.dark, .18)}}
    .v5 .step{display:flex;gap:16px;align-items:flex-start;padding:20px 0}
    .v5 .step + .step{border-top:1px solid ${rgbaOf(pal.dark, .12)}}
    .v5 .num{font-family:${display};font-style:italic;font-size:32px;line-height:1;width:46px;flex:0 0 46px}
    .v5 .step h3{font-family:${display};font-size:28px;line-height:1.1;margin:0 0 8px;font-weight:400}
    .v5 .step p{font-size:18px;line-height:1.45;margin:0}
    .v5 .use{display:flex;align-items:center;gap:22px;margin-bottom:24px}
    .v5 .use.reverse{flex-direction:row-reverse}
    .v5 .shot{flex:0 0 240px;width:240px;height:300px;border-radius:22px;overflow:hidden;background:${pal.tint};box-shadow:0 10px 28px ${rgbaOf(pal.dark, .10)};padding:0}
    .v5 .shot img{display:block;width:240px;height:300px;object-fit:cover;object-position:50% 50%;border:0}
    .v5 .rev-shot{flex:0 0 240px;width:240px;height:300px;border-radius:22px;overflow:hidden;background:transparent;box-shadow:0 10px 28px ${rgbaOf(pal.dark, .10)};padding:0}
    .v5 .rev-shot img{display:block;width:240px;height:300px;object-fit:cover;object-position:center;border:0}
    .v5 .eyebrow{font-family:${ui};font-weight:700;font-size:14px;letter-spacing:.14em;text-transform:uppercase;margin-bottom:6px}
    .v5 .use h3{font-family:${display};font-size:32px;line-height:1.05;margin:0 0 8px;font-weight:400}
    .v5 .use p{font-size:18px;line-height:1.45;margin:0 0 14px}
    .v5 .featured{text-align:center;margin-bottom:26px}
    .v5 .featured .photo{width:520px;max-width:100%;height:390px;margin:0 auto 14px;border-radius:22px;overflow:hidden;background:transparent;padding:0}
    .v5 .featured .photo img{display:block;width:520px;max-width:100%;height:390px;object-fit:cover;object-position:center;border:0;margin:0}
    .v5 .featured q,.v5 .pull q{display:block;font-family:${display};font-style:italic;font-size:26px;line-height:1.22;quotes:none;margin:12px 8px 14px}
    .v5 .who{font-family:${ui};font-weight:700;font-size:14px;letter-spacing:.08em;text-transform:uppercase}
    .v5 .role{font-size:14px;margin-top:4px}
    .v5 .tag{display:inline-block;border:1px solid color-mix(in srgb, ${pal.ink} 28%, transparent);border-radius:100px;padding:5px 12px 4px;font-family:${ui};font-weight:700;font-size:13px;letter-spacing:.12em;text-transform:uppercase;margin-top:8px}
    .v5 .row{display:flex;align-items:center;gap:22px;margin-bottom:18px}
    .v5 .row q{display:block;font-size:18px;line-height:1.45;font-style:normal;quotes:none;margin:8px 0 12px}
    .v5 .stars{display:inline-flex;gap:3px;vertical-align:middle}
    .v5 .stat{font-family:${ui};font-weight:700;font-size:18px;text-align:center;margin:0 0 18px}
    .v5 .letter{padding:32px 48px 0;text-align:left}
    .v5 .letter > .sec-cta{padding:28px 0 28px}
    .v5 .letter .hello{font-family:${display};font-style:italic;font-size:28px;line-height:1;margin:0 0 18px}
    .v5 .letter p{font-size:19px;line-height:1.55;margin:0 0 16px}
    .v5 .pull{text-align:center;margin:24px 0 28px;padding:22px 8px;border-top:1px solid ${rgbaOf(pal.dark, .14)};border-bottom:1px solid ${rgbaOf(pal.dark, .14)}}
    .v5 .pull q{margin:0 0 12px}
    .v5 .pull cite{display:block;font-style:normal;font-family:${ui};font-weight:700;font-size:14px;letter-spacing:.08em;text-transform:uppercase}
    .v5 .close-wrap{position:relative;z-index:2;padding:36px 28px 56px;margin:0;background:transparent}
    .v5 .offer{background:${pal.cream};border-radius:24px;padding:36px 28px 32px;text-align:center;box-shadow:0 18px 40px ${rgbaOf(pal.dark, .18)};border:1px solid ${rgbaOf(pal.dark, .06)};color:${pal.ink}}
    .v5 .offer h2{font-family:${display};font-size:44px;font-weight:400;line-height:.96;margin:0 0 16px}
    .v5 .offer .cta{margin-top:8px}
    .v5 .foot-edge{display:block;margin:0 0 -2px;padding:0;line-height:0;background:transparent}
    .v5 .foot-edge .wave,.v5 .foot-edge .edge-scallop,.v5 .foot-edge .edge-bar{display:block;margin:0;padding:0;line-height:0;border:0;vertical-align:top}
    .v5 .footer{background:${pal.dark};color:${pal.onDark};border-radius:0;padding:48px 36px 36px;text-align:center;margin:0}
    .v5 .footer .logo-img{height:40px;margin:0 auto 20px}
    .v5 .footer .logo-img.invert{filter:brightness(0) invert(1)}
    .v5 .nav{font-family:${ui};font-weight:700;font-size:14px;letter-spacing:.12em;text-transform:uppercase;margin-bottom:20px}
    .v5 .nav span{opacity:.4;margin:0 9px}
    .v5 .socials{display:flex;justify-content:center;gap:16px;margin:0 0 20px}
    .v5 .socials a{width:32px;height:32px;display:flex;align-items:center;justify-content:center}
    .v5 .tagline{font-size:16px;margin-bottom:14px}
    .v5 .legal{font-size:14px;line-height:1.55;opacity:.7}
    .v5 .legal a{text-decoration:underline}
    .v5 .dark-head{background:${pal.dark};color:${pal.onDark};text-align:center;padding:20px 28px 32px;margin:0;overflow:hidden}
    .v5 .dark-head .announcement{color:${pal.accent};padding:0 0 0}
    .v5 .dark-head .display,.v5 .dark-head .subhead,.v5 .dark-head .code-label,.v5 .dark-head .code-pill{color:${pal.onDark}}
    .v5 .light-head{background:${pal.cream};color:${pal.ink};text-align:center;padding:20px 28px 32px;margin:0;overflow:hidden}
    .v5 .light-head .announcement{color:${pal.ink};padding:0}
    .v5 .photo-hero-mood{position:absolute;inset:0;background:radial-gradient(ellipse 80% 55% at 50% 78%,color-mix(in srgb, ${pal.accent} 22%, transparent),transparent 60%),linear-gradient(180deg,${pal.tint} 0%,${pal.cream} 58%,color-mix(in srgb, ${pal.dark} 70%, ${pal.cream}) 100%)}
    .v5 .photo-hero.mood-only .photo-hero-scrim-top{height:40%;background:linear-gradient(180deg,${rgbaOf(pal.cream, .9)} 0%,${rgbaOf(pal.cream, .6)} 70%,${rgbaOf(pal.cream, 0)} 100%)}
    .v5 .notebook{padding:28px 40px 32px;text-align:left;background:${pal.cream};background-image:repeating-linear-gradient(transparent,transparent 27px,color-mix(in srgb, ${pal.dark} 10%, transparent) 28px)}
    .v5 .notebook .tagline-type{display:inline-block;font-family:${ui};font-weight:700;font-size:13px;letter-spacing:.14em;text-transform:uppercase;background:${pal.cream};border:1.5px solid ${pal.ink};padding:6px 12px;transform:rotate(-2deg);box-shadow:3px 3px 0 ${pal.ink};margin-bottom:18px}
    .v5 .notebook h2{font-family:${display};font-weight:400;font-size:48px;line-height:.95;margin:0 0 16px}
    .v5 .notebook p{font-size:19px;line-height:1.55;margin:0}
    .v5 .notebook p::first-letter{font-family:${display};float:left;font-size:84px;line-height:.8;padding:4px 10px 0 0}
    .v5 .halftone{position:relative;padding:56px 22px 64px;color:${pal.dark};background-color:${pal.tint};background-image:radial-gradient(${rgbaOf(pal.dark, .13)} 1.2px,transparent 1.4px),linear-gradient(180deg,${pal.cream} 0%,${pal.tint} 38%,${pal.tint} 100%);background-size:15px 15px,100% 100%}
    .v5 .halftone h2,.v5 .halftone .kicker,.v5 .halftone .who{color:${pal.dark}}
    .v5 .halftone q{color:${pal.ink}}
    .v5 .bento{display:grid;grid-template-columns:1fr 1fr;gap:14px}
    .v5 .bento .use{flex-direction:column;gap:0;margin:0;background:${pal.cream};border-radius:22px;overflow:hidden}
    .v5 .bento .shot{width:100%;height:240px;flex:none}
    .v5 .bento .use>div:last-child{padding:16px 16px 18px}
    .v5 .slipwrap{padding:56px 34px 56px}
    .v5 .slip{position:relative;background:${pal.cream};border-radius:6px;padding:34px 34px 30px;text-align:center;border:2px solid ${pal.ink};box-shadow:8px 8px 0 ${pal.ink}}
    .v5 .slip .top{display:flex;justify-content:space-between;font-family:${ui};font-weight:700;font-size:13px;letter-spacing:.14em;text-transform:uppercase;border-bottom:1.5px dashed ${pal.ink};padding-bottom:14px;margin-bottom:18px}
    .v5 .slip h2{font-family:${display};font-size:52px;line-height:.9;font-weight:400;margin:0}
    .v5 .slip .codebig{display:inline-block;margin:20px 0 22px;font-family:${ui};font-weight:700;font-size:18px;letter-spacing:.2em;text-transform:uppercase;border:2.5px dashed ${pal.ink};border-radius:12px;padding:12px 24px 10px}
    .v5 .letter{position:relative;background:${pal.cream};margin:0 22px 8px;padding:44px 38px 40px;border-radius:4px;box-shadow:0 1px 0 ${rgbaOf(pal.dark, .08)},0 22px 40px ${rgbaOf(pal.dark, .12)};background-image:linear-gradient(90deg,transparent 0 30px,color-mix(in srgb, ${pal.accent} 35%, transparent) 30px 31.5px,transparent 31.5px)}
    .v5 .letterwrap{padding:6px 0 0;margin-top:-24px;position:relative;z-index:4}
  </style>${moduleCss(pal, { display, body, ui })}`;
}

function announcement(offer) {
  return `<div class="announcement">Use code ${esc(offer.code)} \u00b7 ${esc(offer.phrase)} your first order</div>`;
}
function logoImg(t, pal, variant) {
  // variant: 'forest' | 'cream' | 'invert'
  if (variant === 'cream' && t.logo_on_dark) return `<img class="logo-img" src="${esc(t.logo_on_dark)}" alt="${esc(t.name)}">`;
  if (t.logo && variant === 'cream') return `<img class="logo-img invert" src="${esc(t.logo)}" alt="${esc(t.name)}">`;
  if (t.logo) return `<img class="logo-img" src="${esc(t.logo)}" alt="${esc(t.name)}">`;
  const color = variant === 'cream' ? pal.onDark : pal.ink;
  return `<div class="logo-type" style="color:${color}">${esc(t.name)}</div>`;
}
function heroOffer(t, offer, cta) {
  return `<div class="hero-offer">
    <div class="code-row"><span class="code-label">Use code</span><span class="code-pill">${esc(offer.code)}</span></div>
    <a class="cta" href="${esc(t.url || '#')}">${esc(cta || 'Shop ' + offer.phrase)}</a>
  </div>`;
}
function stackHead(t, pal, offer, { onDark, kicker, headline, sub, cta, creamLogo }) {
  const wrap = onDark ? 'dark-head' : 'light-head';
  return `<div class="${wrap}">
    ${announcement(offer)}
    ${logoImg(t, pal, creamLogo || onDark ? 'cream' : 'forest')}
    ${kicker ? `<div class="kicker">${esc(kicker)}</div>` : ''}
    <h1 class="display">${headline}</h1>
    ${sub ? `<p class="subhead">${esc(sub)}</p>` : ''}
    ${heroOffer(t, offer, cta)}
  </div>`;
}
// Image-thin brands (hero_plan from the QA loop): heroes are quote-forward or typography-led in brand
// colours with the brand's real packshots composited. Real lifestyle photos are still used when present.
export function heroAllowsPhoto(t, src) {
  if (!src) return false;
  const k = qaNorm(src);
  if ((t.excluded_images || []).some(u => qaNorm(u) === k)) return false;
  const plan = t.hero_plan;
  if (!plan || plan.mode === 'photo') return true;
  return (plan.real || []).some(u => qaNorm(u) === k || k.endsWith(qaNorm(u)));
}
function heroVariant(t, kicker) {
  const plan = t.hero_plan || {};
  const quote = plan.quote || (plan.mode === 'quote-forward' ? quoteForHero(t) : null);
  if (quote && /saying|review|love|community|word|customer|proof/i.test(kicker || '')) return 'quote';
  return 'type';
}
function packshotsFor(t, n = 3, seed = 0) {
  const plan = t.hero_plan || {};
  const shots = (plan.packshots && plan.packshots.length ? plan.packshots : productsOf(t).map(p => p.image)).filter(Boolean);
  if (!shots.length) return [];
  const out = [];
  for (let k = 0; k < Math.min(n, shots.length); k++) out.push(shots[(seed + k) % shots.length]);
  return out;
}
export function typeHero(t, pal, offer, { kicker, headline, sub, cta, seed = 0, promo = true }) {
  const plan = t.hero_plan || {};
  const v = heroVariant(t, kicker);
  const quote = v === 'quote' ? (plan.quote || quoteForHero(t)) : null;
  const shots = packshotsFor(t, quote ? 1 : 3, seed);
  const stage = shots.length ? `<div class="th-stage th-n${shots.length}">${shots.map((u, i) => `<img class="th-shot th-shot-${i + 1}" src="${esc(u)}" alt="">`).join('')}</div>` : '';
  const offerBlock = promo ? heroOffer(t, offer, cta) : `<div class="hero-offer"><a class="cta" href="${esc(t.url || '#')}">${esc(cta)}</a></div>`;
  if (quote) {
    return `<div class="type-hero th-quote">${promo ? announcement(offer) : ''}${logoImg(t, pal, 'forest')}
      <div class="kicker">${esc(kicker || 'From A Customer')}</div>
      ${stars(pal.dark, Math.max(4, Math.min(5, Number(quote.rating) || 5)), 22)}
      <blockquote class="th-q">“${esc(quote.quote)}”</blockquote>
      <div class="th-who">${esc(quote.name)} · Verified buyer</div>
      <h1 class="display th-small">${headline}</h1>
      ${offerBlock}${stage}</div>`;
  }
  return `<div class="type-hero th-type">${promo ? announcement(offer) : ''}${logoImg(t, pal, 'forest')}
    ${kicker ? `<div class="kicker">${esc(kicker)}</div>` : ''}
    <h1 class="display">${headline}</h1>
    ${sub ? `<p class="subhead">${esc(sub)}</p>` : ''}
    ${offerBlock}${stage}</div>`;
}
function photoHero(t, pal, offer, { src, alt, kicker, headline, sub, cta, position }) {
  if (!heroAllowsPhoto(t, src)) return typeHero(t, pal, offer, { kicker, headline, sub, cta, seed: (kicker || '').length });
  const safe = src && !isCutoutAsset(t, src) ? src : '';
  return `<div class="photo-hero${safe ? '' : ' mood-only'}">
    ${safe ? `<img class="photo-hero-img" src="${esc(safe)}" alt="${esc(alt || '')}" style="object-position:${position || '50% 22%'}">` : '<div class="photo-hero-mood" aria-hidden="true"></div>'}
    <div class="photo-hero-scrim-top"></div>
    <div class="photo-hero-scrim-bottom"></div>
    <div class="photo-hero-content">
      ${announcement(offer)}
      ${logoImg(t, pal, 'forest')}
      ${kicker ? `<div class="kicker">${esc(kicker)}</div>` : ''}
      <h1 class="display">${headline}</h1>
      ${sub ? `<p class="subhead">${esc(sub)}</p>` : ''}
      ${heroOffer(t, offer, cta)}
    </div>
  </div>`;
}
function bleed(src, alt, pos) {
  if (!src) return '';
  return `<div class="hero-bleed"><img src="${esc(src)}" alt="${esc(alt || '')}" style="object-position:${pos || '50% 50%'}"></div>`;
}
function flowHero(src, alt, pal, { pos, from = 'dark', to } = {}) {
  if (!src) return '';
  const toColor = to || pal.cream;
  const fromCream = from === 'cream' || from === 'light';
  return `<div class="hero-flow${fromCream ? ' from-cream' : ''}">
    <img src="${esc(src)}" alt="${esc(alt || '')}" style="object-position:${pos || '50% 50%'}">
    <div class="hero-flow-fade ${fromCream ? 'light' : 'dark'}"></div>
    ${wave(toColor, 'up')}
  </div>`;
}
function secCta(t, cta) {
  return `<div class="sec-cta"><a class="cta" href="${esc(t.url || '#')}">${esc(cta)}</a></div>`;
}
function portrait(src, alt) {
  if (!src) return '';
  return `<div class="portrait"><img src="${esc(src)}" alt="${esc(alt || '')}"><div class="portrait-fade"></div></div>`;
}
function bridge(titleHtml, body) {
  return `<div class="bridge"><h2>${titleHtml}</h2>${body ? `<p>${esc(body)}</p>` : ''}</div>`;
}
function productRows(t, pal, limit = 2) {
  const ps = productsOf(t).slice(0, limit);
  if (!ps.length) return '';
  return ps.map((p, i) => `<div class="use${i % 2 ? ' reverse' : ''}">
    <div class="shot"><img src="${esc(p.image)}" alt="${esc(p.title)}"></div>
    <div>
      <div class="eyebrow">${esc(titleCase(p.type || 'Featured'))}</div>
      <h3>${esc(p.title)}</h3>
      <p>${esc(clipText(p.description, 220) || ('From the ' + (t.name || 'line') + ' lineup.'))}</p>
      <a class="cta" href="${esc(p.url || t.url || '#')}">Shop now</a>
    </div>
  </div>`).join('');
}
function reviewFeatured(r, pal, fallback) {
  if (!r) return '';
  const photo = reviewPhoto(r, fallback);
  return `<div class="featured">
    ${photo ? `<div class="photo"><img src="${esc(photo)}" alt="${esc(r.name || 'Customer review')}"></div>` : ''}
    ${stars(pal.ink)}
    <q>\u201C${esc(r.quote)}\u201D</q>
    <div class="who">${esc(r.name || 'Verified buyer')}</div>
    <div class="role">Verified buyer</div>
    ${r.product ? `<div class="tag">${esc(r.product)}</div>` : ''}
  </div>`;
}
function reviewRow(r, pal, fallback) {
  if (!r) return '';
  const photo = reviewPhoto(r, fallback);
  return `<div class="row">
    ${photo ? `<div class="rev-shot"><img src="${esc(photo)}" alt="${esc(r.name || 'Customer review')}"></div>` : ''}
    <div>
      ${stars(pal.ink, 5, 15)}
      <q>${esc(r.quote)}</q>
      <div class="who">${esc(r.name || 'Verified buyer')}</div>
      <div class="role">Verified buyer</div>
      ${r.product ? `<div class="tag">${esc(r.product)}</div>` : ''}
    </div>
  </div>`;
}
function benefitsBlock(t, pal, heading, kicker) {
  const mode = t.review_plan?.mode;
  if (mode === 'skip') return '';
  const stats = t.review_stats;
  const press = (t.press || []).filter(x => x && x.quote);
  const policies = t.policies || {};
  const bits = [];
  if (stats && (stats.average || stats.rating) && (stats.count || stats.reviews)) {
    const avg = stats.average || stats.rating;
    const n = stats.count || stats.reviews;
    bits.push(`<div class="review-row"><div class="copy"><q>Rated ${esc(String(avg))}/5 from ${esc(String(n))} reviews.</q><div class="who">Verified on the brand’s site</div></div></div>`);
  }
  for (const r of press.slice(0, 2)) {
    bits.push(`<div class="review-row"><div class="copy"><q>${esc(r.quote)}</q><div class="who">${esc(r.name || 'Press')}</div></div></div>`);
  }
  if (!bits.length) {
    // only the brand's own policy text; never a made-up promise
    const g = policies.guarantee || policies.returns || '';
    if (!g) { t.fallbacks = { ...(t.fallbacks || {}), reviews: 'skipped' }; return ''; }
    const text = String(g).replace(/^\s*(refund|return)s? policy\s*/i, '').replace(/\s+/g, ' ').trim().slice(0, 280);
    bits.push(`<div class="review-row"><div class="copy"><q>${esc(text)}</q><div class="who">From the ${esc(t.name)} policy page</div></div></div>`);
  }
  t.fallbacks = { ...(t.fallbacks || {}), reviews: bits.length && press.length ? 'press' : (stats ? 'stats' : 'benefits') };
  return `<div class="sec-head"><div class="kicker">${esc(kicker || 'Worth Knowing')}</div><h2>${h2(heading || 'The Promise Behind The Product')}</h2></div>${bits.join('')}`;
}
function reviewBlock(t, pal, emailIndex, count, heading, kicker) {
  if (t.review_plan?.mode === 'skip') return '';
  const revs = reviewsFor(t, emailIndex, count);
  if (!revs.length) return benefitsBlock(t, pal, heading, kicker);
  return `<div class="sec-head"><div class="kicker">${esc(kicker || 'From Real Customers')}</div><h2>${h2(heading || 'What People Are Saying')}</h2></div>${revs.map((r, i) => i === 0 ? reviewFeatured(r, pal) : reviewRow(r, pal)).join('')}`;
}
function offerClose(t, pal, offer, cta, heading) {
  return `<div class="close-wrap"><div class="offer">
    <h2>${h2(heading || `Your ${offer.phrase} Is Waiting.`)}</h2>
    <div class="code-row"><span class="code-label">Use code</span><span class="code-pill">${esc(offer.code)}</span></div>
    <a class="cta" href="${esc(t.url || '#')}">${esc(cta || 'Shop ' + offer.phrase)}</a>
  </div></div>`;
}
function socialIcons(t, pal) {
  const color = pal.onDark;
  const insta = `<svg width="20" height="20" viewBox="0 0 14 14" fill="none" aria-hidden="true"><rect x="1" y="1" width="12" height="12" rx="3" stroke="${color}" stroke-width="1.2"/><circle cx="7" cy="7" r="2.7" stroke="${color}" stroke-width="1.2"/><circle cx="10.4" cy="3.6" r="0.7" fill="${color}"/></svg>`;
  const tiktok = `<svg width="20" height="20" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M8.2 2v6.05a2.35 2.35 0 1 1-2-2.32" stroke="${color}" stroke-width="1.2" stroke-linecap="round"/><path d="M8.2 4.2c.7.9 1.8 1.55 3.1 1.7V7.4c-1.35-.1-2.5-.6-3.1-1.25" stroke="${color}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const web = `<svg width="20" height="20" viewBox="0 0 14 14" fill="none" aria-hidden="true"><circle cx="7" cy="7" r="5.1" stroke="${color}" stroke-width="1.2"/><path d="M3 7h8M7 2c1.5 1.8 2.2 3.5 2.2 5S8.5 10.2 7 12C5.5 10.2 4.8 8.5 4.8 7S5.5 3.8 7 2Z" stroke="${color}" stroke-width="1.2"/></svg>`;
  const socials = t.socials || {};
  const links = [
    { href: socials.instagram || socials.ig, label: 'Instagram', icon: insta },
    { href: socials.tiktok, label: 'TikTok', icon: tiktok },
    { href: socials.website || t.url, label: 'Website', icon: web },
  ].filter(x => x.href);
  if (!links.length && t.url) links.push({ href: t.url, label: 'Website', icon: web });
  if (!links.length) return '';
  return `<div class="socials">${links.map(l => `<a href="${esc(l.href)}" aria-label="${esc(l.label)}">${l.icon}</a>`).join('')}</div>`;
}
function footEdge(kind, pal) {
  const ink = pal.dark;
  let inner = '';
  if (kind === 'scallop') inner = `<div class="edge-scallop" style="height:28px;background:radial-gradient(circle at 50% 100%,${ink} 13px,transparent 13.5px) 0 0/28px 28px repeat-x"></div>`;
  else if (kind === 'wave') inner = `<svg class="wave" viewBox="0 0 600 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40 L0 18 Q150 40 300 16 T600 20 L600 40 Z" fill="${ink}"/></svg>`;
  else if (kind === 'zigzag') inner = `<svg class="wave" viewBox="0 0 600 28" preserveAspectRatio="none" aria-hidden="true"><path d="M0 28 L0 14 L25 4 L50 14 L75 4 L100 14 L125 4 L150 14 L175 4 L200 14 L225 4 L250 14 L275 4 L300 14 L325 4 L350 14 L375 4 L400 14 L425 4 L450 14 L475 4 L500 14 L525 4 L550 14 L575 4 L600 14 L600 28 Z" fill="${ink}"/></svg>`;
  else if (kind === 'checkered') inner = `<div class="edge-scallop" style="height:24px;background:repeating-linear-gradient(90deg,${ink} 0 24px,${pal.cream} 24px 48px)"></div>`;
  else if (kind === 'torn' || kind === 'deckle') inner = `<svg class="wave" viewBox="0 0 600 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40 L0 22 L18 26 L34 16 L52 24 L70 14 L92 22 L110 12 L128 20 L150 10 L170 22 L188 14 L210 24 L232 12 L250 20 L272 10 L294 22 L312 14 L334 24 L356 12 L376 20 L398 10 L420 22 L440 14 L462 24 L484 12 L504 20 L526 10 L548 22 L566 14 L584 22 L600 16 L600 40 Z" fill="${ink}"/></svg>`;
  else if (kind === 'clean') inner = '';
  else inner = `<svg class="wave" viewBox="0 0 600 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40 L0 18 Q150 40 300 16 T600 20 L600 40 Z" fill="${ink}"/></svg>`;
  return `<div class="foot-edge">${inner}<div class="edge-bar" style="height:2px;background:${ink};margin:0;padding:0;line-height:0"></div></div>`;
}
const FOOT_EDGES = ['scallop', 'torn', 'zigzag', 'wave', 'checkered', 'clean', 'wave', 'scallop'];
function foot(t, pal, offer, edge) {
  const host = (t.url || '').replace(/^https?:\/\//, '').replace(/\/$/, '') || t.name;
  const links = (t.nav && t.nav.length ? t.nav : [
    { label: 'Shop', href: t.url || '#' },
    { label: 'About', href: t.url || '#' },
    { label: 'Blog', href: t.url || '#' },
  ]);
  const nav = links.map((l, i) => `${i ? '<span>\u00b7</span>' : ''}<a href="${esc(l.href || t.url || '#')}">${esc(l.label)}</a>`).join('');
  const logo = t.logo_on_dark
    ? `<img class="logo-img" src="${esc(t.logo_on_dark)}" alt="${esc(t.name)}">`
    : (t.logo ? `<img class="logo-img invert" src="${esc(t.logo)}" alt="${esc(t.name)}">` : `<div class="logo-type" style="color:${pal.onDark};margin:0 0 20px">${esc(t.name)}</div>`);
  const tag = t.tagline || (t.description ? t.description.replace(/\s+/g, ' ').trim().slice(0, 72) : t.name);
  const rim = footEdge(edge || 'wave', pal);
  return `${rim}<div class="footer">
    ${logo}
    <div class="nav">${nav}</div>
    ${socialIcons(t, pal)}
    <div class="tagline">${esc(tag)}</div>
    <div class="legal">\u00A9 ${new Date().getFullYear()} ${esc(t.name)}. All rights reserved.<br>Sent because you signed up at ${esc(host)}. Offer: ${esc(offer.phrase)}, code ${esc(offer.code)}.<br><a href="#">Unsubscribe</a> \u00b7 <a href="#">Privacy Policy</a></div>
  </div>`;
}

function receiptClose(t, pal, offer, cta, heading) {
  return `<div class="slipwrap"><div class="slip">
    <div class="top"><span>Welcome Slip</span><span>No. 001</span></div>
    <h2>${h2(heading || `Your ${offer.phrase} Is Waiting.`)}</h2>
    <div class="codebig">${esc(offer.code)}</div>
    <a class="cta" href="${esc(t.url || '#')}">${esc(cta || 'Shop ' + offer.phrase)}</a>
  </div></div>`;
}
function notebookBridge(titleHtml, body, tag) {
  return `<div class="notebook">${tag ? `<span class="tagline-type">${esc(tag)}</span>` : ''}<h2>${titleHtml}</h2>${body ? `<p>${esc(body)}</p>` : ''}</div>`;
}
function w1(t, pal, offer, c) {
  const hero = safeHeroFor(t, 'welcome');
  const headline = headlineHtml(c.headline, `Here's ${offer.phrase} your first order.`);
  const sub = c.sub || `Fresh, everyday essentials from ${t.name}. You're in, and your welcome offer is ready.`;
  const cta = c.cta || `Shop ${offer.phrase}`;
  return photoHero(t, pal, offer, { src: hero, alt: t.name, kicker: 'Welcome', headline, sub, cta, position: '50% 22%' }) +
    notebookBridge(headlineHtml(null, 'Glad You Are Here.'), c.story || `${t.name} is glad you signed up. Here is a simple place to start, with your welcome offer ready to use.`, 'From the brand notebook') +
    wave(pal.tint, 'down', pal.cream) +
    `<div class="sec on-tint"><div class="kicker">Start Here</div><h2>${h2('A Place To Start')}</h2>${productRows(t, pal, 3)}</div>` +
    `<div class="halftone">${reviewBlock(t, pal, 0, 2, 'What People Are Saying', 'From Customers')}${secCta(t, cta)}</div>` +
    receiptClose(t, pal, offer, cta) + foot(t, pal, offer, 'scallop');
}

function w2(t, pal, offer, c) {
  const founder = t.founder || {};
  const name = c.founder_name || founder.name || t.name;
  const title = c.founder_title || founder.title || 'Founder';
  const photo = founderPhoto(t);
  const paras = letterParagraphs(t, c, 'welcome2');
  const first = name && name !== t.name ? `Hi, I'm ${name}. Here's Why I Started ${t.name}.` : `The Story Behind ${t.name}.`;
  const headline = headlineHtml(c.headline, first);
  const sub = c.sub || `A short story about how ${t.name} began, in ${name}'s words.`;
  const cta = c.cta || 'Shop now';
  const letter = `<p class="hello">Hi there,</p>` + paras.map(p => `<p>${esc(p)}</p>`).join('');
  const quote = c.quote ? `<div class="pull"><q>\u201C${esc(c.quote)}\u201D</q>${c.quote_attr ? `<cite>${esc(c.quote_attr)}</cite>` : ''}</div>` : '';
  const head = photo
    ? stackHead(t, pal, offer, { onDark: false, kicker: 'A Note From Our Founder', headline, sub, cta }) + portrait(photo, name)
    : photoHero(t, pal, offer, { src: safeHeroFor(t, 'lifestyle') || lifestyle(t), alt: name, kicker: 'A Note From Our Founder', headline, sub, cta, position: '50% 30%' });
  return head +
    `<div class="letterwrap"><div class="letter">${letter}${quote}<p class="who" style="margin-top:8px">${esc(name)}</p><p class="role">${esc(title)}, ${esc(t.name)}</p>${secCta(t, cta)}</div></div>` +
    wave(pal.tint, 'down', pal.cream) +
    `<div class="sec on-tint"><div class="kicker">Founder Picks</div><h2>${h2('A Place To Start')}</h2>${productRows(t, pal, 2)}</div>` +
    offerClose(t, pal, offer, cta) + foot(t, pal, offer, 'torn');
}

function w3(t, pal, offer, c) {
  const cta = c.cta || 'Shop now';
  const headline = headlineHtml(c.headline, isFoodBrand(t) ? `Why It Tastes Different.` : `Why People Switch To ${t.name}.`);
  const sub = c.sub || `Here is how ${t.name} actually differs from the usual option.`;
  const compare = Array.isArray(c.compare) && c.compare.length ? c.compare : (c.points || []).map(p => ({ them: 'The usual option', us: p.title || p.body }));
  const rows = (compare.length ? compare : [{ them: 'Made to sit on a shelf', us: 'Made to be used' }]).slice(0, 4);
  const cmp = `<div class="compare">
    <div class="cmp-head"><div>The Usual Option</div><div>${esc(t.name)}</div></div>
    ${rows.map(r => `<div class="cmp-row"><div>${esc(r.them || 'The usual option')}</div><div>${esc(r.us || '')}</div></div>`).join('')}
  </div>`;
  const hero = safeHeroFor(t, 'product');
  return photoHero(t, pal, offer, { src: hero, alt: t.name, kicker: "How We're Different", headline, sub, cta, position: '50% 40%' }) +
    bridge(headlineHtml(null, 'A Short Story About The Difference.'), c.story || sub) +
    wave(pal.tint, 'down', pal.cream) +
    `<div class="sec on-tint"><div class="kicker">The Difference</div><h2>${h2('Why We Do It This Way')}</h2>${cmp}${secCta(t, cta)}</div>` +
    wave(pal.cream, 'down', pal.tint) +
    `<div class="sec on-cream"><div class="kicker">The Lineup</div><h2>${h2('Start With These')}</h2>${productRows(t, pal, 2)}</div>` +
    wave(pal.tint, 'down', pal.cream) +
    `<div class="halftone">${reviewBlock(t, pal, 2, 2, 'They Can Tell The Difference', 'What People Notice')}${secCta(t, cta)}</div>` +
    offerClose(t, pal, offer, cta) + foot(t, pal, offer, 'zigzag');
}

function w4(t, pal, offer, c) {
  const cta = c.cta || 'Shop now';
  const headline = headlineHtml(c.headline, vocab(t).w4Head);
  const sub = c.sub || `A simple way to use ${t.name}, from the first step to the last.`;
  const steps = (Array.isArray(c.steps) && c.steps.length ? c.steps : [
    { title: 'Pick Your Starting Point', body: 'Choose a bestseller, or the product that matches how you actually live.' },
    { title: 'Make It Part Of The Routine', body: 'Use it the simple way it was designed, without a complicated ritual.' },
    { title: 'Come Back For More', body: 'When you run out, refill or reorder so it stays in easy reach.' },
  ]).slice(0, 4);
  const hero = safeHeroFor(t, 'kitchen');
  return photoHero(t, pal, offer, { src: hero, alt: t.name, kicker: 'Product Education', headline, sub, cta, position: '50% 55%' }) +
    bridge(headlineHtml(null, 'From The First Use To The Last.'), c.story || sub) +
    wave(pal.dark, 'down', pal.cream) +
    `<div class="sec on-dark" style="text-align:center"><div class="kicker">Three Steps</div><h2>${headlineHtml(null, 'How To Use It.')}</h2>
      <div class="steps">${steps.map((s, i) => `<div class="step"><div class="num">${String(i + 1).padStart(2, '0')}</div><div><h3>${esc(titleCase(s.title))}</h3><p>${esc(s.body)}</p></div></div>`).join('')}</div>
      ${secCta(t, cta)}
    </div>` +
    wave(pal.tint, 'down', pal.dark) +
    `<div class="sec on-tint"><div class="kicker">The Products</div><h2>${h2('Keep Them Close')}</h2>${productRows(t, pal, 2)}</div>` +
    wave(pal.cream, 'down', pal.tint) +
    `<div class="halftone">${reviewBlock(t, pal, 3, 2, "Here's How People Actually Use It", 'From Real Customers')}${secCta(t, cta)}</div>` +
    offerClose(t, pal, offer, cta) + foot(t, pal, offer, 'wave');
}

function w5(t, pal, offer, c) {
  const cta = c.cta || 'Shop now';
  const stats = t.review_stats || {};
  const avg = stats.average ? Number(stats.average).toFixed(1) : '';
  const count = stats.count ? Number(stats.count).toLocaleString('en-US') : '';
  const headline = headlineHtml(c.headline, avg ? `${avg} ${vocab(t).starsLine}` : 'Loved By People Who Already Bought In.');
  const sub = c.sub || (count ? `${count} reviews from real customers.` : `Here's what people notice first about ${t.name}.`);
  const statLine = (avg && count) ? `<div class="stat">${esc(avg)} average \u00b7 ${esc(count)} reviews</div>` : '';
  const hero = safeHeroFor(t, 'social');
  return photoHero(t, pal, offer, { src: hero, alt: 'Customer love', kicker: 'What People Are Saying', headline, sub, cta, position: '50% 40%' }) +
    `<div class="bridge">${statLine}<h2>${h2(reviewBridgeTitle(t))}</h2><p>${esc(c.story || (reviewsOf(t).length ? `These are verbatim notes from people who already bought ${t.name}.` : `What changes when people make the switch to ${t.name}.`))}</p></div>` +
    wave(pal.tint, 'down', pal.cream) +
    `<div class="halftone">${reviewBlock(t, pal, 4, 4, "Here's The Word", 'Community Love')}${secCta(t, cta)}</div>` +
    wave(pal.cream, 'down', pal.tint) +
    `<div class="sec on-cream"><div class="kicker">Shop What They Bought</div><h2>${h2('The Products Behind The Reviews')}</h2>${productRows(t, pal, 2)}</div>` +
    offerClose(t, pal, offer, cta) + foot(t, pal, offer, 'checkered');
}

function w6(t, pal, offer, c) {
  const cta = c.cta || 'Shop bestsellers';
  const headline = headlineHtml(c.headline, "Can't Decide? Start Here.");
  const sub = c.sub || `The bestsellers and bundles people come back for, plus a little more from the people who already bought in.`;
  return photoHero(t, pal, offer, { src: safeHeroFor(t, 'bundle'), alt: 'Bestsellers', kicker: 'Bestsellers', headline, sub, cta, position: '50% 45%' }) +
    bridge(h2('A Simple Place To Start'), c.story || `If you are not sure where to begin, start with what people already love.`) +
    wave(pal.tint, 'down', pal.cream) +
    `<div class="sec on-tint"><div class="kicker">The Lineup</div><h2>${h2('Why These Win')}</h2><div class="bento">${productRows(t, pal, 4)}</div></div>` +
    wave(pal.cream, 'down', pal.tint) +
    `<div class="halftone">${reviewBlock(t, pal, 5, 3, 'More From The Community', 'From Customers')}${secCta(t, cta)}</div>` +
    offerClose(t, pal, offer, cta) + foot(t, pal, offer, 'clean');
}

function w7(t, pal, offer, c) {
  const cta = c.cta || 'Redeem now';
  const headline = headlineHtml(c.headline, "Still Deciding? Let's Talk It Through.");
  const sub = c.sub || `A little reminder: ${offer.phrase} with code ${offer.code}. Here are the questions people ask first.`;
  const faqs = (Array.isArray(c.faqs) && c.faqs.length >= 3 ? c.faqs : [
    { q: `Is the welcome code still active?`, a: `Yes. Use ${offer.code} at checkout for ${offer.phrase}.` },
    { q: 'What should I get if I am just starting?', a: 'Start with a bestseller below, or reply and we will help you pick.' },
    { q: 'What if it is not the right fit?', a: 'Just reply to this email. A real person will help you make it right.' },
    { q: 'Can I use the offer on a refill or a set?', a: `Yes, ${offer.phrase} applies to your first order, including sets and refills when they are in the shop.` },
  ]).slice(0, 4);
  const sms = `<div class="thread"><div class="thread-top">Texts with ${esc(t.name)}</div>${faqs.map(f => `<div class="bubble in">${esc(f.q)}</div><div class="bubble out">${esc(f.a)}</div>`).join('')}</div>`;
  return photoHero(t, pal, offer, { src: safeHeroFor(t, 'faq'), alt: t.name, kicker: 'A Quick Check-In', headline, sub, cta, position: '50% 22%' }) +
    bridge(h2('Before The Offer Ends'), c.story || `This is a friendly nudge that your welcome offer is still good, and a simple way to get your questions answered.`) +
    wave(pal.dark, 'down', pal.cream) +
    `<div class="sec on-dark" style="text-align:center"><div class="kicker">The Questions People Ask</div><h2>${headlineHtml(null, 'A Few Texts, Answered.')}</h2>${sms}${secCta(t, cta)}</div>` +
    wave(pal.tint, 'down', pal.dark) +
    `<div class="sec on-tint"><div class="kicker">Worth A Look</div><h2>${h2('Bestsellers You Might Miss')}</h2>${productRows(t, pal, 2)}</div>` +
    (reviewsFor(t, 6, 1)[0] ? wave(pal.cream, 'down', pal.tint) + `<div class="halftone">${reviewBlock(t, pal, 6, 1, 'Still Worth Hearing', 'From A Customer')}${secCta(t, cta)}</div>` : `<div class="on-cream" style="height:8px"></div>`) +
    offerClose(t, pal, offer, cta) + foot(t, pal, offer, 'wave');
}

function w8(t, pal, offer, c) {
  const cta = c.cta || 'Shop now';
  const founder = t.founder || {};
  const name = c.founder_name || founder.name || t.name;
  const headline = headlineHtml(c.headline, 'One Last Note. Your Offer Is Still Here.');
  const sub = c.sub || `Just a quick swing-in to say your welcome offer is still here. Use code ${offer.code} for ${offer.phrase}.`;
  const fallbackBody = [
    `Just wanted to quickly swing in. I know your inbox is probably full, so I will keep this short.`,
    `Just so you know, you still have ${offer.phrase} waiting with code ${offer.code}. Whether you start with a favorite or want a hand picking, it is there when you are ready.`,
    `If you have any questions at all, just reply to this email. A real person will see it, and I would love to help.`,
  ];
  const note = (letterParagraphs(t, { ...c, body: (Array.isArray(c.body) && c.body.length ? c.body : [c.note, c.story, ...fallbackBody].filter(Boolean)) }, 'welcome8') || fallbackBody).slice(0, 4);
  const photo = founderPhoto(t);
  const head = photo
    ? stackHead(t, pal, offer, { onDark: false, kicker: 'Last Call From The Founder', headline, sub, cta }) + portrait(photo, name)
    : photoHero(t, pal, offer, { src: safeHeroFor(t, 'lifestyle') || lifestyle(t), alt: name, kicker: 'Last Call From The Founder', headline, sub, cta, position: '50% 30%' });
  return head +
    `<div class="letterwrap"><div class="letter">
      <p class="hello">Hey,</p>
      ${note.map(p => `<p>${esc(p)}</p>`).join('')}
      <p class="who" style="margin-top:10px">${esc(name)}</p>
      <p class="role">${esc(c.founder_title || founder.title || 'Founder')}, ${esc(t.name)}</p>
      ${secCta(t, cta)}
    </div></div>` +
    wave(pal.tint, 'down', pal.cream) +
    `<div class="sec on-tint"><div class="kicker">Founder Picks</div><h2>${h2('A Last Look At The Favorites')}</h2>${productRows(t, pal, 2)}</div>` +
    offerClose(t, pal, offer, cta, 'Your Last Chance On This Offer.') + foot(t, pal, offer, 'scallop');
}

// Insert the email's signature body module (variation.js) right before the closing offer, and drop any
// review wash left with nothing but a button (review modules are skipped when there are no real reviews).
export function withSignature(inner, sigHtml) {
  let out = inner.replace(/<div class="halftone">\s*(<div class="sec-cta">[\s\S]*?<\/div>)\s*<\/div>/g, '');
  if (!sigHtml) return out;
  const marks = ['<div class="close-wrap">', '<div class="slipwrap">', '<div class="footer'];
  for (const m of marks) { const at = out.lastIndexOf(m); if (at >= 0) return out.slice(0, at) + sigHtml + out.slice(at); }
  return out + sigHtml;
}
export function welcomeV5Html(t, offer, copy, i) {
  const pal = palOf(t);
  const c = slot(copy, i);
  const inner = [w1, w2, w3, w4, w5, w6, w7, w8][i](t, pal, offer, c);
  const mod = (t._modules && t._modules.welcome && t._modules.welcome[i]) || null;
  const sig = mod ? signatureModuleHtml(mod, t, pal, offer, { flow: 'welcome', index: i, copy: c, esc, h2, stars, productsOf, usableReviews: () => reviewsOf(t) }) : '';
  return `<div class="v5 v5-${i + 1}${mod ? ' sig-' + mod.module : ''}">${css(t, pal)}${withSignature(inner, sig)}</div>`;
}

export {
  palOf, rgbaOf, productsOf, reviewsOf, reviewsFor, uniqueLifestyle, heroFor, safeHeroFor, isCutoutAsset,
  lifestyle, productHero, founderPhoto, titleCase, headlineHtml, h2, clipText,
  wave, css, announcement, logoImg, heroOffer, stackHead, photoHero, bleed, flowHero, footEdge, FOOT_EDGES, receiptClose, notebookBridge,
  secCta, portrait, bridge, productRows, reviewFeatured, reviewRow, reviewBlock,
  offerClose, foot, stars, slot
};
