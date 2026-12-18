// t386u: shared in-page logo fitting (emails, footer, pop-up, gift-page preview). See page.js for the rule description.
//   await window.__fitLogo(imgEl, bandRgb, { load })  ->  { kind, keyed, plate, decision, contrast, solid, bg }
// 1. analyse the logo; a flat light / dark / grey ground is keyed out (alpha), a real colour badge (lockup) or a photo-like image
//    is kept as stored and never recoloured; 2. ladder as stored -> white -> dark measured on pixels (alpha-weighted ink vs the
//    band, solid-block share), first >= 4.5:1 that is not a solid block wins; 3. v244: never a plate - otherwise the best of the three.
import { logoTool } from '../../logo-tool.js';
export const LOGO_FIT_SRC = String.raw`
window.__fitLogo = async function (lg, bgc, o) {
  o = o || {};
  var logoToolFn = (${logoTool.toString()});
  var hexOf = function (c) { return '#' + c.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); };
  var lumw = function (c) { var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  var crw = function (a, b) { var x = lumw(a), y = lumw(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  var loadImg = o.load || (async function (src) {
    var url = src;
    try { var r = await fetch(src, { mode: 'cors' }); if (r.ok) url = URL.createObjectURL(await r.blob()); } catch (e) { }
    return new Promise(function (res) { var im = new Image(); im.crossOrigin = 'anonymous'; im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = url; });
  });
  var inkOf = function (src, filt) {
    var W = 160, H = Math.max(16, Math.round(160 * src.naturalHeight / Math.max(1, src.naturalWidth)));
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H; var cx = cv.getContext('2d', { willReadFrequently: true });
    try { cx.filter = filt && filt !== 'none' ? filt : 'none'; } catch (e) { }
    cx.drawImage(src, 0, 0, W, H);
    var d = cx.getImageData(0, 0, W, H).data, sr = 0, sg = 0, sb = 0, sw = 0, vis = 0, solid = 0, tot = W * H;
    for (var q = 0; q < d.length; q += 4) {
      var a = d[q + 3] / 255; if (a < 0.05) continue;
      vis++; if (a > 0.92) solid++;
      sr += d[q] * a; sg += d[q + 1] * a; sb += d[q + 2] * a; sw += a;
    }
    return { ink: sw ? [sr / sw, sg / sw, sb / sw] : null, visible: vis / tot, solid: solid / tot };
  };
  // t57 v229 (the owner t458u, Nguyen: "the logos in all the emails seem a little blurry"): a canvas copy of the logo used to be drawn at
  // min(naturalWidth, 600) px. Nguyen's SVG is 70x30 intrinsic, so the keyed / brand-tinted PNG was 70px wide and then stretched to
  // ~140 CSS px on a 2x render (4x upscale = blur). Every canvas copy is now drawn at the logo's DISPLAY width x max(2, DPR) x 1.5
  // (SVGs re-rasterise as vectors at that size, rasters never shrink below their own pixels), capped at 1400px.
  var rasterW = function (im) {
    var nw = im.naturalWidth || 1, nh = im.naturalHeight || 1, ar = nw / nh, rc = lg.getBoundingClientRect();
    var shownW = Math.max(rc.width || 0, (rc.height || parseFloat(lg.style.height) || 60) * ar);
    if (!(shownW > 0)) shownW = 300;
    var need = Math.ceil(shownW * Math.max(2, window.devicePixelRatio || 1) * 1.5);
    return Math.max(16, Math.min(1400, Math.max(need, Math.min(nw, 1400))));
  };
  var rec = { kind: 'unknown', keyed: false, plate: false, bg: hexOf(bgc), view: window.innerWidth <= 600 ? 'mobile' : 'desktop' };
  // t57 v256 (the owner 1:56 PM): an AI-scene hero logo is judged at BUILD time against the scene's own measured pixels (src/logo-rules.js, heroScene):
  // the treatment is already on the <img> (data-logo-locked), so the in-page ladder must not redo it against a guessed band colour
  if (lg.getAttribute && lg.getAttribute('data-logo-locked') === '1') {
    rec.locked = true; rec.plate = lg.getAttribute('data-logo-plate') === '1'; rec.contrast = +(lg.getAttribute('data-logo-contrast') || 0); rec.solid = false; rec.kind = 'locked';
    rec.decision = 'measured on the scene pixels: ' + (lg.getAttribute('data-logo-treatment') || 'original') + ' (' + rec.contrast + ':1)' + (rec.plate ? ' - plate is a last resort (note)' : '');
    return rec;
  }
  var lim = await loadImg(lg.getAttribute('src'));
  if (!lim || !lim.naturalWidth) { rec.decision = 'logo did not load'; rec.contrast = 0; return rec; }
  var cur = lim;
  try {
    var cw = rasterW(lim), ch = Math.max(1, Math.round(lim.naturalHeight * cw / lim.naturalWidth)); rec.raster_w = cw; rec.natural_w = lim.naturalWidth;
    var kc = document.createElement('canvas'); kc.width = cw; kc.height = ch; var kx = kc.getContext('2d', { willReadFrequently: true }); kx.imageSmoothingEnabled = true; kx.imageSmoothingQuality = 'high'; kx.drawImage(lim, 0, 0, cw, ch);
    var kd = kx.getImageData(0, 0, cw, ch), kr = logoToolFn(kd.data, cw, ch, { key: true });
    rec.kind = kr.meta.kind;
    if (kr.out) {
      var oc = document.createElement('canvas'); oc.width = cw; oc.height = ch; oc.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(kr.out), cw, ch), 0, 0);
      var kim = await new Promise(function (res) { var im2 = new Image(); im2.onload = function () { res(im2); }; im2.onerror = function () { res(null); }; im2.src = oc.toDataURL('image/png'); });
      if (kim && kim.naturalWidth) { cur = kim; lg.src = kim.src; rec.keyed = true; }
    }
  } catch (e) { rec.kind = rec.kind === 'unknown' ? 'error' : rec.kind; }
  var badge = rec.kind === 'lockup' || rec.kind === 'complex';
  lg.style.background = ''; lg.style.padding = ''; lg.style.borderRadius = '';
  // t62: a badge / lockup is kept as stored only when it actually reads on its ground (Ridge's wordmark SVG was classed 'complex'
  // and shipped black-on-black in the footer); otherwise it goes white / dark like any logo, then onto a plate as the last resort
  var ladder = [['as stored', 'none'], ['white', 'brightness(0) invert(1)'], ['dark', 'brightness(0)']];
  var best = null;
  for (var lt = 0; lt < ladder.length; lt++) {
    var mi = inkOf(cur, ladder[lt][1]);
    var ratio = mi.ink ? crw(mi.ink, bgc) : 0;
    // t57 v244 (the owner t494u): a logo with real transparency around its artwork (Louisville's badge fills 74% of its box but the
    // corners are clear) is not an opaque block: white / dark only recolour the artwork, so it may take the ladder. Only a logo
    // whose box is (almost) fully opaque stays a block, because filtering it would paint a solid rectangle.
    var blk = !badge && mi.visible > 0.5 && mi.solid > 0.7 && mi.visible > 0.92;
    var cand = { name: ladder[lt][0], filter: ladder[lt][1], ratio: ratio, block: blk, ink: mi.ink };
    if (badge && lt === 0 && (ratio >= 3 || !mi.ink)) { best = cand; if (!mi.ink) best.ratio = 4.5; break; }
    if (!best || (!cand.block && (best.block || (cand.ratio > best.ratio + 0.01 && best.ratio < 4.5)))) best = cand;
    if (!blk && ratio >= 4.5) { best = cand; break; }
  }
  // t57 v244 (the owner t494u): never a plate or box behind a logo, and never a background change. A logo that reaches neither
  // 4.5:1 nor 3:1 (or is an opaque block) takes the best of the ladder as stored -> white -> dark, lighter or darker on its own ground.
  if (best.block || best.ratio < 3) {
    var pick = null;
    for (var pt = 0; pt < ladder.length; pt++) {
      var pm = inkOf(cur, ladder[pt][1]);
      var pc = { name: ladder[pt][0], filter: ladder[pt][1], ratio: pm.ink ? crw(pm.ink, bgc) : 0, block: false, ink: pm.ink };
      if (!pick || pc.ratio > pick.ratio + 0.01) pick = pc;
    }
    if (pick) best = pick;
  }
  rec.plate = false;
  lg.style.filter = best.filter;
  var decision = badge && best.name === 'as stored' ? 'badge kept as stored (' + rec.kind + ')' : (best.name === 'as stored' ? 'as stored (' + best.ratio.toFixed(2) + ':1 on band)' : (best.name.indexOf('white') === 0 ? 'white for contrast' : (best.name.indexOf('dark') === 0 ? 'black for contrast' : best.name)));
  if (rec.keyed) decision += ', ground removed';
  rec.decision = decision; rec.contrast = +best.ratio.toFixed(2); rec.solid = !!best.block;
  // t64 (the owner t425u): a monochrome dark header logo on a light hero takes the brand's own dark colour (Graza olive) instead of pure
  // black - only when that colour itself reads at >= 4.5:1 on the band. Colour badges, plated logos and footer logos never change.
  var br = o.brand;
  if (br && br.length === 3 && !rec.plate && !best.block && (best.name === 'as stored' || best.name === 'dark') && lumw(bgc) > 0.4 && crw(br, bgc) >= 4.5) {
    try {
      var tw = rasterW(cur), th = Math.max(1, Math.round(cur.naturalHeight * tw / cur.naturalWidth)); rec.tint_w = tw;
      var tc = document.createElement('canvas'); tc.width = tw; tc.height = th; var tx = tc.getContext('2d', { willReadFrequently: true }); tx.imageSmoothingEnabled = true; tx.imageSmoothingQuality = 'high';
      try { tx.filter = best.filter && best.filter !== 'none' ? best.filter : 'none'; } catch (e) { }
      tx.drawImage(cur, 0, 0, tw, th);
      var td = tx.getImageData(0, 0, tw, th), dd = td.data, nvis = 0, ncol = 0, ndark = 0;
      for (var p = 0; p < dd.length; p += 4) {
        if (dd[p + 3] < 128) continue; nvis++;
        var mx = Math.max(dd[p], dd[p + 1], dd[p + 2]), mn = Math.min(dd[p], dd[p + 1], dd[p + 2]);
        if (mx - mn > 40) ncol++; if (mx < 110) ndark++;
      }
      if (nvis > 50 && ncol / nvis < 0.04 && ndark / nvis > 0.6) {
        for (var q2 = 0; q2 < dd.length; q2 += 4) {
          if (!dd[q2 + 3]) continue;
          var l2 = Math.max(dd[q2], dd[q2 + 1], dd[q2 + 2]);
          if (l2 < 160) { dd[q2] = br[0]; dd[q2 + 1] = br[1]; dd[q2 + 2] = br[2]; }
        }
        tx.putImageData(td, 0, 0);
        lg.src = tc.toDataURL('image/png'); lg.style.filter = 'none';
        rec.tinted = hexOf(br); rec.contrast = +crw(br, bgc).toFixed(2); rec.decision = 'brand-tinted ' + rec.tinted + ' (' + rec.contrast + ':1 on band)';
      }
    } catch (e) { }
  }
  return rec;
};
`;
