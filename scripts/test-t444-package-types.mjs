// t444u: 3-mode modular gift deliverable selector (Full / Pop-Up + Welcome / Campaigns Only).
// Data model (gen_opts.package_type, absent = full), job tasks + summary + ready, art director scope + budget, campaigns-only gift-box
// previews, and the gift landing page in all 3 modes: hero / inside bullets, dynamic step numbering 7 / 6 / 5, conditional sections,
// ROI inputs, the comma fix, the collab pill balance, and that the dashboard carries the selector + badge.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';
import { PACKAGE_TYPES, PACKAGES, packageTypeOf, normalizePackageType } from '../src/package-type.js';
import { taskList, newJob, jobSummary, stagesFor } from '../src/gen-state.js';
import { finishState } from '../src/job-finish.js';
import { runNext, startJob } from '../src/pipeline.js';
import { createProspect, getProspect, listProspects } from '../src/db.js';
import { renderPage, fill, ctxOf } from '../src/render.js';
import { artSlots, scopeOfPackage, scopeEmails, validateArt, fallbackArt } from '../src/design/library/art-director.js';
import { sceneBudget } from '../src/design/library/image-kit.js';
import { packageKindForSlot, pkTargetSize } from '../src/package-preview.js';
import { runLibraryPipelineTask } from '../src/design/library/pipeline-lib.js';
import { defaultNote } from '../src/note.js';

