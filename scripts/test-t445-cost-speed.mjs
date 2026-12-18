// t445u (the owner t446u): Target Tier cost + speed. Default models (Haiku 5.5 art director, Gemini 3.1 Flash-Lite Image scenes) with env overrides and
// a safe Sonnet retry, the strict AI image cap (no unbudgeted cut-outs / patterns / accents), per-step stale limits, parallel campaign batches
// ordered by chain gates, timing instrumentation, and the prospect write lock that parallel batches need.
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { ART_DIRECTOR_MODEL, ART_DIRECTOR_FALLBACK_MODEL, artDirect, scopeEmails } from '../src/design/library/art-director.js';
import { KIT_MODEL, KIT_TRANSPARENT_MODEL, sceneBudget, kitNeeds, generateKit } from '../src/design/library/image-kit.js';
import { leaseFor, staleMsFor, staleRunning, finishState, STALE_MS, GROUP_LEASE_MS } from '../src/job-finish.js';
import { runNext, recoverStale } from '../src/pipeline.js';
import { newJob, taskList, jobSummary } from '../src/gen-state.js';
import { openChain, markChain, releaseChain, closeChain, waitChain } from '../src/design/library/chain.js';
import { withProspectLock } from '../src/design/library/live-attach.js';
import { runLibraryPipelineTask } from '../src/design/library/pipeline-lib.js';

