// Pop-up template runtime library, kept as SOURCE TEXT so the exact same code runs in two places:
//   1. inside the rendered pop-up page (Browser Rendering), where it cleans cutouts, picks corner products by
//      contrast, and enforces the safe zones with a bounding-box check;
//   2. in node, where the unit tests evaluate it (new Function) and exercise it on synthetic pixels and rectangles.
// The Worker never evaluates this string: it only embeds it in the page it renders (Workers forbid eval).
// Plain ES2019, no closures over outside names, so it survives bundling and minification untouched.
export const POPUP_LIB_SRC = String.raw`
var POPUP_CFG = {
  ref: { w: 450, h: 720 },                 // design size; everything scales from the card width
  zone: { w: 0.34, h: 0.40 },              // a corner zone, as a fraction of the card
  cap: { w: 0.32, h: 0.38 },               // t61: bigger corner products (was 0.24 x 0.30)               // hard cap on a corner product (before rotation), fraction of the card
  bleed: 0.12,                             // a product may sit this far off the card edge (fraction of width)
  gap: 12,                                 // minimum clear gap to any copy, input or button, px at 450 wide
  minVisible: 0.5,                        // at least this much of a corner product stays on the card
  minScale: 0.5, scaleStep: 0.9, neverHide: true,
  minEdgeDE: 22, minPairDE: 14,
  // v263: maxAspect 0.85 -> 1.8. The cap rejected wide products (Taffy's AI candy renders cut out at 1.37-1.39, run pjkfm3jk0gf), which
  // sent the corner to the real-photo fallback. The corner is one AI render of one product, so a wide product is legitimate.
  minAspect: 0.14, maxAspect: 1.8
};

// ---- colour ----
function srgbToLinear(c) { c = c / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
function rgbToLab(rgb) {
  var r = srgbToLinear(rgb[0]), g = srgbToLinear(rgb[1]), b = srgbToLinear(rgb[2]);
  var x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, y = (0.2126 * r + 0.7152 * g + 0.0722 * b), z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  function f(t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; }
  var fx = f(x), fy = f(y), fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
function deltaE(a, b) { return Math.sqrt(Math.pow(a[0] - b[0], 2) + Math.pow(a[1] - b[1], 2) + Math.pow(a[2] - b[2], 2)); }
function labChroma(l) { return Math.sqrt(l[1] * l[1] + l[2] * l[2]); }
function labHue(l) { return (Math.atan2(l[2], l[1]) * 180 / Math.PI + 360) % 360; }
function hueDiff(a, b) { var d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; }

// How well does a cutout read against a flat background? edge = the colour of its outer band (the silhouette),
// mean = the body. Luminance and hue both count; a product that only differs in hue still scores.
function contrastScore(sw, bgRgb) {
  var bg = rgbToLab(bgRgb), m = rgbToLab(sw.mean), e = rgbToLab(sw.edge || sw.mean);
  var dEm = deltaE(m, bg), dEe = deltaE(e, bg);
  var dL = Math.max(Math.abs(m[0] - bg[0]), Math.abs(e[0] - bg[0]));
  var hue = 0;
  if (labChroma(m) > 16 && labChroma(bg) > 6) hue = Math.min(1, hueDiff(labHue(m), labHue(bg)) / 110) * 12;
  else if (labChroma(m) > 16) hue = 6;                 // a coloured product on a neutral background
  var score = 0.5 * dEe + 0.3 * dEm + 0.3 * dL + hue;
  return { score: score, dEe: dEe, dEm: dEm, dL: dL, hue: hue };
}

// cands: [{ id, key, aspect, mean, edge }]. Returns the best two DIFFERENT products that stand out from the background.
function pickCorners(cands, bgRgb) {
  var C = POPUP_CFG, out = { first: null, second: null, ranked: [], rejected: [], low: false };
  var ok = [];
  for (var i = 0; i < cands.length; i++) {
    var c = cands[i];
    if (!(c.aspect >= C.minAspect && c.aspect <= C.maxAspect)) { out.rejected.push({ id: c.id, why: 'aspect ' + (+c.aspect).toFixed(2) }); continue; }
    var s = contrastScore(c, bgRgb);
    // a taller silhouette fills the capped corner box better than a squat one, so it earns a small size bonus
    var cw = Math.min(C.cap.w, C.cap.h * c.aspect * (C.ref.h / C.ref.w)), chh = cw / c.aspect * (C.ref.w / C.ref.h);
    var fillFactor = Math.max(0, Math.min(1, (cw * chh) / (C.cap.w * C.cap.h)));
    var flag = Math.max(0, 4 - 1 * i); // t57 v225: flagship / bestseller SKUs lead the pool
    ok.push({ id: c.id, key: c.key || c.id, aspect: c.aspect, mean: c.mean, edge: c.edge, score: s.score + 18 * fillFactor + flag, dEe: s.dEe, dEm: s.dEm, dL: s.dL, fill: fillFactor, qualified: s.dEe >= C.minEdgeDE });
  }
  ok.sort(function (a, b) { return b.score - a.score; });
  out.ranked = ok;
  var pool = ok.filter(function (x) { return x.qualified; });
  if (!pool.length) { pool = ok; out.low = true; }
  out.first = pool[0] || null;
  if (out.first) {
    var fl = rgbToLab(out.first.mean), eligible = [];
    for (var j = 1; j < pool.length; j++) {
      var p = pool[j];
      if (p.id === out.first.id) continue;
      if (deltaE(rgbToLab(p.mean), fl) >= C.minPairDE) eligible.push(p);
    }
    if (!eligible.length) eligible = pool.filter(function (x) { return x.id !== out.first.id; });
    // prefer a different product over another colour of the same one, unless it is clearly worse against the background
    var other = eligible.filter(function (x) { return x.key !== out.first.key; })[0];
    out.second = (other && eligible[0] && other.score >= 0.75 * eligible[0].score) ? other : (eligible[0] || null);
    if (!out.second) {
      for (var k = 0; k < ok.length; k++) if (ok[k].id !== out.first.id) { out.second = ok[k]; out.low = out.low || !ok[k].qualified; break; }
    }
  }
  return out;
}

// ---- geometry: safe zones ----
function cornerZone(corner, card) {
  var C = POPUP_CFG, zw = C.zone.w * card.w, zh = C.zone.h * card.h;
  return corner === 'tl' ? { x: 0, y: 0, w: zw, h: zh } : { x: card.w - zw, y: card.h - zh, w: zw, h: zh };
}
function rectsOverlap(a, b, gap) {
  gap = gap || 0;
  return a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;
}
function visibleFraction(r, card) {
  var x0 = Math.max(r.x, 0), y0 = Math.max(r.y, 0), x1 = Math.min(r.x + r.w, card.w), y1 = Math.min(r.y + r.h, card.h);
  var a = Math.max(0, x1 - x0) * Math.max(0, y1 - y0), t = Math.max(1, r.w * r.h);
  return a / t;
}
// corners: [{ corner:'tl'|'br', rect }]; protectedRects: [{ name, rect }] (logo, offer, question, inputs, buttons, legal...)
// Deterministic: returns every violation, never throws, never guesses.
function checkSafeZones(card, corners, protectedRects) {
  var C = POPUP_CFG, k = card.w / C.ref.w, gap = C.gap * k, v = [];
  for (var i = 0; i < corners.length; i++) {
    var c = corners[i], r = c.rect, z = cornerZone(c.corner, card), bleed = C.bleed * card.w;
    var inX = c.corner === 'tl' ? (r.x >= z.x - bleed - 0.5 && r.x + r.w <= z.x + z.w + 0.5) : (r.x >= z.x - 0.5 && r.x + r.w <= z.x + z.w + bleed + 0.5);
    var inY = c.corner === 'tl' ? (r.y >= z.y - bleed - 0.5 && r.y + r.h <= z.y + z.h + 0.5) : (r.y >= z.y - 0.5 && r.y + r.h <= z.y + z.h + bleed + 0.5);
    if (!inX || !inY) v.push({ type: 'zone', corner: c.corner, detail: 'product leaves its corner zone' });
    if (visibleFraction(r, card) < C.minVisible) v.push({ type: 'clipped', corner: c.corner, detail: 'less than ' + Math.round(C.minVisible * 100) + '% of the product is on the card' });
    for (var j = 0; j < protectedRects.length; j++) {
      var p = protectedRects[j];
      if (p.rect && rectsOverlap(r, p.rect, gap)) v.push({ type: 'overlap', corner: c.corner, name: p.name, detail: 'within ' + Math.round(gap) + 'px of ' + p.name });
    }
  }
  return { ok: v.length === 0, violations: v };
}

// ---- cutout cleanup on raw RGBA (flood the studio ground, drop loose fragments and shadow strips, soften the edge) ----
function removeBackground(px, w, h, tol) {
  tol = tol || { step: 9, dist: 70 };
  var d = px;
  function at(x, y) { return (y * w + x) * 4; }
  var cs = [[2, 2], [w - 3, 2], [2, h - 3], [w - 3, h - 3]];
  var transparent = 0, bg = [0, 0, 0], i, p;
  for (i = 0; i < 4; i++) { p = at(cs[i][0], cs[i][1]); if (d[p + 3] < 8) transparent++; bg[0] += d[p] / 4; bg[1] += d[p + 1] / 4; bg[2] += d[p + 2] / 4; }
  if (transparent === 4) return { removed: true, bg: null, already: true };
  function L(q) { return 0.2126 * d[q] + 0.7152 * d[q + 1] + 0.0722 * d[q + 2]; }
  if (0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2] < 150) return { removed: false, bg: bg, reason: 'dark or coloured studio ground' };
  function dist(q) { return Math.hypot(d[q] - bg[0], d[q + 1] - bg[1], d[q + 2] - bg[2]); }
  function chroma(q) { return Math.max(d[q], d[q + 1], d[q + 2]) - Math.min(d[q], d[q + 1], d[q + 2]); }
  function okPx(q) { return chroma(q) < 44 && L(q) > 130; }
  var seen = new Uint8Array(w * h), queue = new Int32Array(w * h), qh = 0, qt = 0;
  function seed(x, y) { var n = y * w + x, q = n * 4; if (!seen[n] && okPx(q) && dist(q) < tol.dist) { seen[n] = 1; queue[qt++] = n; } }
  for (var x = 0; x < w; x++) { seed(x, 0); seed(x, h - 1); }
  for (var y = 0; y < h; y++) { seed(0, y); seed(w - 1, y); }
  function step(k, nx, ny) {
    if (nx < 0 || ny < 0 || nx >= w || ny >= h) return;
    var n = ny * w + nx; if (seen[n]) return;
    var q = n * 4, j = k * 4;
    if (okPx(q) && dist(q) < tol.dist + 25 && Math.hypot(d[q] - d[j], d[q + 1] - d[j + 1], d[q + 2] - d[j + 2]) < tol.step) { seen[n] = 1; queue[qt++] = n; }
  }
  while (qh < qt) { var k = queue[qh++], kx = k % w, ky = (k - kx) / w; step(k, kx - 1, ky); step(k, kx + 1, ky); step(k, kx, ky - 1); step(k, kx, ky + 1); }
  var cleared = 0;
  for (var n = 0; n < seen.length; n++) if (seen[n]) { d[n * 4 + 3] = 0; cleared++; }
  return { removed: cleared / (w * h) >= 0.12, bg: bg, clearedFrac: cleared / (w * h) };
}
function maskOf(px, w, h) { var m = new Uint8Array(w * h); for (var i = 0; i < m.length; i++) m[i] = px[i * 4 + 3] > 16 ? 1 : 0; return m; }
// number of set pixels in the (2r+1)^2 window around every pixel, via a summed-area table
function windowCounts(m, w, h, r) {
  var W = w + 1, S = new Int32Array(W * (h + 1)), x, y;
  for (y = 0; y < h; y++) { var row = 0; for (x = 0; x < w; x++) { row += m[y * w + x]; S[(y + 1) * W + x + 1] = S[y * W + x + 1] + row; } }
  var out = new Int32Array(w * h);
  for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
    var x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), x1 = Math.min(w, x + r + 1), y1 = Math.min(h, y + r + 1);
    out[y * w + x] = S[y1 * W + x1] - S[y0 * W + x1] - S[y1 * W + x0] + S[y0 * W + x0];
  }
  return out;
}
// drop connected pieces smaller than minFrac of the largest piece (detached shadow smudges, specks), and any
// loose piece that is just studio-ground colour
function keepMainComponents(px, w, h, minFrac, bg) {
  var m = maskOf(px, w, h), label = new Int32Array(w * h), sizes = [0], sums = [[0, 0, 0]], next = 1, stack = new Int32Array(w * h);
  for (var s = 0; s < m.length; s++) {
    if (!m[s] || label[s]) continue;
    var sp = 0, size = 0, sr = 0, sg = 0, sb = 0; stack[sp++] = s; label[s] = next;
    while (sp) {
      var n = stack[--sp], x = n % w, y = (n - x) / w; size++; sr += px[n * 4]; sg += px[n * 4 + 1]; sb += px[n * 4 + 2];
      if (x > 0 && m[n - 1] && !label[n - 1]) { label[n - 1] = next; stack[sp++] = n - 1; }
      if (x < w - 1 && m[n + 1] && !label[n + 1]) { label[n + 1] = next; stack[sp++] = n + 1; }
      if (y > 0 && m[n - w] && !label[n - w]) { label[n - w] = next; stack[sp++] = n - w; }
      if (y < h - 1 && m[n + w] && !label[n + w]) { label[n + w] = next; stack[sp++] = n + w; }
    }
    sizes[next] = size; sums[next] = [sr / size, sg / size, sb / size]; next++;
  }
  var big = 0, bigId = 0; for (var i = 1; i < sizes.length; i++) if (sizes[i] > big) { big = sizes[i]; bigId = i; }
  var dropped = 0;
  for (var q = 0; q < label.length; q++) {
    var id = label[q]; if (!id) continue;
    var groundish = bg && id !== bigId && Math.hypot(sums[id][0] - bg[0], sums[id][1] - bg[1], sums[id][2] - bg[2]) < 55;
    if (sizes[id] < big * minFrac || groundish) { px[q * 4 + 3] = 0; dropped++; }
  }
  return { components: sizes.length - 1, dropped: dropped };
}
// remove thin grey strips left by studio shadows: opening (erode then dilate) applied only to shadow-coloured pixels
function trimShadowStrips(px, w, h, r, bg) {
  var m = maskOf(px, w, h), er = windowCounts(m, w, h, r), full = (2 * r + 1) * (2 * r + 1);
  var e = new Uint8Array(w * h); for (var i = 0; i < e.length; i++) e[i] = er[i] === full ? 1 : 0;
  var dc = windowCounts(e, w, h, r), removed = 0;
  for (var n = 0; n < m.length; n++) {
    if (!m[n] || dc[n] > 0) continue;
    var q = n * 4, mx = Math.max(px[q], px[q + 1], px[q + 2]), mn = Math.min(px[q], px[q + 1], px[q + 2]);
    var lum = 0.2126 * px[q] + 0.7152 * px[q + 1] + 0.0722 * px[q + 2];
    var near = bg && Math.hypot(px[q] - bg[0], px[q + 1] - bg[1], px[q + 2] - bg[2]) < 70;
    if ((mx - mn < 30 && lum > 105 && lum < 245) || near) { px[q + 3] = 0; removed++; }
  }
  return { removed: removed };
}
// pixels on the cut edge that still look like studio ground become transparent, then the edge alpha is softened 1px
function defringe(px, w, h, bg) {
  var m = maskOf(px, w, h), n, x, y, edge = [];
  for (y = 1; y < h - 1; y++) for (x = 1; x < w - 1; x++) {
    n = y * w + x; if (!m[n]) continue;
    if (!m[n - 1] || !m[n + 1] || !m[n - w] || !m[n + w]) edge.push(n);
  }
  var cut = 0;
  if (bg) for (var i = 0; i < edge.length; i++) {
    var q = edge[i] * 4;
    if (Math.hypot(px[q] - bg[0], px[q + 1] - bg[1], px[q + 2] - bg[2]) < 48) { px[q + 3] = 0; cut++; }
  }
  var m2 = maskOf(px, w, h);
  for (y = 1; y < h - 1; y++) for (x = 1; x < w - 1; x++) {
    n = y * w + x; if (!m2[n]) continue;
    if (!m2[n - 1] || !m2[n + 1] || !m2[n - w] || !m2[n + w]) px[n * 4 + 3] = 170;
  }
  return { cut: cut };
}
function opaqueBox(px, w, h) {
  var x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x0: x0, y0: y0, x1: x1, y1: y1 };
}
// mean colour of the body, and of the outer band (opaque pixels within 5px of transparent): what meets the background
function swatches(px, w, h) {
  var m = maskOf(px, w, h), band = windowCounts(m, w, h, 5), full = 121;
  var sm = [0, 0, 0], nm = 0, se = [0, 0, 0], ne = 0;
  for (var n = 0; n < m.length; n++) {
    if (!m[n] || px[n * 4 + 3] < 200) continue;
    var q = n * 4;
    sm[0] += px[q]; sm[1] += px[q + 1]; sm[2] += px[q + 2]; nm++;
    if (band[n] < full) { se[0] += px[q]; se[1] += px[q + 1]; se[2] += px[q + 2]; ne++; }
  }
  if (!nm) return null;
  var mean = [sm[0] / nm, sm[1] / nm, sm[2] / nm], edge = ne ? [se[0] / ne, se[1] / ne, se[2] / ne] : mean;
  return { mean: mean.map(Math.round), edge: edge.map(Math.round), pixels: nm };
}
// The soft floor shadow under a product is ground-coloured but darker (same hue, lower brightness). Flood it from the
// outside edge of the cutout inwards, through shadow-coloured pixels only, so the product body is never touched.
function floodShadows(px, w, h, bg) {
  if (!bg) return { removed: 0 };
  var bl = Math.hypot(bg[0], bg[1], bg[2]) || 1, n3 = [bg[0] / bl, bg[1] / bl, bg[2] / bl];
  function shadowish(q) {
    var l = Math.hypot(px[q], px[q + 1], px[q + 2]) || 1, k = l / bl;
    if (k > 0.985 || k < 0.5) return false;
    var dx = px[q] / l - n3[0], dy = px[q + 1] / l - n3[1], dz = px[q + 2] / l - n3[2];
    return Math.sqrt(dx * dx + dy * dy + dz * dz) < 0.035;
  }
  var seen = new Uint8Array(w * h), stack = new Int32Array(w * h), sp = 0, removed = 0;
  function opaque(n) { return px[n * 4 + 3] > 16; }
  function touchOut(n, x, y) { return x === 0 || y === 0 || x === w - 1 || y === h - 1 || !opaque(n - 1) || !opaque(n + 1) || !opaque(n - w) || !opaque(n + w); }
  for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
    var n = y * w + x;
    if (opaque(n) && shadowish(n * 4) && touchOut(n, x, y)) { seen[n] = 1; stack[sp++] = n; }
  }
  while (sp) {
    var m = stack[--sp], mx = m % w, my = (m - mx) / w;
    px[m * 4 + 3] = 0; removed++;
    var nb = [mx > 0 ? m - 1 : -1, mx < w - 1 ? m + 1 : -1, my > 0 ? m - w : -1, my < h - 1 ? m + w : -1];
    for (var i = 0; i < 4; i++) { var o = nb[i]; if (o >= 0 && !seen[o] && opaque(o) && shadowish(o * 4)) { seen[o] = 1; stack[sp++] = o; } }
  }
  return { removed: removed };
}
// share of rows whose opaque pixels form a single run: a product silhouette is one piece, a fragment or a hand is not
function singleRunShare(px, w, h, box) {
  var ok = 0, rows = 0;
  for (var y = box.y0; y <= box.y1; y++) {
    var runs = 0, inRun = false;
    for (var x = box.x0; x <= box.x1; x++) { var o = px[(y * w + x) * 4 + 3] > 16; if (o && !inRun) runs++; inRun = o; }
    rows++; if (runs <= 1) ok++;
  }
  return rows ? ok / rows : 0;
}
// Full cleanup. Tries progressively stricter ground tolerances, because a white product on a cream studio ground
// floods away at the loose setting. Returns { ok, reason, box, sw, aspect, log }. px is modified in place.
function cleanCutout(px, w, h) {
  // Dec 17 2026 (Rise Bar pop-up corners): a pale / white product (rgb ~210-230) is "shadow-coloured" too. At the loose
  // tolerances the ground flood leaks into its pale sides through a soft edge ramp, and at the strict tolerance the shadow flood
  // walks in from its edges and eats the body (fill 0.43, "mostly holes"). So every tolerance runs, and when the shadow flood
  // leaves the cut-out mostly holes or in pieces, that tolerance runs again WITHOUT the shadow flood (the pale body stays; a
  // leftover soft shadow is only cosmetic). Among the acceptable cut-outs, the one that keeps the most product pixels wins, so a
  // loose result that leaked into the pale sides loses to the strict result that kept the whole product.
  var orig = new Uint8ClampedArray(px), ladder = [{ step: 9, dist: 70 }, { step: 5, dist: 48 }, { step: 3, dist: 34 }], last = null;
  var best = null, bestPx = null, holey = [false, false, false];
  for (var t = 0; t < ladder.length * 2; t++) {
    var li = t % ladder.length, noFlood = t >= ladder.length;
    px.set(orig);
    var log = ['tolerance ' + ladder[li].step + '/' + ladder[li].dist + (noFlood ? ' no-shadow-flood' : '')], bgr = removeBackground(px, w, h, ladder[li]);
    if (!bgr.removed) { last = { ok: false, reason: bgr.reason || 'studio ground could not be removed', log: log }; if (bgr.reason && !noFlood) t = ladder.length - 1; continue; }
    if (noFlood && !holey[li]) continue;
    var fs = noFlood ? { removed: 0 } : floodShadows(px, w, h, bgr.bg); log.push('shadow flooded ' + fs.removed);
    var kc = keepMainComponents(px, w, h, 0.12, bgr.bg); log.push('fragments dropped ' + kc.dropped);
    var ts = trimShadowStrips(px, w, h, 2, bgr.bg); log.push('shadow strips trimmed ' + ts.removed);
    kc = keepMainComponents(px, w, h, 0.12, bgr.bg);
    var df = defringe(px, w, h, bgr.bg); log.push('edge fringe cut ' + df.cut);
    var box = opaqueBox(px, w, h);
    if (!box) { last = { ok: false, reason: 'nothing left after cleanup', log: log }; continue; }
    var bw = box.x1 - box.x0 + 1, bh = box.y1 - box.y0 + 1;
    if (bw * bh > w * h * 0.9 && !bgr.already) { last = { ok: false, reason: 'product fills the whole frame, no clean silhouette', log: log }; continue; }
    var sw = swatches(px, w, h);
    if (!sw || sw.pixels < w * h * 0.02) { last = { ok: false, reason: 'too little product left', log: log }; continue; }
    // a product with a big hole where the ground leaked into it is not usable
    var fill = sw.pixels / (bw * bh);
    if (fill < 0.65) { last = { ok: false, reason: 'cutout is mostly holes (fill ' + fill.toFixed(2) + ')', log: log }; if (!noFlood) holey[li] = true; continue; }
    var runs = singleRunShare(px, w, h, box);
    if (runs < 0.88) { last = { ok: false, reason: 'silhouette is in pieces (' + Math.round(runs * 100) + '% single-run rows)', log: log }; if (!noFlood) holey[li] = true; continue; }
    // a retry without the shadow flood keeps whatever the ground flood left: if that reaches the image border it is leftover
    // backdrop (a flat-lay / scene), not an isolated studio product, so it is not accepted
    if (noFlood && (box.x0 === 0 || box.y0 === 0 || box.x1 === w - 1 || box.y1 === h - 1)) { last = { ok: false, reason: 'without shadow removal the cut-out runs to the image border (backdrop left)', log: log }; continue; }
    if (!best || sw.pixels > best.sw.pixels) { best = { ok: true, box: box, sw: sw, aspect: bw / bh, fill: fill, log: log }; bestPx = new Uint8ClampedArray(px); }
  }
  if (best) { px.set(bestPx); return best; }
  return last || { ok: false, reason: 'no cutout', log: [] };
}

// One violation fix at a time: shrink the offending corner, then nudge it further into its corner, then hide it.
function nextFit(state, violation) {
  var C = POPUP_CFG;
  if (state.scale > C.minScale + 0.001) return { scale: Math.max(C.minScale, +(state.scale * C.scaleStep).toFixed(3)), nudge: state.nudge, hide: false, how: 'shrink' };
  if (state.nudge < 3) return { scale: state.scale, nudge: state.nudge + 1, hide: false, how: 'nudge' };
  // t61 (the owner t417u): both corners always show a product: push it further off the card edge instead of hiding it
  if (C.neverHide && state.nudge < 8) return { scale: state.scale, nudge: state.nudge + 1, hide: false, how: 'nudge' };
  // v264: a corner is never hidden, so when nudging off the edge is used up it keeps shrinking (down to 0.3) rather than touching copy
  if (C.neverHide && state.scale > 0.301) return { scale: Math.max(0.3, +(state.scale * C.scaleStep).toFixed(3)), nudge: state.nudge, hide: false, how: 'shrink' };
  if (C.neverHide) return { scale: state.scale, nudge: state.nudge, hide: false, how: 'keep' };
  return { scale: state.scale, nudge: state.nudge, hide: true, how: 'hide' };
}
`;
