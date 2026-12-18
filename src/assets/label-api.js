// Rebuild slice 1: the ONE label API. Every consumer (hero, scene kit, copy planner, product cards, pop-up corners, review cards,
// palette builder) asks this index - built from the manifest + vision labels - what an image shows and which product it belongs to.
// No consumer reads file names, tags or a second label set.
//
// The hero ladder is scored and can never be empty: one wrong label or one failed gate only moves an image down a rung.
//   R1 100  that product, single-product, front, not blurry, no added text, no people
//   R2  80  that product, any other single-product photo (side / detail / back / soft: small penalties), or unlabelled own photo
//   R3  60  another (non-bundle) single product's photo, same rules
//   R4  40  a scene / lifestyle / multi-product photo that shows real products (bundles only in bundle emails)
//   R5  20  a crop of the brand's own site screenshot
//   R6  10  any other ingested brand image (logo, text graphics and screenshots excluded)
//   R7   0  prompt-only: no reference image; Muse draws the product from its title + description
// merch (shirts, hats, gift cards) is a product-type fact; merch never leads a default hero, corner or fallback (only an email about it)
import { ownerVendorOf, sameBrandVendor, STORE_TYPE } from './vendor.js';
const MERCH_TYPE = /\b(merch(andise)?|apparel|clothing|t-?shirts?|tees?|hats?|caps?|hoodies?|sweatshirts?|gift ?cards?)\b/i;
const BUNDLE_TYPE = /\b(bundle|gift ?(box|set|pack)|variety|sampler|assortment|kit|collection|set)s?\b/i;


const BUNDLE_WORD = /\b(bundles?|gift ?(?:box|set|boxes)|variety|samplers?|assort(?:ed|ment)|kits?|collections?|sets?|combos?|trios?|duos?)\b/i;
const UNIT = '(?:packs?|pk|pcs?|pieces?|count|ct|tubes?|bags?|bottles?|bars?|boxes|box|jars?|cans?|pouches?|sticks?|pairs?|tins?|refills?|heads?|units?)';
const PACK_N = new RegExp('\\b(\\d+)\\s*[- ]?\\s*' + UNIT + '\\b', 'i');
const PACK_OF = /\b(?:pack|set|box|bundle) of (\d+)\b/i;
const WORD_N = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, ten: 10, twelve: 12, dozen: 12 };
const WORD_PACK = new RegExp('\\b(two|three|four|five|six|seven|eight|ten|twelve|dozen)[- ]' + UNIT + '\\b', 'i');
const MIX_WORD = /\b(mixed|mix|multi[- ]?flavou?rs?|\d+[- ]flavou?rs?|flavou?rs|selection|favourites|favorites)\b/i;
const SINGLE_WORD = /^(single( items?| products?| units?)?|singles|individual( items?| products?| tubes?)?)$|\b1\s*[- ]?pack\b|\bsingle items?\b/i;
const tagList = (p) => [...(Array.isArray(p.tags) ? p.tags : String(p.tags || '').split(',')), ...(Array.isArray(p.options) ? p.options : [])].map((x) => String(x).replace(/_/g, ' ').trim()).filter(Boolean);
export function packCount(text) {
  const t = String(text || '');
  const m = t.match(PACK_N) || t.match(PACK_OF); if (m) return +m[1];
  const w = t.match(WORD_PACK); if (w) return WORD_N[w[1].toLowerCase()] || 0;
  if (/\btrio\b/i.test(t)) return 3; if (/\bduo\b/i.test(t)) return 2;
  return 0;
}
// product-data bundle signals: { yes, single, why }
export function bundleDataSignals(p) {
  const tags = tagList(p); const title = String(p.title || ''); const type = String(p.type || '');
  const counts = [title, type, ...tags].map(packCount);
  const maxN = Math.max(0, ...counts);
  const onePack = /\b1\s*[- ]?pack\b/i.test(title + ' ' + type);
  const single = tags.some((t) => SINGLE_WORD.test(t)) || counts.some((n) => n === 1) || onePack;
  // Dec 17 2026 (Rise Bar pop-up corners): a pack count >= 2 alone is a single-flavour multipack ("Almond Honey Protein
  // Bars (12 pack)", "4 pack", "24 pack"): still ONE product, so it stays a single product for cards, heroes and corners.
  // A count only means a bundle together with a mix signal (variety / sampler / assortment / mixed / flavours / bundle / combo /
  // trio / duo / kit / set ...), e.g. "Variety Pack (12 pack)".
  const mix = BUNDLE_WORD.test(title) || BUNDLE_WORD.test(type) || MIX_WORD.test(title) || tags.some((t) => BUNDLE_WORD.test(t) || MIX_WORD.test(t));
  if (maxN >= 2 && !onePack && mix) return { yes: true, single, why: 'pack count ' + maxN + ' with a mix signal' };
  if (BUNDLE_TYPE.test(type) && !onePack) return { yes: true, single, why: 'bundle type' };
  if (BUNDLE_WORD.test(title) && !single) return { yes: true, single, why: 'bundle word in title' };
  if (tags.some((t) => /^(bundles?|bundled|variety pack|gift set|gift box)$/i.test(t) || /(?:^|-)bundles?$/i.test(t))) return { yes: true, single, why: 'bundle tag' };
  return { yes: false, single, why: single ? 'single item' : '' };
}

