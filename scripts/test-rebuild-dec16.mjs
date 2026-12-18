// Dec 16 2026 fixes (the owner): 1) generic review cards when a brand has no real reviews, same markup as real cards; 2) planned dividers
// never drop (planned vs rendered check); 3) portfolio stores keep ONLY the owner's products, full catalogue scraped; 4) close-ups first.
// Offline: no model, browser or network. Run: node scripts/bundle-run.mjs scripts/test-rebuild-dec16.mjs
import { buildCatalogue, GENERIC_REVIEWS } from '../src/design/library/catalogue.js';
import { buildPlans } from '../src/design/library/planner.js';
import { structCheckPlan } from '../src/design/library/struct-qa.js';
import { assembleEmail } from '../src/design/library/assemble.js';
import * as Z from '../src/design/library/sections-z.js';
import { checkEmail, dividerDrops } from '../src/design/library/rule-registry.js';
import { evaluateEmailGates, GATES, REGISTRY_GATES } from '../src/design/library/selfqa.js';
import { BLOCKING_GATES } from '../src/design/library/replace-qa.js';
import { normalizeDividers } from '../src/design/library/visual-clean.js';
import { fetchStoreCatalogue, pickSpread, PRODUCT_CAP } from '../src/scrape.js';
import { buildCatalogue as buildStoreCatalogue } from '../src/catalog.js';
import { perProductImages, IMAGE_BUDGET, MAX_PER_PRODUCT } from '../src/assets/ingest.js';
import { assetIndex } from '../src/assets/label-api.js';
import { applyAssetsToCatalogue, giftProductsFor, cornerSourcesFor } from '../src/assets/catalogue-adapter.js';

let fails = 0, n = 0;
const ok = (c, m) => { n++; if (c) console.log('ok - ' + m); else { fails++; console.log('FAIL ' + m); } };

const k = { paper: '#FFFBF5', ink: '#35334B', sand: '#F5EDE1', tint: '#EBEAF3', tileBg: '#EFEAE2', tileBgSand: '#E9E1D4', pop: '#817DB7', popInk: '#111111', dominant: '#817DB7', outline: null, radius: 8, caps: false, dispStack: 'serif', bodyStack: 'sans-serif', dispWeight: 700, dispFaces: '', bodyFaces: '', brand: 'Acme', site: 'https://acme.test', logo: '/a/img_logo', ob: { amount: '15% off', code: 'W15', tail: 'your first order', bar: '', cta: 'Shop now' }, motif: { style: 'direct' }, footerBg: '#35334B', footerFg: '#FFFBF5' };
const products = [1, 2, 3, 4].map((i) => ({ ref: 'PRD-0' + i, title: 'Flavour ' + i, url: 'https://acme.test/p' + i, price: '12', type: 'Candy', description: 'Soft chewy candy made in small batches. Pulled by hand every morning.', image: 'https://img.test/p' + i + '.jpg', images: ['https://img.test/p' + i + '.jpg'] }));
const shift = (s) => s.replace(/[a-y]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 1)).replace(/[A-Y]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 1));
// real reviews with the same lengths as the generic ones (letters shifted), so only the text differs between the two sets
const realReviews = GENERIC_REVIEWS.map(([name, quote], i) => ({ ref: 'REV-' + (i + 1), name: shift(name), quote: shift(quote), rating: 5, product: 'Flavour ' + ((i % 4) + 1) }));
const prospect = (reviews) => ({ id: null, brand_name: 'Acme', package_type: 'popup_welcome', calendar_month: '2027-01', theme: { url: 'https://acme.test', name: 'Acme', products, reviews } });

