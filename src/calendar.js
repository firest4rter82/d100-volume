// Brief-driven campaign calendar. The brief's angles come first, then dates that matter to this brand's
// niche and audience, then evergreen brand sends (best seller, reviews, how it's made, founder, FAQ).
// Major retail holidays are generally eligible for DTC brands. Niche or cultural holidays are only
// used when the brief or the brand actually fits them (no Hanukkah for a deodorant brand).
// No day is off limits: holidays and eves are good send days.
import { suggestLayout, LAYOUTS } from './campaigns-v2.js';

import { resolveCampaignProduct, productsNamed } from './design/library/product-copy.js';
export const SENDS_PER_MONTH = 15;
const MAX_MOMENTS = 6;

// --- angles the owner writes in a brief -> themes we can build sends around ---
const T = (theme, angle, tag, layout) => ({ theme, angle, tag, layout });
export const ANGLES = [
  { key: 'newyear', label: 'New year / resolutions', re: /new\s*year|resolution|fresh start|january|prepar\w*\s+(yourself\s+)?for\s+the\s+(new\s+)?year|end of the year|year[- ]end/i,
    themes: [T('New year, new routine', 'Start the year with {p1}: one simple habit that sticks', 'moment', 'seasonal'), T('Resolution-ready', 'Set a goal you will actually keep, with {p1} in your bag', 'product', 'edu-infographic'), T('Prep for the new year', 'Restock now so January starts ready, led by {p2}', 'product', 'refill')] },
  { key: 'gifting', label: 'Gifting', re: /\bgift|christmas|holiday|stocking|present\b/i,
    themes: [T('The gift guide', 'Gifts for {aud}, sorted by who you are buying for, led by {p1}', 'moment', 'gift-guide'), T('Stocking stuffers', 'Small gifts that get used every day: {p2}', 'moment', 'gift-guide'), T('Gifts she will actually use', 'Why {p1} beats another candle', 'product', 'comparison')] },
  { key: 'active', label: 'Athletes / active lifestyle', re: /athlet|marathon|\brun(s|ner|ners|ning)?\b|active|workout|gym|sport|fitness|train(ing)?\b|sweat|people (that|who) move|in shape/i,
    themes: [T('Built for the long run', 'Made by an athlete for {aud} who move, starring {p1}', 'proof', 'founder-pick'), T('Sweat-tested', 'What happens to {p1} on a hard training day', 'product', 'product-spotlight'), T('Gym bag essentials', 'The kit that keeps up with your training, {p1} plus {p2}', 'product', 'pairing')] },
  { key: 'ingredients', label: 'Clean, healthy ingredients', re: /ingredient|\bclean\b|natural|healthy|non[- ]?toxic|aluminum|good for (your|the) body|\bsafe\b/i,
    themes: [T("What's inside (and what's not)", 'Every ingredient in {p1}, explained', 'product', 'edu-infographic'), T('Myth vs fact', 'What people get wrong about {cat}', 'proof', 'myth-faq')] },
  { key: 'founder', label: 'Founder story', re: /founder|her story|his story|started (the|this) brand/i,
    themes: [T('Why we started', "The founder's story, and why {brand} exists", 'proof', 'founder-pick')] },
  { key: 'selfcare', label: 'Self-care / wellness', re: /self[- ]?care|wellness|sleep|stress|ritual|mindful/i,
    themes: [T('Your reset ritual', 'Five minutes for yourself with {p1}', 'product', 'recipe-howto')] },
  { key: 'sustain', label: 'Sustainability', re: /sustainab|eco[- ]|planet|plastic[- ]free|refill|recycl/i,
    themes: [T('Less waste, same results', 'How {p1} cuts what you throw away', 'product', 'comparison')] },
  { key: 'hosting', label: 'Cooking / hosting', re: /recipe|cook|kitchen|hosting|dinner|chef/i,
    themes: [T('Holiday hosting', 'Host with {p1}: the easy way', 'moment', 'recipe-howto')] },
];
const AUDIENCE = [[/women|\bher\b|girls|ladies/i, 'her'], [/\bmen\b|\bhim\b|guys/i, 'him'], [/kids|parents|moms?\b|mothers/i, 'busy parents']];

export function briefAngles(brief = '') {
  const s = String(brief || '');
  return ANGLES.map(a => ({ a, at: s.search(a.re) })).filter(x => x.at >= 0).sort((x, y) => x.at - y.at).map(x => x.a);
}
export function audienceOf(text = '') { for (const [re, a] of AUDIENCE) if (re.test(text)) return a; return ''; }

