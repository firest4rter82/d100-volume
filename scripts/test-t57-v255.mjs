// t57 v255 (the owner 1:50 PM): subtle, email-safe blur baked into the AI scene's copy zone (+ optional measured contrast lift)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { BLUR, BLUR_JS, blurEnd, liftNeeded, liftLayer, scrimAlpha, liftProfile, copyContrast, contrastOnWhite, relLum, COPY_Y0, COPY_Y1, LIFT_CAP } from '../src/design/library/copy-blur.js';
import { heroScene, sceneScrim, SCENE_H } from '../src/design/library/sections.js';
import { chromeSpawnSync, chromeExecFileSync, rmTree } from './lib/chrome-clean.mjs';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } };

// ---- hero HTML keeps every existing layer + the marker
const k = { ink: '#111111', paper: '#FFFFFF', brand: 'Taffy', bodyStack: 'sans-serif', radius: 0 };
const ctx = { k, t: { url: 'https://taffy.test' }, origin: 'https://app.test', cat: { products: [] } };
const base = { headline: 'Gift', kicker: 'A thank you', sub: 'A small thank you', cta: 'Shop Now', href: '#', image: 'https://k/tall.jpg', image_aspect: '2:3', image_ratio: 1.5 };
const plain = heroScene(ctx, base), blurOnly = heroScene(ctx, { ...base, copy_blur: 1, copy_lift: 0 }), lifted = heroScene(ctx, { ...base, copy_blur: 1, copy_lift: 0.17 });
const fillPx = Math.max(0, SCENE_H - 900);
for (const [n, h] of [['plain', plain], ['blur', blurOnly], ['lift', lifted]]) {
  ok(h.includes(sceneScrim(fillPx)) && h.includes('data-scrim="' + sceneScrim(fillPx) + '"'), n + ': sceneScrim unchanged');
  ok(/linear-gradient\(180deg,rgba\(28,28,28,1\)/.test(h) || /linear-gradient\(180deg,#1C1C1C/i.test(h) || /linear-gradient\(180deg,[^)]*rgba\(\d+,\d+,\d+,0\) \d+px\)/.test(h), n + ': fade layer present');
  ok((h.match(/text-shadow:0 1px 14px rgba\(0,0,0,\.35\)/g) || []).length >= 3, n + ': text-shadow on the copy');
  ok(h.includes('scene-dark-cta') && h.includes('scene-light-cta'), n + ': both CTA variants');
  ok(h.includes('data-light-logo-filter='), n + ': adaptive logo filter attribute');
  ok(/color:#FFFFFF/.test(h), n + ': white text');
}
ok(!plain.includes('data-copy-blur') && blurOnly.includes('data-copy-blur="1"') && lifted.includes('data-copy-blur="1"') && lifted.includes('data-copy-lift="0.17"'), 'the marker appears only on a blurred scene, the lift attribute only with a lift');
ok(!blurOnly.includes('radial-gradient') && lifted.includes('radial-gradient(ellipse'), 'no lift layer unless a lift is needed');
// layer lists stay in step: 3 layers without a lift, 4 with
const layers = (h) => { const m = h.match(/background-image:(.*?);background-size:([^;]*);background-position:([^;]*);background-repeat:([^;]*);/); const cnt = (s) => { let d = 0, n = 1; for (const ch of s) { if (ch === '(') d++; else if (ch === ')') d--; else if (ch === ',' && d === 0) n++; } return n; }; return m ? [cnt(m[1]), cnt(m[2]), cnt(m[3]), cnt(m[4])] : null; };
ok(JSON.stringify(layers(plain)) === '[3,3,3,3]' && JSON.stringify(layers(blurOnly)) === '[3,3,3,3]' && JSON.stringify(layers(lifted)) === '[4,4,4,4]', 'background layer lists match (3 / 4) ' + JSON.stringify(layers(lifted)));
ok(plain.replace(/ data-copy-blur="1"/, '') === blurOnly.replace(/ data-copy-blur="1"/, ''), 'a blurred scene without a lift renders byte-identical to before (apart from the marker)');

// ---- computed contrast: white text over a PURE WHITE image, using the stops parsed out of the RENDERED html
const parseStops = (css) => [...css.matchAll(/rgba\(0,0,0,([\d.]+)\) (\d+(?:\.\d+)?)(%|px)/g)].map((m) => [m[3] === '%' ? +m[2] / 100 * SCENE_H : +m[2], +m[1]]);
const scrimStops = parseStops(plain.match(/data-scrim="([^"]*)"/)[1]);
const interp = (st, y) => { if (y <= st[0][0]) return st[0][1]; for (let i = 1; i < st.length; i++) if (y <= st[i][0]) { const [x0, a0] = st[i - 1], [x1, a1] = st[i]; return a0 + (a1 - a0) * (y - x0) / (x1 - x0); } return 0; };
ok([0, 60, 200, 338, 420, 500, 600].every((y) => Math.abs(interp(scrimStops, y) - scrimAlpha(y, fillPx)) < 0.01), 'scrimAlpha mirrors the rendered sceneScrim');
const white = Array.from({ length: 12 }, (_, i) => ({ f: +(0.04 * (i + 1)).toFixed(2), r: 255, g: 255, b: 255 }));
const dark = white.map((r) => ({ ...r, r: 25, g: 30, b: 28 }));
const LW = liftNeeded(white, { fillPx, imgH: 900 }), LD = liftNeeded(dark, { fillPx, imgH: 900 });
ok(LW.lift > 0 && LW.lift <= LIFT_CAP && LW.ok && LW.worst.before < 4.5 && LW.worst.after >= 4.5, 'pure white behind the copy: scrim alone is under 4.5:1 (' + LW.worst.before + '), the measured lift brings it to ' + LW.worst.after);
ok(LD.lift === 0 && !liftLayer(LD.lift), 'a dark scene needs no lift and gets no extra layer');
const liftCss = liftLayer(LW.lift); const la = +liftCss.match(/rgba\(0,0,0,([\d.]+)\) 0%/)[1];
let minC = 99; for (let y = COPY_Y0; y <= COPY_Y1; y += 5) { const a = 1 - (1 - interp(scrimStops, y)) * (1 - la * liftProfile(y)); const L = relLum(255 * (1 - a), 255 * (1 - a), 255 * (1 - a)); minC = Math.min(minC, contrastOnWhite(L)); }
ok(minC >= 4.5, 'white text over the darkest composite (pure white image, scrim + lift) stays >= 4.5:1 from the headline to the sub (min ' + minC.toFixed(2) + ')');
ok(copyContrast([255, 255, 255], 300, { fillPx }) < 4.5 && copyContrast([255, 255, 255], 300, { fillPx, lift: LW.lift }) >= 4.5, 'copyContrast agrees');

// ---- blur end / feather never reaches the product
ok(blurEnd({}) === 0.5 && blurEnd({ placeTop: 0.62 }) === 0.5 && blurEnd({ placeTop: 0.48 }) === 0.47 && blurEnd({ guideTop: 0.55, placeTop: 0.6 }) === 0.5 && blurEnd({ placeTop: 0.2 }) === 0.5, 'blurEnd: <= 50%, and above the product top');
ok(BLUR.px1k >= 6 && BLUR.px1k <= 10 && BLUR.fullTo === 0.4 && BLUR.maxEnd === 0.5, 'blur radius 6-10px at 1K, full to 40%, gone by 50%');

// ---- the blur function itself, in headless Chrome: only the top zone changes, product-zone pixels unchanged
const chrome = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => fs.existsSync(p));
if (!chrome) console.log('SKIP headless blur check (no chrome on this box)');
else {
  const html = '<html><body><script>(async () => { try {' +
    ' const W = 400, H = 600; const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");' +
    ' for (let y = 0; y < H * 0.7; y += 4) for (let x = 0; x < W; x += 4) { g.fillStyle = ((x + y) / 4) % 2 ? "#000" : "#fff"; g.fillRect(x, y, 4, 4); }' +
    ' const gr = g.createLinearGradient(0, H * 0.7, 0, H); gr.addColorStop(0, "#d8c8a8"); gr.addColorStop(1, "#6a8f7a"); g.fillStyle = gr; g.fillRect(0, H * 0.7, W, H * 0.3); g.fillStyle = "#c33"; g.fillRect(150, H * 0.62, 100, 120);' +
    ' const src = c.toDataURL("image/png"); const res = await (' + BLUR_JS + ')(src, 6, 0.30, 0.40);' +
    ' const im = new Image(); await new Promise((r) => { im.onload = r; im.src = res.jpeg; }); const o = document.createElement("canvas"); o.width = W; o.height = H; const og = o.getContext("2d"); og.drawImage(im, 0, 0);' +
    ' const A = g.getImageData(0, 0, W, H).data, B = og.getImageData(0, 0, W, H).data; const band = (y0, y1) => { let s = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; s += Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]); n += 3; } return s / n; };' +
    ' document.body.setAttribute("data-r", JSON.stringify({ top: band(20, Math.round(H * 0.25)), feather: band(Math.round(H * 0.31), Math.round(H * 0.39)), product: band(Math.round(H * 0.43), H - 3), rows: res.rows.length, row1: res.rows[0] })); } catch (e) { document.body.setAttribute("data-r", JSON.stringify({ err: String(e) })); } })();<\/script></body></html>';
  const f = path.join(os.tmpdir(), 'v255-blur-' + process.pid + '.html'); fs.writeFileSync(f, html);
  let dom = ''; try { dom = chromeExecFileSync(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--virtual-time-budget=15000', '--dump-dom', 'file://' + f], { encoding: 'utf8', timeout: 60000 }); } catch (e) { dom = String(e.stdout || ''); }
  try { fs.unlinkSync(f); } catch (e) { }
  const m = dom.match(/data-r="([^"]*)"/); const r = m ? JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')) : null;
  ok(r && !r.err, 'blur function ran in headless Chrome ' + (r && r.err || ''));
  if (r && !r.err) {
    ok(r.top > 60, 'the top copy zone is visibly blurred (mean change ' + r.top.toFixed(1) + ')');
    ok(r.product < 6, 'product-zone pixels are unchanged (mean change ' + r.product.toFixed(2) + ', JPEG tolerance)');
    ok(r.feather > r.product && r.feather < r.top, 'the feather sits between (top ' + r.top.toFixed(1) + ' > feather ' + r.feather.toFixed(1) + ' > product ' + r.product.toFixed(2) + ')');
    ok(r.rows === 12 && r.row1 && Number.isFinite(r.row1.r), 'copy-zone colour rows measured for the contrast check');
  }
}

// ---- wiring
const sk = fs.readFileSync('src/design/library/scene-kit.js', 'utf8'), orc = fs.readFileSync('src/design/library/orchestrate.js', 'utf8'), ik = fs.readFileSync('src/design/library/image-kit.js', 'utf8'), sec = fs.readFileSync('src/design/library/sections.js', 'utf8');
ok(/BLUR_JS/.test(sk) && /rec\.url_original = rec\.url; rec\.url = await putImage/.test(sk) && /liftNeeded\(bl\.rows/.test(sk), 'makeScenes: blur in the Browser session, hero url = blurred, original kept');
ok(/hero\.copy_blur = sc\.blur \? 1 : 0; hero\.copy_lift = sc\.lift \|\| 0/.test(orc) && /hero\.copy_blur = scene\.blur \? 1 : 0/.test(ik), 'scene flags reach the hero plan');
ok(/liftLayer\(s\.copy_lift\)/.test(sec) && /sceneScrim\(fillPx\)/.test(sec), 'heroScene reads the flags');
if (fails) { console.error(fails + ' failed'); process.exit(1); }
console.log('t57 v255 OK');
