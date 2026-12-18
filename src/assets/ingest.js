// Rebuild slice 1: ingest. Turns a scraped theme (+ optional screenshots) into a manifest of durable records:
//   products     { id, native_id, title, handle, url, price, type, description_id, bestseller, featured }
//   descriptions { id, product_id, text }
//   reviews      { id, product_id, name, quote, rating, image_ids }
//   images       { id, url, urls[], thumb, mime, bytes_len, has_bytes }
//   links        { image_id, owner_id, owner_kind: product|review|brand, role, position }
// An image shared by two products is linked to BOTH (no shared-stem dropping); what it shows is decided later from pixels.
// fetchBytes(url) -> { bytes: Uint8Array, mime } | null is injected (the Worker passes a KV-cached fetch; tests pass a fake).
import { ASSET_V, canonicalUrl, thumbUrl, brandKey, productId, descriptionId, reviewId, imageIdFromBytes, imageIdFromUrl } from './ids.js';

export const ROLES = ['product', 'lifestyle', 'review', 'founder', 'logo', 'screenshot'];
export const MAX_PER_PRODUCT = 12;
// total product photos sent to the vision labeller (8 a call): a full owner catalogue (Taffy: 56 products) shares this budget, so a big
// catalogue costs about as much to label as 12 products did; every product keeps at least its first 3 photos
export const IMAGE_BUDGET = 192;
export const perProductImages = (n, max = MAX_PER_PRODUCT) => Math.min(max, Math.max(3, Math.floor(IMAGE_BUDGET / Math.max(1, n))));
const asList = (v) => (Array.isArray(v) ? v : v ? [v] : []);
const urlOf = (x) => (typeof x === 'string' ? x : x && (x.url || x.src || x.image || '')) || '';

async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.max(1, Math.min(n, items.length)) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}

