// t362u: job engine speed-ups: a tick chains the whole job (no per-tick pauses) and the calendar runs beside the
// pop-up + welcome library step. Uses node:sqlite as a stand-in D1 and a stub task runner.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { runNext, tickJobs, COMPANIONS } from '../src/pipeline.js';
import { newJob } from '../src/gen-state.js';

function mkEnv() {
  const db = new DatabaseSync(':memory:');
  db.exec(fs.readFileSync('schema.sql', 'utf8').split('\n').filter((l) => !l.trim().startsWith('--')).join('\n'));
  for (const c of ['gen_job TEXT', 'gen_lease TEXT', 'gen_opts TEXT']) { try { db.exec('ALTER TABLE prospects ADD COLUMN ' + c); } catch (e) { } }
  const D1 = {
    prepare(sql) {
      let args = [];
      const st = { bind(...a) { args = a; return st; },
        async first() { return db.prepare(sql).get(...args) || null; },
        async all() { return { results: db.prepare(sql).all(...args) }; },
        async run() { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes) } }; } };
      return st;
    },
  };
  return { db, env: { DB: D1, KV: { get: async () => null, put: async () => { } }, DESIGN_LIBRARY_ENABLED: 'on' } };
}
const now = () => new Date().toISOString();

// 1. COMPANIONS wiring
assert.deepEqual(COMPANIONS.popup_render, ['calendar']);

async function setup() {
  const { db, env } = mkEnv();
  db.prepare('INSERT INTO prospects (id, slug, status, created_at, updated_at) VALUES (?,?,?,?,?)').run('p1', 'p1', 'draft', now(), now());
  const job = newJob({});
  db.prepare('UPDATE prospects SET gen_job=?, gen_lease=NULL WHERE id=?').run(JSON.stringify(job), 'p1');
  return { db, env, job };
}
const jobOf = (db) => JSON.parse(db.prepare('SELECT gen_job FROM prospects WHERE id=?').get('p1').gen_job);

// 2. tickJobs chains the whole 18-task job in one call; calendar overlaps popup_render
{
  const { db, env } = await setup();
  const spans = {};
  const stub = async (e, id, task) => { const t0 = Date.now(); await new Promise((r) => setTimeout(r, task.key === 'popup_render' || task.key === 'calendar' ? 120 : 5)); spans[task.key] = [t0, Date.now()]; return { cost: 0.001, note: task.key }; };
  const t0 = Date.now();
  const steps = await tickJobs(env, { runTaskImpl: stub });
  const j = jobOf(db);
  assert.equal(j.status, 'done', 'job finishes inside one tick');
  assert.ok(j.tasks.every((t) => t.status === 'done'), 'every task done');
  assert.ok(steps >= 12, 'one tick ran the chain, steps=' + steps); // t445u: the 4 campaign batches are one parallel step (18 tasks -> 14 steps)
  assert.ok(spans.camp_render_2[0] < spans.camp_render_1[1] || spans.camp_render_3[0] < spans.camp_render_2[1], 't445u: campaign batches overlap');
  const [a0, a1] = spans.popup_render, [c0, c1] = spans.calendar;
  assert.ok(c0 < a1 && a0 < c1, 'calendar overlaps popup_render');
  assert.ok(Date.now() - t0 < 120 + 120 + 17 * 5 + 200, 'wall time is below the serial sum');
  assert.equal(j.tasks.find((t) => t.key === 'calendar').parallel_with[0], 'popup_render');
  assert.ok(Math.abs(j.cost - 0.018) < 1e-6, 'cost counted once per task: ' + j.cost);
}

