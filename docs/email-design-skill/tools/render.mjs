#!/usr/bin/env node
// render.mjs v2: render an HTML email to a full-length 2x PNG + section slices and run an automated defect audit.
// Works with Playwright or Puppeteer (puppeteer / puppeteer-core), whichever is installed.
//
// RENDER + AUDIT
//   node render.mjs email.html [--tag i1] [--out qa] [--width 600] [--scale 2] [--slice 900]
//                              [--selector .email] [--chrome /path/to/chrome] [--min-font 11]
//                              [--mobile [shrink|reflow]]
//   --mobile shrink  (default when the flag is bare) also renders a 390px phone view the way Gmail/Apple Mail show
//                    a non-responsive 600px email: the whole layout scaled to fit. Files: <tag>-m-full.png, <tag>-m-0.jpg ...
//   --mobile reflow  renders with a real 390px viewport so your @media rules fire (use if the email is responsive).
//   Outputs: <out>/<tag>-full.png, <tag>-0.jpg, -1.jpg ... (slice height in CSS px) + a JSON report on stdout.
//   Exit code 2 if any blocking audit list is non-empty (so it can gate CI / your own checklist).
//
// HELPERS
//   node render.mjs --sample hero.jpg [--edge top|bottom|all] [--ink "#1F2A22"]
//        prints the photo's edge colour (hero band). With --ink it also prints the band lightened only as far as
//        needed to reach 4.5:1 contrast with that ink colour.
//   node render.mjs --palette hero.jpg          prints the 6 dominant colours (quantised) with share %
//   node render.mjs --sheet img1.jpg img2.jpg dir/ [--out sheet.jpg] [--cols 5] [--cell 300]
//        contact sheet of candidate images, each labelled with filename and natural size, flagged if < 800px wide
//   node render.mjs --bake hero.jpg --band "#4A3B2E" --paper "#FFF8EF" [--top 0.18] [--bottom 0.22] [--width 1200] [--out hero-baked.jpg]
//        bakes the hero blend INTO the JPEG (top edge fades from the band colour, bottom fades into the next section colour).
//        Do this for live sends: CSS masks/gradients over images are not supported in Gmail/Outlook, a baked file is.
//   node render.mjs --wave "#topColour" "#bottomColour" [--style wave|scallop|slant|arch] [--h 60] [--out wave.png]
//        section-transition divider as a hosted-safe 1200px PNG (opaque, both colours filled, so no seams). Inline SVG is stripped by Gmail.
//   node render.mjs --contrast "#1F2A22" "#F6C945"       WCAG contrast ratio of two colours (no browser needed)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const argv = process.argv.slice(2);
const FLAGS_WITH_VALUE = new Set(['tag', 'out', 'width', 'scale', 'slice', 'selector', 'chrome', 'min-font', 'sample', 'edge', 'ink', 'palette', 'cols', 'cell', 'bake', 'band', 'paper', 'top', 'bottom', 'style', 'h']);
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const has = (k) => argv.includes(`--${k}`);
const positional = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && FLAGS_WITH_VALUE.has(argv[i - 1].replace(/^--/, '')) && argv[i - 1].startsWith('--')));

