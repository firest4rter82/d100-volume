// Rebuild slice 1 tests (offline): durable IDs, ingest, vision label store, the single label API and the never-empty hero ladder.
import { ingestTheme } from '../src/assets/ingest.js';
import { canonicalUrl, productId } from '../src/assets/ids.js';
import { labelImages, LABEL_V } from '../src/assets/vision-labels.js';
import { memoryStore, d1Store, DDL, _resetDdl } from '../src/assets/label-store.js';
import { assetIndex } from '../src/assets/label-api.js';
import { buildAssets } from '../src/assets/index.js';
import { readFileSync, readdirSync } from 'node:fs';

let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (c) console.log('ok - ' + msg); else { fails++; console.log('FAIL ' + msg); } };
const enc = new TextEncoder();
const jpeg = (tok) => { const a = enc.encode('JPEGDATA:' + tok + ':END'); const b = new Uint8Array(a.length + 2); b[0] = 0xff; b[1] = 0xd8; b.set(a, 2); return b; };
const CDN = 'https://cdn.shop.com/files/';
// the picture each URL really shows (the same tube picture is uploaded twice under two file names)
const PIX = {
  'Orange_Drumsicles.jpg': 'orange-scene', 'Orange_Drumsicle.jpg': 'orange-slice', 'ShopifyFlavors_0001_Creamsicle.jpg': 'orange-creamsicle',
  'Tube_0000_Alt_3_1506830d-e17e-48a7-9a6e-7610ed82815c.jpg': 'tube-front', 'Tube_0000_Alt_3.jpg': 'tube-front',
  'Juicy_Watermelon.jpg': 'melon-scene', 'Sour_Collection.jpg': 'sour-box', 'Gift_Box.jpg': 'gift-box', 'Gift_Box_2.jpg': 'gift-box-2',
  'labels.png': 'ingredients', 'logo.png': 'logo', 'review1.jpg': 'review-photo',
};
let fetches = 0;
const fetchBytes = async (thumb) => { fetches++; const f = new URL(thumb).pathname.split('/').pop(); const tok = PIX[f]; return tok ? { bytes: jpeg(tok), mime: 'image/jpeg' } : null; };
const theme = {
  url: 'https://www.taffy.com', name: 'Taffy',
  products: [
    { id: 701, title: 'Orange Dreamsicle', type: 'Individual', bestseller: true, description: 'Citrus and vanilla salt water taffy.', image: CDN + 'Orange_Drumsicles.jpg?v=1&width=1800', images: [CDN + 'Orange_Drumsicles.jpg?v=2', CDN + 'Orange_Drumsicle.jpg', CDN + 'ShopifyFlavors_0001_Creamsicle.jpg', CDN + 'Tube_0000_Alt_3_1506830d-e17e-48a7-9a6e-7610ed82815c.jpg', CDN + 'labels.png'] },
    { id: 712, title: 'Juicy Watermelon', type: 'Individual', description: 'Sweet watermelon taffy.', image: CDN + 'Juicy_Watermelon.jpg', images: [CDN + 'Tube_0000_Alt_3.jpg?v=9'] },
    { id: 710, title: 'Best of Licorice - Sour Collection', type: 'Gift', description: 'Three tubes of sour licorice.', image: CDN + 'Sour_Collection.jpg', tags: ['3_Tubes'] },
    { id: 703, title: 'Island Escape Gift Box', type: 'Gift Box', description: 'A box of three tropical flavours.', image: CDN + 'Gift_Box.jpg', images: [CDN + 'Gift_Box_2.jpg'] },
  ],
  reviews: [{ quote: 'So good!', name: 'Sam', product: 'Orange Dreamsicle', photo: CDN + 'review1.jpg' }, { quote: 'Great gift', name: 'Ana', product: 'Juicy Watermelon' }],
  logo: CDN + 'logo.png',
};

