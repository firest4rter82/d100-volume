import { catalogueHygiene } from './catalog-guard.js';
// Full product catalogue (v6): every sellable product, deduped, with category/collections/bestseller flags, and
// the coverage pass that spreads products across the deliverable so no 2-3 products dominate.
export const CATALOG = { maxProducts: 250, maxPages: 4, maxCollections: 8, featured: 8, richImagesFor: 24, imagesRest: 3, reviewProducts: 6 };
export const SKIP_PRODUCT = /gift ?card|e-?gift|sample|shipping|protection|cashback|insurance|donat|route\b|warranty|ecocart|climate positive|carbon (?:offset|neutral)|gift wrap/i;
const NOT_CATEGORY_COLL = /^(all|frontpage|home|homepage|collection-list|catalog|shop|shop-all|.*sale.*|last-chance|recommended.*|new-customer.*|shopmy.*|creators?|.*-products|featured.*|new|new-arrivals|subscribe.*|.*bundle-builder.*)$/i;
export const BESTSELLER_COLL = /best[-_ ]?sell|bestseller|best-sellers|top[-_ ]?sell|most[-_ ]?loved|fan[-_ ]?fav|favorites/i;
const KEYWORDS = [
  ['merch', /\b(hat|cap|tee|t-shirt|hoodie|sweatshirt|tote|bag|keychain|sticker|mug|bottle opener|toiletry bag|case)\b/i],
  ['bundles & sets', /\b(set|bundle|kit|pack|box|flight|duo|trio|collection|discovery)\b/i],
  ['deodorant', /deodorant|antiperspirant/i], ['body wash', /body wash|shower|soap|bar\b/i], ['hair & body mist', /mist|fragrance|perfume|spray/i],
  ['skincare', /serum|cream|lotion|moistur|cleanser|toner|mask|balm|oil\b/i], ['oil', /olive oil|oil/i], ['coffee', /coffee|espresso|bean/i],
  ['apparel', /shirt|pant|short|legging|bra|sock|jacket/i], ['supplement', /capsule|gummy|gummies|powder|protein|vitamin/i],
];
const titleCase = (s) => String(s || '').replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()).trim();

export function inferCategory(p, collTitles = []) {
  if (p.product_type && !/^(default|product|all|none)$/i.test(p.product_type)) return titleCase(p.product_type);
  // merch first (a "Toiletry Bag" is merch even if a collection says body care)
  if (KEYWORDS[0][1].test(p.title)) return 'Merch';
  const real = collTitles.filter(c => !BESTSELLER_COLL.test(c));
  // packs/sets of one product stay with that product's category ("Clean Deodorant Stick 3-Pack" -> Deodorant)
  for (const [cat, re] of KEYWORDS.slice(2)) if (re.test(p.title)) return titleCase(cat);
  if (KEYWORDS[1][1].test(p.title)) return 'Bundles & Sets';
  if (real.length) return titleCase(real[0]);
  for (const [cat, re] of KEYWORDS.slice(2)) if (re.test(String(p.body_html || '').slice(0, 400))) return titleCase(cat);
  return 'Other';
}

