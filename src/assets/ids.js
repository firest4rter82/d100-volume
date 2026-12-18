// Rebuild slice 1 (the owner 8:01 PM, Dec 15 2026): durable IDs for every scraped product, description, review and image.
// An image ID is the SHA-256 of the image's own bytes (the fixed-width thumbnail every step fetches), so the same picture
// uploaded under two file names or two products is ONE image. A product ID comes from the store's own product id (or handle /
// url), scoped by the brand host, so it survives every rescrape. Nothing here reads a file name to decide what an image shows.
export const ASSET_V = 1;
export const THUMB_W = 384;
const enc = new TextEncoder();

export async function sha256Hex(data) {
  const buf = typeof data === 'string' ? enc.encode(data) : data instanceof Uint8Array ? data : new Uint8Array(data);
  const h = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// size / cache-buster query params removed so one image has one URL; the path is kept as is
const SIZE_PARAMS = ['width', 'height', 'w', 'h', 'v', 'crop', 'format', 'quality', 'q', 'fit', 'auto', 'dpr'];
export function canonicalUrl(u) {
  const s = String(u || '').trim();
  if (!s) return '';
  try {
    const x = new URL(s.startsWith('//') ? 'https:' + s : s);
    x.hash = ''; x.protocol = 'https:';
    for (const k of SIZE_PARAMS) x.searchParams.delete(k);
    return x.toString().replace(/\?$/, '');
  } catch (e) { return s; }
}
// the thumbnail every step fetches (hashing, labelling); CDNs that ignore the param simply return the full image
export function thumbUrl(u, w = THUMB_W) {
  const c = canonicalUrl(u);
  if (!/^https:/.test(c)) return c;
  return c + (c.includes('?') ? '&' : '?') + 'width=' + w;
}
export function brandKey(site) {
  const s = String(site || '').trim().toLowerCase();
  try { return new URL(/^https?:/.test(s) ? s : 'https://' + s).hostname.replace(/^www\./, ''); } catch (e) { return s.replace(/^www\./, ''); }
}
const norm = (t) => String(t || '').replace(/\s+/g, ' ').trim().toLowerCase();

export async function productId(brand, pr) {
  const nat = (pr && (pr.id || pr.handle || pr.url || pr.title)) || '';
  return 'prd_' + (await sha256Hex(brand + '|product|' + String(nat))).slice(0, 16);
}
export async function descriptionId(pid, text) { return 'dsc_' + (await sha256Hex(pid + '|' + norm(text))).slice(0, 16); }
export async function reviewId(brand, r) { return 'rev_' + (await sha256Hex(brand + '|review|' + norm(r && r.name) + '|' + norm(r && r.quote))).slice(0, 16); }
export async function imageIdFromBytes(bytes) { return 'img_' + (await sha256Hex(bytes)).slice(0, 24); }
// an image whose bytes could not be fetched still gets a stable ID (from its canonical URL); it is marked bytes:false and is
// never labelled, so it can only ever reach the last, unlabelled rungs of a ladder
export async function imageIdFromUrl(brand, url) { return 'imu_' + (await sha256Hex(brand + '|url|' + canonicalUrl(url))).slice(0, 24); }
