import { infoPromptLines } from '../../info-pages.js';
import { cleanReviewQuote, cleanReviewerName } from '../../review-filter.js';
// generic review cards for brands with no real reviews: first name + initial, plain everyday copy (no claims, no stats, no exclamation marks)
export const GENERIC_REVIEWS = [
  ['Sarah M.', 'Really happy with my order. It arrived quickly and was exactly what I hoped for.'],
  ['Jess T.', 'This has become a regular in our house. I keep coming back for more.'],
  ['Emily R.', 'Great quality and lovely packaging. It made a really nice gift.'],
  ['Megan L.', 'I was not sure what to expect, but I am so glad I gave it a try.'],
  ['Chris P.', 'Everything about this order was easy, from checkout to delivery.'],
  ['Hannah B.', 'My whole family loves it. We have already placed our second order.'],
  ['Lauren K.', 'You can tell real care goes into every detail. Highly recommend.'],
  ['Dan W.', 'Exactly as described and even better in person. Will order again.'],
  ['Olivia S.', 'Bought this on a whim and it quickly became a favorite.'],
  ['Ryan H.', 'Fast shipping, friendly service and a product I genuinely enjoy.'],
  ['Natalie G.', 'I have recommended this to friends and they love it too.'],
  ['Kate D.', 'Such a nice treat to have on hand. Worth every penny.'],
];
// Design library: the ID catalogue the planner chooses from (products, photos, reviews, lifestyle scenes, founder).
// One ID scheme: PRD-nn, PRD-nn-PHk, REV-nn, REV-nn-PH, LIFE-nn, FOUNDER. Stored data scraped before the Phase 0 ID fix
// still carries legacy unpadded review refs (REV-0), so refs are normalised here on read; the prospect record is not written.
import { isEmblemImage } from './emblem.js';
import { assignRefs } from '../../asset-refs.js';
import { catalogueHygiene } from '../../catalog-guard.js';
import { productKeys } from './category-keys.js';
import { cleanText, repairSpacing } from '../../text-clean.js';
import { cutSentences } from './product-copy.js';
import { applyPhotoRules, monthOf, isBundleProduct } from './photo-rules.js';

export const normImg = (u) => String(u || '').split('?')[0].replace(/^https?:\/\/[^/]+/, '').toLowerCase();
const fileName = (u) => String(u || '').split('?')[0].split('/').pop() || '';
// Shopify CDN: ask for an 1800px copy (pure URL helper; moved here when image-class.js was deleted)
export function hiRes(u) {
  const s = String(u || '');
  if (!/^https?:\/\/(cdn\.shopify\.com|[^/]+\/cdn\/shop\/)/.test(s) && !/cdn\.shopify\.com/.test(s)) return s;
  const m = s.match(/([?&])width=(\d+)/);
  if (m) return +m[2] >= 1800 ? s : s.replace(/([?&])width=\d+/, '$1width=1800');
  return s + (s.includes('?') ? '&' : '?') + 'width=1800';
}

const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
export function familyOf(title) {
  const parts = clean(title).split(/\s+-\s+/);
  return (parts[0] || '').replace(/^the\s+/i, '').replace(/\s*\b(bundle|\d+-pack|kit|set)\b.*$/i, '').trim().toLowerCase();
}
// "Ridge Wallet - Stonewashed Titanium" -> { name: "Ridge Wallet", sub: "Stonewashed Titanium" }
export function splitTitle(title, brand = '') {
  const parts = clean(title).split(/\s+-\s+/).filter(Boolean);
  const name = parts[0] || clean(title);
  let rest = parts.slice(1).filter((x) => !/^(single|\d+-pack|bundle)$/i.test(x) && !/iphone|galaxy|pixel/i.test(x));
  if (/\bbundle\b/i.test(title) && !rest.some((x) => /bundle/i.test(x))) rest = ['Bundle', ...rest];
  return { name, sub: rest.slice(-2).join(' · ') };
}

// rebuild: what a photo shows comes from its vision label (src/assets/catalogue-adapter.js fills kind / view / bundle after this
// catalogue is built); no filename rules here. Kind is 'unknown' until the labels are applied.
function photoKind() { return 'unknown'; }

