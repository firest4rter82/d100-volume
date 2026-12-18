// Dashboard Generate pipeline -> design library (the owner t329u). Behind the design-library feature flag (default OFF):
//   OFF: the locked-template pipeline runs exactly as before (nothing here is called).
//   ON:  pop-up steps 1-4 and welcome W1-W8 come from the design library, and the 15 campaign sends are built from the same
//        library sections (each send reuses a welcome base plan; the library planner swaps products / images / copy).
// Two library runs per job at most: "flow" (pop-up + welcome) on the first pop-up/welcome design step, and "campaigns"
// (all 15 sends, one planner call) on the first campaign design step. Results are cached per job in KV design-lib:job:<job>:...
// so the later design steps only attach the stored images. The preview job mode (previewJob) keeps the job record and the
// outputs in KV only, so a preview test never writes production D1.
import { putImage } from '../../images.js';
import { runLibrary } from './route.js';
import { isCampaignSlot } from './campaigns.js';
import { recordCost } from '../../db.js';
import { closeHold } from './gift-budget.js';
import { cropPackagePreview, packageKindForSlot } from '../../package-preview.js';
import { packageTypeOf, packageOf } from '../../package-type.js';
// the flow run builds exactly what the package includes (pop-up and its welcome slots; free_design = welcome-1 only)
const flowSlotsOf = (p) => { const pk = packageOf(p); return [...(pk.popup ? ['popup'] : []), ...(pk.welcome ? (pk.welcome_slots || ['welcome-1', 'welcome-2', 'welcome-3', 'welcome-4', 'welcome-5', 'welcome-6', 'welcome-7', 'welcome-8']) : [])]; };
import { makeOnSlotReady, attachRemaining, loadAttached } from './live-attach.js';

const TTL = { expirationTtl: 86400 * 7 };
const RK = (run, part) => `design-lib:${run}:${part}`;

export function libraryTaskKind(task) {
  if (!task) return null;
  if (['plan_welcome', 'welcome_copy', 'plan_campaigns'].includes(task.key) || task.key.startsWith('camp_copy_')) return 'skip';
  if (task.slots && task.slots.length) return task.slots.some(isCampaignSlot) ? 'campaigns' : 'flow';
  return null;
}

const k0 = (jobId, part) => `pj${jobId}${part === 'flow' ? 'f' : 'c'}`;
// t398u: campaigns are rendered one batch per dashboard step (camp_render_N), each batch its own library run, so no single Worker
// invocation ever copies / fits / renders all 15 sends. A killed step resumes its own batch (per-slot status + copy / hero checkpoints).
export const batchIndexOf = (task) => { const m = String((task && task.key) || '').match(/^camp_render_(\d+)$/); return m ? +m[1] : 0; };
export const runIdFor = (jobId, part, task) => (part === 'campaigns' && batchIndexOf(task) ? `${k0(jobId, 'campaigns')}${batchIndexOf(task)}` : k0(jobId, part));
export const libKeyFor2 = (part, task) => (part === 'campaigns' && batchIndexOf(task) > 1 ? `campaigns-${batchIndexOf(task)}` : part);

async function libraryPart(env, jobId, part, p, origin, { store = true, hooks = {}, task = null, runImpl = null } = {}) {
  const run = runIdFor(jobId, part, task);
  const cached = await env.KV.get(RK(run, 'status'), { type: 'json' });
  if (cached && cached.status === 'done') return { run, status: cached, cached: true };
  const body = part === 'campaigns'
    ? { prospect_id: p.id, preview_brand: p._preview_brand || undefined, slots: [], campaigns_only: true, review_campaigns: false, ...(batchIndexOf(task) ? (task.group
      // t445u: a batch started inside a parallel group reads the earlier batches' heroes at its own hero step (after the 'late' gate of the batch before)
      ? { campaign_slots: task.slots, chain: { key: jobId, idx: batchIndexOf(task) }, prior_hero_runs: Array.from({ length: batchIndexOf(task) - 1 }, (_, i) => `${k0(jobId, 'campaigns')}${i + 1}`) }
      : { campaign_slots: task.slots, prior_hero_band: await priorHeroBands(env, jobId, batchIndexOf(task)) }) : {}) }
    : { prospect_id: p.id, preview_brand: p._preview_brand || undefined, slots: flowSlotsOf(p) };
  if (store === false) body.persist_logo = false;
  if (p._preview_brand) delete body.prospect_id;
  // Campaigns reuse the welcome library plans of the same job (templatised bodies, t348u): no second 15-email planner call.
  if (part === 'campaigns') body.reuse_flow_run = k0(jobId, 'flow');
  await (runImpl || runLibrary)(env, run, body, origin, hooks);
  const st = await env.KV.get(RK(run, 'status'), { type: 'json' });
  return { run, status: st || { status: 'error', error: 'no status' } };
}

