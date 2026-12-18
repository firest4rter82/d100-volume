// t57 fd1: free-design reply page (the owner t517u-t522u). Pure checks: website-from-email, keys, status, package wiring, the page.
import fs from 'node:fs';
import { resolveWebsite, brandFromHost, isFreeMailDomain, hashKey, newApiKey, statusOf, FUNNEL, funnelData, noteText, FD_OFFER, FREE_DESIGN_LOOM_URL, cleanFirstName } from '../src/free-design/core.js';
import { renderFreeDesign } from '../src/free-design/page.js';
import { renderPage } from '../src/render.js';
import { taskList } from '../src/gen-state.js';
import { PACKAGE_TYPES, normalizePackageType, packageTypeOf } from '../src/package-type.js';
import { kitNeeds } from '../src/design/library/image-kit.js';
import { scopeOfPackage } from '../src/design/library/art-director.js';
import { ROI_HEADER, ROI_RESULT_LABEL } from '../src/roi.js';
let failed = 0;
const ok = (c, m) => { if (c) console.log('ok  ', m); else { failed++; console.error('FAIL', m); } };
const src = (f) => fs.readFileSync(f, 'utf8');

// 1. website: given > email domain; free mail is skipped with a reason
ok(resolveWebsite({ email: 'a@b.com', website: 'taffy.com' }).website === 'https://taffy.com', 'a given website wins and is normalised');
const fe = resolveWebsite({ email: 'test@taffy.com' });
ok(fe.website === 'https://taffy.com' && fe.source === 'email', 'no website: taken from the email domain');
for (const d of ['gmail.com', 'outlook.com', 'yahoo.com', 'icloud.com', 'hotmail.com', 'aol.com', 'proton.me', 'protonmail.com']) ok(resolveWebsite({ email: 'x@' + d }).error === 'free_mail', 'free mail skipped: ' + d);
ok(isFreeMailDomain('yahoo.co.jp') && !isFreeMailDomain('taffy.com'), 'free-mail regional variants caught, brand domains not');
ok(resolveWebsite({ email: 'nope' }).error === 'bad_email', 'bad email with no website fails with a reason');
ok(brandFromHost('taffy.com') === 'Taffy' && brandFromHost('the-good-co.co.uk') === 'The Good Co', 'brand name from the domain');
ok(/never derive|D100 never derives/i.test(src('src/free-design/core.js')), 'feature-only fallback is documented');
ok(!/emailDomain|resolveWebsite/.test(src('src/leads.js')) && !/free-design/.test(src('src/pipeline.js')), 'D100 lead / pipeline code does not use the email-domain fallback');

// 2. keys are random, stored only as a SHA-256
{
  const k = newApiKey();
  ok(/^lm_[0-9a-f]{48}$/.test(k) && k !== newApiKey(), 'API key format, random');
  const h = await hashKey(k);
  ok(/^[0-9a-f]{64}$/.test(h) && h === await hashKey(k) && !h.includes(k.slice(4)), 'hash is stable SHA-256 hex');
  const a = src('src/free-design/api.js');
  ok(/KEYH\(hash\)/.test(a) && !/KV\.put\([^)]*\bkey\b\s*\)/.test(a), 'only the hash is the KV key, the raw key is never stored');
  ok(/revoked_at/.test(a) && /method === 'DELETE'/.test(a), 'keys can be revoked');
}

// 3. status mapping
{
  const job = (status, tasks) => ({ gen_job: JSON.stringify({ status, tasks }) });
  ok(statusOf({ status: 'failed', reason: 'free' }, null).status === 'failed', 'failed record');
  ok(statusOf({}, job('running', [{ status: 'pending', label: 'a' }])).status === 'queued', 'queued before the first step');
  ok(statusOf({}, job('running', [{ status: 'done' }, { status: 'running', label: 'Design welcome email 1' }])).status === 'running', 'running');
  ok(statusOf({}, { ...job('done', [{ status: 'done' }]), samples: { welcome: ['/a/x'] } }).status === 'ready', 'ready once W1 exists');
  ok(statusOf({}, job('done', [{ status: 'done' }])).status === 'failed', 'done without W1 is failed');
  ok(statusOf({}, job('partial', [{ status: 'error', label: 'Read their website', error: 'No products' }])).reason.includes('No products'), 'failed carries the step error');
}

