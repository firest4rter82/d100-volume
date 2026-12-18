// t445u (the owner t446u): ordering gates for campaign batches that run in parallel inside one Worker invocation.
// A batch passes two stages in order: 'early' (featured products + usage spread: code only, written right before its copy) and
// 'late' (hero photos, image kit, section variety, review dedupe). The next batch waits for the previous batch to pass the same stage
// before it reads that state, so the series stays as unique as when the batches ran one after the other. The copy (the slow DeepSeek
// call) and the browser renders sit outside the gates, so they overlap.
//
// In-memory on purpose: the group runner (pipeline.js) starts every batch of the group in the same isolate. A batch that is not
// registered (it finished in an earlier invocation, or runs alone) is never waited for, so a restarted step cannot deadlock.
export const CHAIN_STAGES = ['early', 'late'];
const G = new Map();
const key = (k, idx, stage) => k + ':' + idx + ':' + stage;
export function openChain(k, idxs) {
  for (const idx of idxs) for (const st of CHAIN_STAGES) {
    let res; const p = new Promise((r) => { res = r; });
    G.set(key(k, idx, st), { p, res, done: false });
  }
}
export function markChain(k, idx, stage) {
  const g = G.get(key(k, idx, stage));
  if (g && !g.done) { g.done = true; g.res(); }
}
// a batch that ends (done, failed or killed) opens every gate it still holds so nothing waits on it forever
export function releaseChain(k, idx) { for (const st of CHAIN_STAGES) markChain(k, idx, st); }
export function closeChain(k, idxs) { for (const idx of idxs) for (const st of CHAIN_STAGES) G.delete(key(k, idx, st)); }
export const chainOpen = (k) => [...G.keys()].some((x) => x.startsWith(k + ':'));
// waits for batch idx to pass stage. Resolves immediately when that batch is not registered or already passed it.
export async function waitChain(k, idx, stage, timeoutMs = 6 * 60e3) {
  const g = G.get(key(k, idx, stage));
  if (!g || g.done) return { waited: 0 };
  const t0 = Date.now(); let timedOut = false; let tm;
  await Promise.race([g.p, new Promise((r) => { tm = setTimeout(() => { timedOut = true; r(); }, timeoutMs); })]);
  clearTimeout(tm);
  return { waited: Date.now() - t0, timedOut };
}
