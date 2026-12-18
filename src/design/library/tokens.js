import { usableLogo } from '../../logo-guard.js';
// Design library brand tokens: one palette, one button, the brand's own fonts, corner style, transitions.
import { brandPalette, ctaColors, mix, contrast, hexRgb, isNeutral, relLum } from '../../brand-palette.js';
import { repairFontFaces } from '../../palette.js';
import { w1Tokens, offerBits } from '../../templates/welcome/w1.js';
import { sitePalette } from './site-palette.js';

const best = (bg, cands) => cands.filter((c) => hexRgb(c)).sort((a, b) => contrast(b, bg) - contrast(a, bg))[0];

export function libraryTokens(p, offer) {
  const t = { ...(p.theme || {}), name: p.theme?.name || p.brand_name };
  const base = w1Tokens({ ...t, fonts: repairFontFaces(t.fonts, t) });
  const pal = brandPalette(t);
  const notes = [];
  // Button colour: always the palette rule's CTA (brandPalette().cta). That rule only lets a site accent become the CTA when
  // the logo verifies it (or, with no logo colours stored, when the scrape says the accent is a button colour); otherwise it
  // falls back to the brand's primary/deep. The library used to override it with the saturated scraped accent, which made
  // Ridge's buttons coral even though ridge.com's buttons are black/off-white (the owner, t314u). No separate pop derivation.
  const cta = ctaColors(pal);
  const pop = cta.bg, popSource = 'brandPalette.cta';
  const popInk = cta.fg;
  notes.push(`button ${pop} / text ${popInk} from brandPalette().cta`);
  // SITE palette (the owner t327u): the brand palette comes from the site (logo SVG, real homepage buttons, homepage screenshot
  // colours), never from product photos. When the site probe found a dominant brand colour, it leads the email: sections and
  // the footer use it, the logo/ink uses the logo colour, and the CTA uses a real site button colour.
  // rebuild (palette slice): the pixel palette (screenshot + product image pixels, src/assets/palette.js) replaces the scraped-value pick when present
  const site = t.pixel_palette && t.pixel_palette.from === 'pixels' && !t.pixel_palette.error ? { ...t.pixel_palette } : sitePalette(t);
  let paper = base.paper, ink = base.ink, sand = base.sand, popOut = pop, popInkOut = popInk;
  let footerBg = null, footerFg = null, dominant = null, popAltOut = null;
  if (site.dominant && relLum(site.dominant) > 0.3 && !isNeutral(site.dominant)) {
    // only a chromatic, light-to-mid brand colour leads the email; a dark/neutral bar (Ridge black) keeps the existing palette
    dominant = site.dominant;
    const domLight = relLum(dominant) > 0.45;
    // ground: the site's light ground if tinted; otherwise a soft tint of the dominant colour
    paper = site.ground && relLum(site.ground) > 0.8 && !isNeutral(site.ground) ? site.ground : (domLight ? mix(dominant, '#FFFFFF', 0.25) : base.paper);
    if (site.ink && contrast(site.ink, paper) >= 4.5) ink = site.ink;
    sand = mix(dominant, paper, 0.12);
    // t348u/t349u: CTA = the real site button colour that stays readable on BOTH the email ground and the deep hero band.
    // Candidates are only colours the site actually uses on buttons (homepage buttons + the palette rule's verified CTA).
    const deepBand = site.ink ? ink : pal.deep;
    const btnCands = [site.cta, ...(site.button_colours || []), pop].filter((c, i, a) => hexRgb(c) && !isNeutral(c) && a.indexOf(c) === i);
    const score = (c) => Math.min(contrast(c, paper), contrast(c, deepBand));
    const ranked = btnCands.slice().sort((a, b) => score(b) - score(a));
    // "pop" rule (the owner t348u: Liquid Plus buttons should be yellow, not the brand green): a button in the same hue family as
    // the brand's dominant colour / ink does not pop. If the site also uses a clearly different-hue button colour, use it.
    const hueOf = (h) => { const c = hexRgb(h); if (!c) return -1; const [r, g, b] = [c.r ?? c[0], c.g ?? c[1], c.b ?? c[2]].map((v) => v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return -1; let x; if (mx === r) x = ((g - b) / d) % 6; else if (mx === g) x = (b - r) / d + 2; else x = (r - g) / d + 4; return (x * 60 + 360) % 360; };
    const hd = (a, b) => { const x = hueOf(a), y = hueOf(b); if (x < 0 || y < 0) return 180; const d = Math.abs(x - y); return Math.min(d, 360 - d); };
    const family = [site.dominant, ink].filter((c) => hexRgb(c) && !isNeutral(c));
    const samey = (c) => family.some((f) => hd(c, f) < 30);
    if (site.cta && samey(site.cta)) {
      const popper = ranked.find((c) => !samey(c) && family.every((f) => hd(c, f) >= 40) && score(c) >= 1.5);
      if (popper) { notes.push(`button ${popper} pops against the ${site.dominant || ink} brand family; ${site.cta} is the same hue`); site.cta = popper; }
    }
    if (ranked.length && site.cta && score(ranked[0]) > score(site.cta) + 0.15) { notes.push(`button ${ranked[0]} beats ${site.cta}: min band contrast ${score(ranked[0]).toFixed(2)} vs ${score(site.cta).toFixed(2)}`); site.cta = ranked[0]; }
    popAltOut = ranked.find((c) => c !== (site.cta || pop)) || null;
    if (site.cta) { popOut = site.cta; popInkOut = contrast('#FFFFFF', site.cta) >= 3 ? '#FFFFFF' : best(site.cta, [ink, paper, '#111111']); notes.push(`button ${popOut} from site homepage buttons`); }
    // footer = brand dominant colour, text = best of ink/white/paper
    footerBg = dominant; footerFg = best(dominant, [ink, '#FFFFFF', '#111111', paper]);
    notes.push(`site palette: dominant ${dominant} (${site.sources.dominant}), ink ${ink}, ground ${paper} (${site.sources.ground}), logo ${site.logo || 'n/a'}`);
  }
  // v262 (the owner): never an all-white or all-black email: the alternate section ground is a visible brand tint
  { const brandC = [site.dominant, pal.primary, t.colors && t.colors.primary, pal.deep].find((c) => hexRgb(c) && !isNeutral(c));
    if (brandC && contrast(sand, paper) < 1.06) { const tinted = mix(brandC, paper, relLum(paper) > 0.5 ? 0.12 : 0.22); if (contrast(ink, tinted) >= 4.5 && contrast(tinted, paper) >= 1.04) { notes.push('alternate ground ' + sand + ' -> brand tint ' + tinted + ' (no all-white / all-black email)'); sand = tinted; } } }
  const radiusRaw = parseFloat(String(t.colors?.button_radius || '').replace('px', ''));
  const sharp = !(radiusRaw >= 8);
  const radius = Number.isFinite(radiusRaw) ? Math.min(radiusRaw, 999) : 0;
  // outline on the button: sharp-corner brands (Ridge hand-built: 1.5px ink outline) get one, rounded brands do not
  const outline = sharp && contrast(pal.deep, pop) >= 1.4 ? pal.deep : '';
  return {
    paper, ink, deep: site.dominant && site.ink ? ink : pal.deep, tint: base.tint, sand,
    dominant, footerBg, footerFg, logoColor: site.logo || null, sitePalette: site,
    // site primary brand colour regardless of luminance (transitions use it; sections keep the dominant-led rule)
    brandPrimary: [site.dominant, pal.primary, t.colors && t.colors.primary].find((c) => hexRgb(c) && !isNeutral(c)) || null,
    // review cards: the brand's own light background when it is lighter than the section ground (Ridge site bg #FCFBF6), else white
    cardBg: (() => { const bg = t.colors?.background; return hexRgb(bg) && relLum(bg) > relLum(base.sand) + 0.01 ? bg : '#FFFFFF'; })(),
    // Product-card ground: a subtle brand tint, clearly distinct from the email ground (the owner t315u: "not a white block").
    // Brand deep ink mixed a little into the paper keeps the brand's hue; steps up until the card reads as its own surface,
    // capped so it stays subtle.
    tileBg: (() => {
      let best = mix(pal.deep, base.paper, 0.08);
      for (const amt of [0.06, 0.09, 0.12, 0.15, 0.18]) { best = mix(pal.deep, base.paper, amt); if (contrast(best, base.paper) >= 1.18) break; }
      return best;
    })(),
    // Same rule for product cards that sit on a sand section (Founder Picks, W2/W8): tint measured against sand.
    tileBgSand: (() => {
      let best = mix(pal.deep, base.sand, 0.08);
      for (const amt of [0.06, 0.09, 0.12, 0.15, 0.18, 0.22]) { best = mix(pal.deep, base.sand, amt); if (contrast(best, base.sand) >= 1.18) break; }
      return best;
    })(),
    pop: popOut, popInk: popInkOut, popAlt: popAltOut, popSource: site.dominant && site.cta ? 'site homepage buttons' : popSource, outline,
    radius: sharp ? Math.max(0, radius) : 999,
    sharp,
    dispStack: base.dispStack, bodyStack: base.bodyStack, dispFaces: base.dispFaces || '', bodyFaces: base.bodyFaces || '',
    dispWeight: base.dispWeight || 400, // t57 v243: regular-weight headings by default href: base.href || '', dispCat: base.dispCat,
    // display type treatment: condensed / grotesque sans brands (Ridge "apotek") are set in caps like their homepage hero
    caps: base.dispCat !== 'serif',
    // t438u: usableLogo() drops a product photo / solid block (the email then shows the brand-font wordmark)
    logo: usableLogo(t) || '', logoMeta: t.logo_meta || null, brand: p.brand_name || t.name || 'Brand', site: t.url || '',
    // Display accent for the hero headline's second line: a brand colour that is (a) not neutral, (b) not the button colour,
    // and (c) verified: used by the logo, or, with no logo colours stored, explicitly marked as a button colour by the scrape.
    // Ridge: accent #ff5e5e is unverified (promo red), so there is no accent and the second line keeps the headline colour.
    displayAccent: (() => {
      const logoCols = (t.logo_colors || []).filter((x) => hexRgb(x));
      const site = t.colors || {};
      const ok = (x) => hexRgb(x) && !isNeutral(x) && String(x).toLowerCase() !== String(pop).toLowerCase();
      const verifiedSite = site.accent_on_button === true && hexRgb(site.accent) ? [site.accent] : [];
      return [...logoCols, ...verifiedSite].find(ok) || null;
    })(),
    ob: offerBits(offer || {}),
    notes,
  };
}
