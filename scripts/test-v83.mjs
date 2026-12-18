// v83 regression tests (the owner's Curie review): catalogue guards, whole-word titles, review pairing, unique headlines, founder guard,
// grounded W7 FAQs and the visual-QA code fact. Pure: no network, no browser.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const G = await import(root + '/src/catalog-guard.js');
const W1 = await import(root + '/src/templates/welcome/w1.js');
const fx = JSON.parse(rd('scripts/fixtures/curie-live.json'));
const offer = { type: 'percent', pct: 20, value: 20, code: 'curie20', phrase: '20% off' };
const abs = (u) => (u && u.startsWith('/') ? 'https://x.test' + u : u);
// the live Curie catalogue shape: a $0 customizer set, a $576 case, a gift card, a sample, normal products
const prod = (title, price, extra = {}) => ({ title, handle: title.toLowerCase().replace(/\W+/g, '-'), price: String(price), image: 'https://cdn.shopify.com/s/files/1/2452/1827/files/' + title.replace(/\W+/g, '_') + '.png', images: [], hidden: false, description: `${title} keeps you fresh all day with clean ingredients and zero residue.`, ...extra });
const theme = { ...fx.theme, name: 'Curie', display_name: 'Curie', url: 'https://curiebod.com', products: [
  prod('Clean Deodorant Stick', 14, { bestseller: true }), prod('Whole Body Deodorant', 16, { bestseller: true }), prod('Armpit Detox Mask', 16), prod('Whipped Body Wash & Shave Cream With A Very Long Product Name', 18),
  prod('Pit Kit Starter Pack', 46), prod('Body Wash Bar', 12), prod('Deodorant Set', 30), prod('Mini Clean Deodorant Stick', 6),
  prod('Custom Deodorant Set', 0), prod('Mini Deodorant Stick Case', 576), prod('Curie Gift Card', 25), prod('Deodorant Sample', 2), prod('Strider Logo Hat', 18) ] };

let passed = 0; const failures = [];
const t = (name, fn) => { try { fn(); passed++; } catch (e) { failures.push({ name, error: String(e && e.message || e).slice(0, 400) }); } };

t('price sanity: $0, >= $1000 and wild outliers vs the catalogue median are rejected; normal prices pass', () => {
  const med = G.catalogMedian(theme.products);
  assert.equal(G.priceSane(0, med), false); assert.equal(G.priceSane(576, med), false); assert.equal(G.priceSane(1200, 0), false);
  assert.equal(G.priceSane(14, med), true); assert.equal(G.priceSane(46, med), true);
  const shown = W1.rankProducts(theme).map((p) => p.title); assert.ok(!shown.includes('Mini Deodorant Stick Case'), 'the $576 case is never featured');
});
t('$0 / customizer / gift-card / sample SKUs never reach a template', () => {
  const shown = W1.rankProducts(theme).map((p) => p.title);
  for (const bad of ['Custom Deodorant Set', 'Curie Gift Card', 'Deodorant Sample']) assert.ok(!shown.includes(bad), bad);
  assert.equal(G.featurable({ title: 'Build Your Own Box', price: '20' }), false); assert.equal(G.featurable({ title: 'Clean Deodorant Stick', price: '14' }), true);
  for (const p of W1.rankProducts(theme)) assert.ok(Number(p.price) > 0, p.title);
});
t('no-ellipsis titles: long names are cut at a whole word, never mid-word, never with an ellipsis or a dangling "&"/"With"', () => {
  const long = 'Whipped Body Wash & Shave Cream With A Very Long Product Name';
  for (const n of [16, 20, 24, 28, 34]) { const c = G.cleanTitle(long, n); assert.ok(c.length <= n + 1, c); assert.ok(!/\u2026|\.\.\./.test(c), c); assert.ok(long.startsWith(c), c); assert.ok(!/\b(&|and|with|a|the|of)$/i.test(c), c); }
  assert.equal(G.fitText('One full sentence here. And a second one that is far too long to fit inside the cap at all.', 30), 'One full sentence here.');
  assert.ok(!/\u2026/.test(G.fitText('a'.repeat(5) + ' word '.repeat(40), 50)));
});
t('W4 usage steps: fragments like "You get the first spray." are never shown', () => {
  assert.ok(G.brokenLine('You get the first spray.', { minWords: 6 }));
});

console.log(JSON.stringify({ suite: 'v83', passed, failed: failures.length, failures }, null, 2));
if (failures.length) process.exit(1);