// --- dates that matter, with what makes them relevant (angle keys, niche keys, or 'retail' for major DTC holidays) ---
const M = (day, theme, angle, tag, need) => ({ day, theme, angle, tag, need });
export const MOMENTS = {
  1: [
    M(1, "New Year's Day", 'Day one of the new routine with {p1}', 'moment', ['retail', 'newyear', 'active', 'selfcare']),
    M(['nth', 1, 3], 'Blue Monday week', 'A small pick-me-up for the gloomiest week', 'moment', ['selfcare']),
    M(['nth', 5, 2], "Quitters' day", 'Most resolutions fade by now. Here is how to keep yours', 'moment', ['newyear', 'active']),
    M(['lunar'], 'Lunar New Year', 'A fresh start and a gift for the new year', 'moment', ['lunar']),
  ],
  2: [
    M(10, "Valentine's shipping cutoff", 'Order today to get it by the 14th', 'ship', ['retail', 'gifting']),
    M(13, "Galentine's", 'Gifts for your people, not only a date', 'moment', ['gifting', 'selfcare', 'iwd']),
    M(14, "Valentine's Day", 'Gifts for your Valentine, or yourself', 'moment', ['retail', 'gifting', 'selfcare']),
    M(['nth', 1, 3], "Presidents' Day", 'A long-weekend offer', 'moment', ['retail', 'sale']),
    M(['nth', 0, 2], 'Big game Sunday', 'Hosting picks for game day, led by {p1}', 'moment', ['food', 'hosting']),
    M(['lunar'], 'Lunar New Year', 'A fresh start and a gift for the new year', 'moment', ['lunar']),
  ],
  3: [
    M(8, "International Women's Day", 'Celebrating the women who wear and make {brand}', 'moment', ['iwd']),
    M(17, "St. Patrick's Day", 'A little luck, and a reason to gather', 'moment', ['stpatrick', 'food', 'hosting']),
    M(['season', 'spring'], 'First day of spring', 'The spring reset with {p1}', 'moment', ['selfcare', 'active', 'beauty', 'sustain']),
    M(['easter', -5], 'Easter shipping cutoff', 'Order today to get it by Easter', 'ship', ['retail', 'gifting']),
    M(['easter', 0], 'Easter', 'A spring table and a little something extra, led by {p1}', 'moment', ['retail', 'gifting', 'food', 'hosting']),
  ],
  4: [
    M(['easter', -5], 'Easter shipping cutoff', 'Order today to get it by Easter', 'ship', ['retail', 'gifting']),
    M(['easter', 0], 'Easter', 'A spring table and a little something extra, led by {p1}', 'moment', ['retail', 'gifting', 'food', 'hosting']),
    M(22, 'Earth Day', 'A greener routine with {p1}', 'moment', ['sustain']),
  ],
  5: [
    M(5, 'Cinco de Mayo', 'A table worth gathering around, led by {p1}', 'moment', ['food', 'hosting']),
    M(['after', ['nth', 0, 2], -5], "Mother's Day shipping cutoff", 'Order today to get it to mom on time', 'ship', ['retail', 'gifting']),
    M(['nth', 0, 2], "Mother's Day", 'Gifts for mom', 'moment', ['retail', 'gifting']),
    M(['last', 1], 'Memorial Day', 'The long weekend starts here, with {p1}', 'moment', ['retail', 'active']),
  ],
  6: [
    M(['after', ['nth', 0, 3], -5], "Father's Day shipping cutoff", 'Order today to get it to dad on time', 'ship', ['retail', 'gifting']),
    M(['nth', 0, 3], "Father's Day", 'Gifts for dad', 'moment', ['retail', 'gifting']),
    M(15, 'Pride', 'A stand-with-you send from {brand}', 'moment', ['pride']),
    M(19, 'Juneteenth', 'Honoring the day, with care', 'moment', ['juneteenth']),
    M(['season', 'summer'], 'First day of summer', 'Summer-ready with {p1}', 'moment', ['active', 'selfcare']),
  ],
  7: [
    M(2, 'July 4th shipping cutoff', 'Order today to have it for the long weekend', 'ship', ['retail', 'gifting']),
    M(4, 'July 4th', 'The long weekend, stocked with {p1}', 'moment', ['retail', 'food', 'hosting', 'active']),
    M(15, 'Summer sale', 'A mid-summer offer on {p1}', 'moment', ['retail', 'sale']),
  ],
  8: [
    M(['nth', 1, 2], 'Back to school', 'A new-season routine, led by {p1}', 'moment', ['retail', 'school']),
    M(26, 'National Dog Day', 'For the pets in the family, and the people who love them', 'moment', ['pets']),
  ],
  9: [
    M(['nth', 1, 1], 'Labor Day', 'The last long weekend of summer, with {p1}', 'moment', ['retail', 'active', 'food', 'hosting']),
    M(['season', 'fall'], 'First day of fall', 'The fall reset with {p1}', 'moment', ['selfcare', 'active', 'beauty']),
  ],
  10: [
    M(15, 'BFCM early access', 'Get on the list before Black Friday', 'moment', ['retail', 'sale']),
    M(24, 'Halloween shipping cutoff', 'Order today to have it by the 31st', 'ship', ['retail', 'gifting']),
    M(29, 'National Cat Day', 'For the pets in the family, and the people who love them', 'moment', ['pets']),
    M(31, 'Halloween', 'A treat for {aud}, led by {p1}', 'moment', ['retail', 'gifting']),
  ],
  11: [
    M(11, "Singles' Day", '11.11: a treat for yourself', 'moment', ['selfcare', 'gifting']),
    M(11, 'Veterans Day', 'A thank-you on Veterans Day', 'moment', ['veteran']),
    M(['nth', 4, 4], 'Thanksgiving', 'Thank you, from {brand}', 'moment', ['retail', 'hosting', 'founder', 'food']),
    M(['after', ['nth', 4, 4], 1], 'Black Friday', 'The biggest offer of the year', 'moment', ['retail', 'sale']),
    M(['after', ['nth', 4, 4], 2], 'Small Business Saturday', 'Shop small, from {brand}', 'moment', ['retail']),
    M(['after', ['nth', 4, 4], 4], 'Cyber Monday', 'Last call on the Black Friday offer', 'ship', ['retail', 'sale']),
    M(['after', ['nth', 4, 4], 5], 'Giving Tuesday', 'A give-back send', 'moment', ['giveback']),
    M(['hanukkah'], 'Hanukkah', 'Eight nights of picks', 'moment', ['hanukkah']),
  ],
  12: [
    M(['after', ['nth', 4, 4, 11], 5], 'Giving Tuesday', 'A give-back send', 'moment', ['giveback']),
    M(['hanukkah'], 'Hanukkah', 'Eight nights of picks', 'moment', ['hanukkah']),
    M(15, 'Christmas shipping cutoff', 'Order by today to get it before Christmas', 'ship', ['retail', 'gifting']),
    M(21, 'Last-minute gifts', 'A gift that still arrives in time', 'ship', ['retail', 'gifting']),
    M(['season', 'winter'], 'Winter solstice', 'The longest night: slow down with {p1}', 'moment', ['selfcare']),
    M(24, 'Christmas Eve', 'A thank-you note from the founder', 'moment', ['retail', 'gifting', 'founder']),
    M(25, 'Christmas Day', 'A Christmas Day send, led by {p1}', 'moment', ['retail', 'gifting']),
    M(26, 'After-Christmas restock', 'Treat yourself after giving to everyone else', 'product', ['retail', 'gifting', 'sale']),
    M(28, 'Your year in review', 'What our community loved most this year', 'proof', ['*']),
    M(31, "New Year's Eve", 'Set your first goal of the year', 'moment', ['retail', 'newyear', 'active']),
  ],
};
const EVERGREEN = [
  T('Best seller spotlight', 'Why people reorder {p1}', 'product', 'bestseller'),
  T('In their words', 'Real customer reviews, start to finish', 'proof', 'reviews'),
  T("How it's made", 'The process behind {p2}', 'product', 'edu-infographic'),
  T('Your questions, answered', 'The FAQ email, answered by the team', 'proof', 'myth-faq'),
  T('Build your routine', 'Pair {p1} with {p2}', 'product', 'pairing'),
  T('Running low?', 'An easy reorder before you run out', 'product', 'refill'),
  T('Behind the brand', 'Meet the team behind {brand}', 'proof', 'founder-pick'),
  T('Community picks', 'What {aud2} in our community reach for most', 'proof', 'community'),
  T('How to use it', 'Get the most out of {p1}, step by step', 'product', 'recipe-howto'),
  T('The starter kit', 'New here? Start with {p1}', 'product', 'product-spotlight'),
  T('Why it works', 'The thinking behind {p2}', 'product', 'edu-infographic'),
  T('Us vs the usual', 'How {p1} compares to what most people use', 'product', 'comparison'),
  T('Top-rated picks', 'The products with the best reviews right now', 'proof', 'reviews'),
  T('Spotlight: {p3}', 'A closer look at {p3}', 'product', 'product-spotlight'),
  T('A note from the founder', 'Why {brand} does it this way', 'proof', 'founder-pick'),
];

