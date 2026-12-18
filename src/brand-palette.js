// Brand palette lock. Every email background, section and module may only use the brand's palette.
// Near-black is allowed for body TEXT only, never as a background. Anything else found in the
// rendered HTML is recoloured to the nearest palette colour (alpha kept) and logged.

export const CURIE_PALETTE = {
  paper: '#FFF9F0', tint: '#E3F3FF', tint2: '#C9E6FE', primary: '#55ACFA', cta: '#FFDD6E', deep: '#0B3A66', text: '#111111',
};

export function hexRgb(hex) {
  let h = String(hex || '').trim().replace('#', '');
  if (/^[0-9a-f]{3,4}$/i.test(h)) h = h.split('').map(c => c + c).join('');
  if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(h)) return null;
  const n = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
  if (h.length === 8) n.push(parseInt(h.slice(6, 8), 16) / 255);
  return n;
}
export function rgbHex([r, g, b]) {
  return '#' + [r, g, b].map(n => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')).join('').toUpperCase();
}
export function relLum(hex) {
  const c = hexRgb(hex); if (!c) return 0;
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
}
export function contrast(a, b) {
  const x = relLum(a), y = relLum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export function mix(a, b, amt) {
  const A = hexRgb(a), B = hexRgb(b);
  if (!A || !B) return a || b;
  return rgbHex([0, 1, 2].map(i => A[i] * amt + B[i] * (1 - amt)));
}
const dist = (a, b) => { const A = hexRgb(a), B = hexRgb(b); return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]); };
// Neutrals (black, grey, white) are brand colours like any other: a brand that is black and grey gets black and grey.
export function isNeutral(h) { const c = hexRgb(h); return !!c && Math.max(...c) - Math.min(...c) < 22; }
export function isPaperish(h) { return !!hexRgb(h) && relLum(h) > 0.92; }

// A colour is verified when the logo uses it (within a small colour distance).
export function isVerified(x, logoCols = []) { return logoCols.some(l => dist(l, x) < 24); }

// Shade a colour until its relative luminance is at or below target (used to derive the "deep" brand colour).
function deepen(hex, target = 0.045) {
  let out = hex;
  for (let k = 0; k < 30 && relLum(out) > target; k++) out = mix(out, '#000000', 0.88);
  return out;
}

