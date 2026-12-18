import { logoCheckFailed } from './logo-rules.js';
import { safeBodyFonts } from './palette.js';
import { applyLogoGuard } from './logo-guard.js';
// Renders a gift page from a prospect record. Port of build.py (v2) + templates/page.njk (precompiled nunjucks).
import nunjucks from 'nunjucks/browser/nunjucks-slim.js';
import TEMPLATES from './templates.gen.js';
import PAGE_CSS from '../templates/page.css';
import PAGE_JS_RAW from '../templates/page.js.txt';
import { TRACKER_JS } from './tracker.js';
const PAGE_JS = PAGE_JS_RAW.replace('/*__D100_TRACKER__*/', () => TRACKER_JS).replace('/*__LOGO_PICK__*/', () => 'window.__pickLogo=' + PICK_SRC + ';'); // v256: the gift-page logo fit runs the exact same picker as the server (src/logo-rules.js)
import COPY from './copy.json';
import { SENDER, DEFAULTS, FALLBACK_THEME } from './sender.js';
import { serviceOfferOf, highlightOf, headlineTemplateOf, headlineSubOf, closingOfferOf, sentenceCaseOffer } from './brief-offer.js';
import { parseColor, hex, contrast, mix, lum, shortName, esc } from './util.js';
import { noteHtml, defaultNote } from './note.js';
import { TAGS } from './presets.js';
import { barPill } from './util.js';
import { giftLockupTreatment } from './logo-contrast.js';
import { PICK_SRC } from './logo-rules.js'; // LOGO RULES: src/logo-rules.js
import { packageTypeOf, PACKAGES } from './package-type.js';
import { titleCase } from './design/library/headings.js';
import { popAccent } from './pop-accent.js';
import { giftPageTint } from './design/library/rule-registry.js';
import { liftDarkTheme, bandCss } from './dark-lift.js';
import { roiSectionHtml } from './roi.js';
// t57 v225 (the owner t452u): calendar titles always render capitalised ('the peptide present set: Why It Works' -> 'The Peptide Present Set: Why It Works')
export const calTitle = (s) => { const t = String(s || '').trim(); return t ? titleCase(t) : t; };

// t444u: hero bullets / gift-box "What's inside?" lines / process steps per package. 'full' keeps the long-standing copy untouched.
const DEFAULT_BULLET_RE = /^Your (new 4 step pop up sequence|new 8 email welcome series|next 15 campaigns for .+)$/;
export function packageBullets(pt, ctx) {
  if (pt === 'popup_welcome') return ['Your new 4 step pop up sequence', 'Your new 8 email welcome series', `Built around ${ctx.brand}'s products, reviews & voice`];
  if (pt === 'campaigns_only') return [`Your next 15 campaigns for ${ctx.month}`, '3 custom-designed emails every week', 'Full send calendar & core segments included'];
  return null;
}
export function packageInside(pt, ctx) {
  if (pt === 'popup_welcome') return ['Your new 4 step pop up', 'Your new 8 email welcome series', `Custom-built for ${ctx.brand}'s products & voice`];
  if (pt === 'campaigns_only') return [`Your next 15 campaigns for ${ctx.month}`, '3 custom-designed emails every week', 'Full send calendar & segments included'];
  return null;
}
// process step i (copy.json order) needs this deliverable; steps 1-3 and the last always stay
const STEP_NEEDS = { 3: 'popup', 4: 'welcome', 5: 'campaigns' };
export const stepsForPackage = (steps, pt) => { const pk = PACKAGES[pt] || PACKAGES.full; return steps.map((s, i) => ({ s, i })).filter(({ i }) => !STEP_NEEDS[i] || pk[STEP_NEEDS[i]]); };

