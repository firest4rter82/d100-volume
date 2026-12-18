// Rebuild corner + card fixes (the owner, Dec 16): Ridge look-alike corners, Liquid Plus blank corners (prompt-only Muse rung), Taffy
// Cotton Candy (an owner-brand single replaces a card product with no photo), portfolio vendor rules. Offline: no network, model or browser.
import { readFileSync } from 'node:fs';
import { assetIndex } from '../src/assets/label-api.js';
import { ownerVendorOf, sameBrandVendor, vendorKey } from '../src/assets/vendor.js';
import { applyAssetsToCatalogue, cornerSourcesFor, distinctCornerPool } from '../src/assets/catalogue-adapter.js';
import { buildCatalogue } from '../src/design/library/catalogue.js';
import { cornerPicks, makePromptCorners, promptCornerPrompt, promptCornerBrief, promptCornerVerdict, SEEDREAM_MODEL } from '../src/design/library/scene-kit.js';
import { enforcePlanPhotos } from '../src/design/library/photo-rules.js';
import { checkPopup } from '../src/design/library/rule-registry.js';
import { pickSpread } from '../src/scrape.js';

let n = 0, fails = 0;
const ok = (c, m) => { n++; if (c) console.log('ok - ' + m); else { fails++; console.log('FAIL ' + m); } };
const ROOT = process.cwd();
const src = (p) => readFileSync(ROOT + '/' + p, 'utf8');

// ---------- 1. vendors: one brand under two spellings is the owner; another brand on the same store is a sister ----------
{
  const ridge = [{ vendor: 'Ridge' }, { vendor: 'The Ridge Wallet' }, { vendor: 'The Ridge Wallet' }];
  ok(ownerVendorOf(ridge, { brand: 'Ridge', site: 'https://ridge.com' }) === 'Ridge', 'Ridge: the vendor matching the site is the owner');
  ok(sameBrandVendor('The Ridge Wallet', 'Ridge', { brand: 'Ridge', site: 'https://ridge.com' }), 'Ridge: "The Ridge Wallet" is the owner brand, not a sister');
  ok(!sameBrandVendor('Licorice.com', 'Taffy.com', { brand: 'Taffy', site: 'https://taffy.com' }), 'Taffy: Licorice.com is a sister brand');
  ok(!sameBrandVendor('GOAT', 'Taffy.com', { brand: 'Taffy', site: 'https://taffy.com' }), 'Taffy: GOAT is a sister brand');
  ok(vendorKey('Theory') === 'theory', 'vendorKey keeps a word that only starts with "the"');
}

// ---------- 2. portfolio scrape: only owner products are kept (the owner, Dec 16: never sister brands) ----------
{
  const list = [];
  for (let i = 0; i < 6; i++) list.push({ id: 'g' + i, vendor: 'GOAT', category: 'goat' }, { id: 'l' + i, vendor: 'Licorice.com', category: 'licorice' }, { id: 'b' + i, vendor: 'Taffy.com', category: 'boxes' });
  for (let i = 0; i < 10; i++) list.push({ id: 't' + i, vendor: 'Taffy.com', category: 'flavors' });
  const kept = pickSpread(list, 12, { brand: 'Taffy', site: 'https://taffy.com' });
  ok(kept.length === 12 && kept.every((p) => p.vendor === 'Taffy.com'), 'Taffy: the 12 kept products are all owner products (' + kept.map((p) => p.id).join(',') + ')');
  ok(kept.filter((p) => p.category === 'flavors').length >= 6, 'Taffy: owner singles are not crowded out by sister brands');
  const few = pickSpread([{ id: 'a', vendor: 'Taffy.com' }, { id: 'x', vendor: 'GOAT' }, { id: 'y', vendor: 'Licorice.com' }], 3, { brand: 'Taffy', site: 'https://taffy.com' });
  ok(few.length === 1 && few[0].id === 'a', 'too few owner products: still only the owner product, sister brands never fill in');
  const plain = pickSpread([{ id: 'a', category: 'x' }, { id: 'b', category: 'y' }, { id: 'c', category: 'x' }], 2);
  ok(plain.map((p) => p.id).join() === 'a,b', 'no vendors: the old category spread is unchanged');
}

