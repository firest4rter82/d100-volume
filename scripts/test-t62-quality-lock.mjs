// t64r4 (the owner t431u) quality lock-ins: product-to-copy lock, pedestal cut-out guard, customer-only review photos + emblem
// filter, sequence-wide review dedupe, harvested-review merge, bounded Load-more harvest config, mobile CSS. Offline, no model calls.
import assert from 'node:assert';
import fs from 'node:fs';
import { assembleEmail } from '../src/design/library/assemble.js';
import { libraryTokens } from '../src/design/library/tokens.js';
import { isEmblemImage, customerPhoto, primaryProductOf, productLockIssues, lockPrimaryProduct, podiumOk, quoteKey, mergeHarvestedReviews, dedupeReviewsAcrossPlans } from '../src/design/library/quality-lock.js';
import { closingPodium } from '../src/design/library/sections-z.js';
import { reviewsQuoteRows, reviewsCollage } from '../src/design/library/sections-y.js';
import { heroReviews } from '../src/design/library/sections.js';
import { LEAN } from '../src/scrape.js';
import { READ_JS, EXPAND, MORE_RE } from '../src/review-expand.js';
const ok = (c, m) => { assert.ok(c, m); console.log('ok - ' + m); };

const p = { brand_name: 'Acme Tea', discount_percent: 15, discount_code: 'W15', theme: { url: 'https://acme.test', logo: 'https://img.test/logo.png', colors: { primary: '#3B2A4A', background: '#FBF8F3' } } };
const k = libraryTokens(p, { amount: '15% off', code: 'W15' });
const prd = (n, name, desc) => ({ id: `PRD-0${n}`, name, url: `https://acme.test/p/${n}`, price: '$20', description: desc, photos: [{ id: `PRD-0${n}-PH1`, url: `https://img.test/prod${n}.jpg`, kind: 'packshot' }] });
const cat = {
  brand: 'Acme', url: 'https://acme.test',
  products: [prd(1, 'Kumaon Black Tea', 'A malty black tea from the Kumaon hills. Brews strong and smooth with milk. Grown by smallholder farmers.'), prd(2, 'Himalayan Green', 'A grassy green tea picked in spring. Light and sweet with no bitterness. Best brewed at 80 degrees.'), prd(3, 'Masala Chai', 'Whole spices with Assam black tea. Warming and bold with ginger and cardamom.')],
  lifestyle: [{ id: 'LIFE-01', url: 'https://img.test/life-pour.jpg' }],
  reviews: Array.from({ length: 8 }, (_, i) => ({ id: `REV-0${i + 1}`, quote: `This tea is wonderful number ${i + 1}, I drink it every single morning now.`, name: `Buyer ${i + 1}`, rating: 5, product: i % 2 ? 'PRD-02' : 'PRD-01' })),
};
const ctx = { k, t: p.theme, origin: 'https://app.test', cat };

// ---------- 4. emblem filter ----------
for (const u of ['https://x/files/Echoing-Green-logo.png', 'https://x/EchoingGreen_2023.jpg', 'https://x/b-corp-seal.png', 'https://x/1-percent-for-the-planet.png', 'https://x/as-seen-in-press.png', 'https://x/usda-organic-badge.png', 'https://x/trust_badge.webp', 'https://x/fair-trade.png', 'https://x/anything.svg'])
  ok(isEmblemImage(u), `emblem filtered: ${u.split('/').pop()}`);
for (const u of ['https://x/cold-pressed-oil.jpg', 'https://x/espresso_cup.jpg', 'https://x/IMG_2041.jpeg', 'https://x/sealed-tin.jpg', 'https://x/review_photo_123.jpg'])
  ok(!isEmblemImage(u), `real photo kept: ${u.split('/').pop()}`);
ok(isEmblemImage('https://x/photo.jpg', { alt: 'Echoing Green Fellow' }), 'emblem caught by alt text');
ok(isEmblemImage('https://x/photo.jpg', { w: 120, h: 120 }), 'tiny square graphic is an emblem, not a photo');
ok(isEmblemImage(''), 'no url = not usable');

