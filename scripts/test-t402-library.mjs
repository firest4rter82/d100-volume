// t402u: section library part Y (heroes, founder notes, closings, footers, trust bands, body sections, dividers) and the
// whole-email variety (hero / closing / footer rotation). Offline, no model or browser calls.
import assert from 'node:assert';
import * as Y from '../src/design/library/sections-y.js';
import { assembleEmail } from '../src/design/library/assemble.js';
import { applySectionVariety, photoPool } from '../src/design/library/variety.js';

const ok = (c, m) => { assert.ok(c, m); console.log('ok - ' + m); };
const clean = (html) => !/undefined|NaN|\[object Object\]/.test(html);
const k = { paper: '#F0EFEA', ink: '#070A09', sand: '#ECE6DB', tileBg: '#E2DED5', tileBgSand: '#DDD6C9', dominant: '#5A6B3A', pop: '#070A09', popInk: '#F0EFEA', outline: null, radius: 4, caps: true, dispStack: 'serif', bodyStack: 'sans-serif', dispWeight: 700, dispFaces: '', bodyFaces: '', brand: 'Acme', site: 'https://acme.test', logo: '/a/img_logo', ob: { amount: '20% off', code: 'HELLO20', tail: 'your first order', bar: '', cta: 'Shop now' }, motif: { style: 'direct' }, footerBg: '#070A09', footerFg: '#F0EFEA' };
const t = { url: 'https://acme.test', name: 'Acme', nav: [{ label: 'Wallets' }, { label: 'Rings' }, { label: 'Tech' }, { label: 'Travel' }] };
const item = (n) => ({ product: 'PRD-0' + n, image: `https://img.test/p${n}.jpg`, name: 'Product ' + n, sub: 'Colour ' + n, href: 'https://acme.test/p' + n, price: '20', blurb: 'A short line about product ' + n + '.', cta: 'Shop now' });
const cat = {
  brand: 'Acme',
  products: [1, 2, 3, 4, 5, 6].map((n) => ({ id: 'PRD-0' + n, name: 'Product ' + n, sub: 'Colour ' + n, family: 'product ' + n, price: '20', url: 'https://acme.test/p' + n, photos: [{ id: `PRD-0${n}-PH1`, url: `https://img.test/p${n}.jpg`, kind: 'packshot' }] })),
  lifestyle: [1, 2, 3].map((n) => ({ id: 'LIFE-0' + n, url: `https://img.test/life${n}.jpg`, kind: 'lifestyle' })),
  reviews: [1, 2, 3, 4].map((n) => ({ id: 'REV-0' + n, quote: 'Great product number ' + n + ', I use it every day and it still looks new.', name: 'Sam ' + n, rating: 5, product: 'Product ' + n, photo: n <= 2 ? `https://img.test/rev${n}.jpg` : '' })),
};
const ctx = { k, t, origin: 'https://app.test', cat };
const hero = { type: 'hero', variant: 'H-A', image: 'https://img.test/life1.jpg', image_id: 'LIFE-01', kicker: 'Welcome', headline_html: 'Carry less.<br>Save more.', sub: 'The wallet that replaces the bulky one.', cta: 'Shop now', images: ['https://img.test/life2.jpg', 'https://img.test/life3.jpg', 'https://img.test/p1.jpg', 'https://img.test/p2.jpg', 'https://img.test/p3.jpg'] };
const founder = { type: 'founder-note', photo: '/a/img_founder', kicker: 'A note from our founder', heading_html: 'We started with<br>a simple belief.', greeting: 'Hi there,', paragraphs: ['I started Acme because my wallet was too thick and nobody made a better one that lasted for years.', 'Today we make it for millions of people.', 'I hope you find something here you keep for good.'], values: ['Lifetime warranty', '99-day returns', 'Free shipping'], sign_name: 'Jo Smith', sign_role: 'Founder', cta: 'Shop now' };
const rem = { heading_html: 'Your 20% off<br>is waiting.', body: 'Use code HELLO20 at checkout.', cta: 'Shop with 20% off' };