let n = 0, failed = 0;
const ok = (c, m) => { n++; if (!c) { failed++; console.error('FAIL', m); } else console.log('ok - ' + m); };
const eq = (a, b, m) => { const same = JSON.stringify(a) === JSON.stringify(b); ok(same, m + (same ? '' : '  got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b))); };

// ---------- data model ----------
eq(PACKAGE_TYPES, ['full', 'popup_welcome', 'campaigns_only'], 'three package types');
eq([packageTypeOf(null), packageTypeOf({}), packageTypeOf({ gen_opts: null }), packageTypeOf({ gen_opts: {} }), packageTypeOf({ gen_opts: { package_type: 'bogus' } })], ['full', 'full', 'full', 'full', 'full'], 'absent / null / unknown package_type means full (every gift made before this switch)');
eq([packageTypeOf({ gen_opts: { package_type: 'popup_welcome' } }), packageTypeOf({ gen_opts: '{"package_type":"campaigns_only"}' }), normalizePackageType('campaigns_only')], ['popup_welcome', 'campaigns_only', 'campaigns_only'], 'reads gen_opts as an object or a JSON string');
ok(PACKAGES.full.popup && PACKAGES.full.welcome && PACKAGES.full.campaigns && !PACKAGES.popup_welcome.campaigns && !PACKAGES.campaigns_only.popup && !PACKAGES.campaigns_only.welcome && PACKAGES.campaigns_only.campaigns, 'what each package includes');

// ---------- job tasks / summary / ready ----------
const keys = (pt) => taskList(15, pt).map((t) => t.key);
const full = keys('full');
eq(keys(undefined), full, 'default taskList is the full package (unchanged)');
ok(full.includes('popup_render') && full.includes('welcome_render_2') && full.includes('calendar') && full.includes('camp_render_4'), 'full: pop-up + welcome + calendar + campaigns tasks');
const pw = keys('popup_welcome');
ok(pw.includes('popup_copy') && pw.includes('popup_render') && pw.includes('welcome_render_2') && pw.includes('plan_welcome'), 'popup_welcome: pop-up + welcome tasks');
ok(!pw.includes('calendar') && !pw.includes('plan_campaigns') && !pw.some((k) => k.startsWith('camp_')), 'popup_welcome: no calendar, no campaign tasks');
const co = keys('campaigns_only');
ok(co.includes('calendar') && co.includes('plan_campaigns') && co.includes('camp_render_1') && co.includes('camp_render_4') && co.includes('scrape') && co.includes('intel') && co.includes('brand_read'), 'campaigns_only: scrape, brief, calendar, art director and every campaign batch');
ok(!co.some((k) => /^(popup_|welcome_|plan_welcome)/.test(k)), 'campaigns_only: no pop-up and no welcome tasks');
eq(stagesFor('campaigns_only').map((s) => s.key), ['scrape', 'note', 'calendar', 'campaigns'], 'campaigns_only progress stages');
eq(stagesFor('popup_welcome').map((s) => s.key), ['scrape', 'note', 'popup', 'welcome'], 'popup_welcome progress stages');
eq(stagesFor().map((s) => s.key), ['scrape', 'note', 'popup', 'welcome', 'calendar', 'campaigns'], 'full progress stages');
for (const pt of PACKAGE_TYPES) {
  const job = newJob({ package_type: pt });
  const s = jobSummary(job, { samples: {}, designs: {}, campaigns: [] });
  eq(s.stages.map((x) => x.key), stagesFor(pt).map((x) => x.key), pt + ': job summary shows only the included stages');
  ok(s.package_type === pt, pt + ': summary carries package_type');
  ok(s.total === taskList(15, pt).length, pt + ': total steps match the package');
  job.tasks.forEach((t) => { t.status = 'done'; });
  ok(finishState(job) === 'done', pt + ': ready as soon as every included task is done (omitted stages are not waited for)');
}
ok(newJob({}).package_type === 'full', 'newJob defaults to full');

// ---------- DB + runNext: gen_opts storage, list column, ready ----------
function mkEnv() {
  const db = new DatabaseSync(':memory:');
  db.exec(fs.readFileSync('schema.sql', 'utf8').split('\n').filter((l) => !l.trim().startsWith('--')).join('\n'));
  for (const c of ['gen_job TEXT', 'gen_lease TEXT', 'gen_opts TEXT']) { try { db.exec('ALTER TABLE prospects ADD COLUMN ' + c); } catch (e) { } }
  const kv = new Map();
  const bindArgs = (a) => a.map((v) => (v === undefined ? null : v));
  const D1 = { prepare(sql) { let args = []; const st = { bind(...a) { args = bindArgs(a); return st; }, async first() { return db.prepare(sql).get(...args) || null; }, async all() { return { results: db.prepare(sql).all(...args) }; }, async run() { const r = db.prepare(sql).run(...args); return { meta: { changes: r.changes } }; } }; return st; } };
  const KV = {
    async get(key, opts = {}) { const v = kv.get(key); if (v == null) return null; if (opts.type === 'json') return typeof v === 'string' ? JSON.parse(v) : v; if (opts.type === 'arrayBuffer') { if (v instanceof ArrayBuffer) return v; if (ArrayBuffer.isView(v)) return v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength); } return v; },
    async put(key, value) { kv.set(key, value); },
  };
  return { db, kv, env: { DB: D1, KV, PARALLEL_STAGES: 'off' } };
}
{
  const { env, db } = mkEnv();
  const a = await createProspect(env, { brand_name: 'Aco', first_name: 'A', gen_opts: { package_type: 'campaigns_only' }, designs: {}, samples: {}, campaigns: [] });
  const b = await createProspect(env, { brand_name: 'Bco', first_name: 'B', designs: {}, samples: {}, campaigns: [] });
  eq(a.gen_opts, { package_type: 'campaigns_only' }, 'package_type is stored in the existing gen_opts JSON column');
  ok(packageTypeOf(a) === 'campaigns_only' && packageTypeOf(b) === 'full', 'a gift created without gen_opts reads as full');
  const list = await listProspects(env);
  const byBrand = Object.fromEntries(list.map((r) => [r.brand_name, r.package_type]));
  ok(byBrand.Aco === 'campaigns_only' && byBrand.Bco == null, 'list API exposes package_type (null = full)');
  db.prepare("UPDATE prospects SET gen_opts='not json' WHERE id=?").run(b.id);
  let threw = false; try { await listProspects(env); } catch (e) { threw = true; }
  ok(!threw, 'a malformed gen_opts value can never break the whole gift list');
  for (const pt of PACKAGE_TYPES) {
    const { env: e2, db: d2 } = mkEnv();
    const p = await createProspect(e2, { brand_name: 'Zed', first_name: 'Z', gen_opts: { package_type: pt }, designs: {}, samples: {}, campaigns: [] });
    await startJob(e2, p.id, { package_type: packageTypeOf(p) });
    const ran = [];
    for (let i = 0; i < 80; i++) { const r = await runNext(e2, p.id, { runTaskImpl: async (_e, _id, t) => { ran.push(t.key); return { note: 'stub' }; } }); if (!r.ran) break; }
    const row = d2.prepare('SELECT generate_status, gen_job FROM prospects WHERE id=?').get(p.id);
    ok(row.generate_status === 'ready', pt + ': the gift reaches ready when its included deliverables finish');
    eq(ran, taskList(15, pt).map((t) => t.key), pt + ': ran exactly its own tasks, in order');
    ok(JSON.parse(row.gen_job).package_type === pt, pt + ': the job records its package');
  }
}

// ---------- art director scope + budget ----------
eq(artSlots([], 'welcome').map((s) => s.slot), ['welcome-1', 'welcome-2', 'welcome-3', 'welcome-4', 'welcome-5', 'welcome-6', 'welcome-7', 'welcome-8'], 'art director (pop-up + welcome): W1-W8 only');
const cal = Array.from({ length: 15 }, (_, i) => ({ date: '2027-01-' + String(i + 1).padStart(2, '0'), theme: 'T' + i, angle: 'a' }));
eq(artSlots(cal, 'campaigns').map((s) => s.slot), cal.map((_, i) => 'campaign-' + (i + 1)), 'art director (campaigns only): the 15 campaigns only');
ok(artSlots(cal).length === 23 && artSlots(cal, 'all').length === 23, 'art director (full): all 23 emails, unchanged');
eq([scopeOfPackage('full'), scopeOfPackage('popup_welcome'), scopeOfPackage('campaigns_only'), scopeEmails('all'), scopeEmails('welcome'), scopeEmails('campaigns')], ['all', 'welcome', 'campaigns', 23, 8, 15], 'package -> art scope -> email count');
for (const inv of [{ realLifestyle: 0, packshots: 0 }, { realLifestyle: 4, packshots: 3 }, { realLifestyle: 9, packshots: 5 }]) {
  const f = sceneBudget(inv), c = sceneBudget({ ...inv, emails: 15 }), w = sceneBudget({ ...inv, emails: 8 });
  ok(f === sceneBudget({ ...inv, emails: 23 }) && c <= f && w <= c && w >= 1, 'scene budget scales down with the series: full ' + f + ' >= campaigns(15) ' + c + ' >= welcome(8) ' + w + ' (min 2)');
}
ok(sceneBudget({ realLifestyle: 0, packshots: 0, emails: 8 }) < sceneBudget({ realLifestyle: 0, packshots: 0 }), 'a sparse brand gets fewer scenes for an 8-email package than for the full 23');
{
  const raw = { visual: {}, emails: { 'welcome-1': { cta: 'Shop Now' }, 'campaign-2': { cta: 'Shop Now' } }, images: [{ slot: 'welcome-4', placement: 'hero-stacked', moment: 'x' }, { slot: 'campaign-3', placement: 'hero-stacked', moment: 'y' }] };
  const v = validateArt(raw, { calendar: cal, scope: 'campaigns', options: {}, budget: 6 });
  ok(!v.emails['welcome-1'] && v.emails['campaign-2'] && v.images.every((i) => /^campaign-/.test(i.slot)), 'campaigns-only art plan drops welcome slots');
  const v2 = validateArt(raw, { calendar: [], scope: 'welcome', options: {}, budget: 6 });
  ok(v2.emails['welcome-1'] && !v2.emails['campaign-2'] && v2.images.every((i) => /^welcome-/.test(i.slot)), 'welcome-only art plan drops campaign slots');
  ok(fallbackArt({ calendar: cal, scope: 'campaigns', budget: 5 }).images.every((i) => /^campaign-/.test(i.slot)), 'campaigns-only fallback art picks campaign slots only');
  ok(fallbackArt({ calendar: [], scope: 'welcome', budget: 3 }).images.every((i) => /^welcome-/.test(i.slot)), 'welcome-only fallback art picks welcome slots only');
}
{
  const route = fs.readFileSync('src/design/library/route.js', 'utf8');
  ok(/packageTypeOf\(p\)/.test(route) && /scope: artScope/.test(route) && /art\.scope \|\| 'all'\) !== artScope/.test(route), 'route scopes the art director by package and never reuses a plan made for another package');
  ok(/pkgType === 'campaigns_only' && emailSlots\.some\(isCampaignSlot\)/.test(route), 'campaigns-only creates the art plan on its first campaign batch (no welcome slot to trigger it)');
}

// ---------- gift-box previews for campaigns only ----------
eq([packageKindForSlot('welcome-1'), packageKindForSlot('popup-1'), packageKindForSlot('campaign-1'), packageKindForSlot('campaign-1', 'popup_welcome'), packageKindForSlot('campaign-1', 'campaigns_only'), packageKindForSlot('campaign-2', 'campaigns_only'), packageKindForSlot('campaign-3', 'campaigns_only')], ['welcome', 'popup', null, null, 'campaign1', 'campaign2', null], 'package kinds: campaigns-only crops Campaign 1 + 2, other packages unchanged');
ok(pkTargetSize('campaign1').css === pkTargetSize('welcome').css, 'campaign previews are sized like email cards (high-DPI crop)');
{
  const png = (w, h) => {
    const raw = Buffer.alloc((w * 3 + 1) * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = 200; raw[o + 1] = (y * 7) & 255; raw[o + 2] = 90; }
    const crcT = []; for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcT[i] = c >>> 0; }
    const crc = (b) => { let c = ~0 >>> 0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (~c) >>> 0; };
    const ch = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]); const o = Buffer.alloc(4); o.writeUInt32BE(d.length); const c = Buffer.alloc(4); c.writeUInt32BE(crc(b)); return Buffer.concat([o, b, c]); };
    const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', ih), ch('IDAT', zlib.deflateSync(raw)), ch('IEND', Buffer.alloc(0))]);
  };
  const big = png(300, 1200);
  const camps15 = Array.from({ length: 15 }, (_, i) => ({ date: '2027-01-' + String(i + 1).padStart(2, '0'), theme: 'T' + i, sample: null }));
  const runFor = async (pt, taskKey) => {
    const { env } = mkEnv();
    const p = await createProspect(env, { brand_name: 'Grind', first_name: 'G', gen_opts: { package_type: pt }, designs: {}, samples: {}, campaigns: camps15 });
    const job = newJob({ package_type: pt }); job.id = 'JOB';
    const task = taskList(15, pt).find((t) => t.key === taskKey);
    const runImpl = async (e, run, body) => {
      for (const sl of body.campaign_slots || []) await e.KV.put('design-lib:' + run + ':' + sl + ':desktop', big.buffer.slice(big.byteOffset, big.byteOffset + big.byteLength));
      await e.KV.put('design-lib:' + run + ':status', JSON.stringify({ status: 'done', slots: {}, stage_costs: { campaigns: 0 } }));
    };
    return runLibraryPipelineTask(env, task, job, await getProspect(env, p.id), 'https://x', { runImpl });
  };
  const c1 = await runFor('campaigns_only', 'camp_render_1');
  ok(c1.package && typeof c1.package.campaign1 === 'string' && typeof c1.package.campaign2 === 'string' && !c1.package.welcome && !c1.package.popup, 'campaigns-only batch 1 attaches Campaign 1 + 2 gift-box previews (and no pop-up / welcome preview)');
  const c2 = await runFor('campaigns_only', 'camp_render_2');
  ok(!c2.package, 'campaigns-only batch 2 makes no package preview');
  const f1 = await runFor('full', 'camp_render_1');
  ok(!f1.package, "a full gift's campaign batches never make campaign gift-box previews (W1 + pop-up stay)");
}

