// t386u: logo pixel tool. ONE self-contained function (no outer references) so the same source runs in Node tests and is
// serialised into the Browser Rendering page (Function.prototype.toString) for the real decode / canvas work.
//
// logoTool(data, w, h, opts) -> { meta, out }
//   data  RGBA bytes (Uint8ClampedArray / Uint8Array / Array), w x h
//   meta.kind:
//     'alpha'    the logo already has a transparent background: keep as is
//     'keyable'  opaque image on a flat light / dark / grey ground (a JPG wordmark on white): the ground becomes transparent
//     'lockup'   opaque image on a flat SATURATED ground, or a filled badge that stays > 50% solid once the ground is removed
//                (a brand's real lockup): keep as is, it IS the logo
//     'complex'  ground is not flat (photo-like): keep as is, cannot be keyed safely
//   meta.bg [r,g,b], meta.uniform (0..1 border agreement), meta.ink [r,g,b] (mean colour of the mark), meta.inkLum,
//   meta.coverage (share of pixels that are mark), meta.hasAlpha
//   out   RGBA bytes with the ground removed (colour-to-alpha) when opts.key and kind === 'keyable', else null
export function logoTool(data, w, h, opts) {
  opts = opts || {};
  var lum = function (r, g, b) {
    var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  var sat = function (r, g, b) { var mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx === 0 ? 0 : (mx - mn) / mx; };
  var N = w * h, i, a;
  // transparency
  var clear = 0;
  for (i = 0; i < N; i++) if (data[i * 4 + 3] < 235) clear++;
  var hasAlpha = clear / N > 0.04;
  // t438u: dominant colour share (4-bit buckets over opaque pixels) + opaque share, so a solid block (Bite's black square) is rejected
  var buckets = {}, opN = 0, topN = 0;
  for (i = 0; i < N; i++) {
    if (data[i * 4 + 3] < 128) continue; opN++;
    var bk = ((data[i * 4] >> 4) << 8) | ((data[i * 4 + 1] >> 4) << 4) | (data[i * 4 + 2] >> 4);
    buckets[bk] = (buckets[bk] || 0) + 1; if (buckets[bk] > topN) topN = buckets[bk];
  }
  var dominant = opN ? +(topN / opN).toFixed(3) : 0, opaque = +(opN / Math.max(1, N)).toFixed(3);
  // border pixels (1px frame, widened to 2px on larger images)
  var bw = Math.max(1, Math.min(3, Math.round(Math.min(w, h) / 40)));
  var border = [], bAlpha = 0;
  for (var y = 0; y < h; y++) {
    for (var x = 0; x < w; x++) {
      if (x >= bw && x < w - bw && y >= bw && y < h - bw) { x = w - bw - 1; continue; }
      var q = (y * w + x) * 4;
      if (data[q + 3] < 40) bAlpha++;
      border.push(q);
    }
  }
  var meta = { kind: 'complex', bg: [255, 255, 255], uniform: 0, ink: [0, 0, 0], inkLum: 0, coverage: 0, hasAlpha: hasAlpha, w: w, h: h, dominant: dominant, opaque: opaque };
  if (!border.length) return { meta: meta, out: null };
  if (bAlpha / border.length > 0.85 || (hasAlpha && bAlpha / border.length > 0.5)) {
    // transparent ground: measure the ink only
    var sr = 0, sg = 0, sb = 0, sn = 0;
    for (i = 0; i < N; i++) { a = data[i * 4 + 3]; if (a < 128) continue; sr += data[i * 4]; sg += data[i * 4 + 1]; sb += data[i * 4 + 2]; sn++; }
    meta.kind = 'alpha'; meta.uniform = 1;
    if (sn) { meta.ink = [Math.round(sr / sn), Math.round(sg / sn), Math.round(sb / sn)]; meta.inkLum = lum(meta.ink[0], meta.ink[1], meta.ink[2]); meta.coverage = sn / N; }
    return { meta: meta, out: null };
  }
  // ground colour = per-channel median of the opaque border pixels
  var med = function (c) { var arr = []; for (var j = 0; j < border.length; j++) { var q2 = border[j]; if (data[q2 + 3] >= 40) arr.push(data[q2 + c]); } arr.sort(function (p, r) { return p - r; }); return arr.length ? arr[arr.length >> 1] : 255; };
  var bg = [med(0), med(1), med(2)];
  var near = 0;
  for (var k = 0; k < border.length; k++) {
    var q3 = border[k];
    if (data[q3 + 3] < 40) { near++; continue; }
    if (Math.abs(data[q3] - bg[0]) + Math.abs(data[q3 + 1] - bg[1]) + Math.abs(data[q3 + 2] - bg[2]) <= 42) near++;
  }
  meta.bg = bg; meta.uniform = +(near / border.length).toFixed(3);
  // mark pixels = clearly different from the ground
  var mr = 0, mg = 0, mb = 0, mn2 = 0, wsum = 0;
  for (i = 0; i < N; i++) {
    a = data[i * 4 + 3]; if (a < 40) continue;
    var d = Math.abs(data[i * 4] - bg[0]) + Math.abs(data[i * 4 + 1] - bg[1]) + Math.abs(data[i * 4 + 2] - bg[2]);
    if (d > 90) { mr += data[i * 4] * d; mg += data[i * 4 + 1] * d; mb += data[i * 4 + 2] * d; wsum += d; mn2++; }
  }
  if (wsum) { meta.ink = [Math.round(mr / wsum), Math.round(mg / wsum), Math.round(mb / wsum)]; meta.inkLum = lum(meta.ink[0], meta.ink[1], meta.ink[2]); meta.coverage = +(mn2 / N).toFixed(3); }
  if (near / border.length < 0.9) return { meta: meta, out: null };           // not a flat ground
  var bgLum = lum(bg[0], bg[1], bg[2]), bgSat = sat(bg[0], bg[1], bg[2]);
  var neutral = bgSat < 0.18 || bgLum > 0.82 || bgLum < 0.04;
  if (!neutral) { meta.kind = 'lockup'; return { meta: meta, out: null }; }
  if (!wsum || meta.coverage < 0.004) { meta.kind = 'complex'; return { meta: meta, out: null }; }   // nothing recognisable on the ground
  meta.kind = 'keyable';
  if (!opts.key) return { meta: meta, out: null };
  // Ground removal. A single-colour mark (the usual wordmark): every pixel on the line between the ground and the ink colour gets
  // alpha = how far along that line it is (1 = solid ink), colour = the ink, so strokes are solid, not a translucent grey.
  // Pixels off that line (a second colour in the logo, a symbol) use colour-to-alpha against the ground (the GIMP method): alpha =
  // distance from the ground, colour = the un-mixed colour, so a coloured symbol keeps its colour. A small dead-zone removes JPEG
  // noise around the ground.
  var out = new Uint8ClampedArray(N * 4);
  var iv = [meta.ink[0] - bg[0], meta.ink[1] - bg[1], meta.ink[2] - bg[2]], ii = iv[0] * iv[0] + iv[1] * iv[1] + iv[2] * iv[2];
  for (i = 0; i < N; i++) {
    var o = i * 4, al = 0, ch, c2, p;
    if (data[o + 3] < 40) { out[o + 3] = 0; continue; }
    var v0 = data[o] - bg[0], v1 = data[o + 1] - bg[1], v2 = data[o + 2] - bg[2];
    var t = ii > 0 ? (v0 * iv[0] + v1 * iv[1] + v2 * iv[2]) / ii : 0;
    var r0 = v0 - t * iv[0], r1 = v1 - t * iv[1], r2 = v2 - t * iv[2];
    if (Math.sqrt(r0 * r0 + r1 * r1 + r2 * r2) <= 30) {
      al = t > 1 ? 1 : t < 0 ? 0 : t;
      al = al <= 0.07 ? 0 : Math.min(1, (al - 0.07) / 0.86);
      if (al <= 0) { out[o] = out[o + 1] = out[o + 2] = 0; out[o + 3] = 0; continue; }
      out[o] = meta.ink[0]; out[o + 1] = meta.ink[1]; out[o + 2] = meta.ink[2]; out[o + 3] = Math.round(al * 255);
      continue;
    }
    for (ch = 0; ch < 3; ch++) {
      p = data[o + ch];
      c2 = p >= bg[ch] ? (bg[ch] >= 255 ? 0 : (p - bg[ch]) / (255 - bg[ch])) : (bg[ch] <= 0 ? 0 : (bg[ch] - p) / bg[ch]);
      if (c2 > al) al = c2;
    }
    al = al <= 0.07 ? 0 : Math.min(1, (al - 0.07) / 0.93);
    if (al <= 0) { out[o] = out[o + 1] = out[o + 2] = 0; out[o + 3] = 0; continue; }
    for (ch = 0; ch < 3; ch++) { var v = bg[ch] + (data[o + ch] - bg[ch]) / al; out[o + ch] = v < 0 ? 0 : v > 255 ? 255 : v; }
    out[o + 3] = Math.round(al * 255);
  }
  // a mark that fills most of the frame once the ground is gone is a filled badge (a black square with white text on a white
  // border), not a wordmark: keep it as the brand's own lockup instead of turning it into a recolourable block
  var solidN = 0;
  for (i = 0; i < N; i++) if (out[i * 4 + 3] >= 235) solidN++;
  meta.solidShare = +(solidN / N).toFixed(3);
  if (solidN / N > 0.5) { meta.kind = 'lockup'; return { meta: meta, out: null }; }
  return { meta: meta, out: out };
}

// Contrast ratio of an [r,g,b] ink on an [r,g,b] ground (WCAG).
export function contrastRgb(a, b) {
  var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  var l = function (c) { return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  var x = l(a), y = l(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