// 3. PARALLEL_STAGES=off restores the serial order; a failing companion fails the job but the lead still finishes
{
  const { db, env } = await setup();
  env.PARALLEL_STAGES = 'off';
  const order = [];
  await tickJobs(env, { runTaskImpl: async (e, id, task) => { order.push(task.key); return {}; } });
  assert.ok(order.indexOf('calendar') > order.indexOf('welcome_render_2'), 'serial when off');
}
{
  const { db, env } = await setup();
  env.RETRY_BACKOFF_MS = '0,0';
  await tickJobs(env, { runTaskImpl: async (e, id, task) => { await new Promise((r) => setTimeout(r, 10)); if (task.key === 'calendar') throw new Error('calendar boom'); return {}; } });
  const j = jobOf(db);
  // t449u: a failing calendar is retried twice, then only the campaign steps that need it wait; the rest of the gift still finishes
  assert.equal(j.status, 'partial');
  assert.equal(j.tasks.find((t) => t.key === 'popup_render').status, 'done');
  assert.match(j.tasks.find((t) => t.key === 'calendar').error, /calendar boom/);
  assert.equal(j.tasks.find((t) => t.key === 'welcome_render_2').status, 'done', 'the welcome series still finishes');
  assert.equal(j.tasks.find((t) => t.key === 'camp_render_1').blocked_by, 'calendar', 'campaign steps wait on the failed calendar')
}
console.log('t362 speed ok');

// 4. planner: big batches are split into parallel groups, merged by slot, founders together, failures retried once
{
  const { chunkPlanSlots, planFlow, plannerMessages } = await import('../src/design/library/planner.js');
  const w = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => 'welcome-' + n);
  const g = chunkPlanSlots(w);
  assert.equal(g.length, 4); assert.deepEqual(g.flat().sort(), [...w].sort());
  assert.ok(g.some((x) => x.includes('welcome-2') && x.includes('welcome-8')), 'founder letters together');
  assert.equal(chunkPlanSlots(['welcome-1', 'welcome-2', 'welcome-3']).length, 1, 'small batch stays one call');
  assert.ok(chunkPlanSlots(Array.from({ length: 15 }, (_, i) => 'campaign-' + (i + 1))).every((x) => x.length >= 2), 'no lone slot group');
  const cat = { brand: 'B', url: 'https://b.com', products: [], reviews: [], photos: [], lifestyle: [], faqs: [], founder: null, facts: [], trust: [], review_stats: null };
  const calls = []; let flaky = true;
  const chatImpl = async (env, msgs, usage) => {
    const user = msgs[1].content; const want = [...user.matchAll(/^(welcome-\d+)\s*:/gm)].map((m) => m[1]);
    const names = w.filter((s) => user.includes('Return JSON: {') && new RegExp('"' + s + '"').test(user.split('Return JSON:')[1]));
    calls.push(names);
    await new Promise((r) => setTimeout(r, 40));
    if (names.includes('welcome-5') && flaky) { flaky = false; throw new Error('boom'); }
    usage.prompt += 10; usage.completion += 5; usage.cost += 0.001;
    return Object.fromEntries(names.map((s) => [s, { ok: s }]));
  };
  const t0 = Date.now();
  const out = await planFlow({}, { brand_intel: {} }, { type: 'percent', value: 10, code: 'X' }, cat, w, { chatImpl });
  assert.ok(Date.now() - t0 < 40 * 3, 'groups run in parallel');
  assert.ok(out.raw, String(out.error)); assert.equal(Object.keys(out.raw).length, 8, 'merged by slot: ' + Object.keys(out.raw));
  assert.equal(out.chunks.length, 4);
  assert.ok(calls.length === 5, 'one retry for the failed group: ' + calls.length);
  assert.ok(Math.abs(out.usage.cost - 0.004) < 1e-9, 'cost is summed, failed attempt not billed: ' + out.usage.cost);
  const m = plannerMessages({ brand_intel: {} }, {}, cat, ['welcome-1'], [], { __others: ['welcome-2'] })[1].content;
  assert.match(m, /PLANNED IN PARALLEL/); assert.doesNotMatch(m, /__others/);
}
console.log('t362 planner ok');
