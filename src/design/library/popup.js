// Design library pop-up: reuses the locked 4-step pop-up template (fixed Steps 2-4 copy, safe-zone checks) and applies
// two library fixes that the stored Ridge run showed were missing:
//   1. button pop colour = the library's one pop (saturated scraped accent) instead of a neutral palette CTA;
//   2. when the bottom-right corner product is hidden because the exit line ("No thanks...") crosses its corner zone,
//      raise the exit line in steps until both corners fit (measured from the page's own __popupQa).
import { popupHtml } from '../../templates/popup/index.js';
import { brandPalette } from '../../brand-palette.js';
import { COLLIDE_SRC } from './collide.js';
import { LOGO_FIT_SRC } from './logo-fit.js';
import { distinctCornerPool } from '../../assets/catalogue-adapter.js';

// Ordered remedies, tried on Step 1 until both corner products are shown (measured by the page's own __popupQa):
//  1. lift: raise the exit line above the bottom-right corner zone (keeps it on one line);
//  2. narrow: let the exit line wrap inside a centred max-width so it stays left of the bottom-right corner.
// Local Ridge repro (box Chrome, debugging only): lift 84 and narrow 210 both made the BR product fit at full scale.
// Order matters: keep the exit line on ONE line like the hand-built Graza pop-up. Worker diag (preview v102, 450-wide card):
// the one-line exit ink spans x 90-360 and the BR corner product starts at x 366, but the 12px clear gap makes the template
// treat them as overlapping; after shrinking the BR product the template then hides it as "clipped" (< 55% on the card).
// So: lift the exit line, then slide the one-line exit left (away from BR), and only wrap it as a last resort. Shrinking BR
// with CSS made the template's "clipped" check fail, so it is not a remedy.
export const POPUP_REMEDIES = [{}, { lift: 56 }, { lift: 84 }, { shift: 12 }, { shift: 20 }, { shift: 32 }, { shift: 56 }] // v252: no 'narrow' (wrapping) remedy: the exit line stays on one line
  .map((r) => ({ lift: 0, narrow: 0, shift: 0, ...r }));

export function libraryPopupTheme(p, k) {
  const t = { ...(p.theme || {}), display_name: p.brand_name, _copy: { popup: (p.copy && p.copy.popup) || [] } };
  const pal = brandPalette(t);
  // pop-up buttons use the same palette CTA as the emails (brandPalette().cta); no library override
  // Ridge stores _popup_slots from the production run with BR scale 0.62 (the scale it was shrunk to before being hidden).
  // Replaying it makes the library pop-up start BR already shrunk, so the exit-line lift can never rescue it.
  delete t._popup_slots;
  // Corner products (t348u: Liquid Plus pop-ups had none). The template only tries each product's main image and the next
  // two gallery images; on single-product brands those can all be label panels on a coloured ground, which the cut-out
  // rejects. Add the library's clean images (transparent cut-outs, clean packshots, lifestyle scenes, AI packshot) as
  // candidates, text/label images excluded.
  const extra = distinctCornerPool((k && Array.isArray(k.cornerPool) ? k.cornerPool : []).filter(Boolean));
  // v263: the ONE AI corner render is the only corner source on every step. Removed: a theme's stored popup_cutouts (older pipelines'
  // real-photo cut-outs) used to win over the library pool, and a stored popup_plan.corners = 'hide' hid the corner; both let a real
  // photo or no product reach a library pop-up.
  delete t.popup_cutouts;
  if (t.popup_plan && t.popup_plan.corners === 'hide') { t.popup_plan = { ...t.popup_plan }; delete t.popup_plan.corners; }
  if (extra.length) t._lib_corner_pool = extra;
  t._lib_corners_only = true;
  return t;
}

// v265 (the owner 12:58 PM Dec 16): the Muse pop-up background and its in-page scrim / panel measurement (POPUP_BG_JS) are removed.
// Every pop-up shows the template's code-made brand gradient (templates/popup/index.js bgGrad), as in the 1059a3b test.

