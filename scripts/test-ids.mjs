// Stable IDs: products and reviews get refs at scrape time, a review photo is linked to its own review.
import assert from 'node:assert/strict';
import { withProductRefs, withReviewRefs } from '../src/ids.js';
let fails = 0;
const t = (name, fn) => { try { fn(); console.log('ok -', name); } catch (e) { fails++; console.log('FAIL -', name, '::', String(e.message).split('\n')[0]); } };
const products = withProductRefs([{ title: 'Ember Mug' }, { title: 'Dusk Candle' }]);
t('products get PRD-nn refs in order, existing refs kept', () => {
  assert.deepEqual(products.map((p) => p.ref), ['PRD-01', 'PRD-02']);
  assert.equal(withProductRefs([{ title: 'x', ref: 'PRD-09' }])[0].ref, 'PRD-09');
});
const reviews = withReviewRefs([{ name: 'Ana', quote: 'Love it', product: 'Dusk Candle', photo: '/a/img_ana' }, { name: 'Ben', quote: 'Good', product: 'Ember Mug' }], products);
t('reviews get REV-nn refs and link to their product by title', () => {
  assert.deepEqual(reviews.map((r) => r.ref), ['REV-01', 'REV-02']);
  assert.equal(reviews[0].product_ref, 'PRD-02');
  assert.equal(reviews[1].product_ref, 'PRD-01');
});
t('only a review with a photo gets a photo ref, and it is that review\'s own', () => {
  assert.equal(reviews[0].photo_ref, 'REV-01-PH');
  assert.equal(reviews[1].photo_ref, null);
});
// One ID scheme after assignRefs (the second pass at the end of scrapeBrand): padded REV-nn, photo REV-nn-PH, no duplicate PRD when a product is hidden.
{
  const { assignRefs } = await import('../src/asset-refs.js');
  const theme = assignRefs({
    products: [{ title: 'A', ref: 'PRD-01' }, { title: 'B', ref: 'PRD-02', hidden: true }, { title: 'C', ref: 'PRD-03' }],
    reviews: [{ quote: 'q1', ref: 'REV-0', photo: '/a/x', photo_ref: 'REV-01-PH', product: 'C' }, { quote: 'q2' }],
  });
  t('assignRefs keeps product IDs and does not duplicate when a product is hidden', () => {
    assert.deepEqual(theme.products.map((p) => p.ref), ['PRD-01', 'PRD-02', 'PRD-03']);
  });
  t('assignRefs pads legacy review refs and links the photo to its own review', () => {
    assert.deepEqual(theme.reviews.map((r) => r.ref), ['REV-01', 'REV-02']);
    assert.equal(theme.reviews[0].photo_ref, 'REV-01-PH');
    assert.equal(theme.reviews[0].product_ref, 'PRD-03');
    assert.equal(theme.reviews[1].photo_ref ?? null, null);
  });
  const legacy = assignRefs({ products: [{ title: 'A' }, { title: 'B', hidden: true }, { title: 'C' }], reviews: [] });
  t('assignRefs assigns PRD-nn in list order for brands without refs', () => {
    assert.deepEqual(legacy.products.map((p) => p.ref), ['PRD-01', 'PRD-02', 'PRD-03']);
  });
}
if (fails) { console.log('ID TESTS FAIL:', fails); process.exit(1); }
console.log('ID TESTS PASS');
