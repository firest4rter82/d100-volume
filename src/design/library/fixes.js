// Code-applied fixes. Inputs: deterministic in-page audit (desktop + mobile) and the vision review JSON.
// Each fix changes the plan (image swap, transition, ticker colour, letter variant) and code re-assembles the HTML.

export function codeDefects({ desktop, mobile }) {
  const out = [];
  const add = (view, a) => {
    if (!a) return;
    const b = a.blocking || {}, r = a.review || {};
    for (const [k, id] of [['brokenImgs', 'C5'], ['overflow', 'D1'], ['offCanvas', 'D1'], ['clipped', 'E2'], ['ellipsis', 'E2'], ['placeholders', 'H1']]) for (const x of b[k] || []) out.push({ id, severity: 'blocking', view, where: k, evidence: String(x), fix: 'none', source: 'code' });
    for (const x of r.widows || []) out.push({ id: 'E1', severity: 'blocking', view, where: 'copy fit', evidence: String(x), fix: 'headline_break', source: 'code' });
    for (const x of r.btnMisaligned || []) out.push({ id: 'D2', severity: 'blocking', view, where: 'product cards', evidence: String(x), fix: 'none', source: 'code' });
    for (const x of r.stretched || []) out.push({ id: 'C2', severity: 'blocking', view, where: 'image', evidence: String(x), fix: 'none', source: 'code' });
    for (const x of r.lowContrast || []) out.push({ id: 'E5', severity: 'blocking', view, where: 'contrast', evidence: String(x), fix: 'none', source: 'code' });
    // Colour inversion on a dark band (paper button, ink label) is the contrast remedy, not a second button style:
    // compare shape, border, font, size and case only (preview v109 W4/W7 flagged the inverted CTA as F1).
    const styles = [...new Set(((a.facts && a.facts.buttonStyles) || []).map((x) => String(x).split('|').slice(1).map((y) => y.trim()).join('|')))];
    if (styles.length > 1) out.push({ id: 'F1', severity: 'blocking', view, where: 'buttons', evidence: styles.join(' || '), fix: 'none', source: 'code' });
  };
  add('desktop', desktop); add('mobile', mobile);
  return out;
}

// ---- t57 v252 (the owner t561u/t568u): Haiku's visual-QA issue codes -> deterministic plan fixes (one re-render at most) ----
// Returns { applied: [...], flagged: [{ id, where, evidence }] } - what no code fix covers goes to the dashboard as a flag.
export function applyVisualFixes(plan, defects, cat, state = {}) {
  const applied = []; const flagged = [];
  const hero = (plan.sections || []).find((s) => s.type === 'hero');
  for (const d of defects || []) {
    if (!d || d.severity !== 'blocking') continue;
    const key = 'v:' + d.fix + ':' + d.id; if (state[key]) continue;
    const flag = () => flagged.push({ id: d.id, where: String(d.where || '').slice(0, 60), evidence: String(d.evidence || '').slice(0, 140) });
    // v263 (the owner 11:11 AM: layout and centring come from code, Haiku judges taste only): Haiku's button-fit / centring (Q2, E3),
    // divider-kind (transition_swap) and logo-colour (logo_dark / logo_light) findings are FLAGGED, never applied. Code owns them:
    // align-qa.js measures centring + button fit (-> plan.qa_centre / qa_cta_short), the divider is fitted in code (planned dividers,
    // Dec 16 rule), the logo treatment is picked from measured contrast (logo ladder).
    if (d.fix === 'button_fit' || d.id === 'Q2' || d.id === 'E3' || d.fix === 'transition_swap' || d.fix === 'logo_dark' || d.fix === 'logo_light') { flag(); state[key] = 1; }
    else if (d.fix === 'copy_short') { if (!plan.qa_blurb_short) { plan.qa_blurb_short = true; applied.push('card copy tightened (Haiku ' + d.id + ')'); } state[key] = 1; }
    // t57 v260 (rules HERO-IMAGE / TEXT-HERO-CAP): Haiku's "hero image unfit" only becomes a text hero when the one validator allows it
    // (never a welcome email; campaigns within the series caps). Otherwise the image is kept and the finding is flagged.
    else if (d.fix === 'text_hero' && hero && hero.variant !== 'H-P' && !hero.text_style && !(typeof state.textOk === 'function' && state.textOk())) { flag(); state[key] = 1; }
    else if (d.fix === 'text_hero' && hero && hero.variant !== 'H-P' && !hero.text_style) {
      hero.image = null; hero.image_id = null; hero.ai_scene = false; hero.edge = null; hero.layout = null; hero.framed = false; hero.cutout = false; hero.text_only = true; hero.text_style = 'T-HEADLINE';
      applied.push('hero -> text-led hero (Haiku: ' + String(d.evidence || 'hero image unfit').slice(0, 80) + ')'); state[key] = 1;
    }
    else flag();
  }
  return { applied, flagged };
}
