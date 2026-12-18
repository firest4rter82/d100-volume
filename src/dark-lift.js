// t57 v230 (the owner t461u, HexClad: "it's all black ... it's kinda too dark ... we need more contrast"). On a dark brand (light text on a
// dark page) the gift page no longer renders as a wall of black: the content sections move onto a light readable paper (the brand's own
// paper / cream when it has one), with the brand's dark as the ink, buttons and sticky bar, and the brand's pop colour for highlights.
// The top strip + hero stay on the brand's dark ground as a "brand band" so the page still feels like the brand; inside that band the
// text, muted text, surface and buttons are re-checked for WCAG contrast. Light brands are returned untouched (null).
import { parseColor, hex, contrast, mix, lum } from './util.js';
import { isVibrant } from './pop-accent.js';

const W = [255, 255, 255], K = [17, 17, 17];
const best = (bg) => (contrast(K, bg) >= contrast(W, bg) ? K : W);
const pc = (x, d) => parseColor(x) || d;
export const MIN_TEXT = 4.5, MIN_HEAD = 7;

export function isDarkTheme(c = {}) {
  const B = parseColor(c.background), T = parseColor(c.text);
  return !!B && lum(B) < 0.4 && (!T || lum(T) > lum(B));
}
// muted text: the softest mix of ink over the ground that still reads >= target on every given surface
function mutedOn(bg, ink, grounds, target) {
  for (let k = 40; k <= 100; k += 2) { const m = mix(bg, ink, k / 100); if (grounds.every((g) => contrast(m, g) >= target)) return m; }
  return ink;
}
export function liftDarkTheme(c = {}, bp = {}) {
  if (!isDarkTheme(c)) return null;
  const B = pc(c.background, [14, 14, 14]), T0 = pc(c.text, W), S0 = pc(c.surface, B), P0 = pc(c.primary, W), A0 = pc(c.accent, P0);
  // ---- light content palette ----
  const paperC = parseColor(bp && bp.paper);
  const paper = paperC && lum(paperC) > 0.82 ? paperC : [250, 248, 245];
  const ink = lum(B) < 0.03 && contrast(B, paper) >= MIN_HEAD ? B : K;
  const tintC = parseColor(bp && bp.tint2) || parseColor(bp && bp.tint);
  const surfOk = (s) => s && contrast(paper, s) >= 1.08 && contrast(paper, s) <= 1.6 && contrast(ink, s) >= MIN_HEAD;
  const surface = surfOk(tintC) ? tintC : mix(paper, ink, 0.06);
  const btn = (x) => (isVibrant(hex(x)) && contrast(x, paper) >= 3 && contrast(x, surface) >= 3 ? x : ink);
  const primary = btn(P0), accent = btn(A0);
  const page = { ...c, background: hex(paper), surface: hex(surface), text: hex(ink), primary: hex(primary), on_primary: hex(best(primary)), accent: hex(accent), on_accent: hex(best(accent)) };
  // ---- brand band (strip + hero) on the brand's dark ground ----
  const bT = contrast(T0, B) >= MIN_HEAD ? T0 : W;
  const bS = contrast(S0, B) >= 1.2 && contrast(bT, S0) >= MIN_HEAD ? S0 : mix(B, bT, 0.12);
  const bP = contrast(P0, B) >= 3 ? P0 : bT;
  const bA = contrast(A0, B) >= 3 ? A0 : bP;
  const bMuted = mutedOn(B, bT, [B, bS], 6);
  const bPrimaryInk = contrast(bP, B) >= 4.6 && contrast(bP, bS) >= 4.6 ? bP : bT;
  const band = { background: hex(B), surface: hex(bS), text: hex(bT), primary: hex(bP), on_primary: hex(best(bP)), accent: hex(bA), on_accent: hex(best(bA)), muted: hex(bMuted), primary_ink: hex(bPrimaryInk) };
  return { page, band };
}
export function bandCss(band) {
  if (!band) return '';
  const v = '--bg:' + band.background + ';--surface:' + band.surface + ';--text:' + band.text + ';--ink:' + band.text + ';--primary:' + band.primary + ';--on-primary:' + band.on_primary + ';--accent:' + band.accent + ';--on-accent:' + band.on_accent + ';--muted:' + band.muted + ';--primary-ink:' + band.primary_ink + ';--line:color-mix(in srgb,' + band.text + ' 16%,transparent);--line-strong:color-mix(in srgb,' + band.text + ' 32%,transparent);--tint:color-mix(in srgb,' + band.primary + ' 7%,' + band.background + ')';
  return '.dkband{' + v + ';background:var(--bg);color:var(--ink)}' +
    '.strip.dkband{max-width:none;box-shadow:0 0 0 100vmax var(--bg);clip-path:inset(0 -100vmax)}' +
    '.hero.dkband{padding-bottom:clamp(40px,6vw,80px)}' +
    '.dkband .agency-logo{filter:invert(1) hue-rotate(180deg)}.dkband .lockup.lockup-light .agency-logo{filter:none}' +
    '.dkband .package{box-shadow:0 0 0 1px var(--line-strong)}';
}
