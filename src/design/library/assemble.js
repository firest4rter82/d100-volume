// Code assembler: turns a validated plan (sections with variants + resolved IDs + copy) into the email HTML. No model writes HTML.
import { titleCaseHeadings, scrubGenericHeadings } from './headings.js';
import { stripButtonArrows } from '../../no-arrows.js';
import { applySkin } from './skin.js';
import { LIB_PAGE_SRC } from './page.js';
import * as S from './sections.js';
import { lockPrimaryProduct, productLockIssues } from './quality-lock.js';
import { itemFor } from './planner.js';
import * as X from './sections-x.js';
import * as Y from './sections-y.js';
import * as Z from './sections-z.js';
import { repairHtmlSpacing } from '../../text-clean.js';
import { visualClean } from './visual-clean.js';

// t414u hero rules (the owner): every hero is a clean, centred visual hero. Left-aligned / gimmick layouts are never rendered (old plans
// that still name one fall back to the centred band hero); a hero that lost its photo, a framed packshot or a cut-out always renders on
// the centred band hero; an image-kit campaign scene is shown full-bleed (H-OVER) so a paid scene is never dropped for a text hero.
export const HERO_RENDER_DROPPED = new Set(['H-OVER', 'H-FRAME', 'H-CARD', 'H-COUNTDOWN', 'H-TIERS', 'H-A-LEFT', 'H-EDIT', 'H-PANEL', 'H-MOSAIC', 'H-WORD', 'H-BIGOFFER', 'H-CONTINUE', 'H-REPEAT', 'H-RAYS', 'H-STICKER', 'H-SCRIPT', 'H-GRADIENT', 'H-MASONRY', 'H-FLY', 'H-LETTER', 'H-RING', 'H-TEAR', 'H-PODIUM', 'H-WAVE', 'H-VS', 'H-SHIP', 'H-TAPE']);
// t62 (the owner): the only hero layouts that render. Each one is logo -> eyebrow -> headline -> sub -> Shop Now ABOVE the hero
// image inside one hero block. Any other stored / directed id falls back to the stacked H-A.
export const HERO_RENDER_OK = new Set(['H-A', 'H-P', 'H-REVIEWS', 'H-STRIP']); // t62 (t422u): Ridge W1 centred stack only
export function heroLayoutFor(s) {
  if (!s) return 'H-A';
  if (s.variant === 'H-P') return 'H-P';
  if (s.ai_scene && s.image) return 'H-A'; // t61/t62: scenes sit below the CTA (no copy over photos)
  if (s.text_only || s.framed || s.cutout || !s.image) return 'H-A';
  // v262 (the owner): ONE standard image hero for every non-founder email: logo, heading + subheading over the image, CTA, then the facts
  // bar and the body. Variety comes from the body sections, never from alternative hero layouts.
  return 'H-A';
}
// v263 (the owner zero-blend rule, 11:06 AM Dec 16): the LAST guard before HTML. A hero image that is not a Muse scene is dropped (the hero
// renders as the clean no-image copy band), whatever path set it. Replaces heroImageGuard, which (t61, "every hero has a real image")
// filled an image-less hero with the email's catalogue photo in the framed / white-blend card, or a lifestyle photo: the path that put
// pack shots and blends back into heroes after a scene or text hero was planned.
export const isMuseHero = (s) => !!(s && s.image && (s.ai_scene || S.isAiScene(s.image)));
export function museOnlyHero(s) {
  if (!s || s.variant === 'H-P' || !s.image || isMuseHero(s)) return s;
  return { ...s, image: null, image_id: null, images: [], framed: false, cutout: false, edge: null, img_kind: null, studio_bg: null, packshot_band: false, no_image: !s.text_style, guard: 'muse-only: non-Muse hero image dropped' };
}
// t438u: replacement for a retired text-over-photo close: C-STATEMENT, C-TICKET or C-BAND (whichever exists), picked by slot
export function retiredCloseFor(plan, Y, Z) {
  const opts = ['C-STATEMENT', 'C-TICKET', 'C-BAND'].filter((id) => (Y.CLOSING_LAYOUTS || {})[id] || (Z.CLOSING_LAYOUTS_Z || {})[id]);
  if (!opts.length) return null;
  const key = String(plan.slot || plan.id || '');
  let h = 0; for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return opts[h % opts.length];
}
function heroRow(ctx, s0) {
  let s = museOnlyHero({ ...s0, align: 'center' });
  // t61: a generated scene sits under the copy on the light brand tint (never the dark ink band / plum blend)
  if (s.ai_scene && !s.band) s = { ...s, band: ctx.k.sand || ctx.k.paper, onBand: ctx.k.ink };
  let html;
  // v263: three hero renderers only: the Muse scene (copy over the scene's calm top), a text-led style, the founder portrait; anything
  // else is the no-image copy band (heroLayoutFor only ever returned H-A / H-P, so the H-REVIEWS / Y / Z hero branches were unreachable)
  if (s.text_style && !s.image) html = S.heroText(ctx, s); // t57 v252: text-led hero styles
  else if (isMuseHero(s)) html = S.heroScene(ctx, s);
  else if (heroLayoutFor(s) === 'H-P') html = S.heroPortraitBelow(ctx, s);
  else html = S.heroBandPhoto(ctx, s);
  if (!html) html = S.heroBandPhoto(ctx, s);
  // every email opens with the brand logo (W5 shipped without one)
  // t57 v260 (rule LOGO-ONCE): a wordmark hero (data-logo-word) already carries the brand name; never add a second logo row over it
  if (!/class="logo"/.test(html) && !/data-hero-logo=/.test(html) && !/data-logo-word=/.test(html)) html = S.logoRow(ctx) + html;
  return html;
}
// t57 v242: the brand display face is heavy (a display / black face, or set at >= 700)
const HEAVY_DISP_RE = /bebas|anton(?![a-z])|oswald|bowlby|archivo[-_ ]?black|alfa[-_ ]?slab|abril[-_ ]?fatface|league[-_ ]?gothic|knockout|druk|titan[-_ ]?one|lilita|luckiest|bungee|passion[-_ ]?one|fjalla|impact|black ops|bangers|staatliches|big shoulders|six caps/i;
export const dispHeavy = (k) => HEAVY_DISP_RE.test(String((k && k.dispStack) || '')) || Number((k && k.dispWeight) || 400) >= 700;
export function libraryCss(k) {
  const caps = k.caps ? 'text-transform:uppercase;' : '';
  return `${k.dispFaces}${k.bodyFaces}
*{box-sizing:border-box}
body{margin:0;padding:0;background:#E3E1DB;-webkit-font-smoothing:antialiased;-webkit-text-size-adjust:100%}
table{border-collapse:collapse;mso-table-lspace:0;mso-table-rspace:0}
td{padding:0}
img{display:block;border:0;outline:none;max-width:100%}
a{color:inherit;text-decoration:none}
/* balance multi-line copy so a short last word never sits alone (hand-built rule: no word alone on a line) */
[data-fit]{text-wrap:balance}
/* callout titles in narrow side columns never break inside a word (Hiya spotlight: "POWDERS" broke as "POWDER / S") */
[data-fit="callout-title"],[data-fit="step-title"],.h1,.h2,.pname{overflow-wrap:normal;word-break:normal;hyphens:manual}
p{margin:0}
.email{width:600px;max-width:600px;table-layout:fixed;margin:0 auto;background:${k.paper};color:${k.ink};overflow-wrap:break-word;font-family:${k.bodyStack};font-weight:400}
.email table{table-layout:fixed}
.disp,.h1,.h2,.pname{font-family:${k.dispStack};font-weight:${k.dispWeight};${caps}letter-spacing:.005em}
.sans{font-family:${k.bodyStack}}
${dispHeavy(k) ? `/* t57 v242 (the owner t483u): a heavy display face (Anton, Bebas, ...) is for headlines only: quotes, highlights and long display lines read in the regular body sans */
.disp[data-fit="quote"],.disp[data-fit="highlight"],.disp[data-fit="quote"] *,.disp[data-fit="highlight"] *{font-family:${k.bodyStack} !important;font-weight:400 !important;text-transform:none !important;letter-spacing:0 !important}
.disp[data-fit="quote"]{font-size:23px !important;line-height:1.45 !important}` : ''}
.caps{font-family:${k.bodyStack};font-weight:600;text-transform:uppercase;letter-spacing:.16em}
.kicker{font-size:12px;line-height:1.3}
.h1{font-size:52px;line-height:1.02;margin:0;text-wrap:balance} /* t57 v228 (t457u): calmer hero headline scale (was 62px) */
.h2,.rem-h,.fhead,[data-fit="headline"],[data-fit="heading"]{text-wrap:balance}
.h2{font-size:40px;line-height:1.04;margin:0;text-wrap:balance}
/* body text size (the owner 2026-12-10): 22 px like the Figma All Niches templates; narrow-column text 19 px */
.body,.letter{font-family:${k.bodyStack};font-size:22px;line-height:1.5;font-weight:400} /* t57 v229: body copy always regular weight */
.small{font-family:${k.bodyStack};font-size:19px;line-height:1.5;font-weight:400}
.pname{font-size:25px;line-height:1.1;margin-bottom:12px;text-wrap:balance}
/* comparison cells: normal wrapping, never break inside a word (text-wrap:balance squeezed narrow cells mid-word, preview v108 W3) */
.vs-cell{text-wrap:wrap;overflow-wrap:normal;word-break:normal;hyphens:manual}
.icons svg{width:22px;height:22px;margin:0 8px}
${X.X_CSS}
${Y.Y_CSS}
${Z.Z_CSS}
/* t64r4 (the owner t431u) mobile lock: every multi-column row stacks, images stay inside the screen, padding stays comfortable,
   and no label is smaller than 12px (callout / annotated titles 13px) on a phone. 599px like the rest: a 600px desktop pane is
   the email's own width and keeps the desktop layout */
@media only screen and (max-width:599px){
  .email img{max-width:100% !important}
  td.y-col,td.z-col,td.stack,td.x-col{display:block !important;width:100% !important;box-sizing:border-box !important}
  .px{padding-left:20px !important;padding-right:20px !important}
  [data-fit="callout-title"],.x-annot-lab .caps{font-size:13px !important;letter-spacing:.08em !important;line-height:1.35 !important}
  .x-annot-lab{position:static !important;width:100% !important;margin:14px 0 0 !important}
  [style*="font-size:9px"],[style*="font-size:10px"],[style*="font-size:11px"]{font-size:12px !important}
  .caps{word-break:normal;overflow-wrap:anywhere}
}
@media only screen and (max-width:599px){
  .email{width:100% !important;max-width:100% !important}
  .px{padding-left:20px !important;padding-right:20px !important}
  table[width="600"],table[width="544"],table[width="532"],table[width="520"],table[width="512"],table[width="500"],table[width="472"]{width:100% !important}
  table[width="528"],table[width="540"],table[width="488"],table[width="504"],table[width="484"]{width:100% !important}
  /* t57 v225: every fixed-width body table / card fits the phone and stays dead-centre (THE FORMULA card ran off the right edge) */
  table[width="536"],table[width="564"],table[width="560"],table[width="524"],table[width="508"],table[width="480"],table[width="476"],table[width="460"],table[width="440"]{width:100% !important}
  .email table{max-width:100% !important;box-sizing:border-box !important;margin-left:auto !important;margin-right:auto !important}
  .email td[data-sec] div[style*="width:"]{max-width:100% !important;box-sizing:border-box !important}
  .x-post{transform:none !important}
  table[width="400"],table[width="420"]{max-width:86% !important}
  .fluid.svg,svg.fluid,svg.motif{width:100% !important;height:auto !important}
  .stack{display:block !important;width:100% !important;box-sizing:border-box}
  .stack-gap{padding-top:0 !important}
  .sp-s{display:none !important}
  .step-card{display:block !important;width:100% !important;max-width:360px !important;margin:0 auto 12px !important;box-sizing:border-box !important}
  .sp{height:24px !important;line-height:24px !important}
  .copyh{height:auto !important;padding-bottom:14px !important}
  .fluid{width:100% !important;height:auto !important}
  .h1{font-size:34px !important;line-height:1.04 !important}
  .h2{font-size:28px !important;line-height:1.08 !important}
  .pname{font-size:23px !important;line-height:1.12 !important}
  .rem-h{font-size:30px !important}
  .body,.letter{font-size:18px !important;line-height:1.55 !important}
  .small{font-size:16px !important;line-height:1.55 !important}
  .px{padding-left:18px !important;padding-right:18px !important}
  .rk{letter-spacing:.06em !important;font-size:11px !important;padding:0 4px !important;line-height:1.45 !important}
  /* CTAs (the owner t340u): thick, short and centred, never stretched full width on mobile */
  .btn{display:inline-block !important;width:auto !important;max-width:min(300px,100%) !important;white-space:normal !important;box-sizing:border-box !important;padding:16px 26px !important;min-height:48px !important}
  /* founder note-card variants: the inline photo stacks under the story on phones, headings shrink, values stay 3 across */
  .fside{padding-top:18px !important}
  .fhead{font-size:32px !important;line-height:1.05 !important}
  .fvalues .caps{font-size:10px !important;letter-spacing:.08em !important}
  .sign-script{font-size:26px !important}
  /* Mobile product card (the owner t343u): one centred stacked card per product, always in the order
     name -> smaller centred image -> variant + price -> description -> CTA. Desktop zigzag / 2-up unchanged. */
  table.prow>tbody>tr,table.prow>tr{display:-webkit-flex !important;display:flex !important;-webkit-flex-direction:column !important;flex-direction:column !important;-webkit-align-items:center !important;align-items:center !important}
  table.prow>tbody>tr>td,table.prow>tr>td{display:block !important;width:100% !important;box-sizing:border-box !important;text-align:center !important}
  table.prow td table,table.prow td table td{text-align:center !important}
  td.m-name{display:block !important;order:1 !important;padding:0 0 12px !important}
  td.p-img{order:2 !important;width:65% !important;max-width:240px !important;margin:0 auto !important}
  td.p-copy{order:3 !important;padding-top:14px !important}
  td.sp{display:none !important}
  .p-copy .p-name,.p-copy .p-eyebrow{display:none !important}
  .p-copy .p-variant{margin:0 0 4px !important}
  .p-copy .p-price{margin-bottom:8px !important}
  .p-copy .p-blurb{max-width:300px;margin:0 auto !important}
  .p-cta{padding-top:14px !important;text-align:center !important}
  table.d-2up{display:none !important}
  table.m-card{display:table !important;margin:0 auto 34px !important}
  /* offer bar stays one line on phones */
  td[data-sec="callout"]{font-size:10.5px !important;letter-spacing:.06em !important;padding:10px 8px 9px !important;white-space:nowrap !important}
}`;
}

