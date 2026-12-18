import { applyLogoGuard } from './logo-guard.js';
import { resetOutpaints } from './design/library/ai-cap.js';
import { libraryTaskKind, runLibraryPipelineTask } from './design/library/pipeline-lib.js';
import { refreshStoredSlot } from './design/library/refresh-slot.js';
import { assetProfile, profileDecision } from './asset-profile.js';
import { finishState, staleRunning, leaseFor, GROUP_LEASE_MS } from './job-finish.js';
import { openChain, releaseChain, closeChain, waitChain } from './design/library/chain.js';
import { normalizePackageType } from './package-type.js';
import { onTaskError, failTask, settledStatus, failedSteps, backoffMs, finalSweep } from './task-retry.js';
import { withProspectLock } from './design/library/live-attach.js';
import { freshStart, sweepAfterOldRun } from './regen-reset.js';
// The Generate pipeline: one explicit button in the dashboard runs these steps in order, one small step per
// request (or per cron tick if the tab is closed), so no single Worker invocation runs long.
//   1 Scrape brand  2 Brand read + note  3 Pop-ups (copy + 4 designs)  4 Welcome emails (copy + 8 designs)
//   5 Campaign calendar (brief-driven plan)  6 Campaign emails (copy + 15 designs)
// State lives in prospects.gen_job (JSON). A lease (prospects.gen_lease) stops two runners doing the same step.
import { now, quoteKey } from './util.js';
import { getProspect, updateProspect, recordCost } from './db.js';
import { scrapeBrand, suggestedDiscount } from './scrape.js';
import { chat, facts, RULES, noDash, flowPrompt, estimateCost } from './generate.js';
import { cleanTheme } from './text-clean.js';
import { monthContext, ANGLE_RULES, parseMonth, polishCalendar } from './calendar-angles.js';
import { planCalendar, calendarPrompt, noRepeatLayouts, dropOfferRows, SENDS_PER_MONTH, resolveCampaignCalendar, catalogueProfile } from './calendar.js';
import { cleanPopupSteps } from './popup-copy.js';
import { ctxOf } from './render.js';
import { defaultNote } from './note.js';
import { shortName } from './util.js';
import { mergeQa, qaThemeFallbacks } from './qa-gate.js';
import { runQaLoop, crossBrandRule, foreignTerms } from './qa-loop.js';
import { runDataQa } from './data-qa.js';
import { reviewDecision } from './review-providers.js';

import { STAGES, taskList, newJob, jobSummary } from './gen-state.js';
import { runV6Task, popupHint } from './pipeline-v6.js';
export { runDataQa };
export { STAGES, taskList, newJob, jobSummary };

// ---- schema: two columns, added on first use ----
let colsReady = false;
export async function ensureGenCols(env) {
  if (colsReady) return;
  for (const c of ['gen_job TEXT', 'gen_lease TEXT', 'gen_opts TEXT']) { try { await env.DB.prepare('ALTER TABLE prospects ADD COLUMN ' + c).run(); } catch (e) { /* already there */ } }
  colsReady = true;
}
async function readJob(env, id) { const r = await env.DB.prepare('SELECT gen_job FROM prospects WHERE id=?').bind(id).first(); try { return r && r.gen_job ? JSON.parse(r.gen_job) : null; } catch (e) { return null; } }
async function writeJob(env, id, job) { await env.DB.prepare('UPDATE prospects SET gen_job=? WHERE id=?').bind(JSON.stringify(job), id).run(); }
export async function getJob(env, id) { await ensureGenCols(env); return readJob(env, id); }