const env = new nunjucks.Environment(new nunjucks.PrecompiledLoader(TEMPLATES), { autoescape: true });
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const dateLabel = (iso) => { const d = new Date(iso + 'T00:00:00Z'); return `${DOW[d.getUTCDay()]} ${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCDate()}`; };
export function offerOf(p) {
  const type = p.discount_type || (p.discount_amount ? 'dollar' : 'percent');
  // t57 v242 (the owner t483u, Louisville Jerky pop-up "MY AN OFFER"): the code is trimmed; a value typed as "15%" / "$10" / " 15 " is read;
  // a blank percent value is inferred from the code's trailing number (JERKY15 -> 15, only 5-50) and marked inferred
  const rawCode = String(p.discount_code ?? '').trim();
  const num = (x) => { if (x === '' || x == null) return ''; const n = parseFloat(String(x).replace(/[%$\s,]/g, '')); return Number.isFinite(n) && n > 0 ? n : ''; };
  let value = num(p.discount_value) !== '' ? num(p.discount_value) : (num(p.discount_amount) !== '' ? num(p.discount_amount) : num(p.discount_percent));
  let inferred = false;
  if (value === '' && (type === 'percent' || type === 'mystery') && rawCode) {
    const m = rawCode.match(/(\d{1,2})\s*$/);
    if (m && +m[1] >= 5 && +m[1] <= 50) { value = +m[1]; inferred = true; }
  }
  const code = rawCode || 'WELCOME';
  const gift = p.discount_gift_label || (value !== '' ? `a free $${value} gift` : 'a free gift');
  let pct = '', phrase = 'the welcome offer', headline = "You've got an offer", reveal = '';
  if (type === 'dollar') {
    phrase = value !== '' ? `$${value} off` : 'the welcome offer';
    headline = value !== '' ? `You've got $${value} OFF` : "You've got an offer";
    reveal = phrase;
  } else if (type === 'gift') {
    phrase = gift;
    headline = `You've got ${gift}`;
    reveal = gift;
  } else if (type === 'mystery') {
    phrase = 'a mystery discount';
    headline = "You've got a mystery discount!";
    reveal = value !== '' ? `${value}% off` : 'your discount';
    pct = value !== '' ? String(value) : '';
  } else {
    pct = value !== '' ? String(value) : '';
    phrase = pct ? `${pct}% off` : 'the welcome offer';
    headline = pct ? `You've got ${pct}% OFF` : "You've got an offer";
    reveal = phrase;
  }
  // absent: no value at all (never "an offer" / "My My Offer"): the shared offer words say "your welcome offer" / "Claim My Offer"
  const absent = (type === 'percent' && !pct) || (type === 'dollar' && value === '');
  if (absent) { phrase = 'your welcome offer'; headline = 'Unlock your welcome offer'; reveal = 'your welcome offer'; }
  return { type, value, pct, code, phrase, headline, reveal_phrase: reveal || phrase, gift_label: gift, inferred, absent };
}
export function loomEmbed(url) {
  if (!url) return null;
  const m = String(url).match(/loom\.com\/(?:share|embed)\/([a-f0-9]+)/);
  return m ? `https://www.loom.com/embed/${m[1]}?hide_owner=true&hide_share=true&hide_title=true&hideEmbedTopBar=true` : null;
}
export function ctxOf(p) {
  const t = p.theme || FALLBACK_THEME;
  const prods = (t.products || []).filter(x => !x.hidden);
  const [y, m] = String(p.calendar_month || '').split('-').map(Number);
  const o = offerOf(p);
  const service_offer = serviceOfferOf(p);
  const free = highlightOf(p, service_offer);
  return { brand: String(p.brand_name || '').trim() || 'your brand', first: String(p.first_name || '').trim() || 'there', month: MONTHS[(m || 1) - 1], year: y, mnum: m, code: o.code, pct: o.pct, offer_phrase: o.phrase, service_offer, free, headline_sub: headlineSubOf(p), has_first: !!String(p.first_name || '').trim(), p1: prods[0] ? shortName(prods[0].title) : 'your best seller' };
}
// t444u: a name with a stray space ("Tyler ", or a template written "{first} ,") must never leave a space before a comma ("Tyler , I will")
export const fill = (s, ctx) => typeof s === 'string' ? s.replace(/\{(brand|first|month|code|p1|pct|offer_phrase|free|service_offer)\}/g, (_, k) => ctx[k] ?? '').replace(/[ \t]+,/g, ',') : s;
// copy -> safe HTML: **bold**, and the brand name is always bold in body copy
const BN = (ctx) => `<strong class="bn">${esc(ctx.brand)}</strong>`;
const md = (s, ctx) => typeof s !== 'string' ? s : esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\{brand\}/g, BN(ctx)).replace(/\{(first|month|code|p1|pct|offer_phrase|free|service_offer)\}/g, (_, k) => esc(ctx[k] ?? ''));
const deepMd = (o, ctx) => Array.isArray(o) ? o.map(v => deepMd(v, ctx)) : (o && typeof o === 'object') ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, deepMd(v, ctx)])) : md(o, ctx);
const unmd = (o) => Array.isArray(o) ? o.map(unmd) : (o && typeof o === 'object') ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, unmd(v)])) : typeof o === 'string' ? o.replace(/\*\*/g, '') : o;

