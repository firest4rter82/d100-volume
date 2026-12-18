// t434u: the dashboard no longer shows the Prospect List or a prospect-queue picker; New gift is a manual form, and the
// gift status tabs (All / Draft / Ready / Sent / Opened) stay.
import fs from 'node:fs';
let n = 0, failed = 0;
const ok = (c, m) => { n++; if (!c) { failed++; console.error('FAIL', m); } else console.log('ok - ' + m); };
const html = fs.readFileSync('src/dashboard/app.html', 'utf8');
const js = fs.readFileSync('src/dashboard/app.js.txt', 'utf8');
ok(!/Prospect List/.test(html) && !/#\/leads/.test(html) && !/lead-count/.test(html), 'no Prospect List tab in the dashboard header');
ok(!/Prospect List/.test(js) && !/renderLeads|drawLeads|openLeadModal|openCsvModal|refreshLeadCount|setLeadCount/.test(js), 'no Prospect List view, CSV import or lead modals in the dashboard JS');
ok(!/\/api\/leads/.test(js), 'dashboard JS no longer calls the leads API');
ok(!/Pick from the prospect queue|(?<![a-z_])n-lead|(?<![a-z_])lead_id|prospect queue/i.test(js), 'New gift has no prospect-queue picker, search or lead_id field');
const fn = js.slice(js.indexOf('function renderNew('), js.indexOf('/* ---------------- editor ---------------- */'));
for (const f of ['first_name', 'last_name', 'brand_name', 'website_url', 'discount_type', 'discount_value', 'discount_code', 'calendar_month']) ok(new RegExp(`name="${f}"`).test(fn), `manual New gift form keeps ${f}`);
ok(/api\('\/api\/prospects',\{method:'POST',body:d\}\)/.test(fn), 'New gift still posts the typed details to create the gift');
ok(/\$\('#nf'\)\.onsubmit/.test(fn) && /\$\('#n-type'\)\.onchange=syncNewOffer/.test(fn), 'New gift submit and offer-type handlers still wired');
ok(/\['all','All'\],\['draft','Draft'\],\['ready','Ready'\],\['sent','Sent'\],\['opened','Opened'\]/.test(js), 'status tabs All / Draft / Ready / Sent / Opened kept');
ok(/href="#\/new"/.test(html), 'New gift button kept');
ok(/if\(h==='#\/leads'\)\{location\.hash='#\/';return\}/.test(js), 'old #/leads links land on the gift list instead of erroring');
ok(!/leads:\[\]|lq:''|lf:'queued'/.test(js), 'lead state removed');
const css = fs.readFileSync('src/dashboard/app.css', 'utf8');
ok(!/\$\('\[data-nav=list\]'\)\.setAttribute/.test(js) && /const listNav=\$\('\[data-nav=list\]'\);if\(listNav\)/.test(js), 'list route never dereferences the removed section-tab nav (no null JS error)');
ok(!/main-tabs|table\.leads|f\.pick|lead-acts|lead-count/.test(css), 'dead Prospect List / queue-picker CSS removed');
const tmp = '/tmp/t434-app-check.js'; fs.writeFileSync(tmp, js);
const { execFileSync } = await import('node:child_process');
let parses = true; try { execFileSync(process.execPath, ['--check', tmp]); } catch (e) { parses = false; }
ok(parses, 'dashboard JS parses (no syntax errors after removal)');
if (failed) { console.error(`t434 dashboard FAILED ${failed}/${n}`); process.exit(1); }
console.log(`t434 dashboard ok (${n} checks)`);
