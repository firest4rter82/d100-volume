// t408u photo pre-flight (speed). Offline: the in-page verdicts are faked; the real page checks run in page.js (.tile checks).
import assert from 'node:assert';
import { readVerdicts, applyVerdicts, preflightItems, preflightHtml, photoPreflight } from '../src/design/library/photo-preflight.js';
import { evaluateEmailGates } from '../src/design/library/selfqa.js';
const ok = (c, m) => { assert.ok(c, m); console.log('ok - ' + m); };

const P = (id, fam, urls) => ({ id, name: 'Name ' + id, family: fam, price: '10', url: 'https://x.test/' + id, photos: urls.map((u) => ({ url: u, kind: 'packshot' })) });
const cat = { products: [P('A', 'tea', ['a0.jpg', 'a1.jpg']), P('B', 'tea', ['b0.jpg']), P('C', 'cup', ['c0.jpg']), P('D', 'tea', ['d0.jpg'])] };
const tc = [
  { pid: 'A#0', studio: false, tier: 0, split: false }, { pid: 'A#1', studio: true, tier: 1, split: false },
  { pid: 'B#0', studio: false, tier: 0, split: false },
  { pid: 'C#0', studio: true, tier: 2, split: false }, { pid: 'D#0', studio: true, tier: 1, split: false },
];
const v = readVerdicts(cat, tc);
ok(v.A.pass[0] === 'a1.jpg' && v.A.fail[0] === 'a0.jpg' && !v.B.pass.length && v.C.pass[0] === 'c0.jpg', 'verdicts per photo: strict packshots first, then contained studio shots');
const plans = () => ({ 'welcome-3': { sections: [{ type: 'products-grid3', items: [{ product: 'A', name: 'Name A', image: 'a0.jpg' }, { product: 'B', name: 'Name B', image: 'b0.jpg' }, { product: 'C', name: 'Name C', image: 'kit-cut.png' }] }] } });
const pl = plans(); const fx = applyVerdicts(pl, v, cat);
const its = pl['welcome-3'].sections[0].items;
ok(its[0].image === 'a1.jpg', 'a failing photo is swapped for the same product\'s passing photo before rendering');
ok(its[1].product === 'D' && its[1].name === 'Name D' && its[1].image === 'd0.jpg', 'a product with no clean photo is swapped for another product of the same family');
ok(its[2].image === 'kit-cut.png', 'an unchecked image (e.g. an image-kit cut-out) is left alone');
ok(fx.length === 2, 'each change is reported');
ok(preflightItems(plans()).length === 3 && /data-pid="A#1"/.test(preflightHtml({ k: { ink: '#111111', paper: '#ffffff', sand: '#eeeeee', tileBg: '#eeeeee' }, origin: '' }, cat, ['A'])), 'the check page has one tile per photo, keyed product#index');

// the whole catalogue fails: the card-photo gate becomes advisory (no futile re-renders)
const fakePage = { setViewport: async () => { }, setContent: async () => { }, evaluate: async (x) => (/__libQa/.test(x) ? { tile_checks: [{ pid: 'A#0', studio: false }, { pid: 'B#0', studio: false }] } : null) };
const pl2 = plans(); const r = await photoPreflight(fakePage, { k: { ink: '#111111', paper: '#ffffff', sand: '#eeeeee' }, origin: '' }, cat, pl2);
{ const catPack = (cat.products || []).some((p) => (p.photos || []).some((ph) => ph && ph.kind === 'packshot')); ok(catPack ? (!r.packshots_none && !pl2['welcome-3'].qa_packshots_none) : (r.packshots_none && pl2['welcome-3'].qa_packshots_none === true), 't414u: the catalogue packshots count; emails are flagged only when none exist'); }
const lib = { tile_checks: [{ pid: 'A', name: 'Name A', src: 'a0.jpg', studio: false, tier: 0, split: false }] };
let g1 = null, g2 = null;
try { g1 = evaluateEmailGates({ slot: 'welcome-3', plan: { ...pl2['welcome-3'], qa_packshots_none: true }, cat, dLib: lib, mLib: lib }); g2 = evaluateEmailGates({ slot: 'welcome-3', plan: { ...pl2['welcome-3'], qa_packshots_none: false }, cat, dLib: lib, mLib: lib }); } catch (e) { }
ok(g1 && g1.checks.product_image_match.pass && g1.checks.product_image_match.advisory.length, 'flagged emails: the card-photo gate passes with an advisory note (no re-render)');
ok(g2 && !g2.checks.product_image_match.pass, 'unflagged emails keep the gate (it still drives a photo / product swap)');
console.log('t408 preflight: all passed');
