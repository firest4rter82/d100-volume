// Vision image ranking + advisory visual QA tests. Pure: the model and the network are mocked (globalThis.fetch), no browser, no key.
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const R = await import(root + '/src/assets/rank-view.js');
const V = await import(root + '/src/vision.js');
const W = await import(root + '/src/templates/welcome/w1.js');
const { mergeQa } = await import(root + '/src/qa-gate.js');
const { normImg } = await import(root + '/src/qa-loop.js');
let passed = 0; const failures = []; const pending = [];
// tests run one after another: several of them swap globalThis.fetch for a mock
let chain = Promise.resolve();
const t = (name, fn) => { chain = chain.then(async () => { try { await fn(); passed++; } catch (e) { failures.push({ name, error: String(e.message).slice(0, 300) }); } }); pending.push(chain); };
const realFetch = globalThis.fetch;

// ---------- helpers: fake images, fake KV, fake OpenRouter ----------
function jpeg(w, h) { const b = new Uint8Array(40); b[0] = 0xFF; b[1] = 0xD8; b[2] = 0xFF; b[3] = 0xC0; b[4] = 0; b[5] = 17; b[6] = 8; b[7] = h >> 8; b[8] = h & 255; b[9] = w >> 8; b[10] = w & 255; return b; }
const kv = () => { const m = new Map(); return { m, async get(k, o) { const v = m.get(k); return v == null ? null : (o && o.type === 'json' ? JSON.parse(v) : v); }, async put(k, v) { m.set(k, v); } }; };
const cdn = (n) => `https://cdn.shopify.com/s/files/1/0001/files/${n}.jpg?v=1`;
function mockNet({ imageSize = [800, 800], reply, status = 200, boom = false } = {}) {
  const calls = { images: [], model: [] };
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    if (u.startsWith('https://openrouter.ai/')) {
      const body = JSON.parse(init.body); calls.model.push(body);
      if (boom) throw Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' });
      const imgs = body.messages[1].content.filter((c) => c.type === 'image_url').length;
      const content = typeof reply === 'function' ? reply(imgs, body) : reply;
      return new Response(JSON.stringify({ choices: [{ message: { content } }], usage: { prompt_tokens: 9000, completion_tokens: 1200, cost: 0.0013 } }), { status, headers: { 'content-type': 'application/json' } });
    }
    calls.images.push(u);
    const bytes = jpeg(...imageSize);
    return new Response(bytes, { status: 200, headers: { 'content-type': 'image/jpeg' } });
  };
  return calls;
}
const allRank = (n, f = {}) => JSON.stringify({ images: Array.from({ length: n }, (_, i) => ({ i, quality: 7, kind: 'packshot', hero_fit: 5, cutout_fit: 8, people: false, product: 'P' + i, ...(f[i] || {}) })) });
const theme = (extra = {}) => ({
  name: 'Acme', url: 'https://acme.test', og_image: cdn('og'),
  products: Array.from({ length: 6 }, (_, i) => ({ id: i + 1, title: 'Acme Product ' + String.fromCharCode(65 + i), handle: 'p' + i, price: 20 + i, image: cdn('main' + i), images: [cdn('alt' + i + 'a'), cdn('alt' + i + 'b')] })),
  heroes: { lifestyle: '/a/img_life1' }, reviews: [], ...extra,
});
const env = (o = {}) => ({ OPENROUTER_API_KEY: 'test-key-not-real', KV: kv(), ...o });

// ---------- free pre-filter ----------
t('thumbs: Shopify URLs become 400px wide copies, other hosts are untouched', () => {
  assert.ok(/width=400/.test(R.thumbUrl(cdn('a') + '&width=1800')) && !/1800/.test(R.thumbUrl(cdn('a') + '&width=1800')));
  assert.ok(/width=400/.test(R.thumbUrl('https://acme.test/cdn/shop/files/x_600x.jpg')) && !/_600x/.test(R.thumbUrl('https://acme.test/cdn/shop/files/x_600x.jpg')));
  assert.equal(R.thumbUrl('https://example.com/a.jpg'), 'https://example.com/a.jpg');
});
/* rebuild: removed (old filename / title / audit / second-ranker rule deleted; the vision labels decide) */
/* rebuild: removed (old filename / title / audit / second-ranker rule deleted; the vision labels decide) */
/* rebuild: removed (old filename / title / audit / second-ranker rule deleted; the vision labels decide) */

// ---------- the one batched call ----------
/* rebuild: removed (old filename / title / audit / second-ranker rule deleted; the vision labels decide) */
/* rebuild: removed (old filename / title / audit / second-ranker rule deleted; the vision labels decide) */
/* rebuild: removed (old filename / title / audit / second-ranker rule deleted; the vision labels decide) */
/* rebuild: removed (old filename / title / audit / second-ranker rule deleted; the vision labels decide) */

