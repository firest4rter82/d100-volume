#!/usr/bin/env node
// Unit tests for the Dream 100 upgrade: CSV import mapping/dedupe, Close payloads, idempotent Push to Close, Slack alert.
// No network: Close and Slack are stubbed via globalThis.fetch.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseCsv, mapColumns, leadsFromInput, cleanLead, dedupeKeys } from '../src/leads.js';
import { buildCloseLeadPayload, buildCloseOpportunityPayload, buildPushNote, pushProspectToClose, slackOpenPayload, notifySlackOpen } from '../src/integrations.js';
import { giftAccess, resolveGiftOwner } from '../src/gift-access.js';
import { ownerToken, OWNER_COOKIE, cookieHeader, makeSession } from '../src/auth.js';

let passed = 0; const failed = [];
async function t(name, fn) { try { await fn(); passed++; } catch (e) { failed.push(name + ': ' + (e && e.message || e)); } }
const env = { GIFT_DOMAIN: 'yourdomain.com', CLOSE_API_KEY: 'test_key', CLOSE_DREAM100_STATUS_ID: 'stat_d100' };
const P = { id: 'p1', slug: 'graza', brand_name: 'Graza', website_url: 'https://graza.co', first_name: 'Andrew', last_name: 'Benin', prospect_email: 'andrew@graza.co', loom_url: 'https://loom.com/share/abc', close_lead_id: null };
const LEAD = { id: 'l1', social_url: 'https://linkedin.com/in/andrew', est_revenue: '$10M', notes: 'Bold voice' };

await t('parseCsv handles quotes, commas, CRLF, BOM', () => {
  const g = parseCsv('\uFEFFBrand,Notes\r\n"Graza, Inc","He said ""hi""\nline2"\r\nTower 28,ok\r\n');
  assert.deepEqual(g, [['Brand', 'Notes'], ['Graza, Inc', 'He said "hi"\nline2'], ['Tower 28', 'ok']]);
});
await t('mapColumns smart mapping', () => {
  const m = mapColumns(['Company Name', 'Domain', 'Full Name', 'Work Email', 'LinkedIn URL', 'Annual Revenue', 'Notes', 'Random']);
  assert.deepEqual(m, { 0: 'brand_name', 1: 'website_url', 2: 'full_name', 3: 'email', 4: 'social_url', 5: 'est_revenue', 6: 'notes' });
  const m2 = mapColumns(['First Name', 'Last Name', 'Brand', 'Website', 'Email', 'Instagram']);
  assert.deepEqual(Object.values(m2), ['first_name', 'last_name', 'brand_name', 'website_url', 'email', 'social_url']);
});
await t('leadsFromInput csv + rows, splits full name, normalizes', () => {
  const { leads } = leadsFromInput({ csv: 'Company,Domain,Name,Email\nGraza,www.graza.co,Andrew Benin,ANDREW@graza.co\n,,,\n' });
  assert.equal(leads.length, 1);
  assert.equal(leads[0].first_name, 'Andrew'); assert.equal(leads[0].last_name, 'Benin');
  assert.equal(leads[0].email, 'andrew@graza.co'); assert.equal(leads[0].website_url, 'https://www.graza.co');
  const r = leadsFromInput({ rows: [{ Brand: 'Tower 28', URL: 'tower28beauty.com', 'First Name': 'Amy' }] });
  assert.equal(r.leads[0].brand_name, 'Tower 28'); assert.equal(r.leads[0].website_url, 'https://tower28beauty.com');
});
await t('cleanLead never derives a website (or brand) from the email domain (v247)', () => {
  const l = cleanLead({ email: 'amy@tower28beauty.com' });
  assert.equal(l.website_url, null); assert.equal(l.brand_name, null); assert.equal(l.email, 'amy@tower28beauty.com');
  assert.equal(cleanLead({ email: 'x@gmail.com' }).website_url, null);
  assert.equal(cleanLead({ website_url: 'aldentepasta.com', email: 'dennis@clubwhit.com' }).website_url, 'https://aldentepasta.com');
});
await t('dedupeKeys by domain (www-insensitive) and email', () => {
  assert.deepEqual(dedupeKeys(cleanLead({ website_url: 'www.graza.co', email: 'a@graza.co' })), ['d:graza.co', 'e:a@graza.co']);
  assert.deepEqual(dedupeKeys(cleanLead({ website_url: 'https://graza.co/' })), ['d:graza.co']);
});
await t('buildCloseLeadPayload', () => {
  assert.deepEqual(buildCloseLeadPayload(P, LEAD), { name: 'Graza', url: 'https://graza.co', contacts: [{ name: 'Andrew Benin', emails: [{ email: 'andrew@graza.co', type: 'office' }], urls: [{ url: 'https://linkedin.com/in/andrew', type: 'url' }] }] });
  assert.equal(buildCloseLeadPayload({ brand_name: 'X' }).contacts, undefined);
});
await t('buildCloseOpportunityPayload uses Dream 100 stage', () => {
  const o = buildCloseOpportunityPayload(env, P, 'lead_1');
  assert.equal(o.status_id, 'stat_d100'); assert.equal(o.lead_id, 'lead_1'); assert.match(o.note, /graza\.yourdomain\.com/);
});
await t('buildPushNote includes gift, loom, csv info', () => {
  const n = buildPushNote(env, P, LEAD);
  for (const s of ['https://graza.yourdomain.com/', 'Loom: https://loom.com/share/abc', 'Est. revenue: $10M', 'Notes: Bold voice', 'Social: https://linkedin.com/in/andrew']) assert.ok(n.includes(s), s);
});