// ---------- colour maths (no browser) ----------
const hexToRgb = (h) => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map((c) => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgbToHex = (r) => '#' + r.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
function lightenUntil(bandRgb, inkRgb, min = 4.5, toward = [255, 249, 240]) {
  let t = 0, c = bandRgb;
  while (ratio(c, inkRgb) < min && t < 1) { t += 0.02; c = bandRgb.map((v, i) => v + (toward[i] - v) * t); }
  return { rgb: c, mix: +t.toFixed(2), ratio: +ratio(c, inkRgb).toFixed(2) };
}

async function launch() {
  const executablePath = opt('chrome', process.env.CHROME_PATH);
  const args = ['--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files'];
  try {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch({ args, ...(executablePath ? { executablePath } : {}) });
    return { lib: 'playwright', browser, newPage: async (vp) => browser.newPage({ viewport: vp.viewport, deviceScaleFactor: vp.scale }) };
  } catch (e) {
    if (e.code !== 'ERR_MODULE_NOT_FOUND' && !/Cannot find package/.test(e.message)) throw e;
  }
  let pp;
  try { pp = (await import('puppeteer')).default; }
  catch { pp = (await import('puppeteer-core')).default; }
  const browser = await pp.launch({ args, ...(executablePath ? { executablePath } : {}) });
  return {
    lib: 'puppeteer', browser,
    newPage: async (vp) => { const p = await browser.newPage(); await p.setViewport({ ...vp.viewport, deviceScaleFactor: vp.scale }); return p; },
  };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dataUrl = (img) => 'data:image/' + (path.extname(img).slice(1).toLowerCase().replace('jpg', 'jpeg') || 'jpeg') + ';base64,' + fs.readFileSync(img).toString('base64');

// ---------- sample / palette ----------
async function sample(img) {
  const { browser, newPage } = await launch();
  const page = await newPage({ viewport: { width: 400, height: 400 }, scale: 1 });
  const edge = opt('edge', 'top');
  const hex = await page.evaluate(async ({ data, edge }) => {
    const im = new Image(); im.src = data; await im.decode();
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0);
    const W = c.width, H = c.height, band = Math.max(2, Math.round(H * 0.04));
    const regions = edge === 'bottom' ? [[0, H - band, W, band]] : edge === 'all'
      ? [[0, 0, W, band], [0, H - band, W, band], [0, 0, band, H], [W - band, 0, band, H]] : [[0, 0, W, band]];
    let r = 0, gr = 0, b = 0, n = 0;
    for (const [x, y, w, h] of regions) {
      const d = g.getImageData(x, y, w, h).data;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; gr += d[i + 1]; b += d[i + 2]; n++; }
    }
    const to = (v) => Math.round(v / n).toString(16).padStart(2, '0');
    return '#' + to(r) + to(gr) + to(b);
  }, { data: dataUrl(img), edge });
  console.log(hex);
  const ink = opt('ink');
  if (ink) {
    const cur = ratio(hexToRgb(hex), hexToRgb(ink));
    if (cur >= 4.5) console.log(`ink ${ink} on ${hex} = ${cur.toFixed(2)}:1 (ok, use the sampled band as is)`);
    else { const r = lightenUntil(hexToRgb(hex), hexToRgb(ink)); console.log(`ink ${ink} on ${hex} = ${cur.toFixed(2)}:1 (too low). Lightened band: ${rgbToHex(r.rgb)} (mix ${r.mix}, ${r.ratio}:1)`); }
  }
  await browser.close();
}
async function palette(img) {
  const { browser, newPage } = await launch();
  const page = await newPage({ viewport: { width: 400, height: 400 }, scale: 1 });
  const out = await page.evaluate(async (data) => {
    const im = new Image(); im.src = data; await im.decode();
    const s = 120, c = document.createElement('canvas'); c.width = s; c.height = Math.round(s * im.naturalHeight / im.naturalWidth);
    const g = c.getContext('2d'); g.drawImage(im, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height).data, bins = new Map();
    for (let i = 0; i < d.length; i += 4) { const k = [d[i] >> 4, d[i + 1] >> 4, d[i + 2] >> 4].join(','); const b = bins.get(k) || { n: 0, r: 0, g: 0, b: 0 }; b.n++; b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2]; bins.set(k, b); }
    const total = d.length / 4;
    return [...bins.values()].sort((a, b) => b.n - a.n).slice(0, 6).map((b) => ({ rgb: [b.r / b.n, b.g / b.n, b.b / b.n], pct: +(100 * b.n / total).toFixed(1) }));
  }, dataUrl(img));
  for (const o of out) console.log(rgbToHex(o.rgb), o.pct + '%');
  await browser.close();
}