export async function startJob(env, id, opts = {}) {
  await ensureGenCols(env);
  // t57 v258 (the owner t594u): a gift-level Regenerate (opts.fresh) is a true top-down rebuild: every saved cache / ledger / audit / spend record of
  // the gift is cleared, the site is read again and the counters restart (src/regen-reset.js). The gift's id, slug and links never change.
  if (opts.fresh) {
    const job = newJob({ ...opts, rescrape: true });
    const p = await getProspect(env, id);
    if (!p) throw new Error('Gift not found');
    const old = await readJob(env, id);
    const lease = (await env.DB.prepare('SELECT gen_lease FROM prospects WHERE id=?').bind(id).first().catch(() => null)) || {};
    // an old step still running keeps its lease: the new job starts the moment that step ends (it sees it was replaced and writes nothing back)
    const keepLease = !!(old && old.status === 'running' && lease.gen_lease && lease.gen_lease > now());
    await resetOutpaints(env, id);
    delete CALLS[id];
    const r = await freshStart(env, p, job, { keepLease });
    job.fresh_report = { kv_cleared: r.kv.removed, waited_for_running_step: keepLease };
    return job;
  }
  const job = newJob(opts);
  // t448u: every new job starts with a fresh paid-outpaint count; "Start over" (rescrape) also drops the cached art plan and image kit so a re-run
  // really exercises the current models instead of replaying the old Nano Banana assets
  await resetOutpaints(env, id);
  if (opts.rescrape && env.KV) await Promise.all([`design-lib:art:${id}`, `design-lib:kit:${id}`].map(async (k) => { try { await env.KV.delete(k); } catch (e) { } }));
  await env.DB.prepare('UPDATE prospects SET gen_job=?, gen_lease=NULL, generate_status=?, updated_at=? WHERE id=?').bind(JSON.stringify(job), 'running', now(), id).run();
  return job;
}
export async function retryJob(env, id) {
  await ensureGenCols(env);
  const job = await readJob(env, id);
  if (!job) return null;
  for (const t of job.tasks) if (t.status === 'error' || t.status === 'running') { t.status = 'pending'; t.error = null; t.retries = 0; t.auto_retries = 0; t.last_error = null; delete t.blocked_by; } // t398u: a manual retry gets a fresh restart budget
  job.status = 'running'; job.error = null; job.finished_at = null; delete job.failed_steps;
  await env.DB.prepare('UPDATE prospects SET gen_job=?, gen_lease=NULL, generate_status=? WHERE id=?').bind(JSON.stringify(job), 'running', id).run();
  return job;
}

const LEASE_MS = 4 * 60e3; // the lease a runner takes first; once the step is known it is shortened to that step's own lease (job-finish.js leaseFor)
// stages that can run beside another (library mode): key of the step that leads -> keys that ride along
// t468u (the owner t466u): the brand read (ICP + image ranking) never reads the intel step's output (it builds its own facts from the scrape and
// the brief), so the two DeepSeek calls run side by side; both re-read the prospect right before they write brand_intel and merge.
export const COMPANIONS = { intel: ['brand_read'], popup_render: ['calendar'] };
// t57 v259 (audit #14): the lease names its owner job: gen_lease = "<ISO until>|<job id>". Only the owner job can renew or release it, so a
// zombie step of a replaced job (Regenerate while a step was still running) can neither keep the lease alive nor free the new job's lease.
// The ISO prefix keeps the old time comparisons (a bare ISO lease from before v259 is still read as expired / free by its time).
export const leaseValue = (until, owner) => owner ? until + '|' + owner : until;
async function acquire(env, id, owner = null) {
  const until = new Date(Date.now() + LEASE_MS).toISOString();
  const r = await env.DB.prepare('UPDATE prospects SET gen_lease=? WHERE id=? AND (gen_lease IS NULL OR substr(gen_lease,1,24) < ?)').bind(leaseValue(until, owner), id, now()).run();
  return (r.meta && r.meta.changes) === 1;
}
// long steps call this between phases so a slow step never loses its lease (and a second runner never starts beside it)
export async function renewLease(env, id, ms = LEASE_MS, owner = null) {
  const until = new Date(Date.now() + ms).toISOString();
  if (!owner) { await env.DB.prepare('UPDATE prospects SET gen_lease=? WHERE id=?').bind(until, id).run(); return; }
  await env.DB.prepare("UPDATE prospects SET gen_lease=? WHERE id=? AND substr(gen_lease, 26) = ?").bind(leaseValue(until, owner), id, owner).run();
}
// a step still marked running when a NEW runner holds the lease was killed mid-flight (CPU / memory / deploy): put it back (twice at most), then fail it
export function recoverStale(job, nowMs = Date.now()) {
  const out = [];
  for (const t of job.tasks || []) {
    if (t.status !== 'running') continue;
    const age = nowMs - Date.parse(t.started_at || 0); if (!(age > leaseFor(t))) continue; // t445u: per-step limit (whoever holds the lease now means the earlier runner stopped renewing it)
    t.retries = (t.retries || 0) + 1;
    if (t.retries > 2) failTask(job, t, 'step stopped twice without finishing (Worker limit?)'); // t449u: only an early brand step stops the job; a deliverable step is left to retry
    else { t.status = 'pending'; t.note = `restarted after the previous run stopped (attempt ${t.retries + 1})`; }
    out.push(t.key);
  }
  return out;
}
async function release(env, id, owner = null) {
  if (!owner) { await env.DB.prepare('UPDATE prospects SET gen_lease=NULL WHERE id=?').bind(id).run(); return; }
  await env.DB.prepare("UPDATE prospects SET gen_lease=NULL WHERE id=? AND (substr(gen_lease, 26) = ? OR instr(gen_lease,'|') = 0)").bind(id, owner).run();
}

