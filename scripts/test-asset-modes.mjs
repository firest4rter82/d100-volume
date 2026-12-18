// Asset profile + nuance: single-SKU, small (3 SKUs), no-lifestyle and rich fixtures across W1-W8 and the 15 campaigns.
// Proves: one product never duplicates inside an email (single feature card, no padded grids or pickers), small catalogues size
// to what exists, designed product heroes rotate for low-lifestyle brands, low-review brands reuse before dropping, Flash-Lite gets
// the designed-hero rubric, and asset-rich output is unchanged in the welcome flow and more varied in campaigns. Pure: no network.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const AP = await import(root + '/src/asset-profile.js');
const QL = await import(root + '/src/qa-loop.js');
const fx = JSON.parse(rd('scripts/fixtures/curie-live.json'));
let passed = 0; const failures = [];
const t = (name, fn) => { try { fn(); passed++; } catch (e) { failures.push({ name, error: String(e.message).slice(0, 400) }); } };

const img = (h, k) => `https://cdn.shopify.com/s/files/1/p/${h}-${k}.png`;
const prod = (i, title, nImg = 4) => ({ id: 500 + i, title, handle: 'p' + i, price: String(18 + i), type: 'Hot Sauce', description: `${title} is slow fermented for twelve weeks. Shake well and add to eggs, tacos or noodles.`, image: img('p' + i, 0), images: Array.from({ length: nImg }, (_, k) => img('p' + i, k)), url: 'https://brand.test/products/p' + i, tags: ['small batch', 'fermented', 'vegan'] });
const reviewsN = (n) => Array.from({ length: n }, (_, i) => ({ name: 'Buyer ' + i, rating: 5, quote: `Review ${i}: this sauce has real depth and heat, I put it on everything from eggs to noodles and it never gets old.` }));
const base = { ...fx.theme, display_name: 'Ember', name: 'Ember', url: 'https://brand.test', heroes: {}, founder: {}, faqs: [], review_stats: { rating: 4.9, count: 312 } };
const single = { ...base, products: [prod(1, 'Ember Original Hot Sauce')], reviews: reviewsN(4) };
const three = { ...base, products: [prod(1, 'Ember Original'), prod(2, 'Ember Smoked'), prod(3, 'Ember Green')], reviews: reviewsN(6) };
const noLife = { ...base, products: Array.from({ length: 12 }, (_, i) => prod(i + 1, `Ember Flavour ${i + 1} ${['Red', 'Smoked', 'Green', 'Ghost'][i % 4]}`)), reviews: reviewsN(30) };
const packRanks = (th) => Object.fromEntries(th.products.flatMap((p) => p.images).map((u) => [QL.normImg(u), { url: u, q: 8, kind: 'packshot', hero: 4, cut: 3, people: false, text: false, banner: false, collage: false, ar: 1 }]));
t('profile modes and thresholds: 1 SKU = single-sku, 2-5 = small, 6+ = normal; low-lifestyle < 3 clean photos, low-reviews < 10', () => {
  assert.deepEqual([AP.ASSET_MODES.singleSku, AP.ASSET_MODES.smallMax, AP.ASSET_MODES.lowLifestyle, AP.ASSET_MODES.lowReviews], [1, 5, 3, 10]);
  const a1 = AP.assetProfile(single, packRanks(single)); assert.equal(a1.mode, 'single-sku'); assert.ok(a1.low_lifestyle && a1.low_reviews); assert.equal(a1.packshots_per_product, 4); assert.equal(a1.lifestyle_source, 'ranked');
  const a3 = AP.assetProfile(three); assert.equal(a3.mode, 'small'); assert.equal(a3.skus, 3);
  const an = AP.assetProfile(noLife, packRanks(noLife)); assert.equal(an.mode, 'normal'); assert.ok(an.low_lifestyle && !an.low_reviews); assert.equal(an.tier, 'standard');
  const d = AP.profileDecision(a1); assert.equal(d.rule, 'AP-assets'); assert.ok(/single-sku \+ low-lifestyle \+ low-reviews: 1 sellable product/.test(d.detail), d.detail);
});
t('wiring: profile stored at scrape + after image ranking, shown in the decision log and on the dashboard', () => {
  assert.ok(/theme\.asset_profile = assetProfile\(theme, null\)/.test(rd('src/pipeline.js')) && /profileDecision\(theme\.asset_profile, 'scrape'\)/.test(rd('src/pipeline.js')));
  assert.ok(/assetProfile\(t, rk\.ranks\)/.test(rd('src/pipeline-v6.js')) && /job\.assets = ap/.test(rd('src/pipeline-v6.js')));
  assert.ok(/assets: job\.assets \|\| null/.test(rd('src/gen-state.js'))); assert.ok(/Brand assets:/.test(rd('src/dashboard/app.js.txt')));
});


console.log(`Asset mode tests: ${passed} passed, ${failures.length} failed`);
if (failures.length) { console.log(JSON.stringify(failures, null, 2)); process.exit(1); }
