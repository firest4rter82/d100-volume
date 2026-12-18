// Graza reference images (/ref/graza-w{n}.jpg) and the dashboard QA layout (kept from the old Welcome #2 template suite after that template was deleted).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const REFS = await import(root + '/src/refs.js');
let passed = 0; const failures = []; const pending = []; let chain = Promise.resolve();
const t = (name, fn) => { const run = async () => { try { await fn(); passed++; } catch (e) { failures.push({ name, error: String(e.message).slice(0, 400) }); } }; pending.push(run()); };

t('all eight Graza references exist as compressed 600px JPEGs and map to their template slots', () => {
  for (let n = 1; n <= 8; n++) { const f = path.join(root, `assets/ref/graza-w${n}.jpg`); assert.ok(fs.existsSync(f), f); const s = fs.statSync(f).size; assert.ok(s > 20000 && s < 300000, n + ':' + s); }
  assert.equal(REFS.refFor('welcome-2'), 2); assert.equal(REFS.refFor('W8'), 8); assert.equal(REFS.refFor('popup-1'), null); assert.equal(REFS.refPath(3), '/ref/graza-w3.jpg');
});
t('/ref/graza-w{n}.jpg is served from KV; unknown or missing -> 404', async () => {
  const m = new Map([['ref:graza-w2', new Uint8Array([0xff, 0xd8, 1]).buffer]]); const env = { KV: { get: async (k) => m.get(k) || null } };
  const r = await REFS.serveRef(env, '/ref/graza-w2.jpg'); assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'image/jpeg');
  assert.equal((await REFS.serveRef(env, '/ref/graza-w3.jpg')).status, 404); assert.equal((await REFS.serveRef(env, '/ref/x.jpg')).status, 404);
  assert.ok(/startsWith\('\/ref\/'\)\) return serveRef/.test(rd('src/index.js')));
});
t('dashboard: QA, decision log and visual QA stay inside the Generate card (wrap, fixed table layout, scroll inside)', () => {
  const css = rd('src/dashboard/app.css'); const js = rd('src/dashboard/app.js.txt');
  assert.ok(/\.qa-card\{min-width:0;max-width:100%;overflow-wrap:anywhere/.test(css) && /\.qa-log table\{table-layout:fixed/.test(css) && /\.qa-log\[open\]\{overflow-x:auto/.test(css));
  assert.ok(/class=\\?"qa-wrap\\?"/.test(js)); assert.ok(/vs Graza/.test(js) && /Locked templates: copy/.test(js));
});

await Promise.all(pending); await chain;
console.log(`Refs + dashboard tests: ${passed} passed, ${failures.length} failed`);
if (failures.length) { console.log(JSON.stringify(failures, null, 2)); process.exit(1); }
