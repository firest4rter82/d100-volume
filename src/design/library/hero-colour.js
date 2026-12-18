// t396u: colour tools for hero extensions. ONE self-contained function (no outer references) so the same source runs in Node tests
// and is serialised into the Browser Rendering page (Function.prototype.toString), like logo-tool.js.
//   skyLike(rgb)       a blue, reasonably saturated, mid-to-light colour: the top of a photo that shows sky
//   deepenSky(rgb)     the colour a real sky has higher up: slightly deeper and clearer blue (never grey or brown)
//   check({top, edge, joinDiff, columnJump})  -> [reasons]  colour-plausibility of an extended hero band:
//        sky stays sky-blue (hue within 25 deg, saturation kept, lightness close), a coloured photo never gets a grey band,
//        no visible seam at the join, no vertical streaks.
export function heroColourTools() {
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var toHsl = function (c) {
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, h = 0, s = 0;
    if (d) { s = d / (1 - Math.abs(2 * l - 1)); if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h = (h * 60 + 360) % 360; }
    return [h, s, l];
  };
  var fromHsl = function (h, s, l) {
    var c = (1 - Math.abs(2 * l - 1)) * s, hp = ((h % 360) + 360) % 360 / 60, x = c * (1 - Math.abs(hp % 2 - 1)), r = 0, g = 0, b = 0;
    if (hp < 1) { r = c; g = x; } else if (hp < 2) { r = x; g = c; } else if (hp < 3) { g = c; b = x; } else if (hp < 4) { g = x; b = c; } else if (hp < 5) { r = x; b = c; } else { r = c; b = x; }
    var m = l - c / 2; return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
  };
  var hueDiff = function (a, b) { var d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
  var skyLike = function (c) { var q = toHsl(c); return q[0] >= 190 && q[0] <= 250 && q[1] >= 0.28 && q[2] >= 0.35 && q[2] <= 0.88; };
  var deepenSky = function (c) { var q = toHsl(c); return fromHsl(q[0] + (215 - q[0]) * 0.35, clamp(q[1] * 1.12 + 0.04, 0, 0.9), clamp(q[2] - 0.12, 0.38, q[2])); };
  var check = function (o) {
    var reasons = [], top = o.top, edge = o.edge;
    if (top && edge) {
      var t = toHsl(top), e = toHsl(edge);
      if (skyLike(edge)) {
        if (hueDiff(t[0], e[0]) > 25 || t[1] < e[1] * 0.6 || Math.abs(t[2] - e[2]) > 0.22) reasons.push('sky band is not sky blue (top ' + t.map(function (v, i) { return i ? v.toFixed(2) : Math.round(v); }).join('/') + ' vs photo ' + e.map(function (v, i) { return i ? v.toFixed(2) : Math.round(v); }).join('/') + ')');
      } else if (e[1] > 0.3 && t[1] < 0.12) reasons.push('grey band on a coloured photo');
      else if (Math.abs(top[0] - edge[0]) + Math.abs(top[1] - edge[1]) + Math.abs(top[2] - edge[2]) > 60) reasons.push('band colour drifts from the photo edge');
    }
    if (typeof o.joinDiff === 'number' && o.joinDiff > 40) reasons.push('visible seam at the join (' + o.joinDiff + ')');
    if (typeof o.columnJump === 'number' && o.columnJump > 12) reasons.push('vertical streaks in the band (' + o.columnJump + ')');
    return reasons;
  };
  return { clamp: clamp, toHsl: toHsl, fromHsl: fromHsl, hueDiff: hueDiff, skyLike: skyLike, deepenSky: deepenSky, check: check };
}