let n = 0, failed = 0;
const ok = (c, m) => { n++; if (!c) { failed++; console.error('FAIL', m); } else console.log('ok - ' + m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- 1. default models, overrides, safe retry ----------
ok(ART_DIRECTOR_MODEL === 'anthropic/claude-haiku-5.5', 'art director defaults to Haiku 5.5');
ok(ART_DIRECTOR_FALLBACK_MODEL === 'anthropic/claude-haiku-5.5', 'art director retry model is capped to Haiku 5.5 (t470u)');
ok(KIT_MODEL === 'google/gemini-3.1-flash-lite-image', 'scene images default to Gemini 3.1 Flash-Lite Image');
ok(KIT_TRANSPARENT_MODEL === 'google/gemini-nano-banana-3', 'transparent cut-outs / accents stay on Nano Banana 3 (Gemini cannot make a transparent PNG)');
const cal = Array.from({ length: 15 }, (_, i) => ({ date: '2027-01-' + String(i + 1).padStart(2, '0'), theme: 'Theme ' + i, angle: 'angle ' + i }));
const opts = { body: ['products-offset', 'reviews-stars'], footer: ['as-is', 'F-WORD'] };
const ALL23 = Object.fromEntries([...Array.from({ length: 8 }, (_, i) => 'welcome-' + (i + 1)), ...Array.from({ length: 15 }, (_, i) => 'campaign-' + (i + 1))].map((s) => [s, { cta: 'Shop the ritual' }]));
const goodRaw = { visual: { card: 'bordered' }, emails: { ...ALL23, 'welcome-2': { cta: 'Read the story' } }, images: [] };
const reply = (content, cost = 0.002) => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content } }], usage: { cost } }) });
{
  const seen = [];
  const f = async (u, init) => { seen.push(JSON.parse(init.body).model); return reply(JSON.stringify(goodRaw)); };
  const a = await artDirect({ OPENROUTER_API_KEY: 'k' }, { brand: 'A', tokens: {}, inventory: { lifestyle: 10, packshots: 8 }, calendar: cal, options: opts, siteImage: { b64: 'AAAA' }, fetchImpl: f });
  ok(a.ok && a.model === 'anthropic/claude-haiku-5.5' && seen.length === 1 && a.attempts.length === 1, 'a good Haiku reply is used as is: one call, no retry');
  ok(typeof a.ms === 'number' && a.ms >= 0, 'art director reports its own wall-clock (art_director_ms)');
}
{
  const seen = [];
  const f = async (u, init) => { const m = JSON.parse(init.body).model; seen.push(m); return seen.length === 1 ? reply('Sure! Here is my plan, no JSON at all', 0.003) : reply(JSON.stringify(goodRaw), 0.04); };
  const a = await artDirect({ OPENROUTER_API_KEY: 'k', ART_DIRECTOR_FALLBACK_MODEL: 'anthropic/claude-sonnet-5.5' }, { brand: 'A', tokens: {}, inventory: { lifestyle: 10, packshots: 8 }, calendar: cal, options: opts, fetchImpl: f });
  ok(a.ok && seen.join() === 'anthropic/claude-haiku-5.5,anthropic/claude-haiku-5.5' && a.model === 'anthropic/claude-haiku-5.5', 'v252: malformed Haiku JSON retries once on Haiku (never Sonnet)');
  ok(Math.abs(a.cost - 0.043) < 1e-9 && a.attempts[0].ok === false && a.attempts[1].ok === true, 'both attempts are billed and logged');
}
{
  const seen = [];
  const f = async (u, init) => { seen.push(JSON.parse(init.body).model); return { ok: false, status: 500, json: async () => ({}) }; };
  const a = await artDirect({ OPENROUTER_API_KEY: 'k' }, { brand: 'A', tokens: {}, inventory: { lifestyle: 10, packshots: 8 }, calendar: cal, options: opts, fetchImpl: f });
  ok(!a.ok && a.fallback && seen.length === 2 && Object.keys(a.emails).length === 23, 'both models failing ends on the deterministic fallback plan (never throws, full plan)');
  const e = await artDirect({ OPENROUTER_API_KEY: 'k', ART_DIRECTOR_RETRY: 'off' }, { brand: 'A', tokens: {}, inventory: {}, calendar: cal, options: opts, fetchImpl: f });
  ok(!e.ok && e.fallback, 'ART_DIRECTOR_RETRY=off skips the Sonnet retry');
}
{
  const seen = [];
  const f = async (u, init) => { seen.push(JSON.parse(init.body).model); return reply(JSON.stringify(goodRaw)); };
  const a = await artDirect({ OPENROUTER_API_KEY: 'k', ART_DIRECTOR_MODEL: 'anthropic/claude-sonnet-5.5' }, { brand: 'A', tokens: {}, inventory: { lifestyle: 10, packshots: 8 }, calendar: cal, options: opts, fetchImpl: f });
  ok(a.ok && seen.join() === 'anthropic/claude-haiku-5.5' && a.model === 'anthropic/claude-haiku-5.5', 'v252: ART_DIRECTOR_MODEL can no longer flip the art director to Sonnet');
}
{
  // scene images: model per kind, and KIT_IMAGE_MODEL overrides everything
  const calls = [];
  const f = async (u, init) => { const b = JSON.parse(init.body); calls.push(b); const u8 = new Uint8Array(40); u8.set([0x89, 0x50, 0x4e, 0x47], 0); u8[25] = 6; let s = ''; for (const x of u8) s += String.fromCharCode(x); return { ok: true, status: 200, json: async () => ({ data: [{ b64_json: btoa(s), media_type: 'image/png' }], usage: { cost: 0.034 } }) }; };
  const vision = async () => ({ json: { same_product: true, label_changed: false, added_text: false, looks_real: true, product_fully_visible: true, background_removed: true }, cost: 0 });
  const items = [{ id: 'scene-a', kind: 'scene', tier: 'in-use', slot: 'campaign-2', ref: 'r', aspect: '2:3', prompt: 'x' }, { id: 'cutout-a', kind: 'cutout', ref: 'r', aspect: '1:1', prompt: 'y' }];
  const deps = { putImage: async () => '/a/x', loadRef: async () => ({ b64: 'AAAA', mime: 'image/jpeg' }), fetchImpl: f, vision };
  const g = await generateKit({ OPENROUTER_API_KEY: 'k' }, items, deps);
  ok(calls[0].model === 'google/gemini-3.1-flash-lite-image' && calls[1].model === 'google/gemini-nano-banana-3' && calls[1].background === 'transparent', 'scene -> Gemini 3.1 Flash-Lite Image; a transparent cut-out -> Nano Banana 3');
  ok(g.assets.every((a) => a.ok) && g.assets[0].model === 'google/gemini-3.1-flash-lite-image' && typeof g.ms === 'number', 'kit reports the model per image and its wall-clock (image_kit_ms)');
  calls.length = 0;
  await generateKit({ OPENROUTER_API_KEY: 'k', KIT_IMAGE_MODEL: 'x/y' }, items, deps);
  ok(calls.every((c) => c.model === 'x/y'), 'KIT_IMAGE_MODEL still overrides every library image call');
}

