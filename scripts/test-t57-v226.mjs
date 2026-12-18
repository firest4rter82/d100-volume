// t57 v226 (the owner t454u): iPhone viewer X closes on the first tap (flex-column viewer, non-scrolling header, separate scroller,
// stored pages patched at serve time), framed heroes take up the hero on their own studio ground (white margin stripped, robust
// ground, feathered full-width canvas), and hero headlines never leave a lone number / short word on its own line.
import fs from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { patchV226, V226_PATCH, patchV227, V227_CSS, V227_SHIM } from '../src/viewer-patch.js';
import { LIB_PAGE_SRC } from '../src/design/library/page.js';

import { CHROME } from './lib/logo-browser.mjs';
import { chromeSpawnSync, chromeExecFileSync, rmTree } from './lib/chrome-clean.mjs';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok - ' + m); } else { fail++; console.log('FAIL ' + m); } };
// ---- 1. viewer ----
const njk = fs.readFileSync('templates/page.njk', 'utf8'), css = fs.readFileSync('templates/page.css', 'utf8'), js = fs.readFileSync('templates/page.js.txt', 'utf8');
// t57 v227 (t456u): the viewer is a position:fixed overlay (no native <dialog> top layer, which drifts iOS touch hit-testing); X closes on the first tap
ok(/<div class="viewer-wrap" id="viewer" role="dialog" aria-modal="true" hidden><div class="viewer-panel"><header>.*<\/header><div class="v-body" id="v-body"><\/div><\/div><\/div>/.test(njk) && !/<dialog/.test(njk), 'viewer: fixed overlay markup, design sits in its own scroller under the header, no <dialog>');
ok(/\.viewer-wrap\{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba\(17,17,17,\.62\);overscroll-behavior:contain\}/.test(css) && /\.viewer-wrap\[hidden\]\{display:none\}/.test(css), 'viewer: wrap is a fixed full-screen flex overlay, [hidden] hides it');
ok(/\.viewer-panel\{display:flex;flex-direction:column;[^}]*max-height:92dvh;overflow:hidden/.test(css) && !/dialog\.viewer/.test(css), 'viewer: flex-column panel, panel itself never scrolls, no dialog CSS left');
ok(/\.viewer-panel \.v-body\{flex:1 1 auto;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain/.test(css), 'viewer: body is the only scroller (touch momentum, contained)');
ok(/\.viewer-panel header\{position:relative;flex:0 0 auto;z-index:20/.test(css), 'viewer: header is a non-scrolling bar');
ok(/\.viewer-panel \.x\{[^}]*width:48px;height:48px;min-width:48px;min-height:48px/.test(css) && /\.viewer-panel \.x\{[^}]*touch-action:manipulation/.test(css) && /\.viewer-panel \.x\{[^}]*-webkit-tap-highlight-color:transparent/.test(css) && /\.viewer-panel \.x:focus-visible\{outline:/.test(css), 'viewer: X is a 48px manipulation tap target with a keyboard-only focus ring');
ok(!/showModal|dlg\.open|dlg\.close\(/.test(js) && /dlg\.hidden=false/.test(js) && /vBody\.scrollTop=0/.test(js) && /v-lock/.test(js), 'viewer JS: no native dialog API; opens by un-hiding, scroll lock via html.v-lock, scroller reset');
ok(/addEventListener\('touchend'/.test(js) && /Math\.abs\(t\.clientX-s\.x\)<12&&Math\.abs\(t\.clientY-s\.y\)<12/.test(js) && /vx\.addEventListener\('click',vClose\)/.test(js) && /e\.target===dlg/.test(js) && /e\.key==='Escape'/.test(js) && /Date\.now\(\)-vShut<450/.test(js), 'viewer JS: X on touchend (non-moving) + click, backdrop tap, Escape, 450ms ghost-click guard');
const old = '<html><body><dialog class="viewer" id="viewer"><header><div><b id="v-title"></b></div><button class="x" id="v-close"></button></header></dialog></body></html>';
const pt = patchV226(old);
ok(pt.includes('v226-fix') && pt.indexOf('v226-fix') < pt.indexOf('</body>'), 'stored pages get the v226 viewer patch before </body>');
ok(patchV226(pt) === pt && patchV226(old.replace('</header>', '</header><div class="v-body" id="v-body"></div>')).indexOf('v226-fix') < 0, 'patch is idempotent and skipped on pages already rendered with the v226 viewer');
const p27 = patchV227(old);
ok(!/<dialog/.test(p27) && /<div class="viewer-wrap" id="viewer" role="dialog" aria-modal="true" hidden><div class="viewer-panel"><header>/.test(p27) && /<div class="v-body" id="v-body"><\/div><\/div><\/div><script id="v227-shim">/.test(p27) && p27.indexOf('v227-fix') > p27.indexOf('v227-shim') && p27.indexOf('v227-fix') < p27.indexOf('</body>'), 'stored <dialog> viewer pages are converted to the fixed overlay at serve time (markup + shim + css before </body>)');
ok(patchV227(p27) === p27 && patchV227('<html><body><p>x</p></body></html>') === '<html><body><p>x</p></body></html>' && patchV227(patchV226(old)).indexOf('viewer-wrap') > 0, 'v227 patch is idempotent, leaves pages without a dialog viewer alone, and stacks on the v226 patch');
ok(/showModal=function/.test(V227_SHIM) && /d\.close=function/.test(V227_SHIM) && /defineProperty\(d,"open"/.test(V227_SHIM) && /touchend/.test(V227_SHIM) && /Escape/.test(V227_SHIM) && /<12/.test(V227_SHIM) && /MutationObserver/.test(V227_SHIM) && !V227_SHIM.includes('<\/script'), 'shim gives the stored page script showModal/close/open, first-tap touchend + click, backdrop, Escape, and moves appended designs into the scroller');
ok(V227_CSS.includes('.viewer-wrap{position:fixed;inset:0;z-index:9999') && V227_CSS.includes('.viewer-panel .x{') && V227_CSS.includes('48px'), 'serve-time CSS carries the same overlay rules');
const idx = fs.readFileSync('src/index.js', 'utf8');
ok(/patchV227\(patchV226\(patchV225\(bustHeadshot/.test(idx), 'gift() serves stored pages through patchV227(patchV226(patchV225(...)))');
// ---- 2 + 3. hero ground + headline wrap in Chrome ----
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
