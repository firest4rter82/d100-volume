// t397u "play it safe" hero policy (the owner): a lifestyle, extended or AI-blended hero ships ONLY when the Worker is highly confident it
// renders cleanly. Anything less falls back to a safe rung: a clean product packshot (studio ground / cut-out) on the brand's own band,
// or, as the last resort, a text-only hero on the brand band. Never a flat block over a photo, never a product over an unrelated scene.
export const SAFE_SEAM = 40; // real packshot / product photo: top edge within 40 of the band colour
export const SAFE_GROUND_SEAM = 55; // a studio-ground photo (product floats on an even tone) may be a little looser
export const SAFE_LIFESTYLE_SEAM = 25; // a lifestyle scene must be near-perfect
export const SAFE_UNIFORM = 0.9; // when no seam was measured: the top strip must be this uniform
export const HERO_SEAM_SAFE_MAX = 50; // rendered hero: worst stretch of the join
export const HERO_SEAM_SAFE_MEAN = 35; // rendered hero: average of the join
export const HERO_SEAM_EDGE_MAX = 30; // product/texture reaches the top edge (band sampled from outer columns): the join must be near-perfect
export const AI_SEAM_MAX = 30; // image-model extension: worst third of the join
export const AI_SIDE_MAX = 40; // image-model extension: left vs right ground difference
export const HERO_MAX_STEPS = 4; // ladder steps before the text-only terminal rung

// reasons the rendered hero join is not confidently clean (empty = safe). hsq = page runtime qa.hero_seam
export function heroSeamReasons(hsq) {
  const r = [];
  if (!hsq || hsq.error) return r;
  const lim = hsq.edge_sampled ? HERO_SEAM_EDGE_MAX : HERO_SEAM_SAFE_MAX;
  if (hsq.max > lim) r.push(`hero band ${hsq.band} does not continue the photo's top edge: one stretch of the edge is ${hsq.max} off the band (limit ${lim}${hsq.edge_sampled ? ', the product / texture reaches the photo edge' : ''}), a visible block at the join`);
  else if (hsq.mean > HERO_SEAM_SAFE_MEAN) r.push(`hero band ${hsq.band} differs from the photo's top edge by ${hsq.mean} on average (limit ${HERO_SEAM_SAFE_MEAN}), a visible block at the join`);
  return r;
}

const lum = (h) => { const m = String(h || '').match(/^#([0-9a-f]{6})$/i); if (!m) return null; const f = [0, 2, 4].map((i) => { const v = parseInt(m[1].slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
export const contrast = (a, b) => { const x = lum(a), y = lum(b); if (x == null || y == null) return 1; const hi = Math.max(x, y), lo = Math.min(x, y); return (hi + 0.05) / (lo + 0.05); };
// the brand's own band for a text-only / cut-out hero: its dominant site colour (else the ink), copy in the best-reading ink
export function brandBand(k) {
  k = k || {};
  const band = [k.dominant, k.ink, k.paper].find((c) => lum(c) != null) || '#111111';
  const onBand = [k.paper, k.ink, '#FFFFFF', '#111111'].filter((c) => lum(c) != null).sort((a, b) => contrast(b, band) - contrast(a, band))[0] || '#FFFFFF';
  return { band, onBand };
}