// never the same layout twice in a row; swap to a neutral (non-sale) layout
const NEUTRAL = ['product-spotlight', 'reviews', 'edu-infographic', 'community', 'bestseller', 'pairing', 'seasonal', 'comparison'];
export function noRepeatLayouts(rows) {
  const out = rows.map(r => ({ ...r }));
  for (let i = 1; i < out.length; i++) if (out[i].layout === out[i - 1].layout) out[i].layout = NEUTRAL.find(l => l !== out[i - 1].layout && l !== out[i + 1]?.layout) || 'product-spotlight';
  return out;
}

// First night of Hanukkah and Lunar New Year, 2020–2040 (Gregorian).
const HANUKKAH = { 2020: '12-10', 2021: '11-28', 2022: '12-18', 2023: '12-07', 2024: '12-25', 2025: '12-14', 2026: '12-04', 2027: '12-25', 2028: '12-12', 2029: '12-01', 2030: '12-20', 2031: '12-09', 2032: '11-27', 2033: '12-16', 2034: '12-06', 2035: '12-25', 2036: '12-13', 2037: '12-02', 2038: '12-20', 2039: '12-09', 2040: '11-28' };
const LUNAR = { 2020: '01-25', 2021: '02-12', 2022: '02-01', 2023: '01-22', 2024: '02-10', 2025: '01-29', 2026: '02-17', 2027: '02-06', 2028: '01-26', 2029: '02-13', 2030: '02-03', 2031: '01-23', 2032: '02-11', 2033: '01-31', 2034: '02-19', 2035: '02-08', 2036: '01-26', 2037: '02-15', 2038: '02-04', 2039: '01-24', 2040: '02-12' };

