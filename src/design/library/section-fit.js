// t57 v253 step 4 (the owner 1:12 PM): section fit for the email's ANGLE, decided in code. Haiku still picks the layouts (taste), but only
// from options that suit the angle, and its picks are validated against the same rules with a deterministic fallback.
//   1. every body-section / closing layout ID carries a fixed purpose tag set (SECTION_PURPOSE)
//   2. each email's angle -> intents, deterministically: the welcome step's job (WELCOME_INTENTS), else campaign theme / angle keywords
//   3. options are pre-filtered to fitting layouts before Haiku sees them (>= 2 per family kept where possible; none fit -> neutral ones)
//   4. after Haiku: an off-angle or missing pick -> the best-fitting layout not used by the email before (fewest uses so far)
export const PURPOSES = ['social_proof', 'education', 'product_spotlight', 'offer', 'story', 'gifting'];
const T = (...t) => t;
export const SECTION_PURPOSE = {
  // products family
  'products-offset': T('product_spotlight'), 'products-ranked': T('social_proof', 'product_spotlight'), 'products-checker': T('product_spotlight', 'education'),
  'products-polaroid': T('story', 'gifting', 'product_spotlight'), 'products-circles': T('product_spotlight', 'gifting'), 'products-panels': T('product_spotlight'),
  'collection-bands': T('product_spotlight'), 'products-grid3': T('product_spotlight', 'offer'), 'products-edge3': T('story', 'product_spotlight'),
  'products-gallery': T('product_spotlight'), 'products-ticks': T('offer', 'product_spotlight'), 'products-stack': T('gifting', 'offer'),
  'products-guide': T('gifting'), 'products-split': T('gifting', 'product_spotlight'), 'products-salecard': T('offer'), 'products-corner': T('offer'),
  'products-framed': T('product_spotlight', 'story', 'gifting'), 'products-sizes': T('offer', 'product_spotlight'), 'edu-options': T('education', 'product_spotlight'),
  'products-collection': T('product_spotlight', 'story'),
  // reviews family
  'review-post': T('social_proof'), 'reviews-story': T('social_proof', 'story'), 'reviews-collage': T('social_proof', 'story'), 'reviews-stars': T('social_proof', 'offer'),
  'reviews-darkquote': T('social_proof'), 'reviews-ugctag': T('social_proof', 'product_spotlight'), 'reviews-qrows': T('social_proof', 'education'),
  // comparison
  'compare-table': T('education', 'product_spotlight'), 'versus-cols': T('education', 'social_proof'),
  // steps / how-to
  'tips-list': T('education'), 'pill-columns': T('education'), 'steps-tabs': T('education', 'product_spotlight'),
  // feature / spotlight
  'annotated': T('product_spotlight', 'education'), 'statement-box': T('story', 'offer'), 'feature-pills': T('product_spotlight'), 'edu-checks': T('education', 'product_spotlight'),
  'reviews-pills': T('social_proof', 'product_spotlight'), 'edu-stagger': T('education'), 'offer-benefitrows': T('offer', 'product_spotlight'),
  // faq
  'myth-fact': T('education'),
  // trust strip
  'B-LINED': T('social_proof'), 'B-BADGES': T('social_proof', 'offer'), 'B-MARQUEE': T('social_proof', 'offer'),
  // founder / letter
  'FN-STORY': T('story'), 'FN-POLA': T('story'), 'FN-QUOTE': T('story', 'social_proof'), 'FN-ARCH': T('story'), 'FN-MAIL': T('story'), 'FN-CARD': T('story'), 'FN-INLINE': T('story'),
  'letter-email': T('story'), 'edu-article': T('education', 'story'),
  // closings
  'C-STATEMENT': T('story'), 'C-TICKET': T('offer'), 'C-BAND': T('offer', 'product_spotlight'), 'C-SIGNED': T('story'), 'C-PICKS': T('product_spotlight', 'gifting'),
  'C-BLEED': T('product_spotlight', 'story'), 'C-CATS': T('product_spotlight', 'gifting'), 'C-PHOTO': T('story', 'product_spotlight'), 'C-PODIUM': T('product_spotlight'),
  'C-EBOOK': T('education'), 'C-REFER': T('social_proof', 'offer'),
};
// general-purpose layouts: kept when nothing in a family fits the angle (with the proven default 'as-is')
export const NEUTRAL = new Set(['as-is', 'products-offset', 'products-framed', 'review-post', 'reviews-stars', 'compare-table', 'tips-list', 'feature-pills', 'myth-fact', 'B-LINED', 'FN-CARD', 'letter-email', 'C-STATEMENT', 'C-BAND']);
// the parts this applies to: the body families of variety.js plus the closing (never hero / topbar / header / footer / divider / mode)
export const FIT_PARTS = new Set(['products', 'reviews', 'versus', 'steps', 'feature', 'faq', 'trust', 'founder', 'letter', 'closing']);

