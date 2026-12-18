// t57 v256 (the owner 1:56 / 1:57 PM): logos never faint; measured against what is behind them; shared rules in src/logo-rules.js
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pickLogoTreatment, logoCss, logoSubject, PICK_SRC, LOGO_MIN, LOGO_GOOD, LOGO_THIN_GOOD } from '../src/logo-rules.js';
import { zoneColors, logoZonePoints, LOGO_ZONE, BLUR_JS, scrimAlpha } from '../src/design/library/copy-blur.js';
import { heroScene } from '../src/design/library/sections.js';

import { giftLockupTreatment } from '../src/logo-contrast.js';
import { contrast } from '../src/util.js';
import { chromeSpawnSync, chromeExecFileSync, rmTree } from './lib/chrome-clean.mjs';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } };

// ---- the rules block is a plain-language header a developer reads at a glance
const src = fs.readFileSync('src/logo-rules.js', 'utf8'); const lines = src.split('\n');
const first = lines.findIndex((l) => /LOGO RULES/.test(l)) + 1, last = lines.findIndex((l, i) => i > first && /^export const LOGO_MIN/.test(l));
ok(first > 0 && first <= 3 && last > first && last < 40, 'rules block sits at the top of src/logo-rules.js (line ' + first + ')');
const block = lines.slice(0, last).join('\n');
ok(/NEVER transparent, faded or washed out/.test(block) && /MEASURES the background/.test(block) && /original .*lightened .*darkened/s.test(block) && /PLATE/.test(block) && /the owner, Dec 15, 2026, 1:57 PM/.test(block) && /ORIGINAL artwork/.test(block) && /applyLogoGuard/.test(block) && /never change a section/i.test(block), 'the block states every rule (opaque, measured, order, plate last resort + approval, original artwork + the one exception, no colour changes)');
ok(LOGO_MIN === 3 && LOGO_GOOD === 4.5 && LOGO_THIN_GOOD === 7, 'thresholds exported');
// pointer comments at every use site
for (const f of ['src/design/library/sections.js', 'src/logo-contrast.js', 'src/render.js', 'src/logo-guard.js']) ok(/src\/logo-rules\.js|\.\/logo-rules\.js/.test(fs.readFileSync(f, 'utf8').split('\n').filter((l) => /^\s*\/\/.*logo-rules|^\s*\/\/ LOGO RULES/.test(l)).join('\n')), 'pointer comment in ' + f);

const P = pickLogoTreatment; const dark = [20, 20, 20], light = [245, 245, 245];
const readsOk = (t, bgs) => { const col = t.mode === 'lightened' ? [255, 255, 255] : t.mode === 'darkened' ? [0, 0, 0] : null; return col ? Math.min(...bgs.map((b) => contrast(col, b))) : null; };
// light-scene hero -> logo darkened ; dark-scene hero -> logo lightened (zone = colours AFTER scrim + fade)
{ const a = P({ ink: [255, 255, 255], coverage: 0.4, kind: 'alpha', bgs: [light, [235, 235, 235]] }); ok(a.mode === 'darkened' && a.filter === 'brightness(0)' && a.contrast >= 4.5 && !a.flagged, 'light scene zone: a white logo is DARKENED');
  const b = P({ ink: [25, 25, 25], coverage: 0.4, kind: 'alpha', bgs: [dark, [30, 30, 34]] }); ok(b.mode === 'lightened' && b.filter === 'brightness(0) invert(1)' && b.contrast >= 4.5 && !b.flagged, 'dark scene zone: a dark logo is LIGHTENED');
  const c = P({ ink: [255, 255, 255], coverage: 0.4, kind: 'alpha', bgs: [dark] }); ok(c.mode === 'original' && c.filter === '', 'a logo that already reads is kept ORIGINAL'); }