// Palette for a theme: an explicit brand_palette wins, otherwise derive one from the scraped colours.
export function brandPalette(t = {}) {
  const fix = (p) => Object.fromEntries(Object.entries(p).filter(([, v]) => hexRgb(v)).map(([k, v]) => [k, rgbHex(hexRgb(v))]));
  if (t.brand_palette && hexRgb(t.brand_palette.paper) && hexRgb(t.brand_palette.deep)) {
    return fix({ text: '#111111', ...t.brand_palette });
  }
  const c = t.colors || {};
  const cand = [c.surface, c.canvas, c.background, c.bg].filter(x => hexRgb(x));
  const light = cand.filter(x => relLum(x) > 0.8);
  // prefer a warm/tinted surface over pure white so emails never read as a blank white page
  const paper = light.find(x => !/^#?f{6}$/i.test(String(x).replace('#', ''))) || light[0] || '#FFF9F0';
  const logoCols = (t.logo_colors || []).filter(x => hexRgb(x) && !isPaperish(x));
  // site accent and secondary can be sale or promo colours (Ridge red): only keep them when the logo uses them too
  // site colours count only when the logo verifies them; with no logo colours at all, keep the site's primary as before
  const verified = (x) => !logoCols.length || isVerified(x, logoCols);
  const brandish = [...logoCols, ...[c.primary, c.accent, c.secondary].filter(x => hexRgb(x) && !isPaperish(x) && verified(x))].filter(x => hexRgb(x) && !isPaperish(x));
  const primary = brandish[0] || (hexRgb(c.primary) ? c.primary : '#3D5A80');
  const deep = relLum(primary) < 0.06 ? primary : deepen(primary);
  // CTA = the site's own button colour (accent) when it pops off the paper and a palette ink reads on it
  // (Curie: yellow #FFDD6E with navy). Otherwise the most distinct brand colour.
  // Verified only: the CTA pop must be a colour the logo uses (theme-only colours, e.g. a red accent the site does not show, are not used).
  // Without a verified pop, the CTA falls back to the brand's own ink (primary) or deep.
  const siteCta = !logoCols.length && c.accent_on_button !== false && hexRgb(c.accent) && !isNeutral(c.accent) ? [c.accent] : []; // no logo colours to check against: the site's button accent may be the CTA (unless the scrape says it is not a button colour)
  const ctaCand = [...logoCols, ...siteCta].filter(x => !isNeutral(x)); // logo colours first; site accent only as described above
  const readable = (x) => Math.max(contrast(deep, x), contrast('#111111', x), contrast(paper, x)) >= 4.5;
  // no brand colour pops off the paper (all-white or pastel sites): the deep brand shade carries the button, never white-on-white
  const cta = ctaCand.find(x => dist(x, paper) >= 60 && readable(x)) || (dist(primary, paper) >= 60 && readable(primary) ? primary : deep);
  return fix({ paper, tint: mix(primary, '#FFFFFF', 0.16), tint2: mix(primary, '#FFFFFF', 0.30), primary, cta, deep, text: '#111111' });
}

// Colours allowed for backgrounds/sections (text-only colour excluded) and for text.
export function allowedColors(pal) {
  const bg = ['paper', 'tint', 'tint2', 'primary', 'cta', 'deep'].map(k => pal[k]).filter(Boolean);
  return { bg, text: [...bg, pal.text].filter(Boolean), all: [...new Set([...bg, pal.text])] };
}

// CTA rule: brand pop colour (Curie: yellow) with readable text, never white-on-white / low contrast.
export function ctaColors(pal) {
  const bg = pal.cta || pal.primary;
  const fg = [pal.deep, pal.text, pal.paper].sort((a, b) => contrast(b, bg) - contrast(a, bg))[0];
  return { bg, fg, text_contrast: contrast(fg, bg), surface_distance: dist(bg, pal.paper) };
}
// button must stand apart from the page: >= 1.3:1 luminance contrast OR a clearly different hue (dist >= 60)
export function ctaStandsOut(bg, ground) { return contrast(bg, ground) >= 1.3 || dist(bg, ground) >= 60; }
export function ctaPasses(c, pal) {
  return c.text_contrast >= 4.5 && ctaStandsOut(c.bg, pal.paper) && dist(c.bg, pal.paper) >= 30 && !/^#?f{6}$/i.test(String(c.bg).replace('#', ''));
}
// colours used in an SVG logo (fill/stroke/stop-color), most frequent first; neutrals dropped
export function svgColors(svg = '') {
  const m = new Map();
  for (const x of String(svg).matchAll(/(?:fill|stroke|stop-color)\s*[:=]\s*["']?\s*(#[0-9a-f]{3,8})/gi)) { const h = hexRgb(x[1]); if (!h) continue; const k = rgbHex(h); if (isPaperish(k)) continue; m.set(k, (m.get(k) || 0) + 1); }
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k).slice(0, 4);
}

// ---- HTML scan + recolour ----
const COLOR_RE = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*[\d.]+\s*)?\)|\b(?:white|black|gray|grey|silver|darkgray|darkgrey|lightgray|lightgrey|dimgray|dimgrey)\b/g;
const NAMED = { white: '#FFFFFF', black: '#000000', gray: '#808080', grey: '#808080', silver: '#C0C0C0', darkgray: '#A9A9A9', darkgrey: '#A9A9A9', lightgray: '#D3D3D3', lightgrey: '#D3D3D3', dimgray: '#696969', dimgrey: '#696969' };

function parseColor(s) {
  const low = s.toLowerCase();
  if (NAMED[low]) return { hex: NAMED[low], a: 1 };
  if (low.startsWith('#')) { const c = hexRgb(low); if (!c) return null; return { hex: rgbHex(c), a: c.length === 4 ? c[3] : 1 }; }
  const m = low.match(/rgba?\(([^)]*)\)/); if (!m) return null;
  const p = m[1].split(',').map(x => parseFloat(x));
  return { hex: rgbHex(p.slice(0, 3)), a: p.length > 3 ? p[3] : 1 };
}