// Nothing is left to run: the job is 'done', or 'partial' when a deliverable step still needs a retry (never shown as ready).
async function closeJob(env, id, job) {
  if (env.FINAL_SWEEP !== 'off' && finalSweep(job)) { await writeJob(env, id, job); return; } // v262 (tests of the pre-v262 retry counts pass FINAL_SWEEP=off): one automatic sweep of failed deliverable steps before 'partial'
  const st = settledStatus(job);
  job.status = st; job.finished_at = now();
  if (st === 'partial') { job.failed_steps = failedSteps(job); await writeJob(env, id, job); await updateProspect(env, id, { generate_status: 'error' }).catch(() => { }); return; }
  delete job.failed_steps;
  await writeJob(env, id, job); await updateProspect(env, id, { generate_status: 'ready', generated_at: now() });
}

// Run the next pending step. Returns { job, ran, locked }.
export async function runNext(env, id, { origin, runTaskImpl } = {}) {
  const doTask = runTaskImpl || runTask; // tests inject a stub
  await ensureGenCols(env);
  let job = await readJob(env, id);
  // A job closed as "done" while a step was still running (its Worker was killed) is reopened here, so the stuck step restarts.
  if (job && job.status === 'done' && staleRunning(job).length) {
    job.status = 'running'; job.finished_at = null; job.reopened_at = now();
    await writeJob(env, id, job); await updateProspect(env, id, { generate_status: 'running' }).catch(() => { });
  }
  if (!job || job.status !== 'running') return { job, ran: false };
  const owner = job.id || null;
  if (!(await acquire(env, id, owner))) return { job, ran: false, locked: true };
  try {
    job = await readJob(env, id); // fresh after the lease
    if (job && job.status === 'running' && recoverStale(job).length) {
      await writeJob(env, id, job);
      // t398u: when the restart budget is spent the job fails, and the dashboard must say so (it used to stay on "running")
      if (job.status === 'error') await updateProspect(env, id, { generate_status: 'error' }).catch(() => { });
    }
    if (job && job.status !== 'running') return { job, ran: false };
    const task = job && job.status === 'running' ? job.tasks.find(t => t.status === 'pending') : null;
    if (!task) {
      // Close the job only when nothing is pending or running. A step still running (not yet stale) keeps the job open.
      const fin = job ? finishState(job) : 'done';
      if (job && job.status === 'running' && fin === 'done') await closeJob(env, id, job);
      return { job, ran: false };
    }
    // Independent stages run side by side (t362u): the campaign calendar needs only the brand brief, never the welcome / pop-up
    // renders, so it runs inside the pop-up + welcome library step instead of waiting ~50s behind it. Library mode only.
    const batch = [task];
    if (env.PARALLEL_STAGES !== 'off' && COMPANIONS[task.key]) {
      for (const k of COMPANIONS[task.key]) { const c = job.tasks.find(t => t.key === k && t.status === 'pending'); if (c) batch.push(c); }
    }
    // t445u (the owner t446u): the campaign design batches (camp_render_1..4) run as ONE parallel group. They used to run strictly one after
    // the other (Bite: 9.5 min); the DeepSeek copy of every batch and the renders now overlap, while chain gates (design/library/chain.js)
    // keep the few steps that read an earlier batch's results in order, so the 15 sends stay as unique as before.
    const isCamp = (t) => /^camp_render_\d+$/.test(t.key);
    const campGroup = isCamp(task) && env.PARALLEL_CAMPAIGNS !== 'off' ? job.tasks.filter((t) => t.status === 'pending' && isCamp(t)) : [];
    const grouped = campGroup.length > 1;
    const toRun = grouped ? campGroup : batch;
    for (const t of toRun) { t.status = 'running'; t.started_at = now(); if (grouped) t.group = true; if (toRun.length > 1 && !grouped) t.parallel_with = toRun.filter(x => x !== t).map(x => x.key); }
    // the lease follows the step: a fast step holds the job for ~2 min, a heartbeat-protected render for 2.5 min (job-finish.js leaseFor)
    await renewLease(env, id, Math.max(...toRun.map((t) => leaseFor(t))), owner).catch(() => { });
    await writeJob(env, id, job);
    const idxOf = (t) => +String(t.key).replace(/\D+/g, '');
    const runOne = async (t) => {
      const t0 = Date.now();
      try {
        const out = await doTask(env, id, t, job, origin || `https://${env.APP_HOST || 'app.' + (env.GIFT_DOMAIN || 'yourdomain.com')}`);
        t.status = out && out.skipped ? 'skipped' : 'done';
        t.note = out && out.note || null;
        if (CALLS[id] && !grouped && batch.length === 1) { t.ai_calls = CALLS[id]; delete CALLS[id]; }
        job.cost_by_task = { ...(job.cost_by_task || {}), [t.key]: +(((job.cost_by_task || {})[t.key] || 0) + (out?.cost || 0) + (out?.critic_cost || 0)).toFixed(5) };
        if (out && out.cost) { t.cost = out.cost; job.cost = (job.cost || 0) + out.cost; }
        if (out && out.critic_cost) { t.critic_cost = out.critic_cost; job.cost = (job.cost || 0) + out.critic_cost; job.cost_split = { ...(job.cost_split || {}), vision: (job.cost_split?.vision || 0) + out.critic_cost }; }
        if (out && out.cost) job.cost_split = { ...(job.cost_split || {}), copy: (job.cost_split?.copy || 0) + out.cost };
      } catch (e) {
        // t449u: a thrown step is retried twice (short pause) before it counts as failed; a failed deliverable step no longer stops the gift
        const verdict = onTaskError(job, t, e, { noRetry: !!(e && e.noRetry) });
        if (verdict === 'fatal') await updateProspect(env, id, { generate_status: 'error' }).catch(() => { });
        else if (verdict === 'retry') { const w = backoffMs(env, t.auto_retries); if (w) await new Promise((r) => setTimeout(r, w)); }
      } finally { if (grouped) releaseChain(job.id, idxOf(t)); }
      t.ms = Date.now() - t0; t.duration_ms = t.ms; // t445u: wall-clock per step, on the job record
    };
    if (!grouped) await Promise.all(batch.map(runOne));
    else {
      const idxs = campGroup.map(idxOf);
      const cap = Math.max(1, Math.min(4, +env.CAMP_PARALLEL || 4)); // t57 v225: 4 parallel campaign batches
      openChain(job.id, idxs);
      job.parallel_campaigns = { cap, batches: idxs, started_at: now() };
      const hb = setInterval(() => { renewLease(env, id, GROUP_LEASE_MS, owner).catch(() => { }); }, 45e3);
      // a finished batch is saved at once (the dashboard shows each batch as it lands); "Start over" and "Stop" win over this write
      let superseded = false;
      const flush = async () => {
        const cur = await readJob(env, id);
        if (cur && cur.id !== job.id) { superseded = true; return; }
        if (cur && cur.status === 'stopped') job.status = 'stopped';
        await writeJob(env, id, job);
      };
      try {
        const queue = [...campGroup]; let live = 0;
        // a campaigns-only gift has no flow run: batch 1 reads the site accent colour and saves it before the other batches load the brand
        const leadFirst = normalizePackageType(job.package_type) === 'campaigns_only';
        await new Promise((resolve) => {
          const pump = () => {
            while (live < cap && queue.length && job.status === 'running' && !superseded) {
              const t = queue.shift(); live++;
              t.status = 'running'; t.started_at = now(); t.group = true; // started_at = when this batch really starts (queued ones waited for a free slot)
              const go = leadFirst && idxOf(t) > idxs[0] ? waitChain(job.id, idxs[0], 'early').then(() => null) : Promise.resolve();
              go.then(() => runOne(t)).then(flush).catch(() => { }).finally(() => { live--; pump(); });
            }
            if (!live) resolve();
          };
          pump();
        });
        // batches that never started (an earlier batch failed or the job was stopped) go back to pending
        for (const t of queue) { t.status = 'pending'; t.started_at = null; delete t.group; }
      } finally { clearInterval(hb); closeChain(job.id, idxs); }
      if (CALLS[id]) { task.ai_calls = CALLS[id]; delete CALLS[id]; }
    }
    if (batch.length > 1 && CALLS[id]) { task.ai_calls = CALLS[id]; delete CALLS[id]; }
    // "Start over" while this step ran: a newer job owns the row now, so never write the old one back
    const cur = await readJob(env, id);
    if (cur && cur.id !== job.id) return { job: cur, ran: true, superseded: true };
    // a stop pressed while this step ran wins: keep the job stopped, never write it back as running
    if (cur && cur.status === 'stopped') job.status = 'stopped';
    if (job.status === 'running' && finishState(job) === 'done') { await closeJob(env, id, job); return { job, ran: true }; }
    await writeJob(env, id, job);
    return { job, ran: true };
  } finally { await release(env, id, owner).catch(() => { }); }
}

