// Rebuild: the catalogue reads the ONE label store. applyAssetsToCatalogue fills the fields every existing consumer reads (photos with
// view / front / pack / scene, bundle, hero_ready, banned_images, lifestyle) from the vision labels of the asset index, so cards, corners,
// the planner and the scene kit all see the same labels. No file names, tags or a second label set: the helpers below only read those
// fields (they replace the old Haiku photo audit, image ranker and filename rules).
export const stem = (u) => String(u || '').split('?')[0].split('#')[0].replace(/(_\d+x\d*|_\d*x\d+|-\d+x\d+|@\dx)(?=\.[a-z]+$)/i, '').toLowerCase();
export const auditStem = stem;
const fileLower = (u) => { try { return decodeURIComponent(String(u || '').split('?')[0].split('/').pop() || '').toLowerCase(); } catch (e) { return ''; } };
const NOT_USABLE = new Set(['text-graphic', 'logo', 'screenshot']);
const viewOf = (lb) => (!lb ? 'unknown' : lb.view === 'none' ? 'other' : lb.view);
const isScene = (lb) => !!lb && (lb.subject === 'scene' || lb.subject === 'people' || lb.framing === 'lifestyle' || lb.framing === 'flatlay');
// score 0..10 like the old audit score: R1 fronts highest, small penalties for softness / text / people
const scoreOf = (lb) => (!lb ? 4 : Math.max(0, 10 - (lb.view === 'front' ? 0 : 3) - (lb.quality === 'blurry' ? 5 : lb.quality === 'soft' ? 1 : 0) - (lb.text_overlay ? 3 : 0) - (lb.people ? 2 : 0) - (lb.subject === 'single-product' ? 0 : 1)));