// Which kind of declaration is this colour in? text | bg | deco
function contextAt(src, i) {
  const back = src.slice(Math.max(0, i - 240), i);
  const cut = Math.max(back.lastIndexOf(';'), back.lastIndexOf('{'), back.lastIndexOf('"'), back.lastIndexOf("'"));
  const decl = back.slice(cut + 1);
  const prop = (decl.match(/([a-z-]+)\s*:/i) || [])[1] || '';
  const p = prop.toLowerCase();
  if (/^(color|-webkit-text-stroke|-webkit-text-fill-color|text-decoration-color|caret-color|fill|stroke)$/.test(p)) return 'text';
  if (/^background|^--/.test(p)) return 'bg';
  if (/fill=$/.test(back.trim())) return 'text';
  return 'deco';
}
function inImageUrl(src, i) {
  const back = src.slice(Math.max(0, i - 300), i);
  const open = back.lastIndexOf('url('), close = back.lastIndexOf(')');
  if (open > close) return true;
  const attr = back.match(/(?:src|href|srcset)="[^"]*$/);
  return !!attr;
}

// Scan only CSS (style blocks + style attributes + svg fill), never text content or image URLs.
function cssRegions(html) {
  const out = [];
  for (const m of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) out.push([m.index + m[0].indexOf(m[1]), m[1].length]);
  for (const m of html.matchAll(/\s(?:style|fill|stroke|color|bgcolor)="([^"]*)"/gi)) out.push([m.index + m[0].indexOf('"') + 1, m[1].length]);
  return out.sort((a, b) => a[0] - b[0]);
}

export function nearest(hex, choices) {
  return choices.slice().sort((a, b) => dist(hex, a) - dist(hex, b))[0];
}

export function scanPalette(html, pal) {
  const allow = allowedColors(pal);
  const ok = new Set(allow.all.map(x => x.toUpperCase()));
  const okBg = new Set(allow.bg.map(x => x.toUpperCase()));
  const found = [];
  const src = String(html || '');
  for (const [start, len] of cssRegions(src)) {
    const seg = src.slice(start, start + len);
    for (const m of seg.matchAll(COLOR_RE)) {
      const at = start + m.index;
      if (inImageUrl(src, at)) continue;
      const c = parseColor(m[0]); if (!c) continue;
      if (c.a === 0) continue; // fully transparent stop
      const ctx = contextAt(src, at);
      const good = ctx === 'text' ? ok.has(c.hex) : okBg.has(c.hex);
      if (!good) found.push({ at, raw: m[0], hex: c.hex, alpha: c.a, context: ctx });
    }
  }
  return found;
}

// Recolour every off-palette literal: backgrounds/decoration to the nearest background colour (never
// black/gray/text-only), text to the nearest text colour. Alpha is kept so shadows and scrims stay soft.
export function enforcePalette(html, pal) {
  const allow = allowedColors(pal);
  const src = String(html || '');
  const hits = scanPalette(src, pal);
  if (!hits.length) return { html: src, changes: [] };
  const changes = [];
  let out = '', last = 0;
  for (const h of hits) {
    let pool = h.context === 'text' ? allow.text : allow.bg;
    // dark/neutral backgrounds go to the brand deep colour, light neutrals to paper/tint: never gray/black
    let to;
    if (h.context !== 'text' && isNeutral(h.hex)) to = relLum(h.hex) < 0.18 ? pal.deep : nearest(h.hex, [pal.paper, pal.tint, pal.tint2]);
    else to = nearest(h.hex, pool);
    const C = hexRgb(to);
    const rep = h.alpha < 1 ? `rgba(${C[0]},${C[1]},${C[2]},${+h.alpha.toFixed(3)})` : to;
    out += src.slice(last, h.at) + rep; last = h.at + h.raw.length;
    changes.push({ from: h.raw, to: rep, context: h.context });
  }
  out += src.slice(last);
  return { html: out, changes };
}

export function summarizeChanges(changes) {
  const m = new Map();
  for (const c of changes) {
    const k = `${c.context}:${c.from.toLowerCase().replace(/\s+/g, '')}->${c.to}`;
    m.set(k, (m.get(k) || 0) + 1);
  }
  return [...m.entries()].map(([k, n]) => { const [ctx, rest] = k.split(/:(.*)/s); const [from, to] = rest.split('->'); return { context: ctx, from, to, count: n }; });
}
