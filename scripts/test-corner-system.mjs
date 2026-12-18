// Dec 17 2026 (Rise Bar pop-up corners): single-flavour multipacks are not bundles; a pale product survives the pop-up
// cut-out; a corner render that the pop-up cut-out would reject is not accepted (the ladder moves on); a pop-up step missing a
// corner is a real self-QA failure. Offline: no network, model or browser.
import { bundleDataSignals, assetIndex } from '../src/assets/label-api.js';
import { POPUP_LIB_SRC } from '../src/templates/popup/lib-src.js';
import { makeCorners } from '../src/design/library/scene-kit.js';
import { renderLibraryPopups } from '../src/design/library/render-popups.js';

let n = 0, fails = 0;
const ok = (c, m) => { n++; if (c) console.log('ok - ' + m); else { fails++; console.log('FAIL ' + m); } };

// ---------- 1. bundles: a pack count alone is a single-flavour multipack ----------
{
  const b = (title, extra = {}) => bundleDataSignals({ title, ...extra }).yes;
  ok(!b('Almond Honey Protein Bars (12 pack)'), '"Almond Honey Protein Bars (12 pack)" is a single-flavour multipack, not a bundle');
  ok(!b('Rise Bar Protein Bar 4 pack') && !b('Protein Bars - 24 pack') && !b('Cold Brew 12-Pack'), '"4 pack", "24 pack", "12-Pack" alone are not bundles');
  ok(!b('Protein Bars', { tags: ['12 Pack'] }), 'a "12 Pack" tag alone is not a bundle');
  ok(b('Variety Pack (12 pack)'), '"Variety Pack (12 pack)" is a bundle');
  ok(b('Starter Bundle') && b('Protein Bar Starter Kit'), '"Starter Bundle" and a starter kit are bundles');
  ok(b('Protein Bar Duo') && b('Best Seller Trio'), '"Duo" and "Trio" are bundles');
  ok(b('Mixed 12 pack') && b('Protein Bars Variety 6 pack'), 'mixed / variety multipacks are bundles');
  ok(b('Fruity Combo - 3 Tube Box', { type: 'GOAT', tags: ['3 Tubes', 'Combined Boxes'] }), '"Fruity Combo - 3 Tube Box" stays a bundle');
  ok(!b('Original 4 oz Phin Filter', { tags: ['Single items'] }), '"4 oz" is still a size, not a pack count');
  const man = { products: [
    { id: 'bars', title: 'Almond Honey Protein Bars (12 pack)', photos: [] },
    { id: 'var', title: 'Protein Bar Variety Pack (12 pack)', photos: [] },
    { id: 'pwd', title: 'Chocolate Protein Powder', photos: [] },
  ] };
  const ix = assetIndex(man, new Map());
  const singles = ix.singleProducts ? ix.singleProducts().map((p) => p.id) : null;
  ok(!ix.isBundleProduct('bars') && ix.isBundleProduct('var') && !ix.isBundleProduct('pwd'), 'label index: the 12-pack bars are a single product, the variety pack is a bundle' + (singles ? ' (singles: ' + singles.join(',') + ')' : ''));
}

