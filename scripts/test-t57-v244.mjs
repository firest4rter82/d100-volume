// t57 v244 (the owner t494u): a logo adapts to its background by going lighter or darker; never a plate / box, never a background change.
import fs from 'node:fs';
import { fitLogosInChrome, CHROME } from './lib/logo-browser.mjs';
import { giftLockupTreatment } from '../src/logo-contrast.js';
let failed = 0;
const ok = (c, m) => { if (c) console.log('ok  ', m); else { failed++; console.error('FAIL', m); } };
const src = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const fit = src('src/design/library/logo-fit.js');
ok(!/rec\.plate = true/.test(fit) && /rec\.plate = false;/.test(fit), 'logo fitter never sets a plate');
ok(!/lg\.style\.background = hexOf\(pw\)/.test(fit) && !/padding = '6px 12px'/.test(fit), 'logo fitter never paints a box behind the logo');
ok(!/swap_bg/.test(fit), 'no background swap');
ok(/LOGO_FIT_SRC/.test(src('src/design/library/popup.js')) && /LOGO_FIT_SRC/.test(src('src/design/library/page.js')), 'pop-up and email runtime use the same shared fitter');

// Louisville-style badge: navy backing (#090420) with cream / gold letters, transparent corners, artwork fills ~3/4 of the box
const badge = `<svg xmlns="http://www.w3.org/2000/svg" width="218" height="148" viewBox="0 0 218 148"><path d="M14 40 L204 14 L212 120 L22 140 Z" fill="#090420"/><text x="109" y="66" font-family="Arial" font-weight="bold" font-size="40" fill="#DED7B9" text-anchor="middle">LOUISVILLE</text><text x="100" y="112" font-family="Arial" font-weight="bold" font-size="40" fill="#EAAF3F" text-anchor="middle">JERKY</text></svg>`;
// opaque dark logo with no transparency (a solid box): must not be turned into a white / black rectangle
const opaque = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="80"><rect width="200" height="80" fill="#101010"/><text x="100" y="52" font-size="40" font-family="Arial" fill="#202020" text-anchor="middle">BOX</text></svg>`;
const whiteLogo = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="60"><text x="100" y="44" font-size="40" font-family="Arial" font-weight="bold" fill="#ffffff" text-anchor="middle">WHITE</text></svg>`;
const darkLogo = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="60"><text x="100" y="44" font-size="40" font-family="Arial" font-weight="bold" fill="#111111" text-anchor="middle">DARK</text></svg>`;
const du = (s) => 'data:image/svg+xml;base64,' + Buffer.from(s).toString('base64');
if (!CHROME) console.log('skip chrome checks (no Chrome)');
else {
  const cases = [
    { name: 'badge on dark footer', src: du(badge), bg: '#090420' },
    { name: 'badge on cream', src: du(badge), bg: '#FFFDF6' },
    { name: 'badge on sand', src: du(badge), bg: '#F5EEE2' },
    { name: 'white logo on dark', src: du(whiteLogo), bg: '#083F5E' },
    { name: 'white logo on white', src: du(whiteLogo), bg: '#FFFFFF' },
    { name: 'dark logo on dark', src: du(darkLogo), bg: '#000000' },
    { name: 'dark logo on light', src: du(darkLogo), bg: '#F3F3F3' },
    { name: 'opaque box on dark', src: du(opaque), bg: '#090420' },
  ];
  const res = fitLogosInChrome(cases);
  const R = Object.fromEntries(cases.map((c, i) => [c.name, res[i]]));
  for (const [k, r] of Object.entries(R)) console.log('    ', k.padEnd(20), r.kind, 'plate=' + r.plate, r.decision, r.contrast);
  ok(Object.values(R).every((r) => r.plate === false), 'no case gets a plate');
  ok(R['badge on dark footer'].decision === 'white for contrast', 'Louisville-style badge on the dark footer #090420 becomes the white version');
  ok(/^as stored/.test(R['badge on cream'].decision) && /^as stored/.test(R['badge on sand'].decision), 'the same badge on cream / sand stays as stored (real colours)');
  ok(R['white logo on dark'].decision.startsWith('as stored'), 'white logo on a dark band stays as stored');
  ok(R['white logo on white'].decision === 'black for contrast', 'white logo on white goes dark');
  ok(R['dark logo on dark'].decision === 'white for contrast', 'dark logo on dark goes white');
  ok(R['dark logo on light'].decision.startsWith('as stored'), 'dark logo on light stays as stored');
}
// gift page header: server-side treatment never returns a plate for the stored brands' logo kinds
for (const [n, lm, c] of [
  ['Louisville', { v: 1, kind: 'svg' }, { surface: '#fffdf6', background: '#ded7b9', text: '#090420', primary: '#090420' }],
  ['Honey Glow', { kind: 'lockup', ink: [24, 20, 5] }, { surface: '#f3f1df', background: '#fffdeb', text: '#000000', primary: '#000000' }],
  ['OutIn', { kind: 'alpha', ink: [255, 255, 255] }, { surface: '#ffffff', background: '#eae5d6', text: '#001207', primary: '#1863dc' }],
]) ok(giftLockupTreatment(lm, c).plate === false, `gift-page header for ${n} has no plate`);
console.log(`v244 logo tests: ${failed ? failed + ' failed' : 'all passed'}`);
if (failed) process.exit(1);