// heroes the earlier batches of this job chose (read-only, KV): they count as "used" so the 15 sends keep spreading over distinct photos
async function priorHeroBands(env, jobId, idx) {
  const out = {};
  for (let i = 1; i < idx; i++) {
    const st = await env.KV.get(RK(`${k0(jobId, 'campaigns')}${i}`, 'status'), { type: 'json' }).catch(() => null);
    for (const [sl, h] of Object.entries((st && st.hero_band) || {})) if (h && typeof h === 'object' && !h._prior) out[sl] = { path: h.path, current: h.current, swapped_to: h.swapped_to, source: h.source };
  }
  return out;
}

// Map dashboard slot names (popup-1..4, welcome-1..8, campaign-N) to library KV parts.
const libKeyFor = (slot) => slot.startsWith('popup-') ? `${slot}:desktop` : `${slot}:desktop`;

async function attach(env, run, slots) {
  const out = {};
  for (const slot of slots) {
    const png = await env.KV.get(RK(run, libKeyFor(slot)), { type: 'arrayBuffer' });
    if (png) out[slot] = await putImage(env, png, 'image/png');
  }
  return out;
}

// Returns { skipped, note } | { cost, note, outputs: {slot: /a/img}, library: {...} }
export async function runLibraryPipelineTask(env, task, job, p, origin, { store = true, runImpl = null } = {}) {
  const kind = libraryTaskKind(task);
  if (kind === 'skip') return { skipped: true, note: 'Design library on: copy and section plan come from the library planner.' };
  if (!kind) return null;
  const jobId = job.id;
  // a campaign batch with no send in it (the calendar has fewer than 15 rows) has nothing to render
  if (kind === 'campaigns' && batchIndexOf(task) && !(task.slots || []).some((sl) => (p.campaigns || [])[+sl.split('-')[1] - 1])) return { skipped: true, note: 'No campaign sends in this batch.' };
  // t396u: each finished slot is written to the prospect as soon as it renders (pop-ups first, then emails).
  // The hook is idempotent: a resume never uploads the same slot twice.
  const hooks = {};
  const liveRun = runIdFor(jobId, kind, task);
  if (store && p.id && !p._preview_brand) hooks.onSlotReady = makeOnSlotReady(env, p.id, liveRun, { store, job });
  const { run, status, cached } = await libraryPart(env, jobId, kind, p, origin, { store, hooks, task, runImpl });
  if (status.status !== 'done') throw new Error('Design library run failed: ' + (status.error || status.status));
  const slots = task.slots.filter((s) => !isCampaignSlot(s) || (p.campaigns || [])[+s.split('-')[1] - 1]);
  // Safety net: attach anything this part rendered that the hook missed (and skip already-attached URLs).
  // For a 'flow' run the dashboard task only lists popup-1..4, but the run also produces W1-W8; attach those too.
  const allSlots = kind === 'flow'
    ? ['popup-1', 'popup-2', 'popup-3', 'popup-4', 'welcome-1', 'welcome-2', 'welcome-3', 'welcome-4', 'welcome-5', 'welcome-6', 'welcome-7', 'welcome-8']
    : kind === 'campaigns'
      ? (batchIndexOf(task) ? slots : (p.campaigns || []).map((_, i) => 'campaign-' + (i + 1)).filter((sl, i) => (p.campaigns || [])[i]))
      : slots;
  const outputs = store ? await attachRemaining(env, p.id, run, allSlots, { store }) : {};
  const buffers = {};
  if (!store) for (const slot of slots) { const png = await env.KV.get(RK(run, slot + ':desktop'), { type: 'arrayBuffer' }); if (png) buffers[slot] = png; }
  // t444u: a campaigns-only gift's gift box shows Campaign Email 1 + 2 (they live in the first campaign batch); a full / pop-up + welcome gift shows W1 + pop-up step 1 from the flow run
  const pkgType = packageTypeOf(p);
  const pack = kind === 'flow' && pkgType === 'free_design' ? null : kind === 'flow' ? await attachPackagePreviews(env, run, { store, buffers, outputs })
    : (kind === 'campaigns' && pkgType === 'campaigns_only' && batchIndexOf(task) <= 1) ? await attachPackagePreviews(env, run, { store, buffers, outputs, kinds: ['campaign1', 'campaign2'] }) : null;
  // cost is charged once per library part (on the step that actually ran it)
  const sc = status.stage_costs || {};
  // Measured library model cost for this part (planner, vision, hero pick, motif, hero AI). Image ranking records its own
  // cost_events row itself (image-rank.js), so it is subtracted here to avoid counting it twice in the prospect's spend.
  const partStages = kind === 'campaigns' ? ['campaigns'] : ['welcome', 'popup'];
  const partCost = partStages.reduce((a, k2) => a + (sc[k2] || 0), 0);
  const irInfo = status.image_rank || {};
  const cu = status.cost_usd && typeof status.cost_usd === 'object' ? status.cost_usd : {};
  const irDup = kind !== 'campaigns' && p.id && !p._preview_brand && !irInfo.cached ? (cu.image_rank || 0) : 0;
  const recorded = cached ? 0 : +Math.max(0, partCost - irDup).toFixed(5);
  if (recorded > 0 && p.id && !p._preview_brand) await recordCost(env, p.id, { cost: recorded, via: 'design-library' }, `library-${kind}`).catch(() => { });
  // v259: this run's cost is in cost_events now: drop its budget hold (gift-budget.js)
  if (!cached && p.id && !p._preview_brand) await closeHold(env, { pid: p.id, run }).catch(() => { });
  // v257: the job total (dashboard "AI spend") includes the image-rank call too (it has its own cost_events row), so it equals cost_events
  const cost = cached ? 0 : +partCost.toFixed(5);
  const lib = job.library || { runs: {} };
  const vqFlags = Object.fromEntries(Object.entries(status.slots || {}).map(([sl, v]) => [sl, v && v.visual_qa ? { fixed: (v.visual_qa.fixed || []).length, flagged: (v.visual_qa.flagged || []).slice(0, 5), codes: v.visual_qa.codes || [] } : null]).filter(([, v]) => v)); // t57 v252
  lib.runs[libKeyFor2(kind, task)] = { image_plan: status.image_plan ? { ...status.image_plan, ai_cost: +Object.values(status.cost_usd || {}).reduce((a, v) => a + (Number(v) || 0), 0).toFixed(4) } : undefined, corners: status.corners || undefined, budget: status.budget || undefined, run_ai_cost: +Object.values(status.cost_usd || {}).reduce((a, v) => a + (Number(v) || 0), 0).toFixed(4), visual_qa: Object.keys(vqFlags).length ? vqFlags : undefined, run, cached: !!cached, stage_costs: sc, cost_usd: status.cost_usd, timing_ms: status.timing_ms, campaigns: status.campaigns || undefined, hero_band: status.hero_band ? Object.fromEntries(Object.entries(status.hero_band).map(([sl, h]) => { if (!h || typeof h !== 'object') return [sl, h]; const { pool, ...rest } = h; return [sl, rest]; })) : undefined, package_preview: status.package_preview || undefined, self_qa: compactSelfQa(status), uniqueness: status.uniqueness || undefined, director: status.director ? { ok: status.director.ok, model: status.director.model, cost: status.director.cost, adjusted: (status.director.adjusted || []).length, error: status.director.error || null } : undefined, kit: status.kit ? { made: (status.kit.made || []).filter((a) => a.ok).length, rejected: (status.kit.made || []).filter((a) => !a.ok).length, scenes: status.kit.scenes || undefined, cost: status.kit.cost || 0, detail: (status.kit.made || []).filter((a) => a.attempts).slice(0, 3).map((a) => ({ id: a.id, ok: a.ok, attempts: a.attempts, pixel: a.pixel, pixel_error: a.pixel_error, subject_top_pct: a.subject_top_pct, rejected_urls: a.rejected_urls })) } : undefined, flags: status.flags || undefined };
  if (!cached) {
    lib.stage_costs = { ...(lib.stage_costs || {}) };
    if (kind === 'campaigns') lib.stage_costs.campaigns = Object.entries(lib.runs).filter(([key]) => /^campaigns(-\d+)?$/.test(key)).reduce((a, [, r]) => a + ((r && r.stage_costs && r.stage_costs.campaigns) || 0), 0);
    else { lib.stage_costs.welcome = sc.welcome || 0; lib.stage_costs.popup = sc.popup || 0; }
  }
  job.library = lib;
  job.design_engine = 'design library';
  return { cost, outputs, buffers, package: pack, note: `Design library ${kind}${cached ? ' (cached)' : ''}: ${Math.max(Object.keys(outputs).length, Object.keys(buffers).length)}/${slots.length} images attached.` };
}



