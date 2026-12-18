// t468u (the owner t466u): render several emails of one run at once, each on its own page of the same browser.
// RENDER_PAGES pages for the welcome flow (env LIB_RENDER_PAGES overrides, max 4); a campaign batch keeps ONE page because the four
// batches already run in parallel, each with its own browser (4 x 3 pages would crowd the Browser Rendering session limits).
// v234: default back to ONE page. Live test (gift nq5otbzt3hh6): 3 pages in one Browser Rendering session killed the session ("Target closed" / "Session closed") on every attempt. Set LIB_RENDER_PAGES to opt in again.
export const RENDER_PAGES = 1;
export const RENDER_PAGES_MAX = 4;
export function renderPageCount(env, queue, { campaignBatch = false } = {}) {
  const n = Array.isArray(queue) ? queue.length : 0;
  if (!n) return 1;
  if (campaignBatch) return 1;
  const want = Number.isFinite(+(env && env.LIB_RENDER_PAGES)) && +(env && env.LIB_RENDER_PAGES) >= 1 ? Math.floor(+env.LIB_RENDER_PAGES) : RENDER_PAGES;
  return Math.max(1, Math.min(want, RENDER_PAGES_MAX, n));
}
// Each page takes the next slot from the queue until it is empty (slots keep their order of start). The first error stops the other
// pages from STARTING new slots; the ones already rendering finish, then the error is thrown (same outcome as the old one-page loop,
// and no page is closed under a render that is still running).
export async function runSlotQueue(queue, pages, fn) {
  const q = [...(queue || [])];
  let failed = null;
  await Promise.all((pages || []).map(async (pg) => {
    while (q.length && !failed) {
      const slot = q.shift();
      try { await fn(pg, slot); } catch (e) { if (!failed) failed = e; }
    }
  }));
  if (failed) throw failed;
}
