// v235 (t469u): card QA (copy owned by its product, no empty image slot, no Shop now default), Judge.me junk reviews,
// swaps that bring their own copy, single-product sections never swapped, one clean card border (no break-out / outline / tilt)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { repairCards, cardCopyIssues } from '../src/design/library/card-qa.js';
import { cleanReviewQuote } from '../src/review-filter.js';
import { applyVerdicts as applyPreflight } from '../src/design/library/photo-preflight.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('ok - ' + m); };
const cat = { brand: 'Joe Coffee', products: [
  { id: 'PRD-03', name: 'Coffee Canister by Miir', type: 'Gear', description: 'Just press down on the inner seal to push out excess air and keep the beans fresh between brews.', photos: [{ id: 'PRD-03-PH1', url: 'https://x/canister.jpg', kind: 'packshot' }] },
  { id: 'PRD-04', name: 'New York Nice Hat', type: 'Apparel', description: 'A classic dad cap made from 100% organic cotton with NY Nice embroidery.', photos: [{ id: 'PRD-04-PH1', url: 'https://x/hat.jpg', kind: 'packshot' }] },
  { id: 'PRD-06', name: 'Baratza Encore Coffee Grinder', type: 'Gear', description: 'The top barista-recommended grinder, from set-and-forget drip to precision pour overs. 40 grind settings.', photos: [{ id: 'PRD-06-PH1', url: 'https://x/grinder.jpg', kind: 'packshot' }] },
  { id: 'PRD-07', name: 'Honey Oat Latte', type: 'Coffee', description: 'Honey and oat milk latte concentrate, ready to pour over ice in the morning.', photos: [{ id: 'PRD-07-PH1', url: 'https://x/latte.jpg', kind: 'packshot' }] },
  { id: 'PRD-01', name: 'Create Your Joe', type: 'Coffee', description: 'Pick a roast, choose a bag, name it, and write the message you would actually say.', photos: [{ id: 'PRD-01-PH1', url: 'https://x/create.gif', kind: 'unknown' }] },
  { id: 'PRD-09', name: 'Rockefeller Holiday Coffee', type: 'Coffee', description: 'Holiday roast.', photos: [] },
] };
// the exact Joe test card: grinder with the canister's eyebrow + blurb
const plan = { sections: [{ type: 'products-offset', items: [
  { product: 'PRD-06', name: 'Baratza Encore Coffee Grinder', image: 'https://x/grinder.jpg', eyebrow: 'The coffee canister by miir', blurb: 'Just press down on the inner seal to push out excess air and keep the beans fresh between brews.', cta: 'Shop now' },
  { product: 'PRD-07', name: 'Honey Oat Latte', image: 'https://x/latte.jpg', eyebrow: 'The new york nice hat', blurb: 'That is the spirit behind the NY Nice Hat, a classic dad cap made from organic cotton.', cta: 'Shop now' },
  { product: 'PRD-01', name: 'Create Your Joe', eyebrow: 'The gift', blurb: 'Pick a roast, name the bag, and write the message you would say.', cta: 'Build Your Bag' },
] }] };
ok(cardCopyIssues(plan.sections[0].items[0], cat).other === 'Coffee Canister by Miir', 'grinder card naming the Miir canister is detected');
ok(cardCopyIssues(plan.sections[0].items[1], cat).other === 'New York Nice Hat', 'latte card naming the NY Nice hat is detected');
ok(!cardCopyIssues(plan.sections[0].items[2], cat).other && !cardCopyIssues(plan.sections[0].items[2], cat).noOverlap, 'a card with its own copy passes');
const r = repairCards(plan, cat, { brand: 'Joe Coffee' });
const [g, l, c] = plan.sections[0].items;
ok(/grinder|grind/i.test(g.blurb) && !/canister|seal/i.test(g.blurb) && g.eyebrow === '', 'grinder card copy rewritten from its own product');
ok(/latte|oat|honey/i.test(l.blurb) && !/hat/i.test(l.blurb), 'latte card copy rewritten from its own product');
ok(g.cta === 'Shop Now' && l.cta === 'Shop Now', 'product cards always say Shop Now (t57 v248, the owner Taffy; replaces the v235 named label)');
ok(c.image === 'https://x/create.gif' && c.cta === 'Shop Now', 'empty image slot gets the product\'s own photo; the card button is Shop Now (v248)');
ok(r.ms < 50 && r.fixes.length >= 3, 'card QA is fast and reports each fix (v248: Shop now needs no rename)');
const p2 = { sections: [{ type: 'products-alt', items: [{ product: 'PRD-09', name: 'Rockefeller Holiday Coffee', blurb: 'Holiday roast in a tin.' }, { product: 'PRD-07', name: 'Honey Oat Latte', image: 'https://x/latte.jpg', blurb: 'Honey oat latte over ice.' }] }] };
repairCards(p2, cat, {}); ok(p2.sections.length === 0, 'a card with no usable photo leaves its row and a one-card row is dropped (never a grey box, never an empty slot)');
const p3 = { sections: [{ type: 'reviews', items: [{ id: 'REV-1', product: 'PRD-06', name: 'Anna', quote: 'The canister is great' }] }] };
repairCards(p3, cat, {}); ok(p3.sections[0].items[0].quote === 'The canister is great', 'review cards are left alone');
// junk reviews (all from the Joe test theme)
for (const q of ['.jdgm-rev-widg{ display: none } Customer Reviews', "You've already reviewed this product from this device. Do you want to write another one?", 'We would love it if you would share a bit about your experience.', 'Choose a review picture/video (optional)', "How we use your data: We'll only contact you about the review you left, and only if necessary.", 'Customer Reviews']) ok(cleanReviewQuote(q) === '', 'junk review rejected: ' + q.slice(0, 40));
for (const q of ["Oh my God, I'm so excited to be able to send personalized copy Bags! What a great idea!", 'Makes a great set of gifts for the holidays! items came in good time.']) ok(cleanReviewQuote(q) !== '', 'real review kept: ' + q.slice(0, 40));
// preflight: a swapped-in product brings its own copy; a single-product section is never swapped
const verdicts = { 'PRD-03': { pass: [], fail: ['https://x/canister.jpg'] }, 'PRD-06': { pass: ['https://x/grinder.jpg'], fail: [] }, 'PRD-04': { pass: [], fail: ['https://x/hat.jpg'] } };
const pf = { 'welcome-2': { sections: [{ type: 'products-offset', items: [{ product: 'PRD-03', name: 'Coffee Canister by Miir', image: 'https://x/canister.jpg', eyebrow: 'The canister', blurb: 'Press down on the inner seal.', cta: 'Shop the Canister' }] }, { type: 'statement-box', heading_html: 'Keep it fresh', item: { product: 'PRD-04', name: 'New York Nice Hat', image: 'https://x/hat.jpg', blurb: 'Organic cotton cap.' } }] } };
if (typeof applyPreflight === 'function') {
  applyPreflight(pf, verdicts, cat);
  const sw = pf['welcome-2'].sections[0].items[0];
  ok(sw.product === 'PRD-06' && !/seal|canister/i.test(sw.blurb + sw.eyebrow + sw.cta) && sw.cta === 'Shop Now', 'preflight swap brings the new product\'s own eyebrow / blurb / button');
  ok(pf['welcome-2'].sections[1].item.product === 'PRD-04', 'single-product section is never swapped to another product');
}
const loop = fs.readFileSync('src/design/library/loop.js', 'utf8');
ok(/repairCards\(plan, cat/.test(loop) && !/keep\.cta \? \{ cta: keep\.cta \}/.test(loop) && /single-product section/.test(loop), 'loop runs card QA before every render; swaps drop the old button; single-product sections kept');
const sx = fs.readFileSync('src/design/library/sections-x.js', 'utf8'), sy = fs.readFileSync('src/design/library/sections-y.js', 'utf8');
ok(/const O = 0;/.test(sx) && !/transform:rotate\(-2deg\);position:relative/.test(sx), 'offset cards: photo inside the card, review post not tilted');
ok(/const photo = f\.photo \?/.test(sx), 'review post shows only the customer\'s own review photo (never a product photo)');
ok(!/outline-offset:-12px/.test(sy), 'statement box: one clean border (no inset outline frame)');
const { quoteBalanced } = await import('../src/design/library/planner.js');
ok(!quoteBalanced('forget it" brews to precision-dialed pour overs') && quoteBalanced('Grind fresh for every brew'), 'how-to steps never use a quoted fragment');
console.log('T469 TESTS PASS: ' + n);
