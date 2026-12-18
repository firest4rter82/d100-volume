// Regression: product words with punctuation (e.g. "(Classic & Scents)") must not throw in leadWithHeroProduct.
import assert from 'node:assert/strict';
import { leadWithHeroProduct } from '../src/design/library/planner.js';

const cat = {
  brand: 'Honey Glow',
  products: [
    { id: 'rose', family: 'rose mist spray', name: 'Rose Mist Spray' },
    { id: 'glow', family: 'glow bar 6-month supply (classic & scents)', name: 'Glow Bar 6-Month Supply (Classic & Scents)' },
  ],
};
const plan = {
  sections: [
    { type: 'hero', image: 'https://cdn.example.com/files/glow-bar-supply-lifestyle.jpg?v=1' },
    { type: 'products-alt', items: [{ product: 'rose' }, { product: 'glow' }] },
  ],
};

let moved;
assert.doesNotThrow(() => { moved = leadWithHeroProduct(plan, cat); }, 'bracketed product name must not throw');
assert.equal(moved, 'glow', 'hero photo for the Glow Bar should lead the product row');
assert.equal(plan.sections[1].items[0].product, 'glow');

// Escaped punctuation must not match arbitrary text: "(" in the product name should never match a plain filename.
const plan2 = { sections: [{ type: 'hero', image: 'rose-mist-spray.jpg' }, { type: 'products-alt', items: [{ product: 'glow' }, { product: 'rose' }] }] };
assert.equal(leadWithHeroProduct(plan2, cat), 'rose');

console.log('test-popup-regex-escape: ok');
