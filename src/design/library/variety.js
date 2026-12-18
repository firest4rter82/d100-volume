import { cardPhotoOf } from '../../assets/catalogue-adapter.js';
import { customerPhoto } from './quality-lock.js';
// Section variety pass (t400u). Runs in code after the plans are built (no model call): every body section family rotates
// through its designs across the series (welcome W1-W8, then campaigns 1-15), so no two neighbouring emails use the same
// design for the same kind of section and campaigns stop looking like copies of their welcome base. W1 keeps the original
// designs (the first option of every family), so the welcome opener stays the proven layout.
// Each conversion only re-shapes data the plan already holds (same products, reviews, steps, Q&As, letters): nothing invented.

const strip = (h) => String(h || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

function productFamily(cat, it, brand) {
  const pr = ((cat && cat.products) || []).find((p) => p.id === it.product);
  let f = (pr && pr.family) || it.name || '';
  const b = String(brand || '').toLowerCase();
  if (b && f.toLowerCase().startsWith(b + ' ')) f = f.slice(b.length + 1);
  f = f.replace(/\s*[|(].*$/, '').trim();
  return f.length > 22 ? f.split(/\s+/).slice(0, 3).join(' ') : f;
}
// review rows with photos: no two rows show the same picture. A repeat takes another photo of that same product, else the
// review row is dropped (YMT: three reviews of "Tea by the pound" all showed the same basket shot).
function distinctReviewPics(cat, items) {
  const used = new Set(); const out = [];
  for (const r of items) {
    const pic = r.photo || (r.item && r.item.image);
    if (!pic) continue;
    if (!used.has(stemU(pic))) { used.add(stemU(pic)); out.push(r); continue; }
    const pr = r.item && ((cat && cat.products) || []).find((p) => p.id === r.item.product);
    const alt = pr && (pr.photos || []).find((x) => !used.has(stemU(x.url)));
    if (alt) { used.add(stemU(alt.url)); out.push({ ...r, item: { ...r.item, image: alt.url } }); }
  }
  return out;
}
function reviewItem(cat, r, fallback) {
  const name = String(r.product || '').toLowerCase().split(/\s+[·\-]\s+/)[0];
  const pr = name && ((cat && cat.products) || []).find((p) => String(p.name || '').toLowerCase().includes(name) || name.includes(String(p.family || '').toLowerCase()));
  const ph = pr && cardPhotoOf(pr, cat);
  if (ph && ph.url) return { product: pr.id, image: ph.url, name: pr.name, href: pr.url };
  return fallback || null;
}

// t404u helpers: real data only
const catProduct = (cat, id) => ((cat && cat.products) || []).find((p) => p.id === id) || null;
const photoKind = (cat, url) => { for (const p of (cat && cat.products) || []) for (const ph of p.photos || []) if (stemU(ph.url) === stemU(url)) return ph.kind; return ((cat && cat.lifestyle) || []).some((l) => stemU(l.url) === stemU(url)) ? 'lifestyle' : ''; };
const descPoints = (cat, it) => { const pr = catProduct(cat, it && it.product); return String((pr && pr.description) || '').split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter((x) => x.length >= 18 && x.length <= 90).slice(0, 3); };
const withPhotos = (cat, it) => { const pr = catProduct(cat, it && it.product); return pr ? { ...it, photos: (pr.photos || []).map((x) => ({ url: x.url, kind: x.kind })) } : it; };
const withPrice = (cat, it) => { const pr = catProduct(cat, it && it.product); return pr ? { ...it, price: it.price || pr.price, compare_at: it.compare_at || pr.compare_at } : it; };
const onSale = (cat, it) => { const x = withPrice(cat, it); return Number(x.compare_at) > Number(x.price) && Number(x.price) > 0; };
// collections with 3+ photographed products, each with a lifestyle photo of one of them (J.Crew collection blocks)
function collectionsOf(cat) {
  const by = new Map();
  for (const p of (cat && cat.products) || []) for (const c of p.collections || []) { if (!c || /sale|all|best|new|gift card|home|frontpage/i.test(c)) continue; if (!by.has(c)) by.set(c, []); by.get(c).push(p); }
  const out = [];
  for (const [title, ps] of by) {
    const shot = ps.filter((p) => (p.photos || []).length); if (shot.length < 3) continue;
    const life = ((cat && cat.lifestyle) || []).find((l) => ps.some((p) => p.id === l.product)) || null;
    const lifeP = ps.map((p) => (p.photos || []).find((x) => x.kind === 'lifestyle')).find(Boolean);
    const img = (life && life.url) || (lifeP && lifeP.url); if (!img) continue;
    out.push({ title, image: img, href: shot[0].url, items: shot.slice(0, 3).map((p, j, arr) => { const ph = cardPhotoOf(p, cat, arr.slice(0, j).map((q) => (cardPhotoOf(q, cat) || {}).url)); return { product: p.id, image: ph.url, name: p.name, href: p.url, fit: ph.kind === 'packshot' ? 'contain' : 'cover' }; }) });
  }
  return out.slice(0, 2);
}

// family -> options. Option 0 is the current design. `ok(s, ctx)` says whether the option has the data it needs.
const FAMILIES = {
  products: {
    match: (s) => (s.type === 'products-alt' || s.type === 'products-2up') && (s.items || []).length >= 2,
    options: [
      { id: 'as-is', ok: () => true, apply: (s) => s },
      { id: 'products-offset', ok: (s) => (s.items || []).length >= 2, apply: (s) => ({ ...s, type: 'products-offset', items: (s.items || []).slice(0, 3) }) },
      { id: 'products-ranked', ok: (s) => (s.items || []).length >= 2, apply: (s) => ({ ...s, type: 'products-ranked', items: (s.items || []).slice(0, 3) }) },
      { id: 'products-checker', ok: (s) => (s.items || []).length >= 2, apply: (s) => ({ ...s, type: 'products-checker', items: (s.items || []).slice(0, 3) }) },
      { id: 'products-polaroid', ok: (s) => (s.items || []).length >= 2, apply: (s) => ({ ...s, type: 'products-polaroid', items: (s.items || []).slice(0, 3) }) },
      { id: 'products-circles', ok: (s) => (s.items || []).length === 2 || (s.items || []).length >= 4, apply: (s) => ({ ...s, type: 'products-circles', items: (s.items || []).length >= 4 ? s.items.slice(0, 4) : s.items.slice(0, 2) }) },
      { id: 'products-panels', ok: (s) => (s.items || []).length === 2, apply: (s) => ({ ...s, type: 'products-panels' }) },
      {
        id: 'collection-bands',
        ok: (s, c) => { const fams = new Set((s.items || []).map((it) => productFamily(c.cat, it, c.brand).toLowerCase())); return (s.items || []).length >= 3 && fams.size >= 3; },
        apply: (s, c) => ({ ...s, type: 'collection-bands', items: (s.items || []).slice(0, 3).map((it) => ({ ...it, label: productFamily(c.cat, it, c.brand) })) }),
      },
      // t404u (Figma All Niches)
      { id: 'products-grid3', ok: (s) => (s.items || []).filter((it) => it.image).length >= 3, apply: (s) => ({ ...s, type: 'products-grid3', items: (s.items || []).filter((it) => it.image).slice(0, (s.items || []).length >= 6 ? 6 : 3) }) },
      { id: 'products-edge3', ok: (s, c) => (s.items || []).filter((it) => photoKind(c.cat, it.image) === 'lifestyle').length >= 3, apply: (s, c) => ({ ...s, type: 'products-edge3', items: (s.items || []).filter((it) => photoKind(c.cat, it.image) === 'lifestyle').slice(0, 3) }) },
      { id: 'products-gallery', ok: (s, c) => (s.items || []).some((it) => ((catProduct(c.cat, it.product) || {}).photos || []).length >= 4), apply: (s, c) => ({ ...s, type: 'products-gallery', items: [withPhotos(c.cat, (s.items || []).find((it) => ((catProduct(c.cat, it.product) || {}).photos || []).length >= 4))] }) },
      { id: 'products-ticks', ok: (s, c) => (s.items || []).filter((it) => descPoints(c.cat, it).length >= 2).length >= 2, apply: (s, c) => ({ ...s, type: 'products-ticks', items: (s.items || []).map((it) => ({ ...withPrice(c.cat, it), points: descPoints(c.cat, it) })).filter((it) => it.points.length >= 2).slice(0, 2) }) },
      { id: 'products-stack', ok: (s) => (s.items || []).length >= 2, apply: (s) => ({ ...s, type: 'products-stack', items: (s.items || []).slice(0, 3) }) },
      { id: 'products-guide', ok: (s) => (s.items || []).length >= 2, apply: (s, c) => ({ ...s, type: 'products-guide', items: (s.items || []).slice(0, 3).map((it) => withPhotos(c.cat, it)) }) },
      { id: 'products-split', ok: (s) => (s.items || []).length >= 2, apply: (s) => ({ ...s, type: 'products-split', items: (s.items || []).slice(0, 2) }) },
      { id: 'products-salecard', ok: (s, c) => (s.items || []).filter((it) => onSale(c.cat, it)).length >= 2, apply: (s, c) => ({ ...s, type: 'products-salecard', items: (s.items || []).filter((it) => onSale(c.cat, it)).map((it) => withPrice(c.cat, it)).slice(0, 4) }) },
      { id: 'products-corner', ok: (s, c) => (s.items || []).length >= 4 && !c.plan.campaign && c.offer, apply: (s) => ({ ...s, type: 'products-corner', items: (s.items || []).slice(0, 4) }) },
      { id: 'products-framed', ok: (s) => (s.items || []).length >= 2, apply: (s) => ({ ...s, type: 'products-framed', items: (s.items || []).slice(0, 2) }) },
      { id: 'products-sizes', ok: (s) => (s.items || []).filter((it) => (it.sizes || []).length >= 2).length >= 1, apply: (s) => ({ ...s, type: 'products-sizes' }) },
      { id: 'edu-options', ok: (s) => (s.items || []).filter((it) => it.image && (it.blurb || it.eyebrow)).length >= 2, apply: (s) => ({ ...s, type: 'edu-options', items: (s.items || []).filter((it) => it.image && (it.blurb || it.eyebrow)).slice(0, 3) }) },
      { id: 'products-collection', ok: (s, c) => collectionsOf(c.cat).length >= 1, apply: (s, c) => ({ ...s, type: 'products-collection', collections: collectionsOf(c.cat) }) },
    ],
  },
  reviews: {
    match: (s) => (s.type === 'reviews' || s.type === 'reviews-featured') && (s.items || []).length >= 1,
    options: [
      { id: 'as-is', ok: () => true, apply: (s) => s },
      { id: 'review-post', ok: (s) => (s.items || []).length >= 1, apply: (s, c) => ({ ...s, type: 'review-post', items: (s.items || []).map((r, i) => (i === 0 && !r.item ? { ...r, item: reviewItem(c.cat, r, c.firstItem) } : r)) }) },
      { id: 'reviews-story', ok: (s) => (s.items || []).some((r) => String(r.quote || '').length >= 140), apply: (s) => ({ ...s, type: 'reviews-story' }) },
      { id: 'reviews-collage', ok: (s, c) => false &&  (s.items || []).length >= 1 && !!((s.items[0].photo) || (s.items[0].item && s.items[0].item.image) || reviewItem(c.cat, s.items[0], c.firstItem)), apply: (s, c) => ({ ...s, type: 'reviews-collage', items: (s.items || []).slice(0, 2).map((r) => (r.photo || (r.item && r.item.image) ? r : { ...r, item: reviewItem(c.cat, r, c.firstItem) })) }) },
      { id: 'reviews-stars', ok: (s) => (s.items || []).length >= 2, apply: (s, c) => ({ ...s, type: 'reviews-stars', items: (s.items || []).slice(0, 3).map((r) => (r.item ? r : { ...r, item: reviewItem(c.cat, r, c.firstItem) })) }) },
      { id: 'reviews-darkquote', ok: (s, c) => distinctReviewPics(c.cat, (s.items || []).map((r) => (r.photo || (r.item && r.item.image) ? r : { ...r, item: reviewItem(c.cat, r, null) }))).length >= 2, apply: (s, c) => ({ ...s, type: 'reviews-darkquote', items: distinctReviewPics(c.cat, (s.items || []).map((r) => (r.photo || (r.item && r.item.image) ? r : { ...r, item: reviewItem(c.cat, r, null) }))).slice(0, 3) }) },
      { id: 'reviews-ugctag', ok: (s, c) => !!c.instagram && ((c.cat && c.cat.reviews) || []).filter((r) => r.photo).length >= 4, apply: (s, c) => ({ ...s, type: 'reviews-ugctag', photos: c.cat.reviews.filter((r) => r.photo).slice(0, 4).map((r) => r.photo) }) },
      { id: 'reviews-qrows', ok: (s, c) => distinctReviewPics(c.cat, (s.items || []).map((r) => (r.photo || (r.item && r.item.image) ? r : { ...r, item: reviewItem(c.cat, r, null) }))).length >= 2, apply: (s, c) => ({ ...s, type: 'reviews-qrows', items: distinctReviewPics(c.cat, (s.items || []).map((r) => (r.photo || (r.item && r.item.image) ? r : { ...r, item: reviewItem(c.cat, r, null) }))).slice(0, 3) }) },
    ],
  },
  versus: {
    match: (s) => s.type === 'versus' && (s.rows || []).length >= 2,
    options: [
      { id: 'as-is', ok: () => true, apply: (s) => s },
      { id: 'compare-table', ok: () => true, apply: (s) => ({ ...s, type: 'compare-table' }) },
      { id: 'versus-cols', ok: (s) => (s.rows || []).length >= 2, apply: (s, c) => ({ ...s, type: 'versus-cols', item: s.item || c.firstItem }) },
    ],
  },
  steps: {
    match: (s) => (s.type === 'step-pills' || s.type === 'steps') && (s.steps || []).length >= 2,
    options: [
      { id: 'as-is', ok: () => true, apply: (s) => s },
      { id: 'tips-list', ok: () => true, apply: (s) => ({ ...s, type: 'tips-list' }) },
      { id: 'pill-columns', ok: (s) => (s.steps || []).slice(0, 3).every((st) => st.item && st.item.image), apply: (s) => ({ ...s, type: 'pill-columns' }) },
      { id: 'steps-tabs', ok: (s) => (s.steps || []).slice(0, 3).filter((st) => st.item && st.item.image).length >= 2, apply: (s) => ({ ...s, type: 'steps-tabs' }) },
    ],
  },
  feature: {
    // v264 (the owner pt683u, Jan 16 'island escape'): the edu-tipband option (one tip line over a full product photo) is retired: points
    // sections keep their normal layouts below
    match: (s) => (s.type === 'callout-info' || s.type === 'spotlight') && s.item && (s.points || []).length >= 2,
    options: [
      { id: 'as-is', ok: () => true, apply: (s) => s },
      { id: 'annotated', ok: (s) => false && !!(s.item && s.item.image), apply: (s) => ({ ...s, type: 'annotated' }) },
      { id: 'statement-box', ok: (s) => (s.points || []).length >= 2, apply: (s) => ({ ...s, type: 'statement-box' }) },
      { id: 'feature-pills', ok: (s) => !!(s.item && s.item.image) && (s.points || []).length >= 2, apply: (s) => ({ ...s, type: 'feature-pills' }) },
      { id: 'edu-checks', ok: (s) => !!(s.item && s.item.image) && (s.points || []).length >= 2, apply: (s) => ({ ...s, type: 'edu-checks' }) },
      { id: 'reviews-pills', ok: (s) => !!(s.item && s.item.image) && (s.points || []).length >= 2, apply: (s) => ({ ...s, type: 'reviews-pills' }) },
      { id: 'edu-stagger', ok: (s) => (s.points || []).length >= 4, apply: (s) => ({ ...s, type: 'edu-stagger' }) },
      { id: 'offer-benefitrows', ok: (s, c) => (s.points || []).length >= 3 && ((catProduct(c.cat, s.item && s.item.product) || {}).photos || []).length >= 3, apply: (s, c) => ({ ...s, type: 'offer-benefitrows', photos: catProduct(c.cat, s.item.product).photos.slice(0, 3).map((x) => x.url) }) },
    ],
  },
  faq: {
    match: (s) => s.type === 'sms-thread' && (s.turns || []).length >= 2,
    options: [
      { id: 'as-is', ok: () => true, apply: (s) => s },
      { id: 'myth-fact', ok: () => true, apply: (s) => ({ ...s, type: 'myth-fact' }) },
      { id: 'edu-stagger', ok: (s) => (s.turns || []).filter((t) => t && t.q && t.a).length >= 4, apply: (s) => ({ ...s, type: 'edu-stagger', points: s.turns.filter((t) => t && t.q && t.a).slice(0, 4).map((t) => ({ title: t.q, body: t.a })) }) },
    ],
  },
  // t402u: the trust band under the hero
  trust: {
    match: (s) => s.type === 'ticker' && (s.facts || []).length >= 2,
    options: [
      { id: 'as-is', ok: () => true, apply: (s) => s },
      { id: 'B-LINED', ok: () => true, apply: (s) => ({ ...s, layout: 'B-LINED' }) },
      { id: 'B-BADGES', ok: (s) => (s.facts || []).every((f) => String(f).length <= 28), apply: (s) => ({ ...s, layout: 'B-BADGES' }) },
      { id: 'B-MARQUEE', ok: () => true, apply: (s) => ({ ...s, layout: 'B-MARQUEE' }) },
    ],
  },
  // t402u: founder notes (W2, W8, founder campaigns): eight designs. W2 and W8 never share one.
  founder: {
    match: (s, c) => s.type === 'founder-note' && (s.paragraphs || []).length >= 1 && /^welcome-[28]$/.test(c.slot),
    options: [
      { id: 'as-is', ok: () => true, apply: (s) => s },
      { id: 'FN-STORY', ok: () => true, apply: (s) => ({ ...s, variant: 'FN-STORY' }) },
      { id: 'FN-POLA', ok: (s) => !!s.photo, apply: (s) => ({ ...s, variant: 'FN-POLA' }) },
      { id: 'FN-QUOTE', ok: (s) => (s.paragraphs || []).join(' ').length >= 120, apply: (s) => ({ ...s, variant: 'FN-QUOTE' }) },
      { id: 'FN-ARCH', ok: (s) => !!s.photo, apply: (s) => ({ ...s, variant: 'FN-ARCH' }) },
      { id: 'FN-MAIL', ok: () => true, apply: (s) => ({ ...s, variant: 'FN-MAIL' }) },
      { id: 'FN-CARD', ok: (s) => s.variant !== 'FN-CARD', apply: (s) => ({ ...s, variant: 'FN-CARD' }) },
      { id: 'FN-INLINE', ok: (s) => s.variant !== 'FN-INLINE', apply: (s) => ({ ...s, variant: 'FN-INLINE' }) },
      { id: 'letter-email', ok: (s, c) => c.slot === 'welcome-8', apply: (s) => ({ ...s, type: 'letter-email', subject: strip(s.heading_html || s.heading) }) },
    ],
  },
  letter: {
    match: (s, c) => s.type === 'founder-note' && (s.paragraphs || []).length >= 1 && !/^welcome-[28]$/.test(c.slot),
    options: [
      { id: 'as-is', ok: () => true, apply: (s) => s },
      { id: 'letter-email', ok: (s, c) => c.slot !== 'welcome-2', apply: (s, c) => ({ ...s, type: 'letter-email', subject: strip(s.heading_html || s.heading) || (c.plan.campaign && c.plan.campaign.theme) || '' }) },
      { id: 'edu-article', ok: (s) => (s.paragraphs || []).filter(Boolean).length >= 2, apply: (s) => ({ ...s, type: 'edu-article' }) },
    ],
  },
};

// ---------- t402u: whole-email variety: hero layout, closing block, footer ----------
const stemU = (u) => String(u || '').split('?')[0];
// every photo the brand has, best first: lifestyle / scene photos, customer review photos, then one photo per product
export function photoPool(cat) {
  const out = []; const seen = new Set();
  const add = (url, kind) => { const k0 = stemU(url); if (!url || seen.has(k0)) return; seen.add(k0); out.push({ url, kind }); };
  for (const l of (cat && cat.lifestyle) || []) add(l.url, 'lifestyle');
  for (const r of (cat && cat.reviews) || []) if (r.photo) add(r.photo, 'review');
  for (const p of (cat && cat.products) || []) { const ph = (p.photos || []).find((x) => x.kind === 'lifestyle') || cardPhotoOf(p, cat); if (ph) add(ph.url, ph.kind === 'lifestyle' ? 'lifestyle' : 'packshot'); }
  return out;
}
function heroKind(cat, hero) {
  const id = String(hero.image_id || '');
  if (/^AI-|^LIFE-|^REV-/.test(id)) return 'lifestyle';
  if (/^FOUNDER/.test(id)) return 'founder';
  for (const p of (cat && cat.products) || []) for (const ph of p.photos || []) if (ph.id === id || stemU(ph.url) === stemU(hero.image)) return ph.kind === 'lifestyle' ? 'lifestyle' : 'packshot';
  if (((cat && cat.lifestyle) || []).some((l) => stemU(l.url) === stemU(hero.image))) return 'lifestyle';
  return 'packshot';
}
// t402u (the owner review): a packshot hero keeps the photo-sampled band (H-A / H-A-LEFT), so it blends like W1, or sits framed in a
// polaroid; the split / panel / editorial / strip / big-word layouts are for real scene photos only. The mosaic is customer photos
// only (social proof), 5 or 6 of them.
const LIFE = (h) => h.img_kind === 'lifestyle';
// t414u (the owner): heroes are clean, centred VISUAL heroes only. Gimmick / text-led / left-aligned / podium / flying-cut-out
// layouts are out of the hero pool (template variety now drives bodies, footers and dividers). HERO_DROPPED lists them for tests.
export const HERO_DROPPED = ['H-SPLIT', 'H-POLA', 'H-ARCH', 'H-CIRCLES', 'H-OVER', 'H-CARD', 'H-FRAME', 'H-COUNTDOWN', 'H-TIERS', 'H-A-LEFT', 'H-EDIT', 'H-PANEL', 'H-MOSAIC', 'H-WORD', 'H-BIGOFFER', 'H-CONTINUE', 'H-REPEAT', 'H-RAYS', 'H-STICKER', 'H-SCRIPT', 'H-GRADIENT', 'H-MASONRY', 'H-FLY', 'H-LETTER', 'H-RING', 'H-TEAR', 'H-PODIUM', 'H-WAVE', 'H-VS', 'H-SHIP', 'H-TAPE'];
export const HERO_OPTIONS = [
  { id: 'as-is', ok: () => true },
  // t62 (the owner t422u): ONE hero structure, the Ridge W1 unified centred stack (logo -> eyebrow -> headline -> sub -> Shop Now ->
  // big image below, one background). Variations only change the visual under the CTA: clean photo (as-is), 3-photo strip,
  // customer review cards. Side-by-side split, polaroid, arch and circles heroes are retired.
  // t61 (the owner t419u): full-bleed text-over-photo heroes are retired (H-OVER / H-CARD / H-FRAME); the solid-panel split and the
  // customer-reviews hero are the clean variations. No mock-data heroes (H-COUNTDOWN / H-TIERS): nothing invented.
  { id: 'H-REVIEWS', ok: (h) => (h.review_cards || []).length >= 2 && !!h.proof },
  { id: 'H-STRIP', ok: (h) => LIFE(h) && new Set([h.image, ...(h.images || [])].filter(Boolean).map((u) => String(u).split(/[?#]/)[0].replace(/(_\d+x\d*|_\d*x\d+|-\d+x\d+|@\dx)(?=\.[a-z]+$)/i, '').toLowerCase())).size >= 3 },
  // customer-photo mosaic only on social-proof sends (reviews / community / "people love it"), never on a product or FAQ email
  // t404u (Figma All Niches page). Offer heroes only where the welcome offer shows (campaigns carry no code); kit heroes only
  // with real cut-outs; dated heroes only when the plan has the date / tiers.
];
// t404u: top bar under the hero, section-header style, footers with their data checks
const TOPBAR_OPTIONS = [
  { id: 'as-is', ok: () => true },
  { id: 'TB-STARS', ok: (x) => !!x.stats },
  { id: 'TB-NAV', ok: () => false }, // t57 v249 (the owner t543u): no menu-link strip in emails
];
// t62 (t423u): no pill headings (they read as CTA buttons)
const HEADER_STYLES = ['as-is', 'HEAD-RULE', 'HEAD-MIX'].map((id) => ({ id }));
export const CLOSING_OPTIONS = [
  { id: 'as-is', ok: () => true },
  { id: 'C-STATEMENT', ok: () => true },
  { id: 'C-TICKET', ok: () => true },
  { id: 'C-BAND', ok: () => true },
  { id: 'C-SIGNED', ok: () => true },
  { id: 'C-PICKS', ok: (x) => (x.picks || []).length >= 2 },
  // C-BLEED (card over a full-bleed photo) waits for the image kit's backdrops: a scraped photo behind the card read as a stray
  // hand holding a product (Ridge W7 review). Re-enable with ok: (x) => !!x.bleed once kit backdrops exist.
  // t438u (the owner, Bite W8): the text-over-photo code reminder is retired; closes route to C-STATEMENT / C-TICKET / C-BAND
  { id: 'C-BLEED', ok: () => false },
  { id: 'C-CATS', ok: (x) => x.nav >= 4 && x.camp },
  { id: 'C-PHOTO', ok: () => false }, // t438u: text over a photo close retired with C-BLEED
  { id: 'C-PODIUM', ok: () => false }, // t414u: rendered as a flat plum blob
  { id: 'C-EBOOK', ok: (x) => !!(x.resource && x.resource.href) },
  { id: 'C-REFER', ok: () => false }, // t61: refer cards came from invented mock promos
];
const FOOTER_OPTIONS = ['as-is', 'F-WORD', 'F-LINED', 'F-BOXES'];
const FOOTER_OPTIONS_Z = [{ id: 'F-WATERMARK', ok: () => false }, // t414u: watermark text collided with the footer links
 { id: 'F-SCRIPT', ok: () => false } /* t57 v228 (t457u): no founder-signature footers */, { id: 'F-PRESS', ok: (x) => x.press >= 3 }];
const NAV_OK = (n) => n && n.label && n.label.length <= 20 && !/^(home|cart|account|log ?in|search|sign ?in)$/i.test(n.label);
const OCCASION = /valentin|mother|father|july|independ|memorial|labor|halloween|thanksgiving|black friday|cyber|christmas|holiday|hanukkah|new year|easter|earth day|spring|summer|winter|birthday|anniversar/i;
// next option for a rotation: never one of the last two picks for that part
function rotatePick(state, key, usable, slot) {
  if (slot === 'welcome-1') return usable.find((o) => o.id === 'as-is') || usable[0];
  const hist = (state.hist = state.hist || {})[key] = (state.hist[key] || []);
  const n = (state.count[key] = (state.count[key] || 0) + 1);
  const order = [...usable.filter((o) => o.id !== 'as-is'), ...usable.filter((o) => o.id === 'as-is')];
  for (let i = 0; i < order.length; i++) { const o = order[(n - 1 + i) % order.length]; if (!hist.slice(-2).includes(o.id)) return o; }
  return order[(n - 1) % order.length];
}
const shownProducts = (plan) => new Set(plan.sections.flatMap((x) => [...(x.items || []), ...(x.item ? [x.item] : []), ...((x.steps || []).map((y) => y && y.item).filter(Boolean))]).map((x) => x && x.product).filter(Boolean));

// divider styles by the brand's site style (motif): flat/direct sites keep straight cuts, organic/playful sites get soft edges
export function dividerOptions(k) {
  const style = (k && k.motif && k.motif.style) || (k && k.motif && k.motif.corners === 'rounded' ? 'playful' : 'direct');
  return style === 'playful' ? ['auto', 'torn', 'scallop', 'mountain', 'wave'] : ['auto', 'slant', 'stripe', 'wave'];
}

const GIFTING = /gift|holiday|christmas|xmas|hanukkah|valentine|mother'?s day|father'?s day|birthday|stocking/i;
export function dividerFit(d, dividers, plan) {
  const theme = String((plan && plan.campaign && (plan.campaign.theme + ' ' + (plan.campaign.angle || ''))) || '');
  if (d === 'pattern') return OCCASION.test(theme) ? d : null;
  if (d === 'ribbon') return GIFTING.test(theme) ? d : (OCCASION.test(theme) ? 'pattern' : null);
  if (!(dividers || []).includes(d)) return null;
  return d;
}
const slotOrder = (s) => { const m = String(s).match(/^(welcome|campaign)-(\d+)$/); return m ? (m[1] === 'welcome' ? 0 : 100) + +m[2] : 999; };

// plans: { slot: plan } (mutated in place). Returns a report of what changed per slot.
export function applySectionVariety(plans, { k = null, cat = null, brand = '', start = null, force = null, theme = null, collect = false } = {}) {
  const slots = Object.keys(plans || {}).filter((s) => plans[s] && Array.isArray(plans[s].sections)).sort((a, b) => slotOrder(a) - slotOrder(b));
  const state = start ? JSON.parse(JSON.stringify(start)) : { count: {}, last: {}, divider: 0, w1: {}, hist: {} };
  state.hist = state.hist || {};
  state.w1 = state.w1 || {};
  const dividers = dividerOptions(k);
  const report = {}; const picks = {}; const options = {};
  // t405u: with collect, record every option that has its data, per slot and part (the layout director chooses from these)
  const note = (slot, key, list) => { if (collect) (options[slot] = options[slot] || {})[key] = list.map((o) => o.id); };
  const t = theme || {};
  const navN = ((t.nav || []).map((n) => (typeof n === 'string' ? { label: n } : n)).filter(NAV_OK)).length;
  const pressN = new Set((t.press || []).map((p) => String((p && (p.outlet || p.source_name || p.name)) || '').trim()).filter((n) => n && n.length <= 24 && !/^press$/i.test(n))).size;
  const instagram = ((t.socials || {}).instagram) || '';
  const hasOffer = !!(k && k.ob && /\d/.test(String(k.ob.amount || '')));
  const founderSign = Object.values(plans || {}).flatMap((p) => (p && p.sections) || []).find((x) => x.type === 'founder-note' && x.sign_name);
  let campN = 0;
  for (const slot of slots) {
    const plan = plans[slot];
    const changes = [];
    const firstItem = (() => { for (const s of plan.sections) for (const it of s.items || []) if (it && it.image && it.product) return { product: it.product, image: it.image, name: it.name, href: it.href }; return null; })();
    const c = { cat, brand, plan, firstItem, slot, offer: hasOffer, instagram };
    plan.sections = plan.sections.map((s) => {
      for (const [fam, def] of Object.entries(FAMILIES)) {
        if (!def.match(s, c)) continue;
        const n = state.count[fam] || 0;
        state.count[fam] = n + 1;
        if (slot === 'welcome-1') state.w1[fam] = true;
        let usable = def.options.filter((o) => { try { return o.ok(s, c); } catch (e) { return false; } });
        if (!usable.length) return s;
        note(slot, fam, usable);
        // W1 keeps the proven layout; every other email leads with the new designs and comes back to the original last
        if (slot === 'welcome-1') usable = usable.filter((o) => o.id === 'as-is');
        else if (usable.length > 1) usable = [...usable.filter((o) => o.id !== 'as-is'), ...usable.filter((o) => o.id === 'as-is')];
        // rotate; never the same design as the last email that had this family
        let pick = usable[(slot === 'welcome-1' ? 0 : Math.max(0, n - (state.w1[fam] ? 1 : 0))) % usable.length];
        if (usable.length > 1 && pick.id === state.last[fam]) pick = usable[(n + 1) % usable.length];
        // a single-slot regenerate keeps the design the slot had (stored picks), when that design still has its data
        const want = force && force[slot] && force[slot][fam];
        if (want) { const f = def.options.find((o) => o.id === want && (() => { try { return o.ok(s, c); } catch (e) { return false; } })()); if (f) pick = f; }
        (picks[slot] = picks[slot] || {})[fam] = pick.id;
        state.last[fam] = pick.id;
        if (pick.id !== 'as-is') changes.push(`${s.type} -> ${pick.id}`);
        try { return pick.apply(s, c); } catch (e) { return s; }
      }
      return s;
    });
    plan.header_inline = true; // t402u: "Up close / Meet the wallet" headers sit on the section they introduce
    // t402u: hero layout (welcome W1 keeps the proven band hero; W2 / W8 open with the founder note, no hero)
    const pool = photoPool(cat);
    let hero = plan.sections.find((x) => x.type === 'hero' && x.image);
    // the owner t402u: "I always want an image in the hero section". A text-only hero (asset decision: weak lifestyle photos, YMT)
    // gets the email's own product as a packshot hero, shown whole on the tile tint by the layouts that support packshots.
    let gaveImage = false;
    const bare = !hero && plan.sections.find((x) => x.type === 'hero' && x.variant !== 'H-P' && !x.text_style); // t57 v252: Haiku's text heroes stay text
    if (bare) {
      const want = (plan.campaign && plan.campaign.product_id) || [...shownProducts(plan)][0];
      const pr = ((cat && cat.products) || []).find((p) => p.id === want) || ((cat && cat.products) || [])[0];
      const ph = pr && cardPhotoOf(pr, cat);
      if (ph) { Object.assign(bare, { image: ph.url, image_id: ph.id, text_only: false, caption: pr.name }); hero = bare; gaveImage = true; }
    }
    if (hero && hero.variant !== 'H-P') {
      const kind = heroKind(cat, hero);
      const used = new Set([stemU(hero.image)]);
      const extraAll = pool.filter((p) => !used.has(stemU(p.url)) && (kind === 'packshot' ? true : p.kind !== 'packshot' || pool.filter((q) => q.kind !== 'packshot').length < 4));
      // each email that uses a photo strip / mosaic starts further along the pool, so two emails never show the same set
      const off = extraAll.length > 2 ? ((state.poolOff = (state.poolOff || 0)) % extraAll.length) : 0;
      const extraP = [...extraAll.slice(off), ...extraAll.slice(0, off)];
      const extra = extraP.map((p) => p.url);
      const ugcAll = pool.filter((p) => p.kind === 'review' && !used.has(stemU(p.url)));
      const uoff = ugcAll.length > 6 ? (state.ugcOff || 0) % ugcAll.length : 0;
      const ugc = [...ugcAll.slice(uoff), ...ugcAll.slice(0, uoff)].slice(0, 6).map((p) => p.url);
      const vsSec = plan.sections.find((x) => /^(versus|compare-table|versus-cols)$/.test(x.type) && (x.rows || []).length);
      const vsRow = vsSec && vsSec.rows.find((r) => r && r.us && r.them && strip(r.us).length <= 28 && strip(r.them).length <= 28);
      const proof = /review|customer|people (say|love)|community|testimonial|rated|favou?rite|loved/i.test(`${strip(hero.headline_html || hero.headline || '')} ${hero.kicker || ''} ${(plan.campaign && `${plan.campaign.theme} ${plan.campaign.angle}`) || ''}`) || plan.sections.some((x) => /^reviews/.test(x.type) && slot === 'welcome-6');
      const review_cards = ((cat && cat.reviews) || []).filter((r) => r.quote && r.quote.length >= 24).map((r) => { const it = reviewItem(cat, r, null); return { quote: r.quote, name: r.name, photo: customerPhoto(r, cat) }; }).filter((r) => r.photo).filter((r, i, a) => a.findIndex((x) => x.photo === r.photo) === i).slice(0, 3);
      const probe = { ...hero, proof, review_cards, img_kind: kind, images: extraP.filter((p) => p.kind !== 'packshot').slice(0, 5).map((p) => p.url), ugc, offer: hasOffer && !plan.campaign && !plan.no_offer, vs: hero.vs || (vsRow ? { us: strip(vsRow.us), them: strip(vsRow.them) } : null) };
      let usable = HERO_OPTIONS.filter((o) => { try { return o.ok(probe); } catch (e) { return false; } });
      if (gaveImage) { const u2 = usable.filter((o) => o.id !== 'as-is'); if (u2.length) usable = u2; } // t62: the stacked hero is the default
      note(slot, 'hero', usable);
      let pick = gaveImage && slot === 'welcome-1' ? (usable.find((o) => o.id === 'as-is') || usable[0]) : rotatePick(state, 'hero', usable, slot);
      if (!pick) pick = HERO_OPTIONS[0];
      const want = force && force[slot] && force[slot].hero;
      if (want) { const f0 = usable.find((o) => o.id === want); if (f0) pick = f0; }
      // t414u: two photo-strip heroes never repeat the same photo set (the smaller hero pool picks the strip more often)
      if (pick.id === 'H-STRIP') { const key = JSON.stringify(probe.images); state.stripSets = state.stripSets || []; if (state.stripSets.includes(key)) pick = usable.find((o) => o.id === 'as-is') || HERO_OPTIONS[0]; else state.stripSets.push(key); }
      (picks[slot] = picks[slot] || {}).hero = pick.id;
      if (gaveImage && pick.id === 'as-is') hero.framed = true; // t62: a given product shot sits whole in the framed card on the hero ground
      (state.hist.hero = state.hist.hero || []).push(pick.id);
      if (pick.id !== 'as-is') {
        hero.layout = pick.id; hero.img_kind = kind;
        if (pick.id === 'H-STRIP') { hero.images = probe.images; state.poolOff = (state.poolOff || 0) + 2; }
        if (pick.id === 'H-MOSAIC') { hero.images = ugc.length >= 6 ? ugc : ugc.slice(0, 5); state.ugcOff = (state.ugcOff || 0) + 6; }
        if (pick.id === 'H-CIRCLES' || pick.id === 'H-MASONRY') { hero.images = probe.images; state.poolOff = (state.poolOff || 0) + 2; }
        if (pick.id === 'H-VS') hero.vs = probe.vs;
        if (pick.id === 'H-REVIEWS') hero.review_cards = probe.review_cards;
        changes.push(`hero -> ${pick.id}`);
      }
    }
    // t404u: top bar under the hero (review stars / site links) and the section-header style
    {
      const probeT = { stats: !!(cat && cat.review_stats), nav: navN, timer: !!(plan.timer && Number(plan.timer.hours_left) > 0) };
      const usable = TOPBAR_OPTIONS.filter((o) => o.ok(probeT));
      note(slot, 'topbar', usable); note(slot, 'header', HEADER_STYLES);
      let pick = rotatePick(state, 'topbar', usable, slot);
      const want = force && force[slot] && force[slot].topbar;
      if (want) { const f0 = usable.find((o) => o.id === want); if (f0) pick = f0; }
      (picks[slot] = picks[slot] || {}).topbar = pick.id;
      (state.hist.topbar = state.hist.topbar || []).push(pick.id);
      if (pick.id !== 'as-is' && hero) { plan.topbar = pick.id; if (pick.id === 'TB-TIMER') plan.topbar_data = { hours_left: plan.timer.hours_left, label: plan.timer.label }; changes.push(`topbar -> ${pick.id}`); }
      let hs = rotatePick(state, 'header', HEADER_STYLES, slot);
      const wantH = force && force[slot] && force[slot].header;
      if (wantH) hs = HEADER_STYLES.find((o) => o.id === wantH) || hs;
      (picks[slot] = picks[slot] || {}).header = hs.id;
      (state.hist.header = state.hist.header || []).push(hs.id);
      if (hs.id !== 'as-is') { plan.header_style = hs.id; changes.push(`header -> ${hs.id}`); }
    }
    // closing block before the footer
    {
      const shown = shownProducts(plan);
      const pickItems = ((cat && cat.products) || []).filter((p) => !shown.has(p.id) && (p.photos || []).length).slice(0, 4).map((p, j, arr) => { const ph = cardPhotoOf(p, cat, arr.slice(0, j).map((q) => (cardPhotoOf(q, cat) || {}).url)); return { product: p.id, image: ph.url, name: p.name, sub: p.sub || '', price: p.price, compare_at: p.compare_at || '', href: p.url, fit: 'contain' }; });
      const heroUrl = hero ? stemU(hero.image) : '';
      const bleedPick = ((cat && cat.lifestyle) || []).find((l) => l.product && stemU(l.url) !== heroUrl && !(hero && (hero.images || []).map(stemU).includes(stemU(l.url))));
      const bleed = bleedPick ? { url: bleedPick.url } : null;
      const probe = { picks: pickItems, bleed: bleed && bleed.url, nav: navN, camp: !!(plan.campaign || plan.no_offer), kitBackdrop: plan.kit && plan.kit.backdrop, kitScene: plan.kit && plan.kit.reuse_scene, cutout: plan.kit && plan.kit.cutout, resource: plan.resource, refer: plan.refer };
      const usable = CLOSING_OPTIONS.filter((o) => { try { return o.ok(probe); } catch (e) { return false; } });
      note(slot, 'closing', usable);
      let pick = rotatePick(state, 'closing', usable, slot);
      const want = force && force[slot] && force[slot].closing;
      if (want) { const f0 = usable.find((o) => o.id === want); if (f0) pick = f0; }
      (picks[slot] = picks[slot] || {}).closing = pick.id;
      (state.hist.closing = state.hist.closing || []).push(pick.id);
      if (pick.id !== 'as-is') {
        plan.closing = pick.id;
        const founder = Object.values(plans).flatMap((p) => p.sections || []).find((x) => x.type === 'founder-note' && x.sign_name);
        plan.closing_data = { ...(pick.id === 'C-PICKS' ? { items: pickItems.length >= 4 ? pickItems : pickItems.slice(0, 2) } : {}), ...(pick.id === 'C-BLEED' ? { image: bleed.url } : {}), ...(pick.id === 'C-SIGNED' && founder ? { sign_name: founder.sign_name } : {}), ...(pick.id === 'C-PHOTO' ? { image: (plan.kit.backdrop && !(plan.kit.reuse_scene && slot.startsWith('campaign-') && +slot.split('-')[1] % 2)) ? plan.kit.backdrop : (plan.kit.reuse_scene || plan.kit.backdrop), kit: true } : {}), ...(pick.id === 'C-PODIUM' ? { cutout: plan.kit.cutout } : {}), ...(pick.id === 'C-EBOOK' ? { resource: plan.resource } : {}), ...(pick.id === 'C-REFER' ? { refer: plan.refer } : {}) };
        changes.push(`closing -> ${pick.id}`);
      }
    }
    // footer
    {
      const probeF = { sign: !!founderSign, press: pressN };
      const usable = [...FOOTER_OPTIONS.map((id) => ({ id })), ...FOOTER_OPTIONS_Z.filter((o) => o.ok(probeF))];
      note(slot, 'footer', usable);
      let pick = rotatePick(state, 'footer', usable, slot);
      const want = force && force[slot] && force[slot].footer;
      if (want && usable.some((o) => o.id === want)) pick = { id: want };
      if (pick.id === 'F-SCRIPT') plan.footer_data = { sign_name: founderSign.sign_name };
      (picks[slot] = picks[slot] || {}).footer = pick.id;
      (state.hist.footer = state.hist.footer || []).push(pick.id);
      if (pick.id !== 'as-is') { plan.footer_style = pick.id; changes.push(`footer -> ${pick.id}`); }
    }
    // divider style for this email: planned plain transitions and the assembler's automatic ones
    note(slot, 'divider', [...dividers, 'pattern', 'ribbon', 'wave'].filter((x, i, a) => a.indexOf(x) === i).map((id) => ({ id })));
    let d = dividers[state.divider % dividers.length]; state.divider++;
    if (plan.campaign && OCCASION.test(String(plan.campaign.theme || plan.campaign.angle || ''))) d = (state.occ = (state.occ || 0) + 1) % 2 ? 'pattern' : 'ribbon';
    const rot = d;
    if (force && force[slot] && force[slot].divider && force[slot].divider !== 'dots') d = force[slot].divider;
    // v262 code fit check on Haiku's divider pick: the brand's style family, occasion bands only on occasion sends, ribbon only for gifting
    { const fd = dividerFit(d, dividers, plan); if (fd !== d) { changes.push('divider ' + d + ' -> ' + fd + ' (fit check)'); d = fd === null ? rot : fd; } }
    (picks[slot] = picks[slot] || {}).divider = d;
    if (d !== 'auto') {
      plan.divider = d;
      for (const s of plan.sections) if (s.type === 'transition' && !(s.header && (s.header.heading_html || s.header.heading)) && (!s.kind || s.kind === 'auto')) s.kind = d;
      changes.push(`dividers -> ${d}`);
    }
    // t404u: M-CARD layout mode (body in a card over a ground) on every fourth campaign
    if (plan.campaign) note(slot, 'mode', [{ id: 'as-is' }, { id: 'M-CARD' }]);
    if (plan.campaign) { campN++; const wantM = force && force[slot] ? force[slot].mode : undefined; const m = wantM !== undefined ? wantM : (campN % 4 === 3 ? 'M-CARD' : ''); (picks[slot] = picks[slot] || {}).mode = m; if (m === 'M-CARD') { plan.mode = 'M-CARD'; changes.push('mode -> M-CARD'); } }
    report[slot] = changes;
  }
  return { summary: report, state, picks, options };
}

// run ids of one Generate job: pj<job>f (pop-ups + welcome), then pj<job>c1..c4 (campaign batches) or pj<job>c. The variety
// rotation continues from the run before, so the 15 campaigns keep rotating after W1-W8.
export function previousVarietyRun(run) {
  const m = String(run || '').match(/^(pj[a-z0-9]+?)(f|c(\d*))$/);
  if (!m) return null;
  if (m[2] === 'f') return null;
  const n = m[3] ? +m[3] : 1;
  return n <= 1 ? `${m[1]}f` : `${m[1]}c${n - 1}`;
}
