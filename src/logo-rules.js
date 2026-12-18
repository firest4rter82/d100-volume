// =====================================================================================================================
// LOGO RULES (t57 v256). One shared module for every brand logo that sits on an AI scene hero (email) or on the gift page.
// Read this block first; the code below only implements it.
//
//   1. A logo is NEVER transparent, faded or washed out. Every treatment is fully opaque (no opacity, no blend modes).
//   2. Code MEASURES the background actually behind the logo, it never guesses:
//        - email AI hero: the scene's own pixels in the logo zone, composited with sceneScrim + the fade (+ the contrast lift),
//          measured in the same Browser session that processes the scene (scene-kit makeScenes -> copy-blur.js zoneColors);
//        - gift page: the colour of the section the logo sits on (the collab pill surface).
//      A zone with several colours is judged by its WORST case: a treatment must read against every sampled colour.
//   3. Treatment order, first one that reads wins (>= LOGO_GOOD, 4.5:1; thin logos with little ink need LOGO_THIN_GOOD, 7:1):
//        original (keep the logo as stored)  ->  lightened (white)  ->  darkened (black).
//      Light background -> darken, dark background -> lighten, and keep the original whenever it already reads.
//      If none reaches 4.5:1 the best of the three that reaches LOGO_MIN (3:1) is used.
//   4. Only when NONE of original / lightened / darkened reaches 3:1 does a solid contrasting PLATE go behind the logo
//      (white or near-black, whichever reads better against the logo's ink). A plate is a last resort, never the first idea, and it
//      is flagged on the dashboard as a NOTE (not a failure). (the owner, Dec 15, 2026, 1:57 PM: overrides the Dec 14 "no plate" rule,
//      for this last-resort case only.) If even the plate stays under 3:1 the best option is used and flagged.
//   5. The logo keeps its ORIGINAL artwork. Lighten / darken only recolour it to flat white / black; we never swap to a different logo
//      file. The single documented exception is logo-guard.js: when the scraped "logo" is really a product photo or a solid block, the
//      brand name set as a wordmark replaces it (applyLogoGuard).
//   6. A colour badge / lockup (kind 'lockup' or 'complex', its own ground) is never filtered (a filter would paint a solid box): it is
//      kept as stored when it reads, else it takes the plate.
//   7. We never change a section / background colour to suit a logo. The brand logo's visual size (same visual size as the YOUR_AGENCY_NAME
//      logo on the gift page; LOGO_MIN_H in emails) is not touched here.
//   8. (v259, the owner t596u) When the logo check says the stored logo is NOT the brand's main logo (a sub-brand / product-line mark), it is
//      never shown: the emails, the pop-up and the gift page all use the brand name as a wordmark in the brand's display font (same
//      fallback as logo-guard.js), and the dashboard notes it. The flag lives on theme.logo_check { ok:false, url } and applies only while
//      theme.logo is still that url, so uploading the main logo brings the logo back on the next Generate. Never an empty logo slot.
//      (v260, the owner t606u, rule LOGO-KEEP in rule-registry.js) The logo is KEPT by default: only a clear DIFFERENT-BRAND verdict (the brand
//      name is not in the logo and the model does not read it as the main logo) swaps to the wordmark. A sub-brand / parent-company /
//      tagline read ("taffy.com a g.o.a.t. foods brand") keeps the logo. The treatment order above (original -> lightened -> darkened
//      -> plate) is unchanged. LOGO-ONCE: the brand mark appears once at the top of an email (never a logo row over a wordmark hero);
//      FOOTER-WORDMARK: no giant brand-name wordmark in any footer.
// =====================================================================================================================
export const LOGO_MIN = 3;        // below this a logo does not read at all: next treatment, or the plate
export const LOGO_GOOD = 4.5;     // the contrast a treatment should reach to be accepted straight away
export const LOGO_THIN_COVERAGE = 0.12; // a logo whose ink covers less than 12% of its box is "thin" (hairline wordmark)
export const LOGO_THIN_GOOD = 7;  // thin logos need more contrast to stay clearly readable
export const FILTER_LIGHT = 'brightness(0) invert(1)'; // lightened: flat white, original artwork shape
export const FILTER_DARK = 'brightness(0)';            // darkened: flat black, original artwork shape
export const PLATE_PAD = '6px 12px', PLATE_RADIUS = '8px';

