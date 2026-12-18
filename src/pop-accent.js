// t57 v229 (the owner t458u, Nguyen Coffee Supply): gift-page highlights and the "Reminds them of ..." pills use the brand's VIBRANT
// on-brand pop colour (Nguyen pink #FF5787), never a 55% mix of a black/grey accent (which read as muddy dark grey behind black text).
// The ink on the pop colour is picked for contrast (#111111 vs #FFFFFF, WCAG >= 4.5:1 where possible).
import { parseColor, hex, contrast, rgbToHls, hlsToRgb } from './util.js';

export function vibrancy(c) {
  const rgb = parseColor(c); if (!rgb) return null;
  const [r, g, b] = rgb.slice(0, 3).map((v) => v / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return { s, l, chroma: d * 255 };
}
export const isVibrant = (c) => { const v = vibrancy(c); return !!v && v.s >= 0.4 && v.chroma >= 60 && v.l >= 0.28 && v.l <= 0.82; };

// t57 v247 (the owner t509u): the gift page's offer highlight and "Reminds them of ..." pills ALWAYS get a pop colour that resembles the brand and
// contrasts with the surface they sit on. Order: (0) the first vibrant brand colour (unchanged v229 behaviour: Nguyen pink, Joe blue);
// (a) any non-neutral colour anywhere in the brand's data (theme colours, palette, the accent read incl. colours the monochrome rule cleared,
// logo colours) that reaches >= 3:1 against every ground it sits on, most saturated first; (b) the brand's most chromatic hue pushed to a vivid
// saturation, lightness moved the least that contrasts; (c) a vivid default. Never grey, near-black, near-white or a 55% mix.
export const POP_MIN_FILL = 3, POP_MIN_TEXT = 4.5;
const DEFAULTS = ['#ff5a36', '#0b6bff', '#e8175d', '#8a3ffc', '#00a86b'];
const HEXRE = /^#[0-9a-f]{6}$/i;
const norm = (x) => { const p = parseColor(x); return p && (p[3] == null || p[3] > 0.9) ? hex(p) : null; };
const chromaOf = (c) => { const p = parseColor(c); return p ? Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]) : 0; };
const hexesIn = (o, out = [], d = 0) => {
  if (o == null || d > 4) return out;
  if (typeof o === 'string') { const n = HEXRE.test(o.trim()) ? norm(o.trim()) : null; if (n) out.push(n); return out; }
  if (Array.isArray(o)) { o.forEach((x) => hexesIn(x, out, d + 1)); return out; }
  if (typeof o === 'object') for (const v of Object.values(o)) hexesIn(v, out, d + 1);
  return out;
};
// every colour the brand's data carries, in a stable order (explicit colours first), de-duplicated
export function brandColourPool(theme = {}, colors = {}, bp = {}) {
  const t = theme || {};
  const raw = [colors, bp, t.colors, t.brand_palette, t.accent_read && { a: t.accent_read.accent, p: t.accent_read.previous, s: (t.accent_read.swatches || []).map((x) => x && x.hex) },
    t.logo_colors, t.logo_svg_colors, t.home_palette, t.site_design && t.site_design.colors, t.logo_meta && t.logo_meta.colors];
  return [...new Set(raw.flatMap((o) => hexesIn(o)))];
}
const minContrast = (P, grounds) => grounds.length ? Math.min(...grounds.map((g) => contrast(P, g))) : Math.max(contrast(P, [255, 255, 255]), contrast(P, [17, 17, 17]));
const inkOn = (P) => { const d = contrast([17, 17, 17], P), l = contrast([255, 255, 255], P); return d >= l ? ['#111111', d] : ['#ffffff', l]; };
const result = (pick, source, grounds) => {
  const P = parseColor(pick), [onPop, ratio] = inkOn(P);
  return { pop: hex(P), onPop, ratio: +ratio.toFixed(2), fill_ratio: +minContrast(P, grounds).toFixed(2), source };
};
// the brand's most chromatic hue, pushed to a vivid saturation, lightness moved the least that contrasts with every ground
function pushVivid(base, grounds) {
  const p = parseColor(base); if (!p) return null;
  const [h, l0] = rgbToHls(p[0] / 255, p[1] / 255, p[2] / 255);
  let best = null;
  for (let k = 0; k <= 100; k++) {
    const l = 0.28 + k * 0.0054; // 0.28 .. 0.82
    const rgb = hlsToRgb(h, l, 0.8).map((v) => v * 255), c = hex(rgb);
    if (!isVibrant(c)) continue;
    const r = minContrast(rgb, grounds), ok = r >= POP_MIN_FILL, dl = Math.abs(l - l0);
    if (!best || (ok && !best.ok) || (ok === best.ok && (ok ? dl < best.dl : r > best.r))) best = { c, ok, r, dl };
  }
  return best && best.ok ? best.c : null;
}
// candidates in brand order: the scraped accent, the site primary, then the brand palette's primary / CTA / tints
export function popAccent(colors = {}, bp = {}, opts = {}) {
  const cands = [colors.accent, colors.primary, bp && bp.primary, bp && bp.cta, colors.on_primary, bp && bp.tint2]
    .filter((x, i, a) => parseColor(x) && a.findIndex((y) => String(y).toLowerCase() === String(x).toLowerCase()) === i);
  const grounds = (opts.grounds && opts.grounds.length ? opts.grounds : [colors.background, colors.surface]).map(parseColor).filter(Boolean);
  const pick = cands.find(isVibrant);
  if (pick) {
    const source = pick === colors.accent ? 'colors.accent' : pick === colors.primary ? 'colors.primary' : 'brand_palette';
    return result(pick, source, grounds);
  }
  // (a) any non-neutral brand colour that contrasts, most saturated first
  const pool = brandColourPool(opts.theme, colors, bp).filter((c) => chromaOf(c) >= 40 && vibrancy(c).s >= 0.3);
  // t57 v259 (audit #13): only VIVID brand colours qualify here (isVibrant: saturation >= 0.4, chroma >= 60, lightness 0.28-0.82), so a dark
  // navy / burgundy / muted brand colour never becomes the gift-page highlight; such brands fall through to (b) "brand hue, made vivid"
  const okA = pool.filter((c) => { const P = parseColor(c); return isVibrant(c) && minContrast(P, grounds) >= POP_MIN_FILL && inkOn(P)[1] >= POP_MIN_TEXT; })
    .sort((x, y) => vibrancy(y).s - vibrancy(x).s || chromaOf(y) - chromaOf(x));
  if (okA.length) return result(okA[0], 'brand colour (contrast fallback)', grounds);
  // (b) most chromatic hue of anything the brand carries, made vivid
  const hued = brandColourPool(opts.theme, colors, bp).filter((c) => chromaOf(c) >= 22).sort((x, y) => chromaOf(y) - chromaOf(x));
  for (const base of hued) { const v = pushVivid(base, grounds); if (v) return result(v, 'brand hue, made vivid', grounds); }
  // (c) a vivid default that contrasts with the grounds
  const d = DEFAULTS.find((c) => minContrast(parseColor(c), grounds) >= POP_MIN_FILL) || DEFAULTS.slice().sort((x, y) => minContrast(parseColor(y), grounds) - minContrast(parseColor(x), grounds))[0];
  return result(d, 'vivid default', grounds);
}
