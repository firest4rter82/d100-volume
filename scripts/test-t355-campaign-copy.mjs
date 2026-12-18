// t355u/t356u: campaign copy about the theme, no welcome offer in campaigns, founder variant rotation, note photo clear of text
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { offerPatterns, mentionsOffer, scrubOffer, copyFields, validateReply, stripOfferFromPlan, writeCampaignCopy, campaignCopyMessages } from '../src/design/library/campaign-copy.js';
import { campaignsFromWelcome, FOUNDER_VARIANTS } from '../src/design/library/campaign-reuse.js';
import { assembleEmail } from '../src/design/library/assemble.js';
import { libraryTokens } from '../src/design/library/tokens.js';
import { evaluateEmailGates } from '../src/design/library/selfqa.js';
import { dropOfferRows, calendarPrompt } from '../src/calendar.js';
import { campaignBase, campaignSlots, angleKind } from '../src/design/library/campaigns.js';
import { angleAudit } from '../src/design/library/campaign-copy.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('ok -', m); };
const ob = { amount: '57% OFF', code: 'GIFT', cta: 'Claim 57% off' };

// 1. offer detection
ok(mentionsOffer('Your 57% off is waiting', ob) && mentionsOffer('Use code GIFT at checkout', ob) && mentionsOffer('on your first order', ob), 'offer %, code and welcome phrasing are detected');
ok(!mentionsOffer('A gift for your gut this New Year', ob) && !mentionsOffer('Over 157 reviews', ob), 'the word "gift" and other numbers are not the offer');
ok(scrubOffer('Start the year right. Your 57% off is waiting.', ob) === 'Start the year right.', 'scrubOffer drops only the offer sentence');

// 2. copy fields skip real reviews/products, include headers and bodies
const plan0 = { sections: [{ type: 'hero', headline_html: 'Hi', sub: 'Welcome in', cta: 'Claim 57% off' }, { type: 'transition', header: { kicker: 'K', heading_html: 'Meet it' } }, { type: 'reviews', items: [{ quote: 'real review' }] }, { type: 'steps', steps: [{ title: 'A', body: 'B' }] }] };
const f0 = copyFields(plan0);
ok(f0['s0.sub'] && f0['s1.header.heading_html'] && f0['s3.steps.0.body'] && !Object.values(f0).includes('real review'), 'copyFields covers hero sub, section headers and step bodies, never review quotes');

// 3. validation rejects offer text and unchanged copy
ok(validateReply({ fields: { 's0.sub': 'Your 57% off is here', 's0.cta': 'Shop now' } }, { 's0.sub': 'Welcome in', 's0.cta': 'Claim' }, ob) === null || !JSON.stringify(validateReply({ fields: { 's0.sub': 'Your 57% off is here', 's0.cta': 'Shop now' } }, { 's0.sub': 'Welcome in', 's0.cta': 'Claim' }, ob) || {}).includes('57%'), 'replies containing the offer are rejected or scrubbed');
ok(validateReply({ fields: { 's0.sub': 'Welcome in', 's0.cta': 'Claim' } }, { 's0.sub': 'Welcome in', 's0.cta': 'Claim' }, ob) === null, 'a reply that just echoes the welcome copy is rejected');