// ---------- bake hero blend ----------
async function bake(img) {
  const band = opt('band'), paper = opt('paper');
  if (!band || !paper) { console.error('--bake needs --band and --paper'); process.exit(1); }
  const { browser, newPage } = await launch();
  const page = await newPage({ viewport: { width: 400, height: 400 }, scale: 1 });
  const url = await page.evaluate(async ({ data, band, paper, top, bottom, W }) => {
    const im = new Image(); im.src = data; await im.decode();
    const c = document.createElement('canvas'); c.width = W; c.height = Math.round(W * im.naturalHeight / im.naturalWidth);
    const g = c.getContext('2d'); g.drawImage(im, 0, 0, c.width, c.height);
    const grad = (y0, y1, col, a0, a1) => { const gr = g.createLinearGradient(0, y0, 0, y1); const rgb = col; gr.addColorStop(0, rgb + Math.round(a0 * 255).toString(16).padStart(2, '0')); gr.addColorStop(0.5, rgb + Math.round((a0 + a1) / 2 * 0.45 * 255).toString(16).padStart(2, '0')); gr.addColorStop(1, rgb + Math.round(a1 * 255).toString(16).padStart(2, '0')); g.fillStyle = gr; g.fillRect(0, Math.min(y0, y1), c.width, Math.abs(y1 - y0)); };
    if (top > 0) grad(0, c.height * top, band, 1, 0);
    if (bottom > 0) grad(c.height * (1 - bottom), c.height, paper, 0, 1);
    return c.toDataURL('image/jpeg', 0.9);
  }, { data: dataUrl(img), band, paper, top: +opt('top', 0.18), bottom: +opt('bottom', 0.22), W: +opt('width', 1200) });
  const out = opt('out', img.replace(/\.\w+$/, '') + '-baked.jpg');
  fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); console.log('wrote ' + out);
  await browser.close();
}

// ---------- section divider PNG ----------
async function wave(top, bottom) {
  const style = opt('style', 'wave'), h = +opt('h', 60), out = opt('out', `${style}-${top.replace('#', '')}-${bottom.replace('#', '')}.png`);
  const W = 600;
  const paths = {
    wave: `M0 ${h * 0.55} C ${W * 0.17} ${h * 0.05}, ${W * 0.33} ${h * 0.05}, ${W * 0.5} ${h * 0.5} S ${W * 0.83} ${h * 0.95}, ${W} ${h * 0.45} V ${h} H0 Z`,
    arch: `M0 ${h * 0.7} Q ${W / 2} ${-h * 0.3} ${W} ${h * 0.7} V ${h} H0 Z`,
    slant: `M0 ${h * 0.75} L ${W} ${h * 0.15} V ${h} H0 Z`,
    scallop: (() => { const r = 30, n = Math.ceil(W / (2 * r)); let d = `M0 ${h} V ${h * 0.45} `; for (let i = 0; i < n; i++) d += `a ${r} ${r} 0 0 1 ${2 * r} 0 `; return d + `V ${h} Z`; })(),
  };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}"><rect width="${W}" height="${h}" fill="${top}"/><path d="${paths[style]}" fill="${bottom}"/></svg>`;
  const { browser, newPage } = await launch();
  const page = await newPage({ viewport: { width: W, height: h }, scale: 2 });
  await page.setContent(`<body style="margin:0">${svg}</body>`);
  await page.screenshot({ path: out, clip: { x: 0, y: 0, width: W, height: h } });
  await browser.close(); console.log(`wrote ${out} (${W * 2}x${h * 2}; display at width=600 height=${h})`);
}

