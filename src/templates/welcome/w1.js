// LOCKED WELCOME #1 TEMPLATE. Source of truth: the hand-built Graza Welcome Email 1 (graza-welcome-1-v3: shots/graza-welcome-1-v3.html),
// templatized. Same section order, spacing and type scale (kicker 24, display 50 in three lines, sub 15, code pill 13, CTA 13 with 16/36 padding,
// intro h2 40, values rule, 240x300 rounded product shots in flipped rows, 360x420 set spotlight, offer card over a 40px-radius deep footer).
//   offer bar -> full-bleed hero (logo, 'Welcome to {Brand}', the offer in plain words, sub, code pill + CTA over the TOP; product cut-outs
//   across the bottom on a soft brand gradient) -> curved join into a short, fixed 'Glad You're Here' note -> curved join into 'A Place To Start'
//   (values rule, two flipped product rows on soft tiles, set spotlight or two aligned cards) -> curved join into reviews (real ones, else
//   ratings, press, benefits) -> offer card over a deep footer. Sections overlap with soft curved edges, never hard blocks.
// Deliberate departures from Graza (the owner's later rules): no photo with people, no shadows, copy never over products, reviews section added.
// W1 = offer only, bridge into the products, then reviews. No brand story. No people. No shadows, glows or blue-tinted tiles.
// Brand slots: palette, real heading/body fonts (@font-face files when the scrape found them), logo, real product photos (cleaned to
// cut-outs in the page), real reviews. DeepSeek writes ONLY the short slot copy (w1CopyPrompt, one call).
// Deterministic checks run in the page (button alignment, image-in-frame, copy never touches products, width, min font) and come back
// as dashboard QA rows (w1Checks).
import { esc, shortName, normalizeQuote, quoteKey } from '../../util.js';
import { brandPalette, mix, contrast, hexRgb, isNeutral } from '../../brand-palette.js';
import { repairFontFaces, safeBodyFonts } from '../../palette.js';
import { offerAmount, offerCta, offerWords } from '../../popup-v2.js';
import { popupTokens } from '../popup/index.js';
import { POPUP_LIB_SRC } from '../popup/lib-src.js';
import { W1_LIB_SRC } from './w1-lib.js';
import { footerHtml } from '../blocks/footer.js';
import { bestProductImage, cutScore, pickHeroPhotos } from '../../assets/rank-view.js';
import { galleryOf } from '../../asset-profile.js';
import { featurable, catalogMedian, brandHidden, fitText, cleanTitle } from '../../catalog-guard.js';

export const W1_W = 600;
const NOT_A_SINGLE = /\b(set|duo|trio|bundle|pack|kit|collection|flight|box|case|gift ?card|e-?gift|hat|beanie|cap|tote|bag|sticker|poster|shirt|tee|hoodie|sock|bottle opener|sample|insurance|shipping|tip)\b/i;
const NEVER = /\b(gift ?card|e-?gift|insurance|shipping|route|tip|donation|sample)\b/i;

const dollars = (p) => { const n = Number(p); return Number.isFinite(n) && n > 0 && n < 1000 ? '$' + (Number.isInteger(n) ? n : n.toFixed(2)) : ''; };
const titleCase = (s) => String(s || '').toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; const cut = s.slice(0, n + 1); const sp = cut.lastIndexOf(' '); return (sp > n * 0.6 ? cut.slice(0, sp) : s.slice(0, n)).replace(/[,;:\s]+$/, ''); };
const noDashes = (s) => String(s || '').replace(/[\u2014\u2013\u2012\u2015]/g, ', ').replace(/\s+,/g, ',').replace(/[ \t]{2,}/g, ' ').trim();
// v83: never a sentence cut in half: the first sentence when it fits, else a clean clause, else '' (the slot is left out)
const firstSentence = (s, n) => { const t = String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); const m = t.match(/^(.+?[.!?])(\s|$)/); return fitText(m ? m[1] : t, n); };
const smallUrl = (u) => /cdn\.shopify\.com|\/cdn\/shop\//.test(u) ? (/([?&])width=\d+/.test(u) ? u.replace(/([?&])width=\d+/, '$1width=700') : u + (u.includes('?') ? '&' : '?') + 'width=700') : u;

// ---------- offer strings (only ever from the offer object, never invented) ----------
export function offerBits(offer = {}) {
  const amount = offerAmount(offer);            // "30% OFF", "$25 OFF", "A FREE GIFT"
  const type = offer.type || (offer.pct ? 'percent' : 'percent');
  const off = /\boff$/i.test(amount);
  const ow = offerWords(offer);
  // v242: an absent value never reads "AN OFFER WITH YOUR FIRST ORDER" / "Shop My Offer"
  if (ow.absent) return { amount, amountTitle: 'Your Welcome Offer', type, code: String(offer.code || '').trim().toUpperCase(), tail: '', bar: 'UNLOCK YOUR WELCOME OFFER', cta: ow.shopCta, absent: true };
  const tail = off ? 'Your First Order' : 'With Your First Order';
  return {
    amount, amountTitle: titleCase(amount), type, code: String(offer.code || '').trim().toUpperCase(), tail,
    bar: `${amount} ${off ? 'YOUR FIRST ORDER' : 'WITH YOUR FIRST ORDER'}`,
    cta: `Shop ${offerCta(offer)}`,
  };
}