function stubClose(state) {
  const calls = [];
  globalThis.fetch = async (url, opts = {}) => {
    const u = new URL(url); const m = opts.method || 'GET'; calls.push(m + ' ' + u.pathname + u.search);
    const ok = (d) => new Response(JSON.stringify(d), { status: 200 });
    if (u.pathname === '/api/v1/lead/' && m === 'GET') return ok({ data: state.leads.filter(l => u.searchParams.get('query').includes(l.match)).map(l => ({ id: l.id, name: l.name, url: l.url })) });
    if (u.pathname === '/api/v1/lead/' && m === 'POST') { const b = JSON.parse(opts.body); const id = 'lead_new'; state.leads.push({ id, name: b.name, url: b.url, match: 'andrew@graza.co' }); state.createdLead = b; return ok({ id }); }
    if (u.pathname.startsWith('/api/v1/lead/lead_') && m === 'GET') return state.leads.find(l => u.pathname.includes(l.id)) ? ok({ id: u.pathname.split('/')[4] }) : new Response('{}', { status: 404 });
    if (u.pathname === '/api/v1/opportunity/' && m === 'GET') return ok({ data: state.opps.filter(o => o.lead_id === u.searchParams.get('lead_id')) });
    if (u.pathname === '/api/v1/opportunity/' && m === 'POST') { const b = JSON.parse(opts.body); const o = { id: 'oppo_' + state.opps.length, ...b }; state.opps.push(o); return ok(o); }
    if (u.pathname === '/api/v1/activity/note/' && m === 'POST') { state.notes.push(JSON.parse(opts.body)); return ok({ id: 'acti_1' }); }
    return new Response('{}', { status: 404 });
  };
  return calls;
}
await t('pushProspectToClose creates lead + opportunity + note, then is idempotent', async () => {
  const st = { leads: [], opps: [], notes: [] }; stubClose(st);
  const a = await pushProspectToClose(env, { ...P }, LEAD);
  assert.equal(a.created_lead, true); assert.equal(a.created_opportunity, true); assert.equal(a.close_lead_id, 'lead_new');
  assert.equal(a.close_url, 'https://app.close.com/lead/lead_new/');
  assert.equal(st.opps.length, 1); assert.equal(st.opps[0].status_id, 'stat_d100'); assert.equal(st.notes.length, 1);
  const b = await pushProspectToClose(env, { ...P, close_lead_id: 'lead_new' }, LEAD);
  assert.equal(b.created_lead, false); assert.equal(b.created_opportunity, false); assert.equal(st.opps.length, 1); assert.equal(st.notes.length, 1);
});
await t('pushProspectToClose reuses an existing Close lead found by domain', async () => {
  const st = { leads: [{ id: 'lead_old', name: 'Graza', url: 'https://www.graza.co', match: 'graza.co' }], opps: [], notes: [] }; stubClose(st);
  const r = await pushProspectToClose(env, { ...P, prospect_email: 'new@other.com' }, null);
  assert.equal(r.close_lead_id, 'lead_old'); assert.equal(r.created_lead, false); assert.equal(r.created_opportunity, true);
});
await t('pushProspectToClose errors clearly without CLOSE_API_KEY', async () => {
  await assert.rejects(pushProspectToClose({ GIFT_DOMAIN: 'x' }, P), /CLOSE_API_KEY/);
});
await t('pushProspectToClose skips opportunity if stage id unset', async () => {
  const st = { leads: [], opps: [], notes: [] }; stubClose(st);
  const r = await pushProspectToClose({ ...env, CLOSE_DREAM100_STATUS_ID: '' }, { ...P }, null);
  assert.equal(r.created_opportunity, false); assert.ok(r.opportunity_skipped); assert.equal(st.opps.length, 0);
});
await t('slackOpenPayload layout (first open)', () => {
  const b = slackOpenPayload({ ...P, close_lead_id: 'lead_x' }, { first: true, visitCount: 1, city: 'Brooklyn', country: 'US', giftUrl: 'https://graza.yourdomain.com/', at: '2026-11-27T22:00:00Z' });
  assert.equal(b.blocks[0].text.text, '🎁 Dream 100 Alert — Graza opened their gift');
  const f = b.blocks[1].fields.map(x => x.text).join('\n');
  assert.ok(f.includes('*Prospect:*\nAndrew Benin\nandrew@graza.co')); assert.ok(f.includes('<https://graza.co|graza.co>'));
  assert.equal(b.blocks[2].text.text, '*Activity:* Opened Nov 27, 5:00 PM ET · 1 visit · Brooklyn, US');
  assert.deepEqual(b.blocks[3].elements.map(e => [e.text.text, e.url]), [['Open Gift Page', 'https://graza.yourdomain.com/'], ['Open in Close', 'https://app.close.com/lead/lead_x/'], ['Visit Website', 'https://graza.co']]);
});
await t('slackOpenPayload repeat visit, no Close link', () => {
  const b = slackOpenPayload({ ...P }, { first: false, visitCount: 3, giftUrl: 'https://graza.yourdomain.com/' });
  assert.equal(b.blocks[0].text.text, '👀 Dream 100 Alert — Graza came back');
  assert.match(b.blocks[2].text.text, /3 visits$/);
  assert.deepEqual(b.blocks[3].elements.map(e => e.text.text), ['Open Gift Page', 'Visit Website']);
});
await t('notifySlackOpen posts the payload', async () => {
  let sent; globalThis.fetch = async (u, o) => { sent = { u, body: JSON.parse(o.body) }; return new Response('ok'); };
  const r = await notifySlackOpen({ SLACK_WEBHOOK_URL: 'https://hooks.slack.test/x' }, P, { first: true, giftUrl: 'g', verdict: 'human' });
  assert.equal(r.ok, true); assert.equal(sent.u, 'https://hooks.slack.test/x'); assert.match(sent.body.text, /Dream 100 Alert/);
  assert.deepEqual(await notifySlackOpen({ SLACK_WEBHOOK_URL: 'x' }, P, { first: true }), { skipped: 'not_human' });
  assert.deepEqual(await notifySlackOpen({}, P, { verdict: 'human' }), { skipped: true });
});


