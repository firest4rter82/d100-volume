// t449u (the owner t449u): calm step-by-step live progress, QA behind a closed toggle, and auto-continue on transient step failures.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { runNext, retryJob } from '../src/pipeline.js';
import { newJob, jobSummary, nowLine, qaStatus, monthName } from '../src/gen-state.js';
import { onTaskError, settledStatus, MAX_AUTO_RETRIES, FATAL_KEYS } from '../src/task-retry.js';

let n = 0, failed = 0;
const ok = (c, m) => { n++; if (!c) { failed++; console.error('FAIL', m); } else console.log('ok - ' + m); };

// ---------- 1. scoped steps + "now working on" per package ----------
const P = { calendar_month: '2027-01', samples: {}, designs: {}, campaigns: [] };
const set = (job, f) => { for (const t of job.tasks) { const s = f(t); if (s) t.status = s; } return job; };
{
  ok(monthName('2027-01') === 'January' && monthName('2027-12') === 'December', 'month label from calendar_month');
  const full = jobSummary(newJob({ package_type: 'full' }), P);
  ok(full.stages.map((s) => s.label).join('|') === 'Reading their site|Brand & offer research|Designing 4-step pop-up|Building 8 welcome emails|Planning campaign ideas|Building 15 campaigns', 'full: the six steps in order, in plain words');
  const pw = jobSummary(newJob({ package_type: 'popup_welcome' }), P);
  ok(pw.stages.map((s) => s.key).join() === 'scrape,note,popup,welcome', 'pop-up + welcome: no calendar / campaign steps');
  const co = jobSummary(newJob({ package_type: 'campaigns_only' }), P);
  ok(co.stages.map((s) => s.key).join() === 'scrape,note,calendar,campaigns', 'campaigns only: no pop-up / welcome steps');

  const j1 = set(newJob({ package_type: 'full' }), (t) => (['scrape', 'intel', 'brand_read', 'popup_copy', 'plan_welcome', 'welcome_copy'].includes(t.key) ? 'done' : t.key === 'popup_render' || t.key === 'calendar' ? 'running' : null));
  const s1 = jobSummary(j1, { ...P, samples: { popup: ['a', 'b', 'c'], welcome: [] } });
  ok(/^Designing pop-ups & welcome emails \(3\/12 done\)/.test(s1.now) && /Planning 15 campaign ideas for January$/.test(s1.now), 'full: live line shows real counts + the campaign ideas being planned: ' + s1.now);
  const j2 = set(newJob({ package_type: 'campaigns_only' }), (t) => (t.stage === 'campaigns' && t.key.startsWith('camp_render_1') ? 'running' : t.stage === 'campaigns' ? null : 'done'));
  const s2 = jobSummary(j2, { ...P, campaigns: Array.from({ length: 15 }, (_, i) => ({ date: 'd' + i, sample: i < 8 ? 'u' + i : null })) });
  ok(s2.now === 'Building campaigns (8/15 done)', 'campaigns only: "Building campaigns (8/15 done)" -> ' + s2.now);
  const j3 = set(newJob({ package_type: 'popup_welcome' }), (t) => (t.key === 'popup_render' ? 'running' : t.stage === 'scrape' || t.stage === 'note' || t.key === 'popup_copy' ? 'done' : null));
  const s3 = jobSummary(j3, { ...P, samples: { popup: ['a', 'b', 'c', 'd'], welcome: ['w'] } });
  ok(/\(5\/12 done\)/.test(s3.now) && !/campaign/i.test(s3.now), 'pop-up + welcome: counts only its own 12 pieces, never mentions campaigns');
  ok(nowLine(newJob(), P, {}).text === 'Starting the next step', 'before the first step starts');
  // stage duration on done stages
  const j4 = set(newJob(), () => 'done'); j4.tasks[0].ms = 42000;
  ok(jobSummary(j4, P).stages[0].ms === 42000, 'a finished stage reports its duration');
}

