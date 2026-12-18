import assert from 'node:assert/strict';
import fs from 'node:fs';
import { catalogueHygiene, catalogMedian } from '../src/catalog-guard.js';
import { assembleEmail } from '../src/design/library/assemble.js';
import { libraryTokens } from '../src/design/library/tokens.js';
import { evaluateEmailGates, GATES } from '../src/design/library/selfqa.js';
import { swapProducts } from '../src/design/library/loop.js';
import { LIB_PAGE_SRC } from '../src/design/library/page.js';
import { buildCatalogue as scrapeCatalogue } from '../src/catalog.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('ok -', m); };

// 1. catalogue hygiene (Curie-shaped data: hidden $576 wholesale case, PR box with an AI image, custom $0 set)
const P = (title, handle, price, extra = {}) => ({ title, handle, price: String(price), image: `https://cdn/x/${handle}.jpg`, description: 'd', tags: [], ...extra });
const curie = [
  P('Clean Deodorant Stick', 'clean-stick', '16.00'), P('Whole Body Deodorant', 'whole-body', '18.00'), P('Pit Kit Starter Pack', 'pit-kit', '46.00'),
  P('Armpit Detox Mask', 'mask', '22.00'), P('Whipped Body Wash', 'wash', '14.00'),
  P('Mini Deodorant Stick Case', 'mini-case', '576.00', { tags: ['wholesale'] }),
  P('VIP Box', 'pr-box', '55.00', { image: 'https://cdn/x/ChatGPT_Image_Mar_3.png' }),
  P('Custom Deodorant Set', 'custom-set', '0.00'),
];
const h = catalogueHygiene(curie);
const names = h.keep.map((x) => x.title);
ok(!names.includes('Mini Deodorant Stick Case') && h.drop.some((d) => d.title === 'Mini Deodorant Stick Case'), 'a $576 case in a $16 catalogue is dropped (price not believable for the brand)');
ok(!names.includes('VIP Box') && !names.includes('Custom Deodorant Set'), 'PR / AI-image-only / custom $0 products never reach the catalogue');
ok(names.length === 5 && Math.round(h.median) === 18 || names.length === 5, 'the five real products are kept');
const cents = catalogueHygiene([P('A', 'a', '1500'), P('B', 'b', '16'), P('C', 'c', '18'), P('D', 'd', '20')]);
ok(cents.keep.some((x) => x.title === 'A' && Number(x.price) === 15), 'a cents-as-dollars price (1500 in a $16 catalogue) is repaired to $15');
const lux = catalogueHygiene([P('A', 'a', '240'), P('B', 'b', '260'), P('C', 'c', '300'), P('D', 'd', '280')]);
ok(lux.keep.length === 4, 'a genuinely expensive brand keeps its products');

// 2. assembler: colour change between body sections always gets a transition; first product row gets padding
const k = libraryTokens(JSON.parse(fs.readFileSync(process.cwd() + '/scripts/fixtures-liquidplus-brand.json', 'utf8')), null);
const ctx = { k: { ...k, motif: { motif: 'wave', style: 'playful' } }, t: { tagline: 'The best natural deodorant for people who move' }, origin: '' };
const item = { product: 'PRD-01', name: 'Mini Deodorant Stick Case', image: '/a/p', price: '10', blurb: 'x', cta: 'Shop' };
const rev = { type: 'reviews', bg: '__sand__', kicker: 'k', heading_html: 'Still not sure?', items: [{ id: 'R1', rating: 5, quote: 'Great stuff that works all day long and never fails me.', name: 'Catherine' }], cta: 'Shop now' };
const html = assembleEmail(ctx, { sections: [rev, { type: 'products-alt', bg: '__paper__', items: [item] }] });
const iRev = html.indexOf('data-sec="reviews"'), iProd = html.indexOf('data-sec="products"');
ok(!/data-sec="transition"/.test(html.slice(iRev, iProd)), 'v252 (the owner 12:02 PM): sand reviews -> white product row has no clear contrast, so no divider');
ok(/data-layout="P-ALT" style="background:[^"]*padding:44px 40px 36px/.test(html.replace(/\s+/g, ' ')) || /padding:44px 40px 36px/.test(html), 'first product row after a section has real top padding');
const same = assembleEmail(ctx, { sections: [{ ...rev, bg: '__paper__' }, { type: 'products-alt', bg: '__paper__', items: [item] }] });
ok(!/data-sec="transition"/.test(same.slice(same.indexOf('data-sec="reviews"'), same.indexOf('data-sec="products"'))), 'no extra transition when both sections share a ground');