// ---------- 2. strict scene cap ----------
const rich = { inv: { realLifestyle: 10, packshots: 8 }, sparse: { realLifestyle: 0, packshots: 0 } };
ok(sceneBudget(rich.inv) === 2, 'photo-rich brand (Bite: 10 real photos) on a full package: 2 AI images in total');
ok(sceneBudget(rich.sparse) === 6, 'sparse brand on a full package: at most 6');
ok(sceneBudget({ realLifestyle: 0, packshots: 0, emails: 8 }) === 2 && sceneBudget({ realLifestyle: 0, packshots: 0, emails: 15 }) === 6, 'sparse: pop-up + welcome 2, campaigns only 6 (v248: photo-poor up to ~$0.23)');
ok(sceneBudget({ ...rich.inv, emails: 8 }) === 1 && sceneBudget({ ...rich.inv, emails: 15 }) === 1, 'photo-rich partial packages: 1 AI image');
ok([0, 1, 2, 3, 5, 8, 20].every((l) => [0, 1, 4, 9].every((p) => sceneBudget({ realLifestyle: l, packshots: p }) <= 6 && sceneBudget({ realLifestyle: l, packshots: p }) >= 2)), 'full budget always within 2..6');
{
  // Bite-like: a launch campaign (cut-out) + occasion campaigns (patterns) + scene-friendly campaigns. The old kit made 4 images here.
  const cat = { brand: 'Bite', products: [{ id: 'PRD-01', name: 'Toothpaste Bits', photos: [{ url: 'https://c/a.jpg', kind: 'packshot' }] }, { id: 'PRD-02', name: 'Mouthwash Tabs', photos: [{ url: 'https://c/b.jpg', kind: 'packshot' }] }], lifestyle: Array.from({ length: 10 }, (_, i) => ({ url: 'https://c/l' + i + '.jpg', kind: 'lifestyle' })) };
  const mk = (theme, angle, pid) => ({ campaign: { theme, angle, product_id: pid }, sections: [{ type: 'hero', image: 'https://c/a.jpg' }, { type: 'products-grid3', items: [{ product: pid, image: 'https://c/a.jpg' }] }] });
  const plans = { 'campaign-1': mk('New colour drop', 'meet the new launch', 'PRD-02'), 'campaign-2': mk('Valentine\'s Day gifts', 'travel and gifts on the go', 'PRD-01'), 'campaign-3': mk('Christmas gifting', 'holiday morning routine', 'PRD-01'), 'campaign-4': mk('Weekend reset', 'a calm weekend at home', 'PRD-01'), 'welcome-6': mk('', '', 'PRD-01') };
  const k = { paper: '#fff', ink: '#111' };
  const budget = sceneBudget({ realLifestyle: 10, packshots: 8 });
  const need = kitNeeds({ plans, cat, k, existing: [], sceneMax: budget, calendar: cal });
  ok(need.items.length <= 2 && need.items.every((x) => x.kind === 'scene'), 'photo-rich brand: only scenes are made, never more than the 2-image budget (was 4 on Bite)');
  ok(!need.items.some((x) => ['cutout', 'pattern', 'accent', 'backdrop'].includes(x.kind)) && need.reasons.some((r) => /strict AI image cap/.test(r)), 'no unbudgeted cut-outs / patterns / accents; skipped extras are reported');
  const second = kitNeeds({ plans, cat, k, existing: need.items.map((x) => ({ id: x.id, kind: x.kind, ok: true })), sceneMax: budget });
  ok(second.items.length === 0, 'once the budget is spent (earlier batches count too) nothing more is made');
  const failedOne = kitNeeds({ plans, cat, k, existing: [{ id: 'old-pattern', kind: 'pattern', ok: true }, { id: 'old-scene', kind: 'scene', ok: false }], sceneMax: 2 });
  ok(failedOne.items.length === 0, 'every earlier image of ANY kind, made or failed, counts against the cap');
  const withExtras = kitNeeds({ plans, cat, k, existing: [], sceneMax: 2, extras: true, calendar: cal });
  ok(withExtras.items.length <= 2, 'KIT_EXTRAS=on can only spend what the scene budget leaves');
  const sparseCat = { ...cat, lifestyle: [] };
  const sp = kitNeeds({ plans: Object.fromEntries(Array.from({ length: 15 }, (_, i) => ['campaign-' + (i + 1), mk('Morning routine ' + i, 'a kitchen morning at home', 'PRD-01')])), cat: sparseCat, k, existing: [], sceneMax: sceneBudget({ realLifestyle: 0, packshots: 2 }), calendar: cal });
  ok(sp.items.length <= 6 && sp.items.every((x) => x.kind === 'scene'), 'sparse brand: scenes only, never above the 6-image budget');
}
{
  const src = fs.readFileSync('src/design/library/route.js', 'utf8');
  ok(/extras: env\.KIT_EXTRAS === 'on'/.test(src) && /sceneMax: fdKit \? 2 : 3/.test(src), 'route passes the strict cap (extras off unless KIT_EXTRAS=on) and the fixed 3-scene cap (v249)');
  ok(/timing\.art_director_ms/.test(src) && /timing\.image_kit_ms/.test(src) && /timing\.chain_wait_ms/.test(src), 'route records art_director_ms, image_kit_ms and chain_wait_ms in the run timing');
}

