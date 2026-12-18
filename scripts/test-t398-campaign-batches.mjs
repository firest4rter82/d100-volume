// t398u: campaign emails are rendered one batch per dashboard step (never all 15 in one Worker invocation); a killed step resumes its own batch
// (per-slot status, copy + hero checkpoints, already-attached slots skipped); a failed job always shows 'error' (never stuck on 'running').
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { runLibraryPipelineTask, batchIndexOf, runIdFor, libKeyFor2 } from '../src/design/library/pipeline-lib.js';
import { runNext, retryJob, recoverStale } from '../src/pipeline.js';
import { getProspect } from '../src/db.js';
import { newJob, taskList, jobSummary } from '../src/gen-state.js';
import { campaignsFromWelcome, HERO_STYLES } from '../src/design/library/campaign-reuse.js';

const root = process.cwd();
function mkEnv() {
  const db = new DatabaseSync(':memory:');
  db.exec(fs.readFileSync('schema.sql', 'utf8').split('\n').filter((l) => !l.trim().startsWith('--')).join('\n'));
  try { db.exec('ALTER TABLE prospects ADD COLUMN gen_job TEXT'); } catch (e) { }
  try { db.exec('ALTER TABLE prospects ADD COLUMN gen_lease TEXT'); } catch (e) { }
  try { db.exec('ALTER TABLE prospects ADD COLUMN gen_opts TEXT'); } catch (e) { }
  const kv = new Map();
  const D1 = { prepare(sql) { let args = []; const st = { bind(...a) { args = a; return st; }, async first() { return db.prepare(sql).get(...args) || null; }, async all() { return { results: db.prepare(sql).all(...args) }; }, async run() { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes) } }; } }; return st; } };
  const KV = {
    async get(key, opts = {}) { const v = kv.get(key); if (v == null) return null; if (opts.type === 'json') return typeof v === 'string' ? JSON.parse(v) : v; if (opts.type === 'arrayBuffer') { if (v instanceof ArrayBuffer) return v; if (ArrayBuffer.isView(v)) return v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength); return new TextEncoder().encode(String(v)).buffer; } return v; },
    async put(key, value) { kv.set(key, value); },
  };
  return { db, env: { DB: D1, KV, FINAL_SWEEP: 'off' }, kv };
}
const nowIso = () => new Date().toISOString();
const camps = Array.from({ length: 15 }, (_, i) => ({ date: `2027-01-${String(i + 1).padStart(2, '0')}`, theme: 'T' + i, product: 'P' + i, layout: i % 2 ? 'gift-guide' : 'seasonal', sample: null }));
function insert(db, id = 'p1', campaigns = camps) {
  db.prepare('INSERT INTO prospects (id, slug, status, brand_name, campaigns, generate_status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)').run(id, id, 'draft', 'Grind', JSON.stringify(campaigns), 'running', nowIso(), nowIso());
}
let n = 0; const t = async (name, fn) => { n++; await fn(); console.log('  ok', name); };
const RK = (run, part) => `design-lib:${run}:${part}`;

// ---- batching ----
await t('every camp_render step is its own batch run (4 / 4 / 4 / 3), distinct from the welcome flow run and the old single campaigns run', () => {
  const tasks = taskList(15).filter((x) => /^camp_render_/.test(x.key));
  assert.deepEqual(tasks.map((x) => x.slots.length), [4, 4, 4, 3]);
  const runs = tasks.map((x) => runIdFor('JOB', 'campaigns', x));
  assert.equal(new Set(runs).size, 4);
  assert.ok(!runs.includes('pjJOBc') && !runs.includes(runIdFor('JOB', 'flow', { key: 'popup_render' })));
  assert.deepEqual(tasks.map((x) => libKeyFor2('campaigns', x)), ['campaigns', 'campaigns-2', 'campaigns-3', 'campaigns-4']);
  assert.equal(batchIndexOf({ key: 'popup_render' }), 0);
});

