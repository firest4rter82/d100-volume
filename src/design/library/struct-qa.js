// t57 v248 (the owner t512u / t514u: "holistic, goes over all aspects"): whole-email STRUCTURAL validator. Runs LAST in the deterministic
// pre-render content check (after the offer scrub, photo rules, card QA and review dedupe), once per email, no model call, no retry loop.
// Every section type the library renders is covered by a family rule (SECTION_FAMILIES); each rule checks the fields that family
// needs (present, real text of a sane length, owned by the right product / reviewer) and auto-fixes by trimming, replacing from the
// catalogue / site FAQs / unused real reviews, or removing the item or section. Whatever is still wrong is returned as a note that
// reaches the dashboard (needs a look). HTML-level checks after assembly (divider seams, product buttons, empty bubbles, review text)
// live in htmlStructCheck below.
import { cardPhotoOf } from '../../assets/catalogue-adapter.js';
import { cleanReviewQuote, cleanReviewerName, isRealReviewText, completeQuote } from '../../review-filter.js';
import { authorKey, quoteKey } from './quality-lock.js';
import { capCta, PRODUCT_CTA } from './cta-label.js';

// ---- the audit: every section type the assembler emits, grouped by what it carries ----
export const SECTION_FAMILIES = {
  hero: ['hero', 'founder-note', 'letter', 'letter-email'],
  trust: ['ticker'],
  statement: ['bridge', 'highlight', 'statement-box', 'callout'],
  products: ['products-2up', 'products-alt', 'products-checker', 'products-circles', 'products-offset', 'products-panels', 'products-polaroid', 'products-ranked', 'collection-bands'],
  product_feature: ['spotlight', 'callout-info', 'annotated', 'cutout-stage'],
  reviews: ['reviews', 'reviews-featured', 'review-post', 'reviews-collage', 'reviews-qrows', 'reviews-stars', 'reviews-story'],
  faq: ['sms-thread', 'myth-fact'],
  points: ['steps', 'steps-tabs', 'step-pills', 'tips-list', 'pill-columns', 'feature-pills'],
  compare: ['compare-table', 'versus', 'versus-cols'],
  divider: ['transition'],
};
export const familyOf = (type) => { for (const [f, list] of Object.entries(SECTION_FAMILIES)) if (list.includes(type)) return f; return 'other'; };

// ---- text primitives ----
const vis = (x) => String(x == null ? '' : x).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&[a-z]+;|&#\d+;/gi, ' ').replace(/\s+/g, ' ').trim();
const words = (x) => vis(x).split(' ').filter((w) => /[a-z0-9]/i.test(w)).length;
// code, template leftovers, placeholders, widget / form UI
export const JUNK_RE = /\{\{|\}\}|\$\{|\bundefined\b|\bnull\b|\bNaN\b|\[object [A-Za-z]+\]|lorem ipsum|\[(product|brand|name|insert|your|placeholder|todo|tbd)[^\]]*\]|<\/?(script|style|div|span)\b|\bfunction\s*\(|=>|!important|\.jdgm|jdgm-|@media|\b(xxx+|tbd|todo)\b/i;
export const isJunkText = (x) => JUNK_RE.test(String(x || ''));
// a field holding real words: not empty, not junk, at least n words
export const realText = (x, n = 1) => { const v = vis(x); return !!v && !isJunkText(x) && words(v) >= n; };
const ARROW_RE = /\s*([\u2192\u203a\u00bb\u279c\u27f6]|->|&rarr;|&raquo;)\s*/g;
// a real FAQ / Q&A turn: 3+ word question, 4+ word answer, never a stub ("Yes.")
export const STUB_ANSWER_RE = /^\s*(yes|no|yep|nope|sure|absolutely|of course|definitely|correct|true|false|maybe|n\/a|tbd|-+|\.+)[.!]*\s*$/i;
export function turnOk(t) {
  if (!t || typeof t !== 'object') return false;
  const q = vis(t.q), a = vis(t.a);
  return words(q) >= 3 && words(a) >= 4 && a.length >= 18 && !STUB_ANSWER_RE.test(a) && !isJunkText(t.q) && !isJunkText(t.a);
}
const OFFERISH = /\$\s?\d+\s*off|\d+\s?%\s*off|\b(promo|discount|coupon) code\b|\buse code\b|\bcode [A-Z0-9]{4,}\b/i;
const HEX = /^#[0-9a-f]{6}$/i;
const gap = (a, b) => { let d = 0; for (let i = 1; i < 6; i += 2) d += Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)); return d; };
const stemOf = (u) => String(u || '').split('?')[0].split('/').pop().replace(/_(\d+x\d*|\d*x\d+)(?=\.)/, '').toLowerCase();