// catalogue: raw /products.json rows; homeOrder: handles in homepage order; collMap: handle -> [{handle,title}]
export function buildCatalogue(catalogue, homeOrder = [], collMap = {}, { base, imagesPer = 8, fullRes = (u) => u } = {}) {
  const byHandle = Object.fromEntries(catalogue.map(p => [p.handle, p]));
  const order = [...new Set([...homeOrder.filter(h => byHandle[h]), ...catalogue.map(p => p.handle)])];
  const out = []; const seenTitle = new Set(); const skipped = [];
  for (const h of order) {
    if (out.length >= CATALOG.maxProducts) break;
    const pj = byHandle[h];
    if (!pj) continue;
    if (SKIP_PRODUCT.test(pj.title) || /gift card/i.test(pj.product_type || '')) { skipped.push({ title: pj.title, reason: 'not sellable/marketable' }); continue; }
    if (!(pj.images || []).length) { skipped.push({ title: pj.title, reason: 'no images' }); continue; }
    const key = pj.title.toLowerCase().trim(); if (seenTitle.has(key)) { skipped.push({ title: pj.title, reason: 'duplicate' }); continue; }
    seenTitle.add(key);
    const k = out.length;
    const n = k < CATALOG.richImagesFor ? imagesPer : CATALOG.imagesRest; // image URLs only (no fetch): cheap
    const gal = (pj.images || []).slice(0, n);
    const imgs = gal.map(im => fullRes(im.src));
    const colls = (collMap[h] || []);
    const desc = String(pj.body_html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, ' ').trim().slice(0, k < CATALOG.richImagesFor ? 600 : 240);
    out.push({
      id: pj.id || null, title: pj.title, handle: h, price: pj.variants?.[0]?.price || null, type: pj.product_type || null, vendor: pj.vendor || null,
      category: inferCategory(pj, colls.map(c => c.title)), collections: colls.map(c => c.title).slice(0, 5), tags: (Array.isArray(pj.tags) ? pj.tags : String(pj.tags || '').split(',')).map(s => String(s).trim()).filter(Boolean).slice(0, 8),
      featured: k < CATALOG.featured, bestseller: colls.some(c => BESTSELLER_COLL.test(c.handle + ' ' + c.title)) || homeOrder.slice(0, 6).includes(h),
      description: desc || null, image: imgs[0], images: imgs, image_meta: gal.map((im, j) => ({ src: imgs[j], alt: im.alt || null, w: im.width || null, h: im.height || null })),
      cutout: /\.png(\?|$)/i.test(pj.images[0].src), url: base ? new URL('/products/' + h, base).href : null,
    });
  }
  // t371u: scrape-time hygiene (same guard as the design library): PR / custom / $0 SKUs, implausible prices for this brand's own
  // distribution, cents-as-dollars, unlisted SKUs and AI-only product images never reach the stored catalogue.
  const hyg = catalogueHygiene(out);
  for (const d of hyg.drop) skipped.push({ title: d.title, reason: d.why });
  hyg.keep.forEach((x, i) => { x.featured = i < CATALOG.featured; });
  return { products: hyg.keep, skipped, raw: catalogue.length, hygiene: { fixed: hyg.fixed, median: hyg.median } };
}
export function categoriesOf(products) {
  const m = {};
  for (const p of products || []) if (p && !p.hidden) (m[p.category || 'Other'] = m[p.category || 'Other'] || []).push(p.title);
  return m;
}
export function collectionsToFetch(collections = []) {
  const ok = collections.filter(c => c && c.handle && !NOT_CATEGORY_COLL.test(c.handle) || BESTSELLER_COLL.test(c.handle || ''));
  ok.sort((a, b) => (BESTSELLER_COLL.test(b.handle) ? 1 : 0) - (BESTSELLER_COLL.test(a.handle) ? 1 : 0));
  return ok.slice(0, CATALOG.maxCollections);
}
// products to read reviews for: one per category first (bestsellers first), then the rest in order
export function reviewTargets(products, n = CATALOG.reviewProducts) {
  const ps = (products || []).filter(p => p && !p.hidden && p.category !== 'Merch');
  const sorted = [...ps].sort((a, b) => (b.bestseller ? 1 : 0) - (a.bestseller ? 1 : 0));
  const out = []; const cats = new Set();
  for (const p of sorted) if (!cats.has(p.category)) { cats.add(p.category); out.push(p); }
  for (const p of sorted) { if (out.length >= n) break; if (!out.includes(p)) out.push(p); }
  return out.slice(0, n);
}

