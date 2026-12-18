// Site-level design facts (the owner t327u: brand palette must come from the SITE, never product imagery).
// - full-page homepage screenshot (the stored homepage shot is viewport-only 1440x900)
// - real button background colours with their labels (site CTA colour, e.g. Hiya red "Shop Before It's Gone")
// - CSS custom properties that hold colours, announcement/promo bar colour, header background
// - homepage pixel palette: dominant light ground + dominant saturated brand colours
import { withBrowser } from '../../browser.js';
import { putImage } from '../../images.js';

const PROBE_JS = `(() => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 20 && r.height > 10 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.2; };
  const btns = [];
  for (const el of document.querySelectorAll('a,button,input[type=submit]')) {
    const cs = getComputedStyle(el); const bg = cs.backgroundColor;
    const cls = (el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className) || '';
    const looksBtn = /btn|button/i.test(String(cls)) || el.tagName === 'BUTTON' || (cs.borderRadius && parseFloat(cs.borderRadius) >= 0 && bg && !/rgba\\(0, 0, 0, 0\\)|transparent/.test(bg) && parseFloat(cs.paddingLeft) >= 10);
    if (!looksBtn || !vis(el)) continue;
    if (/rgba\\(0, 0, 0, 0\\)|transparent/.test(bg)) continue;
    const r = el.getBoundingClientRect();
    btns.push({ bg, color: cs.color, text: (el.innerText || el.value || '').trim().slice(0, 40), area: Math.round(r.width * r.height), radius: cs.borderRadius });
  }
  const vars = {};
  for (const sheet of [document.documentElement, document.body]) { if (!sheet) continue; const cs = getComputedStyle(sheet);
    for (let i = 0; i < cs.length; i++) { const n = cs[i]; if (n.startsWith('--')) { const v = cs.getPropertyValue(n).trim(); if (/^(#|rgb|hsl)/.test(v) || /^\\d{1,3}\\s*,\\s*\\d{1,3}\\s*,\\s*\\d{1,3}$/.test(v)) vars[n] = v; } } }
  const bars = [];
  for (const el of document.querySelectorAll('body *')) { const r = el.getBoundingClientRect(); if (r.top > 160 || r.height < 18 || r.height > 90 || r.width < innerWidth * 0.8) continue;
    const bg = getComputedStyle(el).backgroundColor; if (/rgba\\(0, 0, 0, 0\\)|transparent/.test(bg)) continue; bars.push({ bg, top: Math.round(r.top), h: Math.round(r.height), text: (el.innerText || '').trim().slice(0, 60) }); }
  const header = document.querySelector('header'); const headerBg = header ? getComputedStyle(header).backgroundColor : null;
  return { buttons: btns.slice(0, 40), vars, bars: bars.slice(0, 6), headerBg, pageHeight: document.documentElement.scrollHeight };
})()`;

const PALETTE_JS = `async (src) => {
  const im = new Image(); await new Promise((res, rej) => { im.onload = res; im.onerror = rej; im.src = src; });
  const W = 180, H = Math.max(1, Math.round(W * im.naturalHeight / im.naturalWidth));
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(im, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data;
  const all = {}, sat = {}, light = {};
  const hex = (r, g, b) => '#' + [r, g, b].map((v) => (Math.round(v / 8) * 8 > 255 ? 255 : Math.round(v / 8) * 8).toString(16).padStart(2, '0')).join('');
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2]; const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const s = mx ? (mx - mn) / mx : 0; const l = (mx + mn) / 510; const k = hex(r, g, b);
    all[k] = (all[k] || 0) + 1;
    if (s > 0.35 && l > 0.25 && l < 0.85) sat[k] = (sat[k] || 0) + 1;
    if (l > 0.85) light[k] = (light[k] || 0) + 1;
  }
  const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([c, v]) => ({ c, share: +(v / (W * H)).toFixed(4) }));
  return { dominant: top(all, 8), saturated: top(sat, 10), light: top(light, 5), w: im.naturalWidth, h: im.naturalHeight };
}`;

