// t389u: a campaign's featured product ID. The send's theme + angle is tied to ONE catalogue product by reading its description (what it is,
// what it does, the benefits). That ID is authoritative for the whole email: the hero photo, the product cards, the spotlight points and the
// copy all describe THAT product. Campaigns clone a welcome email's plan (whose products are the welcome's), so the clone is retargeted here.
import { resolveCampaignProduct, sentencesOf, blurbQuality, productName, cutSentences, badBlurbs, blurbFor } from './product-copy.js';
import { productById } from './catalogue.js';
import { itemFor, sameFamily } from './planner.js';
import { repairSpacing } from '../../text-clean.js';
import { isBundleProduct, bundleAngle } from './photo-rules.js';

const NON_TEXT = /^(image|images|src|url|href|link|id|ids|product|products|image_id|photo|photos|logo|cta_href|sku|handle|layout|type|variant|kind|date|slot|motif|focus|alts)$/i;
const escRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// title-ish label for a feature point from its sentence ("Neutralizes odor on body and hair." -> "Neutralizes odor")
function pointTitle(sentence) {
  const w = String(sentence || '').replace(/[.!?]+$/, '').split(/\s+/).filter(Boolean);
  const cut = w.findIndex((x, i) => i >= 2 && /^(and|with|for|on|in|that|which|to|of|from|without|using)$/i.test(x));
  const n = Math.max(2, Math.min(4, cut > 0 ? cut : 3));
  return w.slice(0, n).join(' ').replace(/[,;:]+$/, '').replace(/^./, (c) => c.toUpperCase());
}
export function pointsFromProduct(pr, n = 3) {
  const name = productName(pr);
  const ss = sentencesOf(repairSpacing(String(pr.description || ''))).filter((x) => !blurbQuality(x, name)).map((x) => cutSentences(x, 110));
  return ss.slice(0, n).map((body) => ({ title: pointTitle(body), body }));
}

function isProductCards(sec) {
  if (!sec || !Array.isArray(sec.items) || !sec.items.length) return false;
  if (/^products-(alt|2up)$/.test(sec.type)) return true;
  // any other section whose items are product cards (name + image + product id)
  return sec.items.every((x) => x && x.product && x.name && 'image' in x);
}

