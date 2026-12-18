// v265 (the owner 12:58 PM Dec 16: "Gradient like this one, drop the Muse background"): pop-ups use the code-made brand gradient; no pop-up path
// calls the image model for a background. Offline.
import fs from 'node:fs';
import path from 'node:path';
import { libraryPopupHtml, cornersOk } from '../src/design/library/popup.js';
import * as PJ from '../src/design/library/popup.js';
import { SAME_CORNERS } from '../src/templates/popup/index.js';
import { requiredEstimate, REQ_EST } from '../src/design/library/gift-budget.js';

let n = 0, fail = 0; const ok = (c, m) => { if (c) { n++; console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };
const src = (p) => fs.readFileSync(p, 'utf8');
const noComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

// 1. the generator is gone
ok(!fs.existsSync('src/design/library/popup-bg.js'), 'src/design/library/popup-bg.js is deleted');
const files = [];
const walk = (d) => { for (const f of fs.readdirSync(d)) { const q = path.join(d, f); if (fs.statSync(q).isDirectory()) walk(q); else if (/\.(js|mjs|njk|txt)$/.test(f) && !/gen\.js$/.test(f)) files.push(q); } };
walk('src'); walk('templates');
const hits = files.filter((f) => /makePopupBg|popup-bg\.js|POPUP_BG|popupBg|popup_bg|__bgReady|data-bg-panel|text_over_image/.test(noComments(src(f))));
ok(!hits.length, 'no source file references the Muse pop-up background, its scrim or its panel (' + hits.join(', ') + ')');
ok(!('POPUP_BG_JS' in PJ) && !('POPUP_BG_ALPHA_MAX' in PJ), 'POPUP_BG_JS / POPUP_BG_ALPHA_MAX are removed from popup.js');

// 2. no pop-up path calls the image model for a background
{ const rt = noComments(src('src/design/library/route.js'));
  const a = rt.indexOf("if (slots.includes('popup')) {"); const b = rt.indexOf('renderLibraryPopups(env, page', a);
  const block = rt.slice(a, b);
  ok(a > 0 && b > a && /makeCorners\(/.test(block) && !/makePopupBg|popupBg|callKitImage|muse-image/.test(block), 'the route pop-up block makes only the corner render');
  ok(!/popupBg/.test(rt) && !('popup_bg' in REQ_EST), 'no background budget hold, status or cost line');
  const withBg = requiredEstimate({ emails: 23, baseScenes: 6, corner: true, popupBg: true, firstRun: true });
  ok(Math.abs(withBg - requiredEstimate({ emails: 23, baseScenes: 6, corner: true, firstRun: true })) < 1e-9 && Math.abs(withBg - (23 * 0.0025 + 6 * 0.011 + 0.011 + 0.007)) < 1e-6, 'the required hold no longer reserves ~1.1c for a background');
  const rp = noComments(src('src/design/library/render-popups.js'));
  ok(!/callKitImage|muse-image|backgroundImage/.test(rp), 'render-popups makes no image and paints no background image'); }

// 3. the four steps render the template gradient (the 1059a3b look), with both corners
{ const P = { brand_name: 'Taffy', theme: { name: 'Taffy', colors: { primary: '#817DB7', background: '#FFFBF5', text: '#35334B' }, fonts: {}, products: [] }, copy: {} };
  const k = { cornerPool: [{ url: 'https://img.test/render.png', key: 'PRD-01' }], popupBg: { url: '/a/old', data: 'data:image/webp;base64,AAAA' } };
  const htmls = [1, 2, 3, 4].map((s) => libraryPopupHtml(P, k, (u) => u, s, { amount: '$8 off', code: 'TAFFY8' }));
  const frame = (h) => (h.match(/\.frame\{[^}]*background:([^;]*);/) || [])[1] || '';
  ok(htmls.every((h) => /^radial-gradient\(85% 55% at 90% 6%, color-mix\(in srgb,/.test(frame(h))) && new Set(htmls.map(frame)).size === 1, 'all four steps carry the same code-made gradient on .frame');
  ok(htmls.every((h) => !/__POPUP_BG__|data-popup-bg|background-image:\s*url|url\("data:image/.test(h)), 'no step paints a background image (a stale kit background is ignored)');
  ok(JSON.stringify(SAME_CORNERS) === JSON.stringify([{ corner: 'tl', use: 'first' }, { corner: 'br', use: 'first' }]), 'v264 corners kept: the one render top-left and bottom-right');
  ok(cornersOk({ slots: [{ corner: 'tl' }, { corner: 'br' }], violations: 0 }) && !cornersOk({ slots: [{ corner: 'tl' }], violations: 0 }), 'cornersOk still needs both corners');
  ok(htmls.every((h) => !h.includes("No thanks, I'd rather pay full price") || /white-space:nowrap!important/.test(h)), '"No thanks, I\'d rather pay full price" stays on one line'); }
console.log(fail ? fail + ' failure(s)' : 't57 v265: all ' + n + ' passed');
if (fail) process.exit(1);