// the real chain: a WHITE scene gets the 72% scrim, so the zone is dark and a dark logo is lightened (honest behaviour)
{ const z = zoneColors(Array.from({ length: LOGO_ZONE.ys.length * LOGO_ZONE.xs.length }, () => [255, 255, 255]), { fillPx: 40, lift: 0 }); const lum = z[0][0];
  ok(z.length >= 1 && lum < 90 && lum > 50, 'white scene x scrim = ' + lum + ' grey behind the logo (measured, composited)');
  ok(P({ ink: [20, 20, 20], bgs: z }).mode === 'lightened', 'a dark logo on that composited zone is lightened'); }
// opacity: every treatment is opaque
for (const t of [P({ ink: [255, 255, 255], bgs: [light] }), P({ ink: [25, 25, 25], bgs: [dark] }), P({ ink: [125, 125, 125], bgs: [[60, 60, 60], [190, 190, 190]] })]) ok(!/opacity|rgba|alpha|blend/i.test(logoCss(t)) && !/opacity|rgba/i.test(t.filter), 'treatment ' + t.mode + ' is fully opaque (no opacity / rgba / blend)');
// contrast >= 3:1 or flagged, always
for (const [ink, bgs] of [[[255, 255, 255], [light]], [[25, 25, 25], [dark]], [[125, 125, 125], [[60, 60, 60], [190, 190, 190]]], [[128, 128, 128], [[128, 128, 128]]], [null, [[60, 60, 60], [190, 190, 190]]]]) { const t = P({ ink, bgs }); ok(t.contrast >= 3 || t.flagged, 'contrast ' + t.contrast + ' >= 3:1 or flagged (' + t.mode + ')'); }
// mid-grey logo on a mixed mid-grey zone: original, lightened and darkened ALL fail -> plate
{ const bgs = [[60, 60, 60], [190, 190, 190]]; const t = P({ ink: [125, 125, 125], coverage: 0.4, kind: 'alpha', bgs });
  ok(t.tried.every((x) => x.contrast < 3), 'original ' + t.tried.map((x) => x.mode + ' ' + x.contrast).join(', ') + ': all under 3:1');
  ok(t.mode === 'plate' && t.plateBg === '#111111' && t.contrast >= 3 && t.flagged === 'plate' && /plate/.test(t.note), 'all three fail -> a solid PLATE (near-black, reads best vs the grey ink), flagged as a note, contrast ' + t.contrast);
  ok(/background:#111111/.test(logoCss(t)) && /padding/.test(logoCss(t)) && !/filter/.test(logoCss(t)), 'the plate keeps the logo artwork (no filter) on a solid opaque ground');
  const un = P({ ink: null, kind: 'alpha', bgs }); ok(un.mode === 'plate' && un.flagged === 'below-3', 'unmeasured ink + nothing reads: plate, flagged below-3'); }
// lightening alone passes -> no plate
{ const t = P({ ink: [30, 30, 30], bgs: [[20, 20, 20]] }); ok(t.mode === 'lightened' && !t.plateBg && !t.flagged && t.tried.find((x) => x.mode === 'original').contrast < 3 && t.tried.find((x) => x.mode === 'darkened').contrast < 3, 'original and darkened fail, lightening alone passes -> lightened, no plate'); }
// thin logos need more contrast to be accepted straight away; a colour badge is never filtered
{ const thin = P({ ink: [110, 110, 110], coverage: 0.05, bgs: [[255, 255, 255]] }); ok(thin.mode === 'darkened', 'a thin logo at 5.1:1 original is upgraded (needs 7:1): darkened'); const fat = P({ ink: [110, 110, 110], coverage: 0.5, bgs: [[255, 255, 255]] }); ok(fat.mode === 'original', 'a normal logo at 5.1:1 is kept original'); const bad = P({ ink: [40, 40, 200], kind: 'lockup', bgs: [[20, 20, 20]] }); ok(bad.mode !== 'lightened' && bad.mode !== 'darkened', 'a colour badge is never recoloured (' + bad.mode + ')'); }
// the page runs the same source
{ const fn = new Function('return ' + PICK_SRC)(); const cases = [{ ink: [255, 255, 255], bgs: [light] }, { ink: [25, 25, 25], bgs: [dark] }, { ink: [125, 125, 125], bgs: [[60, 60, 60], [190, 190, 190]] }]; ok(cases.every((c) => JSON.stringify(fn(c)) === JSON.stringify(P(c))), 'the browser picker (PICK_SRC) gives byte-identical results'); }

// ---- AI hero: heroScene applies the measured treatment and locks it against the in-page ladder
const k = { ink: '#111111', paper: '#FFFFFF', brand: 'Taffy', bodyStack: 'sans-serif', radius: 0, logo: 'https://k/logo.png', logoMeta: { kind: 'alpha', ink: [25, 25, 25], coverage: 0.4 } };
const ctx = { k, t: { url: 'https://taffy.test' }, origin: 'https://app.test', cat: { products: [] } };
const base = { headline: 'Gift', sub: 'A thank you', cta: 'Shop Now', href: '#', image: 'https://k/tall.jpg', image_aspect: '2:3', image_ratio: 1.5 };
{ const h1 = heroScene(ctx, { ...base, logo_zone: [[18, 18, 18], [30, 30, 34]] });
  ok(/<img class="logo"[^>]*data-logo-locked="1" data-logo-treatment="lightened"[^>]*style="[^"]*filter:brightness\(0\) invert\(1\);/.test(h1), 'dark zone + dark logo: the hero logo is lightened and locked');
  const h2 = heroScene({ ...ctx, k: { ...k, logoMeta: { kind: 'alpha', ink: [255, 255, 255], coverage: 0.4 } } }, { ...base, logo_zone: [[240, 240, 240]] }); ok(/data-logo-treatment="darkened"[^>]*style="[^"]*filter:brightness\(0\);/.test(h2), 'light zone + white logo: darkened');
  const h3 = heroScene(ctx, { ...base, logo_zone: [[60, 60, 60], [190, 190, 190]], }); const hp = heroScene({ ...ctx, k: { ...k, logoMeta: { kind: 'alpha', ink: [125, 125, 125], coverage: 0.4 } } }, { ...base, logo_zone: [[60, 60, 60], [190, 190, 190]] });
  ok(/data-logo-treatment="plate"[^>]*data-logo-plate="1"[^>]*style="[^"]*background:#111111;padding:6px 12px/.test(hp) && !/<img class="logo"[^>]*filter:/.test(hp), 'plate case rendered: solid plate, no filter, flagged data-logo-plate');
  ok(!/opacity/.test((hp.match(/<img class="logo"[^>]*>/) || [''])[0]), 'the logo <img> never carries opacity');
  const h0 = heroScene(ctx, base); ok(!/data-logo-locked/.test(h0), 'no measured zone (an older scene): the previous band-based path, unchanged'); }
{ const lf = fs.readFileSync('src/design/library/logo-fit.js', 'utf8'); ok(/data-logo-locked/.test(lf) && /plate is a last resort/.test(lf), 'the in-page ladder skips a locked, measured hero logo'); }