// Cron: keep any running job moving if the dashboard tab was closed. Small budget per tick.
// t362u: was 3 steps / 6 min per tick, so a tab-less run paused ~40s at every tick boundary (~28% of Alan's 11m53s was idle).
// A tick now keeps going through the whole job; the budget is checked before each step, a step is <= ~4 min, a cron run may last 15 min.
export async function tickJobs(env, { maxSteps = 24, budgetMs = 8 * 60e3, runTaskImpl } = {}) {
  await ensureGenCols(env);
  // A job closed as "done" while a step was still "running" is picked up too, so runNext can reopen it and restart the stuck step.
  const { results } = await env.DB.prepare("SELECT id FROM prospects WHERE (json_extract(gen_job,'$.status')='running' OR (json_extract(gen_job,'$.status')='done' AND gen_job LIKE '%\"status\":\"running\"%')) AND (gen_lease IS NULL OR gen_lease < ?) ORDER BY updated_at LIMIT 3").bind(now()).all();
  const t0 = Date.now(); let steps = 0;
  for (const r of results || []) {
    while (steps < maxSteps && Date.now() - t0 < budgetMs) {
      const out = await runNext(env, r.id, { runTaskImpl });
      if (!out.ran) break;
      steps++;
      if (out.job && out.job.status !== 'running') break;
    }
  }
  return steps;
}

