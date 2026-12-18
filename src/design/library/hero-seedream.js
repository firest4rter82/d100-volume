// t57 v251 (the owner t561u): Seedream 5.0 Flash hero TEST, run through the Worker. Admin-only (libraryRoute auth). Writes ONLY KV keys under "test:".
//   POST /api/design/library/seedream-test   { prospect_id }   -> NDJSON: heartbeats, then one { result } line
//   GET  /api/design/library/seedream-test/<prospect_id>.png   -> the stored test image
// Flow: read the gift's stored brand data (D1) -> Haiku picks the best FRONT-of-pack product photo from the stored product photos
// -> the Browser builds a layout-guide canvas (real pack small, low, on white) -> Seedream 5.0 Flash turns the guide into a natural
// product-only scene -> Haiku checks it (front of pack, product fully below the CTA, no invented / garbled text, pack fidelity)
// -> at most ONE regeneration. Models: Seedream + Haiku only. No fallback model of any kind: a failed check means "do not ship".
import { callKitImage, b64ToBytes } from './image-kit.js';
import { buildCatalogue } from './catalogue.js';
import { isBackUrl, isMerch, isBundle, catalogueMedianPrice, cleanFronts } from './photo-rules.js';
import { kvImage } from './review.js';
import { visionJson } from '../../vision.js';
import { thumbUrl } from '../../assets/rank-view.js';
import { withBrowser } from '../../browser.js';
import { getProspect } from '../../db.js';
import { sceneFor } from './scene-map.js';

export const SEEDREAM_MODEL = 'bytedance-seed/seedream-5-0-flash';
export const HAIKU_MODEL = 'anthropic/claude-haiku-5.5';
export const TEST_PREFIX = 'test:seedream:';
export const GUIDE = { w: 786, h: 1176, wFrac: 0.5, maxHFrac: 0.3, bottomFrac: 0.94 }; // pack top lands ~64% down: below the hero CTA (about 58% of the image)
export const MIN_TOP = 560; // product box top, 0-1000 of the image height: the hero CTA ends about 58% down
export const MAX_REGEN = 1;

// media type from the bytes (the image API can label a JPEG as PNG, and Haiku rejects a mismatched type)
export function sniffMime(u8) {
  if (!u8 || u8.length < 12) return null;
  if (u8[0] === 0xff && u8[1] === 0xd8) return 'image/jpeg';
  if (u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4e && u8[3] === 0x47) return 'image/png';
  if (u8[0] === 0x52 && u8[1] === 0x49 && u8[2] === 0x46 && u8[3] === 0x46 && u8[8] === 0x57 && u8[9] === 0x45) return 'image/webp';
  return null;
}
const sniffB64 = (b64) => { try { return sniffMime(b64ToBytes(String(b64).slice(0, 64))); } catch (e) { return null; } };

// the guide canvas, built in the Browser (same mechanism as hero-ai.js compose): crop the pack to its content, scale, drop it low on white
export const GUIDE_JS = `async (src, W, H, wFrac, maxHFrac, bottomFrac) => {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('product photo did not load')); i.src = src; });
  const w0 = img.naturalWidth, h0 = img.naturalHeight; const c0 = document.createElement('canvas'); c0.width = w0; c0.height = h0;
  const x0 = c0.getContext('2d', { willReadFrequently: true }); x0.fillStyle = '#fff'; x0.fillRect(0, 0, w0, h0); x0.drawImage(img, 0, 0);
  const d = x0.getImageData(0, 0, w0, h0).data; let minx = w0, miny = h0, maxx = -1, maxy = -1;
  for (let y = 0; y < h0; y += 2) for (let x = 0; x < w0; x += 2) { const i = (y * w0 + x) * 4; if (d[i] < 238 || d[i + 1] < 238 || d[i + 2] < 238) { if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; } }
  if (maxx < 0) throw new Error('no product pixels found');
  const cw = maxx - minx + 1, ch = maxy - miny + 1; let w = Math.round(W * wFrac), h = Math.round(ch * w / cw);
  if (h > H * maxHFrac) { h = Math.round(H * maxHFrac); w = Math.round(cw * h / ch); }
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high';
  const dx = Math.round((W - w) / 2), dy = Math.round(H * bottomFrac - h); g.drawImage(c0, minx, miny, cw, ch, dx, dy, w, h);
  return { jpeg: c.toDataURL('image/jpeg', 0.92), box: [dx, dy, w, h], top_pct: Math.round(dy / H * 100) };
}`;