// ---------- using the ranks ----------
const ranksFor = (th, f) => { const m = {}; for (const p of th.products) for (const u of [p.image, ...p.images]) m[normImg(u)] = { url: u, q: 7, kind: 'packshot', hero: 4, cut: 8, people: false, name: '', ...(f && f(u, p) || {}) }; return m; };
t('W1: a junk or weak main image is swapped for the best gallery photo; a good main image is kept', () => {
  const th = theme(); const ranks = ranksFor(th, (u) => u.includes('main0') ? { kind: 'junk', q: 1, cut: 0 } : u.includes('alt1a') ? { q: 9, cut: 10 } : {});
  const L = W.pickLineup(th, '', ranks);
  assert.ok(L.swapped.includes('Acme Product A'), JSON.stringify(L.swapped));
  const swappedImg = L.all.find((p) => p.title === 'Acme Product A').image;
  assert.ok(!/main0/.test(swappedImg), 'junk main replaced: ' + swappedImg);
  const keep = L.all.find((p) => p.title === 'Acme Product C').image; assert.ok(/main2/.test(keep));
});
t('W1: products whose photo scores best as a cut-out are chosen first; junk-only products sink', () => {
  const th = theme(); const ranks = ranksFor(th, (u) => /main3/.test(u) ? { cut: 10, q: 10 } : /main(0|1)/.test(u) ? { kind: 'lifestyle', cut: 1, q: 5 } : /main2/.test(u) ? { kind: 'junk', q: 1, cut: 0 } : {});
  const L = W.pickLineup(th, '', ranks);
  assert.equal(L.all[0].title, 'Acme Product D');
  assert.ok(L.all.slice(-3).some((p) => p.title === 'Acme Product C'), L.all.map((p) => p.title).join(','));
});
t('W1: no ranks (or a failed ranker) gives exactly the scrape-order lineup', () => {
  const th = theme(); const a = W.pickLineup(th, ''), b = W.pickLineup(th, '', null);
  assert.deepEqual(a.all.map((p) => p.image), b.all.map((p) => p.image)); assert.deepEqual(a.heroPhotos, []);
});
t('W1: hero photo fallback list is the best hero_fit, people-free, non-junk photos; rendered into the page data', () => {
  const th = theme(); const raw = {
    a: { url: cdn('scene1'), q: 8, kind: 'lifestyle', hero: 9, cut: 1, people: false }, b: { url: cdn('scene2'), q: 9, kind: 'lifestyle', hero: 9, cut: 1, people: true },
    c: { url: cdn('scene3'), q: 6, kind: 'lifestyle', hero: 3, cut: 1, people: false }, d: { url: cdn('scene4'), q: 9, kind: 'junk', hero: 9, cut: 0, people: false } };
  const ranks = Object.fromEntries(Object.values(raw).map((r) => [normImg(r.url), r]));
  assert.deepEqual(R.pickHeroPhotos(ranks), [cdn('scene1')]);
  const L = W.pickLineup(th, '', { ...ranksFor(th), ...ranks });
  assert.equal(L.heroPhotos[0], cdn('scene1'));
  const html = W.w1Html({ ...th, display_name: 'Acme' }, (u) => u, { type: 'percent', pct: 20, code: 'ACME20' }, W.defaultCopy(th, { pct: 20 }, L), L);
  assert.ok(/"photos":\["https:\/\/cdn\.shopify\.com[^"]*scene1/.test(html));
});
t('inventory: ranked junk leaves the lifestyle list, the rest is ordered best hero first, compact ranks are stored for the composer', () => {
  const inv = { lifestyle: ['/a/x1', '/a/x2', '/a/x3'], counts: { lifestyle: 3 } };
  R.applyRanksToInventory(inv, { '/a/x1': { url: '/a/x1', q: 5, kind: 'lifestyle', hero: 4, cut: 1, people: false }, '/a/x2': { url: '/a/x2', q: 1, kind: 'junk', hero: 0, cut: 0, people: false }, '/a/x3': { url: '/a/x3', q: 8, kind: 'lifestyle', hero: 9, cut: 1, people: false } });
  assert.deepEqual(inv.lifestyle, ['/a/x3', '/a/x1']); assert.equal(inv.counts.lifestyle, 2); assert.equal(inv.ranks['/a/x3'].h, 9);
  assert.deepEqual(R.expandRanks(inv.ranks)['/a/x3'].kind, 'lifestyle');
});

// ---------- visual QA ----------
const vqaReply = (o) => JSON.stringify({ score: 6, flags: [{ rule: 'hero-blend', note: 'dark band does not blend into the photo' }, { rule: 'buttons', note: 'two button colours' }], summary: 'close', ...o });
t('usage: tokens and cost are read from OpenRouter and fall back to the Flash-Lite list price', async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ choices: [{ message: { content: '{"score":8,"flags":[]}' } }], usage: { prompt_tokens: 10000, completion_tokens: 1000 } }), { status: 200 });
  const v = await V.visionJson(env(), { system: 's', content: [{ type: 'text', text: 'x' }] });
  assert.equal(v.prompt, 10000); assert.equal(v.completion, 1000); assert.equal(v.cost, 0.0015);
  globalThis.fetch = orig;
});

// ---------- wiring (source checks: the Worker calls these on every path) ----------
import fs from 'node:fs';
t('wiring: brand read ranks images; dashboard shows the visual QA', () => {
  const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
  assert.ok(/labelRanks/.test(rd('src/pipeline-v6.js')) && /applyRanksToInventory/.test(rd('src/pipeline-v6.js')));
  assert.ok(/vqaCard/.test(rd('src/dashboard/app.js.txt')) && /vqa: job\.vqa/.test(rd('src/gen-state.js')));
});

await Promise.all(pending);
globalThis.fetch = realFetch;
console.log(JSON.stringify({ suite: 'vision', passed, failed: failures.length, failures }, null, 2));
if (failures.length) process.exit(1);
console.log('VISION TESTS PASS: ' + passed);
