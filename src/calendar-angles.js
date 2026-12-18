// t409 calendar v2 (switch design-lib:calendar-flag / CALENDAR_V2=on). Adds to the DeepSeek calendar step:
//  1. month awareness: this month's moments for the brand plus what is coming next month (so Valentine's lead-in sends
//     land in late January), leap-year facts, and a short list of niche days for the brand's own category
//  2. an angle recipe: every row carries a hook (one specific idea), why_now and a proof point from the brief,
//     and a list of phrases that read as AI-written (checked in code, rewritten through the existing refine pass)
//  3. spacing: dated sends stay on their dates; the other sends are reordered so no product repeats within 5 days,
//     no tag runs 3 in a row, and no more than 2 sends land on back-to-back days
import { allMoments } from './calendar.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const isLeapYear = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

// month string as the pipeline stores it ("2027-02", "February 2027", "Feb 2027") -> { year, month }
export function parseMonth(m, now = new Date()) {
  const s = String(m || '').trim();
  let r = s.match(/^(\d{4})-(\d{1,2})/); if (r) return { year: +r[1], month: +r[2] };
  r = s.match(/([a-z]{3,})\s+(\d{4})/i);
  if (r) { const i = MONTHS.findIndex((x) => x.toLowerCase().startsWith(r[1].toLowerCase().slice(0, 3))); if (i >= 0) return { year: +r[2], month: i + 1 }; }
  r = s.match(/^([a-z]{3,})$/i);
  if (r) { const i = MONTHS.findIndex((x) => x.toLowerCase().startsWith(r[1].toLowerCase().slice(0, 3))); if (i >= 0) { const y = now.getUTCFullYear() + (i + 1 < now.getUTCMonth() + 1 ? 1 : 0); return { year: y, month: i + 1 }; } }
  return null;
}

// niche days that are widely observed (dates fixed every year). Only offered when the brand's own text matches.
const NICHE = [
  [1, 12, 'National Hot Tea Day (US)', /\btea\b|matcha|chai|oolong/i],
  [2, 9, 'National Pizza Day (US)', /pizza/i],
  [2, 17, 'Random Acts of Kindness Day', /gift|kind|card|candle|flower/i],
  [3, 14, 'Pi Day (3.14)', /\bpie\b|bak|math|pizza|dessert/i],
  [5, 21, 'International Tea Day', /\btea\b|matcha|chai|oolong/i],
  [7, 7, 'World Chocolate Day', /chocolate|cacao|cocoa/i],
  [9, 29, 'National Coffee Day (US)', /coffee|espresso|latte/i],
  [10, 1, 'International Coffee Day', /coffee|espresso|latte/i],
  [11, 13, 'World Kindness Day', /gift|kind|card|candle|flower/i],
];

// what DeepSeek should know about the calendar for this brand: this month + the next month's moments with lead time
export function monthContext({ year, month, text = '' }) {
  const next = month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
  const fmt = (mo) => `${mo.date} ${mo.theme}${mo.tag === 'ship' ? ' (shipping cutoff)' : ''}`;
  const lines = [];
  lines.push(`THIS MONTH: ${MONTHS[month - 1]} ${year} has ${new Date(Date.UTC(year, month, 0)).getUTCDate()} days.`);
  const now = allMoments(year, month); if (now.length) lines.push('Dated moments this month (use only those that fit this brand): ' + now.map(fmt).join('; ') + '.');
  const ahead = allMoments(next.year, next.month).filter((mo) => +mo.date.slice(8, 10) <= 21);
  if (ahead.length) lines.push(`COMING NEXT MONTH (${MONTHS[next.month - 1]}): ${ahead.map(fmt).join('; ')}. If one fits this brand, plan 1-2 lead-in sends in the last 10 days of ${MONTHS[month - 1]} (gift guides, "order before" notes, early access), dated inside ${MONTHS[month - 1]}.`);
  const niche = NICHE.filter(([m, , , re]) => m === month && re.test(text)).map(([m, d, name]) => `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')} ${name}`);
  if (niche.length) lines.push('Niche days for this category: ' + niche.join('; ') + '.');
  if (month === 2) lines.push(isLeapYear(year) ? `LEAP YEAR: February ${year} has a 29th. A leap-day send on ${year}-02-29 is fair game if it fits the voice (an extra day, a once-every-four-years idea), never a forced pun.` : `February ${year} has 28 days (no leap day this year, the next one is in ${year + (4 - (year % 4))}). Do not date anything on the 29th.`);
  if (month === 1 && isLeapYear(year)) lines.push(`${year} is a leap year: February has 29 days.`);
  return lines.join('\n');
}