// every hero layout
for (const [id, fn] of Object.entries(Y.HERO_LAYOUTS)) {
  const html = fn(ctx, hero);
  ok(html.includes(`data-hero="${id}"`) || /data-hero="H-EDIT"/.test(html), `hero ${id}: renders`);
  ok(clean(html), `hero ${id}: no undefined / NaN`);
  ok(/data-cta="1"/.test(html), `hero ${id}: has the button`);
}
// logos never on a dark band
const darkSplit = Y.heroSplit(ctx, { ...hero, band: '#070A09' });
ok(/data-hero-logo="1" style="background:#070A09/.test(darkSplit), 't414u: no white strip behind the logo; it stays on the band and the logo fitter keeps it readable');
ok(Y.heroOverlay(ctx, hero).indexOf('data-hero-logo="1"') < Y.heroOverlay(ctx, hero).indexOf('data-hero="H-OVER"'), 'overlay hero: logo strip sits above the photo');
// packshots are shown whole, never cropped
ok(/object-fit:cover/.test(Y.heroPolaroid(ctx, { ...hero, img_kind: 'packshot' })) && !/object-fit:cover;[^"]*border:1.5px solid #070A09/.test(Y.heroPolaroid(ctx, { ...hero, img_kind: 'packshot' })), 'packshot hero picture fills its frame with its own ground and has no ink stroke (v242b)');
ok(Y.heroStrip(ctx, { ...hero, images: [] }) === '', 't62: strip hero without enough photos hands over to the stacked hero (never the left editorial one)');
ok(!/PEOPLE,/.test(Y.heroBigWord(ctx, { ...hero, headline_html: 'Real people, real reviews.' })), 'big-word hero never keeps punctuation in the word');

// founder notes
for (const [id, fn] of Object.entries(Y.FOUNDER_LAYOUTS)) {
  const html = fn(ctx, founder);
  ok(html.includes('data-sec="founder-note"') && clean(html), `founder ${id}: renders`);
  ok(html.includes('Jo Smith'), `founder ${id}: signed by the founder`);
}
ok(Y.founderPolaroid(ctx, { ...founder, photo: '' }).includes('FN-STORY'), 'polaroid founder note without a photo falls back to the story layout');

// closings
for (const [id, fn] of Object.entries(Y.CLOSING_LAYOUTS)) {
  const html = fn(ctx, { ...rem, image: 'https://img.test/life2.jpg', items: [item(4), item(5), item(6), item(1)], sign_name: 'Jo Smith' });
  ok(html.includes('data-sec="reminder"') && clean(html), `closing ${id}: renders`);
  ok(html.includes('HELLO20'), `closing ${id}: welcome closings keep the code`);
}
ok(Y.closingPicks(ctx, { ...rem, items: [item(4), item(5)] }).includes('Colour 4'), 'P.S. picks name the variant');

// footers
for (const [id, fn] of Object.entries(Y.FOOTER_LAYOUTS)) {
  const html = fn(ctx);
  ok(html.includes('data-sec="footer"') && /Unsubscribe/.test(html) && clean(html), `footer ${id}: renders with unsubscribe`);
  ok(!/\[Postal address goes here\]/.test(html) && /All rights reserved/.test(html), `footer ${id}: keeps the legal lines, never the raw postal placeholder (v225)`);
}
ok(/class="flogo"[^>]*height:68px/.test(Y.footerBoxes(ctx)), 't61: boxed footer always carries the brand logo (the page logo fitter keeps it readable on dark)');

// trust bands and body sections
const facts = ['Lifetime warranty', '99-day returns', '4.8 average rating'];
for (const [id, fn] of Object.entries(Y.TICKER_LAYOUTS)) ok(fn(ctx, { facts }).includes(`data-layout="${id}"`), `trust band ${id}: renders`);
const steps = [1, 2, 3].map((n) => ({ title: 'Step ' + n, body: 'Do thing ' + n + '.', item: item(n) }));
const body = {
  'P-RANK': Y.productsRanked(ctx, { heading: 'Best sellers', items: [item(1), item(2), item(3)] }),
  'P-CIRCLE': Y.productsCircles(ctx, { items: [item(1), item(2)] }),
  'P-POLA': Y.productsPolaroid(ctx, { items: [item(1), item(2)] }),
  'P-CHECKER': Y.productsChecker(ctx, { items: [item(1), item(2)] }),
  'P-PANELS': Y.productsPanels(ctx, { items: [item(1), item(2)] }),
  'R-COLLAGE': Y.reviewsCollage(ctx, { items: cat.reviews.slice(0, 2) }),
  'R-QROWS': Y.reviewsQuoteRows(ctx, { items: cat.reviews.slice(0, 2) }),
  'R-STARS': Y.reviewsStars(ctx, { items: cat.reviews.slice(0, 3).map((r, i) => ({ ...r, item: item(i + 1) })) }),
  'E-TABS': Y.stepsTabs(ctx, { steps }),
  'C-COLS': Y.versusColumns(ctx, { rows: [{ us: 'Lifetime warranty', them: 'One year' }, { us: 'Aluminium', them: 'Plastic' }], item: item(1) }),
  'T-BOX': Y.statementBox(ctx, { heading: 'Why', points: [{ title: 'Light', body: 'It is light.' }, { title: 'Tough', body: 'It is tough.' }] }),
  'P-PILLS': Y.featurePills(ctx, { heading: 'Up close', item: item(1), points: [{ title: 'Light', body: 'It is light.' }, { title: 'Tough' }, { title: 'Slim' }] }),
};
for (const [id, html] of Object.entries(body)) ok(html && html.includes(`data-layout="${id}"`) && clean(html), `body ${id}: renders`);
ok(!/Verified/.test(body['R-COLLAGE']), 'collage reviews never claim verified without the data');
for (const [d, html] of [['mountain', Y.mountainDivider('#ffffff', '#000000', k)], ['scallop', Y.scallopDivider('#ffffff', '#000000', k)], ['stripe', Y.stripeDivider('#ffffff', '#000000', k)]]) ok(html.includes(`data-transition="${d}"`), `divider ${d} renders`);

// assembler: hero layout, closing, footer, trust band and new body types all come through
const plan = { sections: [{ ...hero, layout: 'H-STRIP' }, { type: 'ticker', facts, layout: 'B-BADGES' }, { type: 'products-ranked', items: [item(1), item(2)] }, { type: 'reviews-stars', items: cat.reviews.slice(0, 2) }], reminder: rem, closing: 'C-TICKET', footer_style: 'F-LINED' };
const html = assembleEmail({ ...ctx }, plan);
for (const m of ['data-hero=', 'data-trust="under-hero"', 'data-layout="P-RANK"', 'data-layout="R-STARS"', 'data-closing="C-TICKET"', 'data-footer="F-LINED"']) ok(html.includes(m), `assembleEmail renders ${m}`);
const camp = assembleEmail({ ...ctx }, { ...plan, reminder: { heading: 'Ready when you are', body: 'Built to last for years.', cta: 'Shop now' }, campaign: { theme: 'Summer carry' } });
ok(!/HELLO20/.test(camp.replace(/Offer:[^<]*/g, '')), 'campaign emails never show the welcome code, whatever the closing');

// variety: whole-email rotation
ok(photoPool(cat).length >= 6 && photoPool(cat)[0].kind === 'lifestyle', 'photo pool lists lifestyle photos first');
const mk = (slot) => {
  const p = { sections: [{ ...hero, images: undefined, layout: undefined }, { type: 'ticker', facts }, { type: 'products-alt', items: [item(1), item(2), item(3)] }, { type: 'reviews', items: cat.reviews.slice(0, 3) }], reminder: rem };
  if (slot === 'welcome-2' || slot === 'welcome-8') p.sections[0] = { ...founder };
  return p;
};
const slots = ['welcome-1', 'welcome-2', 'welcome-3', 'welcome-4', 'welcome-5', 'welcome-6', 'welcome-7', 'welcome-8', ...Array.from({ length: 15 }, (_, i) => `campaign-${i + 1}`)];
const plans = Object.fromEntries(slots.map((s) => [s, mk(s)]));
plans['campaign-4'].sections[0] = { type: 'hero', variant: 'H-A', headline_html: 'Text only', cta: 'Shop', text_only: true };
plans['campaign-4'].campaign = { product_id: 'PRD-03', theme: 'x' };
const res = applySectionVariety(plans, { k, cat, brand: 'Acme' });
ok(!plans['welcome-1'].closing && !plans['welcome-1'].footer_style && !plans['welcome-1'].sections[0].layout, 'W1 keeps the proven hero, closing and footer');
const heroes = slots.map((s) => plans[s].sections.find((x) => x.type === 'hero')).map((h) => (h ? h.layout || 'as-is' : null));
for (let i = 1; i < heroes.length; i++) if (heroes[i] && heroes[i - 1]) ok(heroes[i] !== heroes[i - 1] || heroes[i] === 'as-is', `hero ${slots[i]} differs from the email before (${heroes[i]})`);
ok(new Set(heroes.filter(Boolean)).size >= 2 && heroes.filter(Boolean).every((h) => ['as-is', 'H-A', 'H-STRIP', 'H-REVIEWS', 'H-P'].includes(h)), `t62 Ridge W1 stack only, varied visual under the CTA: at least 2 different hero layouts across the series (${[...new Set(heroes.filter(Boolean))].join(', ')})`);
const closings = slots.slice(1).map((s) => plans[s].closing || 'as-is');
for (let i = 1; i < closings.length; i++) ok(closings[i] !== closings[i - 1], `closing ${slots[i + 1]} differs from the email before`);
ok(new Set(slots.map((s) => plans[s].footer_style || 'as-is')).size >= 3, 'footers rotate through at least 3 layouts');
const c4 = plans['campaign-4'].sections[0];
ok(c4.image && c4.image_id === 'PRD-03-PH1', 'a text-only hero gets the campaign product as its picture');
ok(!c4.layout || /^(H-A|H-STRIP|H-REVIEWS)$/.test(c4.layout), `t62: a packshot hero gets the Ridge W1 stacked hero (${c4.layout || 'as-is'})`);
const f2 = plans['welcome-2'].sections[0], f8 = plans['welcome-8'].sections[0];
ok((f2.variant || f2.type) !== (f8.variant || f8.type), 'W2 and W8 founder notes use different designs');
const strips = slots.map((s) => plans[s].sections[0]).filter((h) => h && /^H-(STRIP|MOSAIC)$/.test(h.layout || ''));
if (strips.length >= 2) ok(JSON.stringify(strips[0].images) !== JSON.stringify(strips[1].images), 'two photo-strip / mosaic heroes never show the same photo set');
ok(res.picks['campaign-3'] && res.picks['campaign-3'].hero && res.picks['campaign-3'].closing && res.picks['campaign-3'].footer, 'picks record hero, closing and footer for regenerate');
// regenerate keeps the stored picks
const again = Object.fromEntries(['campaign-3'].map((s) => [s, mk(s)]));
applySectionVariety(again, { k, cat, brand: 'Acme', force: { 'campaign-3': res.picks['campaign-3'] } });
ok((again['campaign-3'].closing || 'as-is') === res.picks['campaign-3'].closing && (again['campaign-3'].footer_style || 'as-is') === res.picks['campaign-3'].footer, 'a regenerate keeps the closing and footer it had');
// review fixes (the owner t402 review)
ok(!/<table[^>]*border-radius:50%;border/.test(Y.trustBadges(ctx, { facts })) && /border-radius:50%;border:2px solid/.test(Y.trustBadges(ctx, { facts })), 'trust badges are stroked circles, no square box around them');
ok(!/rotate\(/.test(Y.trustMarquee(ctx, { facts })), 'the trust strip under the hero is flat, not slanted');
ok(/background:#ECE6DB;"><svg/.test(Y.closingBand(ctx, { ...rem, from: '#ECE6DB' })), 'the slanted closing starts from the colour of the section above (no paper sliver)');
ok(/data-closing="C-BAND" style="[^"]*"/.test(Y.closingBand(ctx, rem)) && /align="center" data-sec="reminder" data-closing="C-BAND"/.test(Y.closingBand(ctx, rem)), 'the slanted closing is centred');
const mos5 = Y.heroMosaic(ctx, { ...hero, images: ['a', 'b', 'c', 'd', 'e'].map((x) => `https://img.test/rev-${x}.jpg`) });
ok((mos5.match(/class="y-mosaic"/g) || []).length === 2 && (mos5.match(/y-photo/g) || []).length === 5, 'five customer photos lay out 3 on top and 2 under them');
const inl = assembleEmail({ ...ctx }, { header_inline: true, sections: [{ ...hero }, { type: 'transition', from: '#F0EFEA', to: '#F0EFEA', header: { kicker: 'Up close', heading_html: 'Meet the<br>wallet.' } }, { type: 'products-alt', items: [item(1)] }], reminder: rem });
ok(inl.includes('data-layout="HEAD-INLINE"') && !inl.includes('data-transition="block-header"'), 'an "Up close" header becomes the heading of the product section, not a dark block');
const vsc = Y.versusColumns(ctx, { rows: [{ us: 'A', them: 'B' }, { us: 'C', them: 'D' }, { us: 'E', them: 'F' }], item: item(1) });
ok((vsc.match(/<tr>/g) || []).length >= 4, 'versus columns are built row by row so both sides line up');
for (const s0 of slots) { const h = plans[s0].sections.find((x) => x.type === 'hero'); if (h && h.layout === 'H-MOSAIC') ok((h.images || []).every((u) => /rev/.test(u)), `${s0}: the mosaic shows customer photos only`); }
console.log('t402 library: all passed');
