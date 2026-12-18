// t380u: hero <-> featured product match. Every email / campaign has a featured product (the product its spotlight, hero copy,
// steps or campaign angle names). The hero photo must be tied to that product by ID (the photo belongs to the product in the
// Shopify gallery, or its vision tag / filename names it) or at least to its CATEGORY (lip, hair, ...). Photos tied to a different
// product or category are never eligible while a matching photo exists; only when nothing matches at all does the hero fall back
// to the brand generally, and that fallback is flagged.
//   tier 2 = same product (or same family)   tier 1 = same category   tier 0 = no association known   tier -1 = a different product / category
import { familiesIn, familyWords, sameFamily } from './planner.js';
import { categoryKeys, keysMatch, hasKeys } from './category-keys.js';
import { productById } from './catalogue.js';

const stemOf = (u) => decodeURIComponent(String(u || '').split('?')[0].split('/').pop() || '').toLowerCase();
const plain = (h) => String(h || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ');

// The email's featured set: product ids (ordered, most specific first) + category keys. null = nothing is featured (no constraint).
export function featuredFor(plan, cat) {
  if (!cat || !Array.isArray(cat.products) || !cat.products.length) return null;
  const secs = (plan && plan.sections) || [];
  const ids = [];
  const push = (id) => { if (id && !ids.includes(id) && productById(cat, id)) ids.push(id); };
  // t389u: a campaign's featured product ID (chosen from the product descriptions, tied to the theme and angle) is authoritative: it leads
  // the featured set and strict mode applies (own photos only while any exist). Spotlight / hero copy / steps follow it, never lead it.
  const bound = plan && plan.campaign && plan.campaign.product_id && productById(cat, plan.campaign.product_id) ? plan.campaign.product_id : null;
  if (bound) push(bound);
  for (const x of secs) if (!bound && (x.type === 'spotlight' || x.type === 'callout-info') && x.item && x.item.product) push(x.item.product);
  const hero = secs.find((x) => x.type === 'hero');
  const heroTxt = hero ? plain(`${hero.headline_html || hero.headline || ''} ${hero.sub || ''}`) : '';
  const named = (txt) => { const set = familiesIn(cat, txt); return cat.products.filter((pr) => set.has(familyWords(cat, pr))).map((pr) => pr.id); };
  if (!bound) named(heroTxt).slice(0, 3).forEach(push);
  const camp = plan && plan.campaign;
  const campTxt = camp ? plain(`${camp.angle || ''} ${camp.theme || ''}`) : '';
  if (camp) named(campTxt).slice(0, bound ? 2 : 3).forEach(push);
  const steps = secs.find((x) => x.type === 'step-pills' || x.type === 'steps');
  if (!bound && steps && Array.isArray(steps.steps)) { const cnt = {}; for (const st of steps.steps) if (st.item && st.item.product) cnt[st.item.product] = (cnt[st.item.product] || 0) + 1; const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]; if (top) push(top[0]); }
  // category keys: the featured products' own keys, plus a body-part / domain word in the hero copy or campaign theme ("Winter Lip Rescue")
  const primary = new Set(), secondary = new Set();
  for (const id of ids) { const k = productById(cat, id).keys || {}; (k.primary || []).forEach((x) => primary.add(x)); (k.secondary || []).forEach((x) => secondary.add(x)); }
  const wk = categoryKeys(heroTxt, camp ? campTxt : '');
  const wp = wk.primary.filter((x) => !/^(face|body)$/.test(x)); // face / body are brand-wide for a skincare brand: not a constraint on their own
  wp.forEach((x) => primary.add(x));
  if (!ids.length && !wp.length) return null;
  const feat = { ids, keys: { primary: [...primary], secondary: [...secondary] }, from_text: wp, strict: !!bound, bound };
  feat.min = minTierOf(cat, feat);
  return feat;
}
// t389u: the lowest tier a hero photo may have. A bound (strict) product with ANY usable photo of its own accepts only those (tier 2: no
// other product's photo, no category stand-in); otherwise same product or same category (tier 1); 0 = nothing matches (flagged fallback).
export function minTierOf(cat, feat) {
  if (!feat) return 1;
  const tiers = tiersFor(cat, feat);
  const usable = (id) => { const ph = photoById(cat, id); return !!ph && ph.kind !== 'junk' && ph.kind !== 'text-image'; };
  const vals = [...tiers.entries()].filter(([id]) => usable(id)).map(([, t]) => t);
  if (feat.strict && vals.some((t) => t >= 2)) return 2;
  return vals.some((t) => t >= 1) ? 1 : 0;
}
function photoById(cat, id) {
  const l = (cat.lifestyle || []).find((x) => x.id === id); if (l) return l;
  for (const p of cat.products || []) { const ph = (p.photos || []).find((x) => x.id === id); if (ph) return ph; }
  return null;
}

