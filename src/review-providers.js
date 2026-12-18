import { cleanReviewQuote } from './review-filter.js';
// Review providers: detect which review app a storefront uses (Okendo, Judge.me, Yotpo, Stamped, Loox, Junip, Shopify Product Reviews,
// Reviews.io) from the page HTML/scripts, and read reviews from the SAME public widget endpoints the storefront itself calls (no login,
// no private keys: only the public ids the page prints). Paginated and bounded. Every provider is best-effort: a failure is logged and the
// caller falls back to the on-page / rendered methods. Pure parsers are exported for tests.
import { UA, normalizeQuote, quoteKey } from './util.js';

export const PROVIDER_CAP = { perProvider: 90, total: 60, products: 8, budgetMs: 22000, fetchMs: 7000, concurrency: 4, maxRequests: 45, pages: 3 };

const plain = (s) => String(s || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;|&lsquo;/g, "'").replace(/&quot;|&ldquo;|&rdquo;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : null; };
const httpsUrl = (u) => { u = String(u || '').trim(); if (!u) return ''; if (u.startsWith('//')) return 'https:' + u; return /^https?:/i.test(u) ? u.replace(/^http:/, 'https:') : ''; };
const NOT_PHOTO = /avatar|gravatar|icon|logo|badge|sprite|placeholder|star|emoji|\.svg(\?|$)/i;