export function applyAssetsToCatalogue(cat, index) {
  const rep = { products: 0, matched: 0, sister_hidden: [], owner_vendor: index && index.ownerVendor ? index.ownerVendor() : null, photos: 0, bundles: [], no_card: [], hero_ready: 0, banned: 0, unlabelled: 0 };
  if (!cat || !index) return rep;
  const byRef = new Map(index.products().filter((p) => p.legacy_ref).map((p) => [p.legacy_ref, p]));
  const byTitle = new Map(index.products().map((p) => [String(p.title || '').trim().toLowerCase(), p]));
  cat.hero_ready = new Set(); cat.banned_images = new Set(); cat.back_images = new Set(); cat.bad_images = cat.bad_images || new Set();
  cat.photo_audit = { ok: true, source: 'vision-labels' }; delete cat.no_photo_heroes;
  cat.assets = index;
  const usedIds = new Set();
  const ban = (u) => { cat.banned_images.add(stem(u)); if (cat.bad_images.add) cat.bad_images.add(fileLower(u)); };
  for (const pr of cat.products || []) {
    rep.products++;
    const ap = byRef.get(pr.id) || byTitle.get(String(pr.title || pr.name || '').trim().toLowerCase()); if (!ap) continue;
    rep.matched++; pr.asset_id = ap.id; pr.vendor = ap.vendor || null; pr.sister = index.isSisterProduct(ap.id);
    if (index.sisterHidden(ap.id)) { rep.sister_hidden.push(pr.id); pr.sister_hidden = true; continue; } pr.bundle = index.isBundleProduct(ap.id); if (index.isMerchProduct(ap.id)) pr.merch = true;
    if (pr.bundle) rep.bundles.push(pr.id);
    // photo order = the label API's ONE ordered list for that product (front, then pack shot, then detail, then scenes); images the labels
    // assign to another product never appear here
    const list = index.productPhotos(ap.id);
    const photos = [];
    for (const x of list) {
      const id = x.image_id; const im = index.image(id); if (!im || !im.url) continue;
      const lb = index.label(id);
      if (lb && lb.view === 'back') { ban(im.url); cat.back_images.add(String(im.url).split('?')[0]); rep.banned++; continue; }
      if (!lb) rep.unlabelled++;
      const ph = { id: pr.id + '-PH' + (photos.length + 1), image_id: id, url: im.url, kind: x.kind, tier: x.tier, view: viewOf(lb), front: x.tier === 0, pack: x.tier <= 1, scene: x.tier === 3,
        audit: lb ? 'labelled' : 'unlabelled', audit_reason: !lb ? 'other' : lb.quality === 'blurry' ? 'blurry' : x.tier === 0 ? 'front' : x.tier === 1 ? 'packshot' : x.tier === 2 ? 'detail' : 'scene',
        audit_score: scoreOf(lb), product_id: pr.id, product_name: pr.name || pr.title || '', label: lb ? { subject: lb.subject, view: lb.view, framing: lb.framing, background: lb.background, quality: lb.quality, people: !!lb.people, text: !!lb.text_overlay } : null };
      if (lb && ph.scene && lb.quality !== 'blurry' && !lb.text_overlay && !lb.people && lb.products.length) { cat.hero_ready.add(stem(im.url)); rep.hero_ready++; }
      photos.push(ph); usedIds.add(id);
    }
    if (!photos.length) { pr.no_clean_photo = true; rep.no_card.push(pr.id); }
    else pr.no_clean_photo = !photos.some((x) => x.front);
    pr.photos = photos; rep.photos += photos.length;
    pr.hero_ok = !pr.merch && !pr.off_season && photos.length > 0;
  }
  // portfolio stores: sister-brand / cross-sell products (always hidden by the label API) leave the catalogue
  cat.products = (cat.products || []).filter((p) => !p.sister_hidden);
  // generic review cards (no real reviews) name only the owner's own products
  const ownNames = cat.products.map((p) => p.name || p.title || '').filter(Boolean);
  (cat.reviews || []).filter((r) => r && r.generic).forEach((r, i) => { if (!ownNames.includes(r.product)) r.product = ownNames.length ? ownNames[i % ownNames.length] : ''; });
  cat.owner_vendor = rep.owner_vendor;
  // lifestyle pool: brand lifestyle images + scenes showing a product, labelled usable
  const life = [];
  for (const [id, im] of Object.entries(index.manifest.images || {})) {
    if (usedIds.has(id) || !im.url) continue;
    const lb = index.label(id); const roles = (index.manifest.links || []).filter((l) => l.image_id === id).map((l) => l.role);
    if (roles.some((r) => r === 'logo' || r === 'screenshot' || r === 'founder' || r === 'review')) continue;
    if (lb && NOT_USABLE.has(lb.subject)) { ban(im.url); continue; }
    if (!(roles.includes('lifestyle') || isScene(lb))) continue;
    if (lb && lb.products.length && index.sisterHidden && lb.products.every((x) => index.sisterHidden(x))) continue;
    const pref = lb && lb.products.length ? (index.product(lb.products[0]) || {}).legacy_ref || null : null;
    const l = { id: 'LIFE-' + (life.length + 1), image_id: id, url: im.url, kind: 'lifestyle', order: life.length, product: pref, view: viewOf(lb), front: !!lb && lb.view === 'front', audit: lb ? 'labelled' : 'unlabelled', audit_reason: 'scene', audit_score: scoreOf(lb), hero: null };
    if (lb && lb.quality !== 'blurry' && !lb.text_overlay && !lb.people && lb.products.length) { cat.hero_ready.add(stem(im.url)); rep.hero_ready++; }
    life.push(l);
  }
  cat.lifestyle = life;
  return rep;
}

