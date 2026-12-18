import { cardPhotoOf, cardsLookAlike } from '../../assets/catalogue-adapter.js';
import { PRODUCT_CTA } from './cta-label.js';
// t57 v243 (v242 front-of-pack rules, ported onto v241): product-photo rules shared by the catalogue, the planner passes and the render loop.
//  - front-of-pack ranking by filename (front/main/hero > plain > flag/badge > side/open > back/nutrition/ingredients/label/barcode);
//    back-type photos are never used in heroes, cards or photo-fix ladders
//  - merch / non-core / out-of-season products (a Halloween tote in January) never lead a hero or fill a generic product slot unless
//    the email is about them
//  - a card / gallery item always carries photos of ITS OWN product (a re-pointed item rebuilds every photo list from the new product)
const fileOf = (u) => { try { return decodeURIComponent(String(u || '').split('?')[0].split('#')[0].split('/').pop() || ''); } catch (e) { return String(u || '').split('?')[0].split('/').pop() || ''; } };
const stemOf = (u) => String(u || '').split('?')[0];

// rebuild: the filename view rules (BACK_RE / FRONT_RE / FLAG_RE / SIDE_RE, photoView) and the title / tag bundle rules are deleted.
// A photo's view comes from its vision label (photo.view, set by src/assets/catalogue-adapter.js); a back is in cat.back_images.
export const VIEW_RANK = { front: 0, plain: 1, unknown: 1, side: 3, angle: 3, top: 3, open: 3, detail: 3, other: 3, back: 9 };
export const viewRank = (v) => (VIEW_RANK[v] ?? 1);
export const isBackView = (v) => v === 'back';
export function isBackUrl(url, cat = null) { return !!(cat && cat.back_images && cat.back_images.has(stemOf(url))); }