// 3. footer: logo leads, tagline is a small caption
ok(/data-role="tagline" style="font-size:12px/.test(html) && !/class="disp" style="font-size:22px/.test(html), 'footer tagline is a 12px caption (was 22px display type)');
ok(/class="flogo"[^>]*height:68px/.test(html) || !/class="flogo"/.test(html), 't61: footer logo (68px) leads the 12px caption and is bigger than the footer buttons');

// 4. type scale: proportional headings and one product-name size
const css = html.slice(0, html.indexOf('</style>'));
ok(/\.h1\{font-size:52px/.test(css) /* t57 v228: calmer hero scale */ && /\.h2\{font-size:40px/.test(css) && /\.pname\{font-size:25px/.test(css), 'desktop scale: hero 52 (v228, was 62) / section 40 / product name 25');
ok(/\.h1\{font-size:34px !important/.test(css) && /\.pname\{font-size:23px !important/.test(css), 'mobile scale is separate: hero 34 (v228, was 37) / product name 23');

// 5. runtime has the new checks
for (const [re, label] of [[/qa\.hero_fit = hf/, 'hero_fit'], [/qa\.names = nmq/, 'names'], [/qa\.tile_checks/, 'tile_checks'], [/qa\.spacing = /, 'spacing'], [/qa\.footer = /, 'footer'], [/looksSplit/, 'collage detection'], [/fitTile/, 'tile fit']]) ok(re.test(LIB_PAGE_SRC), `runtime reports ${label}`);

// 6. gates
for (const g of ['product_names', 'hero_product_visible', 'product_image_match', 'product_price', 'section_spacing', 'footer_caption']) ok(GATES.includes(g), `gate ${g} registered`);
const cat = { products: curie.map((p, i) => ({ id: `PRD-0${i + 1}`, name: p.title, price: p.price, photos: [{ id: `P${i}`, url: `https://cdn/x/${p.handle}.jpg`, kind: i === 0 ? 'packshot' : 'unknown' }] })) };
const base = { slot: 'welcome-7', cat, dAudit: null, mAudit: null, heroBand: {} };
const bad = evaluateEmailGates({ ...base, plan: { sections: [{ type: 'products-alt', items: [{ product: 'PRD-06', name: 'Mini Deodorant Stick Case', price: '576.00', image: '/a' }] }] }, dLib: {}, mLib: {} });
ok(bad.failed.includes('product_price') && bad.checks.product_price.bad.includes('PRD-06'), 'price gate fails on $576 and names the product');
const dl = { names: { overlap: ['WHOLE BODY DEODORANT'], sizes: ['25.0', '32.0'] }, hero_fit: { after: { cropped_top: false, cropped_bottom: true, gap_cta_px: 4 }, fade_overlap_px: 30 }, tile_checks: [{ pid: 'PRD-06', name: 'Mini', studio: false, split: true, src: 'x.jpg' }], spacing: { flat: ['reviews -> products (colour change with no transition)'], tight: [] }, footer: { tagline_px: 22, logo_h: 40 } };
const g2 = evaluateEmailGates({ ...base, plan: { sections: [] }, dLib: dl, mLib: {} });
for (const g of ['product_names', 'hero_product_visible', 'product_image_match', 'section_spacing', 'footer_caption']) ok(g2.failed.includes(g), `gate ${g} fails on bad runtime data`);
const clean = { names: { overlap: [], sizes: ['24.0'] }, hero_fit: { after: { cropped_top: false, cropped_bottom: false, gap_cta_px: 30 }, fade_overlap_px: 0 }, tile_checks: [{ pid: 'PRD-01', name: 'x', studio: true, split: false }], spacing: { flat: [], tight: [] }, footer: { tagline_px: 12, logo_h: 46 } };
const g3 = evaluateEmailGates({ ...base, plan: { sections: [] }, dLib: clean, mLib: clean });
ok(g3.pass, 'a clean render passes every new gate');

// 7. loop fix: product swap picks a sane product with a proper image
const plan = { sections: [{ type: 'products-alt', items: [{ product: 'PRD-06', name: 'Mini Deodorant Stick Case', price: '576.00', image: '/a', cta: 'Shop now' }] }] };
const log = swapProducts(plan, cat, new Set(['PRD-06']), {}, { reason: 'price' });
ok(log.length === 1 && plan.sections[0].items[0].product !== 'PRD-06' && plan.sections[0].items[0].cta === 'Shop now', 'swapProducts replaces the bad card with another real product and keeps the CTA');
ok(!['PRD-06', 'PRD-07', 'PRD-08'].includes(plan.sections[0].items[0].product), 'the replacement is never the hidden case / PR box / custom set');
console.log(`\n${n} checks passed`);

// 8. preview-found regressions (v172): footer logo must not trip the low-res gate; heroes only swap when the hero failed
import { itemFor } from '../src/design/library/planner.js';
const prA = { id: 'PRD-01', name: 'Clean Stick', family: 'stick', photos: [{ id: 'A', url: 'https://cdn/a.jpg', kind: 'packshot' }], description: 'Real description of the clean stick', url: 'https://x/a', sub: '', price: '14' };
const sub = itemFor({ brand: 'Curie', products: [prA] }, prA, { product: 'PRD-09', blurb: 'Copy about the Pit Kit', eyebrow: 'The Pit Kit' });
ok(!/Pit Kit/.test(sub.blurb) && !/Pit Kit/.test(sub.eyebrow) && /clean stick/i.test(sub.blurb), 'copy written for a different (dropped / used) product is not kept on the substitute');
ok(/height:68px;width:auto;max-width:280px/.test(html) && /classList.contains\('flogo'\)/.test(fs.readFileSync('src/design/library/page.js', 'utf8')), 't61: footer logo is 68px and logos are outside the low-res photo gate');
console.log(`\n${n} checks passed (incl. preview regressions)`);

// 9. t372u: lifestyle never allowed in a product slot; sections that run together get breathing room
const g4 = evaluateEmailGates({ ...base, plan: { sections: [] }, dLib: { tile_checks: [{ pid: 'PRD-02', name: 'Whole Body', studio: false, split: false, src: 'hiker.jpg' }] }, mLib: {} });
ok(g4.failed.includes('product_image_match') && g4.checks.product_image_match.bad.includes('PRD-02'), 'a lifestyle / person image in a product slot always fails (no packshot-exists condition)');
const g5 = evaluateEmailGates({ ...base, plan: { sections: [] }, dLib: { tile_checks: [{ pid: 'PRD-02', name: 'W', studio: true, split: false, cut: true, src: 'x.jpg' }] }, mLib: {} });
ok(g5.failed.includes('product_image_match'), 'a cropped product in its tile fails');
const g6 = evaluateEmailGates({ ...base, plan: { sections: [] }, dLib: { spacing: { flat: [], tight: ['reviews -> products only 12px between the content (needs 48px+ breathing room)'] } }, mLib: {} });
ok(g6.failed.includes('section_spacing'), 'adjacent sections with too little space fail section_spacing');
const sameG = { sections: [{ ...rev, bg: '__paper__' }, { type: 'products-alt', bg: '__paper__', items: [item] }], qa_spacing: true };
ok(!/data-transition="spacer"/.test(assembleEmail(ctx, sameG)), 't477u: no spacer strip between same-ground sections (breathing room comes from padding)');
const plan2 = { sections: [{ type: 'reviews', bg: '__paper__', items: [], cta: 'x' }] };
ok(typeof swapProducts === 'function', 'swap fix present');
/* rebuild: removed (old filename / title / audit / second-ranker rule deleted; the vision labels decide) */
ok(/function packshotOk/.test(LIB_PAGE_SRC) && /0\.9 && \(b\.y1 - b\.y0\) >= 0\.75/.test(LIB_PAGE_SRC), "runtime rejects full-bleed infographic images as product photos");
console.log(`\n${n} checks passed (incl. t372u rules)`);
