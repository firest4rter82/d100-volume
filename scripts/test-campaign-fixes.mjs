// Regressions (Honey Glow, Dec 8):
//  - a product card showed a model shot although the product has a studio packshot (campaigns 5, 6)
//  - a blurb was cut mid-sentence ("...is your all-") (campaigns 8, 12)
import assert from 'node:assert/strict';
import { fixProductCardImages, shortBlurb } from '../src/design/library/planner.js';

// 1. Blurb: no whole sentence fits and the cut would end mid-sentence -> no blurb, never a broken one.
const long = 'The Glow and Chill Bundle is your all-in-one evening ritual for calm, radiant skin, combining the Glow Bar and the Glow Oil in a set designed for slow nights and deeper nourishment';
const b = shortBlurb(long, 120);
assert.ok(b === '' || /[.!?]["')\]]?$/.test(b), `blurb must end on punctuation or be empty, got: ${b}`);

// 2. A complete short blurb is unchanged.
assert.equal(shortBlurb('A bar that cleans gently and leaves skin soft.', 120), 'A bar that cleans gently and leaves skin soft.');

// 3. Product card: a lifestyle shot is swapped for the product's packshot.
const cat = {
  products: [{ id: 'PRD-05', photos: [
    { id: 'PRD-05-LF', url: 'https://cdn.example.com/black-exfoliating-glove-lifestyle.jpg', kind: 'lifestyle' },
    { id: 'PRD-05-PH1', url: 'https://cdn.example.com/black-exfoliating-glove-6138350.png', kind: 'packshot' },
  ] }],
  lifestyle: [{ id: 'LIFE-03', url: 'https://cdn.example.com/black-exfoliating-glove-lifestyle.jpg', kind: 'lifestyle' }],
  bad_images: new Set(),
};
const plans = { 'campaign-5': { sections: [{ type: 'product-spotlight', items: [{ product: 'PRD-05', image: 'https://cdn.example.com/black-exfoliating-glove-lifestyle.jpg', image_id: 'LIFE-03' }] }] } };
const log = fixProductCardImages(plans, cat);
const item = plans['campaign-5'].sections[0].items[0];
assert.equal(item.image, 'https://cdn.example.com/black-exfoliating-glove-6138350.png', 'card uses the packshot');
assert.equal(item.image_id, 'PRD-05-PH1');
assert.equal(log.length, 1, 'the swap is logged');

console.log('test-campaign-fixes: ok');
