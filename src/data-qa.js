// Data phase of the QA loop (runs right after the scrape, before any copy or render).
// Locks the brand palette, then rules 6, 3, 2, 1 (see qa-loop.js). Pure: no I/O, so it runs in node tests too.
import { runQaLoop, dataRules, QaStop } from './qa-loop.js';
import { brandPalette, isVerified } from './brand-palette.js';

// A saved palette is kept only if its CTA and primary are verified: the logo uses them, or they are the site's own ink.
// t356u: the site's accent also counts when the scrape says it is a real button colour (accent_on_button === true), e.g. Liquid Plus's
// yellow buttons beside a black logo. A coral sale accent (accent_on_button false) still does not. Without this, a re-run replaced
// a correct green/yellow palette with the logo-only black one.
export function savedPaletteVerified(theme) {
  const logo = theme.logo_colors || [];
  const ink = [theme.colors?.primary, theme.colors?.text, theme.colors?.accent_on_button === true ? theme.colors?.accent : null].filter(Boolean).map(x => String(x).toLowerCase());
  const ok = (x) => !x || isVerified(x, logo) || ink.includes(String(x).toLowerCase());
  return ok(theme.brand_palette.cta) && ok(theme.brand_palette.primary);
}

// Runs the data rules on a theme in place. Also locks the brand palette (explicit brand_palette wins).
export async function runDataQa(theme, { allowAiBackdrops = false } = {}) {
  const log = [];
  if (!theme.brand_palette) {
    theme.brand_palette = brandPalette(theme);
    log.push({ rule: 'R7-palette', label: 'Brand palette only', iteration: 0, status: 'fallback', scope: 'brand', trigger: 'no saved brand palette', fallback: 'derived-from-scrape', detail: Object.entries(theme.brand_palette).map(([k, v]) => `${k} ${v}`).join(', '), at: new Date().toISOString() });
  } else if (!savedPaletteVerified(theme)) {
    const saved = Object.entries(theme.brand_palette).map(([k, v]) => `${k} ${v}`).join(', ');
    theme.brand_palette = brandPalette({ ...theme, brand_palette: null });
    log.push({ rule: 'R7-palette', label: 'Brand palette only', iteration: 0, status: 'fallback', scope: 'brand', trigger: 'saved palette uses a CTA or primary colour the logo does not verify', fallback: 'derived-from-scrape', detail: `replaced [${saved}] with ` + Object.entries(theme.brand_palette).map(([k, v]) => `${k} ${v}`).join(', '), at: new Date().toISOString() });
  } else {
    log.push({ rule: 'R7-palette', label: 'Brand palette only', iteration: 0, status: 'pass', scope: 'brand', detail: 'saved brand palette: ' + Object.entries(theme.brand_palette).map(([k, v]) => `${k} ${v}`).join(', '), at: new Date().toISOString() });
  }
  try {
    log.push(...await runQaLoop(dataRules(), { theme, allowAiBackdrops }, { scope: 'brand' }));
  } catch (e) {
    if (e instanceof QaStop || e.code === 'QA_STOP') { e.log = [...log, ...(e.log || [])]; }
    throw e;
  }
  return log;
}