// ---------- 1. generic review cards ----------
{
  const catNone = buildCatalogue(prospect([]), {});
  const catReal = buildCatalogue(prospect(realReviews), {});
  ok(catNone.reviews.length === GENERIC_REVIEWS.length && catNone.reviews.every((r) => r.generic && /^REV-G\d+$/.test(r.id) && r.rating === 5 && /^[A-Z][a-z]+ [A-Z]\.$/.test(r.name)), 'no real reviews: generic reviews (first name + initial, 5 stars) fill the pool');
  ok(catNone.review_stats === null, 'generic reviews never invent review stats');
  ok(catReal.reviews.length === realReviews.length && catReal.reviews.every((r) => !r.generic), 'real reviews exist: only the real ones are used (no generic padding)');
  const keys = (r) => Object.keys(r).filter((x) => x !== 'generic').sort().join(',');
  ok(keys(catNone.reviews[0]) === keys(catReal.reviews[0]), 'generic and real reviews have the same item shape (' + keys(catReal.reviews[0]) + ')');
  ok(GENERIC_REVIEWS.every(([, q]) => !/[!\u2014\u2013]/.test(q)), 'generic copy has no exclamation marks or dashes');
  // every review layout renders generic and real items with identical markup (text stripped)
  const types = ['reviews', 'reviews-featured', 'reviews-story', 'reviews-collage', 'reviews-qrows', 'reviews-stars', ...Object.keys(Z.BODY_Z).filter((t) => /^reviews/.test(t))];
  const skeleton = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/(alt|title|aria-label)="[^"]*"/g, '$1=""').replace(/>[^<]*</g, '><');
  const ctx = { k, t: { url: 'https://acme.test', name: 'Acme', socials: { instagram: 'https://instagram.com/acme' } }, origin: 'https://app.test' };
  const same = [], diff = [];
  for (const type of [...new Set(types)]) {
    const sec = (cat) => ({ type, heading: 'What People Say', items: cat.reviews.slice(0, 3).map((r) => ({ ...r })), featured: { ...cat.reviews[3] } });
    const plan = (cat) => ({ slot: 'welcome-5', sections: [{ type: 'hero', variant: 'H-A', headline_html: 'Hi', cta: 'Shop' }, sec(cat)], reminder: { heading: 'Your Code', cta: 'Shop' }, footer_style: 'F-LINED' });
    const hReal = assembleEmail({ ...ctx, cat: catReal }, plan(catReal)), hGen = assembleEmail({ ...ctx, cat: catNone }, plan(catNone));
    const hasGen = catNone.reviews.slice(0, 3).some((r) => hGen.includes(r.name)), hasReal = catReal.reviews.slice(0, 3).some((r) => hReal.includes(r.name));
    (skeleton(hReal) === skeleton(hGen) && hasGen === hasReal ? same : diff).push(type);
  }
  ok(!diff.length && same.length >= 6, 'every review layout renders generic cards with the exact markup of real cards (' + same.length + ' layouts' + (diff.length ? '; differs: ' + diff.join(',') : '') + ')');
  // planner + struct QA keep review sections for a brand with no real reviews
  const slots = ['welcome-1', 'welcome-5', 'welcome-6', 'welcome-7'];
  const { plans } = buildPlans(prospect([]), { type: 'percent', value: 15, code: 'W15' }, catNone, slots, {}, {});
  let revSecs = 0, genItems = 0;
  for (const s of slots) { const pl = plans[s]; if (!pl) continue; try { structCheckPlan(pl, catNone); } catch (e) { } for (const sec of pl.sections || []) { const its = [...(sec.items || []), sec.featured, sec.review].filter((x) => x && typeof x.quote === 'string'); if (/^reviews/.test(sec.type) || its.length) { revSecs++; genItems += its.filter((x) => GENERIC_REVIEWS.some(([nm]) => nm === x.name)).length; } } }
  ok(revSecs >= 1 && genItems >= 2, 'no real reviews: the planned review sections survive struct QA with generic cards (' + revSecs + ' sections, ' + genItems + ' cards)');
}