// t401u: "Ridge Wallet + Power Bank - Franchise Series - San Francisco Giants" -> series "franchise series". Variants of one series
// (7 team editions on Ridge) are one choice for variety: the strict catalogue keeps one per series so the planner cannot fill
// a series of emails with team editions.
export function seriesOf(title) {
  const parts = clean(title).split(/\s+-\s+/).filter(Boolean);
  if (parts.length < 3) return '';
  const mid = parts.slice(1, -1).find((x) => /\b(series|collection|edition|line|capsule)\b/i.test(x));
  return mid ? mid.toLowerCase() : '';
}
// stem of a gallery photo without Shopify's upload uuid ("new-england-patriots-franchise-wallet-back_95ee30d...")
const photoStem = (u) => decodeURIComponent(fileName(u)).toLowerCase().replace(/_[0-9a-f]{8}-[0-9a-f-]{27}(?=\.)/, '').replace(/\.(jpe?g|png|webp|avif)$/, '');

export function buildCatalogue(p, { maxProducts = 14, strict = false } = {}) {
  const t0 = p.theme || {};
  const t = assignRefs(JSON.parse(JSON.stringify(t0)));
  const badImages = new Set();
  const badStem = (u) => decodeURIComponent(String(u || '').split('?')[0].split('/').pop() || '').toLowerCase();
  const brand = p.brand_name || t.name || '';
  const products = [];
  const famCount = new Map();
  // t371u: the same catalogue guard the locked templates use (it was never wired into the library): PR / custom / $0 SKUs, prices that are
  // not believable for this brand (Curie's hidden $576 wholesale case), cents-as-dollars, unlisted SKUs, AI-only product images.
  const hyg = catalogueHygiene((t.products || []).filter((x) => x && !x.hidden && x.image));
  const list = hyg.keep;
  // spread: bestsellers first, then scrape order, at most 2 colourways per product family so the planner sees variety
  const ordered = list.map((x, i) => ({ x, i, s: (x.bestseller ? 2 : 0) + (x.featured ? 1 : 0) })).sort((a, b) => b.s - a.s || a.i - b.i).map((o) => o.x);
  // strict: a photo shared by 3+ products is a generic gallery shot (one variant's photo on every variant's page): dropped while the
  // product keeps a photo of its own, so cards and heroes show the named variant.
  const stemOwners = new Map();
  if (strict) for (const pr of list) for (const u of new Set([pr.image, ...(pr.images || [])].filter(Boolean))) { const k = photoStem(u); if (!stemOwners.has(k)) stemOwners.set(k, new Set()); stemOwners.get(k).add(pr.ref); }
  const shared = () => false; // rebuild: no shared-file-name drop (one picture = one image ID, linked to every product it shows)
  const seriesCount = new Map();
  const candidates = ordered.filter((x) => !/\b(gift ?card|e-?gift|insurance|shipping|route|tip|donation|sample|sticker)\b/i.test(x.title));
  const nonSeries = candidates.filter((x) => !seriesOf(x.title)).length;
  const seriesMax = nonSeries >= 5 ? 1 : 2;
  // t401u (strict): a brand with few product families (Ridge: wallets in many finishes + a key case) keeps up to 4 colourways per
  // family, else the catalogue shrinks to a handful of products and 23 emails repeat them. Many families -> 2 per family as before.
  const famsAll = new Set(candidates.filter((x) => !seriesOf(x.title)).map((x) => familyOf(x.title)));
  const famMax = strict && famsAll.size <= 4 ? 4 : 2;
  for (const pr of ordered) {
    if (products.length >= maxProducts) break;
    const ser = strict ? seriesOf(pr.title) : '';
    if (ser && (seriesCount.get(ser + '|' + familyOf(pr.title)) || 0) >= seriesMax) continue; // one edition per series per product (3-piece and 2-piece sets differ)
    if (/\b(gift ?card|e-?gift|insurance|shipping|route|tip|donation|sample|sticker)\b/i.test(pr.title)) continue;
    // t402u (strict): checkout add-ons are not products to feature (YMT "Climate Positive Order" / EcoCart led a campaign)
    if (strict && /\b(ecocart|climate positive|carbon (offset|neutral)|package protection|shipping protection|order protection|gift wrap(ping)?|extend warranty|protection plan)\b/i.test(pr.title)) continue;
    const fam = familyOf(pr.title);
    // bundles/multi-packs repeat a single product: skip them while a single of the same family is available
    if (/\b(bundle|\d+-pack|kit)\b/i.test(pr.title) && ordered.some((o) => o !== pr && familyOf(o.title) === fam && !/\b(bundle|\d+-pack|kit)\b/i.test(o.title))) continue;
    if ((famCount.get(fam) || 0) >= famMax) continue;
    const urls = [...new Set([pr.image, ...(pr.images || [])].filter(Boolean))];
    // PHk numbering stays the gallery position (saved plans reference PH ids), shared photos are just skipped
    const skipShared = strict && urls.some((u) => !shared(u));
    // t57 v248 (the owner, Taffy C4): a product left with a single photo of its own also keeps the photos it shares with ONE sibling
    // (the same flavour in another size: the tube shot), so its hero / card is not forced onto one weak close-up. Photos shared by
    // 3+ products (Ridge team-edition backs) stay dropped.
    const ownCount = urls.filter((u) => !shared(u)).length;
    const owners = (u) => (stemOwners.get(photoStem(u)) || new Set()).size;
    const photos = [];
    urls.forEach((u, k) => {
      // v261 (brand-neutral): a photo shared by TWO products (the same item in two listings / sizes) is a real photo of this product and
      // stays; only a photo shared by 3+ products (a generic gallery shot) is dropped while the product has a photo of its own
      if (skipShared && shared(u) && owners(u) >= 3 && ownCount >= 1) return;
      const kind = photoKind(u);
      if (kind === 'junk') { badImages.add(badStem(u)); return; }
      const src0 = u === pr.image && pr.image_src ? pr.image_src : null;
      photos.push({ id: `${pr.ref}-PH${k + 1}`, url: hiRes(u), kind, ...(src0 ? { src: src0 } : {}), view: 'unknown' });
    });
    // Every gallery photo is a label panel / infographic: keep the product (copy still needs it) and mark it so the asset
    // decision can supply a clean packshot (AI packshot from the real product image) instead of dropping the product.
    let noCleanPhoto = false;
    if (!photos.length) {
      if (!urls.length) continue;
      noCleanPhoto = true;
      photos.push({ id: `${pr.ref}-PH1`, url: urls[0], kind: 'text-image' });
    }
    famCount.set(fam, (famCount.get(fam) || 0) + 1);
    if (ser) seriesCount.set(ser + '|' + fam, (seriesCount.get(ser + '|' + fam) || 0) + 1);
    const st = splitTitle(pr.title, brand);
    // t402u (strict): wholesale / internal markers in front of the name ("(W) Organic Darjeeling Autumnal") are not part of the name
    if (strict) st.name = st.name.replace(/^\s*\((w|ws|wholesale|b2b)\)\s*/i, '').trim() || st.name;
    if (strict && ser) st.sub = clean(pr.title).split(/\s+-\s+/).pop(); // "San Francisco Giants", not "Franchise Series · San Francisco Giants"
    products.push({
      id: pr.ref, title: clean(pr.title), name: st.name, sub: st.sub, family: fam, series: ser || '', url: pr.url || t.url || '',
      price: pr.price ? String(pr.price) : '', compare_at: pr.compare_at_price ? String(pr.compare_at_price) : '',
      type: clean(pr.type || ''), category: clean(pr.category || ''), tags: Array.isArray(pr.tags) ? pr.tags.slice(0, 8).map(clean) : [], collections: Array.isArray(pr.collections) ? pr.collections.slice(0, 5).map(clean) : [], keys: productKeys(pr),
      no_clean_photo: noCleanPhoto, description: cutSentences(repairSpacing(cleanText(String(pr.description || '')).replace(/\s*[—–]\s*/g, ', ')), 600), bestseller: !!pr.bestseller, photos,
    });
  }
  const reviews = [];
  (t.reviews || []).forEach((r) => {
    if (!r) return;
    const q = clean(cleanReviewQuote(r.quote)); // t438u: merchant replies / widget metadata never reach the planner
    if (q.length < 30 || (r.rating != null && Number(r.rating) < 4)) return;
    // a scraped quote cut mid-word ("... it's very reliabl") is dropped: reviews are verbatim or not used
    if (q.length > 150 && !/[.!?"”)]$/.test(q)) return;
    const words = q.split(' ');
    const caps = words.filter((w) => /^[A-Z]/.test(w)).length;
    reviews.push({ id: r.ref, quote: q, name: (() => { const n = cleanReviewerName(clean(r.name)); return n.length <= 28 ? n : n.slice(0, 28).replace(/\s+\S*$/, ''); })(), rating: Math.max(1, Math.min(5, Math.round(Number(r.rating) || 5))), product: clean(r.product), photo: r.photo || '', photo_id: r.photo ? `${r.ref}-PH` : '', tidy: caps <= Math.max(2, words.length * 0.3) });
  });
  // No real reviews (none scraped, or none usable): the gift is a mock-up, so generic reviews fill the review cards (the owner, Dec 16 2026).
  // Same item shape as a real review, so every review layout renders them with the same component, stars and attribution; never review
  // stats (no fake rating counts). Real reviews, when there are any, are always the only reviews used.
  if (!reviews.length) {
    const names = products.filter((x) => x && x.name).map((x) => x.name);
    GENERIC_REVIEWS.forEach(([name, quote], i) => reviews.push({ id: 'REV-G' + (i + 1), quote, name, rating: 5, product: names.length ? names[i % names.length] : '', photo: '', photo_id: '', tidy: true, generic: true }));
  }
  const lifestyle = [];
  // Product photos are NOT excluded: a product's own lifestyle shots (e.g. Ridge "Rodeo-Red-Wallet-Lifestyle2", a hand
  // holding the red wallet) are usually the best hero. Only site heroes stored under /a/ are deduped against them.
  const seen = new Set();
  const stem = (u) => fileName(u).toLowerCase().replace(/_[0-9a-f]{8}-[0-9a-f-]{27}(?=\.)/, '').replace(/\.(jpe?g|png|webp)$/, '');
  // product-gallery lifestyle photos first (round-robin across products so one product cannot fill the pool), then site hero photos
  const perProduct = list.map(() => []); // rebuild: lifestyle photos come from the vision labels (adapter), not file names
  const galleryUrls = new Set(perProduct.flat());
  const lifeSrc = [];
  for (let i = 0; i < 6; i++) for (const arr of perProduct) if (arr[i]) lifeSrc.push(arr[i]);
  lifeSrc.push(...[...(t.hero_plan?.real || []), ...Object.values(t.heroes || {})].filter(Boolean));
  for (const u of lifeSrc) {
    const k = stem(u);
    if (seen.has(k) || isEmblemImage(u)) continue; // t64r4: badges / certifications / press logos
    const kind = photoKind(u);
    if (kind === 'junk' || kind === 'review-photo') { badImages.add(badStem(u)); continue; }
    seen.add(k);
    // Site hero banners (theme.heroes) are not photos of the product: only gallery photos enter the lifestyle pool here (the label
    // store then replaces this pool with labelled scenes, src/assets/catalogue-adapter.js)
    if (!galleryUrls.has(u)) continue;
    // product association (the owner t326u): a gallery photo belongs to its product; otherwise match the filename to a product family
    const owner = list.find((pr) => pr.image === u || (pr.images || []).includes(u));
    let product = owner ? owner.ref : null;
    if (!product) {
      const fn = ' ' + stem(u).replace(/[^a-z0-9]+/g, ' ') + ' ';
      const hit = products.find((pr) => String(pr.family || '').toLowerCase().split(/\s+/).filter((w) => w.length >= 4 && w !== brand.toLowerCase()).some((w) => fn.includes(' ' + w.replace(/s$/, ''))));
      product = hit ? hit.id : null;
    }
    lifestyle.push({ id: '', url: hiRes(u), kind, hero: null, order: lifestyle.length, product, vtag: '', vkeys: null });
  }
  lifestyle.sort((a, b) => (b.hero ?? -1) - (a.hero ?? -1) || a.order - b.order);
  lifestyle.splice(12);
  lifestyle.forEach((x, i) => { x.id = `LIFE-${String(i + 1).padStart(2, '0')}`; delete x.order; });
  // Founder identity (the owner t340u): the founder photo and name in every founder-note variant come from the PROSPECT
  // record the owner enters for the gift (the uploaded, compressed prospect photo + the prospect's first/last name). The scraped
  // About / founder page only feeds the story copy. No prospect photo -> logo circle (never a scraped or product photo).
  const prospectName = [p.first_name, p.last_name].map((x) => clean(x || '')).filter(Boolean).join(' ').trim();
  const founder = {
    id: p.prospect_photo ? 'PROSPECT' : '', url: p.prospect_photo || '',
    name: prospectName, title: prospectName ? 'Founder' : '',
    story: clean((t.founder && t.founder.story) || t.about_text || '').slice(0, 1200),
    source: p.prospect_photo ? 'prospect photo' : 'logo circle',
  };
  const stats = t.review_stats || {};
  const rating = Number(stats.average ?? stats.rating), count = Number(stats.count ?? stats.total);
  const catOut = {
    brand, url: t.url || '', products, reviews, lifestyle, founder,
    review_stats: rating > 0 && count > 0 ? { rating, count } : null,
    bad_images: badImages,
    hygiene: { dropped: hyg.drop, fixed: hyg.fixed, median: hyg.median },
    trust: trustFacts(t),
    faqs: faqList(t),
    policies: policyLines(t),
    facts: productFacts(products),
    info: t.info_pages && !t.info_pages.error ? t.info_pages : null,
  };
  // v262 (the owner t629u): no site FAQs -> a brand FAQ set (the customer's likely questions / objections), never an empty FAQ section
  if (!catOut.faqs.length) { catOut.faqs = brandFaqs(catOut, t); catOut.faqs_generated = true; }
  // t57 v242: front-of-pack ranking, back-of-pack removal, merch / out-of-season flags
  try { applyPhotoRules(catOut, { month: monthOf(p.calendar_month) }); } catch (e) { catOut.photo_rules_error = String(e && e.message || e).slice(0, 120); }
  return catOut;
}

// v262: real policy text (shipping / returns / guarantee), first sentences only
const firstSentence = (s, max = 200) => { const x = clean(String(s || '').replace(/<[^>]+>/g, ' ')); const m = x.match(/^[\s\S]{20,}?[.!?](?=\s|$)/); return (m ? m[0] : x).trim().slice(0, max); };
export function policyLines(t = {}) {
  const P = t.policies; const arr = Array.isArray(P) ? P : Object.entries(P || {}).map(([k, v]) => (typeof v === 'string' ? { title: k, text: v } : { title: k + ' ' + ((v && v.title) || ''), text: (v && (v.text || v.body || v.summary)) || '' }));
  const out = {};
  for (const x of arr) { const title = typeof x === 'string' ? x : String(x.title || ''); const text = typeof x === 'string' ? x : String(x.text || '');
    for (const [k, re] of [['shipping', /ship|deliver/i], ['returns', /return|refund|exchange/i], ['guarantee', /guarantee|warrant/i]]) if (!out[k] && re.test(title + ' ' + text.slice(0, 80))) { const f = firstSentence(text); if (f.length >= 20) out[k] = f; } }
  return out;
}
// v262 (the owner t629u "make up your own FAQs, it's a mock-up"): when the site has no FAQs, the questions and objections this brand's customers
// would most likely ask. Answers use real policy / info-page text when present; otherwise they stay general (no invented numbers or
// guarantees). DeepSeek writes brand-specific turns in its normal copy call; this set is the code floor, so an FAQ is never empty.
export function brandFaqs(cat, t = {}) {
  const brand = (cat && cat.brand) || t.name || 'us';
  const pol = (cat && cat.policies) || policyLines(t);
  const info = (cat && cat.info) || {};
  const infoText = (re) => { for (const [k, v] of Object.entries(info || {})) { if (!re.test(k)) continue; const s = typeof v === 'string' ? v : (v && (v.text || v.summary || v.body || v.content)) || ''; const f = firstSentence(s); if (f.length >= 20) return f; } return ''; };
  const rs = cat && cat.review_stats;
  const fact = ((cat && cat.facts) || [])[0];
  return [
    { q: 'What makes ' + brand + ' different?', a: fact ? String(fact.text).replace(/^[^:]+:\s*/, '').slice(0, 200) : 'Everything we make is designed with care, and every product page shows exactly what you get.' },
    { q: 'Is it worth the price?', a: rs && rs.rating >= 4 && rs.count >= 10 ? 'Our customers rate us ' + (+rs.rating).toFixed(1) + ' out of 5 across ' + rs.count + " reviews, so you're in good company." : 'Our customers keep coming back, and their reviews on our site say it better than we can.' },
    { q: 'How do I use it?', a: infoText(/use|how|direction|guide/i) || 'Each product page has simple directions, and our team is happy to help with any questions.' },
    { q: "What's in it?", a: infoText(/ingredient|material|made|nutrition|spec/i) || "Every product page lists exactly what goes into it, so you always know what you're getting." },
    { q: 'How long does shipping take?', a: pol.shipping || "Orders ship quickly, and you'll get tracking as soon as yours is on its way." },
    { q: "What if it's not right for me?", a: pol.returns || pol.guarantee || "Just reach out to our team and we'll help make it right." },
  ].map((f) => ({ ...f, generated: true }));
}
// Real site FAQs (scraped), for the W7 SMS thread. Empty when the scrape found none.
function faqList(t = {}) {
  const seen = new Set(); const out = [];
  for (const f of (Array.isArray(t.faqs) ? t.faqs : [])) {
    const q = clean(String(f?.q || '')); const a = clean(String(f?.a || '').replace(/<[^>]+>/g, ' '));
    const k = q.toLowerCase(); if (q.length < 8 || a.length < 20 || seen.has(k)) continue;
    seen.add(k); out.push({ q: /\?$/.test(q) ? q : q + '?', a: a.slice(0, 220) });
  }
  return out.slice(0, 12);
}
// Grounded brand/product facts (sentences from real product descriptions) for W3 differentiators, W4 steps, W5 education, W7.
function productFacts(products = []) {
  const out = []; const seen = new Set();
  for (const p of products.slice(0, 10)) {
    const sents = String(p.description || '').match(/[^.!?]+[.!?]+/g) || [];
    for (const x of sents.map((y) => y.trim()).filter((y) => y.split(/\s+/).length >= 5).slice(0, 3)) {
      const k = x.toLowerCase().slice(0, 50); if (seen.has(k)) continue; seen.add(k);
      out.push({ product: p.id, text: `${p.name}: ${x}`.slice(0, 220) });
    }
  }
  return out.slice(0, 24);
}

// Real trust facts from the scraped text (never invented): lifetime warranty, N-day returns, free shipping.
export function trustFacts(t = {}) {
  const corpus = [t.about_text, t.description, JSON.stringify(t.policies || {}), ...(t.products || []).slice(0, 40).map((x) => x && x.description)].filter(Boolean).join(' ');
  const out = [];
  if (/lifetime warranty|built for life warranty/i.test(corpus)) out.push('Lifetime warranty');
  const d = corpus.match(/(\d{2,3})[- ]day (?:risk[- ]free |return|money[- ]back)/i);
  if (d) out.push(`${d[1]}-day returns`);
  const fs = corpus.match(/free (?:standard |us |u\.s\. )?shipping (?:on |for )?(?:all )?(?:orders? )?(?:over|above|of|\$)\s*\$?(\d{2,3})/i); // v262: the real threshold from the policies
  if (fs) out.push('Free shipping over $' + fs[1]); else if (/free shipping/i.test(corpus)) out.push('Free shipping');
  const g = corpus.match(/(\d{2,3})[- ]day (?:money[- ]back )?guarantee/i);
  if (g && !out.some((x) => x.startsWith(g[1]))) out.push(`${g[1]}-day guarantee`);
  else if (/money[- ]back guarantee|satisfaction guarantee/i.test(corpus) && !out.some((x) => /returns/.test(x))) out.push('Money-back guarantee');
  return out.slice(0, 3);
}

export function resolveImage(cat, id) {
  if (!id) return null;
  const s = String(id).toUpperCase();
  if (s === 'FOUNDER') return cat.founder ? cat.founder.url : null;
  const life = cat.lifestyle.find((x) => x.id === s); if (life) return life.url;
  const m = s.match(/^(PRD-\d+)(?:-PH(\d+))?$/);
  if (m) {
    const pr = cat.products.find((x) => x.id === m[1]);
    if (!pr) return null;
    if (m[2]) { const ph = pr.photos.find((x) => x.id === `${m[1]}-PH${m[2]}`); return ph ? ph.url : null; }
    const pack = pr.photos.find((x) => x.kind !== 'lifestyle') || pr.photos[0];
    return pack ? pack.url : null;
  }
  return null;
}
export function productById(cat, id) { return cat.products.find((x) => x.id === String(id || '').toUpperCase()) || null; }
export function reviewById(cat, id) { return cat.reviews.find((x) => x.id === String(id || '').toUpperCase()) || null; }

export function catalogueForPrompt(cat) {
  const lines = [];
  lines.push('PRODUCTS (id | name | variant | price | photos id:kind):');
  for (const p of cat.products) lines.push(`${p.id} | ${p.name}${isBundleProduct(p, cat) ? ' [BUNDLE / GIFT SET: only in an email about gifting or this set]' : ''} | ${p.sub} | ${p.price ? '$' + p.price : ''} | ${p.photos.slice(0, 6).map((x) => x.id + ':' + x.kind).join(', ')} | ${p.description.slice(0, 140)}`);
  const fn = (u) => String(u || '').split('?')[0].split('/').pop().replace(/_[0-9a-f]{8}-[0-9a-f-]{27}(?=\.)/, '');
  lines.push('LIFESTYLE / SCENE PHOTOS, best hero first (id:kind:filename[:hero score]): ' + (cat.lifestyle.map((x) => x.id + ':' + x.kind + ':' + fn(x.url) + (x.hero != null ? ':' + (+x.hero).toFixed(1) : '')).join(', ') || 'none'));
  lines.push('FOUNDER PHOTO: ' + (cat.founder && cat.founder.url ? `FOUNDER${cat.founder.name ? ' (' + cat.founder.name + ')' : ''}` : 'none (founder-note sections show the logo circle)'));
  lines.push('REVIEWS (id | rating | product | quote):');
  for (const r of cat.reviews.slice(0, 40)) lines.push(`${r.id} | ${r.rating} | ${r.product} | "${r.quote.slice(0, 200)}"`);
  if (cat.review_stats) lines.push(`REVIEW STATS: ${cat.review_stats.rating} average, ${cat.review_stats.count} reviews`);
  if (cat.trust.length) lines.push('TRUST FACTS (from the site): ' + cat.trust.join(' · '));
  const pl = cat.policies || {}; if (Object.keys(pl).length) lines.push('POLICIES (real, from the site): ' + Object.entries(pl).map(([k, v]) => k + ': ' + v).join(' | '));
  if (cat.faqs_generated) lines.push('SITE FAQS: none on the site. For any FAQ / SMS Q&A section, write the 4-6 questions and objections THIS brand\'s ideal customer would most likely ask (price / value, taste / fit / how to use, shipping, ingredients / materials, returns). Answer from the POLICIES and GROUNDED FACTS when they cover it; otherwise keep the answer general: never invent numbers, timeframes, prices or guarantees.');
  else if (cat.faqs && cat.faqs.length) lines.push('SITE FAQS (real, verbatim):\n' + cat.faqs.map((f, i) => `FAQ-${String(i + 1).padStart(2, '0')} Q: ${f.q} A: ${f.a}`).join('\n'));
  if (cat.facts && cat.facts.length) lines.push('GROUNDED FACTS (real sentences from product descriptions):\n' + cat.facts.map((f, i) => `FACT-${String(i + 1).padStart(2, '0')} ${f.text}`).join('\n'));
  // t439u: footer info pages (ingredients for W4 How It's Made, how-to-use for W5 Product Education)
  lines.push(...infoPromptLines(cat.info));
  return lines.join('\n');
}