// ---------- 2. QA: one pill, details closed ----------
{
  ok(qaStatus({}) === null, 'no QA data yet: no pill');
  ok(qaStatus({ qa: { passed: true, failed: [] } }).label === 'QA complete', 'QA complete pill (v225)');
  ok(qaStatus({ qa: { passed: false, failed: ['a', 'b'] } }).label === 'QA complete' && qaStatus({ qa: { passed: false, failed: ['a', 'b'] } }).level === 'passed', 'minor notes never surface as a count (v225)');
  ok(qaStatus({ qa: { passed: true, failed: [] } }, { self_qa: { needs_look: ['welcome-2'] } }).notes === 1, 'note count kept for the closed log only');

  const js = fs.readFileSync('src/dashboard/app.js.txt', 'utf8');
  const seg = js.slice(js.indexOf('function fmtDur('), js.indexOf('function drawGen('));
  const make = (job, prospect = {}) => {
    const state = { job, p: { id: 'x', website_url: 'https://a.com', ...prospect } };
    const f = new Function('state', 'P', 'esc', 'money', 'pkgOf', 'GEN_STAGES', seg + '\nreturn genInner;');
    return f(state, () => state.p, (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), (v) => '$' + Number(v).toFixed(2), () => ({ scope: 'everything', popup: 1, welcome: 1, campaigns: 1 }), [])();
  };
  const verbose = (h) => ['Decision log', 'Visual QA (advisory', 'Quality check', 'Worker QA', 'Visual critique', 'Cost by stage', 'Series uniqueness'];
  const base = { ...jobSummary(set(newJob(), () => 'done'), P), status: 'done' };
  const withQa = { ...base, qa: { passed: false, failed: ['W2 logo too small'], fallbacks: ['x'], decisions: [{ status: 'fallback', scope: 'W2', rule: 'r', trigger: 't' }] }, qa_status: { level: 'notes', notes: 1, label: 'QA: 1 minor note' }, self_qa: { checked: 23, passed: 22, unresolved: [], needs_look: [] }, uniqueness: { pass: true, distinct_heroes: 8, emails: 23 }, vqa: { W1: { ok: true, score: 8 } }, stage_costs: { total: 0.1 } };
  const html = make(withQa);
  const m = /<details class="qa-more">/.exec(html);
  ok(!!m, 'QA details live in a <details class="qa-more"> toggle');
  ok(!/<details class="qa-more"[^>]*\sopen/.test(html), 'the QA toggle is closed by default');
  ok(/<summary>Technical QA log<\/summary>/.test(html), 'toggle is labelled "Technical QA log" (v225)');
  ok(/class="qa-pill notes"[^>]*>.*QA: 1 minor note/.test(html), 'one-line QA pill is visible in the main view');
  const outside = html.slice(0, m.index) + html.slice(html.lastIndexOf('</details></div>'));
  ok(verbose().every((w) => !outside.includes(w)), 'no verbose QA / score / cost text outside the closed toggle');
  ok(verbose().filter((w) => html.includes(w)).length >= 3, 'the full QA detail is still one click away inside the toggle');
  const ok2 = make({ ...base, qa: { passed: true, failed: [] }, qa_status: { level: 'passed', notes: 0, label: 'QA passed' } });
  ok(/class="qa-pill ok"/.test(ok2), 'QA pill (ok style)');

  // live view
  const live = make({ ...jobSummary(j1(), { ...P, samples: { popup: ['a'] } }), status: 'running' });
  ok(/Now working on/.test(live) && /Designing pop-ups &amp; welcome emails \(1\/12 done\)/.test(live), 'running card shows the "Now working on" line');
  ok(/class="gchip ok">Done/.test(live) && /class="gchip run">/.test(live), 'done steps get a check chip, the active step a working chip');
  ok(!/qa-pill/.test(live), 'no QA noise before any QA data exists');
  // retrying vs partial vs failed
  const jr = j1(); jr.tasks.find((t) => t.key === 'popup_render').auto_retries = 1; jr.tasks.find((t) => t.key === 'popup_render').status = 'pending'; jr.tasks.find((t) => t.key === 'calendar').status = 'done';
  const retrying = make({ ...jobSummary(jr, P), status: 'running' });
  ok(/Retrying…/.test(retrying) && /Retrying automatically/.test(retrying) && !/Failed|failed/.test(retrying), 'a transient hiccup reads "Retrying…" and never shows a failure');
  const jp = set(newJob(), () => 'done'); jp.tasks.find((t) => t.key === 'camp_render_3').status = 'error'; jp.tasks.find((t) => t.key === 'camp_render_3').error = 'boom'; jp.status = 'partial';
  const partial = make(jobSummary(jp, P));
  ok(/Completed with 1 step to retry/.test(partial) && /Retry failed step</.test(partial) && /Needs retry/.test(partial), 'finished-with-one-failure reads "Completed with 1 step to retry" + a Retry failed step button');
  ok(/Preview the gift page/.test(partial), 'a partial gift can still be previewed');
  const jf = set(newJob(), (t) => (t.key === 'scrape' ? 'error' : null)); jf.status = 'error'; jf.error = 'Read their website: no products';
  ok(/Retry from the failed step/.test(make(jobSummary(jf, P))), 'a stopped early step offers "Retry from the failed step"');
  ok(!/Needs retry|Retrying/.test(make(jobSummary(set(newJob(), () => 'done'), P))), 'a clean finish shows neither');
  function j1() { return set(newJob({ package_type: 'full' }), (t) => (['scrape', 'intel', 'brand_read', 'popup_copy', 'plan_welcome', 'welcome_copy'].includes(t.key) ? 'done' : t.key === 'popup_render' || t.key === 'calendar' ? 'running' : null)); }
  const css = fs.readFileSync('src/dashboard/app.css', 'utf8');
  ok(/\.gen-now/.test(css) && /\.qa-pill/.test(css) && /\.qa-more/.test(css), 'styles for the live line, QA pill and toggle exist');
}