// ---- gift page (website): same rules against the surface the logo sits on
{ const lt = giftLockupTreatment({ kind: 'alpha', ink: [255, 255, 255], coverage: 0.4 }, { surface: '#ffffff' }); ok(lt.mode === 'darkened' && lt.filter === 'brightness(0)' && lt.className === '' && lt.contrast >= 3 && lt.bg === '#ffffff', 'gift page, LIGHT section: white logo darkened, the section colour untouched');
  const dt = giftLockupTreatment({ kind: 'alpha', ink: [25, 25, 25], coverage: 0.4 }, { surface: '#101214' }); ok(dt.mode === 'lightened' && dt.filter === 'brightness(0) invert(1)' && dt.contrast >= 3 && dt.bg === '#101214', 'gift page, DARK section: dark logo lightened');
  const rd = giftLockupTreatment({ kind: 'alpha', ink: [20, 20, 20], coverage: 0.4 }, { surface: '#ffffff' }); ok(rd.mode === 'as-stored' && !rd.filter, 'gift page: a logo that reads is kept as stored');
  ok([lt, dt, rd].every((t) => !t.plate && t.contrast >= 3), 'gift page results opaque and >= 3:1'); }
{ const rn = fs.readFileSync('src/render.js', 'utf8'), tp = fs.readFileSync('templates/page.njk', 'utf8'); ok(/lockup_filter: lock\.filter/.test(rn) && /lockup_bg: ''/.test(rn) && /filter:\{\{ lockup_filter \}\}/.test(tp) && /__LOGO_PICK__/.test(rn + fs.readFileSync('templates/page.js.txt', 'utf8')), 'gift page: the filter goes on the logo image only; the pill is never recoloured'); }
{ const fd = fs.readFileSync('src/free-design/page.js', 'utf8'); ok(/lockup_plate: false/.test(fd) && /plate_bg: ''/.test(fd), 'the free-design path is untouched (still no plate)'); }