const DEFAULT_HEAD = { faq: 'Your questions,<br>answered.', reviews: 'What customers<br>are saying.', products: 'Customer<br>favourites.', points: 'How it<br>works.', compare: 'Why it<br>stands out.' };
const TEXT_FIELDS = ['kicker', 'heading_html', 'heading', 'headline_html', 'headline', 'sub', 'body', 'statement', 'note', 'mission', 'greeting', 'eyebrow', 'blurb'];
const REQUIRED_HEAD = { hero: ['headline_html', 'headline', 'heading_html', 'heading'] };

// ---- product checks (every card, single feature item and closing pick) ----
function productFix(it, cat, where, fixes, notes) {
  if (!it || typeof it !== 'object') return false;
  const prods = (cat && cat.products) || [];
  if (!it.product) { if (it.name || it.image) notes.push(where + ': product card without a product id'); return true; }
  const pr = prods.find((p) => p.id === it.product);
  if (!pr) { fixes.push(where + ': card for an unknown product ' + it.product + ' removed'); return false; }
  // name owned by the product: at least one word in common with the catalogue name, else the catalogue name
  const nw = (x) => new Set(vis(x).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3));
  // distinctive words only: words that also name other products ("taffy", the brand) do not prove the card is about this one
  const others = new Set(); for (const p of prods) if (p !== pr) for (const w of nw(p.name || p.title)) others.add(w);
  const own0 = nw(pr.name || pr.title), own = new Set([...own0].filter((w) => !others.has(w)));
  const mineName = (x) => { const ws = nw(x); if (own.size) return [...ws].some((w) => own.has(w)); return [...ws].some((w) => own0.has(w)); };
  if (!realText(it.name) || (own0.size && !mineName(it.name))) { fixes.push(where + ': card name "' + vis(it.name).slice(0, 40) + '" -> "' + (pr.name || pr.title) + '"'); it.name = pr.name || pr.title; }
  // image is one of THIS product's photos
  const photos = (pr.photos || []).filter((p) => p && p.url);
  if (it.image && photos.length && !/^(data:|\/a\/img_)/.test(String(it.image)) && !String(it.image).includes('/a/img_') && !String(it.image).includes('/design/library/') && !/^AI-/.test(String(it.image_id || ''))) {
    const mine = photos.some((p) => stemOf(p.url) === stemOf(it.image)) || (pr.image && stemOf(pr.image) === stemOf(it.image));
    if (!mine) { const ph = cardPhotoOf({ photos }, cat); fixes.push(where + ': image belonged to another product -> its own photo'); it.image = ph.url; it.image_id = ph.id; }
  }
  if (!it.image && photos.length) { const ph = cardPhotoOf({ photos }, cat); it.image = ph.url; it.image_id = ph.id; fixes.push(where + ': missing card image -> its own photo'); }
  if (!it.image && !photos.length) { fixes.push(where + ': card with no photo removed'); return false; }
  for (const f of ['blurb', 'eyebrow', 'sub']) if (typeof it[f] === 'string' && it[f] && (isJunkText(it[f]) || !realText(it[f]))) { fixes.push(where + ': junk ' + f + ' removed'); it[f] = ''; }
  if (typeof it.blurb === 'string' && it.blurb.length > 260) { const cut = it.blurb.slice(0, 260).replace(/[^.!?]*$/, '').trim(); it.blurb = cut || it.blurb.slice(0, 240).replace(/\s+\S*$/, '') + '.'; fixes.push(where + ': card copy shortened to whole sentences'); }
  if (it.cta !== undefined && !/^shop now$/i.test(String(it.cta || '').trim())) { fixes.push(where + ': product button "' + vis(it.cta) + '" -> "' + PRODUCT_CTA + '"'); it.cta = PRODUCT_CTA; }
  return true;
}

