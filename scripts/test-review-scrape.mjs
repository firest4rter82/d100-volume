// Review scrape: provider detection, public-endpoint parsers, pagination/caps/fallback (mocked fetch), ranking, decision row. No network.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = await import(root + '/src/review-providers.js');
let passed = 0; const failures = [];
let chain = Promise.resolve();
const t = (name, fn) => { chain = chain.then(async () => { try { await fn(); passed++; } catch (e) { failures.push({ name, error: String(e.message).slice(0, 300) }); } }); };
const Q = (n) => `Review number ${n}: this serum really transformed my skin after two weeks of daily use, love it.`;

t('detect: Judge.me + shop domain', () => { const d = P.detectProviders([`<script>var Shopify={};Shopify.shop="curie-bod.myshopify.com";</script><script src="https://cdn.judge.me/widget.js"></script><div class="jdgm-widget"></div>`]); assert.ok(d.judgeme); assert.equal(d.judgeme.shop, 'curie-bod.myshopify.com'); });
t('detect: Yotpo app key', () => { const d = P.detectProviders([`<script src="https://staticw2.yotpo.com/AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcd/widget.js"></script>`]); assert.equal(d.yotpo.appKey, 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcd'); });
t('detect: Okendo, Loox, Junip, Stamped, Reviews.io, SPR', () => {
  const d = P.detectProviders([`https://api.okendo.io/v1/stores/12345678-1234-1234-1234-123456789012/reviews`, `<script src="https://loox.io/widget/ABCdef123/loox.js"></script>`, `<script src="https://cdn.juniphq.com/x.js"></script>`, `<div id="stamped-main-widget"></div> pubkey-abcdefghijklmnop1234 storeUrl: "curie.com"`, `<script src="https://widget.reviews.co.uk/x.js">store: "curie-store"`, `spr-reviews`]);
  for (const k of ['okendo', 'loox', 'junip', 'stamped', 'reviewsio', 'spr']) assert.ok(d[k], k);
  assert.equal(d.loox.clientId, 'ABCdef123'); assert.equal(d.stamped.key, 'pubkey-abcdefghijklmnop1234');
});
t('detect: nothing on a plain page', () => assert.deepEqual(P.providerNames(P.detectProviders(['<html><body>hello</body></html>'])), []));
t('parse Judge.me html widget', () => {
  const html = `<div class="jdgm-rev jdgm-divider-top" data-review-id="1" data-product-title="Mist Set"><span class="jdgm-rev__rating" data-score="5"></span><b class="jdgm-rev__author">Ana P.</b><div class="jdgm-rev__body"><p>${Q(1)}</p></div><a href="https://judgeme.imgix.net/a/b.jpg" class="jdgm-rev__pic-link"></a></div><div class="jdgm-rev" data-review-id="2"><span data-score="2"></span><b class="jdgm-rev__author">Bo</b><div class="jdgm-rev__body">${Q(2)}</div></div>`;
  const r = P.parseJudgeMe(JSON.stringify({ html }));
  assert.equal(r.length, 2); assert.equal(r[0].rating, 5); assert.equal(r[0].name, 'Ana P.'); assert.ok(r[0].photo_src.endsWith('b.jpg')); assert.equal(r[0].product, 'Mist Set'); assert.equal(r[1].rating, 2);
});
t('parse Judge.me json widget', () => { const r = P.parseJudgeMe(JSON.stringify({ reviews: [{ body: Q(3), rating: 5, reviewer: { name: 'Cy' }, pictures: [{ urls: { huge: '//cdn.x/p.jpg' } }] }] })); assert.equal(r[0].name, 'Cy'); assert.equal(r[0].photo_src, 'https://cdn.x/p.jpg'); });
t('parse Yotpo', () => { const j = { response: { pagination: { total: 3 }, reviews: [{ content: Q(4), score: 5, user: { display_name: 'Di' }, images_data: [{ original_url: 'https://yotpo.cdn/i.jpg' }] }, { content: 'short', score: 5 }] } }; const { reviews, total } = P.parseYotpo(j); assert.equal(total, 3); assert.equal(reviews.length, 2); assert.equal(reviews[0].photo_src, 'https://yotpo.cdn/i.jpg'); });
t('parse Stamped json + html', () => {
  assert.equal(P.parseStamped(JSON.stringify({ data: [{ reviewMessage: Q(5), reviewRating: 5, author: 'Ed' }] }))[0].name, 'Ed');
  const html = `<div class="stamped-review" data-rating="5"><strong class="author">Flo</strong><div class="stamped-review-content-body">${Q(6)}</div></div>`;
  const r = P.parseStamped(html); assert.equal(r.length, 1); assert.equal(r[0].rating, 5);
});
t('parse Reviews.io + generic walker', () => { assert.equal(P.parseReviewsIo({ reviews: { data: [{ comments: Q(7), rating: 5, reviewer: { first_name: 'Gus', last_name: 'T' } }] } })[0].name, 'Gus T'); assert.equal(P.genericReviews({ a: { b: [{ body: Q(8), rating: 4 }] } }).length, 1); });
t('rank: 4-5 stars only, real text, photos first, one copy of each quote', () => {
  const list = [{ quote: Q(1), rating: 5 }, { quote: Q(2), rating: 5, photo_src: 'https://x/a.jpg' }, { quote: '“' + Q(1) + '”', rating: 5 }, { quote: Q(3), rating: 2 }, { quote: 'too short', rating: 5 }, { quote: Q(4), rating: 4 }];
  const r = P.rankReviews(list); assert.deepEqual(r.map((x) => x.quote.slice(0, 15)), ['Review number 2', 'Review number 1', 'Review number 4']);
  assert.equal(P.rankReviews(Array.from({ length: 200 }, (_, i) => ({ quote: Q(i + 1000), rating: 5 }))).length, 60);
});
const jmHtml = (a, n) => JSON.stringify({ html: Array.from({ length: n }, (_, i) => `<div class="jdgm-rev" data-review-id="${a + i}"><span data-score="5"></span><b class="jdgm-rev__author">N${a + i}</b><div class="jdgm-rev__body">${Q(a * 100 + i)}</div></div>`).join('') });
const resp = (body, status = 200) => ({ ok: status < 400, status, text: async () => body, json: async () => JSON.parse(body) });
t('runner: Judge.me paginates per product, in parallel, capped', async () => {
  const calls = [];
  const fetchFn = async (u) => { calls.push(u); const m = u.match(/product_id=(\d+).*|page=(\d+)/); const page = Number(u.match(/page=(\d+)/)[1]); const pid = Number(u.match(/product_id=(\d+)/)[1]); return resp(jmHtml(pid * 10 + page, page < 3 ? 30 : 5)); };
  const products = Array.from({ length: 10 }, (_, i) => ({ id: i + 1, handle: 'p' + i, title: 'P' + i }));
  const r = await P.collectProviderReviews({ htmls: [`Shopify.shop="a.myshopify.com" jdgm`], products, fetchFn });
  assert.equal(r.log[0].provider, 'judgeme'); assert.ok(r.reviews.length > 0 && r.reviews.length <= 90); assert.ok(calls.length <= 45); assert.ok(calls.every((u) => u.includes('shop_domain=a.myshopify.com')));
  assert.ok(new Set(calls.map((u) => u.match(/product_id=(\d+)/)[1])).size <= 8, 'at most 8 products');
});
t('runner: Yotpo uses the site-level feed too and stops at total', async () => {
  const calls = [];
  const fetchFn = async (u) => { calls.push(u); return resp(JSON.stringify({ response: { pagination: { total: 2 }, reviews: [{ content: Q(calls.length), score: 5 }, { content: Q(calls.length + 50), score: 5 }] } })); };
  const r = await P.collectProviderReviews({ htmls: ['staticw2.yotpo.com/AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcd/widget.js'], products: [{ id: 5, title: 'x' }], fetchFn });
  assert.ok(calls.some((u) => u.includes('yotpo_site_reviews'))); assert.ok(r.reviews.length >= 2); assert.ok(calls.length <= 3);
});
t('runner: failure is logged, never thrown (fallback to the old method)', async () => {
  const r = await P.collectProviderReviews({ htmls: ['jdgm Shopify.shop="a.myshopify.com"'], products: [{ id: 1, title: 'x' }], fetchFn: async () => resp('nope', 503) });
  assert.equal(r.reviews.length, 0); assert.equal(r.log[0].found, 0);
  const r2 = await P.collectProviderReviews({ htmls: ['jdgm Shopify.shop="a.myshopify.com"'], products: [{ id: 1 }], fetchFn: async () => { throw new Error('boom'); } });
  assert.equal(r2.reviews.length, 0);
});
t('runner: Junip / SPR logged as rendered-only, Okendo left to its own reader, skip honoured', async () => {
  let n = 0; const fetchFn = async () => { n++; return resp('{}'); };
  const r = await P.collectProviderReviews({ htmls: ['juniphq.com spr-reviews api.okendo.io/v1/stores/12345678-1234-1234-1234-123456789012/x'], products: [], fetchFn });
  assert.equal(n, 0); assert.deepEqual(r.log.map((l) => l.provider).sort(), ['junip', 'okendo', 'spr']);
  const r2 = await P.collectProviderReviews({ htmls: ['juniphq.com'], products: [], skip: ['junip'], fetchFn }); assert.equal(r2.log.length, 0);
});
t('runner: request cap and time budget stop the fetching', async () => {
  let n = 0; const fetchFn = async () => { n++; return resp(jmHtml(n, 30)); };
  await P.collectProviderReviews({ htmls: ['jdgm Shopify.shop="a.myshopify.com"'], products: Array.from({ length: 8 }, (_, i) => ({ id: i + 1 })), fetchFn }); assert.ok(n <= P.PROVIDER_CAP.maxRequests);
  let m = 0; const r = await P.collectProviderReviews({ htmls: ['jdgm Shopify.shop="a.myshopify.com"'], products: [{ id: 1 }], deadlineMs: -1, fetchFn: async () => { m++; return resp(jmHtml(1, 5)); } }); assert.equal(m, 0); assert.equal(r.reviews.length, 0);
});
t('photos: attach keeps ours, skips tiny/blocked, honours the cap', async () => {
  const deps = { fetchImage: async () => ({ buf: new Uint8Array(5000), ct: 'image/jpeg' }), putImage: async () => '/img/abc', imageDimensions: () => ({ w: 800, h: 800 }), reviewPhotoAllowed: ({ w }) => w >= 200, fullResImageUrl: (u) => u };
  const list = [{ quote: 'a', photo_src: 'https://x/1.jpg' }, { quote: 'b', photo_src: 'https://x/2.jpg' }, { quote: 'c' }];
  const n = await P.attachReviewPhotos({}, list, 1, deps); assert.equal(n, 1); assert.equal(list[0].photo, '/img/abc'); assert.ok(!list[1].photo); assert.ok(list.every((r) => !('photo_src' in r)));
});
t('decision row: per-source counts, providers, pages', () => {
  const d = P.reviewDecision({ reviews: Array.from({ length: 20 }, () => ({})), review_scrape: { total_found: 30, kept: 20, kept_photos: 6, pdps_opened: 8, sources: { judgeme: 18, rendered: 12 }, providers: [{ provider: 'judgeme', found: 18 }, { provider: 'junip', found: 0, note: 'rendered only' }], expand: [{ url: '/', found: 3, clicks: 2 }, { url: '/pages/reviews', error: 'http 404' }] } });
  assert.equal(d.rule, 'R8-reviews'); assert.equal(d.status, 'pass'); assert.match(d.detail, /judgeme 18/); assert.match(d.detail, /1 failed/); assert.match(d.detail, /8 product pages/);
  assert.equal(P.reviewDecision({ reviews: [{}, {}], review_scrape: { total_found: 2, providers: [], expand: [] } }).status, 'fallback');
});
t('wiring: expandReviews is parallel + returns page sources; scrape merges providers; applyScrape logs the row', () => {
  const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
  assert.match(rd('src/review-expand.js'), /browser\.newPage\(\)/); assert.match(rd('src/review-expand.js'), /htmls/);
  const sc = rd('src/scrape.js'); assert.match(sc, /collectProviderReviews/); assert.match(sc, /PROVIDER_CAP\.products/); assert.match(sc, /nextUrl/);
  assert.match(rd('src/pipeline.js'), /reviewDecision\(theme\)/);
});

await chain;
console.log(`Review scrape tests: ${passed} passed, ${failures.length} failed`);
if (failures.length) { console.log(JSON.stringify(failures, null, 2)); process.exit(1); }
