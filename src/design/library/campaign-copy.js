// Campaign body copy (the owner t355u/t356u). Campaigns reuse the welcome section FORMATS (hero styles, product rows, reviews,
// benefit blocks, transitions) but every header and body is rewritten by DeepSeek for that campaign's theme and angle, for the
// brand's ICP. Batched (5 campaigns per call, parallel, strict JSON, timeout, one retry); a batch that fails twice keeps the
// cloned welcome copy with the offer scrubbed out and is flagged. Campaigns never mention the welcome discount.
// Founder / personal-note campaigns are written as the prospect founder in first person, check-in style, and may be creative
// (illustrative anecdotes and brand claims are fine for these pitch samples); customer reviews are never invented.
import { catalogueProfile } from '../../calendar.js';
import { capProductCta } from './cta-label.js';
import { chat } from '../../generate.js';
import { icpText } from '../../icp-text.js';
import { ICP_HEADING_RULE } from './headings.js';
import { repairSpacing } from '../../text-clean.js';

const TEXT_KEYS = ['kicker', 'heading_html', 'heading', 'sub', 'body', 'cta', 'us_label', 'them_label', 'greeting', 'mission', 'statement', 'note'];
const ARR_OBJ = { rows: ['us', 'them'], points: ['title', 'body'], turns: ['q', 'a'], steps: ['title', 'body'] };
const ARR_STR = ['paragraphs'];
const CAP = { kicker: 34, heading_html: 70, headline_html: 60, heading: 70, sub: 170, body: 340, cta: 24, us_label: 40, them_label: 40, greeting: 40, mission: 220, statement: 170, note: 170, us: 80, them: 80, title: 42, q: 90, a: 240, paragraphs: 460, bar: 48 };
const capFor = (path) => { const k = path.split('.').pop(); return CAP[/^\d+$/.test(k) ? path.split('.').slice(-2, -1)[0] : k] || 200; };

// ---------- offer detection (the welcome discount must never appear in a campaign) ----------
export function offerPatterns(ob = {}) {
  const pats = [/\buse code\b/i, /\bpromo code\b/i, /\bdiscount code\b/i, /\bwelcome (offer|discount)\b/i, /\bfirst order\b/i];
  const pct = String(ob.amount || '').match(/(\d{1,3})\s*%/);
  if (pct) pats.push(new RegExp(`(^|[^\\d])${pct[1]}\\s*%`));
  const usd = String(ob.amount || '').match(/\$\s*(\d+)/);
  if (usd) pats.push(new RegExp(`\\$\\s*${usd[1]}\\b`));
  const code = String(ob.code || '').trim();
  if (code.length >= 3) pats.push(new RegExp(`\\b${code.replace(/[^A-Za-z0-9]/g, '')}\\b`)); // case-sensitive: "GIFT" code, not the word "gift"
  return pats;
}
export const mentionsOffer = (text, ob) => offerPatterns(ob).some((re) => re.test(String(text || '')));
// drop the sentences that mention the offer; whatever is left stays
export function scrubOffer(text, ob) {
  const t = String(text || '');
  if (!mentionsOffer(t, ob)) return t;
  if (/<br\s*\/?>/i.test(t)) return t.split(/<br\s*\/?>/i).filter((x) => !mentionsOffer(x, ob)).join('<br>');
  return t.split(/(?<=[.!?])\s+/).filter((x) => !mentionsOffer(x, ob)).join(' ').trim();
}

