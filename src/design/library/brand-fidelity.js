// t56 (the owner t405u): emails must look like the brand's own website. Ridge once got a red highlight because the scrape stored the red
// of its "Holiday Sale" link as the accent; the site itself reads olive / black. This module is the code side of that rule:
//   siteGuard     the colours the brand's SITE really uses (logo, homepage buttons, screenshot palette, verified accent) and the
//                 unverified / promo colours that must never be used as an accent
//   fidelityNotes one paragraph for the layout director: exact colours, type, style and the forbidden accents
//   offBrandColours / repairOffBrand  every saturated colour written into a plan must be a site colour (same hue family);
//                 anything else (e.g. a red accent on Ridge) is caught before the first render and replaced with the nearest
//                 site colour. The rendered page still runs off_palette (section grounds) and the vision brand_match.
import { hexRgb, isNeutral } from '../../brand-palette.js';

const HEX = /^#[0-9a-f]{6}$/i;
const norm = (c) => { const s = String(c || '').trim(); if (/^#[0-9a-f]{3}$/i.test(s)) return ('#' + s.slice(1).split('').map((x) => x + x).join('')).toUpperCase(); return HEX.test(s) ? s.toUpperCase() : null; };
const sat = (h) => { const c = hexRgb(h); if (!c) return 0; const mx = Math.max(...c), mn = Math.min(...c); return mx ? (mx - mn) / mx : 0; };
export function hue(h) {
  const c = hexRgb(h); if (!c) return 0; const [r, g, b] = c.map((v) => v / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0;
  let x = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  x *= 60; return x < 0 ? x + 360 : x;
}
const hueDist = (a, b) => { const d = Math.abs(hue(a) - hue(b)); return Math.min(d, 360 - d); };
const rgbDist = (a, b) => { const x = hexRgb(a), y = hexRgb(b); return x && y ? Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) : 999; };
export const isChromatic = (h) => !!hexRgb(h) && !isNeutral(h) && sat(h) >= 0.25;
const hexesIn = (o, out = [], depth = 0) => {
  if (depth > 4 || o == null) return out;
  if (typeof o === 'string') { const n = norm(o); if (n) out.push(n); return out; }
  if (Array.isArray(o)) { o.forEach((x) => hexesIn(x, out, depth + 1)); return out; }
  if (typeof o === 'object') for (const v of Object.values(o)) hexesIn(v, out, depth + 1);
  return out;
};
const HUE_NAMES = [[15, 'red'], [40, 'orange'], [65, 'yellow'], [160, 'green'], [200, 'teal'], [255, 'blue'], [290, 'purple'], [335, 'pink'], [360, 'red']];
export const hueName = (h) => (HUE_NAMES.find(([lim]) => hue(h) < lim) || [0, 'red'])[1];

// the brand's real site colours (theme + library tokens k)
export function siteGuard(k = {}, theme = {}) {
  const t = theme || {}; const tc = t.colors || {};
  const verifiedAccent = !!(t.accent_read && t.accent_read.v) || tc.accent_on_button === true || (norm(tc.accent) && norm(tc.accent) === norm(k.displayAccent));
  const banned = [];
  if (norm(tc.accent) && !verifiedAccent) banned.push(norm(tc.accent));
  if (t.accent_read && norm(t.accent_read.previous) && norm(t.accent_read.previous) !== norm(tc.accent)) banned.push(norm(t.accent_read.previous));
  const src = [
    k.paper, k.ink, k.deep, k.sand, k.dominant, k.tint, k.pop, k.popAlt, k.popInk, k.footerBg, k.footerFg, k.brandPrimary, k.displayAccent, k.logoColor, k.tileBg, k.tileBgSand, k.cardBg,
    ...hexesIn(k.sitePalette), ...hexesIn(t.logo_colors), ...hexesIn(t.home_palette), ...hexesIn(t.site_design && t.site_design.colors),
    tc.primary, tc.secondary, tc.background, tc.text, tc.button, tc.cta, ...(verifiedAccent ? [tc.accent] : []),
  ].map(norm).filter(Boolean);
  // a banned (unverified promo) colour never counts as a site colour, even when the screenshot histogram picked it up
  const allowed = [...new Set(src)].filter((c) => !banned.some((b) => rgbDist(b, c) < 40));
  const chroma = allowed.filter(isChromatic);
  const siteHues = [...new Set(chroma.map(hueName))];
  return { allowed, chroma, banned: [...new Set(banned)], siteHues, verifiedAccent };
}

// a saturated colour fits the site when a site colour of the same hue family exists (or it is a site colour exactly)
export function fitsSite(c, guard) {
  const h = norm(c); if (!h || !isChromatic(h)) return true;
  if (guard.banned.some((b) => rgbDist(b, h) < 40)) return false;
  if (guard.allowed.some((a) => rgbDist(a, h) < 30)) return true;
  return guard.chroma.some((a) => hueDist(a, h) <= 22 && Math.abs(sat(a) - sat(h)) < 0.55);
}
const nearestSite = (c, guard, k) => {
  const by = guard.chroma.slice().sort((a, b) => hueDist(a, c) - hueDist(b, c) || rgbDist(a, c) - rgbDist(b, c));
  return by[0] || norm(k.pop) || norm(k.ink) || '#111111';
};

// accent-type keys only: section grounds (bg / band) are sampled from the brand kit or from a photo edge for the hero blend and are
// checked on the rendered page by off_palette; product variant swatches are the product's own colour and are never touched
const ACCENT_KEYS = /^(accent|accent_color|highlight|highlight_color|sticker|sticker_bg|badge|badge_bg|head_bg|ribbon|ribbon_bg|chip_bg|tag_bg|underline|color)$/i;
const SKIP = /^(url|image|images|href|src|id|image_id|product|name|text|quote|headline|headline_html|sub|kicker|cta|copy|blurb|title|alt|swatch|swatches|variant|variants|photos|item_alts|hero_band|band|bg|edge|packshot_band|band_fallback|accent_read)$/i;
function walk(o, fn, path = '') {
  if (!o || typeof o !== 'object') return;
  for (const [key, v] of Object.entries(o)) {
    if (SKIP.test(key)) continue;
    const p = path ? `${path}.${key}` : key;
    if (typeof v === 'string' && norm(v)) { if (ACCENT_KEYS.test(key)) fn(o, key, v, p); }
    else if (v && typeof v === 'object') walk(v, fn, p);
  }
}
export function offBrandColours(plan, guard) {
  const out = [];
  walk(plan && plan.sections ? { sections: plan.sections } : {}, (o, key, v, p) => { if (!fitsSite(v, guard)) out.push({ path: p, colour: norm(v), hue: hueName(v) }); });
  return out;
}
export function repairOffBrand(plan, guard, k = {}) {
  const fixes = [];
  walk(plan && plan.sections ? { sections: plan.sections } : {}, (o, key, v, p) => {
    if (fitsSite(v, guard)) return;
    const to = nearestSite(norm(v), guard, k);
    o[key] = to; fixes.push(`${p}: off-brand ${hueName(v)} ${norm(v)} -> site colour ${to}`);
  });
  return fixes;
}

// one paragraph for the layout director (and the vision brand check)
export function fidelityNotes(k = {}, theme = {}, motif = null) {
  const g = siteGuard(k, theme);
  const nm = (c) => (c ? `${c} (${isChromatic(c) ? hueName(c) : 'neutral'})` : 'none');
  const parts = [
    `Website colours: ground ${nm(norm(k.paper))}, ink ${nm(norm(k.ink))}, button ${nm(norm(k.pop))}, brand primary ${nm(norm(k.brandPrimary))}, verified highlight ${nm(norm(k.displayAccent))}.`,
    g.siteHues.length ? `Colour families the site really uses: ${g.siteHues.join(', ')}. Pick layouts whose colour blocks can be carried by these.` : 'The site is near-monochrome: prefer layouts that work in ink / paper (rules, editorial, outline), not big colour panels.',
    g.banned.length ? `Forbidden accents (scraped from sale / promo links, NOT the brand): ${g.banned.map(nm).join(', ')}.` : '',
    `Never introduce an accent colour family the site does not use${g.siteHues.length ? ` (anything other than ${g.siteHues.join(' / ')})` : ''}.`,
    k.dispCat ? `Type: ${k.dispCat} display${k.caps ? ' set in caps' : ''}, buttons ${k.sharp ? 'square-cornered' : 'rounded'}.` : '',
    motif && motif.style ? `Site style: ${motif.style}${motif.motif ? `, motif ${motif.motif}` : ''}.` : '',
  ].filter(Boolean);
  return parts.join(' ');
}