// ---------- contact sheet ----------
async function sheet(inputs) {
  const files = [];
  for (const p of inputs) {
    if (fs.existsSync(p) && fs.statSync(p).isDirectory()) fs.readdirSync(p).filter((f) => /\.(jpe?g|png|webp|gif|svg)$/i.test(f)).sort().forEach((f) => files.push(path.join(p, f)));
    else if (fs.existsSync(p)) files.push(p);
  }
  if (!files.length) { console.error('no images found'); process.exit(1); }
  const cols = +opt('cols', 5), cell = +opt('cell', 300), out = opt('out', 'sheet.jpg');
  const items = files.map((f) => `<figure><img src="${pathToFileURL(path.resolve(f)).href}" onload="this.nextElementSibling.dataset.w=this.naturalWidth;this.nextElementSibling.dataset.h=this.naturalHeight;this.nextElementSibling.textContent=this.naturalWidth+'x'+this.naturalHeight+(this.naturalWidth<800?'  LOW-RES':'')+(this.naturalHeight/this.naturalWidth>1.65?'  TALL':'')+(this.naturalWidth/this.naturalHeight>2?'  WIDE':'')"><figcaption></figcaption><b>${path.basename(f)}</b></figure>`).join('');
  const html = `<!doctype html><meta charset=utf-8><style>body{margin:0;background:#ddd;font:11px/1.3 Arial,sans-serif}main{display:grid;grid-template-columns:repeat(${cols},${cell}px);gap:8px;padding:8px}figure{margin:0;background:#fff;padding:6px}img{width:${cell - 12}px;height:${cell - 12}px;object-fit:contain;background:repeating-conic-gradient(#eee 0 25%,#fff 0 50%) 50%/16px 16px}figcaption{color:#b00;font-weight:700;margin-top:4px}b{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}</style><main>${items}</main>`;
  const tmp = path.resolve('.sheet-tmp.html'); fs.writeFileSync(tmp, html);
  const { browser, newPage } = await launch();
  const page = await newPage({ viewport: { width: cols * (cell + 8) + 8, height: 800 }, scale: 1 });
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' }); await sleep(1200);
  await page.screenshot({ path: out, type: 'jpeg', quality: 85, fullPage: true });
  await browser.close(); fs.unlinkSync(tmp);
  console.log(`wrote ${out} (${files.length} images)`);
}

// ---------- render + audit ----------
async function shoot(page, box, out, tag, sliceH, lib) {
  fs.mkdirSync(out, { recursive: true });
  await page.screenshot({ path: path.join(out, `${tag}-full.png`), fullPage: true });
  let y = 0, i = 0;
  while (y < box.h) {
    const h = Math.min(sliceH, box.h - y);
    await page.screenshot({ path: path.join(out, `${tag}-${i}.jpg`), type: 'jpeg', quality: 85, clip: { x: box.x, y: box.y + y, width: box.w, height: h }, ...(lib === 'playwright' ? { fullPage: true } : {}) });
    y += sliceH; i++;
  }
  return i;
}
const boxOf = (page, sel) => page.evaluate((s) => {
  const el = document.querySelector(s) || document.body; const r = el.getBoundingClientRect();
  return { x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height };
}, sel);

async function load(page, file) {
  const url = pathToFileURL(path.resolve(file)).href;
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 45000 })
    .catch(async (e) => { if (/networkidle0/.test(e.message)) await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 }); else console.log('goto:', e.message); });
  await page.evaluate(() => document.fonts && document.fonts.ready);
  await sleep(1000);
}