// ---------- editable copy fields of a cloned plan (products, real reviews, trust facts and images are never touched) ----------
export function copyFields(plan) {
  const out = {};
  (plan.sections || []).forEach((s, i) => {
    const hdr = s.type === 'transition' && s.header ? s.header : null;
    const src = hdr || s;
    const pre = hdr ? `s${i}.header` : `s${i}`;
    for (const k of TEXT_KEYS) {
      if (s.type === 'hero' && k === 'heading_html') continue;
      if (typeof src[k] === 'string' && src[k].trim()) out[`${pre}.${k}`] = src[k];
    }
    if (hdr) return;
    for (const [k, subs] of Object.entries(ARR_OBJ)) if (Array.isArray(s[k])) s[k].forEach((x, j) => { for (const sk of subs) if (x && typeof x[sk] === 'string' && x[sk].trim()) out[`${pre}.${k}.${j}.${sk}`] = x[sk]; });
    for (const k of ARR_STR) if (Array.isArray(s[k])) s[k].forEach((x, j) => { if (typeof x === 'string' && x.trim()) out[`${pre}.${k}.${j}`] = x; });
  });
  return out;
}
function setPath(plan, path, val) {
  const parts = path.split('.'); const i = +parts[0].slice(1);
  let o = (plan.sections || [])[i]; if (!o) return false;
  for (let j = 1; j < parts.length - 1; j++) { o = o[/^\d+$/.test(parts[j]) ? +parts[j] : parts[j]]; if (o == null) return false; }
  const last = parts[parts.length - 1];
  o[/^\d+$/.test(last) ? +last : last] = val; return true;
}
const esc = (s) => s.replace(/&(?!amp;|lt;|gt;|#\d+;)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export function cleanCopy(v, path) {
  let t = String(v ?? '').replace(/[—–]/g, ', ').replace(/!+/g, '.').replace(/\s+/g, ' ').trim();
  const html = /(heading|headline)_html$/.test(path);
  if (html) t = t.split(/<br\s*\/?>/i).map((x) => esc(repairSpacing(x.replace(/<[^>]*>/g, '')).trim())).filter(Boolean).slice(0, 3).join('<br>');
  else t = repairSpacing(t.replace(/<[^>]*>/g, '')).trim();
  const cap = capFor(path);
  if (t.length > cap) { const cut = t.slice(0, cap); const at = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf(' ')); t = (at > cap * 0.6 ? cut.slice(0, at + 1) : cut).trim(); }
  // t380u: a CTA label is capped at the copy step (whole words, "Shop <name>" keeps the first word, else "Shop now")
  if (/(^|[.\]])cta$/.test(path) && t) return capProductCta(t);
  return t;
}

const isFounderPlan = (plan) => (plan.sections || []).some((s) => s.type === 'founder-note' || s.type === 'letter');

// t414u: eyebrow, headline and subheading are three different lines. An eyebrow that repeats the headline (YMT "Simplify your
// brew" / "SIMPLIFY YOUR BREW.") falls back to a short label for the send's format; an empty subheading is rebuilt from the angle.
const words = (x) => String(x || '').replace(/<[^>]+>/g, ' ').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((w) => w.length > 2);
export function overlapRatio(a, b) { const A = new Set(words(a)), B = words(b); if (!A.size || !B.length) return 0; return B.filter((w) => A.has(w)).length / Math.min(A.size, new Set(B).size); }
export const cleanAngle = (a) => String(a || '').replace(/\s*\(?\b(lead|featured|hero)\s+product\s*:[^.)]*[.)]?/gi, '').replace(/\s+/g, ' ').trim();
const EYEBROW_FALLBACK = { seasonal: 'This season', reviews: 'What people say', comparison: 'Side by side', 'recipe-howto': 'How to', 'myth-faq': 'Straight answers', 'product-spotlight': 'Spotlight', urgency: 'Heads up', community: 'Our community', pairing: 'Make it a habit', 'founder-pick': 'From the founder' };
export function fixHeroTrio(hero, row = {}) {
  if (!hero || hero.type !== 'hero') return hero;
  if (hero.kicker && overlapRatio(hero.kicker, hero.headline_html) >= 0.6) hero.kicker = EYEBROW_FALLBACK[String(row.layout || '').toLowerCase()] || 'New this week';
  if (hero.sub && overlapRatio(hero.sub, hero.headline_html) >= 0.8) hero.sub = '';
  if (!String(hero.sub || '').trim()) { const a = cleanAngle(row.angle); hero.sub = a ? a.split(/(?<=[.!?])\s+/)[0].slice(0, 150) : ''; }
  return hero;
}