// ---------- 4b. customer-only review photos ----------
ok(customerPhoto({ quote: 'q', photo: 'https://img.test/ugc/IMG_7781.jpg' }, cat) === 'https://img.test/ugc/IMG_7781.jpg', 'customer photo kept');
ok(customerPhoto({ quote: 'q', customerPhotoUrl: 'https://img.test/ugc/a.jpg', photo: 'https://img.test/prod1.jpg' }, cat) === 'https://img.test/ugc/a.jpg', 'customerPhotoUrl wins');
ok(customerPhoto({ quote: 'q', item: { image: 'https://img.test/prod1.jpg' } }, cat) === '', 'product image is never a review photo');
ok(customerPhoto({ quote: 'q', photo: 'https://img.test/prod2.jpg' }, cat) === '', 'review photo equal to a catalogue packshot is rejected');
ok(customerPhoto({ quote: 'q', photo: 'https://img.test/life-pour.jpg' }, cat) === '', 'lifestyle photo is never a review photo');
ok(customerPhoto({ quote: 'q', photo: 'https://img.test/Echoing-Green-emblem.png' }, cat) === '', 'YMT Echoing Green emblem never a review photo');
ok(customerPhoto({ quote: 'q', photo: 'https://img.test/u.jpg', photo_kind: 'product' }, cat) === '', 'photo_kind product rejected');
ok(customerPhoto({ quote: 'q', photo: 'https://img.test/u.jpg', photo_w: 1200, photo_h: 300 }, cat) === '', 'banner-shaped photo rejected');

const revNoPhoto = [{ quote: 'Best black tea I have had in years, smooth and malty.', name: 'Ann', rating: 5, item: { product: 'PRD-01', image: 'https://img.test/prod1.jpg' } }, { quote: 'Lovely green tea, never bitter and so fresh tasting.', name: 'Bo', rating: 5, item: { product: 'PRD-02', image: 'https://img.test/prod2.jpg' } }];
ok(reviewsQuoteRows(ctx, { items: revNoPhoto }) === '', 'R-QROWS does not render with product photos standing in for customer photos');
const coll = reviewsCollage(ctx, { items: revNoPhoto });
ok(coll.includes('Best black tea') && (coll.match(/data-rev-img="1"/g) || []).length === 2 && !/torn|<svg width="320"/.test(coll), 'v260 REV-IMG: R-COLLAGE text cards each show the reviewed product as a small avatar picture (never the big torn photo block)');
ok(heroReviews(ctx, { review_cards: [{ quote: 'a', photo: 'https://img.test/prod1.jpg' }, { quote: 'b', photo: 'https://img.test/prod2.jpg' }] }) === '', 'H-REVIEWS refuses product photos as review cards');
const withUgc = [{ ...revNoPhoto[0], photo: 'https://img.test/ugc/IMG_1.jpg' }, { ...revNoPhoto[1], photo: 'https://img.test/ugc/IMG_2.jpg' }];
const qr = reviewsQuoteRows(ctx, { items: withUgc });
ok(qr.includes('IMG_1.jpg') && qr.includes('IMG_2.jpg'), 'R-QROWS renders with real customer photos');
const plainEmail = assembleEmail(ctx, { sections: [{ type: 'hero', layout: 'H-STACK', kicker: 'Daily', headline: 'A smoother cup', sub: 'Three steps', image_id: 'PRD-01-PH1', cta: 'Shop now' }, { type: 'reviews-qrows', heading: 'What Tea Drinkers Say', items: revNoPhoto }] });
ok(plainEmail.includes('Best black tea') && !/data-layout="R-QROWS"/.test(plainEmail), 'photo-less R-QROWS falls back to the text review stack in the email');