// ---- review checks: real text, real distinct people, clean names ----
function reviewPass(list, cat, seenAuthors, where, fixes, notes, single) {
  // v257: replacements are complete-sentence quotes not already shown anywhere in the series (cat._series_used_quotes, set by the run)
  const seriesUsed = (cat && cat._series_used_quotes) || null;
  const pool = ((cat && cat.reviews) || []).filter((r) => r && isRealReviewText(r.quote) && authorKey(cleanReviewerName(r.name)) && completeQuote(cleanReviewQuote(r.quote)) && !(seriesUsed && seriesUsed.has(quoteKey(completeQuote(cleanReviewQuote(r.quote))))));
  const out = [];
  const usedQuotes = new Set();
  for (const r0 of list) {
    if (!r0 || typeof r0 !== 'object' || typeof r0.quote !== 'string') { if (r0) out.push(r0); continue; }
    let r = r0;
    const clean = cleanReviewQuote(r.quote);
    const name = cleanReviewerName(r.name);
    const bad = !clean || !completeQuote(clean) || /verified (buyer|purchase|reviewer)/i.test(r.quote) || isJunkText(r.quote);
    const ak = authorKey(name);
    const dup = ak && seenAuthors.has(ak);
    if (bad || dup) {
      const alt = pool.find((x) => { const k = authorKey(cleanReviewerName(x.name)); return k && !seenAuthors.has(k) && !usedQuotes.has(x.quote); });
      if (alt) { const c = { ...alt, name: cleanReviewerName(alt.name), quote: completeQuote(cleanReviewQuote(alt.quote)) }; if (seriesUsed) seriesUsed.add(quoteKey(c.quote)); delete c.item; if (r.item) c.item = r.item; delete c.photo; r = c; fixes.push(where + ': ' + (bad ? 'review that is not a real person\'s words' : 'second review from the same person') + ' replaced by another real review'); }
      else { fixes.push(where + ': ' + (bad ? 'review that is not a real person\'s words' : 'second review from the same person') + ' removed'); continue; }
    } else if (completeQuote(clean) !== r.quote || name !== r.name) { r = { ...r, quote: completeQuote(clean), name: name || r.name }; if (name !== r0.name) fixes.push(where + ': reviewer name cleaned ("' + vis(r0.name).slice(0, 30) + '" -> "' + name + '")'); }
    const k2 = authorKey(cleanReviewerName(r.name)); if (k2) seenAuthors.add(k2);
    usedQuotes.add(r.quote);
    out.push(r);
    if (single) break;
  }
  return out;
}