// Anonymous Gregorian computus (Western Easter Sunday).
export function easterSunday(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

// Northern-hemisphere equinox/solstice as a US/Eastern calendar date (Meeus polynomials).
function seasonDate(year, kind) {
  const Y = (year - 2000) / 1000;
  const jde = {
    spring: 2451623.80984 + 365242.37404 * Y + 0.05169 * Y * Y - 0.00411 * Y * Y * Y - 0.00057 * Y * Y * Y * Y,
    summer: 2451716.56767 + 365241.62603 * Y + 0.00325 * Y * Y + 0.00888 * Y * Y * Y - 0.00030 * Y * Y * Y * Y,
    fall: 2451810.21715 + 365242.01767 * Y - 0.11575 * Y * Y + 0.00337 * Y * Y * Y + 0.00078 * Y * Y * Y * Y,
    winter: 2451900.05952 + 365242.74049 * Y - 0.06223 * Y * Y - 0.00823 * Y * Y * Y + 0.00032 * Y * Y * Y * Y,
  }[kind];
  const instant = new Date((jde - 2440587.5) * 86400000);
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(instant);
  const get = (t) => +parts.find(p => p.type === t).value;
  return new Date(Date.UTC(get('year'), get('month') - 1, get('day')));
}

function tableDate(year, table, fallbackMonth, fallbackDay) {
  const md = table[year];
  return md ? new Date(`${year}-${md}T00:00:00Z`) : new Date(Date.UTC(year, fallbackMonth, fallbackDay));
}

function resolve(y, m, rule) {
  if (typeof rule === 'number') return new Date(Date.UTC(y, m - 1, Math.min(rule, new Date(Date.UTC(y, m, 0)).getUTCDate())));
  if (rule[0] === 'nth') { const mo = rule[3] || m; const d = new Date(Date.UTC(y, mo - 1, 1)); const off = (rule[1] - d.getUTCDay() + 7) % 7; return new Date(Date.UTC(y, mo - 1, 1 + off + 7 * (rule[2] - 1))); }
  if (rule[0] === 'last') { const d = new Date(Date.UTC(y, m, 0)); const off = (d.getUTCDay() - rule[1] + 7) % 7; return new Date(Date.UTC(y, m - 1, d.getUTCDate() - off)); }
  if (rule[0] === 'easter') { const e = easterSunday(y); e.setUTCDate(e.getUTCDate() + rule[1]); return e; }
  if (rule[0] === 'season') return seasonDate(y, rule[1]);
  if (rule[0] === 'hanukkah') return tableDate(y, HANUKKAH, 11, 7);
  if (rule[0] === 'lunar') return tableDate(y, LUNAR, 1, 1);
  if (rule[0] === 'after') { const d = resolve(y, m, rule[1]); d.setUTCDate(d.getUTCDate() + rule[2]); return d; }
  return new Date(Date.UTC(y, m - 1, 1));
}
const iso = (d) => d.toISOString().slice(0, 10);

function momentKeys(text, angles) {
  const keys = new Set(angles.map(a => a.key));
  keys.add('retail'); // major US retail holidays are generally eligible for DTC brands
  if (/give back|giving tuesday|charity|donat|nonprofit/i.test(text)) keys.add('giveback');
  if (/hanukkah|chanukah|jewish/i.test(text)) keys.add('hanukkah');
  if (/\bsale\b|black friday|cyber|discount|% off|percent off/i.test(text)) keys.add('sale');
  if (/juneteenth|emancipation|black[- ]owned/i.test(text)) keys.add('juneteenth');
  if (/st\.?\s*patrick|irish|\bpub food\b/i.test(text)) keys.add('stpatrick');
  if (/international women'?s day|\biwd\b|women'?s history|women[- ]owned/i.test(text) || audienceOf(text) === 'her') keys.add('iwd');
  if (/\bpet\b|pets|dog|cat|puppy|kitten/i.test(text)) keys.add('pets');
  if (/beauty|skincare|skin care|makeup|cosmetic/i.test(text)) keys.add('beauty');
  if (/food|pantry|olive|grocery|snack|wine|bake|brunch/i.test(text)) keys.add('food');
  if (/veteran|military|armed forces|american[- ]made|patriotic/i.test(text)) keys.add('veteran');
  if (/back to school|student|teacher|classroom/i.test(text)) keys.add('school');
  if (/pride|\blgbtq|\bqueer\b/i.test(text)) keys.add('pride');
  if (/lunar new year|chinese new year|vietnamese new year|korean new year|\bcny\b|tet\b/i.test(text)) keys.add('lunar');
  return keys;
}

export function allMoments(year, month) {
  return (MOMENTS[month] || [])
    .map(mo => ({ date: iso(resolve(year, month, mo.day)), theme: mo.theme, angle: mo.angle, tag: mo.tag, need: mo.need }))
    .filter(mo => +mo.date.slice(5, 7) === month);
}

export function relevantMoments(year, month, text, angles) {
  const keys = momentKeys(text, angles);
  const order = angles.map(a => a.key);
  const score = (mo) => mo.need.includes('*') ? 99 : Math.min(...mo.need.filter(k => keys.has(k)).map(k => order.indexOf(k) < 0 ? 50 : order.indexOf(k)));
  return allMoments(year, month)
    .filter(mo => mo.need.includes('*') || mo.need.some(k => keys.has(k)))
    .sort((a, b) => score(a) - score(b))
    .map(({ need, ...mo }) => mo);
}

const WEEKEND_RE = /recipe|cook|kitchen|hosting|dinner|chef|food|pantry|olive|wine|hobby|weekend|garden|craft|bake|picnic|brunch|entertaining/;
export function preferredWeekdays(text = '', angles = []) {
  const keys = new Set(angles.map(a => a.key));
  if (keys.has('hosting') || WEEKEND_RE.test(text)) return [0, 5, 6]; // Sun, Fri, Sat
  return [0, 2, 4]; // Sun, Tue, Thu — typical DTC
}

// Weekday-aware send dates, spread evenly across the month. Dates shift as weekdays move month to month.
export function sendDates(year, month, opts = {}) {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const prefer = new Set(opts.prefer || [0, 2, 4]);
  const taken = new Set((opts.avoid || []).map(d => +String(d).slice(-2)));
  const count = Math.max(0, opts.count ?? SENDS_PER_MONTH);
  const weekday = (day) => new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const score = (day) => {
    if (taken.has(day)) return -Infinity;
    const w = weekday(day);
    if (prefer.has(w)) return 3;
    if ([...prefer].some(p => Math.min((w - p + 7) % 7, (p - w + 7) % 7) === 1)) return 1;
    return 0;
  };
  if (!count) return [];
  const targets = count === 1 ? [Math.ceil(last / 2)] : Array.from({ length: count }, (_, i) => 1 + Math.round(i * (last - 1) / (count - 1)));
  const used = new Set();
  const chosen = [];
  for (const t of targets) {
    let best = null, bestKey = null;
    for (let d = 1; d <= last; d++) {
      if (used.has(d) || taken.has(d)) continue;
      const dist = Math.abs(d - t), sc = score(d);
      // Within 2 days, preferred weekdays win; otherwise stay close to the even-spread target.
      const key = [dist <= 2 ? 0 : dist, -sc, dist];
      if (!bestKey || key[0] < bestKey[0] || (key[0] === bestKey[0] && (key[1] < bestKey[1] || (key[1] === bestKey[1] && key[2] < bestKey[2])))) { bestKey = key; best = d; }
    }
    if (best != null) { chosen.push(best); used.add(best); }
  }
  return chosen.sort((a, b) => a - b).map(d => iso(new Date(Date.UTC(year, month - 1, d))));
}

export function planCalendar({ year, month, brief = '', notes = '', brand = '', products = [], category = '', intelText = '' }) {
  const text = [brief, notes, intelText].join('\n');
  const angles = briefAngles(text);
  const aud = audienceOf(text);
  const audWord = aud === 'her' ? 'women' : aud === 'him' ? 'men' : aud || 'everyone';
  const named = products.map((x) => String(x || '').trim()).filter(Boolean);
  const hero = named[0] || (brand && String(brand).trim()) || 'the hero product';
  const n = [hero, named[1] || hero, named[2] || named[1] || hero];
  const fill = (s) => String(s).replace(/\{p1\}/g, n[0]).replace(/\{p2\}/g, n[1]).replace(/\{p3\}/g, n[2])
    .replace(/\{brand\}/g, brand || 'the brand').replace(/\{aud\}/g, aud ? (aud === 'her' ? 'her' : aud) : 'everyone on your list').replace(/\{aud2\}/g, audWord).replace(/\{cat\}/g, category || n[0]);
  const out = new Map(); // date -> send
  const used = new Set();
  const add = (date, s, source) => { if (out.has(date) || used.has(s.theme)) return false; out.set(date, { date, theme: fill(s.theme), angle: fill(s.angle), tag: s.tag, layout: s.layout || null, source }); used.add(s.theme); return true; };
  // 1) dated moments that fit this brand/brief, on their real dates (best-matching first)
  const moments = relevantMoments(year, month, text, angles).slice(0, MAX_MOMENTS);
  for (const mo of moments) {
    let d = mo.date; if (out.has(d)) { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); d = iso(x); }
    if (+d.slice(5, 7) === month) add(d, mo, 'moment');
  }
  // remaining sends: weekday-aware dates spread through the month. Adjacent to a holiday is allowed
  // (Christmas Eve, Christmas Day, New Year's Eve can all be send days). One send per date only.
  const dates = sendDates(year, month, { prefer: preferredWeekdays(text, angles), avoid: [...out.keys()], count: SENDS_PER_MONTH - out.size });
  const free = () => dates.filter(d => !out.has(d));
  const queues = angles.map(a => [...a.themes]);
  const evergreenMin = angles.length ? 3 : SENDS_PER_MONTH; // always leave room for proof/product sends
  let guard = 0;
  while (queues.some(q => q.length) && free().length > evergreenMin && guard++ < 40) {
    for (const q of queues) { const s = q.shift(); if (s && free().length > evergreenMin) add(free()[0], s, 'brief'); }
  }
  // 3) evergreen brand sends fill the rest
  for (const s of EVERGREEN) { if (!free().length) break; add(free()[0], s, 'brand'); }
  let rows = [...out.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(0, SENDS_PER_MONTH);
  rows = rows.map((r) => ({ ...r, layout: r.layout && LAYOUTS.includes(r.layout) ? r.layout : suggestLayout(r), image: null }));
  rows = noRepeatLayouts(rows);
  return { campaigns: rows, angles: angles.map(a => a.label), audience: audWord, moments: moments.map(m => m.theme) };
}

// AI planning prompt: refine the seed with the brand's ICP, products and niche dates. Brief angles win.
export function calendarPrompt({ month, brandBrief, pack, profile = null, extra = '' }) {
  const cat = profile && profile.hasProducts ? `\nCATALOGUE (the ONLY products this brand sells): ${JSON.stringify((profile.names || []).slice(0, 14))}. Category: ${profile.category || 'see products'}.\nPRODUCT FACTS (what each product really is, from its own description): ${JSON.stringify((profile.docs || []).slice(0, 14).map((d) => ({ name: d.name, is: String(d.type || d.category || '').slice(0, 40), what: String(d.description || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 110) })))}.\nA product's NAME is not what it is: read its facts (a skincare product called 'caffeine reset' is skincare, never a tea or drink; a 'honey' lip balm is a lip balm, not food). Every angle names one of these real products (or the category by what it really is) and what it does for the buyer. Never borrow tropes from a category the brand does not sell (cleanser, moisturizer, mask, serum, "new skin", skincare routines) unless it is in the list above. A deodorant brand talks about deodorant, underarm care, body odour and its actual products.` : '';
  return `Plan a ${SENDS_PER_MONTH}-send email campaign calendar for ${month} for this brand.
Read the BRAND BRIEF first. It is DeepSeek's deep read of this brand: who buys (ICP), what they care about, how they talk, the brand story, proof, hero product and the moments that matter to them. Every theme and angle must come from that brief and from this brand's real products. Do not fall back to generic retail themes unless the brief supports them.
Dates: pick the days that fit this audience and niche. Holidays and seasonal moments are fair game when they truly matter to this ICP (for a running brand, New Year is about new runs and new routines; for a gift brand, the gift season). Nothing is off limits, including Christmas Eve and New Year's Eve. Tuesday, Thursday and Sunday suit most DTC brands; weekends suit food, hosting and hobby brands. Spread the sends across the month. One send per date, never two on the same day.
Mix the angles across the month: founder story, product education, routine or how-to, real customer proof and reviews, objections answered, the product in daily life. The welcome discount (any "% off" or code in the offer) belongs to the welcome flow only: no send is built around it (no "X% off" reminders, last calls or codes). Campaigns are regular sends about the product, the ICP and the moment.
Keep dates inside ${month}, one send per date, sorted. Mix layouts and never repeat a layout back-to-back. Layouts: ${LAYOUTS.join(', ')}.
Return JSON: { "campaigns": [ { "date":"YYYY-MM-DD", "theme":"short calendar title", "angle":"one line: what the send says and which real product leads it (name it)", "product":"the ONE catalogue product this send is about, copied exactly from the CATALOGUE list (read its description: what it is, what it does, its benefits, and pick the product whose benefits fit this theme and angle)", "product_why":"one short phrase from that product's description or benefits that ties it to this angle", "tag":"moment|product|proof|ship", "layout":"one of the layouts" } ] } with exactly ${SENDS_PER_MONTH} items.
${cat}${extra ? '\n' + extra + '\n' : ''}
BRAND BRIEF:\n${JSON.stringify(brandBrief)}
Brand context (offer, products, facts):\n${JSON.stringify(pack)}`;
}
// Accept the AI plan only if it is a clean calendar inside the month; otherwise the caller keeps the seed.
export function validPlan(plan, month, seed) {
  const { rows } = diagnoseCalendar(plan, month);
  return rows;
}

const CALENDAR_KEYS = ['campaigns', 'sends', 'calendar', 'plan', 'rows', 'emails', 'items', 'dates'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTH_RE = /^(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)$/i;
const MONTH_IX = { jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12 };

export function monthLabel(month) {
  const [y, m] = String(month || '').split('-');
  const name = MONTH_NAMES[(+m || 0) - 1];
  return name && y ? name + ' ' + y : String(month || '');
}

function isValidIsoDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const dt = new Date(iso + 'T00:00:00Z');
  return dt.getUTCFullYear() === +iso.slice(0, 4) && dt.getUTCMonth() + 1 === +iso.slice(5, 7) && dt.getUTCDate() === +iso.slice(8, 10);
}

// Pad 2027-1-5, shift the right month in the wrong year (2026-01-05 -> 2027-01-05 when month is 2027-01),
// and parse a few common written forms. Returns { iso, padded, shiftedYear } or null.
export function normalizeCalendarDate(raw, month) {
  const target = String(month || '');
  const targetYear = target.slice(0, 4);
  const targetMo = target.slice(5, 7);
  const s = String(raw == null ? '' : raw).trim();
  if (!s) return null;
  let y, mo, d, padded = false, shiftedYear = false;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) {
    y = m[1]; mo = m[2].padStart(2, '0'); d = m[3].padStart(2, '0');
    padded = m[2].length < 2 || m[3].length < 2;
  } else {
    m = s.match(/^(\d{1,2})[\/](\d{1,2})[\/](\d{4})$/);
    if (m) { mo = m[1].padStart(2, '0'); d = m[2].padStart(2, '0'); y = m[3]; padded = true; }
  }
  if (!y) {
    m = s.match(/^([A-Za-z]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/) || s.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\.?\s+(\d{4})$/);
    if (m) {
      const a = m[1], b = m[2], c = m[3];
      if (MONTH_RE.test(a)) { mo = String(MONTH_IX[a.toLowerCase()]).padStart(2, '0'); d = String(b).padStart(2, '0'); y = c; }
      else if (MONTH_RE.test(b)) { mo = String(MONTH_IX[b.toLowerCase()]).padStart(2, '0'); d = String(a).padStart(2, '0'); y = c; }
      padded = true;
    }
  }
  if (!y || !mo || !d) return null;
  if (mo === targetMo && /^\d{4}$/.test(targetYear) && y !== targetYear) { y = targetYear; shiftedYear = true; }
  const iso = y + '-' + mo + '-' + d;
  if (!isValidIsoDate(iso)) return null;
  return { iso, padded, shiftedYear };
}