// 1. ids + ingest
const a = await ingestTheme(theme, { site: theme.url, fetchBytes, now: () => 'T' });
const b = await ingestTheme(theme, { site: 'taffy.com', fetchBytes, now: () => 'T' });
ok(JSON.stringify(a.manifest) === JSON.stringify(b.manifest), 'ingest is deterministic: the same theme gives the same product / image / review IDs');
ok(canonicalUrl(CDN + 'x.jpg?v=1&width=1800') === CDN + 'x.jpg', 'canonical URL drops size / version params');
ok((await productId('taffy.com', { id: 701 })) === a.manifest.products[0].id && /^prd_[0-9a-f]{16}$/.test(a.manifest.products[0].id), 'product ID comes from the store product id (durable)');
const tubeIds = [...new Set(a.manifest.links.filter((l) => l.role === 'product').map((l) => l.image_id))].filter((id) => a.manifest.links.filter((l) => l.image_id === id).length === 2);
ok(tubeIds.length === 1, 'the same tube picture under two file names is ONE image ID, linked to both products (no shared-stem drop)');
ok(Object.keys(a.manifest.images).length === 11, 'distinct pictures: 11 from 12 file names (' + Object.keys(a.manifest.images).length + ')');
ok(a.manifest.descriptions.length === 4 && a.manifest.products.every((p) => a.manifest.descriptions.some((d) => d.id === p.description_id && d.product_id === p.id)), 'every description has an ID tied to its product');
ok(a.manifest.reviews[0].image_ids.length === 1 && a.manifest.reviews[1].image_ids.length === 0, 'review photos are linked to their review');

