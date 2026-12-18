// t406u: image kit. Offline: image and vision replies are faked, so no paid call. Needs list, prompts, the per-image checks,
// attaching the kit to the plans, and the layouts it unlocks.
import assert from 'node:assert';
import { kitNeeds, generateKit, attachKit, realLifestyle, judge, pngHasAlpha, KIT_MODEL } from '../src/design/library/image-kit.js';
import { applySectionVariety } from '../src/design/library/variety.js';
import { assembleEmail } from '../src/design/library/assemble.js';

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
const items = [1, 2, 3, 4].map(item);
const mk = (extra = {}) => ({ sections: [{ ...hero }, { type: 'products-alt', items: items.slice(0, 3) }, { type: 'reviews', items: cat.reviews.slice(0, 3) }], ...extra });
const plans = () => ({ 'welcome-1': mk(), 'welcome-3': mk(), 'campaign-1': mk({ campaign: { theme: 'New colour drop', angle: 'meet the new shade', product_id: 'PRD-02' } }), 'campaign-2': mk({ campaign: { theme: 'Valentine\'s Day gifts', angle: 'for them' } }), 'campaign-3': mk({ campaign: { theme: '4th of July sale' } }) });
const thin = { ...cat, lifestyle: [] , products: cat.products.map((p) => ({ ...p, photos: p.photos.filter((x) => x.kind !== 'lifestyle') })) };
const rich = { ...cat, lifestyle: Array.from({ length: 9 }, (_, i) => ({ url: `https://img.test/l${i}.jpg`, kind: 'lifestyle' })) };

// needs list
ok(KIT_MODEL === 'google/gemini-3.1-flash-lite-image', 't445u: scene model is Gemini 3.1 Flash-Lite Image (swap with KIT_IMAGE_MODEL)');
const nThin = kitNeeds({ plans: plans(), cat: thin, k, max: 20, extras: true, sceneMax: 20 });
const nRich = kitNeeds({ plans: plans(), cat: rich, k, max: 20, extras: true, sceneMax: 20 });
ok(nThin.items.filter((x) => x.kind === 'backdrop').length === 0 && nRich.items.filter((x) => x.kind === 'backdrop').length === 0, 't414u: no paid backdrops (they were rejected or never shown)');
ok(nThin.items.some((x) => x.id === 'cutout-PRD-02') && nThin.items.filter((x) => x.kind === 'cutout').length <= 3, 'a launch campaign gets a cut-out of its own product (max 3)');
ok(nThin.items.some((x) => x.id === 'pattern-hearts') && nThin.items.some((x) => x.id === 'pattern-stars'), 'occasion campaigns get one pattern each');
ok(nThin.items.filter((x) => x.kind === 'accent').length === 0, 't414u: no corner accents');
const capped = kitNeeds({ plans: plans(), cat: thin, k, extras: true });
ok(capped.items.filter((x) => x.kind !== 'scene').length <= 8 && capped.items.filter((x) => x.kind === 'scene').length <= 2, 't414u: at most 8 kit images (no backdrops / accents now) (campaign scenes have their own small budget, t56); the rest is reported as skipped');
ok(capped.items[0].kind === 'cutout' && capped.items.at(-1).kind !== 'cutout', 'when the cap bites, cut-outs and backdrops come first');
const again = kitNeeds({ plans: plans(), cat: thin, k, extras: true, existing: capped.items.map((x) => ({ id: x.id, ok: x.kind !== 'accent' })) });
ok(!again.items.some((x) => capped.items.find((c) => c.id === x.id)) && again.items.length === 0, 'nothing already made or already tried is made again (spend stays bounded)');
const ct = nThin.items.find((x) => x.kind === 'cutout').prompt; // t414u: no backdrops any more
ok(/Keep every pixel of the product exactly/.test(ct), 'the cut-out prompt keeps the real product pixels');
ok(realLifestyle({ lifestyle: [{ url: 'a', source: 'kit' }, { url: 'b' }], products: [] }) === 1, 'kit images never count as the brand\'s own photos');

