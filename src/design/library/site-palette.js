// Brand palette from the SITE (the owner t327u). Sources, in order of trust:
//  1. logo SVG colours (the logo's own colour = logo / ink)
//  2. real site button background colours from the live homepage (CTA)
//  3. homepage screenshot pixel palette: dominant light ground, dominant saturated brand colours (announcement bar, sections)
// Product photos are never a source.
import { contrast, relLum, hexRgb } from '../../brand-palette.js';

const toHex = (c) => {
  if (!c) return null; c = String(c).trim();
  if (/^#/.test(c)) { const h = c.slice(1); return '#' + (h.length === 3 ? h.split('').map((x) => x + x).join('') : h.slice(0, 6)).toUpperCase(); }
  const m = c.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i) || c.match(/^(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})$/);
  if (m) return '#' + [m[1], m[2], m[3]].map((v) => Math.max(0, Math.min(255, +v)).toString(16).padStart(2, '0')).join('').toUpperCase();
  return null;
};
const rgb = (h) => hexRgb(h);
const sat = (h) => { const c = rgb(h); if (!c) return 0; const mx = Math.max(...c), mn = Math.min(...c); return mx ? (mx - mn) / mx : 0; };
const hue = (h) => { const [r, g, b] = rgb(h).map((v) => v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0; let x; if (mx === r) x = ((g - b) / d) % 6; else if (mx === g) x = (b - r) / d + 2; else x = (r - g) / d + 4; return (x * 60 + 360) % 360; };
const hueDist = (a, b) => { const d = Math.abs(hue(a) - hue(b)); return Math.min(d, 360 - d); };

export function sitePalette(theme = {}) {
  const sd = theme.site_design || {};
  const hp = theme.home_palette || {};
  const sources = {};
  // 1. logo colour
  const logoCols = [...(theme.logo_svg_colors || []), ...(theme.logo_colors || [])].map(toHex).filter((c) => c && sat(c) > 0.15);
  const logo = logoCols[0] || null;
  if (logo) sources.logo = 'logo SVG fill';
  // CSS custom properties that hold colours (Shopify theme settings etc.)
  const varCols = [];
  for (const [n, v] of Object.entries(sd.vars || {})) { const c = toHex(v); if (c) varCols.push({ n: n.toLowerCase(), c }); }
  // 2. site buttons: only real shopping CTAs (skip-to-content, icon buttons, carousel arrows dropped); group by colour, weight by area
  const SKIP = /skip to|menu|search|cart|close|previous|next|^$/i;
  const btn = {};
  for (const b of sd.buttons || []) { const c = toHex(b.bg); if (!c || sat(c) < 0.2) continue; if (SKIP.test(String(b.text || '').trim())) continue; btn[c] = (btn[c] || 0) + (b.area || 1); }
  const btnRanked = Object.entries(btn).sort((a, b) => b[1] - a[1]).map(([c]) => c);
  // 3. homepage pixels
  const lightGrounds = (hp.light || []).filter((x) => x.share > 0.03).map((x) => x.c.toUpperCase());
  const satCols = (hp.saturated || []).filter((x) => x.share > 0.002);
  // v262 logo-verify caveat (the owner): a promo / sale bar ("Black Friday 30% off") carries a seasonal colour, not the brand's. Its colour
  // only counts when the logo or a non-sale site CSS colour variable verifies it.
  const PROMO = /\b(sale|sales|\d+ ?% ?off|off sitewide|black friday|cyber|bfcm|holiday|christmas|xmas|deals?|limited[- ]time|ends|last chance|clearance|use code|code:)\b/i;
  const verified = (c) => (logoCols.some((l) => hueDist(c, l) < 25)) || Object.entries(sd.vars || {}).some(([n, v]) => !/sale|badge|price|error|warning/i.test(n) && toHex(v) && hueDist(toHex(v), c) < 18 && sat(toHex(v)) > 0.2);
  const barCols = (sd.bars || []).filter((b) => !PROMO.test(String(b.text || '')) || verified(toHex(b.bg) || '#000000')).map((b) => toHex(b.bg)).filter((c) => c && sat(c) > 0.25);
  if ((sd.bars || []).some((b) => PROMO.test(String(b.text || '')))) sources.promo_bar_skipped = true;
  // UI colours = colours the site itself uses for its interface (CSS vars, bars, buttons). A pixel cluster in the screenshot
  // only counts as a brand colour when it matches a UI colour: product photography (e.g. blue packs) never sets the palette.
  const ui = [...varCols.map((x) => x.c), ...barCols, ...btnRanked];
  const matchesUi = (c) => ui.some((u) => hueDist(c, u) < 18 && Math.abs(relLum(c) - relLum(u)) < 0.25);
  const notLogo = (c) => !(logo && hueDist(c, logo) < 25);
  const varBrand = varCols.filter((x) => /background|accent|brand|primary|highlight/.test(x.n) && !/button|text|border|price|sale/.test(x.n) && sat(x.c) > 0.35 && notLogo(x.c)).map((x) => x.c);
  const cands = [...barCols.filter(notLogo), ...varBrand, ...satCols.filter((x) => matchesUi(x.c) && notLogo(x.c)).map((x) => x.c)];
  const dominant = cands[0] || null;
  if (dominant) sources.dominant = barCols.includes(dominant) ? 'announcement/promo bar' : (varBrand.includes(dominant) ? 'site CSS colour variables' : 'homepage screenshot colours matching site UI colours');
  // CTA: a real site shopping-button colour. When the top button colour is the dominant brand colour (e.g. yellow button on a
  // yellow brand) and another shopping button uses a distinct accent (Hiya red "Shop Before It's Gone"), that accent is the CTA.
  let cta = btnRanked[0] || null;
  if (cta && dominant && hueDist(cta, dominant) < 18) { const alt = btnRanked.find((c) => hueDist(c, dominant) >= 18 && notLogo(c)); if (alt) cta = alt; }
  if (cta) sources.cta = 'homepage shopping button background';
  // ground: dominant light colour from homepage pixels if tinted (not pure white), else scraped surface
  const tintedLight = lightGrounds.find((c) => sat(c) > 0.08);
  const ground = tintedLight || toHex((theme.colors || {}).surface) || '#FFFFFF';
  sources.ground = tintedLight ? 'homepage screenshot light ground' : 'scraped surface';
  // ink: logo colour if dark enough to read on the ground, else scraped text
  const ink = logo && contrast(logo, ground) >= 4.5 ? logo : (toHex((theme.colors || {}).text) || '#111111');
  return { logo, dominant, cta, ground, ink, button_colours: btnRanked.slice(0, 5), saturated: satCols.slice(0, 6), sources };
}
