// t396u: each pop-up and email is attached to the dashboard as soon as it renders; pop-ups first;
// a resumed run never uploads the same slot twice; the dashboard shows in-progress placeholders.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { attachReadySlot, attachRemaining, loadAttached, slotRenderDone, parseSlot, makeOnSlotReady } from '../src/design/library/live-attach.js';
import { getProspect } from '../src/db.js';
import { jobSummary, newJob } from '../src/gen-state.js';
import { recoverStale } from '../src/pipeline.js';

function mkEnv() {
  const db = new DatabaseSync(':memory:');
  db.exec(fs.readFileSync('schema.sql', 'utf8').split('\n').filter((l) => !l.trim().startsWith('--')).join('\n'));
  const kv = new Map();
  const puts = [];
  const D1 = {
    prepare(sql) {
      let args = [];
      const st = {
        bind(...a) { args = a; return st; },
        async first() { return db.prepare(sql).get(...args) || null; },
        async all() { return { results: db.prepare(sql).all(...args) }; },
        async run() { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes) } }; },
      };
      return st;
    },
  };
  const KV = {
    async get(key, opts = {}) {
      const v = kv.get(key);
      if (v == null) return null;
      if (opts.type === 'json') return typeof v === 'string' ? JSON.parse(v) : v;
      if (opts.type === 'arrayBuffer') {
        if (v instanceof ArrayBuffer) return v;
        if (ArrayBuffer.isView(v)) return v.buffer;
        return new TextEncoder().encode(String(v)).buffer;
      }
      return v;
    },
    async put(key, value) {
      kv.set(key, value);
      if (String(key).startsWith('img_')) puts.push(key);
    },
  };
  return { db, env: { DB: D1, KV }, kv, puts };
}

const now = () => new Date().toISOString();
function insertProspect(db, { id = 'p1', samples = null, campaigns = null } = {}) {
  db.prepare('INSERT INTO prospects (id, slug, status, brand_name, samples, campaigns, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)')
    .run(id, id, 'draft', 'Angelino', samples ? JSON.stringify(samples) : null, campaigns ? JSON.stringify(campaigns) : null, now(), now());
}

let n = 0;
const t = async (name, fn) => { n++; await fn(); console.log('  ok', name); };

await t('parseSlot and slotRenderDone', () => {
  assert.deepEqual(parseSlot('popup-2'), { kind: 'popup', i: 1, slot: 'popup-2', index: 2 });
  assert.equal(parseSlot('logo'), null);
  assert.equal(slotRenderDone({ slots: {} }, 'welcome-1'), false);
  assert.equal(slotRenderDone({ slots: { 'welcome-1': { pass: true, self_qa: { pass: true } } } }, 'welcome-1'), true);
  assert.equal(slotRenderDone({ slots: { 'welcome-1': { pass: false, self_qa: { pass: false } } } }, 'welcome-1'), true, 'a finished-but-failing render still counts as done');
  assert.equal(slotRenderDone({ slots: { popup: { self_qa: { 'popup-1': { pass: true }, 'popup-2': { pass: true } } } } }, 'popup-1'), true);
  assert.equal(slotRenderDone({ slots: { popup: { self_qa: { 'popup-1': { pass: true } } } } }, 'popup-3'), false);
});

await t('attachReadySlot writes one pop-up immediately and leaves a sibling slot untouched', async () => {
  const { db, env, puts } = mkEnv();
  insertProspect(db, { samples: { popup: [null, '/a/old-p2'] } });
  const r = await attachReadySlot(env, 'p1', { run: 'pj1f', slot: 'popup-1', buf: new Uint8Array([1, 2, 3]).buffer });
  assert.equal(r.skipped, false);
  assert.match(r.url, /^\/a\/img_/);
  const p = await getProspect(env, 'p1');
  assert.equal(p.samples.popup[0], r.url);
  assert.equal(p.samples.popup[1], '/a/old-p2');
  assert.equal(puts.length, 1);
});

await t('a second attach of the same slot on the same run does not upload again', async () => {
  const { db, env, puts } = mkEnv();
  insertProspect(db);
  const a = await attachReadySlot(env, 'p1', { run: 'pj1f', slot: 'welcome-1', buf: new Uint8Array([9]).buffer });
  const b = await attachReadySlot(env, 'p1', { run: 'pj1f', slot: 'welcome-1', buf: new Uint8Array([8]).buffer });
  assert.equal(a.skipped, false);
  assert.equal(b.skipped, true);
  assert.equal(b.url, a.url);
  assert.equal(puts.length, 1);
  const map = await loadAttached(env, 'pj1f');
  assert.equal(map['welcome-1'], a.url);
  const p = await getProspect(env, 'p1');
  assert.equal(p.samples.welcome[0], a.url);
});

await t('campaign attach patches only that send and keeps the rest of the calendar', async () => {
  const { db, env } = mkEnv();
  const camps = [{ theme: 'A', sample: null }, { theme: 'B', sample: '/a/keep' }, { theme: 'C' }];
  insertProspect(db, { campaigns: camps });
  const r = await attachReadySlot(env, 'p1', { run: 'pj1c', slot: 'campaign-1', buf: new Uint8Array([4]).buffer });
  const p = await getProspect(env, 'p1');
  assert.equal(p.campaigns[0].sample, r.url);
  assert.equal(p.campaigns[0].theme, 'A');
  assert.equal(p.campaigns[1].sample, '/a/keep');
  assert.equal(p.campaigns[2].theme, 'C');
  assert.equal(p.campaigns[2].sample, undefined);
});

