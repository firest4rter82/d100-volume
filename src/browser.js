// Cloudflare Browser Rendering: reuse a warm session when one is free (the free plan allows 3 new browsers a minute).
//
// t448u (the owner t448u): campaign batches now run in parallel inside one Worker invocation, so three batches can ask for a browser in the same
// moment. Two things went wrong with that: they all listed the SAME idle session and raced to connect to it, and three launches at once
// tripped the "3 new browsers a minute" limit. Getting a browser is now a one-at-a-time step (a per-isolate gate): the next caller sees the
// session the previous one just took, so it connects to another free one or launches its own. A launch that is refused for rate limit /
// contention (HTTP 429) is retried with a short jittered backoff. Using the browser (fn) is NOT gated: batches still render side by side.
import puppeteer from '@cloudflare/puppeteer';

const isBusy = (e) => /429|rate.?limit|too many|limit exceeded|concurrent|capacity|unavailable|try again/i.test(String((e && (e.message || e)) || ''));

export function createBrowserPool({ puppeteer: pp, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), random = Math.random, retries = 4, baseMs = 1500, maxLive = 6 } = {}) {
  let gate = Promise.resolve();
  let live = 0; const waiters = [];
  const stats = { launches: 0, connects: 0, retries: 0, waits: 0, maxLive: 0 };
  // serial section: one caller at a time picks / launches a browser
  const acquire = (env) => {
    const run = async () => {
      let browser = null;
      try {
        const sessions = await pp.sessions(env.BROWSER);
        for (const s of sessions.filter((x) => !x.connectionId)) { try { browser = await pp.connect(env.BROWSER, s.sessionId); stats.connects++; break; } catch (e) { } }
      } catch (e) { }
      let attempt = 0;
      while (!browser) {
        try { browser = await pp.launch(env.BROWSER, { keep_alive: 120000 }); stats.launches++; }
        catch (e) {
          if (!isBusy(e) || attempt >= retries) throw e;
          attempt++; stats.retries++;
          await sleep(Math.round(baseMs * 2 ** (attempt - 1) * (0.7 + random() * 0.6))); // 1.5 s, 3 s, 6 s, 12 s, each +-30 %
          // a session may have been released while we waited: look again before launching
          try { const sessions = await pp.sessions(env.BROWSER); for (const s of sessions.filter((x) => !x.connectionId)) { try { browser = await pp.connect(env.BROWSER, s.sessionId); stats.connects++; break; } catch (e2) { } } } catch (e2) { }
        }
      }
      return browser;
    };
    const p = gate.then(run, run);
    gate = p.then(() => { }, () => { });
    return p;
  };
  const enter = async (cap) => { while (live >= cap) { stats.waits++; await new Promise((r) => waiters.push(r)); } live++; stats.maxLive = Math.max(stats.maxLive, live); };
  const leave = () => { live--; const w = waiters.shift(); if (w) w(); };
  async function withBrowser(env, fn) {
    if (!env.BROWSER) throw new Error('Browser Rendering binding missing');
    await enter(Number.isFinite(+env.BROWSER_MAX) && +env.BROWSER_MAX >= 1 ? Math.floor(+env.BROWSER_MAX) : maxLive);
    let browser = null;
    try {
      browser = await acquire(env);
      return await fn(browser);
    } finally { try { if (browser) browser.disconnect(); } catch (e) { } leave(); }
  }
  return { withBrowser, stats, isBusy };
}

const pool = createBrowserPool({ puppeteer });
export const withBrowser = (env, fn) => pool.withBrowser(env, fn);
export const browserStats = () => pool.stats;