export function extractCalendarRows(plan) {
  if (Array.isArray(plan)) return { rows: plan, key: 'array' };
  if (!plan || typeof plan !== 'object') return { rows: null, key: null };
  for (const k of CALENDAR_KEYS) {
    if (Array.isArray(plan[k])) return { rows: plan[k], key: k };
    if (plan[k] && typeof plan[k] === 'object' && !Array.isArray(plan[k])) {
      for (const k2 of CALENDAR_KEYS) if (Array.isArray(plan[k][k2])) return { rows: plan[k][k2], key: k + '.' + k2 };
    }
  }
  return { rows: null, key: null, keys: Object.keys(plan).slice(0, 12) };
}

// Normalise a model response into 15 unique in-month rows, or explain why it cannot be used.
export function diagnoseCalendar(plan, month) {
  const errors = [];
  const extracted = extractCalendarRows(plan);
  const raw = extracted.rows;
  const dates = [];
  if (!raw) {
    errors.push(plan == null ? ( 'no calendar JSON' ) : ('no campaign list (keys: ' + (extracted.keys || []).join(', ') + ' or none)'));
    return { key: extracted.key, rawCount: 0, dates, inMonth: 0, shiftedYear: 0, padded: 0, errors, rows: null };
  }
  if (raw.length < SENDS_PER_MONTH - 3) errors.push('only ' + raw.length + ' rows (need ' + SENDS_PER_MONTH + ' sends)');
  const seen = new Set();
  const clean = [];
  let shiftedYear = 0, padded = 0, inMonth = 0;
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue;
    const norm = normalizeCalendarDate(r.date, month);
    const theme = String(r.theme || r.title || r.name || '').trim();
    dates.push(norm ? norm.iso : String(r.date || ''));
    if (!norm) { errors.push('unusable date: ' + JSON.stringify(r.date || null)); continue; }
    if (norm.padded) padded++;
    if (norm.shiftedYear) shiftedYear++;
    if (norm.iso.slice(0, 7) !== month) { errors.push(norm.iso + ' is not inside ' + month); continue; }
    if (!theme) { errors.push(norm.iso + ' has no theme'); continue; }
    if (seen.has(norm.iso)) { errors.push('duplicate date ' + norm.iso); continue; }
    seen.add(norm.iso);
    inMonth++;
    clean.push({ date: norm.iso, theme: theme.slice(0, 80), angle: String(r.angle || r.hook || '').slice(0, 200), product: String(r.product || '').replace(/\s+/g, ' ').trim().slice(0, 90), product_why: String(r.product_why || '').replace(/\s+/g, ' ').trim().slice(0, 160), ...Object.fromEntries(['hook', 'why_now', 'proof_point'].filter((f) => typeof r[f] === 'string' && r[f].trim()).map((f) => [f, String(r[f]).replace(/\s+/g, ' ').trim().slice(0, 200)])), tag: ['moment', 'product', 'proof', 'ship'].includes(r.tag) ? r.tag : 'product', layout: LAYOUTS.includes(r.layout) ? r.layout : suggestLayout({ ...r, theme, angle: r.angle || r.hook }), image: null });
  }
  clean.sort((a, b) => a.date.localeCompare(b.date));
  // unique in-month errors only (unusable dates can be noisy)
  const uniq = [];
  for (const e of errors) if (!uniq.includes(e)) uniq.push(e);
  if (clean.length < SENDS_PER_MONTH) {
    if (!uniq.some((e) => e.startsWith('only '))) uniq.push('kept ' + clean.length + ' unique in-month dated themes (need ' + SENDS_PER_MONTH + ' in ' + month + ')');
    return { key: extracted.key, rawCount: raw.length, dates, inMonth, shiftedYear, padded, errors: uniq.slice(0, 12), rows: null };
  }
  return { key: extracted.key, rawCount: raw.length, dates, inMonth, shiftedYear, padded, errors: [], rows: noRepeatLayouts(clean.slice(0, SENDS_PER_MONTH)) };
}