// stub library run: records the body, renders only what the body asks for (like the real runLibrary), writes status + PNGs to KV
function mkStub(kv, calls, { dieAfter = null, preDone = [] } = {}) {
  return async (env, run, body) => {
    calls.push({ run, body: JSON.parse(JSON.stringify(body)) });
    const st = (await env.KV.get(RK(run, 'status'), { type: 'json' })) || { status: 'running', slots: {} };
    st.status = 'running'; st.slots = st.slots || {};
    const todo = (body.campaign_slots || []).filter((sl) => !(st.slots[sl] && st.slots[sl].pass !== undefined));
    st.hero_band = st.hero_band || {};
    let k = 0;
    for (const sl of todo) {
      if (dieAfter != null && k >= dieAfter) { await env.KV.put(RK(run, 'status'), JSON.stringify(st)); throw new Error('Worker killed'); }
      await env.KV.put(RK(run, `${sl}:desktop`), new Uint8Array([1, 2, k + 1]).buffer);
      st.slots[sl] = { pass: true, self_qa: { pass: true, failed: [] } }; st.hero_band[sl] = { path: 'real-photo', current: 'PH-' + sl, cost: 0 };
      await env.KV.put(RK(run, 'status'), JSON.stringify(st)); k++;
    }
    st.status = 'done'; st.stage_costs = { campaigns: 0.01 };
    await env.KV.put(RK(run, 'status'), JSON.stringify(st));
    calls[calls.length - 1].rendered = todo;
  };
}

await t('a campaign step runs ONLY its own slots (not all 15), the earlier batches\' heroes are passed along, and only its slots attach', async () => {
  const { db, env, kv } = mkEnv(); insert(db);
  const job = newJob(); job.id = 'JOB';
  const calls = [];
  const tasks = taskList(15).filter((x) => /^camp_render_/.test(x.key));
  let p = await getProspect(env, 'p1');
  const o1 = await runLibraryPipelineTask(env, tasks[0], job, p, 'https://x', { runImpl: mkStub(kv, calls) });
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].body.campaign_slots, ['campaign-1', 'campaign-2', 'campaign-3', 'campaign-4']);
  assert.equal(calls[0].body.campaigns_only, true);
  assert.deepEqual(Object.keys(o1.outputs).sort(), ['campaign-1', 'campaign-2', 'campaign-3', 'campaign-4']);
  p = await getProspect(env, 'p1');
  const o2 = await runLibraryPipelineTask(env, tasks[1], job, p, 'https://x', { runImpl: mkStub(kv, calls) });
  assert.deepEqual(calls[1].body.campaign_slots, ['campaign-5', 'campaign-6', 'campaign-7', 'campaign-8']);
  assert.notEqual(calls[0].run, calls[1].run);
  assert.deepEqual(Object.keys(calls[1].body.prior_hero_band).sort(), ['campaign-1', 'campaign-2', 'campaign-3', 'campaign-4'], 'earlier batches\' hero photos count as used');
  assert.deepEqual(Object.keys(o2.outputs).sort(), ['campaign-5', 'campaign-6', 'campaign-7', 'campaign-8']);
  assert.ok(job.library.runs.campaigns && job.library.runs['campaigns-2'], 'each batch is recorded under its own library key');
  assert.ok(Math.abs(job.library.stage_costs.campaigns - 0.02) < 1e-9, 'campaign stage cost adds up across batches');
  const pAfter = await getProspect(env, 'p1');
  assert.equal(pAfter.campaigns.filter((c) => c.sample).length, 8);
});