await t('attachRemaining skips already-attached slots and fills in a missing one', async () => {
  const { db, env, kv, puts } = mkEnv();
  insertProspect(db);
  await attachReadySlot(env, 'p1', { run: 'pj1f', slot: 'popup-1', buf: new Uint8Array([1]).buffer });
  kv.set('design-lib:pj1f:popup-2:desktop', new Uint8Array([2]).buffer);
  const out = await attachRemaining(env, 'p1', 'pj1f', ['popup-1', 'popup-2', 'popup-3']);
  assert.ok(out['popup-1']);
  assert.ok(out['popup-2']);
  assert.equal(out['popup-3'], undefined);
  assert.equal(puts.length, 2, 'popup-1 was not uploaded a second time');
  const p = await getProspect(env, 'p1');
  assert.ok(p.samples.popup[0]);
  assert.ok(p.samples.popup[1]);
});

await t('makeOnSlotReady is a no-op when store is off (preview runs)', async () => {
  const { db, env, puts } = mkEnv();
  insertProspect(db);
  const fn = makeOnSlotReady(env, 'p1', 'pj1f', { store: false });
  const r = await fn({ slot: 'popup-1', buf: new Uint8Array([1]).buffer });
  assert.equal(r.skipped, true);
  assert.equal(puts.length, 0);
  const p = await getProspect(env, 'p1');
  assert.equal((p.samples || {}).popup, undefined);
});

await t('jobSummary: welcome is in progress while popup_render is running, and building counts the remaining slots', () => {
  const job = newJob();
  job.tasks.find((x) => x.key === 'popup_render').status = 'running';
  const p = { samples: { popup: ['a'], welcome: [] }, designs: {}, campaigns: Array.from({ length: 15 }, () => ({})) };
  const s = jobSummary(job, p);
  const by = Object.fromEntries(s.stages.map((x) => [x.key, x]));
  assert.equal(by.popup.status, 'running');
  assert.equal(by.popup.rendered, 1);
  assert.equal(by.popup.building, 3);
  assert.equal(by.welcome.status, 'running', 'library flow also designs welcome emails in this step');
  assert.equal(by.welcome.rendered, 0);
  assert.equal(by.welcome.building, 8);
  assert.equal(by.campaigns.status, 'pending');
  assert.equal(by.campaigns.building, 0);
});

await t('jobSummary: welcome stays pending when the pop-up step has not started', () => {
  const job = newJob();
  const s = jobSummary(job, { samples: {}, designs: {}, campaigns: [] });
  const by = Object.fromEntries(s.stages.map((x) => [x.key, x]));
  assert.equal(by.popup.status, 'pending');
  assert.equal(by.welcome.status, 'pending');
});

await t('recoverStale puts a killed library step back to pending, so a partial run can resume', () => {
  const job = newJob();
  const tsk = job.tasks.find((x) => x.key === 'popup_render');
  tsk.status = 'running';
  tsk.started_at = new Date(Date.now() - 6 * 60e3).toISOString();
  const out = recoverStale(job);
  assert.deepEqual(out, ['popup_render']);
  assert.equal(tsk.status, 'pending');
  assert.match(tsk.note, /restarted/);
});

await t('the library flow asks for pop-ups before welcome emails, and runLibrary renders pop-ups first', () => {
  const lib = fs.readFileSync('src/design/library/pipeline-lib.js', 'utf8');
  const route = fs.readFileSync('src/design/library/route.js', 'utf8');
  const m = lib.match(/slots: (?:packageTypeOf\(p\) === 'free_design' \? \['welcome-1'\] : )?\[([^\]]+)\]/); // t57 fd1: free-design flow runs W1 only
  // t57 rebuild: the flow slot list now comes from the package (flowSlotsOf): pop-up first, then its welcome slots
  const fm = lib.match(/const flowSlotsOf = [^\n]+/);
  assert.ok(m || fm, 'flow slots list');
  const slots = m ? m[1] : fm[0];
  assert.ok(slots.indexOf("'popup'") < slots.indexOf("'welcome-1'"), 'popup is first in the flow slot list: ' + slots);
  const popAt = route.indexOf("await renderLibraryPopups(");
  const planAt = route.indexOf('await planFlow(');
  // v232 (t466u): emails render through the 3-page slot queue; the pop-up render runs beside the planner and is awaited before emails
  const emailAt = route.indexOf('await runSlotQueue(queue');
  const popWaitAt = route.indexOf('if (popupP) { const tw');
  assert.ok(popWaitAt > planAt && emailAt > popWaitAt, 'the pop-up render (started before planning) is awaited before the emails render');
  assert.ok(popAt > 0 && planAt > popAt, 'pop-ups render before the email planner');
  assert.ok(emailAt > planAt, 'welcome/campaign emails render after planning');
  assert.match(route, /if \(slotRenderDone\(status, slot\)\)/);
  assert.match(route, /onSlotReady/);
  assert.match(lib, /makeOnSlotReady/);
  assert.match(lib, /attachRemaining/);
});

await t('dashboard polls mid-step and shows Building… placeholders for slots still in progress', () => {
  const ui = fs.readFileSync('src/dashboard/app.js.txt', 'utf8');
  const css = fs.readFileSync('src/dashboard/app.css', 'utf8');
  assert.match(ui, /\/gen'/);
  assert.match(ui, /setInterval/);
  assert.match(ui, /Building…/);
  assert.match(ui, /isSlotBuilding/);
  assert.match(ui, /go-thumb building/);
  assert.match(css, /\.tile\.building/);
});

console.log(`t396 live-attach: ${n} tests passed`);
