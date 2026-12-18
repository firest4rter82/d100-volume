// t57 v259 (audit #7 / the owner: hold the 10-15c target): one D1 budget for the whole gift, shared by the flow run and the parallel campaign
// batches. Before v259 each run seeded its own copy of the spend from KV at its start, so batches running side by side never saw each other's
// spend, and only the optional calls were checked at all (Taffy flow 15.2c alone, Eleat 28.8c).
//
// Table gift_budget: one row per library run (prospect_id, run). held = what the run has reserved and not yet recorded in cost_events:
//   - at its start, the REQUIRED cost of its own work (DeepSeek copy + Haiku orchestration / QA per email, base scenes, the first corner ...)
//   - then every optional call (regen, extra scene, second corner) it was granted, reserved with ONE conditional UPDATE so two runs can never
//     both take the last few cents
// Every check is: committed (cost_events since the job's spend window) + all live holds + emails not yet in any run x RESERVE + extra <= cap.
// A run that ends records its cost (cost_events) and drops its hold. A hold older than HOLD_STALE_MS (a killed run) no longer counts.
export const HOLD_STALE_MS = 20 * 60e3;
let ready = false;
export async function ensureBudgetTable(env) {
  if (ready || !env || !env.DB) return;
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS gift_budget (prospect_id TEXT NOT NULL, run TEXT NOT NULL, held REAL NOT NULL DEFAULT 0, emails INTEGER NOT NULL DEFAULT 0, done INTEGER NOT NULL DEFAULT 0, since TEXT, at TEXT, PRIMARY KEY (prospect_id, run))').run();
  ready = true;
}
const iso = () => new Date().toISOString();
const staleIso = () => new Date(Date.now() - HOLD_STALE_MS).toISOString();
// the SQL expression for "everything already promised" for this gift's current job (since = the job's spend window start)
const PROMISED = "(SELECT coalesce(sum(held),0) FROM gift_budget WHERE prospect_id=?1 AND since=?2 AND done=0 AND at>=?3)";
const EMAILS_IN = "(SELECT coalesce(sum(emails),0) FROM gift_budget WHERE prospect_id=?1 AND since=?2 AND (done=1 OR at>=?3))";

// open (or re-open on a resumed step) this run's row with its required hold; unconditional (required work always runs)
export async function openHold(env, { pid, run, since, required = 0, emails = 0 }) {
  if (!pid || !env || !env.DB || !since) return { ok: false, error: 'no gift / job window' };
  await ensureBudgetTable(env);
  await env.DB.prepare('INSERT INTO gift_budget (prospect_id, run, held, emails, done, since, at) VALUES (?1, ?2, ?3, ?4, 0, ?5, ?6) ON CONFLICT(prospect_id, run) DO UPDATE SET held=max(gift_budget.held, excluded.held), emails=excluded.emails, done=0, since=excluded.since, at=excluded.at')
    .bind(pid, run, +Math.max(0, required).toFixed(5), emails | 0, since, iso()).run();
  return { ok: true };
}
// keep the hold at least what the run has really spent so far (a required call that cost more than its estimate)
export async function topUpHold(env, { pid, run, spent = 0 }) {
  if (!pid || !env || !env.DB) return;
  await env.DB.prepare('UPDATE gift_budget SET held=max(held, ?3), at=?4 WHERE prospect_id=?1 AND run=?2').bind(pid, run, +Math.max(0, spent).toFixed(5), iso()).run();
}
// t57 v260 (rule BUDGET-REQUIRED): give back a reservation that was never spent (a granted optional call that failed at $0: timeout /
// model error). The hold never drops below what the run has really spent. v259 only ever raised the hold (max(held, spent)), so two $0
// scene timeouts kept 2.2c reserved for nothing and the regens behind them were refused ("regen skipped: gift AI budget").
export async function refundHold(env, { pid, run, amount = 0, spent = 0 }) {
  if (!pid || !env || !env.DB || !(amount > 0)) return;
  await env.DB.prepare('UPDATE gift_budget SET held=max(?4, held-?3), at=?5 WHERE prospect_id=?1 AND run=?2').bind(pid, run, +(+amount).toFixed(5), +Math.max(0, spent).toFixed(5), iso()).run();
}
// atomic: reserve extra for an optional call only when the gift stays <= cap. Returns true when granted.
export async function tryHold(env, { pid, run, since, extra, cap, committed = 0, giftEmails = 0, reservePerEmail = 0 }) {
  if (!pid || !env || !env.DB || !since) return null; // no D1 budget: caller uses its in-memory check
  const st = staleIso();
  const sql = 'UPDATE gift_budget SET held=held+?4, at=?5 WHERE prospect_id=?1 AND run=?6 AND since=?2 AND ?7 + ' + PROMISED + ' + ?4 + max(0, ?8 - ' + EMAILS_IN + ') * ?9 <= ?10 RETURNING held';
  const r = await env.DB.prepare(sql).bind(pid, since, st, +extra.toFixed(5), iso(), run, +(+committed).toFixed(5), giftEmails | 0, +reservePerEmail, +cap).all();
  return !!(r && r.results && r.results.length);
}
// the gift's projected total right now (for the status line / dashboard)
export async function projected(env, { pid, since, committed = 0, giftEmails = 0, reservePerEmail = 0 }) {
  if (!pid || !env || !env.DB || !since) return null;
  await ensureBudgetTable(env);
  const st = staleIso();
  const r = await env.DB.prepare('SELECT ' + PROMISED + ' AS held, ' + EMAILS_IN + ' AS emails').bind(pid, since, st).first();
  const held = Number(r && r.held) || 0, emails = Number(r && r.emails) || 0;
  return { committed: +committed, held: +held.toFixed(5), emails_planned: emails, reserve: +(Math.max(0, giftEmails - emails) * reservePerEmail).toFixed(5), total: +(committed + held + Math.max(0, giftEmails - emails) * reservePerEmail).toFixed(5) };
}
// the run's cost is now in cost_events: drop its hold (its emails stay counted)
export async function closeHold(env, { pid, run }) {
  if (!pid || !env || !env.DB) return;
  await ensureBudgetTable(env).catch(() => { });
  await env.DB.prepare('UPDATE gift_budget SET held=0, done=1, at=?3 WHERE prospect_id=?1 AND run=?2').bind(pid, run, iso()).run().catch(() => { });
}
// required cost of one library run, estimated before it starts (USD)
// v260: the audit reads 6-8 photos per product (+0.2c); the base scenes carry one retry for about half of them; both pop-up corners
// (2 renders + 1 retry) are required work
// v263: ONE corner render (Muse, ~1c incl. the Haiku gate); v265: the shared Muse pop-up background is gone (code-made gradient)
export const REQ_EST = { per_email: 0.0025, scene: 0.011, scene_retry_share: 0, corner: 0.011, logo_check: 0.001, audit: 0.006 };
export const CORNERS_REQUIRED = 1; // the retries of required work run unconditionally (never gated) without being pre-reserved, so the hold stays <= 15c
export function requiredEstimate({ emails = 0, baseScenes = 0, corner = 0, firstRun = false } = {}) {
  const nCorner = corner === true ? CORNERS_REQUIRED : (+corner || 0);
  return +(emails * REQ_EST.per_email + baseScenes * REQ_EST.scene * (1 + REQ_EST.scene_retry_share) + nCorner * REQ_EST.corner + (firstRun ? REQ_EST.logo_check + REQ_EST.audit : 0)).toFixed(5);
}