// ---- pick the best front-of-pack product photo from the gift's stored product photos (one Haiku call) ----
export function candidatePhotos(cat, { maxProducts = 6, perProduct = 2 } = {}) {
  const med = catalogueMedianPrice(cat); const out = [];
  for (const pr of (cat && cat.products) || []) {
    if (isMerch(pr) || pr.bundle === true || isBundle(pr)) continue; // v261: one bundle definition (audit verdict + catalogue signals)
    const ph = cleanFronts(pr).filter((x) => x && x.url && !isBackUrl(x.url, cat)).slice(0, perProduct);
    for (const x of ph) out.push({ url: x.url, product: pr.title || pr.name || '', type: pr.type || pr.category || '', id: pr.id });
    if (new Set(out.map((o) => o.id)).size >= maxProducts) break;
  }
  return out.slice(0, 10);
}
const PICK_SYSTEM = 'You choose the product photo for an email hero. Each numbered image is a candidate photo of one of the brand\'s products. Pick the ONE best: a single clean front-facing item (the front of the pack, bottle, box or tube with its main label readable), on a plain or transparent background, whole product in frame. Reject: backs, side views, nutrition or ingredient panels, barcodes, infographics, lifestyle scenes, hands or people, merch or apparel, bundles, gift boxes, sets and multi-product collages (use one only if nothing else exists). Reply JSON only: {"pick": <number or null>, "front_of_pack": bool, "single_item": bool, "category": "short plain product category, e.g. overnight oats, coffee beans, jerky, serum", "why": "short"}.';
export async function pickFrontPack(env, cands, origin) {
  const content = [{ type: 'text', text: 'Candidates, numbered 0 to ' + (cands.length - 1) + ':' }]; const loaded = [];
  for (let i = 0; i < cands.length; i++) {
    const im = await kvImage(env, thumbUrl(cands[i].url, 600), origin).catch(() => null); if (!im) continue;
    const mime = sniffB64(im.b64) || im.mime; loaded.push(i);
    content.push({ type: 'text', text: 'Image ' + i + ' (' + String(cands[i].product).slice(0, 50) + '):' }, { type: 'image_url', image_url: { url: 'data:' + mime + ';base64,' + im.b64 } });
  }
  if (!loaded.length) return { error: 'no candidate photo loaded', cost: 0 };
  const v = await visionJson(env, { system: PICK_SYSTEM, content, maxTokens: 800, timeoutMs: 45000, models: [HAIKU_MODEL], label: 'seedream-test-pick' });
  const j = v.json || {}; const n = Number(j.pick);
  if (!v.json) return { error: v.error || 'Haiku gave no usable reply', cost: v.cost || 0, ms: v.ms };
  if (!Number.isInteger(n) || !loaded.includes(n) || j.front_of_pack === false) return { error: 'Haiku found no clean front-of-pack photo', cost: v.cost || 0, ms: v.ms, why: j.why || null };
  return { pick: cands[n], category: String(j.category || '').slice(0, 60), single_item: j.single_item !== false, why: j.why || null, cost: v.cost || 0, ms: v.ms };
}

// ---- the check (Haiku): code decides the verdict from the answers ----
export const CHECK_SYSTEM = 'You are the strict image QA for an email hero. Image A is a layout guide: the REAL product on white (reference for packaging, colours and printed label). Image B is an AI-made photo that must show that same product in a natural scene. Reply JSON only: {"front_of_pack": bool (the main label faces the camera), "same_product": bool, "label_changed": bool (any printed text, logo or colour on the pack differs from A or is garbled), "added_or_garbled_text": bool (ANY words, letters, numbers, slogans, signs, captions or banners that are not the product\'s own printed label, or garbled letters anywhere), "text_seen": ["the added or garbled words, if any"], "people": bool (any person, hand, face or body part), "product_fully_visible": bool (no pack cut by any edge or hidden), "scene_natural": bool (the product sits somewhere a customer would really use or keep it, nothing absurd), "flat_band_or_collage": bool (a flat colour band, border or joined panels instead of one continuous photo), "product_box": [ymin, xmin, ymax, xmax] (0-1000 coordinates of the whole group of product packs in B), "issues": ["short strings"]}.';
export function verdictOf(j, { minTop = MIN_TOP } = {}) {
  if (!j || typeof j !== 'object') return { pass: false, reasons: ['check reply unreadable (counts as a fail)'] };
  const r = []; const box = Array.isArray(j.product_box) && j.product_box.length === 4 ? j.product_box.map(Number) : null;
  if (j.front_of_pack !== true) r.push('front of pack not confirmed');
  if (j.same_product !== true) r.push('not the same product');
  if (j.label_changed !== false) r.push('pack label changed or garbled');
  if (j.added_or_garbled_text !== false) r.push('invented or garbled text in the image' + (Array.isArray(j.text_seen) && j.text_seen.length ? ' (' + j.text_seen.slice(0, 3).join(' / ').slice(0, 80) + ')' : ''));
  if (j.people !== false) r.push('a person or hand is in the image');
  if (j.product_fully_visible !== true) r.push('product cut off or hidden');
  if (j.scene_natural !== true) r.push('scene is not natural for the product');
  if (j.flat_band_or_collage !== false) r.push('flat band or collage');
  if (!box || box.some((v) => !Number.isFinite(v))) r.push('product position not measured');
  else {
    if (box[0] < minTop) r.push('product starts too high (' + Math.round(box[0] / 10) + '% down; must be ' + Math.round(minTop / 10) + '% or lower, below the CTA)');
    if (box[2] > 985 || box[1] < 25 || box[3] > 975) r.push('product too close to the frame edge');
  }
  return { pass: r.length === 0, reasons: r, box };
}

