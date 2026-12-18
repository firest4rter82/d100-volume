// t409 calendar v2 (switch design-lib:calendar-flag). Offline: the model reply is faked.
import assert from 'node:assert';
import { monthContext, parseMonth, isLeapYear, aiPhraseHits, spacingIssues, respace, polishCalendar, ANGLE_RULES } from '../src/calendar-angles.js';
import { calendarPrompt, diagnoseCalendar } from '../src/calendar.js';
import fs from 'node:fs';
const ok = (c, m) => { assert.ok(c, m); console.log('ok - ' + m); };

ok(JSON.stringify(parseMonth('2027-02')) === '{"year":2027,"month":2}' && parseMonth('February 2028').month === 2, 'month strings parse');
ok(isLeapYear(2028) && !isLeapYear(2027) && !isLeapYear(2100) && isLeapYear(2000), 'leap years');
const jan = monthContext({ year: 2027, month: 1, text: 'loose leaf tea from Nepal' });
ok(/COMING NEXT MONTH \(February\)/.test(jan) && /Valentine/.test(jan) && /lead-in/.test(jan), 'January sees February (Valentine\'s) coming and plans lead-in sends');
ok(/2027-01-12 National Hot Tea Day/.test(jan), 'a tea brand gets its niche day; ');
ok(!/Hot Tea/.test(monthContext({ year: 2027, month: 1, text: 'leather wallets' })), 'a wallet brand does not get tea days');
ok(/28 days \(no leap day this year, the next one is in 2028\)/.test(monthContext({ year: 2027, month: 2, text: '' })), 'February 2027: no 29th, next leap year named');
ok(/LEAP YEAR: February 2028 has a 29th/.test(monthContext({ year: 2028, month: 2, text: '' })), 'February 2028: leap day offered');

const base = { month: '2027-02', brandBrief: { icp: 'x' }, pack: { a: 1 } };
ok(calendarPrompt(base) === calendarPrompt({ ...base, extra: '' }), 'switch off: the calendar prompt is exactly the live one');
ok(calendarPrompt({ ...base, extra: ANGLE_RULES }).includes('"hook"'), 'switch on: the prompt asks for hook / why_now / proof_point');

const days = Array.from({ length: 15 }, (_, i) => `2027-02-${String(i + 1).padStart(2, '0')}`);
const plan = { campaigns: days.map((d, i) => ({ date: d, theme: 'T' + i, angle: 'An angle about Golden Tips black tea ' + i, hook: 'The kettle clicks off and the kitchen smells like malt ' + i, why_now: 'cold mornings', proof_point: '4.9 stars', product: 'P' + (i % 5), tag: 'product' })) };
const diag = diagnoseCalendar(plan, '2027-02');
ok(diag.rows && diag.rows[0].hook && diag.rows[0].proof_point === '4.9 stars', 'the calendar validator keeps hook / why_now / proof_point');

const rows = [
  { date: '2027-02-02', theme: 'a', angle: 'Elevate your mornings', hook: 'Unlock calm', product: 'Tea A', tag: 'product' },
  { date: '2027-02-04', theme: 'b', angle: 'Real one', hook: 'The second steep is where the honey note shows up, try it', product: 'Tea A', tag: 'product' },
  { date: '2027-02-06', theme: 'c', angle: 'proof', hook: 'Fifty-two reviews mention the same word: smooth, and we agree', product: 'Tea B', tag: 'product' },
  { date: '2027-02-14', theme: "Valentine's", angle: 'x', hook: 'Valentine\'s for the person who already has every mug', product: 'Tea A', tag: 'moment' },
  { date: '2027-02-16', theme: 'd', angle: 'y', hook: 'Tea for the long Tuesday after the long weekend, no fuss', product: 'Tea C', tag: 'proof' },
];
const hits = aiPhraseHits(rows);
ok(hits.length === 1 && hits[0].date === '2027-02-02' && /elevat/.test(hits[0].reasons.join()) && /unlock/.test(hits[0].reasons.join()) && /vague/.test(hits[0].reasons.join()), 'AI-sounding words and vague hooks are flagged; specific rows pass');
ok(spacingIssues(rows).some((x) => /both lead with Tea A/.test(x)), 'the same product twice within 5 days is flagged');
const rs = respace(rows);
ok(rs.find((r) => r.date === '2027-02-14').theme === "Valentine's", 'dated moments stay on their date');
ok(!spacingIssues(rs).some((x) => /2027-02-02 and 2027-02-04/.test(x)), 'non-dated sends are reordered to break the product repeat');

let asked = '';
const ask = async (kind, prompt) => { asked = prompt; return { campaigns: [{ date: '2027-02-02', theme: 'Second steep', angle: 'Golden Tips, steeped twice', hook: 'Most people pour the leaves out after one cup and miss the best one', why_now: 'cold February mornings', proof_point: '' }] }; };
const pol = await polishCalendar({ rows, ask, month: '2027-02', profile: { hasProducts: true, names: ['Tea A', 'Tea B'] } });
ok(/Rewrite ONLY these 1/.test(asked) && pol.diag.rewritten === 1 && pol.diag.ai_phrases_after === 0, 'one rewrite call fixes the AI-sounding row');
ok(pol.diag.spacing_before > 0 && pol.diag.spacing_after < pol.diag.spacing_before, 'spacing improves after polish');
ok(!/calendarV2Enabled|calendar-flag/.test(fs.readFileSync('src/pipeline.js', 'utf8')), 'month awareness + angle recipe always run (the calendar switch is gone)');
console.log('t409 calendar: all passed');
