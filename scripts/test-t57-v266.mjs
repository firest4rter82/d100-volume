// v266 (the owner pt688u, 1:31 PM Dec 16): Spend / Stats shows only D100 gifts, Sent by default, status Sent / Ready / Draft, no Loom tag.
// Runs spendStats against a real SQLite copy of the prospects table built from live GET data saved next to this test is not needed:
// the fixture below mirrors the live rows (14 sent gifts, 13 free-design rows, one of them a test row). Offline.
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { spendStats, spendStatus } from '../src/db.js';

let n = 0, fail = 0; const ok = (c, m) => { if (c) { n++; console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };

const db = new DatabaseSync(':memory:');
db.exec(fs.readFileSync('schema.sql', 'utf8').split('\n').filter(l => !/^\s*--/.test(l)).join('\n').replace(/CREATE TABLE IF NOT EXISTS prospects \(/, 'CREATE TABLE IF NOT EXISTS prospects (gen_opts TEXT, '));
const ins = db.prepare('INSERT INTO prospects (id, slug, brand_name, status, is_test, gen_opts, ai_cost_usd, ai_calls_count, sent_at, open_count, first_opened_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
const gifts = [
  ['323h975fjf22', 'grind', 'Grind', 0.2711, 21], ['ntsrrexkvuh2', 'voyagermilk', '  Voyager Milk', 0.2229, 11], ['j5g9cubqvm6h', 'cometeer', 'Cometeer', 0.2043, 12],
  ['3ufhp9disj2n', 'kaianaturals', 'Kaia Naturals', 0.1867, 22], ['hw95ysy2tdhc', 'nguyencoffeesupply', 'Nguyen Coffee Supply', 0.1844, 29], ['r28pqi4pzhaw', 'honeyglow', 'Honey Glow', 0.1507, 21],
  ['tkbktcz6j4h9', 'angelinoscoffee', "Angelino's Coffee", 0.1443, 9], ['bue87uive3i6', 'taffy', 'Taffy', 0.1437, 9], ['pnskppmahxec', 'liquidplus', 'Liquid Plus', 0.1351, 45],
  ['72ixqvh2p84z', 'joecoffee', 'Joe Coffee', 0.1306, 21], ['ix3i9xgmngdv', 'puregreen', 'Pure Green', 0.0915, 12], ['967vbfhhutq3', 'aldente', 'Al Dente', 0.0891, 12],
  ['khh6rkiaszh5', 'youngmountaintea', 'Young Mountain Tea', 0.075, 9], ['2q72q4fncgys', 'outin', 'OutIn', 0.0415, 9],
];
for (const [id, slug, brand, cost, calls] of gifts) ins.run(id, slug, brand, 'sent', 0, slug === 'taffy' ? '{"package_type":"full"}' : null, cost, calls, '2026-12-10T17:00:00Z', 0, null, '2026-12-10T17:00:00Z');
const fd = [['bey2ifbrhfbe', 'Zcoil', 0, 0.1964], ['4xdm6kry6bcn', 'Taffy', 0, 0.1727], ['bpy57dc9jx34', 'nutpods', 1, 0.0845], ['sjj89wibi4mj', 'BibBoards', 0, 0.0005]];
for (const [id, brand, test, cost] of fd) ins.run(id, 'fd' + id.slice(0, 8), brand, 'draft', test, '{"package_type":"free_design","free_design":true}', cost, 6, null, 0, null, '2026-12-15T17:00:00Z');
// D100 gifts that are not sent yet, plus an opened one and a test gift
ins.run('readygift001', 'readygift', 'Ready Gift', 'ready', 0, null, 0.1, 5, null, 0, null, '2026-12-15T17:00:00Z');
ins.run('draftgift001', 'draftgift', 'Draft Gift', 'draft', 0, '{"package_type":"popup_welcome"}', 0.05, 2, null, 0, null, '2026-12-15T17:00:00Z');
ins.run('openedgift01', 'openedgift', 'Opened Gift', 'sent', 0, null, 0.02, 1, '2026-12-11T17:00:00Z', 3, '2026-12-12T10:00:00Z', '2026-12-12T10:00:00Z');
ins.run('testgift0001', 'testgift', 'Test Gift', 'sent', 1, null, 0.5, 9, '2026-12-11T17:00:00Z', 0, null, '2026-12-11T17:00:00Z');

const env = { DB: { prepare(sql) { let args = []; const st = { bind(...a) { args = a; return st; }, async all() { return { results: db.prepare(sql).all(...args) }; } }; return st; } } };
const s = await spendStats(env);

ok(!s.brands.some(b => fd.some(f => f[0] === b.id)), 'free-design rows (gen_opts.package_type free_design) never appear');
ok(!s.brands.some(b => b.id === 'testgift0001'), 'test gifts (is_test) never appear');
ok(s.brands.length === 17, 'all 17 D100 gifts are returned, tagged by status (' + s.brands.length + ')');
const sent = s.brands.filter(b => b.status === 'sent');
ok(sent.length === 15 && gifts.every(g => sent.some(b => b.id === g[0])), 'the 14 live sent gifts plus the opened gift are Sent');
ok(s.brands.find(b => b.id === 'openedgift01').status === 'sent', 'an opened gift reads Sent, never opened');
ok(s.brands.every(b => ['sent', 'ready', 'draft'].includes(b.status)), 'every status is sent, ready or draft');
ok(s.brands.find(b => b.id === 'readygift001').status === 'ready' && s.brands.find(b => b.id === 'draftgift001').status === 'draft', 'Ready and Draft gifts keep their status for the tabs');
ok(s.brands.every(b => !('loom' in b) && !('is_test' in b)), 'no loom flag is returned for the view');
const live = gifts.reduce((a, g) => a + g[3], 0), liveCalls = gifts.reduce((a, g) => a + g[4], 0);
ok(Math.abs(s.groups.sent.total_spend - (live + 0.02)) < 1e-6 && s.groups.sent.calls === liveCalls + 1 && s.groups.sent.gift_count === 15, 'Sent totals count only Sent gifts');
ok(Math.abs(live - 2.0709) < 1e-6 && liveCalls === 242, 'the 14 live sent gifts total $2.0709 and 242 calls');
ok(s.default_status === 'sent' && s.gift_count === s.groups.sent.gift_count && s.total_spend === s.groups.sent.total_spend, 'top-level totals are the Sent totals (default view)');
ok(s.groups.ready.gift_count === 1 && s.groups.draft.gift_count === 1 && Math.abs(s.groups.draft.total_spend - 0.05) < 1e-9, 'Ready and Draft have their own totals');
ok(spendStatus({ status: 'opened' }) === 'sent' && spendStatus({ status: 'ready' }) === 'ready' && spendStatus({}) === 'draft', 'spendStatus folds opened into sent');
const taffy = s.brands.find(b => b.id === 'bue87uive3i6');
ok(taffy && taffy.cost === 0.1437 && taffy.calls === 9, 'each gift carries its own calls and cost');

const ui = fs.readFileSync('src/dashboard/app.js.txt', 'utf8');
const a = ui.indexOf('async function openStats(b){'), b = ui.indexOf("$('#spend-btn')", a);
const spend = ui.slice(a, b);
ok(a > 0 && b > a && !/pillOf\(/.test(spend) && !/Loom/.test(spend.replace(/\/\*[\s\S]*?\*\//g, '')), 'the Spend / Stats modal no longer uses pillOf, so no Loom pending / Loom embedded tag');
ok(/data-spend-tab="\$\{k\}"/.test(spend) && /\['sent','Sent'\],\['ready','Ready'\],\['draft','Draft'\]/.test(spend) && /drawSpend\(j\.default_status\|\|'sent'\)/.test(spend), 'the modal has Sent / Ready / Draft tabs and opens on Sent');
ok(/r\.status===t/.test(spend), 'the table lists only the gifts of the selected tab');
ok(/pillOf\(r\)/.test(ui.slice(0, a)), 'the gift list and gift page still use pillOf (other views unchanged)');
const idx = fs.readFileSync('src/index.js', 'utf8');
ok(/path === '\/api\/stats' && method === 'GET'\) return json\(\{ \.\.\.\(await spendStats\(env\)\)/.test(idx), '/api/stats still serves spendStats');

console.log(n + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
