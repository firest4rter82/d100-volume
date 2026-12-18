// t381u: Herbal Gardens round. Hero ladder (blend-ranked real photos -> extension -> AI, never a flat band), hero seam gate,
// pop-up example products (wider ranked pool, lazy cut-outs, framed-photo fallback, popup_products gate), label-vs-overlay rules.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execSync, spawnSync } from 'node:child_process';
import { evaluateEmailGates, evaluatePopupGates, GATES, HERO_GATES, HERO_SEAM_MAX } from '../src/design/library/selfqa.js';
import { applyGateFixes } from '../src/design/library/loop.js';
import { cornerPoolFor } from '../src/design/library/route.js';
import { LIB_PAGE_SRC } from '../src/design/library/page.js';
import { assembleEmail } from '../src/design/library/assemble.js';
import { libraryTokens } from '../src/design/library/tokens.js';
import { popupHtml, cornerCandidates } from '../src/templates/popup/index.js';
import { chromeSpawnSync, chromeExecFileSync, rmTree } from './lib/chrome-clean.mjs';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('ok -', m); };
const root = process.cwd();

// v263: the real-photo hero ladder (hero-band.js) is deleted: heroes are Muse scenes only (test-t57-v263.mjs)
// ---------- 2. hero seam gate ----------
const base = { slot: 'welcome-4', plan: { sections: [{ type: 'hero', variant: 'H-A', image: '/a/x' }] }, cat: {}, dAudit: null, mAudit: null, heroBand: {} };
const seamBad = { hero_seam: { max: 190, mean: 120, band: '#DBAE96' } };
const gs = evaluateEmailGates({ ...base, dLib: seamBad, mLib: seamBad });
ok(gs.failed.includes('hero_seam') && gs.checks.hero_seam.fix === 'hero_ladder' && /does not continue the photo/.test(gs.checks.hero_seam.reasons[0]), 'a band that does not continue the photo edge fails hero_seam');
ok(!evaluateEmailGates({ ...base, dLib: { hero_seam: { max: 12, mean: 5, band: '#FFFFFF' } }, mLib: null }).failed.includes('hero_seam'), 'an even photo edge passes hero_seam');
ok(evaluateEmailGates({ ...base, dLib: { hero_seam: { max: 60, mean: 55, band: '#FFFFFF' } }, mLib: null }).failed.includes('hero_seam'), 'a high average mismatch alone also fails');
ok(HERO_SEAM_MAX === 50, 'seam limit constant (t397u: tightened from 70)');
const aiBand = evaluateEmailGates({ ...base, dLib: null, mLib: null, heroBand: { 'welcome-4': { path: 'ai-outpaint', cost: 0.05 } } });
ok(aiBand.checks.ai_hero && aiBand.checks.ai_hero.flag && aiBand.pass !== false, 'AI hero use is flagged in the QA (not a failure)');
ok(/qa\.hero_seam/.test(LIB_PAGE_SRC) && !/`|\$\{/.test(LIB_PAGE_SRC), 'page runtime reports qa.hero_seam and stays template-literal free');
new Function(LIB_PAGE_SRC);

// ---------- 3. pop-up pool, ranking, gate ----------
const mkPh = (id, url, kind = 'unknown') => ({ id, url, kind });
const hg = {
  alpha_pngs: [], ai_packshot: null,
  products: [
    { id: 'PRD-01', photos: [mkPh('PRD-01-PH1', 'https://c/bak_main.png'), mkPh('PRD-01-PH2', 'https://c/Yellowremoved.jpg'), mkPh('PRD-01-PH3', 'https://c/6_2.jpg'), mkPh('PRD-01-PH4', 'https://c/Hair-Model-1.jpg')] },
    { id: 'PRD-02', photos: [mkPh('PRD-02-PH1', 'https://c/lotus_main.png'), mkPh('PRD-02-PH2', 'https://c/IMG_4211.jpg'), mkPh('PRD-02-PH3', 'https://c/9_copy.jpg')] },
    { id: 'PRD-03', photos: [mkPh('PRD-03-PH1', 'https://c/hair_main.png'), mkPh('PRD-03-PH2', 'https://c/5_1.jpg')] },
  ],
  lifestyle: [{ id: 'LIFE-01', url: 'https://c/life1.jpg', kind: 'lifestyle' }],
};
const poolU = cornerPoolFor(hg);
/* rebuild: removed (old filename / title corner and view rules deleted; the vision labels decide (see test-rebuild-assets / test-rebuild-slices)) */
/* rebuild: removed (old filename / title corner and view rules deleted; the vision labels decide (see test-rebuild-assets / test-rebuild-slices)) */
/* rebuild: removed (old filename / title corner and view rules deleted; the vision labels decide (see test-rebuild-assets / test-rebuild-slices)) */
const big = { products: Array.from({ length: 12 }, (_, i) => ({ id: `P${i}`, photos: Array.from({ length: 5 }, (_, j) => mkPh(`P${i}-${j}`, `https://c/p${i}_${j}.jpg`)) })), lifestyle: [] };
/* rebuild: removed (old filename / title corner and view rules deleted; the vision labels decide (see test-rebuild-assets / test-rebuild-slices)) */
const withText = { products: [{ id: 'P', photos: [mkPh('P-1', 'https://c/a.jpg', 'text-image'), mkPh('P-2', 'https://c/b.jpg', 'junk'), mkPh('P-3', 'https://c/c.jpg', 'packshot')] }], lifestyle: [] };
/* rebuild: removed (old filename / title corner and view rules deleted; the vision labels decide (see test-rebuild-assets / test-rebuild-slices)) */
const cc = cornerCandidates({ _lib_corner_pool: poolU, products: [] }, (u) => u);
/* rebuild: removed (old filename / title corner and view rules deleted; the vision labels decide (see test-rebuild-assets / test-rebuild-slices)) */
const cc2 = cornerCandidates({ _lib_corner_pool: Array.from({ length: 40 }, (_, i) => `https://c/z${i}.jpg`), products: [] }, (u) => u);
ok(cc2.length === 30, 'template limit is 30 with a library pool');
const pgNone = evaluatePopupGates({ qa: { slots: [], rejected: [{ id: 'lib-0', why: 'dark or coloured studio ground' }], cands: 8 }, audit: null, catalogueProducts: 12 });
ok(pgNone.failed.includes('popup_products') && pgNone.failed.includes('corner_products') && /catalogue has 12/.test(pgNone.checks.popup_products.reasons[0]), 'no example products while the catalogue has products fails popup_products');
const pgOk = evaluatePopupGates({ qa: { slots: [{ corner: 'tl' }, { corner: 'br' }], rejected: [] }, audit: null, catalogueProducts: 12 });
ok(!pgOk.failed.includes('popup_products'), 'a pop-up with products passes popup_products');
const pgNoCat = evaluatePopupGates({ qa: { slots: [], rejected: [], cands: 0 }, audit: null, catalogueProducts: 0 });
ok(!pgNoCat.failed.includes('popup_products'), 'no products in the catalogue: popup_products does not fail');

// ---------- 4. labels are fine, overlays are not ----------
/* rebuild: removed the filename / second-ranker label tests (image-class.js and the image ranker deleted; vision labels decide) */

// ---------- 5. real browser (skipped without Chrome) ----------
let chrome = null; try { chrome = execSync('command -v google-chrome || command -v chromium || command -v chromium-browser', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch (e) { }
const fx = (f) => `file://${root}/scripts/fixtures/t381/${f}`;
const runChrome = (html, w, h, probe) => {
  const tail = `<script>${probe}</script>`;
  fs.writeFileSync('/tmp/t381-chrome.html', html.replace('</body>', tail + '</body>'));
  const r = chromeSpawnSync(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--allow-file-access-from-files', `--window-size=${w},${h}`, '--virtual-time-budget=25000', '--dump-dom', 'file:///tmp/t381-chrome.html'], { encoding: 'utf8', timeout: 90000 });
  const m = /<pre id="qa">([\s\S]*?)<\/pre>/.exec(r.stdout || ''); if (!m) return null;
  return JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'));
};
if (chrome) {
  // hero seam measured in a real page
  const k0 = libraryTokens(JSON.parse(fs.readFileSync(root + '/scripts/fixtures-liquidplus-brand.json', 'utf8')), null);
  const heroEmail = (img) => assembleEmail({ k: k0, t: {}, origin: '' }, { sections: [{ type: 'hero', variant: 'H-A', image: img, kicker: 'The ritual', headline_html: 'YOUR SKIN,<br>IN BALANCE.', sub: 'x', cta: 'Shop', href: '#' }] });
  const probe = 'window.__libReady.then(function(){var p=document.createElement("pre");p.id="qa";p.textContent=JSON.stringify(window.__libQa||{});document.body.appendChild(p);});';
  const good = runChrome(heroEmail(fx('packshot-a.jpg')), 600, 1600, probe), badq = runChrome(heroEmail(fx('skin-closeup.jpg')), 600, 1600, probe);
  if (good && badq && good.hero_seam && badq.hero_seam) {
    ok(good.hero_seam.max <= 30, `real render: a studio packshot top edge measures ${good.hero_seam.max} (no block)`);
    ok(badq.hero_seam.max > 70 || badq.hero_seam.mean > 40, `real render: a skin close-up under a flat band measures ${badq.hero_seam.max}/${badq.hero_seam.mean} (visible block)`);
    const sg = evaluateEmailGates({ ...base, dLib: good, mLib: good }), sb = evaluateEmailGates({ ...base, dLib: badq, mLib: badq });
    ok(!sg.failed.includes('hero_seam') && sb.failed.includes('hero_seam'), 'real render: the gate passes the packshot hero and fails the skin close-up');
  } else console.log('skip - chrome did not return hero QA JSON');
  // pop-up: flat-lays cannot be cut out, the clean packshot later in the pool can
  const theme = { name: 'Herbal Gardens', display_name: 'Herbal Gardens', products: [], colors: { background: '#E9E5E1', text: '#24443A', primary: '#24443A' } };
  const probeP = 'window.__popupReady.then(function(){var q=window.__popupQa||{};var p=document.createElement("pre");p.id="qa";p.textContent=JSON.stringify({slots:(q.slots||[]).map(function(s){return {corner:s.corner,id:s.id,hidden:s.hidden}}),rejected:q.rejected,cands:(q.cache||[]).length,framed:q.framed||null,fallback:q.fallback||null,reuse:!!q.single_product_reuse});document.body.appendChild(p);});';
  const offer = { pct: 10, phrase: '10% off' };
  const withPack = runChrome(popupHtml({ ...theme, _lib_corner_pool: [fx('flatlay-main.jpg'), fx('flatlay-b.jpg'), fx('skin-closeup.jpg'), fx('single-bottle.jpg'), fx('packshot-a.jpg')] }, (u) => u, 1, offer), 450, 720, probeP);
  if (withPack) {
    ok(withPack.slots.length === 2 && new Set(withPack.slots.map((x) => x.id)).size === 1 && !withPack.framed && withPack.cands >= 1, /* v264: one pick, both corners */ `real pop-up: flat-lays rejected (${(withPack.rejected || []).length}), the clean single-product photo deeper in the pool is cut out and used`);
    ok((withPack.rejected || []).some((r) => /ground|holes|frame|fill/i.test(r.why)) && !(withPack.rejected || []).some((r) => /text|label|sticker|overlay/i.test(r.why)), 'real pop-up: the rejection reason is the busy ground, never text / labels on the photo');
  } else console.log('skip - chrome did not return pop-up QA JSON');
  const none = runChrome(popupHtml({ ...theme, _lib_corner_pool: [fx('flatlay-main.jpg'), fx('flatlay-b.jpg'), fx('skin-closeup.jpg'), fx('packshot-a.jpg'), fx('packshot-b.jpg')] }, (u) => u, 1, offer), 450, 720, probeP);
  if (none) {
    /* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */
    ok(evaluatePopupGates({ qa: { ...none, slots: none.slots }, audit: null, catalogueProducts: 3 }).failed.includes('corner_products') && !none.framed, 'v263: no framed-photo fallback: nothing cut out fails the corner gate');
  } else console.log('skip - chrome did not return pop-up fallback JSON');
} else console.log('skip - no chrome');
console.log('T381 TESTS PASS:', n);
try { fs.unlinkSync('/tmp/t381-chrome.html'); } catch (e) { } // temp page removed