// ---- the validator ----
export function structCheckPlan(plan, cat, { faqs = null } = {}) {
  const t0 = Date.now();
  const fixes = [], notes = [];
  if (!plan || !Array.isArray(plan.sections)) return { fixes, notes, ms: 0, checked: {} };
  const checked = {};
  const drop = new Set();
  const seenAuthors = new Set();
  const siteFaqs = (faqs || (cat && cat.faqs) || []).filter((f) => f && turnOk({ q: f.q, a: f.a }) && !OFFERISH.test(f.q + ' ' + f.a));
  const btn = (o, key, where, product) => {
    if (!o || typeof o[key] !== 'string') return;
    let v = o[key].replace(ARROW_RE, ' ').replace(/\s+/g, ' ').trim();
    if (product) v = PRODUCT_CTA;
    if (!v || isJunkText(v)) v = PRODUCT_CTA;
    v = capCta(v);
    if (v !== o[key]) { fixes.push(where + ': button "' + vis(o[key]).slice(0, 40) + '" -> "' + v + '"'); o[key] = v; }
  };
  let prevTransition = null;
  plan.sections.forEach((s, idx) => {
    if (!s || typeof s !== 'object') { drop.add(s); return; }
    const fam = familyOf(s.type);
    const where = (s.type || 'section') + ' #' + (idx + 1);
    checked[fam] = (checked[fam] || 0) + 1;
    // generic: every text field is real text or gone
    for (const f of TEXT_FIELDS) {
      if (typeof s[f] !== 'string' || !s[f]) continue;
      if (isJunkText(s[f]) || !realText(s[f])) { fixes.push(where + ': junk / empty ' + f + ' removed'); s[f] = ''; continue; }
      if (/^(body|statement|note|mission|sub)$/.test(f) && vis(s[f]).length > 420) { const cut = s[f].slice(0, 420).replace(/[^.!?]*$/, '').trim(); if (cut) { s[f] = cut; fixes.push(where + ': ' + f + ' shortened to whole sentences'); } }
    }
    if (Array.isArray(s.paragraphs)) { const b = s.paragraphs.length; s.paragraphs = s.paragraphs.filter((p) => typeof p === 'string' && realText(p, 3)); if (s.paragraphs.length !== b) fixes.push(where + ': ' + (b - s.paragraphs.length) + ' empty / junk paragraph(s) removed'); }
    for (const k of ['cta', 'button', 'cta_label']) btn(s, k, where, false);
    if (fam === 'divider') {
      const ok = !(HEX.test(String(s.from || '')) && HEX.test(String(s.to || ''))) || gap(s.from, s.to) > 12; // colours the assembler fills in later are checked on the HTML
      if (!ok && !(s.header && (s.header.heading_html || s.header.heading))) { drop.add(s); fixes.push(where + ': divider without a real colour change removed'); return; }
      if (prevTransition === idx - 1 && !(s.header && (s.header.heading_html || s.header.heading))) { drop.add(plan.sections[idx - 1]); fixes.push(where + ': stacked dividers -> one'); }
      prevTransition = idx; return;
    }
    if (fam === 'hero') {
      const hk = REQUIRED_HEAD.hero.find((f) => realText(s[f]));
      if (!hk && s.type === 'hero') { const th = vis((plan.campaign && plan.campaign.theme) || '') || 'Made for you'; s.headline_html = th; fixes.push(where + ': empty hero headline -> campaign theme'); }
      if (s.type === 'hero' && !realText(s.cta)) { s.cta = PRODUCT_CTA; fixes.push(where + ': hero button label missing -> ' + PRODUCT_CTA); }
      if (Array.isArray(s.review_cards) && s.review_cards.length) { s.review_cards = reviewPass(s.review_cards, cat, seenAuthors, where + ' review cards', fixes, notes); if (s.review_cards.length < 2) s.review_cards = []; }
      if ((s.type === 'letter' || s.type === 'letter-email' || s.type === 'founder-note') && Array.isArray(s.paragraphs) && !s.paragraphs.length && !realText(s.body, 3) && !realText(s.mission, 3)) notes.push(where + ': founder / letter section has no body text');
      return;
    }
    if (fam === 'trust') {
      const f0 = Array.isArray(s.facts) ? s.facts : [];
      s.facts = f0.filter((f) => { const t = typeof f === 'string' ? f : (f && (f.text || f.label)) || ''; return realText(t) && vis(t).length <= 60; });
      if (s.facts.length !== f0.length) fixes.push(where + ': ' + (f0.length - s.facts.length) + ' empty / junk trust fact(s) removed');
      if (!s.facts.length) { drop.add(s); fixes.push(where + ': trust bar with no real facts removed'); }
      return;
    }
    if (fam === 'statement') {
      if (!['heading_html', 'heading', 'body', 'statement'].some((f) => realText(s[f])) && !(s.items && s.items.length)) { drop.add(s); fixes.push(where + ': statement block with no text removed'); }
      return;
    }
    if (fam === 'products' || (Array.isArray(s.items) && s.items.some((it) => it && it.product && typeof it.quote !== 'string'))) {
      const b = (s.items || []).length;
      s.items = (s.items || []).filter((it, i) => productFix(it, cat, where + ' card ' + (i + 1), fixes, notes));
      if (s.items.length === 0 && b) { drop.add(s); fixes.push(where + ': product block with no valid card removed'); return; }
      if (s.type === 'products-2up' && s.items.length === 1) { s.type = 'products-alt'; fixes.push(where + ': 2-up with one card -> single row'); }
      if (s.type === 'products-2up' && s.items.length === 3) { s.items = s.items.slice(0, 2); fixes.push(where + ': odd 2-up grid trimmed to 2'); }
      return;
    }
    if (fam === 'product_feature') {
      if (s.item && !productFix(s.item, cat, where + ' item', fixes, notes)) { s.item = null; if (s.type !== 'spotlight') { drop.add(s); return; } }
      // a feature section's own button names the feature, not a product card: keep it (no arrows, capped above)
      if (Array.isArray(s.points)) { const b = s.points.length; s.points = s.points.filter((p) => p && (realText(p.title) || realText(p.body, 3)) && !isJunkText((p.title || '') + ' ' + (p.body || ''))); if (b !== s.points.length) fixes.push(where + ': ' + (b - s.points.length) + ' empty / junk point(s) removed'); if (s.type === 'callout-info' && s.points.length < 2) { drop.add(s); fixes.push(where + ': feature with under 2 real points removed'); } }
      return;
    }
    if (fam === 'reviews' || (Array.isArray(s.items) && s.items.some((it) => it && typeof it.quote === 'string'))) {
      const b = (s.items || []).length;
      s.items = reviewPass(s.items || [], cat, seenAuthors, where, fixes, notes);
      if (s.featured) { const f = reviewPass([s.featured], cat, seenAuthors, where + ' featured', fixes, notes, true); s.featured = f[0] || null; }
      if (s.review) { const f = reviewPass([s.review], cat, seenAuthors, where, fixes, notes, true); s.review = f[0] || null; }
      const n = s.items.filter((r) => r && typeof r.quote === 'string').length + (s.featured ? 1 : 0) + (s.review ? 1 : 0);
      if (n === 0 || (b >= 2 && n < 2 && s.type !== 'reviews-featured')) { drop.add(s); fixes.push(where + ': review block left without enough real reviews removed'); }
      if (!realText(s.heading_html) && !realText(s.heading) && s.heading_html !== undefined) s.heading_html = DEFAULT_HEAD.reviews;
      return;
    }
    if (fam === 'faq' || Array.isArray(s.turns)) {
      const t0n = (s.turns || []).length;
      let turns = (s.turns || []).filter(turnOk);
      if (turns.length !== t0n) fixes.push(where + ': ' + (t0n - turns.length) + ' empty / stub FAQ turn(s) removed');
      const want = Math.min(Math.max(t0n, 2), s.type === 'myth-fact' ? 3 : 4);
      for (const f of siteFaqs) { if (turns.length >= want) break; if (turns.some((t) => vis(t.q).toLowerCase() === vis(f.q).toLowerCase())) continue; turns.push({ q: f.q, a: f.a }); fixes.push(where + ': FAQ refilled from the site FAQs'); }
      s.turns = turns;
      if (turns.length < 2) { drop.add(s); fixes.push(where + ': FAQ with under 2 real turns removed'); return; }
      if (!realText(s.heading_html) && !realText(s.heading)) s.heading_html = DEFAULT_HEAD.faq;
      return;
    }
    if (fam === 'points' || Array.isArray(s.points) || Array.isArray(s.steps)) {
      for (const key of ['points', 'steps']) {
        if (!Array.isArray(s[key])) continue;
        const b = s[key].length;
        s[key] = s[key].filter((p) => (typeof p === 'string' ? realText(p, 2) : p && (realText(p.title) || realText(p.body, 3)) && !isJunkText((p.title || '') + ' ' + (p.body || ''))));
        if (b !== s[key].length) fixes.push(where + ': ' + (b - s[key].length) + ' empty / junk ' + key + ' removed');
        if (s[key].length < 2) { drop.add(s); fixes.push(where + ': ' + key + ' block with under 2 real items removed'); return; }
      }
      if (s.tip !== undefined && !realText(s.tip, 2)) s.tip = '';
      return;
    }
    if (fam === 'compare' || Array.isArray(s.rows)) {
      const b = (s.rows || []).length;
      s.rows = (s.rows || []).filter((r) => r && realText(r.us) && realText(r.them));
      if (b !== s.rows.length) fixes.push(where + ': ' + (b - s.rows.length) + ' half-empty comparison row(s) removed');
      if (s.rows.length < 2 && b) { drop.add(s); fixes.push(where + ': comparison with under 2 real rows removed'); }
      return;
    }
  });
  if (drop.size) plan.sections = plan.sections.filter((s) => !drop.has(s) || (s && s.type === 'hero'));
  // v257 (Taffy W6 "Bestsellers / The ones everyone loves." with nothing under it): a heading-only bridge that promises cards is removed
  // when the next real section (dividers skipped) carries no products / reviews and the closing shows no product picks
  for (let i = 0; i < plan.sections.length; i++) {
    const s = plan.sections[i];
    if (!s || s.type !== 'bridge' || realText(s.body, 3)) continue;
    const head = vis((s.kicker || '') + ' ' + (s.heading_html || s.heading || ''));
    if (!/\b(best ?sellers?|favou?rites|picks|the ones|line-?up|collection|shop (the|our)|meet the|top rated)\b/i.test(head)) continue;
    let j = i + 1; while (j < plan.sections.length && plan.sections[j] && plan.sections[j].type === 'transition') j++;
    const nx = plan.sections[j];
    const carries = nx && (Array.isArray(nx.items) && nx.items.length || nx.product || nx.featured || /^(products|reviews|product)/.test(String(nx.type || '')));
    const closingCards = !nx && plan.closing_data && Array.isArray(plan.closing_data.items) && plan.closing_data.items.filter(Boolean).length;
    if (carries || closingCards) continue;
    plan.sections.splice(i, 1); i--; fixes.push('heading-only "' + head.slice(0, 40) + '" with no cards under it removed');
  }
  // a divider left at the very end or start, or between two sections that are now the same family block, is removed
  while (plan.sections.length && plan.sections[plan.sections.length - 1] && plan.sections[plan.sections.length - 1].type === 'transition') { plan.sections.pop(); fixes.push('trailing divider removed'); }
  // closing / reminder
  const rem = plan.reminder;
  if (rem && typeof rem === 'object') {
    if (!realText(rem.heading_html) && !realText(rem.heading)) { rem.heading_html = 'Ready when<br>you are.'; fixes.push('closing: empty heading -> default'); }
    if (typeof rem.body === 'string' && rem.body && !realText(rem.body, 2)) rem.body = '';
    btn(rem, 'cta', 'closing', false);
    if (!rem.cta) rem.cta = PRODUCT_CTA;
  }
  const cd = plan.closing_data;
  if (cd && Array.isArray(cd.items)) cd.items = cd.items.filter((it, i) => !it || !it.product || productFix(it, cat, 'closing pick ' + (i + 1), fixes, notes));
  return { fixes, notes, ms: Date.now() - t0, checked };
}

