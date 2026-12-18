// t57 (the owner, 12:37 PM): ADMIN-ONLY image-model comparison for D100 hero scenes. Test route only: writes KV keys under "test:" and nothing else; the
// production D100 pipeline (scene-kit makeScenes / makeCorners, route.js) is untouched.
//   POST /api/design/library/seedream-test/compare { prospect_id, product_title?, models?: [<=3 ids], settings?: 1-3 }  -> NDJSON, last line { result }
//   GET  /api/design/library/seedream-test/compare/<prospect_id>/<name>.(png|jpg|json)
// Every model gets the SAME layout-guide reference (GUIDE_JS canvas) and the SAME scenePromptV2 prompt per setting, sent with the same
// image-API parameters (input_references, 1K, 2:3). Each scene is judged exactly like production (v253): pack position measured in CODE
// (scene-kit PLACE_JS, one Browser session), then the Haiku taste gate + gateVerdict. No regens.
// An errored generation is retried ONCE. Cost = the API response's usage.cost, or null when the response has none (never estimated).
import { b64ToBytes } from './image-kit.js';
import { buildCatalogue } from './catalogue.js';
import { kvImage } from './review.js';
import { thumbUrl } from '../../assets/rank-view.js';
import { withBrowser } from '../../browser.js';
import { getProspect } from '../../db.js';
import { chooseSettings, preflightScene, guideCheck, safeFor, DEFAULT_MOOD } from './scene-setting.js';
import { GUIDE_JS, GUIDE, candidatePhotos, sniffMime } from './hero-seedream.js';
import { scenePromptV2, gate, gateVerdict, measurePlacements, settingClash, settingCtx, failTypes } from './scene-kit.js';
import { sniffB64 } from './haiku.js';

export const CMP_PREFIX = 'test:modelcmp:';
export const CMP_MODELS = ['tencent/hy-image-v3.5-preview', 'black-forest-labs/flux-3-1-image', 'meta/muse-image'];
const ALLOWED = new Set([...CMP_MODELS, 'bytedance-seed/seedream-5-0-flash']);

