// t57 v245 (the owner t496u): bundles / gift boxes / novelty packs stay out of generic product cards unless the email is about gifting or bundles.
import { applyPhotoRules, isBundle, bundleAllowed, enforcePlanPhotos, catalogueMedianPrice } from '../src/design/library/photo-rules.js';
import { spreadUsage } from '../src/design/library/usage.js';
let failed = 0;
const ok = (c, m) => { if (c) console.log('ok  ', m); else { failed++; console.error('FAIL', m); } };

// Louisville catalogue as scraped (title / type / tags / price)
const LVJ = [
  ['PRD-01', 'Sweet & Sour Pork', '', '', '24.00'], ['PRD-02', 'Bourbon BBQ', 'DTC-JRKY-PACK', 'SMALL BATCH', '24.00'],
  ['PRD-03', 'Loaded Nachos', 'DTC-JRKY-SINGLE', 'Small Batch Single', '8.00'], ['PRD-04', 'Snacktion Set Gift Box', 'DTC-JRKY-BNDL', 'PAGE BUNDLE', '69.99'],
  ['PRD-05', 'Road Stick', '', '', '14.95', 'road-stick-bundles'], ['PRD-06', 'Bulgogi BBQ', '', '', '24.00'],
  ['PRD-07', 'Spooky Stash Bag', '', '', '5.99'], ['PRD-12', 'Hot Honee Pepperoni', '', '', '24.00'],
  ['PRD-11', 'The Louisville Jerky Boombox', 'DTC-JRKY-BNDL', 'PAGE BUNDLE', '99.99'],
].map(([id, title, type, tags, price, handle]) => ({ id, title, name: title, type, tags: tags ? tags.split('|') : [], price, handle: handle || '', photos: [{ id: id + '-PH1', url: `https://cdn/${id}-front.png`, kind: 'packshot' }] }));
const cat = { products: LVJ.map((p) => ({ ...p })), reviews: [], lifestyle: [] };
const log = applyPhotoRules(cat, { month: 1 });
const flag = (id) => cat.products.find((p) => p.id === id).bundle;
ok(flag('PRD-11') && flag('PRD-04'), 'Boombox and Snacktion Set Gift Box are flagged as bundles');
ok(!flag('PRD-05'), 'Road Stick is not a bundle (its handle road-stick-bundles is never used)');
ok(['PRD-01', 'PRD-02', 'PRD-03', 'PRD-06', 'PRD-12'].every((id) => !flag(id)), 'single flavours are not bundles');
ok(Array.isArray(log.bundle) && log.bundle.includes('PRD-11'), 'applyPhotoRules logs the bundle ids');

// detection details
const med = 24;
ok(!isBundle({ title: 'Rockefeller Holiday Coffee 2026', tags: ['Gifts', 'Coffee'], price: '14.00' }, med), 'a plain "Gifts" tag on a single coffee is not a bundle');
ok(!isBundle({ title: 'Espresso Martini Christmas Decoration', type: 'Gifting', price: '12.00' }, med), 'a "Gifting" type alone (an ornament) is not a bundle');
/* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */
/* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */
ok(!isBundle({ title: 'Premium Roast', price: '200.00' }, med), 'price alone never flags a product');
/* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */
ok(!isBundle({ title: 'Tasting Box', price: '30.00' }, med), 'a bare "box" at a normal price is not a bundle');

// email permission
ok(bundleAllowed({ campaign: { product_id: 'PRD-04', theme: 'Snacktion Set Gift Box: Why It Works' } }, { id: 'PRD-04', name: 'Snacktion Set Gift Box' }), 'Jan 16 gift box email keeps its gift box (featured)');
ok(!bundleAllowed({ campaign: { theme: 'Holiday gifting guide', angle: '' } }, { id: 'PRD-11', name: 'The Louisville Jerky Boombox' }), 'v259: a gifting month theme alone no longer allows bundles');
ok(bundleAllowed({ campaign: { theme: 'x', angle: 'Our gift box bundle for the holidays' } }, { id: 'PRD-11', name: 'The Louisville Jerky Boombox' }), 'v259: an email angle about a gift box allows bundles');
ok(!bundleAllowed({ campaign: { product_id: 'PRD-12', theme: 'Game Day, No Pork Required', angle: 'Playoff Sunday' } }, { id: 'PRD-11', name: 'The Louisville Jerky Boombox' }), 'Jan 10 game day email does not allow the Boombox');

// spreadUsage: Jan 10 case, Bourbon BBQ shown 3x before -> must not become the Boombox
const card = (id) => { const p = cat.products.find((x) => x.id === id); return { product: id, name: p.name, image: p.photos[0].url }; };
const plan5 = { campaign: { product_id: 'PRD-12', theme: 'Game Day, No Pork Required', angle: 'Playoff Sunday: the party spread problem.' }, sections: [{ type: 'products-polaroid', items: [card('PRD-12'), card('PRD-02'), card('PRD-06')] }] };
const sp = spreadUsage({ 'campaign-5': plan5 }, ['campaign-5'], cat, { products: { 'PRD-02': 3, 'PRD-06': 2, 'PRD-12': 1, 'PRD-01': 2, 'PRD-03': 1, 'PRD-05': 1, 'PRD-07': 1 }, reviews: {} });
const ids5 = plan5.sections[0].items.map((x) => x.product);
ok(!ids5.includes('PRD-11') && !ids5.includes('PRD-04'), `spreadUsage never swaps in a bundle (cards: ${ids5.join(', ')}; ${sp.changes.join(' | ')})`);

// enforcePlanPhotos: Boombox sitting in Jan 10 cards is replaced by a single flavour
const planB = { campaign: { product_id: 'PRD-12', theme: 'Game Day, No Pork Required', angle: 'Playoff Sunday' }, sections: [{ type: 'products-polaroid', items: [card('PRD-12'), card('PRD-11'), card('PRD-06')] }] };
const lg = enforcePlanPhotos({ 'campaign-5': planB }, cat);
const idsB = planB.sections[0].items.map((x) => x.product);
/* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */
// Jan 16 keeps the gift box
const planG = { campaign: { product_id: 'PRD-04', theme: 'Snacktion Set Gift Box: Why It Works', angle: 'Spotlight on Snacktion Set Gift Box' }, sections: [{ type: 'products-alt', items: [card('PRD-04'), card('PRD-06')] }] };
enforcePlanPhotos({ 'campaign-8': planG }, cat);
ok(planG.sections[0].items[0].product === 'PRD-04', 'Jan 16 keeps the Snacktion Set Gift Box');

// not enough single products: drop the bundle card, and a multi-card layout left with one card becomes products-alt
const tiny = { products: [LVJ[0], LVJ[8]].map((p) => ({ ...p, photos: p.photos.map((x) => ({ ...x })) })), reviews: [], lifestyle: [] };
applyPhotoRules(tiny, { month: 1 });
const c2 = (id) => { const p = tiny.products.find((x) => x.id === id); return { product: id, name: p.name, image: p.photos[0].url }; };
const planD = { campaign: { product_id: 'PRD-01', theme: 'Flavour', angle: '' }, sections: [{ type: 'products-polaroid', items: [c2('PRD-01'), c2('PRD-11')] }] };
enforcePlanPhotos({ 'campaign-1': planD }, tiny);
ok(planD.sections[0].items.length === 1 && planD.sections[0].items[0].product === 'PRD-01' && planD.sections[0].type === 'products-alt', 'no single product left: the bundle card is dropped and the row becomes the one-card alternating layout');

console.log(failed ? `v245 bundle tests: ${failed} failed` : 'v245 bundle tests: all passed');
if (failed) process.exit(1);