export async function imagePalette(env, img) {
  return withBrowser(env, async (browser) => {
    const page = await browser.newPage();
    try {
      await page.setContent('<html><body></body></html>');
      return await page.evaluate(`(${PALETTE_JS})(${JSON.stringify(`data:${img.mime};base64,${img.b64}`)})`);
    } finally { try { await page.close(); } catch (e) { } }
  });
}

export async function siteDesignProbe(env, url) {
  return withBrowser(env, async (browser) => {
    const page = await browser.newPage();
    try {
      await page.setViewport({ width: 1440, height: 900 });
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
      try { await page.waitForNetworkIdle({ idleTime: 800, timeout: 10000 }); } catch (e) { }
      // scroll through the page so lazy sections load before the full-page shot
      await page.evaluate(`(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 700) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } window.scrollTo(0, 0); })()`);
      const facts = await page.evaluate(PROBE_JS);
      let full = null;
      try { const buf = await page.screenshot({ type: 'jpeg', quality: 70, fullPage: true }); full = await putImage(env, buf, 'image/jpeg'); } catch (e) { facts.full_error = String(e && e.message || e).slice(0, 120); }
      return { ...facts, home_full: full };
    } finally { try { await page.close(); } catch (e) { } }
  });
}

// Top-edge colour of several images in one browser session (hero band rule: prefer a subject-product photo whose top edge
// fits the brand palette). Returns { id: "#RRGGBB" | null }.
const TOP_JS = `async (list) => {
  const out = {};
  for (const it of list) {
    try {
      const im = new Image(); await new Promise((res, rej) => { im.onload = res; im.onerror = rej; im.src = it.src; });
      const w = 64, h = Math.max(8, Math.round(64 * im.naturalHeight / im.naturalWidth));
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(im, 0, 0, w, h);
      const rows = Math.max(2, Math.round(h * 0.06)); const d = x.getImageData(0, 0, w, rows).data;
      const sum = [0, 0, 0]; let n = 0;
      for (let q = 0; q < d.length; q += 4) { if (d[q + 3] < 40) continue; sum[0] += d[q]; sum[1] += d[q + 1]; sum[2] += d[q + 2]; n++; }
      // top-edge uniformity: share of top-strip pixels close to the strip average (a seamless band needs a uniform photo top),
      // plus how much of the top strip is "product" (pixels far from the average), which would be cut by the band edge.
      let close = 0; const avg = n ? sum.map((v) => v / n) : [0, 0, 0];
      for (let q = 0; q < d.length; q += 4) { if (d[q + 3] < 40) continue; const dd = Math.abs(d[q] - avg[0]) + Math.abs(d[q + 1] - avg[1]) + Math.abs(d[q + 2] - avg[2]); if (dd < 36) close++; }
      // seam score: compare the strip's left / centre / right thirds with each other. A photo whose top edge is one even
      // tone (even a dark textured one like Ridge W1) blends seamlessly; a top edge that changes across the width shows a seam.
      const third = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
      for (let yy = 0; yy < rows; yy++) for (let xx = 0; xx < w; xx++) {
        const q = (yy * w + xx) * 4; if (d[q + 3] < 40) continue;
        const t = third[Math.min(2, Math.floor(xx / (w / 3)))];
        t[0] += d[q]; t[1] += d[q + 1]; t[2] += d[q + 2]; t[3]++;
      }
      const av = third.map((t) => t[3] ? [t[0] / t[3], t[1] / t[3], t[2] / t[3]] : avg);
      let seam = 0;
      for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) seam = Math.max(seam, Math.abs(av[a][0] - av[b][0]) + Math.abs(av[a][1] - av[b][1]) + Math.abs(av[a][2] - av[b][2]));
      // t381u "studio ground": the bottom strip and the left / right edge columns are one even tone close to the top edge, so the
      // product floats on its own ground. Such a photo blends into a band on every side and the photo edge can never cut the
      // product off, which is what a hero needs (a tight crop or flat-lay with props fails both).
      const strip2 = (y0, y1, x0, x1) => { const dd = x.getImageData(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)).data; const a = [0, 0, 0]; let m = 0; for (let q = 0; q < dd.length; q += 4) { if (dd[q + 3] < 40) continue; a[0] += dd[q]; a[1] += dd[q + 1]; a[2] += dd[q + 2]; m++; } return m ? a.map((v) => v / m) : null; };
      const l1 = (a, b) => (a && b ? Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) : 999);
      const bot = strip2(h - rows, h, 0, w);
      const bl = strip2(h - rows, h, 0, Math.floor(w / 3)), bc = strip2(h - rows, h, Math.floor(w / 3), Math.floor(2 * w / 3)), br = strip2(h - rows, h, Math.floor(2 * w / 3), w);
      const bseam = Math.max(l1(bl, bc), l1(bc, br), l1(bl, br));
      const side = Math.max(l1(strip2(0, h, 0, 2), avg), l1(strip2(0, h, w - 2, w), avg));
      const ground = !!(n && seam <= 60 && l1(bot, avg) <= 110 && bseam <= 110 && side <= 70);
      // t57 v248 (the owner, Taffy C4 "blurry extreme close-up"): focus screen. At 384px wide, 8x8 tiles: a tile with real content
      // (grey stdev > 6) is soft when its mean Laplacian is under 2. A macro / shallow depth-of-field shot (most of the frame out of
      // focus) has >= 40% soft content tiles; sharp packshots and lifestyle photos sit under ~20%.
      let soft = false, blurShare = null;
      try {
        const W2 = 384, H2 = Math.max(8, Math.min(768, Math.round(384 * im.naturalHeight / im.naturalWidth)));
        const c2 = document.createElement('canvas'); c2.width = W2; c2.height = H2; const x2 = c2.getContext('2d', { willReadFrequently: true });
        x2.drawImage(im, 0, 0, W2, H2);
        const px = x2.getImageData(0, 0, W2, H2).data; const g = new Float32Array(W2 * H2);
        for (let q = 0, z = 0; q < px.length; q += 4, z++) g[z] = px[q] * 0.299 + px[q + 1] * 0.587 + px[q + 2] * 0.114;
        const G = 8, L = new Float64Array(G * G), S = new Float64Array(G * G), S2 = new Float64Array(G * G), N = new Float64Array(G * G);
        for (let yy = 1; yy < H2 - 1; yy++) for (let xx = 1; xx < W2 - 1; xx++) {
          const z = yy * W2 + xx, v = g[z];
          const t = Math.min(G - 1, Math.floor(yy * G / H2)) * G + Math.min(G - 1, Math.floor(xx * G / W2));
          L[t] += Math.abs(4 * v - g[z - 1] - g[z + 1] - g[z - W2] - g[z + W2]); S[t] += v; S2[t] += v * v; N[t]++;
        }
        let content = 0, blur = 0;
        for (let t = 0; t < G * G; t++) { if (!N[t]) continue; const m = S[t] / N[t], sd = Math.sqrt(Math.max(0, S2[t] / N[t] - m * m)); if (sd > 6) { content++; if (L[t] / N[t] < 2) blur++; } }
        blurShare = content ? +(blur / content).toFixed(2) : 0; soft = content >= 8 && blurShare >= 0.4;
      } catch (e) { }
      out[it.id] = n ? { soft, blur_share: blurShare, edge: '#' + sum.map((v) => Math.round(v / n).toString(16).padStart(2, '0')).join('').toUpperCase(), uniform: +(close / n).toFixed(3), seam: +seam.toFixed(1), bottom_seam: +bseam.toFixed(1), bottom_dist: +l1(bot, avg).toFixed(1), side_dist: +side.toFixed(1), ground } : null;
    } catch (e) { out[it.id] = null; }
  }
  return out;
}`;
export async function topEdgeColours(env, items) {
  if (!items.length) return {};
  return withBrowser(env, async (browser) => {
    const page = await browser.newPage();
    try {
      await page.setContent('<html><body></body></html>');
      // t57 v246: a few photos per call (each call serialises its own small string) instead of one string holding every photo
      const out = {};
      for (let i = 0; i < items.length; i += 6) Object.assign(out, await page.evaluate(`(${TOP_JS})(${JSON.stringify(items.slice(i, i + 6))})`));
      return out;
    } finally { try { await page.close(); } catch (e) { } }
  });
}
