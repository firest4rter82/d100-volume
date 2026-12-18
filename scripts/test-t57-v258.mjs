// t57 v258 (the owner t594u): gift-level Regenerate = true top-down rebuild; per-item Regenerate / Regenerate-with-prompt removed
import fs from 'node:fs';
import { giftKvKeys, clearGiftKv, resetColumns, freshStart, sweepAfterOldRun, d1ResetStatements } from '../src/regen-reset.js';
import { startJob } from '../src/pipeline.js';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } };

// ---- a tiny fake KV + D1
const mkKV = (data, { failDelete = () => false } = {}) => ({
  data, dels: [],
  async get(k) { return k in data ? data[k] : null; },
  async put(k, v) { data[k] = v; },
  async delete(k) { if (failDelete(k)) throw new Error('kv down'); delete data[k]; this.dels.push(k); },
  async list({ prefix = '' } = {}) { return { keys: Object.keys(data).filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }; },
});
const mkDB = (row) => { const log = { sql: [], batches: [] };
  const stmt = (sql) => ({ sql, args: [], bind(...a) { this.args = a; return this; }, async first() { log.sql.push(sql); return /gen_lease FROM/.test(sql) ? { gen_lease: row.gen_lease } : /gen_job FROM/.test(sql) ? { gen_job: row.gen_job } : /SELECT \* FROM prospects/.test(sql) ? row : null; }, async run() { log.sql.push(sql); return { meta: { changes: 1 } }; }, async all() { return { results: [] }; } });
  return { log, prepare: (s) => stmt(s), async batch(list) { log.batches.push(list.map((x) => ({ sql: x.sql, args: x.args }))); return []; } }; };

const P = { id: 'bue87uive3i6', slug: 'taffy', website_url: 'https://www.taffytown.com', email: 'sales@clubwhit.com', prospect_email: 'sales@clubwhit.com', ai_cost_usd: 0.136,
  theme: { url: 'https://www.taffytown.com', logo: '/a/img_abc123', logo_original: '/a/img_def456' }, samples: { welcome: ['x'] },
  campaigns: [{ date: '2027-01-03', theme: 'A', image: '/a/img_mine', sample: 's1' }, { date: '2027-01-08', theme: 'B', image: null, sample: 's2' }] };

// ---- 1. every per-gift key is listed; backups and other gifts are never touched
const { keys, prefixes } = giftKvKeys(P);
const need = ['design-lib:scenes:' + P.id, 'design-lib:corners:' + P.id, 'design-lib:spend:' + P.id, 'design-lib:image-plan:' + P.id, 'design-lib:art:' + P.id, 'design-lib:kit:' + P.id,
  'design-lib:variety-picks:' + P.id, 'design-lib:rev-used:' + P.id, 'design-lib:accent-read:' + P.id, 'design-lib:motif:' + P.id, 'design-lib:site-design:' + P.id, 'design-lib:logo-flag:' + P.id,
  'design-lib:ai-outpaints:' + P.id, 'design-lib:logo-check:img_abc123', 'design-lib:logo-clean:v1:img_abc123', 'design-lib:logo-check:img_def456'];
for (const k of need) ok(keys.includes(k), 'gift key listed: ' + k);
ok(prefixes.some((x) => x.startsWith('design-lib:photo-audit:' + P.id)) && prefixes.some((x) => /^imgrank:v\d+:bue87uive3i6:/.test(x)) && prefixes.some((x) => /^imgrank-x:v\d+:bue87uive3i6:/.test(x)), 'photo audit + image-rank prefixes listed');
ok(![...keys, ...prefixes].some((k) => /^backup:/.test(k)), 'no backup key is ever in the list');

