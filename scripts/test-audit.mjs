// Audit regression suite: socials sanitising; product links; stale-step recovery. Pure: no network.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
import { bundleSrc } from './lib/bundle-src.mjs';
const M = await bundleSrc(root, `
export { socialIcons } from './templates/blocks/footer.js';
export { recoverStale } from './pipeline.js';
`);
const S = M, F = M, QG = M, PL = M, PV = M;
let passed = 0; const failures = [];
const t = (name, fn) => { try { fn(); passed++; } catch (e) { failures.push({ name, error: String(e.message).slice(0, 400) }); } };

t('socials: only http(s) profile links survive; javascript: is dropped', () => {
  const h = F.socialIcons({ pop: '#000' }, { instagram: 'javascript:alert(1)', tiktok: 'https://tiktok.com/@a', pinterest: 'data:text/html,x' }, 'https://a.test');
  assert.ok(!/javascript:|data:text/.test(h)); assert.ok(/tiktok\.com\/@a/.test(h));
});
t('product links never end in an empty /products/ handle', () => { for (const f of ['src/templates/welcome/w1.js']) assert.ok(!/\/products\/\$\{[^}]*\|\|\s*''\}/.test(rd(f)) || /handle\s*\?/.test(rd(f))); });

t('recoverStale: a killed step restarts twice, then fails the job (early brand step) or just itself (deliverable step, t449u)', () => {
  const old = new Date(Date.now() - 20 * 60e3).toISOString(); const job = { status: 'running', tasks: [{ key: 'scrape', label: 'A', status: 'running', started_at: old }, { key: 'b', status: 'running', started_at: new Date().toISOString() }] };
  assert.deepEqual(PL.recoverStale(job), ['scrape']); assert.equal(job.tasks[0].status, 'pending'); assert.equal(job.tasks[1].status, 'running');
  job.tasks[0].status = 'running'; job.tasks[0].started_at = old; PL.recoverStale(job); job.tasks[0].status = 'running'; job.tasks[0].started_at = old; PL.recoverStale(job);
  assert.equal(job.status, 'error'); assert.equal(job.tasks[0].status, 'error');
  const j2 = { status: 'running', tasks: [{ key: 'camp_render_2', label: 'C', status: 'running', started_at: old, retries: 2 }] };
  PL.recoverStale(j2); assert.equal(j2.tasks[0].status, 'error'); assert.equal(j2.status, 'running', 'a deliverable step that keeps getting killed no longer stops the gift');
});

console.log(JSON.stringify({ suite: 'audit', passed, failed: failures.length, failures }, null, 2));
if (failures.length) process.exit(1);
console.log(`AUDIT TESTS PASS: ${passed}`);