export const POPUP_LOGO_U = 52;
export const POPUP_OPTOUT_U = 240;
export const OPTOUT_ONE_LINE = '.optout{white-space:nowrap!important;max-width:none!important;font-size:calc(var(--u)*12.5)!important;letter-spacing:0!important;margin-left:auto!important;margin-right:auto!important;text-wrap:nowrap}';
export const POPUP_MIN_LIFT = 26;
export function libraryPopupHtml(p, k, abs, step, offer, footLift = 0, narrow = 0, shift = 0, lock = null) {
  footLift = Math.max(Number(footLift) || 0, POPUP_MIN_LIFT);
  const th = libraryPopupTheme(p, k);
  // t57 v228: Steps 2-4 (and any re-render) reuse Step 1's corner geometry exactly
  if (Array.isArray(lock) && lock.length) th._popup_lock = lock;
  let html = popupHtml(th, abs, step, offer);
  // v264: renderLibraryPopups loads every step with page.setContent, which re-opens the SAME window (document.open keeps the globals),
  // so window.__popupReady / __popupQa from the previous step survived into the next one. Every load starts clean.
  html = html.replace(/<head([^>]*)>/i, '<head$1><script>window.__popupReady=undefined;window.__popupQa=undefined;<\/script>');
  const css = [];
  // inline style (not a stylesheet rule) so nothing in the template can override the lift
  if (footLift > 0) html = html.replace('<div class="foot">', `<div class="foot" style="margin-bottom:calc(var(--u)*${footLift})">`);
  if (k && k.popInk && k.pop) css.push(`.answers button,.cta{background:${k.pop};color:${k.popInk}}`);
  // CTA (the owner t340u): thick, short and centred. Quiz answers stay full-width stacked buttons.
  css.push(`.cta{width:auto !important;min-width:62%;max-width:86%;margin-left:auto !important;margin-right:auto !important;display:block !important;font-weight:800 !important}`);
  // v252 (the owner 12:02 PM): the exit line is ALWAYS one line (nowrap, font fitted to the card width; --u scales with the card, so mobile too)
  if (shift > 0) css.push(`.optout{transform:translateX(calc(var(--u)*-${shift}))}`);
  // Skill rule (popup-design.md): the exit line is plain text, not underlined.
  css.push('.optout{text-decoration:none!important}');
  // Top-left corner product: the template bleeds 30% of its width off the left edge. On preview v103 Ridge the TL product
  // showed only ~67% of its width, reading as cropped too hard next to the hand-built Graza pop-up (bottle mostly on the card).
  // Pull TL back in so roughly 85% of its width is on the card; it still bleeds off the corner.
  css.push('.corner-tl{margin-left:calc(var(--u)*24)!important}');
  // t414u (the owner): the pop-up logo is fitted bigger (was 36u tall) and the exit line is kept narrow and lifted by default, so the
  // bottom-right corner product always has a clear zone and renders next to the top-left one (no hidden BR product, no retry loop)
  css.push('.logo{height:calc(var(--u)*' + POPUP_LOGO_U + ')!important;max-width:calc(var(--u)*240)!important}');
  css.push(OPTOUT_ONE_LINE);
  if (css.length) html = html.replace('</head>', `<style id="lib-popup">${css.join('')}</style></head>`);
  return html;
}