// generation + checks (faked)
const pngB64 = (ct) => { const u = new Uint8Array(40); u.set([0x89, 0x50, 0x4e, 0x47], 0); u[25] = ct; let s = ''; for (const b of u) s += String.fromCharCode(b); return btoa(s); };
ok(pngHasAlpha(Uint8Array.from(atob(pngB64(6)), (c) => c.charCodeAt(0))) && !pngHasAlpha(Uint8Array.from(atob(pngB64(2)), (c) => c.charCodeAt(0))), 'transparent PNG check');
const want = [{ id: 'cutout-PRD-01', kind: 'cutout', product: 'PRD-01', ref: 'https://img.test/p1.jpg', aspect: '1:1', prompt: 'x' }, { id: 'backdrop-surface', kind: 'backdrop', aspect: '3:4', prompt: 'y' }, { id: 'accent-doodle', kind: 'accent', aspect: '1:1', prompt: 'z' }];
const calls = [];
const fetchImg = async (url, init) => { const b = JSON.parse(init.body); calls.push(b); return { ok: true, status: 200, json: async () => ({ data: [{ b64_json: pngB64(b.background === 'transparent' ? 6 : 2), media_type: 'image/png' }], usage: { cost: 0.06 } }) }; };
const okVision = async (env, { system }) => ({ json: /compare two images/.test(system) ? { same_product: true, label_changed: false, background_removed: true } : /backdrop/.test(system) ? { has_text: false, has_logo: false, has_product: false, has_face: false, calm_area: true } : { has_text: false, has_logo: false, clean: true }, cost: 0.001 });
const stored = [];
const g = await generateKit({ OPENROUTER_API_KEY: 'x' }, want, { putImage: async (env, b) => { stored.push(b.length); return '/a/img_kit' + stored.length; }, loadRef: async () => ({ b64: 'AAAA', mime: 'image/jpeg' }), fetchImpl: fetchImg, vision: okVision });
ok(g.assets.every((a) => a.ok && a.url) && stored.length === 3, 'three good images are stored');
ok(Math.abs(g.cost - 0.183) < 1e-9 && g.model === KIT_MODEL, 'cost adds image and check calls');
ok(calls.some((c) => c.input_references && c.background === 'transparent') && calls.filter((c) => c.input_references).length === 1, 'the cut-out sends the real photo as reference and asks for transparency');
const badVision = async () => ({ json: { same_product: true, label_changed: true, background_removed: true, issues: ['label text garbled'] }, cost: 0 });
const g2 = await generateKit({ OPENROUTER_API_KEY: 'x' }, [want[0]], { putImage: async () => '/a/x', loadRef: async () => ({ b64: 'AAAA', mime: 'image/jpeg' }), fetchImpl: fetchImg, vision: badVision });
ok(!g2.assets[0].ok && g2.assets[0].rejected && /garbled/.test(g2.assets[0].issues[0]), 'a cut-out with a changed label is rejected, never stored');
const opaque = async () => ({ ok: true, status: 200, json: async () => ({ data: [{ b64_json: pngB64(2) }], usage: { cost: 0.06 } }) });
const g3 = await generateKit({ OPENROUTER_API_KEY: 'x' }, [want[0]], { putImage: async () => '/a/x', loadRef: async () => ({ b64: 'AAAA', mime: 'image/jpeg' }), fetchImpl: opaque, vision: okVision });
ok(!g3.assets[0].ok && /transparent/.test(g3.assets[0].issues[0]), 'a cut-out without transparency is rejected');
const g4 = await generateKit({ OPENROUTER_API_KEY: 'x' }, [want[1]], { putImage: async () => '/a/x', fetchImpl: async () => ({ ok: false, status: 402, json: async () => ({ error: 'credits' }) }), vision: okVision });
ok(!g4.assets[0].ok && /402/.test(g4.assets[0].issues[0]), 'an API error is reported, nothing stored');
ok(!judge('backdrop', { has_text: false, has_logo: false, has_product: true, has_face: false, calm_area: true }).ok, 'a backdrop that drew a product is rejected');

// attach + the layouts it unlocks
const P = plans(); const c2 = structuredClone(thin);
const assets = [...g.assets, { id: 'cutout-PRD-02', kind: 'cutout', product: 'PRD-02', ok: true, url: '/a/img_cut2' }, { id: 'cutout-PRD-03', kind: 'cutout', product: 'PRD-03', ok: true, url: '/a/img_cut3' }, { id: 'pattern-hearts', kind: 'pattern', occasion: 'hearts', ok: true, url: '/a/img_hearts' }, { id: 'backdrop-x', kind: 'backdrop', ok: false }];
const rep = attachKit(P, c2, assets);
ok(c2.lifestyle.some((l) => l.source === 'kit' && l.url === g.assets.find((a) => a.kind === 'backdrop').url), 'backdrops join the photo pool, marked as kit images');
ok(P['campaign-1'].kit.cutout === '/a/img_cut2' && P['campaign-1'].sections[0].cutouts[0] === '/a/img_cut2', 'a campaign\'s own product cut-out comes first');
ok(P['campaign-2'].kit.pattern === '/a/img_hearts' && !P['campaign-3'].kit.pattern, 'the hearts pattern only goes on the Valentine\'s campaign');
ok(Object.values(P).every((p) => !p.kit.accent), 't414u: no corner accent is attached to any email');
const dry = applySectionVariety(structuredClone(P), { k, cat: c2, brand: 'Acme', theme: t, collect: true });
ok(!dry.options['campaign-1'].hero.includes('H-PODIUM') && !dry.options['campaign-1'].hero.includes('H-FLY'), 't414u: podium / flying-product heroes are out of the hero pool even with cut-outs');
// t438u (the owner, Bite W8): text-over-photo closes (C-PHOTO, C-BLEED) are retired too
ok(!dry.options['campaign-2'].closing.includes('C-PHOTO') && !dry.options['campaign-2'].closing.includes('C-BLEED') && !dry.options['campaign-2'].closing.includes('C-PODIUM'), 't414u/t438u: the photo / bleed closings and the podium blob are out');
const html = assembleEmail({ k, t, origin: 'https://app.test', cat: c2 }, { ...P['campaign-2'], divider: 'pattern', sections: [{ ...hero }, { type: 'products-alt', items: items.slice(0, 2) }, { type: 'reviews', items: cat.reviews.slice(0, 2), bg: '#ECE6DB' }] });
ok(/data-transition="pattern"[^>]*img_hearts/.test(html), 'the occasion divider uses the kit pattern image');
const html2 = assembleEmail({ k, t, origin: 'https://app.test', cat: c2 }, { ...P['welcome-3'], kit: { accent: '/a/img_acc' } });
ok(!/class="z-accent"/.test(html2), 't414u: no corner accent is injected into a hero, even when an old plan carries one');
console.log('t406 image kit: all passed');
