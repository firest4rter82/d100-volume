// t57 v255 (the owner 1:50 PM): a subtle, email-safe blur BAKED INTO the AI scene's pixels behind the hero copy.
// CSS filter / backdrop-filter do not work in Gmail or Outlook, so the blur is made in the same Browser session that already converts the
// Muse WebP to JPEG (scene-kit makeScenes): the top copy zone is lightly Gaussian-blurred and feathered smoothly into the sharp lower part, so
// the product (always lower in the frame) is never touched and there is no seam. The original image is kept too (rec.url_original).
// sceneScrim, the fade layer, the white text + text-shadow, the adaptive logo filter and the dark/light button swap in heroScene are UNCHANGED.
// An optional very light radial contrast stop (copy_lift) is added ONLY when the measured pixels behind the copy would fall under 4.5:1.

export const BLUR = { px1k: 8, fullTo: 0.40, feather: 0.10, maxEnd: 0.50 }; // radius at ~1000px wide; blur is full to 40% down, gone by 50%
export const COPY_Y0 = 110, COPY_Y1 = 395, LIFT_CAP = 0.3, MIN_CONTRAST = 4.5; // hero canvas y of the headline..sub block (px of the 940px canvas)
export const LIFT = { cy: 265, ry: 250, rx: 380, flat: 0.55 }; // the radial stop: flat to 55% of the radius, then fades out

// where the feather ends, as a fraction of the image height: never lower than the product's top edge (measured, else the layout guide's)
export function blurEnd({ placeTop = null, guideTop = null } = {}) {
  const tops = [placeTop, guideTop].filter((x) => Number.isFinite(x) && x > 0.2 && x < 1);
  const t = tops.length ? Math.min(...tops) : null;
  return +Math.max(0.3, Math.min(BLUR.maxEnd, t == null ? BLUR.maxEnd : t - 0.01)).toFixed(3);
}

// Browser function: (src dataURL, radiusPx, fullToFrac, endFrac) -> { jpeg, rows:[{ f, r, g, b }] } (rows measured on the BLURRED pixels)
export const BLUR_JS = 'async (src, rad, a, b, pts) => {' +
  ' const i = new Image(); await new Promise((r, j) => { i.onload = r; i.onerror = () => j(new Error("no load")); i.src = src; });' +
  ' const w = i.naturalWidth, h = i.naturalHeight; const out = document.createElement("canvas"); out.width = w; out.height = h; const o = out.getContext("2d", { willReadFrequently: true }); o.drawImage(i, 0, 0);' +
  ' const p = Math.ceil(rad * 3); const pc = document.createElement("canvas"); pc.width = w + 2 * p; pc.height = h + 2 * p; const pg = pc.getContext("2d"); pg.drawImage(i, 0, 0, w + 2 * p, h + 2 * p); pg.drawImage(i, p, p, w, h);' +
  ' const bl = document.createElement("canvas"); bl.width = w; bl.height = h; const bg = bl.getContext("2d"); bg.filter = "blur(" + rad + "px)"; bg.drawImage(pc, -p, -p); bg.filter = "none";' +
  ' bg.globalCompositeOperation = "destination-in"; const gr = bg.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(Math.min(a, b), "rgba(0,0,0,1)");' +
  ' for (let k = 1; k < 8; k++) { const t = k / 8; gr.addColorStop(Math.min(1, a + (b - a) * t), "rgba(0,0,0," + (0.5 + 0.5 * Math.cos(Math.PI * t)).toFixed(4) + ")"); }' +
  ' gr.addColorStop(Math.min(1, b), "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,0)"); bg.fillStyle = gr; bg.fillRect(0, 0, w, h);' +
  ' o.drawImage(bl, 0, 0); const jpeg = out.toDataURL("image/jpeg", 0.9);' +
  ' const sw = 256, sh = Math.round(256 * h / w); const sc = document.createElement("canvas"); sc.width = sw; sc.height = sh; const sg = sc.getContext("2d", { willReadFrequently: true }); sg.drawImage(out, 0, 0, sw, sh);' +
  ' const rows = []; for (let q = 1; q <= 12; q++) { const f = q * 0.04; const y0 = Math.max(0, Math.round((f - 0.02) * sh)), y1 = Math.min(sh, Math.round((f + 0.02) * sh)); const d = sg.getImageData(0, y0, sw, Math.max(1, y1 - y0)).data; const px = [];' +
  ' for (let q = 0; q < d.length; q += 4) px.push([0.2126 * d[q] + 0.7152 * d[q + 1] + 0.0722 * d[q + 2], d[q], d[q + 1], d[q + 2]]); px.sort((u, v) => u[0] - v[0]); const m = px[Math.min(px.length - 1, Math.floor(px.length * 0.9))] || [0, 0, 0, 0]; rows.push({ f: +f.toFixed(2), r: m[1], g: m[2], b: m[3] }); }' +
  ' const samples = []; const hp = Math.max(2, Math.round(w / 200)); for (const q of (pts || [])) { const cx = Math.max(0, Math.min(w - 2 * hp, Math.round(q[0] * w) - hp)), cy = Math.max(0, Math.min(h - 2 * hp, Math.round(q[1] * h) - hp)); const d = o.getImageData(cx, cy, 2 * hp, 2 * hp).data; let sr = 0, sg = 0, sb = 0, n = 0; for (let t = 0; t < d.length; t += 4) { sr += d[t]; sg += d[t + 1]; sb += d[t + 2]; n++; } samples.push([Math.round(sr / n), Math.round(sg / n), Math.round(sb / n)]); }' +
  ' return { jpeg, rows, samples }; }';