// ---- coverage: spread products over every planned asset ----
// weight: bestseller/featured 2, others 1, merch 0.3. Caps keep any product to its fair share; every major
// category (>=1 marketable product, not merch) must be featured somewhere. Returns { plans, log, report }.
export function spreadProducts(plans, products, { perAsset = 3, protect = {}, fixed = [] } = {}) {
  const ps = (products || []).filter(p => p && !p.hidden && p.image);
  if (!ps.length) return { plans, log: [], report: coverageReport(plans, ps) };
  const w = (p) => p.category === 'Merch' ? 0.3 : (p.bestseller || p.featured ? 2 : 1);
  const totalW = ps.reduce((s, p) => s + w(p), 0);
  const picks = [...fixed, ...plans].reduce((s, pl) => s + Math.max(1, Math.min(perAsset, (pl.products || []).length || perAsset)), 0);
  const cap = (p) => Math.max(2, Math.ceil(picks * w(p) / totalW * 1.6));
  const byTitle = new Map(ps.map(p => [p.title.toLowerCase(), p]));
  const find = (n) => byTitle.get(String(n || '').toLowerCase()) || ps.find(p => String(n || '').toLowerCase().includes(p.title.toLowerCase())) || null;
  const count = new Map(); const log = [];
  for (const f of fixed) for (const t of f.products || []) { const p = find(t); if (p) count.set(p.title, (count.get(p.title) || 0) + 1); }
  const out = plans.map(pl => ({ ...pl, products: [] }));
  // pass 1: keep the planner's choices while under cap (hero product always kept: it carries the hero image)
  plans.forEach((pl, i) => {
    const want = [...new Set([pl.hero_product, ...(pl.products || [])].filter(Boolean))].map(find).filter(Boolean);
    for (const p of want) {
      if (out[i].products.length >= perAsset) break;
      if (out[i].products.includes(p.title)) continue;
      const isHero = pl.hero_product && find(pl.hero_product) === p;
      if (!isHero && (count.get(p.title) || 0) >= cap(p)) { log.push({ slot: pl.slot, rule: 'PC-cap', detail: `${p.title} over its share (${cap(p)}): replaced` }); continue; }
      out[i].products.push(p.title); count.set(p.title, (count.get(p.title) || 0) + 1);
    }
  });
  // pass 2: fill short assets with the least-used products (weighted), never repeating within one asset
  const nextFor = (pl) => [...ps].filter(p => p.category !== 'Merch' && !pl.products.includes(p.title) && (count.get(p.title) || 0) < cap(p)).sort((a, b) => ((count.get(a.title) || 0) / w(a)) - ((count.get(b.title) || 0) / w(b)))[0];
  out.forEach(pl => { const want = Math.min(perAsset, Math.max(2, (plans.find(x => x.slot === pl.slot)?.products || []).length)); while (pl.products.length < want) { const p = nextFor(pl); if (!p) break; pl.products.push(p.title); count.set(p.title, (count.get(p.title) || 0) + 1); log.push({ slot: pl.slot, rule: 'PC-fill', detail: `added ${p.title}` }); } });
  // pass 3: every major category featured at least once (swap into a flexible asset's last product slot)
  const cats = categoriesOf(ps);
  const flexible = (pl) => !(protect[pl.slot]) && pl.products.length >= 2;
  for (const [cat, titles] of Object.entries(cats)) {
    if (cat === 'Merch' || titles.some(t => count.get(t))) continue;
    const p = ps.filter(x => x.category === cat).sort((a, b) => w(b) - w(a))[0];
    const target = [...out].reverse().filter(flexible).sort((a, b) => Math.max(...b.products.map(t => count.get(t) || 0)) - Math.max(...a.products.map(t => count.get(t) || 0)))[0];
    if (!target) continue;
    const drop = [...target.products].sort((a, b) => (count.get(b) || 0) - (count.get(a) || 0))[0];
    if (target.hero_product && drop === find(target.hero_product)?.title) continue;
    target.products = target.products.map(t => t === drop ? p.title : t);
    count.set(drop, (count.get(drop) || 1) - 1); count.set(p.title, 1);
    log.push({ slot: target.slot, rule: 'PC-category', detail: `category "${cat}" was missing: ${drop} -> ${p.title}` });
  }
  return { plans: out, log, report: coverageReport([...fixed, ...out], ps) };
}
export function coverageReport(plans, products) {
  const ps = (products || []).filter(p => p && !p.hidden);
  const count = {}; for (const pl of plans) for (const t of pl.products || []) count[t] = (count[t] || 0) + 1;
  const total = Object.values(count).reduce((a, b) => a + b, 0);
  const sorted = Object.entries(count).sort((a, b) => b[1] - a[1]);
  const cats = categoriesOf(ps);
  const byCat = Object.fromEntries(Object.entries(cats).map(([c, ts]) => [c, ts.reduce((s, t) => s + (count[t] || 0), 0)]));
  const major = Object.keys(cats).filter(c => c !== 'Merch');
  return {
    catalogue: ps.length, featured_products: sorted.length, total_features: total, assets: plans.length,
    top3_share: total ? +(sorted.slice(0, 3).reduce((s, [, n]) => s + n, 0) / total).toFixed(2) : 0,
    categories_covered: major.filter(c => byCat[c] > 0).length, categories_major: major.length, by_category: byCat, by_product: Object.fromEntries(sorted),
    never_featured: ps.filter(p => !count[p.title]).map(p => p.title),
  };
}
