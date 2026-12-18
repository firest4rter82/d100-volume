// t449u (the owner t449u): resilient generation. A step that throws is retried automatically (twice, with a short pause) before it counts
// as failed. A failed step only stops the whole gift when later steps cannot work without it (the early read of the brand); a failed
// deliverable step is recorded and everything else keeps going, so the gift finishes "partial" with one tap to retry what is left.
// Pure (no I/O) so it can be tested.
export const MAX_AUTO_RETRIES = 2;
// steps every other step builds on: if one of these still fails after its retries the job stops (nothing useful can follow)
export const FATAL_KEYS = ['scrape', 'intel', 'brand_read'];
export const isFatalKey = (key) => FATAL_KEYS.includes(key);
// what cannot run when a step has failed for good (the rest of the gift is unaffected)
export function blockedBy(failedKey) {
  if (failedKey === 'popup_copy') return (t) => t.key === 'popup_render';
  if (failedKey === 'plan_welcome') return (t) => t.key === 'welcome_copy' || /^welcome_render_\d+$/.test(t.key);
  if (failedKey === 'calendar') return (t) => t.key === 'plan_campaigns' || /^camp_(copy|render)_\d+$/.test(t.key);
  if (failedKey === 'plan_campaigns') return (t) => /^camp_(copy|render)_\d+$/.test(t.key);
  return () => false;
}
// pause before retry n (1-based): default 1.5 s then 4 s; env.RETRY_BACKOFF_MS="a,b" overrides (tests use "0,0")
export function backoffMs(env, attempt) {
  const list = String((env && env.RETRY_BACKOFF_MS) || '1500,4000').split(',').map((x) => Math.max(0, +x || 0));
  return list[Math.min(attempt, list.length) - 1] ?? 0;
}
const clip = (e) => String((e && e.message) || e || 'unknown error').slice(0, 300);

// A step threw. Returns 'retry' (put back to pending), 'fatal' (job error) or 'soft' (step failed, the rest continues).
export function onTaskError(job, t, err, { noRetry = false } = {}) {
  const msg = clip(err);
  t.last_error = msg;
  if (!noRetry && (t.auto_retries || 0) < MAX_AUTO_RETRIES) {
    t.auto_retries = (t.auto_retries || 0) + 1;
    t.status = 'pending'; t.error = null; t.started_at = null; delete t.group;
    t.note = `retrying after a hiccup (attempt ${t.auto_retries + 1} of ${MAX_AUTO_RETRIES + 1})`;
    return 'retry';
  }
  return failTask(job, t, msg);
}
// a step has no retries left (a thrown error that ran out of tries, or a step the Worker stopped twice)
export function failTask(job, t, msg) {
  t.status = 'error'; t.error = clip(msg);
  if (isFatalKey(t.key)) { job.status = 'error'; job.error = `${t.label}: ${t.error}`; return 'fatal'; }
  const dep = blockedBy(t.key);
  for (const x of job.tasks || []) if (x !== t && x.status === 'pending' && dep(x)) { x.status = 'error'; x.blocked_by = t.key; x.error = `Waiting on "${t.label}" to be retried`; }
  return 'soft';
}
// the steps that still need a tap (failed for good, or blocked behind one)
export const failedSteps = (job) => (job.tasks || []).filter((t) => t.status === 'error').map((t) => ({ key: t.key, label: t.label, stage: t.stage, error: t.error || null, blocked: !!t.blocked_by }));
// How a job with nothing left to run ends: 'done' (everything built), 'partial' (finished, some steps still need a retry), 'error' (a fatal step failed)
export function settledStatus(job) {
  if (job.status === 'error') return 'error';
  return (job.tasks || []).some((t) => t.status === 'error') ? 'partial' : 'done';
}

// v262 (the owner goals 3 + 7: one pass, no manual steps, every run delivers every email, the pop-up and the gift page): before a job would end
// "partial", every failed deliverable step (and the steps blocked behind it) runs ONE more time automatically with a fresh retry budget.
// Only if that sweep still fails does the job settle as partial. Fatal steps (scrape / brand read) never get here.
export const FINAL_SWEEPS = 1;
export function finalSweep(job) {
  if (!job || job.status !== 'running') return false;
  const failed = (job.tasks || []).filter((t) => t.status === 'error' && !isFatalKey(t.key));
  if (!failed.length || (job.final_sweeps || 0) >= FINAL_SWEEPS) return false;
  job.final_sweeps = (job.final_sweeps || 0) + 1;
  job.final_sweep_keys = failed.map((t) => t.key);
  for (const t of failed) { t.status = 'pending'; t.error = null; t.retries = 0; t.auto_retries = 0; t.started_at = null; delete t.blocked_by; delete t.group; t.note = 'automatic final sweep (one-pass generation)'; }
  return true;
}

