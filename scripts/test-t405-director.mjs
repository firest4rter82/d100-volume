// t405u: layout director. Offline: the model reply is faked, so no paid call. Checks the option collection, the prompt, the
// validation (only ids that have their data), the hand-off to the variety pass, and the failure paths.
import assert from 'node:assert';
import { applySectionVariety } from '../src/design/library/variety.js';
import { directorPrompt, validatePicks, directLayouts, DIRECTOR_MODEL } from '../src/design/library/director.js';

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
const kOffer = { ...k, ob: { amount: '20% OFF', code: 'HELLO20', tail: 'Your First Order', bar: '20% OFF', cta: 'Shop 20% Off', amountTitle: '20% Off' } };
const items = [1, 2, 3, 4].map(item);
const mk = (extra = {}) => ({ sections: [{ ...hero }, { type: 'products-alt', items: items.slice(0, 3) }, { type: 'reviews', items: cat.reviews.slice(0, 3) }], ...extra });
const build = () => { const p = { 'welcome-1': mk(), 'welcome-3': mk(), 'welcome-4': mk() }; for (let i = 1; i <= 4; i++) p['campaign-' + i] = mk({ campaign: { theme: ['Black Friday', 'Founder story', 'Gift guide', 'New colour drop'][i - 1], angle: 'angle ' + i } }); return p; };
const theme = { ...t, socials: { instagram: 'https://instagram.com/acme' } };

// option collection
const plans = build();
const before = JSON.stringify(plans);
const dry = applySectionVariety(structuredClone(plans), { k: kOffer, cat, brand: 'Acme', theme, collect: true });
ok(JSON.stringify(plans) === before, 'the dry run does not change the real plans');
ok(['hero', 'closing', 'footer', 'topbar', 'header', 'divider', 'products', 'reviews'].every((p) => (dry.options['welcome-3'][p] || []).length >= 1), 'options are collected for every part of an email');
ok(dry.options['campaign-1'].mode && !dry.options['welcome-3'].mode, 'the card mode is only offered on campaigns');
ok(!dry.options['campaign-1'].hero.includes('H-BIGOFFER') && !dry.options['welcome-3'].hero.includes('H-BIGOFFER'), 't414u: the big-offer hero is out of the pool everywhere');

// prompt
const pr = directorPrompt({ plans, options: dry.options, brand: 'Acme', style: 'direct' });
ok(/campaign "Black Friday" angle: angle 1/.test(pr.user) && /welcome email 3/.test(pr.user), 'the prompt names each email\'s job');
ok(/hero: .*H-STRIP/.test(pr.user) && !/hero: [^\n]*H-(POLA|SPLIT|ARCH|CIRCLES)/.test(pr.user) && /JSON only/.test(pr.system) && /never write copy or HTML/.test(pr.system), 'the prompt lists the allowed ids and asks for JSON picks only');
ok(DIRECTOR_MODEL === 'anthropic/claude-haiku-5.5', 'v252: Sonnet removed, the director constant is Haiku');

// validation
const v1 = validatePicks({ slots: { 'welcome-1': { hero: 'H-OVER' }, 'welcome-3': { hero: 'H-STRIP', closing: 'C-NOPE', footer: 'F-WORD', why: 'sale' }, 'campaign-1': { hero: 'H-BIGOFFER', mode: 'M-CARD', divider: 'pattern' }, 'campaign-9': { hero: 'H-OVER' } } }, dry.options);
ok(v1.force['welcome-3'].hero === 'H-STRIP' && v1.force['welcome-3'].footer === 'F-WORD', 'valid picks are kept');
ok(!v1.force['welcome-3'].closing && v1.rejected.some((x) => /C-NOPE/.test(x)), 'an unknown id is dropped and reported');
ok(!(v1.force['campaign-1'] || {}).hero && v1.rejected.some((x) => /campaign-1.hero/.test(x)), 'an offer hero on a campaign is refused (no data)');
ok(!v1.force['welcome-1'], 'welcome-1 always keeps its proven layout');
ok(v1.rejected.some((x) => /campaign-9/.test(x)) && v1.why['welcome-3'] === 'sale', 'unknown slots are refused; reasons are kept');

// full call with a faked model reply, then the picks drive the variety pass
const reply = { slots: { 'welcome-3': { hero: 'H-STRIP', footer: 'F-WORD', header: 'HEAD-RULE' }, 'welcome-4': { hero: 'as-is', topbar: 'TB-NAV' }, 'campaign-2': { hero: 'H-STRIP', mode: 'M-CARD', closing: 'C-SIGNED' } } };
const fake = async (url, init) => { const b = JSON.parse(init.body); assert.equal(b.model, 'anthropic/claude-haiku-5.5'); return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: '```json\n' + JSON.stringify(reply) + '\n```' } }], usage: { prompt_tokens: 6000, completion_tokens: 900, cost: 0.021 } }) }; };
const d = await directLayouts({ OPENROUTER_API_KEY: 'x' }, { plans, options: dry.options, brand: 'Acme', style: 'direct', fetchImpl: fake });
ok(d.ok && d.cost === 0.021 && d.force['welcome-3'].hero === 'H-STRIP', 'a fenced JSON reply is parsed and its cost recorded');
const real = applySectionVariety(plans, { k: kOffer, cat, brand: 'Acme', theme, force: d.force });
ok(real.picks['welcome-3'].hero === 'H-STRIP' && real.picks['welcome-3'].footer === 'F-WORD' && real.picks['welcome-3'].header === 'HEAD-RULE', 'the director picks drive the hero, footer and header');
ok(real.picks['welcome-4'].hero === 'as-is' && real.picks['welcome-4'].topbar !== 'TB-NAV', 'a director TB-NAV pick is dropped (strip removed, v249)');
ok(['H-STRIP', 'as-is', 'H-REVIEWS'].includes(real.picks['campaign-2'].hero) && plans['campaign-2'].mode === 'M-CARD' && real.picks['campaign-2'].closing === 'C-SIGNED', 'and the campaign mode and closing');
ok(plans['welcome-3'].sections.find((x) => x.type === 'hero').layout === 'H-STRIP', 'the plan carries the picked layout to the assembler');
const realNoMode = applySectionVariety(build(), { k: kOffer, cat, brand: 'Acme', theme, force: { 'campaign-3': { mode: '' } } });
ok(realNoMode.picks['campaign-3'].mode === '', 'a director "no card" pick switches the card mode off for that campaign');

// failure paths keep the rotation
const bad = await directLayouts({ OPENROUTER_API_KEY: 'x' }, { plans, options: dry.options, fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'sorry, no' } }], usage: {} }) }) });
ok(!bad.ok && /not JSON/.test(bad.error) && !Object.keys(bad.force).length, 'a non-JSON reply gives no picks (the rotation runs instead)');
const down = await directLayouts({ OPENROUTER_API_KEY: 'x' }, { plans, options: dry.options, fetchImpl: async () => ({ ok: false, status: 502, json: async () => ({}) }) });
ok(!down.ok && /502/.test(down.error), 'an OpenRouter error gives no picks');
const nokey = await directLayouts({}, { plans, options: dry.options });
ok(!nokey.ok && /key/.test(nokey.error), 'no key: no call');
console.log('t405 director: all passed');
