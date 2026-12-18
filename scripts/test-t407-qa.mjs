// t407u QA additions: product identity (exact, from catalogue ids), image-ground runtime block, the self-QA crash fix, the new
// gates and the brand-match summary. Offline.
import assert from 'node:assert';
import { identityIssues, repairIdentity } from '../src/design/library/qa-identity.js';
import { GATES } from '../src/design/library/selfqa.js';
import { LIB_PAGE_SRC } from '../src/design/library/page.js';
import fs from 'node:fs';
const ok = (c, m) => { assert.ok(c, m); console.log('ok - ' + m); };

const cat = { products: [
  { id: 'PRD-01', name: 'Ridge Wallet', title: 'Ridge Wallet - Rodeo Red', price: '95', photos: [{ url: 'https://cdn.test/Rodeo-Red-THUMB.jpg', kind: 'packshot' }, { url: 'https://cdn.test/Rodeo-life.jpg', kind: 'lifestyle' }] },
  { id: 'PRD-02', name: 'Ridge KeyCase', title: 'Ridge KeyCase', price: '45', photos: [{ url: 'https://cdn.test/KeyCase-THUMB.jpg', kind: 'packshot' }] },
], lifestyle: [{ url: 'https://cdn.test/scene.jpg', product: 'PRD-02' }] };
const plan = () => ({ sections: [
  { type: 'products-grid3', items: [
    { product: 'PRD-01', name: 'Ridge Wallet', image: 'https://cdn.test/Rodeo-Red-THUMB.jpg?v=2', price: '95' },
    { product: 'PRD-02', name: 'Ridge Wallet', image: 'https://cdn.test/Rodeo-Red-THUMB.jpg', price: '95' },
    { product: 'PRD-02', name: 'Ridge KeyCase', image: 'https://cdn.test/scene.jpg', price: '45' },
  ] },
  { type: 'reviews-pills', item: { product: 'PRD-09', name: 'Gift card', image: 'https://cdn.test/gc.jpg' } },
] });
const p0 = plan();
const iss = identityIssues(p0, cat);
ok(iss.some((x) => /KeyCase" shows a photo that belongs to another product/.test(x)), 'a card showing another product\'s photo is caught');
ok(iss.some((x) => /card says "Ridge Wallet" but the product is "Ridge KeyCase"/.test(x)), 'a card with the wrong name is caught');
ok(iss.some((x) => /KeyCase" shows \$95 but the catalogue price is \$45/.test(x)), 'a wrong price is caught');
ok(iss.some((x) => /not in the catalogue/.test(x)), 'a product that is not in the catalogue is caught');
ok(!iss.some((x) => /Rodeo-Red-THUMB.jpg\?v=2/.test(x)) && iss.filter((x) => /grid3/.test(x)).length === 3, 'query strings do not cause false alarms; a product\'s own lifestyle photo is fine');
const fx = repairIdentity(p0, cat);
const it = p0.sections[0].items[1];
ok(it.image === 'https://cdn.test/KeyCase-THUMB.jpg' && it.name === 'Ridge KeyCase' && it.price === '45' && it.fit === 'contain', 'repair puts back the product\'s own packshot, name and price');
ok(fx.length === 3 && identityIssues(p0, cat).length === 1, 'after repair only the uncatalogued item is left for the gate');
const withKit = { ...plan(), kit: { cutout: '/a/img_cut1' } }; withKit.sections[0].items[0].image = '/a/img_cut1';
ok(!identityIssues(withKit, cat).some((x) => /Ridge Wallet" shows a photo/.test(x)), 'an image-kit cut-out of the product counts as its own photo');

ok(GATES.includes('product_identity') && GATES.includes('image_ground'), 'the new gates are part of the email gate list');
ok(/t407u image ground/.test(LIB_PAGE_SRC) && /mixBlendMode = 'multiply'/.test(LIB_PAGE_SRC) && /1\.5px solid/.test(LIB_PAGE_SRC), 'the page runtime blends white packshots and frames the rest');
const pv = LIB_PAGE_SRC.indexOf("var v = [c.r, c.g, c.b]; var h = hexOf(v);"), pu = LIB_PAGE_SRC.indexOf("if (name === 'callout' && hb && pdist(v,");
ok(pv > 0 && pu > pv, 'self-QA no longer reads the section colour before it is set (the welcome-email crash)');
const loop = fs.readFileSync('src/design/library/loop.js', 'utf8');
ok(/repairIdentity\(plan, cat\)/.test(loop) && /brand_match: \(\(\) =>/.test(loop) && /off_brand: miss.length >= 2/.test(loop), 'the loop repairs identity before rendering and reports off-brand emails');
// t56: review items carry the reviewer's name and a product NAME (not a catalogue id); they are never "missing products" (Graza Dec 10)
{
  const rp = { sections: [{ type: 'reviews', items: [{ name: 'Annette H.', product: 'Drizzle Glass', text: 'Love it', image: 'https://cdn.test/r.jpg' }, { name: 'B Brittany', product: 'Drizzle & Sizzle Glass', text: 'x' }] },
    { type: 'reviews-pills', item: { product: 'PRD-09', name: 'Gift card', image: 'https://cdn.test/gc.jpg' } }] };
  const ri = identityIssues(rp, cat);
  ok(!ri.some((x) => /Annette|Brittany/.test(x)), 'review author names are never flagged as products missing from the catalogue');
  ok(ri.some((x) => /Gift card" is not in the catalogue/.test(x)), 'a catalogue id (PRD-09) that does not exist is still caught');
  const before = JSON.stringify(rp.sections[0]); repairIdentity(rp, cat);
  ok(JSON.stringify(rp.sections[0]) === before, 'review items are left untouched by the identity repair');
}
console.log('t407 qa: all passed');
