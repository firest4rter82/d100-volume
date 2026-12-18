// Shared replay fixtures: rich (Graza+), small (3 SKUs), single-SKU and no-lifestyle brands. Pure data, no network.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const QL = await import(root + '/src/qa-loop.js');
const V2 = await import(root + '/src/campaigns-v2.js');
export const fx = JSON.parse(fs.readFileSync(path.join(root, 'scripts/fixtures/curie-live.json'), 'utf8'));
const rich = (() => {
  const base = { ...fx.theme, display_name: 'Curie', url: 'https://curiebod.com' };
  const products = Array.from({ length: 110 }, (_, i) => ({ id: 1000 + i, title: `Curie Item ${i} ${['Mist', 'Stick', 'Wash', 'Mask', 'Balm'][i % 5]}`, handle: 'item-' + i, price: String(12 + i), type: ['Deodorant', 'Body', 'Hair'][i % 3], tags: ['aluminum free'], description: `Item ${i} is aluminum free. Apply a small amount to clean dry skin every day.`, image: `https://cdn.shopify.com/s/files/1/p/item-${i}.jpg` }));
  const reviews = Array.from({ length: 60 }, (_, i) => ({ name: 'Customer ' + i, rating: 5, quote: `Review number ${i}: I have used this for months and the difference is clear, it never irritates my skin and it lasts all day.`, product: 'Curie Item ' + i, ...(i % 2 ? { photo: `/img/r${i}.jpg` } : {}) }));
  const faqs = Array.from({ length: 8 }, (_, i) => ({ q: `How do I use item ${i}`, a: `Apply a small amount to clean dry skin. Item ${i} works best when used every day. It is safe for sensitive skin.` }));
  return { ...base, products, reviews, faqs, review_stats: { rating: 4.8, count: 1200 }, founder: { name: 'Sarah Lee', title: 'Founder', photo: '/a/founder.jpg' } };
})();
const cleanRank = (u, over = {}) => ({ url: u, q: 9, kind: 'lifestyle', hero: 9, cut: 3, people: false, text: false, banner: false, collage: false, ar: 1.2, ...over });
const ranks = Object.fromEntries([...'abcdefghijklmnopqrstuvwxyz'].map((x) => cleanRank(`https://cdn.shopify.com/s/files/1/p/shoot-${x}.jpg`))
  .concat([cleanRank('https://cdn.shopify.com/s/files/1/p/bfcm-banner.jpg', { text: true, banner: true, hero: 10 }), cleanRank('https://cdn.shopify.com/s/files/1/p/split.jpg', { collage: true, hero: 10 }), cleanRank('https://cdn.shopify.com/s/files/1/p/team.jpg', { people: true, hero: 10 })])
  .map((r) => [QL.normImg(r.url), r]));
export const offer = { type: 'percent', pct: 20, value: 20, code: 'save20', phrase: '20% off' };
export const abs = (u) => (u && u.startsWith('/') ? 'https://x.test' + u : u);
const img = (h, k) => `https://cdn.shopify.com/s/files/1/p/${h}-${k}.png`;
const prod = (i, title, nImg = 4) => ({ id: 500 + i, title, handle: 'p' + i, price: String(18 + i), type: 'Hot Sauce', description: `${title} is slow fermented for twelve weeks. Shake well and add to eggs, tacos or noodles.`, image: img('p' + i, 0), images: Array.from({ length: nImg }, (_, k) => img('p' + i, k)), url: 'https://brand.test/products/p' + i, tags: ['small batch', 'fermented', 'vegan'] });
const reviewsN = (n) => Array.from({ length: n }, (_, i) => ({ name: 'Buyer ' + i, rating: 5, quote: `Review ${i}: this sauce has real depth and heat, I put it on everything from eggs to noodles and it never gets old.` }));
const base = { ...fx.theme, display_name: 'Ember', name: 'Ember', url: 'https://brand.test', heroes: {}, founder: {}, faqs: [], review_stats: { rating: 4.9, count: 312 } };
export const single = { ...base, products: [prod(1, 'Ember Original Hot Sauce')], reviews: reviewsN(4) };
export const three = { ...base, products: [prod(1, 'Ember Original'), prod(2, 'Ember Smoked'), prod(3, 'Ember Green')], reviews: reviewsN(6) };
export const noLife = { ...base, products: Array.from({ length: 12 }, (_, i) => prod(i + 1, `Ember Flavour ${i + 1} ${['Red', 'Smoked', 'Green', 'Ghost'][i % 4]}`)), reviews: reviewsN(30) };
export const packRanks = (th) => Object.fromEntries(th.products.flatMap((p) => p.images).map((u) => [QL.normImg(u), { url: u, q: 8, kind: 'packshot', hero: 4, cut: 3, people: false, text: false, banner: false, collage: false, ar: 1 }]));
export const intel = { differentiators: ['slow fermented for twelve weeks', 'small batch', 'no added sugar'], proof: [] };
export const camps = V2.LAYOUTS.map((layout, i) => ({ date: `2026-12-${String(i + 1).padStart(2, '0')}`, theme: { 'sale-hero': 'Cyber Monday sale', urgency: 'Last day to ship' }[layout] || `Theme ${i}`, layout, products: [] }));
export const BRANDS = { rich: { th: rich, ranks }, small: { th: three, ranks: null }, single: { th: single, ranks: packRanks(single) }, noLife: { th: noLife, ranks: packRanks(noLife) } };
export { rich, ranks };