// ---------- 2. planned dividers never drop ----------
{
  const ctx = { k, t: { url: 'https://acme.test', name: 'Acme' }, origin: 'https://app.test', cat: { products: [], brand: 'Acme' } };
  const item = (i) => ({ product: 'PRD-0' + i, image: 'https://img.test/' + i + '.jpg', name: 'Product ' + i, href: 'https://acme.test/p' + i, price: '20', blurb: 'A short line about product ' + i + '.', cta: 'Shop now' });
  const rev = (i) => ({ quote: 'Great product number ' + i + ', really happy with it.', name: 'Sam Lee', rating: 5, product: 'Product ' + i });
  const hero = { type: 'hero', variant: 'H-A', headline_html: 'Hi', cta: 'Shop' };
  const cases = {
    'too-close grounds': [hero, { type: 'products-2up', bg: '__sand__', items: [item(1), item(2)] }, { type: 'transition', kind: 'wave', from: '__sand__', to: '__sand__' }, { type: 'reviews-stars', bg: '__sand__', items: [rev(1), rev(2)] }],
    'missing from-colour': [hero, { type: 'products-2up', items: [item(1), item(2)] }, { type: 'transition', kind: 'mountain', to: '__sand__' }, { type: 'reviews-stars', bg: '__sand__', items: [rev(1), rev(2)] }],
    'non-hex grounds': [hero, { type: 'products-2up', items: [item(1), item(2)] }, { type: 'transition', kind: 'scallop', from: 'transparent', to: 'inherit' }, { type: 'reviews-stars', items: [rev(1), rev(2)] }],
    'two dividers in a row': [hero, { type: 'products-2up', items: [item(1), item(2)] }, { type: 'transition', kind: 'wave', from: '__paper__', to: '__sand__' }, { type: 'transition', kind: 'stripe', from: '__sand__', to: '__paper__' }, { type: 'reviews-stars', items: [rev(1), rev(2)] }],
  };
  for (const [label, sections] of Object.entries(cases)) {
    for (const inline of [false, true]) {
      const secs = inline ? sections.map((s) => s.type === 'transition' ? { ...s, header: { heading_html: 'Our Picks' } } : s) : sections;
      const html = assembleEmail({ ...ctx }, { slot: 'welcome-3', sections: secs, header_inline: inline, reminder: { heading: 'Your Code', cta: 'Shop' }, footer_style: 'F-LINED' });
      const planned = secs.filter((s) => s.type === 'transition').length;
      const tagged = new Set([...html.matchAll(/data-div="(\d+)"/g)].map((m) => m[1])).size;
      ok(tagged === planned && !dividerDrops(html).length && checkEmail(html, { slot: 'welcome-3' })['DIVIDER-DROP'].pass, label + (inline ? ' (inline header)' : '') + ': all ' + planned + ' planned dividers rendered');
    }
  }
  const html = assembleEmail({ ...ctx }, { slot: 'welcome-3', sections: cases['too-close grounds'], reminder: { heading: 'Your Code', cta: 'Shop' }, footer_style: 'F-LINED' });
  const dropped = html.replace(/<tr><td data-div="1"[\s\S]*?<\/td><\/tr>/g, '');
  ok(dividerDrops(dropped).length === 1 && !checkEmail(dropped, { slot: 'welcome-3' })['DIVIDER-DROP'].pass, 'QA fails an email whose planned divider is missing from the HTML');
  // the visual clean-up (run inside assembleEmail and again by the struct check / refresh) keeps planned dividers between same grounds and
  // still removes an unplanned one
  const sec = (c) => '<tr><td data-sec="products" style="background:' + c + ';">x</td></tr>';
  const wave = (attr) => '<tr><td ' + attr + 'data-sec="transition" data-transition="wave" style="line-height:0;font-size:0;background:#F5EDE1;"><svg style="background:#F5EDE1;"><path fill="#F5EDE1"/></svg></td></tr>';
  const t = (rows) => '<table class="email">' + rows.join('') + '</table>';
  ok(/data-div="1"/.test(normalizeDividers(t([sec('#F5EDE1'), wave('data-div="1" '), sec('#F5EDE1')])).html), 'visual clean-up never removes a planned divider between same-colour sections');
  ok(!/data-transition="wave"/.test(normalizeDividers(t([sec('#F5EDE1'), wave(''), sec('#F5EDE1')])).html), 'an unplanned divider between same-colour sections is still removed');
  const g = evaluateEmailGates({ slot: 'welcome-3', plan: { sections: [] }, cat: { products: [] }, html: dropped });
  ok(g.failed.includes('divider_drop') && GATES.includes('divider_drop') && REGISTRY_GATES['DIVIDER-DROP'] === 'divider_drop' && BLOCKING_GATES.includes('divider_drop'), 'divider_drop is a blocking email gate (' + (g.failed || []).join(',') + ')');
}

