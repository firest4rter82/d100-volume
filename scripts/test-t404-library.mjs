// t404u: section library part Z (the remaining Figma "All Niches" section types): heroes, top bars, dividers, headers, product
// / review / offer / education sections, closings, footers, the M-CARD mode, the variety wiring and the data gates.
// Offline, no model or browser calls.
import assert from 'node:assert';
import * as Z from '../src/design/library/sections-z.js';
import { assembleEmail } from '../src/design/library/assemble.js';
import { applySectionVariety } from '../src/design/library/variety.js';
import fs from 'node:fs';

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
const kOffer = { ...k, ob: { amount: '20% OFF', code: 'HELLO20', tail: 'Your First Order', bar: '20% OFF YOUR FIRST ORDER', cta: 'Shop 20% Off', amountTitle: '20% Off' } };
const ctxO = { ...ctx, k: kOffer };
const ctxC = { ...ctx, k: { ...k, ob: { amount: '', code: '', tail: '', bar: '', cta: 'Shop now', amountTitle: '' } } }; // a campaign: no code
const items = [1, 2, 3, 4, 5, 6].map(item);
const lib = JSON.parse(fs.readFileSync('docs/figma/section-library.json', 'utf8'));

// ---------- heroes: every layout renders, keeps the CTA, and falls back without its data ----------
const heroData = { tiers: [{ label: 'Orders $50+', amount: '15% off' }, { label: 'Orders $100+', amount: '25% off' }], hours_left: 30, ship: { day: 'Thursday', date: '12th' }, vs: { them: 'Bulky leather', us: 'Slim metal' }, cutouts: ['https://img.test/c1.png', 'https://img.test/c2.png', 'https://img.test/c3.png', 'https://img.test/c4.png'], images: ['https://img.test/life2.jpg', 'https://img.test/life3.jpg', 'https://img.test/r1.jpg', 'https://img.test/r2.jpg', 'https://img.test/r3.jpg'], kicker: 'Holiday sale', img_kind: 'lifestyle' };
for (const [id, fn] of Object.entries(Z.HERO_LAYOUTS_Z)) {
  const html = fn(ctxO, { ...hero, ...heroData });
  ok(html.includes(`data-hero="${id}"`), `hero ${id}: renders with its data`);
  ok(clean(html), `hero ${id}: no undefined / NaN`);
  ok(/data-cta="1"/.test(html), `hero ${id}: has the button`);
}
const gated = { 'H-TIERS': 'tiers', 'H-COUNTDOWN': 'hours_left', 'H-SHIP': 'ship', 'H-VS': 'vs', 'H-FLY': 'cutouts', 'H-PODIUM': 'cutouts' };
for (const [id, field] of Object.entries(gated)) ok(!Z.HERO_LAYOUTS_Z[id](ctxC, { ...hero, ...heroData, [field]: undefined }).includes(`data-hero="${id}"`), `hero ${id}: without ${field} it falls back to a built hero`);
for (const id of ['H-BIGOFFER', 'H-RING', 'H-TEAR']) ok(!Z.HERO_LAYOUTS_Z[id](ctxC, hero).includes(`data-hero="${id}"`), `hero ${id}: without a numeric offer (campaigns) it falls back`);
ok(/white-space:nowrap/.test(Z.heroBigOffer(ctxO, hero)), 'big-offer hero keeps "20% OFF" on one line');
ok(!/>20% OFF<\/div>/.test(Z.heroRays(ctxO, { ...hero, headline_html: 'Save 20% today' })), 'rays hero does not repeat the offer when the headline already says it');
ok(/aria-hidden="true"/.test(Z.heroTape(ctxO, hero)), 'tape strips are marked decorative (the collision fixer skips them)');

// ---------- top bars ----------
const ctxS = { ...ctx, cat: { ...cat, review_stats: { rating: 4.8, count: 17250 } } };
ok(Z.topStars(ctxS).includes('17.2k+') && Z.topStars(ctxS).includes('data-layout="TB-STARS"'), 'TB-STARS shows the real rating and count');
ok(Z.topStars(ctx) === '', 'TB-STARS is skipped without review stats');
ok(Z.topNav(ctx) === '', 'TB-NAV menu strip is removed (v249)');
ok(Z.topTimer(ctx, { hours_left: 50 }).includes('data-layout="TB-TIMER"') && Z.topTimer(ctx, {}) === '', 'TB-TIMER needs hours left');

