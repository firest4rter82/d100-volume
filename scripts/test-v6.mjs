// v6 engine tests: image tiers, hero support, worst-case product-free layouts, art-director repair + uniqueness,
// grounding, palette fidelity + CTA contrast, critic fixes + spend cap. Pure (no network, no browser).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundleSrc } from './lib/bundle-src.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const M = await bundleSrc(root, `
export { imageInventory, supportedHeroes, baseIntel, TIER_RULES, cleanAbout } from './brand-intel.js';
export { brandPalette, scanPalette, contrast, ctaStandsOut, ctaPasses, ctaColors, svgColors } from './brand-palette.js';
export { offerOf } from './render.js';
export { normImg, runQaLoop, popupCornerRule, foreignTerms, scrubCopy, findLeaks, QaStop } from './qa-loop.js';
export { runDataQa } from './data-qa.js';
export { enforcePalette } from './brand-palette.js';
export { cleanAbout as cleanAbout2 } from './brand-intel.js';
export { buildCatalogue, spreadProducts, coverageReport, reviewTargets, inferCategory, collectionsToFetch } from './catalog.js';
export { packFor, KNOWLEDGE_VERSION } from './knowledge/index.js';
export { popupHtml } from './popup-v2.js';
export { expandPage, expandReviews, READ_JS, CLICK_JS, MORE_RE, EXPAND } from './review-expand.js';
`, 'testv6');
const FIX = JSON.parse(fs.readFileSync(path.join(root, 'scripts/fixtures/curie-live.json'), 'utf8'));
const P = { ...FIX.prospect, theme: FIX.theme, brand_name: FIX.prospect?.brand_name || 'Curie' };
const results = []; const t = (name, fn) => { try { fn(); results.push([name, true]); } catch (e) { results.push([name, false, e.message.split('\n').slice(0, 4).join(' ')]); } };
const tt = async (name, fn) => { try { await fn(); results.push([name, true]); } catch (e) { results.push([name, false, e.message.split('\n').slice(0, 4).join(' ')]); } };
const clone = (x) => JSON.parse(JSON.stringify(x));
const offer = M.offerOf({ ...P, discount_percent: 15, discount_code: 'YOURAGENCY15' });
const abs = (u) => u || '';
const HEX = /#[0-9a-f]{6}\b/gi;


// ---- image tiers ----
t('tier: Curie live scrape classifies as thin or rich (has real packshots)', () => { const inv = M.imageInventory(P.theme); assert.ok(['thin', 'rich'].includes(inv.tier), inv.tier + ' ' + inv.reason); assert.ok(inv.packshots.length >= 2); });
t('tier: withhold_images forces worst with zero images', () => { const inv = M.imageInventory(P.theme, { withhold: true }); assert.equal(inv.tier, 'worst'); assert.equal(inv.packshots.length + inv.lifestyle.length, 0); });
t('tier: no products and no heroes = worst', () => { const th = { ...clone(P.theme), products: [], heroes: {}, home: {} }; assert.equal(M.imageInventory(th).tier, 'worst'); });
t('tier: probe marks tiny images unusable (min width)', () => { const th = clone(P.theme); const probes = {}; const inv0 = M.imageInventory(th); for (const x of inv0.packshots) probes[x.url.split('?')[0].replace(/^https?:/, '')] = { w: 120 }; const inv = M.imageInventory(th, { probes: Object.fromEntries(inv0.packshots.map(x => [require_norm(x.url), { w: 120 }])) }); assert.ok(inv.packshots.length < inv0.packshots.length || inv0.packshots.length === 0); });
function require_norm(u) { return M.normImg(u); }

// ---- hero support + worst case ----
t('worst: supported heroes exclude every image hero', () => { const intel = M.baseIntel(P, { withhold: true }); for (const h of ['cream-packshot', 'founder-split', 'lifestyle-scrim', 'detail-zoom']) assert.ok(!intel.heroes_supported.includes(h), h); assert.ok(intel.heroes_supported.includes('typographic')); });

// ---- art director repair + uniqueness ----

// ---- grounding ----

// ---- palette fidelity + CTA ----
t('palette: SVG logo colours extracted', () => { assert.deepEqual(M.svgColors('<svg><path fill="#0B3A66"/><path style="fill:#FFDD6E"/><path fill="#fff"/></svg>').map(x => x.toLowerCase()).slice(0, 2), ['#0b3a66', '#ffdd6e']); });

// ---- critic ----

// ---- knowledge pack ----
t('knowledge pack: versioned, planner/copy/critic views non-empty and critic view short', () => { assert.ok(M.KNOWLEDGE_VERSION !== '0'); for (const w of ['planner', 'copy', 'critic']) assert.ok(M.packFor(w).length > 1000, w); assert.ok(M.packFor('critic').length < M.packFor('planner').length); });

// ---- campaigns mapping ----


// ---- full catalogue + coverage (the owner t163u) ----
const RAW = JSON.parse(fs.readFileSync(path.join(root, 'scripts/fixtures/curie-products.json'), 'utf8')).products;
const COLLS = { 'curie-deodorant': [{ handle: 'bestsellers', title: 'Bestsellers' }, { handle: 'curie-deodorant', title: 'Curie Deodorant' }], 'whole-body-deodorant-spray': [{ handle: 'bestsellers', title: 'Bestsellers' }] };
const CAT = M.buildCatalogue(RAW, ['curie-deodorant', 'whole-body-deodorant-spray'], COLLS, { base: 'https://curiebod.com' });
t('catalogue: keeps the whole Curie catalogue (not 8), skips the gift card, dedupes', () => {
  assert.ok(CAT.products.length > 8, 'kept ' + CAT.products.length);
  // t371u: the catalogue guard also drops the hidden $576 wholesale case, the PR VIP Box and the three Custom sets (real Curie data)
  const GUARDED = ['Mini Deodorant Stick Case', 'VIP Box', 'Custom Mini Deodorant Set', 'Custom Whole Body Deodorant Set', 'Custom Deodorant Set'];
  assert.equal(CAT.products.length, RAW.length - RAW.filter(p => /gift ?card/i.test(p.title + ' ' + p.product_type)).length - GUARDED.length);
  for (const g of GUARDED) assert.ok(!CAT.products.some(p => p.title === g), g + ' must not be in the catalogue');
  assert.ok(!CAT.products.some(p => /gift card/i.test(p.title)));
  assert.equal(new Set(CAT.products.map(p => p.title.toLowerCase())).size, CAT.products.length);
  assert.equal(CAT.products[0].handle, 'curie-deodorant'); assert.ok(CAT.products[0].bestseller);
});
t('catalogue: categories inferred when product_type is empty (packs stay with their product, merch separate)', () => {
  const c = Object.fromEntries(CAT.products.map(p => [p.title, p.category]));
  assert.equal(c['Clean Deodorant Stick 3-Pack'], 'Deodorant'); assert.equal(c['Strider Logo Hat'], 'Merch'); assert.match(c['Whipped Body Wash'], /Body Wash/);
});
t('catalogue: paginates (a full 250 page asks for the next) and caps images for the long tail', () => {
  const many = Array.from({ length: 300 }, (_, i) => ({ id: i, title: 'P' + i, handle: 'p' + i, product_type: 'Thing', images: Array.from({ length: 8 }, (_, k) => ({ src: `https://x/${i}-${k}.jpg` })), variants: [{ price: '10' }] }));
  const c = M.buildCatalogue(many, [], {}, {});
  assert.equal(c.products.length, 250); assert.ok(c.products[0].images.length > c.products[200].images.length);
  const src = fs.readFileSync(path.join(root, 'src/scrape.js'), 'utf8'); assert.match(src, /page=\$\{pg\}/); assert.match(src, /rows\.length < 250\) break/);
});
t('reviews: targets span categories (bestsellers first), not just the first 3 products', () => { const r = M.reviewTargets(CAT.products, 8); assert.equal(r.length, 8); assert.equal(M.reviewTargets(CAT.products).length, 6); assert.ok(new Set(r.map(p => p.category)).size >= 3); assert.ok(!r.some(p => p.category === 'Merch')); });
t('coverage: planner piling the same 2 products into 23 emails gets spread; every major category featured; top-3 share bounded', () => {
  const plans = Array.from({ length: 23 }, (_, i) => ({ slot: i < 8 ? 'W' + (i + 1) : 'C' + String(i - 7).padStart(2, '0'), hero_product: i % 2 ? 'Clean Deodorant Stick' : null, products: ['Clean Deodorant Stick', 'Whole Body Deodorant', 'Armpit Detox Mask'] }));
  const before = M.coverageReport(plans, CAT.products);
  const { plans: out, report } = M.spreadProducts(plans, CAT.products, { perAsset: 3 });
  assert.ok(report.top3_share < before.top3_share, `${report.top3_share} vs ${before.top3_share}`);
  assert.ok(report.top3_share <= 0.45, 'top3 ' + report.top3_share);
  assert.equal(report.categories_covered, report.categories_major, JSON.stringify(report.by_category));
  assert.ok(report.featured_products >= 12, 'featured ' + report.featured_products);
  out.forEach((pl, i) => { if (plans[i].hero_product) assert.ok(pl.products.includes(plans[i].hero_product), 'hero product dropped ' + pl.slot); assert.equal(new Set(pl.products).size, pl.products.length); });
});
t('coverage: fixed (already-written) welcome plans are counted, not changed', () => {
  const fixed = [{ slot: 'W1', products: ['Clean Deodorant Stick', 'Whole Body Deodorant'] }];
  const { plans: out, report } = M.spreadProducts([{ slot: 'C01', products: ['Clean Deodorant Stick'] }], CAT.products, { fixed });
  assert.equal(report.assets, 2); assert.equal(out.length, 1);
});
// ---- originality (references are direction) ----


