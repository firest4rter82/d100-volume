// t448u (the owner t448u): v222 hardening. Art plan must cover >=80% of the emails, Start over clears the cached art/kit, paid hero outpaints are capped
// per job, browser sessions are acquired one at a time with a jittered 429 backoff, and the Campaigns Only hero bullets stay on one line.
import fs from 'node:fs';
import { artDirect, coverageNeeded, ART_MIN_COVERAGE } from '../src/design/library/art-director.js';
import { reserveOutpaint, refundOutpaint, resetOutpaints, outpaintsUsed, outpaintMax, OUTPAINT_MAX_DEFAULT } from '../src/design/library/ai-cap.js';
import { createBrowserPool } from '../src/browser.js';
import { startJob } from '../src/pipeline.js';
import { packageBullets } from '../src/render.js';

let n = 0, failed = 0;
const ok = (c, m) => { n++; if (!c) { failed++; console.error('FAIL', m); } else console.log('ok - ' + m); };
const cal = Array.from({ length: 15 }, (_, i) => ({ date: '2027-01-' + String(i + 1).padStart(2, '0'), theme: 'Theme ' + i, angle: 'angle ' + i }));
const opts = { body: ['products-offset', 'reviews-stars'], footer: ['as-is', 'F-WORD'] };
const SLOTS = [...Array.from({ length: 8 }, (_, i) => 'welcome-' + (i + 1)), ...Array.from({ length: 15 }, (_, i) => 'campaign-' + (i + 1))];
const emails = (k) => Object.fromEntries(SLOTS.slice(0, k).map((s) => [s, { cta: 'Shop the ritual' }]));
const reply = (raw, cost = 0.002) => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: JSON.stringify(raw) } }], usage: { cost } }) });
const inv = { lifestyle: 10, packshots: 8 };
const run = (env, f, extra = {}) => artDirect({ OPENROUTER_API_KEY: 'k', ...env }, { brand: 'A', tokens: {}, inventory: inv, calendar: cal, options: opts, fetchImpl: f, ...extra });

// ---------- 1. Haiku plan must cover at least 80% of the scoped email slots ----------
ok(ART_MIN_COVERAGE === 0.8 && coverageNeeded(23) === 19 && coverageNeeded(15) === 12 && coverageNeeded(8) === 7, 'coverage rule: 80% of 23 / 15 / 8 slots = 19 / 12 / 7');
ok(coverageNeeded(23, { ART_MIN_COVERAGE: '0.5' }) === 12, 'ART_MIN_COVERAGE overrides the threshold');
{
  const seen = []; const f = async (u, init) => { seen.push(JSON.parse(init.body).model); return reply({ visual: {}, emails: emails(19) }); };
  const a = await run({}, f);
  ok(a.ok && seen.length === 1 && Object.keys(a.emails).length === 19 && !a.filled, '19 of 23 slots (>= 80%) is accepted on the first call');
}
{
  const seen = []; const f = async (u, init) => { const m = JSON.parse(init.body).model; seen.push(m); return reply({ visual: {}, emails: emails(seen.length === 1 ? 18 : 23) }, 0.01); };
  const a = await run({ ART_DIRECTOR_FALLBACK_MODEL: 'anthropic/claude-sonnet-5.5' }, f);
  ok(a.ok && seen.join() === 'anthropic/claude-haiku-5.5,anthropic/claude-haiku-5.5' && a.model === 'anthropic/claude-haiku-5.5', 'v252: 18 of 23 (< 80%) triggers one Haiku retry');
  ok(/^coverage 18\/23/.test(a.attempts[0].error) && a.attempts[1].ok && Object.keys(a.emails).length === 23, 'the thin attempt is logged with its coverage, the retry is full');
}
{
  const seen = []; const f = async (u, init) => { seen.push(JSON.parse(init.body).model); return reply({ visual: { card: 'bordered' }, emails: emails(2) }); };
  const a = await run({}, f);
  ok(seen.length === 2 && a.ok && a.filled && a.filled.length === 21 && Object.keys(a.emails).length === 23, 'two thin plans: the best partial is kept and the deterministic plan fills the other 21 emails');
  ok(a.visual.card === 'bordered' && a.emails['welcome-1'].cta === 'Shop the ritual', 'the model\'s own picks are kept over the filler');
  const off = await run({ ART_DIRECTOR_RETRY: 'off' }, f);
  ok(seen.length === 3 && off.ok && off.filled.length === 21, 'ART_DIRECTOR_RETRY=off still fills a thin plan (one call)');
}
{
  const sc = 'welcome';
  const f = async () => reply({ visual: {}, emails: emails(2) });
  const a = await run({}, f, { scope: sc });
  ok(a.scope === sc && Object.keys(a.emails).length === 8 && a.filled.length === 6, 'a smaller package is judged against its own slots (8 welcome emails), not 23');
}

{
  const f = async () => reply({ visual: {}, emails: emails(7) });
  const a = await run({}, f, { scope: 'welcome' });
  ok(a.ok && !a.filled && Object.keys(a.emails).length === 7, 'welcome scope: 7 of 8 is enough');
}