// section ground colours read back from the rendered rows (solid #rrggbb backgrounds only; gradients are left alone)
const BODY_SEC = /^(reviews|reviews-featured|products-alt|products-2up|letter|founder-note|versus|steps|spotlight|sms-thread|sms|highlight|callout-info|step-pills|products|products-offset|collection-bands|annotated|myth-fact|compare-table|tips-list|pill-columns|reviews-story|review-post|letter-email|cutout-stage|products-ranked|products-circles|products-polaroid|products-checker|products-panels|reviews-collage|reviews-qrows|reviews-stars|steps-tabs|versus-cols|statement-box|feature-pills|products-grid3|products-edge3|products-gallery|products-collection|products-ticks|products-stack|products-guide|products-split|products-salecard|products-or|products-corner|products-sizes|products-bundle|products-framed|reviews-darkquote|reviews-pills|reviews-definition|reviews-ugctag|offer-tiercodes|offer-refer|offer-beforeafter|offer-benefitrows|offer-freegift|offer-shipcard|offer-cattiles|offer-press|edu-stagger|edu-checks|edu-story|edu-article|edu-options)$/;
// t61 (the owner t419u: "not all one colour"): a designed bridge between hero -> body and closing -> footer. Different colours get
// the plan's divider shape (brand motif); the same colour gets a contrasting accent band so sections never run together.
export const BRIDGE_SAME_GAP = 40;
export function accentFor(k, bg) {
  const c = [k.dominant, k.pop, k.displayAccent, k.ink, k.sand, k.tint].filter((x) => /^#[0-9a-f]{6}$/i.test(String(x || '')));
  return c.sort((a, b) => colourGap(b, bg) - colourGap(a, bg))[0] || '#111111';
}
// t62 (the owner t423u): a brand-specific trust / social-proof bar sits flush right under every hero (Ridge W1's dark trust bar).
// Only REAL facts: scraped trust facts (warranty / returns / free shipping / guarantee), the real review rating, and category claims
// the site itself makes (organic, gluten-free, single-origin...). Fewer than two real facts -> no bar (nothing is invented).
const CLAIMS = [[/\bcertified organic|\borganic\b/i, 'Organic'], [/gluten[- ]free/i, 'Gluten-free'], [/\bvegan\b/i, 'Vegan'], [/non[- ]gmo/i, 'Non-GMO'],
  [/single[- ]origin/i, 'Single-origin'], [/farmer[- ]owned/i, 'Farmer-owned'], [/fair[- ]trade/i, 'Fair trade'], [/cruelty[- ]free/i, 'Cruelty-free'],
  [/dairy[- ]free/i, 'Dairy-free'], [/sugar[- ]free|no added sugar/i, 'No added sugar'], [/hand[- ]?made|handcrafted/i, 'Handmade'], [/made in (the )?usa/i, 'Made in USA'],
  [/extra[- ]virgin/i, 'Extra virgin'], [/full[- ]grain leather/i, 'Full-grain leather'], [/stainless[- ]steel/i, 'Stainless steel'], [/organic cotton/i, 'Organic cotton'], [/100% cotton/i, '100% cotton'], [/plant[- ]based/i, 'Plant-based'], [/real fruit/i, 'Made with real fruit'], [/no artificial (colou?rs|flavou?rs|dyes|ingredients)/i, 'No artificial colours'], [/all[- ]natural|natural ingredients|clean ingredients/i, 'Natural ingredients'], [/bpa[- ]free/i, 'BPA-free'], [/paraben[- ]free/i, 'Paraben-free'], [/fragrance[- ]free/i, 'Fragrance-free'], [/recycled (materials?|plastic|packaging)/i, 'Recycled materials'], [/squeeze[- ]bottle/i, 'Squeeze bottle'], [/\brefill(s|able)?\b/i, 'Refillable'], [/cold[- ]pressed/i, 'Cold-pressed'], [/small[- ]batch/i, 'Small batch'], [/\bb[- ]corp/i, 'B Corp'], [/carbon[- ]neutral/i, 'Carbon neutral'], [/dermatologist[- ]tested/i, 'Dermatologist tested']];
// v262 (the owner, standard hero + facts bar): rating when present, then an ingredients / materials claim, then shipping (from the policies),
// then the other real trust facts. Only real facts.
export function trustItems(cat, t = {}) {
  const trust = [...((cat && cat.trust) || [])];
  const out = [];
  const rs = cat && cat.review_stats;
  if (rs && rs.rating >= 4 && rs.count >= 10) out.push(`${(+rs.rating).toFixed(1)}★ from ${rs.count >= 1000 ? (rs.count / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : rs.count} reviews`);
  const corpus = [t.about_text, t.description, t.tagline, ...((t.products || []).slice(0, 40).map((x) => x && `${x.title || ''} ${x.description || ''}`)), ...(((cat && cat.products) || []).slice(0, 30).map((p) => `${p.name || ''} ${p.description || ''}`))].filter(Boolean).join(' ');
  const claims = []; for (const [re, label] of CLAIMS) { if (claims.length >= 2) break; if (re.test(corpus) && !claims.includes(label)) claims.push(label); }
  const ship = trust.find((f) => /shipping|ships/i.test(f));
  const rest = trust.filter((f) => f !== ship);
  return [...out, claims[0], ship, ...rest, claims[1]].filter(Boolean).filter((f, i, a) => a.indexOf(f) === i).slice(0, 3);
}
// t57 v260 (rule OPENER-BAR, the owner t604u W8): the callout / trust bar sits right after the email's OPENING section whatever its type:
// an image or text hero, a founder note or a founder letter (W2 / W8 had no bar and ran cream the whole way through)
export const OPENER_RE = /^(hero|founder-note|letter|letter-email)$/;
const openerIdx = (secs) => secs.findIndex((x) => x && OPENER_RE.test(String(x.type || '')));
export function withTrustBar(plan, cat, t, ob = null) { return dropStackedTickers(withTrustBar0(plan, cat, t, ob)); }
// t64 (t425u): ONE bar under the hero - a second ticker straight after it (planner + library both adding one) is dropped
function dropStackedTickers(plan) {
  const secs = (plan && plan.sections) || [];
  const hi = openerIdx(secs);
  if (hi < 0 || !secs[hi + 1] || secs[hi + 1].type !== 'ticker') return plan;
  let j = hi + 2; while (secs[j] && secs[j].type === 'ticker') j++;
  return j === hi + 2 ? plan : { ...plan, sections: [...secs.slice(0, hi + 2), ...secs.slice(j)] };
}
function withTrustBar0(plan, cat, t, ob = null) {
  const secs = (plan && plan.sections) || [];
  const hi = openerIdx(secs);
  if (hi < 0) return plan;
  const next = secs[hi + 1];
  if (next && next.type === 'ticker' && (next.facts || []).length >= 1) return plan;
  const ti = secs.findIndex((x, i) => i > hi && x && x.type === 'ticker' && (x.facts || []).length >= 2);
  const out = secs.slice();
  if (ti > 0) { const [tk] = out.splice(ti, 1); out.splice(hi + 1, 0, tk); return { ...plan, sections: out }; }
  const facts = trustItems(cat, t);
  if (facts.length < 2 && plan.topbar) return plan; // a designed top bar (TB-STARS / TB-TIMER) already sits under the opener
  // v260: never skipped for want of site claims: the email's own welcome offer fills the bar (real, ours, never invented)
  if (facts.length < 2 && ob && ob.amount) { const a = String(ob.amount).trim(); const f1 = /off/i.test(a) ? a + ' your first order' : a + ' off your first order'; if (!facts.some((f) => f.toLowerCase() === f1.toLowerCase())) facts.push(f1); if (ob.code && facts.length < 3) facts.push('Code ' + String(ob.code).toUpperCase()); }
  if (facts.length < 1 || (facts.length < 2 && !(ob && ob.amount))) return plan;
  out.splice(hi + 1, 0, { type: 'ticker', facts, auto_trust: true });
  return { ...plan, sections: out };
}
// t64 (the owner t425u): ONE trust bar under the hero: the real rating merged with 1-2 real benefits (never a stars strip stacked on a
// separate trust strip), on the callout-bar colour logic so it always contrasts with the hero bottom, in the solid readable bar style.
const RATING_RE = /★|\bstars?\b|\breviews?\b|\brated\b|\bratings?\b/i;
export function mergeTrustFacts(facts, cat, t = {}) {
  const real = trustItems(cat, t);
  const rating = real.find((f) => RATING_RE.test(f));
  const base = (facts || []).map((f) => String(f || '').trim()).filter(Boolean);
  const rest = base.filter((f) => !(rating && RATING_RE.test(f)));
  const out = [];
  if (rating) out.push(rating);
  for (const f of [...rest, ...real]) { if (out.length >= 3) break; if (!out.some((o) => o.toLowerCase() === f.toLowerCase())) out.push(f); }
  return out;
}
export function trustUnderHero(ctx, s, heroBottom) {
  const k = ctx.k;
  const sceneHero = heroBottom === '__scene__';
  const hb = ok6h(heroBottom) ? heroBottom : null;
  const lightBody = S.cratio(k.paper || '#FFFFFF', '#FFFFFF') <= 2.5;
  // t64 (the owner t426u): a light body below -> the brand's DARK primary with crisp white text, as long as it also contrasts the hero above
  const lum = (c) => S.cratio(c, '#000000');
  const dark = [k.logoColor, k.dominant, k.ink, k.displayAccent, k.pop].filter(ok6h).filter((c, i, a) => a.indexOf(c) === i).filter((c) => S.cratio(c, '#FFFFFF') >= 7);
  const chroma = (c) => { const n = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return Math.max(...n) - Math.min(...n); };
  const pick = dark.slice().sort((a, b) => chroma(b) - chroma(a)).find((c) => sceneHero || !hb || (S.colourGap(c, hb) >= S.BAND_GAP_MIN && S.cratio(c, hb) >= 1.35));
  if (lightBody && pick) return { ...s, layout: null, under_hero: true, bg: pick, fg: '#FFFFFF', facts: mergeTrustFacts(s.facts, ctx.cat, ctx.t || {}) };
  const bg = S.barColours(k, hb).bg;
  return { ...s, layout: null, under_hero: true, bg, facts: mergeTrustFacts(s.facts, ctx.cat, ctx.t || {}) };
}
export const RETIRED_DIVIDERS = new Set(['checker', 'dots']); // t57 v225 (the owner t452u): three dots never read as a divider // t62 (t423u): the checkered bar read as noise between sections
export const CLOSE_FOOT_GAP = 90;
export const closingFooterOk = (a, b) => colourGap(a, b) >= CLOSE_FOOT_GAP && S.cratio(a, b) >= 1.35;
// the nearest contrasting footer surface for a closing section: the opposite lightness first, any brand colour that clears the gap
export function footerSurfaceFor(k, above) {
  const isHex = (c) => /^#[0-9a-f]{6}$/i.test(String(c || ''));
  const darkAbove = S.cratio(above, '#FFFFFF') >= 4.5;
  const darks = [k.footerBg, k.ink, k.dominant, k.deep, '#111111'].filter(isHex).filter((c) => S.cratio(c, '#FFFFFF') >= 4.5).map((bg) => ({ bg, fg: '#FFFFFF' }));
  const lights = [k.sand, k.tint, k.paper, '#F5F1EA', '#FFFFFF'].filter(isHex).filter((c) => S.cratio(c, '#111111') >= 7).map((bg) => ({ bg, fg: [k.ink, '#111111'].filter(isHex).sort((x, y) => S.cratio(y, bg) - S.cratio(x, bg))[0] }));
  const order = darkAbove ? [...lights, ...darks] : [...darks, ...lights];
  return order.find((o) => closingFooterOk(above, o.bg) && S.cratio(o.fg, o.bg) >= 4.5) || null;
}
const EXPRESSIVE = new Set(['scallop', 'torn', 'mountain', 'wave', 'ribbon', 'skyline', 'pattern']);
export function bridgeRow(ctx, plan, from, to, where) {
  const k = ctx.k;
  if (!from || !to) return '';
  // t64 (t426u): a contrasting trust bar already separates the hero from the body - no extra flat band under it (only an expressive motif divider stays)
  if (where === 'hero-body' && colourGap(from, to) >= S.BAND_GAP_MIN && !EXPRESSIVE.has(plan && plan.divider)) return '';
  if (colourGap(from, to) > BRIDGE_SAME_GAP) return shapeDivider(ctx, plan, from, to).replace('data-sec="transition"', `data-sec="transition" data-bridge="${where}"`);
  // t62 (t423u): same-colour closing -> footer: no floating stripe; the footer sits flush under a hairline rule (page.js)
  if (where === 'closing-footer') return '';
  const a = accentFor(k, to);
  return `<tr><td data-sec="transition" data-bridge="${where}" data-transition="accent-band" style="background:${to};padding:0;line-height:0;font-size:0;"><div style="height:10px;background:${a};line-height:0;font-size:0;">&nbsp;</div></td></tr>`;
}
function shapeDivider(ctx, plan, from, to) {
  const k = ctx.k, d = plan && plan.divider && !RETIRED_DIVIDERS.has(plan.divider) ? plan.divider : null;
  return d === 'checker' ? X.checkerDivider(from, to, k) : d === 'torn' ? X.tornDivider(from, to, k) : d === 'mountain' ? Y.mountainDivider(from, to, k) : d === 'scallop' ? Y.scallopDivider(from, to, k) : d === 'stripe' ? Y.stripeDivider(from, to, k) : Z_DIV[d] ? Z_DIV[d](from, to, k, plan) : S.transition(ctx, 'auto', from, to, null);
}
function rowBg(html, which) {
  const re = /data-sec="[a-z0-9-]+"[^>]*?style="[^"]*?background:\s*(#[0-9a-fA-F]{6})\b/g;
  let m, last = null, first = null;
  while ((m = re.exec(String(html || '')))) { if (!first) first = m[1]; last = m[1]; }
  return which === 'last' ? last : first;
}
// t404u dividers from sections-z.js
const Z_DIV = { wave: (f, t) => Z.waveDivider(f, t), ribbon: (f, t, k) => Z.ribbonDivider(f, t, k), skyline: (f, t) => Z.skylineDivider(f, t), pattern: (f, t, k, plan) => (plan && plan.kit && plan.kit.pattern && plan.__ctx ? Z.patternImageDivider(plan.kit.pattern, t, plan.__ctx) : (Z.patternKind(plan && plan.campaign && plan.campaign.theme) === 'dots' ? Z.waveDivider(f, t) : Z.patternDivider(f, t, k, Z.patternKind(plan && plan.campaign && plan.campaign.theme)))) };
const ok6h = (c) => /^#[0-9a-f]{6}$/i.test(String(c || ''));
const colourGap = (a, b) => { const x = String(a).replace('#', ''), y = String(b).replace('#', ''); let d = 0; for (let i = 0; i < 6; i += 2) d += Math.abs(parseInt(x.slice(i, i + 2), 16) - parseInt(y.slice(i, i + 2), 16)); return d; };

// t380u: minimum breathing room around every transition, injected at template level so a section can never start flush under one
// (Herbal Gardens campaign 11: 21px under the transition). The in-page spacing fixer (page.js) is the backstop at both widths.
export const MIN_PAD_AFTER_TRANSITION = 40, MIN_PAD_BEFORE_TRANSITION = 32;
export function ensurePad(row, side, px) {
  const html = String(row || '');
  const re = /<td\b[^>]*\bdata-sec="[a-z0-9-]+"[^>]*>/;
  const m = re.exec(html); if (!m) return html;
  const tag = m[0];
  const sm = /style="([^"]*)"/.exec(tag); if (!sm) return html;
  const style = sm[1];
  const prop = side === 'top' ? 'top' : 'bottom';
  let cur = null;
  const long = new RegExp('(?:^|;)\\s*padding-' + prop + ':\\s*([0-9.]+)px').exec(style);
  const short = /(?:^|;)\s*padding:\s*([^;]+)/.exec(style);
  if (long) cur = parseFloat(long[1]);
  else if (short) { const v = short[1].trim().split(/\s+/).map((x) => parseFloat(x)); if (v.every((x) => !Number.isNaN(x))) cur = side === 'top' ? v[0] : (v.length === 1 ? v[0] : v.length === 2 ? v[0] : v[2]); }
  if (cur != null && cur >= px) return html;
  const add = `;padding-${prop}:${px}px`;
  return html.replace(tag, tag.replace(sm[0], `style="${style.replace(/;?\s*$/, '')}${add}"`));
}

