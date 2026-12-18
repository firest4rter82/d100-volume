// t57 fd2 (the owner t523u): contrast rules for the free-design page, for EVERY brand (dark brands too). Pure, unit tested.
// Section grounds are clearly distinct fills (never outlines): page bg -> tint (welcome / about) -> deep band (funnel) with white cards.
// Rules: body text >= 7:1 on every ground it sits on; pills / buttons / text on the pop colour >= 4.5:1; the deep band keeps >= 3:1 against
// the pop colour (else the number circles get a white ring); highlight colours are the brand's vivid pop colour, never grey or dark.
import { parseColor, hex, contrast, mix, lum } from '../util.js';
const W = [255, 255, 255], K = [17, 17, 17];
const P = (x, f) => { const p = parseColor(x); return p ? p.slice(0, 3) : f; };
export const bestInk = (bg, min = 7) => { const c = [K, W, [0, 0, 0]].map((x) => [x, contrast(x, bg)]).sort((a, b) => b[1] - a[1])[0]; return hex(c[0]); };

export function fdPalette({ c, pop, onPop }) {
  const bg = P(c.background, W), prim = P(c.primary, [34, 34, 34]), text = P(c.text, K);
  const lightPage = lum(bg) > 0.4;
  // tint: a clearly visible brand-tinted ground (>= 1.1:1 against the page)
  let tint = null;
  const tc = lightPage ? [...[0.86, 0.8, 0.74, 0.66, 0.58].map((t) => mix(prim, W, t)), ...[0.07, 0.1, 0.14, 0.18].map((t) => mix(bg, K, t))] : [0.12, 0.18, 0.24].map((t) => mix(bg, W, t));
  tint = tc.find((x) => contrast(x, bg) >= 1.1) || tc[tc.length - 1];
  // cards are always a light fill (white) with their own dark ink, even on dark brands, so the funnel band / card split is a strong light-on-dark fill
  const card = W;
  const ctc = [0.9, 0.84, 0.78, 0.7].map((t) => mix(prim, W, t)); const cardTint = ctc.find((x) => contrast(x, card) >= 1.1 && contrast(K, x) >= 7) || [236, 236, 240];
  const cardInk = K;
  const grounds = lightPage ? [bg, tint, card] : [bg, tint];
  // body ink: the brand text colour pushed toward black (or white) until it reads >= 7:1 on every ground
  const dir = lightPage ? [0, 0, 0] : W;
  let ink = text; for (let t = 0; t <= 1.0001 && Math.min(...grounds.map((g) => contrast(ink, g))) < 7; t += 0.05) ink = mix(text, dir, t);
  // softer text (about / lede) still >= 7:1: a touch lighter than the ink, never lighter than that
  let muted = ink; for (let t = 0.3; t > 0; t -= 0.05) { const m = mix(ink, bg, t); if (Math.min(...grounds.map((g) => contrast(m, g))) >= 7) { muted = m; break; } }
  const popRgb = P(pop, [232, 23, 93]);
  let on = P(onPop, null); if (!on || contrast(on, popRgb) < 4.5) on = parseColor(bestInk(popRgb));
  // deep band: brand-darkened, >= 3:1 against the pop colour so the numbers read; white text >= 7:1
  const cands = [mix(prim, K, 0.78), mix(prim, K, 0.68), [20, 20, 28], [0, 0, 0]];
  let deep = cands.find((d) => contrast(W, d) >= 7 && contrast(popRgb, d) >= 3), ring = false;
  if (!deep) { deep = cands.find((d) => contrast(W, d) >= 7) || [20, 20, 28]; ring = true; }
  // funnel band: a LIGHT brand-based ground (same family as the welcome section, a shade apart), never dark; the contrast comes from the white cards on it
  const bc = [0.8, 0.74, 0.68, 0.6, 0.5].map((t) => mix(prim, W, t)).concat([0.12, 0.2, 0.28].map((t) => mix(prim, K, t)), [[226, 226, 230], [214, 214, 220]]);
  const band = bc.find((x) => lum(x) > 0.45 && contrast(x, card) >= 1.2 && contrast(K, x) >= 7) || bc[bc.length - 1];
  let btn = prim, onBtn = P(c.on_primary, W); if (contrast(onBtn, btn) < 4.5) onBtn = parseColor(bestInk(btn));
  const out = { cardTint: hex(cardTint), cardInk: hex(cardInk), ink: hex(ink), muted: hex(muted), tint: hex(tint), card: hex(card), deep: hex(deep), band: hex(band), onDeep: '#ffffff', pop: hex(popRgb), onPop: hex(on), btn: hex(btn), onBtn: hex(onBtn), ring };
  out.muted = out.ink; // t57 fd2 (the owner t526u): no soft grey body text anywhere; soft text is the full ink
  out.vars = '--text:' + out.ink + ';--muted:' + out.muted + ';--tint:' + out.tint + ';--fd-tint:' + out.tint + ';--fd-card:' + out.card + ';--fd-card-tint:' + out.cardTint + ';--fd-card-ink:' + out.cardInk + ';--fd-deep:' + out.deep + ';--fd-band:' + out.band + ';--fd-on-deep:#ffffff;--fd-btn:' + out.btn + ';--fd-on-btn:' + out.onBtn + ';--on-pop:' + out.onPop + ';--on-pop-hero:' + out.onPop + ';--fd-ring:' + (ring ? '#ffffff' : 'transparent') + ';';
  // every text pair the page uses, for the unit test / dashboard note: [label, fg, bg, min]
  out.pairs = [['body on page', out.ink, hex(bg), 7], ['body on tint', out.ink, out.tint, 7], ['body on card', out.ink, out.card, lightPage ? 7 : 1], ['card ink on card', out.cardInk, out.card, 7], ['card ink on card tint', out.cardInk, out.cardTint, 7], ['soft text on page', out.muted, hex(bg), 7], ['soft text on tint', out.muted, out.tint, 7],
    ['text on pop', out.onPop, out.pop, 4.5], ['button text', out.onBtn, out.btn, 4.5], ['card ink on band', out.cardInk, out.band, 7], ['white card on band', out.card, out.band, 1.2]];
  return out;
}