// ---- HTML-level structure (after assembly): product buttons, empty bubbles, review text, reviewer names, divider seams ----
export function htmlStructCheck(html, { visualClean = null } = {}) {
  let out = String(html || '');
  const issues = [], fixes = [];
  // divider seams: re-run the deterministic seam pass on the final HTML (idempotent); a change means a seam was off
  if (visualClean) { try { const vc = visualClean(out); if (vc.html !== out) { out = vc.html; fixes.push('divider seams re-matched to their neighbouring sections' + (vc.divider_notes && vc.divider_notes.length ? ' (' + vc.divider_notes.slice(0, 3).join('; ') + ')' : '')); } } catch (e) { issues.push('divider seam check error'); } }
  // product-card buttons: "Shop <name>" inside a products row -> "Shop Now"
  let nb = 0;
  out = out.replace(/(<td\b[^>]*data-sec="products"[\s\S]*?)(?=<tr><td\b[^>]*data-sec="|$)/g, (row) => row.replace(/(<a\b[^>]*data-cta="1"[^>]*>)([^<]*)(<\/a>)/g, (m, a, label, z) => { const l = label.replace(/\s+/g, ' ').trim(); if (/^shop\s+(?!now\b|all\b|best|the (collection|range|line)\b)/i.test(l)) { nb++; return a + PRODUCT_CTA + z; } return m; }));
  if (nb) fixes.push(nb + ' product button(s) -> "' + PRODUCT_CTA + '"');
  const body = out.replace(/<style[\s\S]*?<\/style>/g, '');
  // FAQ / SMS bubbles: no empty question or answer
  const sms = body.match(/<td\b[^>]*data-sec="sms"[\s\S]*?(?=<tr><td\b[^>]*data-sec="|$)/g) || [];
  for (const sec of sms) { const bubbles = [...sec.matchAll(/data-fit="(sms|quote|body)"[^>]*>([\s\S]*?)<\/(td|div)>/g)].map((m) => vis(m[2]).replace(/^["\u201c\u201d]+|["\u201c\u201d]+$/g, '')); const empty = bubbles.filter((b) => !b || /^(the short answer:|why:)?\s*$/i.test(b)).length; if (empty) issues.push('FAQ: ' + empty + ' empty question / answer bubble(s)'); }
  // review text and reviewer names
  const revs = body.match(/<td\b[^>]*data-sec="reviews"[\s\S]*?(?=<tr><td\b[^>]*data-sec="|$)/g) || [];
  const names = [];
  for (const sec of revs) {
    for (const m of sec.matchAll(/data-fit="quote"[^>]*>([\s\S]*?)<\/div>/g)) { const q = vis(m[1]).replace(/^[\s"\u201c\u201d]+|[\s"\u201c\u201d]+$/g, ''); if (!isRealReviewText(q) || /verified (buyer|purchase)/i.test(q)) issues.push('review text that is not a real review: "' + q.slice(0, 50) + '"'); }
    for (const m of sec.matchAll(/data-fit="who"[^>]*>([\s\S]*?)<\/div>/g)) { const n = vis(m[1]).split(/\s+\u00b7\s+|\s+&middot;\s+/)[0]; const k = authorKey(cleanReviewerName(n)); if (k) names.push(k); if (/verified buy|[\u{1F1E6}-\u{1F1FF}]/iu.test(n)) issues.push('reviewer name with a badge / flag: "' + n.slice(0, 40) + '"'); }
  }
  // v257 (Q6/Q6B blocking): a review card with no picture (the old floating quote mark) or a review heading with no cards under it
  for (const sec of revs) {
    if (/data-layout="R-STARS"/.test(sec) && /width="170"[^>]*>\s*<div class="disp"[^>]*>&ldquo;<\/div>/.test(sec)) issues.push('review card with no picture (floating quote mark)');
    if (!/data-fit="quote"|&#9733;|\u2605|&ldquo;[^<]{12,}|\u201c[^<]{12,}/.test(sec)) issues.push('review heading with no review cards under it');
  }
  const dupNames = names.filter((n, i) => names.indexOf(n) !== i);
  if (dupNames.length) issues.push('two review cards from the same person (' + [...new Set(dupNames)].join(', ') + ')');
  // any button label left empty
  const emptyBtn = [...body.matchAll(/<a\b[^>]*class="[^"]*\bbtn\b[^"]*"[^>]*>([\s\S]*?)<\/a>/g)].filter((m) => !vis(m[1])).length;
  if (emptyBtn) issues.push(emptyBtn + ' button(s) with no label');
  return { html: out, issues, fixes };
}
