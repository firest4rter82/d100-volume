// Brand-derived transition + motif kit (inspiration: @EcomMikeGalvin AI-made emails, /workspace/refs/galvin).
// Every shape is inline SVG in brand tokens (email-safe in Apple Mail / Gmail / iOS; Outlook desktop shows the flat
// background colour behind it, never a broken image). The kit is chosen per brand from its homepage screenshot by one
// cheap vision call (pickMotif), cached in KV design-lib:motif:<prospect>.
import { visionJson } from '../../vision.js';
import { contrast } from '../../brand-palette.js';

export const MOTIFS = ['zigzag', 'scallop', 'wave', 'diagonal', 'checker', 'swatch', 'arch', 'slant'];

const svg = (h, inner, from) => `<svg class="fluid motif" width="600" height="${h}" viewBox="0 0 600 ${h}" preserveAspectRatio="none" style="display:block;width:600px;height:${h}px;background:${from};">${inner}</svg>`;

// A transition row between a section of colour `from` (above) and `to` (below). The shapes are the "upper colour hangs into
// the lower colour" family, so the same SVG can be overlaid on the top of a photo with `overlay: true` (background
// transparent): the band colour then bites into the photo as a designed edge instead of a colour fade.
export function motifSvg(kind, from, to, { swatches = [], overlay = false, h: hOverride = null } = {}) {
  const W = 600;
  const bg = overlay ? 'transparent' : (to || from);
  const wrap = (h, inner) => `<svg class="fluid motif" data-motif="${kind}" width="600" height="${h}" viewBox="0 0 600 ${h}" preserveAspectRatio="none" style="display:block;width:600px;height:${h}px;${overlay ? '' : `background:${bg};`}">${inner}</svg>`;
  switch (kind) {
    case 'zigzag': {
      const n = 10, w = W / n, h = hOverride || 44; let d = `M0,0 L${W},0 L${W},0 `;
      for (let i = n; i > 0; i--) d += `L${(i - 0.5) * w},${h} L${(i - 1) * w},0 `;
      d += 'Z';
      return wrap(h, `<path d="${d}" fill="${from}"/>`);
    }
    case 'scallop': {
      const n = 8, w = W / n, h = hOverride || 30; let d = `M0,0 L${W},0 `;
      for (let i = n; i > 0; i--) d += `A${w / 2},${h} 0 0 1 ${(i - 1) * w},0 `;
      d += 'Z';
      return wrap(h, `<path d="${d}" fill="${from}"/>`);
    }
    case 'wave': {
      const h = hOverride || 46;
      return wrap(h, `<path d="M0,0 L${W},0 L${W},24 C500,46 400,2 300,24 C200,46 100,2 0,24 Z" fill="${from}"/>`);
    }
    case 'diagonal':
    case 'slant': {
      const h = hOverride || 56;
      return wrap(h, `<path d="M0,0 L${W},0 L0,${h} Z" fill="${from}"/>`);
    }
    case 'arch': {
      const h = hOverride || 70;
      // inverted arch: upper colour dips in a shallow dome
      return wrap(h, `<path d="M0,0 L${W},0 C${W},${h} 0,${h} 0,0 Z" fill="${from}"/>`);
    }
    case 'checker': {
      const cell = 20, h = hOverride || 40, cols = W / cell; let boxes = '';
      for (let r = 0; r < 2; r++) for (let c = 0; c < cols; c++) if ((r + c) % 2 === 0) boxes += `<rect x="${c * cell}" y="${r * cell}" width="${cell}" height="${cell}" fill="${from}"/>`;
      return wrap(h, `${overlay ? '' : `<rect width="${W}" height="${h}" fill="${to}"/>`}${boxes}`);
    }
    case 'swatch': {
      const cols = swatches.length >= 3 ? swatches.slice(0, 10) : [from, to];
      const h = hOverride || 22, w = W / cols.length;
      const boxes = cols.map((c, i) => `<rect x="${i * w}" y="0" width="${w + 0.5}" height="${h}" fill="${c}"/>`).join('');
      return wrap(h, boxes);
    }
    default:
      return '';
  }
}