// ---------- the steps ----------
export const CALLS = {}; // per-prospect AI call log for the step in flight (diagnostics: tokens, cached tokens, host, cost)
async function useAi(env, id, usage, kind) {
  const cost = estimateCost(usage); usage.cost = usage.cost || cost;
  if (usage.log && usage.log.length) { CALLS[id] = [...(CALLS[id] || []), ...usage.log]; usage.log = []; }
  await recordCost(env, id, usage, kind).catch(() => { });
  return Number(usage.cost) || 0;
}
const newUsage = () => ({ prompt: 0, completion: 0, cost: 0, via: null, model: null });

export async function applyScrape(env, p) {
  const theme = await scrapeBrand(env, p.website_url);
  // a re-scrape must never lose what the last one found (stores rate-limit or 403 repeat visits)
  const prev = p.theme && host(p.theme.url) === host(theme.url || p.website_url) ? p.theme : null;
  if (prev) {
    for (const k of ['products', 'reviews', 'faqs', 'nav']) if (!(theme[k] || []).length && (prev[k] || []).length) theme[k] = prev[k];
    // never lose a real review we already had: keep the old ones the new scrape did not see again (same dedupe key)
    if ((theme.reviews || []).length && (prev.reviews || []).length) {
      const seen = new Set(theme.reviews.map(r => quoteKey(r.quote, 60)));
      theme.reviews = [...theme.reviews, ...prev.reviews.filter(r => r && r.quote && !seen.has(quoteKey(r.quote, 60)))].slice(0, 60);
    }
    for (const k of ['logo', 'favicon', 'home', 'about_text', 'review_stats', 'founder']) if (!theme[k] && prev[k]) theme[k] = prev[k];
    if (!theme.policies || !Object.keys(theme.policies).length) theme.policies = prev.policies || theme.policies;
  }
  // Data-phase QA loop: zero products stops here (QaStop), text-covered images are excluded from heroes,
  // review modules pick real data or are skipped, image-thin brands get quote/typography heroes.
  theme.products = (theme.products || []).filter(x => x && x.source !== 'og');
  const decisions = await runDataQa(theme, { allowAiBackdrops: !!env.AI && env.AI_BACKDROPS === 'on' });
  if (p.prospect_photo) { theme.founder = { ...(theme.founder || {}), photo: p.prospect_photo }; theme.heroes = { ...(theme.heroes || {}), founder: p.prospect_photo }; }
  const patch = { theme, aov_estimate: theme.aov_estimate ?? null };
  const locked = p.discount_source === 'manual' || p.discount_source === 'brief';
  if (!locked) {
    const sug = suggestedDiscount(theme);
    const hasValue = p.discount_value != null || p.discount_percent != null;
    if (!p.discount_type) patch.discount_type = sug.type;
    if (!hasValue) { patch.discount_type = sug.type; patch.discount_value = sug.value; patch.discount_source = 'auto'; }
    else if (p.discount_value == null && p.discount_percent != null) patch.discount_value = p.discount_percent;
    const typ = patch.discount_type || p.discount_type || 'percent';
    if (typ === 'percent') patch.discount_percent = patch.discount_value ?? p.discount_value ?? p.discount_percent ?? sug.value;
  }
  patch.samples = {}; // brand changed: old samples are stale
  await updateProspect(env, p.id, patch);
  theme.asset_profile = assetProfile(theme, null);
  theme._qa_decisions = [reviewDecision(theme), profileDecision(theme.asset_profile, 'scrape'), ...decisions];
  return theme;
}

async function otherBrandNames(env, id) {
  try { const r = await env.DB.prepare('SELECT brand_name FROM prospects WHERE id != ? AND brand_name IS NOT NULL LIMIT 1000').bind(id).all(); return (r.results || []).map(x => x.brand_name).filter(Boolean); } catch (e) { return []; }
}

