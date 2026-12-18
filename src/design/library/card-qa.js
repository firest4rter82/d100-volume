// t469u (the owner, joecoffee-test review): deterministic product-card QA that runs on the PLAN before every render (no model call, < 2 ms).
// 1. card copy must belong to the card's own product: an eyebrow / blurb / button that names ANOTHER catalogue product, or a blurb with
//    no overlap with its own product, is rewritten from the product's own catalogue data (descriptiveBlurb) - a targeted per-card regen.
// 2. no empty image slot: a product card with no image gets another real photo of the same product, else it is dropped from its row
//    (or, as the only card, keeps a text-only tile) - a grey box never ships.
// 3. product cards never default to "Shop now": the button names the product ("Shop Baratza Encore").
import { cardPhotoOf } from '../../assets/catalogue-adapter.js';
import { descriptiveBlurb } from './product-copy.js';
import { isBadUrl } from './selfqa.js';

const STOP = new Set('the and for with from your you our this that coffee joe bundle set pack kit new size each one two three oz ml 12oz 16oz edition holiday gift gifts trio mini'.split(' '));
const words = (s) => String(s || '').toLowerCase().replace(/&[a-z]+;/g, ' ').replace(/<[^>]*>/g, ' ').replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w.length >= 3);
// tokens that identify ONE product: words of its name not shared with another product's name and not generic
export function distinctiveTokens(cat) {
  const prods = ((cat && cat.products) || []);
  const brandW = new Set(words(cat && cat.brand));
  const count = new Map();
  const nameW = new Map(prods.map((p) => [p.id, [...new Set(words(p.name || p.title))]]));
  for (const ws of nameW.values()) for (const w of ws) count.set(w, (count.get(w) || 0) + 1);
  const out = new Map();
  for (const p of prods) out.set(p.id, (nameW.get(p.id) || []).filter((w) => count.get(w) === 1 && !STOP.has(w) && !brandW.has(w) && w.length >= 4));
  return out;
}
const ownWords = (pr) => new Set(words([pr.name, pr.title, pr.sub, pr.type, pr.category, pr.family, String(pr.description || '').slice(0, 900)].join(' ')).filter((w) => !STOP.has(w)));
// issues of one card: { other: product name it mentions | null, noOverlap: bool }
export function cardCopyIssues(it, cat, dist = distinctiveTokens(cat)) {
  const prods = ((cat && cat.products) || []);
  const pr = prods.find((p) => p.id === it.product); if (!pr) return null;
  const own = ownWords(pr);
  const text = [it.eyebrow, it.blurb, it.cta].filter(Boolean).join(' ');
  const tw = new Set(words(text));
  let other = null;
  for (const q of prods) {
    if (q.id === pr.id) continue;
    const d = (dist.get(q.id) || []).filter((w) => !own.has(w));
    if (!d.length) continue;
    const hits = d.filter((w) => tw.has(w)).length;
    if (hits >= Math.min(2, d.length)) { other = q.name || q.title; break; }
  }
  const bw = words(it.blurb).filter((w) => !STOP.has(w));
  const noOverlap = bw.length >= 5 && !bw.some((w) => own.has(w));
  return { other, noOverlap, product: pr };
}
function walkCards(plan, fn) {
  for (const s of (plan && plan.sections) || []) {
    if (/^review/.test(s.type || '')) continue; // review cards keep their review; their product photo rule lives in the template
    for (const key of ['items', 'picks', 'products']) if (Array.isArray(s[key])) s[key].slice().forEach((it) => { if (it && it.product && it.name) fn(it, s, s[key]); });
    if (s.item && s.item.product && s.item.name) fn(s.item, s, null);
  }
  // t470u: the closing P.S. picks grid (C-PICKS) is product cards too (Joe W7: 4 x "Shop now")
  const cd = plan && plan.closing_data;
  if (cd && Array.isArray(cd.items)) cd.items.slice().forEach((it) => { if (it && it.product && it.name) fn(it, { type: 'closing-picks' }, cd.items); });
}
export function repairCards(plan, cat, { brand = '' } = {}) {
  const t0 = Date.now();
  const fixes = [];
  const dist = distinctiveTokens(cat);
  const prods = ((cat && cat.products) || []);
  const dead = new Set();
  walkCards(plan, (it, s, arr) => {
    const where = (s.type || 'section') + ' ' + (it.name || it.product);
    // 2. empty image slot, or a photo with text baked into it (label panel / infographic / gif): the product's own CLEAN photo, never a flagged one
    const clean = (x) => x && x.url && x.kind !== 'junk' && x.kind !== 'text-image' && !isBadUrl(cat, x.url);
    if (it.image && isBadUrl(cat, it.image)) {
      const pr0 = prods.find((p) => p.id === it.product);
      const ph0 = pr0 && cardPhotoOf({ photos: (pr0.photos || []).filter(clean) }, cat);
      fixes.push(where + ': photo has text baked in -> ' + (ph0 ? 'its own clean photo ' + ph0.id : 'removed'));
      if (ph0) { it.image = ph0.url; it.image_id = ph0.id; it.fit = 'contain'; } else { delete it.image; delete it.image_id; }
    }
    if (!it.image) {
      const pr = prods.find((p) => p.id === it.product);
      const ph = pr && cardPhotoOf({ photos: (pr.photos || []).filter(clean) }, cat);
      if (ph) { it.image = ph.url; it.image_id = ph.id; it.fit = 'contain'; fixes.push(where + ': empty image -> its own photo ' + ph.id); }
      else if (arr && arr.length > 1) {
        const n0 = arr.length; arr.splice(arr.indexOf(it), 1); fixes.push(where + ': no usable photo -> card removed');
        if (n0 % 2 === 0 && arr.length % 2 === 1 && arr.length > 1) { const x = arr.pop(); fixes.push(where + ': row kept even -> ' + (x.name || x.product) + ' also removed'); }
        if (arr.length < 2) dead.add(s);
        return;
      }
      else { dead.add(s); fixes.push(where + ': no usable photo -> section removed (a text-only card has no template)'); return; }
    }
    // 1. copy belongs to another product
    const iss = cardCopyIssues(it, cat, dist);
    if (iss && (iss.other || iss.noOverlap)) {
      const why = iss.other ? 'mentioned ' + iss.other : 'no overlap with its own product';
      it.eyebrow = '';
      it.blurb = descriptiveBlurb(iss.product, { brand });
      if (iss.other && it.cta && words(it.cta).some((w) => (dist.get(prods.find((q) => (q.name || q.title) === iss.other)?.id) || []).includes(w))) it.cta = '';
      fixes.push(where + ': card copy ' + why + ' -> rewritten from its own product');
    }
    // 3. t57 v248 (the owner, Taffy): a product card's button always says "Shop Now"
    if (it.cta && !/^shop now$/i.test(String(it.cta).trim())) fixes.push(where + ': button "' + it.cta + '" -> "Shop Now"');
    it.cta = 'Shop Now';
  });
  if (dead.size) {
    if (plan.closing_data && Array.isArray(plan.closing_data.items) && [...dead].some((x) => x.type === 'closing-picks')) plan.closing_data.items = [];
    plan.sections = (plan.sections || []).filter((x) => !dead.has(x) || x.type === 'hero');
  }
  return { fixes, ms: Date.now() - t0 };
}