export async function ingestTheme(theme = {}, { site = '', fetchBytes, screenshots = [], maxPerProduct = MAX_PER_PRODUCT, concurrency = 8, now = () => new Date().toISOString() } = {}) {
  const t = theme || {};
  const brand = brandKey(site || t.url || t.name || 'brand');
  const m = { v: ASSET_V, brand, created_at: now(), products: [], descriptions: [], reviews: [], images: {}, links: [], errors: [] };
  const blobs = new Map(); // image_id -> { bytes, mime } (never serialised; the labeller reads it in the same run)
  const sources = []; // { url, bytes?, owner_id, owner_kind, role, position }

  const prods = asList(t.products);
  const per = perProductImages(prods.filter(Boolean).length, maxPerProduct);
  for (const pr of prods) {
    if (!pr) continue;
    const id = await productId(brand, pr);
    if (m.products.some((x) => x.id === id)) continue;
    const text = String(pr.description || '').trim();
    const did = text ? await descriptionId(id, text) : null;
    if (did) m.descriptions.push({ id: did, product_id: id, text });
    m.products.push({ id, native_id: pr.id != null ? String(pr.id) : null, title: String(pr.title || pr.name || ''), handle: pr.handle || null, url: pr.url || null, price: pr.price != null ? String(pr.price) : null, type: String(pr.type || pr.product_type || pr.category || ''), vendor: pr.vendor ? String(pr.vendor) : null, description_id: did, bestseller: !!pr.bestseller, featured: !!pr.featured, legacy_ref: pr.ref || null, tags: asList(pr.tags).map((x) => String(x)).slice(0, 40), options: asList(pr.options).flatMap((o) => (o && typeof o === 'object' ? asList(o.values) : [o])).map((x) => String(x && x.name ? x.name : x)).slice(0, 30) });
    const urls = []; const seen = new Set();
    for (const u of [pr.image, ...asList(pr.images)].map(urlOf)) { const c = canonicalUrl(u); if (c && !seen.has(c)) { seen.add(c); urls.push(u); } }
    urls.slice(0, per).forEach((u, k) => sources.push({ url: u, owner_id: id, owner_kind: 'product', role: 'product', position: k }));
  }
  const byTitle = new Map(m.products.map((p) => [p.title.toLowerCase(), p.id]));
  for (const r of asList(t.reviews)) {
    if (!r || !r.quote) continue;
    const id = await reviewId(brand, r);
    const pid = byTitle.get(String(r.product || '').toLowerCase()) || null;
    const rec = { id, product_id: pid, name: String(r.name || ''), quote: String(r.quote), rating: r.rating != null ? +r.rating : null, image_ids: [] };
    m.reviews.push(rec);
    [...asList(r.photos), r.photo, r.image].map(urlOf).filter(Boolean).forEach((u, k) => sources.push({ url: u, owner_id: id, owner_kind: 'review', role: 'review', position: k }));
  }
  [...asList(t.lifestyle), ...asList(t.home && t.home.images)].map(urlOf).filter(Boolean).forEach((u, k) => sources.push({ url: u, owner_id: brand, owner_kind: 'brand', role: 'lifestyle', position: k }));
  if (t.founder && urlOf(t.founder.photo)) sources.push({ url: urlOf(t.founder.photo), owner_id: brand, owner_kind: 'brand', role: 'founder', position: 0 });
  if (urlOf(t.logo)) sources.push({ url: urlOf(t.logo), owner_id: brand, owner_kind: 'brand', role: 'logo', position: 0 });
  asList(screenshots).forEach((s, k) => sources.push({ url: urlOf(s), bytes: s && s.bytes, mime: s && s.mime, owner_id: brand, owner_kind: 'brand', role: 'screenshot', position: k, page: (s && s.page) || 'home' }));

  // one fetch per distinct canonical URL; the image ID is the hash of the bytes
  const byUrl = new Map();
  for (const s of sources) { const c = canonicalUrl(s.url) || ('bytes:' + s.role + ':' + s.position); if (!byUrl.has(c)) byUrl.set(c, s); }
  const keys = [...byUrl.keys()];
  const got = await pool(keys, concurrency, async (c) => {
    const s = byUrl.get(c);
    let b = s.bytes ? { bytes: s.bytes, mime: s.mime || null } : null;
    if (!b && fetchBytes && /^(https?:|\/a\/)/.test(c)) { try { b = await fetchBytes(thumbUrl(s.url), s.url); } catch (e) { m.errors.push('fetch: ' + String(e && e.message || e).slice(0, 80)); } }
    const id = b && b.bytes && b.bytes.length ? await imageIdFromBytes(b.bytes) : await imageIdFromUrl(brand, c);
    return { c, id, b };
  });
  const idOf = new Map();
  for (const g of got) {
    idOf.set(g.c, g.id);
    const s = byUrl.get(g.c);
    const im = m.images[g.id] || (m.images[g.id] = { id: g.id, url: /^(https?:|\/a\/)/.test(g.c) ? g.c : '', urls: [], thumb: /^https?:/.test(g.c) ? thumbUrl(s.url) : /^\/a\//.test(g.c) ? g.c : '', mime: (g.b && g.b.mime) || null, bytes_len: (g.b && g.b.bytes && g.b.bytes.length) || 0, has_bytes: !!(g.b && g.b.bytes && g.b.bytes.length) });
    if (/^https?:/.test(g.c) && !im.urls.includes(g.c)) im.urls.push(g.c);
    if (g.b && g.b.bytes && !blobs.has(g.id)) blobs.set(g.id, { bytes: g.b.bytes, mime: g.b.mime || null });
  }
  const linkSeen = new Set();
  for (const s of sources) {
    const id = idOf.get(canonicalUrl(s.url) || ('bytes:' + s.role + ':' + s.position)); if (!id) continue;
    const k = id + '|' + s.owner_id + '|' + s.role; if (linkSeen.has(k)) continue; linkSeen.add(k);
    m.links.push({ image_id: id, owner_id: s.owner_id, owner_kind: s.owner_kind, role: s.role, position: s.position, ...(s.page ? { page: s.page } : {}) });
    if (s.owner_kind === 'review') { const r = m.reviews.find((x) => x.id === s.owner_id); if (r && !r.image_ids.includes(id)) r.image_ids.push(id); }
  }
  return { manifest: m, blobs };
}