// ---------- the gift landing page, all 3 modes ----------
const fx = JSON.parse(fs.readFileSync('scripts/fixtures/curie-live.json', 'utf8'));
const camps = fx.campaigns.slice(0, 15).map((c, i) => ({ ...c, image: '/a/camp' + (i + 1), sample: null }));
const base = { id: 'p-t444', slug: 'curie', first_name: 'Tyler', brand_name: 'Curie', calendar_month: '2026-12', discount_percent: 20, discount_code: 'WELCOME20', theme: fx.theme, campaigns: camps,
  designs: { popup: ['/a/p1', '/a/p2', '/a/p3', '/a/p4'], welcome: Array.from({ length: 8 }, (_, i) => '/a/w' + (i + 1)) },
  samples: { package: { welcome: '/a/pkw', popup: '/a/pkp', campaign1: '/a/pkc1', campaign2: '/a/pkc2' } },
  bullets: ['Your new 4 step pop up sequence', 'Your new 8 email welcome series', 'Your next 15 campaigns for {month}'] };
const page = (pt, over = {}) => { const html = renderPage({ ...base, ...over, gen_opts: pt ? { package_type: pt } : null }); return { html, body: html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '') }; };
const steps = (b) => [...((b.match(/<ol class="steps">[\s\S]*?<\/ol>/) || [''])[0]).matchAll(/<li><span class="num">(\d+)<\/span><span class="who"><span class="actor [^"]*">([^<]+)<\/span><b>([^<]+)<\/b>/g)].map((m) => [+m[1], m[2], m[3]]);
const dec = (s) => s.replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const lis = (b, cls) => [...((b.match(new RegExp('<ul class="' + cls + '">[\\s\\S]*?</ul>')) || [''])[0]).matchAll(/<li>[\s\S]*?<\/li>/g)].map((m) => dec(m[0].replace(/<[^>]+>/g, '').trim()));
const ids = (b) => [...b.matchAll(/<(?:section|div)[^>]*\bid="(top|gift|popup|welcome|campaigns|numbers|about|claim)"/g)].map((m) => m[1]);
const inside = (b) => [...b.matchAll(/<span class="pk-chk">[\s\S]*?<\/span>([^<]+)<\/li>/g)].map((m) => dec(m[1].trim()));
const F = page('full'), D = page(null), PW = page('popup_welcome'), CO = page('campaigns_only');

ok(D.body === F.body, 'a gift with no package_type renders exactly like full');
eq(steps(F.body), [[1, 'Both', 'Hop on a call'], [2, 'You', 'Send your assets'], [3, 'Us', 'Update the designs'], [4, 'Us', 'Build the pop up'], [5, 'Us', 'Build the welcome series'], [6, 'Us', 'Build and schedule the campaigns'], [7, 'Us', 'Test and optimize']], 'full: 7 steps, numbered 1-7');
eq(steps(PW.body), [[1, 'Both', 'Hop on a call'], [2, 'You', 'Send your assets'], [3, 'Us', 'Update the designs'], [4, 'Us', 'Build the pop up'], [5, 'Us', 'Build the welcome series'], [6, 'Us', 'Test and optimize']], 'popup + welcome: 6 steps, numbered 1-6, no campaign step');
eq(steps(CO.body), [[1, 'Both', 'Hop on a call'], [2, 'You', 'Send your assets'], [3, 'Us', 'Update the designs'], [4, 'Us', 'Build and schedule the campaigns'], [5, 'Us', 'Test and optimize']], 'campaigns only: 5 steps, numbered 1-5, no pop-up / welcome step');
eq([F, PW, CO].map((x) => steps(x.body).length), [7, 6, 5], 'step counts 7 / 6 / 5');
eq(ids(F.body), ['top', 'gift', 'popup', 'welcome', 'campaigns', 'numbers', 'about', 'claim'], 'full: hero > steps > pop-up > welcome > campaigns > ROI > about > call');
eq(ids(PW.body), ['top', 'gift', 'popup', 'welcome', 'numbers', 'about', 'claim'], 'popup + welcome: no campaigns section');
eq(ids(CO.body), ['top', 'gift', 'campaigns', 'numbers', 'about', 'claim'], 'campaigns only: goes straight from the steps to the campaign calendar');
ok(!/Your new 4-step pop up|Your 8 part welcome series|Pop-up step \d/.test(CO.body) && !/id="email-\d/.test(CO.body), 'campaigns only: no pop-up or welcome copy anywhere');
ok(!/15 free<\/mark> campaigns|id="campaigns"/.test(PW.body) && !/Three campaigns a week/.test(PW.body), 'popup + welcome: no campaign calendar copy');
ok(/class="note-wrap"/.test(CO.body) && /id="about"/.test(CO.body) && /id="claim"/.test(CO.body) && /id="bar"/.test(CO.body), 'note, about, call/booking and the sticky bar stay in every mode');
ok((CO.body.match(/class="pl-day has camp"/g) || []).length === 15 && /15 free<\/mark> campaigns for December/.test(CO.body), 'campaigns only: the calendar shows all 15 sends');

eq(lis(F.body, 'ticks'), ['Your new 4 step pop up sequence', 'Your new 8 email welcome series', 'Your next 15 campaigns for December'], 'full: hero bullets unchanged');
eq(lis(PW.body, 'ticks'), ['Your new 4 step pop up sequence', 'Your new 8 email welcome series', "Built around Curie's products, reviews & voice"], 'popup + welcome: hero bullets');
eq(lis(CO.body, 'ticks'), ['Your next 15 campaigns for December', '3 custom-designed emails every week', 'Full send calendar & core segments included'], 'campaigns only: hero bullets');
eq(lis(page('campaigns_only', { bullets: ['Hand written bullet one', 'Two'] }).body, 'ticks'), ['Hand written bullet one', 'Two'], 'bullets the owner wrote by hand are kept in any package');
eq(inside(F.body), ['Your new 4 step pop up', 'Your new 8 email welcome series', 'Your next 15 campaigns for December'], 'full: gift box lines unchanged');
eq(inside(PW.body), ['Your new 4 step pop up', 'Your new 8 email welcome series', "Custom-built for Curie's products & voice"], 'popup + welcome: gift box lines');
eq(inside(CO.body), ['Your next 15 campaigns for December', '3 custom-designed emails every week', 'Full send calendar & segments included'], 'campaigns only: gift box lines');
{
  const pk = (b) => [...((b.match(/<div class="pk-stage">[\s\S]*?<div class="pk-products">/) || [''])[0]).matchAll(/<img class="(pk-card[^"]*)" src="([^"]*)"/g)].map((m) => [m[1], m[2]]);
  eq(pk(F.body), [['pk-card pk-popup', '/a/pkp'], ['pk-card pk-email', '/a/pkw']], 'full: gift box = Welcome Email 1 (left) + Pop-Up Step 1 (right)');
  eq(pk(PW.body), [['pk-card pk-popup', '/a/pkp'], ['pk-card pk-email', '/a/pkw']], 'popup + welcome: gift box = Welcome Email 1 + Pop-Up Step 1');
  eq(pk(CO.body), [['pk-card pk-email', '/a/pkc1'], ['pk-card pk-email pk-email-r', '/a/pkc2']], 'campaigns only: gift box = Campaign Email 1 (left) + Campaign Email 2 (right), high-DPI crops, no pop-up card');
  eq(pk(page('campaigns_only', { samples: {} }).body), [['pk-card pk-email', '/a/camp1'], ['pk-card pk-email pk-email-r', '/a/camp2']], 'campaigns only: falls back to the full Campaign 1 / 2 designs when the crops are not made yet');
  ok(!/ph-design pk-card/.test(CO.body) && !/pk-popup/.test(CO.body), 'campaigns only: no placeholder and no pop-up card in the gift box');
}
const roi = (b) => b.slice(b.indexOf('id="numbers"'), b.indexOf('id="about"'));
ok(/id="c-visits"/.test(F.body) && /id="c-list"/.test(F.body) && /id="c-crev"/.test(F.body) && /id="c-wrev"/.test(F.body), 'full: ROI keeps every input and row');
// t57 v230 (the owner t461u): the ROI calculator is now the SAME on every package (same inputs, math and copy, no 'system')
ok(roi(PW.body) === roi(F.body) && roi(CO.body) === roi(F.body) && /id="c-visits"/.test(roi(PW.body)) && /id="c-list"/.test(roi(PW.body)), 'popup + welcome: same ROI calculator as full (v230)');
ok(/id="c-visits"/.test(roi(CO.body)) && /id="c-crev"/.test(roi(CO.body)) && /id="c-wrev"/.test(roi(CO.body)), 'campaigns only: same ROI inputs and rows as full (v230)');
ok(/data-mode="all"/.test(CO.body) && /Extra revenue we could drive in the next 30 days/.test(CO.body) && !/system/i.test(roi(CO.body)), 'ROI result label is the same in every mode and never says system (v231, 30 days)');
{
  const js = fs.readFileSync('templates/page.js.txt', 'utf8');
  ok(/const v=id=>\{const el=\$\('#'\+id\);return el\?/.test(js) && /const put=\(id,t\)=>/.test(js) && /\$\('#c-rpr'\)\?/.test(js), 'calculator tolerates inputs and rows a package leaves out');
}
ok(/og:description" content="Made for Tyler at Curie: your next 15 campaigns for December\.">/.test(CO.html) && /content="Made for Tyler at Curie: a new pop up and an 8 part welcome series\.">/.test(PW.html), 'share description follows the package');
{
  const ctx = ctxOf({ ...base });
  const dn = (pt) => defaultNote({ ...base, gen_opts: pt ? { package_type: pt } : null, campaigns: camps }, ctx);
  ok(/a new pop up, an 8 email welcome series and your next 15 campaigns for December/.test(dn('full')), 'note (full): lists all three deliverables');
  ok(/a new pop up and an 8 email welcome series\./.test(dn('popup_welcome')) && !/campaigns/.test(dn('popup_welcome')), 'note (popup + welcome): no campaigns');
  ok(/built it for you: your next 15 campaigns for December\./.test(dn('campaigns_only')) && !/pop up|welcome/i.test(dn('campaigns_only')), 'note (campaigns only): campaigns only, no pop-up / welcome mention');
}

// ---------- comma fix ----------
for (const [first, hl, label] of [['Tyler ', null, 'trailing space in the first name'], [' Tyler  ', null, 'padded first name'], ['Tyler', '{first} , {service_offer}', 'template written "{first} ,"'], ['Tyler ', '{first} , {service_offer}', 'both']]) {
  const pg = renderPage({ ...base, first_name: first, ...(hl ? { headline: hl } : {}) });
  const h1 = (pg.match(/<h1>([\s\S]*?)<\/h1>/) || [])[1] || '', h2 = (pg.match(/<section class="gift"[\s\S]*?<h2>([\s\S]*?)<\/h2>/) || [])[1] || '';
  ok(/^Tyler, I will run your email marketing/.test(h1) && /^Tyler, I will run your email marketing/.test(h2) && !/\s,/.test(h1 + h2.replace(/<[^>]+>/g, '')), 'no stray space before the comma in the hero and the process headline (' + label + ')');
}
eq(fill('{first} , hello {brand} ,', { first: 'Tyler', brand: 'Curie' }), 'Tyler, hello Curie,', 'fill() never leaves a space before a comma');

// ---------- collab pill balance (images + wordmark) ----------
{
  const css = fs.readFileSync('templates/page.css', 'utf8'), js = fs.readFileSync('templates/page.js.txt', 'utf8');
  ok(/\.lockup\{display:flex;align-items:center;/.test(css), 'pill: both marks are vertically centred');
  ok(/\.lockup \.lg-text\{[^}]*font:700 calc\(var\(--lg-h,26px\)\*1\.1\)\/1 var\(--font-h\)/.test(css) && !/\.lockup \.lg-text\{[^}]*font:700 20px/.test(css), 'pill: the typographic wordmark scales with the pill height (no fixed 20px), line-height 1');
  ok(/const fitYOUR_AGENCY_NAME=img=>\{const Hh=H\(\)\*1\.3;img\.style\.height=Hh/.test(js) && /hb=band\(img\)/.test(js), 'pill: YOUR_AGENCY_NAME is sized by its box and its letter band is MEASURED (v264) so brand and YOUR_AGENCY_NAME match');
  ok(/querySelectorAll\('\.lg-text'\)\.forEach\(word\)/.test(js) && /fs=Ti\*1\.39/.test(js), 'pill: a wordmark fallback is set so its cap height equals the YOUR_AGENCY_NAME letter band');
  ok(/let ht=target\/Math\.max\(\.2,b\.main\)/.test(js) && /if\(wd>cap\)\{wd=cap;ht=wd\/a\}/.test(js), 'pill (v264): image logos match YOUR_AGENCY_NAME\'s letter band (taglines add height), width and height set together, width-capped by the pill room');
  const w = renderPage({ ...base, theme: { ...fx.theme, logo: null, logo_meta: null } });
  ok(/<span class="lg-text">Curie<\/span>/.test(w) && /agency-logo/.test(w), 'pill: a brand with no usable logo gets the wordmark beside the YOUR_AGENCY_NAME logo');
}

// ---------- dashboard ----------
{
  const js = fs.readFileSync('src/dashboard/app.js.txt', 'utf8'), css = fs.readFileSync('src/dashboard/app.css', 'utf8');
  ok(/What's included/.test(js) && /name="package_type"/.test(js) && /Full Package/.test(js) && /Pop-Up \+ Welcome/.test(js) && /Campaigns Only/.test(js), "dashboard: New gift has a What's included selector");
  ok(/Pop-up \+ 8 welcome \+ 15 campaigns/.test(js) && /4-step pop-up \+ 8 welcome emails/.test(js) && /15 campaigns for next month/.test(js), 'dashboard: selector descriptions');
  ok(/i===0\?'checked'/.test(js), 'dashboard: Full Package is the default');
  ok(/const d=Object\.fromEntries\(new FormData\(e\.target\)\)/.test(js), 'dashboard: the form sends package_type on create');
  ok(/pkgKey\(r\)==='full'\?'':/.test(js) && /pkg-badge/.test(js) && /pkgBadge\(r\)/.test(js), 'dashboard: a subtle scope badge for the smaller packages only (Full stays clean)');
  ok(/pkgOf\(p\)\.popup\?`<section class="card" id="designs"/.test(js) && /pkgOf\(p\)\.campaigns\?`<section class="card"/.test(js), 'dashboard: editor shows only the included deliverable cards and previews');
  ok(/GEN_STAGES\.filter\(/.test(js) && /const pk=pkgOf\(p\)/.test(js), 'dashboard: progress list shows only included stages');
  ok(/\.pkg-badge\{/.test(css) && /\.pkg-opts\{/.test(css), 'dashboard: styles for the selector and badge');
  const idx = fs.readFileSync('src/index.js', 'utf8');
  ok(/package_type must be one of/.test(idx) && /gen_opts = \{ \.\.\.\(d\.gen_opts/.test(idx) && /package_type: pt/.test(idx), 'API: create validates + stores package_type in gen_opts; gen-start starts the job with it');
}
if (failed) { console.error(failed + ' of ' + n + ' FAILED'); process.exit(1); }
console.log('\nt444u package types: ' + n + ' checks passed');