// Runs inside the page. Keep it dependency-free.
function auditInPage({ sel, minFont }) {
  const root = document.querySelector(sel) || document.body;
  const R = root.getBoundingClientRect();
  const all = [...root.querySelectorAll('*')];
  const cs = (el) => getComputedStyle(el);
  const name = (el) => el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : '');
  const txt = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
  const hasText = (el) => txt(el).length > 0;
  const uniq = (a, n = 12) => [...new Set(a)].slice(0, n);
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map((s) => parseFloat(s)); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const L = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const cr = (a, b) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

  // blocking
  const overflow = all.filter((el) => el.scrollWidth > el.clientWidth + 1 && cs(el).overflow !== 'visible' && cs(el).overflowX !== 'visible').map(name);
  const offCanvas = all.filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.right > R.right + 1 || r.left < R.left - 1) && cs(el).position !== 'absolute'; }).map(name);
  // text clipped by an ancestor that hides overflow (the "cut-off column" defect)
  const clipped = [];
  for (const el of all) {
    if (!hasText(el)) continue; const r = el.getBoundingClientRect(); if (!r.width) continue;
    for (let a = el.parentElement; a && a !== root.parentElement; a = a.parentElement) {
      const s = cs(a); if (s.overflow === 'visible' && s.overflowX === 'visible' && s.overflowY === 'visible') continue;
      const ar = a.getBoundingClientRect();
      if (r.right > ar.right + 1.5 || r.left < ar.left - 1.5 || r.bottom > ar.bottom + 1.5 || r.top < ar.top - 1.5) { clipped.push(name(el) + ' "' + txt(el).slice(0, 28) + '" clipped by ' + name(a)); break; }
    }
  }
  const brokenImgs = [...root.querySelectorAll('img')].filter((im) => !im.complete || im.naturalWidth === 0).map((im) => im.getAttribute('src'));
  const tinyText = all.filter((el) => hasText(el) && parseFloat(cs(el).fontSize) < minFont).map(name);
  const ellipsis = all.filter((el) => /(\.\.\.|…)\s*$/.test(txt(el))).map(name);
  const clampedText = all.filter((el) => hasText(el) && (cs(el).webkitLineClamp !== 'none' || cs(el).textOverflow === 'ellipsis')).map(name);
  const placeholders = root.innerText.match(/\{\{[A-Z0-9_]+\}\}|lorem ipsum|TODO|XXXX/gi) || [];
  const badLinks = [...root.querySelectorAll('a')].map((a) => a.getAttribute('href') || '').filter((h) => !h || h === '#' || /\{\{|example\.com|REPLACE|your-?(link|url|shop)|^javascript:/i.test(h));
  const noAlt = [...root.querySelectorAll('img')].filter((im) => !im.hasAttribute('alt')).map((im) => (im.getAttribute('src') || '').slice(0, 40));
  const fontsNotLoaded = [...document.fonts].filter((f) => f.status !== 'loaded' && f.status !== 'unloaded').map((f) => f.family + ':' + f.status);
  const widows = [];
  for (const el of all) {
    const t = txt(el); if (t.split(' ').length < 4) continue;
    if (!['H1', 'H2', 'H3', 'P', 'DIV', 'TD', 'SPAN', 'LI'].includes(el.tagName)) continue;
    const kids = [...el.children].filter((c) => !['BR', 'EM', 'STRONG', 'B', 'I', 'SPAN', 'A'].includes(c.tagName)); if (kids.length) continue;
    const range = document.createRange(); const rects = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const re = /\S+/g; let m; while ((m = re.exec(n.textContent))) { range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length); const b = range.getBoundingClientRect(); if (b.width) rects.push({ w: m[0], top: Math.round(b.top) }); }
    }
    if (rects.length < 4) continue;
    const tops = [...new Set(rects.map((r) => r.top))].sort((a, b) => a - b); if (tops.length < 2) continue;
    const last = rects.filter((r) => r.top === tops[tops.length - 1]);
    if (last.length === 1 && last[0].w.length <= 14) widows.push(name(el) + ' → "' + last[0].w + '" alone on last line');
  }
  // buttons: wrapped labels + misaligned neighbours
  const btns = [...root.querySelectorAll('a')].filter((a) => /btn|button/i.test(a.className) || (cs(a).display.includes('inline-block') && cs(a).borderRadius !== '0px' && cs(a).backgroundColor !== 'rgba(0, 0, 0, 0)'));
  const btnWrap = btns.filter((b) => { const s = cs(b); return b.getBoundingClientRect().height > parseFloat(s.fontSize) * 1.6 + parseFloat(s.paddingTop) + parseFloat(s.paddingBottom) + 4; }).map((b) => txt(b) || b.textContent.trim());
  const rects = btns.map((b) => ({ t: b.textContent.trim(), r: b.getBoundingClientRect() }));
  const btnMisaligned = [];
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i].r, b = rects[j].r; const sideBySide = a.right <= b.left + 1 || b.right <= a.left + 1;
    const dy = Math.abs((a.bottom) - (b.bottom));
    if (sideBySide && dy > 2 && Math.abs(a.top - b.top) < 160 && Math.abs(a.top - b.top) < a.height * 6) btnMisaligned.push(`"${rects[i].t}" vs "${rects[j].t}" differ by ${Math.round(dy)}px`);
  }
  const btnStyles = uniq(btns.map((b) => { const s = cs(b); return [s.backgroundColor, s.borderRadius, s.fontFamily.split(',')[0], s.fontSize, s.textTransform].join(' | '); }), 6);
  // images: stretched / soft / tiny rendering
  const stretched = [], soft = [];
  for (const im of root.querySelectorAll('img')) {
    if (!im.naturalWidth) continue; const r = im.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const fit = cs(im).objectFit; const nat = im.naturalWidth / im.naturalHeight, rend = r.width / r.height;
    if ((fit === 'fill' || !fit) && Math.abs(nat - rend) / nat > 0.04) stretched.push((im.getAttribute('src') || '').slice(-40) + ` natural ${nat.toFixed(2)} vs shown ${rend.toFixed(2)}`);
    if (!/^data:image\/svg/.test(im.src) && im.naturalWidth < r.width * 1.6 && r.width > 120) soft.push((im.getAttribute('src') || '').slice(-40) + ` ${im.naturalWidth}px for ${Math.round(r.width)}px slot`);
  }
  // contrast: text vs nearest solid ancestor bg (skips subtrees whose bg is an image)
  const lowContrast = [];
  for (const el of all) {
    if (!hasText(el)) continue; const s = cs(el); const fg = parse(s.color); if (!fg) continue;
    let bg = null, skip = false;
    for (let a = el; a && a !== document.documentElement; a = a.parentElement) {
      const as = cs(a); const c = parse(as.backgroundColor);
      if (c && c.a > 0.9) { bg = c; break; }
      if (as.backgroundImage !== 'none' && !/gradient/.test(as.backgroundImage)) { skip = true; break; }
      if (a.tagName === 'IMG') { skip = true; break; }
    }
    if (skip || !bg) continue;
    const size = parseFloat(s.fontSize), bold = parseInt(s.fontWeight) >= 700; const large = size >= 24 || (size >= 18.66 && bold);
    const eff = { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a) };
    const ratio = cr(eff, bg); if (ratio < (large ? 3 : 4.5)) lowContrast.push(`${name(el)} "${txt(el).slice(0, 24)}" ${ratio.toFixed(1)}:1`);
  }
  const hasCode = /use code|code:/i.test(root.innerText);
  const hasUnsub = /unsubscribe/i.test(root.innerText);
  const socials = ['instagram', 'tiktok', 'pinterest', 'facebook', 'youtube', 'twitter', 'x.com'].filter((n) => [...root.querySelectorAll('a')].some((a) => (a.getAttribute('href') || '').includes(n) || (a.getAttribute('aria-label') || '').toLowerCase().includes(n)));
  const smallOnPhone = uniq(all.filter((el) => hasText(el) && parseFloat(cs(el).fontSize) < 13 && parseFloat(cs(el).fontSize) >= minFont).map(name), 8);
  return {
    blocking: { overflow: uniq(overflow), offCanvas: uniq(offCanvas), clipped: uniq(clipped), brokenImgs: uniq(brokenImgs), tinyText: uniq(tinyText), ellipsis: uniq(ellipsis), clampedText: uniq(clampedText), placeholders: uniq(placeholders), badLinks: uniq(badLinks), fontsNotLoaded: uniq(fontsNotLoaded), btnWrap: uniq(btnWrap) },
    review: { widows: uniq(widows), btnMisaligned: uniq(btnMisaligned), stretched: uniq(stretched), softImages: uniq(soft), lowContrast: uniq(lowContrast, 15), noAlt: uniq(noAlt), smallOnPhone },
    facts: { buttonStyles: btnStyles, buttonCount: btns.length, imageCount: root.querySelectorAll('img').length, hasUnsubscribe: hasUnsub, hasCodeText: hasCode, socialLinksFound: socials, htmlKB: Math.round(document.documentElement.outerHTML.length / 1024) },
  };
}

