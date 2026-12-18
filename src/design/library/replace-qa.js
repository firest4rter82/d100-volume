// t57 v259 (the owner t596u: "a fallback must never leave anything empty"): the REPLACE pass and the final structural check.
// Blocking means replace, never just remove. Runs on the best render's plan after the QA loop, when a blocking gate still fails:
//   - a product card whose photo / identity / price still fails -> another product with a CODE-VERIFIED front shot (cat.card_verified,
//     measured by the photo pre-flight with the same in-page tests as the card gate), never a bundle unless the email is about it, never a
//     product already on the email. No such product -> the section becomes a different COMPLETE section (unused real reviews, else an
//     education block from the site's own FAQs); only a multi-card row that keeps >= 2 good cards just shows one fewer card.
//   - a hero that still fails (empty gap / broken image) -> the next-best photo, then a proper text hero within the series text-hero caps.
// emailStructure(html) is the LAST check before an email ships: a hero, a real complete body and a footer, and no empty section.
import { familyOf } from './struct-qa.js';
import { bundleAllowed, verifiedFronts, isBundleProduct, renameProductInPlan } from './photo-rules.js';
import { descriptiveBlurb } from './product-copy.js';
import { PRODUCT_CTA } from './cta-label.js';
import { isRealReviewText, cleanReviewQuote, cleanReviewerName, completeQuote } from '../../review-filter.js';
import { authorKey, quoteKey } from './quality-lock.js';

// gates that never ship failing: the replace pass runs for them (RERENDER_FUTILE ones included: code replaces, it does not re-render the same thing)
export const BLOCKING_GATES = ['product_image_match', 'product_identity', 'product_price', 'hero_gap', 'button_wrap', 'email_structure', 'hero_image', 'hero_muse_only', 'button_style', 'contrast', 'logo_once', 'footer_wordmark', 'headline_complete', 'review_image', 'review_image_match', 'opener_bar', 'bg_run', 'card_pack', 'divider_drop']; // v260: + the rule-registry gates
const ITEM_KEYS = ['items', 'picks', 'products'];
const stem = (u) => String(u || '').split('?')[0];
const vis = (x) => String(x == null ? '' : x).replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&[a-z]+;|&#\d+;/gi, ' ').replace(/\s+/g, ' ').trim();
const words = (x) => vis(x).split(' ').filter((w) => /[a-z0-9]/i.test(w)).length;

function productsOnEmail(plan) {
  const s = new Set();
  const walk = (o) => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) { o.forEach(walk); return; } if (o.product && typeof o.quote !== 'string') s.add(o.product); for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v); };
  walk(plan && plan.sections); walk(plan && plan.closing_data);
  return s;
}
// the best replacement product: a code-verified front shot, not on the email, not merch / out of season, no bundle unless allowed
export function verifiedAlternative(plan, cat, { exclude = new Set(), prefer = null } = {}) {
  if (!cat || !cat.card_verified) return null;
  const on = productsOnEmail(plan);
  const ok = (cat.products || []).filter((p) => p && !on.has(p.id) && !exclude.has(p.id) && !p.merch && !p.off_season && p.hero_ok !== false
    && (verifiedFronts(cat, p.id) || []).length && (!isBundleProduct(p, cat) || bundleAllowed(plan, p)));
  if (!ok.length) return null;
  const pf = prefer && prefer.family;
  return ok.sort((a, b) => ((pf && b.family === pf) ? 1 : 0) - ((pf && a.family === pf) ? 1 : 0))[0];
}
export function swapInto(it, alt, cat) {
  const url = verifiedFronts(cat, alt.id)[0];
  const ph = (alt.photos || []).find((x) => stem(x.url) === stem(url));
  const hadCta = it.cta !== undefined;
  Object.assign(it, { product: alt.id, name: alt.name, sub: alt.sub || '', price: alt.price || '', compare_at: alt.compare_at || '', href: alt.url || it.href, image: url, image_id: ph ? ph.id : '', fit: 'contain', eyebrow: '' });
  if (typeof it.blurb === 'string' || it.blurb === undefined) it.blurb = descriptiveBlurb(alt, { brand: (cat && cat.brand) || '' });
  if (hadCta) it.cta = PRODUCT_CTA;
  delete it.photos; delete it.alts; delete it.images;
}