// ---------- 1. product-to-copy lock ----------
ok(primaryProductOf({ campaign: { product_id: 'prd-02' } }) === 'PRD-02', 'campaign product is the target');
ok(primaryProductOf({ sections: [{ type: 'hero', image_id: 'PRD-03-PH1' }] }) === 'PRD-03', 'hero product photo is the target when no campaign product');
ok(primaryProductOf({ sections: [{ type: 'hero', image_id: 'LIFE-01' }] }) === null, 'lifestyle hero gives no lock target');
const wrong = { campaign: { product_id: 'PRD-02' }, sections: [
  { type: 'hero', image_id: 'PRD-02-PH1', headline: 'Spring Green' },
  { type: 'spotlight', heading: 'Why Kumaon Black Tea Works', item: { product: 'PRD-01', name: 'Kumaon Black Tea', image: 'https://img.test/prod1.jpg', cta: 'Shop now' }, points: ['Kumaon Black Tea is malty', 'Brews in 3 minutes'] },
  { type: 'annotated', item: { product: 'PRD-03', name: 'Masala Chai', image: 'https://img.test/prod3.jpg' }, points: [{ title: 'Whole spices' }] },
  { type: 'products', items: [{ product: 'PRD-01' }, { product: 'PRD-03' }], item: { product: 'PRD-01' } },
], closing_data: { item: { product: 'PRD-03', name: 'Masala Chai' } } };
const issues = productLockIssues(wrong);
ok(issues.length === 3 && issues.every((x) => x.want === 'PRD-02'), 'QA guard flags spotlight, annotated and closing blocks showing another SKU (galleries ignored)');
const fixed = lockPrimaryProduct(wrong, cat);
ok(productLockIssues(fixed).length === 0, 'after the lock every single-product block shows the planned product');
const sp = fixed.sections[1];
ok(sp.item.product === 'PRD-02' && sp.item.image === 'https://img.test/prod2.jpg' && sp.item.cta === 'Shop now', 'spotlight item swapped to the campaign product, its packshot, CTA kept');
ok(!/Kumaon/.test(sp.heading) && /Himalayan Green/.test(sp.heading), 'heading naming the old product names the locked one');
ok(!sp.points.some((t) => /Kumaon/.test(t)), 'points written for the other SKU are not carried over');
ok(fixed.sections[3].items[1].product === 'PRD-03', 'multi-product gallery untouched');
ok(fixed.closing_data.item.product === 'PRD-02', 'closing product card locked too');
ok(fixed.product_lock.length === 3, 'swaps recorded on the plan');
ok(lockPrimaryProduct({ sections: [{ type: 'hero', image_id: 'LIFE-01' }, { type: 'spotlight', item: { product: 'PRD-01' } }] }, cat).sections[1].item.product === 'PRD-01', 'no target -> nothing forced');
const html = assembleEmail(ctx, { campaign: { product_id: 'PRD-02' }, sections: [{ type: 'hero', layout: 'H-STACK', kicker: 'New', headline: 'Spring Green', sub: 'Light and sweet', image_id: 'PRD-02-PH1', cta: 'Shop now' }, { type: 'annotated', heading: 'Inside The Tin', item: { product: 'PRD-01', name: 'Kumaon Black Tea', image: 'https://img.test/prod1.jpg' }, points: [{ title: 'Malty', body: 'Rich' }, { title: 'Smooth', body: 'Milk' }, { title: 'Grown', body: 'Hills' }] }] });
ok(!html.includes('prod1.jpg'), 'assembled campaign email never shows the unrelated SKU in a featured block');

// ---------- 2. pedestal cut-out guard ----------
ok(!podiumOk({ cutout: 'https://img.test/prod1.jpg' }, null), 'white-box studio photo is not a pedestal cut-out');
ok(podiumOk({ cutout: 'https://img.test/cut.png', cutout_verified: true }, null), 'verified transparent cut-out passes');
ok(podiumOk({ cutout: 'https://app.test/aicut/x.png' }, { kit: { cutout: 'https://app.test/aicut/x.png' } }), 'kit PNG cut-out passes');
ok(closingPodium(ctx, { cutout: 'https://img.test/prod1.jpg', cta: 'Shop now' }) === '', 'C-PODIUM refuses a non-verified cut-out');
const podEmail = assembleEmail(ctx, { closing: 'C-PODIUM', closing_data: { cutout: 'https://img.test/prod1.jpg' }, sections: [{ type: 'hero', layout: 'H-STACK', kicker: 'Daily', headline: 'A smoother cup', sub: 'Three steps', image_id: 'PRD-01-PH1', cta: 'Shop now' }] });
ok(!/data-closing="C-PODIUM"/.test(podEmail) && /data-sec="reminder"/.test(podEmail), 'empty podium falls back to a clean closing (no floating white box)');

