// t57 v253: the image model is now Muse (IMAGE_MODEL, meta/muse-image); 'Seedream' below = the scene image model.
// t57 v252 (the owner t561u/t566u/t568u): FIXED 4 Seedream 5.0 Flash scenes per gift, made once on the flow run, stored per prospect and
// reused by every campaign batch. Seedream makes ONLY the picture; our HTML puts the logo, copy and Shop Now on top.
//   1. Haiku picks up to 4 clean front-of-pack photos (distinct products first) from the audited catalogue (one strict call)
//   2. the Browser builds a layout-guide canvas from each real front photo (pack small, low: bottom third to half, on white)
//   3. Seedream turns each guide into a natural product-only scene, the setting chosen by product category (scene-map.js)
//   4. Haiku's LIGHT hero gate: pass if it looks good at first glance; fail only when clearly bad / wrong / badly placed
//      (small blur or a smudged small word PASS). One regen per slot; a slot that still fails is not used (brand photo or text hero).
// Output size: 1K (OpenRouter prices Seedream per output image token, so a larger image costs proportionally more).
// No other image model, no fallback model. Failures fall back to deterministic code (no scene).
import { callKitImage, b64ToBytes, imageSize } from './image-kit.js';
import { GUIDE_JS, GUIDE, candidatePhotos } from './hero-seedream.js';
import { strictCall, pool, sniffB64, sniffMimeBytes } from './haiku.js';
import { kvImage } from './review.js';
import { thumbUrl } from '../../assets/rank-view.js';
import { sceneFor } from './scene-map.js';
import { BLUR, BLUR_JS, blurEnd, liftNeeded, logoZonePoints, zoneColors } from './copy-blur.js';
import { pickLogoTreatment, logoSubject } from '../../logo-rules.js';
import { chooseSettings, clashOf, preflightScene, guideCheck, safeFor, DEFAULT_MOOD } from './scene-setting.js';
import { icpText } from '../../icp-text.js';
import { isBanned } from '../../assets/catalogue-adapter.js';
import { POPUP_LIB_SRC } from '../../templates/popup/lib-src.js';

// t57 v253 (the owner 1:09 PM, Muse test 11/12 on 4 brands, $0.010 / image measured from usage.cost): the ONE image model for AI hero scenes
// and pop-up corners. SEEDREAM_MODEL is kept as the export name (legacy) so every caller reads this single constant.
export const IMAGE_MODEL = 'meta/muse-image';
export const SEEDREAM_MODEL = IMAGE_MODEL;
export const SCENE_COUNT = 8; // v261: scene renders run 8 at a time (model calls; the Browser measure stays one page per round)
export const SCENE_V = 3; // v3: exactly 6 Muse scenes, Muse-only hero pool (v2 kits had 2-10 scenes + real photo / studio pools)
export const SCENE_KEY = (pid) => 'design-lib:scenes:' + pid;
export const MIN_TOP = 520; // legacy (Haiku box, unused since v253): the code-measured CTA_SAFE_TOP decides position

// v254b (the owner 1:55 PM): the RAILS below are hardcoded and never editable by a model; DeepSeek only fills { scene, bg, angle, mood }.
// Wording tightened from the failures seen so far: a pack that rose above the 60% line (Voyager), a rewritten label, copy-zone clutter.
// rebuild (hero ladder R7): no usable brand photo at all -> Muse draws the product from its title + description (no reference image)
export function scenePromptOnly({ scene, palette = '', feedback = '', product = '' }) {
  const low = scene && scene.low; const mood = scene && scene.mood;
  return 'ONE real photograph of this product: ' + String(product || 'the brand product').slice(0, 260) + '. Show the product package front-facing, small, centred, standing on the nearest surface in the lower part of the frame, its top edge at or below ' + (low ? '70' : '60') + '% down the image. ' +
    'The product is in SHARP FOCUS; everything else is softly out of focus. Setting: ' + scene.scene + ' Background: ' + scene.bg + '. ' + (mood ? 'Mood: ' + mood + '. ' : '') +
    'The UPPER 55% of the frame is only soft, empty, out-of-focus background: no objects, shelves, windows with detail or text, because our headline and button sit there. One continuous photograph, no band, border or panel. ' +
    'NO people, hands or faces. NO added text: no headline, slogan, caption, sign or banner. Natural light, true colour, realistic photograph.' + (palette ? ' Colours that echo the brand: ' + palette + '.' : '') + (feedback ? ' The last attempt failed because: ' + feedback + ' Fix exactly that.' : '');
}
// rebuild (hero ladder): scene sources from the label index ladder, one per product, best rung first (screenshots never a Muse reference)
export function ladderCands(cat, ladder, { maxProducts = 8 } = {}) {
  const idx = cat && cat.assets; const byAsset = new Map(((cat && cat.products) || []).filter((q) => q.asset_id).map((q) => [q.asset_id, q]));
  const out = []; const seen = new Set();
  for (const x of ladder || []) {
    if (!x.image_id || x.rung === 'R5' || !x.url) continue;
    const pr = x.product_id ? byAsset.get(x.product_id) : null; const key = pr ? pr.id : 'img:' + x.image_id;
    if (seen.has(key)) continue; seen.add(key);
    out.push({ url: x.url, product: pr ? (pr.title || pr.name || '') : ((idx && x.product_id && (idx.product(x.product_id) || {}).title) || (cat && cat.brand) || ''), type: pr ? (pr.type || pr.category || '') : '', id: pr ? pr.id : null, rung: x.rung, image_id: x.image_id });
    if (out.length >= maxProducts) break;
  }
  return out;
}
export function scenePromptV2({ scene, palette = '', feedback = '' }) {
  const low = scene && scene.low; const mood = scene && scene.mood; const angle = scene && scene.angle;
  return 'The reference image is a LAYOUT GUIDE: the real product on a white canvas. Turn it into ONE real photograph. ' +
    'Keep the product EXACTLY as in the reference: same shape, colours, label, logo and printed text, letter for letter, front of pack facing the camera. Do not redraw, restyle, crop or enlarge it. ' +
    'Keep it the SAME SIZE and at the SAME POSITION as in the guide: small, centred, standing on the nearest surface in the lower part of the frame, its top edge at or below ' + (low ? '70' : '60') + '% down the image. Never raise it, lift it onto a shelf or taller object, or make it larger. ' +
    'The product is in SHARP FOCUS; everything else is softly out of focus. Replace ALL the white with this setting: ' + scene.scene + ' Background: ' + scene.bg + '. ' + (mood ? 'Mood: ' + mood + '. ' : '') + (angle ? 'It opens emails about: ' + angle + '. ' : '') +
    'The UPPER 55% of the frame is only soft, empty, out-of-focus background: no objects, shelves, windows with detail or text, because our headline and button sit there. One continuous photograph, no band, border or panel. ' +
    'NO people, hands or faces. NO added text: no headline, slogan, caption, sign or banner; the only letters are the ones on the product label. ' +
    'Natural light, true colour, realistic photograph.' + (palette ? ' Colours that echo the brand: ' + palette + '.' : '') + (feedback ? ' The last attempt failed because: ' + feedback + ' Fix exactly that.' : '');
}