const data = {}; for (const k of need) data[k] = 'x';
data['design-lib:photo-audit:' + P.id + ':abc'] = 'x'; data['design-lib:photo-audit:' + P.id + ':def'] = 'x'; data['imgrank:v3:' + P.id + ':q1'] = 'x'; data['imgrank-x:v3:' + P.id + ':q2'] = 'x';
data['backup:design-lib:scenes:bue87uive3i6:v256-1515'] = 'KEEP'; data['design-lib:scenes:otherGift'] = 'OTHER'; data['page:taffy'] = 'LIVE PAGE'; data['design-lib:pjabcf:status'] = 'OLD RUN';
const kv = mkKV(data);
const r1 = await clearGiftKv({ KV: kv }, P);
ok(r1.failed.length === 0 && !need.some((k) => k in data) && !Object.keys(data).some((k) => /^design-lib:photo-audit:bue87|^imgrank/.test(k)), 'regenerate clears every per-gift cache incl. photo-audit and image-rank prefixes');
ok(data['backup:design-lib:scenes:bue87uive3i6:v256-1515'] === 'KEEP' && data['design-lib:scenes:otherGift'] === 'OTHER' && data['page:taffy'] === 'LIVE PAGE' && data['design-lib:pjabcf:status'] === 'OLD RUN', 'backups, other gifts, the published page and old-run artefacts stay');

// a KV delete that fails once is retried; one that keeps failing stops the rebuild before anything changes in D1
{ let n = 0; const d2 = { ['design-lib:scenes:' + P.id]: 'x' }; const k2 = mkKV(d2, { failDelete: () => n++ === 0 }); const r = await clearGiftKv({ KV: k2 }, P); ok(r.failed.length === 0 && !(('design-lib:scenes:' + P.id) in d2), 'a failed delete is retried'); }
{ const db = mkDB({ ...P }); const job = { id: 'j1', started_at: new Date().toISOString() }; const k3 = mkKV({ ['design-lib:scenes:' + P.id]: 'x' }, { failDelete: () => true });
  let threw = false; try { await freshStart({ KV: k3, DB: db }, P, job); } catch (e) { threw = /nothing was started/.test(e.message); }
  ok(threw && db.log.batches.length === 0, 'cache that cannot be cleared: error, no D1 change, no job started'); }

// ---- 2. the D1 side: one atomic batch resets the gift, keeps every input, restarts the spend counters
{ const db = mkDB({ ...P }); const job = { id: 'j2', started_at: '2026-12-15T21:00:00.000Z' };
  const rep = await freshStart({ KV: mkKV({}), DB: db }, P, job);
  ok(db.log.batches.length === 1, 'one atomic D1 batch');
  const sqls = db.log.batches[0].map((s) => s.sql).join(' | ');
  ok(/DELETE FROM email_modules/.test(sqls) && /UPDATE prospects SET theme=\?, samples=\?, campaigns=\?, copy=\?, brand_intel=\?, slot_prompts=\?/.test(sqls) && /ai_cost_usd=\?, ai_calls_count=\?/.test(sqls) && /gen_job=\?/.test(sqls), 'art plans, email modules, scrape, samples, copy, brand read and spend counters all reset in the batch');
  ok(!/website_url|prospect_photo|brief|discount|slug|email=|events|cost_events/.test(sqls.replace(/prospect_email/g, '')), 'website, photo, offer, brief, slug, events and cost history are untouched');
  const up = db.log.batches[0].find((s) => /UPDATE prospects SET theme=/.test(s.sql)).args; ok(up[0] === null && up[1] === '{}' && up[3] === null && up[4] === null && up[7] === 0 && up[8] === 0, 'scrape / copy / brand read nulled, spend back to 0');
  ok(rep.prev_ai_cost_usd === 0.136 && job.prev_ai_cost_usd === 0.136 && job.fresh && job.spend_since === job.started_at, 'old spend noted on the job; the new run counts from its own start');
  ok(db.log.batches[0].some((s) => /gen_lease=NULL/.test(s.sql)), 'no step running: the lease is released'); }
{ const c = JSON.parse(resetColumns(P).campaigns); ok(c.length === 0, 'v262: design uploads retired: Regenerate carries no uploaded design over (superseded v258 keep)'); }