// phrases that make a calendar read as AI-written
export const AI_PHRASES = [
  /\belevat\w*/i, /\bunlock\w*/i, /\bindulge\w*/i, /\bgame[- ]chang\w*/i, /\blevel[- ]up\b/i, /\bjourney\b/i, /\bcurated\b/i,
  /\bembrac\w*/i, /\bdiscover the (magic|power|secret)/i, /\bwe'?ve got you covered\b/i, /\btreat yourself\b/i, /\bself-care sunday\b/i,
  /\bin today'?s fast-paced\b/i, /\bseamless\w*/i, /\bnext level\b/i, /\bmust-have\b/i, /\bultimate\b/i, /\btransform\w*/i, /\bwhether you'?re\b/i,
  /\bsay hello to\b/i, /\bthe perfect (gift|way|addition)\b/i, /\bnew year,? new you\b/i, /\bspread (the )?love\b/i, /\bbuckle up\b/i,
];
export function aiPhraseHits(rows = []) {
  const out = [];
  rows.forEach((r, i) => {
    const text = [r.theme, r.angle, r.hook].filter(Boolean).join(' ');
    const hits = AI_PHRASES.filter((re) => re.test(text)).map((re) => (text.match(re) || [''])[0]);
    const vague = r.hook !== undefined && String(r.hook || '').trim().split(/\s+/).length < 5;
    if (hits.length || vague) out.push({ i, date: r.date, reasons: [...hits.map((h) => `reads as AI-written ("${h.toLowerCase()}")`), ...(vague ? ['hook is missing or too vague'] : [])] });
  });
  return out;
}

export const ANGLE_RULES = `ANGLES (this is what makes the calendar worth reading):
- Every send has ONE specific idea, not a category. "our product for travel" is a category; "the airport security tray moment: everything in one place, nothing to dig for" is an idea.
- Build each idea from something real in the brief: a customer's own words from a review, a number (grams, hours, years, steps), an objection the ICP really has, a scene from the buyer's day, a fact about how the product is made.
- Write like a sharp human marketer at this brand, in its voice. Short, concrete, a little wry where the voice allows. No hype words.
- Never use: elevate, unlock, indulge, game-changer, level up, journey, curated, embrace, ultimate, transform, seamless, must-have, "treat yourself", "the perfect gift", "whether you're", "say hello to", "new year, new you", "spread the love".
- Holidays: say what the holiday means for THIS buyer and THIS product, not the holiday itself ("Valentine's for people who hate Valentine's" beats "Show your love").
- Space it out: moments on their real dates; no two sends about the same product within 5 days; never 3 sends of the same tag in a row.
- 15 sends = 15 different ideas (t56): no two sends share a theme, a hook, the same product benefit, the same holiday or the same kind of scene. Mix the jobs across the month: a product deep-dive, a how-to, a customer story, a behind-the-scenes, a comparison, a seasonal moment, a founder note, a launch / restock, a gifting idea. Each one should make sense only for this brand and its ICP.
- Never invent a discount, promo code, sale percentage, tiered offer, countdown or deadline. No sale themes the brief does not name. Angles are about the product and the buyer, not offers.
- Write theme and angle as the ICP would feel it ("you"), naming a real moment from their day, not a marketing category.
Add these fields to every campaign: "hook" (the one specific idea in 8-20 words), "why_now" (why this date, 3-10 words), "proof_point" (the real fact, review line or number from the brief that backs it, or "" if none).`;

const prodKey = (r) => String(r.product || '').toLowerCase().trim() || null;
const dayOf = (r) => Date.parse(String(r.date) + 'T00:00:00Z') / 864e5;

export function spacingIssues(rows = []) {
  const s = [...rows].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const issues = [];
  for (let i = 0; i < s.length; i++) {
    const p = prodKey(s[i]);
    if (p) for (let j = i + 1; j < s.length && dayOf(s[j]) - dayOf(s[i]) < 5; j++) if (prodKey(s[j]) === p) issues.push(`${s[i].date} and ${s[j].date} both lead with ${s[i].product}`);
    if (i >= 2 && s[i].tag && s[i].tag === s[i - 1].tag && s[i].tag === s[i - 2].tag) issues.push(`3 "${s[i].tag}" sends in a row ending ${s[i].date}`);
    if (i >= 2 && dayOf(s[i]) - dayOf(s[i - 2]) === 2) issues.push(`3 sends on back-to-back days ending ${s[i].date}`);
  }
  return issues;
}

// keep date-bound rows (moments, shipping cutoffs, lead-ins) where they are; reorder the rest's content across the free dates
const BOUND = (r) => r.tag === 'moment' || r.tag === 'ship' || r.date_bound;
export function respace(rows = []) {
  const s = [...rows].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const slots = s.map((r, i) => (BOUND(r) ? null : i)).filter((i) => i !== null);
  const pool = slots.map((i) => ({ ...s[i] }));
  const out = s.map((r) => ({ ...r }));
  const cost = (placed, idx, cand) => {
    let c = 0; const d = dayOf(out[idx]);
    for (let j = 0; j < out.length; j++) {
      if (j === idx || (!placed.has(j) && !BOUND(out[j]))) continue;
      const o = out[j]; const gap = Math.abs(dayOf(o) - d);
      if (gap < 5 && prodKey(o) && prodKey(o) === prodKey(cand)) c += 10;
      if (gap <= 3 && o.tag === cand.tag) c += 1;
    }
    return c;
  };
  const placed = new Set(s.map((r, i) => (BOUND(r) ? i : null)).filter((i) => i !== null));
  for (const idx of slots) {
    let best = 0, bc = Infinity;
    pool.forEach((cand, k) => { const c = cost(placed, idx, cand); if (c < bc) { bc = c; best = k; } });
    const [cand] = pool.splice(best, 1);
    out[idx] = { ...cand, date: s[idx].date };
    placed.add(idx);
  }
  return out;
}

