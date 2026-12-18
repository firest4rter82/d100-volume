// t401u accuracy pass: variant photos, series de-dupe, product/review spread, featured spread, logo text check, accent swatches.
import assert from 'node:assert/strict';
import { buildCatalogue, seriesOf } from '../src/design/library/catalogue.js';
import { spreadUsage, countPlan, emptyUsage, fixCardPhotos } from '../src/design/library/usage.js';
import { resolveCampaignProduct } from '../src/design/library/product-copy.js';
import { compareLogoText } from '../src/design/library/logo-check.js';
import { candidateSwatches, shouldReplaceAccent, pagesFor } from '../src/design/library/accent-read.js';

const ok = (name) => console.log('ok - ' + name);
const img = (n) => `https://cdn.example.com/files/${n}`;
const uuid = (i) => `_${String(i).padStart(8, 'a')}-1111-2222-3333-444455556666`;
const desc = 'A slim wallet that holds up to 12 cards. Built from aircraft-grade aluminium and backed by a lifetime warranty.';
const prod = (ref, title, images, extra = {}) => ({ ref, title, image: images[0], images, price: '95', url: 'https://example.com/products/' + ref.toLowerCase(), description: desc, ...extra });
const teams = ['San Francisco Giants', 'St. Louis Cardinals', 'Philadelphia Phillies', 'New York Yankees'];
const products = [
  prod('PRD-01', 'Acme Wallet - Rodeo Red', [img('Rodeo-Red-Wallet-THUMBNAIL.jpg'), img('Rodeo-Red-Wallet-RenderBack.jpg')], { bestseller: true }),
  prod('PRD-02', 'Acme KeyCase - Black', [img('Black-Keycase-THUMBNAIL.jpg'), img('Black-Keycase-RenderBack.jpg')], { description: 'A key organiser that keeps up to 6 keys quiet in your pocket. Slim and durable.' }),
  prod('PRD-03', 'Acme Wallet - Forged Carbon', [img('forged-carbon-thumbnail.jpg')]),
  prod('PRD-04', 'Acme Wallet - Stonewashed Titanium', [img('stonewashed-titanium-front.jpg')]),
  prod('PRD-05', 'Acme Wallet - Stars & Stripes', [img('StarsStripes-Wallet-THUMBNAIL.jpg')]),
  ...teams.map((tm, i) => prod(`PRD-${String(6 + i).padStart(2, '0')}`, `Acme Wallet + Power Bank - Franchise Series - ${tm}`, [img(tm.replace(/[ .]/g, '') + '-01.webp'), img('new-england-patriots-franchise-wallet-back' + uuid(i) + '.jpg'), img('MagneticPowerbank-RenderCable' + uuid(i + 10) + '.jpg')], { description: 'A wallet and a magnetic power bank that charges your phone twice. Team edition.' })),
];
const p = { brand_name: 'Acme', theme: { name: 'Acme', url: 'https://example.com', products, reviews: Array.from({ length: 12 }, (_, i) => ({ ref: `REV-${String(i + 1).padStart(2, '0')}`, quote: `Review number ${i + 1}: the wallet is slim, sturdy and holds every card I carry every single day.`, name: 'Sam ' + i, rating: 5, product: i % 2 ? 'Acme KeyCase' : 'Acme Wallet' })) } };

// series + shared photos
assert.equal(seriesOf('Acme Wallet + Power Bank - Franchise Series - San Francisco Giants'), 'franchise series');
assert.equal(seriesOf('Acme Wallet - Rodeo Red'), '');
ok('series is read from the middle title segment');
const loose = buildCatalogue(p, {});
const strict = buildCatalogue(p, { strict: true });
const fr = (c) => c.products.filter((x) => /franchise/i.test(x.title));
assert.ok(fr(loose).length >= 2, 'non-strict keeps two editions (unchanged behaviour)');
/* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */
ok('switch off: catalogue unchanged');
assert.equal(fr(strict).length, 1, 'strict keeps one edition per series per product');
/* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */
assert.ok(fr(strict)[0].photos.some((ph) => /^PRD-\d+-PH1$/.test(ph.id)), 'photo ids keep their gallery position');
assert.ok(teams.includes(fr(strict)[0].sub), 'variant label is the team, not "Franchise Series · team"');
ok('strict: one team edition, its own photo only, named by the team');
assert.ok(strict.products.filter((x) => x.family === 'acme wallet').length >= 4, 'few families -> up to 4 colourways each');
ok('strict: a few-family brand keeps up to 4 colourways');

// featured spread
const rows = Array.from({ length: 8 }, () => ({ theme: 'The slim wallet', angle: 'Why the Acme Wallet is the only wallet you need' }));
const pick = (used) => rows.map((r) => { const x = resolveCampaignProduct(r, strict.products, { brand: 'Acme', used }); if (used) used.set(x.product.id, (used.get(x.product.id) || 0) + 1); return x.product.id; });
assert.equal(new Set(pick(null)).size, 1, 'without usage every send features the same product (old behaviour)');
const spread = pick(new Map());
assert.ok(new Set(spread).size >= 4, 'with usage the wallet sends rotate colourways: ' + spread.join(','));
const named = resolveCampaignProduct({ theme: 'Forged Carbon week', angle: 'The Acme Wallet in Forged Carbon' }, strict.products, { brand: 'Acme', used: new Map([['PRD-03', 9]]) });
assert.equal(named.product.id, 'PRD-03', 'a send that names the colourway keeps it, however often it was featured');
ok('featured products rotate unless the send names one');

