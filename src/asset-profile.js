import { featurable, catalogMedian } from './catalog-guard.js';
// Brand asset profile: what the brand actually has, sized up once, so every template and campaign adapts to it instead of
// falling back one slot at a time. Pure (no I/O): computed after the scrape (estimate) and again after the image ranking (exact),
// stored as theme.asset_profile, shown in the decision log and on the dashboard. Templates recompute it from the same inputs.
import { normImg } from './qa-loop.js';
import { heroEligible, heroScore } from './assets/rank-view.js';
import { normalizeQuote, quoteKey, shortName } from './util.js';

export const ASSET_MODES = { singleSku: 1, smallMax: 5, lowLifestyle: 3, lowReviews: 10, richSkus: 15, richLifestyle: 6, richReviews: 20 };
const NEVER = /\b(gift ?card|e-?gift|insurance|shipping|route|tip|donation|sample)\b/i;
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const shortKey = (title) => norm(shortName(title));

export const sellable = (t) => { const seen = new Set(); const out = []; const med = catalogMedian(t?.products || []); for (const p of (t?.products || [])) { if (!p || p.hidden || !p.image || NEVER.test(`${p.title} ${p.handle || ''}`) || !featurable(p, med)) continue; const k = shortKey(p.title) || norm(p.title); if (seen.has(k)) continue; seen.add(k); out.push(p); } return out; };
// the product's own photos (main + gallery), minus anything the ranker saw as text/banner/collage
export function galleryOf(p, ranks = null) {
  const seen = new Set(); const out = [];
  for (const u of [p?.image, ...(p?.images || [])]) {
    if (!u || typeof u !== 'string') continue; const k = normImg(u); if (seen.has(k)) continue; seen.add(k);
    const r = ranks ? ranks[k] : null; if (r && (r.text === true || r.banner === true || r.collage === true)) continue;
    out.push(u);
  }
  return out.length ? out : (p?.image ? [p.image] : []);
}
export function cleanLifestyle(ranks) {
  if (!ranks) return null;
  return Object.values(ranks).filter((r) => r && r.url && r.kind === 'lifestyle' && !r.people && heroEligible(r) && (heroScore(ranks, r.url) ?? 0) >= 5.5).length;
}