// t470u photo-check fallback: a product card whose photo still fails product_image_match after the loop's retries is never shipped as
// a lifestyle crop. Deterministic, no model call: the failing card leaves its row (rows keep an even count so no grid slot is empty),
// a section left with fewer than 2 cards (or a single-product section on a failing product) is dropped, and the P.S. picks grid
// falls back to the statement close. The hero is never touched (it has its own ladder).
export function photoFallback(plan, badIds) {
  const out = [];
  const bad = badIds instanceof Set ? badIds : new Set(badIds || []);
  if (!plan || !bad.size) return out;
  const keep = [];
  for (const s of plan.sections || []) {
    if (s.type === 'hero' || /^review/.test(s.type || '')) { keep.push(s); continue; }
    let drop = false;
    for (const key of ['items', 'picks', 'products']) {
      const arr = s[key]; if (!Array.isArray(arr)) continue;
      const n0 = arr.filter((it) => it && it.product).length; if (!n0) continue;
      let left = arr.filter((it) => !(it && it.product && bad.has(it.product)));
      if (left.length === arr.length) continue;
      if (n0 % 2 === 0 && left.length % 2 === 1 && left.length > 1) left = left.slice(0, -1);
      if (left.length < 2) { drop = true; out.push((s.type || 'section') + ': photo check still failing -> section removed'); break; }
      s[key] = left; out.push((s.type || 'section') + ': ' + (arr.length - left.length) + ' card(s) with a failing photo removed');
    }
    if (!drop && s.item && s.item.product && bad.has(s.item.product)) { drop = true; out.push((s.type || 'section') + ': single product photo still failing -> section removed'); }
    if (!drop) keep.push(s);
  }
  if (keep.filter((s) => s.type !== 'hero').length >= 1) plan.sections = keep; else out.length = 0;
  const cd = plan.closing_data;
  if (cd && Array.isArray(cd.items) && cd.items.some((it) => it && bad.has(it.product))) {
    let left = cd.items.filter((it) => !(it && bad.has(it.product)));
    if (left.length % 2 === 1) left = left.slice(0, -1);
    cd.items = left; out.push('P.S. picks: failing photos removed' + (left.length < 2 ? ' -> statement close' : ''));
  }
  return out;
}