// ---- complete alternative sections ----
function freshReviews(plan, cat, n = 3) {
  const used = (cat && cat._series_used_quotes) || new Set();
  const onEmail = new Set(); const authors = new Set();
  const walk = (o) => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) { o.forEach(walk); return; } if (typeof o.quote === 'string') { onEmail.add(quoteKey(o.quote)); const a = authorKey(cleanReviewerName(o.name)); if (a) authors.add(a); } for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v); };
  walk(plan && plan.sections);
  const out = [];
  for (const r of (cat && cat.reviews) || []) {
    if (!r || !isRealReviewText(r.quote)) continue;
    const q = completeQuote(cleanReviewQuote(r.quote)); if (!q || words(q) < 5) continue;
    const name = cleanReviewerName(r.name); const ak = authorKey(name); if (!ak || authors.has(ak)) continue;
    const qk = quoteKey(q); if (used.has(qk) || onEmail.has(qk)) continue;
    authors.add(ak); out.push({ ...r, name, quote: q, rating: Math.max(4, Math.min(5, Number(r.rating) || 5)) });
    if (out.length >= n) break;
  }
  return out;
}
function faqSteps(plan, cat, n = 3) {
  const out = [];
  const onEmail = JSON.stringify((plan && plan.sections) || []).toLowerCase();
  for (const f of (cat && cat.faqs) || []) {
    const q = vis(f && f.q), a = vis(f && f.a);
    if (words(q) < 3 || words(a) < 6 || /code|discount|% off|coupon|promo/i.test(q + ' ' + a)) continue;
    if (onEmail.includes(q.toLowerCase().slice(0, 30))) continue;
    let body = a.length > 170 ? (a.slice(0, 170).replace(/[^.!?]*$/, '').trim() || a.slice(0, 160).replace(/\s+\S*$/, '') + '.') : a;
    out.push({ title: q.length > 70 ? q.slice(0, 68).replace(/\s+\S*$/, '') + '?' : q, body });
    if (out.length >= n) break;
  }
  return out;
}
// a complete section to put where a failing one was; null when the brand has nothing real to fill it with
export function fillerSection(plan, cat, { site = '' } = {}) {
  const revs = freshReviews(plan, cat, 3);
  if (revs.length >= 2) {
    const used = cat && cat._series_used_quotes; if (used && used.add) for (const r of revs) used.add(quoteKey(r.quote));
    return { type: 'reviews', kicker: 'Reviews', heading_html: 'What customers<br>are saying.', items: revs, cta: PRODUCT_CTA, href: site || undefined, _filler: 'reviews' };
  }
  const steps = faqSteps(plan, cat, 3);
  if (steps.length >= 2) return { type: 'tips-list', kicker: 'Good to know', heading_html: 'Good to know', steps, cta: PRODUCT_CTA, href: site || undefined, _filler: 'education' };
  return null;
}

// v262 pre-render integrity gate (the owner): never blocks, never ships an empty section. An FAQ thread with < 2 turns is filled from the site FAQs or
// the brand FAQ set; an empty product / review / steps block is replaced by a complete known-good block (real reviews, else FAQ steps).
const ITEM_SECS = /^(products|reviews|review-post|tips-list|steps|step-pills)/;
export function integrityGate(plan, cat, { site = '' } = {}) {
  const log = []; const secs = (plan && plan.sections) || [];
  for (let i = 0; i < secs.length; i++) {
    const s = secs[i]; if (!s || typeof s !== 'object') continue;
    if (s.type === 'sms-thread') {
      const turns = Array.isArray(s.turns) ? s.turns.filter((t) => t && t.q && t.a) : [];
      if (turns.length < 2) { s.turns = ((cat && cat.faqs) || []).slice(0, 4).map((f) => ({ q: f.q, a: f.a })); log.push('FAQ thread filled from ' + (cat && cat.faqs_generated ? 'the brand FAQ set' : 'the site FAQs')); }
      continue;
    }
    const arr = Array.isArray(s.items) ? s.items : (Array.isArray(s.steps) ? s.steps : null);
    if (arr && ITEM_SECS.test(String(s.type || '')) && !arr.filter(Boolean).length) {
      const f = fillerSection(plan, cat, { site });
      if (f) { secs[i] = f; log.push(s.type + ' #' + (i + 1) + ' was empty -> ' + f._filler); }
      else { secs.splice(i, 1); log.push(s.type + ' #' + (i + 1) + ' was empty -> removed (nothing real to fill it)'); i--; }
    }
  }
  return log;
}
// replace the failing cards / sections of a plan. bad: Set of product ids (gate reasons). Returns the change log (never empties a slot).
export function replaceCards(plan, cat, bad, { site = '' } = {}) {
  const log = [];
  if (!plan || !Array.isArray(plan.sections) || !bad || !bad.size) return log;
  const tried = new Set(bad);
  const out = [];
  for (const s of plan.sections) {
    if (!s || s.type === 'hero' || familyOf(s.type) === 'reviews') { out.push(s); continue; }
    let replaceWhole = false;
    for (const key of ITEM_KEYS) {
      const arr = s[key]; if (!Array.isArray(arr)) continue;
      const cards = arr.filter((it) => it && it.product && typeof it.quote !== 'string');
      if (!cards.length) continue;
      const keep = [];
      for (const it of arr) {
        if (!(it && it.product && typeof it.quote !== 'string' && bad.has(it.product))) { keep.push(it); continue; }
        const me = (cat.products || []).find((p) => p.id === it.product) || null;
        const alt = verifiedAlternative(plan, cat, { exclude: tried, prefer: me });
        if (alt) { const oldName = it.name || (me && me.name) || ''; log.push((s.type || 'section') + ': ' + (it.name || it.product) + ' -> ' + alt.name + ' (code-verified front shot)'); tried.add(alt.id); swapInto(it, alt, cat); renameProductInPlan(plan, oldName, alt.name); keep.push(it); }
        else log.push((s.type || 'section') + ': no verified replacement for ' + (it.name || it.product));
      }
      const good = keep.filter((it) => it && it.product && typeof it.quote !== 'string' && !bad.has(it.product));
      if (keep.length === arr.length) continue;
      if (good.length >= 2 && cards.length >= 3) { s[key] = keep.filter((it) => !(it && it.product && bad.has(it.product))); if (s[key].filter((x) => x && x.product).length % 2 === 1 && cards.length % 2 === 0 && s[key].length > 2) s[key] = s[key].slice(0, -1); log.push((s.type || 'section') + ': shows ' + s[key].length + ' cards (one fewer)'); }
      else replaceWhole = true;
    }
    if (!replaceWhole && s.item && s.item.product && bad.has(s.item.product)) {
      const me = (cat.products || []).find((p) => p.id === s.item.product) || null;
      const alt = verifiedAlternative(plan, cat, { exclude: tried, prefer: me });
      if (alt && !s.about_product) { log.push((s.type || 'section') + ': ' + (s.item.name || s.item.product) + ' -> ' + alt.name + ' (code-verified front shot)'); tried.add(alt.id); const oldName = s.item.name || (me && me.name) || ''; swapInto(s.item, alt, cat); renameProductInPlan(plan, oldName, alt.name); }
      else replaceWhole = true;
    }
    if (replaceWhole) {
      const f = fillerSection({ ...plan, sections: [...out, ...plan.sections.slice(plan.sections.indexOf(s) + 1)] }, cat, { site });
      if (f) { if (s.bg) f.bg = s.bg; out.push(f); log.push((s.type || 'section') + ' -> ' + f._filler + ' section (no product with a verified front shot)'); continue; }
      log.push((s.type || 'section') + ': kept (no verified product and nothing real to replace it with) -> needs a look');
    }
    out.push(s);
  }
  plan.sections = out;
  const cd = plan.closing_data;
  if (cd && Array.isArray(cd.items)) for (const it of cd.items) {
    if (!(it && it.product && bad.has(it.product))) continue;
    const alt = verifiedAlternative(plan, cat, { exclude: tried });
    if (alt) { tried.add(alt.id); swapInto(it, alt, cat); log.push('P.S. pick -> ' + alt.name); }
  }
  return log;
}