// 4. package wiring: only W1, D100 packages unchanged
{
  ok(PACKAGE_TYPES.join() === 'full,popup_welcome,campaigns_only', 'dashboard package list unchanged (free_design is not offered)');
  ok(normalizePackageType('free_design') === 'free_design' && packageTypeOf({ gen_opts: { package_type: 'free_design' } }) === 'free_design', 'free_design is a known type');
  const fd = taskList(15, 'free_design');
  ok(!fd.some((t) => /popup|camp|calendar|welcome_render_2/.test(t.key)) && fd.find((t) => t.key === 'welcome_render_1').slots.join() === 'welcome-1', 'free-design job: scrape, brand read, Welcome Email 1 only');
  ok(['scrape', 'intel', 'brand_read'].every((k) => fd.some((t) => t.key === k)), 'free-design keeps the D100 scrape + brand research');
  ok(taskList(15, 'full').length === taskList(15, 'full').length && taskList(15, 'full').some((t) => t.key === 'welcome_render_2') && taskList(15, 'full').find((t) => t.key === 'welcome_render_1').slots.length === 4, 'full package tasks unchanged');
  ok(scopeOfPackage('free_design') === 'welcome' && scopeOfPackage('full') === 'all', 'art scope: welcome');
  const cat = { brand: 'Taffy', products: [{ id: 'PRD-01', name: 'Cotton Candy Tube', photos: [{ id: 'PRD-01-PH1', url: 'https://c/t.jpg', kind: 'packshot' }] }], lifestyle: [{}, {}, {}, {}, {}, {}] };
  const plans = { 'welcome-1': { sections: [{ type: 'hero', image: 'https://c/t.jpg' }, { type: 'products', items: [{ product: 'PRD-01' }] }] } };
  const forced = kitNeeds({ plans: structuredClone(plans), cat, k: {}, existing: [], sceneMax: 2, forceSlots: ['welcome-1'] });
  ok(forced.items.some((x) => x.kind === 'scene' && x.slot === 'welcome-1' && x.aspect === '2:3'), 'free-design W1 always gets one 2:3 AI hero scene');
  const plain = kitNeeds({ plans: structuredClone(plans), cat, k: {}, existing: [], sceneMax: 2 });
  ok(!plain.items.some((x) => x.slot === 'welcome-1'), 'D100 W1 still keeps its real photo (no forced scene)');
  ok(/slots: flowSlotsOf\(p\)/.test(src('src/design/library/pipeline-lib.js')) && /pk\.popup \? \['popup'\] : \[\]/.test(src('src/design/library/pipeline-lib.js')) && /free_design = \{[^\n]*popup: false[^\n]*welcome_slots: \['welcome-1'\]/.test(src('src/package-type.js')), 'flow run plans/renders W1 only for free_design');
}

// 5. funnel counts add up (the owner's flowchart)
{
  const f = funnelData('Taffy');
  ok(f.preFlows === 6 && f.postFlows === 7 && f.flows === 13, '6 + 7 = 13 flows');
  ok(f.preEmails === 30 && f.postEmails === 17 && f.emails === 47, '30 + 17 = 47 emails');
  ok(FUNNEL.pre.reduce((a, x) => a + x.emails, 0) === 30 && FUNNEL.post.reduce((a, x) => a + x.emails, 0) === 17, 'per-flow counts sum to the headline');
  ok(FUNNEL.pre[0].name === 'Welcome' && FUNNEL.pre[0].emails === 8, 'welcome series is 8 emails (W1 is email 1 of 8)');
  ok(FUNNEL.campaignTypes.length === 9 && FUNNEL.segments.length === 9 && FUNNEL.benefits.length >= 4 && FUNNEL.benefits.length <= 6, '3x3 campaign types, 9 segments, 4-6 benefits');
}

// 6. the page
const theme = { name: 'Taffy', url: 'https://taffy.com', logo: 'https://c/logo.png', colors: { background: '#ffffff', surface: '#f6f0f6', text: '#1a1a1a', primary: '#e0218a', on_primary: '#ffffff', accent: '#ffd1e8', on_accent: '#111111', button_radius: '999px' }, fonts: { heading: { family: 'Anton' }, body: { family: 'Inter' } }, products: [{ title: 'Cotton Candy Tube', price: '12.00', image: 'https://c/p.jpg' }] };
const p = { id: 'abc123def456', brand_name: 'Taffy', first_name: 'Sam', website_url: 'https://taffy.com', theme, samples: { welcome: ['/a/w1.png'] }, gen_opts: { package_type: 'free_design' }, brand_intel: { icp: 'Busy parents' }, discount_code: 'SITE20', discount_percent: 20 };
const h = renderFreeDesign(p).replace(/&#39;/g, "'");
const H2 = (renderFreeDesign({ ...p, brand_name: 'Other', theme: { ...theme, colors: { ...theme.colors, primary: '#2255ff' } } })).replace(/&#39;/g, "'");
const strip = (s) => s.replace(/<style>[\s\S]*?<\/style>/, '').replace(/Taffy|Other/g, 'B').replace(/abc123def456/g, 'ID').replace(/data-logo-ink="[^"]*"/g, '');
ok(h.includes('<mark class="hl">our email retention system</mark>') && !h.includes('<mark class="hl">Taffy</mark> </h1>'), 'headline: only "our email retention system" highlighted');
// fd3: first-name personalisation
{
  const hn = h;
  ok(hn.includes('Sam, here\'s <mark class="hl">our email retention system</mark> we\'ll build for Taffy'), 'named header: "Sam, here\'s our email retention system we\'ll build for Taffy"');
  ok(hn.includes('Hey Sam,') && !hn.includes('Hey guys,'), 'named note: "Hey Sam,"');
  ok(hn.includes('Sam, want this built out for'), 'named closing touch');
  const h0 = renderFreeDesign({ ...p, first_name: '' }).replace(/&#39;/g, "'");
  ok(h0.includes('<mark class="hl">Our email retention system</mark> we want to build for Taffy') && h0.includes('Hey guys,') && h0.includes("Let's make"), 'no name: header, note and closing unchanged');
  for (const bad of ['', '  ', 'a@b.com', 'john2', 'x'.repeat(21), '123', 'there', '<b>', null]) ok(cleanFirstName(bad) === '', 'junk name ignored: ' + JSON.stringify(bad));
  ok(cleanFirstName('  john ') === 'John' && cleanFirstName('MARY ANN') === 'Mary' && cleanFirstName("o'neil") === "O'Neil" && cleanFirstName('josé') === 'José', 'name cleaned: trim, first token, title case');
}
ok(h.includes('We want to build Taffy an email marketing system that keeps your customers coming back to buy again, so you can scale profitably.'), 'subheading');
ok(h.includes("Don't skip the video above") || h.includes("Don't skip the video above"), "Don't skip the video banner");
ok(FREE_DESIGN_LOOM_URL === '' && !h.includes('<iframe') && !h.includes('Video coming soon') && !h.includes('fd-loom-ph" role'), 'Loom: blank constant shows no video (set your own link in FREE_DESIGN_LOOM_URL)');
ok(/\.video\{[^}]*aspect-ratio:16\/9/.test(fs.readFileSync('templates/page.css', 'utf8')) && h.includes('Don\'t skip the video above'), 'video is 16:9 responsive and the banner stays');
ok(!/pk-box|pk-inside|class="ticks"|What's inside/.test(h.replace(/<style>[\s\S]*?<\/style>/, "")), 'no gift box, no checklist');
ok(h.includes('Hey Sam,') && h.includes('build this whole system out for Taffy') && h.includes('class="sign"') && h.includes('<span class="ps">PS. I\'d love to be part of something big, and I think ') && h.includes('is headed there') && /strike/.test(h.slice(h.indexOf('note-wrap'), h.indexOf('id="welcome"'))) && h.includes('Your emails could be making you a lot more money.') && /I went ahead and made one mock.up of what an email in this system could look like/.test(h) && h.includes('I spent some time on'), 'note card copy + D100 signature and PS');
ok(!/class="snap/.test(h), 'note card has no polaroid');
ok(h.indexOf('id="top"') < h.indexOf('class="note-wrap"') && h.indexOf('class="note-wrap"') < h.indexOf('id="welcome"') && h.indexOf('id="welcome"') < h.indexOf('id="funnel"') && h.indexOf('id="funnel"') < h.indexOf('id="numbers"') && h.indexOf('id="numbers"') < h.indexOf('id="about"') && h.indexOf('id="about"') < h.indexOf('id="claim"'), 'section order: header, note, welcome, funnel, ROI, about, close');
ok(h.includes('Email 1 of an 8 email welcome series') && h.includes('/a/w1.png') && h.includes('See more'), 'W1 with See more, labelled 1 of 8');
ok(h.includes('WELCOME10') && h.includes('10% off') && !h.includes('SITE20'), 'offer is always 10% off WELCOME10, never the site offer');
ok(/Delivers the offer/.test(h) && /Introduces Taffy/.test(h) && /first orders/.test(h), 'left explanation panel');
ok(h.replace(/<\/?mark[^>]*>/g, '').includes(ROI_HEADER.split('{brand}')[0].replace(/ for $/, '')) && h.includes(ROI_RESULT_LABEL), 'ROI header + result label as D100');
{ const roi = h.slice(h.indexOf('<section id="numbers"'), h.indexOf('</section>', h.indexOf('<section id="numbers"'))); ok(!/system/i.test(roi), 'ROI never says system'); }
ok(h.includes('<mark class="hl">Confident we\'ll get you the results you\'re looking for.</mark>') && /ecommerce brands like <strong>Taffy<\/strong>/.test(h) && /make <strong>Taffy<\/strong> something people talk about/.test(h) && /<mark class="hl">Next 30 Days<\/mark>/.test(h) && h.includes('/static/founder.jpg'), 'About me: D100 photo, reframed line');
ok(h.includes(`Sam, want this built out for`) && h.includes('https://cal.com/your-handle/audit') && /or just reply to my email/i.test(h) && h.includes('class="calendly-inline-widget"') && h.includes('data-url="https://cal.com/your-handle/audit?') && h.includes('assets.calendly.com/assets/external/widget.js') && /href="#claim"[^>]*>Book a call/.test(h), 'closing + inline Calendly + reply line + floating bar');
ok(!/30 days completely for free|free for the next 30|guarantee|Special Package|gift package/i.test(h.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<script>[\s\S]*?<\/script>/g, '')), 'no free-30-days offer, no guarantee, no gift package');
{ const btns = [...h.matchAll(/<(a|button)[^>]*class="[^"]*\bbtn\b[^"]*"[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => m[2]); ok(btns.length >= 2 && btns.every((b) => !/→|i-arrow|&rarr;/.test(b)), 'no arrows in any button'); }
ok(/--h-weight:400/.test(h) && !/fd-body h3\{[^}]*font-weight:(?!400)/.test(h) && !/\.fd-card h3\{[^}]*font-weight:[6-9]/.test(h), 'headings weight 400');
// funnel
ok(h.includes(`Here's the email retention system we'll build for Taffy</h2>`) && h.includes(`Here's what we made you</h2>`) && h.includes(`Here's the whole funnel and how it fits together, one step at a time.`) && h.includes('Completely done for you'), 'funnel title');
ok((h.match(/class="fd-chap"/g) || []).length === 6, '6 chapters');
ok(/>13<\/b> automated flows/.test(h) && />47<\/b> custom emails/.test(h), '13 flows + 47 emails stat');
ok(h.includes('6 flows, 30 emails') && h.includes('7 flows, 17 emails') && h.includes('12+ campaigns a month'), 'chapter headlines with counts');
ok(h.includes('email 1 of these 8'), 'ties W1 to the welcome flow');
ok(h.includes('One-click upsells') && h.includes('fd-up-mock') && !/fd-up-mock[\s\S]{0,400}<img/.test(h), 'one-click upsell is a CSS mock, no screenshot');
ok(h.includes('30–40% of Shopify revenue from email') && (h.match(/class="fd-cs/g) || []).length === 6, 'result chain');
ok(strip(h.slice(h.indexOf('id="funnel"'), h.indexOf('<!-- CALCULATOR'))) === strip(H2.slice(H2.indexOf('id="funnel"'), H2.indexOf('<!-- CALCULATOR'))), 'funnel identical for every brand except the name');
ok(!/fd-chap[\s\S]*Cotton Candy/.test(h.slice(h.indexOf('id="funnel"'), h.indexOf('<!-- CALCULATOR'))), 'funnel uses no scraped product text');
ok(/fd-chap/.test(src('templates/free-design.js.txt')) && /IntersectionObserver/.test(src('templates/free-design.js.txt')) && /prefers-reduced-motion/.test(src('templates/free-design.css')), 'scroll reveal with reduced-motion fallback');
ok(/v-close/.test(h) && /pointerup|touchend/.test(h), 'modal X closes on first tap (D100 viewer script)');
ok(!/<\\\/script>/.test(h) && (h.match(/<script>/g) || []).length === 4 && !/<\\\//.test(src('src/free-design/admin.html')), 'page and admin scripts are real tags (no escaped closers)');
// D100 untouched
{
  const d = renderPage({ ...p, gen_opts: { package_type: 'full' }, samples: {} });
  ok(d.includes('Special Package') && !d.includes('fd-funnel') && !d.includes('The kind of work we want'), 'D100 page renders as before');
  const idx = src('src/index.js');
  ok(/filter\(\(x\) => x\.package_type !== 'free_design'\)/.test(idx), 'free-design rows hidden from the gift list');
  ok(idx.indexOf('freeDesignRoute(req, env, ctx, url)') < idx.indexOf("if (!(await isAuthed(env, req)))"), 'free-design routes are registered before the session wall (they check key / session themselves)');
}
if (failed) { console.error(failed + ' failed'); process.exit(1); }
console.log('free-design: all passed');