export function motifTransition(kind, from, to, { accent = null, swatches = [] } = {}) {
  const s = motifSvg(kind, from, to, { swatches });
  return s ? `<tr><td style="line-height:0;font-size:0;background:${to};">${s}</td></tr>` : '';
}

// Small accent layer: sparkles / plus marks in the motif accent colour, for section heads (repeated brand motif).
export function sparkle(color, size = 16) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" style="display:inline-block;vertical-align:middle;" aria-hidden="true"><path d="M12 0 C13 7 17 11 24 12 C17 13 13 17 12 24 C11 17 7 13 0 12 C7 11 11 7 12 0 Z" fill="${color}"/></svg>`;
}

const MOTIF_SYSTEM = `You are a brand designer. Image 1 is a brand's website homepage. Choose the section-transition shape and small motif that fit this brand's own visual language (its shapes, patterns, edges, illustrations), so emails look designed by the brand.
Shapes: zigzag (mountains/peaks, outdoors, angular), scallop (playful, rounded, food/beauty), wave (fluid, soft, liquid), diagonal (bold angled cuts, tactical/technical), checker (retro/checkered patterns on the site), swatch (colour-block strips, textiles, many colourways), arch (rounded arches, soft premium), slant (simple angled cut, neutral default).
Also judge the site's overall design style for how sections change: "direct" = minimal, clean, straight edges, flat colour blocks, few decorative shapes (e.g. a clean tech/EDC store); "playful" = rounded, curvy, bouncy shapes, illustrations, scalloped or wavy edges. Curves/scallops are only right for playful sites; direct sites get simple solid rectangle block dividers.
Reply JSON only: {"motif": "<shape>", "secondary": "<shape>", "accent_layer": "sparkle|none", "corners": "sharp|rounded", "style": "direct|playful", "density": "low|medium", "why": "<one sentence about what on the site suggests it>"}`;

export async function pickMotif(env, siteRef, prospectId, { refresh = false } = {}) {
  const key = `design-lib:motif:${prospectId}`;
  try { const c = refresh ? null : await env.KV.get(key, { type: 'json' }); if (c && MOTIFS.includes(c.motif) && c.style) return { ...c, cached: true, cost: 0 }; } catch (e) { }
  if (!siteRef || !siteRef.b64) return { motif: 'diagonal', secondary: 'wave', accent_layer: 'none', why: 'no homepage screenshot', cost: 0 };
  const content = [{ type: 'text', text: 'BRAND HOMEPAGE:' }, { type: 'image_url', image_url: { url: `data:${siteRef.mime || 'image/jpeg'};base64,${siteRef.b64}` } }];
  const v = await visionJson(env, { system: MOTIF_SYSTEM, content, maxTokens: 200, timeoutMs: 25000, label: 'library-motif' });
  const j = v.json || {};
  const out = { motif: MOTIFS.includes(j.motif) ? j.motif : 'diagonal', secondary: MOTIFS.includes(j.secondary) ? j.secondary : 'wave', accent_layer: j.accent_layer === 'sparkle' ? 'sparkle' : 'none', corners: j.corners || null, style: j.style === 'playful' ? 'playful' : (j.style === 'direct' ? 'direct' : (j.corners === 'rounded' ? 'playful' : 'direct')), density: j.density || null, why: j.why || null, cost: v.cost || 0 };
  try { await env.KV.put(key, JSON.stringify(out), { expirationTtl: 86400 * 30 }); } catch (e) { }
  return out;
}

// Motif accent colour: a brand colour that reads on both neighbouring grounds; falls back to the ink.
export function motifAccent(k, grounds = []) {
  const cands = [k.motifAccent, k.pop, k.deep, k.ink].filter(Boolean);
  return cands.find((c) => grounds.every((g) => contrast(c, g) >= 1.6)) || k.ink;
}