// welcome steps (orchestrate.js WELCOME_JOB) -> intents, strongest first
export const WELCOME_INTENTS = {
  1: ['offer', 'product_spotlight'], 2: ['story'], 3: ['social_proof', 'education', 'product_spotlight'], 4: ['story', 'education'],
  5: ['education', 'product_spotlight'], 6: ['social_proof'], 7: ['education', 'social_proof'], 8: ['story', 'offer'],
};
// campaign theme / angle keywords -> intents (campaigns carry theme + angle only, so the "type" is read from these words)
export const INTENT_WORDS = [
  ['offer', /\bsale\b|%\s*off|\bdiscount|\bdeals?\b|\bsave\b|\bsavings\b|\bbfcm\b|black friday|cyber monday|\bflash\b|last chance|ends (today|tonight|soon)|final hours|clearance|\bpromo|free shipping|\bbogo\b|\boffer\b|\bcode\b|\bbundle and save|\bdoorbuster/i],
  ['gifting', /\bgifts?\b|gifting|holiday|christmas|xmas|hanukkah|valentine|mother'?s day|father'?s day|stocking|\bpresents?\b|secret santa|for (him|her|them)\b|gift guide/i],
  ['social_proof', /\breviews?\b|\bloved\b|fan favou?rite|customer favou?rite|best[- ]?sell|\bcustomers?\b|testimonial|top[- ]rated|\brated\b|community|\bugc\b|5[- ]star|five[- ]star|people (are|love)|most popular|\bwhat (you|they)('re| are) saying/i],
  ['education', /\bhow to\b|\bhow (it|we|they)\b|(?<!gift )\bguide\b|\btips?\b|\blearn|\bwhy\b|science|ingredients?|\broutine|\bmyths?\b|\bfaqs?\b|explained|\bbenefits?\b|\bcompare|\bvs\.?\b|versus|difference|\bnutrition|\bprotein\b|\bsourc|\bbrew|\brecipes?\b|\bpairing/i],
  ['story', /\bfounder|\bour story|\bstory\b|behind the|\bmission|\bjourney|our why|\bmeet (the )?team|\bteam\b|\borigin|anniversary|thank you|\bletter\b|\bmade by\b|\bfamily\b|\bheritage/i],
  ['product_spotlight', /\bnew\b|\blaunch|\bdrop\b|introduc|meet the|spotlight|restock|back in stock|\bcollection|\bflavou?rs?\b|\bhero product|\bfeatured?\b|\bbestseller|\bscent|\bshade|\bline ?up/i],
];
const strip = (h) => String(h || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

export function emailIntents(slot, plan) {
  const m = String(slot).match(/^(welcome|campaign)-(\d+)$/); const c = (plan && plan.campaign) || {};
  if (m && m[1] === 'welcome' && !c.theme && !c.angle) return { intents: (WELCOME_INTENTS[+m[2]] || ['product_spotlight']).slice(), source: 'welcome step ' + m[2], words: [] };
  const text = strip(c.theme) + ' | ' + strip(c.angle);
  const hits = []; const words = [];
  for (const [intent, re] of INTENT_WORDS) { const w = text.match(re); if (w) { hits.push({ intent, at: text.search(re) }); words.push(w[0].toLowerCase()); } }
  // theme words (before the "|") outrank angle words; then position in the text
  const theme = strip(c.theme);
  hits.sort((a, b) => ((a.at < theme.length ? 0 : 1) - (b.at < theme.length ? 0 : 1)) || (a.at - b.at));
  const intents = hits.map((h) => h.intent);
  return intents.length ? { intents, source: 'campaign keywords', words } : { intents: ['product_spotlight'], source: 'campaign default', words: [] };
}
// fit of one layout for the intents: strongest intent 3, next 2, rest 1; 0 = off-angle
export function fitScore(id, intents) {
  const tags = SECTION_PURPOSE[id] || []; let s = 0;
  (intents || []).forEach((it, i) => { if (tags.includes(it)) s += Math.max(1, 3 - i); });
  return s;
}
// per email, per family: the layouts that fit (best first); >= 2 kept where the family has them; none fit -> the neutral ones
export function fitFamily(ids, intents) {
  const all = [...new Set(ids || [])]; if (all.length <= 1) return { keep: all, fit: all.filter((id) => fitScore(id, intents) > 0), neutral_only: false };
  const fit = all.filter((id) => fitScore(id, intents) > 0).sort((a, b) => fitScore(b, intents) - fitScore(a, intents));
  const keep = fit.slice();
  if (keep.length < 2) for (const id of all) { if (keep.length >= 2) break; if (NEUTRAL.has(id) && !keep.includes(id)) keep.push(id); }
  if (keep.length < 2) for (const id of all) { if (keep.length >= 2) break; if (!keep.includes(id)) keep.push(id); } // variety floor
  return { keep, fit, neutral_only: !fit.length };
}
export function fitOptions(options, plans) {
  const out = {}; const intents = {}; const report = {};
  for (const [sl, parts] of Object.entries(options || {})) {
    const ei = emailIntents(sl, (plans || {})[sl]); intents[sl] = ei;
    out[sl] = {}; report[sl] = {};
    for (const [part, ids] of Object.entries(parts || {})) {
      if (!FIT_PARTS.has(part)) { out[sl][part] = ids; continue; }
      const f = fitFamily(ids, ei.intents); out[sl][part] = f.keep;
      if (f.keep.length !== (ids || []).length) report[sl][part] = { kept: f.keep, dropped: (ids || []).filter((id) => !f.keep.includes(id)), neutral_only: f.neutral_only };
    }
  }
  return { options: out, intents, report };
}
// after Haiku: every fit part gets a pick from its fitted list; off-angle / missing picks fall back to the best fit, never the id the
// email before used for that part, fewest series uses first (the same rotation ledgerEnforce applies afterwards)
export function enforceFit(emails, fitted, intents, history = [], order = null) {
  const out = JSON.parse(JSON.stringify(emails || {})); const fixes = [];
  const count = {}; const last = {};
  const bump = (part, id) => { (count[part] = count[part] || {})[id] = (count[part][id] || 0) + 1; last[part] = id; };
  for (const [, p] of history || []) for (const [part, id] of Object.entries(p || {})) if (part !== 'why') bump(part, id);
  const slots = order || Object.keys(fitted || {});
  for (const sl of slots) {
    const e = (out[sl] = out[sl] || { hero: null, parts: {}, defaulted: true }); e.parts = e.parts || {};
    const ints = (intents[sl] && intents[sl].intents) || [];
    for (const [part, ids] of Object.entries(fitted[sl] || {})) {
      if (!FIT_PARTS.has(part) || !ids || ids.length < 2) { if (e.parts[part]) bump(part, e.parts[part]); continue; }
      const cur = e.parts[part];
      if (cur && ids.includes(cur)) { bump(part, cur); continue; }
      const n = (id) => ((count[part] || {})[id] || 0);
      const ranked = ids.filter((id) => sl === 'welcome-1' || id !== last[part]).sort((a, b) => (fitScore(b, ints) - fitScore(a, ints)) || (n(a) - n(b)));
      const pick = ranked[0] || ids[0];
      fixes.push(sl + '.' + part + ': ' + (cur ? cur + ' (off-angle)' : '(no pick)') + ' -> ' + pick);
      e.parts[part] = pick; bump(part, pick);
      if (!e.why) e.why = 'code fit: ' + ints.slice(0, 2).join(' + ');
    }
  }
  return { emails: out, fixes };
}