// the repeat buyer cycle: a donut of 3 arrow segments (1 left, 2 top right, 3 bottom), clockwise
function cycleSvg(Pm, B, ink, brand) {
  const pt = (a, r) => { const t = a * Math.PI / 180; return [(r * Math.sin(t)).toFixed(2), (-r * Math.cos(t)).toFixed(2)].join(' '); };
  const R = 142, r = 84, m = (R + r) / 2, tip = 10, segs = [[212, 328], [332, 448], [92, 208]];
  const fills = [0.74, 0.50, 0.24].map(k => hex(mix(Pm, B, k)));
  const paths = segs.map(([a0, a1], i) => `<path d="M${pt(a0, R)} A${R} ${R} 0 0 1 ${pt(a1, R)} L${pt(a1 + tip, m)} L${pt(a1, r)} A${r} ${r} 0 0 0 ${pt(a0, r)} L${pt(a0 + tip, m)} Z" fill="${fills[i]}"/>`).join('');
  const nums = segs.map(([a0, a1], i) => { const [x, y] = pt((a0 + a1) / 2, m).split(' '); return `<g><circle cx="${x}" cy="${y}" r="17" fill="${hex(B)}"/><text x="${x}" y="${y}" dy=".36em" text-anchor="middle" fill="${ink}">${i + 1}</text></g>`; }).join('');
  return `<svg class="cy-svg" viewBox="-160 -160 320 320" role="img" aria-label="${esc(brand)}'s repeat buyer cycle: 1 the pop up, 2 the nurture series, 3 the campaign strategy, then back to 1">${paths}${nums}<text class="cy-c1" x="0" y="-6" text-anchor="middle" fill="${ink}">${esc(brand.length > 14 ? 'Repeat' : brand)}</text><text class="cy-c2" x="0" y="16" text-anchor="middle" fill="${ink}">${brand.length > 14 ? 'buyers' : 'repeat buyers'}</text></svg>`;
}
// highlight the gift's offer phrase (e.g. "completely for free") wherever it appears in a string
function hlFree(text, free) {
  const e = esc(text), f = esc(free || '');
  if (!f) return e;
  const i = e.toLowerCase().indexOf(f.toLowerCase());
  return i < 0 ? e : e.slice(0, i) + '<mark class="hl">' + e.slice(i, i + f.length) + '</mark>' + e.slice(i + f.length);
}
const deepFill = (o, ctx) => Array.isArray(o) ? o.map(v => deepFill(v, ctx)) : (o && typeof o === 'object') ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, deepFill(v, ctx)])) : fill(o, ctx);