await t('gift intro does not append “That’s the offer for…”', () => {
  const src = fs.readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
  assert.equal(src.includes("That's the offer for"), false);
  assert.match(src, /about_offer_h:[\s\S]*sentenceCaseOffer\(fill\('\{service_offer\}\.'/);
});
await t('dashboard has a clear Move back to Draft action', () => {
  const ui = fs.readFileSync(new URL('../src/dashboard/app.js.txt', import.meta.url), 'utf8');
  const api = fs.readFileSync(new URL('../src/index.js', import.meta.url), 'utf8');
  assert.match(ui, /Move back to Draft/);
  assert.equal(ui.includes('Take the page down'), false);
  assert.match(ui, /data-act="unpublish"/);
  assert.match(api, /action === '\/unpublish'/);
  assert.match(api, /status: 'draft'/);
  assert.match(api, /published_at=NULL/);
});


await t('giftAccess: public visitors get 404 on Draft, even if a KV copy remains', () => {
  assert.equal(giftAccess({ prospect: { status: 'draft', slug: 'graza' }, hasKvPage: false, isOwner: false }), 'not_found');
  assert.equal(giftAccess({ prospect: { status: 'draft', slug: 'graza' }, hasKvPage: true, isOwner: false }), 'not_found');
  assert.equal(giftAccess({ prospect: null, hasKvPage: false, isOwner: false }), 'not_found');
});
await t('giftAccess: valid owner preview renders a Draft gift (no 404)', () => {
  assert.equal(giftAccess({ prospect: { status: 'draft', slug: 'graza' }, hasKvPage: false, isOwner: true }), 'preview');
  assert.equal(giftAccess({ prospect: { status: 'ready', slug: 'graza' }, hasKvPage: true, isOwner: true }), 'preview');
});
await t('giftAccess: published pages stay public without an owner token', () => {
  assert.equal(giftAccess({ prospect: { status: 'ready', slug: 'graza' }, hasKvPage: true, isOwner: false }), 'public');
  assert.equal(giftAccess({ prospect: { status: 'sent', slug: 'graza' }, hasKvPage: true, isOwner: false }), 'public');
  assert.equal(giftAccess({ prospect: { status: 'ready', slug: 'graza' }, hasKvPage: false, isOwner: false }), 'not_found');
});
await t('resolveGiftOwner accepts a valid ?preview= token, session, or owner cookie', async () => {
  const env = { SESSION_SECRET: 'test-session-secret' };
  const token = await ownerToken(env);
  const none = await resolveGiftOwner(env, new Request('https://graza.example/'), null);
  assert.equal(none.validPreview, false); assert.equal(none.isOwner, false);
  const bad = await resolveGiftOwner(env, new Request('https://graza.example/?preview=nope'), 'nope');
  assert.equal(bad.validPreview, false); assert.equal(bad.isOwner, false);
  const pv = await resolveGiftOwner(env, new Request('https://graza.example/?preview=' + token), token);
  assert.equal(pv.validPreview, true); assert.equal(pv.isOwner, true);
  const cookieReq = new Request('https://graza.example/', { headers: { cookie: OWNER_COOKIE + '=' + token } });
  const ck = await resolveGiftOwner(env, cookieReq, null);
  assert.equal(ck.validPreview, false); assert.equal(ck.isOwner, true);
  const session = await makeSession(env);
  const host = 'app.yourdomain.com';
  const sessionReq = new Request('https://' + host + '/', { headers: { cookie: cookieHeader(env, session, 3600, host).split(';')[0] } });
  const authed = await resolveGiftOwner(env, sessionReq, null);
  assert.equal(authed.isOwner, true);
});
await t('preview mode is never counted (renderPage tracking is off; worker always re-renders Draft previews)', () => {
  const render = fs.readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
  const api = fs.readFileSync(new URL('../src/index.js', import.meta.url), 'utf8');
  assert.match(render, /track_url:\s*preview\s*\?\s*''\s*:\s*'\/api\/track'/);
  assert.match(api, /renderPage\(p,\s*\{\s*preview:\s*true\s*\}\)/);
  assert.match(api, /kind === 'preview'/);
  assert.match(api, /getBySlug\(env, slug\)/);
});
await t('Dream 100 table has no Close column; Push to Close stays on the gift editor', () => {
  const ui = fs.readFileSync(new URL('../src/dashboard/app.js.txt', import.meta.url), 'utf8');
  assert.equal(/<th>Close<\/th>/.test(ui), false);
  assert.equal(/function closeCell/.test(ui), false);
  assert.match(ui, /data-act="push-close"/);
  assert.match(ui, /Open in Close/);
  assert.match(ui, /Copied!/);
  assert.match(ui, /function fallbackCopy/);
  assert.match(ui, /function copyText/);
});

// ---------- Generate pipeline: brief-driven calendar + step status ----------
const { planCalendar, briefAngles, validPlan, relevantMoments, allMoments, easterSunday, calendarPrompt, preferredWeekdays, SENDS_PER_MONTH } = await import('../src/calendar.js');
const { taskList, newJob, jobSummary, STAGES } = await import('../src/gen-state.js');
const { barPill } = await import('../src/util.js');
const CURIE_BRIEF = "Sarah is the founder. She is a marathon runner and athlete who created healthy deodorants that are good for your body. Customers are mainly younger women. They focus on being active. Focus on athleticism, people that move, healthy ingredients. For December frame it around the new year, being athletic, in shape, running. Perfect time for gifts for Christmas, a new year, preparing yourself for the new year.";
await t('briefAngles reads the brief in order (athlete, ingredients, new year, gifting)', () => {
  const keys = briefAngles(CURIE_BRIEF).map(a => a.key);
  for (const k of ['active', 'ingredients', 'newyear', 'gifting']) assert.ok(keys.includes(k), k);
});
await t('Curie calendar is brief-driven: 15 sends, new year + gifting + athlete themes, no unrelated holidays', () => {
  const r = planCalendar({ year: 2026, month: 12, brief: CURIE_BRIEF, brand: 'Curie', products: ['Custom Deodorant Set', 'Grapefruit Deodorant'] });
  assert.equal(r.campaigns.length, 15);
  const all = r.campaigns.map(c => c.theme + ' ' + c.angle).join(' | ');
  assert.match(all, /new year/i); assert.match(all, /gift/i); assert.match(all, /athlete|long run|sweat|training|gym/i);
  assert.doesNotMatch(all, /hanukkah|giving tuesday|singles/i);
  assert.ok(r.campaigns.filter(c => c.source === 'brief').length >= 6, 'brief angles drive most sends');
  const dates = r.campaigns.map(c => c.date); assert.equal(new Set(dates).size, 15); assert.deepEqual([...dates].sort(), dates);
  assert.ok(dates.every(d => d.startsWith('2026-12')));
  for (const d of ['2026-12-24', '2026-12-25', '2026-12-31']) assert.ok(dates.includes(d), d);
  for (let i = 1; i < r.campaigns.length; i++) assert.notEqual(r.campaigns[i].layout, r.campaigns[i - 1].layout);
  assert.ok(r.campaigns.some(c => c.date === '2026-12-31' && /new year/i.test(c.theme)), "New Year's Eve fits the new-year brief");
  assert.ok(r.campaigns.some(c => c.date === '2026-12-25' && /christmas day/i.test(c.theme)), 'Christmas Day is a send day');
});
await t('holidays only when relevant: Hanukkah appears when the brief asks for it, Giving Tuesday when giving back', () => {
  assert.ok(relevantMoments(2026, 12, 'Hanukkah gifting for our Jewish customers', briefAngles('gift')).some(m => /hanukkah/i.test(m.theme)));
  assert.ok(relevantMoments(2026, 12, 'we donate 1% and give back', []).some(m => m.date === '2026-12-01' && /giving tuesday/i.test(m.theme)));
  assert.ok(!relevantMoments(2026, 12, 'skincare for sensitive skin', []).some(m => /hanukkah|giving tuesday/i.test(m.theme)));
});
await t('no brief still gives 15 sends; major retail holidays may appear, niche ones do not', () => {
  const r = planCalendar({ year: 2027, month: 3, brief: '', brand: 'X', products: ['Oil'] });
  assert.equal(r.campaigns.length, SENDS_PER_MONTH);
  const themes = r.campaigns.map(c => c.theme).join(' ');
  assert.doesNotMatch(themes, /st\. patrick|women's history|international women's day/i);
  assert.match(themes, /easter/i); // Easter 2027 is a major retail holiday (Sun 28 Mar)
});
await t('validPlan keeps a clean AI plan and rejects junk', () => {
  const seed = planCalendar({ year: 2026, month: 12, brief: CURIE_BRIEF, brand: 'Curie', products: ['A'] }).campaigns;
  assert.equal(validPlan({ campaigns: [{ date: 'nope' }] }, '2026-12', seed), null);
  const ai = seed.map(c => ({ ...c, theme: 'AI ' + c.theme }));
  const v = validPlan({ campaigns: ai }, '2026-12', seed);
  assert.equal(v.length, 15); assert.ok(v.every(c => c.theme.startsWith('AI ')));
  assert.equal(validPlan({ campaigns: ai.map(c => ({ ...c, date: '2027-01-0' + 1 })) }, '2026-12', seed), null);
});
await t('Easter is computed correctly, including 2027 (28 March)', () => {
  const iso = (d) => d.toISOString().slice(0, 10);
  assert.equal(iso(easterSunday(2024)), '2024-03-31');
  assert.equal(iso(easterSunday(2026)), '2026-04-05');
  assert.equal(iso(easterSunday(2027)), '2027-03-28');
  assert.ok(allMoments(2027, 3).some(m => m.date === '2027-03-28' && /easter/i.test(m.theme)));
  assert.ok(relevantMoments(2027, 3, '', []).some(m => m.date === '2027-03-28' && /easter/i.test(m.theme)));
  assert.ok(allMoments(2026, 4).some(m => m.date === '2026-04-05' && /easter/i.test(m.theme)));
});
await t('every month has dated moments, with real year-specific dates', () => {
  for (const year of [2026, 2027]) {
    for (let month = 1; month <= 12; month++) {
      const rows = allMoments(year, month);
      assert.ok(rows.length >= 1, year + '-' + month);
      assert.ok(rows.every(m => m.date.startsWith(year + '-' + String(month).padStart(2, '0'))));
    }
  }
});
await t('planCalendar never doubles a date; Dec 24/25/31 can all be used', () => {
  for (const [year, month, brief] of [[2026, 12, CURIE_BRIEF], [2027, 1, ''], [2027, 5, 'gifts for mom'], [2026, 11, 'black friday sale']]) {
    const r = planCalendar({ year, month, brief, brand: 'X', products: ['Oil'] });
    const dates = r.campaigns.map(c => c.date);
    assert.equal(dates.length, SENDS_PER_MONTH);
    assert.equal(new Set(dates).size, dates.length, 'no duplicate dates in ' + year + '-' + month);
  }
});
await t('non-moment dates are weekday-aware and shift month to month', () => {
  const dow = (d) => new Date(d + 'T00:00:00Z').getUTCDay();
  const jan = planCalendar({ year: 2027, month: 1, brief: '', brand: 'X', products: ['Oil'] });
  const feb = planCalendar({ year: 2027, month: 2, brief: '', brand: 'X', products: ['Oil'] });
  const days = (r) => r.campaigns.map(c => c.date.slice(8));
  assert.notDeepEqual(days(jan), days(feb));
  const general = jan.campaigns.filter(c => c.source !== 'moment');
  assert.ok(general.filter(c => [0, 2, 4].includes(dow(c.date))).length >= Math.ceil(general.length * 0.7), 'general DTC prefers Sun/Tue/Thu');
  assert.deepEqual(preferredWeekdays('Recipes and hosting for dinner parties', briefAngles('hosting dinner')), [0, 5, 6]);
  const food = planCalendar({ year: 2027, month: 1, brief: 'Recipes and hosting for dinner parties', brand: 'Graza', products: ['Sizzle'] });
  const foodNon = food.campaigns.filter(c => c.source !== 'moment');
  assert.ok(foodNon.filter(c => [0, 5, 6].includes(dow(c.date))).length >= Math.ceil(foodNon.length * 0.7), 'food/hosting prefers weekends');
});
await t('niche holidays still need a fit; major retail ones do not', () => {
  assert.ok(!relevantMoments(2027, 3, '', []).some(m => /st\.\s*patrick|women/i.test(m.theme)));
  assert.ok(relevantMoments(2027, 3, 'Irish whiskey and pub food', []).some(m => /st\.\s*patrick/i.test(m.theme)));
  assert.ok(!relevantMoments(2027, 6, '', []).some(m => /juneteenth/i.test(m.theme)));
  assert.ok(relevantMoments(2027, 6, 'A Juneteenth collection from our Black-owned brand', []).some(m => /juneteenth/i.test(m.theme)));
  const prompt = calendarPrompt({ month: '2026-12', seed: planCalendar({ year: 2026, month: 12, brief: CURIE_BRIEF, brand: 'Curie', products: ['A'] }).campaigns, angles: ['Gifting'], audience: 'women', moments: ['Christmas Day'], pack: {} });
  assert.match(prompt, /nothing is off limits/i);
  assert.match(prompt, /one send per date/i);
  assert.match(prompt, /holidays and seasonal moments are fair game when they truly matter to this ICP/i);
  assert.match(prompt, /BRAND BRIEF/);
});
await t('Generate job: six stages in SOP order, every slot covered', () => {
  assert.deepEqual(STAGES.map(s => s.key), ['scrape', 'note', 'popup', 'welcome', 'calendar', 'campaigns']);
  const tasks = taskList(15);
  const slots = tasks.flatMap(x => x.slots || []);
  assert.equal(slots.filter(s => s.startsWith('popup-')).length, 4);
  assert.equal(slots.filter(s => s.startsWith('welcome-')).length, 8);
  assert.equal(slots.filter(s => s.startsWith('campaign-')).length, 15);
  const order = tasks.map(x => x.stage); assert.deepEqual([...new Set(order)], STAGES.map(s => s.key));
  assert.ok(tasks.every(x => x.status === 'pending'));
});
await t('jobSummary reports per-stage status, counts and errors', () => {
  const job = newJob();
  for (const x of job.tasks) if (x.stage === 'scrape' || x.stage === 'note' || x.stage === 'popup') x.status = 'done';
  job.tasks.find(x => x.key === 'welcome_copy').status = 'done';
  const w = job.tasks.find(x => x.key === 'welcome_render_1'); w.status = 'error'; w.error = 'Browser busy';
  job.status = 'error';
  const p = { samples: { popup: ['a', 'b', 'c', 'd'], welcome: [] }, designs: {}, campaigns: Array.from({ length: 15 }, () => ({})) };
  const s = jobSummary(job, p);
  const by = Object.fromEntries(s.stages.map(x => [x.key, x]));
  assert.equal(by.popup.status, 'done'); assert.equal(by.popup.rendered, 4);
  assert.equal(by.welcome.status, 'error'); assert.equal(by.welcome.error, 'Browser busy');
  assert.equal(by.campaigns.status, 'pending'); assert.equal(s.status, 'error');
});
await t('Create does not auto-generate; Generate is an explicit button with retry', () => {
  const ui = fs.readFileSync(new URL('../src/dashboard/app.js.txt', import.meta.url), 'utf8');
  const api = fs.readFileSync(new URL('../src/index.js', import.meta.url), 'utf8');
  assert.equal(/\?scrape=1'/.test(ui), false);
  assert.match(ui, /data-act="gen-start"/); assert.match(ui, /data-act="gen-retry"/); assert.match(ui, /\/gen-step/);
  assert.match(api, /'\/gen-start'/); assert.match(api, /'\/gen-step'/); assert.match(api, /async scheduled\(/);
  assert.equal(/campaignsFor\(/.test(api), false, 'no fixed holiday preset on create');
});
await t('mobile call bar: short pill, centred button', () => {
  assert.equal(barPill('completely for free', 'I will run your email marketing for free for the next 30 days'), 'Free for 30 days');
  assert.equal(barPill('done for you', ''), 'Done for you');
  const css = fs.readFileSync(new URL('../templates/page.css', import.meta.url), 'utf8');
  const njk = fs.readFileSync(new URL('../templates/page.njk', import.meta.url), 'utf8');
  assert.match(njk, /class="bar-pill">\{\{ bar_pill \}\}<\/span>/);
  assert.match(njk, /run all of this for \{\{ bn \}\}\?<\/span>/);
  assert.match(css, /\.bar \.btn\{[^}]*justify-content:center[^}]*text-align:center[^}]*white-space:nowrap/);
});

await t('pop-up step 1 question never overflows: long questions shrink or wrap', () => {
  const src = fs.readFileSync(new URL('../src/popup-v2.js', import.meta.url), 'utf8');
  assert.match(src, /function qFit\(q\)/); assert.match(src, /<p class="q"\$\{qFit\(c\.question\)\}>/);
});

await t('theme testimonial cards become verbatim reviews (sites without a review app)', async () => {
  const { reviewsFromCards } = await import('../src/scrape.js');
  const card = (q, n) => `<div class="review-card"><div class="review-card-cover"><div class="review-image"><img src="//x.com/a.webp?v=1"></div><div class="review-content"><div class="stars-icons"><svg><path d="M1"/></svg><svg></svg><svg></svg><svg></svg><svg></svg></div><div class="review-text"><p>“${q}”</p></div><div class="review-name">- ${n} </div><a class="review-btn btn">SHOP NOW</a></div></div></div>`;
  const html = card('After years of trying to find a deodorant that actually works, this is the only one that does.', 'KAYJAY') + card('As a busy mom with sensitive skin, it does not burn and it is effective all day long.', 'Shay');
  const r = reviewsFromCards(html);
  assert.equal(r.length, 2); assert.equal(r[0].name, 'Kayjay'); assert.equal(r[0].rating, 5);
  assert.match(r[0].quote, /^After years/); assert.equal(/[“”]/.test(r[0].quote), false);
  assert.equal(reviewsFromCards('<div class="review-card"><div class="review-text">Shop now and add to cart today for the best price</div></div>').length, 0);
});
await t('non-food brands never get kitchen copy; Real Photos only when photos exist', async () => {
  const w = await import('../src/welcome-v5.js');
  const curie = { name: 'Curie', description: 'Best natural deodorant for people who move', products: [{ title: 'Clean Deodorant Stick', type: 'Deodorant', image: 'x.jpg' }] };
  const graza = { name: 'Graza', description: 'Squeezable olive oil', products: [{ title: 'Drizzle', type: 'Olive Oil', image: 'x.jpg' }] };
  assert.equal(w.isFoodBrand(curie), false); assert.equal(w.isFoodBrand(graza), true);
  for (const v of Object.values(w.vocab(curie))) assert.equal(/kitchen|cook|bottle|table|sizzle|drizzle/i.test(v), false, v);
  assert.equal(w.reviewBridgeTitle({ ...curie, reviews: [] }), 'Why People Switch');
  assert.equal(w.reviewBridgeTitle({ ...curie, reviews: [{ quote: 'Works through a whole marathon, no smell at all.', rating: 5 }] }), 'Real Reviews, Real Words');
  const camp = fs.readFileSync(new URL('../src/campaigns-v2.js', import.meta.url), 'utf8');
  assert.equal(/'What To Cook With Instead'|'The Bottles For This'|'From Real Kitchens'|'For The Table'/.test(camp), false);
});
await t('hero pool skips gallery graphics with baked-in text', async () => {
  const w = await import('../src/welcome-v5.js');
  assert.equal(w.BAKED_TEXT.test('Curie-PDP-Deisgns-SunDrenched.jpg'), true);
  assert.equal(w.BAKED_TEXT.test('Curie_CoconutNectar_DeodorantStick.jpg'), false);
  const pool = w.uniqueLifestyle({ products: [{ title: 'Mist', image: 'https://c/a.jpg', images: ['https://c/a.jpg', 'https://c/Curie-PDP-Deisgns-MorningBloom.jpg', 'https://c/life.jpg'] }] });
  assert.equal(pool.some(u => /MorningBloom/.test(u)), false); assert.ok(pool.includes('https://c/life.jpg'));
});
await t('copy prompts put the brief, labeled fields and Prospect List notes first', () => {
  const g = fs.readFileSync(new URL('../src/generate.js', import.meta.url), 'utf8');
  assert.match(g, /export function briefPriority\(ctx\)/);
  assert.equal((g.match(/\$\{briefPriority\(ctx\)\}/g) || []).length, 2, 'welcome/pop-up and campaign prompts');
  for (const k of ['ICP', 'FOUNDER', 'BRAND RESEARCH', 'personal_notes']) assert.ok(g.includes(k), k);
});
await t('cron only continues jobs the user started', () => {
  const pl = fs.readFileSync(new URL('../src/pipeline.js', import.meta.url), 'utf8');
  assert.match(pl, /json_extract\(gen_job,'\$\.status'\)='running'/);
  assert.match(pl, /cur\.id !== job\.id/, 'a restarted job is never overwritten by an in-flight step');
  assert.ok(pl.includes('cur.id !== job.id'), 'a restarted job is never overwritten by an in-flight step');
  const leads = fs.readFileSync(new URL('../src/leads.js', import.meta.url), 'utf8');
  assert.equal(/scrapeBrand|startJob|generateCopy|renderSamples/.test(leads), false, 'CSV import never generates');
});
await t('pop-up corner products are trimmed studio shots, sized by shape', () => {
  const src = fs.readFileSync(new URL('../src/popup-v2.js', import.meta.url), 'utf8');
  assert.match(src, /gradient-aware flood/); assert.match(src, /trim the transparent padding/);
});

await t('re-scrape never wipes products/reviews; store 403 falls back to the browser tab', () => {
  const pl = fs.readFileSync(new URL('../src/pipeline.js', import.meta.url), 'utf8');
  const sc = fs.readFileSync(new URL('../src/scrape.js', import.meta.url), 'utf8');
  assert.match(pl, /for \(const k of \['products', 'reviews', 'faqs', 'nav'\]\)/);
  // rule 6 (QA loop): zero products now stops generation instead of faking an og:image product
  assert.match(pl, /runDataQa/); assert.equal(/source: 'og'/.test(sc), false);
  assert.match(sc, /d\._page\.evaluate\(async \(u\) =>[^\n]*credentials: 'omit'/); /* store 403 -> same-origin browser fetch (now used for every catalogue/collection page) */ assert.match(sc, /d\._src = await d\._page\.content\(\)/);
});


await t('pop-up live cutouts size to the Graza height target and skip presets', () => {
  const src = fs.readFileSync(new URL('../src/popup-v2.js', import.meta.url), 'utf8');
  assert.match(src, /TARGET_H=0\.30/);
  assert.match(src, /isPackProduct/);
  assert.match(src, /data-preset/);
  assert.match(src, /__popupQa/);
  assert.match(src, /sizeToGraza/);
});

await t('qa-gate flags small corners, reused heroes, and ungrounded copy', async () => {
  const q = await import('../src/qa-gate.js');
  assert.equal(q.POPUP_CORNER.targetHeightPct, 30);
  assert.equal(q.POPUP_CORNER.targetWidthPct, 18);
  const small = q.qaPopupMetrics({ tl: { w_pct: 0.10, h_pct: 0.16 }, br: { w_pct: 0.18, h_pct: 0.30 } });
  assert.equal(small.find(c => c.id === 'popup-corner-tl').pass, false);
  assert.equal(small.find(c => c.id === 'popup-corner-br').pass, true);
  const html = '<div class="logo-type">X</div><div class="hero-offer"><span class="code-pill">C</span><a class="cta">Shop</a></div><img class="photo-hero-img" src="https://x/hero.jpg"><p>Runners and a New Year reset for athletes who gift.</p>';
  const used = ['https://x/hero.jpg'];
  const checks = q.qaEmailHtml(html, { kind: 'campaign', index: 1, camp: { layout: 'urgency', promo: true, theme: 'Last Ship Date' }, brief: 'Focus on gifting, New Year, athletes and runners', usedHeroes: used });
  assert.ok(checks.some(c => c.id.includes('repeat-hero') && c.pass === false));
  const g = q.qaCopyGrounding('A sweaty runner and other athletes getting ready for a New Year reset and gifting.', 'gifting New Year resolutions athletes runners', { icp: 'women 18-30 who run' });
  assert.equal(g.pass, true);
  const miss = q.qaCopyGrounding('Unlock your routine today and elevate your self-care essentials.', 'gifting New Year athletes runners', { icp: 'women who run' });
  assert.equal(miss.pass, false);
});


await t('review and product fallbacks are documented and wired', () => {
  const sc = fs.readFileSync(new URL('../src/scrape.js', import.meta.url), 'utf8');
  assert.match(sc, /reviewsFromApps/);
  assert.match(sc, /pressQuotesFromHtml/);
  assert.match(sc, /fallbacks\.reviews/);
  assert.match(sc, /fallbacks\.products = 'none'/);
  const md = fs.readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.match(md, /Quality gate and edge cases/);
  assert.match(md, /Reviews are never invented/);
});


console.log(JSON.stringify({ suite: 'dream100', passed, failed: failed.length, failures: failed }, null, 2));
if (failed.length) { console.error(`\nDREAM 100 TESTS FAIL: ${failed.length}`); process.exit(1); }
console.log(`\nDREAM 100 TESTS PASS: ${passed}`);