// 4. writer: batches in parallel, retries, falls back after two failures, strips the offer, unique copy
const base = {}; for (let i = 1; i <= 6; i++) base[`welcome-${i}`] = { sections: [{ type: 'hero', variant: 'H-A', image: 'x' + i, kicker: 'Welcome', headline_html: 'Hello', sub: 'Your 57% off is waiting.', cta: 'Claim 57% off', image_h: 440 }, { type: 'transition', header: { kicker: 'Why', heading_html: 'Welcome to<br>the family.' } }, { type: 'steps', steps: [{ title: 'One', body: 'Welcome step one' }, { title: 'Two', body: 'Welcome step two' }] }], reminder: { heading_html: 'Your 57% off', body: 'Use code GIFT', cta: 'Claim 57% off' } };
const themes = ['New Year, New Gut', 'Last call: 57% off ends tonight', 'Real results from real people', 'Us versus the salad bar', 'Hydration myths', 'Back to routine', 'Weekend reset'];
const camps = themes.map((t, i) => ({ slot: `campaign-${i + 1}`, base: `welcome-${(i % 6) + 1}`, row: { date: `2027-01-0${i + 1}`, theme: t, angle: 'angle ' + i, layout: 'seasonal' } }));
const plans = campaignsFromWelcome(base, camps, {}, { accent: '#386021' });
let calls = 0; const sizes = [];
const fakeChat = async (env, msgs, u) => {
  calls++; u.cost = 0.0004; const lines = msgs[1].content.split('\n'); const req = JSON.parse(lines[lines.findIndex((l) => l.startsWith('CAMPAIGNS (')) + 1]);
  sizes.push(req.length);
  if (req.some((c) => c.slot === 'campaign-6' || c.slot === 'campaign-7')) throw new Error('boom'); // second batch always fails -> fallback
  const out = {}; for (const c of req) { const fields = {}; for (const k of Object.keys(c.fields)) fields[k] = /cta$/.test(k) ? 'Shop now' : `${c.theme.replace(/\d+%|off/g, '')} copy for ${k}`; out[c.slot] = { bar: c.theme.slice(0, 40), fields, close: { heading_html: 'Start strong.', body: 'Made for your mornings.', cta: 'Shop now' } }; }
  return out;
};
const { usage, report } = await writeCampaignCopy({}, { p: { brand: 'Liquid Plus', brand_intel: {} }, cat: { products: [] }, ob, plans, camps }, { chatImpl: fakeChat, batchSize: 5 });
ok(report.batches === 2 && sizes.every((s) => s <= 5), `campaigns are batched (${report.batches} batches of <=5)`);
ok(report.written.length === 5 && report.fallback.length === 2 && calls === 4, 'a campaign that fails twice (batch call, then its own call) falls back to the welcome copy and is flagged');
ok(plans['campaign-1'].campaign.copy === 'deepseek' && plans['campaign-6'].campaign.copy === 'fallback-welcome-copy', 'each plan records where its copy came from');
ok(JSON.stringify(plans['campaign-1']).includes('New Year, New Gut copy'), 'New Year campaign copy is about its theme');
const allTxt = Object.values(plans).map((p) => JSON.stringify(copyFields(p)) + JSON.stringify(p.reminder) + (p.bar || ''));
ok(allTxt.every((t) => !mentionsOffer(t, ob)), 'no campaign plan carries the welcome offer (even fallbacks and discount-themed rows)');
ok(plans['campaign-6'].reminder.cta === 'Shop now' && !/57/.test(plans['campaign-6'].reminder.heading_html), 'fallback campaigns end on a campaign close, not the offer reminder');
ok(new Set(report.written.map((s) => JSON.stringify(copyFields(plans[s])))).size === 5, 'no two written campaigns share body copy');
ok(usage.cost > 0 && usage.cost < 0.01, 'copy cost is tracked and under 1 cent');

// 5. prompt rules
const msgs = campaignCopyMessages({ brand: 'Liquid Plus', brand_intel: {} }, { products: [] }, [{ slot: 'campaign-1', row: { theme: 'New Year', angle: 'x' }, founder: true, fields: { 's0.sub': 'a' } }]);
const sys = msgs[0].content;
ok(/discount|offer/i.test(sys) && /never/i.test(sys) && /review/i.test(sys) && /first person/i.test(sys), 'system prompt: no offer, no invented reviews, founder campaigns in first person');

// 6. assembler campaign mode: no code chip, no offer text, campaign bar
const k = libraryTokens(JSON.parse(fs.readFileSync(process.cwd() + '/scripts/fixtures-liquidplus-brand.json', 'utf8')), { pct: 57, code: 'GIFT' });
const ctx = { k: { ...k, ob }, t: {}, origin: '' };
const plan1 = plans['campaign-1'];
const html = assembleEmail(ctx, plan1);
const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ');
ok(!mentionsOffer(text, ob) && !/data-sec="code-chip"/.test(html), 'campaign email has no offer %, code or code chip');
ok(text.includes(plan1.bar), 'campaign top bar carries the campaign line instead of the offer');
const g = evaluateEmailGates({ slot: 'campaign-1', plan: plan1, cat: {}, html: html.replace('</body>', '<p>Your 57% off is waiting</p></body>'), offer: ob, dLib: {}, mLib: {}, heroBand: {} });
ok(g.failed.includes('campaign_offer') && g.checks.campaign_offer.fix === 'strip_offer', 'campaign_offer gate fails a campaign that mentions the offer');
const g2 = evaluateEmailGates({ slot: 'campaign-1', plan: plan1, cat: {}, html, offer: ob, dLib: {}, mLib: {}, heroBand: {} });
ok(!g2.failed.includes('campaign_offer'), 'clean campaign passes the campaign_offer gate');
const g3 = evaluateEmailGates({ slot: 'welcome-1', plan: plan1, cat: {}, html: '<p>Your 57% off</p>', offer: ob, dLib: {}, mLib: {}, heroBand: {} });
ok(!g3.failed.includes('campaign_offer'), 'welcome emails keep their offer (gate only applies to campaigns)');