// ---------- product picks ----------
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// ranks (optional, from the vision ranker): the best-scoring photo of each product becomes its image, and products whose photo scores well as
// a cut-out sort ahead of those whose photo does not. With no ranks this is exactly the scrape-order logic.
export function rankProducts(t, heroSku = '', ranks = null) {
  const seen = new Set(); const out = [];
  // v83: never feature $0 / customizer / gift-card / PR-box SKUs or a price that is absurd for this catalogue (e.g. $576 when the median is $24)
  const med = catalogMedian(t.products || []);
  const list = (t.products || []).filter((p) => p && !p.hidden && p.image && !NEVER.test(`${p.title} ${p.handle || ''}`) && featurable(p, med));
  const hs = norm(heroSku);
  const best = new Map();
  if (ranks) list.forEach((p) => { const b = bestProductImage(p, ranks); best.set(p, b); });
  const bonus = (p) => { if (!ranks) return 0; const b = best.get(p); const s = cutScore(ranks, b.url); return s == null ? 0 : s >= 0 ? s * 1.2 : -15; };
  const score = (p, i) => (hs && norm(p.title) === hs ? 100 : 0) + (p.bestseller ? 30 : 0) + (p.featured ? 12 : 0) + (Number(p.price) > 0 ? 3 : 0) + bonus(p) - (brandHidden(p) ? 25 : 0) - i * 0.01;
  list.map((p, i) => ({ p, s: score(p, i) })).sort((a, b) => b.s - a.s).forEach(({ p }) => {
    const k = norm(shortName(p.title)) || norm(p.title); if (seen.has(k)) return; seen.add(k);
    const b = best.get(p); out.push(b && b.changed ? { ...p, image: b.url, _picked_from: b.from } : p);
  });
  return out;
}
// hero: 3 single products (centre = best seller); rows: 2 products; cards: 2 or 4 more (sets and bundles welcome here)
export function pickLineup(t, heroSku = '', ranks = null) {
  const ranked = rankProducts(t, heroSku, ranks);
  const singles = ranked.filter((p) => !NOT_A_SINGLE.test(`${p.title} ${p.handle || ''}`));
  if (ranked.length === 1) {
    // single-SKU brand: hero and the one feature row show the product from different gallery angles; no cards, no padding
    const p = ranked[0]; const g = galleryOf(p, ranks);
    return { hero: [{ ...p, image: g[0] }], rows: [{ ...p, image: g[1 % g.length] }], spot: null, cards: [], all: ranked, single: true, heroPhotos: ranks ? pickHeroPhotos(ranks) : [], swapped: ranked.filter((x) => x._picked_from).map((x) => shortName(x.title)) };
  }
  const rows = (singles.length >= 2 ? singles : ranked).slice(0, 2);
  const heroSrc = singles.length ? singles : ranked;
  const h3 = heroSrc.slice(0, 3);
  const hero = h3.length === 3 ? [h3[1], h3[0], h3[2]] : h3.length === 2 ? [h3[1], h3[0]] : h3;
  const used = new Set(rows.map((p) => p.id ?? p.handle ?? p.title));
  const rest = ranked.filter((p) => !used.has(p.id ?? p.handle ?? p.title));
  const setLike = rest.find((p) => NOT_A_SINGLE.test(`${p.title} ${p.handle || ''}`) && !/\b(case|hat|beanie|cap|tote|bag|sticker|poster|shirt|tee|hoodie|sock|opener|gift ?card)\b/i.test(p.title) && !(Number(p.price) > 300));
  const spot = setLike || null;
  // Graza's third module is the set spotlight; with no set in the catalogue it becomes two aligned product cards
  const left = rest.filter((p) => p !== spot);
  const cards = spot ? [] : left.slice(0, left.length >= 2 ? 2 : 0);
  return { hero, rows, spot, cards, all: ranked, heroPhotos: ranks ? pickHeroPhotos(ranks) : [], swapped: ranked.filter((p) => p._picked_from).map((p) => shortName(p.title)) };
}
export function pickReviews(t, n = 2, { photos = false } = {}) {
  const out = []; const seen = new Set();
  for (const r of (t.reviews || [])) {
    const q = normalizeQuote(r?.quote); if (q.length < 40) continue;
    if (r.rating != null && Number(r.rating) < 4) continue;
    const key = quoteKey(q); if (seen.has(key)) continue; seen.add(key);
    const qq = fitText(q, 300); if (!qq || qq.length < 40) continue; // whole sentences only: a review never stops mid-sentence
    out.push({ quote: qq, name: clip(String(r.name || '').replace(/^[\s\-–—]+/, ''), 28), rating: Math.max(1, Math.min(5, Math.round(Number(r.rating) || 5))), ...(photos ? { photo: String(r.photo || r.image || ''), product: clip(r.product || '', 28) } : {}) });
    if (out.length >= n) break;
  }
  return out;
}
export function proofMode(t) {
  if (pickReviews(t).length) return 'quotes';
  const s = t.review_stats; const rating = Number(s?.rating ?? s?.average), count = Number(s?.count ?? s?.total);
  if (s && rating > 0 && rating <= 5 && count > 0) return 'stats';
  if ((t.press || []).filter(Boolean).length) return 'press';
  return 'benefits';
}

// ---------- copy (one DeepSeek call; deterministic fallback; never invents) ----------
export function defaultCopy(t, offer, lineup) {
  const b = offerBits(offer);
  const rows = lineup.rows.map((p) => ({ eyebrow: clip(p.type || (p.bestseller ? 'Bestseller' : ''), 24), blurb: firstSentence(p.description, 120), cta: 'Shop Now' }));
  return {
    sub: clip(t.tagline || '', 80), note_title: "Glad You're Here", note_line: '',
    intro_title: 'A Place To Start', intro_body: '', values: [], values_note: '',
    set: lineup.spot ? { eyebrow: 'The Set', blurb: firstSentence(lineup.spot.description, 120), cta: 'Shop the Set' } : null,
    rows, reviews_title: 'From Customers', benefits: [], offer_title: `${b.amountTitle} Is Waiting`, _source: 'default',
  };
}
export function w1CopyPrompt({ brand, offer, brief = '', icp = '', voice = '', tagline = '', lineup, proof }) {
  const b = offerBits(offer);
  const prod = (p) => ({ title: shortName(p.title), type: p.type || '', tags: (p.tags || []).slice(0, 5), about: firstSentence(p.description, 220) });
  return [
    { role: 'system', content: 'You write the short copy slots for ONE welcome email template. Output JSON only. Plain, specific, human. No dashes, no emojis, no exclamation marks. Use ONLY the facts given: never invent ingredients, claims, numbers, awards, reviews or deadlines. Headings in Title Case.' },
    { role: 'user', content: `Brand: ${brand}. Tagline: ${tagline || 'n/a'}. Offer (fixed, do not restate numbers except in the code): ${b.amount}, code ${b.code}.
${brief ? `Brief from the sender (highest priority): ${String(brief).slice(0, 700)}\n` : ''}${icp ? `Who buys: ${String(icp).slice(0, 300)}\n` : ''}${voice ? `Voice: ${String(voice).slice(0, 200)}\n` : ''}This email is W1: offer only, a bridge into the products, then reviews. No brand story, no about-us.
Row products (in order): ${JSON.stringify(lineup.rows.map(prod))}${lineup.spot ? `\nSet spotlight product: ${JSON.stringify(prod(lineup.spot))}` : ''}
Return JSON: {"sub":"one short line under the Welcome headline, max 60 chars, about what the brand makes (no offer, no digits)","note_line":"one friendly sentence welcoming them, max 110 chars, NO digits or offer (the offer sentence is added for you)","intro_title":"max 24 chars, e.g. A Place To Start","intro_body":"one sentence bridging into the products, max 140 chars","values":["exactly 3 short proof words from the products' own facts, max 22 chars each"],"values_note":"one short line under the values, from product facts, max 44 chars",${lineup.spot ? '"set":{"eyebrow":"max 16 chars","blurb":"one sentence about this set from its facts, max 120 chars","cta":"max 18 chars"},' : ''}"rows":[${lineup.rows.map(() => '{"eyebrow":"max 24 chars","blurb":"one sentence about THIS product from its facts, max 120 chars","cta":"Shop the <product noun>, max 18 chars"}').join(',')}],"reviews_title":"max 28 chars, ${proof === 'quotes' ? 'about what customers say' : 'about why people choose it'}","benefits":${proof === 'benefits' ? '[{"title":"max 22 chars","body":"max 90 chars, from product facts only"}, x3]' : '[]'},"offer_title":"closing line above the code, max 32 chars"}` },
  ];
}
const okText = (s, n) => typeof s === 'string' && s.trim().length > 0 && s.trim().length <= n + 6;
export function normalizeCopy(raw, t, offer, lineup) {
  const d = defaultCopy(t, offer, lineup);
  if (!raw || typeof raw !== 'object') return d;
  const c = { ...d, _source: 'deepseek' };
  const ct = (s, n) => { const x = noDashes(String(s || '')).replace(/[!]/g, '.').trim(); return x.length <= n + 8 ? x : (fitText(x, n) || fitText(x, n, { heading: true })); };
  if (okText(raw.sub, 60) && !/[\d%$]/.test(raw.sub)) c.sub = ct(raw.sub, 66);
  if (okText(raw.note_line, 110) && !/[\d%$]/.test(raw.note_line)) c.note_line = ct(raw.note_line, 120);
  if (okText(raw.intro_title, 24)) c.intro_title = ct(raw.intro_title, 28);
  if (okText(raw.intro_body, 140)) c.intro_body = ct(raw.intro_body, 150);
  const corpus = norm([t.about_text, t.description, t.tagline, ...(t.products || []).flatMap((p) => [p.title, p.description, ...(p.tags || [])])].join(' '));
  const vals = (Array.isArray(raw.values) ? raw.values : []).map((v) => ct(v, 22)).filter((v) => v && v.split(/\s+/).length <= 4 && (!/\d/.test(v) || corpus.includes(norm(v))));
  if (vals.length >= 3) c.values = vals.slice(0, 3);
  if (okText(raw.values_note, 44) && !/\d/.test(raw.values_note)) c.values_note = ct(raw.values_note, 48);
  if (lineup.spot) { const r = raw.set || {}; c.set = { eyebrow: okText(r.eyebrow, 16) ? ct(r.eyebrow, 18) : 'The Set', blurb: okText(r.blurb, 120) ? ct(r.blurb, 130) : c.set.blurb, cta: okText(r.cta, 18) ? ct(r.cta, 20) : 'Shop the Set' }; }
  c.rows = lineup.rows.map((p, i) => { const r = (raw.rows || [])[i] || {}; const dr = d.rows[i]; return { eyebrow: okText(r.eyebrow, 24) ? ct(r.eyebrow, 26) : dr.eyebrow, blurb: okText(r.blurb, 120) ? ct(r.blurb, 130) : dr.blurb, cta: okText(r.cta, 18) ? ct(r.cta, 20) : dr.cta }; });
  if (okText(raw.reviews_title, 28)) c.reviews_title = ct(raw.reviews_title, 30);
  const ben = (Array.isArray(raw.benefits) ? raw.benefits : []).filter((b) => b && okText(b.title, 22) && okText(b.body, 90)).map((b) => ({ title: ct(b.title, 24), body: ct(b.body, 96) }));
  if (ben.length >= 3) c.benefits = ben.slice(0, 3);
  if (okText(raw.offer_title, 32)) c.offer_title = ct(raw.offer_title, 34);
  return c;
}