// ---------- 2. Start over (rescrape) clears the cached art plan + image kit ----------
function mkEnv() {
  const kv = new Map(); const writes = [];
  const D1 = { prepare(sql) { const st = { bind() { return st; }, async run() { writes.push(sql); return { meta: { changes: 1 } }; }, async first() { return null; }, async all() { return { results: [] }; } }; return st; } };
  const KV = { async get(k) { return kv.has(k) ? kv.get(k) : null; }, async put(k, v) { kv.set(k, v); }, async delete(k) { kv.delete(k); } };
  return { kv, env: { DB: D1, KV } };
}
{
  const { kv, env } = mkEnv();
  for (const k of ['design-lib:art:P1', 'design-lib:kit:P1', 'design-lib:art:P2', 'design-lib:kit:P2', 'design-lib:ai-outpaints:P1', 'other:P1']) kv.set(k, '{"x":1}');
  await startJob(env, 'P1', { rescrape: true });
  ok(!kv.has('design-lib:art:P1') && !kv.has('design-lib:kit:P1'), 'Start over deletes the cached art plan and image kit');
  ok(!kv.has('design-lib:ai-outpaints:P1'), 'Start over resets the paid outpaint count');
  ok(kv.has('design-lib:art:P2') && kv.has('design-lib:kit:P2') && kv.has('other:P1'), 'other gifts and unrelated keys are untouched');
  kv.set('design-lib:art:P1', '1'); kv.set('design-lib:kit:P1', '1'); kv.set('design-lib:ai-outpaints:P1', '2');
  await startJob(env, 'P1', { rescrape: false });
  ok(kv.has('design-lib:art:P1') && kv.has('design-lib:kit:P1'), 'a plain retry (no rescrape) keeps the cache');
  ok(!kv.has('design-lib:ai-outpaints:P1'), 'every new job still starts with a fresh outpaint count');
  let threw = false; try { await startJob({ DB: env.DB, KV: { get: async () => null, put: async () => { } } }, 'P1', { rescrape: true }); } catch (e) { threw = true; }
  ok(!threw, 'a KV without delete (or a failing delete) never blocks Start over');
}

// ---------- 3. hero outpaint cap ----------
{
  const { kv, env } = mkEnv();
  ok(OUTPAINT_MAX_DEFAULT === 2 && outpaintMax(env) === 2 && outpaintMax({ HERO_OUTPAINT_MAX: '3' }) === 3 && outpaintMax({ HERO_OUTPAINT_MAX: '0' }) === 0 && outpaintMax({ HERO_OUTPAINT_MAX: 'x' }) === 2, 'cap defaults to 2 and is configurable (HERO_OUTPAINT_MAX)');
  const got = await Promise.all(Array.from({ length: 6 }, () => reserveOutpaint(env, 'P9')));
  ok(got.filter(Boolean).length === 2 && await outpaintsUsed(env, 'P9') === 2, 'six parallel batches asking at once get exactly 2 paid outpaints');
  await refundOutpaint(env, 'P9');
  ok(await reserveOutpaint(env, 'P9') === true && await reserveOutpaint(env, 'P9') === false, 'a cached (unpaid) outpaint is refunded and the slot can be used again');
  ok(await reserveOutpaint(env, 'P8') === true, 'the cap is per prospect');
  await resetOutpaints(env, 'P9');
  ok(await outpaintsUsed(env, 'P9') === 0, 'reset clears the count');
  ok(await reserveOutpaint({ ...env, HERO_OUTPAINT_MAX: '0' }, 'P7') === false, 'HERO_OUTPAINT_MAX=0 turns paid outpaints off');
  ok(await reserveOutpaint(env, null) === true && await reserveOutpaint({}, 'P1') === true, 'preview brands (no prospect id) are not capped');
  // v263: the hero-band step (real-photo heroes, paid outpaints) is deleted; heroes are Muse scenes only
  /* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */
}

