// t448u (the owner t448u): a global cap on the paid hero-band AI outpaints / scenes per job. The image kit has its own strict scene budget
// (image-kit.js sceneBudget); hero-band.js used to make extra paid images on top of it whenever a hero photo would not blend, which
// is how a run could silently drift past the 10-12 cent target. The count is kept in KV per prospect and reset when a job starts.
export const OUTPAINT_MAX_DEFAULT = 2;
export const outpaintKey = (pid) => 'design-lib:ai-outpaints:' + pid;
export const outpaintMax = (env) => { const v = env && env.HERO_OUTPAINT_MAX; return v !== undefined && v !== '' && Number.isFinite(+v) && +v >= 0 ? Math.floor(+v) : OUTPAINT_MAX_DEFAULT; };
// parallel campaign batches share one isolate: keep the read-modify-write of the counter in one line
const CHAIN = new Map();
function locked(pid, fn) {
  const prev = CHAIN.get(pid) || Promise.resolve();
  const next = prev.catch(() => { }).then(fn);
  CHAIN.set(pid, next);
  next.catch(() => { }).finally(() => { if (CHAIN.get(pid) === next) CHAIN.delete(pid); });
  return next;
}
const readN = async (env, pid) => { const v = await env.KV.get(outpaintKey(pid), { type: 'json' }).catch(() => null); return Number.isFinite(+v) ? +v : 0; };
// true = this paid image may be made (and is counted); false = the job already spent its cap
export function reserveOutpaint(env, pid) {
  if (!pid || !env || !env.KV) return Promise.resolve(true); // preview brands carry no prospect id: not capped
  return locked(pid, async () => {
    const n = await readN(env, pid);
    if (n >= outpaintMax(env)) return false;
    await env.KV.put(outpaintKey(pid), JSON.stringify(n + 1), { expirationTtl: 86400 * 3 }).catch(() => { });
    return true;
  });
}
// the image came from the cache (nothing was paid for): give the slot back
export function refundOutpaint(env, pid) {
  if (!pid || !env || !env.KV) return Promise.resolve();
  return locked(pid, async () => { const n = await readN(env, pid); await env.KV.put(outpaintKey(pid), JSON.stringify(Math.max(0, n - 1)), { expirationTtl: 86400 * 3 }).catch(() => { }); });
}
export const outpaintsUsed = (env, pid) => (pid && env && env.KV ? readN(env, pid) : Promise.resolve(0));
export const resetOutpaints = async (env, pid) => { try { if (pid && env && env.KV) await env.KV.delete(outpaintKey(pid)); } catch (e) { } };