// ---------- detection (only the public identifiers the storefront prints) ----------
export function detectProviders(htmls) {
  const blob = (htmls || []).filter(Boolean).join('\n');
  const found = {};
  const shop = (blob.match(/Shopify\.shop\s*=\s*["']([a-z0-9][a-z0-9-]*\.myshopify\.com)["']/i) || blob.match(/["']shop["']\s*:\s*["']([a-z0-9][a-z0-9-]*\.myshopify\.com)["']/i) || blob.match(/shop_domain["']?\s*[:=]\s*["']([a-z0-9.-]+\.[a-z]{2,})["']/i) || [])[1] || '';
  const ok = blob.match(/okendo\.io\/v1\/stores\/([0-9a-f-]{36})/i) || blob.match(/subscriberId=([0-9a-f-]{36})/i) || blob.match(/okendoReviews?\s*[:=]\s*\{[^}]{0,200}subscriberId["']?\s*:\s*["']([0-9a-f-]{36})/i) || blob.match(/oke[-_]?(?:widget|reviews?)[^>]{0,300}data-oke-reviews-product-id/i) && blob.match(/subscriberId["']?\s*[:=]\s*["']([0-9a-f-]{36})/i);
  if (ok) found.okendo = { sid: ok[1] };
  if (/judge\.me|jdgm/i.test(blob)) found.judgeme = { shop: shop || (blob.match(/jdgm[\s\S]{0,400}?shop_domain["']?\s*[:=]\s*["']([^"']+)["']/i) || [])[1] || '' };
  const yk = blob.match(/staticw2\.yotpo\.com\/([A-Za-z0-9]{30,50})\//i) || blob.match(/yotpo\.com\/v[13]\/(?:widget|storefront\/store)\/([A-Za-z0-9]{30,50})/i) || blob.match(/yotpo[^"']{0,60}app[-_ ]?key["']?\s*[:=]\s*["']([A-Za-z0-9]{30,50})["']/i) || blob.match(/data-appkey=["']([A-Za-z0-9]{30,50})["']/i);
  if (yk) found.yotpo = { appKey: yk[1] };
  if (/stamped\.io|StampedFE|stamped-main-widget/i.test(blob)) {
    const key = (blob.match(/(pubkey-[A-Za-z0-9]{16,})/) || [])[1] || '';
    const store = (blob.match(/storeUrl["']?\s*[:=]\s*["']([^"']+)["']/i) || [])[1] || shop || '';
    found.stamped = { key, store: store.replace(/^https?:\/\//, '').replace(/\/.*$/, '') };
  }
  const lx = blob.match(/loox\.io\/widget\/([A-Za-z0-9_-]{6,})/i);
  if (lx) found.loox = { clientId: lx[1] };
  if (/juniphq\.com|junip\.co|junip-product-review/i.test(blob)) found.junip = {};
  if (/productreviews\.shopifycdn|shopify-product-reviews|spr-reviews|spr-review\b/i.test(blob)) found.spr = { shop };
  if (/reviews\.co\.uk|reviews\.io|widget\.reviews\.(?:co\.uk|io)/i.test(blob)) {
    const store = (blob.match(/(?:reviews\.co\.uk|reviews\.io)[^"'\n]{0,200}?[?&]store=([a-z0-9._-]+)/i) || blob.match(/\bstore\s*:\s*["']([a-z0-9._-]{3,60})["'][\s\S]{0,200}?(?:reviews|widget)/i) || [])[1] || '';
    found.reviewsio = { store };
  }
  found._shop = shop;
  return found;
}
export const providerNames = (det) => Object.keys(det || {}).filter((k) => !k.startsWith('_'));

// ---------- parsers (pure) ----------
// a tolerant walker for JSON from providers we cannot verify: any array of objects that has a text field and a rating-ish field
const TEXT_KEYS = ['body', 'content', 'comments', 'comment', 'review', 'reviewMessage', 'text', 'message', 'reviewText', 'description'];
const RATE_KEYS = ['rating', 'score', 'stars', 'reviewRating', 'overall', 'rate'];
const NAME_KEYS = ['name', 'author', 'reviewer', 'displayName', 'display_name', 'customerName', 'userName', 'reviewerName'];
function pickKey(o, keys) { for (const k of keys) { const v = o?.[k]; if (v == null) continue; if (typeof v === 'string' || typeof v === 'number') return v; if (typeof v === 'object') { const s = v.name || v.displayName || v.display_name || v.overall || v.value; if (s != null) return s; } } return null; }
export function genericReviews(json, depth = 0) {
  const out = [];
  if (!json || depth > 5) return out;
  if (Array.isArray(json)) {
    const objs = json.filter((x) => x && typeof x === 'object' && !Array.isArray(x));
    const looks = objs.filter((o) => String(pickKey(o, TEXT_KEYS) || '').length >= 20 && pickKey(o, RATE_KEYS) != null);
    if (looks.length >= Math.max(1, objs.length / 2)) {
      for (const o of looks) out.push({ quote: plain(pickKey(o, TEXT_KEYS)), name: plain(pickKey(o, NAME_KEYS) || ''), rating: num(pickKey(o, RATE_KEYS)), photo_src: photoOf(o), product: plain(o.product_title || o.productName || o.product?.name || o.product?.title || '') || null });
      return out;
    }
    for (const x of json) out.push(...genericReviews(x, depth + 1));
    return out;
  }
  if (typeof json === 'object') for (const v of Object.values(json)) if (v && typeof v === 'object') out.push(...genericReviews(v, depth + 1));
  return out;
}
function photoOf(o) {
  const cand = [];
  for (const k of ['images_data', 'pictures', 'images', 'photos', 'media', 'review_images', 'reviewMedia', 'reviewPhotos']) if (Array.isArray(o?.[k])) cand.push(...o[k]);
  for (const c of cand) {
    const u = typeof c === 'string' ? c : (c?.original_url || c?.urls?.huge || c?.urls?.original || c?.urls?.compact || c?.url || c?.src || c?.image_url || c?.imageUrls?.largeUrl || c?.thumb_url || '');
    const h = httpsUrl(u); if (h && !NOT_PHOTO.test(h) && !c?.hidden) return h;
  }
  return '';
}

// Judge.me: the widget answers { html } (older) or { reviews: [...] } (newer); both come from api.judge.me/reviews/reviews_for_widget
export function parseJudgeMe(text) {
  let j = null; try { j = JSON.parse(text); } catch (e) { }
  if (j && Array.isArray(j.reviews) && j.reviews.length) {
    return j.reviews.map((r) => ({ quote: plain(r.body || r.content || r.text || ''), name: plain(r.reviewer?.name || r.reviewer_name || r.author || ''), rating: num(r.rating ?? r.score), photo_src: photoOf(r) || httpsUrl((r.pictures || [])[0]?.urls?.huge), product: plain(r.product_title || '') || null })).filter((r) => r.quote);
  }
  const html = j && typeof j.html === 'string' ? j.html : j && typeof j.widget === 'string' ? j.widget : typeof text === 'string' && /jdgm-rev/.test(text) ? text : '';
  if (!html) return [];
  const starts = [...html.matchAll(/<div\b[^>]*class=['"](?:[^'"]*\s)?jdgm-rev(?:\s[^'"]*)?['"][^>]*>/gi)];
  return starts.map((m, i) => {
    const b = html.slice(m.index, starts[i + 1]?.index ?? html.length);
    const cls = (c) => { const x = b.match(new RegExp(`class=['"][^'"]*\\b${c}\\b[^'"]*['"][^>]*>([\\s\\S]*?)</(?:div|span|b|h\\d|p|a)>`, 'i')); return x ? plain(x[1]) : ''; };
    const body = (b.match(/jdgm-rev__body[^>]*>([\s\S]*?)<\/div>/i) || [])[1];
    const pic = [...b.matchAll(/(?:href|data-mfp-src|data-src)=['"](https?:\/\/[^'"]+\.(?:jpe?g|png|webp)[^'"]*)['"]/gi)].map((x) => x[1]).find((u) => !NOT_PHOTO.test(u)) || '';
    return { quote: plain(body || cls('jdgm-rev__body')), name: cls('jdgm-rev__author'), rating: num((b.match(/data-score=['"](\d)/) || [])[1]), photo_src: httpsUrl(pic), product: plain((m[0].match(/data-product-title=['"]([^'"]+)/) || [])[1] || '') || null };
  }).filter((r) => r.quote);
}
export function parseYotpo(j) {
  const reviews = j?.response?.reviews || j?.reviews || [];
  const total = num(j?.response?.pagination?.total ?? j?.pagination?.total);
  return { total, reviews: reviews.map((r) => ({ quote: plain(r.content || r.title || ''), name: plain(r.user?.display_name || r.name || r.reviewer?.name || ''), rating: num(r.score ?? r.rating), photo_src: photoOf(r), product: plain(r.product?.name || r.product_title || '') || null })).filter((r) => r.quote) };
}
export function parseStamped(text) {
  let j = null; try { j = JSON.parse(text); } catch (e) { }
  if (j) {
    const viaJson = genericReviews(j.data ?? j.reviews ?? j.results ?? j);
    if (viaJson.length) return viaJson;
    const html = [j.widget, j.html, typeof j.data === 'string' ? j.data : ''].find((x) => typeof x === 'string' && /stamped-review/.test(x));
    if (html) text = html;
  }
  if (typeof text !== 'string' || !/stamped-review/.test(text)) return [];
  const starts = [...text.matchAll(/<div\b[^>]*class=["'][^"']*\bstamped-review(?![-\w])[^"']*["'][^>]*>/gi)];
  return starts.map((m, i) => {
    const b = text.slice(m.index, starts[i + 1]?.index ?? text.length);
    const body = (b.match(/stamped-review-content-body[^>]*>([\s\S]*?)<\/p>/i) || b.match(/class=["']stamped-review-content-body["'][^>]*>([\s\S]*?)<\/div>/i) || [])[1];
    const name = (b.match(/class=["'][^"']*author[^"']*["'][^>]*>([\s\S]*?)<\/(?:strong|span|div)>/i) || [])[1];
    const pic = [...b.matchAll(/(?:href|src|data-src)=["'](https?:\/\/[^"']+\.(?:jpe?g|png|webp)[^"']*)["']/gi)].map((x) => x[1]).find((u) => !NOT_PHOTO.test(u)) || '';
    return { quote: plain(body || ''), name: plain(name || ''), rating: num((b.match(/data-rating=["']([\d.]+)/) || [])[1]), photo_src: httpsUrl(pic), product: null };
  }).filter((r) => r.quote);
}
export function parseLoox(text) {
  let j = null; try { j = JSON.parse(text); } catch (e) { }
  if (j) { const g = genericReviews(j); if (g.length) return g; }
  const html = typeof text === 'string' ? text : '';
  const blocks = html.split(/<div[^>]*class=["'][^"']*\bgrid-item(?:-wrap)?\b[^"']*["'][^>]*>/i).slice(1);
  return blocks.map((b) => {
    const body = (b.match(/class=["'][^"']*\bmain-text\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i) || [])[1];
    const name = (b.match(/class=["'][^"']*\btitle\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i) || [])[1];
    const stars = (b.match(/aria-label=["'](\d)\s*(?:out of 5|stars?)/i) || [])[1];
    const img = [...b.matchAll(/(?:data-src|src)=["'](https?:\/\/[^"']+)["']/gi)].map((x) => x[1]).find((u) => !NOT_PHOTO.test(u) && /(?:loox|cloudfront|cdn|imgix)/i.test(u)) || '';
    return { quote: plain(body || ''), name: plain(name || ''), rating: num(stars) ?? 5, photo_src: httpsUrl(img), product: null };
  }).filter((r) => r.quote.length >= 20);
}
export function parseReviewsIo(j) {
  const data = j?.reviews?.data || j?.reviews || j?.data || [];
  return (Array.isArray(data) ? data : []).map((r) => ({ quote: plain(r.comments || r.review || r.body || ''), name: plain(r.reviewer?.first_name ? `${r.reviewer.first_name} ${r.reviewer.last_name || ''}` : (r.author?.name || r.name || '')), rating: num(r.rating ?? r.ratings?.overall ?? r.stars), photo_src: photoOf(r), product: plain(r.product?.name || '') || null })).filter((r) => r.quote);
}

// ---------- ranking: real text, 4-5 stars, photos first, one copy of each quote ----------
export function rankReviews(list, cap = PROVIDER_CAP.total) {
  const seen = new Set(); const out = [];
  for (const r of list || []) {
    const quote = cleanReviewQuote(normalizeQuote(r?.quote)); if (quote.length < 40) continue; // t438u: no merchant replies / widget metadata
    const rating = r.rating == null ? null : Number(r.rating);
    if (rating != null && rating < 4) continue;
    const k = quoteKey(quote, 60); if (seen.has(k)) continue; seen.add(k);
    const photo = r.photo || r.photo_src ? 1 : 0;
    out.push({ ...r, quote: quote.slice(0, 600), _s: photo * 3 + (rating >= 5 ? 1 : rating === 4 ? 0.5 : 0.2) + (quote.length >= 60 && quote.length <= 300 ? 1 : 0) + (r.product ? 0.2 : 0) });
  }
  return out.map((r, i) => ({ r, i })).sort((a, b) => b.r._s - a.r._s || a.i - b.i).slice(0, cap).map(({ r }) => { const { _s, ...rest } = r; return rest; });
}

// ---------- fetching ----------
async function getText(ctx, url, accept = 'application/json') {
  if (ctx.requests >= PROVIDER_CAP.maxRequests || Date.now() > ctx.deadline) throw new Error('budget');
  ctx.requests++;
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), PROVIDER_CAP.fetchMs);
  try {
    const r = await ctx.fetch(url, { headers: { 'user-agent': UA, accept, referer: ctx.siteUrl || undefined, origin: ctx.siteUrl ? new URL(ctx.siteUrl).origin : undefined }, signal: ac.signal });
    if (!r.ok) throw new Error('http ' + r.status);
    return await r.text();
  } finally { clearTimeout(t); }
}
async function getJson(ctx, url) { const t = await getText(ctx, url); try { return JSON.parse(t); } catch (e) { throw new Error('not json'); } }
async function pool(items, n, fn) { const q = [...items]; const out = []; await Promise.all(Array.from({ length: Math.min(n, q.length) }, async () => { while (q.length) { const it = q.shift(); try { out.push(await fn(it)); } catch (e) { out.push({ error: String(e && e.message || e).slice(0, 60) }); } } })); return out; }

const targetsOf = (products) => (products || []).filter((p) => p && p.id).slice(0, PROVIDER_CAP.products).map((p) => ({ id: String(p.id), handle: p.handle, title: p.title }));
const tag = (list, provider, product) => list.map((r) => ({ ...r, source: provider, product: r.product || product || null }));

// one runner per provider: returns { provider, reviews, requests, error? }
const RUNNERS = {
  async judgeme(ctx, det, targets) {
    const shop = det.shop || ctx.shop; if (!shop) throw new Error('no shop domain');
    const per = 30; const got = [];
    await pool(targets, PROVIDER_CAP.concurrency, async (p) => {
      for (let page = 1; page <= PROVIDER_CAP.pages; page++) {
        const u = `https://api.judge.me/reviews/reviews_for_widget?url=${encodeURIComponent(shop)}&shop_domain=${encodeURIComponent(shop)}&platform=shopify&page=${page}&per_page=${per}&product_id=${p.id}`;
        const rows = parseJudgeMe(await getText(ctx, u)); got.push(...tag(rows, 'judgeme', p.title));
        if (rows.length < per || got.length >= PROVIDER_CAP.perProvider * 2) break;
      }
    });
    return got;
  },
  async yotpo(ctx, det, targets) {
    const got = []; const ids = ['yotpo_site_reviews', ...targets.map((t) => t.id)];
    await pool(ids, PROVIDER_CAP.concurrency, async (id) => {
      const t = targets.find((x) => x.id === id);
      for (let page = 1; page <= 2; page++) {
        const { reviews, total } = parseYotpo(await getJson(ctx, `https://api-cdn.yotpo.com/v1/widget/${det.appKey}/products/${id}/reviews.json?per_page=100&page=${page}`));
        got.push(...tag(reviews, 'yotpo', t?.title));
        if (reviews.length < 100 || (total && page * 100 >= total)) break;
      }
    });
    return got;
  },
  async stamped(ctx, det, targets) {
    if (!det.key || !det.store) throw new Error('no public key');
    const got = [];
    await pool(targets, PROVIDER_CAP.concurrency, async (p) => {
      for (let page = 1; page <= PROVIDER_CAP.pages; page++) {
        const rows = parseStamped(await getText(ctx, `https://stamped.io/api/widget/reviews?productId=${p.id}&apiKey=${encodeURIComponent(det.key)}&storeUrl=${encodeURIComponent(det.store)}&page=${page}&take=20`));
        got.push(...tag(rows, 'stamped', p.title)); if (rows.length < 20) break;
      }
    });
    return got;
  },
  async loox(ctx, det, targets) {
    const got = [];
    await pool(targets, PROVIDER_CAP.concurrency, async (p) => { const rows = parseLoox(await getText(ctx, `https://loox.io/widget/${det.clientId}/reviews/${p.id}?limit=50`, 'text/html,application/json')); got.push(...tag(rows, 'loox', p.title)); });
    return got;
  },
  async reviewsio(ctx, det) {
    if (!det.store) throw new Error('no store key');
    const got = [];
    for (let page = 1; page <= 2; page++) { const rows = parseReviewsIo(await getJson(ctx, `https://api.reviews.co.uk/merchant/reviews?store=${encodeURIComponent(det.store)}&per_page=100&page=${page}`)); got.push(...tag(rows, 'reviewsio')); if (rows.length < 100) break; }
    return got;
  },
};
// providers we detect but can only read from the rendered page (their storefront calls are signed or not public): logged, not guessed
const RENDERED_ONLY = new Set(['junip', 'spr']);

// htmls: page sources to detect from; run: providers to skip (already read). fetchFn is injectable for tests.
export async function collectProviderReviews({ htmls, products, siteUrl = '', deadlineMs = PROVIDER_CAP.budgetMs, skip = [], fetchFn = (...a) => fetch(...a) } = {}) {
  const det = detectProviders(htmls); const names = providerNames(det).filter((n) => !skip.includes(n));
  const ctx = { fetch: fetchFn, deadline: Date.now() + deadlineMs, requests: 0, siteUrl, shop: det._shop };
  const targets = targetsOf(products); const log = []; const reviews = [];
  await Promise.all(names.map(async (name) => {
    const t0 = Date.now();
    if (RENDERED_ONLY.has(name)) { log.push({ provider: name, found: 0, note: 'no public widget endpoint: read from the rendered page only' }); return; }
    if (name === 'okendo') { log.push({ provider: 'okendo', found: 0, note: 'read by the Okendo reader (paginated)' }); return; }
    const run = RUNNERS[name]; if (!run) return;
    try { const rows = await run(ctx, det[name], targets); const ranked = rankReviews(rows, PROVIDER_CAP.perProvider); reviews.push(...ranked); log.push({ provider: name, found: ranked.length, raw: rows.length, photos: ranked.filter((r) => r.photo_src).length, ms: Date.now() - t0 }); }
    catch (e) { log.push({ provider: name, found: 0, error: String(e && e.message || e).slice(0, 80), ms: Date.now() - t0 }); }
  }));
  return { reviews, log, detected: providerNames(det), requests: ctx.requests };
}

// download the customer photos behind the best reviews and keep ours (same guards as the Okendo reader)
export async function attachReviewPhotos(env, list, cap, deps) {
  const { fetchImage, putImage, imageDimensions, reviewPhotoAllowed, fullResImageUrl } = deps;
  let stored = 0;
  for (const r of list) {
    const src = r.photo_src; delete r.photo_src;
    if (!src || stored >= cap) continue;
    try {
      const u = fullResImageUrl(httpsUrl(src)); const { buf, ct } = await fetchImage(env, u);
      if (!buf || buf.byteLength < 2000) continue;
      const dim = imageDimensions(buf) || {};
      if (!reviewPhotoAllowed({ w: dim.w, h: dim.h, alt: '', url: u })) continue;
      const photo = await putImage(env, buf, ct || 'image/jpeg'); if (!photo) continue;
      r.photo = photo; if (dim.w && dim.h) { r.photo_w = dim.w; r.photo_h = dim.h; } stored++;
    } catch (e) { }
  }
  return stored;
}

// one decision-log row for the review scrape: per-source counts, what each provider returned, and how many pages were read
export function reviewDecision(theme) {
  const rs = theme?.review_scrape; const kept = (theme?.reviews || []).length;
  const at = new Date().toISOString();
  if (!rs) return { rule: 'R8-reviews', label: 'Review scrape', iteration: 0, status: kept ? 'pass' : 'fallback', scope: 'brand', detail: `${kept} stored reviews (no scrape log: reused from the previous scrape)`, at };
  const src = Object.entries(rs.sources || {}).map(([k, v]) => `${k} ${v}`).join(', ') || 'none';
  const prov = (rs.providers || []).map((p) => `${p.provider} ${p.found}${p.error ? ' (' + p.error + ')' : p.note ? ' (' + p.note + ')' : ''}`).join('; ') || 'no review app detected';
  const pages = (rs.expand || []);
  const ok = pages.filter((x) => x.found != null).length; const bad = pages.filter((x) => x.error).length;
  const clicks = pages.reduce((n, x) => n + (x.clicks || 0), 0);
  const detail = `${rs.total_found ?? kept} unique found (${src}); ${rs.kept ?? kept} kept, ${rs.kept_photos ?? 0} with photos. Providers: ${prov}. Pages: ${ok} read, ${bad} failed, ${clicks} Load-more clicks, ${rs.pdps_opened ?? 0} product pages fetched.`;
  return { rule: 'R8-reviews', label: 'Review scrape', iteration: 0, status: kept >= 8 ? 'pass' : 'fallback', scope: 'brand', trigger: kept >= 8 ? undefined : `only ${kept} unique reviews reachable`, fallback: kept >= 8 ? undefined : 'review sections use the few real quotes, or skip', detail, at };
}