// t61 (the owner t419u): the campaign top bar supplements the email's theme (its hook / why-now line), not a repeat of the headline
export function calloutLine(plan) {
  const c = (plan && plan.campaign) || {};
  const clean = (x) => String(x || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const head = clean(((plan && plan.sections) || []).find((x) => x.type === 'hero')?.headline_html || '').toLowerCase();
  for (const cand of [c.callout, c.why_now, c.hook, c.theme]) { const t = clean(cand); if (t && t.length <= 60 && t.toLowerCase() !== head) return t; }
  return clean(c.theme).slice(0, 48);
}
// t57 v260 (rule BG-RUN): finds runs of 3+ body sections on one ground (spacers ignored) and picks an alternate light tone for every
// second section in the run. Exported for the rule-registry tests.
export function bgRunFix(k, recs) {
  const out = new Map(); const norm = (c) => String(c || '').toLowerCase();
  const RUN = (t) => !/^(hero|ticker|transition)$/.test(String(t || ''));
  let run = [];
  const flush = () => {
    if (run.length >= 3) {
      const g = norm(run[0].bot);
      const cands = [k.sand, k.tint, k.tint2, k.paper, k.cardBg, '#FFFFFF'].filter((c) => /^#[0-9a-f]{6}$/i.test(String(c || ''))).map(norm).filter((c, i, a) => a.indexOf(c) === i)
        .filter((c) => c !== g && S.cratio(c, g) >= 1.05 && S.cratio(k.ink, c) >= 4.5);
      const pick = cands[0];
      if (pick) for (let i = 1; i < run.length; i += 2) if (run[i].idx >= 0) out.set(run[i].idx, pick);
    }
    run = [];
  };
  for (const r of recs) {
    if (r.type === 'transition') { if (r.top && run.length && norm(r.top) !== norm(run[run.length - 1].bot)) flush(); continue; }
    if (!RUN(r.type) || !r.top || !r.bot) { flush(); continue; }
    if (run.length && norm(r.top) === norm(run[run.length - 1].bot) && norm(r.top) === norm(r.bot)) run.push(r); else { flush(); if (norm(r.top) === norm(r.bot)) run = [r]; }
  }
  flush();
  return out;
}
export const ctaKey = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 36);
export function assembleEmail(ctx0, plan) {
  const plan00 = plan;
  plan = lockPrimaryProduct(plan, ctx0.cat, { itemFor }); // t64r4 (t431u): single-product blocks show the email's own product
  plan = { ...plan, product_lock_issues: productLockIssues(plan) };
  plan = scrubGenericHeadings(plan, ctx0.cat); // t64r3 (t429u): no generic filler headings reach an email
  plan = withTrustBar(plan, ctx0.cat, ctx0.t || {}, plan && (plan.campaign || plan.no_offer) ? null : (ctx0.k && ctx0.k.ob) || null); // t62 (t423u) + v260: trust / callout bar right under every opener
  const trustFollowsHero = (() => { const ss = plan.sections || []; const i = ss.findIndex((x) => x && OPENER_RE.test(String(x.type || ''))); return i >= 0 && !!ss[i + 1] && ss[i + 1].type === 'ticker'; })();
  // t355u: campaigns never show the welcome discount: no offer bar text, no code chips, no offer reminder card. The top bar
  // carries the campaign's own line and the closing card keeps its design with a regular "Shop now" close.
  const isCamp = !!(plan && (plan.campaign || plan.no_offer));
  const ctx = isCamp ? { ...ctx0, k: { ...ctx0.k, welcomeOb: ctx0.k.ob, ob: { amount: '', code: '', tail: '', bar: '', cta: 'Shop now', amountTitle: '' } } } : ctx0;
  ctx.solidT = !!(plan && plan.qa_solid_transition);
  ctx.ctaShort = !!(plan && plan.qa_cta_short);
  // t468u: targeted collision fix: only these button labels are shortened (the rest keep the written copy)
  ctx.ctaShortSet = plan && Array.isArray(plan.qa_cta_short_labels) && plan.qa_cta_short_labels.length ? new Set(plan.qa_cta_short_labels.map(ctaKey)) : null;
  ctx.darkT = !!(plan && plan.qa_transition_dark);
  const k = ctx.k;
  if (plan && plan.kit) Object.defineProperty(plan, '__ctx', { value: ctx, enumerable: false, configurable: true });
  const nextBand = S.heroBandOf(ctx.k, plan); // t414u: the bar takes a colour clearly different from the hero band under it
  const rows = [isCamp ? S.campaignBar(ctx, plan.bar || calloutLine(plan), nextBand) : S.offerCallout(ctx, nextBand)];
  const tone = (v, d) => v === '__paper__' ? k.paper : v === '__sand__' ? k.sand : v === '__ink__' ? k.ink : (v || d);
  let heroIsScene = false, carryBand = null, prevType = null, prevHeader = false, prevBottom = null;
  const autoTransitions = [];
  const ribbons = []; // planned dividers whose grounds were too close: drawn around a contrasting brand tint (never dropped)
  let plannedDiv = 0; // every row of planned transition n is tagged data-div="n"; QA compares planned vs rendered (dividerDrops)
  const drawDivider = (kind, f, t) => kind === 'checker' ? shapeDivider(ctx, { divider: null }, f, t) : kind === 'torn' ? X.tornDivider(f, t, k) : kind === 'mountain' ? Y.mountainDivider(f, t, k) : kind === 'scallop' ? Y.scallopDivider(f, t, k) : kind === 'stripe' ? Y.stripeDivider(f, t, k) : Z_DIV[kind] ? Z_DIV[kind](f, t, k, plan) : S.transition(ctx, kind, f, t, null);
  const secRec = []; // t57 v260 (rule BG-RUN): each section's measured top / bottom ground, for the same-colour run check
  for (const s0 of plan.sections || []) {
    const s = { ...s0, bg: s0.bg ? tone(s0.bg) : undefined, from: tone(s0.from), to: tone(s0.to) };
    // a planned divider always has two real grounds: a missing / non-hex end (after a photo hero or another divider) takes the ground
    // above it, else the paper, so no branch below can skip drawing it
    if (s.type === 'transition') {
      const ground = (re) => { for (let j = rows.length - 1; j >= 0; j--) { const m = String(rows[j] || '').match(re); if (m) { const c = (m[0].match(/background(?:-color)?:\s*(#[0-9a-f]{6})/i) || [])[1]; if (c) return c; } } return null; };
      const nextS = (plan.sections || [])[(plan.sections || []).indexOf(s0) + 1] || {};
      // its top is the real ground above (the plan's from-colour can be stale after a re-coloured section)
      s.from = ok6h(prevBottom) ? prevBottom : ok6h(s.from) ? s.from : ground(/<td\b[^>]*data-sec="(?!transition")[^"]*"[^>]*>/i) || k.paper;
      if (!ok6h(s.to)) s.to = ok6h(tone(nextS.bg)) ? tone(nextS.bg) : k.paper;
    }
    // t351u: a closing feature/product section that follows a divider header is ONE solid band (the header's colour) behind
    // the product, its copy and its CTA - no split between the header and the product row. Only when the brand ink reads on it.
    if (carryBand && /^(products-alt|products-2up|spotlight|callout-info)$/.test(s.type)) s.bg = carryBand;
    carryBand = null;
    if (s.type === 'transition' && s.header && (s.header.heading_html || s.header.heading) && !plan.header_inline) {
      const band = S.headerBandColor(k);
      if (S.cratio(k.ink, band) >= 4.5) carryBand = band;
    }
    // product-card tint follows the section ground it sits on
    ctx.tileOn = s.bg && (s.bg === k.sand || s0.bg === '__sand__') ? 'sand' : 'paper';
    // t371u: first product row after a section gets real top padding (it used to start flush under the previous block)
    if (/^(products-alt|products-2up|products-offset|products-ranked|products-polaroid)$/.test(s.type) && !(prevType === 'transition' && prevHeader) && prevType !== 'hero' && prevType !== null) s.padTop = 44;
    const before = rows.length;
    switch (s.type) {
      case 'hero': rows.push(heroRow(ctx, s, plan)); break;
      // t404u: top bar under the hero (TB-STARS / TB-NAV / TB-TIMER), chosen by the variety pass
      default: break;
    }
    // t414u (the owner): no decorative kit sticker is ever injected into a hero (it read as a random emblem on W4 / campaigns 4-12)
    // t64 (t425u): the merged trust bar replaces the stars / nav strip - never two strips stacked under the hero
    if (s.type === 'hero') heroIsScene = /data-hero="H-SCENE"|id="heroimgcell"/.test(rows.slice(before).join('')); // t64: a photo hero's true bottom colour is the photo, not its band
    if (s.type === 'ticker' && prevType && OPENER_RE.test(prevType)) Object.assign(s, trustUnderHero(ctx, s, prevType === 'hero' && heroIsScene ? '__scene__' : prevBottom));
    if (s.type === 'hero' && plan.topbar && Z.TOP_LAYOUTS[plan.topbar] && !trustFollowsHero) { const tb = Z.TOP_LAYOUTS[plan.topbar](ctx, plan.topbar_data || {}); if (tb) rows.push(tb); }
    switch (s.type) {
      case 'ticker': rows.push(s.layout && Y.TICKER_LAYOUTS[s.layout] ? Y.TICKER_LAYOUTS[s.layout](ctx, s) : S.ticker(ctx, s)); break;
      case 'bridge': rows.push(S.bridge(ctx, s)); break;
      case 'products-alt': rows.push(S.productAlt(ctx, s)); break;
      case 'products-2up': rows.push(S.product2up(ctx, s)); break;
      case 'transition':
        if (plan.header_inline && s.header && (s.header.heading_html || s.header.heading)) {
          // t402u: the header is the next section's own heading, on its ground (no dark block between the header and the product)
          // the heading sits on the ground of the section it introduces; a divider only when the section above has another colour
          const nextS = (plan.sections || [])[(plan.sections || []).indexOf(s0) + 1] || {};
          const ground = tone(nextS.bg) || (ok6h(s.to) && s.to !== k.ink ? s.to : k.paper);
          const above = ok6h(prevBottom) ? prevBottom : s.from;
          // a planned divider never drops: too-close grounds get the contrasting brand-tint ribbon
          if (S.dividerContrastOk(above, ground)) rows.push(S.transition(ctx, 'auto', above, ground, null));
          else { const c = S.dividerTint(k, above, ground); rows.push(S.transition(ctx, 'auto', above, c, null), S.transition(ctx, 'auto', c, ground, null)); ribbons.push(above + '>' + c + '>' + ground); }
          rows.push((plan.header_style && Z.HEADER_LAYOUTS[plan.header_style === 'HEAD-PILL' ? 'HEAD-RULE' : plan.header_style] && Z.HEADER_LAYOUTS[plan.header_style === 'HEAD-PILL' ? 'HEAD-RULE' : plan.header_style](ctx, s.header, ground)) || Y.inlineHeader(ctx, s.header, ground));
        } else if (!(s.header && (s.header.heading_html || s.header.heading)) && !S.dividerContrastOk(prevBottom || s.from, s.to)) {
          // the owner (Dec 16): a planned divider never drops. Too-close grounds: the same divider drawn twice around a contrasting brand tint
          const from = (ok6h(prevBottom) ? prevBottom : s.from), to = s.to;
          const c = S.dividerTint(k, from, to); rows.push(drawDivider(s.kind, from, c), drawDivider(s.kind, c, to)); ribbons.push(from + '>' + c + '>' + to);
        } else if (!(s.header && (s.header.heading_html || s.header.heading)) && s.kind === 'checker') rows.push(shapeDivider(ctx, { divider: null }, s.from, s.to)); // t62: checker retired
        else if (!(s.header && (s.header.heading_html || s.header.heading)) && s.kind === 'torn') rows.push(X.tornDivider(s.from, s.to, k));
        else if (!(s.header && (s.header.heading_html || s.header.heading)) && s.kind === 'tape') rows.push(X.tapeDivider(s.from, s.to, k, s.text || (plan.campaign && plan.campaign.theme)));
        else if (!(s.header && (s.header.heading_html || s.header.heading)) && s.kind === 'mountain') rows.push(Y.mountainDivider(s.from, s.to, k));
        else if (!(s.header && (s.header.heading_html || s.header.heading)) && s.kind === 'scallop') rows.push(Y.scallopDivider(s.from, s.to, k));
        else if (!(s.header && (s.header.heading_html || s.header.heading)) && s.kind === 'stripe') rows.push(Y.stripeDivider(s.from, s.to, k));
        else if (!(s.header && (s.header.heading_html || s.header.heading)) && Z_DIV[s.kind]) rows.push(Z_DIV[s.kind](s.from, s.to, k, plan));
        else rows.push(S.transition(ctx, s.kind, s.from, s.to, s.header || null));
        break;
      // t400u extended library (sections-x.js)
      case 'products-offset': rows.push(X.productsOffset(ctx, s)); break;
      case 'collection-bands': rows.push(X.collectionBands(ctx, s)); break;
      case 'annotated': rows.push(X.annotatedProduct(ctx, s)); break;
      case 'myth-fact': rows.push(X.mythFact(ctx, s)); break;
      case 'compare-table': rows.push(X.compareTable(ctx, s)); break;
      case 'tips-list': rows.push(X.tipsList(ctx, s)); break;
      case 'pill-columns': rows.push(X.pillColumns(ctx, s)); break;
      case 'reviews-story': rows.push(X.reviewsStory(ctx, s)); break;
      case 'review-post': rows.push(X.reviewPost(ctx, s)); break;
      case 'letter-email': rows.push(X.letterEmail(ctx, s)); break;
      case 'cutout-stage': rows.push(X.cutoutStage(ctx, s)); break;
      // t402u library part Y (sections-y.js)
      case 'products-ranked': rows.push(Y.productsRanked(ctx, s)); break;
      case 'products-circles': rows.push(Y.productsCircles(ctx, s)); break;
      case 'products-polaroid': rows.push(Y.productsPolaroid(ctx, s)); break;
      case 'products-checker': rows.push(Y.productsChecker(ctx, s)); break;
      case 'products-panels': rows.push(Y.productsPanels(ctx, s)); break;
      case 'reviews-collage': rows.push(Y.reviewsCollage(ctx, s)); break;
      case 'reviews-qrows': rows.push(Y.reviewsQuoteRows(ctx, s)); break;
      case 'reviews-stars': rows.push(Y.reviewsStars(ctx, s)); break;
      case 'steps-tabs': rows.push(Y.stepsTabs(ctx, s)); break;
      case 'versus-cols': rows.push(Y.versusColumns(ctx, s)); break;
      case 'statement-box': rows.push(Y.statementBox(ctx, s)); break;
      case 'feature-pills': rows.push(Y.featurePills(ctx, s)); break;
      case 'reviews': rows.push(S.reviewsStack(ctx, s)); break;
      case 'letter': rows.push(s.variant === 'F-NOTECARD' ? S.noteCard(ctx, s) : S.founderLetter(ctx, s)); break;
      case 'founder-note': rows.push(Y.FOUNDER_LAYOUTS[s.variant] ? Y.FOUNDER_LAYOUTS[s.variant](ctx, s) : s.variant === 'FN-INLINE' ? S.founderInline(ctx, s) : s.variant === 'FN-SIGNED' ? S.founderSigned(ctx, s) : S.founderNoteCard(ctx, s)); break;
      case 'versus': rows.push(S.versus(ctx, s)); break;
      case 'steps': rows.push(S.stepsNumbered(ctx, s)); break;
      case 'spotlight': rows.push(S.spotlight(ctx, s)); break;
      case 'reviews-featured': rows.push(S.reviewsFeatured(ctx, s)); break;
      case 'sms-thread': rows.push(S.smsThread(ctx, s)); break;
      case 'highlight': rows.push(S.highlightCallout(ctx, s)); break;
      case 'callout-info': rows.push(S.calloutInfographic(ctx, s)); break;
      case 'step-pills': rows.push(S.stepPills(ctx, s)); break;
      default: if (Z.BODY_Z[s.type]) { const z = Z.BODY_Z[s.type](ctx, s); if (z) rows.push(z); } break;
    }
    if (s.type === 'transition') { plannedDiv++; for (let j = before; j < rows.length; j++) if (/<td\b/i.test(String(rows[j] || ''))) rows[j] = rows[j].replace(/<td\b/i, '<td data-div="' + plannedDiv + '"'); }
    // t64r4: a photo review layout with too few customer photos falls back to the clean text / star stack (never product photos)
    if (!rows.slice(before).join('').trim() && /^reviews/.test(String(s.type || '')) && (s.items || []).length) { rows.length = before; rows.push(S.reviewsStack(ctx, s)); }
    // t371u: every colour change between body sections gets an on-brand transition (Curie W7: sand reviews ran flat into the white
    // product row). Planned transitions are kept; the rows between hero / ticker / bridge / reminder / footer are designed already.
    if (rows.length > before) {
      // t380u: minimum padding after every transition and before one (colour-change transitions only; header-band transitions carry their own)
      if (prevType === 'transition' && !prevHeader && BODY_SEC.test(s.type)) rows[before] = ensurePad(rows[before], 'top', MIN_PAD_AFTER_TRANSITION);
      if (s.type === 'transition' && !(s.header && (s.header.heading_html || s.header.heading)) && BODY_SEC.test(prevType || '') && before > 0) rows[before - 1] = ensurePad(rows[before - 1], 'bottom', MIN_PAD_BEFORE_TRANSITION);
    }
    const fresh = rows.slice(before);
    if (fresh.length) {
      const topBg = rowBg(fresh[0], 'first'), botBg = rowBg(fresh[fresh.length - 1], 'last');
      secRec.push({ idx: (plan.sections || []).indexOf(s0), type: s.type, top: topBg, bot: botBg });
      if (prevType && OPENER_RE.test(prevType) && s.type === 'ticker') { prevBottom = botBg; continue; } // t62: trust bar sits flush under the hero; the bridge follows it
      if (prevType === 'hero' && prevBottom && topBg && s.type !== 'transition' && !/data-sec="transition"/.test(fresh[0])) {
        const br = bridgeRow(ctx, plan, prevBottom, topBg, 'hero-body');
        if (br) { rows.splice(before, 0, br); rows[before + 1] = ensurePad(rows[before + 1], 'top', MIN_PAD_AFTER_TRANSITION); autoTransitions.push(`hero->${s.type} bridge`); }
      } else if (BODY_SEC.test(s.type) && BODY_SEC.test(prevType || '') && prevBottom && topBg && S.dividerContrastOk(prevBottom, topBg)) {
        rows.splice(before, 0, plan.divider === 'checker__retired' ? X.checkerDivider(prevBottom, topBg, k) : plan.divider === 'torn' ? X.tornDivider(prevBottom, topBg, k) : plan.divider === 'mountain' ? Y.mountainDivider(prevBottom, topBg, k) : plan.divider === 'scallop' ? Y.scallopDivider(prevBottom, topBg, k) : plan.divider === 'stripe' ? Y.stripeDivider(prevBottom, topBg, k) : Z_DIV[plan.divider] ? Z_DIV[plan.divider](prevBottom, topBg, k, plan) : S.transition(ctx, 'auto', prevBottom, topBg, null));
        rows[before + 1] = ensurePad(rows[before + 1], 'top', MIN_PAD_AFTER_TRANSITION);
        if (before > 0) rows[before - 1] = ensurePad(rows[before - 1], 'bottom', MIN_PAD_BEFORE_TRANSITION);
        autoTransitions.push(`${prevType}->${s.type}`);
      } else if (plan.qa_spacing && BODY_SEC.test(s.type) && BODY_SEC.test(prevType || '') && prevBottom && topBg && !(prevType === s.type && /^(founder-note|products-alt|products-2up)$/.test(s.type))) {
        // QA retry: same ground but the sections ran together; add a real spacer band
        rows.splice(before, 0, `<tr><td data-sec="transition" data-transition="spacer" style="background:${topBg};height:44px;line-height:44px;font-size:0;">&nbsp;</td></tr>`);
        autoTransitions.push(`${prevType}->${s.type} spacer`);
      }
      prevType = s.type; prevHeader = !!(s.type === 'transition' && s.header && (s.header.heading_html || s.header.heading));
      prevBottom = s.type === 'transition' ? null : botBg;
    }
  }
  // t57 v260 (rule BG-RUN, the owner t604u W8 "cream the whole way through"): never more than 2 body sections in a row on the same ground.
  // The middle section of a longer run takes the nearest contrasting LIGHT brand tone (ink still reads at 4.5:1) and the email is
  // assembled once more, so the normal transition logic draws the colour changes.
  if (!plan._bg_rhythm) {
    const alt = bgRunFix(k, secRec);
    if (alt.size) { const secs = (plan.sections || []).map((x, i) => alt.has(i) ? { ...x, bg: alt.get(i), bg_rhythm: true } : x); return assembleEmail(ctx0, { ...plan00, ...plan, sections: secs, _bg_rhythm: true }); }
  }
  const rem = plan.reminder || {};
  // t402u: the closing block and the footer rotate through the library (plan.closing / plan.footer_style, set by the variety pass)
  // t438u (the owner, Bite W8 code reminder): text-over-photo closes (C-BLEED, C-PHOTO) are retired; stored plans route to a clean close
  if (plan.closing === 'C-BLEED' || plan.closing === 'C-PHOTO') plan = { ...plan, closing: retiredCloseFor(plan, Y, Z) };
  const closeFn = plan.closing && (Y.CLOSING_LAYOUTS[plan.closing] || Z.CLOSING_LAYOUTS_Z[plan.closing]);
  const closeRow = closeFn ? closeFn(ctx, { ...rem, ...(plan.closing_data || {}), from: prevBottom || null }) : '';
  // t64r4: an empty designed close (C-PODIUM with no verified cut-out) falls back to the clean statement close, then the reminder card
  const closeAlt = !closeRow && plan.closing === 'C-PODIUM' && Y.CLOSING_LAYOUTS['C-STATEMENT'] ? Y.CLOSING_LAYOUTS['C-STATEMENT'](ctx, { ...rem, ...(plan.closing_data || {}), cutout: undefined, from: prevBottom || null }) : '';
  rows.push(closeRow || closeAlt || S.codeReminder(ctx, { ...rem, bg: rem.bg ? tone(rem.bg) : undefined }));
  // t404u: M-CARD layout mode: everything between the top bar and the footer sits in a rounded card over a ground
  if (plan.mode === 'M-CARD' && rows.length > 2) rows.splice(1, rows.length - 1, Z.cardMode(ctx, rows.slice(1)));
  const footFn = plan.footer_style && (Y.FOOTER_LAYOUTS[plan.footer_style] || Z.FOOTER_LAYOUTS_Z[plan.footer_style]);
  const footRow = footFn ? footFn(ctx, { ...(plan.footer || {}), ...(plan.footer_data || {}) }) : '';
  let footHtml = footRow || S.footer(ctx, plan.footer || {});
  // t64r3 (the owner t429u): the closing / reminder and the footer are NEVER the same (or close) colour: when they would match, the footer
  // takes the nearest contrasting surface from the brand (light brand ground or dark ink) and is re-rendered with it
  { const cb0 = rowBg(rows[rows.length - 1] || '', 'last'), ft0 = rowBg(footHtml, 'first');
    if (cb0 && ft0 && !closingFooterOk(cb0, ft0)) {
      const alt = footerSurfaceFor(k, cb0);
      if (alt) {
        const ctxF = { ...ctx, k: { ...k, footerBg: alt.bg, footerFg: alt.fg, footerForce: true } };
        const f2 = footFn ? footFn(ctxF, { ...(plan.footer || {}), ...(plan.footer_data || {}) }) : '';
        footHtml = f2 || S.footer(ctxF, plan.footer || {});
        autoTransitions.push('closing->footer surface flip');
      }
    } }
  { const lastRow = rows[rows.length - 1] || ''; const cb = /^\s*<tr><td data-sec="mode"/.test(lastRow) ? rowBg(lastRow, 'first') : rowBg(lastRow, 'last'), ft = rowBg(footHtml, 'first'); const br = bridgeRow(ctx, plan, cb, ft, 'closing-footer'); /* t57 v248: an M-CARD body meets the footer with its ground */ if (br) { rows.push(br); autoTransitions.push('closing->footer bridge'); } }
  rows.push(footHtml);
  ctx0.autoTransitions = autoTransitions;
  ctx0.dividerRibbons = ribbons;
  const data = JSON.stringify({ planned_dividers: plannedDiv, ink: k.ink, paper: k.paper, displayAccent: k.displayAccent || null, pop: k.pop, popAlt: k.popAlt || null, logoColor: k.logoColor || null, brandPalette: [k.paper, k.sand, k.dominant, k.ink].filter((c) => c && /^#[0-9a-f]{6}$/i.test(c)), palette: [k.paper, k.sand, k.dominant, k.ink, k.deep, k.tint, k.pop, k.popAlt, k.footerBg, k.tileBg, k.tileBgSand].filter((c) => c && /^#[0-9a-f]{6}$/i.test(c)), heroBandFallback: k.dominant || null }).replace(/</g, '\\u003c');
  const link = k.href ? `<link rel="stylesheet" href="${k.href}">` : '';
  const out = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${link}<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Homemade+Apple&family=Caveat:wght@500&display=swap"><style>${libraryCss(k)}${plan && plan.qa_mobile_smaller ? '\n@media only screen and (max-width:599px){.h1{font-size:34px !important}.h2{font-size:26px !important}.rem-h{font-size:25px !important}.body{font-size:15px !important}.pname{font-size:21px !important}.btn{font-size:14px !important}.px{padding-left:14px !important;padding-right:14px !important}}' : ''}${plan && plan.qa_textgap ? `\n.pname{line-height:${plan.qa_textgap > 1 ? 1.22 : 1.16} !important;margin-bottom:${plan.qa_textgap > 1 ? 18 : 15}px !important}.p-price{margin-bottom:${plan.qa_textgap > 1 ? 16 : 13}px !important}.p-variant{margin-bottom:12px !important}.h1,.h2,.rem-h,.fhead{line-height:${plan.qa_textgap > 1 ? 1.2 : 1.12} !important}.body,.small{line-height:1.65 !important}.copyh{padding-bottom:16px !important}` : ''}${plan && plan.qa_pname ? '\n.pname{font-size:21px !important}@media only screen and (max-width:599px){.pname{font-size:18px !important}}' : ''}${plan && plan.qa_blurb_short ? '\n.p-blurb{font-size:13px !important;line-height:1.5 !important;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.pname{font-size:19px !important}.p-eyebrow{display:none !important}' : ''}${plan && plan.qa_mobile_smaller === 2 ? '\n@media only screen and (max-width:599px){.h1{font-size:29px !important}.h2,.rem-h,.fhead{font-size:22px !important;line-height:1.05 !important}.pname{font-size:19px !important}}' : ''}</style></head>
<body><table role="presentation" class="email" width="600" cellpadding="0" cellspacing="0" align="center">
${rows.filter(Boolean).join('\n')}
</table>
<script type="application/json" id="lib-data">${data}</script><script>${LIB_PAGE_SRC}</script></body></html>`;
  // t389u: stray spaces never ship: the text between tags is repaired (split words, space before punctuation, double spaces, missing space after a comma)
  // t62: the art plan's visual system (card style / radius / surface) is applied to every card, tile and step on the page
  return visualClean(stripButtonArrows(repairHtmlSpacing(applySkin(titleCaseHeadings(out), k), ctx0.vocab || null).html)).html; // t474u visual clean-up // t57 v230: no arrows in any button
}