// ---------- 2. cut-out: a pale / white pouch on white keeps its body ----------
{
  const L = new Function(POPUP_LIB_SRC + ';return { cleanCutout };')();
  function pale() { // 240x300 white ground, pale pouch (rgb ~222) with soft side ramps, tan top band, dark label block, soft floor shadow
    const w = 240, h = 300, px = new Uint8ClampedArray(w * h * 4);
    const set = (x, y, c) => { const i = (y * w + x) * 4; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) set(x, y, [255, 255, 255]);
    for (let y = 60; y < 250; y++) for (let x = 70; x < 170; x++) {
      let c = [222, 220, 214];
      if (x < 76) { const t = (x - 70) / 6; c = [Math.round(250 - 28 * t), Math.round(250 - 30 * t), Math.round(250 - 36 * t)]; }
      if (x >= 164) { const t = (169 - x) / 6; c = [Math.round(250 - 28 * t), Math.round(250 - 30 * t), Math.round(250 - 36 * t)]; }
      set(x, y, c);
    }
    for (let y = 60; y < 80; y++) for (let x = 70; x < 170; x++) set(x, y, [190, 162, 148]);
    for (let y = 110; y < 200; y++) for (let x = 85; x < 155; x++) set(x, y, [60, 58, 56]);
    for (let y = 250; y < 258; y++) for (let x = 60; x < 185; x++) set(x, y, [236, 236, 234]);
    return { w, h, px };
  }
  const { w, h, px } = pale(); const r = L.cleanCutout(px, w, h);
  ok(r.ok && r.fill >= 0.65, 'pale pouch: the cut-out passes (' + (r.ok ? 'fill ' + r.fill.toFixed(2) : r.reason) + ')');
  const a = (x, y) => px[(y * w + x) * 4 + 3];
  ok(a(73, 150) > 16 && a(166, 150) > 16 && a(120, 90) > 16 && a(120, 230) > 16, 'pale pouch: the pale sides, top and bottom of the pouch stay opaque (no holes eaten)');
  ok(r.ok && r.box.x0 <= 72 && r.box.x1 >= 167 && r.box.y1 >= 245, 'pale pouch: the silhouette box covers the whole pouch ' + JSON.stringify(r.box));
  ok(a(5, 5) === 0 && a(230, 290) === 0, 'pale pouch: the white ground is still removed');
  // the studio floor shadow of a normal product is still removed (test-popup-templates synth)
  const w2 = 120, h2 = 160, p2 = new Uint8ClampedArray(w2 * h2 * 4);
  for (let i = 0; i < w2 * h2; i++) { p2[i * 4] = 244; p2[i * 4 + 1] = 240; p2[i * 4 + 2] = 232; p2[i * 4 + 3] = 255; }
  const set2 = (x, y, c) => { const i = (y * w2 + x) * 4; p2[i] = c[0]; p2[i + 1] = c[1]; p2[i + 2] = c[2]; p2[i + 3] = 255; };
  for (let y = 20; y < 120; y++) for (let x = 40; x < 80; x++) set2(x, y, [190 + (x % 3), 40, 55]);
  for (let y = 120; y < 132; y++) for (let x = 30; x < 100; x++) if ((x - 30) < 70 - (y - 120) * 3) set2(x, y, [208, 202, 194]);
  const r2 = L.cleanCutout(p2, w2, h2);
  ok(r2.ok && r2.box.y1 <= 124, 'a normal product keeps its floor shadow trimmed (box ends ' + (r2.box && r2.box.y1) + ')');
}