export function calendarRepairPrompt({ month, errors = [], previous } = {}) {
  const label = monthLabel(month);
  const [y, m] = String(month || '').split('-');
  const wrongYear = y && m ? (Number(y) - 1) + '-' + m : 'the previous year';
  const prevDates = previous && previous.dates ? previous.dates.filter(Boolean).slice(0, 20) : [];
  return `Your previous calendar was not usable. Write it again.
The calendar month is ${month} (${label}). Every date MUST be a zero-padded ISO date (YYYY-MM-DD) inside ${month}. Do not use ${wrongYear}, do not omit leading zeros, and do not write month names.
Problems to fix:
- ${(errors.length ? errors : ['the plan did not contain ' + SENDS_PER_MONTH + ' unique dates inside ' + month]).map((e) => String(e)).join('\n- ')}
${prevDates.length ? 'Dates you returned last time: ' + prevDates.join(', ') + '.\n' : ''}Return JSON: { "campaigns": [ { "date":"YYYY-MM-DD", "theme":"short calendar title", "angle":"one line: what the send says and which real product leads it (name it)", "product":"the ONE catalogue product this send is about, copied exactly from the CATALOGUE list (read its description: what it is, what it does, its benefits, and pick the product whose benefits fit this theme and angle)", "product_why":"one short phrase from that product's description or benefits that ties it to this angle", "tag":"moment|product|proof|ship", "layout":"one of the layouts" } ] } with exactly ${SENDS_PER_MONTH} items, all dated in ${month}.`;
}

function seedRowsOf(seed) {
  if (Array.isArray(seed)) return seed;
  if (seed && Array.isArray(seed.campaigns)) return seed.campaigns;
  return [];
}