// ---------- 3. reviews: merge + sequence dedupe ----------
ok(quoteKey('“Great tea!!”  ') === quoteKey('great tea'), 'quote key normalises punctuation and case');
const m = mergeHarvestedReviews(cat.reviews, [
  { quote: 'This tea is wonderful number 1, I drink it every single morning now.', name: 'Dup' },
  { quote: 'Short', name: 'x' },
  { quote: 'Arrived quickly and the flavour is incredible, will reorder for sure.', name: 'New', rating: 5, photos: ['https://x/Echoing-Green-badge.png', 'https://x/ugc/IMG_9.jpg'] },
  { quote: 'Did not love it, too bitter for me personally and the tin was dented.', rating: 2 },
]);
ok(m.added === 1 && m.reviews.length === 9, 'harvest merge dedupes by quote, drops short / low-rated');
ok(m.reviews[8].photo === 'https://x/ugc/IMG_9.jpg' && m.reviews[8].source === 'browser-harvest', 'harvested customer photo kept, emblem photo skipped');
const R = cat.reviews;
const mk = (ids) => ids.map((i) => ({ ...R[i] }));
const plans = {
  'welcome-1': { sections: [{ type: 'hero', review_cards: mk([0, 1]) }, { type: 'reviews', items: mk([0, 1, 2]) }] },
  'welcome-2': { sections: [{ type: 'reviews-featured', items: mk([0, 3]) }, { type: 'testimonial', featured: { ...R[2] } }] },
  'campaign-1': { sections: [{ type: 'reviews', items: mk([1, 4]) }] },
};
const dd = dedupeReviewsAcrossPlans(plans, ['welcome-1', 'welcome-2', 'campaign-1'], cat, []);
const all = []; for (const sl of Object.keys(dd.plans)) for (const s of dd.plans[sl].sections) { for (const r of [...(s.review_cards || []), ...(s.items || [])]) all.push(quoteKey(r.quote)); if (s.featured) all.push(quoteKey(s.featured.quote)); }
ok(new Set(all).size === all.length, 'no quote repeats anywhere across W1-W8 + campaigns');
ok(dd.report.swapped >= 4, 'repeats swapped for unused reviews');
const tiny = { ...cat, reviews: R.slice(0, 2) };
const dd2 = dedupeReviewsAcrossPlans({ a: { sections: [{ type: 'reviews', items: mk([0, 1]) }] }, b: { sections: [{ type: 'hero' }, { type: 'reviews', items: mk([0, 1]) }] } }, ['a', 'b'], tiny, []);
ok(dd2.plans.b.sections.length === 1 && dd2.report.removed_sections === 1, 'review block removed when unique reviews run out (never repeated)');
const dd3 = dedupeReviewsAcrossPlans({ c: { sections: [{ type: 'reviews', items: mk([0, 5]) }] } }, ['c'], cat, dd.used);
ok(!dd.used.includes(quoteKey(dd3.plans.c.sections[0]?.items?.[0]?.quote)) || dd3.plans.c.sections.length === 0, 'later campaign batch honours quotes used by earlier batches');

// ---------- 3b. bounded Load-more harvest ----------
ok(LEAN.reviewEnough >= 30 && LEAN.reviewPdps >= 2 && LEAN.reviewDeadlineMs <= 30000, 'lean scrape runs the bounded Load-more pass until ~30 unique reviews');
ok(EXPAND.maxClicks >= 3 && EXPAND.maxClicks <= 10, 'Load-more clicks bounded');
for (const t of ['Load more', 'Show more reviews', 'Read more reviews', 'See all reviews', 'Next']) ok(MORE_RE.test(t), `clicks "${t}"`);
ok(/echoing/.test(READ_JS) && /product\|thumb/.test(READ_JS), 'in-page reader skips emblems and reviewed-product thumbnails');
const route = fs.readFileSync('src/design/library/route.js', 'utf8');
ok(/dedupeReviewsAcrossPlans\(/.test(route) && /design-lib:rev-used:/.test(route) && /productLockIssues\(/.test(route), 'route runs sequence dedupe + product-lock QA');

// ---------- 5. mobile ----------
ok(/@media only screen and \(max-width:599px\)\{[^}]*\.email img\{max-width:100% !important\}/.test(html), 'mobile block: fluid images');
ok(/td\.y-col,td\.z-col,td\.stack,td\.x-col\{display:block !important;width:100% !important/.test(html), 'mobile block: multi-column rows stack');
ok(/\[data-fit="callout-title"\],\.x-annot-lab \.caps\{font-size:13px !important/.test(html), 'mobile block: callout labels >= 13px');
ok(/\[style\*="font-size:10px"\][^{]*\{font-size:12px !important\}/.test(html), 'mobile block: no label under 12px');
ok(/\.x-annot-lab\{position:static !important/.test(html), 'annotated labels stack under the photo (no collisions)');
ok(/data-fit="callout-title" style="font-size:13px/.test(html), 'annotated label 13px on desktop too');
console.log('quality lock: all ok');