await t('a step killed mid-batch resumes the SAME run: finished emails are not rendered again, the rest are', async () => {
  const { db, env, kv } = mkEnv(); insert(db);
  const job = newJob(); job.id = 'JOB'; const calls = [];
  const task = taskList(15).filter((x) => /^camp_render_/.test(x.key))[0];
  let p = await getProspect(env, 'p1');
  await assert.rejects(runLibraryPipelineTask(env, task, job, p, 'https://x', { runImpl: mkStub(kv, calls, { dieAfter: 2 }) }), /Worker killed/);
  assert.deepEqual(calls[0].rendered, undefined);
  const run = calls[0].run;
  const st = JSON.parse(kv.get(RK(run, 'status')));
  assert.deepEqual(Object.keys(st.slots), ['campaign-1', 'campaign-2'], 'two emails were saved before the kill');
  p = await getProspect(env, 'p1');
  const out = await runLibraryPipelineTask(env, task, job, p, 'https://x', { runImpl: mkStub(kv, calls) });
  assert.equal(calls[1].run, run, 'same batch run id on the retry');
  assert.deepEqual(calls[1].rendered, ['campaign-3', 'campaign-4'], 'only the unfinished emails render on the retry');
  assert.equal(Object.keys(out.outputs).length, 4);
});

await t('an attached email is never uploaded twice on a retry; a finished batch is returned from cache', async () => {
  const { db, env, kv } = mkEnv(); insert(db);
  const job = newJob(); job.id = 'JOB'; const calls = [];
  const task = taskList(15).filter((x) => /^camp_render_/.test(x.key))[0];
  let p = await getProspect(env, 'p1');
  const a = await runLibraryPipelineTask(env, task, job, p, 'https://x', { runImpl: mkStub(kv, calls) });
  p = await getProspect(env, 'p1');
  const b = await runLibraryPipelineTask(env, task, job, p, 'https://x', { runImpl: mkStub(kv, calls) });
  assert.equal(calls.length, 1, 'the finished batch does not run again');
  assert.deepEqual(b.outputs, a.outputs, 'same attached URLs');
  assert.match(b.note, /\(cached\)/);
});

await t('a batch with no sends in it (calendar shorter than 15) is skipped, not run', async () => {
  const { db, env, kv } = mkEnv(); insert(db, 'p2', camps.slice(0, 11));
  const job = newJob(); job.id = 'JOB'; const calls = [];
  const task = taskList(15).filter((x) => /^camp_render_/.test(x.key))[3];
  const out = await runLibraryPipelineTask(env, task, job, await getProspect(env, 'p2'), 'https://x', { runImpl: mkStub(kv, calls) });
  assert.equal(out.skipped, true); assert.equal(calls.length, 0);
});

// ---- rotation across batches ----
await t('hero styles keep rotating across batches (batch 2 does not restart at batch 1\'s look)', () => {
  const base = { 'welcome-1': { sections: [{ type: 'hero', headline_html: 'X', variant: 'H-A' }] } };
  const mk = (slots) => slots.map((s) => ({ slot: s, base: 'welcome-1', row: { theme: 'A long campaign theme here', angle: 'a', layout: 'x', date: '2027-01-01' } }));
  const b1 = campaignsFromWelcome(base, mk(['campaign-1', 'campaign-2', 'campaign-3', 'campaign-4', 'campaign-5']), {}, {});
  const b2 = campaignsFromWelcome(base, mk(['campaign-5']), {}, { styleOffset: 4 });
  const h = (pl) => pl.sections[0].image_h;
  assert.equal(h(b2['campaign-5']), h(b1['campaign-5']), 'a batch with the offset gets the same hero style the 15-run would');
  const lone = campaignsFromWelcome(base, mk(['campaign-5']), {}, {});
  assert.equal(h(lone['campaign-5']), h(b1['campaign-1']), 'without the offset it would restart at style 1');
});