// ---- 1. the upfront scene plan (one Haiku call): how many scenes, which product, which setting, which angles they cover ----
// v263 (the owner 11:06 AM Dec 16): EXACTLY 6 Muse hero scenes per brand, one each for W1, W3, W4, W5, W6 and W7 (W2 / W8 are founder
// letters, no hero from this set); campaign image heroes reuse the same 6 under MAX_USES / REUSE_GAP (orchestrate.js). The hero pool is
// Muse scenes ONLY (no real photo, studio shot, frame, cut-out or blend), so the photo-richness count (B = passing real hero photos +
// studio shots -> 2 / 3-10 scenes) is retired with the photo and studio hero pools it fed.
export const SCENE_N = 6;
export const WELCOME_SCENE_SLOTS = ['welcome-1', 'welcome-3', 'welcome-4', 'welcome-5', 'welcome-6', 'welcome-7'];
export function sceneCountFor() { return SCENE_N; }
// each planned scene opens a DIFFERENT welcome email (its covers[0]); Haiku's own welcome pick is kept when it is free, the rest are
// filled in plan order. Campaign slots Haiku chose stay after it (assignHeroes prefers them for reuse).
export function assignWelcomeCovers(scenes, welcome = WELCOME_SCENE_SLOTS) {
  const own = scenes.map(() => null);
  for (const sl of welcome) { const i = scenes.findIndex((x, j) => own[j] == null && (x.covers || []).includes(sl)); if (i >= 0) own[i] = sl; }
  for (const sl of welcome) { if (own.includes(sl)) continue; const i = own.findIndex((v) => v == null); if (i < 0) break; own[i] = sl; }
  scenes.forEach((x, j) => { const rest = (x.covers || []).filter((sl) => !welcome.includes(sl)); x.covers = own[j] ? [own[j], ...rest] : rest; });
  return scenes;
}
// the description-only (prompt-only) Muse source for a product: its title + description, no reference image
export function productPromptOf(cat, id, name = '') {
  const pr = ((cat && cat.products) || []).find((q) => q && q.id === id) || {};
  const t = String(pr.title || pr.name || name || '').trim(); const d = String(pr.description || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return t ? t + (d ? ': ' + d.slice(0, 200) : '') : '';
}
const PEOPLE = /\b(person|people|woman|women|man|men|hand|hands|face|faces|model|girl|boy|child|kid|baby's face|someone)\b/i;
const KITCHENISH = /kitchen|counter|pantry|breakfast|dining|stove|chopping/i;
const PLAN_SYSTEM = 'You plan the AI hero scenes for one brand\'s 23-email series (8 welcome emails + 15 campaigns). Each numbered image is a candidate front-of-pack product photo. An AI model will place the chosen product into a natural, product-only photo (no people) that opens an email; our headline and button sit in the calm upper part. You see every email\'s angle. Choose exactly N scenes so that together they cover the series\' angle clusters (e.g. one everyday-ritual scene, one gifting / seasonal scene, one hero-product spotlight): for each scene pick the product image ("i"), its plain product category, ONE setting sentence (where the product stands, the surface, the light; natural for the category: beauty / skincare / body care at a bathroom sink or vanity, never a kitchen; food and drink at a table or counter; apparel and outdoor gear in the outdoors), and the email slots it suits best. Each of the N scenes opens a DIFFERENT one of welcome-1, welcome-3, welcome-4, welcome-5, welcome-6, welcome-7 (put that welcome email FIRST in its covers; welcome-1 gets the strongest scene), then list the campaigns it suits. Prefer DIFFERENT products when there are several; never backs, side views, nutrition panels, merch, bundles or gift boxes. Return {"scenes":[{"i":<number>,"category":"...","setting":"...","covers":["welcome-1","campaign-4",...]}]}.';
export function validatePlan(j, loaded, n) {
  if (!j || !Array.isArray(j.scenes)) return 'no scenes array';
  const ok = j.scenes.filter((x) => x && loaded.includes(+x.i) && typeof x.setting === 'string' && x.setting.trim().length >= 15);
  return ok.length >= Math.min(n, 1) ? true : 'no usable scene';
}
// code check on Haiku's setting: no people, beauty never in a kitchen; otherwise the scene-map setting for the category
export function settingFor(category, setting, variant = 0) {
  const base = sceneFor('', variant, { primary: category });
  const s = String(setting || '').replace(/\s+/g, ' ').trim().slice(0, 240);
  if (!s || s.length < 15 || PEOPLE.test(s) || (base.kind === 'beauty' && KITCHENISH.test(s))) return { ...base, source: 'map' };
  return { id: base.id + '-plan', kind: base.kind, scene: /[.!]$/.test(s) ? s : s + '.', bg: 'a softly blurred continuation of that same setting', source: 'haiku' };
}
// brand identity + ICP for the DeepSeek setting call (scraped brand data already in the pipeline)
export function settingCtx(p, cat) {
  const t = (p && p.theme) || {}; const bi = (p && p.brand_intel) || {};
  const identity = [t.description, t.about_text, bi.voice && typeof bi.voice === 'string' ? bi.voice : '', (bi.v6 && bi.v6.identity) || '', p && p.description].filter((x) => typeof x === 'string' && x.trim()).join(' ').slice(0, 900);
  let icp = ''; try { icp = icpText(bi); } catch (e) { }
  return { brand: (p && p.brand_name) || (cat && cat.brand) || '', identity, icp, cat };
}
export async function applySettings(env, out, ctx = {}, deps = {}) {
  let cost = 0; let error = null;
  try {
    const prods = (ctx.cat && ctx.cat.products) || [];
    const cs = await chooseSettings(env, { brand: ctx.brand, identity: ctx.identity, icp: ctx.icp, scenes: out.map((x) => { const pr = prods.find((q) => q && q.id === x.pick.id) || {}; return { name: x.pick.product, description: pr.description || '', storeType: x.pick.type || pr.type || '', covers: x.covers, angles: (x.covers || []).map((sl) => ((ctx.angles || []).find((a) => a.slot === sl) || {}).angle).filter(Boolean).join(' | ') }; }) }, deps);
    out.forEach((x, i) => { x.scene = cs.scenes[i]; }); cost = cs.cost || 0; error = cs.error;
  } catch (e) { error = String(e && e.message || e).slice(0, 80); }
  for (const x of out) if (!x.scene) x.scene = { ...sceneFor('', 0, { primary: 'coffee' }), source: 'rule', low: false }; // chooseSettings never throws; belt and braces
  return { cost, error };
}
export async function planScenes(env, cands, origin, { n = SCENE_N, angles = [], ctx = {} } = {}, deps = {}) {
  const content = [{ type: 'text', text: 'N = ' + n + ' scenes.\nEmail angles:\n' + (angles || []).map((a) => a.slot + ': ' + String(a.angle || '').slice(0, 120)).join('\n') + '\nCandidates:' }];
  const loaded = [];
  for (let i = 0; i < cands.length; i++) {
    const im = await kvImage(env, thumbUrl(cands[i].url, 512), origin).catch(() => null); if (!im) continue;
    loaded.push(i);
    content.push({ type: 'text', text: 'Image ' + i + ' (' + String(cands[i].product).slice(0, 50) + '):' }, { type: 'image_url', image_url: { url: 'data:' + (sniffB64(im.b64) || im.mime) + ';base64,' + im.b64 } });
  }
  if (!loaded.length) return { scenes: [], cost: 0, error: 'no candidate photo loaded' };
  const v = await strictCall(env, { system: PLAN_SYSTEM, content, maxTokens: 12000, timeoutMs: 60000, label: 'scene-plan', validate: (j) => validatePlan(j, loaded, n) });
  const slotsOk = new Set((angles || []).map((a) => a.slot));
  const out = [];
  for (const x of (v.json && v.json.scenes) || []) {
    const i = +x.i; if (!loaded.includes(i) || typeof x.setting !== 'string') continue;
    const category = String(x.category || cands[i].product || '').slice(0, 60);
    out.push({ pick: { ...cands[i], category }, scene: null, covers: (Array.isArray(x.covers) ? x.covers : []).filter((s) => slotsOk.has(s)).slice(0, 8) });
    if (out.length >= n) break;
  }
  // deterministic default (Haiku failed or gave fewer): cycle the loaded candidates with the scene-map settings
  for (let j = 0; out.length < n && loaded.length; j++) { const c = cands[loaded[j % loaded.length]]; out.push({ pick: { ...c, category: '' }, scene: null, covers: [] }); }
  assignWelcomeCovers(out);
  // v254: DeepSeek picks every setting (one batched call) from the brand's identity + ICP; code blocks clear mismatches and falls back safely
  const st = await applySettings(env, out, ctx, deps); const cost = (v.cost || 0) + st.cost; const sErr = st.error;
  return { scenes: out, cost, error: v.json ? null : v.error, setting_error: sErr };
}

// ---- 4. the light hero gate (Haiku) ----
// ---- code placement (the owner, 1:09 PM): where did the pack land in the AI image? Measured in CODE, never from Haiku coordinates ----
// We know the exact pack pixels and position in the layout guide, so the pack is found in the generated image by masked colour
// normalised cross-correlation (zero-mean NCC over the pack's own pixels only), coarse multi-scale search then a fine local search,
// all inside the Browser page the pipeline already uses. Returns { top, bottom, left, right } as fractions of the image + ncc.
// Not confident (ncc < PLACE_NCC_MIN) -> position is NOT failed (passes with a note).
export const PLACE_NCC_MIN = 0.55; // per-channel zero-mean NCC over the pack's own pixels; true matches measured 0.6-0.83 on the 9 test raws
export const PLACE_MARGIN = 0.12;  // and the best match must beat the best match one pack-size away by this much (else ambiguous)
// v254 (the owner 1:50 PM): a park-blanket / ground-level setting is allowed but the pack must sit LOWER: lower layout guide + stricter line
export const GUIDE_LOW = { maxHFrac: 0.24, bottomFrac: 0.96 };
export const CTA_SAFE_TOP_LOW = 0.56;
// failure types for the first-pass log (v254b): taste (Haiku), placement (code measurement), clash (code category rule), model_error
export function failTypes(reasons) {
  const t = new Set();
  for (const r of reasons || []) { const x = String(r); if (/too high|sits|placement/i.test(x)) t.add('placement'); else if (/clash/i.test(x)) t.add('clash'); else if (/image model/i.test(x)) t.add('model_error'); else t.add('taste'); }
  return [...t];
}
export const guideFor = (scene) => (scene && scene.low ? { ...GUIDE, ...GUIDE_LOW } : GUIDE);
export const CTA_SAFE_TOP = 0.48; // the pack top must sit at or below 48% of the 2:3 scene (the hero copy + Shop Now end above it)
export const PLACE_JS = `async (guideSrc, box, imgSrc) => {
  const load = (s) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('image did not load')); i.src = s; });
  const G = await load(guideSrc), I = await load(imgSrc);
  const GW = G.naturalWidth, GH = G.naturalHeight, IW = I.naturalWidth, IH = I.naturalHeight;
  const px = (img, sx, sy, sw, sh, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(img, sx, sy, sw, sh, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
  const search = (S, scales, region) => {
    const iw = S, ih = Math.round(S * IH / IW); const im = px(I, 0, 0, IW, IH, iw, ih);
    let best = { ncc: -2 }; const peaks = [];
    for (const sc of scales) {
      const tw = Math.max(6, Math.round(box[2] * iw / GW * sc)), th = Math.max(6, Math.round(box[3] * ih / GH * sc));
      if (tw >= iw || th >= ih) continue;
      const t = px(G, box[0], box[1], box[2], box[3], tw, th);
      const idx = []; let mean = 0;
      for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) { const q = (y * tw + x) * 4; if (t[q] < 236 || t[q + 1] < 236 || t[q + 2] < 236) idx.push(y, x, t[q], t[q + 1], t[q + 2]); }
      const n = idx.length / 5; if (n < 20) continue;
      // per-channel zero mean: a redrawn pack with a slight colour cast or exposure shift still correlates
      const tm = [0, 0, 0]; for (let k = 0; k < idx.length; k += 5) { tm[0] += idx[k + 2]; tm[1] += idx[k + 3]; tm[2] += idx[k + 4]; }
      let tn = 0; for (let k = 0; k < idx.length; k += 5) for (let c = 0; c < 3; c++) { idx[k + 2 + c] -= tm[c] / n; tn += idx[k + 2 + c] * idx[k + 2 + c]; }
      tn = Math.sqrt(tn) || 1;
      const x0 = region ? Math.max(0, Math.round(region.x * iw) - region.r) : 0, x1 = region ? Math.min(iw - tw, Math.round(region.x * iw) + region.r) : iw - tw;
      const y0 = region ? Math.max(0, Math.round(region.y * ih) - region.r) : 0, y1 = region ? Math.min(ih - th, Math.round(region.y * ih) + region.r) : ih - th;
      for (let oy = y0; oy <= y1; oy++) for (let ox = x0; ox <= x1; ox++) {
        let s0 = 0, s1 = 0, s2 = 0, ss = 0, st = 0;
        for (let k = 0; k < idx.length; k += 5) { const q = ((oy + idx[k]) * iw + ox + idx[k + 1]) * 4; const a = im[q], b = im[q + 1], c = im[q + 2]; s0 += a; s1 += b; s2 += c; ss += a * a + b * b + c * c; st += a * idx[k + 2] + b * idx[k + 3] + c * idx[k + 4]; }
        const v = ss - (s0 * s0 + s1 * s1 + s2 * s2) / n; if (v <= 1e-6) continue;
        const ncc = st / (Math.sqrt(v) * tn);
        if (region == null) { peaks.push([ncc, ox / iw, oy / ih]); }
        if (ncc > best.ncc) best = { ncc, x: ox / iw, y: oy / ih, w: tw / iw, h: th / ih, sc };
      }
    }
    if (!region && best.ncc > -2) { // ambiguity: the best peak well away (> one pack) from the winner
      let alt = -2; for (const p of peaks) if ((Math.abs(p[1] - best.x) > best.w || Math.abs(p[2] - best.y) > best.h) && p[0] > alt) alt = p[0];
      best.alt = alt;
    }
    return best;
  };
  const coarse = search(64, [0.75, 0.85, 0.95, 1.05, 1.15, 1.3, 1.45, 1.6]); // the prompt keeps the pack's size; models drift about -20% / +50%
  if (!(coarse.ncc > -2)) return { ok: false, why: 'pack not searchable' };
  const fine = search(144, [coarse.sc * 0.9, coarse.sc * 0.95, coarse.sc, coarse.sc * 1.05, coarse.sc * 1.1], { x: coarse.x, y: coarse.y, r: 8 });
  const b = fine.ncc >= coarse.ncc - 0.08 ? fine : coarse;
  return { ok: true, ncc: +b.ncc.toFixed(3), coarse_ncc: +coarse.ncc.toFixed(3), alt_ncc: +(coarse.alt || -1).toFixed(3), top: +b.y.toFixed(3), bottom: +(b.y + b.h).toFixed(3), left: +b.x.toFixed(3), right: +(b.x + b.w).toFixed(3), scale: +b.sc.toFixed(2), img: [IW, IH] };
}`;
// v264: code-side placement rescue. Keeps the image top (y = 0) and cuts from the bottom and both sides by the same factor, so the 2:3
// aspect holds and the pack's top fraction rises from m.top to m.top * zoom. Only for a CONFIDENT, unambiguous measurement, zoom <= 1.25
// (a 1024 px wide Muse render stays >= 819 px for a 600 px email hero) and the whole pack (with a 1% margin) stays in the frame.
export const CROP_MAX_ZOOM = 1.25;
export function placeCrop(m, minTop = CTA_SAFE_TOP, maxZoom = CROP_MAX_ZOOM) {
  if (!m || !m.ok || !(m.ncc >= PLACE_NCC_MIN)) return null;
  if (Number.isFinite(m.alt_ncc) && m.ncc - m.alt_ncc < PLACE_MARGIN) return null;
  if (!(m.top > 0) || m.top >= minTop) return null;
  const z = (minTop + 0.01) / m.top; if (z > maxZoom) return null;
  const c = 1 / z; if (m.bottom > c - 0.01) return null;
  const cx = (m.left + m.right) / 2; const x0 = Math.min(1 - c, Math.max(0, cx - c / 2));
  if (m.left < x0 + 0.01 || m.right > x0 + c - 0.01) return null;
  const f = (v, o) => +((v - o) / c).toFixed(3);
  return { x: +x0.toFixed(4), y: 0, w: +c.toFixed(4), h: +c.toFixed(4), zoom: +z.toFixed(3), from: m.top, place: { ...m, top: f(m.top, 0), bottom: f(m.bottom, 0), left: f(m.left, x0), right: f(m.right, x0), cropped: true } };
}
export const CROP_JS = 'async (src, c) => { const i = new Image(); await new Promise((r, j) => { i.onload = r; i.onerror = () => j(new Error("no load")); i.src = src; }); const W = i.naturalWidth, H = i.naturalHeight; const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const x = cv.getContext("2d"); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(i, c.x * W, c.y * H, c.w * W, c.h * H, 0, 0, W, H); return cv.toDataURL("image/jpeg", 0.92); }';
// code verdict on position: fail only when the pack is CONFIDENTLY found above the CTA-safe line
export function placementVerdict(m, { minTop = CTA_SAFE_TOP } = {}) {
  if (!m || !m.ok) return { known: false, pass: true, note: 'position not measured (' + ((m && m.why) || 'no measurement') + '): not failed' };
  if (m.ncc < PLACE_NCC_MIN) return { known: false, pass: true, top: m.top, ncc: m.ncc, note: 'pack not located confidently (ncc ' + m.ncc + '): position not failed' };
  if (Number.isFinite(m.alt_ncc) && m.ncc - m.alt_ncc < PLACE_MARGIN) return { known: false, pass: true, top: m.top, ncc: m.ncc, note: 'pack match ambiguous (ncc ' + m.ncc + ' vs ' + m.alt_ncc + '): position not failed' };
  const pass = m.top >= minTop;
  return { known: true, pass, top: m.top, ncc: m.ncc, note: pass ? null : 'product sits too high (' + Math.round(m.top * 100) + '% down, code-measured): crowds the copy or CTA' };
}
// beauty / skincare / hair / makeup in a kitchen-type setting: the only setting clash code fails (our own rules chose the setting)
export function settingClash(kind, settingText) { return clashOf(kind, settingText); } // v254: beauty + kitchen words, food / drink / coffee + bathroom words
// measure many images against one guide in one Browser page
export async function measurePlacements(page, guideJpeg, box, imgs) {
  const out = [];
  for (const im of imgs) {
    try { out.push(await page.evaluate('(' + PLACE_JS + ')(' + JSON.stringify(guideJpeg) + ',' + JSON.stringify(box) + ',' + JSON.stringify(im) + ')')); }
    catch (e) { out.push({ ok: false, why: String(e && e.message || e).slice(0, 80) }); }
  }
  return out;
}
// v253 (the owner 1:09 PM): Haiku judges TASTE only. Product position is measured in code (PLACE_JS) and the setting was chosen by our own
// category rules (settingFor), so Haiku is no longer asked for coordinates or setting fit
export const GATE_SYSTEM = 'You are the art director doing a FIRST-GLANCE check of an AI photo that will be the background of an email hero (our logo, headline and button go on top, in the upper part). Image A is the real product on white (reference). Image B is the AI photo. Judge it like a person glancing at the email: does it look good? Small blur, soft focus or a smudged small word on the pack is FINE and must not fail it. Reply {"looks_good": bool (a nice, natural, believable product photo at first glance), "product_recognisable": bool (clearly the same product as A, front facing), "name_badly_wrong": bool (only true when the big brand logo or product name reads clearly wrong at a glance, e.g. a misspelled logo), "people": bool, "added_text": bool (big words added to the scene that are not on the pack: signs, captions, banners), "score": 0-10 (how good it is as an email hero), "why": "short"}.';
export function gateVerdict(j, { place = null, clash = false, minTop = CTA_SAFE_TOP } = {}) {
  const pv = placementVerdict(place, { minTop });
  if (!j || typeof j !== 'object') return { pass: false, reasons: ['check reply unreadable'], score: 0, place: pv, notes: [] };
  const r = [];
  if (j.looks_good === false) r.push('does not look good at first glance');
  if (j.product_recognisable === false) r.push('product wrong or unrecognisable');
  if (j.name_badly_wrong === true) r.push('logo or product name badly wrong');
  if (j.people === true) r.push('people in the scene');
  if (j.added_text === true) r.push('added text in the scene');
  // code only: a clear category clash (beauty + kitchen words); Haiku's setting opinion and coordinates are never used
  if (clash) r.push('setting clashes with the product category (code rule)');
  if (!pv.pass) r.push(pv.note);
  const notes = pv.pass && pv.note ? [pv.note] : [];
  return { pass: r.length === 0, reasons: r, score: Math.max(0, Math.min(10, +j.score || 0)), place: pv, notes };
}
export async function gate(env, guideJpeg, b64) { // exported (v252b) so the admin model-compare test reuses the exact production gate
  const B = { type: 'image_url', image_url: { url: 'data:' + (sniffB64(b64) || 'image/jpeg') + ';base64,' + b64 } };
  // prompt-only scenes (hero ladder R7) have no reference: Haiku judges B alone against the product name
  const content = guideJpeg ? [{ type: 'text', text: 'A: the real product (reference). B: the AI hero photo.' }, { type: 'image_url', image_url: { url: guideJpeg } }, B] : [{ type: 'text', text: 'No reference image A exists (the product was drawn from its description). B: the AI hero photo. Judge product_recognisable as: a plausible product package is clearly shown.' }, B];
  const v = await strictCall(env, { system: GATE_SYSTEM, content, maxTokens: 12000, timeoutMs: 60000, label: 'scene-gate', validate: (j) => typeof j.looks_good === 'boolean' ? true : 'no looks_good' });
  return { json: v.json, cost: v.cost || 0, error: v.error };
}


// ---- 2b. STUDIO_JS: border-ring ground measurement (pop-up corner sources and renders). v263: the studio HERO pool it
// once fed (a front shot shown on its own sampled ground) is retired: heroes are Muse scenes only.
export const STUDIO = { minW: 700, tol: 12, onMin: 0.97, p97Max: 18, transMin: 0.9 };
export const STUDIO_JS = `async (src) => {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('photo did not load')); i.src = src; });
  const W = img.naturalWidth, H = img.naturalHeight, N = 120, M = Math.max(8, Math.round(N * H / W));
  const c = document.createElement('canvas'); c.width = N; c.height = M; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, N, M);
  const d = x.getImageData(0, 0, N, M).data; const ring = []; let trans = 0, tot = 0;
  const at = (ix, iy) => { const q = (iy * N + ix) * 4; tot++; if (d[q + 3] < 128) { trans++; return; } ring.push([d[q], d[q + 1], d[q + 2]]); };
  for (let i = 0; i < N; i++) { at(i, 0); at(i, M - 1); } for (let j = 1; j < M - 1; j++) { at(0, j); at(N - 1, j); }
  const med = (k) => { const v = ring.map((p) => p[k]).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : 255; };
  const bg = [med(0), med(1), med(2)];
  const ds = ring.map((p) => Math.abs(p[0] - bg[0]) + Math.abs(p[1] - bg[1]) + Math.abs(p[2] - bg[2])).sort((a, b) => a - b);
  const hex = '#' + bg.map((v) => v.toString(16).padStart(2, '0')).join('');
  return { w: W, h: H, trans: +(trans / Math.max(1, tot)).toFixed(3), bg: hex, ds };
}`;

// allow(extra): the gift's budget guard (route): an optional call (a regen) runs only while the projected gift total stays <= the cap
export const TO_JPEG_JS = 'async (src) => { const i = new Image(); await new Promise((r, j) => { i.onload = r; i.onerror = () => j(new Error("no load")); i.src = src; }); const c = document.createElement("canvas"); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext("2d").drawImage(i, 0, 0); return c.toDataURL("image/jpeg", 0.9); }';
export const REGEN_EST = 0.011; // one Muse image ($0.010 measured) + one Haiku gate (~$0.0005)
export async function makeScenes(env, { p, cat, k = {}, origin = '', putImage, withBrowser, force = false, angles = [], allow = () => true, refund = async () => { } } = {}) {
  const t0 = Date.now(); const key = p && p.id ? SCENE_KEY(p.id) : null;
  if (key && !force) { const hit = await env.KV.get(key, { type: 'json' }).catch(() => null); if (hit && hit.v === SCENE_V) return { ...hit, reused: true, cost: 0 }; }
  const out = { v: SCENE_V, model: SEEDREAM_MODEL, scenes: [], n: SCENE_N, skipped_regens: 0, cost: 0, at: new Date().toISOString(), errors: [] };
  const bill = (c) => { out.cost = +(out.cost + (c || 0)).toFixed(5); };
  if (!env.OPENROUTER_API_KEY) { out.errors.push('no OpenRouter key'); return out; }
  // rebuild (hero ladder): a label-filled catalogue (ASSETS_V2=on) takes its scene sources from the never-empty ladder (clean front -> own
  // photos -> another product -> scenes -> any brand image); with no usable photo at all it ends at a prompt-only Muse source (R7)
  const ladder = cat && cat.assets ? cat.assets.heroLadder({ limit: 24 }) : null;
  const cands = ladder ? ladderCands(cat, ladder) : candidatePhotos(cat, { maxProducts: 8, perProduct: 1 }).filter((c) => !isBanned(cat, c.url));
  const promptOnly = ladder && !cands.length ? ladder.find((x) => x.rung === 'R7') || null : null;
  if (ladder) out.ladder = { head: ladder.slice(0, 4).map((x) => ({ rung: x.rung, score: x.score, url: x.url })), cands: cands.length, prompt_only: !!promptOnly };
  const guides = {}; const guideLog = {}; const nonFront = new Set();
  await withBrowser(env, async (browser) => {
    const page = await browser.newPage();
    try {
      await page.setContent('<html><body></body></html>');
      for (const pr of cat.products || []) for (const ph of pr.photos || []) if (ph.front === false) nonFront.add(String(ph.url).split('?')[0]);
      if (!cands.length) return;
      const pl = await planScenes(env, cands, origin, { n: out.n, angles, ctx: { ...settingCtx(p, cat), angles } }); bill(pl.cost);
      if (pl.error) out.errors.push('scene plan: ' + pl.error);
      if (pl.setting_error) out.errors.push('scene setting: ' + pl.setting_error);
      out.plan = pl.scenes.map((x, i) => ({ id: 'S' + (i + 1), product: x.pick.id, category: x.pick.category, setting: x.scene.scene, source: x.scene.source, low: !!x.scene.low, blocked: x.scene.blocked || null, fell_back: x.scene.fell_back || [], mood: x.scene.mood || null, angle: x.scene.angle || null, covers: x.covers }));
      out._slots = pl.scenes;
      for (const x of pl.scenes) {
        const gk = x.pick.url + (x.scene.low ? '|low' : ''); const gd = guideFor(x.scene);
        if (guides[gk]) continue;
        try {
          const hi = await kvImage(env, thumbUrl(x.pick.url, 1200), origin); if (!hi) continue;
          const src = 'data:' + (sniffB64(hi.b64) || hi.mime) + ';base64,' + hi.b64;
          const build = (maxH, bottom) => page.evaluate('(' + GUIDE_JS + ')(' + JSON.stringify(src) + ',' + gd.w + ',' + gd.h + ',' + gd.wFrac + ',' + maxH + ',' + bottom + ')');
          guides[gk] = await build(gd.maxHFrac, gd.bottomFrac);
          // v254b pre-flight: the guide drives placement, so it is checked BEFORE Muse is called; a bad guide is rebuilt once (smaller, lower)
          const front = !nonFront.has(String(x.pick.url).split('?')[0]);
          let gc = guideCheck(guides[gk], { W: gd.w, H: gd.h, front }); guideLog[gk] = { ok: gc.ok, why: gc.why, rebuilt: false };
          if (!gc.ok && front) { try { guides[gk] = await build(+(gd.maxHFrac * 0.8).toFixed(3), 0.96); gc = guideCheck(guides[gk], { W: gd.w, H: gd.h, front }); guideLog[gk] = { ok: gc.ok, why: gc.why, rebuilt: true }; } catch (e) { } }
        } catch (e) { out.errors.push('guide: ' + String(e && e.message || e).slice(0, 80)); }
      }
    } finally { try { await page.close(); } catch (e) { } }
  });
  let slots = (out._slots || []).map((x, i) => ({ i, pick: x.pick, scene: x.scene, covers: x.covers })); delete out._slots;
  // no plannable photo at all: the 6 scenes are description-only Muse renders (R7 ladder product first, then the brand's other products)
  if (!slots.length) {
    const prods = ((cat && cat.products) || []).filter((q) => q && (q.title || q.name));
    const first = promptOnly ? prods.find((q) => q.asset_id === promptOnly.product_id) : null;
    const list = [first, ...prods.filter((q) => q !== first)].filter(Boolean).slice(0, SCENE_N);
    const srcs = list.map((pr, j) => ({ pr, prompt: j === 0 && promptOnly && promptOnly.prompt ? promptOnly.prompt : productPromptOf(cat, pr.id) })).filter((x) => x.prompt);
    if (srcs.length) {
      const po = Array.from({ length: SCENE_N }, (_, i) => { const x = srcs[i % srcs.length]; return { pick: { url: '', id: x.pr.id || null, product: x.pr.title || x.pr.name || '', type: x.pr.type || '', category: '', prompt_only: true, prompt: x.prompt }, scene: null, covers: [] }; });
      assignWelcomeCovers(po);
      const sres = await applySettings(env, po, settingCtx(p, cat)); bill(sres.cost); if (sres.error) out.errors.push('scene setting: ' + sres.error);
      slots = po.map((x, i) => ({ i, pick: x.pick, scene: { ...x.scene, low: !!(x.scene && x.scene.low) }, covers: x.covers }));
      out.plan = slots.map((x) => ({ id: 'S' + (x.i + 1), product: x.pick.id, setting: x.scene.scene, source: 'prompt-only', low: !!x.scene.low, covers: x.covers }));
      out.prompt_only = true;
    }
  }
  if (!slots.length) out.errors.push(cands.length ? 'no scene planned' : 'no clean front-of-pack photo');
  const bp = (p.theme && p.theme.colors) || {};
  const palette = [bp.accent, bp.bg, bp.background, bp.primary].filter((x) => /^#[0-9a-f]{6}$/i.test(String(x || ''))).filter((x, i, a) => a.indexOf(x) === i).join(', ');
  // v253: two-phase per round so position is measured in CODE: generate all slots in parallel -> measure every pack in ONE Browser
  // session (PLACE_JS) -> Haiku taste gates in parallel -> one regen round for the failures (budget permitting) -> measure + gate again
  const st = slots.map((sl) => ({ sl, g: sl.pick.prompt_only ? { jpeg: null, box: null, prompt_only: true } : guides[sl.pick.url + (sl.scene.low ? '|low' : '')], feedback: '', last: null, done: false,
    rec: { id: 'S' + (sl.i + 1), product: sl.pick.id, product_name: sl.pick.product, scene_id: sl.scene.id, setting: sl.scene.scene, covers: sl.covers, pass: false, reasons: [], notes: [], attempts: 0, cost: 0, score: 0 } }));
  // v254b pre-flight (one run): prompt variables re-validated + category clash + the layout guide. Muse is only called when it passes; a bad prompt
  // variable is replaced by the safe default FIRST (logged), a bad guide skips the Muse call. Real placement is measured only on the output.
  for (const x of st) {
    const sc = x.sl.scene; const pf = preflightScene(sc);
    if (pf.length) {
      const kind = sc.kind && sc.kind !== 'other' ? sc.kind : 'other'; const sf = safeFor(kind, x.sl.i);
      x.sl.scene = { ...sc, ...sf, low: !!sc.low, source: 'rule', angle: '', mood: DEFAULT_MOOD, fell_back: [...(sc.fell_back || []), ...pf.map((f) => ({ ...f, stage: 'preflight' }))] };
      x.rec.setting = x.sl.scene.scene; x.rec.scene_id = x.sl.scene.id;
      if (preflightScene(x.sl.scene).length) { x.rec.reasons = ['preflight: prompt variables invalid']; x.preflightBlock = true; x.done = true; }
    }
    x.rec.fell_back = x.sl.scene.fell_back || []; x.rec.low = !!x.sl.scene.low;
    const gl = guideLog[x.sl.pick.url + (x.sl.scene.low ? '|low' : '')];
    if (gl && !gl.ok) { x.rec.reasons = ['preflight: guide ' + gl.why.join('; ')]; x.preflightBlock = true; x.done = true; }
    else if (gl && gl.rebuilt) x.rec.notes.push('layout guide rebuilt (smaller, lower) before the Muse call');
  }
  for (const x of st) if (!x.g && !x.done) { x.rec.reasons = ['no layout guide']; x.done = true; }
  // v263 (the owner 11:09 AM): the failure ladder per scene is 2 Muse attempts (guided by the real front photo), then ONE description-only
  // Muse attempt (title + description, no reference image: round 2 below), else the scene is not made and its email ships with no hero
  // image (orchestrate applyNoImage). A real photo never replaces a failed scene.
  for (let n = 0; n <= 2; n++) {
    const go = [];
    if (n === 2) for (const x of st) {
      if (x.last && x.last.v.pass) continue;
      const prompt = x.sl.pick.prompt || productPromptOf(cat, x.sl.pick.id, x.sl.pick.product);
      if (!prompt || preflightScene(x.sl.scene).length) { x.done = true; continue; }
      x.g = { jpeg: null, box: null, prompt_only: true }; x.sl.pick = { ...x.sl.pick, prompt_only: true, prompt }; x.done = false; x.feedback = ''; x.place = null;
      x.rec.rescue = 'prompt-only'; x.rec.notes = (x.rec.notes || []).concat(['description-only Muse attempt after ' + x.rec.attempts + ' failed attempt(s)']);
    }
    // v257: the budget check counts this kit's own spend so far (scene images are billed to the route only after makeScenes returns)
    const spent = () => out.cost + st.reduce((a, y) => a + (y.rec.cost || 0), 0);
    // t57 v260 (rule BUDGET-REQUIRED): the base scenes (the welcome image heroes) are REQUIRED work: their first attempt AND their one retry
    // were reserved up front (requiredEstimate) and are never cut for budget. A retry after a $0 failure (model timeout / error) costs
    // nothing extra (that reservation was never spent: refunded), so it is never budget-gated either. Only EXTRA scenes and extras' regens
    // are optional; a granted optional call that then fails at $0 gives its reservation back (refund).
    for (const x of st.filter((y) => !y.done).sort((a, b) => a.sl.i - b.sl.i)) {
      const required = true; // v261: hero scenes are never budget-gated (15c is a guideline, the owner 6:15 PM)
      const zeroFail = n > 0 && !(x.rec.cost > 0);
      x.granted = 0;
      if (n > 0 && !required && !zeroFail) { if (!(await allow(REGEN_EST, spent()))) { x.rec.reasons = x.rec.reasons.concat(['regen skipped: gift AI budget']); out.skipped_regens++; x.done = true; continue; } x.granted = REGEN_EST; }
      if (n === 0 && !required) { if (!(await allow(REGEN_EST, spent()))) { x.rec.reasons = ['extra scene skipped: gift AI budget']; out.skipped_extra = (out.skipped_extra || 0) + 1; x.done = true; x.budgetSkip = true; continue; } x.granted = REGEN_EST; }
      if (n > 0 && (required || zeroFail)) x.rec.notes.push(required ? 'required scene: retry reserved up front' : 'retry after a $0 failure (refunded, not budget-gated)');
      go.push(x);
    }
    if (!go.length) break;
    await pool(go, SCENE_COUNT, async (x) => {
      x.rec.attempts++; x.place = null; x.crop = null;
      x.gen = await callKitImage(env, { model: SEEDREAM_MODEL, prompt: x.g.prompt_only ? scenePromptOnly({ scene: x.sl.scene, palette, feedback: x.feedback, product: x.sl.pick.prompt }) : scenePromptV2({ scene: x.sl.scene, palette, feedback: x.feedback }), refDataUrl: x.g.jpeg || undefined, aspect: '2:3' });
      x.rec.cost += x.gen.cost || 0;
      if (x.gen.error) { x.rec.reasons = ['image model: ' + x.gen.error.slice(0, 100)]; if (x.granted && !(x.gen.cost > 0)) { try { await refund(x.granted); } catch (e) { } x.granted = 0; } x.gen = null; if (n === 0) x.first = { pass: false, types: ['model_error'] }; }
    });
    const got = go.filter((x) => x.gen);
    if (!got.length) continue;
    try {
      await withBrowser(env, async (browser) => {
        const page = await browser.newPage();
        try {
          await page.setContent('<html><body></body></html>');
          for (const x of got) {
            // Muse returns WebP; email heroes ship as JPEG (Outlook desktop has no WebP), converted in the same Browser page
            if (sniffB64(x.gen.b64) === 'image/webp') { try { const j = await page.evaluate('(' + TO_JPEG_JS + ')(' + JSON.stringify('data:image/webp;base64,' + x.gen.b64) + ')'); if (j && /^data:image\/jpeg;base64,/.test(j)) x.gen.b64 = j.split(',')[1]; } catch (e) { } }
            x.place = !x.g.jpeg ? null : (await measurePlacements(page, x.g.jpeg, x.g.box, ['data:' + (sniffB64(x.gen.b64) || 'image/jpeg') + ';base64,' + x.gen.b64]))[0];
            // v264 (the owner: never throw away a paid image): a pack confidently found ABOVE the CTA-safe line used to fail placement and cost a
            // second Muse call. When a crop that keeps the image top, zooms at most CROP_MAX_ZOOM and keeps the whole pack in frame brings the
            // pack below the line, code crops instead (before the Haiku gate, so the taste gate judges the image that ships).
            const cp = placeCrop(x.place, x.sl.scene.low ? CTA_SAFE_TOP_LOW : CTA_SAFE_TOP);
            if (cp) { try { const j = await page.evaluate('(' + CROP_JS + ')(' + JSON.stringify('data:' + (sniffB64(x.gen.b64) || 'image/jpeg') + ';base64,' + x.gen.b64) + ',' + JSON.stringify(cp) + ')'); if (j && /^data:image\/jpeg;base64,/.test(j)) { x.gen.b64 = j.split(',')[1]; x.place = cp.place; x.crop = cp; x.rec.notes = (x.rec.notes || []).concat(['pack sat at ' + Math.round(cp.from * 100) + '% (above the CTA-safe line): cropped x' + cp.zoom + ' in code instead of a Muse retry']); } } catch (e) { } }
          }
        } finally { try { await page.close(); } catch (e) { } }
      });
    } catch (e) { out.errors.push('placement: ' + String(e && e.message || e).slice(0, 80)); } // unmeasured -> position not failed (noted)
    await pool(got, SCENE_COUNT, async (x) => {
      const chk = await gate(env, x.g.jpeg, x.gen.b64); x.rec.cost += chk.cost || 0;
      const v = gateVerdict(chk.json, { place: x.place, clash: settingClash(x.sl.scene.kind, x.sl.scene.scene), minTop: x.sl.scene.low ? CTA_SAFE_TOP_LOW : CTA_SAFE_TOP });
      x.last = { gen: x.gen, v }; x.rec.reasons = v.reasons; x.rec.notes = v.notes; x.rec.score = v.score; x.rec.place = v.place;
      if (n === 0) x.first = { pass: v.pass, types: v.pass ? [] : failTypes(v.reasons), reasons: v.pass ? [] : v.reasons.slice(0, 4), cropped: !!x.crop };
      if (v.pass) x.done = true; else x.feedback = v.reasons.join('; ');
    });
  }
  const made = [];
  // v255 (the owner 1:50 PM): one more Browser session bakes a light, feathered blur into the TOP copy zone of every passing scene (email-safe:
  // CSS filter does not work in Gmail / Outlook). The blurred JPEG becomes the hero image (rec.url); the original is kept (rec.url_original).
  // The same session measures the pixels behind the copy; if white text there would fall under 4.5:1 a very light contrast lift is stored.
  const blurred = new Map();
  const passing = st.filter((x) => x.last && x.last.v.pass);
  if (passing.length) {
    try {
      await withBrowser(env, async (browser) => {
        const page = await browser.newPage();
        try {
          await page.setContent('<html><body></body></html>');
          for (const x of passing) {
            try {
              const b64 = x.last.gen.b64; const sz = imageSize(b64ToBytes(b64)) || {}; const mime = sniffB64(b64) || 'image/jpeg';
              const pl = x.last.v.place || x.place || null; const placeTop = pl && pl.known ? Number(pl.top) : null;
              const guideTop = x.g && x.g.box ? x.g.box[1] / GUIDE.h : null;
              const end = blurEnd({ placeTop, guideTop }); const rad = Math.max(4, Math.round(BLUR.px1k * (sz.w || 1000) / 1000));
              const res = await page.evaluate('(' + BLUR_JS + ')(' + JSON.stringify('data:' + mime + ';base64,' + b64) + ',' + rad + ',' + Math.max(0.2, end - BLUR.feather) + ',' + end + ',' + JSON.stringify(logoZonePoints({ fillPx: Math.max(0, 940 - Math.round(600 * (sz.h || 1500) / (sz.w || 1000))), imgH: Math.round(600 * (sz.h || 1500) / (sz.w || 1000)) })) + ')');
              if (res && /^data:image\/jpeg;base64,/.test(res.jpeg)) blurred.set(x, { b64: res.jpeg.split(',')[1], rows: res.rows, samples: res.samples, rad, end, from: Math.max(0.2, end - BLUR.feather), w: sz.w || null, h: sz.h || null });
            } catch (e) { x.rec.notes.push('copy blur skipped: ' + String(e && e.message || e).slice(0, 60)); }
          }
        } finally { try { await page.close(); } catch (e) { } }
      });
    } catch (e) { out.errors.push('copy blur: ' + String(e && e.message || e).slice(0, 80)); }
  }
  for (const x of st) {
    const rec = x.rec;
    if (x.last && x.last.v.pass) {
      const bytes = b64ToBytes(x.last.gen.b64); const mime = sniffMimeBytes(bytes) || 'image/jpeg';
      const sz = imageSize(bytes) || {};
      rec.url = await putImage(env, bytes, mime); rec.w = sz.w || null; rec.h = sz.h || null; rec.pass = true;
      const bl = blurred.get(x);
      if (bl) {
        try {
          const imgH = Math.round(600 * (sz.h || 1500) / (sz.w || 1000)); const lf = liftNeeded(bl.rows, { fillPx: Math.max(0, 940 - imgH), imgH });
          rec.url_original = rec.url; rec.url = await putImage(env, b64ToBytes(bl.b64), 'image/jpeg');
          rec.blur = { radius: bl.rad, from: +bl.from.toFixed(3), to: bl.end }; rec.lift = lf.lift;
          // v256: the colours actually behind the logo (scene pixels x scrim x lift) + the treatment the shared logo rules pick for this brand's logo
          rec.logo_zone = zoneColors(bl.samples, { fillPx: Math.max(0, 940 - imgH), lift: lf.lift });
          if (rec.logo_zone.length) { const lt = pickLogoTreatment({ ...logoSubject(p && p.theme && p.theme.logo_meta), bgs: rec.logo_zone }); rec.logo = { mode: lt.mode, contrast: lt.contrast, flagged: lt.flagged, note: lt.note }; } rec.copy_contrast = lf.worst || null; if (!lf.ok) rec.notes.push('copy contrast under 4.5:1 even with the lift');
        } catch (e) { rec.notes.push('copy blur not stored: ' + String(e && e.message || e).slice(0, 60)); }
      }
    }
    rec.cost = +rec.cost.toFixed(5);
    made.push(rec);
  }
  // v264: the first attempt's own reasons are kept (pjab8suo8cf could not say which gate failed S2 / S3: only the fail TYPES were stored
  // in KV and route.js lost status.image_plan). rec.crop records a code-side crop that fixed placement without a Muse retry.
  for (const x of st) { x.rec.first_pass = x.first ? x.first.pass : null; x.rec.first_fail = x.first && !x.first.pass ? x.first.types : []; x.rec.first_reasons = x.first && !x.first.pass ? x.first.reasons || [] : []; if (x.crop) x.rec.crop = { zoom: x.crop.zoom, box: [x.crop.x, x.crop.y, x.crop.w, x.crop.h] }; }
  // v254b: per-gift first-pass log (scenes that passed on attempt 1 / scenes sent to Muse) + fail types + which prompt fields fell back and why
  { const att = st.filter((x) => x.first); const fails = { taste: 0, placement: 0, clash: 0, model_error: 0 };
    for (const x of att) for (const t of x.first.types) fails[t] = (fails[t] || 0) + 1;
    out.first_pass = { attempted: att.length, passed_first: att.filter((x) => x.first.pass).length, rate: att.length ? +(att.filter((x) => x.first.pass).length / att.length).toFixed(3) : null, fails, preflight_blocked: st.filter((x) => x.preflightBlock).length, final_passed: st.filter((x) => x.rec.pass || (x.last && x.last.v.pass)).length };
    out.setting_log = st.map((x) => ({ id: x.rec.id, source: x.sl.scene.source, kind: x.sl.scene.kind, low: !!x.sl.scene.low, fell_back: x.sl.scene.fell_back || [] })); }
  for (const m of made) { if (m) { out.scenes.push(m); bill(m.cost); } }
  out.ms = Date.now() - t0;
  if (key) await env.KV.put(key, JSON.stringify(out), { expirationTtl: 86400 * 90 }).catch(() => { });
  return out;
}

// ---- 3. pop-up corner renders (the owner 12:02 PM): the real front of pack re-rendered by Seedream as a clean studio shot, made ONCE per gift
// from the audited front photo, cut out by the pop-up page like any packshot and used identically on all 4 steps. 1 render, 2 when two
// different corner products exist; the same light Haiku gate; fallback = the audited front photos.
// the two corner products the renders redraw: the first two DIFFERENT products of the label API's corner sources (route: cornerSourcesFor)
export function cornerPicks(fronts = []) {
  const picks = []; const seenP = new Set();
  for (const f of fronts || []) { const pk = f.product || f.url; if (seenP.has(pk)) continue; seenP.add(pk); picks.push(f); if (picks.length >= 2) break; }
  return picks;
}
export const CORNER_KEY = (pid) => 'design-lib:corners:' + pid;
export const CORNER_V = 5; // Dec 17 2026: renders must also pass the pop-up cut-out check (v4 pairs were not checked). v263: ONE corner render (the first product that passes), shared by all 4 pop-ups in the same corner
// v257 (the owner t593u, Taffy: 4 of 4 corner renders failed, 4.2c spent for nothing): the "front" photos Taffy has are loose candies
// spilling from a tube on white, and a candy close-up on a striped backdrop. The corner prompt asks Muse to keep a front-of-pack LABEL on a
// plain white ground, so Muse invented a pack + text and the Haiku gate (rightly) failed every render. A corner render now runs only
// from a source that IS a plain-ground packshot (measured in code on the photo's border ring), one attempt per corner, no regen;
// otherwise the pop-up uses the real audited front photos, as before. The saved budget goes to the scenes.
// t57 v260 (the owner t601u/t606u, rules CORNER-AI / CORNER-SOURCE): the corners are ALWAYS an AI (Muse) render of the real pack front. v257's
// "plain-ground source only" skip is gone: the audit now covers 6-8 photos per product and flags the PACK, so the source is the pack front
// (Taffy's tube was photo 4). A non-plain source gets the isolate prompt. The output is verified in CODE (STUDIO_JS: clean light ground,
// pack present = the subject fills a sane share of the frame) and by the light Haiku gate (right product, front-facing); one retry each.
// Both corners are REQUIRED work (reserved up front, never budget-gated). Fallback only after a true double failure, flagged:
// a code-verified plain front shot -> a pack cut-out on a brand-colour tile -> a decorative shape (no product). Never a scene.
export const CORNER_ATTEMPTS = 2;
export const CORNER_SRC = { tol: 24, onMin: 0.85, lightMin: 200 };
export function cornerSourceVerdict(m) {
  if (!m) return { pass: false, reasons: ['photo did not load'] };
  if (m.trans >= STUDIO.transMin) return { pass: true, reasons: [] };
  const ds = m.ds || []; const on = ds.filter((v) => v <= CORNER_SRC.tol).length / Math.max(1, ds.length);
  const hx = String(m.bg || '#000000'); const lum = (parseInt(hx.slice(1, 3), 16) + parseInt(hx.slice(3, 5), 16) + parseInt(hx.slice(5, 7), 16)) / 3;
  const r = [];
  if (on < CORNER_SRC.onMin) r.push('source ground not plain (' + Math.round(on * 100) + '% of the border on one colour): a scene / close-up, not a packshot');
  if (lum < CORNER_SRC.lightMin) r.push('source ground not light (' + hx + ')');
  return { pass: r.length === 0, reasons: r };
}
export function cornerPrompt(feedback = '', isolate = false) {
  if (isolate) return 'This reference image shows the real product PACK (it may sit on a busy or coloured ground, beside loose product pieces). Make ONE clean, realistic studio product photograph of ONLY this pack: the same packaging shape, colours and size ratio, front of pack facing the camera squarely, upright, centred, the whole pack in frame with space around it, nothing else in frame (no loose pieces, no props). PRESERVE THE PACK LABEL, LOGO AND ALL PRINTED TEXT EXACTLY as in the reference, letter for letter, crisp. Plain seamless pure white studio background, soft even light, a soft natural shadow under the pack. No people, no hands, no added text or graphics.' + (feedback ? ' Fix this from the last try: ' + feedback + '.' : '');
  return 'This reference image is the real product on a white canvas. Make ONE clean, realistic studio product photograph of EXACTLY this product: the same packaging shape, colours and size ratio, front of pack facing the camera squarely, upright, centred, the whole product in frame with space around it. PRESERVE THE PACK LABEL, LOGO AND ALL PRINTED TEXT EXACTLY as in the reference, letter for letter, crisp. Plain seamless pure white background (#FFFFFF) with only a soft natural contact shadow under the product. Soft natural light, the product in sharp focus. No props, no people, no hands, no added text, no border.' + (feedback ? ' IMPORTANT, the last attempt failed because: ' + feedback + ' Fix exactly that.' : '');
}
const CORNER_GATE = 'You check an AI product render that will sit in the corner of a website pop-up. A: the real product. B: the render. Pass it if it looks good at first glance; small blur or a smudged small word is fine. Fail only when it is clearly wrong: not the same product, the logo or product name badly wrong, not front-facing, a busy or coloured background instead of plain white, people or hands, added text. Return {"looks_good":bool,"product_recognisable":bool,"name_badly_wrong":bool,"front_facing":bool,"plain_background":bool,"people":bool,"added_text":bool,"score":0-10}.';
export function cornerVerdict(j) {
  if (!j || typeof j !== 'object') return { pass: false, reasons: ['check reply unreadable'], score: 0 };
  const r = [];
  if (j.looks_good === false) r.push('does not look good');
  if (j.product_recognisable === false) r.push('product wrong or unrecognisable');
  if (j.name_badly_wrong === true) r.push('logo or name badly wrong');
  if (j.front_facing === false) r.push('not front-facing');
  if (j.plain_background === false) r.push('background not plain');
  if (j.people === true) r.push('people or hands');
  if (j.added_text === true) r.push('added text');
  return { pass: r.length === 0, reasons: r, score: Math.max(0, Math.min(10, +j.score || 0)) };
}
// v260: the share of the frame the subject (pack) covers: pixels clearly off the border-median ground, measured in the page
export const FILL_JS = `async (src) => {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('render did not load')); i.src = src; });
  const N = 96, M = Math.max(8, Math.round(N * img.naturalHeight / img.naturalWidth));
  const c = document.createElement('canvas'); c.width = N; c.height = M; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, N, M);
  const d = x.getImageData(0, 0, N, M).data; const ring = [];
  for (let i = 0; i < N; i++) { for (const j of [0, M - 1]) { const q = (j * N + i) * 4; ring.push([d[q], d[q + 1], d[q + 2]]); } }
  const med = (k) => { const v = ring.map((p) => p[k]).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
  const bg = [med(0), med(1), med(2)]; let on = 0, minX = N, maxX = 0, minY = M, maxY = 0;
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const q = (j * N + i) * 4; if (Math.abs(d[q] - bg[0]) + Math.abs(d[q + 1] - bg[1]) + Math.abs(d[q + 2] - bg[2]) > 60) { on++; if (i < minX) minX = i; if (i > maxX) maxX = i; if (j < minY) minY = j; if (j > maxY) maxY = j; } }
  return { share: +(on / (N * M)).toFixed(3), cx: on ? +(((minX + maxX) / 2) / N).toFixed(3) : null, h: on ? +((maxY - minY + 1) / M).toFixed(3) : 0 };
}`;
// v260: code check of a corner RENDER (STUDIO_JS measurement of the output): the border ring is one light plain colour (clean ground)
export function cornerRenderVerdict(m, fill = null) {
  if (!m) return { pass: false, reasons: ['render did not load'] };
  if (fill && (fill.share < 0.06 || fill.h < 0.3)) return { pass: false, reasons: ['pack not present / too small in the render (' + Math.round(fill.share * 100) + '% of the frame)'] };
  if (fill && fill.share > 0.85) return { pass: false, reasons: ['render is not an isolated pack (subject fills ' + Math.round(fill.share * 100) + '%)'] };
  if (fill && fill.cx != null && Math.abs(fill.cx - 0.5) > 0.22) return { pass: false, reasons: ['pack not centred (front-facing studio shot expected)'] };
  const ds = m.ds || []; const on = ds.filter((v) => v <= CORNER_SRC.tol).length / Math.max(1, ds.length);
  const hx = String(m.bg || '#000000'); const lum = (parseInt(hx.slice(1, 3), 16) + parseInt(hx.slice(3, 5), 16) + parseInt(hx.slice(5, 7), 16)) / 3;
  const r = [];
  if (m.trans < STUDIO.transMin && on < 0.9) r.push('render ground not clean (' + Math.round(on * 100) + '% of the border plain)');
  if (m.trans < STUDIO.transMin && lum < 215) r.push('render ground not light (' + hx + ')');
  if (on >= 0.999 && (m.ds || []).every((v) => v === 0) && m.w && m.w < 64) r.push('blank render');
  return { pass: r.length === 0, reasons: r };
}
// Dec 17 2026 (Rise Bar: the corner render passed here, then the pop-up page's own cut-out rejected it and both corners shipped
// empty). A corner render is accepted only if it also passes the pop-up page's cut-out check: the same cleanCutout, at the same
// 640px working size, plus the page's aspect filter (popup/index.js process + lib-src pickCorners). A render that fails is a failed
// attempt, so the ladder moves on (retry, next product, then the prompt-only render) instead of handing the page a render it drops.
export const CORNER_CUTOUT_JS = `async (src) => {
${POPUP_LIB_SRC}
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('render did not load')); i.src = src; });
  const s = Math.min(1, 640 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(8, Math.round(img.naturalWidth * s)), h = Math.max(8, Math.round(img.naturalHeight * s));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
  let pix; try { pix = x.getImageData(0, 0, w, h); } catch (e) { return { ok: false, reason: 'image pixels unreadable' }; }
  const r = cleanCutout(pix.data, w, h);
  if (!r.ok) return { ok: false, reason: r.reason || 'cut-out failed' };
  const b = r.box, aspect = (b.x1 - b.x0 + 3) / (b.y1 - b.y0 + 3);
  if (!(aspect >= POPUP_CFG.minAspect && aspect <= POPUP_CFG.maxAspect)) return { ok: false, reason: 'aspect ' + aspect.toFixed(2), fill: r.fill };
  return { ok: true, fill: r.fill, aspect: aspect };
}`;
export async function cornerCutoutCheck(page, dataUrl) {
  const r = await page.evaluate('(' + CORNER_CUTOUT_JS + ')(' + JSON.stringify(dataUrl) + ')').catch((e) => ({ ok: false, reason: 'cut-out check did not run: ' + String(e && e.message || e).slice(0, 80) }));
  // only a real verdict rejects; a page that cannot answer (no result) leaves the earlier checks in charge
  return r && typeof r.ok === 'boolean' ? r : { ok: true, skipped: true };
}
// fronts: [{ url, product }] audited front photos, best first (route: cornerPoolFor); page: an open Browser page (the pop-up's)
export async function makeCorners(env, { p, fronts = [], page, origin = '', putImage, force = false, allow = () => true } = {}) {
  const key = p && p.id ? CORNER_KEY(p.id) : null;
  // rebuild: a stored pair is reused only when it was made from the SAME label-picked sources (a changed source list renders fresh)
  const srcKey = cornerPicks(fronts).map((f) => String(f.url || '').split('?')[0]).join('|');
  if (key && !force) { const hit = await env.KV.get(key, { type: 'json' }).catch(() => null); if (hit && hit.v === CORNER_V && hit.src_key === srcKey) return { ...hit, reused: true, cost: 0 }; }
  const out = { v: CORNER_V, model: SEEDREAM_MODEL, corners: [], cost: 0, errors: [], src_key: srcKey };
  if (!env.OPENROUTER_API_KEY || !page) { out.errors.push('no key or page'); return out; }
  // v263 (the owner 11:06 AM): ONE corner product, the SAME render on all four pop-ups in the same position. Ladder: the first product's render
  // (2 attempts), then the next product's render (2 attempts); the route then falls back to the prompt-only render. Never a real photo.
  const picks = cornerPicks(fronts);
  for (const f of picks) {
    if (out.corners.some((c) => c.pass)) break;
    const rec = { product: f.product || null, src: f.url, pass: false, attempts: 0, reasons: [], cost: 0 };
    void allow; // v260: both corners are required work (reserved up front by requiredEstimate), never budget-gated
    try {
      const hi = await kvImage(env, thumbUrl(f.url, 1200), origin); if (!hi) throw new Error('front photo did not load');
      const src = 'data:' + (sniffB64(hi.b64) || hi.mime) + ';base64,' + hi.b64;
      const sm = await page.evaluate('(' + STUDIO_JS + ')(' + JSON.stringify(src) + ')').catch(() => null);
      const sv = cornerSourceVerdict(sm);
      rec.source_plain = sv.pass; // v260: recorded for the fallback ladder; a non-plain source is still rendered (isolate prompt)
      const g = await page.evaluate('(' + GUIDE_JS + ')(' + JSON.stringify(src) + ',1024,1024,0.56,0.8,0.9)');
      let feedback = '';
      for (let n = 0; n < CORNER_ATTEMPTS; n++) {
        rec.attempts++;
        const gen = await callKitImage(env, { model: SEEDREAM_MODEL, prompt: cornerPrompt(feedback, !sv.pass), refDataUrl: g.jpeg, aspect: '1:1' });
        rec.cost += gen.cost || 0;
        if (gen.error) { rec.reasons = ['image model: ' + gen.error.slice(0, 100)]; if (!(gen.cost > 0)) rec.zero_fail = (rec.zero_fail || 0) + 1; continue; }
        // code verification of the render: clean light ground and a pack that fills a sane share of the frame
        const om = await page.evaluate('(' + STUDIO_JS + ')(' + JSON.stringify('data:' + (sniffB64(gen.b64) || 'image/jpeg') + ';base64,' + gen.b64) + ')').catch(() => null);
        const fm = await page.evaluate('(' + FILL_JS + ')(' + JSON.stringify('data:' + (sniffB64(gen.b64) || 'image/jpeg') + ';base64,' + gen.b64) + ')').catch(() => null);
        const ov = cornerRenderVerdict(om, fm); rec.fill = fm;
        if (!ov.pass) { rec.reasons = ov.reasons; feedback = ov.reasons.join('; '); continue; }
        const content = [{ type: 'text', text: 'A: the real product. B: the render.' }, { type: 'image_url', image_url: { url: g.jpeg } }, { type: 'image_url', image_url: { url: 'data:' + (sniffB64(gen.b64) || 'image/jpeg') + ';base64,' + gen.b64 } }];
        const c = await strictCall(env, { system: CORNER_GATE, content, maxTokens: 12000, timeoutMs: 60000, label: 'corner-gate', validate: (j) => typeof j.looks_good === 'boolean' ? true : 'no looks_good' });
        rec.cost += c.cost || 0;
        const v = cornerVerdict(c.json); rec.reasons = v.reasons; rec.score = v.score;
        if (v.pass) {
          const cut = await cornerCutoutCheck(page, 'data:' + (sniffB64(gen.b64) || 'image/jpeg') + ';base64,' + gen.b64);
          rec.cutout = cut;
          if (!cut.ok) { rec.reasons = ['pop-up cut-out would reject it: ' + cut.reason]; feedback = rec.reasons[0]; continue; }
          const bytes = b64ToBytes(gen.b64); rec.url = await putImage(env, bytes, sniffMimeBytes(bytes) || 'image/jpeg'); rec.pass = true; break;
        }
        feedback = v.reasons.join('; ');
      }
    } catch (e) { rec.reasons = [String(e && e.message || e).slice(0, 100)]; }
    rec.cost = +rec.cost.toFixed(5); out.cost = +(out.cost + rec.cost).toFixed(5);
    out.corners.push(rec);
  }
  if (key) await env.KV.put(key, JSON.stringify(out), { expirationTtl: 86400 * 90 }).catch(() => { });
  return out;
}

// ---- 3b. the LAST corner rung (rebuild, Liquid Plus: blank corners). No usable real single-product photo is left (the catalogue only has a
// gift card / merch, or no photo passed the labels), so there is no reference to redraw: Muse (the only image model) renders the brand's
// product from its identity (what it sells, its colours) and its product names alone. Two different compositions, so the two corners
// never repeat one image. Never text (no words, letters, logos or labels in the render, checked by code + the light Haiku gate), never empty.
export const PROMPT_CORNER_V = 3; // Dec 17 2026: prompt-only renders must also pass the pop-up cut-out check. v263: one single-product composition (was two variants)
export const PROMPT_CORNER_KEY = (pid) => 'design-lib:corners-prompt:' + pid;
const NOT_A_PRODUCT = /gift ?card|e-?gift|merch|t-?shirt|hoodie|\bhat\b|\bcap\b|sticker|tote/i;
const oneLine = (s, n) => String(s || '').replace(/<[^>]+>/g, ' ').replace(/[\u00ae\u2122]/g, '').replace(/\s+/g, ' ').trim().slice(0, n).replace(/\s+\S*$/, (m) => (String(s || '').length > n ? '' : m));
export function promptCornerBrief(p, cat) {
  const t = (p && p.theme) || {};
  const names = ((cat && cat.products) || []).map((x) => x && (x.name || x.title)).filter((n) => n && !NOT_A_PRODUCT.test(n)).map((n) => oneLine(n, 60)).slice(0, 3);
  const hex = (c) => (/^#[0-9a-f]{6}$/i.test(String(c || '')) ? String(c).toUpperCase() : null);
  const col = t.colors || {};
  const colours = [...new Set([hex(col.primary), hex(col.accent), hex(col.surface)].filter(Boolean))].slice(0, 3);
  return { brand: oneLine(p && (p.brand_name || t.name), 60), what: oneLine(t.description || t.tagline || (t.about_text || ''), 240), names, colours };
}
export function promptCornerPrompt(b, variant = 0, feedback = '') {
  void variant;
  const subject = b.names.length ? 'the brand\'s own product "' + b.names[0] + '"' : 'the brand\'s own product';
  const shot = 'ONE single product pack standing upright, the front facing the camera squarely, centred (one item only, never several items, a stack or a mix)';
  return 'A clean, realistic studio product photograph for ' + (b.brand || 'a consumer brand') + (b.what ? ' (' + b.what + ')' : '') + '. Show ' + subject + ' as ' + shot
    + ', the whole product in frame with space around it, on a plain seamless white background with a soft natural shadow.'
    + (b.colours.length ? ' The packaging uses the brand colours ' + b.colours.join(', ') + '.' : '')
    + ' Plain unlabelled packaging: absolutely no text, no letters, no numbers, no logos, no labels, no watermark. No people, no hands, no props, no scenery.'
    + (feedback ? ' Fix this from the last try: ' + feedback + '.' : '');
}
const PROMPT_CORNER_GATE = 'You check one AI product render that will sit in the corner of a website pop-up. Pass it if it looks good at first glance; a small blur is fine. Reply JSON {"looks_good": bool, "product_like": bool, "added_text": bool, "people": bool, "plain_background": bool, "score": 0-10}. product_like: it reads as a real, single packaged consumer product. added_text: ANY readable words, letters, numbers or a logo anywhere in the image. people: any person, face or hand. plain_background: one plain light background.';
export function promptCornerVerdict(j) {
  if (!j || typeof j !== 'object') return { pass: false, reasons: ['check reply unreadable'], score: 0 };
  const r = [];
  if (j.looks_good === false) r.push('does not look good');
  if (j.product_like === false) r.push('not a clear product');
  if (j.added_text === true) r.push('text or a logo in the render');
  if (j.people === true) r.push('people or hands');
  if (j.plain_background === false) r.push('background not plain');
  return { pass: r.length === 0, reasons: r, score: Math.max(0, Math.min(10, +j.score || 0)) };
}
export async function makePromptCorners(env, { p, cat, page, putImage, force = false, fetchImpl = null } = {}) {
  const brief = promptCornerBrief(p, cat);
  const srcKey = JSON.stringify(brief);
  const key = p && p.id ? PROMPT_CORNER_KEY(p.id) : null;
  if (key && !force) { const hit = await env.KV.get(key, { type: 'json' }).catch(() => null); if (hit && hit.v === PROMPT_CORNER_V && hit.src_key === srcKey) return { ...hit, reused: true, cost: 0 }; }
  const out = { v: PROMPT_CORNER_V, model: SEEDREAM_MODEL, corners: [], cost: 0, src_key: srcKey, brief };
  if (!env || !env.OPENROUTER_API_KEY || !page) { out.error = 'no key or page'; return out; }
  // v263: one corner product -> one prompt-only composition (the old second variant, two packs side by side, only existed to give the
  // second corner a different image, and a multi-pack render is how a mixed stack reached a corner)
  for (const variant of [0]) {
    const rec = { product: 'prompt-' + variant, src: null, prompt_only: true, pass: false, attempts: 0, reasons: [], cost: 0 };
    let feedback = '';
    try {
      for (let n = 0; n < CORNER_ATTEMPTS; n++) {
        rec.attempts++;
        const gen = await callKitImage(env, { model: SEEDREAM_MODEL, prompt: promptCornerPrompt(brief, variant, feedback), aspect: '1:1', ...(fetchImpl ? { fetchImpl } : {}) });
        rec.cost += gen.cost || 0;
        if (gen.error) { rec.reasons = ['image model: ' + String(gen.error).slice(0, 100)]; continue; }
        const data = 'data:' + (sniffB64(gen.b64) || 'image/jpeg') + ';base64,' + gen.b64;
        const om = await page.evaluate('(' + STUDIO_JS + ')(' + JSON.stringify(data) + ')').catch(() => null);
        const fm = await page.evaluate('(' + FILL_JS + ')(' + JSON.stringify(data) + ')').catch(() => null);
        const ov = cornerRenderVerdict(om, fm); rec.fill = fm;
        if (!ov.pass) { rec.reasons = ov.reasons; feedback = ov.reasons.join('; '); continue; }
        const c = await strictCall(env, { system: PROMPT_CORNER_GATE, content: [{ type: 'text', text: 'The render:' }, { type: 'image_url', image_url: { url: data } }], maxTokens: 12000, timeoutMs: 60000, label: 'corner-prompt-gate', validate: (j) => (typeof j.looks_good === 'boolean' ? true : 'no looks_good'), ...(fetchImpl ? { fetchImpl } : {}) });
        rec.cost += c.cost || 0;
        const v = promptCornerVerdict(c.json); rec.reasons = v.reasons; rec.score = v.score;
        if (v.pass) {
          const cut = await cornerCutoutCheck(page, data);
          rec.cutout = cut;
          if (!cut.ok) { rec.reasons = ['pop-up cut-out would reject it: ' + cut.reason]; feedback = rec.reasons[0]; continue; }
          const bytes = b64ToBytes(gen.b64); rec.url = await putImage(env, bytes, sniffMimeBytes(bytes) || 'image/jpeg'); rec.pass = true; break;
        }
        feedback = v.reasons.join('; ');
      }
    } catch (e) { rec.reasons = [String(e && e.message || e).slice(0, 100)]; }
    rec.cost = +rec.cost.toFixed(5); out.cost = +(out.cost + rec.cost).toFixed(5);
    out.corners.push(rec);
  }
  if (key && out.corners.some((c) => c.pass)) await env.KV.put(key, JSON.stringify(out), { expirationTtl: 86400 * 90 }).catch(() => { });
  return out;
}