export function assetProfile(t, ranks = null) {
  const prods = sellable(t);
  const packshots = prods.map((p) => galleryOf(p, ranks).length);
  const seen = new Set(); let reviews = 0, reviewPhotos = 0;
  for (const r of (t?.reviews || [])) { const q = normalizeQuote(r?.quote); if (q.length < 40 || (r.rating != null && Number(r.rating) < 4)) continue; const k = quoteKey(q); if (seen.has(k)) continue; seen.add(k); reviews++; if (r.photo || r.image) reviewPhotos++; }
  let lifestyle = cleanLifestyle(ranks), lifestyleSource = 'ranked';
  if (lifestyle == null) { lifestyleSource = 'estimate'; lifestyle = new Set(Object.entries(t?.heroes || {}).filter(([k, u]) => u && k !== 'founder').map(([, u]) => normImg(u))).size; }
  const skus = prods.length;
  const mode = skus <= ASSET_MODES.singleSku ? 'single-sku' : skus <= ASSET_MODES.smallMax ? 'small' : 'normal';
  const faqs = (t?.faqs || []).filter((f) => f && f.q && f.a).length;
  return {
    mode, skus, packshots_total: packshots.reduce((a, b) => a + b, 0), packshots_per_product: skus ? Math.round((packshots.reduce((a, b) => a + b, 0) / skus) * 10) / 10 : 0,
    lifestyle, lifestyle_source: lifestyleSource, reviews, review_photos: reviewPhotos, founder_photo: !!(t?.heroes?.founder || t?.founder?.photo), faqs,
    low_lifestyle: lifestyle < ASSET_MODES.lowLifestyle, low_reviews: reviews < ASSET_MODES.lowReviews,
    // rich: past Graza level (more SKUs, a real photo library, plenty of reviews): full layouts plus extra variety (bigger campaign grids, new angles on repeats)
    tier: mode === 'normal' && skus >= ASSET_MODES.richSkus && lifestyle >= ASSET_MODES.richLifestyle && reviews >= ASSET_MODES.richReviews ? 'rich' : mode === 'normal' ? 'standard' : 'limited',
    reuse_ok: mode !== 'normal' || lifestyle < ASSET_MODES.lowLifestyle || reviews < ASSET_MODES.lowReviews,
  };
}
export const modeLabel = (a) => [a.tier === 'rich' ? 'rich' : a.mode, a.low_lifestyle ? 'low-lifestyle' : '', a.low_reviews ? 'low-reviews' : ''].filter(Boolean).join(' + ');
export function profileLine(a) {
  return `${modeLabel(a)}: ${a.skus} sellable product${a.skus === 1 ? '' : 's'} (${a.packshots_per_product} photos each), ${a.lifestyle} clean lifestyle photo${a.lifestyle === 1 ? '' : 's'}${a.lifestyle_source === 'estimate' ? ' (estimate before image ranking)' : ''}, ${a.reviews} usable review${a.reviews === 1 ? '' : 's'} (${a.review_photos} with photos), founder photo ${a.founder_photo ? 'yes' : 'no'}, ${a.faqs} FAQ${a.faqs === 1 ? '' : 's'}`;
}
export function profileDecision(a, scope = 'brand') {
  const notes = [];
  if (a.tier === 'rich') notes.push('asset-rich brand: full Graza layouts, every email gets unused products and photos, campaign grids grow to 4 while unused products last, repeats show a new gallery angle');
  if (a.mode === 'single-sku') notes.push('one product: every product section is a single feature card (gallery angles rotate), pickers become benefits/how-to');
  if (a.mode === 'small') notes.push('small catalogue: grids sized to what exists, reuse across emails allowed (info, not a warning), never twice in one email');
  if (a.low_lifestyle) notes.push('few clean lifestyle photos: designed product heroes (rotating compositions) on the blended band');
  if (a.low_reviews) notes.push('few reviews: reviews may repeat across emails (different ones first), then rating stats');
  return { rule: 'AP-assets', label: 'Brand asset profile', scope, status: 'pass', iteration: 0, at: new Date().toISOString(), detail: profileLine(a) + (notes.length ? '. ' + notes.join('; ') : '. Full assets: the standard Graza layouts, unchanged'), profile: a };
}

// designed product hero compositions (low-lifestyle and any product-led hero): rotate across emails so no two look identical
// v83: no 'detail' crop (it showed an unreadable slice of a product, e.g. a blue toiletry bag) and no empty backdrop shapes: whole products only
export const HERO_VARIANTS = { 3: ['trio', 'pair', 'centre'], 2: ['pair', 'centre'], 1: ['centre'] };
// merch and accessories never lead a hero (the hero shows what the brand is known for)
export const MERCH = /\b(hat|beanie|cap|tote|bag|pouch|sticker|poster|shirt|t-?shirt|tee|hoodie|sweatshirt|sock|socks|keychain|bottle opener|case|toiletry|merch|towel|mug|fc|sc|club|collab|jersey|scarf|lanyard)\b/i;
export const heroWorthy = (p) => p && !MERCH.test(`${p.title || ''} ${p.handle || ''}`);
export const HERO_SHAPES = ['circle', 'arch', 'pill', 'soft'];
export const VARIANT_N = { trio: 3, pair: 2, centre: 1, detail: 1 };
export function heroComposition(nAvailable, idx = 0) {
  const n = Math.max(1, Math.min(3, nAvailable)); const list = HERO_VARIANTS[n];
  const variant = list[((idx % list.length) + list.length) % list.length];
  return { variant, shape: HERO_SHAPES[((idx % HERO_SHAPES.length) + HERO_SHAPES.length) % HERO_SHAPES.length], take: VARIANT_N[variant] };
}

// what the visual check needs to judge a designed hero fairly: was the hero designed, and what did the brand have to work with
export function vqaAssetOpts(plan, t = null, ranks = null) {
  const prof = (plan && plan.profile) || (t ? assetProfile(t, ranks) : null);
  return { designed: !!(plan && plan.hero && plan.hero.mode === 'products'), assets: prof ? profileLine(prof) : '' };
}

// a product shown again (another email already used it): show a different gallery angle when the product has one
export function nextAngle(p, n, ranks = null) { const g = galleryOf(p, ranks); return g.length > 1 ? { ...p, image: g[n % g.length] } : p; }