// ---- scene measurement wiring + the sampler in headless Chrome
{ const pts = logoZonePoints({ fillPx: 40, imgH: 900 }); ok(pts.length === 25 && pts.every(([x, y]) => x > 0.2 && x < 0.8 && y >= 0 && y < 0.1), 'logo-zone sample points: 5x5 in the middle of the copy band, top of the image');
  const sk = fs.readFileSync('src/design/library/scene-kit.js', 'utf8'); ok(/logoZonePoints\(/.test(sk) && /rec\.logo_zone = zoneColors\(bl\.samples/.test(sk) && /pickLogoTreatment\(\{ \.\.\.logoSubject/.test(sk), 'makeScenes measures the logo zone in the same Browser session and stores the zone + the treatment');
  ok(/hero\.logo_zone = sc\.logo_zone/.test(fs.readFileSync('src/design/library/orchestrate.js', 'utf8')) && /logoMeta: t\.logo_meta/.test(fs.readFileSync('src/design/library/tokens.js', 'utf8')), 'zone + logo measurements reach the hero');
  ok(/note: plate, last resort/.test(fs.readFileSync('src/dashboard/app.js.txt', 'utf8')) && /logo: a\.logo/.test(fs.readFileSync('src/design/library/route.js', 'utf8')), 'the dashboard shows the plate as a NOTE'); }
const chrome = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => fs.existsSync(p));
if (!chrome) console.log('SKIP headless sampler check (no chrome)');
else {
  const html = '<html><body><script>(async () => { try { const c = document.createElement("canvas"); c.width = 400; c.height = 600; const g = c.getContext("2d"); g.fillStyle = "rgb(200,100,50)"; g.fillRect(0, 0, 400, 600); g.fillStyle = "rgb(10,20,30)"; g.fillRect(0, 300, 400, 300);' +
    ' const res = await (' + BLUR_JS + ')(c.toDataURL("image/png"), 6, 0.3, 0.4, [[0.5, 0.05], [0.5, 0.9]]); document.body.setAttribute("data-r", JSON.stringify(res.samples)); } catch (e) { document.body.setAttribute("data-r", JSON.stringify({ err: String(e) })); } })();<\/script></body></html>';
  const f = path.join(os.tmpdir(), 'v256-' + process.pid + '.html'); fs.writeFileSync(f, html);
  let dom = ''; try { dom = chromeExecFileSync(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--virtual-time-budget=15000', '--dump-dom', 'file://' + f], { encoding: 'utf8', timeout: 60000, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { dom = String(e.stdout || ''); }
  try { fs.unlinkSync(f); } catch (e) { }
  const m = dom.match(/data-r="([^"]*)"/); const s = m ? JSON.parse(m[1].replace(/&quot;/g, '"')) : null;
  ok(Array.isArray(s) && s.length === 2 && Math.abs(s[0][0] - 200) < 6 && Math.abs(s[0][2] - 50) < 6 && s[1][0] < 20, 'the in-session sampler reads the real pixel colours at the given points ' + JSON.stringify(s));
}
if (fails) { console.error(fails + ' failed'); process.exit(1); }
console.log('t57 v256 OK (rules block at src/logo-rules.js line ' + first + ')');