// --- read helpers over the label-filled catalogue (same names the consumers used) ---
export const isFrontView = (a) => !!a && (a.view ? a.view === 'front' : a.front === true);
export const isHeroReady = (cat, url) => !!cat && !cat.no_photo_heroes && (!cat.hero_ready || cat.hero_ready.has(stem(url)));
export const isBanned = (cat, url) => !!(cat && cat.banned_images && cat.banned_images.has(stem(url)));
export function heroCandidates(cat, max = 8) {
  if (!cat || !cat.hero_ready || !cat.hero_ready.size) return [];
  const out = []; const seen = new Set();
  const add = (x, product) => { if (!x || !x.url) return; const s2 = stem(x.url); if (!cat.hero_ready.has(s2) || seen.has(s2)) return; seen.add(s2); out.push({ id: x.id, url: x.url, focus: x.focus || null, score: x.audit_score || 0, product: product || x.product || null }); };
  for (const l of cat.lifestyle || []) add(l, l.product || null);
  for (const pr of cat.products || []) for (const ph of pr.photos || []) add(ph, pr.id);
  return out.sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, max);
}
// ---- the label API read through the catalogue: every image consumer (cards, corners, heroes, alts, QA swaps) calls these ----
const refOf = (cat, pid) => (((cat && cat.products) || []).find((p) => p.asset_id === pid) || {}).id || null;
const alike = (cat, a, b) => { if (!a || !b) return false; if (a.image_id && b.image_id && cat && cat.assets && cat.assets.lookAlike) return cat.assets.lookAlike(a.image_id, b.image_id); return stem(a.url) === stem(b.url); };
// a product card image: the first photo of the product's label-ordered list that is not a scene and does not look like a photo already
// in the same row (avoid = photos / image refs already placed). Never reads file names.
// label tier when present (0 front, 1 pack, 2 detail); photos without labels keep the packshot-first order
const rankOf = (x) => (x.tier != null ? x.tier : x.kind === 'packshot' ? 1 : 2);
export function cardPhotoOf(pr, cat = null, avoid = []) {
  const ph = ((pr && pr.photos) || []).filter((x) => x && x.url);
  const av = (avoid || []).filter(Boolean).map((a) => (typeof a === 'string' ? { url: a, image_id: imageIdOf(cat, a) } : a));
  const cards = ph.filter((x) => x.kind !== 'lifestyle' && x.kind !== 'text-image' && x.kind !== 'junk')
    .map((x, i) => [x, i]).sort((p, q) => rankOf(p[0]) - rankOf(q[0]) || p[1] - q[1]).map((p) => p[0]);
  return cards.find((x) => !av.some((a) => alike(cat, a, x))) || cards[0] || ph[0] || null;
}
export function imageIdOf(cat, url) {
  if (!url) return null; const s0 = stem(url);
  for (const p of (cat && cat.products) || []) for (const ph of p.photos || []) if (stem(ph.url) === s0) return ph.image_id || null;
  for (const l of (cat && cat.lifestyle) || []) if (stem(l.url) === s0) return l.image_id || null;
  return null;
}
// two card images that look alike (same image, same re-uploaded file, same labelled subject)
export function cardsLookAlike(cat, urlA, urlB) { return alike(cat, { url: urlA, image_id: imageIdOf(cat, urlA) }, { url: urlB, image_id: imageIdOf(cat, urlB) }); }
// pop-up corner sources (the products the corner renders redraw): label API cornerSources, mapped to the catalogue refs
export function cornerSourcesFor(cat, n = 4) {
  const idx = cat && cat.assets; if (!idx || !idx.cornerSources) return [];
  return idx.cornerSources(n).map((x) => { const ref = refOf(cat, x.product_id); const pr = ((cat && cat.products) || []).find((p) => p.id === ref); return { url: x.url, image_id: x.image_id, product: ref || x.product_id, product_name: pr ? (pr.name || pr.title || '') : '', front: x.tier === 0, pack: x.tier <= 1, detail: x.tier === 2, rung: x.rung, fam: x.family || null }; }).filter((x) => x.url);
}
// rebuild (Ridge corners): the pop-up's corner pool never offers two images of one product family (another variant or engraving of the
// same wallet looks near-identical) while another family is in the pool: the first image per family is kept, in ladder order. A brand
// with one product family keeps its extra images (other variants / views) after it, so a corner is never left empty. The page pairs
// corners by key, so the key is the family.
export function distinctCornerPool(list = []) {
  const out = []; const extra = []; const fams = new Set();
  for (const x of list || []) {
    if (!x) continue;
    const f = typeof x === 'object' ? x.fam : null;
    if (!f) { out.push(x); continue; }
    if (fams.has(f)) { extra.push(x); continue; }
    fams.add(f); out.push({ ...x, key: f });
  }
  return fams.size >= 2 ? out : [...out, ...extra.map((x) => ({ ...x, key: x.fam }))];
}
// the gift page's product box: up to 3 single (non-bundle, non-merch) products, owner brand first, each with its label card photo
export function giftProductsFor(cat, n = 3) {
  const out = []; const used = [];
  for (const pr of (cat && cat.products) || []) {
    if (!pr || pr.bundle || pr.merch || pr.sister_hidden || !pr.asset_id) continue;
    const ph = cardPhotoOf(pr, cat, used); if (!ph || ph.kind === 'lifestyle') continue;
    used.push(ph.url); out.push({ title: pr.name || pr.title || '', image: ph.url, url: pr.url || null, price: pr.price || null, cutout: false });
    if (out.length >= n) break;
  }
  return out;
}
// the corner pool before any render: the label-ordered corner sources (urls)
export function cornerPoolFromIndex(cat) {
  const c = cornerSourcesFor(cat, 30); return c.length ? [...new Set(c.map((x) => x.url))] : (cat && cat.assets ? [] : null);
}

// the W1 hero photo: a hero-ready labelled scene (lifestyle pool) replaces the planner's pick on the H-A hero