// ---------- dividers ----------
for (const [n, fn] of Object.entries({ wave: Z.waveDivider, ribbon: Z.ribbonDivider, dots: Z.dotsDivider, skyline: Z.skylineDivider })) ok(fn('#F0EFEA', '#ECE6DB', k).includes(`data-transition="${n}"`), `divider ${n} renders`);
ok(Z.patternKind('Valentine\'s Day') === 'hearts' && Z.patternKind('4th of July sale') === 'stars' && Z.patternKind('Holiday gifts') === 'snow' && Z.patternKind('New arrivals') === 'dots', 'pattern divider picks its icon from the campaign theme');
ok(Z.patternDivider('#F0EFEA', '#ECE6DB', k, 'hearts').includes('data-transition="pattern"'), 'pattern divider renders');

// ---------- headers ----------
for (const [id, fn] of Object.entries(Z.HEADER_LAYOUTS)) ok(fn(ctx, { heading: 'The Barn Jacket Collection', kicker: 'New' }, '#F0EFEA').includes(`data-layout="${id === 'HEAD-PILL' ? 'HEAD-RULE' : id}"`), `header ${id} renders${id === 'HEAD-PILL' ? ' (t62: as the clean rule heading)' : ''}`);
{ const one = Z.headerRule(ctx, { heading: 'One' }, '#F0EFEA'); ok(one.includes('>One</h2>') && !/white-space:nowrap/.test(one), 't64: HEAD-RULE is one clean centred heading (never words split around a rule)'); }

// ---------- body sections ----------
const withPh = (it) => ({ ...it, photos: [{ url: it.image, kind: 'packshot' }, { url: 'https://img.test/life1.jpg', kind: 'lifestyle' }, 'https://img.test/x2.jpg', 'https://img.test/x3.jpg'] });
const body = {
  'products-grid3': { items }, 'products-edge3': { items }, 'products-gallery': { items: [withPh(items[0])] },
  'products-collection': { collections: [{ title: 'The Wallet Collection', image: 'https://img.test/life1.jpg', items: items.slice(0, 3) }] },
  'products-ticks': { items: items.slice(0, 2).map((it) => ({ ...it, compare_at: '30', points: ['Holds 12 cards', 'RFID blocking'] })) },
  'products-stack': { items }, 'products-guide': { items: items.map(withPh) }, 'products-split': { items },
  'products-salecard': { items: items.map((it) => ({ ...it, compare_at: '30' })) }, 'products-or': { offers: ['20% off', 'A free gift'] },
  'products-corner': { items, badge: '20% OFF' }, 'products-sizes': { items: [{ ...items[0], sizes: [{ label: 'S' }, { label: 'M', in_stock: false }] }] },
  'products-bundle': { bundle: { name: 'Set', image: items[0].image, price: '40', contents: [{ qty: 1, name: 'A' }, { qty: 2, name: 'B' }], ps: 'Ends Sunday' } },
  'products-framed': { items },
  'reviews-darkquote': { items: cat.reviews.map((r) => ({ ...r, photo: 'https://img.test/r.jpg' })) }, 'reviews-pills': { item: items[0], points: ['Slim', 'Strong'] },
  'reviews-definition': { term: { word: 'Everyday carry', say: 'ev-ree-day', meaning: 'What you take everywhere.' } }, 'reviews-ugctag': { photos: ['a', 'b', 'c', 'd'].map((x) => `https://img.test/${x}.jpg`) },
  'offer-tiercodes': { tiers: [{ amount: '15% off', code: 'A15' }, { amount: '25% off', code: 'B25' }] }, 'offer-refer': { refer: { give: '$20', get: '$20' } },
  'offer-beforeafter': { image: 'https://img.test/ba.jpg', image_source: 'brand' }, 'offer-benefitrows': { points: ['A', 'B', 'C'], photos: ['1', '2', '3'].map((x) => `https://img.test/${x}.jpg`) },
  'offer-freegift': { gifts: [{ gift: 'Pouch', threshold: '$100' }] }, 'offer-shipcard': { ship: { date: '12th', day: 'Thu' } }, 'offer-cattiles': {}, 'offer-press': {},
  'edu-stagger': { points: [1, 2, 3, 4].map((n) => ({ title: 'T' + n, body: 'B' + n })) }, 'edu-checks': { item: items[0], points: ['A', 'B'] },
  'edu-story': { stories: [{ name: 'Sam', body: 'Story', photos: ['https://img.test/1.jpg', 'https://img.test/2.jpg'] }] }, 'edu-article': { paragraphs: ['One.', 'Two.', 'Three.'], pull: 'Pull' }, 'edu-options': { items },
};
const ctxT = { ...ctxO, t: { ...t, socials: { instagram: 'https://instagram.com/acme' }, press: ['GQ', 'Forbes', 'Vogue'].map((o) => ({ outlet: o })), nav: [...t.nav, { label: 'Gifts' }, { label: 'Sale' }] } };
for (const [type, data] of Object.entries(body)) {
  const fn = Z.BODY_Z[type]; ok(!!fn, `${type}: has a builder`);
  const html = fn(ctxT, data);
  ok(html && /data-layout="[A-Z]+-[A-Z0-9]+"/.test(html) && clean(html), `${type}: renders with its data`);
  ok(fn({ ...ctx, t: {} }, {}) === '', `${type}: renders nothing without its data`);
}
ok(Z.offerBeforeAfter(ctx, { image: 'x', image_source: 'ai' }) === '', 'before / after only ever uses the brand\'s own photo, never a generated one');
ok(Z.productsSaleCards(ctx, { items }) === '', 'sale cards need real compare-at prices');
const dup = [{ ...items[0], name: 'Ridge Wallet', sub: 'Rodeo Red' }, { ...items[1], name: 'Ridge Wallet', sub: 'Stars & Stripes' }, { ...items[2], name: 'Ridge Wallet', sub: 'Carbon' }];
ok(/Rodeo Red/.test(Z.productsGrid3(ctx, { items: dup })) && /Stars &amp; Stripes|Stars & Stripes/.test(Z.productsGrid3(ctx, { items: dup })), 'products with the same name show their variant');