// ---------- 3. portfolio stores: full owner catalogue, never sister brands ----------
{
  // mocked Shopify /products.json: 56 Taffy.com products, 31 sister-brand products, 2 Taffy.com "Cross Sell" entries, 200 filler sister rows
  // so the catalogue spans 2 pages of 250
  const rows = [];
  const mkP = (id, title, vendor, type) => ({ id, title, handle: title.toLowerCase().replace(/[^a-z0-9]+/g, '-'), product_type: type, vendor, tags: [], body_html: '<p>' + title + ' is soft, chewy and made in small batches.</p>', variants: [{ price: '9.99' }], images: [{ src: 'https://cdn.shopify.com/s/files/' + id + '-a.jpg' }, { src: 'https://cdn.shopify.com/s/files/' + id + '-b.jpg' }] });
  for (let i = 0; i < 120; i++) rows.push(mkP(1000 + i, 'Sister Snack ' + i, ['Licorice.com', 'Pretzels.com', 'Cashews.com', 'GOAT'][i % 4], 'Snacks'));
  for (let i = 0; i < 56; i++) rows.push(mkP(2000 + i, 'Taffy Flavour ' + i, 'Taffy.com', i % 3 ? 'Individual' : 'Mini Tubes'));
  for (let i = 0; i < 111; i++) rows.push(mkP(3000 + i, 'Licorice Twist ' + i, 'Licorice.com', 'Licorice'));
  rows.push(mkP(4000, 'Pretzel Bites Add On', 'Taffy.com', 'Cross Sell'), mkP(4001, 'Sour Collection', 'Taffy.com', 'Cart Upsell'));
  const calls = [];
  const getJson = async (path) => { calls.push(path); const u = new URL(path, 'https://taffy.com'); const lim = +u.searchParams.get('limit'), pg = +u.searchParams.get('page'); return { products: rows.slice((pg - 1) * lim, pg * lim) }; };
  const raw = await fetchStoreCatalogue(getJson);
  ok(raw.length === rows.length && calls.length === 2 && calls.every((c) => /limit=250/.test(c)), 'scrape reads every /products.json page (' + raw.length + ' rows, ' + calls.length + ' pages)');
  const built = buildStoreCatalogue(raw, [], {}, { base: 'https://taffy.com', imagesPer: 12, fullRes: (u) => u });
  const kept = pickSpread(built.products, PRODUCT_CAP, { brand: 'Taffy', site: 'https://taffy.com' });
  ok(kept.length === 56 && kept.every((p) => p.vendor === 'Taffy.com' && !/cross sell|cart upsell/i.test(p.type || p.product_type || '')), 'Taffy: all 56 owner products kept, no sister brand, no Cross Sell / Cart Upsell (' + kept.length + ')');
  ok(perProductImages(56) * 56 <= IMAGE_BUDGET && perProductImages(56) >= 3 && perProductImages(12) === MAX_PER_PRODUCT, 'labelling stays bounded: ' + perProductImages(56) + ' photos each for 56 products, ' + perProductImages(12) + ' for 12');
  // the label API on a store whose owner has ONE single product: sister products still never appear anywhere
  const prods = [['Taffy Orange', 'Individual', 'Taffy.com'], ['Licorice Red', 'Licorice', 'Licorice.com'], ['Pretzel Bites', 'Snacks', 'Pretzels.com'], ['Pretzel Add On', 'Cross Sell', 'Taffy.com'], ['Fruity GOAT Box', 'GOAT', 'GOAT']];
  const manifest = { brand: 'Taffy', site: 'https://taffy.com', products: prods.map((p, i) => ({ id: 'p' + i, legacy_ref: 'PRD-0' + (i + 1), title: p[0], type: p[1], vendor: p[2], tags: [], options: [] })), images: Object.fromEntries(prods.map((p, i) => ['i' + i, { url: 'https://img.test/' + i + '.jpg' }])), links: prods.map((p, i) => ({ image_id: 'i' + i, owner_id: 'p' + i, owner_kind: 'product', role: 'product', position: 0 })), descriptions: [], reviews: [] };
  const labels = new Map(prods.map((p, i) => ['i' + i, { subject: 'single-product', products: ['p' + i], view: 'front', framing: 'packshot', background: 'plain', quality: 'sharp', text_overlay: false, people: false, pack_visible: true }]));
  const ix = assetIndex(manifest, labels);
  ok(ix.singleProducts().map((p) => p.id).join() === 'p0' && ix.usableProducts().map((p) => p.id).join() === 'p0' && ix.plannerProducts().length === 1, 'one owner single: sister brands and cross sells never fill in (singles / usable / planner list)');
  ok(ix.cornerSources(4).every((x) => x.product_id === 'p0') && ix.heroLadder({ limit: 8 }).every((x) => !x.product_id || x.product_id === 'p0'), 'corners and hero sources are the owner product only');
  const cat = { products: prods.map((p, i) => ({ id: 'PRD-0' + (i + 1), name: p[0], title: p[0], photos: [] })), reviews: [], lifestyle: [] };
  applyAssetsToCatalogue(cat, ix);
  ok(cat.products.map((p) => p.name).join() === 'Taffy Orange' && giftProductsFor(cat).every((x) => x.title === 'Taffy Orange') && cornerSourcesFor(cat, 4).every((x) => !/Licorice|Pretzel|GOAT/.test(x.product || '')), 'catalogue, email cards, gift page and corners hold the owner product only');
}