// ---------- brand tokens ----------
// v83: emails load the brand's real font files (repaired candidates for older scrapes) with a close Google stand-in behind them, so a dead
// font file never drops the render to the system fallback (DejaVu in Browser Rendering). The pop-ups keep their own tokens.
const STAND_IN = { serif: { disp: 'Libre Caslon Text', body: 'Source Serif 4' }, sans: { disp: 'Hanken Grotesk', body: 'Hanken Grotesk' } };
function withStandIn(stack, fam) { const q = `'${fam}',`; if (String(stack).includes(q)) return stack; const i = String(stack).search(/system-ui|Georgia|-apple-system/); return i < 0 ? stack + `,${q.slice(0, -1)}` : stack.slice(0, i) + q + stack.slice(i); }
export function emailFontTokens(t, base) {
  const out = {}; const fams = [];
  const dc = base.dispCat === 'serif' ? 'serif' : 'sans'; const bc = (t.fonts?.body?.category === 'serif') ? 'serif' : 'sans';
  if (base.hasDispFace) { out.dispStack = withStandIn(base.dispStack, STAND_IN[dc].disp); fams.push(STAND_IN[dc].disp); }
  if (base.hasBodyFace) { out.bodyStack = withStandIn(base.bodyStack, STAND_IN[bc].body); fams.push(STAND_IN[bc].body); }
  if (fams.length) {
    const extra = [...new Set(fams)].map((f) => 'family=' + encodeURIComponent(f).replace(/%20/g, '+') + ':ital,wght@0,400;0,500;0,600;0,700;1,400').join('&');
    out.href = base.href ? base.href.replace('&display=swap', '') + '&' + extra + '&display=swap' : 'https://fonts.googleapis.com/css2?' + extra + '&display=swap';
  }
  return out;
}
export function w1Tokens(t) {
  const tf = { ...t, fonts: safeBodyFonts(repairFontFaces(t.fonts, t)) }; // t57 v229: never a heavy display face on email body copy
  const base0 = popupTokens(tf);
  const base = { ...base0, ...emailFontTokens(tf, base0) };
  const pal = brandPalette(t);
  const paper = pal.paper, ink = contrast(pal.deep, paper) >= 4.5 ? pal.deep : '#111111';
  const chroma = (h) => { const c = hexRgb(h); return c ? Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) : 0; };
  // v83 colour system (Graza alternates cream, sage, tan and deep olive; the CTA colour is only ever the buttons):
  //   paper  cream page            tint  the brand's own light colour (sections only, never product tiles)
  //   sand   warm neutral (product tiles + alternate sections)        deep  the brand's dark ink (one dark section per email, cream type)
  // wash / wash2 keep their names for the existing blocks: wash = sand (tiles), wash2 = tint (light sections).
  const tintSrc = pal.tint && !isNeutral(pal.tint) ? pal.tint : (!isNeutral(pal.primary || '') ? mix(pal.primary, paper, 0.16) : mix(ink, paper, 0.06));
  const tint = contrast(ink, tintSrc) >= 7 ? tintSrc : mix(tintSrc, paper, 0.5);
  const sand = mix('#E6DAC6', paper, 0.42);
  const wash = sand;
  const wash2 = tint;
  const heroTop = mix(sand, paper, 0.35); // products sit on warm neutrals only: the brand tint never sits behind a product
  const hF = t.fonts?.display || t.fonts?.heading; const faces = (hF && hF.faces) || [];
  const hasItalic = faces.length ? faces.some((x) => /ital|obli/i.test(String(x.style))) : base.dispWeight === 400;
  return { ...base, paper, ink, wash, wash2, tint, sand, heroTop, deep: ink, onDeep: paper, chroma: chroma(base.pop), hasItalic };
}