// ---------- 3. Ridge: corners never two variants of one product family ----------
{
  const fx = JSON.parse(readFileSync(ROOT + '/scripts/fixtures/taffy-assets.json', 'utf8'));
  const m = structuredClone(fx.manifest);
  const base = Array.isArray(m.products) ? m.products : Object.values(m.products);
  const ix0 = assetIndex(structuredClone(fx.manifest), fx.labels);
  const first = ix0.cornerSources(4)[0];
  const p0 = base.find((p) => p.id === first.product_id);
  // the store's other-vendor products become owner-brand look-alike variants of the first corner product ("<title> - Engraved N",
  // bestsellers, so without the family rule they would take the second corner ahead of the real second product)
  const owner = p0.vendor; const variants = [];
  // a non-bundle other-vendor single (Pretzels.com in the fixture) is re-tagged as an owner-brand engraved variant of the first product
  base.filter((p) => p.vendor !== owner && !ix0.isBundleProduct(p.id) && ix0.productPhotos(p.id).some((x) => x.tier <= 1)).forEach((p, i) => { p.vendor = owner; p.title = p0.title + ' - Engraved ' + (i + 1); p.bestseller = true; p.tags = []; p.type = p0.type; variants.push(p.id); });
  const ix = assetIndex(m, fx.labels);
  const cs = ix.cornerSources(4);
  const varIn = cs.filter((x) => variants.includes(x.product_id));
  const picks = cornerPicks(cs.map((x) => ({ ...x, product: x.product_id })));
  ok(varIn.length >= 1, 'Ridge: look-alike variants are corner-eligible (' + varIn.length + ' in the list), so the rule is what keeps them out');
  ok(picks.length === 2 && ix.familyOf(picks[0].product_id) !== ix.familyOf(picks[1].product_id), 'Ridge: the two corner render sources are different product families (' + picks.map((x) => (ix.product(x.product_id) || {}).title).join(' | ') + ')');
  ok(cs.findIndex((x) => variants.includes(x.product_id)) > cs.findIndex((x) => ix.familyOf(x.product_id) !== ix.familyOf(p0.id)), 'Ridge: a variant of the first product only comes after another family');
  ok(ix.familyOf(varIn[0] ? varIn[0].product_id : '') === ix.familyOf(p0.id), 'familyOf: "' + p0.title + ' - Engraved N" is the family of "' + p0.title + '"');
  // pop-up pool: one image per family while another family exists; the page pairs by key (= family)
  const pool = distinctCornerPool([{ url: 'a1', key: 'P1', fam: 'ridge wallet' }, { url: 'a2', key: 'P2', fam: 'ridge wallet' }, { url: 'b1', key: 'P3', fam: 'ridge ring' }]);
  ok(pool.map((x) => x.url).join() === 'a1,b1' && pool.map((x) => x.key).join() === 'ridge wallet,ridge ring', 'pop-up pool: two wallet variants never fill both corners when a ring exists');
  const single = distinctCornerPool([{ url: 'a1', key: 'P1', fam: 'w' }, { url: 'a2', key: 'P2', fam: 'w' }]);
  ok(single.length === 2, 'one-family brand: its other image stays in the pool (never an empty corner)');
  ok(distinctCornerPool(['u1', 'u2']).length === 2, 'plain URL pool entries pass through');
  ok(/distinctCornerPool\(\(k && Array\.isArray\(k\.cornerPool\)/.test(src('src/design/library/popup.js')), 'popup.js: the corner pool the page sees is family-distinct');
  const route = src('src/design/library/route.js');
  ok(/k\.cornerPool = render \? \[/.test(route) && !/cornerFallbackFor\(cat/.test(route), 'v263 route: the corner pool is the ONE passing render (shared by all 4 pop-ups), never a real-photo fallback');
}

// ---------- 4. Liquid Plus: no usable real photo -> prompt-only Muse corners, never text, never empty ----------
{
  const p = { id: 'lp-test', brand_name: 'Liquid Plus', theme: { name: 'Liquid Plus', description: 'Hydration drink mix with electrolytes', colors: { primary: '#0A3D91', accent: '#FFC20E' } } };
  const cat = { products: [{ id: 'PRD-01', name: 'Electrolyte Drink Mix - Lemon' }, { id: 'PRD-02', name: 'Gift Card' }, { id: 'PRD-03', name: 'Liquid Plus T-Shirt' }] };
  const b = promptCornerBrief(p, cat);
  ok(b.names.join() === 'Electrolyte Drink Mix - Lemon' && b.colours.includes('#0A3D91'), 'brief: real product names (no gift card / merch) and brand colours');
  const pr = promptCornerPrompt(b, 0);
  ok(/no text, no letters/.test(pr) && /no logos/.test(pr) && /plain seamless white background/.test(pr) && /Liquid Plus/.test(pr), 'prompt: studio product shot, brand identity, explicitly no text or logos');
  ok(/ONE single product pack/.test(pr) && /never several items, a stack or a mix/.test(pr), 'v263: one corner -> one single-product composition (no two-pack, no mixed stack)');
  ok(!promptCornerVerdict({ looks_good: true, product_like: true, added_text: true, people: false, plain_background: true }).pass, 'gate: a render with text fails');
  ok(!promptCornerVerdict(null).pass, 'gate: an unreadable reply fails');
  // mocked Muse + Haiku: first gate reply says "added text", the retry passes
  const PIX = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC';
  const calls = { img: 0, gate: 0, models: [] };
  const gates = [{ looks_good: true, product_like: true, added_text: true, people: false, plain_background: true }];
  const fetchImpl = async (url, init) => {
    const body = JSON.parse(init.body); calls.models.push(body.model);
    if (/\/images$/.test(url)) { calls.img++; return new Response(JSON.stringify({ data: [{ b64_json: PIX }], usage: { cost: 0.01 } }), { status: 200 }); }
    calls.gate++; const g = gates.shift() || { looks_good: true, product_like: true, added_text: false, people: false, plain_background: true, score: 8 };
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(g) }, finish_reason: 'stop' }], usage: { cost: 0.001 } }), { status: 200 });
  };
  let ev = 0;
  const page = { evaluate: async () => (ev++ % 2 === 0 ? { ds: new Array(40).fill(0), bg: '#FFFFFF', trans: 0, w: 512 } : { share: 0.3, h: 0.6, cx: 0.5 }) };
  const kv = new Map();
  const env = { OPENROUTER_API_KEY: 'test', KV: { get: async (k) => (kv.has(k) ? JSON.parse(kv.get(k)) : null), put: async (k, v) => { kv.set(k, v); } } };
  let puts = 0; const putImage = async () => 'https://img.test/c' + (++puts) + '.jpg';
  const out = await makePromptCorners(env, { p, cat, page, putImage, fetchImpl });
  const okC = out.corners.filter((c) => c.pass && c.url);
  ok(okC.length === 1 && out.corners.length === 1, 'v263 prompt rung: ONE corner render (' + okC.map((c) => c.url).join(', ') + ')');
  ok(out.corners[0].attempts === 2 && calls.img === 2, 'prompt rung: a render with text is redrawn (attempts ' + out.corners.map((c) => c.attempts).join('/') + ')');
  ok(calls.models.filter((x) => x !== SEEDREAM_MODEL).every((x) => /haiku/i.test(x)) && SEEDREAM_MODEL === 'meta/muse-image', 'models: Muse draws, Haiku checks (' + [...new Set(calls.models)].join(', ') + ')');
  ok(out.cost > 0 && kv.size === 1, 'cost recorded and the pair cached');
  const again = await makePromptCorners(env, { p, cat, page, putImage, fetchImpl });
  ok(again.reused && again.cost === 0 && calls.img === 2, 'second build reuses the cached renders at no cost');
  const fail = await makePromptCorners({ ...env, KV: { get: async () => null, put: async () => {} } }, { p, cat, page, putImage, fetchImpl: async () => new Response('{}', { status: 500 }), force: true });
  ok(fail.corners.every((c) => !c.pass), 'Muse down: no corner passes (route flags the missing corner)');
  ok(checkPopup({ mode: 'prompt', images: okC.map((c) => ({ url: c.url, kind: 'render' })) })['CORNER-AI'].pass, 'rule registry accepts the prompt rung');
  const route = src('src/design/library/route.js');
  const iC = route.indexOf('makeCorners(env, { p, fronts'), iP = route.indexOf('makePromptCorners(env', iC);
  ok(iC > 0 && iP > iC && !/mode = 'shape'/.test(route) && !/cornerHide/.test(route.replace(/\/\/.*$/gm, '')), 'v263 route: prompt-only rung sits after the product renders; the shape / hide rung is gone');
}