const PACKAGE_SOURCE = { welcome: 'welcome-1:desktop', popup: 'popup-1:desktop', campaign1: 'campaign-1:desktop', campaign2: 'campaign-2:desktop' };
async function attachPackagePreviews(env, run, { store, buffers, outputs, kinds = ['welcome', 'popup'] }) {
  const out = {};
  const map = store ? await loadAttached(env, run) : {};
  for (const kind of kinds) {
    if (store && map['package-' + kind]) { out[kind] = map['package-' + kind]; continue; }
    let buf = await env.KV.get(RK(run, 'package-' + kind), { type: 'arrayBuffer' });
    if (!buf) {
      const src = await env.KV.get(RK(run, PACKAGE_SOURCE[kind]), { type: 'arrayBuffer' });
      if (src) {
        try { const c = await cropPackagePreview(src, kind); buf = c.png; if (buf) await env.KV.put(RK(run, 'package-' + kind), buf, TTL); }
        catch (e) { buf = null; }
      }
    }
    if (!buf) continue;
    if (store) out[kind] = await putImage(env, buf, 'image/png');
    else { buffers['package-' + kind] = buf; out[kind] = true; }
  }
  return Object.keys(out).length ? out : null;
}

// Compact per-email / per-pop-up-step self-QA for the job record (gates, retries, unresolved only).
export function compactSelfQa(status) {
  const out = {};
  for (const [slot, v] of Object.entries((status && status.slots) || {})) {
    if (slot === 'popup') {
      for (const [ps, q] of Object.entries((v && v.self_qa) || {})) out[ps] = { pass: !!q.pass, failed: q.failed || [], unresolved: (q.failed || []).map((g) => ({ gate: g, reasons: ((q.checks || {})[g] || {}).reasons || [] })), retries: ((v.library && v.library.tries) || 1) - 1 };
      continue;
    }
    const q = v && v.self_qa;
    if (!q) continue;
    out[slot] = { pass: !!q.pass, failed: q.failed || [], retries: q.retries || 0, retry_log: q.retry_log || [], unresolved: q.unresolved || [], needs_look: q.needs_look !== undefined ? !!q.needs_look : !q.pass, capped_gates: q.capped_gates || [], brand_accent: q.brand_accent ? { fixed: (q.brand_accent.fixed || []).length, remaining: q.brand_accent.remaining || [] } : undefined, flags: Object.entries(q.checks || {}).filter(([, c]) => c && c.flag).map(([g, c]) => `${g}: ${(c.reasons || []).join('; ')}`) };
  }
  return out;
}