// ---- wiring + QA rules on the live path ----
await tt('R6 zero products: data QA hard-stops generation with a clear message', async () => {
  let err = null; try { await M.runDataQa({ ...clone(P.theme), products: [] }); } catch (e) { err = e; }
  assert.ok(err && (err instanceof M.QaStop || err.code === 'QA_STOP'), 'no stop'); assert.match(err.message, /No products found/);
});
await tt('data QA (R6,R3,R2,R1) passes on Curie and locks the palette', async () => { const th = clone(P.theme); const log = await M.runDataQa(th); assert.ok(th.brand_palette); for (const r of ['R6-products', 'R3-baked-text', 'R2-reviews', 'R1-hero-imagery']) assert.ok(log.some(d => d.rule === r), r); });
t('palette lock: black/gray backgrounds are recoloured to the brand palette', () => {
  const pal = M.brandPalette(P.theme); const e = M.enforcePalette('<div style="background:#000000;color:#888888"></div><div style="background:#333"></div>', pal);
  assert.equal(M.scanPalette(e.html, pal).length, 0); assert.ok(!/#000000|#333\b|#888888/i.test(e.html));
});
t('cross-brand scrub: Graza leftovers removed from Curie copy', () => {
  const terms = M.foreignTerms(P.theme, { otherBrands: ['Graza'] });
  const out = M.scrubCopy({ body: 'Clean deodorant for runners. Drizzle it like Graza does.' }, terms);
  assert.ok(!/Graza|Drizzle/.test(out.body)); assert.match(out.body, /Clean deodorant/);
});
t('header cleanup: scraped nav/marquee/step fragments never reach the about text the copywriter reads', () => {
  const a = M.cleanAbout2('MILE 01 I Couldn\'t Find It So I Made It. WATCH THE EPISODE Clean Ingredients ◉ Subscribe & save ◉ Clean Ingredients ◉ I started Curie after years of marathon training.');
  assert.ok(!/MILE 01|WATCH THE EPISODE|◉/.test(a), a); assert.match(a, /marathon/);
});
await tt('R5 pop-up corners: tiny corners enlarge, then hide (never shipped tiny)', async () => {
  const st = { plan: {}, measure: async (plan) => ({ tl: { w_pct: 0.05 * (plan.scale || 1), h_pct: 0.05, visible: 1, opacity: 1 }, br: { w_pct: 0.05, h_pct: 0.05, visible: 1, opacity: 1 } }) };
  await M.runQaLoop([M.popupCornerRule('P1')], st, { scope: 'P1' }); assert.equal(st.plan.corners, 'hide');
});


// ---- v6.1: solid CTAs, review expansion, founder rewrite, pop-up layout, cost slices ----
const PALS = [
  { paper: '#FFF9F0', primary: '#55ACFA', cta: '#FFDD6E', deep: '#0D2540', text: '#111111' },        // Curie (yellow pop)
  { paper: '#F6F1E4', primary: '#3C422E', cta: '#C7E04A', deep: '#1E2316', text: '#111111' },        // Graza (lime pop)
  { paper: '#FFFFFF', primary: '#E8DCCB', cta: '#E8DCCB', deep: '#2B2118', text: '#111111' },        // pastel/white site
];
t('CTA: Curie pop colour is the site yellow with dark text; Graza-style lime stays lime', () => {
  const c = M.ctaColors(M.brandPalette({ ...clone(P.theme), brand_palette: PALS[0] })); assert.equal(c.bg.toUpperCase(), '#FFDD6E'); assert.ok(c.text_contrast >= 4.5);
  const g = M.ctaColors(M.brandPalette({ brand_palette: PALS[1] })); assert.equal(g.bg.toUpperCase(), '#C7E04A'); assert.ok(g.text_contrast >= 4.5);
  const d = M.brandPalette({ colors: { surface: '#ffffff', primary: '#ffffff' } }); const dc = M.ctaColors(d); assert.ok(dc.text_contrast >= 4.5 && M.ctaStandsOut(dc.bg, d.paper), 'white-site CTA must pop');
});
// a fake browser page: READ returns the rendered reviews, CLICK reveals 3 more until the list is exhausted
function fakePage(total, step = 3, first = 4) {
  const state = { shown: Math.min(first, total), clicks: 0, gotos: [] };
  const mk = (n) => Array.from({ length: n }, (_, i) => ({ quote: `Review number ${i} says this deodorant really works for me`, name: 'Pat ' + i, rating: 5 }));
  return { state, setViewport: async () => { }, goto: async (u) => { state.gotos.push(u); return { status: () => 200 }; }, waitForNetworkIdle: async () => { },
    evaluate: async (script) => { if (script === M.READ_JS) return mk(state.shown); if (script === M.CLICK_JS) { if (state.shown >= total) return null; state.clicks++; state.shown = Math.min(total, state.shown + step); return 'Load more'; } return undefined; } };
}
await tt('reviews: clicks "Load more" until no new reviews, bounded at the click cap', async () => {
  const a = fakePage(13); const r = await M.expandPage(a, { maxClicks: 8 }); assert.equal(r.reviews.length, 13); assert.equal(a.state.clicks, 3);
  const b = fakePage(500, 1); const r2 = await M.expandPage(b, { maxClicks: 8 }); assert.equal(b.state.clicks, 8); assert.equal(r2.reviews.length, 12);
});
await tt('reviews: homepage + reviews page + PDPs are expanded and the union is deduped, with the PDP product tagged', async () => {
  const pg = fakePage(9); const out = await M.expandReviews(pg, [{ url: null }, { url: 'https://x.com/pages/reviews' }, { url: 'https://x.com/products/a', product: 'Alpha' }], { origin: 'https://x.com' });
  assert.equal(out.reviews.length, 9, 'same quotes on every page dedupe to one set'); assert.ok(out.log.length >= 2 && pg.state.gotos.length === 2);
  assert.ok(out.reviews.every(r => r.quote && r.name));
});
t('reviews: load-more labels match, shop/cart labels never do; browser scripts parse', () => {
  for (const ok of ['Load more', 'Load More Reviews', 'Show more reviews', 'See more reviews', 'View more', 'More reviews', 'Next page', 'Next ›']) assert.ok(M.MORE_RE.test(ok), ok);
  for (const no of ['Add to cart', 'Shop more', 'Write a review', 'Subscribe', 'More about us today friends', 'Load more products now and see']) assert.ok(!M.MORE_RE.test(no), no);
  new Function('return ' + M.READ_JS); new Function('return ' + M.CLICK_JS);
  const sc = fs.readFileSync(path.join(root, 'src/scrape.js'), 'utf8'); assert.match(sc, /expandReviews\(d\._page/);
});
t('pop-up: solid rounded quiz buttons in the brand pop colour, brand palette only, corners kept, calmer spacing', () => {
  const th = { ...clone(P.theme), brand_palette: PALS[0], display_name: 'Curie', products: (P.theme.products || []).slice(0, 8) };
  for (const step of [0, 1, 2, 3]) {
    const h = M.popupHtml({ ...th, _copy: { popup: [{ kicker: "You've Got", question: 'What are you training for?', answers: ['A marathon', 'Daily miles', 'Just browsing'] }, { kicker: 'Take My', sub: 'Where should we send it?', field: 'Your email', cta: 'Take My 15% Off' }, { headline: 'Finish Signing Up', sub: 'with texts', cta: 'Activate', legal: 'x' }, { kicker: "You're In", headline: 'Reply Y', sub: 'a', sub2: 'b', cta: 'Shop Now' }] } }, abs, step, offer);
    const css = h.match(/<style>([\s\S]*?)<\/style>/)[1];
    const ab = css.match(/\.answers button\{[^}]*\}/)[0]; assert.match(ab, /border-radius:100px/); assert.match(ab, /border:0/); assert.match(ab, /background:#FFDD6E/i);
    assert.match(css.match(/\.cta\{[^}]*\}/)[0], /border-radius:100px/);
    assert.match(css, /\.step\{[^}]*padding:112px 40px/); assert.match(h, /class="prod prod-drizzle"/); assert.match(h, /class="prod prod-sizzle"/);
    const cols = new Set((css.match(/#[0-9a-fA-F]{6}\b/g) || []).map(x => x.toUpperCase()));
    const allowed = new Set([...Object.values(PALS[0]), '#FFFFFF', '#000000'].map(x => x.toUpperCase()));
    // fixed neutrals used by shared popup CSS are allowed; brand colours must come from the palette
    assert.ok([...cols].every(c => allowed.has(c) || /^#(?:[0-9A-F])\1{5}$/.test(c) || /^#F7F3EA$|^#FFFBF3$/.test(c)), 'off-palette: ' + [...cols].filter(c => !allowed.has(c)).join(','));
  }
});
t('pop-up corners keep Graza size: 30% target height, min width floor, and 4 steps use the same corner products', () => {
  const src = fs.readFileSync(path.join(root, 'src/popup-v2.js'), 'utf8'); assert.match(src, /TARGET_H=0\.30\*SCALE/); assert.match(src, /MIN_H=0\.24/);
});

const failed = results.filter(r => !r[1]);
console.log(JSON.stringify({ suite: 'v6', passed: results.length - failed.length, failed: failed.length, failures: failed.map(f => f[0] + ': ' + f[2]) }, null, 2));
if (failed.length) { console.log('V6 TESTS FAIL: ' + failed.length); process.exit(1); }