// ---- checkpoints (source-level: the real run needs a browser) ----
await t('route: batch slots filter, copy checkpoint, hero checkpoint, prior entries stripped, per-run keys', () => {
  const r = fs.readFileSync(root + '/src/design/library/route.js', 'utf8');
  assert.match(r, /batchSlots = Array\.isArray\(body\.campaign_slots\)/);
  assert.match(r, /!batchSlots \|\| batchSlots\.has\(c\.slot\)/);
  assert.match(r, /KEY\(run, 'copy-checkpoint'\)/); assert.match(r, /campSlotsNow\.every\(\(sl\) => ccp\.plans\[sl\]\)/);
  assert.match(r, /KEY\(run, 'hero-checkpoint'\)/); assert.match(r, /emailSlots\.every\(\(sl\) => heroCp\.plans\[sl\]\)/);
  assert.match(r, /status\.hero_checkpoint = true/); assert.match(r, /h\._prior\) delete status\.hero_band/);
  assert.match(r, /styleOffset: startIdx/);
  // the real hero ladder rules are untouched (v205)
  const hs = fs.readFileSync(root + '/src/design/library/hero-safe.js', 'utf8');
  assert.match(hs, /SAFE_SEAM = 40/); assert.match(hs, /HERO_MAX_STEPS = 4/);
});

// ---- error status ----
await t('a step that stops three times fails the job AND sets generate_status to error (the dashboard never sits on "running")', async () => {
  const { db, env } = mkEnv(); insert(db);
  const job = newJob(); job.id = 'JOB';
  const old = new Date(Date.now() - 10 * 60e3).toISOString();
  const camp = job.tasks.find((x) => x.key === 'camp_render_1');
  for (const x of job.tasks) if (x !== camp) x.status = 'done';
  camp.status = 'running'; camp.started_at = old; camp.retries = 2;
  db.prepare('UPDATE prospects SET gen_job=? WHERE id=?').run(JSON.stringify(job), 'p1');
  const out = await runNext(env, 'p1', { runTaskImpl: async () => { throw new Error('should not run'); } });
  assert.equal(out.job.status, 'partial', 't449u: a deliverable step that stopped 3 times no longer kills the gift; it finishes partial'); assert.match(out.job.tasks.find((x) => x.key === 'camp_render_1').error, /stopped twice/);
  assert.equal((await getProspect(env, 'p1')).generate_status, 'error');
});
await t('a step stopped once is put back and re-run (attempt 2), the job finishes normally', async () => {
  const { db, env } = mkEnv(); insert(db);
  const job = newJob(); job.id = 'JOB';
  const old = new Date(Date.now() - 10 * 60e3).toISOString();
  const camp = job.tasks.find((x) => x.key === 'camp_render_1');
  for (const x of job.tasks) if (x !== camp) x.status = 'done';
  camp.status = 'running'; camp.started_at = old;
  db.prepare('UPDATE prospects SET gen_job=? WHERE id=?').run(JSON.stringify(job), 'p1');
  const calls = [];
  const out = await runNext(env, 'p1', { runTaskImpl: async (e, id, tk) => { calls.push(tk.key); return { cost: 0, note: 'ok' }; } });
  assert.deepEqual(calls, ['camp_render_1']);
  assert.equal(out.job.status, 'done'); assert.equal((await getProspect(env, 'p1')).generate_status, 'ready', 'the resumed step finishes the job normally (never error)');
});
await t('Retry from the failed step gives a fresh restart budget', async () => {
  const { db, env } = mkEnv(); insert(db);
  const job = newJob(); job.id = 'JOB'; job.status = 'error'; job.error = 'x';
  const camp = job.tasks.find((x) => x.key === 'camp_render_1'); camp.status = 'error'; camp.retries = 3; camp.error = 'step stopped twice';
  db.prepare('UPDATE prospects SET gen_job=?, generate_status=? WHERE id=?').run(JSON.stringify(job), 'running', 'p1');
  const j = await retryJob(env, 'p1');
  assert.equal(j.status, 'running'); assert.equal(j.tasks.find((x) => x.key === 'camp_render_1').retries, 0); assert.equal(j.tasks.find((x) => x.key === 'camp_render_1').status, 'pending');
  assert.equal((await getProspect(env, 'p1')).generate_status, 'running');
});

console.log(`\n${n} checks passed`);