// ---------- prompt ----------
const SYSTEM = `You are the senior email copywriter at YOUR_AGENCY_NAME, an email + SMS agency for DTC brands. You write CAMPAIGN emails (regular newsletters / promos on a theme), not welcome emails.
Return JSON only.
Rules:
- Every campaign is ABOUT its theme and angle. Every section header and body you write must serve that topic for this ICP (their routines, jobs, goals, worries), and tie it to real product benefits from PRODUCT FACTS. Example: a New Year campaign explains why starting the year right matters for this person and how the product helps with that.
- ANGLE FIRST (t358u): everything BELOW the hero is about the campaign's theme and angle, not generic product marketing. Read each campaign's theme, angle and hero headline, then write every section header AND body so it answers what that send promises. The section format is only a container: FAQ/thread turns ("q"/"a") are the real questions a reader of THIS angle would ask, answered from PRODUCT FACTS (a taste test answers taste questions: what it tastes like, texture, what you notice, how to make it better); step cards are three beats of the angle (not a generic how-to unless the angle is a how-to); comparison rows compare on the angle; education points explain the angle's ingredient or idea and why it matters for this ICP; a founder letter tells the story the angle names (a trip, a discovery, a routine) in first person and explains why it matters. Every section header must name or clearly tie back to the angle (use its own words), never a stock header like "Drink your greens in simple steps".
- FEATURED PRODUCT (t389u): when a campaign has featured_product, the hero, the product spotlight, the steps and every body are about THAT product only: write its real benefits from its description (what it is, what it does) and never describe another product as the subject. Product descriptions you write are real descriptive sentences (never a bare question, a headline or an all-caps line). Spacing is exact: a space after every comma and period, no space before punctuation, no word split by a space.
- HERO (t414u): the hero kicker (eyebrow), headline_html and sub are three DIFFERENT lines. The eyebrow never repeats the headline's words; the headline is a written line about the angle, never just the theme name in capitals; the sub is one sentence that adds the benefit.
- Keep each field's role (kicker = 1-4 word eyebrow, heading_html = punchy 2-3 line headline broken with "<br>", body = 1-3 short sentences, cta = 2-4 words). Stay near the original length of each field so the layout holds.
- BUTTONS (t57 v230): a cta / button label is plain words only. NEVER an arrow or arrow-like symbol (no →, ←, ↗, ›, », ➜, ->, =>, >>).
- POINT TITLES (t57 v230): a points[].title can be shown as a benefit pill, so each is 2-3 words naming a DIFFERENT concrete benefit; the titles never share a noun or a pattern (never 'Flawless Rice / Crispy-Bottom Rice / Beyond Rice'; write e.g. 'Fluffy Every Time / Crispy Bottom Layer / Stews And Soups').
- No two campaigns may share copy. Fresh wording for every campaign, every section.
- SERIES (t56): this send is one of 15. OTHER SENDS lists what the rest of the series covers: never reuse their idea, benefit, headline wording or opening line. If two sends feel close, push this one further into its own angle.
- ICP HEADINGS (t429u): ${ICP_HEADING_RULE}
- SPEAK TO ONE PERSON (t56): write to the ICP as "you", about a real moment in their day that this angle is about (where they are, what they are holding, what annoys them, what they want). Use the concrete details in PRODUCT FACTS, TRUST FACTS and the proof_point: numbers, materials, how it works, what it replaces. Every body sentence must say something only this brand could say; if a sentence would fit any brand, rewrite it.
- NO FILLER (t56): never use elevate, unlock, indulge, game-changer, level up, journey, curated, embrace, ultimate, transform, seamless, must-have, next level, "treat yourself", "whether you're", "say hello to", "the perfect gift", "we've got you covered", "look no further", "take it to the next level", "designed with you in mind", "high-quality", "premium quality", "made with love".
- NEVER mention any discount, percent off, promo code, welcome offer or "first order". FAQ / text-message turns (t57 v248) never ask or answer about a discount, code, sale or offer: every turn is a real customer question with a complete 1-2 sentence answer about the product (never a bare "Yes."). Campaigns close with a call to action specific to the angle and product (e.g. "Build Your Bag", "Shop The Encore"); never a bare "Shop now" on every button.
- If a theme or angle is about a discount or sale, turn it into a non-discount angle about the product (a habit, a benefit, a moment).
- STAY IN THE CATALOGUE (t386u): write about the brand's real category and the products under PRODUCTS SOLD. Never borrow tropes from a category the brand does not sell (cleanser, moisturizer, mask, serum, "new skin", skincare routines, glow) unless a product below is exactly that.
- Never invent customer reviews, testimonials or named customers. Do not change prices.
- Headlines (heading_html, headline_html, close.heading_html): short punchy words, no word longer than 11 letters, max 3 lines of about 14 characters each, so they fit a phone screen in large display type.
- No em dashes, no exclamation marks. Confident, specific, human.
- FOUNDER campaigns (is_founder true): write as the founder named in FOUNDER, first person, like a personal check-in, not another "why I started the brand". E.g. the products I keep reaching for, a seasonal note, small habits and tips, what we are working on. Be creative: illustrative anecdotes and brand details are fine for these samples. Sign-off fields are not yours to change.`;

