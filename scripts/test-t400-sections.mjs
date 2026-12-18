// t400u: extended section library + section variety pass. Offline, no model or browser calls.
import assert from 'node:assert';
import * as X from '../src/design/library/sections-x.js';
import { assembleEmail } from '../src/design/library/assemble.js';
import { applySectionVariety, previousVarietyRun, dividerOptions } from '../src/design/library/variety.js';

const ok = (c, m) => { assert.ok(c, m); console.log('ok - ' + m); };
const k = { paper: '#F0EFEA', ink: '#070A09', sand: '#ECE6DB', tileBg: '#E2DED5', tileBgSand: '#DDD6C9', pop: '#070A09', popInk: '#F0EFEA', outline: null, radius: 4, caps: true, dispStack: 'serif', bodyStack: 'sans-serif', dispWeight: 700, dispFaces: '', bodyFaces: '', brand: 'Acme', site: 'https://acme.test', logo: '/a/img_logo', ob: { amount: '20% off', code: 'HELLO20', tail: 'your first order', bar: '', cta: 'Shop now' }, motif: { style: 'direct' }, footerBg: '#070A09', footerFg: '#F0EFEA' };
const ctx = { k, t: { url: 'https://acme.test', name: 'Acme' }, origin: 'https://app.test', cat: { products: [], brand: 'Acme' } };
const item = (n) => ({ product: 'PRD-0' + n, image: `https://img.test/${n}.jpg`, name: 'Product ' + n, href: 'https://acme.test/p' + n, price: '20', blurb: 'A short line about product ' + n + '.', cta: 'Shop now' });
const rev = (n, long = false) => ({ quote: long ? 'I have used this every single day for months and it has changed how I carry things. It is light, it is tough, and it still looks new after all this time with me.' : 'Great product ' + n, name: 'Sam Lee', rating: 5, product: 'Product ' + n });
const steps = [1, 2, 3].map((n) => ({ title: 'Step ' + n, body: 'Do the thing number ' + n + '. Then keep going.', item: item(n) }));

