// Filters for the cheap vision review. Evidence from the Ridge preview runs (v99/v100):
//  - vision repeated the same defect twice in one reply;
//  - vision flagged W1's designed two-line headline "CARRY LESS. / SAVE 15%." as "'SAVE' alone on the last line"
//    (a deliberate <br> line break is not a widow);
//  - vision asked to swap W2's real founder portrait for a product scene ("not a product photo as expected");
//  - vision said W1 "does not contain a brand story" although W1 must open with the offer.
// Rules are general (slot jobs + code-measured facts), not brand-specific.

const textOf = (html) => String(html || '').replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();

function plannedHeadlineLines(plan) {
  const hero = (plan.sections || []).find((s) => s.type === 'hero');
  if (!hero) return [];
  return String(hero.headline_html || hero.headline || '').split(/<br\s*\/?>/i).map(textOf).filter(Boolean);
}

export function ignoreVisionDefect(d, { slot, plan }) {
  if (!d || d.source === 'code') return null;
  const ev = String(d.evidence || '');
  if (d.id === 'E1') {
    // a line that is exactly one of the planner's designed headline lines is intentional
    const lines = plannedHeadlineLines(plan).map((l) => l.toLowerCase().replace(/[^\p{L}\p{N}%]+/gu, ' ').trim());
    const quoted = [...ev.matchAll(/['"\u2018\u201c]([^'"\u2019\u201d]+)['"\u2019\u201d]/g)].map((m) => m[1].toLowerCase().replace(/[^\p{L}\p{N}%]+/gu, ' ').trim());
    if (lines.length >= 2 && quoted.some((q) => lines.includes(q))) return 'designed headline line break';
    // code audit measures widows exactly; a vision widow claim is advisory only
    return 'widow claims come from the code audit only';
  }
  if (d.id === 'A4' && slot === 'welcome-1' && /brand story|founder/i.test(ev)) return 'W1 opens with the offer by design';
  if ((d.id === 'B5' || d.id === 'A4') && (slot === 'welcome-2' || slot === 'welcome-8')) {
    const hero = (plan.sections || []).find((s) => s.type === 'hero');
    if (hero && hero.image_id === 'FOUNDER' && (/founder|person|portrait/i.test(ev) || d.fix === 'hero_swap')) return 'W2/W8 hero is the real founder portrait by design';
  }
  // Vision compared W3/W4 to the founder letter ("reads as a comparison card, not a warm founder letter") although only
  // W2/W8 are founder letters (preview v108).
  if (d.id === 'A4' && !['welcome-2', 'welcome-8'].includes(slot) && /founder letter|founder note/i.test(ev)) return 'only W2/W8 are founder letters';
  // B1 hero seam: H-A heroes always have a designed top edge (long eased fade on W1, brand-shaped edge on W3-W7), and
  // H-P founder heroes have no band at all. Vision still called these "hard seams" (preview v110: B1 on W1, W2, W4, W5, W6).
  if (d.id === 'B1' && /hero|band/i.test(ev) && /seam|colou?r jump/i.test(ev) && !/bottom|next section|below the photo/i.test(ev)) {
    const hero = (plan.sections || []).find((s) => s.type === 'hero');
    if (hero) return hero.variant === 'H-P' ? 'H-P founder hero has no colour band' : `H-A hero top edge is designed (${hero.edge ? hero.edge + ' shape' : 'long eased fade'})`;
  }
  // "correctly ..." statements are passes, not defects
  if (/(correctly|is correct|as intended|sufficient)/i.test(ev)) return 'vision statement says the email is correct';
  return null;
}

export function echoesChecklist(d, defectTexts) {
  // Vision sometimes returns the checklist wording itself as a "defect" ("The offer callout is the first row.")
  // drop negations so "Not every content section has its own CTA button." still matches the checklist line it copied
  const norm = (x) => String(x || '').toLowerCase().replace(/\b(not|no|missing|lacks?)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
  const ev = norm(d.evidence);
  if (!ev) return false;
  return (defectTexts || []).some((t) => { const n = norm(t); return n && (ev === n || (ev.length > 20 && n.includes(ev)) || (n.length > 20 && ev.includes(n))); });
}

export function dedupeDefects(list) {
  const seen = new Set(); const out = [];
  for (const d of list || []) {
    const k = [d.id, d.view, String(d.evidence || '').toLowerCase().replace(/\s+/g, ' ').trim()].join('|');
    if (seen.has(k)) continue;
    seen.add(k); out.push(d);
  }
  return out;
}