// ---- 3. startJob(fresh): website taken from the gift as entered; stale running job keeps its lease; free-design path untouched
{ const future = new Date(Date.now() + 120000).toISOString();
  const row = { ...P, theme: JSON.stringify(P.theme), samples: '{}', campaigns: '[]', gen_lease: future, gen_job: JSON.stringify({ id: 'old1', status: 'running', tasks: [] }), package_type: undefined };
  const db = mkDB(row); const env = { DB: db, KV: mkKV({}) };
  const job = await startJob(env, P.id, { fresh: true, rescrape: true, package_type: 'full' });
  ok(job.fresh === true && job.rescrape === true && job.id !== 'old1', 'a fresh job replaces the old one and forces the rescrape');
  ok(db.log.batches.length === 1 && !/gen_lease=NULL/.test(db.log.batches[0].at(-1).sql), 'old step still running: its lease is kept, so the new run starts when that step ends');
  const db2 = mkDB({ ...row, gen_lease: null, gen_job: JSON.stringify({ id: 'old2', status: 'done', tasks: [] }) });
  await startJob({ DB: db2, KV: mkKV({}) }, P.id, { fresh: true, rescrape: true, package_type: 'full' });
  ok(/gen_lease=NULL/.test(db2.log.batches[0].at(-1).sql), 'nothing running: lease cleared'); }
{ const db = mkDB({ ...P, gen_lease: null, gen_job: null }); await startJob({ DB: db, KV: mkKV({}) }, P.id, { package_type: 'free_design' });
  ok(db.log.batches.length === 0, 'a start without fresh (free-design) does no reset'); }

// ---- 4. the sweep at the first step of a fresh run (a step of the old run may have written after the reset)
{ const db = mkDB({ ...P }); const job = { id: 'j3', started_at: '2026-12-15T15:00:00.000Z', fresh: true };
  const kv4 = mkKV({ ['design-lib:scenes:' + P.id]: 'late write' }); await sweepAfterOldRun({ KV: kv4, DB: db }, P, job);
  ok(!(('design-lib:scenes:' + P.id) in kv4.data) && job.swept_at && job.spend_since > job.started_at && db.log.batches.length === 1, 'sweep clears late caches, rows, and restarts the spend window'); }
const pipe = fs.readFileSync('src/pipeline.js', 'utf8');
ok(/job\.fresh && !job\.swept_at/.test(pipe) && /await sweepAfterOldRun\(env, p, job\)/.test(pipe), 'scrape step runs the sweep first on a fresh job');
const rt = fs.readFileSync('src/design/library/route.js', 'utf8');
ok(/coalesce\(json_extract\(gen_job,'\$\.spend_since'\), json_extract\(gen_job,'\$\.started_at'\)\)/.test(rt), 'gift spend counts only rows from the new run');

// ---- 5. API: Generate is always a rebuild; per-item regenerate endpoints gone
const idx = fs.readFileSync('src/index.js', 'utf8');
ok(/fresh: pt !== 'free_design'/.test(idx) && /rescrape: true/.test(idx) && !/body\.rescrape/.test(idx), 'gen-start always rebuilds (the client no longer chooses)');
ok(!/lib-regen/.test(idx) && !/regenerateLibrarySlot/.test(idx) && !/body\.slot\b/.test(idx) && !/slot_prompts/.test(idx) && !/body\.instruction/.test(idx), 'lib-regen endpoint and per-slot /generate branches removed');
ok(!/regenerateLibrarySlot/.test(fs.readFileSync('src/design/library/pipeline-lib.js', 'utf8')), 'regenerateLibrarySlot removed');
ok(!/website_url\s*=\s*.*email/.test(fs.readFileSync('src/regen-reset.js', 'utf8')) && /website_url/.test(pipe), 'the rescrape uses the website stored on the gift (never an email domain)');

// ---- 6. UI: no per-item Regen / Regenerate with prompt; the gift-level button stays
const ui = fs.readFileSync('src/dashboard/app.js.txt', 'utf8'), css = fs.readFileSync('src/dashboard/app.css', 'utf8');
ok(!/data-regen|regenSlot|Regenerate with prompt|lib-regen|data-regen-prompt|class="regen"/.test(ui) && !/\.slot \.regen/.test(css), 'dashboard: per-item Regen buttons, prompt boxes, handler and styles removed');
ok(/data-act="gen-start"/.test(ui) && /Regenerate everything from scratch\?/.test(ui) && /body:\{\}/.test(ui), 'dashboard: gift-level Regenerate stays and says it rebuilds everything');
ok(/Upload<input type="file"/.test(ui) && /data-rm=/.test(ui), 'dashboard: Upload / Remove still there');

if (fails) { console.error(fails + ' failure(s)'); process.exit(1); }
console.log('test-t57-v258: all passed');