const sections = {
  'products-offset': X.productsOffset(ctx, { items: [item(1), item(2)] }),
  'collection-bands': X.collectionBands(ctx, { heading: 'Shop by kind', items: [{ ...item(1), label: 'Wallets' }, { ...item(2), label: 'Keys' }, { ...item(3), label: 'Power' }] }),
  annotated: X.annotatedProduct(ctx, { heading: 'Up close', item: item(1), points: [{ title: 'Light', body: 'It is light.' }, { title: 'Tough', body: 'It is tough.' }] }),
  'myth-fact': X.mythFact(ctx, { heading: 'Questions', turns: [{ q: 'Is it heavy?', a: 'No. It weighs very little.' }, { q: 'Does it last?', a: 'Yes.' }] }),
  'compare-table': X.compareTable(ctx, { heading: 'Us vs them', rows: [{ us: 'Lifetime warranty', them: 'One year' }, { us: 'Aluminium', them: 'Leather' }] }),
  'tips-list': X.tipsList(ctx, { heading: 'Tips', steps }),
  'pill-columns': X.pillColumns(ctx, { heading: 'Routine', steps }),
  'reviews-story': X.reviewsStory(ctx, { items: [rev(1, true), rev(2, true)] }),
  'review-post': X.reviewPost(ctx, { heading: 'Loved', items: [{ ...rev(1), item: item(1) }, rev(2)] }),
  'letter-email': X.letterEmail(ctx, { heading_html: 'A note<br>from me', greeting: 'Hi there,', paragraphs: ['First.', 'Second.'], sign_name: 'Jo', sign_role: 'Founder', cta: 'Shop now' }),
};
for (const [name, html] of Object.entries(sections)) {
  ok(html && /data-sec="[a-z-]+"/.test(html), `${name}: renders a tagged section`);
  ok(!/undefined|NaN|\[object Object\]/.test(html), `${name}: no undefined / NaN in the markup`);
}
ok(!/Verified/.test(sections['reviews-story']) && !/Verified/.test(sections['review-post']), 'reviews never claim "verified" unless the review data says so');
ok(/&#10003; Verified buyer/.test(X.reviewsStory(ctx, { items: [{ ...rev(1, true), verified: true }] })), 'a verified review shows the verified line');
ok(X.tipsList(ctx, { steps: steps.map((s) => ({ ...s, item: item(1) })) }).indexOf('img.test/1.jpg') === -1, 'tips list drops thumbnails when every step shows the same product');
ok(X.collectionBands(ctx, { items: [item(1)] }) === '', 'collection bands need at least 2 bands');
for (const [d, fn] of [['checker', X.checkerDivider('#ffffff', '#000000', k)], ['torn', X.tornDivider('#ffffff', '#000000', k)], ['tape', X.tapeDivider('#ffffff', '#000000', k, 'Sale')]]) ok(fn.includes(`data-transition="${d}"`), `divider ${d} renders`);

// assembler knows every new type
for (const type of Object.keys(sections)) {
  const plan = { sections: [{ type: 'hero', variant: 'H-A', headline_html: 'Hi', cta: 'Shop' }, { type, items: [item(1), item(2), item(3)].map((x, i) => ({ ...x, label: 'L' + i })), item: item(1), points: [{ title: 'A' }, { title: 'B' }], turns: [{ q: 'Q1?', a: 'A1.' }, { q: 'Q2?', a: 'A2.' }], rows: [{ us: 'a', them: 'b' }, { us: 'c', them: 'd' }], steps, paragraphs: ['p'], heading: 'H', cta: 'Go' }], reminder: { heading: 'R', cta: 'Go' } };
  if (type === 'reviews-story' || type === 'review-post') plan.sections[1].items = [rev(1, true), rev(2)];
  const html = assembleEmail({ ...ctx }, plan);
  ok(html.includes('data-sec="footer"') && /data-layout="[A-Z]-[A-Z]+"/.test(html), `assembleEmail renders ${type}`);
}

// variety pass
const base = () => ({
  'welcome-1': { sections: [{ type: 'products-alt', items: [item(1), item(2), item(3)] }, { type: 'reviews', items: [rev(1), rev(2)] }] },
  'welcome-2': { sections: [{ type: 'founder-note', paragraphs: ['x'], heading_html: 'Hello' }, { type: 'products-alt', items: [item(1), item(2)] }] },
  'welcome-3': { sections: [{ type: 'versus', rows: [{ us: 'a', them: 'b' }, { us: 'c', them: 'd' }] }, { type: 'products-alt', items: [item(1), item(2)] }] },
  'welcome-6': { sections: [{ type: 'reviews-featured', items: [rev(3), rev(4)] }, { type: 'products-2up', items: [item(2), item(3)] }] },
  'welcome-8': { sections: [{ type: 'founder-note', paragraphs: ['x'], heading_html: 'Bye' }, { type: 'products-alt', items: [item(1), item(2)] }] },
  'campaign-1': { campaign: { theme: 'Sale' }, sections: [{ type: 'products-alt', items: [item(1), item(2), item(3)] }, { type: 'reviews', items: [rev(1)] }] },
});
const plans = base();
const v = applySectionVariety(plans, { k, cat: ctx.cat, brand: 'Acme' });
ok(plans['welcome-1'].sections[0].type === 'products-alt' && plans['welcome-1'].sections[1].type === 'reviews', 'W1 keeps the original designs');
ok(plans['welcome-2'].sections[0].type === 'founder-note', 'W2 keeps the founder introduction (no email-card letter)');
ok(plans['welcome-8'].sections[0].type === 'letter-email' || /^FN-/.test(plans['welcome-8'].sections[0].variant || ''), 'W8 founder note gets one of the founder designs (t402u founder family)');
ok(plans['welcome-3'].sections[0].type === 'compare-table', 'versus rotates to the comparison table');
const prodSeq = ['welcome-1', 'welcome-2', 'welcome-3', 'welcome-6', 'welcome-8', 'campaign-1'].map((sl) => plans[sl].sections.find((s) => /^products|collection/.test(s.type)).type);
ok(prodSeq.every((t, i) => i === 0 || t !== prodSeq[i - 1]), 'no two neighbouring emails use the same product design: ' + prodSeq.join(', '));
const again = base();
applySectionVariety(again, { k, cat: ctx.cat, brand: 'Acme' });
ok(JSON.stringify(again) === JSON.stringify(plans), 'the pass is deterministic (a resumed run picks the same designs)');
const forced = base();
applySectionVariety({ 'welcome-3': forced['welcome-3'] }, { k, cat: ctx.cat, force: { 'welcome-3': v.picks['welcome-3'] } });
ok(forced['welcome-3'].sections[0].type === plans['welcome-3'].sections[0].type, 'a single-slot regenerate keeps the stored design');
ok(!dividerOptions({ motif: { style: 'direct' } }).includes('checker') && dividerOptions({ motif: { style: 'direct' } }).includes('slant') && dividerOptions({ motif: { style: 'playful' } }).includes('torn'), 'divider styles follow the site style (flat vs organic; t62 no checker)');
ok(previousVarietyRun('pjkk9c7fxnc1') === 'pjkk9c7fxnf' && previousVarietyRun('pjkk9c7fxnc3') === 'pjkk9c7fxnc2' && previousVarietyRun('pjkk9c7fxnf') === null && previousVarietyRun('rgabc') === null, 'campaign batches continue the rotation from the run before');
console.log('t400 sections: all passed');