// ---------- html ----------
const A = (u, abs) => (u ? abs(u) : '');
function css(k, o) {
  const { paper, ink, pop, popInk, wash, wash2, heroTop, dispStack, bodyStack, dispFaces, bodyFaces, dispWeight } = k;
  return `${dispFaces}${bodyFaces}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${W1_W}px;background:${paper};-webkit-font-smoothing:antialiased}
body{font-family:${bodyStack};color:${ink};font-size:15px;line-height:1.5}
img{display:block;max-width:100%;border:0}a{text-decoration:none;color:inherit}
.email{width:${W1_W}px;max-width:100%;margin:0 auto;background:${paper};overflow:hidden}
.d{font-family:${dispStack};font-weight:${dispWeight};letter-spacing:-0.01em}
.lab{font-family:${bodyStack};font-weight:700;font-size:12px;letter-spacing:.16em;text-transform:uppercase}
.announce{background:${ink};color:${paper};text-align:center;padding:11px 20px 10px;font-size:13px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;line-height:1.3}
.curve{position:relative;margin-top:-40px;border-radius:50% 50% 0 0 / 40px 40px 0 0}
.hero{position:relative;padding:30px 36px 56px;text-align:center;background:linear-gradient(180deg,${heroTop} 0%,${k.sand} 46%,${paper} 100%)}
.logo{width:auto;height:auto;max-width:144px;max-height:56px;margin:0 auto 16px}
.wordmark{font-size:30px;line-height:1.1;margin:0 auto 16px}
.h1{font-size:50px;line-height:1;margin:0 0 8px;white-space:nowrap}
.offerline{font-size:30px;line-height:1.1;margin-bottom:12px}
.sub{font-size:16px;line-height:1.4;max-width:420px;margin:0 auto 16px}
.code-row{display:flex;align-items:center;justify-content:center;gap:10px;margin-bottom:16px}
.code-label{font-size:13px;font-weight:700;letter-spacing:.14em;text-transform:uppercase}
.code-pill{font-size:15px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;border:1.5px dashed ${ink};border-radius:999px;padding:8px 16px 7px;background:${paper}}
.btn{display:inline-block;background:${pop};color:${popInk};font-size:13px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;text-align:center;padding:16px 36px 15px;border-radius:999px;line-height:1;white-space:nowrap}
.sec-cta{text-align:center;margin-top:22px}
.stage{position:relative;height:340px;margin:34px -36px 0;display:flex;align-items:flex-end;justify-content:center}
.hf{position:relative;display:flex;align-items:flex-end;justify-content:center}
.hf.l,.hf.r{width:210px;height:290px}.hf.m{width:240px;height:340px;margin:0 -8px}
.hf img{max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain;object-position:50% 100%}
.hphoto{position:relative;width:${W1_W}px;max-width:100%;height:320px;margin:34px -36px -56px;overflow:hidden;background:${k.sand}}
.hphoto img{width:100%;height:100%;max-width:none;object-fit:cover}
.note{background:${paper};padding:46px 40px 62px;text-align:center}
.tag{display:inline-block;border:1.5px solid ${ink};padding:7px 12px 6px;margin-bottom:14px}
.note h2{font-size:40px;line-height:1;margin-bottom:12px}
.note p{font-size:16px;line-height:1.55;max-width:440px;margin:0 auto;text-align:left}
.note p::first-letter{font-family:${dispStack};font-weight:${dispWeight};font-size:3em;float:left;line-height:.85;padding:5px 9px 0 0}
.start{background:${k.sand};padding:46px 40px 62px}
.intro{text-align:center;margin-bottom:6px}
.intro .lab{margin-bottom:10px}
.intro h2{font-size:40px;line-height:.98;margin-bottom:12px}
.intro p{font-size:15px;line-height:1.5;max-width:430px;margin:0 auto}
.values{text-align:center;margin:22px auto 30px;max-width:480px;padding:18px 0;line-height:1.6;border-top:1px solid ${ink};border-bottom:1px solid ${ink};font-size:13px;letter-spacing:.08em;text-transform:uppercase;font-weight:600}
.values i{font-style:normal;opacity:.5;margin:0 10px}
.row{display:flex;align-items:center;gap:28px;margin-bottom:26px}.row.rev{flex-direction:row-reverse}
.frame{position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden;border-radius:22px}
.frame img{max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain}
.frame.rawimg img{width:100%;height:100%;max-width:none;max-height:none;object-fit:cover}
.frame.packshot img{width:100%;height:100%;max-width:none;max-height:none;object-fit:contain;object-position:50% 50%}
.row .frame{flex:0 0 240px;width:240px;height:300px}
.row .frame.cut img{max-width:86%;max-height:88%}
.row.feature{flex-direction:column;text-align:center;gap:18px}.row.feature .frame{flex:none;width:100%;height:400px}.row.feature .copy{max-width:460px;margin:0 auto}
.copy{flex:1;min-width:0;text-align:left}
.eyebrow{font-size:12px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;margin-bottom:8px;min-height:1em}
.copy h3{font-size:32px;line-height:1.04;margin-bottom:6px;overflow-wrap:normal;word-break:normal;hyphens:none}.copy h3.long{font-size:27px}.copy h3.xlong{font-size:23px}
.copy .btn{max-width:100%;white-space:normal;padding:15px 24px 14px;line-height:1.15}
.price{font-size:15px;font-weight:600;margin-bottom:10px}
.blurb{font-size:15px;line-height:1.45;margin-bottom:16px}

.duo{text-align:center;padding:4px 0 0}.duo .frame{width:360px;max-width:100%;height:420px;margin:0 auto 20px;border-radius:24px}.duo .frame.cut img{max-width:88%;max-height:90%}.duo .eyebrow{margin-bottom:6px}.duo h2{font-size:36px;line-height:1;margin-bottom:6px}.duo .price{margin-bottom:8px}.duo .blurb{max-width:380px;margin:0 auto 16px}
.more{text-align:center;margin:6px 0 18px}.more h2{font-size:34px;line-height:1}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:28px 24px;align-items:stretch}
.card{display:flex;flex-direction:column;text-align:center;min-width:0}
.card .frame{width:100%;height:250px;margin-bottom:14px}
.card .frame.cut img{max-width:84%;max-height:88%}
.card .name{font-size:24px;line-height:1.1;min-height:2.2em;margin-bottom:4px}.card .name.long{font-size:21px}
.card .price{height:22px;margin:0 0 14px}
.card .btn{margin-top:auto;display:block;padding:15px 10px 14px}
.rev{background:${k.tint};padding:46px 40px 128px;text-align:center}
.rev h2{font-size:38px;line-height:1;margin:6px 0 20px}
.review{padding:0 6px 20px}
.stars{font-size:18px;letter-spacing:4px;margin-bottom:10px}
.review blockquote{font-family:${dispStack};font-weight:${dispWeight};font-size:22px;line-height:1.35}
.who{margin-top:12px}
.proof{font-size:18px;line-height:1.5;margin-bottom:18px}
.ben{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;text-align:center}.ben h3{font-size:20px;line-height:1.1;margin-bottom:6px}.ben p{font-size:14px;line-height:1.45}
.close-wrap{position:relative;z-index:2;padding:0 28px;margin:-96px 0 -64px}
.offer{background:${paper};border-radius:24px;padding:36px 30px 34px;text-align:center}
.offer h2{font-size:36px;line-height:1;margin-bottom:16px}
.offer .code-row{margin-bottom:18px}
.footer{position:relative;background:${ink};color:${paper};border-radius:40px 40px 0 0;padding:92px 36px 32px;text-align:center}
.footer .flogo{height:56px;width:auto;max-width:200px;margin:0 auto 22px;filter:brightness(0) invert(1)}
.footer .wordmark{color:${paper};margin-bottom:22px}.icons{display:flex;justify-content:center;gap:14px;margin-bottom:20px}
.nav{font-size:13px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;margin-bottom:20px}.nav i{font-style:normal;opacity:.45;margin:0 9px}
.tagline{font-size:14px;margin-bottom:14px}
.legal{font-size:13px;line-height:1.55;opacity:.75}
@media (max-width:480px){.row,.row.rev{flex-direction:column}.row .frame{flex:none;width:100%}.start,.note,.rev{padding-left:20px;padding-right:20px}.ben{grid-template-columns:1fr}.h1{font-size:36px}}
`;
}

