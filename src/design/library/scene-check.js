// t57 fd2 (the owner t523u): deterministic checks on an AI hero scene made for the free-design page.
//   flat band: a solid / near-solid colour block at the TOP of the image that ends in a hard edge (the model "left room for the copy"
//   as a flat panel, so the photo starts half way down). Head / subject cut at the top edge: busy content on the first rows.
// The browser measures per-row stats (rows: [r, g, b, sd] over a 64 x 120 downsample); the verdict is pure and unit tested.
// Free-design only for now; the same checks could be reused for D100 AI heroes (not wired there in this pass).
export const SCENE_ROWS = 120;
export const SCENE_STATS_JS = `async (b64, mime) => {
  const img = new Image(); img.src = 'data:' + mime + ';base64,' + b64; await img.decode();
  const W = 64, H = 120; const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data, rows = [];
  for (let y = 0; y < H; y++) {
    let r = 0, g = 0, b = 0; for (let i = 0; i < W; i++) { const o = (y * W + i) * 4; r += d[o]; g += d[o + 1]; b += d[o + 2]; }
    r /= W; g /= W; b /= W; let v = 0; for (let i = 0; i < W; i++) { const o = (y * W + i) * 4; v += (d[o] - r) ** 2 + (d[o + 1] - g) ** 2 + (d[o + 2] - b) ** 2; }
    rows.push([Math.round(r * 10) / 10, Math.round(g * 10) / 10, Math.round(b * 10) / 10, Math.round(Math.sqrt(v / (3 * W)) * 100) / 100]);
  }
  return { w: img.naturalWidth, h: img.naturalHeight, rows };
}`.replace('120', String(120));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// -> { ok, issues[], flat_rows, top_detail }
export function sceneVerdict(rows) {
  const issues = [];
  if (!Array.isArray(rows) || rows.length < 40) return { ok: true, issues: ['no pixel stats (check skipped)'], skipped: true };
  const H = rows.length;
  // flat run from the top: near-zero column spread and the same colour all the way down
  let L = 0; while (L < H && rows[L][3] < 2.5 && dist(rows[L], rows[0]) < 7) L++;
  const after = rows.slice(L, L + 4);
  const edge = after.length && (after.some((r) => r[3] > 8) || after.some((r) => dist(r, rows[0]) > 14));
  if (L >= Math.round(H * 0.08) && edge) issues.push('flat band across the top of the image (' + Math.round(L / H * 100) + '% of the height) with a hard edge under it');
  else if (L >= Math.round(H * 0.45)) issues.push('the top ' + Math.round(L / H * 100) + '% of the image is one flat colour');
  // busy content touching the top edge = a head / object cut by the frame
  const top = rows.slice(0, 3).reduce((a, r) => a + r[3], 0) / 3;
  if (top > 50) issues.push('busy content on the top edge (a head or object may be cut)');
  return { ok: issues.length === 0, issues, flat_rows: L, top_detail: +top.toFixed(1) };
}
