// t385u: AI calendar is parsed leniently, repaired once, then falls back to the seed. The job never
// fails when a seed exists. Seed copy uses scraped product names, never "our best seller".
import assert from 'node:assert/strict';
import {
  planCalendar, validPlan, diagnoseCalendar, normalizeCalendarDate, extractCalendarRows,
  calendarRepairPrompt, resolveCampaignCalendar, monthLabel, SENDS_PER_MONTH, dropOfferRows,
} from '../src/calendar.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; console.log('ok -', m); };
const eq = (a, b, m) => { assert.equal(a, b, m); n++; console.log('ok -', m); };

const days = [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29];
const layouts = ['reviews', 'product-spotlight', 'edu-infographic', 'founder-pick', 'recipe-howto'];
const row = (date, i, extra = {}) => ({ date, theme: 'Send ' + (i + 1), angle: 'Lead with The Body Refresh', tag: 'product', layout: layouts[i % layouts.length], ...extra });
const planFor = (prefix, fmt = (p, d) => p + '-' + String(d).padStart(2, '0')) => days.map((d, i) => row(fmt(prefix, d), i));

eq(monthLabel('2027-01'), 'January 2027', 'monthLabel names January 2027');

// Seed uses real product names, never "our best seller"
{
  const r = planCalendar({ year: 2027, month: 1, brief: '', brand: 'Kaia Naturals', products: ['THE BODY REFRESH', 'CHARCOAL DEODORANT', 'THE UNDERARM BAR'], intelText: 'Women 25-55 who want aluminum-free deodorant' });
  eq(r.campaigns.length, SENDS_PER_MONTH, 'seed calendar has 15 sends');
  const text = r.campaigns.map((c) => c.theme + ' ' + c.angle).join(' | ');
  ok(!/our best seller/i.test(text), 'seed with products never says "our best seller"');
  ok(/THE BODY REFRESH|CHARCOAL DEODORANT|THE UNDERARM BAR/i.test(text), 'seed angles name scraped products');
  ok(r.campaigns.every((c) => c.date.startsWith('2027-01')), 'seed dates stay in 2027-01');
}
{
  const r = planCalendar({ year: 2027, month: 1, brief: '', brand: 'Kaia Naturals', products: [] });
  const text = r.campaigns.map((c) => c.theme + ' ' + c.angle).join(' | ');
  ok(!/our best seller/i.test(text), 'seed with no products still avoids "our best seller"');
  ok(/Kaia Naturals|the hero product/i.test(text), 'seed falls back to the brand or "the hero product"');
}

// Lenient parse
eq(normalizeCalendarDate('2027-1-5', '2027-01').iso, '2027-01-05', 'unpadded ISO dates are padded');
eq(normalizeCalendarDate('2026-01-05', '2027-01').iso, '2027-01-05', '2026-01 dates shift to 2027-01 when the month is explicit');
eq(normalizeCalendarDate('2026-01-05', '2027-01').shiftedYear, true, 'year shift is flagged');
eq(normalizeCalendarDate('January 5, 2027', '2027-01').iso, '2027-01-05', 'written month-name dates parse');
eq(normalizeCalendarDate('1/5/2027', '2027-01').iso, '2027-01-05', 'US numeric dates parse');
eq(normalizeCalendarDate('2026-12-05', '2027-01').iso, '2026-12-05', 'a December date is not year-shifted into January');
eq(normalizeCalendarDate('2026-12-05', '2027-01').shiftedYear, false, 'a different month is not marked as a year shift');

eq(extractCalendarRows(planFor('2027-01')).key, 'array', 'a top-level array is a campaign list');
eq(extractCalendarRows({ sends: planFor('2027-01') }).key, 'sends', 'alternative key "sends" is accepted');
eq(extractCalendarRows({ calendar: { campaigns: planFor('2027-01') } }).key, 'calendar.campaigns', 'nested calendar.campaigns is accepted');

{
  const v = validPlan({ campaigns: planFor('2027-01') }, '2027-01');
  eq(v.length, 15, 'a clean 2027-01 plan is accepted');
  ok(v.every((c) => c.date.startsWith('2027-01')), 'accepted dates stay in 2027-01');
}
{
  // The Kaia failure mode: the model dated everything in 2026-01 for a 2027-01 calendar.
  const v = validPlan({ campaigns: planFor('2026-01') }, '2027-01');
  eq(v.length, 15, '2026-01 dates for an explicit 2027-01 month are accepted');
  ok(v.every((c) => c.date.startsWith('2027-01')), 'shifted dates become 2027-01');
  const d = diagnoseCalendar({ campaigns: planFor('2026-01') }, '2027-01');
  eq(d.shiftedYear, 15, 'diagnose records 15 year-shifted dates');
  eq(d.errors.length, 0, 'a year-shifted but otherwise clean plan has no errors');
}
{
  const unpadded = days.map((d, i) => row('2027-1-' + d, i));
  const v = validPlan({ campaigns: unpadded }, '2027-01');
  eq(v.length, 15, 'unpadded 2027-1-N dates are accepted');
  ok(v.every((c) => /^\d{4}-\d{2}-\d{2}$/.test(c.date)), 'accepted dates are zero-padded ISO');
}
{
  const v = validPlan(planFor('2027-01'), '2027-01');
  eq(v.length, 15, 'a top-level array plan is accepted');
}
{
  const v = validPlan({ sends: planFor('2027-01') }, '2027-01');
  eq(v.length, 15, 'a "sends" key is accepted');
}
assert.equal(validPlan({ campaigns: planFor('2026-12') }, '2027-01'), null, 'December dates are rejected for a January calendar');
n++; console.log('ok - December dates are rejected for a January calendar');
assert.equal(validPlan({ campaigns: [{ date: 'nope', theme: 'X' }] }, '2027-01'), null, 'junk dates are rejected');
n++; console.log('ok - junk dates are rejected');
{
  const d = diagnoseCalendar({ foo: 1 }, '2027-01');
  ok(d.rows == null && d.errors.some((e) => /no campaign list/i.test(e)), 'a JSON object with no list is diagnosed');
}