// plan: one campaign's clone. Returns what changed.
export function applyCampaignProduct(plan, cat, pr) {
  const changes = [];
  const renames = [];
  const swap = (it) => {
    if (!it || it.product === pr.id) return false;
    const fresh = itemFor(cat, pr, {});
    const oldName = it.name; const cta = it.cta;
    for (const k of Object.keys(it)) delete it[k];
    Object.assign(it, fresh, cta ? { cta } : {});
    if (oldName && oldName !== fresh.name) renames.push([oldName, fresh.name]);
    return true;
  };
  for (const sec of plan.sections || []) {
    if ((sec.type === 'spotlight' || sec.type === 'callout-info')) {
      if (!sec.item) { sec.item = itemFor(cat, pr, {}); changes.push(`${sec.type}: product card added (${pr.name})`); }
      else if (swap(sec.item)) {
        const pts = pointsFromProduct(pr);
        if (pts.length && Array.isArray(sec.points)) sec.points = pts.slice(0, Math.max(sec.points.length, 3));
        changes.push(`${sec.type}: ${pr.name} (was another product)`);
      }
    } else if (isProductCards(sec)) {
      // t391u: every product-card row (products-alt, products-2up, and any items[] of packshot cards) leads with the campaign product.
      // Welcome-6 campaigns use products-2up; only treating products-alt left those sends on the welcome's products.
      const items = sec.items;
      const at = items.findIndex((x) => x && x.product === pr.id);
      if (at > 0) { const [it] = items.splice(at, 1); items.unshift(it); changes.push(`${sec.type}: ${pr.name} moved first`); }
      else if (at < 0) {
        if (items.length) {
          items[0].cta = ''; // drop a CTA written for a different product ("Shop the body" / "Shop the mist")
          swap(items[0]);
          changes.push(`${sec.type}: ${pr.name} leads (replaced ${renames.length ? renames[renames.length - 1][0] : 'the first card'})`);
        } else { items.push(itemFor(cat, pr, {})); changes.push(`${sec.type}: ${pr.name} added`); }
      }
      const seen = new Set();
      sec.items = items.filter((x) => { const k = x && (x.product || x.name); if (seen.has(k)) return false; seen.add(k); return true; });
    } else if ((sec.type === 'step-pills' || sec.type === 'steps') && Array.isArray(sec.steps)) {
      for (const st of sec.steps) if (st && st.item && st.item.product !== pr.id) swap(st.item);
    }
  }
  // text that still names a replaced product ("How to use THE UNDERARM BAR.") follows the featured product
  if (renames.length) {
    const fixStr = (v) => { let o = v; for (const [from, to] of renames) { if (!from || String(from).length < 4) continue; o = o.replace(new RegExp(escRe(from), 'gi'), (m) => (m === m.toUpperCase() && /[A-Z]/.test(m) ? String(to).toUpperCase() : to)); } return o; };
    const walk = (o) => { if (!o || typeof o !== 'object') return; for (const k of Array.isArray(o) ? o.keys() : Object.keys(o)) { const v = o[k]; if (typeof v === 'string') { if (NON_TEXT.test(String(k)) || /^(https?:)?\/\//.test(v)) continue; const c = fixStr(v); if (c !== v) { o[k] = c; changes.push(`copy follows the featured product (${String(k)})`); } } else if (v && typeof v === 'object' && !(v.product && v.name && 'image' in v)) walk(v); } };
    walk(plan.sections || []);
  }
  return changes;
}

// route hook: bind every campaign slot to its product and retarget the cloned plan. Returns { slot: { product_id, name, source, why, changes } }
export function bindCampaignProducts(plans, camps, cat) {
  const out = {};
  for (const c of camps || []) {
    const plan = plans[c.slot]; if (!plan) continue;
    const row = c.row || {};
    // t401u: the featured product chosen before planning (spread across the series) is kept, not resolved again
    const pre = c.featured && c.featured.id ? productById(cat, c.featured.id) : null;
    const res = pre ? { product: pre, source: c.featured.source || 'description match', why: c.featured.why || '', also: [] } : resolveCampaignProduct(row, cat.products || [], { brand: cat.brand || '' });
    // v261 (one bundle definition): a campaign features a bundle / gift set only when its own angle, hook or theme is about gift sets or
    // names that set; otherwise it is resolved again from the single products
    let res2 = res;
    if (res2 && isBundleProduct(res2.product, cat)) {
      const txt = [row.angle, row.hook, row.theme].filter(Boolean).join(' ');
      const named = String(res2.product.name || '').length >= 4 && txt.toLowerCase().includes(String(res2.product.name).toLowerCase());
      if (!bundleAngle(txt) && !named) res2 = resolveCampaignProduct(row, (cat.products || []).filter((x) => !isBundleProduct(x, cat)), { brand: cat.brand || '' }) || null;
    }
    if (!res2) { out[c.slot] = { product_id: null, note: 'no catalogue product could be tied to this theme / angle' }; continue; }
    const pr = res2.product; const res_ = res2;
    plan.campaign = { ...(plan.campaign || {}), date: row.date || null, theme: row.theme || null, angle: row.angle || null, product_id: pr.id, product_name: pr.name, product_why: res_.why, product_source: res_.source, also: (res_.also || []).map((x) => x.id) };
    const changes = applyCampaignProduct(plan, cat, pr);
    out[c.slot] = { product_id: pr.id, name: pr.name, source: res_.source, why: res_.why, changes };
  }
  return out;
}
export { sameFamily };

// t389u: every product blurb on a plan is a real descriptive sentence about THAT product; a question / headline / all-caps line is rewritten
// from the product's own description. Returns the list of rewrites.
export function fixPlanBlurbs(plan, cat) {
  const out = [];
  for (const { item, why } of badBlurbs(plan)) {
    const pr = productById(cat, item.product); if (!pr) continue;
    const r = blurbFor(pr, '', { brand: cat.brand || '' });
    if (r.text && r.text !== item.blurb) { out.push(`${item.name}: blurb was ${why}`); item.blurb = r.text.length > 120 ? shortOf(r.text) : r.text; }
  }
  return out;
}
const shortOf = (t) => cutSentences(t, 120);