// Publish one rendered library slot (KV render of run <run>) as a public /a/ image, plus the gift-package crop for W1 / pop-up step 1 / the
// campaign package slot. Shared by "Regenerate with prompt" and the preview-token publish route (t396u: refresh single slots rendered by
// a preview version without a full rebuild). No D1 write here.
export async function publishLibrarySlot(env, run, slot, packageType = 'full') {
  const m = String(slot || '').match(/^(popup|welcome|campaign)-(\d+)$/);
  if (!m) throw new Error('unknown slot ' + slot);
  const kind = m[1];
  const st = await env.KV.get(RK(run, 'status'), { type: 'json' });
  const key = kind === 'popup' ? `popup-${m[2]}:desktop` : `${slot}:desktop`;
  const png = await env.KV.get(RK(run, key), { type: 'arrayBuffer' });
  const url = png ? await putImage(env, png, 'image/png') : null;
  let packageUrl = null, packageQa = null;
  const pk = packageKindForSlot(slot, packageType) || (kind === 'popup' && m[2] === '1' ? 'popup' : null);
  if (pk && png) {
    try {
      const c = await cropPackagePreview(png, pk);
      packageUrl = await putImage(env, c.png, 'image/png');
      packageQa = c.qa;
    } catch (e) { packageQa = { pass: false, reason: String(e && e.message || e).slice(0, 160) }; }
  }
  return { st, url, packageUrl, packageQa, pk };
}