// ---------- 3. auto-retry + non-fatal failures ----------
function mkEnv(over = {}) {
  const db = new DatabaseSync(':memory:');
  db.exec(fs.readFileSync('schema.sql', 'utf8').split('\n').filter((l) => !l.trim().startsWith('--')).join('\n'));
  for (const c of ['gen_job TEXT', 'gen_lease TEXT', 'gen_opts TEXT']) { try { db.exec('ALTER TABLE prospects ADD COLUMN ' + c); } catch (e) { } }
  const D1 = { prepare(sql) { let args = []; const st = { bind(...a) { args = a; return st; }, async first() { return db.prepare(sql).get(...args) || null; }, async all() { return { results: db.prepare(sql).all(...args) }; }, async run() { const r = db.prepare(sql).run(...args); return { meta: { changes: r.changes } }; } }; return st; } };
  return { db, env: { DB: D1, KV: { get: async () => null, put: async () => { } }, PARALLEL_STAGES: 'off', RETRY_BACKOFF_MS: '0,0', FINAL_SWEEP: 'off', ...over } };
}
const nowIso = () => new Date().toISOString();
function setup(pkg = 'full', over = {}) {
  const { db, env } = mkEnv(over);
  db.prepare('INSERT INTO prospects (id, slug, status, created_at, updated_at) VALUES (?,?,?,?,?)').run('p1', 'p1', 'draft', nowIso(), nowIso());
  const job = newJob({ package_type: pkg }); job.id = 'J1';
  db.prepare('UPDATE prospects SET gen_job=?, gen_lease=NULL, generate_status=? WHERE id=?').run(JSON.stringify(job), 'running', 'p1');
  return { db, env };
}
const jobOf = (db) => JSON.parse(db.prepare('SELECT gen_job FROM prospects WHERE id=?').get('p1').gen_job);
const gs = (db) => db.prepare('SELECT generate_status FROM prospects WHERE id=?').get('p1').generate_status;
async function drain(env, impl, max = 80) { let i = 0; while (i++ < max) { const r = await runNext(env, 'p1', { runTaskImpl: impl }); if (!r.ran) break; } }

