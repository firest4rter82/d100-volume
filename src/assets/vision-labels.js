// Rebuild slice 1: vision labels, the ONE source of truth for what an image shows. Read from the pixels only: Haiku is sent the
// thumbnail bytes and the brand's product list (title + description), never a file name, URL, tag or alt text. One batched pass
// per image set (8 images a call, 4 calls in flight), cached by image ID (= content hash) in the label store, so a rerun or a
// later step never pays twice. A failed / missing label leaves the image UNLABELLED (usable on the lower ladder rungs), never banned.
import { strictCall, HAIKU_MODEL } from '../design/library/haiku.js';

export const LABEL_V = 1;
export const LABEL_BATCH = 8;
export const SUBJECTS = ['single-product', 'multi-product', 'bundle', 'scene', 'people', 'text-graphic', 'logo', 'screenshot', 'other'];
export const VIEWS = ['front', 'back', 'side', 'angle', 'top', 'open', 'detail', 'none'];
export const FRAMINGS = ['packshot', 'lifestyle', 'closeup', 'flatlay', 'screenshot', 'graphic'];
export const BACKGROUNDS = ['plain', 'surface', 'busy'];
export const QUALITIES = ['sharp', 'soft', 'blurry'];

export const LABEL_SYSTEM = 'You label a brand\'s scraped images from what you SEE in each picture (facts, no taste). You are given the brand\'s product list (P-numbers with title and description) and numbered images. For EACH image return: "i" (image number), "subject": single-product (one product, possibly several units of the same product) | multi-product (two or more different products) | bundle (a gift box / set / packaged assortment) | scene (a setting with no clear product) | people | text-graphic (an infographic, nutrition / ingredient / facts panel, banner, collage or mostly text) | logo | screenshot | other; "products": the P-numbers of the catalogue products you can see (match the packaging, label and product itself against the titles and descriptions; [] when unsure); "view": front | back | side | angle | top | open | detail | none (front = the main face of the pack / product a shopper sees on the shelf; back = the rear panel with ingredients, nutrition or barcode); "framing": packshot | lifestyle | closeup | flatlay | screenshot | graphic; "background": plain (one even colour) | surface (a calm table / counter / backdrop) | busy; "quality": sharp | soft | blurry; "text_overlay": true only for marketing text ADDED on top of the photo (print on the packaging does not count); "people": true when a person, face or hand is visible; "pack_visible": true when the product\'s packaging is visible; "confidence": 0-1. Reply {"images":[{...}]}.';

const pick = (v, list, d) => (list.includes(v) ? v : d);
export function normaliseLabel(x, prodIds) {
  const products = (Array.isArray(x.products) ? x.products : []).map((p) => prodIds[(parseInt(String(p).replace(/^P/i, ''), 10) || 0) - 1]).filter(Boolean);
  return {
    subject: pick(x.subject, SUBJECTS, 'other'), products: [...new Set(products)], view: pick(x.view, VIEWS, 'none'), framing: pick(x.framing, FRAMINGS, 'packshot'),
    background: pick(x.background, BACKGROUNDS, 'busy'), quality: pick(x.quality, QUALITIES, 'sharp'), text_overlay: x.text_overlay === true, people: x.people === true,
    pack_visible: x.pack_visible === true, confidence: Math.max(0, Math.min(1, +x.confidence || 0.5)),
  };
}
export function validateLabels(j, idx) {
  if (!j || !Array.isArray(j.images)) return 'no images array';
  const got = new Set(j.images.filter((x) => x && idx.includes(+x.i) && SUBJECTS.includes(x.subject)).map((x) => +x.i));
  return got.size >= Math.ceil(idx.length * 0.8) ? true : 'covered ' + got.size + '/' + idx.length;
}
function b64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); }
function sniff(u8) {
  if (u8[0] === 0xff && u8[1] === 0xd8) return 'image/jpeg';
  if (u8[0] === 0x89 && u8[1] === 0x50) return 'image/png';
  if (u8[0] === 0x52 && u8[1] === 0x49 && u8[8] === 0x57) return 'image/webp';
  if (u8[0] === 0x47 && u8[1] === 0x49) return 'image/gif';
  return null;
}
// the product list sent with every batch: titles and descriptions only (no URLs, no tags)
export function productBrief(manifest) {
  const desc = new Map((manifest.descriptions || []).map((d) => [d.id, d.text]));
  return (manifest.products || []).map((p, k) => 'P' + (k + 1) + ': ' + p.title + (desc.get(p.description_id) ? ' - ' + String(desc.get(p.description_id)).replace(/\s+/g, ' ').slice(0, 140) : ''));
}

// labels every image of the manifest that has bytes and no cached label. store: label-store API. Returns { labels: Map, cost, calls, cached, failed }
export async function labelImages(env, manifest, blobs, store, { fetchImpl = null, batch = LABEL_BATCH, inFlight = 4, pid = null } = {}) {
  const ids = Object.keys(manifest.images || {});
  const cachedMap = await store.getLabels(ids, LABEL_V);
  // only raster pictures the vision model accepts (an SVG logo or an oversized full-page screenshot fails the whole batch); the role of a
  // logo / site screenshot is already known from where it was scraped, so those are never sent
  const roleOnly = new Set((manifest.links || []).filter((l) => l.role === 'logo' || l.role === 'screenshot').map((l) => l.image_id));
  const sendable = (id) => { const b = blobs.get(id); return !!b && !!sniff(b.bytes) && b.bytes.length <= 3.5e6 && !roleOnly.has(id); };
  const todo = ids.filter((id) => !cachedMap.has(id) && sendable(id));
  const prodIds = (manifest.products || []).map((p) => p.id);
  const brief = productBrief(manifest).join('\n');
  const groups = []; for (let i = 0; i < todo.length; i += batch) groups.push(todo.slice(i, i + batch));
  const res = { labels: new Map(cachedMap), cost: 0, calls: 0, cached: cachedMap.size, failed: [], errors: [] };
  const rows = [];
  let gi = 0;
  await Promise.all(Array.from({ length: Math.min(inFlight, groups.length) }, async () => {
    while (gi < groups.length) {
      const g = groups[gi++];
      const content = [{ type: 'text', text: 'Products:\n' + brief + '\n\nImages:' }]; const idx = [];
      g.forEach((id, k) => { const b = blobs.get(id); const mime = sniff(b.bytes) || b.mime || 'image/jpeg'; idx.push(k + 1); content.push({ type: 'text', text: 'Image ' + (k + 1) + ':' }, { type: 'image_url', image_url: { url: 'data:' + mime + ';base64,' + b64(b.bytes) } }); });
      const v = await strictCall(env, { system: LABEL_SYSTEM, content, maxTokens: 12000, timeoutMs: 60000, label: 'asset-labels', validate: (j) => validateLabels(j, idx), fetchImpl });
      res.calls++; res.cost += v.cost || 0; if (v.error) res.errors.push(v.error);
      const byI = new Map(((v.json && v.json.images) || []).filter((x) => x && idx.includes(+x.i)).map((x) => [+x.i, x]));
      g.forEach((id, k) => {
        const x = byI.get(k + 1);
        if (!x || !SUBJECTS.includes(x.subject)) { res.failed.push(id); return; }
        const label = { image_id: id, v: LABEL_V, model: HAIKU_MODEL, ...normaliseLabel(x, prodIds) };
        res.labels.set(id, label); rows.push(label);
      });
    }
  }));
  if (rows.length) await store.putLabels(rows);
  if (pid && store.addOwners) await store.addOwners(pid, ids.filter((id) => res.labels.has(id)));
  res.cost = +res.cost.toFixed(6);
  return res;
}
