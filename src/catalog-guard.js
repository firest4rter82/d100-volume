// Catalogue + copy guards shared by every locked email and campaign (v83).
// - featurable(): never feature $0 / customizer / build-your-own / gift-card / PR-box / sample SKUs, or a price that is absurd for the catalogue
//   (e.g. a wholesale case parsed at $576 when the median product is $24, or cents read as dollars).
// - cleanTitle(): short, clean product titles that fit without ellipses (cut at a word boundary, never mid-word, no dangling "&" / "and").
// - fitText(): copy that never stops mid-sentence: whole sentences up to the limit, else a clean clause, else nothing (caller falls back).
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export const NOT_FEATURABLE = /\b(gift ?card|e-?gift|insurance|shipping|route|tip|donation|samples?|custom(?:i[sz]e[dr]?)?|build[- ]?(?:your|a)[- ]?own|byo|create[- ]your[- ]own|pick[- ]your[- ]own|pr[- ]box|press[- ]kit|wholesale|test product|do not (?:buy|purchase)|ecocart|climate positive|carbon (?:offset|neutral)|(?:package|shipping|order) protection|gift wrap(?:ping)?)\b/i;
const HIDE_TAGS = /^(exclude[-_ ]?search|recommendations?[-_ ]?exclude|rebuy[-_ ]?exclude|hidden|hide|wholesale|b2b|internal)$/i;

export function priceOf(p) { const n = Number(String(p?.price ?? '').replace(/[^0-9.]/g, '')); return Number.isFinite(n) ? n : 0; }
export function catalogMedian(products = []) {
  const xs = products.map(priceOf).filter((n) => n > 0).sort((a, b) => a - b);
  if (!xs.length) return 0; const m = Math.floor(xs.length / 2); return xs.length % 2 ? xs[m] : (xs[m - 1] + xs[m]) / 2;
}
// a price is sane when it is positive and not wildly off the catalogue (> 6x the median and over $150, or an obvious cents-as-dollars value)
export function priceSane(price, median = 0) {
  const n = Number(price); if (!Number.isFinite(n) || n <= 0) return false;
  if (n >= 1000) return false;
  if (median > 0 && n > 150 && n > median * 6) return false;
  return true;
}
// why a product must not be featured ('' = fine)
export function unfeaturableReason(p, median = 0) {
  if (!p) return 'missing';
  const txt = `${p.title || ''} ${p.handle || ''}`;
  if (NOT_FEATURABLE.test(txt)) return 'customizer / gift card / sample / PR item';
  const price = priceOf(p);
  if (!(price > 0)) return '$0 price';
  if (!priceSane(price, median)) return `price $${price} is not believable for this catalogue (median $${Math.round(median)})`;
  return '';
}
export const featurable = (p, median = 0) => unfeaturableReason(p, median) === '';
// products the brand hides from its own search / recommendations sort after the rest (still sellable)
export const brandHidden = (p) => (Array.isArray(p?.tags) ? p.tags : []).some((g) => HIDE_TAGS.test(String(g).trim()));

// ---- t371u: shared catalogue hygiene (scrape + design library) ----
// Curie W7 showed a "Mini Deodorant Stick Case" at $576 (Shopify really lists it at $576: a hidden wholesale case, tag exclude-search,
// no description, next to $14-$18 sticks) and W8 showed the "VIP Box" (a PR box whose only image is a ChatGPT-made render the store
// uploaded). The locked templates already used featurable(); the design library built its own list and skipped it. Both paths now
// run catalogueHygiene(): not-featurable SKUs, implausible prices (checked against the brand's own price distribution), cents-as-
// dollars repairs, hidden unlisted SKUs, and products whose only image is AI-generated. Never fewer than 3 products are kept.
export const AI_IMAGE_FILE = /chat[-_ ]?gpt|dall[-_ ]?e|midjourney|gemini[-_ ]?generated|ai[-_ ]?generated|adobe[-_ ]?firefly|stable[-_ ]?diffusion|leonardo[-_ ]?ai|\bsora[-_ ]/i;
export const isAiImageUrl = (u) => { let f = String(u || '').split('?')[0].split('/').pop() || ''; try { f = decodeURIComponent(f); } catch (e) { } return AI_IMAGE_FILE.test(f); };
const rawPriceText = (p) => String(p?.price ?? '').trim();
// "57600" with no decimal point is cents; "576.00" is dollars. Returns the repaired dollar price or null when it is not a cents error.
export function centsRepair(p, median = 0) {
  const raw = rawPriceText(p);
  if (!/^\d{4,}$/.test(raw) || !(median > 0)) return null;
  const d = Number(raw) / 100;
  return d >= median / 5 && d <= median * 5 ? d : null;
}
// A product that the brand keeps out of its own storefront: excluded from search AND nothing to sell with (no description)
export const unlistedSku = (p) => brandHidden(p) && (Array.isArray(p?.tags) ? p.tags : []).some((g) => /^exclude[-_ ]?search$/i.test(String(g).trim())) && !String(p?.description || '').trim();
export function catalogueHygiene(products = [], { min = 3 } = {}) {
  const all = (products || []).filter(Boolean);
  // the distribution comes from products that are not obviously special SKUs, so one wholesale case cannot move the median
  const base = all.filter((p) => !NOT_FEATURABLE.test(`${p.title || ''} ${p.handle || ''}`) && priceOf(p) > 0 && !unlistedSku(p));
  const median = catalogMedian(base.length >= 3 ? base : all);
  const keep = []; const drop = []; const fixed = [];
  for (const p of all) {
    let q = p;
    const cents = centsRepair(p, median);
    if (cents != null) { q = { ...p, price: cents.toFixed(2), price_was: rawPriceText(p) }; fixed.push({ title: p.title, from: rawPriceText(p), to: q.price, why: 'cents read as dollars' }); }
    // a product with NO price at all (non-Shopify scrape) is unknown, not $0: only the special-SKU rule applies to it
    let why = rawPriceText(q) === '' ? (NOT_FEATURABLE.test(`${q.title || ''} ${q.handle || ''}`) ? 'customizer / gift card / sample / PR item' : '') : unfeaturableReason(q, median);
    if (!why && unlistedSku(q)) why = 'hidden from the brand\'s own search with no description (unlisted SKU)';
    if (!why) {
      const imgs = [q.image, ...(q.images || [])].filter(Boolean);
      const real = imgs.filter((u) => !isAiImageUrl(u));
      if (imgs.length && !real.length) why = 'its only image is AI-generated (ChatGPT / Midjourney style filename), not a real product photo';
      else if (real.length !== imgs.length) q = { ...q, image: real[0], images: real, image_meta: (q.image_meta || []).filter((m) => !isAiImageUrl(m && m.src)) };
    }
    if (why) drop.push({ title: p.title, handle: p.handle || null, price: rawPriceText(p), why }); else keep.push(q);
  }
  // never strip the catalogue bare: restore the dropped products with the mildest reasons first (still not $0 / gift cards)
  if (keep.length < min) {
    const soft = drop.filter((d) => /unlisted|not believable/.test(d.why));
    for (const d of soft) { if (keep.length >= min) break; const src = all.find((x) => x.title === d.title); if (src) { keep.push(src); drop.splice(drop.indexOf(d), 1); } }
  }
  return { keep, drop, fixed, median };
}