function productFacts(cat) {
  return (cat.products || []).slice(0, 8).map((p) => `- ${p.name}${p.sub ? ' (' + p.sub + ')' : ''}${p.price ? ' $' + p.price : ''}: ${String(p.description || '').replace(/\s+/g, ' ').slice(0, 320)}`).join('\n');
}
// The model is told each field's role and length, NOT the old welcome text: with the old text in front of it the model
// echoed it back unchanged (10 of 15 campaigns in the first angle smoke) and cost a retry per campaign.
const ROLE = { kicker: 'eyebrow, 1-4 words', heading_html: 'headline, 2-3 short lines joined by <br>', headline_html: 'headline, 2-3 short lines joined by <br>', heading: 'headline', sub: 'one short sentence', body: '1-3 short sentences', cta: 'button, 2-4 plain words, never an arrow', us_label: 'column label', them_label: 'column label', greeting: 'greeting line', mission: 'one sentence', statement: 'one sentence', note: 'one short line', us: 'short phrase', them: 'short phrase', title: 'short title, 2-3 words, a distinct benefit (no noun shared with the other titles)', q: 'a question a reader would ask', a: 'answer, 1-2 sentences', paragraphs: 'one story paragraph' };
function fieldBriefs(fields) {
  const out = {};
  for (const k of Object.keys(fields)) { const parts = k.split('.'); const last = /^\d+$/.test(parts[parts.length - 1]) ? parts[parts.length - 2] : parts[parts.length - 1]; out[k] = `${ROLE[last] || 'text'}, max ${capFor(k)} chars`; }
  return out;
}
export function campaignCopyMessages(p, cat, batch, series = []) {
  const intel = p.brand_intel || {};
  const trust = (cat.trust && (Array.isArray(cat.trust) ? cat.trust : Object.values(cat.trust))) || [];
  const user = [
    `BRAND: ${cat.brand} (${cat.url || ''})`,
    p.theme && p.theme.tagline ? `TAGLINE: ${p.theme.tagline}` : '',
    icpText(intel) ? 'ICP:\n' + icpText(intel) : '',
    intel.voice ? 'VOICE: ' + JSON.stringify(intel.voice).slice(0, 400) : '',
    (() => { const pr = catalogueProfile(p.theme || {}, cat.brand || ''); return pr.hasProducts ? `CATEGORY: ${pr.category || 'see products'}. PRODUCTS SOLD: ${pr.names.slice(0, 14).join('; ')}` : ''; })(),
    'PRODUCT FACTS:\n' + productFacts(cat),
    trust.length ? 'TRUST FACTS (real, may be mentioned): ' + trust.filter((x) => typeof x === 'string').slice(0, 6).join('; ') : '',
    cat.founder && cat.founder.name ? `FOUNDER: ${cat.founder.name}${cat.founder.story ? '. About story: ' + String(cat.founder.story).slice(0, 600) : ''}` : 'FOUNDER: none named, founder campaigns use the brand voice "we".',
    '',
    batch.some((b) => b.row.hook) ? 'Each campaign has a HOOK: its one specific idea. The hero headline, the body and the close all argue that one idea (use the proof_point when given, word it naturally). Do not drift back to generic praise of the product or the brand.' : '',
    (() => { const mine = new Set(batch.map((b) => b.slot)); const other = (series || []).filter((c) => c && c.row && !mine.has(c.slot)); return other.length ? 'OTHER SENDS IN THIS SERIES (covered elsewhere; do not repeat their idea, benefit or wording):\n' + other.slice(0, 16).map((c) => `- ${c.row.date || ''}: ${String(c.row.theme || '').slice(0, 70)}${c.row.hook ? ' / ' + String(c.row.hook).slice(0, 110) : c.row.angle ? ' / ' + String(c.row.angle).slice(0, 110) : ''}`).join('\n') : ''; })(),
    'CAMPAIGNS (write NEW text for every field key, about the campaign topic; each value under fields is that field role and max length):',
    JSON.stringify(batch.map((b) => ({ slot: b.slot, date: b.row.date, theme: b.row.theme, angle: b.row.angle, hook: b.row.hook || undefined, why_now: b.row.why_now || undefined, proof_point: b.row.proof_point || undefined, featured_product: b.featured || undefined, hero_headline: b.hero_headline, formats: b.formats, is_founder: b.founder, fields: fieldBriefs(b.fields) }))),
    '',
    'Return JSON: {"<slot>": {"bar": "short announcement-bar line about the theme, max 40 chars, no offer", "fields": {"<same keys>": "new text"}, "close": {"heading_html": "2 short lines with <br>", "body": "one sentence tied to the angle", "cta": "2-3 word button label specific to this campaign angle, not plain Shop now"}}}',
  ].filter((x) => x !== '').join('\n');
  return [{ role: 'system', content: SYSTEM }, { role: 'user', content: user }];
}