// The treatment picker. SELF-CONTAINED on purpose (no module-level helpers): the gift page serialises it into the page
// (pickLogoTreatment.toString()) so the in-browser safety net uses exactly the same rules.
//   in:  { ink: [r,g,b] | null (the logo's own mean ink colour), coverage: 0..1 | null (share of its box that is ink),
//          kind: string (logo_meta.kind), bgs: [[r,g,b], ...] (measured colours behind the logo) }
//   out: { mode: 'original'|'lightened'|'darkened'|'plate', filter: '' | css filter, plateBg: '' | '#rrggbb', contrast, flagged: '' | 'plate' | 'below-3',
//          tried: [{ mode, contrast }], note }
export function pickLogoTreatment(input) {
  var inp = input || {}, MIN = 3, GOOD = 4.5, THIN = 0.12, THIN_GOOD = 7;
  var lin = function (v) { v = v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  var lum = function (c) { return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]); };
  var cr = function (a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  var hex = function (c) { return '#' + c.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); };
  var bgs = (inp.bgs || []).filter(function (c) { return c && c.length >= 3 && isFinite(c[0]) && isFinite(c[1]) && isFinite(c[2]); });
  if (!bgs.length) bgs = [[255, 255, 255]];
  var ink = inp.ink && inp.ink.length >= 3 && isFinite(inp.ink[0]) ? inp.ink : null;
  var badge = inp.kind === 'lockup' || inp.kind === 'complex';
  var thin = inp.coverage != null && isFinite(inp.coverage) && inp.coverage > 0 && inp.coverage < THIN;
  var good = thin ? THIN_GOOD : GOOD;
  var worst = function (c) { var m = 99; for (var i = 0; i < bgs.length; i++) m = Math.min(m, cr(c, bgs[i])); return m; };
  var cands = [];
  if (ink) cands.push({ mode: 'original', filter: '', contrast: worst(ink) });
  if (!badge) { cands.push({ mode: 'lightened', filter: 'brightness(0) invert(1)', contrast: worst([255, 255, 255]) }); cands.push({ mode: 'darkened', filter: 'brightness(0)', contrast: worst([0, 0, 0]) }); }
  if (badge && !ink) cands.push({ mode: 'original', filter: '', contrast: 0 });
  var tried = cands.map(function (c) { return { mode: c.mode, contrast: Math.round(c.contrast * 100) / 100 }; });
  var out = function (c, extra) { var r = { mode: c.mode, filter: c.filter, plateBg: '', contrast: Math.round(c.contrast * 100) / 100, flagged: '', tried: tried, note: '' }; for (var k in extra) r[k] = extra[k]; return r; };
  for (var i = 0; i < cands.length; i++) if (cands[i].contrast >= good) return out(cands[i], { note: cands[i].mode + ' (' + cands[i].contrast.toFixed(2) + ':1)' });
  var best = null; for (var j = 0; j < cands.length; j++) if (cands[j].contrast >= MIN && (!best || cands[j].contrast > best.contrast + 0.01)) best = cands[j];
  if (best) return out(best, { note: best.mode + ' (' + best.contrast.toFixed(2) + ':1, best of the ladder)' });
  // none reaches 3:1: a solid contrasting plate behind the logo (its own artwork unchanged), white or near-black, whichever reads better vs the ink
  var white = [255, 255, 255], dark = [17, 17, 17];
  var pw = ink ? cr(ink, white) : 0, pd = ink ? cr(ink, dark) : 0;
  var plate = pw >= pd ? white : dark, pc = Math.max(pw, pd);
  if (!ink) { plate = white; pc = 0; }
  return { mode: 'plate', filter: '', plateBg: hex(plate), contrast: Math.round(pc * 100) / 100, flagged: pc >= MIN ? 'plate' : 'below-3', tried: tried,
    note: 'plate ' + hex(plate) + (ink ? ' (' + pc.toFixed(2) + ':1 vs the logo)' : ' (logo ink not measured)') + '; original / lightened / darkened all under ' + MIN + ':1' };
}
export const PICK_SRC = pickLogoTreatment.toString(); // the exact source the gift page runs in the browser

// css for a treatment on an <img> (opaque always)
export function logoCss(t) {
  if (!t) return '';
  if (t.mode === 'lightened') return 'filter:' + FILTER_LIGHT + ';';
  if (t.mode === 'darkened') return 'filter:' + FILTER_DARK + ';';
  if (t.mode === 'plate') return 'background:' + t.plateBg + ';padding:' + PLATE_PAD + ';border-radius:' + PLATE_RADIUS + ';box-sizing:content-box;';
  return '';
}
// the logo's own measurements from theme.logo_meta (src/logo-tool.js): mean ink colour, ink coverage, kind
export function logoSubject(meta) {
  const m = meta || {}; const ink = Array.isArray(m.ink) && m.ink.length >= 3 ? [+m.ink[0], +m.ink[1], +m.ink[2]] : null;
  const cov = Number(m.coverage); return { ink, coverage: Number.isFinite(cov) && cov > 0 ? cov : null, kind: String(m.kind || '') };
}

// rule 8: the stored logo failed the main-logo check (and is still the same file)
// t57 v260 (rule LOGO-KEEP): only a different-brand verdict counts (a stored sub-brand verdict from v259 and earlier is ignored, the logo is kept)
export function logoCheckFailed(t) { const lc = t && t.logo_check; return !!(lc && lc.ok === false && t.logo && lc.url && lc.url === t.logo && (lc.verdict === 'different-brand' || (!lc.verdict && /not the brand name/.test(String(lc.reason || '')) && !/sub-brand|product line|product-line/.test(String(lc.reason || ''))))); }