ok(MAX_AUTO_RETRIES === 2 && FATAL_KEYS.includes('scrape') && !FATAL_KEYS.includes('camp_render_1'), 'policy: 2 automatic retries; the early brand steps are the only fatal ones');
{ // one hiccup, then success: the user never sees a failure
  const { db, env } = setup('full'); const calls = {};
  await drain(env, async (e, id, t) => { calls[t.key] = (calls[t.key] || 0) + 1; if (t.key === 'welcome_copy' && calls[t.key] === 1) throw new Error('DeepSeek 502'); return { note: 'ok' }; });
  const j = jobOf(db), w = j.tasks.find((t) => t.key === 'welcome_copy');
  ok(calls.welcome_copy === 2 && w.status === 'done' && w.auto_retries === 1 && j.status === 'done' && gs(db) === 'ready', 'a transient failure retries cleanly and the gift finishes ready');
  ok(j.tasks.every((t) => t.status === 'done'), 'every other step still ran');
}
{ // two hiccups: still fine (retry budget is 2)
  const { db, env } = setup('full'); const calls = {};
  await drain(env, async (e, id, t) => { calls[t.key] = (calls[t.key] || 0) + 1; if (t.key === 'plan_campaigns' && calls[t.key] < 3) throw new Error('timeout'); return {}; });
  ok(calls.plan_campaigns === 3 && jobOf(db).status === 'done', 'two failures then success still completes (3 attempts)');
}
{ // a step that never works: recorded, blocked dependents marked, everything else completes
  const { db, env } = setup('full'); const calls = {}; const ran = [];
  await drain(env, async (e, id, t) => { calls[t.key] = (calls[t.key] || 0) + 1; ran.push(t.key); if (t.key === 'popup_copy') throw new Error('always bad JSON'); return {}; });
  const j = jobOf(db), st = (k) => j.tasks.find((t) => t.key === k);
  ok(calls.popup_copy === 3, 'retried exactly twice (3 attempts) before giving up');
  ok(st('popup_copy').status === 'error' && st('popup_render').status === 'error' && st('popup_render').blocked_by === 'popup_copy' && !ran.includes('popup_render'), 'the pop-up design step waits on its failed copy step instead of running blind');
  ok(['welcome_copy', 'welcome_render_1', 'welcome_render_2', 'calendar', 'camp_render_1', 'camp_render_4'].every((k) => st(k).status === 'done'), 'welcome series and all campaigns still finished');
  ok(j.status === 'partial' && gs(db) === 'error' && j.failed_steps.length === 2 && j.failed_steps.some((f) => f.blocked), 'job ends "partial" with the failed steps listed, never shown ready');
  const s = jobSummary(j, P);
  ok(s.status === 'partial' && s.failed_steps.length === 2 && s.stages.find((x) => x.key === 'popup').status === 'error' && s.stages.find((x) => x.key === 'welcome').status === 'done', 'summary: only the pop-up stage needs a tap');
  // one tap retries only what is left
  await retryJob(env, 'p1');
  const after = jobOf(db); ok(after.status === 'running' && after.tasks.filter((t) => t.status === 'pending').map((t) => t.key).join() === 'popup_copy,popup_render' && after.tasks.every((t) => !t.auto_retries), 'Retry failed step resets just the failed + blocked steps with a fresh retry budget');
  const ran2 = []; await drain(env, async (e, id, t) => { ran2.push(t.key); return {}; });
  ok(ran2.join() === 'popup_copy,popup_render' && jobOf(db).status === 'done' && gs(db) === 'ready', 'the retry runs only those two steps and the gift becomes ready');
}
{ // a failed campaign batch: the other batches finish, job partial
  const { db, env } = setup('campaigns_only'); const calls = {};
  await drain(env, async (e, id, t) => { calls[t.key] = (calls[t.key] || 0) + 1; if (t.key === 'camp_render_2') throw new Error('render died'); return {}; });
  const j = jobOf(db);
  ok(j.status === 'partial' && j.tasks.filter((t) => /^camp_render_/.test(t.key) && t.status === 'done').length === 3 && calls.camp_render_2 === 3, 'campaign batch 2 fails after 3 attempts; batches 1, 3 and 4 still finish');
}
{ // a calendar that never plans: only the campaign steps wait; the pop-up and welcome series still finish
  const { db, env } = setup('full'); const ran = [];
  await drain(env, async (e, id, t) => { ran.push(t.key); if (t.key === 'calendar') throw new Error('no usable plan'); return {}; });
  const j = jobOf(db), st = (k) => j.tasks.find((t) => t.key === k);
  ok(j.status === 'partial' && st('welcome_render_2').status === 'done' && st('popup_render').status === 'done' && st('camp_render_1').blocked_by === 'calendar' && !ran.some((k) => k.startsWith('camp_')), 'failed calendar: campaigns wait, the rest of the gift completes');
}
{ // fatal early step: retried, then stops cleanly; nothing after it runs
  const { db, env } = setup('full'); const ran = [];
  await drain(env, async (e, id, t) => { ran.push(t.key); if (t.key === 'scrape') throw new Error('site down'); return {}; });
  const j = jobOf(db);
  ok(ran.join() === 'scrape,scrape,scrape' && j.status === 'error' && /site down/.test(j.error) && gs(db) === 'error', 'scrape: 3 attempts, then the job stops cleanly (later steps depend on it)');
}
{ // a deliberate stop (no products) is never retried
  const { db, env } = setup('full'); const ran = [];
  await drain(env, async (e, id, t) => { ran.push(t.key); throw Object.assign(new Error('No products found'), { noRetry: true }); });
  ok(ran.length === 1 && jobOf(db).status === 'error', 'a "no products found" stop is not retried');
}
{ // pure helpers
  const job = { status: 'running', tasks: [{ key: 'camp_render_1', label: 'x', status: 'running' }] };
  ok(onTaskError(job, job.tasks[0], new Error('a')) === 'retry' && job.tasks[0].status === 'pending' && job.status === 'running', 'onTaskError: first failure goes back to pending');
  job.tasks[0].auto_retries = 2; job.tasks[0].status = 'running';
  ok(onTaskError(job, job.tasks[0], new Error('b')) === 'soft' && job.status === 'running' && settledStatus({ status: 'running', tasks: job.tasks }) === 'partial', 'onTaskError: out of retries on a deliverable step is soft; the settled job is partial');
}
if (failed) { console.error('t449 progress UX FAILED ' + failed + '/' + n); process.exit(1); }
console.log('t449 progress UX ok (' + n + ' checks)');