// 7. founder variant rotation
const fbase = { 'welcome-2': { sections: [{ type: 'founder-note', variant: 'FN-CARD', kicker: 'Welcome', heading_html: 'Hi', values: [{ title: 'a', body: 'b' }], paragraphs: ['p'] }] } };
const fc = [1, 2, 3].map((i) => ({ slot: `campaign-${i}`, base: 'welcome-2', row: { theme: 'Check in ' + i, layout: 'founder-pick' } }));
const fp = campaignsFromWelcome(fbase, fc, {}, {});
ok(new Set(Object.values(fp).map((p) => p.sections[0].variant)).size === 3 && FOUNDER_VARIANTS.length === 3, 'founder campaigns rotate FN-INLINE / FN-SIGNED / FN-CARD');

// 8. calendar prompt: discount belongs to the welcome flow only
const gen = fs.readFileSync(process.cwd() + '/src/generate.js', 'utf8');
ok(/welcome flow only/i.test(gen), 'calendar prompt keeps the welcome discount out of campaigns');

// 9. gift page: mobile Loom under heading/subheading above the package; TV iframe fills the frame; note photo clear of text
const njk = fs.readFileSync(process.cwd() + '/templates/page.njk', 'utf8');
const css = fs.readFileSync(process.cwd() + '/templates/page.css', 'utf8');
const js = fs.readFileSync(process.cwd() + '/templates/page.js.txt', 'utf8');
ok(njk.indexOf('class="for"') < njk.indexOf('class="vid-m"') && njk.indexOf('class="vid-m"') < njk.indexOf('class="package'), 'mobile Loom sits under the hero heading/subheading, above the gift package');
ok(/\.tv-screen\{aspect-ratio:16\/9/.test(css) && /\.tv-screen iframe\{width:100%;height:100%/.test(css), 'desktop TV iframe fills the whole screen');
ok(/@media \(max-width:899px\)\{\s*\.snap\{top:auto;bottom:calc\(100% - 30px\)/.test(css) && /margin-top:104px/.test(css), 'mobile note photo sits above the first written line with room reserved');
ok(/snapClear/.test(js) && /getClientRects/.test(js), 'runtime check lifts the photo until its box does not intersect any text line');

// 10. mobile overflow gets a second shrink step (long word in a written heading)
{
  const ap = { sections: [] };
  const html1 = assembleEmail(ctx, { ...plan1, qa_mobile_smaller: 2 });
  ok(/\.rem-h\{font-size:22px/.test(html1) || /\.h2,\.rem-h,\.fhead\{font-size:22px/.test(html1), 'second mobile step shrinks headings to fit long words');
  ok(/no word longer than 11 letters/.test(sys), 'prompt keeps headline words phone-sized');
}
// 11. calendar: no send is built around the welcome discount
{
  const rows = dropOfferRows([{ date: '2027-01-26', theme: 'Your 57% Off Reminder', angle: 'x', tag: 'product', layout: 'sale-hero' }, { date: '2027-01-30', theme: 'Last Call for Better Digestion', angle: 'y', tag: 'ship' }]);
  ok(rows[0].theme === 'Made For Every Day' && rows[0].offer_row_rewritten && rows[1].theme === 'Last Call for Better Digestion', 'calendar rows about the welcome discount become regular sends; others untouched');
  const cp = calendarPrompt({ month: '2027-01', brandBrief: {}, pack: {} });
  ok(!/reminder about the offer/.test(cp) && /welcome flow only/.test(cp), 'calendar prompt no longer asks for an offer reminder send');
}
// 12. a lazy batch reply is retried per campaign; offer-themed fallbacks never leave an offer in the bar
{
  const plansB = campaignsFromWelcome(base, camps.slice(0, 5), {}, {});
  let c2 = 0;
  const lazy = async (env, msgs, u) => { c2++; u.cost = 0.0003; const lines = msgs[1].content.split('\n'); const req = JSON.parse(lines[lines.findIndex((l) => l.startsWith('CAMPAIGNS (')) + 1]); const out = {};
    for (const c of req) { const f = {}; for (const k of Object.keys(c.fields)) f[k] = req.length > 1 && c.slot === 'campaign-2' ? '' : `${c.theme.replace(/\d+%|off/g, '')} fresh ${k}`; out[c.slot] = { bar: 'Fresh start', fields: f, close: { heading_html: 'Go.', body: 'x', cta: 'Shop now' } }; } return out; };
  const r2 = await writeCampaignCopy({}, { p: { brand: 'X', brand_intel: {} }, cat: { products: [] }, ob, plans: plansB, camps: camps.slice(0, 5) }, { chatImpl: lazy, batchSize: 5 });
  ok(r2.report.written.length === 5 && r2.report.fallback.length === 0 && c2 === 2 && r2.report.rejected.length === 1, 'an echoed campaign is retried on its own and then written (1 extra call)');
  const fb = { sections: [{ type: 'hero', headline_html: 'Hi', sub: 'x' }], campaign: { theme: 'Last Call For 57% Off' }, bar: 'Last Call For 57% Off' };
  stripOfferFromPlan(fb, ob, 'Last Call For 57% Off');
  ok(!mentionsOffer(fb.bar, ob) && fb.bar.length > 0, 'announcement bar built from an offer-themed calendar row is scrubbed');
  const fb2 = { sections: [{ type: 'hero', headline_html: 'Hi', sub: 'x' }], campaign: { theme: 'Last Call For 57% Off' } };
  stripOfferFromPlan(fb2, ob, 'Last Call For 57% Off');
  ok(!mentionsOffer(fb2.bar, ob), 'campaign without a bar line gets an offer-free bar');
}
// 13. t358u: steps are text-only, equal-height cards (no product image inside a step)
{
  const item = { product: 'PRD-01', name: 'Drink', image: '/a/p-should-not-render', price: '10', blurb: 'x', cta: 'Shop' };
  const stepsPlan = { sections: [{ type: 'step-pills', kicker: 'Simple', heading_html: 'Drink<br>it.', steps: [{ title: 'Grab a pouch', body: 'Take one.', item }, { title: 'Shake and drink', body: 'Go.' }, { title: 'Feel it', body: 'Notice.', item }], cta: 'Shop now' }, { type: 'steps', kicker: 'k', heading_html: 'h', steps: [{ title: 'a', body: 'b', item }, { title: 'c', body: 'd', item }], cta: 'Go' }] };
  const hs = assembleEmail(ctx, stepsPlan);
  ok(!/p-should-not-render/.test(hs) && (hs.match(/data-part="step"/g) || []).length === 3, 'step cards never show a product image; three cards in a row');
  ok(/class="stack step-card"[^>]*text-align:center/.test(hs) && /\.step-card\{display:block/.test(hs), 'step cards are centred and stack on phones');
  const gi = evaluateEmailGates({ slot: 'welcome-4', plan: stepsPlan, cat: {}, html: '<table><tr><td data-sec="steps"><img src="x"></td></tr><tr><td data-sec="products"></td></tr></table>', dLib: {}, mLib: {}, heroBand: {} });
  ok(!gi.pass && gi.failed.includes('step_image'), 'step_image gate fails an image inside a step section');
  const gj = evaluateEmailGates({ slot: 'welcome-4', plan: stepsPlan, cat: {}, html: hs + '<td data-sec="products"><img src="x"></td>', dLib: {}, mLib: {}, heroBand: {} });
  ok(!gj.failed.includes('step_image'), 'images in other sections do not trip step_image');
}
// 14. t358u: campaign body follows the angle
{
  ok(campaignBase({ theme: 'Taste Test Triumph', layout: 'product-spotlight' }) === 'welcome-7' && campaignBase({ theme: 'The Japan Trip That Started It All', layout: 'seasonal' }) === 'welcome-2' && campaignBase({ theme: 'Salad vs. Liquid+', layout: 'edu-infographic' }) === 'welcome-3', 'format follows the angle: taste test -> Q&A thread, trip story -> founder letter, vs -> comparison');
  ok(campaignBase({ theme: 'Last call', angle: 'questions', layout: 'urgency' }) === 'welcome-1' && campaignBase({ theme: 'The 8g Fiber Difference', layout: 'edu-infographic' }) === 'welcome-5', 'urgency sends and plain education keep their layout');
  ok(campaignSlots([{ theme: 'Taste Test Triumph', layout: 'product-spotlight' }])[0].row.layout === 'myth-faq', 'the row layout/eyebrow follows the moved format');
  const tp = { campaign: { theme: 'The Taste Test', angle: 'What it tastes like: sweet apple with a hint of veggies' }, sections: [
    { type: 'hero', headline_html: 'THE TASTE<br>TEST.', sub: 'Sweet apple with a hint of veggies, answered.' },
    { type: 'step-pills', kicker: 'Simple', heading_html: 'Drink your greens<br>in simple steps.', steps: [{ title: 'Grab a pouch', body: 'Take one from the fridge.' }, { title: 'Shake and drink', body: 'Twist the cap.' }] }],
    reminder: { heading_html: 'Ready when<br>you are.', body: '', cta: 'Shop now' } };
  const au = angleAudit(tp, { brand: 'Liquid Plus', products: [{ name: 'Liquid+ Salad' }] });
  ok(au.failing.length === 1 && au.failing[0].type === 'step-pills', 'angleAudit flags the generic "drink your greens in simple steps" body of a taste test');
  tp.sections[1] = { type: 'step-pills', kicker: 'The taste', heading_html: 'What it really<br>tastes like.', steps: [{ title: 'Sweet apple first', body: 'The first sip tastes like crisp apple.' }, { title: 'A hint of veggies', body: 'Greens show up at the end.' }] };
  ok(angleAudit(tp, { brand: 'Liquid Plus', products: [] }).failing.length === 0, 'an on-angle body passes the audit');
  const gg = evaluateEmailGates({ slot: 'campaign-3', plan: { ...tp, campaign: { ...tp.campaign, copy: 'deepseek' }, sections: [tp.sections[0], { type: 'step-pills', heading_html: 'Simple steps.', steps: [{ title: 'Grab', body: 'a pouch' }] }] }, cat: {}, html: '<p>x</p>', offer: ob, dLib: {}, mLib: {}, heroBand: {} });
  ok(gg.failed.includes('campaign_body_on_angle') && gg.checks.campaign_body_on_angle.fix === 'rewrite_body', 'campaign_body_on_angle gate fails an off-angle body');
  // writer: first reply is changed but generic -> one targeted retry rewrites only the failing section
  const bp = { 'welcome-7': { sections: [{ type: 'hero', variant: 'H-A', image: 'x', kicker: 'Welcome', headline_html: 'Hi', sub: 'Welcome in', cta: 'Claim', image_h: 440 }, { type: 'step-pills', kicker: 'How', heading_html: 'Simple<br>steps.', steps: [{ title: 'Grab', body: 'Take it' }, { title: 'Go', body: 'Drink it' }] }], reminder: { heading_html: 'a', body: 'b', cta: 'c' } } };
  const cs = [{ slot: 'campaign-1', base: 'welcome-7', row: { date: '2027-01-24', theme: 'The Taste Test', angle: 'What it tastes like: sweet apple with a hint of veggies', layout: 'myth-faq' } }];
  const pp = campaignsFromWelcome(bp, cs, {}, {});
  let tries = 0, retried = false;
  const gchat = async (env, msgs, u) => { tries++; u.cost = 0.0002; const txt = msgs[1].content; const lines = txt.split('\n'); const req = JSON.parse(lines[lines.findIndex((l) => l.startsWith('CAMPAIGNS (')) + 1]); const c = req[0]; const f = {};
    const retry = /drifted off the angle/.test(txt); if (retry) retried = true;
    for (const kx of Object.keys(c.fields)) f[kx] = retry ? (/title$/.test(kx) ? 'Sweet apple taste' : `The taste of sweet apple and a hint of veggies (${kx})`) : (/cta$/.test(kx) ? 'Shop now' : `Generic wellness copy ${kx}`);
    return { [c.slot]: { bar: 'Taste test', fields: f, close: { heading_html: 'Taste it.<br>Tell us.', body: 'Sweet apple, hint of veggies.', cta: 'Shop now' } } }; };
  const w = await writeCampaignCopy({}, { p: { brand: 'X', brand_intel: {} }, cat: { brand: 'X', products: [] }, ob, plans: pp, camps: cs }, { chatImpl: gchat });
  ok(retried && w.report.angle_retried.length === 1 && w.report.off_angle.length === 0 && /apple/.test(JSON.stringify(pp['campaign-1'].sections[1])), 'off-angle body gets one targeted retry and ends on the angle');
}
console.log(`\n${n} t355 tests passed`);