// 2. vision labelling: pixels only, batched, cached by content hash
const VIS = {
  'orange-scene': { subject: 'scene', products: [1], view: 'none', framing: 'lifestyle', background: 'busy' },
  'orange-slice': { subject: 'single-product', products: [1], view: 'detail', framing: 'closeup', quality: 'soft' },
  'orange-creamsicle': { subject: 'single-product', products: [1], view: 'detail', framing: 'closeup' },
  'tube-front': { subject: 'single-product', products: [1, 2], view: 'back', framing: 'packshot', background: 'plain' }, // the v262 mislabel, reproduced
  'melon-scene': { subject: 'scene', products: [2], view: 'none', framing: 'lifestyle' },
  'sour-box': { subject: 'bundle', products: [3], view: 'front', framing: 'packshot' },
  'gift-box': { subject: 'bundle', products: [4], view: 'front', framing: 'packshot' },
  'gift-box-2': { subject: 'multi-product', products: [4], view: 'top', framing: 'flatlay' },
  'ingredients': { subject: 'text-graphic', products: [1], view: 'back', framing: 'graphic' },
  'logo': { subject: 'logo', products: [], view: 'none', framing: 'graphic' },
  'review-photo': { subject: 'single-product', products: [1], view: 'angle', framing: 'lifestyle', people: true },
};
let calls = 0; const bodies = [];
const fakeFetch = (vis, { fail = false } = {}) => async (_u, init) => {
  calls++; const body = JSON.parse(init.body); bodies.push(init.body);
  if (fail) return new Response(JSON.stringify({ error: { message: 'boom' } }), { status: 500 });
  const parts = body.messages[1].content; const images = []; let k = 0;
  for (const p of parts) if (p.type === 'image_url') { k++; const s = atob(p.image_url.url.split(',')[1]); const tok = s.slice(s.indexOf(':') + 1, s.lastIndexOf(':END')); images.push({ i: k, ...vis[tok], confidence: 0.9 }); }
  return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ images }) }, finish_reason: 'stop' }], usage: { prompt_tokens: 1000, completion_tokens: 200 } }), { status: 200 });
};
const env = { OPENROUTER_API_KEY: 'test' };
const store = memoryStore();
const lab = await labelImages(env, a.manifest, a.blobs, store, { fetchImpl: fakeFetch(VIS), batch: 8 });
ok(lab.labels.size === 10 && calls === 2, 'one batched pass: 10 pictures labelled (the logo is never sent: its role is known) in 2 calls (' + calls + ')');
ok(bodies.every((x) => !/Tube_0000|\.jpg|\.png|cdn\.shop|3_Tubes|Gift Box"/.test(x.replace(/data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+/g, ''))), 'the labeller never sends a file name, URL or tag (pixels + product titles/descriptions only)');
ok(bodies.every((x) => JSON.parse(x).model === 'anthropic/claude-haiku-5.5'), 'labels come from Haiku only');
const lab2 = await labelImages(env, a.manifest, a.blobs, store, { fetchImpl: fakeFetch(VIS) });
ok(calls === 2 && lab2.cached === 10 && lab2.calls === 0, 'a rerun reads every label from the store (cached by image hash, $0)');
const tubeLabel = lab.labels.get(tubeIds[0]);
ok(tubeLabel.products.length === 2, 'a label ties the picture to the products it shows (both flavours share the tube)');

// 3. the single label API + the never-empty ladder (the exact v262 Taffy failure: tube mislabelled back, creamsicle a detail, sour box a bundle)
const ix = assetIndex(a.manifest, lab.labels);
const [orange, melon, sour, island] = a.manifest.products.map((p) => p.id);
ok(ix.isBundleProduct(sour) && ix.isBundleProduct(island) && !ix.isBundleProduct(orange) && !ix.isBundleProduct(melon), 'bundles come from vision labels + product type (no tag / title regex on images)');
const L1 = ix.heroLadder({ productId: orange });
ok(L1.length >= 3 && L1[0].image_id && L1[0].rung === 'R2' && L1[0].product_id === orange, 'Orange hero ladder still reaches a real Orange photo first (' + L1[0].rung + ', ' + L1[0].why.join('/') + ')');
ok(!L1.some((x) => x.image_id && ix.label(x.image_id) && (ix.label(x.image_id).subject === 'bundle' || ix.label(x.image_id).subject === 'text-graphic')), 'a non-bundle email never gets a bundle or text-panel source');
ok(L1[L1.length - 1].rung === 'R7' && /Orange Dreamsicle/.test(L1[L1.length - 1].prompt), 'the ladder always ends with a prompt-only Muse source');
const LB = ix.heroLadder({ productId: island, bundleOk: true });
ok(LB[0].product_id === island && LB[0].image_id, 'a bundle email may use the bundle photo');
// every label failed: still candidates
calls = 0; const s2 = memoryStore();
const bad = await labelImages(env, a.manifest, a.blobs, s2, { fetchImpl: fakeFetch(VIS, { fail: true }) });
const ix2 = assetIndex(a.manifest, bad.labels);
const L2 = ix2.heroLadder({ productId: orange });
ok(bad.labels.size === 0 && bad.failed.length === 10 && L2[0].image_id && L2[0].why.includes('unlabelled'), 'when the vision pass fails, images stay unlabelled (not banned) and the ladder still has real photos');
// no images at all
const ix3 = assetIndex({ brand: 'x', products: [{ id: 'prd_1', title: 'Mug', description_id: null }], images: {}, links: [] }, new Map());
const L3 = ix3.heroLadder({});
ok(L3.length === 1 && L3[0].rung === 'R7' && L3[0].prompt === 'Mug', 'a brand with no usable image still gets a Muse source (prompt-only)');
// fuzz: random labels never produce an empty ladder
let empty = 0; const subs = ['single-product', 'multi-product', 'bundle', 'scene', 'people', 'text-graphic', 'logo', 'screenshot', 'other'], views = ['front', 'back', 'side', 'detail', 'none'];
for (let r = 0; r < 300; r++) { const lm = new Map(); for (const id of Object.keys(a.manifest.images)) if (Math.random() < 0.8) lm.set(id, { subject: subs[r * 7 % 9 + 0 === 99 ? 0 : Math.floor(Math.random() * 9)], products: [], view: views[Math.floor(Math.random() * 5)], quality: 'sharp', background: 'busy' }); const lx = assetIndex(a.manifest, lm); for (const p of a.manifest.products) if (!lx.heroLadder({ productId: p.id, bundleOk: Math.random() < 0.5 }).length) empty++; }
ok(empty === 0, 'fuzz: 1,200 random label sets, never an empty hero ladder');
ok(ix.cornerSources().length === 2 && ix.cornerSources().every((c) => !ix.isBundleProduct(c.product_id) && c.image_id), 'pop-up corners: one real source per single product even with no clean front, never a bundle');
ok(ix.cardImage(orange) && ix.cardImage(orange).product_id === orange, 'a product card image belongs to that product');
ok(ix.reviewPhoto(a.manifest.reviews[0].id) && ix.reviewPhoto(a.manifest.reviews[1].id) === null, "review cards: the reviewer's own photo, else null (text-only card)");
ok(ix.plannerProducts().find((p) => p.id === sour).bundle === true && ix.plannerProducts().every((p) => typeof p.description === 'string'), 'the copy planner reads the same labels (bundle flags, descriptions)');

// 4. D1 store (fake D1)
{ _resetDdl(); const ran = []; const rows = new Map();
  const db = { prepare: (sql) => ({ sql, args: [], bind(...x) { this.args = x; return this; }, async all() { ran.push(this.sql); const v = this.args[0]; return { results: this.args.slice(1).filter((id) => rows.has(id + '|' + v)).map((id) => ({ image_id: id, label: rows.get(id + '|' + v) })) }; }, async first() { ran.push(this.sql); return null; }, async run() { ran.push(this.sql); } }),
    async batch(st) { for (const s of st) { ran.push(s.sql); if (/INTO asset_labels/.test(s.sql)) rows.set(s.args[0] + '|' + s.args[1], s.args[2]); } } };
  const ds = d1Store({ DB: db }, { now: () => 'T' });
  await ds.putLabels([...lab.labels.values()]); const back = await ds.getLabels([...lab.labels.keys()], LABEL_V);
  ok(DDL.every((d) => ran.includes(d)) && back.size === 10 && back.get(tubeIds[0]).view === 'back', 'D1 store: tables created lazily, labels round-trip by image ID');
  await ds.putManifest('pj1', a.manifest);
  ok(ran.filter((s) => /INTO asset_links/.test(s)).length === a.manifest.links.length, 'D1 store: every image-product link is written'); }

// 5. buildAssets end to end
{ calls = 0; const st = memoryStore(); const r1 = await buildAssets(env, { pid: 'g1', theme, site: theme.url, fetchBytes, store: st, fetchImpl: fakeFetch(VIS) });
  const r2 = await buildAssets(env, { pid: 'g1', theme, site: theme.url, fetchBytes, store: st, fetchImpl: fakeFetch(VIS) });
  ok(r1.report.calls === 2 && r2.report.calls === 0 && r2.report.cached === 10 && (await st.getManifest('g1')).products.length === 4, 'buildAssets: manifest saved, labels reused on the next run (' + JSON.stringify({ c1: r1.report.calls, c2: r2.report.calls }) + ')'); }

// 6. guard: the new modules never read file names / tags to decide content
{ const dir = process.cwd() + '/src/assets/'; const code = readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => readFileSync(dir + f, 'utf8')).join('\n');
  ok(!/photoKind|photoView|photoStem|classifyAsset|BUNDLE_TITLE|MULTI_TAG/.test(code), 'src/assets uses no filename heuristics');
  // Dec 15 9:56 PM: bundle detection combines vision labels with product type and pack-count signals in product DATA (title, type, tags, options); image file names / URLs are still never read
  const la = readFileSync(process.cwd() + '/src/assets/label-api.js', 'utf8');
  ok(!/\.(url|urls|thumb|handle)\b[^;]{0,40}(BUNDLE|bundle)|filename/i.test(la.replace(/\/\/.*$/gm, '')), 'bundle detection never reads image file names or URLs');
  ok(!/sonnet|gemini|flash-lite/i.test(code.replace(/never Sonnet, Gemini/g, '')), 'src/assets calls no model other than Haiku'); }

// 7. rebuild wiring: shadow mode + the catalogue reads the single label store (cards, corners, planner)
{ const { applyAssetsToCatalogue, cornerSourcesFor, heroCandidates, isBanned, cornerPoolFromIndex } = await import('../src/assets/catalogue-adapter.js');
  const { shadowSummary } = await import('../src/assets/run.js');
  /* rebuild slice 6: the ASSETS_V2 off|shadow|on flag lived in 411f2e3..509da24; the label pipeline is now always on */
  const man = structuredClone(a.manifest); man.products.forEach((p, i) => { p.legacy_ref = 'PRD-0' + (i + 1); });
  const ix2 = assetIndex(man, lab.labels);
  const cat = { products: man.products.map((p, i) => ({ id: 'PRD-0' + (i + 1), name: p.title, title: p.title, bestseller: !!p.bestseller, photos: [{ id: 'old', url: 'https://cdn.shop.com/files/old.jpg', kind: 'packshot', view: 'front' }] })), lifestyle: [{ id: 'LIFE-1', url: 'https://old/x.jpg' }] };
  const rep = applyAssetsToCatalogue(cat, ix2);
  ok(rep.matched === 4 && cat.products.every((p) => p.photos.every((ph) => ph.image_id && ph.id !== 'old')), 'catalogue photos come only from the label index (old filename-picked photos replaced)');
  ok(cat.products[2].bundle === true && cat.products[3].bundle === true && !cat.products[0].bundle && !cat.products[1].bundle, 'catalogue bundle flags = vision labels + product type');
  const ing = Object.values(man.images).find((im) => /labels\.png/.test(im.url));
  ok(ing && isBanned(cat, ing.url) && !cat.products.some((p) => p.photos.some((ph) => ph.url === ing.url)), 'a text-panel picture (vision label) never reaches a card');
  const fr = cornerSourcesFor(cat, 10);
  ok(fr.every((f) => f.product !== 'PRD-03' && f.product !== 'PRD-04'), 'card / corner fronts never come from a bundle');
  const cp = cornerPoolFromIndex(cat);
  ok(Array.isArray(cp) && cp.length >= 2 && !cp.some((u) => /Gift_Box|Sour_Collection/.test(u)), 'pop-up corners come from the label index, one per single product, no bundles (' + cp.length + ')');
  ok(cat.lifestyle.every((l) => l.image_id) && heroCandidates(cat).length >= 1, 'lifestyle pool + hero-ready scenes come from the labels');
  const sh = shadowSummary({ index: ix2, report: { cost: 0.004 }, palette: { from: 'pixels', dominant: '#817DB7', cta: '#E0457B', ground: '#FAF4E8', ink: '#35334B', sources: { promo_band_masked: true } }, ms: 10, screenshots: 1 }, { cat, theme: { colors: { primary: '#000000' } }, oldCorners: ['a', 'b'] });
  ok(sh.ok && sh.hero_head.length && sh.hero_head[0].rung && sh.hero_image_rungs >= 1 && sh.palette.new.dominant === '#817DB7' && sh.cost === 0.004, 'shadow summary: hero head, corners, palette diff and cost (no output fields)');
  const routeSrc = readFileSync(process.cwd() + '/src/design/library/route.js', 'utf8');
  ok(/let v2 = await runAssets\(env, p/.test(routeSrc) && /unlabelledAssets\(p\)/.test(routeSrc) && /applyAssetsToCatalogue\(cat, v2\.index\)/.test(routeSrc) && !/assetsShadowP|useV2/.test(routeSrc), 'route: the label pipeline always feeds the catalogue / palette / corners; a failed labelling run falls back to unlabelled photos (never empty)');
}

console.log(n - fails + '/' + n + ' passed');
if (fails) process.exit(1);