export function assetIndex(manifest, labels = new Map()) {
  const m = manifest || { products: [], images: {}, links: [], descriptions: [], reviews: [] };
  const L = labels instanceof Map ? labels : new Map(Object.entries(labels || {}));
  const prod = new Map((m.products || []).map((p) => [p.id, p]));
  const desc = new Map((m.descriptions || []).map((d) => [d.id, d.text]));
  const linksBy = (pred) => (m.links || []).filter(pred);
  const img = (id) => (m.images || {})[id] || null;
  const label = (id) => L.get(id) || null;

  // images of a product: its own gallery links plus any image whose label says it shows the product; an own-gallery image whose
  // label says it shows ONLY other products is moved to those products
  const galleryOwners = new Map(); for (const l of m.links || []) if (l.role === 'product' && l.owner_kind !== 'review') { if (!galleryOwners.has(l.image_id)) galleryOwners.set(l.image_id, new Set()); galleryOwners.get(l.image_id).add(l.owner_id); }
  const galleryOwned = (id) => galleryOwners.has(id);
  const imagesOf = (pid) => {
    const out = [];
    for (const l of linksBy((x) => x.owner_id === pid && x.role === 'product').sort((a, b) => a.position - b.position)) {
      const lb = label(l.image_id);
      if (lb && lb.products.length && !lb.products.includes(pid)) continue;
      out.push(l.image_id);
    }
    // a label may add an image that sits in NO product gallery (homepage / lifestyle shots); it never pulls a photo out of another
    // product's own gallery (a mislabelled flavour photo must not land on a different flavour's card)
    for (const [id, lb] of L) if (lb.products.includes(pid) && !out.includes(id) && img(id) && !galleryOwned(id)) out.push(id);
    return out;
  };
  const bundleCache = new Map();
  // bundle = product data says so (type / title / tags / options: bundle words, or a pack count >= 2), or the vision labels say most of
  // the product's own photos show a bundle. "multi-product" photos alone (a single item styled with props) never make a bundle, and a
  // "single" signal in the product data (a "Single items" tag, a 1-pack) outweighs them. Pack counts never read a size ("4 oz").
  const isBundleProduct = (pid) => {
    if (bundleCache.has(pid)) return bundleCache.get(pid);
    const p = prod.get(pid); let v = false;
    if (p) {
      const own = linksBy((x) => x.owner_id === pid && x.role === 'product').map((x) => label(x.image_id)).filter(Boolean);
      const bundleShots = own.filter((lb) => lb.subject === 'bundle').length;
      const visionBundle = own.length > 0 && bundleShots / own.length >= 0.5;
      const d = bundleDataSignals(p);
      v = d.yes || (visionBundle && !d.single);
    }
    bundleCache.set(pid, v); return v;
  };
  const isMerchProduct = (pid) => { const p = prod.get(pid); return !!p && MERCH_TYPE.test(p.type || ''); };
  // Portfolio stores (one shop selling several brands, e.g. taffy.com also sells Licorice.com / Pretzels.com): the owner brand is the
  // vendor that matches the site / brand name, else the majority vendor. Sister-brand products (another vendor, or a store-merchandising
  // type such as "Cross Sell" / "Cart Upsell") are NEVER used, even when the owner brand has few products (the owner, Dec 16 2026).
  let ownerCache;
  const ownerVendor = () => (ownerCache !== undefined ? ownerCache : (ownerCache = ownerVendorOf(m.products || [], { brand: m.brand, site: m.site })));
  const isSisterProduct = (pid) => {
    const p = prod.get(pid); if (!p) return false;
    if (STORE_TYPE.test(p.type || '')) return true;
    const own = ownerVendor(); return !!(own && p.vendor && !sameBrandVendor(p.vendor, own, { brand: m.brand, site: m.site }));
  };
  // sister products are hidden from every pick (cards, corners, heroes, gift page, planner list)
  const sisterHidden = isSisterProduct;
  const usableProducts = () => (m.products || []).filter((p) => !isSisterProduct(p.id));
  const singleProducts = () => usableProducts().filter((p) => !isBundleProduct(p.id) && !isMerchProduct(p.id));

  function scoreOwn(id, base) {
    const lb = label(id); const why = [];
    if (!lb) return { score: base - 25, why: ['unlabelled'] };
    if (lb.subject === 'text-graphic' || lb.subject === 'logo' || lb.subject === 'screenshot') return null;
    let s = base;
    if (lb.view !== 'front') { s -= lb.view === 'back' ? 15 : 8; why.push('view ' + lb.view); }
    if (lb.quality === 'blurry') { s -= 20; why.push('blurry'); } else if (lb.quality === 'soft') { s -= 6; why.push('soft'); }
    if (lb.text_overlay) { s -= 10; why.push('added text'); }
    if (lb.people) { s -= 10; why.push('people'); }
    if (lb.subject !== 'single-product') { s -= 12; why.push(lb.subject); }
    if (lb.background === 'plain') s += 3;
    if (lb.framing === 'closeup') { s += 4; why.push('close-up'); }
    return { score: s, why };
  }
  const isR1 = (lb) => lb && lb.subject === 'single-product' && lb.view === 'front' && lb.quality !== 'blurry' && !lb.text_overlay && !lb.people;

  // heroLadder({ productId, bundleOk }): ranked sources for the image model, ALWAYS at least one (R7)
  function heroLadder({ productId = null, bundleOk = false, limit = 12 } = {}) {
    const out = []; const seen = new Set();
    // images with added / overlay text (vision label) never enter an image step of the hero ladder (never a hero)
    const add = (id, rung, product_id, sc) => { if (!id || seen.has(id) || !sc) return; const lbt = label(id); if (lbt && lbt.text_overlay) return; seen.add(id); out.push({ image_id: id, url: (img(id) || {}).url || '', product_id, rung, score: sc.score, why: sc.why }); };
    const bundleImg = (id) => { const lb = label(id); return !!lb && (lb.subject === 'bundle' || lb.products.some((p) => isBundleProduct(p))); };
    const targets = productId ? [prod.get(productId)].filter(Boolean) : singleProducts().map((p, i) => [p, i]).sort((a, b) => (b[0].bestseller ? 1 : 0) - (a[0].bestseller ? 1 : 0) || a[1] - b[1]).map((x) => x[0]);
    const targetIsBundle = productId && isBundleProduct(productId);
    for (const p of targets) {
      if (isBundleProduct(p.id) && !bundleOk) continue;
      for (const id of imagesOf(p.id)) { if (!bundleOk && bundleImg(id) && !targetIsBundle) continue; const lb = label(id); if (isR1(lb)) add(id, 'R1', p.id, { score: 100 + (lb.background === 'plain' ? 3 : 0) + (lb.framing === 'closeup' ? 4 : 0), why: ['clean front'] }); }
      for (const id of imagesOf(p.id)) { if (!bundleOk && bundleImg(id) && !targetIsBundle) continue; add(id, 'R2', p.id, scoreOwn(id, 80)); }
    }
    for (const p of singleProducts()) {
      if (targets.some((x) => x.id === p.id)) continue;
      for (const id of imagesOf(p.id)) { if (!bundleOk && bundleImg(id)) continue; add(id, 'R3', p.id, scoreOwn(id, 60)); }
    }
    for (const [id, lb] of L) {
      if (!img(id) || !['scene', 'multi-product', 'bundle', 'people'].includes(lb.subject) || !lb.products.length) continue;
      if (!bundleOk && bundleImg(id)) continue;
      if (lb.products.every((x) => sisterHidden(x))) continue;
      add(id, 'R4', lb.products[0], { score: 40 - (lb.quality === 'blurry' ? 15 : 0) - (lb.text_overlay ? 10 : 0), why: [lb.subject] });
    }
    for (const l of linksBy((x) => x.role === 'screenshot')) add(l.image_id, 'R5', null, { score: 20, why: ['site screenshot crop'] });
    for (const id of Object.keys(m.images || {})) {
      const lb = label(id); const roles = linksBy((x) => x.image_id === id).map((x) => x.role);
      if (roles.some((r) => r === 'logo' || r === 'screenshot' || r === 'founder')) continue;
      if (lb && (lb.subject === 'text-graphic' || lb.subject === 'logo')) continue;
      if (!bundleOk && bundleImg(id)) continue;
      if (lb && lb.products.length && lb.products.every((x) => sisterHidden(x))) continue;
      const owner = (linksBy((x) => x.image_id === id && x.owner_kind === 'product')[0] || {}).owner_id || null;
      add(id, 'R6', lb && lb.products.length ? (lb.products.includes(owner) ? owner : lb.products[0]) : owner, { score: 10, why: ['any brand image'] });
    }
    out.sort((a, b) => b.score - a.score);
    const head = out.slice(0, Math.max(1, limit - 1));
    const p0 = targets.find((p) => bundleOk || !isBundleProduct(p.id)) || singleProducts()[0] || (m.products || [])[0] || null;
    head.push({ image_id: null, url: '', product_id: p0 ? p0.id : null, rung: 'R7', score: 0, why: ['prompt-only'], prompt: p0 ? p0.title + (desc.get(p0.description_id) ? ': ' + String(desc.get(p0.description_id)).slice(0, 200) : '') : (m.brand || 'the brand') + ' product' });
    return head;
  }

  // ONE ordered photo list per product (every card, corner, alt and fallback reads this):
  //   tier 0 front   that product, single-product, front view (any framing: a single-product close-up front is a FRONT, not a detail),
  //                  not blurry, no added text, no people
  //   tier 1 pack    that product, single-product pack shot or close-up from another angle (side / angle / top / open)
  //   tier 2 detail  that product, single-product detail / back / soft shot, or an unlabelled own photo
  //   tier 3 scene   scene / people / multi-product photo of that product (never a card image while a tier 0-2 photo exists)
  // Never: text graphics, logos, screenshots, an image whose label shows only OTHER products, a bundle shot on a single product.
  // within a tier a close-up of the product itself (the vision label's framing, read from the pixels) leads: Taffy's candy close-ups
  // beat the generic tube pack shot shared by every flavour (the owner, Dec 16 2026)
  const FRAMING_RANK = { closeup: 0, packshot: 1, flatlay: 2, lifestyle: 3, graphic: 4 };
  const tierOf = (pid, lb) => {
    if (!lb) return 2;
    if (lb.subject === 'text-graphic' || lb.subject === 'logo' || lb.subject === 'screenshot' || lb.subject === 'other') return -1;
    if (lb.products.length && !lb.products.includes(pid)) return -1;
    if (lb.subject === 'bundle' && !isBundleProduct(pid)) return -1;
    if (lb.subject === 'single-product' || (lb.subject === 'bundle' && isBundleProduct(pid))) {
      if (lb.quality === 'blurry' || lb.text_overlay || lb.people) return 2;
      if (lb.view === 'front') return 0;
      if (['side', 'angle', 'top', 'open'].includes(lb.view) && (lb.framing === 'packshot' || lb.framing === 'closeup' || lb.pack_visible)) return 1;
      return 2;
    }
    return 3;
  };
  const photoCache = new Map();
  function productPhotos(pid) {
    if (photoCache.has(pid)) return photoCache.get(pid);
    const pos = new Map(linksBy((x) => x.owner_id === pid && x.role === 'product').map((l) => [l.image_id, l.position]));
    const out = [];
    for (const id of imagesOf(pid)) {
      const im = img(id); if (!im || !im.url) continue;
      const lb = label(id); const tier = tierOf(pid, lb); if (tier < 0) continue;
      const sub = (lb ? (FRAMING_RANK[lb.framing] ?? 3) + (lb.background === 'plain' ? 0 : lb.background === 'surface' ? 1 : 2) + (lb.quality === 'soft' ? 1 : 0) + (lb.view === 'back' ? 3 : 0) : 5);
      out.push({ image_id: id, url: im.url, product_id: pid, tier, kind: tier <= 1 ? 'packshot' : tier === 2 ? 'detail' : 'lifestyle', front: tier === 0, rung: tier === 0 ? 'R1' : 'R2', sub, pos: pos.has(id) ? pos.get(id) : 99 });
    }
    out.sort((a, b) => a.tier - b.tier || a.sub - b.sub || a.pos - b.pos);
    photoCache.set(pid, out); return out;
  }
  // product family: the title before " - " ("Ridge Wallet - Rodeo Red" -> "ridge wallet"); variants of one family look alike in a corner
  const familyOf = (pid) => { const p = prod.get(pid); return String((p && p.title) || pid || '').split(/\s+[-\u2013\u2014|]\s+/)[0].toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); };
  // look-alike images (never two in one card row): the same image, the same file re-uploaded (store-added suffix), or two images the
  // labels assign to the same product set
  const fileKey = (u) => { try { return decodeURIComponent(String(u || '').split('?')[0].split('/').pop() || '').toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/, '').replace(/(_\d+x\d*|_\d*x\d+|-\d+x\d+|@\dx)$/, ''); } catch (e) { return ''; } };
  function lookAlike(a, b) {
    if (!a || !b) return false; if (a === b) return true;
    const ia = img(a), ib = img(b); if (ia && ib && fileKey(ia.url) && fileKey(ia.url) === fileKey(ib.url)) return true;
    const la = label(a), lc = label(b);
    return !!(la && lc && la.products.length && la.products.length === lc.products.length && la.products.every((x) => lc.products.includes(x)) && la.view === lc.view && la.framing === lc.framing && la.subject === lc.subject);
  }
  // a product card / spotlight image: that product's best photo from its own list (tier 0-2), else null (the caller swaps the product)
  function cardImage(pid, avoid = []) {
    const list = productPhotos(pid).filter((x) => x.tier <= 2);
    const free = list.find((x) => !avoid.some((a) => lookAlike(a, x.image_id)));
    return free || null;
  }
  // pop-up corner sources: per single product (owner brand first, bestsellers first) its front, else its pack shot, else its detail
  function cornerSources(n = 4) {
    const out = [];
    const ranked = singleProducts().map((p, i) => [p, i]).sort((a, b) => (b[0].bestseller ? 1 : 0) - (a[0].bestseller ? 1 : 0) || a[1] - b[1]).map((x) => x[0]);
    // two passes: products with a different title first (two "Ridge Wallet" variants never fill both corners while another product
    // exists), then the rest
    // rebuild (Ridge): also never two variants of one product family ("Ridge Wallet - Rodeo Red" / "Ridge Wallet - Forest Green" look
    // alike in a corner) while another family exists
    const titleKey = (p) => String(p.title || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    for (const pass of [0, 1]) for (const p of ranked) {
      if (out.length >= n) break;
      if (out.some((o) => o.product_id === p.id)) continue;
      if (pass === 0 && out.some((o) => titleKey(prod.get(o.product_id) || {}) === titleKey(p) || o.family === familyOf(p.id))) continue;
      const best = productPhotos(p.id).find((x) => x.tier <= 2); // no front: that product's best own photo (the AI corner redraws it)
      if (best && !out.some((o) => lookAlike(o.image_id, best.image_id))) out.push({ image_id: best.image_id, url: best.url, product_id: p.id, rung: best.rung, tier: best.tier, family: familyOf(p.id) });
    }
    return out;
  }
  // palette sources, in weight order: site screenshots, then product fronts, then lifestyle photos
  function paletteSources() {
    const shots = linksBy((x) => x.role === 'screenshot').map((x) => ({ image_id: x.image_id, weight: 3 }));
    const fronts = cornerSources(6).map((x) => ({ image_id: x.image_id, weight: 1 }));
    const life = linksBy((x) => x.role === 'lifestyle').slice(0, 4).map((x) => ({ image_id: x.image_id, weight: 1 }));
    const seen = new Set(); return [...shots, ...fronts, ...life].filter((x) => !seen.has(x.image_id) && seen.add(x.image_id));
  }
  // review card photo: the reviewer's own photo only (never a product photo); null = the text-only card
  function reviewPhoto(rid) {
    const r = (m.reviews || []).find((x) => x.id === rid); if (!r) return null;
    const id = (r.image_ids || []).find((i) => { const lb = label(i); return !lb || (lb.subject !== 'text-graphic' && lb.subject !== 'screenshot' && lb.quality !== 'blurry'); });
    return id ? { image_id: id, url: (img(id) || {}).url } : null;
  }
  // the copy planner's product list: real facts + what the photos show, one line per product
  function plannerProducts() {
    return usableProducts().map((p) => ({ id: p.id, title: p.title, price: p.price, bundle: isBundleProduct(p.id), description: desc.get(p.description_id) || '', has_clean_front: productPhotos(p.id).some((x) => x.tier === 0), photos: productPhotos(p.id).length, bestseller: p.bestseller }));
  }
  return { familyOf, manifest: m, product: (id) => prod.get(id) || null, products: () => m.products || [], description: (pid) => { const p = prod.get(pid); return p ? desc.get(p.description_id) || '' : ''; }, image: img, label, imagesOf, productPhotos, lookAlike, isBundleProduct, isMerchProduct, ownerVendor, isSisterProduct, sisterHidden, usableProducts, singleProducts, heroLadder, cardImage, cornerSources, paletteSources, reviewPhoto, plannerProducts };
}