// t386u: the pop-up logo goes through the same measured ladder as the emails (keyed ground, as stored -> white -> dark, plate last)
// against the card's own ground colour, and the result is reported as `logos` for the logo_contrast check.
export const POPUP_QA_JS = `(function () { ${COLLIDE_SRC}
${LOGO_FIT_SRC}
return window.__popupReady.then(async function () {
  var logoRecs = [];
  try {
    var lgs = Array.prototype.slice.call(document.querySelectorAll('img.logo'));
    for (var li = 0; li < lgs.length; li++) {
      var n = lgs[li].parentElement, bgc = null;
      while (n && !bgc) { var m = (getComputedStyle(n).backgroundColor || '').match(/rgba?\\(\\s*(\\d+)[,\\s]+(\\d+)[,\\s]+(\\d+)(?:[,\\s\\/]+([\\d.]+))?/); if (m && (m[4] === undefined || +m[4] > 0.5)) bgc = [+m[1], +m[2], +m[3]]; n = n.parentElement; }
      var rec = await window.__fitLogo(lgs[li], bgc || [255, 255, 255]); rec.where = 'pop-up'; logoRecs.push(rec);
    }
  } catch (e) { logoRecs.push({ where: 'pop-up', decision: 'error: ' + String(e && e.message || e).slice(0, 60), contrast: 0 }); }
  var collisions = null; try { collisions = window.__collide({ fix: false, textOnly: true }); } catch (e) { collisions = { error: String(e && e.message || e), remaining: [] }; }
  var q = window.__popupQa || {};
  var fr = document.querySelector('.frame').getBoundingClientRect();
  function ink(sel) { var el = document.querySelector(sel); if (!el) return null; var rg = document.createRange(); rg.selectNodeContents(el); var r = rg.getClientRects()[0] || el.getBoundingClientRect(); return [Math.round(r.left - fr.left), Math.round(r.top - fr.top), Math.round(r.width), Math.round(r.height)]; }
  var foot = document.querySelector('.foot');
  return JSON.stringify({ logos: logoRecs, slots: (q.slots || []).map(function (s) { return { corner: s.corner, id: s.id, hidden: !!s.hidden, w_pct: s.w_pct, h_pct: s.h_pct, scale: s.scale, nudge: s.nudge, rect: s.rect }; }), locked: !!q.locked, violations: (q.violations || []).length, answer_fit: q.answer_fit || null, rejected: (q.rejected || []).slice(0, 12), cands: (q.cache || []).length, single_product_reuse: !!q.single_product_reuse,
    fixes: (q.fixes || []).map(function (f) { return f.corner + ':' + f.how + ':' + f.because; }),
    diag: { frame: [Math.round(fr.width), Math.round(fr.height)], optout_ink: ink('.optout'), optout_lines: (function () { var e = document.querySelector('.optout'); if (!e) return null; var rg = document.createRange(); rg.selectNodeContents(e); var ys = {}; [].forEach.call(rg.getClientRects(), function (x) { if (x.width > 1) ys[Math.round(x.top)] = 1; }); return Object.keys(ys).length; })(), foot_margin: foot ? foot.style.marginBottom : null, first_rects: q.first && q.first.rects }, collisions: collisions && !collisions.error ? { checked: collisions.checked, found: collisions.found, remaining: collisions.remaining } : { error: collisions && collisions.error } });
}); })()`;

// v264: the one render in BOTH corners (top-left and bottom-right), both visible, neither touching copy
export const POPUP_CORNERS = ['tl', 'br'];
export function cornersOk(qa) {
  const s = (qa && qa.slots) || [];
  return POPUP_CORNERS.every((c) => s.some((x) => x.corner === c && !x.hidden)) && s.every((x) => !x.hidden) && !(qa && +qa.violations > 0);
}

// t57 v228 (the owner t457u): the corner geometry Step 1 settled on, used to lock Steps 2-4 to the exact same size and anchor
export function cornerLock(qa) {
  return ((qa && qa.slots) || []).filter((s) => s && !s.hidden && s.corner).map((s) => ({ corner: s.corner, scale: s.scale == null ? 1 : +s.scale, nudge: s.nudge == null ? 0 : +s.nudge }));
}
// merge locks: per corner the smallest scale and the largest nudge (so the geometry fits every step it is used on)
export function mergeLocks(...locks) {
  const by = {};
  for (const l of locks) for (const s of l || []) { const c = by[s.corner]; by[s.corner] = c ? { corner: s.corner, scale: Math.min(c.scale, s.scale), nudge: Math.max(c.nudge, s.nudge) } : { ...s }; }
  return Object.values(by);
}