const DANGLE = /\s+(?:&|and|or|with|for|of|the|a|an|to|in|on|by|\+|-|,)$/i;
// short clean product title: drop variants after a dash / pipe / colon, trademark marks, then fit to max chars at a word boundary
export function cleanTitle(title, max = 28) {
  let s = String(title || '').replace(/[®™©]/g, '').replace(/\s*[-–|:].*$/, '').replace(/\s*\([^)]*\)\s*$/, '').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const ws = s.split(' '); let out = '';
  for (const w of ws) { const nx = out ? out + ' ' + w : w; if (nx.length > max) break; out = nx; }
  out = out || s.slice(0, max);
  for (let i = 0; i < 3 && DANGLE.test(out); i++) out = out.replace(DANGLE, '');
  return out.trim();
}
const ENDERS = /[.!?]["”’)]?$/;
const TAIL_STOP = /\s+(?:and|or|but|so|to|the|a|an|of|with|for|in|on|at|by|your|my|our|their|its|it's|that|which|who|is|are|was|be|as|from|than|then|when|while|if|because|just|still|-|–)$/i;
// whole sentences up to n chars. If even the first sentence is longer: a clean clause (cut at , ; :) of at least 45% of n ending in a period.
// Returns '' when nothing clean fits, so the caller can use its fallback instead of a sentence cut in half.
export function fitText(s, n, { heading = false } = {}) {
  const t = String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return '';
  if (t.length <= n) return heading ? t.replace(/[.]+$/, '') : t;
  if (heading) { let out = ''; for (const w of t.split(' ')) { const nx = out ? out + ' ' + w : w; if (nx.length > n) break; out = nx; } for (let i = 0; i < 3 && TAIL_STOP.test(out); i++) out = out.replace(TAIL_STOP, ''); return out.replace(/[,;:]$/, ''); }
  const sents = t.match(/[^.!?]+[.!?]+["”’)]?(\s|$)/g) || [];
  let out = '';
  for (const x of sents) { const nx = (out + x).trim(); if (nx.length > n) break; out = nx + ' '; }
  out = out.trim();
  if (out && ENDERS.test(out)) return out;
  const head = t.slice(0, n + 1); const cut = Math.max(head.lastIndexOf(', '), head.lastIndexOf('; '), head.lastIndexOf(': '));
  if (cut >= n * 0.45) { let c = head.slice(0, cut).trim(); for (let i = 0; i < 3 && TAIL_STOP.test(c); i++) c = c.replace(TAIL_STOP, ''); if (c.split(' ').length >= 5) return c + '.'; }
  return '';
}
// a sentence that reads broken: too short to say anything, ends on a connector word, or has no ending at all
export function brokenLine(s, { minWords = 6 } = {}) {
  const t = String(s || '').trim(); if (!t) return true;
  const w = t.split(/\s+/).length; if (w < minWords) return true;
  if (TAIL_STOP.test(t.replace(/[.!?]+$/, ''))) return true;
  if (/(…|\.\.\.)$/.test(t)) return true;
  return false;
}
export const sameText = (a, b) => norm(a) === norm(b);