export function scenePrompt({ scene, palette = '', feedback = '' }) {
  return 'This reference image is a LAYOUT GUIDE: the real product on a plain white canvas. Turn it into ONE real photograph. Keep the product EXACTLY as it is (same packaging, colours and printed label, same size, same position in the lower part of the frame, front of pack facing the camera): do not move, enlarge, crop, redraw or restyle it. Replace ALL the white background with this scene: ' + scene.scene + ' ' +
    'Background behind and above: ' + scene.bg + '. The UPPER 55% of the frame is only soft, empty, out-of-focus background with nothing in it (no objects, no plants, no shelves, no text), because a headline and a button are placed over it. The scene continues all the way to the bottom edge; the whole image is one continuous photograph with no flat band, border or panel. ' +
    'NO people, no hands, no faces anywhere. The image contains NO text of any kind: no headline, no slogan, no caption, no sign, no banner, no logo drawn as text; the only letters are the ones already printed on the product label. ' +
    'Natural light, shallow depth of field, rich colour, real depth, sharp realistic photograph.' + (palette ? ' Colours that echo the brand: ' + palette + '.' : '') + (feedback ? ' IMPORTANT, the last attempt failed because: ' + feedback + ' Fix exactly that.' : '');
}

async function haikuCheck(env, guideJpeg, imgB64) {
  const mimeB = sniffB64(imgB64) || 'image/jpeg';
  const content = [{ type: 'text', text: 'A is the real product on white (layout guide). B is the AI photo to check.' }, { type: 'image_url', image_url: { url: guideJpeg } }, { type: 'image_url', image_url: { url: 'data:' + mimeB + ';base64,' + imgB64 } }];
  const v = await visionJson(env, { system: CHECK_SYSTEM, content, maxTokens: 1500, timeoutMs: 60000, models: [HAIKU_MODEL], label: 'seedream-test-check' });
  return { json: v.json, cost: v.cost || 0, ms: v.ms || 0, error: v.error || null };
}