// Repair prompt names the month, year, and the validation errors
{
  const prompt = calendarRepairPrompt({ month: '2027-01', errors: ['kept 0 unique in-month dated themes (need 15 in 2027-01)'], previous: { dates: ['2026-01-01', '2026-01-03'] } });
  ok(/2027-01/.test(prompt) && /January 2027/.test(prompt), 'repair prompt states the exact month and year');
  ok(/2026-01/.test(prompt), 'repair prompt warns against the previous year');
  ok(/kept 0 unique/.test(prompt), 'repair prompt lists the validation errors');
  ok(/2026-01-01/.test(prompt), 'repair prompt shows the dates that came back');
}

// resolve: first pass succeeds, no repair call
{
  let calls = [];
  const seed = planCalendar({ year: 2027, month: 1, brand: 'Kaia Naturals', products: ['THE BODY REFRESH'] });
  const out = await resolveCampaignCalendar({
    month: '2027-01',
    seed,
    ask: async (kind) => { calls.push(kind); return { campaigns: planFor('2027-01') }; },
  });
  eq(out.source, 'ai', 'a valid first pass is used as the AI plan');
  eq(calls.join(','), 'initial', 'a valid first pass does not call the repair prompt');
  eq(out.fallback, false, 'a valid first pass is not a seed fallback');
  eq(out.rows.length, 15, 'AI plan has 15 sends');
}

// resolve: first fail (wrong shape), repair returns 2026 dates that we accept after a year shift
{
  let calls = [];
  const seed = planCalendar({ year: 2027, month: 1, brand: 'Kaia Naturals', products: ['THE BODY REFRESH'] });
  const out = await resolveCampaignCalendar({
    month: '2027-01',
    seed,
    ask: async (kind) => {
      calls.push(kind);
      if (kind === 'initial') return { nope: true };
      return { campaigns: planFor('2026-01') };
    },
  });
  eq(out.source, 'ai-repair', 'a repaired plan is used when the first pass fails');
  eq(calls.join(','), 'initial,repair', 'repair is attempted exactly once');
  ok(out.rows.every((c) => c.date.startsWith('2027-01')), 'repaired 2026 dates are shifted into 2027-01');
  eq(out.diagnostic.attempts.length, 2, 'diagnostic records both attempts');
}

// resolve: both AI passes fail, seed is used, job would continue
{
  let calls = [];
  const seed = planCalendar({ year: 2027, month: 1, brief: '', brand: 'Kaia Naturals', products: ['THE BODY REFRESH', 'CHARCOAL DEODORANT'] });
  const out = await resolveCampaignCalendar({
    month: '2027-01',
    seed,
    usage: { error: 'bad JSON' },
    ask: async (kind) => { calls.push(kind); return { campaigns: [{ date: 'nope', theme: 'X' }] }; },
  });
  eq(out.source, 'seed', 'a failed AI calendar falls back to the seed');
  eq(out.fallback, true, 'seed fallback is flagged');
  eq(calls.join(','), 'initial,repair', 'seed is used only after one repair attempt');
  eq(out.rows.length, 15, 'seed fallback still has 15 sends');
  ok(out.rows.every((c) => c.date.startsWith('2027-01')), 'seed dates are in 2027-01');
  const text = out.rows.map((c) => c.theme + ' ' + c.angle).join(' | ');
  ok(!/our best seller/i.test(text), 'seed fallback does not say "our best seller"');
  ok(/THE BODY REFRESH|CHARCOAL DEODORANT|Kaia Naturals/i.test(text), 'seed fallback names real products');
  eq(out.diagnostic.usage_error, 'bad JSON', 'diagnostic keeps the model error');
  ok(out.diagnostic.attempts.every((a) => a.accepted === false), 'diagnostic marks both AI attempts as rejected');
}

// resolve: no seed and unusable AI returns null rather than throwing
{
  const out = await resolveCampaignCalendar({
    month: '2027-01',
    seed: { campaigns: [] },
    ask: async () => null,
  });
  eq(out.rows, null, 'without a seed, an unusable plan returns null (caller may throw)');
  eq(out.source, 'none', 'without a seed, source is none');
  eq(out.fallback, false, 'a missing seed is not reported as a seed fallback');
}

// offer rows on a seed are still rewritten by dropOfferRows
{
  const rows = dropOfferRows(planFor('2027-01').map((r, i) => i === 0 ? { ...r, theme: 'Last call 10% off', angle: 'Use code KAIA10' } : r));
  ok(rows[0].offer_row_rewritten && !/10%\s*off|KAIA10/i.test(rows[0].theme + rows[0].angle), 'seed offer rows are rewritten before they ship');
}

console.log(n + ' passing');