const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
function briefForCalendar(p) {
  const v = p.brand_intel?.v6 || {};
  return { icp: v.icp || null, voice: v.voice || null, story_beats: v.story_beats || [], proof: v.proof || [], differentiators: v.differentiators || [], hero_product: v.hero_product || null, quiz: v.quiz || null, faqs: (p.theme?.faqs || []).slice(0, 6), review_stats: p.theme?.review_stats || null, products: (p.theme?.products || []).filter(x => !x.hidden).slice(0, 12).map(x => x.title), owner_direction: p.brief || '' };
}
function seedPlan(p) {
  const [y, mo] = String(p.calendar_month || '').split('-').map(Number);
  const prods = (p.theme?.products || []).filter(x => !x.hidden).map(x => shortName(x.title));
  const intel = p.brand_intel?.v6 || p.brand_intel || {};
  // t386u: the seed names the brand's real category (deodorant, not the first product's empty `type`)
  const profile = catalogueProfile(p.theme || {}, p.brand_name || '');
  return planCalendar({ year: y, month: mo, brief: p.brief || '', notes: p.personal_notes || '', brand: p.brand_name, products: prods, category: profile.category || (p.theme?.products || [])[0]?.type || '', intelText: [intel.icp, intel.notes_for_copy].filter(Boolean).join(' ') });
}

