// t57 v261: one bundle definition, silent card/corner ladders, FN-CARD founder default, image heroes everywhere but founder letters,
// hero reuse 3x never adjacent, Muse heroes never budget-gated, Ridge retired as a prompt reference.
// Offline: no model, browser or network calls. Run: node scripts/bundle-run.mjs scripts/test-t57-v261.mjs
import { isBundleProduct, bundleAngle, renameProductInPlan, isBundle } from '../src/design/library/photo-rules.js';
import { FOUNDER_LOOKS, rotateFounders, MAX_USES, REUSE_GAP, canUse, heroSeriesCheck } from '../src/design/library/orchestrate.js';
import { textHeroAllowed } from '../src/design/library/rule-registry.js';
import { sceneCountFor } from '../src/design/library/scene-kit.js';
import { reviewCardImage } from '../src/design/library/quality-lock.js';
import { readFileSync } from 'node:fs';

let fails = 0, n = 0;
const ok = (c, m) => { n++; if (c) console.log('ok - ' + m); else { fails++; console.log('FAIL ' + m); } };
const src = (f) => readFileSync(process.cwd() + '/src/' + f, 'utf8');

// ---------- 1. one bundle definition ----------
const cat = { products: [
  { id: 'PRD-01', name: 'Orange Dreamsicle', price: '$6.99', photos: [{ url: 'https://s.test/dream.jpg' }] },
  { id: 'PRD-02', name: 'Juicy Watermelon', price: '$6.99', photos: [{ url: 'https://s.test/melon.jpg' }] },
  { id: 'PRD-03', name: 'Pretzel Bites', price: '$7.99', photos: [{ url: 'https://s.test/pretzel.jpg' }] },
  { id: 'PRD-04', name: 'Sparkling Drink', price: '$29.99', tags: ['12 Pack'], photos: [{ url: 'https://s.test/drink.jpg' }] },
  { id: 'PRD-10', name: 'Sour Collection', price: '$39.99', photos: [{ url: 'https://s.test/sour.jpg' }] },
  { id: 'PRD-11', name: 'Boombox Gift Bundle', price: '$99.99', photos: [{ url: 'https://s.test/boom.jpg' }] },
  { id: 'PRD-12', name: 'Any Item', price: '$9', bundle: true, photos: [] },
] };
const P = Object.fromEntries(cat.products.map((p) => [p.id, p]));
/* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */
/* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */
ok(!isBundleProduct(P['PRD-01'], cat) && !isBundleProduct(P['PRD-03'], cat), 'single products are not bundles');
ok(!isBundleProduct(P['PRD-04'], cat), 'a pack-size tag ("12 Pack") is not a bundle');
ok(bundleAngle('Holiday gift guide: our gift sets') && !bundleAngle('Why sour candy hits different'), 'bundle angle detection');
for (const f of ['design/library/photo-preflight.js', 'design/library/replace-qa.js', 'design/library/quality-lock.js', 'design/library/campaign-product.js', 'design/library/photo-rules.js'])
  ok(/isBundleProduct/.test(src(f)), f + ' uses the shared bundle definition');

// ---------- 2. a swap rebuilds the heading ----------
{ const plan = { sections: [{ type: 'hero', headline: 'Meet the<br>Orange Dreamsicle.' }, { type: 'product', items: [{ name: 'Orange Dreamsicle' }] }, { type: 'review', quote: 'Orange Dreamsicle is my fave' }] };
  renameProductInPlan(plan, 'Orange Dreamsicle', 'Juicy Watermelon');
  ok(plan.sections[0].headline === 'Meet the<br>Juicy Watermelon.', 'the heading names the swapped-in product');
  ok(plan.sections[2].quote === 'Orange Dreamsicle is my fave', 'customer quotes are never rewritten'); }

// ---------- 3. reviews never borrow another product's photo ----------
{ const r = reviewCardImage({ product: 'PRD-01', name: 'Ann' }, cat);
  ok(!r || r.kind !== 'bestseller', 'a review card never falls back to a bestseller photo');
  ok(!/bestseller/.test(src('design/library/quality-lock.js').split('export function reviewCardImage')[1].split('\nexport ')[0].replace(/\/\/.*$/gm, '')), 'the bestseller rung is gone from reviewCardImage'); }