// row titles: never clamped with an ellipsis; long names step down a size instead (a 230px column fits ~9 chars a line at 32px)
const titleCls = (p) => { const n = cleanTitle(p.title).length; return n > 20 ? ' xlong' : n > 12 ? ' long' : ''; };
const priceHtml = (p) => { const d = dollars(p.price); return `<div class="price">${d ? esc(d) : '&nbsp;'}</div>`; };

export function w1Html(t, abs, offer, copyIn = null, lineupIn = null) {
  const theme = { ...t, name: t.display_name || t.name || 'Brand' };
  const brand = theme.name;
  const k = w1Tokens({ ...theme, logo: theme.logo ? abs(theme.logo) : '' });
  const ob = offerBits(offer);
  const lineup = lineupIn || pickLineup(t, t._hero_sku || '');
  const c = copyIn || defaultCopy(t, offer, lineup);
  const proof = proofMode(t);
  const logoUrl = theme.logo ? abs(theme.logo) : '';
  const host = (() => { try { return new URL(t.url).hostname.replace(/^www\./, ''); } catch (e) { return ''; } })();
  const nav = []; const seenNav = new Set();
  for (const n of (t.nav || [])) { const l = String(n.label || '').trim(); const key = l.toLowerCase(); if (!l || l.length > 22 || seenNav.has(key) || /^(home|cart|account|log ?in|search|sign ?in)$/i.test(l)) continue; seenNav.add(key); nav.push(l); if (nav.length >= 3) break; }
  
  const prodLink = (p) => esc(p.url || (t.url ? t.url.replace(/\/$/, '') + (p.handle ? '/products/' + p.handle : '') : '#'));
  const shop = esc(t.url || '#');
  // product ids for the page script: id -> candidate image
  const ids = new Map(); const idOf = (p) => { const base = String(p.id ?? p.handle ?? p.title); const src = smallUrl(A(p.image, abs)); let key = base; for (let i = 2; ids.has(key) && ids.get(key).src !== src; i++) key = `${base}~${i}`; if (!ids.has(key)) ids.set(key, { id: key, title: shortName(p.title), src }); return key; };
  const heroHtml = lineup.hero.map((p, i) => { const slot = lineup.hero.length === 3 ? ['l', 'm', 'r'][i] : lineup.hero.length === 2 ? ['l', 'r'][i] : 'm'; return `<div class="hf ${slot}" data-pid="${esc(idOf(p))}" data-role="hero"><img alt="${esc(shortName(p.title))}"></div>`; }).join('');
  const rowsHtml = lineup.rows.map((p, i) => { const r = c.rows[i] || {}; return `<div class="row${lineup.single ? ' feature' : i % 2 ? ' rev' : ''}"><div class="frame" data-pid="${esc(idOf(p))}" data-role="row"><img alt="${esc(shortName(p.title))}"></div><div class="copy"><div class="eyebrow">${esc(r.eyebrow || '')}</div><h3 class="d${titleCls(p)}">${esc(cleanTitle(p.title))}</h3>${priceHtml(p)}${r.blurb ? `<p class="blurb">${esc(r.blurb)}</p>` : ''}<a class="btn" href="${prodLink(p)}">${esc(r.cta || 'Shop Now')}</a></div></div>`; }).join('');
  const cardsHtml = lineup.cards.map((p, i) => `<div class="card" data-row="${Math.floor(i / 2)}"><div class="frame" data-pid="${esc(idOf(p))}" data-role="card"><img alt="${esc(shortName(p.title))}"></div><h3 class="name d${cleanTitle(p.title).length > 18 ? ' long' : ''}">${esc(cleanTitle(p.title))}</h3>${priceHtml(p)}<a class="btn" href="${prodLink(p)}">Shop Now</a></div>`).join('');
  const sp = lineup.spot, sc = c.set || {};
  const spotHtml = sp ? `<div class="duo"><div class="frame" data-pid="${esc(idOf(sp))}" data-role="spot"><img alt="${esc(shortName(sp.title))}"></div><div class="eyebrow">${esc(sc.eyebrow || 'The Set')}</div><h2 class="d">${esc(cleanTitle(sp.title, 34))}</h2>${priceHtml(sp)}${sc.blurb ? `<p class="blurb">${esc(sc.blurb)}</p>` : ''}<a class="btn" href="${prodLink(sp)}">${esc(sc.cta || 'Shop the Set')}</a></div>` : '';
  const revs = pickReviews(t);
  const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
  let proofHtml = '';
  if (proof === 'quotes') proofHtml = revs.map((r) => `<div class="review"><div class="stars">${stars(r.rating)}</div><blockquote>“${esc(r.quote)}”</blockquote>${r.name ? `<div class="who lab">${esc(r.name)}</div>` : ''}</div>`).join('');
  else if (proof === 'stats') { const s = t.review_stats; const rt = Number(s.rating ?? s.average), ct = Number(s.count ?? s.total); proofHtml = `<div class="proof d">${esc(rt.toFixed(1))} out of 5 from ${esc(ct.toLocaleString('en-US'))} customer reviews</div>`; }
  else if (proof === 'press') proofHtml = `<div class="proof d">As seen in ${(t.press || []).filter(Boolean).slice(0, 4).map((x) => esc(typeof x === 'string' ? x : x.name || x.outlet || '')).filter(Boolean).join(' · ')}</div>`;
  else if (c.benefits.length >= 3) proofHtml = `<div class="ben">${c.benefits.map((b) => `<div><h3 class="d">${esc(b.title)}</h3><p>${esc(b.body)}</p></div>`).join('')}</div>`;
  const revTitle = proof === 'benefits' ? (c.reviews_title && !/customer|say/i.test(c.reviews_title) ? c.reviews_title : 'Why People Switch') : c.reviews_title;
  const year = new Date().getUTCFullYear();
  const data = {
    cands: [...ids.values()], og: t.og_image ? abs(t.og_image) : '', photos: (lineup.heroPhotos || []).map((u) => smallUrl(A(u, abs))).filter(Boolean), logo: logoUrl,
    bg: k.paper, cols: [{ name: 'sand', hex: k.sand }, { name: 'paper', hex: k.paper }],
    proof, offerText: ob.bar, hasHeroSlots: lineup.hero.length, brand,
  };
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  const link = (k.href ? `<link rel="stylesheet" href="${esc(k.href)}">` : '');
  const logoImg = logoUrl ? `<img class="logo" id="logo" src="${esc(logoUrl)}" alt="${esc(brand)}">` : `<div class="wordmark d" id="wm">${esc(brand)}</div>`;
  const hOff = brand.length > 14 ? 42 : 50;
  const sent = (x) => (/^[a-z]/.test(x) ? x[0].toUpperCase() + x.slice(1) : x);
  const offerSentence = sent(ob.bar.toLowerCase());
  const offerShort = ob.amount.toLowerCase();
  const noteBody = `${c.note_line ? c.note_line + ' ' : 'Thanks for joining us. '}Here's ${offerShort} to get you started.`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=${W1_W}">${link}<style>${css(k, {})}</style></head>
<body><div class="email" data-template="W1">
<div class="announce" id="announce">${ob.code ? `USE CODE ${esc(ob.code)} · ` : ''}${esc(ob.bar)}</div>
<section class="hero" id="hero">
${logoImg}
<h1 class="h1 d" id="h1" style="font-size:${hOff}px">Welcome to ${esc(brand)}</h1>
<div class="offerline d" id="offerline">${esc(offerSentence)}</div>
${c.sub ? `<p class="sub" id="sub">${esc(c.sub)}</p>` : ''}
${ob.code ? `<div class="code-row" id="coderow"><span class="code-label">Use Code</span><span class="code-pill">${esc(ob.code)}</span></div>` : ''}
<a class="btn" id="cta" href="${shop}">${esc(ob.cta)}</a>
<div class="stage" id="stage">${heroHtml}</div>
<div class="hphoto" id="hphoto" style="display:none"><img alt=""></div>
</section>
<section class="note curve" id="note"><div class="tag lab">A Quick Hello</div><h2 class="d">Glad You&rsquo;re Here</h2><p>${esc(noteBody)}</p><div class="sec-cta"><a class="btn" href="${shop}">${esc(ob.cta)}</a></div></section>
<section class="start curve" id="start">
<div class="intro"><div class="lab">Start Here</div><h2 class="d">${esc(c.intro_title)}</h2>${c.intro_body ? `<p>${esc(c.intro_body)}</p>` : ''}</div>
${c.values.length >= 3 ? `<div class="values">${c.values.map(esc).join('<i>·</i>')}${c.values_note ? `<br>${esc(c.values_note)}` : ''}</div>` : '<div style="height:30px"></div>'}
<div class="rows">${rowsHtml}</div>
${spotHtml}${cardsHtml ? `<div class="more"><h2 class="d">${/set|bundle|kit/i.test(lineup.cards.map((p) => p.title).join(' ')) ? 'More To Love' : 'Also Loved'}</h2></div><div class="grid" id="grid">${cardsHtml}</div>` : ''}
</section>
<section class="rev curve" id="rev"><div class="lab">${proof === 'quotes' ? 'From Customers' : proof === 'benefits' ? 'Good To Know' : 'The Proof'}</div><h2 class="d">${esc(revTitle)}</h2>${proofHtml}<div class="sec-cta"><a class="btn" href="${shop}">${esc(ob.cta)}</a></div></section>
<div class="close-wrap"><div class="offer" id="offer"><h2 class="d">${esc(c.offer_title)}</h2>${ob.code ? `<div class="code-row"><span class="code-label">Use Code</span><span class="code-pill">${esc(ob.code)}</span></div>` : ''}<a class="btn" href="${shop}">${esc(ob.cta)}</a></div></div>
${footerHtml({ t, brand, logoUrl, paper: k.paper, ob })}
</div>
<script type="application/json" id="w1-data">${json}</script><script>${pageScript()}</script></body></html>`;
}

// ---------- page script: cut-outs, backdrop contrast, fallbacks, deterministic checks ----------
function pageScript() {
  return POPUP_LIB_SRC + W1_LIB_SRC + String.raw`
window.__w1Ready = (async function () {
  var data = JSON.parse(document.getElementById('w1-data').textContent);
  var qa = { fallbacks: [], tiles: [], cutouts: { ok: 0, failed: [] }, logo: { mode: data.logo ? 'image' : 'wordmark' }, hero: { mode: 'cutouts', shown: 0 }, proof: data.proof };
  try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch (e) { }
  function load(src) { return new Promise(function (res) { if (!src) return res(null); var im = new Image(); im.crossOrigin = 'anonymous'; im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = src; }); }
  // 1. logo: must read on paper. A missing or invisible (light-on-light) logo becomes the brand wordmark / a darkened logo.
  (async function () {
    var lg = document.getElementById('logo'); if (!lg) return;
    var im = await load(data.logo);
    function wordmark() { var d = document.createElement('div'); d.className = 'wordmark d'; d.id = 'wm'; d.textContent = data.brand; lg.replaceWith(d); var f = document.getElementById('flogo'); if (f) { var w = d.cloneNode(true); w.removeAttribute('id'); f.replaceWith(w); } qa.logo.mode = 'wordmark'; qa.fallbacks.push({ id: 'logo', detail: 'logo did not load, brand wordmark used' }); }
    if (!im || !im.naturalWidth) return wordmark();
    try {
      var cv = document.createElement('canvas'), w = 64, h = Math.max(8, Math.round(64 * im.naturalHeight / im.naturalWidth)); cv.width = w; cv.height = h;
      var cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0, w, h); var d = cx.getImageData(0, 0, w, h).data, n = 0, s = 0;
      for (var i = 0; i < d.length; i += 4) if (d[i + 3] > 40) { n++; s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; }
      var m = n ? s / n : 0;
      var pl = (function () { var h2 = data.bg; return 0.2126 * parseInt(h2.slice(1, 3), 16) + 0.7152 * parseInt(h2.slice(3, 5), 16) + 0.0722 * parseInt(h2.slice(5, 7), 16); })();
      if (n && Math.abs(m - pl) < 40) { lg.style.filter = 'brightness(0)'; qa.logo.mode = 'darkened'; qa.fallbacks.push({ id: 'logo', detail: 'logo was too close to the paper colour, darkened to ink' }); }
    } catch (e) { }
  })();
  // 2. product cut-outs (same cleaner as the pop-ups)
  var cuts = {}, raws = {}, grounds = {};
  async function cut(c) {
    var im = await load(c.src); if (!im || !im.naturalWidth) { qa.cutouts.failed.push({ id: c.id, why: 'image did not load' }); return; }
    raws[c.id] = c.src;
    var s = Math.min(1, 640 / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(8, Math.round(im.naturalWidth * s)), h = Math.max(8, Math.round(im.naturalHeight * s));
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0, w, h);
    var pix; try { pix = cx.getImageData(0, 0, w, h); } catch (e) { qa.cutouts.failed.push({ id: c.id, why: 'cross-origin image' }); return; }
    grounds[c.id] = groundOf(im);
    var r = cleanCutout(pix.data, w, h); if (!r.ok) { qa.cutouts.failed.push({ id: c.id, why: r.reason }); return; }
    var cq = cutQuality(pix.data, w, h, r.box); if (!cq.ok) { qa.cutouts.failed.push({ id: c.id, why: cq.reason }); qa.fallbacks.push({ id: 'cutq-' + c.id, detail: 'cut-out of ' + c.id + ' rejected (' + cq.reason + '): clean packshot used' }); return; }
    cx.putImageData(pix, 0, 0);
    var b = r.box, tw = b.x1 - b.x0 + 3, th = b.y1 - b.y0 + 3, o = document.createElement('canvas'); o.width = tw; o.height = th;
    o.getContext('2d').drawImage(cv, b.x0 - 1, b.y0 - 1, tw, th, 0, 0, tw, th);
    cuts[c.id] = { url: o.toDataURL('image/png'), aspect: tw / th, sw: r.sw, nw: tw, nh: th };
    qa.cutouts.ok++;
  }
  await Promise.all(data.cands.map(cut));
  // 3. fill every product slot: cut-out on a brand backdrop, else the uncut photo cropped to the frame, else the slot is dropped
  var frames = Array.prototype.slice.call(document.querySelectorAll('[data-pid]'));
  frames.forEach(function (fr) {
    var id = fr.getAttribute('data-pid'), role = fr.getAttribute('data-role'), img = fr.querySelector('img'), ct = cuts[id];
    if (ct) {
      img.src = ct.url; img.setAttribute('data-nw', ct.nw); img.setAttribute('data-nh', ct.nh); fr.classList.add('cut'); fr.setAttribute('data-mode', 'contain');
      if (role !== 'hero') { var bd = w1BackdropFor(ct.sw, data.cols); fr.style.background = bd.hex; qa.tiles.push({ pid: id, role: role, backdrop: bd.name, dEe: +bd.dEe.toFixed(1) }); if (bd.dEe < W1_CFG.lowContrast) qa.fallbacks.push({ id: 'low-contrast-' + id, detail: 'product ' + id + ' has low contrast on every brand backdrop (dE ' + bd.dEe.toFixed(0) + ')' }); }
    } else if (raws[id] && role !== 'hero') {
      // v83: the whole packshot, centred and never cropped (contain), on a tile matching its own ground
      img.src = raws[id]; fr.classList.add('packshot'); fr.setAttribute('data-mode', 'contain'); fr.style.background = grounds[id] || '#ffffff';
      qa.fallbacks.push({ id: 'uncut-' + id, detail: 'product ' + id + ' could not be cut out cleanly, the whole packshot is shown (centred, not cropped)' });
    } else { fr.setAttribute('data-gone', '1'); }
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-gone]'), function (fr) {
    var role = fr.getAttribute('data-role'); qa.fallbacks.push({ id: 'dropped-' + fr.getAttribute('data-pid'), detail: role + ' product dropped: no usable image' });
    if (role === 'card') { var card = fr.closest('.card'); if (card) card.remove(); } else if (role === 'row') { var row = fr.closest('.row'); if (row) row.remove(); } else if (role === 'spot') { var du = fr.closest('.duo'); if (du) du.remove(); } else fr.remove();
  });
  // an odd number of cards leaves the grid lopsided: drop the last one
  var grid = document.getElementById('grid');
  if (grid) { var cs = grid.querySelectorAll('.card'); if (cs.length % 2 === 1) { cs[cs.length - 1].remove(); qa.fallbacks.push({ id: 'card-odd', detail: 'one product card dropped to keep the grid even' }); } if (!grid.querySelector('.card')) { var mo = grid.previousElementSibling; if (mo && mo.className === 'more') mo.remove(); grid.remove(); } }
  // 4. hero chain: cut-outs, else one real photo (own product or OG) in a frame, else a product-free layout
  var heroShown = document.querySelectorAll('.hf:not([data-gone])').length; qa.hero.shown = heroShown;
  if (!heroShown) {
    var st = document.getElementById('stage'), hp = document.getElementById('hphoto'), srcs = (data.photos || []).map(function (u) { return { s: u, k: 'top-ranked photo' }; }).concat(data.cands.filter(function (c) { return raws[c.id]; }).map(function (c) { return { s: raws[c.id], k: 'product photo' }; }));
    if (data.og) srcs.push({ s: data.og, k: 'OG image' });
    var got = null; for (var q = 0; q < srcs.length && !got; q++) { var im2 = await load(srcs[q].s); if (im2 && im2.naturalWidth) got = srcs[q]; }
    if (st) st.remove();
    if (got) { hp.style.display = 'block'; hp.querySelector('img').src = got.s; qa.hero.mode = 'photo'; qa.fallbacks.push({ id: 'hero', detail: 'no clean cut-out for the hero: one real ' + got.k + ' is framed instead' }); }
    else { hp.remove(); qa.hero.mode = 'none'; qa.fallbacks.push({ id: 'hero', detail: 'no usable product image: product-free hero (type and offer only)' }); }
  }
  // 5. headline always fits one line per row
  var h1 = document.getElementById('h1'); var sz = parseFloat(getComputedStyle(h1).fontSize);
  var hero = document.getElementById('hero'); function fits() { return h1.scrollWidth <= hero.clientWidth - 72 + 1; }
  while (sz > 30 && !fits()) { sz -= 2; h1.style.fontSize = sz + 'px'; }
  if (!fits()) h1.style.whiteSpace = 'normal';
  await Promise.all(Array.prototype.map.call(document.images, function (i) { return i.complete ? 0 : new Promise(function (r) { i.onload = i.onerror = r; }); }));
  try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch (e) { }
  // 6. deterministic checks
  function rectOf(el) { var r = el.getBoundingClientRect(); return { x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height }; }
  function inkOf(el) { var rg = document.createRange(); rg.selectNodeContents(el); var rs = rg.getClientRects(), x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (var i = 0; i < rs.length; i++) { var r = rs[i]; if (r.width < 1 || r.height < 1) continue; x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom); } return x1 < x0 ? rectOf(el) : { x: x0 + window.scrollX, y: y0 + window.scrollY, w: x1 - x0, h: y1 - y0 }; }
  var an = document.getElementById('announce'); var anr = an.getBoundingClientRect();
  qa.offerBar = { present: !!an && an.textContent.trim().length > 4, top: Math.round(anr.top), first: document.querySelector('.email').firstElementChild === an, text: an.textContent.trim() };
  var btns = Array.prototype.map.call(document.querySelectorAll('.card .btn'), function (b) { var r = b.getBoundingClientRect(); return { row: b.closest('.card').getAttribute('data-row'), top: r.top + window.scrollY, bottom: r.bottom + window.scrollY }; });
  qa.align = w1ButtonAlignment(btns); qa.align.count = btns.length;
  var fit = [];
  Array.prototype.forEach.call(document.querySelectorAll('.frame:not(.hf), .hf'), function (fr) { var im = fr.querySelector('img'); if (!im || !im.getAttribute('src')) return; var mode = fr.getAttribute('data-mode') || 'contain'; var nat = im.getAttribute('data-nw') ? { w: +im.getAttribute('data-nw'), h: +im.getAttribute('data-nh') } : null; fit.push({ name: fr.getAttribute('data-pid') || 'frame', mode: mode, frame: rectOf(fr), img: rectOf(im), natural: nat }); });
  qa.fit = w1FrameFit(fit); qa.fit.count = fit.length;
  var copy = [['logo', '#logo'], ['wordmark', '#wm'], ['headline', '#h1'], ['offer', '#offerline'], ['sub', '#sub'], ['code', '#coderow'], ['cta', '#cta']].map(function (p) { var el = document.querySelector(p[1]); return el ? { name: p[0], rect: ['#h1', '#offerline', '#sub', '#coderow'].indexOf(p[1]) >= 0 ? inkOf(el) : rectOf(el) } : null; }).filter(Boolean);
  var prods = Array.prototype.map.call(document.querySelectorAll('.hf img[src], .hphoto img[src]'), function (im, i) { return { name: 'hero-product-' + (i + 1), rect: rectOf(im) }; });
  qa.heroClear = w1CopyVsProducts(copy, prods); qa.heroClear.products = prods.length;
  var tx = Array.prototype.slice.call(document.querySelectorAll('.email h1, .email h2, .email h3, .email p, .email blockquote, .email .lab, .email .eyebrow, .email .code-row, .email a.btn, .email .price, .email .values')).filter(function (e) { return !e.closest('.footer') && e.getBoundingClientRect().height > 2 && (e.textContent || '').trim().length > 0; }).map(function (e, i) { return { name: (e.className || e.tagName) + '#' + i + ':' + (e.textContent || '').trim().slice(0, 24), rect: rectOf(e) }; });
  qa.textOverlap = w1NoTextOverlap(tx); qa.textOverlap.count = tx.length;
  qa.width = { scroll: document.documentElement.scrollWidth, ok: document.documentElement.scrollWidth <= W1_CFG.maxW + 1 };
  var small = 0, min = 99; Array.prototype.forEach.call(document.querySelectorAll('body *'), function (e) { if (!e.childNodes.length || e.tagName === 'SCRIPT' || e.tagName === 'STYLE') return; var has = false; for (var j = 0; j < e.childNodes.length; j++) if (e.childNodes[j].nodeType === 3 && e.childNodes[j].textContent.trim().length > 1) has = true; if (!has) return; var fs = parseFloat(getComputedStyle(e).fontSize); if (fs < min) min = fs; if (fs < W1_CFG.minFont) small++; });
  qa.minFont = { small: small, min: min };
  qa.height = document.documentElement.scrollHeight;
  window.__w1Qa = qa;
})();
`;
}
export const W1_PAGE_SCRIPT = pageScript;

// ---------- dashboard QA rows ----------
export function w1Checks(qa, { slot = 'welcome-1', copySource = '', proof = '' } = {}) {
  if (!qa) return [{ id: 'w1-report', pass: false, slot, message: 'W1: the template page returned no report' }];
  const rows = [];
  const add = (id, pass, message, extra = {}) => rows.push({ id, pass, slot, message, ...extra });
  add('w1-offer-callout', !!(qa.offerBar && qa.offerBar.present && qa.offerBar.first && qa.offerBar.top <= 1), qa.offerBar?.present ? `Offer callout is the first thing in the email: "${qa.offerBar.text}"` : 'W1: no offer announcement bar at the top');
  add('w1-button-align', !!qa.align?.ok, qa.align?.ok ? `Shop Now buttons are aligned in every card row (${qa.align.count} buttons)` : `W1 buttons out of line: ${(qa.align?.violations || []).map((v) => v.detail).join('; ')}`);
  add('w1-image-fit', !!qa.fit?.ok, qa.fit?.ok ? `All ${qa.fit.count} product images fit their frames (none cropped out of frame or stretched)` : `W1 image frames: ${(qa.fit?.violations || []).map((v) => v.detail).join('; ')}`);
  add('w1-hero-clear', !!qa.heroClear?.ok, qa.heroClear?.ok ? `Hero copy never sits on a product (${qa.heroClear.products} hero product(s), 12px clear)` : `W1 hero copy touches a product: ${(qa.heroClear?.violations || []).map((v) => v.detail).join('; ')}`);
  add('w1-text-overlap', !!qa.textOverlap?.ok, qa.textOverlap?.ok ? `No text block overlaps another (${qa.textOverlap.count} checked, curved joins and badges never cover copy)` : `W1 text overlaps: ${(qa.textOverlap?.violations || []).map((v) => v.detail).join('; ')}`);
  add('w1-width', !!qa.width?.ok, qa.width?.ok ? `Fits the 600px email width (no horizontal overflow)` : `W1 overflows the email width (${qa.width?.scroll}px)`);
  add('w1-type-floor', (qa.minFont?.small || 0) === 0, (qa.minFont?.small || 0) === 0 ? `No text under 12px (smallest ${qa.minFont?.min}px)` : `W1: ${qa.minFont.small} text node(s) under 12px`);
  add('w1-no-people', true, qa.hero?.mode === 'photo' ? 'Hero uses one framed real photo (fallback), review it for people' : 'Hero uses product cut-outs only, no photos with people');
  add('w1-proof', true, proof === 'quotes' ? 'Reviews section uses real customer quotes from the brand site' : proof === 'stats' ? 'No quotes found: real star rating and review count shown' : proof === 'press' ? 'No quotes found: press mentions shown' : 'No reviews, ratings or press found: benefits section used (nothing invented)', { fallback: proof !== 'quotes' });
  for (const f of (qa.fallbacks || [])) add('w1-fallback-' + f.id, true, 'Fallback: ' + f.detail, { fallback: true });
  if (copySource === 'default') add('w1-copy-default', true, 'Fallback: the AI copy call failed, deterministic copy used', { fallback: true });
  return rows;
}