export function pageData(p, { preview = false } = {}) {
  const t = { ...FALLBACK_THEME, ...(p.theme || {}) };
  // LOGO RULES: src/logo-rules.js (rules block at the top); the wordmark fallback below is its one documented exception
  try { applyLogoGuard(t); } catch (e) { }   // t438u: never a product photo / solid block in the collab pill; wordmark instead
  if (logoCheckFailed(t)) { t.logo = ''; t.fallbacks = { ...(t.fallbacks || {}), logo: 'wordmark' }; } // v259: logo-rules.js rule 8
  const c0 = { ...FALLBACK_THEME.colors, ...t.colors };
  // t57 v230 (t461u): dark brands get a light readable content palette + a contrast-checked dark brand band (strip + hero)
  const lift = liftDarkTheme(c0, t.brand_palette || {});
  let c = lift ? lift.page : c0;
  // t57 v260 (rule PAGE-COLOUR): never a bland all-white page: a very light brand-tinted ground + a contrasting light tone (free design untouched)
  const tintC = packageTypeOf(p) !== 'free_design' ? giftPageTint(c, t.brand_palette || {}) : null;
  if (tintC) c = { ...c, background: tintC.background, surface: tintC.surface };
  // t57 v242 (the owner t483u): the heavy display face (Anton, Bebas, ...) is for headlines only; a heavy / display BODY font on the gift page
  // becomes a clean regular-weight sans (same rule the emails use since v229)
  const f = safeBodyFonts(t.fonts || FALLBACK_THEME.fonts);
  const ctx = ctxOf(p);
  const C = unmd(deepFill(COPY, ctx)), H = deepMd(COPY, ctx);
  const pt = packageTypeOf(p), pk = PACKAGES[pt];
  const designs = p.designs || {}, samples = p.samples || {};
  const pick = (k, i) => (samples[k] || [])[i] || null; // v262: old uploaded designs never render (design uploads retired)
  let missingDesigns = 0;
  const popup = !pk.popup ? [] : C.popup.map((s, i) => { const image = pick('popup', i); if (!image) missingDesigns++; return { ...s, image }; });
  const welcome = !pk.welcome ? [] : C.welcome.map((s, i) => { const image = pick('welcome', i); if (!image) missingDesigns++; return { ...s, image }; });
  const camps = (!pk.campaigns ? [] : (p.campaigns || [])).map((cp, i) => { if (!cp.image && !cp.sample) missingDesigns++; const d = new Date(cp.date + 'T00:00:00Z'); return { ...cp, theme: calTitle(cp.theme), image: cp.image || cp.sample || null, date_label: dateLabel(cp.date), day: d.getUTCDate(), dow: DOW[d.getUTCDay()], tag: cp.tag || 'moment', tag_label: TAGS[cp.tag || 'moment'] || '' }; });
  // calendar grid, Monday first
  const year = ctx.year || new Date().getUTCFullYear(), month = ctx.mnum || 12;
  const first = new Date(Date.UTC(year, month - 1, 1)), daysIn = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7;
  const byDay = {}; for (const cp of camps) { const d = new Date(cp.date + 'T00:00:00Z'); if (d.getUTCMonth() === month - 1) byDay[d.getUTCDate()] = cp; }
  const cells = []; for (let i = 0; i < lead; i++) cells.push({ day: 0 });
  for (let d = 1; d <= daysIn; d++) cells.push({ day: d, camp: byDay[d] });
  while (cells.length % 7) cells.push({ day: 0 });
  const weeks = [];
  for (let r = 0; r < cells.length / 7; r++) {
    const row = cells.slice(r * 7, r * 7 + 7), days = row.filter(x => x.day).map(x => x.day), cps = row.filter(x => x.camp).map(x => x.camp);
    if (cps.length) weeks.push({ label: `Week ${weeks.length + 1} · ${MONTHS[month - 1].slice(0, 3)} ${days[0]}–${days[days.length - 1]}`, camps: cps });
  }
  const usedTags = [...new Set(camps.map(x => x.tag))];
  const cal_tags = Object.entries(TAGS).filter(([k]) => usedTags.includes(k)).map(([key, label]) => ({ key, label }));
  // hero products: tallest in the middle
  // rebuild: the label API's gift products (owner brand's single products with their card photos) when the library run saved them
  let hero = (Array.isArray(t.gift_products) && t.gift_products.length ? t.gift_products : (t.products || []).filter(x => !x.hidden)).slice(0, 3).map(x => ({ ...x, image: x.image ? String(x.image).replace(/([?&]width=)\d+/, '$11400') : x.image }));
  if (hero.length >= 3) hero = [hero[1], hero[0], hero[2]];
  // contrast-safe muted text and primary-as-text (>= 4.6:1 on page and surface)
  const T = parseColor(c.text), B = parseColor(c.background), S = parseColor(c.surface), Pm = parseColor(c.primary);
  let muted = c.text; for (let k = 40; k <= 100; k += 2) { const m_ = mix(B, T, k / 100); if (contrast(m_, B) >= 4.6 && contrast(m_, S) >= 4.6) { muted = hex(m_); break; } }
  let primary_ink = c.primary; for (let k = 0; k <= 100; k += 4) { const m_ = mix(Pm, T, k / 100); if (contrast(m_, B) >= 4.6 && contrast(m_, S) >= 4.6) { primary_ink = hex(m_); break; } }
  const serifH = ['Young Serif', 'Libre Caslon Text', 'Source Serif 4'].includes(f.heading.family) || /serif|caslon|garamond|playfair|lora/i.test(f.heading.family) && !/sans/i.test(f.heading.family);
  const radius = c.button_radius || '6px';
  const rpx = radius === '999px' ? 999 : (parseFloat(radius) || 6);
  const panel_r = rpx <= 4 ? '4px' : rpx < 20 ? '14px' : '20px';
  const fam = [...new Set([f.heading.family, f.body.family])].map(x => 'family=' + encodeURIComponent(x).replace(/%20/g, '+') + (x === 'Young Serif' ? '' : ':wght@400;500;600;700')).join('&');
  const fonts_href = `https://fonts.googleapis.com/css2?${fam}&family=Nothing+You+Could+Do&family=Caveat:wght@500;600&family=Homemade+Apple&display=swap`;
  const priced = (t.products || []).slice(0, 6).filter(x => x.price);
  const aov = priced.length ? Math.round(priced.reduce((a, x) => a + parseFloat(x.price), 0) / priced.length * 1.3) : 60;
  const loom = loomEmbed(p.loom_url);
  const missing = [];
  // Loom is optional: pages can publish without a video.
  if (!p.theme) missing.push('brand scrape');
  if (missingDesigns) missing.push(`${missingDesigns} designs not generated yet (press Generate)`);
  const founderPic = p.prospect_photo || t.founder?.photo || t.heroes?.founder || null;
  const snap = founderPic ? { src: founderPic, alt: (t.founder && t.founder.name) || ctx.first, caption: `${ctx.first} @ ${ctx.brand}`, them: true } : null;
  const lock = giftLockupTreatment(t.logo_meta, lift ? { ...c0, ...lift.band } : c);
  // t57 v229 (the owner t458u): highlight + reminder pill colour = the brand's vibrant pop colour (never a muddy black/grey mix)
  // t57 v247 (the owner t509u): when no vibrant brand colour exists, fall back through the brand's other colours (>= 3:1 on the grounds the highlight sits on)
  const popA = popAccent(c0, t.brand_palette || {}, { theme: t, grounds: lift ? [lift.page.background, lift.page.surface, lift.band.background] : [c.background, c.surface] });
  const pop_vars = popA.pop ? '--pop:' + popA.pop + ';--pill:' + popA.pop + ';--on-pop:' + popA.onPop + ';--on-pop-hero:' + popA.onPop + ';' : '--pop:color-mix(in srgb,var(--accent) 55%,transparent);--pill:color-mix(in srgb,var(--accent) 55%,var(--bg));--on-pop:var(--ink);';
  const data = {
    pop_vars, pop_source: popA.source, band_class: lift ? ' dkband' : '', band_css: new nunjucks.runtime.SafeString((lift ? bandCss(lift.band) : '') + (tintC ? '.reply,.cal-embed,.thumb,.design{background:#ffffff}' : '')), page_tint: tintC ? { bg: tintC.background, surface: tintC.surface, base: tintC.base } : null,
    roi_html: new nunjucks.runtime.SafeString(roiSectionHtml({ brand: ctx.brand, aov })),
    page_id: p.id, brand: ctx.brand, first: ctx.first, month_name: ctx.month, year, code: ctx.code, pct: ctx.pct, p1: ctx.p1,
    c, f: { heading: f.heading.family, body: f.body.family, heading_fallback: serifH ? 'Georgia,serif' : 'system-ui,sans-serif', heading_weight: 400 /* t57 v243 (the owner t491u): regular-weight headings */, heading_track: serifH ? '-0.01em' : '-0.025em' },
    radius, panel_r, muted, primary_ink, scheme: lum(B) < 0.4 ? 'dark' : 'light', primary_hex: c.primary.replace('#', ''),
    favicon: t.favicon || '/static/agency-icon.png', logo: t.logo, lockup_class: lock.className, lockup_bg: '', lockup_filter: lock.filter || '', logo_kind: (t.logo_meta && t.logo_meta.kind) || '', lockup_mode: lock.mode, lockup_plate: !!lock.plate, plate_bg: lock.plateBg || '', logo_ink: (t.logo_meta && t.logo_meta.ink) ? hex(t.logo_meta.ink) : '', fonts_href, loom_embed: loom, sender: SENDER, hero_products: hero,
    package_welcome: (p.samples && p.samples.package && p.samples.package.welcome) || null,
    package_popup: (p.samples && p.samples.package && p.samples.package.popup) || null,
    package_type: pt, inc: { popup: pk.popup, welcome: pk.welcome, campaigns: pk.campaigns },
    // campaigns-only: the gift box shows Campaign Email 1 + 2 (high-DPI crops from the pipeline, else the full designs) and no pop-up card
    package_c1: (p.samples && p.samples.package && p.samples.package.campaign1) || (camps[0] && camps[0].image) || null,
    package_c2: (p.samples && p.samples.package && p.samples.package.campaign2) || (camps[1] && camps[1].image) || null,
    og_desc: new nunjucks.runtime.SafeString(esc(`Made for ${ctx.first} at ${ctx.brand}: ` + (pt === 'campaigns_only' ? `your next 15 campaigns for ${ctx.month}.` : pt === 'popup_welcome' ? 'a new pop up and an 8 part welcome series.' : `a new pop up, an 8 part welcome series and your next 15 campaigns for ${ctx.month}.`))),
    inside_items: packageInside(pt, ctx) || [popup.length && `Your new ${popup.length} step pop up`, welcome.length && `Your new ${welcome.length} email welcome series`, camps.length && `Your next ${camps.length} campaigns for ${ctx.month}`].filter(Boolean),
    H, bn: new nunjucks.runtime.SafeString(BN(ctx)), inside_camp: (() => { const w = camps.filter(x => x.image); return (w[Math.min(w.length - 1, 2)] || {}).image || null; })(), prospect_photo: p.prospect_photo || null,
    cycle_svg: new nunjucks.runtime.SafeString(cycleSvg(Pm, B, primary_ink, ctx.brand)),
    steps: stepsForPackage(C.steps, pt).map(({ s, i }) => ({ ...s, body_html: H.steps[i].body })), pillars: C.pillars, versus: C.versus, popup, changes: C.changes, welcome,
    cal_cells: cells, cal_weeks: weeks, cal_tags, bullets: (() => {
      const mine = (p.bullets || []).map(b => fill(b, ctx)).filter(Boolean), preset = packageBullets(pt, ctx);
      // a smaller package swaps the stock bullets for its own; bullets the owner wrote by hand are kept
      return preset && (!mine.length || mine.every(b => DEFAULT_BULLET_RE.test(b))) ? preset : mine;
    })(),
    headline_h: (() => {
      let h = headlineTemplateOf(p);
      if (!ctx.has_first) h = h.replace(/^\s*\{first\}\s*,\s*(\w)/, (_, c) => c.toUpperCase()).replace(/,?\s*\{first\}/g, '');
      return new nunjucks.runtime.SafeString(hlFree(fill(h, ctx), ctx.free));
    })(),
    headline_sub: fill(headlineSubOf(p), ctx),
    for_h: new nunjucks.runtime.SafeString(esc(fill(headlineSubOf(p), ctx))),
    gift_kicker_h: new nunjucks.runtime.SafeString(hlFree(`We'll run all of this, ${ctx.free}`, ctx.free)),
    gift_kicker_d: 'For the next 30 days, completely done for you.',
    about_offer_h: new nunjucks.runtime.SafeString(hlFree(sentenceCaseOffer(fill('{service_offer}.', ctx)), ctx.free)),
    bar_pill: barPill(ctx.free, ctx.service_offer),
    free_h: new nunjucks.runtime.SafeString(`<mark class="hl">${esc(ctx.free)}</mark>`),
    offer: sentenceCaseOffer(fill(closingOfferOf(p), ctx)), offer_accent: fill(p.offer_accent ?? DEFAULTS.offer_accent ?? '', ctx),
    offer_h: (() => { const hl = (x) => hlFree(x, ctx.free); const o = sentenceCaseOffer(fill(closingOfferOf(p), ctx)), a = fill(p.offer_accent ?? DEFAULTS.offer_accent ?? '', ctx); return new nunjucks.runtime.SafeString(hl(o) + (a ? ' ' + hl(a) : '')); })(),
    aov, missing, preview, snap, track_url: preview ? '' : '/api/track',
    reply_href: `mailto:${SENDER.email}?subject=` + encodeURIComponent(`Re: ${ctx.brand} Special Package`),
    book_subject: encodeURIComponent(`Book a call: ${ctx.brand} Special Package`),
    note_html: noteHtml(fill(p.note || defaultNote(p, ctx), ctx), SENDER, !!loom),
    css: new nunjucks.runtime.SafeString(PAGE_CSS), js: new nunjucks.runtime.SafeString(PAGE_JS),
  };
  return data;
}
// free-design (t57 fd1) reuses pageData; the D100 page output is unchanged
export function renderPage(p, opts = {}) { return env.render('page.njk', pageData(p, opts)); }