// ---- merch / seasonal ----
const MERCH_TITLE = /\b(tote|tote bag|t-?shirt|tee|hoodie|sweatshirt|crewneck|hat|cap|beanie|mug|tumbler|sticker|stickers|apparel|merch|socks|poster|pin|keychain|key chain|bandana|koozie|gift card|e-?gift)\b/i;
const SEASONS = [
  [/\b(halloween|spooky|pumpkin|boo|trick[- ]or[- ]treat|haunted)\b/i, [9, 10]],
  [/\b(christmas|xmas|santa|stocking|gingerbread|advent|noel|holiday (box|gift|set|edition|bundle))\b/i, [11, 12]],
  [/\b(thanksgiving|turkey day)\b/i, [10, 11]],
  [/\b(valentine'?s?|galentine)\b/i, [1, 2]],
  [/\b(easter|bunny)\b/i, [3, 4]],
  [/\b(st\.? patrick'?s?|shamrock)\b/i, [2, 3]],
  [/\b(4th of july|fourth of july|independence day)\b/i, [6, 7]],
  [/\b(summer edition|summer box|summer set)\b/i, [5, 6, 7, 8]],
];
export function seasonMonths(text) { for (const [re, m] of SEASONS) if (re.test(String(text || ''))) return m; return null; }
export function isMerch(pr) {
  if (!pr) return false;
  if (/^merch$/i.test(String(pr.category || ''))) return true;
  // t57 v252: merch is not only the store's product type: the type / category words, the tags and the audit (photo-audit.js sets pr.merch)
  if (pr.merch === true) return true;
  if (/\b(merch|merchandise|apparel|clothing|swag)\b/i.test(String(pr.type || '') + ' ' + String(pr.category || ''))) return true;
  { const tags = Array.isArray(pr.tags) ? pr.tags : String(pr.tags || '').split(/\s*[|,]\s*/); if (tags.some((t) => /^(merch|merchandise|apparel|swag)$/i.test(String(t || '').trim()))) return true; }
  return MERCH_TITLE.test(String(pr.title || pr.name || '')) && !/\b(jerky|coffee|tea|snack|bar|serum|cream|sauce)\b/i.test(String(pr.title || pr.name || ''));
}
export function monthOf(calendarMonth) {
  const m = String(calendarMonth || '').match(/^(\d{4})-(\d{2})/);
  if (m) return +m[2];
  return new Date().getUTCMonth() + 1;
}
export function isOffSeason(pr, month) {
  const ms = seasonMonths([pr && (pr.title || pr.name), pr && (pr.tags || []).join(' ')].join(' '));
  // campaigns are for NEXT month, the welcome series is evergreen: in season = this month or next month
  return !!(ms && !ms.includes(month) && !ms.includes((month % 12) + 1));
}
// is this email ABOUT the product (campaign product or named in the theme / angle / hero copy)?
export function emailIsAbout(plan, pr) {
  if (!plan || !pr) return false;
  const c = plan.campaign || {};
  if (c.product_id && c.product_id === pr.id) return true;
  const hero = (plan.sections || []).find((x) => x.type === 'hero') || {};
  const txt = [c.theme, c.angle, c.hook, c.product, hero.headline_html, hero.headline, hero.sub].filter(Boolean).join(' ').replace(/<[^>]*>/g, ' ').toLowerCase();
  const name = String(pr.name || pr.title || '').toLowerCase().trim();
  return !!name && name.length >= 4 && txt.includes(name);
}

// t57 v245 (the owner t496u): novelty bundles, gift boxes and object-shaped packs stay out of single-product / flavour emails unless the
// email is about gifting or bundles. Signals: the store's own type / tags (bundle words, or a type / tag that IS "gift box / gift set"),
// the title (bundle, gift box / set / pack, sampler / variety box, kit, novelty words like boombox). Price (>= 2.5x the catalogue median)
// only backs up a weaker title word (a bare box / set / pack). Never price alone, never the handle (Road Stick's handle is road-stick-bundles).
// A plain "Gifts" tag or a "Gifting" type is a gift-guide category on single products (Joe's Rockefeller coffee, Grind's ornament), not a bundle.
// v261 (the owner, one bundle definition for every brand): multi-item words in the title, a multi-item tag ("3_Tubes", "4 Flavors")
// or a set / collection word backed by price. Used by EVERY picker (planner listing, cards, swaps, studio / scene sources,
// corners, reviews, campaign product) through isBundleProduct, together with the photo audit's own bundle verdict (pr.bundle).
const typeIsBundle = (t) => /bndl|bundle/i.test(t) || /^\s*(gift[- ]?(box|set|bundle)s?|gifts?)\s*$/i.test(t);
const priceOf = (pr) => { const v = parseFloat(String(pr && pr.price || '').replace(/[^\d.]/g, '')); return Number.isFinite(v) && v > 0 ? v : null; };
export function catalogueMedianPrice(cat) {
  const ps = ((cat && cat.products) || []).map(priceOf).filter((v) => v).sort((a, b) => a - b);
  if (!ps.length) return null;
  const m = Math.floor(ps.length / 2);
  return ps.length % 2 ? ps[m] : (ps[m - 1] + ps[m]) / 2;
}
// bundles: vision labels (pr.bundle from the label index) + the store's product type only
export function isBundle(pr) { return !!pr && (pr.bundle === true || typeIsBundle(String(pr.type || ''))); }
export function isBundleProduct(pr, cat = null) {
  if (!pr) return false;
  if (pr.bundle === true) return true;
  return isBundle(pr);
}
// v261: an angle / theme / hook text that is about gifting sets or bundles (a campaign about that collection may show it)
export function bundleAngle(text) { return BUNDLE_ANGLE_RE.test(String(text || '')); }
// v261 (the owner: a swap rebuilds the heading, name and price): after a card's product changes, every heading / kicker / body line of the
// plan that names the OLD product names the new one ("Meet the Orange Dreamsicle" over a swapped card). Reviews / ids / urls untouched.
const SKIP_KEYS = /^(quote|name|product|products|id|ids|image|images|image_id|photo|photos|url|href|src|alts|card_image|type|variant|layout|kind|slot|sku|handle)$/i;
const escRe = (x) => String(x).replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
export function renameProductInPlan(plan, oldName, newName) {
  const a = String(oldName || '').split(/\s+[-|\u00b7]\s+/)[0].trim(); const b = String(newName || '').split(/\s+[-|\u00b7]\s+/)[0].trim();
  if (!plan || a.length < 3 || !b || a.toLowerCase() === b.toLowerCase()) return 0;
  const re = new RegExp(escRe(a).replace(/\s+/g, '(?:\\s|<br\\s*/?>)+'), 'ig'); let n = 0;
  const walk = (o) => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) { o.forEach(walk); return; } if (typeof o.quote === 'string') return;
    for (const [k, v] of Object.entries(o)) { if (SKIP_KEYS.test(k)) continue; if (typeof v === 'string') { re.lastIndex = 0; if (re.test(v)) { re.lastIndex = 0; o[k] = v.replace(re, b); n++; } } else if (v && typeof v === 'object') walk(v); } };
  walk(plan.sections); if (plan.closing_data) walk(plan.closing_data);
  return n;
}
// may this email show a bundle in a generic product slot? featured product, email names it, or the theme / angle is about gifting or bundles
// t57 v259 (audit #5, Taffy: "Santa's Favorites Gift Box" in 5 December emails): a bundle / gift box shows in a product card only when
// THIS email is about it: the email names that bundle, or the email's OWN angle / hook (never the month theme, which is "gifting" all
// December) is about bundles or gift boxes / sets. A bare "gift" angle (gift guide of single products) is not enough.
export const BUNDLE_ANGLE_RE = /\b(bundles?|gift[- ]?(box|boxes|set|sets|pack|packs)|sampler|variety[- ]?(box|pack))\b/i;
export function bundleAllowed(plan, pr) {
  if (!plan || !pr) return false;
  if (emailIsAbout(plan, pr)) return true;
  const c = plan.campaign || {};
  return BUNDLE_ANGLE_RE.test([c.angle, c.hook].filter(Boolean).join(' '));
}

// ---- catalogue pass (runs right after buildCatalogue) ----
export function applyPhotoRules(cat, { month = null } = {}) {
  if (!cat || cat._photo_rules) return cat && cat._photo_rules;
  const mon = month || new Date().getUTCMonth() + 1;
  cat.back_images = cat.back_images || new Set();
  const log = { backs: [], merch: [], off_season: [], bundle: [], reordered: 0 };
  const median = catalogueMedianPrice(cat);
  for (const pr of cat.products || []) {
    const ph = pr.photos || [];
    for (const x of ph) x.view = x.view || 'unknown';
    const backs = ph.filter((x) => x.view === 'back');
    const keep = ph.filter((x) => x.view !== 'back');
    for (const b of backs) { cat.back_images.add(stemOf(b.url)); log.backs.push(b.id); if (cat.bad_images && cat.bad_images.add) cat.bad_images.add(fileOf(b.url).toLowerCase()); }
    const sorted = keep.map((x, i) => ({ x, i })).sort((a, b) => viewRank(a.x.view) - viewRank(b.x.view) || a.i - b.i).map((o) => o.x);
    if (sorted.some((x, i) => x !== keep[i])) log.reordered++;
    pr.photos_back = backs;
    pr.photos = sorted.length ? sorted : ph.slice(0, 0);
    if (!pr.photos.length) { pr.no_clean_photo = true; }
    pr.merch = isMerch(pr);
    pr.off_season = isOffSeason(pr, mon);
    pr.bundle = isBundle(pr);
    if (pr.bundle) log.bundle.push(pr.id);
    pr.hero_ok = !pr.merch && !pr.off_season && pr.photos.length > 0;
    if (pr.merch) log.merch.push(pr.id);
    if (pr.off_season) log.off_season.push(pr.id);
  }
  const owner = (l) => (cat.products || []).find((p) => p.id === l.product);
  const before = (cat.lifestyle || []).length;
  cat.lifestyle = (cat.lifestyle || []).filter((l) => {
    if (l.view === 'back') { cat.back_images.add(stemOf(l.url)); return false; }
    const o = owner(l);
    if (o && (o.merch || o.off_season)) return false;
    return true;
  });
  log.lifestyle_dropped = before - cat.lifestyle.length;
  log.month = mon;
  cat._photo_rules = log;
  return log;
}

// ---- plan pass: every product item carries its own product's photos; no backs; no merch in generic slots ----
const ITEM_KEYS = ['items'];
function productItems(plan) {
  const out = [];
  for (const s of plan.sections || []) {
    if (!s || typeof s !== 'object') continue;
    for (const k of ITEM_KEYS) if (Array.isArray(s[k])) for (const it of s[k]) if (it && typeof it === 'object' && it.product && !it.quote) out.push({ s, it, arr: s[k] });
    if (s.item && typeof s.item === 'object' && s.item.product) out.push({ s, it: s.item, arr: null });
  }
  return out;
}
export const frontPhotos = (pr) => ((pr && pr.photos) || []).filter((x) => x.view !== 'back' && x.kind !== 'junk' && x.kind !== 'text-image');
// label tiers (label API productPhotos): 0 front, 1 pack shot, 2 detail, 3 scene
export const cleanFronts = (pr) => frontPhotos(pr).filter((x) => x.kind !== 'lifestyle' && (x.tier != null ? x.tier <= 1 : (x.view === 'front' || x.view === 'plain')));
// t57 v259 (audit #2): cat.card_verified = { productId: [urls] } is the code-measured card-worthy front shots (photo pre-flight, the
// same in-page studio / split / crop / back tests the card gate uses). When a product has one, its card always shows it.
export const verifiedFronts = (cat, pid) => { const v = cat && cat.card_verified; return v && Array.isArray(v[pid]) ? v[pid] : null; };
function rebuildPhotos(it, pr, cat = null) {
  const fr = frontPhotos(pr);
  const ownStems = new Set(fr.map((x) => stemOf(x.url)));
  const changes = [];
  const ver = verifiedFronts(cat, pr.id);
  if (ver && ver.length && !it.quote && !ver.some((u) => stemOf(u) === stemOf(it.image))) {
    const ph = (pr.photos || []).find((x) => stemOf(x.url) === stemOf(ver[0]));
    changes.push('image (verified front)'); it.image = ver[0]; it.image_id = ph ? ph.id : (it.image_id || ''); it.fit = 'contain';
  } else if (!it.image || !ownStems.has(stemOf(it.image))) {
    const pick = cardPhotoOf({ photos: fr }, cat);
    if (pick) { changes.push('image'); it.image = pick.url; it.image_id = pick.id; }
  }
  if (Array.isArray(it.photos) && it.photos.some((p) => !ownStems.has(stemOf(p && (p.url || p))))) { it.photos = fr.map((x) => ({ url: x.url, kind: x.kind })); changes.push('photos'); }
  if (Array.isArray(it.alts) && it.alts.some((u) => !ownStems.has(stemOf(u)))) { it.alts = fr.filter((x) => stemOf(x.url) !== stemOf(it.image) && x.kind !== 'lifestyle').map((x) => x.url); changes.push('alts'); }
  if (Array.isArray(it.images) && it.images.some((u) => !ownStems.has(stemOf(u)))) { it.images = fr.map((x) => x.url); changes.push('images'); }
  return changes;
}
export function enforcePlanPhotos(plans, cat, { reviewsUsed = null } = {}) {
  const log = [];
  const prods = cat.products || [];
  const byId = (id) => prods.find((p) => p.id === id);
  // v259: products with a code-verified card front shot come first, so a swapped-in card is never a lifestyle crop
  const vOk = (p) => { const v = verifiedFronts(cat, p.id); return v ? v.length > 0 : !!cat.card_verified ? false : true; };
  const eligible = prods.filter((p) => p.hero_ok !== false && !p.merch && !p.off_season && cleanFronts(p).length).sort((a, b) => (vOk(b) ? 1 : 0) - (vOk(a) ? 1 : 0));
  // t57 v245: replacement products for a bundle card are never bundles themselves
  // rebuild (portfolio stores, Taffy): a swapped-in product is only ever the site owner's own single (sister brands never enter the
  // catalogue; the !p.sister guard keeps that true for any catalogue built without the label API)
  const eligibleNoBundle = eligible.filter((p) => !isBundleProduct(p, cat) && !p.sister);
  const used = reviewsUsed || new Set();
  for (const [slot, plan] of Object.entries(plans || {})) {
    if (!plan || !Array.isArray(plan.sections)) continue;
    const inPlan = new Set(productItems(plan).map((x) => x.it.product));
    // 1. merch / out-of-season product in a generic slot -> an eligible product (rebuild everything from it)
    for (const { s, it } of productItems(plan)) {
      const pr = byId(it.product);
      if (!pr) continue;
      if ((pr.merch || pr.off_season) && !emailIsAbout(plan, pr)) {
        const alt = eligible.find((p) => !inPlan.has(p.id));
        if (alt) {
          log.push({ slot, section: s.type, from: pr.id, to: alt.id, why: pr.merch ? 'merch in a generic product slot' : 'out-of-season product' });
          inPlan.add(alt.id);
          renameProductInPlan(plan, it.name || pr.name || '', alt.name); it.product = alt.id; it.name = alt.name; it.sub = alt.sub || ''; it.price = alt.price || ''; it.compare_at = alt.compare_at || ''; it.href = alt.url || it.href;
          it.image = ''; it.image_id = ''; if (it.blurb) it.blurb = ''; if (it.cta !== undefined) it.cta = PRODUCT_CTA; // v259: product buttons say "Shop Now"
          it.photos = []; it.alts = [];
        }
      }
    }
    // 1b. t57 v245 (the owner t496u): a bundle / gift box in a generic product card of an email that is not about gifting or bundles ->
    //     a non-bundle product; when none is left, the card is dropped (never a broken row: a multi-card layout left with one card
    //     becomes the alternating single-product layout, which renders one card cleanly)
    for (const sec of plan.sections) {
      if (!sec || !Array.isArray(sec.items)) continue;
      const cards = sec.items.filter((x) => x && x.product && !x.quote && 'image' in x);
      if (!cards.length || cards.length !== sec.items.length) continue;
      const drop = [];
      for (const it of sec.items) {
        const pr = byId(it.product);
        if (!pr || !isBundleProduct(pr, cat) || bundleAllowed(plan, pr)) continue;
        const alt = eligibleNoBundle.find((p) => !inPlan.has(p.id));
        if (alt) {
          log.push({ slot, section: sec.type, from: pr.id, to: alt.id, why: 'bundle / gift box in a generic product card' });
          inPlan.add(alt.id);
          renameProductInPlan(plan, it.name || pr.name || '', alt.name); it.product = alt.id; it.name = alt.name; it.sub = alt.sub || ''; it.price = alt.price || ''; it.compare_at = alt.compare_at || ''; it.href = alt.url || it.href;
          it.image = ''; it.image_id = ''; if (it.blurb) it.blurb = ''; if (it.eyebrow) it.eyebrow = ''; if (it.cta !== undefined) it.cta = PRODUCT_CTA; // v259: product buttons say "Shop Now"
          it.photos = []; it.alts = [];
        } else if (sec.items.length - drop.length >= 1) {
          drop.push(it);
          log.push({ slot, section: sec.type, from: pr.id, to: null, why: 'bundle / gift box dropped: no other single product left' });
        }
      }
      if (drop.length) {
        sec.items = sec.items.filter((x) => !drop.includes(x));
        if (sec.items.length < 2 && sec.type !== 'products-alt') { log.push({ slot, section: sec.type, layout: 'products-alt', why: 'one card left' }); sec.type = 'products-alt'; }
      }
    }
    // 2. every item's photos belong to its own product; back-of-pack photos are replaced
    for (const { s, it } of productItems(plan)) {
      const pr = byId(it.product); if (!pr) continue;
      if (it.image && isBackUrl(it.image, cat)) { it.image = ''; it.image_id = ''; }
      const ch = rebuildPhotos(it, pr, cat);
      if (ch.length) log.push({ slot, section: s.type, product: pr.id, rebuilt: ch });
    }
    // 2b. never two look-alike images in one card row: the later card takes its next own photo that does not look alike, else the
    //     product is swapped for another single product whose card photo differs (label API look-alike test, no file names)
    for (const sec of plan.sections) {
      if (!sec || !Array.isArray(sec.items)) continue;
      // (a card left with no photo of its own is treated the same way: next own photo, else another single product with a photo)
      const cards = sec.items.filter((x) => x && x.product && !x.quote && typeof x.image === 'string');
      for (let j = 0; j < cards.length; j++) {
        if (j === 0 && cards[0].image) continue;
        const it = cards[j]; const before = cards.slice(0, j).map((x) => x.image).filter(Boolean);
        if (it.image && !before.some((u) => cardsLookAlike(cat, u, it.image))) continue;
        const pr = byId(it.product); const ph = pr && cardPhotoOf(pr, cat, before);
        if (ph && !before.some((u) => cardsLookAlike(cat, u, ph.url))) { log.push({ slot, section: sec.type, product: it.product, why: 'look-alike card photo -> its next own photo' }); it.image = ph.url; it.image_id = ph.id; it.fit = 'contain'; continue; }
        const alt = eligibleNoBundle.find((p) => !inPlan.has(p.id) && (() => { const q = cardPhotoOf(p, cat, before); return q && !before.some((u) => cardsLookAlike(cat, u, q.url)); })());
        if (!alt) { if (!it.image && sec.items.length > 1) { sec.items = sec.items.filter((x) => x !== it); log.push({ slot, section: sec.type, from: it.product, to: null, why: 'no card photo and no other owner-brand single with its own front: card dropped (never an empty card)' }); if (sec.items.length < 2 && sec.type !== 'products-alt') sec.type = 'products-alt'; } continue; }
        const q = cardPhotoOf(alt, cat, before);
        log.push({ slot, section: sec.type, from: it.product, to: alt.id, why: it.image ? 'look-alike card photo -> another single product' : 'no card photo of its own -> another single product' });
        inPlan.add(alt.id);
        renameProductInPlan(plan, it.name || (pr && pr.name) || '', alt.name); it.product = alt.id; it.name = alt.name; it.sub = alt.sub || ''; it.price = alt.price || ''; it.compare_at = alt.compare_at || ''; it.href = alt.url || it.href;
        it.image = q.url; it.image_id = q.id; it.fit = 'contain'; if (it.blurb) it.blurb = ''; if (it.eyebrow) it.eyebrow = ''; if (it.cta !== undefined) it.cta = PRODUCT_CTA;
        it.photos = []; it.alts = [];
      }
    }
    // 3. section-level images (step pills, statement boxes) never show a back
    for (const s of plan.sections) {
      if (!s || /hero/.test(String(s.type)) || typeof s.image !== 'string') continue;
      if (isBackUrl(s.image, cat)) { const pr = byId(s.product) || eligible[0]; const f = pr && frontPhotos(pr)[0]; if (f) { log.push({ slot, section: s.type, from: 'back', to: f.id }); s.image = f.url; s.image_id = f.id; } }
    }
  }
  return log;
}
// hero photo eligibility: never a back, never merch / out-of-season unless the email is about that product
export function heroPhotoOk(cat, plan, url, id = '') {
  if (!url) return false;
  if (isBackUrl(url, cat)) return false;
  const prods = cat.products || [];
  const owner = prods.find((p) => (p.photos || []).some((x) => stemOf(x.url) === stemOf(url) || x.id === id) || (p.photos_back || []).some((x) => stemOf(x.url) === stemOf(url)));
  const life = (cat.lifestyle || []).find((l) => stemOf(l.url) === stemOf(url) || l.id === id);
  const pr = owner || (life && prods.find((p) => p.id === life.product));
  if (pr && (pr.merch || pr.off_season) && !emailIsAbout(plan, pr)) return false;
  return true;
}