// ---------- closings, footers, mode ----------
ok(Z.closingCats(ctxT, {}).includes('data-closing="C-CATS"'), 'C-CATS renders from the site nav');
ok(Z.closingPhoto(ctx, { image: 'x' }) === '' && Z.closingPhoto(ctx, { image: 'https://img.test/k.jpg', kit: true, heading: 'Hi', cta: 'Shop' }).includes('data-closing="C-PHOTO"'), 'C-PHOTO only with an image-kit backdrop');
ok(Z.closingPodium(ctx, {}) === '' && Z.closingEbook(ctx, {}) === '' && Z.closingRefer(ctx, {}) === '', 'kit / resource / referral closings need their data');
ok(Z.footerWatermark(ctx).includes('data-footer="F-WATERMARK"') && !/z-water/.test(Z.footerWatermark(ctx)), 'F-WATERMARK renders without the giant wordmark (v260 FOOTER-WORDMARK)');
ok(Z.footerScript(ctx, {}) === '' && Z.footerScript(ctx, { sign_name: 'Sam' }).includes('data-footer="F-SCRIPT"'), 'F-SCRIPT needs the founder signature');
ok(Z.footerPress(ctx) === '' && Z.footerPress(ctxT).includes('data-footer="F-PRESS"'), 'F-PRESS needs three press names');

// ---------- assembler wiring ----------
const plan = { header_inline: true, header_style: 'HEAD-MIX', topbar: 'TB-STARS', closing: 'C-PHOTO', closing_data: { image: 'https://img.test/k.jpg', kit: true, heading: 'Last call' }, footer_style: 'F-WATERMARK', divider: 'wave',
  sections: [{ ...hero, layout: 'H-RING' }, { type: 'transition', kind: 'auto', header: { heading: 'Best sellers this week' } }, { type: 'products-grid3', items }, { type: 'edu-stagger', points: body['edu-stagger'].points, bg: '#ECE6DB' }], reminder: rem };
const html = assembleEmail({ ...ctxS, k: kOffer }, plan);
ok(!html.includes('data-hero="H-RING"'), 't414u: a dropped gimmick hero named in an old plan renders as the centred band hero');
for (const m of [ 'data-layout="TB-STARS"', 'data-layout="HEAD-MIX"', 'data-layout="P-GRID3"', 'data-layout="E-STAGGER"', 'data-transition="wave"', 'data-footer="F-WATERMARK"']) ok(html.includes(m), `assembled email contains ${m}`);
// t438u (the owner, Bite W8): the text-over-photo close (C-PHOTO / C-BLEED) is retired; a stored C-PHOTO plan renders a clean close
ok(!html.includes('data-closing="C-PHOTO"') && /data-closing="C-(STATEMENT|TICKET|BAND)"/.test(html), 't438u: stored C-PHOTO close routes to C-STATEMENT / C-TICKET / C-BAND');
ok(html.indexOf('data-layout="TB-STARS"') > html.indexOf('data-hero="H-RING"') && html.indexOf('data-layout="TB-STARS"') < html.indexOf('data-layout="P-GRID3"'), 'the top bar sits right under the hero');
const card = assembleEmail(ctx, { ...plan, mode: 'M-CARD', campaign: { theme: 'Our story' }, sections: [{ ...hero, layout: 'H-STRIP' }, { type: 'edu-article', paragraphs: ['One.', 'Two.'] }] });
ok(card.includes('data-layout="M-CARD"') && card.indexOf('data-layout="M-CARD"') < card.indexOf('data-sec="hero"') && card.indexOf('data-sec="footer"') > card.indexOf('data-closing') && !card.slice(card.indexOf('data-layout="M-CARD"'), card.indexOf('data-sec="footer"')).includes('data-sec="footer"'), 'M-CARD wraps the body in a card and keeps the footer outside');
const fallback = assembleEmail(ctx, { ...plan, closing: 'C-PODIUM', closing_data: {}, footer_style: 'F-PRESS' });
ok(fallback.includes('data-sec="reminder"') && fallback.includes('data-sec="footer"'), 'a closing / footer without its data falls back to the built ones');
ok(/\.z-full|z-col/.test(html) && html.includes('max-width:599px'), 'phone CSS for the new sections is in the page');