// ---------------------------------------------------------------------------------------------------------------------
// t386u: catalogue-specific angles. A deodorant brand's calendar must talk about deodorant, underarm care, odour and its real
// products, not skincare tropes borrowed from other brands (cleanser, moisturizer, mask, serum, "new skin"). The planner gets the
// real product list and category, every row is checked (names a real product or the category; uses no trope the catalogue does
// not sell), weak rows are regenerated once, and any row still weak is rewritten deterministically from a real product.
// ---------------------------------------------------------------------------------------------------------------------
const GENERIC_TOKENS = new Set(['the', 'and', 'for', 'with', 'from', 'your', 'our', 'new', 'free', 'pack', 'packs', 'set', 'sets', 'kit', 'kits', 'bundle', 'bundles', 'mini', 'size', 'travel', 'every', 'day', 'daily', 'natural', 'organic', 'all', 'best', 'seller', 'original', 'classic', 'collection', 'shop', 'gift', 'gifts', 'card', 'subscription', 'refill', 'refills', 'edition', 'limited', 'plus', 'pro', 'large', 'small', 'medium', 'single', 'double', 'duo', 'trio', 'sample', 'samples', 'ounce', 'each', 'one', 'two', 'three']);
const TROPES = [
  ['cleanser', /\bclean(?:s|z)(?:er|ers|ing)\b/i, /clean(?:s|z)/i],
  ['moisturizer', /\bmoisturi[sz](?:er|ers|ing|e)\b/i, /moisturi[sz]/i],
  ['mask', /\b(?:face|sheet|clay|hair|overnight)?\s?masks?\b/i, /\bmasks?\b/i],
  ['serum', /\bserums?\b/i, /\bserums?\b/i],
  ['new skin', /\bnew skin\b/i, /\bnew skin\b/i],
  ['skincare', /\bskin ?care\b/i, /\bskin ?care\b/i],
  ['glow', /\bglow(?:ing|y)?\b/i, /\bglow/i],
  ['toner', /\btoners?\b/i, /\btoners?\b/i],
  ['exfoliant', /\bexfoliat\w*/i, /exfoliat/i],
  ['retinol', /\bretinol\b/i, /retinol/i],
  ['sunscreen', /\b(?:sunscreen|spf)\b/i, /sunscreen|spf/i],
  ['pores', /\bpores?\b/i, /\bpores?\b/i],
  ['anti-aging', /\banti-?ag\w*|\bwrinkles?\b/i, /anti-?ag|wrinkle/i],
  ['tea / drink', /\b(?:teas?|brew(?:ed|ing|s)?|steep(?:ed|ing|s)?|sip(?:s|ping)?|beverages?|drinks?|latte|espresso|coffee)\b/i, /\b(?:tea|brew|steep|beverage|drink|latte|espresso|coffee)\b/i],
  ['food', /\b(?:snacks?|edible|recipes?|tasty|delicious|flavou?rs?)\b/i, /\b(?:snack|edible|recipe|tast|delicious|flavou?r|food)\b/i],
  ['makeup', /\b(?:makeup|foundation|lipstick|mascara|concealer)\b/i, /makeup|foundation|lipstick|mascara|concealer/i],
  ['hair care', /\b(?:shampoo|conditioner)\b/i, /shampoo|conditioner/i],
  ['supplement', /\b(?:vitamins?|supplements?|capsules?|gummies)\b/i, /vitamin|supplement|capsule|gummies/i],
];
const wordsOf = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter(Boolean);
const stemOf = (w) => w.replace(/(ing|ers|er|es|s)$/i, '');
export function shortProductName(title = '', brand = '') {
  let t = String(title || '').replace(/\s+/g, ' ').trim();
  t = t.split(/\s+[-|\u2013\u2014]\s+/)[0];
  t = t.replace(/\(.*?\)/g, ' ').replace(/\b\d+(?:\.\d+)?\s?(?:ml|oz|g|gr|fl\.?\s?oz|l)\b/gi, ' ');
  const b = String(brand || '').trim();
  if (b) t = t.replace(new RegExp('^' + b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s+', 'i'), '');
  return t.replace(/\s+/g, ' ').trim();
}
// theme.products -> { names, category, categoryTerms, productTokens, tropeText, hasProducts }
export function catalogueProfile(theme = {}, brand = '') {
  const prods = (theme.products || []).filter((x) => x && !x.hidden && (x.title || x.name));
  const brandTokens = new Set(wordsOf(brand));
  const names = [], tokenCount = new Map(), catCount = new Map(), tropeBits = [];
  for (const p of prods) {
    const title = p.title || p.name;
    const nm = shortProductName(title, brand); if (nm && !names.some((x) => x.toLowerCase() === nm.toLowerCase())) names.push(nm);
    const toks = new Set(wordsOf([title, p.type, p.product_type, p.category].filter(Boolean).join(' ')).filter((w) => w.length >= 4 && !GENERIC_TOKENS.has(w) && !brandTokens.has(w)).map(stemOf));
    for (const t of toks) tokenCount.set(t, (tokenCount.get(t) || 0) + 1);
    for (const c of [p.category, p.type, p.product_type]) { const v = String(c || '').replace(/\s+/g, ' ').trim(); if (v && v.length < 40) catCount.set(v.toLowerCase(), (catCount.get(v.toLowerCase()) || 0) + 1); }
    tropeBits.push(title, p.type, p.product_type, p.category, ...(Array.isArray(p.tags) ? p.tags : []));
  }
  const n = prods.length || 1;
  const topCat = [...catCount.entries()].sort((a, b) => b[1] - a[1])[0];
  const topTok = [...tokenCount.entries()].filter(([, c]) => c >= Math.max(2, Math.ceil(n * 0.25))).sort((a, b) => b[1] - a[1]);
  let category = '';
  if (topTok.length) category = topTok[0][0];
  if (topCat && topCat[1] >= Math.max(2, Math.ceil(n * 0.3))) category = topCat[0];
  const categoryTerms = [...new Set([...(topCat ? wordsOf(topCat[0]).filter((w) => w.length >= 4 && !GENERIC_TOKENS.has(w)).map(stemOf) : []), ...topTok.map(([t]) => t)])].slice(0, 8);
  return { docs: prods.slice(0, 40).map((p) => ({ title: p.title || p.name, name: shortProductName(p.title || p.name, brand), description: String(p.description || ''), type: p.type || p.product_type || '', category: p.category || '', tags: Array.isArray(p.tags) ? p.tags : [] })), names, category, categoryTerms, productTokens: new Set([...tokenCount.keys()]), tropeText: tropeBits.filter(Boolean).join(' ').toLowerCase(), hasProducts: prods.length > 0, brand: String(brand || '') };
}
const rowText = (r) => `${r.theme || ''} ${r.angle || ''}`;
// Does this row name a real product / the category (or at least the brand), and avoid tropes the catalogue does not sell?
export function angleSpecificity(rows = [], profile = null) {
  const out = [];
  if (!profile || !profile.hasProducts) return rows.map((r, i) => ({ i, date: r.date, ok: true, reasons: [] }));
  const brandL = String(profile.brand || '').toLowerCase();
  rows.forEach((r, i) => {
    const text = rowText(r).toLowerCase();
    const words = wordsOf(text).map(stemOf);
    const reasons = [];
    const names = (profile.names || []).some((nm) => nm.length >= 4 && text.includes(nm.toLowerCase()));
    const tokenHit = words.some((w) => w.length >= 3 && profile.productTokens.has(w));
    const brandHit = brandL && brandL.length >= 4 && text.includes(brandL);
    if (!names && !tokenHit && !brandHit) reasons.push('names no real product or the category');
    for (const [label, re, allowRe] of TROPES) {
      if (re.test(rowText(r)) && !allowRe.test(profile.tropeText || '')) reasons.push(`uses "${label}", which this brand does not sell`);
    }
    out.push({ i, date: r.date, ok: !reasons.length, reasons });
  });
  return out;
}
export function weakAngleRows(rows, profile) { return angleSpecificity(rows, profile).filter((x) => !x.ok); }

export function angleRefinePrompt({ month, weak = [], rows = [], profile } = {}) {
  const list = weak.map((w) => `- ${w.date}: theme "${(rows[w.i] || {}).theme}", angle "${(rows[w.i] || {}).angle}" (problem: ${w.reasons.join('; ')})`).join('\n');
  return `Rewrite ONLY these ${weak.length} campaign calendar rows for ${month}. They are generic or borrow another category's tropes.
This brand's real catalogue (the only products it sells): ${JSON.stringify((profile.names || []).slice(0, 14))}
Category: ${profile.category || 'n/a'}. Category words: ${(profile.categoryTerms || []).join(', ') || 'n/a'}.
Rules: every angle names one of the real products above (or the category by what it really is) and says what that product does for the buyer. Never mention product types the brand does not sell (for example cleanser, moisturizer, mask, serum, "new skin" unless it sells one). Keep each row's date and tag; you may rename the theme.
Rows to rewrite:
${list}
Return JSON: { "campaigns": [ { "date":"YYYY-MM-DD", "theme":"short calendar title", "angle":"one line naming a real product" } ] } with exactly ${weak.length} items, same dates.`;
}
// deterministic last resort: a real product leads the row, in plain words, per tag
const TAG_LINE = {
  moment: (p) => `Why ${p} belongs in your routine at this time of year.`,
  product: (p) => `Spotlight on ${p}: what it does and why people reach for it.`,
  proof: (p) => `Real customer proof for ${p}: what changed for them.`,
  ship: (p) => `Stock up on ${p} before the month runs out.`,
};
export function fixWeakAngle(row, profile, k = 0) {
  const names = profile.names && profile.names.length ? profile.names : [profile.brand || 'the hero product'];
  const p = names[k % names.length];
  const tag = TAG_LINE[row.tag] ? row.tag : 'product';
  const cleanTheme = TROPES.some(([, re, allow]) => re.test(row.theme || '') && !allow.test(profile.tropeText || ''));
  return { ...row, theme: cleanTheme ? `${p}: ${row.tag === 'proof' ? 'Customer Love' : row.tag === 'moment' ? 'A Fresh Start' : 'Why It Works'}` : row.theme, angle: TAG_LINE[tag](p, profile.category), angle_fixed: true };
}
// Check the rows, regenerate weak ones once through `ask`, then rewrite any that are still weak from real products.
export async function refineAngles({ rows, profile, ask, month, seedRows = [] } = {}) {
  const diag = { checked: rows.length, weak_before: 0, regenerated: 0, replaced: 0, reasons: [], ai_error: null };
  if (!profile || !profile.hasProducts) return { rows, diag: { ...diag, skipped: 'no catalogue' } };
  let cur = rows.map((r) => ({ ...r }));
  let weak = weakAngleRows(cur, profile);
  diag.weak_before = weak.length;
  diag.reasons = weak.slice(0, 8).map((w) => `${w.date}: ${w.reasons.join('; ')}`);
  if (!weak.length) return { rows: cur, diag };
  if (ask) {
    try {
      const got = await ask('refine', angleRefinePrompt({ month, weak, rows: cur, profile }));
      const arr = Array.isArray(got) ? got : (got && (got.campaigns || got.rows || got.items)) || [];
      const byDate = new Map(arr.filter((x) => x && x.date).map((x) => [String(x.date).slice(0, 10), x]));
      for (const w of weak) {
        const n = byDate.get(String(cur[w.i].date).slice(0, 10)) || arr[weak.indexOf(w)];
        if (n && (n.angle || n.theme)) { cur[w.i] = { ...cur[w.i], theme: String(n.theme || cur[w.i].theme).trim(), angle: String(n.angle || cur[w.i].angle).trim(), angle_regenerated: true }; diag.regenerated++; }
      }
    } catch (e) { diag.ai_error = String(e && e.message || e).slice(0, 120); }
    weak = weakAngleRows(cur, profile);
  }
  let k = 0;
  for (const w of weak) { cur[w.i] = fixWeakAngle(cur[w.i], profile, k++); diag.replaced++; }
  diag.weak_after = weakAngleRows(cur, profile).length;
  return { rows: cur, diag };
}

// One AI attempt, then one repair attempt, then the deterministic seed. Never throws when a seed exists.
export async function resolveCampaignCalendar({ ask, month, seed, usage, profile = null } = {}) {
  const attempts = [];
  const seedRows = seedRowsOf(seed);
  const run = async (kind, promptKind) => {
    let plan = null;
    try { plan = await ask(promptKind, kind === 'ai-repair' ? calendarRepairPrompt({ month, errors: (attempts[0] && attempts[0].errors) || [], previous: attempts[0] }) : null); }
    catch (e) { attempts.push({ kind, key: null, rawCount: 0, dates: [], inMonth: 0, shiftedYear: 0, padded: 0, errors: [String(e && e.message || e)], accepted: false }); return null; }
    const diag = diagnoseCalendar(plan, month);
    attempts.push({ kind, key: diag.key, rawCount: diag.rawCount, dates: diag.dates, inMonth: diag.inMonth, shiftedYear: diag.shiftedYear, padded: diag.padded, errors: diag.errors, accepted: !!diag.rows });
    return diag.rows || null;
  };
  let rows = await run('ai', 'initial');
  if (!rows) rows = await run('ai-repair', 'repair');
  let source = 'seed';
  if (rows && attempts.some((a) => a.kind === 'ai-repair' && a.accepted)) source = 'ai-repair';
  else if (rows && attempts.some((a) => a.kind === 'ai' && a.accepted)) source = 'ai';
  if (!rows && seedRows.length >= SENDS_PER_MONTH) {
    rows = noRepeatLayouts(seedRows.slice(0, SENDS_PER_MONTH).map((r) => ({ ...r, image: r.image || null })));
    source = 'seed';
  } else if (!rows) {
    source = 'none';
  }
  const diagnostic = {
    source,
    month,
    attempts,
    seed_count: seedRows.length,
    usage_error: usage && usage.error || null,
  };
  // t386u: every row names a real product / the category and avoids tropes the catalogue does not sell
  if (rows && profile) {
    const ref = await refineAngles({ rows, profile, ask, month, seedRows });
    rows = ref.rows; diagnostic.angles = ref.diag;
  }
  // t389u: every send is tied to ONE catalogue product (read from the product descriptions) with a reason
  if (rows && profile && profile.docs && profile.docs.length) {
    const b = bindRowsToProducts(rows, profile.docs, profile.brand || '');
    rows = b.rows; diagnostic.products = b.diag;
  }
  return { rows: rows || null, source, fallback: source === 'seed', diagnostic };
}

// t389u: a calendar row carries the ONE product it is about (exact short name) and why (from that product's description). The product the
// angle names wins, then the calendar's own pick, then the best description match; the angle always names the product it leads with.
export function bindRowsToProducts(rows = [], docs = [], brand = '') {
  const diag = [];
  const out = rows.map((r, i) => {
    const res = resolveCampaignProduct(r, docs, { brand });
    if (!res) { diag.push({ i, product: null }); return r; }
    const name = res.product.name || shortProductName(res.product.title, brand);
    let angle = r.angle || '';
    const named = productsNamed(docs, angle, brand).some((x) => x === res.product);
    if (!named) { const clause = ` Featuring ${name}.`; /* t414u: copy, never an internal label */ angle = (angle.slice(0, Math.max(0, 200 - clause.length)).replace(/[\s,;:]+$/, '') + (/[.!?]$/.test(angle.trim()) ? '' : '.') + clause).slice(0, 200); }
    diag.push({ i, product: name, source: res.source });
    return { ...r, angle, product: name, product_why: res.why.slice(0, 160), product_source: res.source };
  });
  return { rows: out, diag };
}

// t355u: the welcome discount never becomes a campaign. A calendar row whose theme or angle is about it ("Last Call For
// 57% Off", "use code GIFT") is turned into a regular send for the same date and tag; the campaign copy step writes it.
const OFFER_ROW_RE = /\b\d{1,3}\s*%\s*off\b|\b(promo|discount|welcome)\s+(code|offer|discount)\b|\buse code\b|\boffer reminder\b|\bfirst order\b/i;
const REGULAR_THEME = { moment: 'A Fresh Start', product: 'Made For Every Day', proof: 'Why People Stay', ship: 'Stock Up For The Month' };
export function dropOfferRows(rows = []) {
  return rows.map((r) => {
    if (!OFFER_ROW_RE.test(`${r.theme || ''} ${r.angle || ''}`)) return r;
    const theme = REGULAR_THEME[r.tag] || 'Made For Every Day';
    return { ...r, theme, angle: 'A regular send about the hero product in daily life, without any discount.', offer_row_rewritten: true };
  });
}
