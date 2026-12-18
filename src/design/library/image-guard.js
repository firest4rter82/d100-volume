// t64 (the owner t426u): hero pre-flight guard. A photo with a flat dark / solid band baked into its top edge (the old stored Ridge W3 scene:
// 450 identical rows, then a hard edge) is never used as a hero as-is. Pure function over RGBA pixels so it is unit-testable and is
// injected verbatim into the in-page runtime (page.js) where the pixels are available; the vision pre-flight (image-kit judge,
// flat_top_band) rejects new generations with the same defect.
export function detectTopBand(data, w, h) {
  const lumAt = (x, y) => { const q = (y * w + x) * 4; return 0.2126 * data[q] + 0.7152 * data[q + 1] + 0.0722 * data[q + 2]; };
  const xs = []; for (let i = 0; i < 12; i++) xs.push(Math.min(w - 1, Math.floor((i + 0.5) * w / 12)));
  const row = (y) => { let mn = 255, mx = 0, s = 0; for (const x of xs) { const v = lumAt(x, y); if (v < mn) mn = v; if (v > mx) mx = v; s += v; } return { mn, mx, avg: s / xs.length }; };
  const r0 = row(0); let b = 0;
  while (b < h * 0.6) { const r = row(b); if (r.mx - r.mn > 4 || Math.abs(r.avg - r0.avg) > 4) break; b++; }
  const frac = b / h;
  const after = row(Math.min(h - 1, b + Math.max(3, Math.round(h * 0.01))));
  const hard = Math.abs(after.avg - r0.avg) >= 8 || (after.mx - after.mn) > 14;
  const c = (() => { const q = 0; return [data[q], data[q + 1], data[q + 2]]; })();
  const dark = r0.avg < 70;
  return { band: (frac >= 0.1 || (dark && frac >= 0.05)) && hard, frac, rows: b, color: c, dark };
}
export const GUARD_SRC = String.raw`window.__topBand = ${detectTopBand.toString()};`;
