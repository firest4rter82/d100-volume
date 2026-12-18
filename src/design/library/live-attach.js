// t396u: attach each pop-up and email to the prospect (the dashboard) as soon as it has rendered, instead of waiting
// for the whole library run to finish. Idempotent across lease/cron resumes: a slot already attached for this run is
// never uploaded or written again. The calendar step may be writing campaigns at the same time, so campaign attaches
// re-read and patch only that one send's sample.

import { putImage } from '../../images.js';
import { getProspect, updateProspect } from '../../db.js';

export const ATTACHED_PART = 'attached';
const RK = (run, part) => `design-lib:${run}:${part}`;

export function parseSlot(slot) {
  const m = String(slot || '').match(/^(popup|welcome|campaign)-(\d+)$/);
  if (!m) return null;
  return { kind: m[1], i: +m[2] - 1, slot: m[0], index: +m[2] };
}

export function slotImageOn(p, slot) {
  const s = parseSlot(slot);
  if (!s || !p) return null;
  if (s.kind === 'campaign') {
    const c = (p.campaigns || [])[s.i] || {};
    return c.sample || null; // v262: uploaded campaign designs retired
  }
  return ((p.samples || {})[s.kind] || [])[s.i] || null; // v262: uploaded designs retired
}

// A slot is "done enough" to skip a re-render: its status entry exists and the PNG is already in KV.
export function slotRenderDone(status, slot) {
  if (!status || !status.slots) return false;
  if (slot === 'popup' || /^popup-\d+$/.test(slot)) {
    const pop = status.slots.popup;
    if (!pop || !pop.self_qa) return false;
    if (slot === 'popup') return !!pop.self_qa['popup-1'];
    return !!pop.self_qa[slot];
  }
  const row = status.slots[slot];
  return !!(row && (row.pass === true || row.pass === false));
}

export async function loadAttached(env, run) {
  const m = await env.KV.get(RK(run, ATTACHED_PART), { type: 'json' }).catch(() => null);
  return (m && typeof m === 'object') ? { ...m } : {};
}

export async function saveAttached(env, run, map) {
  await env.KV.put(RK(run, ATTACHED_PART), JSON.stringify(map), { expirationTtl: 86400 * 7 });
}

// t445u: campaign batches run in parallel, and an attach is a read-modify-write of the prospect's campaigns / samples, so attaches are
// serialised per prospect (one chain in this isolate) or one batch's image could overwrite another's.
const ATTACH_CHAIN = new Map();
export function withProspectLock(prospectId, fn) {
  const prev = ATTACH_CHAIN.get(prospectId) || Promise.resolve();
  const next = prev.catch(() => { }).then(fn);
  ATTACH_CHAIN.set(prospectId, next);
  next.catch(() => { }).finally(() => { if (ATTACH_CHAIN.get(prospectId) === next) ATTACH_CHAIN.delete(prospectId); });
  return next;
}
export function attachReadySlot(env, prospectId, args) { return withProspectLock(prospectId, () => attachReadySlotNow(env, prospectId, args)); }
// Upload one PNG (or reuse the stored URL) and write it onto the prospect. Returns { url, skipped, reason }.
async function attachReadySlotNow(env, prospectId, { run, slot, buf, packageKind = null, packageBuf = null }) {
  if (!prospectId || !slot) return { skipped: true, reason: 'no prospect' };
  const parsed = parseSlot(slot);
  if (!parsed) return { skipped: true, reason: 'unknown slot' };
  const map = await loadAttached(env, run);
  if (map[slot]) return { url: map[slot], skipped: true, reason: 'already attached', attached: map };
  let url = null;
  if (buf) url = await putImage(env, buf, 'image/png');
  if (!url) return { skipped: true, reason: 'no image', attached: map };

  const p = await getProspect(env, prospectId);
  if (!p) return { skipped: true, reason: 'missing prospect', attached: map };

  if (parsed.kind === 'campaign') {
    const camps = [...(p.campaigns || [])];
    if (!camps[parsed.i]) return { skipped: true, reason: 'no campaign row', attached: map };
    // a design the owner uploaded themselves wins; we still keep the sample underneath if it is empty
    if (camps[parsed.i].sample === url) {
      map[slot] = url;
      await saveAttached(env, run, map);
      return { url, skipped: true, reason: 'same url', attached: map };
    }
    camps[parsed.i] = { ...camps[parsed.i], sample: url };
    const patch = { campaigns: camps };
    if (packageKind && packageBuf) {
      const packUrl = await putImage(env, packageBuf, 'image/png');
      const samples = { ...(p.samples || {}) };
      samples.package = { ...(samples.package || {}), [packageKind]: packUrl };
      patch.samples = samples;
      map['package-' + packageKind] = packUrl;
    }
    await updateProspect(env, prospectId, patch);
  } else {
    const samples = { ...(p.samples || {}) };
    samples[parsed.kind] = [...(samples[parsed.kind] || [])];
    if (samples[parsed.kind][parsed.i] === url) {
      map[slot] = url;
      await saveAttached(env, run, map);
      return { url, skipped: true, reason: 'same url', attached: map };
    }
    samples[parsed.kind][parsed.i] = url;
    if (packageKind && packageBuf) {
      const packUrl = await putImage(env, packageBuf, 'image/png');
      samples.package = { ...(samples.package || {}), [packageKind]: packUrl };
      map['package-' + packageKind] = packUrl;
    }
    await updateProspect(env, prospectId, { samples });
  }
  map[slot] = url;
  await saveAttached(env, run, map);
  return { url, skipped: false, attached: map };
}

// Safety net at the end of a library part: attach any slot that has a PNG in KV and is not yet on the prospect for this run.
export async function attachRemaining(env, prospectId, run, slots, { store = true } = {}) {
  if (!store || !prospectId) return {};
  const out = {};
  const map = await loadAttached(env, run);
  for (const slot of slots) {
    if (map[slot]) { out[slot] = map[slot]; continue; }
    const png = await env.KV.get(RK(run, `${slot}:desktop`), { type: 'arrayBuffer' });
    if (!png) continue;
    const r = await attachReadySlot(env, prospectId, { run, slot, buf: png });
    if (r.url) out[slot] = r.url;
  }
  return out;
}

export function makeOnSlotReady(env, prospectId, run, { store = true, job = null } = {}) {
  return async ({ slot, buf, packageKind, packageBuf }) => {
    if (!store || !prospectId) return { skipped: true, reason: 'not stored' };
    const r = await attachReadySlot(env, prospectId, { run, slot, buf, packageKind, packageBuf });
    if (job) {
      job.library = job.library || { runs: {} };
      job.library.attached = { ...(job.library.attached || {}), ...(r.attached || {}) };
    }
    return r;
  };
}