const withTimeout = (pr, ms) => { let t; return Promise.race([pr, new Promise((_, rej) => { t = setTimeout(() => rej(new Error('campaign copy timeout')), ms); })]).finally(() => clearTimeout(t)); };

// Validates one campaign's reply: same keys, strings, no offer; returns the clean map or null when unusable.
export function validateReply(rep, fields, ob, why = []) {
  if (!rep || typeof rep !== 'object' || !rep.fields || typeof rep.fields !== 'object') { why.push('missing'); return null; }
  const out = {}; let changed = 0;
  for (const [k, orig] of Object.entries(fields)) {
    const v = rep.fields[k];
    if (typeof v !== 'string' || !v.trim()) continue;
    const c = cleanCopy(v, k);
    if (!c) continue;
    if (mentionsOffer(c, ob)) { why.push('offer in ' + k); continue; }
    out[k] = c; if (c !== orig) changed++;
  }
  const n = Object.keys(fields).length;
  if (n && (Object.keys(out).length < Math.ceil(n * 0.6) || changed < Math.ceil(n * 0.5))) { why.push(`kept ${Object.keys(out).length}/${n}, changed ${changed}`); return null; }
  const close = rep.close && typeof rep.close === 'object' ? {
    heading_html: cleanCopy(rep.close.heading_html || rep.close.heading || '', 'close.heading_html'),
    body: cleanCopy(rep.close.body || '', 'close.body'),
    cta: cleanCopy(rep.close.cta || '', 'close.cta'),
  } : null;
  if (close) for (const k of Object.keys(close)) if (mentionsOffer(close[k], ob)) close[k] = '';
  const bar = cleanCopy(rep.bar || '', 'bar');
  return { fields: out, close, bar: bar && !mentionsOffer(bar, ob) ? bar : '' };
}


// ---------- angle audit (t358u): every body section below the hero must be about the campaign's theme and angle ----------
const STOP = new Set('with that this your from what have about make made more every daily simple good real best their there them they will when where which while into than then also just only over under been being does done each ever very much most some such like want need take give keep come goes shop pouch pouches product products brand email'.split(' '));
const stem = (w) => w.slice(0, 5);
function tokens(text, skip) {
  const out = new Set();
  for (const w of String(text || '').toLowerCase().replace(/<[^>]+>/g, ' ').replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)) {
    if (w.length < 4 || STOP.has(w)) continue;
    const st = stem(w); if (skip && skip.has(st)) continue; out.add(st);
  }
  return out;
}
const skipSet = (cat = {}) => { const s = new Set(); for (const t of [cat.brand, ...(cat.products || []).map((p) => p.name)]) for (const w of String(t || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)) if (w.length >= 4) s.add(stem(w)); return s; };
const SECTION_TEXT_KEYS = ['kicker', 'heading_html', 'heading', 'sub', 'body', 'us_label', 'them_label', 'greeting', 'mission', 'statement', 'note'];
function sectionText(s) {
  const parts = [];
  const src = s.type === 'transition' && s.header ? s.header : s;
  for (const k of SECTION_TEXT_KEYS) if (typeof src[k] === 'string') parts.push(src[k]);
  if (src === s) {
    for (const [k, subs] of Object.entries(ARR_OBJ)) if (Array.isArray(s[k])) s[k].forEach((x) => subs.forEach((sk) => x && typeof x[sk] === 'string' && parts.push(x[sk])));
    if (Array.isArray(s.paragraphs)) parts.push(...s.paragraphs.filter((x) => typeof x === 'string'));
  }
  return parts.join(' ');
}
// Returns { vocab, failing: [{ i, type, header }], checked }. A section is off-angle when neither its header nor its copy shares
// a single meaningful word with the angle (theme + angle + the hero headline and subheading). Real review quotes and product
// cards are not judged (their copy is not written); a section with no copy is skipped. Cheap: no model call.
export function angleAudit(plan, cat) {
  const sk = skipSet(cat);
  const secs = plan.sections || [];
  const hero = secs.find((x) => x.type === 'hero' || x.type === 'founder-note') || {};
  const c = plan.campaign || {};
  // t414u: the hero headline is now written by the model too, so only the calendar theme + angle anchor the audit
  const vocab = tokens(`${c.theme || ''} ${c.angle || ''}${hero.type === 'founder-note' ? ' ' + (hero.heading_html || '') : ''}`, sk);
  const failing = []; let checked = 0;
  secs.forEach((s, i) => {
    if (s === hero || ['ticker', 'bridge', 'products-alt', 'products-2up', 'callout', 'reviews', 'reviews-featured'].includes(s.type)) return;
    const text = sectionText(s);
    if (!tokens(text).size) return;
    checked++;
    if (![...tokens(text, sk)].some((t) => vocab.has(t))) failing.push({ i, type: s.type, header: clean1((s.header || s).heading_html || (s.header || s).heading || (s.header || s).kicker || '') });
  });
  const rem = plan.reminder;
  if (rem && rem.heading_html && vocab.size) { checked++; if (![...tokens(`${rem.heading_html} ${rem.body || ''}`, sk)].some((t) => vocab.has(t)) && !/shop|ready|start/i.test(rem.heading_html + ' ' + rem.cta)) failing.push({ i: 'reminder', type: 'close', header: clean1(rem.heading_html) }); }
  return { vocab: [...vocab], failing, checked };
}
const clean1 = (x) => String(x || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);