// ---------- 3. per-step stale limits ----------
ok(leaseFor('brand_read') === 120e3 && staleMsFor('brand_read') === 150e3, 'brand_read (fast step): 120 s lease, stale after 150 s (was 270 s)');
ok(['intel', 'popup_copy'].every((k) => leaseFor(k) === 120e3) && leaseFor('scrape') === 180e3 && leaseFor('calendar') === 180e3, 'fast LLM steps 120 s; scrape and calendar (network / browser work) 180 s');
ok(['plan_welcome', 'welcome_copy', 'plan_campaigns', 'camp_copy_2'].every((k) => leaseFor(k) <= 90e3), 'bookkeeping steps (no model work) have a 90 s lease');
ok(['popup_render', 'welcome_render_1', 'camp_render_3'].every((k) => leaseFor(k) === 150e3) && leaseFor('something_new') === 240e3 && STALE_MS === 270e3, 'heartbeat-protected render steps 150 s; an unknown step keeps the long 4 min lease');
ok(leaseFor({ key: 'camp_render_2', group: true }) === GROUP_LEASE_MS, 'a task inside a parallel group follows the group lease');
{
  const t0 = Date.parse('2026-12-12T12:00:00Z');
  const mkJob = (key, ageMs) => ({ tasks: [{ key, status: 'running', started_at: new Date(t0).toISOString() }], _now: t0 + ageMs });
  const j1 = mkJob('brand_read', 140e3), j2 = mkJob('brand_read', 160e3), j3 = mkJob('camp_render_1', 170e3), j4 = mkJob('camp_render_1', 190e3);
  ok(staleRunning(j1, j1._now).length === 0 && staleRunning(j2, j2._now).length === 1, 'a hiccuping brand_read is flagged stale after 150 s');
  ok(staleRunning(j3, j3._now).length === 0 && staleRunning(j4, j4._now).length === 1, 'a render step is stale after 180 s');
  ok(finishState(j2, j2._now) === 'stale' && finishState(j1, j1._now) === 'waiting', 'finishState follows the per-step limit');
  const rec = (key, ageMs) => { const j = { status: 'running', tasks: [{ key, status: 'running', started_at: new Date(t0).toISOString() }] }; const out = recoverStale(j, t0 + ageMs); return { out, j }; };
  ok(rec('brand_read', 100e3).out.length === 0 && rec('brand_read', 130e3).out.length === 1 && rec('brand_read', 130e3).j.tasks[0].status === 'pending', 'a killed brand_read is restarted after ~2 min (Bite lost 4.5 min)');
  ok(rec('something_new', 200e3).out.length === 0 && rec('something_new', 250e3).out.length === 1, 'an unknown heavy step still gets the long limit');
}