export async function seedreamTest(env, prospectId, origin, beat = () => { }) {
  const t0 = Date.now(); const res = { prospect_id: prospectId, ok: false, ship: false, models: [SEEDREAM_MODEL, HAIKU_MODEL], attempts: [], cost: 0, steps: {} };
  const bill = (c) => { res.cost = +(res.cost + (c || 0)).toFixed(5); };
  if (!env.OPENROUTER_API_KEY) return { ...res, error: 'no OpenRouter key' };
  const p = await getProspect(env, prospectId);
  if (!p) return { ...res, error: 'prospect not found' };
  res.brand = p.brand_name || null; res.website = p.website_url || null;
  const cat = buildCatalogue(p, {});
  const cands = candidatePhotos(cat);
  if (!cands.length) return { ...res, error: 'no usable product photo (front-only, non-merch, non-bundle) in the stored catalogue' };
  beat('picking the front-of-pack photo');
  const pick = await pickFrontPack(env, cands, origin); bill(pick.cost); res.steps.pick_ms = pick.ms || null;
  if (pick.error) return { ...res, error: pick.error, why: pick.why || null };
  res.product = { name: pick.pick.product, photo: pick.pick.url, category: pick.category, why: pick.why };
  const scene = sceneFor([pick.category, pick.pick.product, pick.pick.type, (p.theme && (p.theme.description || p.theme.tagline)) || ''].join(' '));
  res.scene = { id: scene.id, text: scene.scene };
  const hi = await kvImage(env, thumbUrl(pick.pick.url, 1200), origin);
  if (!hi) return { ...res, error: 'product photo could not be loaded' };
  const src = 'data:' + (sniffB64(hi.b64) || hi.mime) + ';base64,' + hi.b64;
  beat('building the layout guide');
  const g = await withBrowser(env, async (browser) => {
    const page = await browser.newPage();
    try { await page.setContent('<html><body></body></html>'); return await page.evaluate('(' + GUIDE_JS + ')(' + JSON.stringify(src) + ',' + GUIDE.w + ',' + GUIDE.h + ',' + GUIDE.wFrac + ',' + GUIDE.maxHFrac + ',' + GUIDE.bottomFrac + ')'); }
    finally { try { await page.close(); } catch (e) { } }
  });
  res.guide = { top_pct: g.top_pct };
  const t = p.theme || {}; const bp = t.colors || {};
  const palette = [bp.accent, bp.bg, bp.background, bp.primary].filter((x) => /^#[0-9a-f]{6}$/i.test(String(x || ''))).filter((x, i, a) => a.indexOf(x) === i).join(', ');
  let feedback = ''; let last = null;
  for (let n = 0; n <= MAX_REGEN; n++) {
    beat('attempt ' + (n + 1) + ': Seedream');
    const prompt = scenePrompt({ scene, palette, feedback });
    const gen = await callKitImage(env, { model: SEEDREAM_MODEL, prompt, refDataUrl: g.jpeg, aspect: '2:3' });
    const att = { n, gen_cost: gen.cost || 0, gen_ms: gen.ms || null };
    bill(gen.cost);
    if (gen.error) { att.error = gen.error; res.attempts.push(att); feedback = ''; continue; }
    beat('attempt ' + (n + 1) + ': Haiku check');
    const chk = await haikuCheck(env, g.jpeg, gen.b64); bill(chk.cost);
    const v = verdictOf(chk.json); att.check_cost = chk.cost; att.check_ms = chk.ms; att.pass = v.pass; att.reasons = v.reasons; att.box = v.box || null; att.check = chk.json || null; att.check_error = chk.error;
    res.attempts.push(att); last = { gen, v };
    if (v.pass) break;
    feedback = v.reasons.join('; ');
  }
  if (!last) { res.error = 'image model returned no image'; res.ms = Date.now() - t0; return res; }
  const bytes = b64ToBytes(last.gen.b64); const mime = sniffMime(bytes) || 'image/jpeg';
  await env.KV.put(TEST_PREFIX + prospectId, bytes, { metadata: { ct: mime, brand: res.brand, pass: last.v.pass }, expirationTtl: 86400 * 14 });
  res.ok = true; res.ship = !!last.v.pass; res.image = '/api/design/library/seedream-test/' + prospectId + '.png'; res.regens = res.attempts.length - 1; res.ms = Date.now() - t0;
  await env.KV.put(TEST_PREFIX + prospectId + ':json', JSON.stringify(res), { expirationTtl: 86400 * 14 });
  return res;
}

export async function seedreamTestRoute(req, env, url) {
  if (url.pathname.startsWith('/api/design/library/seedream-test/compare')) { const { modelCompareRoute } = await import('./model-compare.js'); return modelCompareRoute(req, env, url); } // admin model-compare test
  const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  const m = url.pathname.match(/^\/api\/design\/library\/seedream-test\/([a-z0-9]{6,20})\.(png|json)$/);
  if (m && req.method === 'GET') {
    if (m[2] === 'json') { const j = await env.KV.get(TEST_PREFIX + m[1] + ':json', { type: 'text' }); return j ? new Response(j, { headers: { 'content-type': 'application/json' } }) : json({ error: 'not found' }, 404); }
    const got = await env.KV.getWithMetadata(TEST_PREFIX + m[1], { type: 'arrayBuffer' });
    if (!got || !got.value) return json({ error: 'not found' }, 404);
    return new Response(got.value, { headers: { 'content-type': (got.metadata && got.metadata.ct) || 'image/jpeg', 'cache-control': 'no-store' } });
  }
  if (req.method !== 'POST') return json({ error: 'POST { prospect_id }' }, 405);
  const body = await req.json().catch(() => ({}));
  const id = String(body.prospect_id || '');
  if (!/^[a-z0-9]{6,20}$/.test(id)) return json({ error: 'prospect_id required' }, 400);
  const { readable, writable } = new TransformStream(); const w = writable.getWriter(); const enc = new TextEncoder();
  const write = (o) => w.write(enc.encode(JSON.stringify(o) + '\n')).catch(() => { });
  (async () => {
    await write({ status: 'running', prospect_id: id });
    const hb = setInterval(() => write({ heartbeat: new Date().toISOString() }), 8000);
    try { const r = await seedreamTest(env, id, url.origin, (s) => write({ step: s })); await write({ result: r }); }
    catch (e) { await write({ result: { prospect_id: id, ok: false, ship: false, error: String((e && e.message) || e).slice(0, 200) } }); }
    finally { clearInterval(hb); await w.close().catch(() => { }); }
  })();
  return new Response(readable, { status: 202, headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' } });
}