// ---------- variety wiring ----------
const mk = (slot, extra = {}) => ({ sections: [{ ...hero, image: 'https://img.test/life1.jpg' }, { type: 'products-alt', items: items.slice(0, 3) }, { type: 'reviews', items: cat.reviews.slice(0, 3) }], ...extra });
const plans = { 'welcome-1': mk('welcome-1'), 'welcome-3': mk('welcome-3'), 'welcome-4': mk('welcome-4'), 'welcome-5': mk('welcome-5'), 'welcome-6': mk('welcome-6') };
for (let i = 1; i <= 15; i++) plans['campaign-' + i] = mk('campaign-' + i, { campaign: { theme: i === 4 ? 'Valentine\'s Day' : 'Best sellers' } });
const v = applySectionVariety(plans, { k: kOffer, cat: { ...cat, review_stats: { rating: 4.8, count: 900 } }, brand: 'Acme', theme: ctxT.t });
const allHeroes = Object.values(v.picks).map((p) => p.hero);
const zHeroes = allHeroes.filter((h) => Z.HERO_LAYOUTS_Z[h]);
ok(allHeroes.every((h) => ['as-is', 'H-STRIP', 'H-REVIEWS'].includes(h)) && !zHeroes.length, `t62: every pick is the Ridge W1 centred stack (${[...new Set(allHeroes)].join(', ')})`);
ok(Object.entries(v.picks).filter(([s]) => s.startsWith('campaign')).every(([, p]) => !['H-BIGOFFER', 'H-RING', 'H-TEAR', 'H-REPEAT'].includes(p.hero)), 'offer heroes never go on campaigns (campaigns show no code)');
ok(Object.entries(v.picks).filter(([s]) => s.startsWith('welcome')).every(([, p]) => p.closing !== 'C-CATS'), 'the category closing never replaces the welcome code reminder');
ok(!Object.values(v.picks).some((p) => ['H-FLY', 'H-PODIUM', 'H-COUNTDOWN', 'H-TIERS', 'H-SHIP'].includes(p.hero)), 'kit / dated heroes stay off until the plan has their data');
ok(Object.values(v.picks).some((p) => p.topbar && p.topbar !== 'as-is') && Object.values(v.picks).some((p) => p.header && p.header !== 'as-is'), 'top bar and header styles rotate');
ok(v.picks['campaign-4'].divider === 'pattern' || v.picks['campaign-4'].divider === 'ribbon', 'an occasion campaign gets the pattern / ribbon divider');
ok(Object.values(plans).filter((p) => p.mode === 'M-CARD').length >= 3, 'every fourth campaign uses the card layout mode');
ok(v.picks['welcome-1'].hero === 'as-is' && v.picks['welcome-1'].topbar === 'as-is', 'W1 keeps the proven layout');
const prods = Object.values(plans).flatMap((p) => p.sections).map((x) => x.type);
ok(prods.some((x) => /^products-(grid3|stack|guide|split|framed|ticks|gallery)$/.test(x)), 'new product layouts enter the rotation');

// ---------- the library doc and the code agree ----------
const built = new Set([...Object.keys(Z.HERO_LAYOUTS_Z), ...Object.keys(Z.TOP_LAYOUTS), ...Object.keys(Z.HEADER_LAYOUTS), ...Object.keys(Z.CLOSING_LAYOUTS_Z), ...Object.keys(Z.FOOTER_LAYOUTS_Z)]);
for (const id of ['H-BIGOFFER', 'H-TIERS', 'TB-STARS', 'HEAD-PILL', 'C-PHOTO', 'F-WATERMARK']) ok(built.has(id), `library id ${id} is built`);
ok(lib.filter((x) => x.status === 'NEW').length === 0, 'docs/figma/section-library.json lists no section as NEW any more');
console.log('t404 library: all passed');
