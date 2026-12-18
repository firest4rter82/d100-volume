// Rebuild slice 2: the brand palette from PIXELS (the owner 8:01 PM rule 5). Sources come from the single label API (paletteSources():
// site screenshots weighted 3, then clean product fronts and lifestyle photos), sampled in ONE Browser page (canvas, 64px wide) and
// clustered in the Worker (k-means in CIE Lab, deterministic seeding). Scraped CSS variables, button colours and bar colours are not
// read. A uniform promo / announcement band at the very top of a screenshot is masked out by pixels (a seasonal sale colour never
// leads). The output has the shape tokens.js already reads from sitePalette(), so templates do not change.
import { contrast } from '../brand-palette.js';

export const PALETTE_V = 1;
export const SAMPLE_W = 64;
export const K = 8;

const hex2 = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
export const toHex = (r, g, b) => ('#' + hex2(r) + hex2(g) + hex2(b)).toUpperCase();
function lin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
export function rgbToLab(r, g, b) {
  const R = lin(r), G = lin(g), B = lin(b);
  let x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047, y = R * 0.2126 + G * 0.7152 + B * 0.0722, z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  x = f(x); y = f(y); z = f(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const chroma = (lab) => Math.hypot(lab[1], lab[2]);
const hueOf = (lab) => { const h = Math.atan2(lab[2], lab[1]) * 180 / Math.PI; return h < 0 ? h + 360 : h; };
const hueDist = (a, b) => { const d = Math.abs(a - b); return Math.min(d, 360 - d); };

// rows to skip at the top of a screenshot: a uniform band (<= 9% of the height) whose colour differs clearly from the rows below it
export function promoBandRows(px) {
  const { w, h, data } = px; if (!w || !h) return 0;
  const rowMean = (y) => { let r = 0, g = 0, b = 0; for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; r += data[i]; g += data[i + 1]; b += data[i + 2]; } return [r / w, g / w, b / w]; };
  const d = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  const top = rowMean(0); let y = 1; const max = Math.max(1, Math.floor(h * 0.09));
  while (y < max && d(rowMean(y), top) < 30) y++;
  if (y >= max) return 0; // not a thin band
  const below = rowMean(Math.min(h - 1, y + 2));
  return d(below, top) > 60 && y >= 2 ? y : 0;
}

// deterministic k-means over weighted Lab points (farthest-point seeding from the heaviest point)
export function kmeans(points, k = K, iters = 12) {
  if (!points.length) return [];
  const c = []; let best = points.reduce((a, p) => (p.w > a.w ? p : a), points[0]); c.push(best.lab.slice());
  while (c.length < k) {
    let far = null, fd = -1;
    for (const p of points) { let m = Infinity; for (const q of c) { const dd = (p.lab[0] - q[0]) ** 2 + (p.lab[1] - q[1]) ** 2 + (p.lab[2] - q[2]) ** 2; if (dd < m) m = dd; } if (m * p.w > fd) { fd = m * p.w; far = p; } }
    if (!far || fd <= 0) break; c.push(far.lab.slice());
  }
  let asg = new Array(points.length).fill(0);
  for (let it = 0; it < iters; it++) {
    points.forEach((p, i) => { let m = Infinity, j0 = 0; c.forEach((q, j) => { const dd = (p.lab[0] - q[0]) ** 2 + (p.lab[1] - q[1]) ** 2 + (p.lab[2] - q[2]) ** 2; if (dd < m) { m = dd; j0 = j; } }); asg[i] = j0; });
    const acc = c.map(() => [0, 0, 0, 0]);
    points.forEach((p, i) => { const a = acc[asg[i]]; a[0] += p.lab[0] * p.w; a[1] += p.lab[1] * p.w; a[2] += p.lab[2] * p.w; a[3] += p.w; });
    acc.forEach((a, j) => { if (a[3] > 0) c[j] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; });
  }
  const out = c.map(() => ({ w: 0, shot: 0, rgb: [0, 0, 0], n: 0 }));
  points.forEach((p, i) => { const o = out[asg[i]]; o.w += p.w; if (p.shot) o.shot += p.w; o.rgb[0] += p.rgb[0] * p.w; o.rgb[1] += p.rgb[1] * p.w; o.rgb[2] += p.rgb[2] * p.w; o.n++; });
  return out.map((o, j) => ({ lab: c[j], w: o.w, shot: o.shot, n: o.n, hex: o.w ? toHex(o.rgb[0] / o.w, o.rgb[1] / o.w, o.rgb[2] / o.w) : toHex(0, 0, 0) })).filter((x) => x.w > 0);
}

function pointsOf(px, weight, shot, maxPts = 3000) {
  const { w, h, data } = px; const skip = shot ? promoBandRows(px) : 0;
  const total = w * (h - skip); const step = Math.max(1, Math.floor(total / maxPts)); const pts = [];
  // screenshot pixels: flat UI areas (header bars, buttons, page ground) count fully; textured areas (the product / lifestyle photos shown
  // on the page) count 0.05, so a big hero photo never outweighs the site's own interface colours
  const flatAt = (i) => { const o = i * 4; let d = 0; for (const j of [i + 1, i + w, i - 1, i - w]) { if (j < 0 || j >= w * h || (j % w === 0 && j === i + 1) ) continue; const q = j * 4; d = Math.max(d, Math.abs(data[o] - data[q]) + Math.abs(data[o + 1] - data[q + 1]) + Math.abs(data[o + 2] - data[q + 2])); } return d < 18; };
  for (let i = skip * w; i < w * h; i += step) { const o = i * 4; if (data[o + 3] < 128) continue; const rgb = [data[o], data[o + 1], data[o + 2]]; pts.push({ rgb, lab: rgbToLab(rgb[0], rgb[1], rgb[2]), w: shot && !flatAt(i) ? 0.05 : 1, shot }); }
  const tw = pts.reduce((a, p) => a + p.w, 0) || 1;
  for (const p of pts) p.w = weight * p.w / tw;
  return { pts, skip };
}


// ---- accent (button) colour from the screenshot's UI shapes (the owner follow-up, Dec 15 9:56 PM) ----
// Buttons, pills and bars are solid-colour shapes. Connected components of near-identical pixels are found on the screenshot
// (promo band masked). A component is UI when it fills most of its box (>= 0.55) and is not a hairline. Wide bars (>= 50% of the
// width) are header / footer / announcement bars; compact wide shapes (aspect 1.6-14, 1.5%-45% of the width, >= 3 rows) are buttons.
// The accent is a saturated button whose hue differs from the site's bars / dominant colour (Nguyen's pink SHOP NOW next to its blue
// header); otherwise the largest chromatic button; otherwise the site bars' own colour. Product photos never decide the accent.
export const SHOT_W = 320;
const hsv = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return { s: mx ? (mx - mn) / mx : 0, v: mx / 255 }; };
const median = (a) => { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
export function uiShapes(px) {
  const { w, h, data } = px; if (!w || !h) return { bars: [], buttons: [], skip: 0 };
  const skip = promoBandRows(px);
  const seen = new Uint8Array(w * h); const comps = []; const stack = new Int32Array(w * h);
  for (let y0 = skip; y0 < h; y0++) for (let x0 = 0; x0 < w; x0++) {
    const s0 = y0 * w + x0; if (seen[s0]) continue;
    const o0 = s0 * 4; seen[s0] = 1;
    if (data[o0 + 3] < 128) continue;
    let sp = 0; stack[sp++] = s0; const pts = [];
    while (sp) {
      const i = stack[--sp]; pts.push(i); const x = i % w, y = (i / w) | 0; const o = i * 4;
      for (let k = 0; k < 4; k++) {
        const xx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), yy = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (xx < 0 || yy < skip || xx >= w || yy >= h) continue;
        const j = yy * w + xx; if (seen[j]) continue; const q = j * 4;
        if (data[q + 3] >= 128 && Math.abs(data[q] - data[o0]) + Math.abs(data[q + 1] - data[o0 + 1]) + Math.abs(data[q + 2] - data[o0 + 2]) < 36) { seen[j] = 1; stack[sp++] = j; }
      }
    }
    if (pts.length < 12) continue;
    let x1 = w, x2 = 0, y1 = h, y2 = 0; const rs = [], gs = [], bs = [];
    for (const i of pts) { const x = i % w, y = (i / w) | 0; if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; rs.push(data[i * 4]); gs.push(data[i * 4 + 1]); bs.push(data[i * 4 + 2]); }
    const bw = x2 - x1 + 1, bh = y2 - y1 + 1; const fill = pts.length / (bw * bh);
    const rgb = [median(rs), median(gs), median(bs)]; const { s, v } = hsv(...rgb); const lab = rgbToLab(...rgb);
    comps.push({ n: pts.length, rgb, hex: toHex(...rgb), bw, bh, fill, s, v, C: chroma(lab), H: hueOf(lab), L: lab[0] });
  }
  const ui = comps.filter((c) => c.fill >= 0.55 && c.bh >= 2);
  const bars = ui.filter((c) => c.bw >= w * 0.5 && c.bh <= h * 0.25).sort((a, b) => b.n - a.n);
  const buttons = ui.filter((c) => c.bw < w * 0.5 && c.bw >= w * 0.015 && c.bh >= Math.max(4, Math.round(h * 0.025)) && c.n >= w * h * 0.0015 && c.bw / c.bh >= 1.6 && c.bw / c.bh <= 14).sort((a, b) => b.n - a.n);
   return { bars, buttons, skip };
}
const chromatic = (c) => c.C >= 24 && c.L > 15 && c.L < 95;
export function accentFromScreenshot(shots, dominantHex) {
  const bars = [], buttons = [];
  for (const px of shots) { const r = uiShapes(px); bars.push(...r.bars); buttons.push(...r.buttons); }
  const btn = buttons.filter(chromatic);
  const site = [...bars.filter(chromatic)];
  const refHues = site.map((c) => c.H);
  if (dominantHex) { const [r, g, b] = [1, 3, 5].map((i) => parseInt(dominantHex.slice(i, i + 2), 16)); refHues.push(hueOf(rgbToLab(r, g, b))); }
  const differs = (c) => refHues.length > 0 && refHues.every((H) => hueDist(H, c.H) >= 30);
  const accentBtn = btn.filter(differs).sort((a, b) => b.n - a.n)[0];
  if (accentBtn) return { hex: accentBtn.hex, why: 'saturated button whose hue differs from the site bars / brand colour', buttons: btn };
  if (btn[0]) return { hex: btn[0].hex, why: 'largest chromatic button in the screenshot', buttons: btn };
  const bar = bars.filter(chromatic)[0];
  if (bar) return { hex: bar.hex, why: 'site bar colour (no chromatic button found)', buttons: btn };
  const neutralBtn = buttons.filter((c) => !chromatic(c) && c.L < 45).sort((a, b) => b.n - a.n)[0];
  if (neutralBtn) return { hex: neutralBtn.hex, why: 'dark neutral button in the screenshot', buttons: btn };
  return { hex: null, why: null, buttons: btn };
}
// no screenshot: product photos never decide the accent. Dark / neutral from the flat (plain background) pixels, else near-black.
export function neutralAccent(sources) {
  const pts = [];
  for (const s of sources) { if (!s || !s.pixels || s.role === 'screenshot') continue; pts.push(...pointsOf(s.pixels, 1, true).pts.filter((p) => p.w > 0)); }
  if (!pts.length) return '#111111';
  const cl = kmeans(pts, 6).map((x) => ({ ...x, L: x.lab[0], C: chroma(x.lab) }));
  const dark = cl.filter((x) => x.C < 14 && x.L < 45).sort((a, b) => b.w - a.w);
  return dark[0] ? dark[0].hex : '#111111';
}
// SVG logos: the browser rasterises them like any image; when that fails, the fill / stroke colours written in the SVG are read.
const NAMED = { white: '#FFFFFF', black: '#000000', red: '#FF0000', blue: '#0000FF', green: '#008000', pink: '#FFC0CB' };
export function isSvg(bytes) { if (!bytes || !bytes.length) return false; const head = new TextDecoder().decode(bytes.subarray(0, 400)).trim().toLowerCase(); return head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg')); }
export function svgLogoColour(bytes) {
  if (!isSvg(bytes)) return null;
  const txt = new TextDecoder().decode(bytes.subarray(0, 400000));
  const cols = [];
  for (const m of txt.matchAll(/(?:fill|stroke|stop-color)\s*[:=]\s*["']?\s*(#[0-9a-f]{3,6}|[a-z]+)/gi)) {
    let c = m[1].toLowerCase(); if (c === 'none' || c === 'transparent' || c === 'currentcolor' || c === 'inherit') continue;
    if (NAMED[c]) c = NAMED[c]; c = c.toLowerCase(); if (!/^#[0-9a-f]{3,6}$/.test(c)) continue;
    if (c.length === 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
    cols.push(c.toUpperCase());
  }
  if (!cols.length) return /<path|<polygon|<rect|<circle/i.test(txt) ? '#000000' : null; // SVG default fill is black
  const count = new Map(); for (const c of cols) count.set(c, (count.get(c) || 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1])[0][0];
}

// sources: [{ pixels:{w,h,data}, weight, role:'screenshot'|'product'|'lifestyle' }], logo: {w,h,data} | null; logoFallback: colour read from SVG markup when the logo could not be rasterised
export function paletteFromPixels(sources = [], logo = null, logoFallback = null) {
  const all = []; const masked = [];
  for (const s of sources) { if (!s || !s.pixels) continue; const r = pointsOf(s.pixels, s.weight || 1, s.role === 'screenshot'); if (r.skip) masked.push(r.skip); all.push(...r.pts); }
  const hasShot = all.some((p) => p.shot);
  const cl = kmeans(all, K).map((x) => ({ ...x, L: x.lab[0], C: chroma(x.lab), H: hueOf(x.lab) }));
  const W = cl.reduce((a, x) => a + x.w, 0) || 1; const SW = cl.reduce((a, x) => a + x.shot, 0) || 1;
  for (const x of cl) { x.share = +(x.w / W).toFixed(4); x.shot_share = +(x.shot / SW).toFixed(4); }
  const sources_ = { from: 'pixels', screenshot: hasShot, promo_band_masked: masked.length > 0 };
  const lights = cl.filter((x) => x.L > 86).sort((a, b) => (hasShot ? b.shot - a.shot : b.w - a.w));
  const ground = lights.length ? lights[0].hex : '#FFFFFF';
  sources_.ground = lights.length ? (hasShot ? 'screenshot light ground (pixels)' : 'image light ground (pixels)') : 'default white';
  const sats = cl.filter((x) => x.C > 22 && x.L > 25 && x.L < 88 && (!hasShot || x.shot_share >= 0.01)).sort((a, b) => (hasShot ? b.shot - a.shot : b.w - a.w));
  let dominant = sats[0] ? sats[0].hex : null;
  if (dominant) sources_.dominant = hasShot ? 'screenshot pixels (largest brand colour)' : 'product / lifestyle pixels';
  let cta = null, accent = null;
  if (hasShot) {
    const acc = accentFromScreenshot(sources.filter((x) => x && x.pixels && x.role === 'screenshot').map((x) => x.pixels), dominant);
    accent = acc.hex; cta = acc.hex || (sats[0] ? sats[0].hex : null);
    sources_.cta = acc.hex ? acc.why : (cta ? 'dominant brand colour (no button / bar shape found)' : 'none');
    sources_.accent_buttons = acc.buttons.slice(0, 6).map((b) => b.hex);
  } else {
    // no screenshot: never a product-photo colour. Dark / neutral from flat pixels.
    cta = neutralAccent(sources); accent = cta; sources_.cta = 'no screenshot: dark / neutral from flat pixels (never product colours)';
    // a saturated product colour (Ridge red) never leads the brand palette without a screenshot; a muted product tone may stay
    if (dominant && sats[0].C > 40) { dominant = null; sources_.dominant = 'no screenshot: saturated product colour not used as the brand colour'; }
  }
  let logoHex = null;
  if (logo) {
    const lp = pointsOf(logo, 1, false).pts;
    const all4 = kmeans(lp, 4).map((x) => ({ ...x, C: chroma(x.lab), L: x.lab[0] }));
    const lc = all4.filter((x) => x.L < 92).sort((a, b) => b.C * b.w - a.C * a.w);
    if (lc[0]) { logoHex = lc[0].hex; sources_.logo = 'logo pixels'; }
    else if (all4.length) { logoHex = all4.sort((a, b) => b.w - a.w)[0].hex; sources_.logo = 'logo pixels (light logo)'; }
  }
  if (!logoHex && logoFallback) { logoHex = logoFallback; sources_.logo = 'SVG logo colours (markup)'; }
  const darks = cl.filter((x) => x.L < 40).sort((a, b) => a.L - b.L).map((x) => x.hex);
  const ink = [logoHex, ...darks, '#111111'].find((c) => c && contrast(c, ground) >= 4.5) || '#111111';
  return { v: PALETTE_V, from: 'pixels', logo: logoHex, dominant, cta, accent, ground, ink, button_colours: sats.map((x) => x.hex).slice(0, 5), saturated: sats.slice(0, 6).map((x) => ({ c: x.hex, share: x.share })), clusters: cl.map((x) => ({ c: x.hex, share: x.share, shot: x.shot_share, L: +x.L.toFixed(1), C: +x.C.toFixed(1) })), sources: sources_ };
}

// Browser-side sampler: data URLs -> downscaled RGBA arrays (one page for every source)
export const PIXELS_JS = 'async function (items) { const urls = items.map(function (x) { return x[0]; }); const out = []; for (let k = 0; k < urls.length; k++) { const u = urls[k]; try { const im = new Image(); im.src = u; await im.decode(); const W = items[k][1] || 64; const w = Math.min(W, im.naturalWidth || W); const h = Math.max(1, Math.round((im.naturalHeight || w) * w / (im.naturalWidth || w))); const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.drawImage(im, 0, 0, w, h); out.push({ w: w, h: h, data: Array.from(x.getImageData(0, 0, w, h).data) }); } catch (e) { out.push(null); } } return out; }';

// Worker entry: index (label API) + blobs (image_id -> {bytes, mime}) -> palette. withBrowser is injected (design/library/browser pool).
export async function computePalette(env, index, blobs, { withBrowser, fetchBlob = null } = {}) {
  const srcs = index.paletteSources().slice(0, 10);
  const logoLink = (index.manifest.links || []).find((l) => l.role === 'logo');
  const want = [...srcs.map((s) => s.image_id), ...(logoLink ? [logoLink.image_id] : [])];
  const roleOf = (id) => ((index.manifest.links || []).find((l) => l.image_id === id) || {}).role;
  const urls = [];
  for (const id of want) { let b = blobs.get(id); if (!b && fetchBlob) b = await fetchBlob(id).catch(() => null); urls.push(b ? 'data:' + (isSvg(b.bytes) ? 'image/svg+xml' : (b.mime && /^image\//.test(b.mime) ? b.mime : 'image/jpeg')) + ';base64,' + b64(b.bytes) : null); }
  const live = urls.map((u, i) => [u, i, roleOf(want[i]) === 'screenshot' ? SHOT_W : SAMPLE_W]).filter((x) => x[0]);
  if (!live.length || !withBrowser) return { error: 'no palette source', from: 'pixels' };
  const px = await withBrowser(env, async (browser) => { const page = await browser.newPage(); try { await page.setContent('<html><body></body></html>'); return await page.evaluate('(' + PIXELS_JS + ')(' + JSON.stringify(live.map((x) => [x[0], x[2]])) + ')'); } finally { try { await page.close(); } catch (e) { } } });
  const byIdx = new Map(live.map((x, j) => [x[1], px[j]]));
  const sources = srcs.map((s, i) => ({ pixels: byIdx.get(i), weight: s.weight, role: roleOf(s.image_id) })).filter((s) => s.pixels);
  const logoBlob = logoLink ? blobs.get(logoLink.image_id) : null;
  return paletteFromPixels(sources, logoLink ? byIdx.get(want.length - 1) : null, logoBlob ? svgLogoColour(logoBlob.bytes) : null);
}
function b64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); }