// ---- the contrast maths (pure JS, testable): white text over the scene composited with sceneScrim and the optional lift
const lin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
export const relLum = (r, g, b) => 0.2126 * lin(r / 255) + 0.7152 * lin(g / 255) + 0.0722 * lin(b / 255);
export const contrastOnWhite = (L) => 1.05 / (L + 0.05);
// alpha of sceneScrim (sections.js) at canvas y: .72 at 0, .62 at max(30, fillPx+40)px, .50 at 36%, .16 at 52%, 0 at 60% of the 940px canvas
export function scrimAlpha(y, fillPx = 0, H = 940) {
  const st = [[0, 0.72], [Math.max(30, Math.round(fillPx + 40)), 0.62], [0.36 * H, 0.5], [0.52 * H, 0.16], [0.6 * H, 0]];
  if (y <= st[0][0]) return st[0][1];
  for (let i = 1; i < st.length; i++) if (y <= st[i][0]) { const [x0, a0] = st[i - 1], [x1, a1] = st[i]; return x1 === x0 ? a1 : a0 + (a1 - a0) * (y - x0) / (x1 - x0); }
  return 0;
}
export function liftProfile(y) { const d = Math.abs(y - LIFT.cy) / LIFT.ry; return d <= LIFT.flat ? 1 : d >= 1 ? 0 : (1 - d) / (1 - LIFT.flat); }
// white text contrast over a scene pixel (r,g,b) at canvas y, with sceneScrim and a lift of strength a (CSS blends black alphas in sRGB)
export function copyContrast(rgb, y, { fillPx = 0, lift = 0 } = {}) {
  const k = (1 - scrimAlpha(y, fillPx)) * (1 - lift * liftProfile(y));
  return contrastOnWhite(relLum(rgb[0] * k, rgb[1] * k, rgb[2] * k));
}
// rows: [{ f, r, g, b }] from BLUR_JS; imgH = 600 * (h / w). Returns { lift, worst: { y, before, after }, ok }
export function liftNeeded(rows, { fillPx = 0, imgH = 900, min = MIN_CONTRAST } = {}) {
  let lift = 0; let worst = null; const list = rows || [];
  // the samples: every measured row inside the copy zone, plus the zone's two ends (nearest measured row), so contrast is held across the whole block
  const nearest = (y) => { let b = null; for (const r of list) { const d = Math.abs(fillPx + r.f * imgH - y); if (!b || d < b.d) b = { d, r }; } return b && b.r; };
  const pts = list.map((r) => ({ y: fillPx + r.f * imgH, r })).filter((q) => q.y >= COPY_Y0 && q.y <= COPY_Y1);
  for (const y of [COPY_Y0, COPY_Y1]) { const r = nearest(y); if (r) pts.push({ y, r }); }
  for (const { y, r } of pts) {
    const p = liftProfile(y); if (p < 0.2) continue;
    const rgb = [r.r, r.g, r.b]; const before = copyContrast(rgb, y, { fillPx });
    if (!worst || before < worst.before) worst = { y: Math.round(y), before: +before.toFixed(2), after: null };
    if (before >= min) continue;
    let lo = 0, hi = 1; for (let n = 0; n < 24; n++) { const mid = (lo + hi) / 2; if (copyContrast(rgb, y, { fillPx, lift: mid }) >= min) hi = mid; else lo = mid; }
    lift = Math.max(lift, hi);
  }
  lift = +Math.min(LIFT_CAP, Math.ceil(lift * 100) / 100).toFixed(2);
  let after = null; for (const { y, r } of pts) { if (liftProfile(y) < 0.2) continue; const c = copyContrast([r.r, r.g, r.b], y, { fillPx, lift }); after = after == null ? c : Math.min(after, c); }
  if (worst) worst.after = after == null ? null : +after.toFixed(2);
  return { lift, worst, ok: !worst || worst.after >= min - 0.01 };
}
// the extra background-image layer for heroScene (CSS); '' when no lift is needed
export function liftLayer(a) {
  const x = Number(a); if (!(x > 0.005)) return '';
  const al = Math.min(LIFT_CAP, x).toFixed(2);
  return 'radial-gradient(ellipse ' + LIFT.rx + 'px ' + LIFT.ry + 'px at 50% ' + LIFT.cy + 'px,rgba(0,0,0,' + al + ') 0%,rgba(0,0,0,' + al + ') ' + Math.round(LIFT.flat * 100) + '%,rgba(0,0,0,0) 100%)';
}