// the series text-hero caps are checked by the caller (ctx.textHeroOk). v263: the "next-best photo" alternate is gone (it put a real
// photo into the hero); a failing non-scene hero becomes a capped text hero where allowed, else the clean no-image hero band
export function replaceHero(plan, { textOk = () => true } = {}) {
  const hero = (plan.sections || []).find((s) => s && s.type === 'hero');
  if (!hero || hero.text_only || hero.text_style || hero.no_image) return null;
  if (hero.variant === 'H-P' || hero.ai_scene) return null; // a founder portrait / paid AI scene is never thrown away here
  hero.image = null; hero.image_id = null; hero.ai_scene = false; hero.edge = null; hero.layout = null; hero.framed = false; hero.cutout = false;
  if (!textOk()) { hero.text_only = false; hero.text_style = null; hero.no_image = true; return 'hero -> no-image hero band (Muse-only heroes)'; }
  hero.text_only = true; hero.text_style = 'T-HEADLINE';
  return 'hero -> text hero (T-HEADLINE, within the series cap)';
}

// ---- the final structural check (HTML, after every cleanup) ----
const SEC_RE = /<(td|tr|table|div)\b[^>]*\bdata-sec="([a-z0-9-]+)"[^>]*>/gi;
const NON_BODY = new Set(['hero', 'founder-note', 'letter', 'letter-email', 'footer', 'transition', 'ticker', 'mode', 'topbar', 'header', 'preheader', 'reminder']);
export function emailStructure(html) {
  const s = String(html || ''); const issues = [];
  const marks = []; let m; SEC_RE.lastIndex = 0;
  while ((m = SEC_RE.exec(s))) { if (/data-hero-logo=/.test(m[0])) continue; marks.push({ at: m.index, sec: m[2] }); } // v260: a logo-only header row is part of the hero, never an "empty hero" 
  const chunk = (i) => s.slice(marks[i].at, i + 1 < marks.length ? marks[i + 1].at : s.length);
  const has = (re) => marks.some((x) => re.test(x.sec));
  if (!has(/^(hero|founder-note|letter|letter-email)$/)) issues.push('hero missing');
  if (!has(/^footer$/)) issues.push('footer missing');
  let body = 0;
  marks.forEach((x, i) => {
    if (x.sec === 'transition' || x.sec === 'mode') return;
    const c = chunk(i);
    const text = vis(c.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<svg[\s\S]*?<\/svg>/gi, ' '));
    const img = /<img\b[^>]*src="[^"]+"|background-image:\s*url\(['"]?[^'")\s]+/i.test(c);
    if (words(text) < 2 && !img) issues.push('empty section: ' + x.sec);
    if (!NON_BODY.has(x.sec) && words(text) >= 3) body++;
  });
  if (body < 1) issues.push('no real body section');
  return { ok: !issues.length, issues, body_sections: body, sections: marks.length };
}
