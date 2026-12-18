// t394u: gift-page (and any other light-on-light) logo contrast. The brand logo is measured by its ink
// luminance against the background it sits on. When the ratio is too low, the logo gets a contrasting
// backing — a dark (or light) pill, or a tight plate behind the mark — or stays as a keyed/inverted
// asset. Never invisible, never a solid black box. The YOUR_AGENCY_NAME lockup is inverted when the pill goes dark
// so both marks stay readable. Used at render time (no flash) and by the logo_contrast gate.
import { hex, contrast } from './util.js';
// LOGO RULES: src/logo-rules.js (read the rules block at the top of that file). Same rules as the AI hero in emails.
import { pickLogoTreatment, logoSubject } from './logo-rules.js';

export const GIFT_LOGO_MIN = 3;
export const GIFT_LOGO_TARGET = 4.5;
// Approximate ink of /static/agency-lockup.webp (dark navy). After invert + hue-rotate on a dark pill it reads light.
export const YOURAGENCY_INK = [15, 35, 70];
export const YOURAGENCY_INK_ON_DARK = [255, 255, 255];

const rgb = (c) => {
  if (Array.isArray(c) && c.length >= 3) return [+c[0], +c[1], +c[2]];
  if (c && typeof c === 'object' && '0' in c) return [+c[0], +c[1], +c[2]];
  return null;
};

// v256 (the owner 1:56 PM): the gift-page logo follows the SAME rules as the AI email hero (src/logo-rules.js, rules block at the top):
// measured against the surface the logo sits on (the pill), original -> lightened -> darkened -> a solid plate only as the last resort
// (flagged as a note). The pill itself is never recoloured to suit a logo. Modes: 'as-stored' (original), 'lightened', 'darkened', 'plate', 'unknown'.
export function giftLockupTreatment(meta, colors = {}) {
  const surface = rgb(colors.surface) || rgb(hexToRgb(colors.surface)) || [255, 255, 255];
  const subj = logoSubject(meta);
  if (!subj.ink) {
    return { mode: 'unknown', className: '', bg: hex(surface), contrast: 0, invertYOUR_AGENCY_NAME: false, plate: false, plateBg: '', filter: '', flagged: '', decision: 'no ink measured; client will fit' };
  }
  const t = pickLogoTreatment({ ...subj, bgs: [surface] });
  return { mode: t.mode === 'original' ? 'as-stored' : t.mode, className: '', bg: hex(surface), contrast: t.contrast, invertYOUR_AGENCY_NAME: false, plate: t.mode === 'plate', plateBg: t.plateBg, filter: t.filter, flagged: t.flagged, decision: t.note };
}

function hexToRgb(s) {
  const m = String(s || '').trim().match(/^#([0-9a-f]{3,8})$/i);
  if (!m) return null;
  let h = m[1];
  if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join('');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

// After treatment, the header logo entry the logo_contrast gate expects.
export function giftHeaderLogoRec(treatment) {
  const t = treatment || {};
  return {
    where: 'gift header',
    bg: t.bg,
    plate: !!t.plate, flagged: t.flagged || '',
    contrast: t.contrast,
    decision: t.decision,
    solid: false,
  };
}