// association of one photo (by id or url): the owning product, and the category keys it carries
export function photoAssoc(cat, { id, url } = {}) {
  const sid = String(id || '').toUpperCase();
  const stem = stemOf(url);
  const life = (cat.lifestyle || []).find((x) => x.id === sid || (url && stemOf(x.url) === stem));
  if (life) {
    const pr = life.product ? productById(cat, life.product) : null;
    return { product: life.product || null, keys: pr ? pr.keys : null, vkeys: life.vkeys && hasKeys(life.vkeys) ? life.vkeys : null, src: life.product ? 'gallery/filename' : (life.vkeys && hasKeys(life.vkeys) ? 'vision tag' : 'none') };
  }
  for (const pr of cat.products || []) if ((pr.photos || []).some((ph) => ph.id === sid || (url && stemOf(ph.url) === stem))) return { product: pr.id, keys: pr.keys, vkeys: null, src: 'product gallery' };
  return { product: null, keys: null, vkeys: null, src: 'none' };
}

export function matchTier(cat, feat, photo) {
  if (!feat) return null;
  const a = photoAssoc(cat, photo);
  const sameProd = a.product && feat.ids.some((i) => i === a.product || sameFamily(cat, a.product, i));
  // a vision tag that names a different category overrides a filename-based product guess
  const visionConflict = !!(a.vkeys && (a.vkeys.primary || []).length && feat.keys && (feat.keys.primary || []).length && !keysMatch(a.vkeys, feat.keys));
  if (sameProd && !visionConflict) return 2;
  if (a.vkeys && feat.keys && keysMatch(a.vkeys, feat.keys)) return 1;
  if (!visionConflict && a.keys && feat.keys && keysMatch(a.keys, feat.keys)) return 1;
  if (a.product || (a.keys && hasKeys(a.keys)) || (a.vkeys && hasKeys(a.vkeys))) return -1;
  return 0;
}

// every photo in the catalogue with its tier for this featured set
export function tiersFor(cat, feat) {
  const out = new Map();
  if (!feat) return out;
  for (const l of cat.lifestyle || []) out.set(l.id, matchTier(cat, feat, { id: l.id, url: l.url }));
  for (const p of cat.products || []) for (const ph of p.photos || []) out.set(ph.id, matchTier(cat, feat, { id: ph.id, url: ph.url }));
  return out;
}
export const anyMatching = (cat, feat) => { for (const t of tiersFor(cat, feat).values()) if (t >= 1) return true; return false; };
export const minTier = (feat) => (feat && feat.min != null ? feat.min : 1);

// the photo the hero is really built on (an EXT-/AI- hero is the real source photo extended)
export function heroSourceId(hero, hb) {
  const id = String((hero && hero.image_id) || '');
  if (/^(EXT|AI)-/.test(id) && hb && hb.source) return hb.source;
  return id;
}

// gate status for one email: { featured, tier, required, ok, reason }
export function heroMatchStatus(plan, cat, hb) {
  const hero = ((plan && plan.sections) || []).find((x) => x.type === 'hero');
  if (!hero || hero.variant !== 'H-A' || !hero.image) return { applies: false };
  if (hero.ai_scene && /^AI-KIT-/.test(String(hero.image_id || ''))) return { applies: false, ai_scene: true };
  if (hero.ledger || hero.studio_bg) return { applies: false, ledger: true }; // v252: hero assigned by the image ledger (scene / photo / studio) // t57 v225: the slot's own AI scene
  const feat = featuredFor(plan, cat);
  if (!feat) return { applies: false };
  const id = heroSourceId(hero, hb);
  const tier = matchTier(cat, feat, { id, url: /^(EXT|AI)-/.test(String(hero.image_id || '')) ? '' : hero.image });
  const min = minTier(feat);
  const required = min >= 1;
  const ok = tier >= min || !required;
  return { applies: true, featured: feat.ids, keys: feat.keys, tier, min, strict: !!feat.strict, product: feat.bound || null, required, ok, photo: id, flag: ok && tier < 1 ? 'no photo of the featured product or category exists: the hero shows brand imagery (flagged)' : null };
}
