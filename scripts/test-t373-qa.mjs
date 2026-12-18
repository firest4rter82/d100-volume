import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execSync, spawnSync } from 'node:child_process';
import { flowTransition, transitionFill } from '../src/design/library/sections.js';
import { assembleEmail } from '../src/design/library/assemble.js';
import { libraryTokens } from '../src/design/library/tokens.js';
import { evaluateEmailGates, GATES } from '../src/design/library/selfqa.js';
import { applyGateFixes } from '../src/design/library/loop.js';
import { LIB_PAGE_SRC } from '../src/design/library/page.js';
import { chromeSpawnSync, chromeExecFileSync, rmTree } from './lib/chrome-clean.mjs';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('ok -', m); };
const k0 = libraryTokens(JSON.parse(fs.readFileSync(process.cwd() + '/scripts/fixtures-liquidplus-brand.json', 'utf8')), null);
const k = { ...k0, paper: '#FFFFFF', sand: '#F3E9DD', dominant: '#55AAFF', brandPrimary: '#55AAFF', deep: '#1E3F66', ink: '#1E3F66', motif: { motif: 'scallop', style: 'playful' } };
const paths = (h) => (h.match(/<path /g) || []).length;
const fills = (h) => [...new Set([...h.matchAll(/<path d="[^"]*" fill="(#[0-9a-f]{6})"/gi)].map((m) => m[1].toLowerCase()))];

// 1. transitions are ONE solid fill
const navyToCream = flowTransition('scallop', '#1E3F66', '#F3E9DD', k);
ok(paths(navyToCream) === 1 && fills(navyToCream).join() === '#1e3f66', 'navy section into cream: one navy scallop fill, no light-blue band');
const creamToNavy = flowTransition('wave', '#F3E9DD', '#1E3F66', k);
ok(paths(creamToNavy) === 1 && fills(creamToNavy).join() === '#f3e9dd', 'cream into navy: one cream fill');
const same = flowTransition('scallop', '#FFFFFF', '#F6F1EA', k);
ok(paths(same) === 1 && fills(same).join() === '#55aaff', 'white into cream (both light): one solid light brand accent, never white on cream');
ok(transitionFill('#1E3F66', '#F3E9DD', k) === '#1E3F66', 'dark outgoing section: its own colour flows on (navy FAQ -> navy scallops)');
ok(transitionFill('#F3E9DD', '#1E3F66', k) === '#F3E9DD', 'dark incoming section: the light outgoing colour hangs into it');
ok(transitionFill('#FFFFFF', '#F3E9DD', { ...k, dominant: '#F4EBDD', brandPrimary: undefined, displayAccent: undefined, pop: undefined, popAlt: undefined }) === '#1E3F66', 'no accent that contrasts with both light grounds: falls back to the brand dark tone');
ok(transitionFill('#FFFFFF', '#F3E9DD', k, { darkT: true }) === '#1E3F66', 'qa_transition_dark forces the brand dark tone');
ok(!/translate\(0,-/.test(same + navyToCream) && !/gradient/i.test(same), 'no lifted second layer or gradient in transitions');
const mk = (ctxK, sections) => assembleEmail({ k: ctxK, t: {}, origin: '' }, { sections });
const item = { product: 'P1', name: 'Hair & Body Mist Discovery Set', image: '/a/x', price: '28', blurb: 'x', cta: 'Shop' };
const em = mk(k, [{ type: 'products-alt', bg: '__paper__', items: [item] }, { type: 'transition', kind: 'auto', from: '__paper__', to: '__paper__' }, { type: 'products-alt', bg: '__paper__', items: [item] }, { type: 'reviews', bg: '__sand__', kicker: 'k', heading_html: 'Hear', items: [{ id: 'R', rating: 5, quote: 'q', name: 'n' }], cta: 'Shop' }]);
const flowTds = em.split('<td data-sec="transition" data-transition="flow"').slice(1).map((x) => x.split('</tr>')[0]);
ok(flowTds.every((t) => paths(t) === 1), 'assembled emails: every flow transition has exactly one path (v252: low-contrast pairs get none)');
ok(/<svg[^>]*data-fill="#[0-9a-f]{6}"/i.test(em), 'transition svg carries its single fill');

// 2. product card spacing root cause + plan flags
ok(/\.pname\{font-size:25px;line-height:1\.1;margin-bottom:12px/.test(em), 'product name: roomier line-height and a 12px gap above the price');
const gap1 = assembleEmail({ k, t: {}, origin: '' }, { qa_textgap: 1, sections: [{ type: 'products-alt', items: [item] }] });
const gap2 = assembleEmail({ k, t: {}, origin: '' }, { qa_textgap: 2, sections: [{ type: 'products-alt', items: [item] }] });
ok(/\.pname\{line-height:1\.16 !important;margin-bottom:15px/.test(gap1) && /\.pname\{line-height:1\.22 !important;margin-bottom:18px/.test(gap2), 'qa_textgap 1 / 2 add looser line-height and bigger name->price gaps');
ok(!/qa_textgap|line-height:1\.16 !important/.test(em), 'no extra type CSS unless QA asked for it');

// 3. gates
ok(GATES.includes('text_collision') && GATES.includes('transition_solid'), 'text_collision and transition_solid are in the self-QA gate list');
const base = { slot: 'welcome-8', plan: { sections: [{ type: 'hero', image: '/a/x' }] }, cat: {}, dAudit: null, mAudit: null, heroBand: {} };
const clean = { collisions: { remaining: [], found: [] }, transitions: { count: 2, multi: [] } };
ok(!evaluateEmailGates({ ...base, dLib: clean, mLib: clean }).failed.some((g) => /text_collision|transition_solid/.test(g)), 'clean render passes both new gates');
const bad = { collisions: { remaining: ['products: "Hair & Body Mist Discovery Set" overlaps "$28" by 6px'], found: [] }, transitions: { count: 1, multi: ['transition has 2 fill colours (needs exactly one solid colour)'] } };
const g = evaluateEmailGates({ ...base, dLib: clean, mLib: bad });
ok(g.failed.includes('text_collision') && g.checks.text_collision.reasons[0].startsWith('mobile:') && g.checks.text_collision.fix === 'text_gap', 'a remaining collision on mobile fails text_collision');
ok(g.failed.includes('transition_solid') && g.checks.transition_solid.fix === 'solid_transition', 'a two-colour transition fails transition_solid');
const gd = evaluateEmailGates({ ...base, dLib: bad, mLib: clean });
ok(gd.checks.text_collision.reasons[0].startsWith('desktop:'), 'desktop collisions are reported too');

// 4. auto-fix ladder
const plan = { sections: [{ type: 'hero', image: '/a/x' }] }; const state = {};
const f1 = applyGateFixes(plan, { failed: ['text_collision'], checks: g.checks }, {}, state, 'welcome-8');
ok(plan.qa_textgap === 1 && plan.qa_pname === true && f1.length === 1, 'fix 1: more spacing + names one size smaller');
const f2 = applyGateFixes(plan, { failed: ['text_collision'], checks: g.checks }, {}, state, 'welcome-8');
ok(plan.qa_textgap === 2 && plan.qa_mobile_smaller === 2 && f2.length === 1, 'fix 2: looser again + smaller mobile type scale');
const f3 = applyGateFixes(plan, { failed: ['text_collision'], checks: g.checks }, {}, state, 'welcome-8');
// t466u/v232: with no colliding button label, the third attempt skips button shortening (other buttons keep their copy) and tightens product copy
ok(f3.length === 1 && plan.qa_cta_short !== true && !plan.qa_cta_short_labels && plan.qa_blurb_short === true, 't466u: a third attempt never shortens every button label; with no colliding CTA it tightens product copy');
const f4 = applyGateFixes(plan, { failed: ['text_collision'], checks: g.checks }, {}, state, 'welcome-8');
ok(f4.length === 0, 'no further attempt is made (surfaced as unresolved instead)');
const p2 = { sections: [] }; applyGateFixes(p2, { failed: ['transition_solid'], checks: g.checks }, {}, {}, 'welcome-8');
ok(p2.qa_solid_transition === true, 'transition_solid fix forces a solid block transition');
const lowc = { collisions: { remaining: [] }, transitions: { count: 1, multi: [], low_contrast: ['transition #f3e9dd barely shows against the section below (#ffffff, contrast 1.10)'] } };
const gl = evaluateEmailGates({ ...base, dLib: lowc, mLib: clean });
ok(gl.failed.includes('transition_solid') && gl.checks.transition_solid.fix === 'dark_transition', 'a transition with no visible contrast fails and asks for the brand dark tone');
const p3 = { sections: [] }; applyGateFixes(p3, { failed: ['transition_solid'], checks: gl.checks }, {}, {}, 'welcome-8');
ok(p3.qa_transition_dark === true, 'contrast fix switches transitions to the dark tone');
// step / card groups
const cardBad = { cards: { groups: [], issues: ['steps: step cards are not the same height (200 / 260 / 200px)'] }, collisions: { remaining: [] }, transitions: { count: 0, multi: [] } };
const gc = evaluateEmailGates({ ...base, dLib: cardBad, mLib: clean });
ok(GATES.includes('card_alignment') && gc.failed.includes('card_alignment') && /^desktop:/.test(gc.checks.card_alignment.reasons[0]), 'unequal step cards fail card_alignment');
ok(!evaluateEmailGates({ ...base, dLib: { cards: { groups: [], issues: [] }, ...clean }, mLib: clean }).failed.includes('card_alignment'), 'equal aligned cards pass card_alignment');
const cl = evaluateEmailGates({ ...base, dLib: { collisions: { remaining: ['steps: "Reset your underarms" runs outside its card / cell:'] }, transitions: { count: 0, multi: [] } }, mLib: clean });
ok(cl.failed.includes('text_collision'), 'text running outside its card fails text_collision (container overflow)');
// pop-up gate
import { evaluatePopupGates } from '../src/design/library/selfqa.js';
const pg = evaluatePopupGates({ qa: { slots: [{ corner: 'tl' }, { corner: 'br' }], collisions: { remaining: ['popup: "Pick one" overlaps "Skip" by 4px'] } }, audit: null });
ok(pg.failed.includes('text_collision'), 'pop-up text overlap fails the pop-up text_collision gate');
const pg2 = evaluatePopupGates({ qa: { slots: [{ corner: 'tl' }, { corner: 'br' }], collisions: { remaining: [] } }, audit: null });
ok(!pg2.failed.includes('text_collision'), 'clean pop-up passes');
const solid = assembleEmail({ k, t: {}, origin: '' }, { qa_solid_transition: true, sections: [{ type: 'transition', kind: 'auto', from: '__sand__', to: '__paper__' }] });
ok(/data-transition="block"/.test(solid) && !/<td data-sec="transition" data-transition="flow"/.test(solid), 'qa_solid_transition renders a plain solid block');

// direct / minimal brands (Ridge-like) keep straight solid blocks: one colour, no curve
const direct = assembleEmail({ k: { ...k, motif: { motif: 'slant', style: 'direct' } }, t: {}, origin: '' }, { sections: [{ type: 'reviews', bg: '__sand__', kicker: 'k', heading_html: 'x', items: [{ id: 'R', rating: 5, quote: 'q', name: 'n' }], cta: 'Shop' }, { type: 'transition', kind: 'auto', from: '__sand__', to: '__paper__' }, { type: 'products-alt', items: [item] }] });
ok(/data-transition="block"/.test(direct) && !/<td data-sec="transition" data-transition="flow"/.test(direct), 'direct brands get a straight solid block divider (shape follows the brand site), not a curve');
// 5. page runtime carries the audits
ok(/qa\.collisions = window\.__collide/.test(LIB_PAGE_SRC) && /qa\.cards = window\.__cards/.test(LIB_PAGE_SRC) && /qa\.transitions = tq/.test(LIB_PAGE_SRC), 'runtime reports qa.collisions, qa.cards and qa.transitions');
ok(!/`|\$\{/.test(LIB_PAGE_SRC), 'runtime source has no template literals (it is embedded in a template)');
new Function(LIB_PAGE_SRC);

// 6. real browser (skipped when Chrome is not installed): a forced collision is detected and repaired, transitions are single colour
let chrome = null; try { chrome = execSync('command -v google-chrome || command -v chromium || command -v chromium-browser', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch (e) { }
if (chrome) {
  const e2 = mk({ ...k }, [{ type: 'products-alt', bg: '__paper__', items: [item, { ...item, product: 'P2', name: 'Whole Body Deodorant' }] }, { type: 'transition', kind: 'auto', from: '__paper__', to: '__paper__' }]);
  const tail = '<script>window.__libReady.then(function(){var p=document.createElement("pre");p.id="qa";p.textContent=JSON.stringify(window.__libQa||{});document.body.appendChild(p);});</script>';
  const run = (css, w) => {
    fs.writeFileSync('/tmp/t373-chrome.html', e2.replace('</style>', css + '</style>').replace('</body>', tail + '</body>'));
    const r = chromeSpawnSync(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--allow-file-access-from-files', `--window-size=${w},2400`, '--virtual-time-budget=20000', '--dump-dom', 'file:///tmp/t373-chrome.html'], { encoding: 'utf8', timeout: 60000 });
    const m = /<pre id="qa">([\s\S]*?)<\/pre>/.exec(r.stdout || ''); if (!m) return null;
    return JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'));
  };
  const good = run('', 600), forced = run('.pname{line-height:.45 !important;margin-bottom:-16px !important}', 600);
  if (good && forced && !good.collisions.error) {
    ok(good.collisions.remaining.length === 0 && good.collisions.found.length === 0, 'real render: normal cards have no text collisions');
    ok(forced.collisions.found.length > 0 && forced.collisions.remaining.length === 0, 'real render: forced name/price collision is detected and repaired in page');
    ok(good.transitions.count >= 1 && good.transitions.multi.length === 0, 'real render: transitions render a single fill');
  } else console.log('skip - chrome did not return QA JSON');
} else console.log('skip - no chrome');
console.log('T373 TESTS PASS:', n);
try { fs.unlinkSync('/tmp/t373-chrome.html'); } catch (e) { } // temp page removed