// ---------- 4. chain gates ----------
{
  openChain('J', [1, 2, 3]);
  const order = [];
  const w2 = (async () => { await waitChain('J', 1, 'early'); order.push('2 passes early'); })();
  await sleep(20); order.push('1 early'); markChain('J', 1, 'early'); await w2;
  ok(order.join() === '1 early,2 passes early', 'a batch waits for the batch before it to pass a stage');
  const t = Date.now(); const w = await waitChain('J', 9, 'late'); ok(w.waited === 0 && Date.now() - t < 20, 'a batch that is not registered is never waited for');
  const pending = waitChain('J', 2, 'late', 5000); releaseChain('J', 2); const r = await pending; ok(!r.timedOut, 'releasing a failed batch frees the batches behind it');
  const to = await waitChain('J', 3, 'late', 40); ok(to.timedOut === true, 'a stuck gate times out instead of hanging the job');
  closeChain('J', [1, 2, 3]); ok((await waitChain('J', 1, 'early')).waited === 0, 'closed gates never block');
}

// ---------- 5. parallel campaign batches inside runNext ----------
function mkEnv() {
  const db = new DatabaseSync(':memory:');
  db.exec(fs.readFileSync('schema.sql', 'utf8').split('\n').filter((l) => !l.trim().startsWith('--')).join('\n'));
  for (const c of ['gen_job TEXT', 'gen_lease TEXT', 'gen_opts TEXT']) { try { db.exec('ALTER TABLE prospects ADD COLUMN ' + c); } catch (e) { } }
  const D1 = { prepare(sql) { let args = []; const st = { bind(...a) { args = a; return st; }, async first() { return db.prepare(sql).get(...args) || null; }, async all() { return { results: db.prepare(sql).all(...args) }; }, async run() { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes) } }; } }; return st; } };
  return { db, env: { DB: D1, KV: { get: async () => null, put: async () => { } }, DESIGN_LIBRARY_ENABLED: 'on' } };
}
const nowIso = () => new Date().toISOString();
async function setup(pkg = 'full', envOver = {}) {
  const { db, env } = mkEnv(); Object.assign(env, envOver);
  db.prepare('INSERT INTO prospects (id, slug, status, created_at, updated_at) VALUES (?,?,?,?,?)').run('p1', 'p1', 'draft', nowIso(), nowIso());
  const job = newJob({ package_type: pkg });
  for (const t of job.tasks) if (!/^camp_render_/.test(t.key)) t.status = 'done'; // everything before the campaign batches is done
  db.prepare('UPDATE prospects SET gen_job=?, gen_lease=NULL WHERE id=?').run(JSON.stringify(job), 'p1');
  return { db, env, job };
}
const jobOf = (db) => JSON.parse(db.prepare('SELECT gen_job FROM prospects WHERE id=?').get('p1').gen_job);
// stub that follows the same gate protocol as the route: early (code) -> copy (slow, outside the gates) -> late (hero / kit / variety / dedupe) -> render
function routeStub(log, { copy = 60, late = 10, render = 40, failIdx = 0, track = null } = {}) {
  return async (env, id, task, job) => {
    const idx = +task.key.replace(/\D+/g, '');
    const ev = (s) => log.push(s + ':' + idx + '@' + Date.now());
    if (track) { track.live++; track.max = Math.max(track.max, track.live); }
    try {
      await waitChain(job.id, idx - 1, 'early'); ev('early'); markChain(job.id, idx, 'early');
      await sleep(copy);
      if (failIdx === idx) throw new Error('batch ' + idx + ' boom');
      await waitChain(job.id, idx - 1, 'late'); ev('late'); await sleep(late); markChain(job.id, idx, 'late');
      await sleep(render); ev('done');
      return { cost: 0.01, note: 'batch ' + idx };
    } finally { if (track) track.live--; }
  };
}
const stamp = (log, kind, i) => +(log.find((x) => x.startsWith(kind + ':' + i + '@')) || '@0').split('@')[1];
{
  const { db, env } = await setup('full');
  const log = []; const t0 = Date.now();
  await runNext(env, 'p1', { runTaskImpl: routeStub(log) });
  const wall = Date.now() - t0, j = jobOf(db);
  ok(j.tasks.filter((t) => /^camp_render_/.test(t.key)).every((t) => t.status === 'done') && j.status === 'done', 'all 4 campaign batches finish in ONE runNext and the job reaches done');
  ok(wall < 4 * (60 + 10 + 40) - 120, 'parallel batches beat the serial sum: ' + wall + ' ms vs ' + 4 * 110 + ' ms serial');
  const e = [1, 2, 3, 4].map((i) => stamp(log, 'early', i)), l = [1, 2, 3, 4].map((i) => stamp(log, 'late', i));
  ok(e.every((x, i) => i === 0 || x >= e[i - 1]) && l.every((x, i) => i === 0 || x >= l[i - 1]), 'batch 1 passes each gate first, then 2, 3, 4 (the series order the dedupe / variety / kit chain needs)');
  ok(stamp(log, 'early', 3) < stamp(log, 'done', 1), 'batches 2-4 start their copy while batch 1 is still working (parallel, not queued behind it)');
  ok(j.tasks.filter((t) => /^camp_render_/.test(t.key)).every((t) => t.group === true && t.duration_ms > 0 && t.duration_ms === t.ms), 'every batch records duration_ms and the group flag');
  ok(j.parallel_campaigns && j.parallel_campaigns.cap === 4 && j.parallel_campaigns.batches.join() === '1,2,3,4', 'the job record notes the parallel group');
  ok(Math.abs(j.cost - 0.04) < 1e-9, 'cost is counted once per batch: ' + j.cost);
  const s = jobSummary(j, { samples: {}, designs: {}, campaigns: [] });
  ok(s.task_duration_ms && s.task_duration_ms.camp_render_2 > 0 && s.wall_ms >= 0 && s.parallel_campaigns, 'job summary exposes per-task wall-clock + wall time + the parallel group');
}
{
  const { db, env } = await setup('full', { CAMP_PARALLEL: '2' });
  const track = { live: 0, max: 0 }; const log = [];
  await runNext(env, 'p1', { runTaskImpl: routeStub(log, { track }) });
  ok(track.max === 2 && jobOf(db).status === 'done', 'CAMP_PARALLEL caps how many batches run at once (memory / browser limits)');
}
{
  const { db, env } = await setup('full', { PARALLEL_CAMPAIGNS: 'off' });
  const track = { live: 0, max: 0 }; const log = [];
  let steps = 0; while ((await runNext(env, 'p1', { runTaskImpl: routeStub(log, { track, copy: 10, late: 2, render: 5 }) })).ran) steps++;
  ok(track.max === 1 && steps === 4 && jobOf(db).status === 'done', 'PARALLEL_CAMPAIGNS=off restores one batch per step');
}
{
  // t449u: a failing batch is retried twice, then recorded; the job no longer dead-ends (it finishes 'partial')
  const { db, env } = await setup('full', { RETRY_BACKOFF_MS: '0,0' });
  const log = [];
  let guard = 0; while ((await runNext(env, 'p1', { runTaskImpl: routeStub(log, { failIdx: 2 }) })).ran && guard++ < 20);
  const j = jobOf(db), st = (k) => j.tasks.find((t) => t.key === k).status;
  ok(j.status === 'partial' && st('camp_render_2') === 'error' && /boom/.test(j.tasks.find((t) => t.key === 'camp_render_2').error), 'a batch that keeps failing is recorded and the job finishes partial (not error)');
  ok(st('camp_render_3') === 'done' && st('camp_render_1') === 'done' && st('camp_render_4') === 'done', 'batches behind a failed one are not left waiting on its gates (no deadlock)');
}
{
  const { db, env } = await setup('campaigns_only');
  const log = [];
  await runNext(env, 'p1', { runTaskImpl: routeStub(log) });
  ok(stamp(log, 'early', 2) >= stamp(log, 'early', 1) && jobOf(db).status === 'done', 'campaigns only: batch 1 (accent read, art plan) is ahead of the others');
}
{
  // the batch-body the library receives: chain info + the earlier batches' runs; the serial path keeps the old body
  const mkBody = async (group) => {
    const { env } = mkEnv(); env.KV = { get: async () => null, put: async () => { } };
    const job = newJob({}); job.id = 'JOB9';
    const task = taskList(15, 'full').find((t) => t.key === 'camp_render_3'); if (group) task.group = true;
    let body = null;
    const p = { id: 'p1', brand_name: 'B', campaigns: Array.from({ length: 15 }, (_, i) => ({ date: '2027-01-0' + (i % 9 + 1), theme: 't' })), gen_opts: {} };
    await runLibraryPipelineTask(env, task, job, p, 'https://x', { store: false, runImpl: async (e, run, b) => { body = b; await e.KV.put('x', 1); } }).catch(() => { });
    return body;
  };
  const g = await mkBody(true), s = await mkBody(false);
  ok(g && g.chain && g.chain.key === 'JOB9' && g.chain.idx === 3 && g.prior_hero_runs.length === 2 && !('prior_hero_band' in g), 'a grouped batch sends its chain position and the earlier runs to read heroes from');
  ok(s && !s.chain && 'prior_hero_band' in s, 'a serial batch keeps the old body (prior hero bands read up front)');
}