async function render(file) {
  const width = +opt('width', 600), scale = +opt('scale', 2), sliceH = +opt('slice', 900), minFont = +opt('min-font', 11);
  const tag = opt('tag', 'iter'), out = opt('out', path.join(path.dirname(file), 'qa'));
  const selector = opt('selector', '.email');
  const { lib, browser, newPage } = await launch();
  const page = await newPage({ viewport: { width, height: sliceH }, scale });
  await load(page, file);
  const box = await boxOf(page, selector);
  const slices = await shoot(page, box, out, tag, sliceH, lib);
  const audit = await page.evaluate(auditInPage, { sel: selector, minFont });
  const widthWarning = Math.round(box.w) !== width ? `email is ${Math.round(box.w)}px wide, expected ${width}px (something unbreakable is stretching it)` : null;

  let mobile = null;
  if (has('mobile')) {
    const mode = opt('mobile', 'shrink') === 'reflow' ? 'reflow' : 'shrink';
    const mp = await newPage({ viewport: { width: 390, height: 844 }, scale });
    await load(mp, file);
    if (mode === 'shrink') await mp.evaluate((w) => { document.documentElement.style.zoom = String(390 / w); }, width);
    await sleep(300);
    const mbox = await boxOf(mp, selector);
    const ms = await shoot(mp, mbox, out, `${tag}-m`, 844, lib);
    const hOverflow = await mp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    mobile = { mode, widthShown: Math.round(mbox.w), height: Math.round(mbox.h), slices: ms, horizontalOverflowPx: hOverflow, note: mode === 'shrink' ? 'zoom-to-fit simulation: 14px text shows at ~9px; check readability' : 'real 390px viewport: your @media rules apply' };
    if (mode === 'reflow') mobile.audit = (await mp.evaluate(auditInPage, { sel: selector, minFont })).blocking;
  }
  const blockingCount = Object.values(audit.blocking).reduce((n, a) => n + a.length, 0) + (widthWarning ? 1 : 0);
  console.log(JSON.stringify({ file, width: Math.round(box.w), widthWarning, height: Math.round(box.h), slices, out, mobile, ...audit, verdict: blockingCount ? `FIX ${blockingCount} blocking item(s), then re-render` : 'blocking lists empty (still look at every slice; "review" lists are advisory, but fix any widow in a headline or body paragraph)' }, null, 2));
  await browser.close();
  if (blockingCount) process.exitCode = 2;
}

if (has('contrast')) {
  const [a, b] = argv.slice(argv.indexOf('--contrast') + 1);
  const r = ratio(hexToRgb(a), hexToRgb(b));
  console.log(`${r.toFixed(2)}:1  ${r >= 7 ? 'AAA' : r >= 4.5 ? 'AA (body text ok)' : r >= 3 ? 'large text / UI only' : 'FAIL'}`);
} else if (has('bake')) await bake(opt('bake'));
else if (has('wave')) { const [a, b] = argv.slice(argv.indexOf('--wave') + 1).filter((x) => x.startsWith('#')); await wave(a, b); }
else if (has('sample')) await sample(opt('sample'));
else if (has('palette')) await palette(opt('palette'));
else if (has('sheet')) await sheet(argv.slice(argv.indexOf('--sheet') + 1).filter((a, i, arr) => !a.startsWith('--') && !(i > 0 && arr[i - 1].startsWith('--') && FLAGS_WITH_VALUE.has(arr[i - 1].slice(2)))));
else if (positional[0]) await render(positional[0]);
else { console.error('usage: node render.mjs <file.html> [--tag i1] [--mobile] | --sample <img> | --palette <img> | --sheet <imgs|dir> | --contrast <hex> <hex>'); process.exit(1); }