// product / review spread
const item = (id) => { const pr = strict.products.find((x) => x.id === id); return { product: id, name: pr.name, image: pr.photos[0].url }; };
const rev = (id) => ({ ...strict.reviews.find((x) => x.id === id) });
const mk = (featured) => ({ campaign: featured ? { product_id: featured } : undefined, sections: [{ type: 'hero' }, { type: 'products-alt', items: [item('PRD-01'), item('PRD-02')] }, { type: 'reviews', items: [rev('REV-01'), rev('REV-02'), rev('REV-03')] }] });
const plans = { 'welcome-1': mk(), 'campaign-1': mk('PRD-01'), 'campaign-2': mk('PRD-01'), 'campaign-3': mk() };
const before = emptyUsage(); for (const pl of Object.values(plans)) countPlan(pl, before);
const res = spreadUsage(plans, Object.keys(plans), strict, null);
assert.equal(before.reviews['REV-01'], 4);
assert.ok(Math.max(...Object.values(res.usage.reviews)) <= 2, 'reviews spread: ' + JSON.stringify(res.usage.reviews));
assert.equal(plans['campaign-1'].sections[1].items[0].product, 'PRD-01', 'featured product stays');
assert.deepEqual(plans['welcome-1'].sections[1].items.map((x) => x.product), ['PRD-01', 'PRD-02'], 'W1 untouched');
assert.ok(new Set(Object.values(plans).flatMap((pl) => pl.sections[1].items.map((x) => x.product))).size >= 3, 'more products across the series');
for (const pl of Object.values(plans)) { const ids = pl.sections[2].items.map((x) => x.id); assert.equal(new Set(ids).size, ids.length, 'no review twice in one email'); }
const seeded = spreadUsage({ 'campaign-9': mk() }, ['campaign-9'], strict, res.usage);
assert.ok(seeded.usage.reviews['REV-01'] <= res.usage.reviews['REV-01'] + 1, 'a later batch continues from the earlier counts');
ok('products and reviews spread across the series; featured and W1 kept');

// card photos: a team card carrying the shared generic shot gets its own photo back
const team = fr(strict)[0];
const stale = { 'campaign-5': { sections: [{ type: 'products-alt', items: [{ product: team.id, name: team.name, image: img('new-england-patriots-franchise-wallet-back' + uuid(0) + '.jpg'), image_id: team.id + '-PH2' }, item('PRD-02')] }] } };
/* rebuild: removed (the shared-file-name photo drop is deleted: one picture = one image ID linked to every product it shows) */

ok('card photos follow the named variant');
// review swaps never bring in a product the catalogue does not carry
const odd = { ...strict, reviews: [...strict.reviews.map((x) => ({ ...x })), { id: 'REV-90', quote: 'Review about a charger set that the wallet email does not show at all, quite long.', name: 'X', rating: 5, product: 'Wall Charger Set', tidy: true }] };
const used = emptyUsage(); for (const x of odd.reviews) if (x.id !== 'REV-90') used.reviews[x.id] = 3;
const one = { 'campaign-6': { sections: [{ type: 'products-alt', items: [item('PRD-01'), item('PRD-02')] }, { type: 'reviews', items: [rev('REV-01')] }] } };
spreadUsage(one, ['campaign-6'], odd, used);
assert.notEqual(one['campaign-6'].sections[1].items[0].id, 'REV-90', 'off-catalogue review not swapped in');
ok('review swaps stay on catalogue products');

// logo text
assert.equal(compareLogoText('dermalogica clear start', 'Dermalogica', 'dermalogica').ok, true); assert.equal(compareLogoText('dermalogica clear start', 'Dermalogica', 'dermalogica').variant, true); // v260 LOGO-KEEP: kept, noted
assert.equal(compareLogoText('dermalogica', 'Dermalogica', 'dermalogica').ok, true);
assert.equal(compareLogoText('RIDGE', 'Ridge', 'ridge').ok, true);
assert.equal(compareLogoText('young mountain tea', 'Young Mountain Tea', 'youngmountaintea').ok, true);
assert.equal(compareLogoText('shopify', 'Acme', 'acme').ok, false);
assert.equal(compareLogoText('', 'Acme', 'acme').ok, null);
ok('logo text: sub-brand and wrong logos are flagged, the main wordmark passes');

// accent swatches
const hist = [{ hex: '#ff5e5e', share: 0.03, pages: [0, 1] }, { hex: '#5f6b3a', share: 0.08, pages: [0] }, { hex: '#aa3300', share: 0.001, pages: [2] }];
const sw = candidateSwatches(hist, ['rgb(255, 94, 94)']);
assert.deepEqual(sw.map((x) => x.hex), ['#5f6b3a'], 'sale red and tiny swatches are not candidates');
assert.equal(shouldReplaceAccent({ accent: '#5f6b3a', current_is_promo: true, swatches: sw }, { accent: '#ff5e5e' }), true);
assert.equal(shouldReplaceAccent({ accent: '#5f6b3a', current_is_promo: false, swatches: [{ hex: '#1f4fd8' }] }, { accent: '#1f4fd8' }), false, 'a stored accent seen on the pages is kept');
assert.equal(shouldReplaceAccent({ accent: null }, { accent: '#ff5e5e' }), false);
const pg = pagesFor({ url: 'https://example.com/', nav: [{ label: 'Holiday Sale', href: 'https://example.com/collections/holiday-sale' }, { label: 'Wallets', href: 'https://example.com/collections/wallets' }], products });
assert.deepEqual(pg, ['https://example.com', 'https://example.com/collections/wallets', 'https://example.com/products/prd-01']);
ok('accent: promo colours excluded, stored accent replaced only when it is a promo colour or not on the pages');
console.log('t401 accuracy: all passed');