// ---------- 5. Taffy Cotton Candy: a card product with no photo -> another owner-brand single with its own front ----------
{
  const ph = (u) => [{ url: 'https://cdn.test/' + u + '.jpg', kind: 'packshot', view: 'front', tier: 0, front: true, image_id: 'img_' + u }];
  const mk = (id, name, photos, extra = {}) => ({ id, name, title: name, url: 'https://taffy.com/p/' + id, price: '12.00', photos, ...extra });
  const products = [mk('PRD-01', 'Orange Dreamsicle', ph('orange')), mk('PRD-08', 'Cotton Candy', []), mk('PRD-12', 'Banana Split', ph('banana')),
    mk('PRD-20', 'Black Licorice Twists', ph('licorice'), { sister: true }), mk('PRD-21', 'Sour Apple', ph('apple'))];
  const items = () => ['PRD-01', 'PRD-08', 'PRD-12'].map((id) => { const p = products.find((x) => x.id === id); return { product: id, name: p.name, image: (p.photos[0] || {}).url || '' }; });
  const plans = { 'welcome-1': { sections: [{ type: 'products-grid3', items: items() }] } };
  const log = enforcePlanPhotos(plans, { products });
  const got = plans['welcome-1'].sections[0].items;
  ok(got.length === 3 && got.every((x) => x.image), 'Cotton Candy: the card count holds and every card has a photo (' + got.map((x) => x.name).join(', ') + ')');
  ok(got[1].product === 'PRD-21', 'Cotton Candy: replaced by the owner-brand single Sour Apple, never the sister brand Licorice (' + got[1].product + ')');
  ok(log.some((x) => x.from === 'PRD-08' && x.to === 'PRD-21'), 'swap logged in the QA log only');
  const plans2 = { 'welcome-1': { sections: [{ type: 'products-grid3', items: items() }] } };
  enforcePlanPhotos(plans2, { products: products.filter((p) => p.id !== 'PRD-21') });
  const got2 = plans2['welcome-1'].sections[0].items;
  ok(got2.length === 2 && !got2.some((x) => x.product === 'PRD-20' || !x.image), 'no owner single left: the photo-less card is dropped (never a sister brand, never an empty card)');
}

console.log(n - fails + '/' + n + ' passed');
if (fails) process.exit(1);