const DEFAULT_CLOSE = { heading_html: 'Ready when<br>you are.', body: '', cta: 'Shop now' };
// Removes the welcome offer from a plan that keeps its cloned copy (fallback) and sets the regular close.
export function stripOfferFromPlan(plan, ob, theme = '') {
  for (const [k, v] of Object.entries(copyFields(plan))) {
    if (!mentionsOffer(v, ob)) continue;
    const s = scrubOffer(v, ob);
    setPath(plan, k, s || (/heading/.test(k) ? cleanCopy(theme || 'Made for every day', k) : /cta$/.test(k) ? 'Shop now' : ''));
  }
  // the announcement bar falls back to the calendar theme: never an offer line
  if (plan.bar && mentionsOffer(plan.bar, ob)) plan.bar = '';
  if (!plan.bar) { const t = scrubOffer((plan.campaign && plan.campaign.theme) || theme || '', ob); plan.bar = mentionsOffer(t, ob) || !t.trim() ? 'New this week' : cleanCopy(t, 'bar'); }
  // t57 v248 (Taffy C4 "Can I use the $8 code on it?" -> empty question + "Yes."): an FAQ turn the scrub emptied or cut to a stub is
  // dropped whole (the content check refills from the site FAQs)
  for (const sec of plan.sections || []) if (sec && Array.isArray(sec.turns)) sec.turns = sec.turns.filter((t) => turnOk(t));
  const r = plan.reminder || {};
  if (!r.heading_html || mentionsOffer(`${r.heading_html} ${r.body || ''} ${r.cta || ''}`, ob)) plan.reminder = { ...DEFAULT_CLOSE };
  return plan;
}