// prompt for rewriting rows that read as AI-written (goes through the existing ask('refine', prompt) path)
export function aiRewritePrompt({ month, hits = [], rows = [], profile = null }) {
  const list = hits.map((h) => { const r = rows[h.i] || {}; return `- ${r.date}: theme "${r.theme}", angle "${r.angle}", hook "${r.hook || ''}" (problem: ${h.reasons.join('; ')})`; }).join('\n');
  return `Rewrite ONLY these ${hits.length} campaign calendar rows for ${month}. They read as AI-written or have no specific idea.
${profile && profile.hasProducts ? `Real products: ${JSON.stringify((profile.names || []).slice(0, 14))}\n` : ''}${ANGLE_RULES}
Keep each row's date, tag and product.
Rows:
${list}
${rows.length > hits.length ? `The rest of the calendar (stay clear of these ideas):\n${rows.filter((r, i) => !hits.some((h) => h.i === i)).map((r) => `- ${r.date}: ${r.theme}${r.hook ? ' / ' + r.hook : ''}`).join('\n')}` : ''}
Return JSON: { "campaigns": [ { "date":"YYYY-MM-DD", "theme":"", "angle":"", "hook":"", "why_now":"", "proof_point":"" } ] } with exactly ${hits.length} items, same dates.`;
}

// t56: two sends that say the same thing (same theme words / hook words) read as a repeat. Returns hits for the LATER row of each
// close pair, same shape as aiPhraseHits, so the one rewrite call fixes both kinds of problem.
const STOP = new Set('the a an and or of for to in on with your you our we is are be it this that at by from as how why what new day week month best more most all just get one'.split(' '));
const words = (r) => new Set(String([r.theme, r.angle, r.hook].filter(Boolean).join(' ')).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.replace(/(ing|es|s)$/, '')));
export function redundancyHits(rows = [], threshold = 0.45) {
  const out = []; const W = rows.map(words);
  for (let j = 1; j < rows.length; j++) {
    for (let i = 0; i < j; i++) {
      const a = W[i], b = W[j]; if (!a.size || !b.size) continue;
      const inter = [...a].filter((w) => b.has(w)).length; const jac = inter / (a.size + b.size - inter);
      const sameTheme = String(rows[i].theme || '').trim().toLowerCase() && String(rows[i].theme || '').trim().toLowerCase() === String(rows[j].theme || '').trim().toLowerCase();
      if (jac >= threshold || sameTheme) { out.push({ i: j, date: rows[j].date, reasons: [`repeats the idea of the ${rows[i].date} send ("${String(rows[i].theme || '').slice(0, 50)}")`] }); break; }
    }
  }
  return out;
}

// after resolveCampaignCalendar: one AI rewrite for rows that read as AI-written, then respace. ask(kind, prompt) -> JSON
export async function polishCalendar({ rows, ask, month, profile }) {
  const diag = { ai_phrases_before: 0, rewritten: 0, ai_phrases_after: 0, spacing_before: 0, spacing_after: 0 };
  let cur = rows.map((r) => ({ ...r }));
  let hits = aiPhraseHits(cur); diag.ai_phrases_before = hits.length;
  // t56: redundant sends are rewritten in the same call
  const red = redundancyHits(cur); diag.redundant_before = red.length;
  for (const r of red) { const h = hits.find((x) => x.i === r.i); if (h) h.reasons.push(...r.reasons); else hits.push(r); }
  if (hits.length && ask) {
    try {
      const rep = await ask('refine', aiRewritePrompt({ month, hits, rows: cur, profile }));
      const got = Array.isArray(rep && rep.campaigns) ? rep.campaigns : [];
      for (const g of got) {
        const i = cur.findIndex((r) => r.date === g.date); if (i < 0) continue;
        for (const f of ['theme', 'angle', 'hook', 'why_now', 'proof_point']) if (typeof g[f] === 'string' && g[f].trim()) cur[i][f] = g[f].trim();
        diag.rewritten++;
      }
    } catch (e) { diag.ai_error = String(e && e.message || e).slice(0, 120); }
  }
  diag.ai_phrases_after = aiPhraseHits(cur).length;
  diag.redundant_after = redundancyHits(cur).length;
  diag.spacing_before = spacingIssues(cur).length;
  if (diag.spacing_before) cur = respace(cur);
  diag.spacing_after = spacingIssues(cur).length;
  diag.spacing_left = spacingIssues(cur).slice(0, 4);
  return { rows: cur, diag };
}