// ---------- 3. makeCorners: a render the pop-up cut-out rejects is not accepted; the next product is tried ----------
{
  const PIX = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC';
  const bytes = Uint8Array.from(atob(PIX), (c) => c.charCodeAt(0));
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    if (/\/images$/.test(url)) return new Response(JSON.stringify({ data: [{ b64_json: PIX }], usage: { cost: 0.01 } }), { status: 200 });
    const g = { looks_good: true, product_recognisable: true, name_badly_wrong: false, front_facing: true, plain_background: true, people: false, added_text: false, score: 8 };
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(g) }, finish_reason: 'stop' }], usage: { cost: 0.001 } }), { status: 200 });
  };
  const mkEnv = () => { const kv = new Map(); return { OPENROUTER_API_KEY: 'test', KV: {
    get: async (k) => (kv.has(k) ? JSON.parse(kv.get(k)) : null), put: async (k, v) => { kv.set(k, v); },
    getWithMetadata: async (k) => ({ value: bytes.buffer.slice(0), metadata: { ct: 'image/png' } }),
  } }; };
  const mkPage = (cutouts) => { let studio = 0; const log = []; return { log, evaluate: async (js) => {
    if (/cleanCutout/.test(js)) { const v = cutouts.length > 1 ? cutouts.shift() : cutouts[0]; log.push(v.ok); return v; }
    studio++; return studio % 3 === 1 ? { jpeg: 'data:image/jpeg;base64,' + PIX } : (studio % 3 === 2 ? { ds: new Array(40).fill(0), bg: '#FFFFFF', trans: 0, w: 512 } : { share: 0.3, h: 0.6, cx: 0.5 });
  } }; };
  const fronts = [{ url: '/a/img_aaa', product: 'powder' }, { url: '/a/img_bbb', product: 'bars' }];
  let puts = 0; const putImage = async () => 'https://img.test/c' + (++puts) + '.png';
  const bad = { ok: false, reason: 'cutout is mostly holes (fill 0.43)' }, good = { ok: true, fill: 0.9, aspect: 0.7 };
  const page = mkPage([bad, bad, good]);
  const out = await makeCorners(mkEnv(), { p: { id: 'rise' }, fronts, page, putImage });
  const passed = out.corners.filter((c) => c.pass);
  ok(out.corners.length === 2 && !out.corners[0].pass && out.corners[0].attempts === 2, 'makeCorners: the first product render fails the pop-up cut-out twice and is not accepted (' + JSON.stringify(out.corners[0] && out.corners[0].reasons) + ')');
  ok(/pop-up cut-out would reject it/.test((out.corners[0].reasons || []).join(' ')), 'makeCorners: the rejection reason names the pop-up cut-out');
  ok(passed.length === 1 && passed[0].product === 'bars', 'makeCorners: the ladder advances to the next product, whose render passes the cut-out');
  const page2 = mkPage([bad]);
  const out2 = await makeCorners(mkEnv(), { p: { id: 'rise2' }, fronts, page: page2, putImage });
  ok(!out2.corners.some((c) => c.pass), 'makeCorners: when every render fails the cut-out, none passes (the route then tries the prompt-only rung)');
  globalThis.fetch = realFetch;
}

// ---------- 4. missing-corner gate: a pop-up step with 0 of 2 corners fails self-QA ----------
{
  const runCase = async (slots) => {
    const kv = new Map();
    const env = { KV: { get: async (k, o) => (kv.has(k) ? kv.get(k) : null), put: async (k, v) => { kv.set(k, v); } } };
    const qa = { slots, violations: 0, rejected: slots.length ? [] : [{ id: 'c0', why: 'cutout is mostly holes (fill 0.36)' }], fixes: [] };
    const page = { setViewport: async () => {}, setContent: async () => {}, evaluate: async () => JSON.stringify(qa), screenshot: async () => new Uint8Array([137, 80, 78, 71]).buffer };
    const status = { slots: {} };
    await renderLibraryPopups(env, page, { run: 'r1', p: { id: 'p1', theme: {} }, k: {}, offer: null, cat: { products: [{}] }, origin: 'https://x', status });
    return status;
  };
  const empty = await runCase([]);
  const pq = empty.slots.popup && empty.slots.popup.self_qa;
  ok(pq && ['popup-1', 'popup-2', 'popup-3', 'popup-4'].every((s) => pq[s] && pq[s].pass === false && pq[s].failed.includes('popup_corners_placed')), 'missing corners: every pop-up step fails self-QA on popup_corners_placed');
  ok(empty.popup_corner_gate && empty.popup_corner_gate.pass === false && empty.popup_corner_gate.missing_steps.length === 4, 'missing corners: status.popup_corner_gate records the failure');
  ok(empty.slots.popup.library.corners_ok === false, 'missing corners: corners_ok is false');
  const full = await runCase([{ corner: 'tl', id: 'c0' }, { corner: 'br', id: 'c0' }]);
  const fq = full.slots.popup && full.slots.popup.self_qa;
  ok(fq && !Object.values(fq).some((g) => (g.failed || []).includes('popup_corners_placed')) && full.popup_corner_gate.pass === true, 'both corners placed: the corner gate passes');
}

console.log('corner system tests: ' + (n - fails) + '/' + n + ' passed');
if (fails) process.exit(1);
