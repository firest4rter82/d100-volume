// Welcome #1 runtime checks, kept as SOURCE TEXT so the same code runs in the rendered page (Browser Rendering) and in node tests.
// It relies on the pop-up library (rgbToLab, contrastScore, rectsOverlap) being concatenated in front of it.
// Plain ES2019, no closures over outside names.
export const W1_LIB_SRC = String.raw`
var W1_CFG = { gap: 12, tol: 1.5, minFont: 12, maxW: 600, lowContrast: 14, aspectTol: 0.04 };

// Shop buttons in the same card row must share the same top edge (names are clamped, so a long name cannot push one down).
// btns: [{ row, top, bottom }]. Returns { ok, rows: { row: spread }, violations }.
function w1ButtonAlignment(btns, tol) {
  tol = tol == null ? W1_CFG.tol : tol;
  var rows = {}, bad = [];
  for (var i = 0; i < btns.length; i++) { var b = btns[i]; (rows[b.row] = rows[b.row] || []).push(b); }
  var spreads = {};
  Object.keys(rows).forEach(function (k) {
    var tops = rows[k].map(function (b) { return b.top; }), bots = rows[k].map(function (b) { return b.bottom; });
    var s = Math.max(Math.max.apply(null, tops) - Math.min.apply(null, tops), Math.max.apply(null, bots) - Math.min.apply(null, bots));
    spreads[k] = +s.toFixed(2);
    if (s > tol) bad.push({ row: k, spread: +s.toFixed(2), detail: 'row ' + k + ': Shop buttons are ' + s.toFixed(1) + 'px out of line' });
  });
  return { ok: bad.length === 0, rows: spreads, violations: bad };
}

// Every product image sits inside its frame and is never stretched. items: [{ name, mode, frame:{x,y,w,h}, img:{x,y,w,h}, natural:{w,h}|null }]
// mode 'cover' fills the frame (cropped, never stretched); 'contain' sits inside it at its own aspect ratio.
function w1FrameFit(items, tol) {
  tol = tol == null ? W1_CFG.tol : tol;
  var bad = [];
  items.forEach(function (it) {
    var f = it.frame, g = it.img;
    if (g.x < f.x - tol || g.y < f.y - tol || g.x + g.w > f.x + f.w + tol || g.y + g.h > f.y + f.h + tol) bad.push({ name: it.name, detail: it.name + ': image spills outside its frame' });
    else if (it.mode === 'contain' && it.natural && it.natural.w > 0 && it.natural.h > 0) {
      var a = it.natural.w / it.natural.h, b = g.w / g.h;
      if (Math.abs(a - b) / a > W1_CFG.aspectTol) bad.push({ name: it.name, detail: it.name + ': image is stretched (' + b.toFixed(2) + ' vs natural ' + a.toFixed(2) + ')' });
    }
  });
  return { ok: bad.length === 0, violations: bad };
}

// Hero copy (logo, headline, sub, code, button, seal) never touches a hero product. copy / prods: [{ name, rect }]
function w1CopyVsProducts(copy, prods, gap) {
  gap = gap == null ? W1_CFG.gap : gap;
  var bad = [];
  prods.forEach(function (p) { copy.forEach(function (c) { if (rectsOverlap(p.rect, c.rect, gap)) bad.push({ product: p.name, copy: c.name, detail: p.name + ' is within ' + gap + 'px of ' + c.name }); }); });
  return { ok: bad.length === 0, violations: bad };
}

// No two text blocks (headings, paragraphs, labels, buttons, prices) overlap by more than 1px. items: [{ name, rect }]
function w1NoTextOverlap(items) {
  var bad = [];
  for (var i = 0; i < items.length; i++) for (var j = i + 1; j < items.length; j++) {
    if (rectsOverlap(items[i].rect, items[j].rect, -1)) bad.push({ a: items[i].name, b: items[j].name, detail: items[i].name + ' overlaps ' + items[j].name });
  }
  return { ok: bad.length === 0, violations: bad.slice(0, 6) };
}

// Pick the tile backdrop that makes a cut-out read best. cands: [{ name, hex }] (brand colours only); sw = { mean, edge }.
function w1BackdropFor(sw, cands) {
  var best = null;
  cands.forEach(function (c) {
    var rgb = [parseInt(c.hex.slice(1, 3), 16), parseInt(c.hex.slice(3, 5), 16), parseInt(c.hex.slice(5, 7), 16)];
    var s = contrastScore(sw, rgb);
    if (!best || s.score > best.score) best = { name: c.name, hex: c.hex, score: s.score, dEe: s.dEe };
  });
  return best;
}

// v83 cut-out quality: a background remover that bites into a pale product (a cream stick on a white ground) leaves a shredded, jagged edge or
// holes inside the silhouette. Reject those so the slot shows the clean packshot instead. px = RGBA after cleanCutout, box = opaque box.
// -> { ok, jag, holes, reason }   jag: share of rows whose left or right edge jumps more than ~3% of the width; holes: transparent share inside rows
var CUT_Q = { maxJag: 0.12, maxHoles: 0.05 };
function cutQuality(px, w, h, box) {
  var bw = box.x1 - box.x0 + 1, step = Math.max(2, Math.round(bw * 0.03)), rows = 0, jumps = 0, inside = 0, holes = 0, pl = -1, pr = -1;
  var y0 = box.y0 + Math.round((box.y1 - box.y0) * 0.04), y1 = box.y1 - Math.round((box.y1 - box.y0) * 0.04);
  for (var y = y0; y <= y1; y++) {
    var l = -1, r = -1;
    for (var x = box.x0; x <= box.x1; x++) if (px[(y * w + x) * 4 + 3] > 128) { if (l < 0) l = x; r = x; }
    if (l < 0) continue;
    rows++;
    if (pl >= 0 && (Math.abs(l - pl) > step || Math.abs(r - pr) > step)) jumps++;
    for (var x2 = l; x2 <= r; x2++) { inside++; if (px[(y * w + x2) * 4 + 3] <= 128) holes++; }
    pl = l; pr = r;
  }
  if (!rows) return { ok: false, jag: 1, holes: 1, reason: 'empty cut-out' };
  var jag = jumps / rows, hl = inside ? holes / inside : 0;
  var ok = jag <= CUT_Q.maxJag && hl <= CUT_Q.maxHoles;
  return { ok: ok, jag: +jag.toFixed(3), holes: +hl.toFixed(3), reason: ok ? '' : (jag > CUT_Q.maxJag ? 'jagged / shredded edge (' + Math.round(jag * 100) + '% of rows jump)' : 'holes inside the product (' + Math.round(hl * 100) + '%)') };
}
// the colour of a packshot's own ground (average of the four corners), so an uncut photo sits on a matching tile with no visible box
function groundOf(im) {
  try { var c = document.createElement('canvas'); c.width = 24; c.height = 24; var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 24, 24); var d = x.getImageData(0, 0, 24, 24).data, s = [0, 0, 0], n = 0;
    [[0, 0], [23, 0], [0, 23], [23, 23], [1, 1], [22, 1], [1, 22], [22, 22]].forEach(function (p) { var i = (p[1] * 24 + p[0]) * 4; s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++; });
    return 'rgb(' + Math.round(s[0] / n) + ',' + Math.round(s[1] / n) + ',' + Math.round(s[2] / n) + ')'; } catch (e) { return ''; }
}
`;