// ---------- 4. close-ups of the product come first ----------
{
  const L = (o) => ({ subject: 'single-product', products: ['p0'], view: 'front', framing: 'packshot', background: 'plain', quality: 'sharp', text_overlay: false, people: false, pack_visible: false, ...o });
  const shots = { pack: L({ pack_visible: true }), close: L({ framing: 'closeup' }), angleClose: L({ view: 'angle', framing: 'closeup', background: 'busy' }), detail: L({ view: 'detail', framing: 'closeup' }), life: L({ subject: 'multi-product', framing: 'lifestyle' }) };
  const ids = Object.keys(shots);
  const manifest = { brand: 'Taffy', products: [{ id: 'p0', title: 'Orange Dreamsicle', type: 'Individual', vendor: 'Taffy.com', tags: [], options: [] }], images: Object.fromEntries(ids.map((x) => [x, { url: 'https://img.test/' + x + '.jpg' }])), links: ids.map((x, i) => ({ image_id: x, owner_id: 'p0', owner_kind: 'product', role: 'product', position: i })), descriptions: [], reviews: [] };
  const ix = assetIndex(manifest, new Map(ids.map((x) => [x, shots[x]])));
  const order = ix.productPhotos('p0').map((x) => x.image_id + ':' + x.tier);
  ok(order[0] === 'close:0' && order[1] === 'pack:0', 'a front close-up of the product beats the front pack shot (' + order.join(' ') + ')');
  ok(order.indexOf('angleClose:1') > 0 && order.indexOf('angleClose:1') < order.indexOf('detail:2'), 'an angled close-up is a tier-1 shot, ahead of detail / lifestyle shots');
  ok(ix.cardImage('p0').image_id === 'close' && ix.cornerSources(1)[0].image_id === 'close' && ix.heroLadder({ productId: 'p0' })[0].image_id === 'close', 'card, corner and hero source all pick the close-up');
}

console.log(n - fails + '/' + n + ' passed');
if (fails) process.exit(1);