// ---------- 4. browser session semaphore + 429 backoff ----------
function fakePuppeteer({ idle = 1, launchFail = [], connectFail = [] } = {}) {
  const sessions = Array.from({ length: idle }, (_, i) => ({ sessionId: 's' + i, connectionId: null }));
  const log = { connect: [], launch: 0, live: 0, maxLive: 0 }; const fails = [...launchFail]; let sid = 100;
  const mk = (id) => { log.live++; log.maxLive = Math.max(log.maxLive, log.live); return { id, disconnect() { log.live--; const s = sessions.find((x) => x.sessionId === id); if (s) s.connectionId = null; } }; };
  return { log, sessions, pp: {
    async sessions() { await Promise.resolve(); return sessions.map((s) => ({ ...s })); },
    async connect(_b, id) { await new Promise((r) => setTimeout(r, 2)); const s = sessions.find((x) => x.sessionId === id); if (!s || s.connectionId) throw new Error('session already connected'); s.connectionId = 'c' + id; log.connect.push(id); return mk(id); },
    async launch() { log.launch++; if (fails.length) throw new Error(fails.shift()); const id = 'n' + sid++; sessions.push({ sessionId: id, connectionId: 'c' + id }); return mk(id); },
  } };
}
const env = { BROWSER: {} };
{
  const fp = fakePuppeteer({ idle: 1 });
  const pool = createBrowserPool({ puppeteer: fp.pp, sleep: async () => { }, random: () => 0.5 });
  const used = [];
  await Promise.all([1, 2, 3].map(() => pool.withBrowser(env, async (b) => { used.push(b.id); await new Promise((r) => setTimeout(r, 15)); })));
  ok(new Set(used).size === 3, '3 parallel batches never share one session (' + used.join() + ')');
  ok(fp.log.connect.length === 1 && fp.log.launch === 2, 'one batch takes the idle session, the other two launch their own (no connect race)');
}
{
  const fp = fakePuppeteer({ idle: 0, launchFail: ['Unable to create new browser: code: 429: Too many concurrent browsers', '429 rate limit exceeded'] });
  const waits = []; const pool = createBrowserPool({ puppeteer: fp.pp, sleep: async (ms) => { waits.push(ms); }, random: () => 0.5 });
  const r = await pool.withBrowser(env, async () => 'done');
  ok(r === 'done' && fp.log.launch === 3 && pool.stats.retries === 2, 'a 429 on launch is retried and then succeeds');
  ok(waits.length === 2 && waits[0] === 1500 && waits[1] === 3000, 'backoff doubles from 1.5 s');
  const lo = createBrowserPool({ puppeteer: fakePuppeteer({ idle: 0, launchFail: ['429'] }).pp, sleep: async (ms) => { waits.push(ms); }, random: () => 0 });
  const hi = createBrowserPool({ puppeteer: fakePuppeteer({ idle: 0, launchFail: ['429'] }).pp, sleep: async (ms) => { waits.push(ms); }, random: () => 1 });
  waits.length = 0; await lo.withBrowser(env, async () => 1); await hi.withBrowser(env, async () => 1);
  ok(waits[0] === 1050 && waits[1] === 1950, 'jitter spreads the wait +-30% so batches do not retry in lockstep');
}
{
  const fp = fakePuppeteer({ idle: 0, launchFail: ['boom: bad token'] });
  const pool = createBrowserPool({ puppeteer: fp.pp, sleep: async () => { } });
  let err = ''; try { await pool.withBrowser(env, async () => 1); } catch (e) { err = e.message; }
  ok(/bad token/.test(err) && fp.log.launch === 1, 'a non-rate-limit launch error is not retried');
  const fp2 = fakePuppeteer({ idle: 0, launchFail: Array(9).fill('429') });
  const p2 = createBrowserPool({ puppeteer: fp2.pp, sleep: async () => { }, retries: 3 });
  let e2 = ''; try { await p2.withBrowser(env, async () => 1); } catch (e) { e2 = e.message; }
  ok(e2 === '429' && fp2.log.launch === 4, 'retries are bounded (1 try + 3 retries), then the error surfaces');
  let e3 = ''; try { await pool.withBrowser({}, async () => 1); } catch (e) { e3 = e.message; }
  ok(/binding missing/.test(e3), 'no BROWSER binding still fails fast');
}
{
  const fp = fakePuppeteer({ idle: 0 });
  const pool = createBrowserPool({ puppeteer: fp.pp, sleep: async () => { }, maxLive: 2 });
  await Promise.all(Array.from({ length: 6 }, () => pool.withBrowser(env, async () => { await new Promise((r) => setTimeout(r, 5)); })));
  ok(fp.log.maxLive <= 2 && pool.stats.waits > 0 && fp.log.live === 0, 'no more than maxLive browsers are open at once; every one is released');
  let thrown = false; try { await pool.withBrowser(env, async () => { throw new Error('page crashed'); }); } catch (e) { thrown = true; }
  ok(thrown && fp.log.live === 0, 'a failing step still releases its slot and browser');
}

// ---------- 5. Campaigns Only hero bullets: single lines ----------
for (const month of ['May', 'September', 'December', 'February']) {
  const b = packageBullets('campaigns_only', { brand: 'Graza Olive Oil Company', month });
  ok(b.length === 3 && b.every((x) => x.length <= 46) && !/\(3 a week\)/.test(b.join()) && !b.some((x) => /Graza/.test(x)), 'campaigns only (' + month + '): 3 bullets, each <= 46 chars, brand-independent: ' + b.map((x) => x.length).join('/'));
}
ok(packageBullets('campaigns_only', { brand: 'A', month: 'May' }).join('|') === 'Your next 15 campaigns for May|3 custom-designed emails every week|Full send calendar & core segments included', 'campaigns only bullets use the approved wording');
const css = fs.readFileSync('templates/page.css', 'utf8');
ok(/@media \(min-width:768px\)\{\.ticks\{max-width:none\}\}/.test(css) && /\.ticks li\{text-wrap:balance\}/.test(css), 'desktop ticks are not capped at 46ch (no forced wrap); narrow phones wrap balanced');

console.log(failed ? failed + ' FAILED of ' + n : '\nt448u hardening: ' + n + ' checks passed');
if (failed) process.exit(1);