async function runTask(env, id, task, job, origin) {
  let p = await getProspect(env, id);
  try { cleanTheme(p.theme || {}); } catch (e) { }
  try { applyLogoGuard(p.theme || null); } catch (e) { }   // t438u: a product photo / solid block is never the logo (wordmark instead)   // t386u: scraped text is sanitised again on every read (stored themes pre-date the scrape-time clean)
  // t472u: re-render one stored email with the current templates (no planning, no model call); the rest of the gift is untouched
  if (task.refresh && task.refresh.run && task.refresh.slot) {
    const rr = await refreshStoredSlot(env, p, task.refresh.run, task.refresh.slot);
    if (!rr.changed) return { skipped: true, note: 'Nothing to refresh in ' + task.refresh.slot };
    if (!rr.url) throw new Error('Refresh did not produce an image for ' + task.refresh.slot);
    return withProspectLock(id, async () => {
      p = await getProspect(env, id);
      const [kind, n] = task.refresh.slot.split('-'); const i = +n - 1;
      if (kind === 'campaign') { if (p.campaigns[i]) p.campaigns[i].sample = rr.url; }
      else { p.samples = p.samples || {}; p.samples[kind] = p.samples[kind] || []; p.samples[kind][i] = rr.url; }
      if (rr.package) { p.samples = p.samples || {}; p.samples.package = { ...(p.samples.package || {}), ...rr.package }; }
      await updateProspect(env, id, kind === 'campaign' ? { samples: p.samples, campaigns: p.campaigns } : { samples: p.samples });
      return { cost: 0, note: 'Refreshed ' + task.refresh.slot + ' (' + rr.changed + ' markup fixes); text collisions: ' + ((rr.gates && rr.gates.text_collision && rr.gates.text_collision.length) || 0) };
    });
  }
  // Design library (the only design path since the KV switch design-lib:flag went on for every gift): the design steps render from the
  // library and the library planner writes the copy, so the plan / copy steps of the old engine are skipped (libraryTaskKind 'skip').
  if (libraryTaskKind(task)) {
    // keep the lease alive while a long library step runs (Liquid Plus campaigns: planning ~8 min > 4 min lease, so the
    // cron saw a "stale" step and restarted it; the dashboard showed campaigns still generating)
    const hb = setInterval(() => { renewLease(env, id, leaseFor(task), job && job.id).catch(() => { }); }, 45e3); // t445u: shorter lease + heartbeat: a killed step is recovered in ~3 min, not 4.5
    let lib;
    try { lib = await runLibraryPipelineTask(env, task, job, p, origin); } finally { clearInterval(hb); }
    if (lib && lib.skipped) return lib;
    if (lib && lib.outputs) return withProspectLock(id, async () => { // t445u: parallel campaign batches write the prospect one at a time
      p = await getProspect(env, id);
      for (const [slot, u] of Object.entries(lib.outputs)) {
        const [kind, n] = slot.split('-'); const i = +n - 1;
        if (kind === 'campaign') { if (p.campaigns[i]) p.campaigns[i].sample = u; }
        else { p.samples = p.samples || {}; p.samples[kind] = p.samples[kind] || []; p.samples[kind][i] = u; }
      }
      // the campaign list is only written back when this step attached campaign images: the calendar step may be writing it right now
      if (lib.package) { p.samples = p.samples || {}; p.samples.package = { ...(p.samples.package || {}), ...lib.package }; }
      const wp = { samples: p.samples };
      if (Object.keys(lib.outputs).some(sl => sl.startsWith('campaign-'))) wp.campaigns = p.campaigns;
      await updateProspect(env, id, wp);
      return { cost: lib.cost || 0, note: lib.note };
    });
    throw new Error('Design library returned nothing for ' + task.key);
  }
  if (task.key === 'scrape') {
    if (!p.website_url) throw new Error('Add their website first');
    // v258: the first step of a fresh run clears whatever a step of the previous run wrote after the reset, and restarts the spend window
    if (job.fresh && !job.swept_at) { const sw = await sweepAfterOldRun(env, p, job); job.sweep = { kv_cleared: sw.removed }; await writeJob(env, id, job); p = await getProspect(env, id); }
    if (p.theme && !job.rescrape && host(p.theme.url) === host(p.website_url)) {
      // still run the data rules on the saved theme so the decision log is complete
      const theme = { ...p.theme };
      try { const d = await runDataQa(theme, { allowAiBackdrops: !!env.AI && env.AI_BACKDROPS === 'on' }); mergeQa(job, [], [], d); }
      catch (e) { if (e.log) mergeQa(job, [], [], e.log); await writeJob(env, id, job); throw new Error(e.message); }
      await updateProspect(env, id, { theme });
      await writeJob(env, id, job);
      return { skipped: true, note: 'Already pulled from ' + host(p.website_url) + '.' };
    }
    try {
      const theme = await applyScrape(env, p);
      mergeQa(job, [], [], theme._qa_decisions || []);
    } catch (e) {
      if (e.log) mergeQa(job, [], [], e.log);
      await writeJob(env, id, job);
      throw Object.assign(new Error(e.message), { noRetry: e.code === 'QA_STOP' }); // QaStop (retrying cannot help): clear "No products found on ..." message, nothing else runs
    }
    await writeJob(env, id, job);
    return { note: 'Pulled from ' + host(p.website_url) + '.' };
  }
  if (!p.theme) throw new Error('Brand scrape is missing. Retry from step 1.');
  const ctx = facts(p);
  const usage = newUsage();
  if (task.key === 'intel') {
    const intel = noDash(await chat(env, [
      { role: 'system', content: RULES },
      { role: 'user', content: 'Build a Brand Intelligence JSON for this brand. Keys: icp (string: who buys, age, lifestyle, why), voice (string), founder_angle (string), hero_sku (string, must be a real product title or empty), objections (string[]), brief_angles (string[]: the campaign angles the human brief asks for, in its own words), key_dates (string[]: dates in ' + ctx.month + ' that matter to THIS niche and audience, only real ones), holidays_relevant (string[] of moments that truly fit this niche and the target month ' + ctx.month + '), offer_recommendation (percent|dollar|gift|mystery, suggestion only), notes_for_copy (string). The human brief has priority over generic assumptions. Brand context:\n' + JSON.stringify(ctx) },
    ], usage));
    if (!intel || typeof intel !== 'object') throw new Error('The AI returned no brand read (' + (usage.error || 'empty response') + ')');
    // t468u: brand_read may run beside this step and store brand_intel.v6: re-read and keep it (never overwrite the companion's write)
    await withProspectLock(id, async () => {
      const fresh = (await getProspect(env, id)) || p;
      const keepV6 = fresh.brand_intel && fresh.brand_intel.v6 ? { v6: fresh.brand_intel.v6 } : {};
      const patch = { brand_intel: { ...intel, ...keepV6 }, copy: { ...(fresh.copy || p.copy || {}), intel } };
      if (!String(fresh.note || p.note || '').trim()) patch.note = defaultNote(p, ctxOf(p));
      await updateProspect(env, id, patch);
    });
    const fb = qaThemeFallbacks((await getProspect(env, id)).theme);
    mergeQa(job, fb.checks, fb.fallbacks);
    await writeJob(env, id, job);
    return { cost: await useAi(env, id, usage, 'generate'), note: intel.icp ? 'ICP: ' + String(intel.icp).slice(0, 140) : null };
  }
  const pack = { ...ctx, intel: p.brand_intel || null };
  // deep brand read (ICP, voice, image tier, site design facts)
  if (task.key === 'brand_read') return runV6Task(env, id, task, job, origin, { getProspect, updateProspect, chat, useAi, writeJob, mergeQa, otherBrandNames, newUsage });
  if (task.key === 'popup_copy') {
    const part = 'popup';
    const hint = popupHint(p);
    const out = noDash(await chat(env, [{ role: 'system', content: RULES }, { role: 'user', content: flowPrompt(ctx, pack, [part]) + hint }], usage));
    const val = out && out[part];
    try { cleanPopupSteps(val); } catch (e) { throw new Error(`${e.message} (${usage.error || 'bad JSON'})`); }
    p = await getProspect(env, id);
    const st = { copy: { [part]: cleanPopupSteps(val) } };
    const terms = foreignTerms(p.theme || {}, { otherBrands: await otherBrandNames(env, id), brief: p.brief || '' });
    mergeQa(job, [], [], await runQaLoop([crossBrandRule(terms, part + ' copy')], st, { scope: part }));
    await writeJob(env, id, job);
    const copy = { ...(p.copy || {}), [part]: st.copy[part] };
    await updateProspect(env, id, { copy });
    return { cost: await useAi(env, id, usage, 'generate') };
  }
  if (task.key === 'calendar') {
    const seed = seedPlan(p);
    const month = p.calendar_month;
    const profile = catalogueProfile(p.theme || {}, p.brand_name || '');
    // t409: month awareness + angle recipe
    const ym = parseMonth(month);
    const extra = [ym ? monthContext({ ...ym, text: [p.brief, p.personal_notes, profile.category, (profile.names || []).join(' '), (p.brand_intel || {}).icp].filter(Boolean).join(' ') }) : '', ANGLE_RULES].filter(Boolean).join('\n');
    const ask = async (kind, repairPrompt) => noDash(await chat(env, [{ role: 'system', content: RULES }, { role: 'user', content: kind === 'repair' || kind === 'refine' ? repairPrompt : calendarPrompt({ month, brandBrief: briefForCalendar(p), pack, profile, extra }) }], usage));
    const resolved = await resolveCampaignCalendar({ ask, month, seed, usage, profile });
    if (resolved.rows && resolved.rows.length) {
      try { const pol = await polishCalendar({ rows: resolved.rows, ask, month, profile }); resolved.rows = pol.rows; resolved.diagnostic = { ...(resolved.diagnostic || {}), polish: pol.diag }; } catch (e) { resolved.diagnostic = { ...(resolved.diagnostic || {}), polish: { error: String(e && e.message || e).slice(0, 120) } }; }
    }
    const cost = usage.prompt || usage.completion || usage.cost ? await useAi(env, id, usage, 'generate') : 0;
    job.calendar = resolved.diagnostic;
    if (resolved.fallback) {
      mergeQa(job, [], ['CAL-ai:seed'], [{ rule: 'CAL-ai', label: 'Campaign calendar', scope: 'calendar', status: 'fallback', fallback: 'seed', iteration: 0, trigger: (resolved.diagnostic.attempts || []).flatMap((a) => a.errors || []).slice(0, 6).join('; ') || 'AI calendar was not usable', detail: `used the seed calendar with scraped product names (${(resolved.rows || []).length} sends in ${month})`, at: new Date().toISOString() }]);
      await writeJob(env, id, job);
    }
    let rows = resolved.rows;
    if (!rows || rows.length < SENDS_PER_MONTH) throw new Error(`The campaign calendar could not be built for ${month} (${usage.error || 'no usable AI plan or seed'}).`);
    const how = resolved.source === 'ai' ? 'AI plan from the brief, ICP and niche dates' : resolved.source === 'ai-repair' ? 'AI plan after a repair pass' : 'seed plan (AI calendar was not usable)';
    rows = dropOfferRows(noRepeatLayouts(rows)).map(r => ({ ...r, image: null, sample: null }));
    p = await getProspect(env, id);
    // keep any design the owner uploaded himself on the same date
    // v262: design uploads are retired: every campaign is generated (an old uploaded image is never re-attached)
    await updateProspect(env, id, { campaigns: rows, copy: { ...(p.copy || {}), campaigns: null, calendar_angles: seed.angles } });
    const ang = (resolved.diagnostic && resolved.diagnostic.angles) || null;
    const angNote = ang && !ang.skipped ? ` Angle check: ${ang.weak_before} generic or off-category, ${ang.regenerated} regenerated, ${ang.replaced} rewritten from real products, ${ang.weak_after || 0} left.` : '';
    return { cost, note: `${rows.length} sends (${how}). Angles: ${seed.angles.join(', ') || 'brand ICP'}.${angNote}` };
  }
  throw new Error('Unknown step ' + task.key);
}

// Stop: halts the job after the step in flight. Finished steps stay on the job so they can be reviewed or thrown away.
export async function stopJob(env, id) {
  await ensureGenCols(env);
  const job = await readJob(env, id);
  if (!job) return null;
  if (job.status === 'running') { job.status = 'stopped'; job.stopped_at = now(); await writeJob(env, id, job); }
  return job;
}