// t389u: the campaign's featured product (chosen by ID from its description): every section is about THIS product's real benefits
function featuredBrief(plan, cat) {
  const id = plan && plan.campaign && plan.campaign.product_id; if (!id) return null;
  const pr = (cat.products || []).find((x) => x.id === id); if (!pr) return null;
  return { id, name: pr.name, what_it_is: [pr.type, pr.category].filter(Boolean).join(' / ') || undefined, description: String(pr.description || '').slice(0, 420), why_chosen: plan.campaign.product_why || undefined };
}
export async function writeCampaignCopy(env, { p, cat, ob, plans, camps, series = [] }, { chatImpl = chat, batchSize = 3, timeoutMs = 110000 } = {}) {
  const usage = { prompt: 0, completion: 0, cost: 0 };
  const items = camps.filter((c) => plans[c.slot]).map((c) => {
    const plan = plans[c.slot]; const fields = copyFields(plan);
    // a calendar theme about the discount ("Last call for 57% off") gets its hero headline rewritten to a non-discount angle
    const hi = (plan.sections || []).findIndex((s) => s.type === 'hero');
    // t414u (the owner): the hero headline and subheading are always WRITTEN for the campaign (never the calendar theme in capitals)
    if (hi >= 0) { const h0 = plan.sections[hi]; fields[`s${hi}.headline_html`] = h0.headline_html || ''; fields[`s${hi}.sub`] = h0.sub || h0.headline_html || ''; if (!fields[`s${hi}.kicker`]) fields[`s${hi}.kicker`] = h0.kicker || ''; }
    const hs0 = (plan.sections || [])[hi] || (plan.sections || []).find((x) => x.type === 'founder-note') || {};
    const formats = {}; (plan.sections || []).forEach((x, j) => { if (!['ticker', 'bridge', 'products-alt', 'products-2up'].includes(x.type)) formats[`s${j}`] = x.type === 'transition' ? 'section header' : x.type; });
    return { slot: c.slot, row: c.row || {}, featured: featuredBrief(plan, cat), founder: isFounderPlan(plan), fields, formats, hero_headline: String(hs0.headline_html || hs0.heading_html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() };
  });
  const batches = []; for (let i = 0; i < items.length; i += batchSize) batches.push(items.slice(i, i + batchSize));
  const report = { batches: batches.length, written: [], fallback: [], errors: [], rejected: [], duplicates: [], timing: { calls: [] } };
  const tStart = Date.now();
  // attempt 1 = the whole batch; attempt 2 = each unusable campaign on its own (parallel, stricter nudge), so one lazy reply
  // never costs the batch and a campaign that keeps echoing the welcome wording gets a dedicated call
  const callOnce = async (todo, nudge) => {
    const u = { prompt: 0, completion: 0, cost: 0 };
    try {
      const msgs = campaignCopyMessages(p, cat, todo, series);
      if (nudge) msgs[1].content += '\n\nIMPORTANT: your previous reply kept the old welcome wording. Rewrite EVERY field from scratch for the campaign theme; do not return any original text unchanged (except a CTA that already fits).';
      const tc = Date.now();
      const raw = await withTimeout(chatImpl(env, msgs, u), timeoutMs);
      report.timing.calls.push({ n: todo.length, retry: !!nudge, ms: Date.now() - tc, completion: u.completion || 0 });
      usage.prompt += u.prompt || 0; usage.completion += u.completion || 0; usage.cost += u.cost || 0;
      return raw;
    } catch (e) { usage.cost += u.cost || 0; report.errors.push(`${todo.map((x) => x.slot).join('+')}${nudge ? ' (retry)' : ''}: ${String(e && e.message || e).slice(0, 120)}`); return null; }
  };
  const runBatch = async (batch) => {
    const got = {}; let todo = batch;
    for (let attempt = 0; attempt < 2 && todo.length; attempt++) {
      const groups = attempt === 0 ? [todo] : todo.map((b) => [b]);
      const raws = await Promise.all(groups.map((g) => callOnce(g, attempt > 0)));
      const miss = [];
      groups.forEach((g, gi) => { for (const b of g) { const why = []; const raw = raws[gi]; const v = raw ? validateReply(raw[b.slot], b.fields, ob, why) : null; if (v) got[b.slot] = v; else { miss.push(b); report.rejected.push(`${b.slot} (try ${attempt + 1}): ${why.join(', ') || 'no reply'}`); } } });
      todo = miss;
    }
    return got;
  };
  const results = await Promise.all(batches.map(runBatch));
  const got = Object.assign({}, ...results);
  report.timing.first_pass_ms = Date.now() - tStart;
  const seen = new Map();
  for (const it of items) {
    const plan = plans[it.slot];
    const g = got[it.slot];
    if (g) {
      for (const [k, v] of Object.entries(g.fields)) setPath(plan, k, v);
      plan.reminder = g.close && g.close.heading_html ? { heading_html: g.close.heading_html, body: g.close.body, cta: g.close.cta || 'Shop now' } : { ...DEFAULT_CLOSE };
      if (g.bar) plan.bar = g.bar;
      plan.campaign = { ...(plan.campaign || {}), copy: 'deepseek' };
      report.written.push(it.slot);
    } else {
      plan.campaign = { ...(plan.campaign || {}), copy: 'fallback-welcome-copy' };
      report.fallback.push(it.slot);
    }
    stripOfferFromPlan(plan, ob, it.row.theme);
    const hs = (plan.sections || []).find((s) => s.type === 'hero');
    if (hs) fixHeroTrio(hs, it.row || {});
    if (hs && mentionsOffer(hs.headline_html, ob)) hs.headline_html = 'MADE FOR<br>EVERY DAY.';
    if (plan.campaign && mentionsOffer(plan.campaign.theme, ob)) plan.campaign.theme_had_offer = true;
    // no two campaigns share body copy (headers + bodies, CTAs ignored)
    const sig = Object.entries(copyFields(plan)).filter(([k]) => !/cta$/.test(k) && !/kicker$/.test(k)).map(([, v]) => v).join('|');
    if (sig && seen.has(sig)) report.duplicates.push(`${it.slot} = ${seen.get(sig)}`); else seen.set(sig, it.slot);
  }
  // angle audit (t358u): sections still off-angle get ONE targeted retry (only those fields, one call per campaign, parallel);
  // whatever still fails is surfaced (plan.campaign.off_angle) for the campaign_body_on_angle gate
  report.off_angle = []; report.angle_retried = [];
  const tAngle = Date.now();
  const bad = [];
  for (const it of items) {
    const plan = plans[it.slot]; if (!plan || (plan.campaign || {}).copy !== 'deepseek') continue;
    const au = angleAudit(plan, cat);
    if (au.failing.length) bad.push({ it, au });
  }
  await Promise.all(bad.map(async ({ it, au }) => {
    const plan = plans[it.slot];
    const idx = new Set(au.failing.map((f) => String(f.i)));
    const fields = {};
    for (const [k, v] of Object.entries(copyFields(plan))) if (idx.has(k.split('.')[0].slice(1)) && !/cta$/.test(k)) fields[k] = v;
    if (!Object.keys(fields).length && !idx.has('reminder')) return;
    report.angle_retried.push(it.slot);
    const item = { ...it, fields };
    const u = { prompt: 0, completion: 0, cost: 0 };
    try {
      const msgs = campaignCopyMessages(p, cat, [item], series);
      msgs[1].content += `\n\nIMPORTANT: these sections drifted off the angle. Rewrite ONLY the given fields so each header and body is clearly about "${it.row.theme}" (${it.row.angle || ''}). Use the angle's own vocabulary: ${au.vocab.slice(0, 10).join(', ')}. Same keys.`;
      const raw = await withTimeout(chatImpl(env, msgs, u), timeoutMs);
      usage.prompt += u.prompt || 0; usage.completion += u.completion || 0; usage.cost += u.cost || 0;
      const v = validateReply(raw && raw[it.slot], fields, ob, []) || (raw && raw[it.slot] && raw[it.slot].fields ? { fields: Object.fromEntries(Object.entries(raw[it.slot].fields).filter(([k, x]) => k in fields && typeof x === 'string').map(([k, x]) => [k, cleanCopy(x, k)]).filter(([, x]) => x && !mentionsOffer(x, ob))), close: null } : null);
      if (v) {
        for (const [k, x] of Object.entries(v.fields)) setPath(plan, k, x);
        if (idx.has('reminder') && raw[it.slot].close && raw[it.slot].close.heading_html) {
          const cl = { heading_html: cleanCopy(raw[it.slot].close.heading_html, 'close.heading_html'), body: cleanCopy(raw[it.slot].close.body || '', 'close.body'), cta: cleanCopy(raw[it.slot].close.cta || 'Shop now', 'close.cta') };
          if (!mentionsOffer(`${cl.heading_html} ${cl.body}`, ob)) plan.reminder = cl;
        }
      }
    } catch (e) { usage.cost += u.cost || 0; report.errors.push(`angle retry ${it.slot}: ${String(e && e.message || e).slice(0, 100)}`); }
    stripOfferFromPlan(plan, ob, it.row.theme);
  }));
  report.timing.angle_retry_ms = Date.now() - tAngle;
  for (const it of items) {
    const plan = plans[it.slot]; if (!plan) continue;
    const au = angleAudit(plan, cat);
    const isFb = (plan.campaign || {}).copy !== 'deepseek';
    plan.campaign = { ...(plan.campaign || {}), off_angle: au.failing.map((f) => f.i), angle_vocab: au.vocab.slice(0, 12) };
    if (au.failing.length || isFb) report.off_angle.push(`${it.slot}${isFb ? ' (welcome copy fallback)' : ''}: ${au.failing.map((f) => f.header || f.type).join(' | ') || 'all'}`.slice(0, 200));
  }
  return { usage, report };
}

// t57 v248: the FAQ turn rule lives with the structural validator
export { turnOk, STUB_ANSWER_RE } from './struct-qa.js';
import { turnOk } from './struct-qa.js';