// the image call, same body as callKitImage; also returns the raw usage so a missing cost is visible
export async function imageCall(env, { model, prompt, refDataUrl, aspect = '2:3' }) {
  const body = { model, prompt, resolution: '1K', aspect_ratio: aspect, input_references: [{ type: 'image_url', image_url: { url: refDataUrl } }] };
  const t0 = Date.now();
  try {
    const r = await fetch('https://openrouter.ai/api/v1/images', { method: 'POST', headers: { Authorization: 'Bearer ' + env.OPENROUTER_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(150000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { error: 'http ' + r.status + ': ' + JSON.stringify(j).slice(0, 220), ms: Date.now() - t0 };
    const d = (j.data || [])[0] || {};
    let b64 = d.b64_json || null;
    if (!b64 && d.url && /^data:/.test(d.url)) { const m = d.url.match(/^data:([^;]+);base64,(.*)$/); if (m) b64 = m[2]; }
    if (!b64) return { error: 'no image in response: ' + JSON.stringify(j).slice(0, 200), ms: Date.now() - t0 };
    const u = j.usage || null; const cost = u && u.cost != null && Number.isFinite(Number(u.cost)) ? Number(u.cost) : null;
    return { b64, cost, usage: u, ms: Date.now() - t0 };
  } catch (e) { return { error: String((e && e.message) || e).slice(0, 200), ms: Date.now() - t0 }; }
}

export async function modelCompare(env, body, origin, beat = () => { }) {
  const t0 = Date.now(); const pid = String(body.prospect_id || '');
  const models = (Array.isArray(body.models) && body.models.length ? body.models : CMP_MODELS).filter((m) => ALLOWED.has(m)).slice(0, 3);
  const nSet = Math.max(1, Math.min(3, Number(body.settings) || 3));
  const res = { prospect_id: pid, ok: false, models, regens: 0, retries: 0, scenes: [], cost: { images: 0, gates: 0, missing_cost: 0 } };
  if (!env.OPENROUTER_API_KEY) return { ...res, error: 'no OpenRouter key' };
  const p = await getProspect(env, pid); if (!p) return { ...res, error: 'prospect not found' };
  res.brand = p.brand_name;
  const cat = buildCatalogue(p, {});
  const cands = candidatePhotos(cat, { maxProducts: 12, perProduct: 1 });
  const want = String(body.product_title || '').toLowerCase();
  const pick = (want && cands.find((c) => String(c.product).toLowerCase() === want)) || (!want && cands[0]) || null;
  if (!pick) return { ...res, error: 'product not found among clean front candidates: ' + cands.map((c) => c.product).join(' | ') };
  res.product = { name: pick.product, type: pick.type, photo: pick.url };
  const hi = await kvImage(env, thumbUrl(pick.url, 1200), origin); if (!hi) return { ...res, error: 'product photo could not be loaded' };
  const src = 'data:' + (sniffB64(hi.b64) || hi.mime) + ';base64,' + hi.b64;
  beat('building the layout guide');
  const g = await withBrowser(env, async (browser) => {
    const page = await browser.newPage();
    try { await page.setContent('<html><body></body></html>'); return await page.evaluate('(' + GUIDE_JS + ')(' + JSON.stringify(src) + ',' + GUIDE.w + ',' + GUIDE.h + ',' + GUIDE.wFrac + ',' + GUIDE.maxHFrac + ',' + GUIDE.bottomFrac + ')'); }
    finally { try { await page.close(); } catch (e) { } }
  });
  res.guide = { top_pct: g.top_pct, box: g.box };
  await env.KV.put(CMP_PREFIX + pid + ':guide', b64ToBytes(g.jpeg.split(',')[1]), { metadata: { ct: 'image/jpeg' }, expirationTtl: 86400 * 7 });
  const bp = (p.theme && p.theme.colors) || {};
  const palette = [bp.accent, bp.bg, bp.background, bp.primary].filter((x) => /^#[0-9a-f]{6}$/i.test(String(x || ''))).filter((x, i, a) => a.indexOf(x) === i).join(', ');
  // v254b: the SAME path as a real gift: DeepSeek writes setting / bg / angle / mood from the brand identity + ICP, code validates every field
  const pr0 = ((cat.products || []).find((q) => q && q.id === pick.id)) || {}; const sc0 = settingCtx(p, cat);
  const cs = await chooseSettings(env, { brand: sc0.brand, identity: sc0.identity, icp: sc0.icp, scenes: Array.from({ length: nSet }, (_, i) => ({ name: pick.product, description: pr0.description || '', storeType: pick.type || pr0.type || '', covers: ['W' + (i + 1)] })) });
  const settings = cs.scenes.map((x, i) => { const pf = preflightScene(x); if (!pf.length) return x; return { ...x, ...safeFor(x.kind, i), source: 'rule', angle: '', mood: DEFAULT_MOOD, fell_back: [...(x.fell_back || []), ...pf.map((f) => ({ ...f, stage: 'preflight' }))] }; });
  res.setting_cost = cs.cost; res.setting_error = cs.error; res.setting_log = settings.map((x, i) => ({ n: i + 1, source: x.source, kind: x.kind, low: !!x.low, fell_back: x.fell_back || [], mood: x.mood, angle: x.angle }));
  res.guide_check = guideCheck(g);
  res.settings = settings.map((s, i) => ({ n: i + 1, id: s.id, text: s.scene, bg: s.bg, source: s.source }));
  const jobs = []; models.forEach((m, mi) => settings.forEach((s, si) => jobs.push({ m, mi, s, si })));
  beat('generating ' + jobs.length + ' scenes in parallel');
  if (!res.guide_check.ok) { res.error = 'pre-flight blocked: ' + res.guide_check.why.join('; '); return res; } // no Muse call on a bad guide
  const out = await Promise.all(jobs.map(async (j) => {
    const prompt = scenePromptV2({ scene: j.s, palette });
    const rec = { model: j.m, setting_n: j.si + 1, setting: j.s.scene, setting_id: j.s.id, tries: 0, error: null, cost: null, cost_missing: false, ms: null, gate: null, verdict: null, name: 'm' + (j.mi + 1) + 's' + (j.si + 1) };
    let gen = null;
    for (let n = 0; n < 2; n++) { rec.tries++; gen = await imageCall(env, { model: j.m, prompt, refDataUrl: g.jpeg }); if (gen.cost != null) rec.cost = (rec.cost || 0) + gen.cost; if (!gen.error) break; rec.error = gen.error; }
    rec.ms = gen && gen.ms; rec.usage = gen && gen.usage || null;
    if (!gen || gen.error) { rec.verdict = { pass: false, reasons: ['image model error: ' + String(gen && gen.error).slice(0, 160)], score: 0 }; return rec; }
    rec.error = null; rec.cost_missing = gen.cost == null;
    const bytes = b64ToBytes(gen.b64); const mime = sniffMime(bytes) || 'image/jpeg'; rec.mime = mime; rec.bytes = bytes.length;
    await env.KV.put(CMP_PREFIX + pid + ':' + rec.name, bytes, { metadata: { ct: mime }, expirationTtl: 86400 * 7 });
    rec._b64 = gen.b64;
    return rec;
  }));
  const got = out.filter((r) => r._b64);
  beat('measuring product placement in code');
  try {
    await withBrowser(env, async (browser) => {
      const page = await browser.newPage();
      try { await page.setContent('<html><body></body></html>'); for (const r of got) r._place = (await measurePlacements(page, g.jpeg, g.box, ['data:' + (sniffB64(r._b64) || 'image/jpeg') + ';base64,' + r._b64]))[0]; }
      finally { try { await page.close(); } catch (e) { } }
    });
  } catch (e) { res.place_error = String(e && e.message || e).slice(0, 120); }
  beat('Haiku taste gates');
  await Promise.all(got.map(async (r) => {
    const chk = await gate(env, g.jpeg, r._b64);
    r.gate_cost = chk.cost || 0; r.gate = chk.json || null; r.gate_error = chk.error || null; r.place = r._place || null;
    const s = settings[r.setting_n - 1];
    r.verdict = gateVerdict(chk.json, { place: r._place, clash: settingClash(s.kind, s.scene), minTop: s.low ? 0.56 : undefined });
    delete r._b64; delete r._place;
  }));
  { const f = { taste: 0, placement: 0, clash: 0, model_error: 0 }; let ok1 = 0; for (const r of out) { if (r.verdict && r.verdict.pass) ok1++; else for (const t of failTypes(r.verdict ? r.verdict.reasons : ['image model'])) f[t] = (f[t] || 0) + 1; } res.first_pass = { attempted: out.length, passed_first: ok1, fails: f }; }
  res.scenes = out; res.retries = out.reduce((a, r) => a + (r.tries - 1), 0);
  res.cost.images = +out.reduce((a, r) => a + (r.cost || 0), 0).toFixed(5); res.cost.gates = +out.reduce((a, r) => a + (r.gate_cost || 0), 0).toFixed(5); res.cost.missing_cost = out.filter((r) => r.cost_missing).length;
  res.cost.total = +(res.cost.images + res.cost.gates).toFixed(5);
  res.ok = true; res.ms = Date.now() - t0;
  await env.KV.put(CMP_PREFIX + pid + ':json', JSON.stringify(res), { expirationTtl: 86400 * 7 });
  return res;
}

export async function modelCompareRoute(req, env, url) {
  const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  const m = url.pathname.match(/^\/api\/design\/library\/seedream-test\/compare\/([a-z0-9]{6,20})\/(guide|json|m[1-3]s[1-3])\.(png|jpg|json)$/);
  if (m && req.method === 'GET') {
    if (m[2] === 'json') { const j = await env.KV.get(CMP_PREFIX + m[1] + ':json', { type: 'text' }); return j ? new Response(j, { headers: { 'content-type': 'application/json' } }) : json({ error: 'not found' }, 404); }
    const got = await env.KV.getWithMetadata(CMP_PREFIX + m[1] + ':' + m[2], { type: 'arrayBuffer' });
    if (!got || !got.value) return json({ error: 'not found' }, 404);
    return new Response(got.value, { headers: { 'content-type': (got.metadata && got.metadata.ct) || 'image/jpeg', 'cache-control': 'no-store' } });
  }
  if (req.method !== 'POST') return json({ error: 'POST { prospect_id, product_title?, models?, settings? }' }, 405);
  const body = await req.json().catch(() => ({}));
  if (!/^[a-z0-9]{6,20}$/.test(String(body.prospect_id || ''))) return json({ error: 'prospect_id required' }, 400);
  const { readable, writable } = new TransformStream(); const w = writable.getWriter(); const enc = new TextEncoder();
  const write = (o) => w.write(enc.encode(JSON.stringify(o) + '\n')).catch(() => { });
  (async () => {
    await write({ status: 'running' });
    const hb = setInterval(() => write({ heartbeat: new Date().toISOString() }), 8000);
    try { await write({ result: await modelCompare(env, body, url.origin, (s) => write({ step: s })) }); }
    catch (e) { await write({ result: { ok: false, error: String((e && e.message) || e).slice(0, 300) } }); }
    finally { clearInterval(hb); await w.close().catch(() => { }); }
  })();
  return new Response(readable, { status: 202, headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' } });
}