// ---- v256 logo zone: the scene's OWN pixels behind the logo (canvas y 30..90, the middle 40% of the width), composited with sceneScrim + lift,
// measured in the same Browser session (BLUR_JS 'pts' -> samples). The brand logo is judged against this, not against a guessed colour.
export const LOGO_ZONE = { ys: [30, 45, 60, 75, 90], xs: [0.3, 0.4, 0.5, 0.6, 0.7] };
export function logoZonePoints({ fillPx = 0, imgH = 900 } = {}) {
  const pts = []; for (const y of LOGO_ZONE.ys) for (const x of LOGO_ZONE.xs) pts.push([x, Math.max(0, Math.min(0.999, (y - fillPx) / imgH))]);
  return pts;
}
// samples: [[r,g,b]] in logoZonePoints order -> up to 5 representative composited colours (darkest .. lightest) the logo must read against
export function zoneColors(samples, { fillPx = 0, lift = 0 } = {}) {
  const n = LOGO_ZONE.xs.length; const cs = [];
  (samples || []).forEach((c, i) => { if (!c || c.length < 3) return; const y = LOGO_ZONE.ys[Math.min(LOGO_ZONE.ys.length - 1, Math.floor(i / n))]; const k = (1 - scrimAlpha(y, fillPx)) * (1 - lift * liftProfile(y)); cs.push([c[0] * k, c[1] * k, c[2] * k]); });
  if (!cs.length) return [];
  cs.sort((a, b) => relLum(a[0], a[1], a[2]) - relLum(b[0], b[1], b[2]));
  const pick = [0, 0.25, 0.5, 0.75, 1].map((q) => cs[Math.min(cs.length - 1, Math.round(q * (cs.length - 1)))]);
  return pick.filter((c, i, a) => i === 0 || c !== a[i - 1]).map((c) => c.map((v) => Math.round(v)));
}