// ---------- 6. the prospect write lock ----------
{
  const store = { campaigns: [{}, {}, {}, {}] };
  const attach = (i, ms) => withProspectLock('P', async () => { const copy = JSON.parse(JSON.stringify(store.campaigns)); await sleep(ms); copy[i] = { sample: 'img' + i }; store.campaigns = copy; });
  await Promise.all([attach(0, 40), attach(1, 5), attach(2, 20), attach(3, 1)]);
  ok(store.campaigns.every((c, i) => c.sample === 'img' + i), 'parallel batches attaching images to the same prospect never overwrite each other');
  let boom = false; await withProspectLock('P', async () => { throw new Error('x'); }).catch(() => { boom = true; });
  ok(boom && (await withProspectLock('P', async () => 7)) === 7, 'a failed write does not jam the lock');
}

// ---------- 7. source wiring ----------
{
  const route = fs.readFileSync('src/design/library/route.js', 'utf8');
  const at = (s) => route.indexOf(s);
  ok(at("await chWait('early')") > 0 && at("await chWait('early')") < at("let featUsed = null") && at("chMark('early')") > at('await runSpread(); // after each campaign') && at("await chWait('late')") > at("lap('planning')") && at("await chWait('late')") < at("const heroCp") && at("chMark('late')") > at('status.review_dedupe = { error') && at("chMark('late')") < at('const ctx = { k,'), 'route: early gate before the featured spread and after the usage spread; late gate before the hero stage and after the review dedupe');
  const pl = fs.readFileSync('src/pipeline.js', 'utf8');
  ok(/leaseFor\(task\)/.test(pl) && /45e3/.test(pl) && /PARALLEL_CAMPAIGNS/.test(pl) && /CAMP_PARALLEL/.test(pl), 'pipeline: per-step lease + 45 s heartbeat, parallel group switches');
}

console.log(failed ? '\n' + failed + ' FAILED of ' + n : '\nt445u cost + speed: ' + n + ' checks passed');
if (failed) process.exit(1);
