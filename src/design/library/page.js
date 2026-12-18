// In-page runtime for library emails (runs in Browser Rendering after setContent):
// 1. hero band = the hero photo's top-edge colour (true blend), text colour = best readable palette ink/paper; a soft fade
//    from the band into the photo hides any seam.
// 2. widows: a heading/paragraph whose last line is one short word gets its last two words joined with a non-breaking space.
// 3. product tiles: the tile ground is sampled from the product photo's own corner, so packshots sit on their own studio ground.
import { COLLIDE_SRC } from './collide.js';
import { LOGO_FIT_SRC } from './logo-fit.js';
import { GUARD_SRC } from './image-guard.js';
import { cleanText, markupIn, repairSpacing } from '../../text-clean.js';
export const LIB_PAGE_SRC = String.raw`
${COLLIDE_SRC}
${LOGO_FIT_SRC}
${GUARD_SRC}
window.__libReady = (async function () {
  var cfg = JSON.parse(document.getElementById('lib-data').textContent || '{}');
  var qa = { blend: null, widows_fixed: [], tiles: [], logo: null, images: [] };
  try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch (e) { }
  // t57 v229 (the owner t458u): trust / social-proof bars stay centred on ONE line with every phrase whole. Measured on the real font:
  // while the centred row is wider than its band, the type steps down 1px (floor 11px); still too wide -> the last non-rating fact
  // is dropped whole (never a word sliced in half), then the row is re-centred.
  qa.trust_fit = [];
  try {
    Array.prototype.forEach.call(document.querySelectorAll('table[data-trust-row]'), function (tb) {
      var band = tb.parentElement; if (!band) return;
      var bs = getComputedStyle(band), room = band.clientWidth - (parseFloat(bs.paddingLeft) || 0) - (parseFloat(bs.paddingRight) || 0) - 4;
      var cells = function () { return Array.prototype.slice.call(tb.querySelectorAll('td[data-trust-fact]')); };
      var c0 = cells(); if (!c0.length) return;
      var fs = parseFloat(getComputedStyle(c0[0]).fontSize) || 14, before = fs, dropped = [];
      var wide = function () { return tb.getBoundingClientRect().width > room + 0.5; };
      var guard = 0;
      while (wide() && guard++ < 40) {
        if (fs > 11) { fs -= 1; cells().forEach(function (td) { td.style.fontSize = fs + 'px'; }); continue; }
        var cs = cells(); if (cs.length <= 1) break;
        var victim = null; for (var vi = cs.length - 1; vi >= 0; vi--) { if (!cs[vi].hasAttribute('data-trust-rating')) { victim = cs[vi]; break; } }
        if (!victim) victim = cs[cs.length - 1];
        dropped.push((victim.textContent || '').trim()); victim.parentNode.removeChild(victim);
        var rest = cells(); if (rest[0]) rest[0].style.borderLeft = 'none';
        fs = Math.min(before, fs + 3); rest.forEach(function (td) { td.style.fontSize = fs + 'px'; });
      }
      var br = band.getBoundingClientRect(), tr = tb.getBoundingClientRect();
      qa.trust_fit.push({ fs_before: before, fs: fs, dropped: dropped, fits: !wide(), centre_offset: Math.round(((tr.left + tr.right) / 2 - (br.left + br.right) / 2) * 10) / 10, text: cells().map(function (td) { return (td.textContent || '').trim(); }) });
    });
  } catch (e) { qa.trust_fit.push({ error: String(e && e.message || e).slice(0, 80) }); }
  // t386u markup_text gate: visible copy must never carry markup (a scraped Word / Docs fragment like a cut-off p tag with class Paragraph SCXW...,
  // &nbsp;, {{ }}, data-ccp-...). Every visible text node is checked, cleaned in place (same sanitiser as the scrape) and re-checked;
  // what is still markup-like afterwards is reported as remaining and fails the gate (the loop then scrubs the plan itself).
  var cleanTextFn = (${cleanText.toString()}), markupInFn = (${markupIn.toString()}), repairFn = (${repairSpacing.toString()});
  qa.spacing = { found: [], fixed: 0 };
  qa.markup = { found: [], fixed: 0, remaining: [] };
  try {
    var mw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), mnodes = [];
    for (var mn = mw.nextNode(); mn; mn = mw.nextNode()) mnodes.push(mn);
    mnodes.forEach(function (n) {
      var par = n.parentElement; if (!par || /^(SCRIPT|STYLE|NOSCRIPT|TITLE|TEMPLATE|HEAD)$/.test(par.tagName)) return;
      var t = n.textContent; if (!t || !t.trim()) return;
      var hit = markupInFn(t); if (!hit) return;
      qa.markup.found.push(t.replace(/\s+/g, ' ').trim().slice(0, 70));
      var c = cleanTextFn(t);
      n.textContent = c; qa.markup.fixed++;
      if (markupInFn(c)) qa.markup.remaining.push(c.slice(0, 70));
    });
  } catch (e) { qa.markup.error = String(e && e.message || e).slice(0, 80); }
  // t389u split_words gate: a single letter detached from a word, a space before punctuation, a double space or a missing space after a comma
  // is repaired in every visible text node and reported (the loop then repairs the plan source with the brand's own words as evidence).
  try {
    var sw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), snodes = [];
    for (var sn = sw.nextNode(); sn; sn = sw.nextNode()) snodes.push(sn);
    snodes.forEach(function (n) {
      var par = n.parentElement; if (!par || /^(SCRIPT|STYLE|NOSCRIPT|TITLE|TEMPLATE|HEAD)$/.test(par.tagName)) return;
      var t = n.textContent; if (!t || !t.trim()) return;
      var r = repairFn(t);
      if (r !== t) { qa.spacing.found.push(t.replace(/\s+/g, ' ').trim().slice(0, 70)); n.textContent = r; qa.spacing.fixed++; }
    });
  } catch (e) { qa.spacing.error = String(e && e.message || e).slice(0, 80); }
  // fetch the bytes first and hand the <img> a blob: URL, so canvas sampling works for cross-origin CDN photos (Shopify)
  async function load(src) {
    if (!src) return null;
    var url = src;
    try { var r = await fetch(src, { mode: 'cors' }); if (r.ok) { url = URL.createObjectURL(await r.blob()); } } catch (e) { }
    return new Promise(function (res) { var im = new Image(); im.crossOrigin = 'anonymous'; im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = url; });
  }
  // t64 (the owner t426u): full-canvas scene hero guard + white packshot blend check
  try {
    var scTd = document.querySelector('[data-hero="H-SCENE"]');
    if (scTd) {
      var SH = +scTd.getAttribute('data-scene-h') || 940, base = scTd.getAttribute('background') || '';
      var scan = function (im) {
        var W = 160, H = Math.max(20, Math.round(160 * im.naturalHeight / im.naturalWidth)), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        var cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0, W, H);
        var d = cx.getImageData(0, 0, W, H).data, r = window.__topBand(d, W, H); r.top = [d[0], d[1], d[2]];
        var a = [0, 0, 0]; for (var x = 0; x < W; x++) { for (var c3 = 0; c3 < 3; c3++) a[c3] += d[x * 4 + c3] + d[(W + x) * 4 + c3]; } r.top = a.map(function (v) { return Math.round(v / (2 * W)); });
        r.h = 600 * im.naturalHeight / im.naturalWidth; return r;
      };
      var im0 = await load(base), g0 = im0 && im0.naturalWidth ? scan(im0) : null, use = im0, g = g0, swapped = false;
      // v263: no runtime swap of a Muse scene for a scraped photo (data-scene-alt): heroes are Muse scenes only
      if (g) {
        var topC = hex(g.top), ih = Math.round(g.h), fp = Math.max(0, SH - ih), rg = g.top.join(',');
        var bandPx = (!swapped && g0.band) ? Math.round(g0.frac * ih) : 0, solidTo = fp + bandPx;
        var imgUrl = swapped ? scTd.getAttribute('background') : base;
        var scrim = scTd.getAttribute('data-scrim') || '';
        scTd.style.backgroundColor = topC;
        scTd.style.backgroundImage = (scrim ? scrim + ',' : '') + 'linear-gradient(180deg,' + topC + ' 0px,' + topC + ' ' + solidTo + 'px,rgba(' + rg + ',0) ' + (solidTo + 170) + 'px),url("' + imgUrl + '")';
        qa.scene = { band: !!g0.band, bandFrac: +(g0.frac || 0).toFixed(3), swapped: swapped, fill: topC };
        // t438u (the owner, Bite "TSA Tray Test" / "Switch That Stuck"): a white / light scene never gets the dark scrim (it turned the
        // white studio ground gray). It becomes a clean white stacked hero: Logo, Eyebrow, Headline, Sub, CTA, then the whole image below.
        var tl = lum(g.top[0], g.top[1], g.top[2]);
        if (false && tl > 0.6) { // t57 v249 (the owner t543u): a light scene is never stacked under a band; it stays a full-bleed hero
          var ink = scTd.getAttribute('data-ink') || '#111111';
          scTd.removeAttribute('background'); scTd.removeAttribute('height');
          scTd.style.height = 'auto'; scTd.style.backgroundImage = 'none'; scTd.style.backgroundColor = '#FFFFFF'; scTd.style.paddingBottom = '0px';
          [].forEach.call(scTd.querySelectorAll('.kicker,.h1,.body,.logo-word'), function (n) { n.style.color = ink; n.style.textShadow = 'none'; n.style.opacity = '1'; });
          var slg = scTd.querySelector('img.logo'); if (slg) { var lf = scTd.getAttribute('data-light-logo-filter') || ''; slg.style.filter = /brightness/.test(lf) ? lf.replace(/^filter:|;$/g, '') : 'none'; slg.setAttribute('data-logo-bg', '#FFFFFF'); }
          var dk = scTd.querySelector('.scene-dark-cta'), lt = scTd.querySelector('.scene-light-cta'); if (dk && lt) { dk.parentNode.removeChild(dk); lt.style.display = ''; }
          var sim = document.createElement('img'); sim.src = imgUrl; sim.className = 'fluid'; sim.alt = ''; sim.setAttribute('data-scene-light', '1');
          sim.style.cssText = 'display:block;width:100%;height:auto;margin:28px auto 0;';
          scTd.appendChild(sim); scTd.setAttribute('data-hero', 'H-SCENE-LIGHT'); scTd.setAttribute('data-scrim', '');
          qa.scene.light = true; qa.scene.lum = +tl.toFixed(3);
        } else { var lt2 = scTd.querySelector('.scene-light-cta'); if (lt2) lt2.parentNode.removeChild(lt2); }
      }
    }
    // v263 (the owner zero-blend rule): the framed / white-blend hero runtime (.hero-blend: sampled the pack shot's ground, zoomed the product
    // and feathered it into the hero band) is gone with heroFramed; no hero is ever blended.
    // t57 v225: hero review cards are all the same height
    try { var rvs = [].slice.call(document.querySelectorAll('.rv-row .rv-card')); if (rvs.length > 1) { rvs.forEach(function (c) { c.style.height = 'auto'; }); var mh = Math.max.apply(null, rvs.map(function (c) { return c.getBoundingClientRect().height; })); rvs.forEach(function (c) { c.style.height = Math.ceil(mh) + 'px'; }); qa.rv_equal = Math.ceil(mh); } } catch (erv) { }
  } catch (e) { qa.scene_error = String(e && e.message || e).slice(0, 80); }
  function lum(r, g, b) { var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow(v, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); }
  function hex(c) { return '#' + c.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  function rgbOf(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function cr(a, b) { var x = lum(a[0], a[1], a[2]), y = lum(b[0], b[1], b[2]); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  // t396u: the hero box shows only part of a photo that is taller than the box (object-fit: cover, bottom-anchored extensions). The band
  // colour and the seam gate must read the rows the reader actually sees at the top of the box, not the photo's natural top rows
  // (Angelino's: a grey strip above a sky that the page never showed -> muddy band over blue sky). Bottom-anchored heroes only.
  function heroWindow(im, el) {
    try {
      var bw = parseFloat(el.getAttribute('width')) || 600, bh = parseFloat(el.style.height) || 440, nw = im.naturalWidth, nh = im.naturalHeight;
      var sc = Math.max(bw / nw, bh / nh), sw = bw / sc, sh = bh / sc;
      if (sw >= nw - 1 && sh >= nh - 1) return null;
      var pos = String(el.style.objectPosition || 'center 70%').trim().split(/\s+/);
      var pc = function (v, d) { if (v === 'top' || v === 'left') return 0; if (v === 'bottom' || v === 'right') return 1; if (v === 'center') return 0.5; var m = String(v).match(/^([\d.]+)%$/); return m ? Math.min(1, +m[1] / 100) : d; };
      // only bottom-anchored heroes (extension / image-model canvases, built taller than the box on purpose) are read through the visible
      // window; an ordinary real photo keeps the natural-top sampling the ladder's seam scores were measured with
      var py = pc(pos[1] === undefined ? 'center' : pos[1], 0.5);
      if (py < 0.9) return null;
      return { sx: (nw - sw) * pc(pos[0], 0.5), sy: (nh - sh) * py, sw: sw, sh: sh };
    } catch (e) { return null; }
  }
  function strip(im, edge, win) {
    var w = 64, h = Math.max(8, Math.round(64 * (win ? win.sh / win.sw : im.naturalHeight / im.naturalWidth)));
    var c = document.createElement('canvas'); c.width = w; c.height = h; var x = c.getContext('2d', { willReadFrequently: true });
    if (win && edge === 'top') x.drawImage(im, win.sx, win.sy, win.sw, win.sh, 0, 0, w, h); else x.drawImage(im, 0, 0, w, h);
    var rows = Math.max(2, Math.round(h * 0.06)), y0 = edge === 'bottom' ? h - rows : 0;
    var px = x.getImageData(0, y0, w, rows).data, sum = [0, 0, 0], n = 0, es = [0, 0, 0], en = 0;
    for (var q = 0; q < px.length; q += 4) {
      if (px[q + 3] < 40) continue;
      sum[0] += px[q]; sum[1] += px[q + 1]; sum[2] += px[q + 2]; n++;
      var col = (q / 4) % w;
      if (col < w * 0.22 || col >= w * 0.78) { es[0] += px[q]; es[1] += px[q + 1]; es[2] += px[q + 2]; en++; }
    }
    if (!n) return null;
    var all = [sum[0] / n, sum[1] / n, sum[2] / n];
    // t371u: when the product reaches the photo's top edge (Curie Pit Kit: three spray caps in the top strip) the full-width average
    // is a muddy mix of ground and product. The band then takes the ground colour from the outer columns instead.
    if (edge === 'top' && en) {
      var eg = [es[0] / en, es[1] / en, es[2] / en];
      if (Math.abs(eg[0] - all[0]) + Math.abs(eg[1] - all[1]) + Math.abs(eg[2] - all[2]) > 36) { qa.edge_sampled = true; return eg; }
    }
    return all;
  }
  function corner(im) {
    var c = document.createElement('canvas'); c.width = 40; c.height = 40; var x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0, im.naturalWidth * 0.08, im.naturalHeight * 0.08, 0, 0, 40, 40);
    var px = x.getImageData(0, 0, 40, 40).data, sum = [0, 0, 0], n = 0;
    for (var q = 0; q < px.length; q += 4) { if (px[q + 3] < 40) continue; sum[0] += px[q]; sum[1] += px[q + 1]; sum[2] += px[q + 2]; n++; }
    return n ? [sum[0] / n, sum[1] / n, sum[2] / n] : null;
  }
  function borderStats(im) {
    var N = 120, c = document.createElement('canvas'); c.width = N; c.height = N; var x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0, N, N);
    var d = x.getImageData(0, 0, N, N).data;
    function px(ix, iy) { var q = (iy * N + ix) * 4; return [d[q], d[q + 1], d[q + 2], d[q + 3]]; }
    var ring = [];
    for (var i = 0; i < N; i++) { ring.push(px(i, 0), px(i, N - 1), px(0, i), px(N - 1, i)); }
    // t57 v252 fix: a transparent PNG front is a CLEAN ground (transparent border pixels used to count as 'off', so cut-out fronts read as scenes)
    var solid = ring.filter(function (p) { return p[3] >= 40; });
    var bg = solid.length ? [0, 1, 2].map(function (ch) { var a = solid.map(function (p) { return p[ch]; }).sort(function (a, b) { return a - b; }); return a[Math.floor(a.length / 2)]; }) : [255, 255, 255];
    var off = ring.filter(function (p) { return p[3] >= 40 && Math.abs(p[0] - bg[0]) + Math.abs(p[1] - bg[1]) + Math.abs(p[2] - bg[2]) > 60; }).length / ring.length;
    return { N: N, px: px, bg: bg, off: off };
  }
  function isStudio(im) { try { return borderStats(im).off <= 0.12; } catch (e) { return true; } }
  function frameProduct(im) {
    var st = borderStats(im), N = st.N, px = st.px, bg = st.bg;
    if (st.off > 0.12) return null; // not a plain studio ground (lifestyle scene): leave as is
    var minX = N, minY = N, maxX = -1, maxY = -1;
    for (var y = 0; y < N; y++) for (var xx = 0; xx < N; xx++) {
      var p = px(xx, y);
      if (p[3] < 40) continue;
      if (Math.abs(p[0] - bg[0]) + Math.abs(p[1] - bg[1]) + Math.abs(p[2] - bg[2]) > 60) { if (xx < minX) minX = xx; if (xx > maxX) maxX = xx; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    }
    if (maxX < 0) return null;
    var bw = (maxX - minX + 1) / N, bh = (maxY - minY + 1) / N;
    var cx = (minX + maxX + 1) / 2 / N, cy = (minY + maxY + 1) / 2 / N;
    var fill = Math.max(bw, bh);
    if (fill >= 0.86 && Math.abs(cx - 0.5) < 0.04 && Math.abs(cy - 0.5) < 0.04) return null;
    var z = Math.max(1, Math.min(1.6, 0.84 / fill));
    if (z < 1.05 && Math.abs(cx - 0.5) < 0.03 && Math.abs(cy - 0.5) < 0.03) return null;
    var posx = z > 1.001 ? (cx * z - 0.5) / (z - 1) * 100 : 50;
    var posy = z > 1.001 ? (cy * z - 0.5) / (z - 1) * 100 : 50;
    posx = Math.max(0, Math.min(100, posx)); posy = Math.max(0, Math.min(100, posy));
    return { size: (z * 100).toFixed(1) + '%', pos: posx.toFixed(1) + '% ' + posy.toFixed(1) + '%', note: 'zoom ' + z.toFixed(2) + ' centre ' + cx.toFixed(2) + ',' + cy.toFixed(2) };
  }
  // 1. hero blend
  var band = document.getElementById('band'), hero = document.getElementById('heroimg');
  if (band && hero) {
    var im = await load(hero.getAttribute('src'));
    if (im && im.naturalWidth) {
      try {
        var hwin = heroWindow(im, hero), s = hero.getAttribute('data-cutout') ? null : strip(im, 'top', hwin); // t397u: a cut-out hero keeps the brand band (nothing to sample)
        if (s) {
          // Hero band rule (general, t327u follow-up): the band may take the photo's top-edge colour only when that colour fits the
          // brand palette from the SITE (near the brand ground / dominant / ink, or a neutral). An off-palette photo edge (Hiya pale cyan)
          // gets the brand ground band with a clean straight edge into the photo instead (no fade, no pale off-palette band).
          var pal = (cfg.brandPalette || []).map(rgbOf);
          var hueOf = function (c) { var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return -1; var h; if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; return (h * 60 + 360) % 360; };
          var satOf = function (c) { var mx = Math.max(c[0], c[1], c[2]), mn = Math.min(c[0], c[1], c[2]); return mx ? (mx - mn) / mx : 0; };
          var dist = function (a, b) { return Math.sqrt(Math.pow(a[0] - b[0], 2) + Math.pow(a[1] - b[1], 2) + Math.pow(a[2] - b[2], 2)); };
          var fits = !pal.length || pal.some(function (pc) {
            if (dist(s, pc) < 30) return true;
            if (satOf(s) < 0.06) return true; // neutral photo edge (white / grey / black) reads with any brand
            var h1 = hueOf(s), h2 = hueOf(pc); if (h1 < 0 || h2 < 0) return false;
            var hd = Math.abs(h1 - h2); hd = Math.min(hd, 360 - hd);
            return hd < 22 && satOf(pc) > 0.12;
          });
          var bandFb = band.getAttribute('data-band-fallback') || cfg.heroBandFallback;
          // t330u: never force a band colour that differs from the photo top (Ridge W3/W5 flat cream/charcoal bands with a cut).
          // The band always takes the photo's top-edge colour; unblendable photos are swapped upstream (hero-band.js).
          if (false && !fits && bandFb) {
            var fb = rgbOf(bandFb);
            qa.blend_rule = { photo_top: hex(s), off_palette: true, band: bandFb };
            s = fb;
            Array.prototype.forEach.call(document.querySelectorAll('[data-fade="top"]'), function (fd) { fd.style.display = 'none'; });
            Array.prototype.forEach.call(document.querySelectorAll('[data-edge]'), function (fd) { fd.style.display = 'none'; });
          } else { qa.blend_rule = { photo_top: hex(s), off_palette: false }; }
          var inks = [cfg.ink, '#111111', cfg.paper, '#FFFFFF'].map(rgbOf);
          var pick = inks.map(function (c) { return { c: c, r: cr(c, s) }; }).sort(function (a, b) { return b.r - a.r; })[0];
          // hero copy ink = the brand's own dark (logo / site ink) whenever it reads on the band (>= 4.5:1), not default black (t330u)
          var brandInk = rgbOf(cfg.ink);
          if (cfg.ink && cr(brandInk, s) >= 4.5 && pick.c !== brandInk && hex(pick.c) === '#111111') { pick = { c: brandInk, r: cr(brandInk, s) }; }
          band.style.background = hex(s); band.style.color = hex(pick.c);
          // hero code chip follows the band text colour (preview v108 W6: light band, chip stayed paper-coloured, 1.6:1)
          Array.prototype.forEach.call(band.querySelectorAll('.chip'), function (ch) { ch.style.color = hex(pick.c); });
          var cell = document.getElementById('heroimgcell'); if (cell) cell.style.background = hex(s);
          var rgb = s.map(function (v) { return Math.round(v); }).join(',');
          // long eased fade (8 stops) instead of the old 2-stop 28px fade
          var rgba = function (a) { return 'rgba(' + rgb + ',' + a + ')'; };
          var eased = 'linear-gradient(180deg,' + rgba(1) + ' 0%,' + rgba(0.95) + ' 12%,' + rgba(0.85) + ' 25%,' + rgba(0.7) + ' 40%,' + rgba(0.5) + ' 55%,' + rgba(0.3) + ' 70%,' + rgba(0.15) + ' 82%,' + rgba(0.05) + ' 92%,' + rgba(0) + ' 100%)';
          Array.prototype.forEach.call(document.querySelectorAll('[data-fade="top"]'), function (fd) { fd.style.background = eased; });
          // shaped hero edge: recolour the motif paths to the sampled band colour
          Array.prototype.forEach.call(document.querySelectorAll('[data-edge] path, [data-edge] rect'), function (pa) { pa.setAttribute('fill', hex(s)); });
          // hero headline second-line accent: only a verified brand accent that reads on the sampled band (>= 3:1)
          Array.prototype.forEach.call(document.querySelectorAll('#band [data-accent]'), function (sp) {
            if (!cfg.displayAccent) { sp.style.color = ''; return; }
            var ok = cr(rgbOf(cfg.displayAccent), s) >= 3;
            sp.style.color = ok ? cfg.displayAccent : '';
            qa.accent = { color: cfg.displayAccent, on_band: +cr(rgbOf(cfg.displayAccent), s).toFixed(2), used: ok };
          });
          // hero CTA on the sampled band: if the palette button colour disappears on the band (< 2.2:1) and the paper reads
          // on it (>= 3:1), invert to a paper button with an ink label (same rule as dark section bands, preview v110 W1)
          Array.prototype.forEach.call(document.querySelectorAll('#band .btn[data-on-band]'), function (b) {
            var pop = rgbOf(cfg.pop || cfg.ink), paper = rgbOf(cfg.paper), ink = rgbOf(cfg.ink);
            // t349u: every CTA keeps the brand pop colour (Liquid Plus: yellow everywhere). On a band where the pop fill is weak
            // but the brand ink reads, keep the fill and add an ink outline + ink label; only invert when that cannot work.
            if (cr(pop, s) < 2.2 && cr(ink, s) >= 3 && cr(ink, pop) >= 4.5) {
              b.style.background = hex(pop); b.style.color = hex(ink); b.style.border = '2px solid ' + hex(ink);
              qa.hero_btn = 'brand pop kept with ink outline on band';
            } else if (cr(pop, s) < 2.2 && cr(paper, s) >= 3) {
              b.style.background = hex(paper); b.style.color = hex(ink); b.style.borderColor = hex(paper);
              qa.hero_btn = 'inverted to paper on dark band';
            } else if (cr(pop, s) < 2.2 && cr(ink, s) >= 3) {
              b.style.background = hex(ink); b.style.color = hex(paper); b.style.borderColor = hex(ink);
              qa.hero_btn = 'inverted to ink on light band';
            }
          });
          // offer bar shares the band colour so the top reads as one block
          var co = document.querySelector('[data-sec="callout"]'); if (co && cr(s, rgbOf(cfg.ink)) < 1.6) { co.style.background = hex(s.map(function (v) { return v * 0.82; })); }
          qa.blend = { band: hex(s), ink: hex(pick.c), contrast: +pick.r.toFixed(2) };
          // t381u hero seam gate: how far the band colour is from the photo's top edge, measured across the width in 12 chunks
          // (the old check compared the photo's own thirds with each other, so a band that matched the AVERAGE but not the
          // actual edge, e.g. a skin close-up under a flat peach band, was never seen). Visible block = any chunk far from the
          // band, or the whole edge differing on average.
          try {
            var sw0 = 96, sh0 = Math.max(8, Math.round(sw0 * (hwin ? hwin.sh / hwin.sw : im.naturalHeight / im.naturalWidth)));
            var sc0 = document.createElement('canvas'); sc0.width = sw0; sc0.height = sh0; var sx0 = sc0.getContext('2d', { willReadFrequently: true });
            if (hwin) sx0.drawImage(im, hwin.sx, hwin.sy, hwin.sw, hwin.sh, 0, 0, sw0, sh0); else sx0.drawImage(im, 0, 0, sw0, sh0);
            var srows = Math.max(2, Math.round(sh0 * 0.04)), spx = sx0.getImageData(0, 0, sw0, srows).data, chunks = [], CH = 12;
            for (var ci = 0; ci < CH; ci++) {
              var ca = [0, 0, 0], cn = 0;
              for (var yy = 0; yy < srows; yy++) for (var xx = Math.floor(ci * sw0 / CH); xx < Math.floor((ci + 1) * sw0 / CH); xx++) { var qq = (yy * sw0 + xx) * 4; if (spx[qq + 3] < 40) continue; ca[0] += spx[qq]; ca[1] += spx[qq + 1]; ca[2] += spx[qq + 2]; cn++; }
              if (cn && (!qa.edge_sampled || ci < 3 || ci >= CH - 3)) chunks.push(Math.abs(ca[0] / cn - s[0]) + Math.abs(ca[1] / cn - s[1]) + Math.abs(ca[2] / cn - s[2]));
            }
            if (chunks.length) {
              var cmax = Math.max.apply(null, chunks), cmean = chunks.reduce(function (a, b) { return a + b; }, 0) / chunks.length;
              qa.hero_seam = { max: +cmax.toFixed(1), mean: +cmean.toFixed(1), band: hex(s), edge_sampled: !!qa.edge_sampled, src: String(hero.getAttribute('src') || '').split('?')[0].slice(-60), visible_crop: !!hwin };
            }
          } catch (e) { qa.hero_seam = { error: String(e && e.message || e).slice(0, 80) }; }
        }
      } catch (e) { qa.blend = { skipped: 'cross-origin image, band kept' }; }
    } else { qa.images.push('hero image did not load'); }
  }
  // logo: decide by CONTRAST RATIO against the band (the owner t327u: Hiya's navy logo was turned black on the pale band because
  // the old luminance-difference test treated navy (low luminance) as "close" to a light band only in some cases; here a logo
  // whose own colours already read (>= 3:1) is always kept as stored). Only when it does not read do we use white / black.
  // t343u: every logo (hero band, founder letterheads, note-card logo row, footer), not only the photo-hero band.
  var logos = Array.prototype.slice.call(document.querySelectorAll('img.logo, img.flogo'));
  var bandBgOf = function (el) {
    var attr = el.getAttribute('data-logo-bg');
    if (attr && /^#[0-9a-f]{6}$/i.test(attr) && el.closest('#band') === null) return attr;
    var n = el.parentElement;
    while (n) {
      var cs = getComputedStyle(n).backgroundColor || '';
      var m = cs.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s\/]+([\d.]+))?/);
      if (m && (m[4] === undefined || +m[4] > 0.5)) return '#' + [m[1], m[2], m[3]].map(function (v) { return (+v).toString(16).padStart(2, '0'); }).join('');
      n = n.parentElement;
    }
    return '';
  };
  // t386u: logo handling on RENDERED pixels. Root cause of the "solid black rectangle" (Kaia): an opaque white-background JPG logo
  // was recoloured with filter:brightness(0), which blackens the whole box. Now: (1) the logo is analysed; a flat light / dark /
  // grey ground is keyed out on the fly (the server already stores a keyed asset, this is the safety net), a real colour-badge
  // lockup is kept as is and never filtered; (2) a ladder as stored -> white -> dark is MEASURED (alpha-weighted ink colour vs the
  // band, solid-block share) and the first treatment that reads (>= 4.5:1, never a solid block) wins; (3) only when none reads
  // does the logo get a small contrasting plate. Every logo is reported with its measured ratio for the logo_contrast gate.
  // t64: the brand's own DARK chromatic colour for a mono header logo on a light hero (never the footer logo)
  var brandTint = (function () { var cs = [cfg.logoColor, cfg.ink].concat(cfg.brandPalette || []).concat([cfg.displayAccent]); for (var bi = 0; bi < cs.length; bi++) { var h = cs[bi]; if (!/^#[0-9a-f]{6}$/i.test(String(h || ''))) continue; var c = rgbOf(h), mx = Math.max(c[0], c[1], c[2]), mn = Math.min(c[0], c[1], c[2]); if (mx - mn >= 16 && (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255 < 0.32) return c; } return null; })();
  for (var li = 0; li < logos.length; li++) {
  var lg = logos[li];
  var inBand = !!lg.closest('#band');
  if (lg) {
    try {
      var bgs = inBand ? String(band.style.background || '') : bandBgOf(lg);
      var bgm = bgs.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/);
      var bgc = /^#/.test(bgs) ? rgbOf(bgs) : (bgm ? [+bgm[1], +bgm[2], +bgm[3]] : rgbOf(cfg.ink));
      var rec = await window.__fitLogo(lg, bgc, { load: load, brand: lg.classList.contains('flogo') ? null : brandTint });
      rec.where = inBand ? 'hero band' : (lg.classList.contains('flogo') ? 'footer' : 'section');
      if (rec.keyed) qa.logo_keyed = (qa.logo_keyed || 0) + 1;
      if (rec.plate) qa.logo_plate = (qa.logo_plate || 0) + 1;
      if (inBand || !qa.logo) qa.logo = rec.decision;
      (qa.logos = qa.logos || []).push(rec);
    } catch (e) { (qa.logos = qa.logos || []).push({ where: 'logo', decision: 'error: ' + String(e && e.message || e).slice(0, 60), contrast: 0 }); }
  }
  }
  // footer logo always light on ink
  // 3. product tiles
  // t371u: product cards show the product's own studio packshot, whole and centred in its tile (Curie Pit Kit Starter Pack, a wide
  // photo of several products, was cover-cropped at the edges), and a split/collage image or a lifestyle scene is reported so the
  // loop can swap in another product that has a proper packshot.
  function productBox(im) {
    var st = borderStats(im), N = st.N, px = st.px, bg = st.bg;
    if (st.off > 0.12) return null;
    var minX = N, minY = N, maxX = -1, maxY = -1;
    for (var y = 0; y < N; y++) for (var xx = 0; xx < N; xx++) {
      var p = px(xx, y);
      if (p[3] < 40) continue;
      if (Math.abs(p[0] - bg[0]) + Math.abs(p[1] - bg[1]) + Math.abs(p[2] - bg[2]) > 60) { if (xx < minX) minX = xx; if (xx > maxX) maxX = xx; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    }
    if (maxX < 0) return null;
    return { x0: minX / N, x1: (maxX + 1) / N, y0: minY / N, y1: (maxY + 1) / N };
  }
  // a real packshot has a compact product inside clear ground; content that fills the frame edge to edge (an infographic with a
  // headline and badges, a swatch graphic) is not a product photo even though its ground is plain
  function packshotOk(im) {
    if (!isStudio(im)) return false;
    var b = productBox(im);
    return !b || !((b.x1 - b.x0) >= 0.9 && (b.y1 - b.y0) >= 0.75);
  }
  // a hard vertical seam running the full height, with different pictures on each side = a two-in-one collage
  function looksSplit(im) {
    try {
      var W = 96, H = 96, c = document.createElement('canvas'); c.width = W; c.height = H; var cx = c.getContext('2d', { willReadFrequently: true });
      cx.drawImage(im, 0, 0, W, H);
      var d = cx.getImageData(0, 0, W, H).data;
      var g = function (x, y) { var q = (y * W + x) * 4; return d[q] * 0.3 + d[q + 1] * 0.59 + d[q + 2] * 0.11; };
      for (var x = Math.round(W * 0.3); x <= Math.round(W * 0.7); x++) {
        var hard = 0;
        for (var y = 0; y < H; y++) { if (Math.abs(g(x, y) - g(x - 1, y)) > 26) hard++; }
        if (hard / H < 0.9) continue;
        var sd = function (x0, x1) { var n = 0, m = 0, m2 = 0; for (var yy = 0; yy < H; yy++) for (var xx = x0; xx < x1; xx++) { var v = g(xx, yy); n++; m += v; m2 += v * v; } m /= n; return Math.sqrt(Math.max(0, m2 / n - m * m)); };
        // a collage has real picture content on BOTH sides of the seam (a tall product against a flat ground does not)
        if (sd(0, x) > 22 && sd(x, W) > 22) return true;
      }
    } catch (e) { }
    return false;
  }
  // geometry of background-size/position on a square tile, then put the whole product in view and centre it
  function fitTile(el, im) {
    var b = productBox(im); if (!b) return null;
    var T = el.getBoundingClientRect().width || 250, ar = im.naturalWidth / im.naturalHeight;
    var bw = b.x1 - b.x0, bh = b.y1 - b.y0, cxp = (b.x0 + b.x1) / 2, cyp = (b.y0 + b.y1) / 2;
    var Wc = T * Math.max(1, ar);                                  // rendered image width at background-size: cover
    var Wfit = Math.min(0.84 * T / bw, 0.84 * T * ar / bh);        // width that makes the product fill ~84% of the tile
    var res = { mode: 'cover' };
    function place(W) {
      var H = W / ar;
      var ox = W > T + 0.5 ? Math.max(T - W, Math.min(0, T / 2 - cxp * W)) : (T - W) / 2;
      var oy = H > T + 0.5 ? Math.max(T - H, Math.min(0, T / 2 - cyp * H)) : (T - H) / 2;
      var inside = ox + b.x0 * W >= -1 && ox + b.x1 * W <= T + 1 && oy + b.y0 * H >= -1 && oy + b.y1 * H <= T + 1;
      return { W: W, H: H, ox: ox, oy: oy, inside: inside, px: W > T + 0.5 ? ox / (T - W) * 100 : 50, py: H > T + 0.5 ? oy / (T - H) * 100 : 50 };
    }
    var z = Math.max(1, Math.min(1.6, Wfit / Wc));
    var g = place(Wc * (Wfit > Wc ? z : 1));
    if (g.inside) {
      if (Wfit > Wc && z > 1.05) { el.style.backgroundSize = (g.W / T * 100).toFixed(1) + '%'; el.style.backgroundPosition = g.px.toFixed(1) + '% ' + g.py.toFixed(1) + '%'; res.mode = 'zoom ' + z.toFixed(2); }
      else if (Wc > T + 1) { el.style.backgroundPosition = g.px.toFixed(1) + '% ' + g.py.toFixed(1) + '%'; res.mode = 'centred'; }
      res.cut = false; return res;
    }
    // the product does not fit inside a cover crop: show the whole photo
    el.style.backgroundSize = 'contain'; el.style.backgroundPosition = 'center';
    res.mode = 'contain'; res.cut = false; res.contained = true; return res;
  }
  var tiles = Array.prototype.slice.call(document.querySelectorAll('.tile'));
  qa.tile_checks = [];
  for (var ti = 0; ti < tiles.length; ti++) {
    var p = await load(tiles[ti].getAttribute('data-tile'));
    if (!p || !p.naturalWidth) { qa.images.push('product image did not load: ' + (tiles[ti].getAttribute('data-tile') || '').slice(-40)); continue; }
    // Product cards show clean studio packshots. When the chosen photo has no plain studio ground (a lifestyle scene whose
    // filename says "Render", preview v104 Ridge vacuum set), or is a split collage, swap in the first alternate photo of the
    // same product that is a clean studio shot.
    var split0 = looksSplit(p), swapped = false, p0 = p, tier = packshotOk(p) && !split0 ? 1 : 0;
    var alts = (tiles[ti].getAttribute('data-alts') || '').split('|').filter(Boolean), altIms = [];
    if (!tier) {
      for (var ai = 0; ai < alts.length; ai++) {
        var altIm = await load(alts[ai]);
        altIms.push(altIm);
        if (altIm && altIm.naturalWidth && packshotOk(altIm) && !looksSplit(altIm)) {
          tiles[ti].style.backgroundImage = "url('" + alts[ai] + "')";
          tiles[ti].setAttribute('data-tile', alts[ai]);
          p = altIm; swapped = true; tier = 1; qa.tiles_swapped = (qa.tiles_swapped || 0) + 1; break;
        }
      }
    }
    // t386u tier 2 (guaranteed ladder, step 3): no strict packshot among this product's photos. A photo of the exact product on a
    // plain studio ground (a flat-lay of the box and bar, a product that fills the frame) is accepted as a clean cut-out on the card
    // colour, shown CONTAINED so nothing is cropped. A photo with a busy scene around it (lifestyle / person) never qualifies;
    // those go to the loop, which swaps the card to a product that has a real packshot.
    if (!tier) {
      var cands = [p0].concat(altIms);
      for (var ci = 0; ci < cands.length; ci++) {
        var cim = cands[ci];
        var cbx = cim && cim.naturalWidth ? productBox(cim) : null;
        var edgeToEdge = !!cbx && (cbx.x1 - cbx.x0) >= 0.97 && (cbx.y1 - cbx.y0) >= 0.9;   // an infographic / swatch graphic, not a photo
        if (cim && cim.naturalWidth && isStudio(cim) && !edgeToEdge && !looksSplit(cim)) {
          if (cim !== p0) { var cu = alts[ci - 1]; tiles[ti].style.backgroundImage = "url('" + cu + "')"; tiles[ti].setAttribute('data-tile', cu); swapped = true; qa.tiles_swapped = (qa.tiles_swapped || 0) + 1; }
          p = cim; tier = 2; qa.tiles_contained = (qa.tiles_contained || 0) + 1; break;
        }
      }
    }
    var studio = tier > 0, split = swapped || tier ? false : split0;
    // Keep the brand tile tint (tokens.tileBg). Studio packshots blend into it (multiply turns their white ground into the
    // tint); lifestyle scenes keep normal blending so they are not tinted.
    tiles[ti].style.backgroundBlendMode = isStudio(p) ? 'multiply' : 'normal';
    qa.tiles.push(tiles[ti].style.backgroundColor || 'token');
    var fitInfo = null;
    try { fitInfo = fitTile(tiles[ti], p); if (fitInfo) qa.tiles_framed = (qa.tiles_framed || []).concat([fitInfo.mode]); } catch (e) { }
    if (tier === 2) { tiles[ti].style.backgroundSize = 'contain'; tiles[ti].style.backgroundPosition = 'center'; tiles[ti].style.backgroundRepeat = 'no-repeat'; fitInfo = { mode: 'contain (whole photo)', cut: false, contained: true }; }
    if (tiles[ti].getBoundingClientRect().width > 0) {
      qa.tile_checks.push({ pid: tiles[ti].getAttribute('data-pid') || '', name: (tiles[ti].querySelector('a') && tiles[ti].querySelector('a').getAttribute('aria-label')) || '', src: (tiles[ti].getAttribute('data-tile') || '').split('?')[0].split('/').pop().slice(0, 80), studio: studio, tier: tier, split: split, fit: fitInfo ? fitInfo.mode : null, cut: !!(fitInfo && fitInfo.cut) });
    }
  }
  // t57 v242 (the owner t483u): a heavy display face is for headlines only. Any long display-font line that is not a headline (a quote,
  // a statement paragraph, bullets) reads in the regular body sans; the change is reported as qa.body_font_fixed.
  try {
    var hh = document.querySelector('.h1, .h2'), heavyRe = /bebas|anton(?![a-z])|oswald|bowlby|archivo ?black|alfa ?slab|abril ?fatface|league ?gothic|knockout|druk|titan ?one|lilita|luckiest|bungee|passion ?one|fjalla|impact|staatliches/i;
    var hcs = hh ? getComputedStyle(hh) : null;
    var heavyDisp = !!(hcs && (heavyRe.test(hcs.fontFamily) || parseInt(hcs.fontWeight, 10) >= 700));
    var em0 = document.querySelector('.email'), bodyFam = em0 ? getComputedStyle(em0).fontFamily : '';
    if (heavyDisp && bodyFam) {
      var nfix = 0;
      Array.prototype.forEach.call(document.querySelectorAll('.disp, [data-fit="quote"], blockquote, li, .body, .small, .letter, .caps'), function (el) {
        if (el.closest('.h1, .h2, .pname, .logo-word, .z-num, .z-water, .z-repeat, [data-fit="headline"], [data-fit="heading"]') || el.matches('.h1, .h2, .pname, .logo-word, .z-num, .z-water, .z-repeat')) return;
        var cs = getComputedStyle(el), txtLen = (el.textContent || '').replace(/\s+/g, ' ').trim().length;
        var usesDisp = heavyRe.test(cs.fontFamily) || (hcs && cs.fontFamily === hcs.fontFamily);
        if (!usesDisp) return;
        if (el.classList.contains('disp') && txtLen <= 48) return; // a short display line (a number, a two-word statement) is headline-like
        el.style.setProperty('font-family', bodyFam, 'important'); el.style.setProperty('font-weight', el.classList.contains('caps') ? '600' : '400', 'important');
        if (el.classList.contains('disp')) { el.style.setProperty('text-transform', 'none', 'important'); el.style.setProperty('letter-spacing', '0', 'important'); }
        nfix++;
      });
      if (nfix) qa.body_font_fixed = nfix;
    }
  } catch (ebf) { }
  // 2. widows
  function lineTops(el) {
    var range = document.createRange(), rects = [];
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (var n = walker.nextNode(); n; n = walker.nextNode()) { var re = /\S+/g, m; while ((m = re.exec(n.textContent))) { range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length); var b = range.getBoundingClientRect(); if (b.width) rects.push({ node: n, start: m.index, end: m.index + m[0].length, w: m[0], top: Math.round(b.top) }); } }
    return rects;
  }
  // Offer bar: keep the offer phrase together ("...YOUR FIRST ORDER") so a short word never drops alone on mobile.
  Array.prototype.forEach.call(document.querySelectorAll('[data-sec="callout"]'), function (co) {
    var w = document.createTreeWalker(co, NodeFilter.SHOW_TEXT), nodes = [];
    for (var n = w.nextNode(); n; n = w.nextNode()) nodes.push(n);
    nodes.forEach(function (n) {
      n.textContent = n.textContent.replace(/(\S+)\s+(order|purchase)\b/i, '$1 $2').replace(/\b(first|next)\s+(\S+)/i, '$1 $2');
    });
    co.setAttribute('data-fit', 'callout');
  });
  var fits = Array.prototype.slice.call(document.querySelectorAll('[data-fit]'));
  for (var fi = 0; fi < fits.length; fi++) {
    var el = fits[fi];
    for (var pass = 0; pass < 2; pass++) {
      var rects = lineTops(el); if (rects.length < 3) break;
      var tops = rects.map(function (r) { return r.top; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort(function (a, b) { return a - b; });
      if (tops.length < 2) break;
      var last = rects.filter(function (r) { return Math.abs(r.top - tops[tops.length - 1]) < 3; });
      if (!(last.length === 1 && last[0].w.replace(/[^\w]/g, '').length <= 14)) break;
      // join the last word to the previous word if both are in the same text node
      var lw = last[0]; var idx = rects.indexOf(lw); var prev = rects[idx - 1];
      if (!prev) break;
      if (prev.node === lw.node) {
        var between = lw.node.textContent.slice(prev.end, lw.start);
        if (!/\s/.test(between) || /\u00a0/.test(between)) break;
        var origTxt = lw.node.textContent;
        lw.node.textContent = origTxt.slice(0, prev.end) + '\u00a0' + origTxt.slice(lw.start);
        // t373u: never join a pair that is wider than the cell it sits in (it ran out of the product / step card)
        var cellW = el.closest('td'), rgW = document.createRange();
        if (cellW) {
          rgW.selectNodeContents(lw.node.parentNode);
          var cbW = cellW.getBoundingClientRect(), csW = getComputedStyle(cellW), rightW = cbW.right - (parseFloat(csW.paddingRight) || 0) + 0.5;
          var tooWide = Array.prototype.some.call(rgW.getClientRects(), function (x) { return x.width > 2 && x.right > rightW; });
          if (tooWide) { lw.node.textContent = origTxt; break; }
        }
      } else {
        // previous word is in another text node (e.g. "RIDGE POWER BANK · BATMAN™"): wrap the last two words in a nowrap span
        if (prev.node.parentNode && prev.node.parentNode.classList && prev.node.parentNode.classList.contains('lib-nw')) break;
        var rg = document.createRange(); rg.setStart(prev.node, prev.start); rg.setEnd(lw.node, lw.end);
        if (/\u00a0/.test(rg.toString()) && !/\s/.test(rg.toString().replace(/\u00a0/g, ''))) break;
        var span = document.createElement('span'); span.className = 'lib-nw'; span.style.whiteSpace = 'nowrap';
        try { rg.surroundContents(span); } catch (e) { break; }
      }
      qa.widows_fixed.push(prev.w + ' ' + lw.w);
    }
  }
  // t57 v226 (the owner t454u "no words on their own line unnecessarily"): hero headlines are measured line by line; a line holding only a
  // lone number / short word ("7", "IN", "KIT,") or a headline running past 3 lines steps the font down (to at most 68% of the design
  // size) until the wrap is balanced. The largest size with the fewest problems wins, so a clean headline keeps its full size.
  try {
    var hLines = function (h) {
      var tw = document.createTreeWalker(h, NodeFilter.SHOW_TEXT), n, rg = document.createRange(), rows = [];
      while ((n = tw.nextNode())) {
        for (var ci = 0; ci < n.length; ci++) {
          var ch = n.data[ci]; if (/\s/.test(ch) && ch !== '\u00a0') { if (rows.length) rows[rows.length - 1].t += ' '; continue; }
          rg.setStart(n, ci); rg.setEnd(n, ci + 1); var bb = rg.getBoundingClientRect(); if (!bb.width && ch !== '\u00a0') continue;
          var row = rows.length ? rows[rows.length - 1] : null;
          if (!row || Math.abs(bb.top - row.top) > Math.max(6, bb.height * 0.5)) { if (row && /\s$/.test(row.t)) row.t = row.t.slice(0, -1); rows.push({ top: bb.top, t: ch === '\u00a0' ? '' : ch }); }
          else row.t += ch === '\u00a0' ? ' ' : ch;
        }
      }
      return rows.map(function (r) { return r.t.trim(); }).filter(Boolean);
    };
    // t57 v228 (the owner t457u "the title headings are way too big"): on the 600px email column a hero headline aims for at most 2 balanced
    // lines (3 on phone widths), and no hero headline is set above HEAD_CAP px.
    var HEAD_CAP = 54;
    var hScore = function (ls, maxL) { var o = 0; if (ls.length > 1) ls.forEach(function (l, li) { if (l.replace(/[^A-Za-z0-9%$£€]/g, '').length <= 3) o++; else if (li < ls.length - 1 && /(^|\s)[$£€]?\d[\d.,%]*$/.test(l)) o++; }); return o * 10 + Math.max(0, ls.length - (maxL || 3)) * 5; };
    qa.headline_wrap = [];
    [].forEach.call(document.querySelectorAll('[data-fit="headline"]'), function (h) {
      // a forced <br> around a lone short token ("TINT<br>IN<br>THEIR") is dropped first; no font size can fix an explicit break
      [].slice.call(h.querySelectorAll('br')).forEach(function (br) { var nx = br.nextSibling, tx = nx && nx.nodeType === 3 ? nx.nodeValue.trim() : null, af = nx && nx.nextSibling; if (tx !== null && tx.replace(/[^A-Za-z0-9%$£€]/g, '').length <= 3 && (!af || (af.nodeName === 'BR'))) { br.parentNode.replaceChild(document.createTextNode(' '), br); } });
      var base = parseFloat(getComputedStyle(h).fontSize) || 0; if (!base) return;
      if (base > HEAD_CAP) { base = HEAD_CAP; h.style.fontSize = HEAD_CAP + 'px'; }
      var maxL = h.getBoundingClientRect().width >= 440 ? 2 : 3;
      var ls0 = hLines(h), best = { fs: base, score: hScore(ls0, maxL), lines: ls0 };
      if (best.score > 0) {
        for (var f = base - 2; f >= base * 0.68; f -= 2) {
          h.style.fontSize = f + 'px'; var ls = hLines(h), sc = hScore(ls, maxL);
          if (sc < best.score) best = { fs: f, score: sc, lines: ls };
          if (sc === 0) break;
        }
        h.style.fontSize = best.fs + 'px';
      }
      qa.headline_wrap.push({ base: base, fs: best.fs, lines: best.lines, score: best.score, before: ls0, max_lines: maxL });
    });
  } catch (ehw) { qa.headline_wrap_error = String(ehw && ehw.message || ehw).slice(0, 80); }
  // 4. hero copy/CTA vs product overlap check (the owner t324u: copy and CTA must sit above the product, never cover it).
  //    The product box in the hero photo is found from pixels that differ from the photo's background (top-edge colour),
  //    then mapped through object-fit: cover + object-position into page coordinates.
  try {
    if (band && hero && im && im.naturalWidth) {
      var bgc2 = qa.blend && /^#/.test(qa.blend.band || '') ? rgbOf(qa.blend.band) : null;
      var NW = 120, NH = Math.max(20, Math.round(NW * im.naturalHeight / im.naturalWidth));
      var pc = document.createElement('canvas'); pc.width = NW; pc.height = NH; var px = pc.getContext('2d', { willReadFrequently: true });
      try { px.fillStyle = getComputedStyle(band).backgroundColor || '#ffffff'; px.fillRect(0, 0, NW, NH); } catch (e0) { }
      px.drawImage(im, 0, 0, NW, NH);
      var pd = px.getImageData(0, 0, NW, NH).data;
      if (!bgc2) { var acc = [0, 0, 0]; for (var i0 = 0; i0 < NW * 6; i0++) { acc[0] += pd[i0 * 4]; acc[1] += pd[i0 * 4 + 1]; acc[2] += pd[i0 * 4 + 2]; } bgc2 = acc.map(function (v) { return v / (NW * 6); }); }
      var rowFrac = [], colFrac = new Array(NW).fill(0);
      for (var yy = 0; yy < NH; yy++) {
        var cnt = 0;
        for (var xx = 0; xx < NW; xx++) {
          var o = (yy * NW + xx) * 4;
          var dist = Math.abs(pd[o] - bgc2[0]) + Math.abs(pd[o + 1] - bgc2[1]) + Math.abs(pd[o + 2] - bgc2[2]);
          if (dist > 70) { cnt++; colFrac[xx]++; }
        }
        rowFrac.push(cnt / NW);
      }
      var top = -1, bot = -1;
      for (var r0 = 0; r0 < NH; r0++) if (rowFrac[r0] > 0.06) { if (top < 0) top = r0; bot = r0; }
      var left = -1, right = -1;
      for (var c0 = 0; c0 < NW; c0++) if (colFrac[c0] > NH * 0.04) { if (left < 0) left = c0; right = c0; }
      if (top >= 0 && left >= 0) {
        var hr = hero.getBoundingClientRect();
        var sc = Math.max(hr.width / im.naturalWidth, hr.height / im.naturalHeight);
        var dw = im.naturalWidth * sc, dh = im.naturalHeight * sc;
        var pos = (getComputedStyle(hero).objectPosition || '50% 50%').split(/\s+/);
        var pct = function (v, d) { if (!v) return d; if (/%$/.test(v)) return parseFloat(v) / 100; return ({ left: 0, top: 0, center: 0.5, right: 1, bottom: 1 })[v] != null ? ({ left: 0, top: 0, center: 0.5, right: 1, bottom: 1 })[v] : d; };
        var ox = (hr.width - dw) * pct(pos[0], 0.5), oy = (hr.height - dh) * pct(pos[1] || pos[0], 0.5);
        var prod = { top: hr.top + oy + (top / NH) * dh, bottom: hr.top + oy + ((bot + 1) / NH) * dh, left: hr.left + ox + (left / NW) * dw, right: hr.left + ox + ((right + 1) / NW) * dw };
        var visProd = { top: Math.max(prod.top, hr.top), bottom: Math.min(prod.bottom, hr.bottom), left: Math.max(prod.left, hr.left), right: Math.min(prod.right, hr.right) };
        var hits = [];
        Array.prototype.forEach.call(band.querySelectorAll('img.logo, .kicker, h1, p, .chip, .btn'), function (el) {
          var b = el.getBoundingClientRect();
          if (!b.width || !b.height) return;
          var ov = b.left < visProd.right && b.right > visProd.left && b.top < visProd.bottom && b.bottom > visProd.top;
          if (ov) hits.push((el.tagName + '.' + (el.className || '')).slice(0, 40));
        });
        qa.hero_overlap = {
          overlap: hits.length > 0, overlapping: hits,
          product_in_source_pct: { top: +(top / NH * 100).toFixed(1), bottom: +((bot + 1) / NH * 100).toFixed(1) },
          product_cropped_top: prod.top < hr.top - 2, product_cropped_bottom: prod.bottom > hr.bottom + 2,
          gap_photo_top_to_product_px: Math.round(prod.top - hr.top)
        };
      } else qa.hero_overlap = { skipped: 'no product detected against background' };
    }
  } catch (e) { qa.hero_overlap = { skipped: String(e && e.message || e) }; }
  // 4b. t371u hero product placement: the WHOLE product stays visible (top and bottom of the product inside the photo, nothing cropped),
  //     with clear space between the CTA and the top of the product, and the band fade only covers photo ground, never the product.
  //     Heroes that already satisfy this are left exactly as they are. Reported in qa.hero_fit; the gate swaps the photo if it cannot be fixed.
  try {
    var ho0 = qa.hero_overlap;
    if (band && hero && im && im.naturalWidth && ho0 && ho0.product_in_source_pct && typeof top === 'number' && top >= 0) {
      var cellH = document.getElementById('heroimgcell'), fadeH = cellH && cellH.querySelector('[data-fade="top"]');
      var ctaEl = band.querySelector('.btn');
      var pct2 = function (v, d) { if (!v) return d; if (/%$/.test(v)) return parseFloat(v) / 100; var m = { left: 0, top: 0, center: 0.5, right: 1, bottom: 1 }; return m[v] != null ? m[v] : d; };
      var measure = function () {
        var hr2 = hero.getBoundingClientRect();
        var sc2 = Math.max(hr2.width / im.naturalWidth, hr2.height / im.naturalHeight), dw2 = im.naturalWidth * sc2, dh2 = im.naturalHeight * sc2;
        var pos2 = (getComputedStyle(hero).objectPosition || '50% 50%').split(/\s+/);
        var oy2 = (hr2.height - dh2) * pct2(pos2[1] || pos2[0], 0.5);
        return { hr: hr2, top: hr2.top + oy2 + (top / NH) * dh2, bottom: hr2.top + oy2 + ((bot + 1) / NH) * dh2, dh: dh2, oy: oy2 };
      };
      var ctaBottom = function () { return ctaEl ? ctaEl.getBoundingClientRect().bottom : band.getBoundingClientRect().bottom; };
      var hf = { actions: [] }, m1 = measure();
      var snap = function (m) { return { gap_cta_px: Math.round(m.top - ctaBottom()), cropped_top: m.top < m.hr.top - 2, cropped_bottom: m.bottom > m.hr.bottom + 2 }; };
      hf.before = snap(m1);
      hf.src_cut_top = ho0.product_in_source_pct.top <= 1.2;
      hf.src_cut_bottom = ho0.product_in_source_pct.bottom >= 98.8;
      hf.span_pct = +(ho0.product_in_source_pct.bottom - ho0.product_in_source_pct.top).toFixed(1);
      // A. product cropped by the photo box: show the whole photo (natural height, capped), else centre the product in the box
      // also when the photo's own ground above the product is being cropped away (product starts within 60px of the visible top):
      // show the photo's real top so the band blends into natural ground instead of a padded strip
      var topCroppedAway = m1.oy < -2 && (m1.top - m1.hr.top) < 60;
      if (hf.before.cropped_top || hf.before.cropped_bottom || topCroppedAway) {
        var cap = m1.hr.width * 1.3, nat = m1.hr.width * im.naturalHeight / im.naturalWidth;
        if (nat <= cap + 1) { hero.style.height = Math.round(nat) + 'px'; hero.style.objectPosition = 'center center'; hf.actions.push('photo shown at full height ' + Math.round(nat) + 'px'); }
        else {
          hero.style.height = Math.round(cap) + 'px';
          var pc2 = ((top + bot + 1) / 2 / NH * nat - cap / 2) / (nat - cap) * 100;
          hero.style.objectPosition = 'center ' + Math.max(0, Math.min(100, pc2)).toFixed(1) + '%';
          hf.actions.push('photo box taller, product centred in it');
        }
      }
      var m2 = measure();
      // B. clear space between the CTA and the product (28px desktop, 22px phone): extend the band colour above the photo
      var needGap = window.innerWidth < 600 ? 22 : 28, gap2 = m2.top - ctaBottom();
      if (gap2 < needGap && cellH) {
        var padNow = parseFloat(cellH.style.paddingTop || 0) || 0;
        cellH.style.paddingTop = Math.round(padNow + needGap - gap2) + 'px';
        hf.actions.push('band extended ' + Math.round(needGap - gap2) + 'px so the CTA clears the product');
      }
      var m3 = measure();
      // C. the fade only covers ground above the product
      if (fadeH) {
        var cellTop = cellH.getBoundingClientRect().top;
        var fh = Math.max(0, Math.min(120, Math.round(m3.top - cellTop - 8)));
        if (fh < 24) { fadeH.style.display = 'none'; fh = 0; } else { fadeH.style.height = fh + 'px'; fadeH.style.display = ''; }
        if (fh < 120) hf.actions.push('fade limited to ' + fh + 'px (product starts below it)');
        hf.fade_px = fh;
        hf.fade_overlap_px = Math.max(0, Math.round(cellTop + fh - m3.top));
      }
      // D. t397u empty-gap cap: ground above / below the product beyond a proportional cap is trimmed off the photo (the photo box gets
      //    shorter and anchors on the product), so a small product on a big studio ground never leaves a huge empty block around it
      try {
        var mobG = window.innerWidth < 600, capT = mobG ? 44 : 64, capB = mobG ? 40 : 56;
        var m4 = measure(), gapT = m4.top - ctaBottom(), gapB = m4.hr.bottom - m4.bottom;
        var widthBound = m4.hr.width / im.naturalWidth >= m4.hr.height / im.naturalHeight - 0.0001;
        var trimT = Math.max(0, Math.min(gapT - capT, m4.top - m4.hr.top - 6)), trimB = Math.max(0, Math.min(gapB - capB, m4.hr.bottom - m4.bottom));
        qa.hero_gap = { top_before: Math.round(gapT), bottom_before: Math.round(gapB), cap_top: capT, cap_bottom: capB, fixed: false };
        if (widthBound && trimT + trimB >= 14 && m4.dh > m4.hr.height - trimT - trimB + 1) {
          var newH = Math.round(m4.hr.height - trimT - trimB), fy = (-m4.oy + trimT) / (m4.dh - newH);
          hero.style.height = newH + 'px'; hero.style.objectPosition = 'center ' + Math.max(0, Math.min(100, fy * 100)).toFixed(1) + '%';
          hf.actions.push('empty ground around the product trimmed (' + Math.round(trimT) + 'px above, ' + Math.round(trimB) + 'px below)');
          qa.hero_gap.fixed = true;
        }
        var m5 = measure();
        qa.hero_gap.top = Math.round(m5.top - ctaBottom()); qa.hero_gap.bottom = Math.round(m5.hr.bottom - m5.bottom);
        m3 = m5;
      } catch (eg) { qa.hero_gap = { error: String(eg && eg.message || eg) }; }
      hf.after = snap(m3);
      hf.edge_sampled = !!qa.edge_sampled;
      qa.hero_fit = hf;
    }
  } catch (e) { qa.hero_fit = { error: String(e && e.message || e) }; }
  // 4c. t371u product names: ONE size across the whole email (fitted to the narrowest text column), never overlapping the product image.
  try {
    var pns = Array.prototype.slice.call(document.querySelectorAll('.pname')).filter(function (e) { return e.getBoundingClientRect().width > 0; });
    var nmq = { count: pns.length, base: null, applied: null, overlap: [], sizes: [] };
    if (pns.length) {
      var fsOf = function (e) { return parseFloat(getComputedStyle(e).fontSize); };
      var widest = function (e) {
        var rng = document.createRange(), mx = 0, tw = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), nd, mm;
        while ((nd = tw.nextNode())) { var re = /\S+/g; while ((mm = re.exec(nd.nodeValue))) { rng.setStart(nd, mm.index); rng.setEnd(nd, mm.index + mm[0].length); mx = Math.max(mx, rng.getBoundingClientRect().width); } }
        return mx;
      };
      var availW = function (e) { var cs = getComputedStyle(e); return e.getBoundingClientRect().width - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0); };
      nmq.base = +fsOf(pns[0]).toFixed(1);
      var want = nmq.base;
      pns.forEach(function (e) { var w = widest(e), a = availW(e); if (w > 0 && a > 0) want = Math.min(want, fsOf(e) * Math.min(1, (a * 0.97) / w)); });
      want = Math.max(15, Math.floor(want * 2) / 2);
      var setAll = function (v) { Array.prototype.forEach.call(document.querySelectorAll('.pname'), function (e) { e.style.setProperty('font-size', v + 'px', 'important'); }); };
      var overlapOf = function () {
        var out = [];
        pns.forEach(function (e) {
          var sec = e.closest('[data-sec]'); if (!sec) return;
          var rs = Array.prototype.slice.call(e.getClientRects());
          var rng2 = document.createRange(); rng2.selectNodeContents(e); rs = rs.concat(Array.prototype.slice.call(rng2.getClientRects()));
          Array.prototype.forEach.call(sec.querySelectorAll('.tile'), function (t) {
            var tb = t.getBoundingClientRect(); if (!tb.width) return;
            var hit = rs.some(function (r) { return r.width > 1 && r.left < tb.right - 1 && r.right > tb.left + 1 && r.top < tb.bottom - 1 && r.bottom > tb.top + 1; });
            if (hit) out.push((e.textContent || '').trim().slice(0, 40));
          });
        });
        return out;
      };
      setAll(want);
      var guard = 0, ov2 = overlapOf();
      while (ov2.length && want > 15 && guard++ < 8) { want = Math.max(15, want - 1.5); setAll(want); ov2 = overlapOf(); }
      nmq.applied = want; nmq.overlap = ov2;
      var seen = {}; pns.forEach(function (e) { seen[fsOf(e).toFixed(1)] = 1; }); nmq.sizes = Object.keys(seen);
    }
    qa.names = nmq;
  } catch (e) { qa.names = { error: String(e && e.message || e) }; }
  // 5. mobile overflow / clutter check + fit (the owner t330u: mobile must look as good as desktop). Any text block that runs past
  //    the email's side edges (or crowds them within 8px) is shrunk in 2px steps down to a floor; anything still overflowing,
  //    and risk-bar cells whose text wraps into 3+ lines, are reported in qa.mobile_fit.
  try {
    var email = document.querySelector('.email');
    var er = email ? email.getBoundingClientRect() : { left: 0, right: document.documentElement.clientWidth };
    var narrow = er.right - er.left < 480;
    var mob = { narrow: narrow, shrunk: [], overflow: [], clutter: [] };
    var blocks = Array.prototype.slice.call(document.querySelectorAll('.h1, .h2, .pname, .body, .small, .caps, .btn, [data-sec="reminder"] td'));
    blocks.forEach(function (el) {
      var cs = getComputedStyle(el); if (cs.display === 'none') return;
      var r = document.createRange(); r.selectNodeContents(el); var tr = r.getBoundingClientRect();
      if (!tr.width) return;
      var pad = narrow ? 10 : 6;
      var over = tr.left < er.left + pad - 1 || tr.right > er.right - pad + 1;
      if (!over) return;
      var fs = parseFloat(cs.fontSize), floor = el.matches('.h1') ? 30 : el.matches('.h2') ? 24 : 11, before = fs;
      while (over && fs - 2 >= floor) {
        fs -= 2; el.style.setProperty('font-size', fs + 'px', 'important');
        tr = r.getBoundingClientRect();
        over = tr.left < er.left + pad - 1 || tr.right > er.right - pad + 1;
      }
      var label = (el.getAttribute('data-sec') || el.className || el.tagName).toString().slice(0, 30) + ': ' + (el.textContent || '').trim().slice(0, 40);
      if (fs !== before) mob.shrunk.push(label + ' (' + before + '->' + fs + 'px)');
      if (over) mob.overflow.push(label);
    });
    // risk bar: each callout should be at most 2 lines
    Array.prototype.forEach.call(document.querySelectorAll('[data-sec="ticker"] td'), function (td) {
      var lh = parseFloat(getComputedStyle(td).lineHeight) || 16;
      var lines = Math.round(td.getBoundingClientRect().height / lh);
      if (lines > 2) mob.clutter.push('risk bar "' + (td.textContent || '').trim().slice(0, 30) + '" wraps to ' + lines + ' lines');
    });
    qa.mobile_fit = mob;
  } catch (e) { qa.mobile_fit = { error: String(e && e.message || e) }; }
  // 5b. t407u image ground (the owner: "blocky packshots"): every product picture in the body (not only .tile cards: the newer
  //     layouts use their own image boxes) must sit on its section. A studio packshot whose own ground differs from the section
  //     colour reads as a block: a near-white ground is blended into the section colour (multiply); any other ground gets a thin
  //     brand-ink stroke so it reads as a framed photo. Lifestyle scenes fill their box and are left alone.
  try {
    var ig = { checked: 0, blended: [], framed: [], skipped: 0 };
    var pc = function (v) { var m = String(v || '').match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?/); return m ? [+m[1], +m[2], +m[3], m[4] == null ? 1 : +m[4]] : null; };
    var groundOf = function (el) {
      for (var a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
        var st = getComputedStyle(a), c = pc(st.backgroundColor);
        if (c && c[3] > 0.9) return c.slice(0, 3);
        if (st.backgroundImage && st.backgroundImage !== 'none' && !/gradient/.test(st.backgroundImage)) return null;
      }
      return [255, 255, 255];
    };
    var where = function (el) { var w = el.closest('[data-layout],[data-closing],[data-sec]'); return w ? (w.getAttribute('data-layout') || w.getAttribute('data-closing') || w.getAttribute('data-sec')) : 'section'; };
    var pics = Array.prototype.slice.call(document.querySelectorAll('[data-sec]:not([data-sec="hero"]):not([data-sec="footer"]) img.y-photo, [data-sec]:not([data-sec="hero"]):not([data-sec="footer"]) .z-photo'));
    for (var gi = 0; gi < pics.length; gi++) {
      var el = pics[gi];
      if (el.closest('.tile') || el.getBoundingClientRect().width < 40) continue;
      var srcU = el.tagName === 'IMG' ? (el.currentSrc || el.src) : ((getComputedStyle(el).backgroundImage.match(/url\(["']?([^"')]+)["']?\)/) || [])[1]);
      if (!srcU) continue;
      var gim = await load(srcU); if (!gim || !gim.naturalWidth) { ig.skipped++; continue; }
      ig.checked++;
      var bst = borderStats(gim); if (bst.off > 0.12) continue; // a scene, not a studio packshot
      var sg = groundOf(el); if (!sg) continue;
      var pg = bst.bg, dgap = Math.abs(pg[0] - sg[0]) + Math.abs(pg[1] - sg[1]) + Math.abs(pg[2] - sg[2]);
      var hx = function (c) { return '#' + c.slice(0, 3).map(function (v) { return ('0' + Math.round(v).toString(16)).slice(-2); }).join(''); };
      var name0 = where(el) + ' ' + (srcU.split('?')[0].split('/').pop() || '').slice(0, 40) + ' (photo ' + hx(pg) + ' on ' + hx(sg) + ')';
      if (dgap <= 24) continue; // same ground already
      // only a truly white ground disappears under multiply; a light-grey studio ground would leave a faint box, so it is framed
      if (pg[0] > 244 && pg[1] > 244 && pg[2] > 244) {
        var sgc = 'rgb(' + sg.join(',') + ')';
        if (el.tagName === 'IMG') { el.style.mixBlendMode = 'multiply'; el.parentElement && (el.parentElement.style.isolation = 'auto'); }
        else { el.style.backgroundColor = sgc; el.style.backgroundBlendMode = 'multiply'; }
        ig.blended.push(name0);
      } else if (!(parseFloat(getComputedStyle(el).borderTopWidth) >= 1)) {
        el.style.border = '1.5px solid ' + (cfg.ink || '#111111'); el.style.boxSizing = 'border-box';
        ig.framed.push(name0);
      }
    }
    qa.image_ground = ig;
  } catch (e) { qa.image_ground = { error: String(e && e.message || e) }; }
  // 6. Worker self-QA, code only (the owner t335u): contrast of buttons, code chips and footer icons, plus off-palette section
  //    colours. Failures get an in-page fix (contrast fallback to the brand ink / paper / white); anything still failing is
  //    reported in qa.self so the loop can retry or surface it.
  try {
    var self = { fixes: [], contrast: [], off_palette: [] };
    var parseCss = function (v) { var m = String(v || '').match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?/); return m ? { r: +m[1], g: +m[2], b: +m[3], a: m[4] == null ? 1 : +m[4] } : null; };
    var bgOf = function (el) {
      for (var a = el; a && a !== document.documentElement; a = a.parentElement) {
        var st = getComputedStyle(a); var c = parseCss(st.backgroundColor);
        if (c && c.a > 0.9) return [c.r, c.g, c.b];
        if (st.backgroundImage && st.backgroundImage !== 'none' && !/gradient/.test(st.backgroundImage)) return null;
      }
      return null;
    };
    var hexOf = function (c) { return '#' + c.map(function (v) { return ('0' + Math.round(v).toString(16)).slice(-2); }).join(''); };
    var bestOn = function (bg, cands) { return cands.filter(Boolean).map(rgbOf).map(function (c) { return { c: c, r: cr(c, bg) }; }).sort(function (a, b) { return b.r - a.r; })[0]; };
    // buttons: the button fill must separate from the band it sits on (>= 1.6:1), and its label must read on the fill (>= 3:1)
    Array.prototype.forEach.call(document.querySelectorAll('.btn'), function (b) {
      var fill = parseCss(getComputedStyle(b).backgroundColor); if (!fill || fill.a < 0.9) return;
      var f = [fill.r, fill.g, fill.b];
      var bg = bgOf(b.parentElement);
      var lab = parseCss(getComputedStyle(b).color); var l = lab ? [lab.r, lab.g, lab.b] : null;
      var sep = bg ? cr(f, bg) : 21, labR = l ? cr(l, f) : 21;
      if (bg && sep < 1.6) {
        // Brand pop colour stays the button (t348u: Liquid Plus product-card buttons turned black on the light sage card
        // although the brand's buttons are yellow). Separation comes from a brand-ink outline instead of a new fill.
        var inkC = cfg.ink ? rgbOf(cfg.ink) : [17, 17, 17];
        if (cr(inkC, bg) >= 3) {
          b.style.border = '2px solid ' + hexOf(inkC);
          self.fixes.push('button ' + hexOf(f) + ' low separation from band ' + hexOf(bg) + ' (' + sep.toFixed(2) + ':1) -> brand outline, fill kept');
          if (l && cr(l, f) < 3) { var nl0 = bestOn(f, [cfg.ink, '#111111', cfg.paper, '#FFFFFF']); b.style.color = hexOf(nl0.c); }
          return;
        }
        // second choice (outline impossible): the brand's other real site button colour if it separates (t349u)
        if (cfg.popAlt) { var pa = rgbOf(cfg.popAlt); if (pa && cr(pa, bg) >= 2) { var paLab = bestOn(pa, [cfg.paper, '#FFFFFF', cfg.ink, '#111111']); b.style.background = hexOf(pa); b.style.borderColor = hexOf(pa); b.style.color = hexOf(paLab.c); self.fixes.push('button ' + hexOf(f) + ' low separation from band ' + hexOf(bg) + ' -> brand alt button ' + hexOf(pa)); return; } }
        var alt = bestOn(bg, [cfg.ink, cfg.paper, '#FFFFFF', '#111111']);
        var altLab = bestOn(alt.c, [cfg.paper, '#FFFFFF', cfg.ink, '#111111']);
        b.style.background = hexOf(alt.c); b.style.borderColor = hexOf(alt.c); b.style.color = hexOf(altLab.c);
        self.fixes.push('button ' + hexOf(f) + ' blended into band ' + hexOf(bg) + ' (' + sep.toFixed(2) + ':1) -> ' + hexOf(alt.c));
        f = alt.c; labR = altLab.r;
      }
      if (labR < 3) {
        var nl = bestOn(f, [cfg.paper, '#FFFFFF', cfg.ink, '#111111']);
        b.style.color = hexOf(nl.c);
        self.fixes.push('button label contrast ' + labR.toFixed(2) + ':1 -> ' + hexOf(nl.c));
        labR = nl.r;
      }
      if ((bg && cr(f, bg) < 1.6) || labR < 3) self.contrast.push('button "' + (b.textContent || '').trim().slice(0, 24) + '" fill ' + cr(f, bg || f).toFixed(2) + ':1 vs band, label ' + labR.toFixed(2) + ':1');
    });
    // code chips: chip text and dashed border (currentColor) vs the band behind the chip
    Array.prototype.forEach.call(document.querySelectorAll('.chip'), function (ch) {
      var c = parseCss(getComputedStyle(ch).color); if (!c) return;
      var bg = bgOf(ch.parentElement); if (!bg) return;
      var r = cr([c.r, c.g, c.b], bg);
      if (r < 3) {
        var nl = bestOn(bg, [cfg.ink, cfg.paper, '#FFFFFF', '#111111']);
        ch.style.color = hexOf(nl.c);
        self.fixes.push('code chip contrast ' + r.toFixed(2) + ':1 -> ' + hexOf(nl.c));
        if (nl.r < 3) self.contrast.push('code chip "' + (ch.textContent || '').trim().slice(0, 20) + '" ' + nl.r.toFixed(2) + ':1');
      }
    });
    // footer social icons: svg stroke/fill vs footer background (>= 3:1)
    Array.prototype.forEach.call(document.querySelectorAll('[data-sec="footer"] .icons svg'), function (sv) {
      var bg = bgOf(sv.parentElement); if (!bg) return;
      var el = sv.querySelector('[stroke]:not([stroke="none"])') || sv.querySelector('[fill]:not([fill="none"])'); if (!el) return;
      var attr = el.hasAttribute('stroke') && el.getAttribute('stroke') !== 'none' ? 'stroke' : 'fill';
      var rawc = String(el.getAttribute(attr) || ''); var col = /^#[0-9a-f]{6}$/i.test(rawc) ? rgbOf(rawc) : (function (c) { return c ? [c.r, c.g, c.b] : null; })(parseCss(rawc)); if (!col || col.some(function (v) { return !isFinite(v); })) return;
      var r = cr(col, bg);
      if (r < 3) {
        var nl = bestOn(bg, [cfg.ink, cfg.paper, '#FFFFFF', '#111111']);
        Array.prototype.forEach.call(sv.querySelectorAll('[' + attr + ']'), function (x) { if (x.getAttribute(attr) !== 'none') x.setAttribute(attr, hexOf(nl.c)); });
        self.fixes.push('footer icon contrast ' + r.toFixed(2) + ':1 -> ' + hexOf(nl.c));
        if (nl.r < 3) self.contrast.push('footer icon ' + nl.r.toFixed(2) + ':1');
      }
    });
    // off-palette: solid section backgrounds that are not a brand SITE colour (paper, sand, dominant, ink, button pop, footer)
    var pal = (cfg.palette || cfg.brandPalette || []).map(rgbOf);
    var pdist = function (a, b) { return Math.sqrt(Math.pow(a[0] - b[0], 2) + Math.pow(a[1] - b[1], 2) + Math.pow(a[2] - b[2], 2)); };
    if (pal.length) {
      var seenBg = {};
      Array.prototype.forEach.call(document.querySelectorAll('[data-sec]'), function (sec) {
        var name = sec.getAttribute('data-sec');
        if (name === 'hero' || sec.id === 'heroimgcell') return; // hero band is sampled from the photo by design
        // offer bar tinted from the hero band so the top reads as one block (band x 0.82): photo-derived by design
        var hb = qa.blend && /^#/.test(qa.blend.band || '') ? rgbOf(qa.blend.band) : null;
        var c = parseCss(getComputedStyle(sec).backgroundColor); if (!c || c.a < 0.9) return;
        var v = [c.r, c.g, c.b]; var h = hexOf(v);
        // t407u: this check used v before it was set, so qa.self crashed on every email with an offer bar (welcome flow)
        if (name === 'callout' && hb && pdist(v, hb.map(function (x) { return x * 0.82; })) < 12) return;
        if (seenBg[name + h]) return; seenBg[name + h] = 1;
        var ok = pal.some(function (pc) { return pdist(v, pc) < 28; });
        if (!ok) self.off_palette.push(name + ' background ' + h);
      });
    }
    qa.self = self;
  } catch (e) { qa.self = { error: String(e && e.message || e) }; }
  // t371u: footer caption + section spacing audit
  try {
    var tg = document.querySelector('[data-role="tagline"]'), fl = document.querySelector('.flogo');
    qa.footer = { tagline_px: tg ? +parseFloat(getComputedStyle(tg).fontSize).toFixed(1) : null, logo_h: fl ? Math.round(fl.getBoundingClientRect().height) : null };
  } catch (e) { qa.footer = {}; }
  // t380u: spacing fixer (backstop for the template-level minimums): every section after a transition keeps >= 40px of its own top
  // padding, every section before one >= 32px of bottom padding, adjacent body sections >= 48px between their content, the first product row
  // >= 24px under the previous section. Runs at both widths before the audit, so section_spacing can never ship failing.
  try {
    var spFix = [];
    var visSec = function () { return Array.prototype.slice.call(document.querySelectorAll('td[data-sec]')).filter(function (e) { return e.getBoundingClientRect().height > 0; }); };
    var cbox = function (sec) {
      var els = Array.prototype.slice.call(sec.querySelectorAll('h1,h2,h3,p,div,img,a,table,span')).filter(function (e) { var r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4; });
      var t0 = Infinity, b0 = -Infinity;
      els.forEach(function (e) { var r = e.getBoundingClientRect(); if (r.top < t0) t0 = r.top; if (r.bottom > b0) b0 = r.bottom; });
      return { top: t0, bottom: b0 };
    };
    var addPad = function (sec, side, px, why) {
      var prop = side === 'top' ? 'paddingTop' : 'paddingBottom', cur = parseFloat(getComputedStyle(sec)[prop]) || 0;
      sec.style.setProperty(side === 'top' ? 'padding-top' : 'padding-bottom', Math.ceil(cur + px) + 'px', 'important');
      spFix.push(why + ' (+' + Math.ceil(px) + 'px ' + side + ')');
    };
    var bodyRe0 = /^(reviews|reviews-featured|products|letter|founder-note|versus|steps|spotlight|sms|highlight|callout-info|step-pills)$/;
    var sp0 = visSec();
    for (var q = 1; q < sp0.length; q++) {
      var qa0 = sp0[q - 1].getAttribute('data-sec'), qb0 = sp0[q].getAttribute('data-sec');
      var qt0 = sp0[q - 1].getAttribute('data-transition');
      if (qa0 === 'transition' && qt0 !== 'block-header' && qb0 !== 'transition' && qb0 !== 'hero') {
        var c1 = cbox(sp0[q]), gp = c1.top - sp0[q].getBoundingClientRect().top;
        if (isFinite(gp) && gp < 40) addPad(sp0[q], 'top', 40 - gp, qb0 + ' after a transition');
      } else if (qb0 === 'transition' && sp0[q].getAttribute('data-transition') !== 'block-header' && bodyRe0.test(qa0)) {
        var c2 = cbox(sp0[q - 1]), gb = sp0[q - 1].getBoundingClientRect().bottom - c2.bottom;
        if (isFinite(gb) && gb < 32) addPad(sp0[q - 1], 'bottom', 32 - gb, qa0 + ' before a transition');
      } else if (bodyRe0.test(qa0) && bodyRe0.test(qb0) && !(qa0 === 'founder-note' && qb0 === 'founder-note') && !(qa0 === 'products' && qb0 === 'products')) {
        var ca0 = cbox(sp0[q - 1]), cb0 = cbox(sp0[q]), gg = cb0.top - ca0.bottom;
        if (isFinite(gg) && gg < 48) addPad(sp0[q], 'top', 48 - gg, qa0 + ' -> ' + qb0);
      }
    }
    var sp1 = visSec();
    for (var q2 = 0; q2 < sp1.length; q2++) {
      if (sp1[q2].getAttribute('data-sec') !== 'products' || (q2 > 0 && sp1[q2 - 1].getAttribute('data-sec') === 'products')) continue;
      var pv = q2 > 0 ? sp1[q2 - 1].getAttribute('data-sec') : '';
      if (!pv || pv === 'hero' || (pv === 'transition' && sp1[q2 - 1].getAttribute('data-transition') === 'block-header')) continue;
      var inn = Array.prototype.slice.call(sp1[q2].querySelectorAll('table')).filter(function (tb) { return tb.getBoundingClientRect().width > 0; })[0];
      var gt = inn ? inn.getBoundingClientRect().top - sp1[q2].getBoundingClientRect().top : 99;
      if (gt < 24) addPad(sp1[q2], 'top', 24 - gt, 'products row under ' + pv);
    }
    qa.spacing_fixed = spFix;
  } catch (e) { qa.spacing_fixed = []; }
  try {
    var parse = function (css) { var m = /rgba?\(([^)]+)\)/.exec(css || ''); if (!m) return null; var a = m[1].split(',').map(parseFloat); return a.length > 3 && a[3] < 0.9 ? null : [a[0], a[1], a[2]]; };
    var bodyRe = /^(reviews|reviews-featured|products|letter|founder-note|versus|steps|spotlight|sms|highlight|callout-info|step-pills)$/;
    var secs = Array.prototype.slice.call(document.querySelectorAll('td[data-sec]')).filter(function (e) { return e.getBoundingClientRect().height > 0; });
    var flat = [], tight = [];
    for (var si = 1; si < secs.length; si++) {
      var a0 = secs[si - 1].getAttribute('data-sec'), b0 = secs[si].getAttribute('data-sec');
      if (!bodyRe.test(a0) || !bodyRe.test(b0) || (a0 === 'founder-note' && b0 === 'founder-note') || (a0 === 'products' && b0 === 'products')) continue; // t57 v225: alternating product bands are intentional
      var ca = parse(getComputedStyle(secs[si - 1]).backgroundColor), cb = parse(getComputedStyle(secs[si]).backgroundColor);
      if (ca && cb && Math.abs(ca[0] - cb[0]) + Math.abs(ca[1] - cb[1]) + Math.abs(ca[2] - cb[2]) > 12) flat.push(a0 + ' -> ' + b0 + ' (colour change with no transition)');
    }
    for (var sj = 0; sj < secs.length; sj++) {
      var t0 = secs[sj].getAttribute('data-sec'); if (t0 !== 'products' || (sj > 0 && secs[sj - 1].getAttribute('data-sec') === 'products')) continue;
      var prevS = sj > 0 ? secs[sj - 1].getAttribute('data-sec') : '';
      if (prevS === 'transition' && secs[sj - 1].getAttribute('data-transition') === 'block-header') continue;
      var inner = Array.prototype.slice.call(secs[sj].querySelectorAll('table')).filter(function (tb) { return tb.getBoundingClientRect().width > 0; })[0], gapTop = inner ? inner.getBoundingClientRect().top - secs[sj].getBoundingClientRect().top : 99;
      if (gapTop < 20 && prevS && prevS !== 'hero') tight.push('products row starts ' + Math.round(gapTop) + 'px under the previous section');
    }
    // t371u (the owner t372u): adjacent body sections with no transition between them need real breathing room, and the row after a
    // transition needs top padding. Gap = last content of the section above to first content of the one below.
    var contentBox = function (sec) {
      var els = Array.prototype.slice.call(sec.querySelectorAll('h1,h2,h3,p,div,img,a,table,span')).filter(function (e) { var r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4; });
      var t0 = Infinity, b0 = -Infinity;
      els.forEach(function (e) { var r = e.getBoundingClientRect(); if (r.top < t0) t0 = r.top; if (r.bottom > b0) b0 = r.bottom; });
      return { top: t0, bottom: b0 };
    };
    for (var sk = 1; sk < secs.length; sk++) {
      var pa = secs[sk - 1].getAttribute('data-sec'), pb = secs[sk].getAttribute('data-sec');
      if (!bodyRe.test(pb)) continue;
      if (bodyRe.test(pa) && !(pa === 'founder-note' && pb === 'founder-note') && !(pa === 'products' && pb === 'products')) {
        var ba = contentBox(secs[sk - 1]), bb = contentBox(secs[sk]);
        var gapPx = bb.top - ba.bottom;
        if (isFinite(gapPx) && gapPx < 48) tight.push(pa + ' -> ' + pb + ' only ' + Math.round(gapPx) + 'px between the content (needs 48px+ breathing room)');
      } else if (pa === 'transition' && secs[sk - 1].getAttribute('data-transition') !== 'block-header') {
        var bc = contentBox(secs[sk]), g2 = bc.top - secs[sk].getBoundingClientRect().top;
        if (isFinite(g2) && g2 < 24) tight.push('section after a transition starts only ' + Math.round(g2) + 'px below it');
      }
    }
    qa.spacing = { flat: flat, tight: tight };
  } catch (e) { qa.spacing = { error: String(e && e.message || e) }; }
  // t351u: low-resolution images. An image whose natural width is under 1.2x the width it is shown at looks soft on
  // retina screens (the W3 hero was a 2157px photo cropped and a smeared 1200px extension; the gate catches any upscaled source).
  try {
    qa.lowres = [];
    Array.prototype.forEach.call(document.images, function (im) {
      if (!im.complete || !im.naturalWidth || /\.svg(\?|$)/i.test(im.currentSrc || im.src) || im.classList.contains('logo') || im.classList.contains('flogo')) return;
      var rc = im.getBoundingClientRect(); var w = rc.width; if (w < 140) return;
      // object-fit:cover scales the photo until BOTH box sides are covered, so a short wide photo in a tall box is upscaled
      var sc = getComputedStyle(im).objectFit === 'cover' && im.naturalHeight ? Math.max(rc.width / im.naturalWidth, rc.height / im.naturalHeight) : rc.width / im.naturalWidth;
      var ratio = 1 / sc; w = im.naturalWidth * sc;
      if (ratio < 1.2) qa.lowres.push({ where: im.id === 'heroimg' ? 'hero' : (im.closest('[data-sec]') ? im.closest('[data-sec]').getAttribute('data-sec') : 'image'), src: (im.currentSrc || im.src).slice(-40), natural: im.naturalWidth, shown: Math.round(w), ratio: +ratio.toFixed(2), hero: im.id === 'heroimg' });
    });
  } catch (e) { qa.lowres = []; }
  // 8. t373u: card groups first (one fitted title size, equal cards, aligned titles), then the text collision + container audit
  try { qa.cards = window.__cards(); } catch (e) { qa.cards = { groups: [], issues: [], error: String(e && e.message || e) }; }
  try { qa.collisions = window.__collide({ fix: true }); } catch (e) { qa.collisions = { error: String(e && e.message || e), remaining: [], found: [] }; }
  // 9. t373u transition audit: every curved / block transition renders ONE solid fill that contrasts with the sections around it
  //    (it may equal the outgoing section's own colour: that is the "flows out of the dark section" case).
  try {
    var tq = { count: 0, multi: [], low_contrast: [] };
    var solidBg = function (el) { var m = /rgba?\(([^)]+)\)/.exec(getComputedStyle(el).backgroundColor || ''); if (!m) return null; var a = m[1].split(',').map(parseFloat); return a.length > 3 && a[3] < 0.9 ? null : [a[0], a[1], a[2]]; };
    var neighbour = function (tr, dir) { var e = dir < 0 ? tr.previousElementSibling : tr.nextElementSibling; while (e) { var td = e.querySelector('td[data-sec]'); var c = td && solidBg(td); if (c) return c; e = dir < 0 ? e.previousElementSibling : e.nextElementSibling; } return null; };
    Array.prototype.forEach.call(document.querySelectorAll('td[data-transition="flow"], td[data-transition="block"]'), function (td) {
      tq.count++;
      var fillRgb = null;
      if (td.getAttribute('data-transition') === 'flow') {
        var paths = Array.prototype.slice.call(td.querySelectorAll('svg path, svg rect, svg circle, svg polygon'));
        var fills = {};
        paths.forEach(function (p) { var f = getComputedStyle(p).fill; if (f && f !== 'none') fills[f] = 1; });
        var kinds = Object.keys(fills);
        var gradient = !!td.querySelector('linearGradient, radialGradient') || /gradient/i.test(td.getAttribute('style') || '');
        if (kinds.length !== 1 || gradient) tq.multi.push('transition has ' + (gradient ? 'a gradient' : kinds.length + ' fill colours') + ' (needs exactly one solid colour)');
        else { var mm = /rgba?\(([^)]+)\)/.exec(kinds[0]); if (mm) { var q = mm[1].split(',').map(parseFloat); fillRgb = [q[0], q[1], q[2]]; } }
      } else { var inner = td.querySelector('div'); fillRgb = inner ? solidBg(inner) : null; }
      if (!fillRgb) return;
      var tr = td.parentElement, prev = neighbour(tr, -1), next = neighbour(tr, 1);
      var same = function (a, b) { return a && b && Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 12; };
      if (next && !same(fillRgb, next) && cr(fillRgb, next) < 1.25) tq.low_contrast.push('transition ' + hex(fillRgb) + ' barely shows against the section below (' + hex(next) + ', contrast ' + cr(fillRgb, next).toFixed(2) + ')');
      if (next && same(fillRgb, next)) tq.low_contrast.push('transition is the same colour as the section below (invisible)');
      if (prev && !same(fillRgb, prev) && cr(fillRgb, prev) < 1.25) tq.low_contrast.push('transition ' + hex(fillRgb) + ' barely shows against the section above (' + hex(prev) + ', contrast ' + cr(fillRgb, prev).toFixed(2) + ')');
    });
    qa.transitions = tq;
  } catch (e) { qa.transitions = { count: 0, multi: [], low_contrast: [], error: String(e && e.message || e) }; }
  // t414u adjacent-band contrast (the owner: the top 20% bar must have its own colour; the footer must never blend into the section
  // above it). Measured on the RENDERED colours (photo-sampled hero bands are only known here).
  try {
    var rgbOf = function (el) { var m = String(getComputedStyle(el).backgroundColor || '').match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/); if (!m || (m[4] !== undefined && +m[4] < 0.5)) return null; return [+m[1], +m[2], +m[3]]; };
    var hexRgb2 = function (h) { var m = String(h || '').match(/^#([0-9a-f]{6})$/i); return m ? [0, 2, 4].map(function (i) { return parseInt(m[1].slice(i, i + 2), 16); }) : null; };
    var gap = function (a, b) { return a && b ? Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) : 999; };
    var secs = Array.prototype.slice.call(document.querySelectorAll('td[data-sec]'));
    var adj = { bar_fixed: null, footer_divider: null };
    var bar = document.querySelector('td[data-sec="callout"]');
    if (bar) {
      var bi = secs.indexOf(bar), nx = null;
      for (var q = bi + 1; q < secs.length && !nx; q++) nx = rgbOf(secs[q]);
      var bc = rgbOf(bar);
      adj.bar_gap = gap(bc, nx);
      if (nx && adj.bar_gap < 90) {
        var alts = String(bar.getAttribute('data-alt-bg') || '').split(',').filter(Boolean);
        for (var a = 0; a < alts.length; a++) {
          var pr = alts[a].split('/'), c = hexRgb2(pr[0]);
          if (c && gap(c, nx) >= 90) { bar.style.background = pr[0]; bar.style.color = pr[1] || ''; Array.prototype.forEach.call(bar.querySelectorAll('span'), function (sp) { sp.style.color = pr[1] || ''; }); adj.bar_fixed = pr[0]; adj.bar_gap = gap(c, nx); break; }
        }
      }
    }
    var foot = document.querySelector('td[data-sec="footer"]');
    if (foot) {
      var fi = secs.indexOf(foot), pv = null, pvEl = null;
      for (var r = fi - 1; r >= 0 && !pv; r--) { pv = rgbOf(secs[r]); pvEl = secs[r]; }
      var fc = rgbOf(foot);
      adj.footer_gap = gap(fc, pv);
      // t438u (the owner, Bite "Switch That Stuck": a white line under the wave): no hairline when a shaped transition (wave, slant...)
      // already joins the footer, or when the previous section and the footer are the same colour (the join is meant to be seamless)
      var shaped = false; for (var r2 = fi - 1; r2 >= 0; r2--) { var se = secs[r2]; var ds = se.getAttribute('data-sec'); if (ds === 'divider' && se.getAttribute('data-divider') === 'footer-contrast') continue; shaped = ds === 'transition' || !!se.getAttribute('data-transition'); break; }
      adj.footer_shaped = shaped;
      if (pv && fc && adj.footer_gap < 60 && !shaped && adj.footer_gap > 0) {
        var lumv = (fc[0] * 0.299 + fc[1] * 0.587 + fc[2] * 0.114) / 255;
        var bcol = bar ? rgbOf(bar) : null;
        var div = bcol && gap(bcol, fc) >= 90 ? bcol : (lumv < 0.5 ? [246, 242, 236] : [17, 17, 17]);
        var tr = document.createElement('tr'); var td = document.createElement('td');
        td.setAttribute('data-sec', 'divider'); td.setAttribute('data-divider', 'footer-contrast');
        td.style.cssText = 'background:rgb(' + fc.join(',') + ');height:1px;line-height:1px;font-size:0;padding:0 44px;'; td.innerHTML = '<div style="height:1px;background:rgba(' + (lumv < 0.5 ? '255,255,255,.28' : '0,0,0,.18') + ');font-size:0;line-height:1px;">&nbsp;</div>'; // t62: flush hairline, no floating stripe
        tr.appendChild(td);
        var frow = foot.parentNode; frow.parentNode.insertBefore(tr, frow);
        adj.footer_divider = 'rgb(' + div.join(',') + ')';
      }
    }
    qa.adjacent = adj;
    // t438u (the owner, Bite FAQ "PS: You might also love"): Shop Now buttons in side-by-side product cards share one baseline. A card
    // whose name / variant wraps to fewer lines gets the difference as top margin on its button, so every row's buttons line up.
    try {
      var aligned = 0;
      [].forEach.call(document.querySelectorAll('tr'), function (tr) {
        var cells = [].filter.call(tr.children, function (c) { return c.tagName === 'TD'; });
        if (cells.length < 2) return;
        var btns = cells.map(function (c) { var bs = c.querySelectorAll('a.btn'); return bs.length === 1 ? bs[0] : null; });
        if (btns.some(function (b) { return !b; })) return;
        var ct = cells.map(function (c) { return c.getBoundingClientRect().top; });
        if (Math.max.apply(null, ct) - Math.min.apply(null, ct) > 2) return; // stacked (mobile): nothing to align
        var tops = btns.map(function (b) { return b.getBoundingClientRect().top; }), mx = Math.max.apply(null, tops);
        btns.forEach(function (b, i) { var d = Math.round(mx - tops[i]); if (d >= 2 && d <= 200) { b.style.marginTop = ((parseFloat(b.style.marginTop) || 0) + d) + 'px'; b.setAttribute('data-baseline', String(d)); aligned++; } });
      });
      qa.cta_baseline = aligned;
    } catch (e) { qa.cta_baseline_error = String(e && e.message || e).slice(0, 80); }
  } catch (e) { qa.adjacent = { error: String(e && e.message || e).slice(0, 80) }; }
  // t57 v259 (audit #6, Taffy campaign-4 "Get Orange Dream icle"): every button label sits on ONE line, never a split word. Measured on the
  // real font: a wrapping label is set to nowrap; still wider than its box -> up to 2px smaller; still too wide -> the label is shortened
  // in code ("Shop Now" for a shop label, else its first two words). Each change is reported as qa.btn_fit (the gate reads it).
  qa.btn_fit = [];
  try {
    Array.prototype.forEach.call(document.querySelectorAll('a.btn'), function (a) {
      if (!a.getBoundingClientRect().width) return;
      var cs = getComputedStyle(a), fs0 = parseFloat(cs.fontSize) || 14;
      var lh = parseFloat(cs.lineHeight); if (!(lh > 0)) lh = fs0 * 1.3;
      var padV = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
      var lines = function () { return Math.round((a.getBoundingClientRect().height - padV) / lh); };
      var host = a.parentElement; while (host && getComputedStyle(host).display === 'inline') host = host.parentElement;
      var room = function () { if (!host) return 1e9; var hs = getComputedStyle(host); return host.clientWidth - (parseFloat(hs.paddingLeft) || 0) - (parseFloat(hs.paddingRight) || 0); };
      var over = function () { return a.getBoundingClientRect().width > room() + 0.5; };
      if (lines() <= 1 && !over()) return;
      var before = (a.textContent || '').replace(/\s+/g, ' ').trim(), fs = fs0, steps = 0;
      a.style.whiteSpace = 'nowrap'; a.style.wordBreak = 'normal'; a.style.overflowWrap = 'normal';
      while (over() && steps < 2) { fs -= 1; a.style.fontSize = fs + 'px'; steps++; }
      var to = before;
      if (over()) {
        a.style.fontSize = fs0 + 'px';
        var w = before.split(' ');
        to = /^(shop|buy|get|order|try)\b/i.test(before) || w.slice(0, 2).join(' ').length > 12 ? 'Shop Now' : w.slice(0, 2).join(' ');
        a.textContent = to;
        if (over()) { a.style.paddingLeft = '18px'; a.style.paddingRight = '18px'; }
      }
      qa.btn_fit.push({ from: before.slice(0, 40), to: to.slice(0, 40), smaller: steps, still_over: over() || lines() > 1 });
    });
  } catch (e) { qa.btn_fit_error = String(e && e.message || e).slice(0, 80); }
  window.__libQa = qa;
  return qa;
})();
`;
