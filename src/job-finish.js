// Decides whether a generation job is finished, still working, or holds a step that was killed mid-flight.
// Pure (no I/O) so it can be tested. Used by pipeline.js runNext().
//
// Why this exists (Honey Glow, Dec 8): the last campaign batch was left "running" when its Worker invocation died. The job
// was then closed as "done" because the check only looked for "pending" steps, so the stuck batch was never restarted.
//
// t445u (the owner t446u): the stale limit is per step. Bite lost 4.5 minutes when the fast brand_read step hiccuped, because every
// step shared one 4.5-minute limit (the 4-minute lease plus slack). Fast steps now carry a short lease (and so a short stale
// limit); only the genuinely heavy browser-render / image steps keep the long one.

export const HEAVY_LEASE_MS = 4 * 60e3;
export const STALE_SLACK_MS = 30e3;
export const STALE_MS = HEAVY_LEASE_MS + STALE_SLACK_MS; // heavy steps (and the default for an unknown step)

// lease (ms) a step holds the job for. A step that outlives this is treated as killed and restarted.
// scrape and calendar do real network / browser work, so they get a bit more than the pure-LLM steps.
export const STEP_LEASE_MS = {
  scrape: 180e3,
  intel: 120e3,
  brand_read: 120e3,
  popup_copy: 120e3,
  calendar: 180e3,
  plan_welcome: 90e3,
  welcome_copy: 90e3,
  plan_campaigns: 90e3,
};
export const RENDER_LEASE_MS = 150e3; // heartbeat-protected library render steps
export const GROUP_LEASE_MS = 150e3; // a parallel group of campaign batches renews this every ~45 s while it runs

export function leaseFor(taskOrKey) {
  const key = typeof taskOrKey === 'string' ? taskOrKey : (taskOrKey && taskOrKey.key) || '';
  if (taskOrKey && typeof taskOrKey === 'object' && taskOrKey.group) return GROUP_LEASE_MS;
  if (STEP_LEASE_MS[key]) return STEP_LEASE_MS[key];
  if (/^camp_copy_\d+$/.test(key)) return 90e3;
  // The library render steps (popup_render, welcome_render_*, camp_render_*) keep their lease alive with a 45 s heartbeat (pipeline.js), so
  // a killed one is noticed after ~2.5 min. Any other step is the genuinely heavy / unknown kind and keeps the long 4 min lease.
  if (/^(popup_render|welcome_render_\d+|camp_render_\d+)$/.test(key)) return RENDER_LEASE_MS;
  return HEAVY_LEASE_MS;
}
export const staleMsFor = (taskOrKey) => leaseFor(taskOrKey) + STALE_SLACK_MS;

export function staleRunning(job, nowMs = Date.now()) {
  return (job.tasks || []).filter((t) => {
    if (t.status !== 'running') return false;
    return nowMs - Date.parse(t.started_at || 0) > staleMsFor(t);
  });
}

// 'running'  : a step is pending, or a step is still running and not yet stale
// 'stale'    : no step is pending, but a running step was killed; it must be restarted before the job can finish
// 'done'     : nothing is pending or running
export function finishState(job, nowMs = Date.now()) {
  const tasks = job.tasks || [];
  if (tasks.some((t) => t.status === 'pending')) return 'running';
  if (tasks.some((t) => t.status === 'running')) return staleRunning(job, nowMs).length ? 'stale' : 'waiting';
  return 'done';
}
