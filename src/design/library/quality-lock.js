// t64r4 (the owner t431u) quality lock-ins, all deterministic (no model calls):
//  1. product-to-copy lock: single-product body blocks use the email's own product (campaign product / hero product)
//  2. cutout pedestal guard: C-PODIUM only with a verified transparent cut-out
//  3. sequence-wide review dedupe across W1-W8 + campaigns (never the same quote twice), merge of browser-harvested reviews
//  4. customer-only review photos + emblem / badge / certification filter for every photo the emails use
import { cardPhotoOf } from '../../assets/catalogue-adapter.js';
import { productById } from './catalogue.js';
import { isBundleProduct } from './photo-rules.js';

export { EMBLEM_RE, isEmblemImage } from './emblem.js';
import { isEmblemImage } from './emblem.js';
import { completeQuote } from '../../review-filter.js';
// ---------- 4b. customer-submitted review photo only ----------
const fileOf = (u) => { try { return decodeURIComponent(String(u || '').split(/[?#]/)[0].split('/').pop() || ''); } catch (e) { return String(u || ''); } };
const stemOf = (u) => fileOf(u).toLowerCase().replace(/(_\d+x\d*|_\d*x\d+|-\d+x\d+|@\dx)(?=\.[a-z]+$)/i, '').replace(/\.(jpe?g|png|webp|avif|gif)$/i, '');
export function catalogPhotoStems(cat) {
  const s = new Set();
  for (const p of (cat && cat.products) || []) { for (const ph of p.photos || []) s.add(stemOf(ph.url)); if (p.image) s.add(stemOf(p.image)); }
  for (const l of (cat && cat.lifestyle) || []) s.add(stemOf(l.url));
  return s;
}
// a review shows a photo ONLY when the review itself carries a customer-submitted image (never the product's packshot, a site
// lifestyle photo, or a badge). Everything else renders as a clean text / star card.
export function customerPhoto(r, cat = null) {
  if (!r) return '';
  const u = r.customerPhotoUrl || r.photoUrl || r.photo || '';
  if (!u || r.photo_kind === 'product' || r.photo_source === 'product') return '';
  if (isEmblemImage(u, { alt: r.photo_alt, w: r.photo_w, h: r.photo_h })) return '';
  if (r.photo_w && r.photo_h && (r.photo_h / r.photo_w > 1.65 || r.photo_w / r.photo_h > 2)) return '';
  if (cat && catalogPhotoStems(cat).has(stemOf(u))) return '';
  if (r.item && r.item.image && stemOf(r.item.image) === stemOf(u)) return '';
  return u;
}

// ---------- 1. product-to-copy lock ----------
const PRD = /^(PRD-\d+)/i;
export function primaryProductOf(plan) {
  if (!plan) return null;
  if (plan.campaign && plan.campaign.product_id) return String(plan.campaign.product_id).toUpperCase();
  if (plan.primary_product) return String(plan.primary_product).toUpperCase();
  const hero = (plan.sections || []).find((x) => x && x.type === 'hero');
  const m = hero && PRD.exec(String(hero.image_id || ''));
  return m ? m[1].toUpperCase() : null;
}
// single-product blocks: one featured `item` (spotlight, callout-info, annotated product, before/after, pills, checks, podium...)
const singleItemOf = (s) => (s && s.type !== 'hero' && s.item && typeof s.item === 'object' && !(Array.isArray(s.items) && s.items.length > 1) ? s.item : null);
const descPoints = (pr) => String((pr && pr.description) || '').replace(/<[^>]*>/g, ' ').split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter((x) => x.length >= 18 && x.length <= 90).slice(0, 3);
const esc = (x) => String(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function productLockIssues(plan) {
  const want = primaryProductOf(plan); if (!want) return [];
  const out = [];
  for (const s of (plan && plan.sections) || []) { const it = singleItemOf(s); if (it && it.product && String(it.product).toUpperCase() !== want) out.push({ type: s.type, has: it.product, want }); }
  const cd = plan && plan.closing_data; if (cd && cd.item && cd.item.product && String(cd.item.product).toUpperCase() !== want) out.push({ type: 'closing', has: cd.item.product, want });
  return out;
}
export function lockPrimaryProduct(plan, cat, { itemFor = null } = {}) {
  const want = primaryProductOf(plan); if (!want || !cat) return plan;
  const pr = productById(cat, want); if (!pr) return plan;
  const ph = cardPhotoOf(pr, cat);
  const fresh = (old) => {
    const base = itemFor ? itemFor(cat, pr, {}) : { product: pr.id, name: pr.name, image: ph ? ph.url : old.image, href: pr.url || old.href, price: pr.price, compare_at: pr.compare_at };
    return { ...base, cta: old.cta || base.cta, eyebrow: old.eyebrow && !/[A-Z][a-z]+ [A-Z][a-z]+/.test(old.eyebrow) ? old.eyebrow : base.eyebrow, product: pr.id, locked_from: old.product };
  };
  const swaps = [];
  const sections = (plan.sections || []).map((s) => {
    const it = singleItemOf(s);
    if (!it || !it.product || String(it.product).toUpperCase() === want) return s;
    swaps.push({ type: s.type, from: it.product, to: want });
    // copy written for the other SKU is not carried over: points come from the locked product's own description, and a heading
    // naming the old product names the locked one
    const old = productById(cat, it.product);
    const oldName = (old && old.name) || it.name || '';
    const mentionsOld = (t) => oldName && new RegExp(esc(String(oldName).split(/\s+[-|·]\s+/)[0]), 'i').test(String(t || ''));
    const dp = descPoints(pr);
    const x = { ...s, item: fresh(it) };
    if (Array.isArray(s.points)) { const keep = s.points.filter((t) => !mentionsOld(typeof t === 'string' ? t : JSON.stringify(t))); x.points = dp.length >= 2 && keep.length < s.points.length ? (typeof s.points[0] === 'string' ? dp : keep) : keep; }
    for (const f of ['heading', 'heading_html', 'body', 'blurb']) if (typeof s[f] === 'string' && mentionsOld(s[f])) x[f] = s[f].replace(new RegExp(esc(String(oldName).split(/\s+[-|·]\s+/)[0]), 'ig'), pr.name);
    return x;
  });
  let closing_data = plan.closing_data;
  if (closing_data && closing_data.item && closing_data.item.product && String(closing_data.item.product).toUpperCase() !== want) { swaps.push({ type: 'closing', from: closing_data.item.product, to: want }); closing_data = { ...closing_data, item: fresh(closing_data.item) }; }
  return swaps.length ? { ...plan, sections, closing_data, product_lock: swaps } : plan;
}

// ---------- 2. pedestal / cut-out guard ----------
// C-PODIUM (a product standing on a pedestal) needs a verified transparent cut-out; a white-box studio photo on the coloured
// pedestal floats as a white rectangle, so the closing falls back to a clean statement closing instead.
export function podiumOk(s, plan) {
  if (!s || !s.cutout) return false;
  if (s.cutout_verified === true) return true;
  const kitCut = plan && plan.kit && (plan.kit.cutout || (plan.kit.cutouts || [])[0]);
  return !!kitCut && s.cutout === kitCut && /\.png(\?|$)|\/aicut|cutout/i.test(String(s.cutout));
}

// ---------- 3. reviews: harvested merge + sequence-wide dedupe ----------
export const quoteKey = (q) => String(q || '').toLowerCase().replace(/<[^>]*>/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 120);
export function mergeHarvestedReviews(existing = [], harvested = []) {
  const seen = new Set((existing || []).map((r) => quoteKey(r && r.quote)).filter(Boolean));
  const out = [...(existing || [])]; let added = 0;
  for (const h of harvested || []) {
    const q = String((h && h.quote) || '').replace(/\s+/g, ' ').trim(); const key = quoteKey(q);
    if (q.length < 30 || !key || seen.has(key)) continue;
    if (h.rating != null && Number(h.rating) < 4) continue;
    seen.add(key); added++;
    const photo = (h.photos || []).find((u) => u && !isEmblemImage(u)) || '';
    out.push({ quote: q, name: String(h.name || '').slice(0, 40), rating: h.rating != null ? Number(h.rating) : 5, product: h.product || '', ...(photo ? { photo, customerPhotoUrl: photo, photo_source: 'review' } : {}), source: 'browser-harvest' });
  }
  return { reviews: out, added };
}
const REVIEW_TYPES = /^reviews/;
const TEXT_REVIEW_OK = /^(reviews|reviews-featured|reviews-stars|reviews-pills|reviews-qrows|reviews-darkquote)$/; // v262: layouts that read well as text-only cards
// t57 v225 (Rhode W6: INÊS M. twice with the same selfie): a reviewer and a review photo appear once per email. Author key ignores accents
// and punctuation; the photo key is its content hash (photo_hash, set from the bytes in route.js) else the file stem.
const GENERIC_AUTHOR = /^(verified|verified ?buyer|customer|anonymous|guest|a customer|reviewer)$/;
export const authorKey = (n) => { const k = String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ''); return k.length >= 2 && !GENERIC_AUTHOR.test(k) ? k : ''; };
export const photoKey = (r) => { if (!r) return ''; if (r.photo_hash) return 'h:' + r.photo_hash; const u = String(r.photo || r.customerPhotoUrl || r.image || '').split('?')[0]; return u ? 'u:' + u.split('/').pop() : ''; };
const isRev = (x) => x && typeof x === 'object' && typeof x.quote === 'string' && x.quote.length > 0;
// walk the series in send order; a quote used by an earlier email is swapped for an unused one (same product first) or dropped;
// a review block left with too few quotes is removed (never padded with a repeat)
export function dedupeReviewsAcrossPlans(plans, order, cat, usedKeys = []) {
  const used = new Set(usedKeys || []);
  // v257: only complete-sentence quotes are offered, and "used" also matches a trimmed / extended copy of an earlier quote
  const pool = ((cat && cat.reviews) || []).filter(isRev).map((r) => { const q = completeQuote(r.quote); return q ? (q === r.quote ? r : { ...r, quote: q }) : null; }).filter(Boolean);
  const usedHas = (q) => { const k = quoteKey(q); if (used.has(k)) return true; if (k.length < 30) return false; const h = k.slice(0, 60); for (const u of used) if (u.length >= 30 && (u.includes(h) || k.includes(u.slice(0, 60)))) return true; return false; };
  const report = { swapped: 0, dropped: 0, removed_sections: 0 };
  let seenA = new Set(), seenP = new Set();
  const clash = (r) => { const a = authorKey(r.name), ph = photoKey(r); return (a && seenA.has(a)) || (ph && (r.photo || r.customerPhotoUrl) && seenP.has(ph)); };
  const mark = (r) => { const a = authorKey(r.name), ph = photoKey(r); if (a) seenA.add(a); if (ph && (r.photo || r.customerPhotoUrl)) seenP.add(ph); };
  const take = (like) => {
    const cand = pool.filter((r) => !usedHas(r.quote) && !clash(r));
    const same = like && like.product ? cand.find((r) => r.product && r.product === like.product) : null;
    const pick = same || cand[0] || null;
    if (pick) { used.add(quoteKey(pick.quote)); mark(pick); }
    return pick ? { ...pick, ...(like && like.item ? { item: like.item } : {}) } : null;
  };
  const fixList = (list) => {
    const out = [];
    for (const r0 of list || []) {
      if (!isRev(r0)) { out.push(r0); continue; }
      const cq = completeQuote(r0.quote);
      const r = cq && cq !== r0.quote ? { ...r0, quote: cq } : r0;
      const key = quoteKey(r.quote);
      if (cq && !usedHas(r.quote) && !clash(r)) { used.add(key); mark(r); out.push(r); continue; }
      if (!cq) report.incomplete = (report.incomplete || 0) + 1;
      const alt = take(r);
      if (alt) { out.push(alt); report.swapped++; } else report.dropped++;
    }
    return out;
  };
  const outPlans = { ...plans };
  for (const sl of order || Object.keys(plans || {})) {
    const plan = plans && plans[sl]; if (!plan || !Array.isArray(plan.sections)) continue;
    seenA = new Set(); seenP = new Set(); // per email
    const sections = [];
    for (const s of plan.sections) {
      let x = s;
      if (s && s.type === 'hero' && Array.isArray(s.review_cards)) { const rc = fixList(s.review_cards); x = { ...x, review_cards: rc.length >= 2 ? rc : [] }; }
      if (s && Array.isArray(s.items) && s.items.some(isRev)) {
        const before = s.items.filter(isRev).length; const items = fixList(s.items);
        const after = items.filter(isRev).length;
        if (REVIEW_TYPES.test(String(s.type || '')) && (after === 0 || (before >= 2 && after < 2 && after < before))) { report.removed_sections++; continue; }
        x = { ...x, items };
      }
      if (s && isRev(s.featured)) { const f = fixList([s.featured])[0]; if (!f) { report.removed_sections++; continue; } x = { ...x, featured: f }; }
      sections.push(x);
    }
    outPlans[sl] = { ...plan, sections };
  }
  return { plans: outPlans, used: [...used], report };
}

// v257 (the owner t593u: "use the images added to those reviews, and if there's not, we can just put a product image there"): every review
// card gets a picture: the reviewer's own photo, else the front-of-pack shot of the product reviewed; a bundle / gift box without a usable
// photo borrows the front shot of a single product it contains (named in its title / description), else a bestseller's front shot.
const BUNDLE_RE = /\b(bundle|gift ?(box|set)|variety|sampler|assortment|pack of|party|kit)\b/i;
const frontOf = (pr) => { if (!pr || pr.merch) return ''; const ph = (pr.photos || []).filter((x) => x && x.url && x.front !== false && !x.banned); const f = ph.find((x) => x.front === true) || ph[0]; return f ? f.url : ''; };
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export function reviewCardImage(r, cat) {
  if (!r || !cat) return null;
  const cp = customerPhoto(r, cat); if (cp) return { kind: 'review', url: cp };
  const prods = (cat.products || []).filter(Boolean);
  const ref = (r.item && (r.item.product || r.item.id)) || r.product || '';
  let pr = (ref && (productById(cat, ref) || prods.find((x) => x.id === ref) || prods.find((x) => norm(x.title) === norm(ref) || norm(x.name) === norm(ref)))) || null;
  if (!pr && r.item && r.item.name) pr = prods.find((x) => norm(x.name) === norm(r.item.name) || norm(x.title) === norm(r.item.name)) || null;
  // t57 v260 (rule REV-IMG-MATCH): a bundle / gift-box review never shows a bundle photo or an unrelated product: a single product
  // named inside the bundle, else the review is marked so the section drops it (never Chocolate Fudge on a Santa's Favorites review)
  const isBundle = !!(pr && (isBundleProduct(pr, cat) || BUNDLE_RE.test(pr.title || pr.name || '')));
  if (pr && r.item && r.item.image && !isBundle) return { kind: 'product', url: r.item.image, product: pr.id };
  const own = frontOf(pr);
  if (own && !isBundle) return { kind: 'product', url: own, product: pr.id };
  // v261 (the owner: a review never borrows another product's photo): the product's own other real photos come next
  const ownAny = pr && !isBundle ? ((pr.photos || []).find((x) => x && x.url && !x.banned && x.view !== 'back') || {}).url : '';
  if (ownAny) return { kind: 'product', url: ownAny, product: pr.id };
  const singles = prods.filter((x) => x !== pr && !isBundleProduct(x, cat) && !BUNDLE_RE.test(x.title || x.name || '') && frontOf(x));
  if (pr) { const txt = norm((pr.title || '') + ' ' + (pr.description || '')); const inside = singles.find((x) => { const n = norm(x.name); return n.length >= 4 && txt.includes(n); }); if (inside) return { kind: 'contained', url: frontOf(inside), product: inside.id }; }
  // v261: no bestseller borrowing: a review with no picture of its own product leaves the section while other reviews remain
  return { kind: 'none', url: '', product: pr ? pr.id : '', bundle_review: isBundle, no_photo: true };
}
export function fillReviewCardImages(plans, order, cat) {
  const report = { review: 0, product: 0, contained: 0, bestseller: 0, none: 0 };
  for (const sl of order || Object.keys(plans || {})) {
    const plan = plans && plans[sl]; if (!plan || !Array.isArray(plan.sections)) continue;
    for (const s of plan.sections) {
      if (!s || !Array.isArray(s.items) || !REVIEW_TYPES.test(String(s.type || ''))) continue;
      // v260 REV-IMG-MATCH: a bundle review with no matching picture leaves the section when other reviews remain
      const nRev = s.items.filter(isRev).length;
      const drop = new Set(); let left = nRev;
      for (const r of s.items) { if (!isRev(r) || left <= 1) continue; const im0 = reviewCardImage(r, cat); if (im0 && (im0.bundle_review || im0.no_photo)) { drop.add(r); left--; } }
      if (drop.size) { s.items = s.items.filter((r) => !drop.has(r)); report.dropped_bundle = (report.dropped_bundle || 0) + drop.size; }
      // v262 (the owner t629u): reviewer photos, else the text-only card design (quote, stars, name). Never a product photo in a review
      // card. Two+ reviews with the reviewer's own photo keep the picture design (photo-less ones leave); otherwise the block goes text-only.
      const withPic = s.items.filter((r) => isRev(r) && customerPhoto(r, cat));
      if (withPic.length >= 2 || (withPic.length && withPic.length === s.items.filter(isRev).length)) {
        const before = s.items.length; s.items = s.items.filter((r) => !isRev(r) || customerPhoto(r, cat)); report.dropped_no_photo = (report.dropped_no_photo || 0) + (before - s.items.length);
        s.items = s.items.map((r) => (isRev(r) ? (report.review++, { ...r, card_image: customerPhoto(r, cat), card_image_kind: 'review', text_card: false }) : r));
        continue;
      }
      if (s.items.some(isRev)) {
        s.text_cards = true; report.text = (report.text || 0) + s.items.filter(isRev).length;
        if (!TEXT_REVIEW_OK.test(String(s.type || ''))) { s.type = 'reviews'; s.layout = null; }
        s.items = s.items.map((r) => (isRev(r) ? { ...r, text_card: true, card_image: '', card_image_kind: 'text', ...(r.item ? { item: { ...r.item, image: '' } } : {}) } : r));
        continue;
      }
      s.items = s.items.map((r) => {
        if (!isRev(r)) return r;
        const im = reviewCardImage(r, cat);
        if (!im || im.no_photo) { report.none++; return r; }
        if (im.bundle_review) return { ...r, card_image: im.url, card_image_kind: im.kind, bundle_review: true };
        report[im.kind]++;
        if (im.kind === 'review') return { ...r, card_image: im.url, card_image_kind: 'review' };
        return { ...r, card_image: im.url, card_image_kind: im.kind, item: { ...(r.item || {}), image: im.url, ...(r.item && r.item.name ? {} : { name: ((cat.products || []).find((x) => x && x.id === im.product) || {}).name || '' }) } };
      });
    }
  }
  return report;
}