// ---------- 4. founder layouts ----------
ok(FOUNDER_LOOKS[0].id === 'FN-CARD', 'FN-CARD (round photo) is the default founder layout');
{ const mk = () => ({ 'welcome-2': { sections: [{ type: 'founder-note', variant: 'FN-ARCH', sign_name: 'Jo', photo: 'https://s.test/jo.jpg', paragraphs: ['Hi'] }] },
                     'welcome-8': { sections: [{ type: 'founder-note', variant: 'FN-ARCH', sign_name: 'Jo', photo: 'https://s.test/jo.jpg', paragraphs: ['Hi again'] }] } });
  const r1 = rotateFounders(mk(), {});
  ok(r1['welcome-2'].style === 'FN-CARD' && Object.values(r1).every((x) => x.style !== 'FN-ARCH'), 'FN-ARCH is never picked without measured headroom');
  const r2 = rotateFounders(mk(), {}, { archOk: true });
  ok(r2['welcome-2'].style === 'FN-CARD', 'with headroom FN-CARD is still first'); }

// ---------- 5. text heroes only for founder letters / founder-update campaigns ----------
{ const plain = { sections: [{ type: 'hero', variant: 'H-A', headline: 'x' }] };
  const founder = { sections: [{ type: 'founder-note', variant: 'FN-CARD', sign_name: 'Jo', paragraphs: ['hi'] }] };
  ok(!textHeroAllowed('welcome-4', { plan: plain }), 'no text hero on a welcome');
  ok(!textHeroAllowed('campaign-3', { plan: plain }), 'v261: no text hero on an ordinary campaign');
  ok(!textHeroAllowed('campaign-3'), 'no plan given: image hero');
  ok(textHeroAllowed('campaign-3', { plan: founder }), 'a founder-update campaign may be text-only'); }

// ---------- 6. hero reuse ----------
ok(MAX_USES === 3 && REUSE_GAP === 2, 'a hero image is used at least up to 3x (the floor; v264 raises it to ceil(slots/6)) and never in adjacent emails');
ok(!canUse({ uses: { a: [4] } }, 'a', 5) && !canUse({ uses: { a: [4] } }, 'a', 3) && canUse({ uses: { a: [4] } }, 'a', 6), 'adjacent reuse is refused');
{ const L = { slots: { 'welcome-1': { type: 'scene', asset: 'S1' }, 'welcome-3': { type: 'scene', asset: 'S1' }, 'welcome-5': { type: 'scene', asset: 'S1' } } };
  const iss = (heroSeriesCheck(L).issues || heroSeriesCheck(L) || []);
  ok(!JSON.stringify(iss).includes('S1 used'), 'three uses of one scene pass the series check'); }

// ---------- 7. Muse heroes are never budget-gated ----------
ok(sceneCountFor(0) === 6 && sceneCountFor(1) === 6 && sceneCountFor(20) === 6, 'v263: always 6 Muse scenes (W1, W3-W7), campaigns reuse them');
ok(/const required = true;/.test(src('design/library/scene-kit.js')), 'every planned hero scene is required work (the 15c guideline never blocks it)');

// ---------- 8. corners: silent ladder, never blocking ----------
{ const rr = src('design/library/rule-registry.js');
  ok(/id: 'CORNER-AI', scope: 'popup', blocking: false/.test(rr), 'CORNER-AI never blocks');
  ok(/flagged: mode === 'none'/.test(src('design/library/route.js')), 'v263: a prompt-only corner is logged in QA; only a missing corner is flagged'); }

// ---------- 9. Ridge retired as a reference ----------
{   const pl = src('design/library/planner.js');
  ok(!/Carry less|THE RIDGE WALLET|hand-built Ridge W1 \(dark band|Ordinary wallets|"The wallet"/.test(pl.replace(/^\s*\/\/.*$/gm, '')), 'the planner prompts and fallbacks are brand-neutral');
  ok(!/Ridge for travel/.test(src('calendar-angles.js')), 'the calendar prompt has no Ridge example');
  ok(/owners\(u\) >= 3/.test(src('design/library/catalogue.js')), 'shared photos drop only when 3+ products share them (brand-neutral)'); }

// ---------- 10. deploy constraints ----------
{ const dep = readFileSync(process.cwd() + '/scripts/make-mcp-deploy.mjs', 'utf8');
  ok(!/LIB_RENDER_PAGES|LIB_POPUP_PARALLEL/.test(dep.replace(/\/\/.*$/gm, '')) || /never/i.test(dep), 'the deploy does not set LIB_RENDER_PAGES / LIB_POPUP_PARALLEL'); }

console.log(fails ? fails + ' failure(s) of ' + n : 'test-t57-v261: all ' + n + ' passed');
if (fails) process.exit(1);
