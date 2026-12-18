// t401u: product / review usage across the whole series (W1-W8 and the 15 campaigns). the owner: "use all the different products and
// reviews ... not the same product, same review" in every email. Campaigns clone a welcome plan, so without this pass every
// campaign repeated the welcome's 2-3 products and reviews (Ridge: the same 3 products + reviews in ~13 of 15 sends).
//
// spreadUsage walks the plans in send order with a running count per product id and review id (seeded from the batches before),
// and swaps a repeat for the least-used catalogue item that is not already in that email. Code only, no model call.
// Kept fixed: the campaign's featured product (plan.campaign.product_id), single-product spotlight / lead cards (their heading and
// points describe that product), step items (step titles can name the product) and W1 (the bestseller intro).
import { productById } from './catalogue.js';
import { itemFor } from './planner.js';
import { bundleAllowed } from './photo-rules.js';

const isProductRow = (sec) => sec && Array.isArray(sec.items) && sec.items.length >= 2 && (/^products-(alt|2up)$/.test(sec.type) || sec.items.every((x) => x && x.product && x.name && 'image' in x));
const isReviewRow = (sec) => sec && Array.isArray(sec.items) && sec.items.length && /^reviews/.test(String(sec.type)) && sec.items.every((x) => x && x.id && x.quote);
const norm = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9+ ]+/g, ' ').replace(/\s+/g, ' ').trim();
const famKey = (pr) => String(pr.family || pr.name || '').toLowerCase();

export function emptyUsage() { return { products: {}, reviews: {} }; }

// counts everything shown in a plan (all product cards, step items, spotlight items, review cards)
export function countPlan(plan, u) {
  for (const sec of (plan && plan.sections) || []) {
    const items = [...(sec.items || []), ...((sec.steps || []).map((x) => x && x.item).filter(Boolean)), ...(sec.item ? [sec.item] : [])];
    for (const it of items) {
      if (it && it.product && !it.quote) u.products[it.product] = (u.products[it.product] || 0) + 1;
      if (it && it.id && it.quote) u.reviews[it.id] = (u.reviews[it.id] || 0) + 1;
    }
  }
  return u;
}

function reviewProductItem(cat, r) {
  const rp = String(r.product || '').toLowerCase();
  if (!rp) return null;
  const pr = (cat.products || []).find((p) => { const n = String(p.family || p.name || '').toLowerCase(); return n && (rp.includes(n) || n.includes(rp)); });
  return pr ? itemFor(cat, pr, {}) : null;
}

// plans: { slot: plan }, order: slots in send order, seed: usage from earlier batches. Returns { usage, changes }.
export function spreadUsage(plans, order, cat, seed = null, { skip = ['welcome-1'] } = {}) {
  const u = seed && seed.products ? JSON.parse(JSON.stringify(seed)) : emptyUsage();
  const changes = [];
  const products = (cat.products || []);
  const reviews = (cat.reviews || []);
  const catNames = [...new Set(products.map((x) => norm(x.family || x.name)).filter(Boolean))];
  for (const slot of order) {
    const plan = plans[slot]; if (!plan) continue;
    if (skip.includes(slot)) { countPlan(plan, u); continue; }
    const featured = plan.campaign && plan.campaign.product_id;
    const bundleOk = bundleAllowed(plan, { id: '\u0000', name: '\u0000' }); // theme / angle about gifting or bundles
    // what this email already shows that will not be swapped (featured, spotlight/lead cards, step items)
    const inEmail = new Set(); const famIn = new Set(); const revIn = new Set();
    const spotlight = (plan.sections || []).some((x) => x.type === 'spotlight' || x.type === 'callout-info');
    const emailNames = [...new Set((plan.sections || []).flatMap((x) => [...(x.items || []), ...(x.item ? [x.item] : [])]).filter((x) => x && x.product && !x.quote).map((x) => { const pr = productById(cat, x.product); return pr ? norm(pr.family || pr.name) : ''; }).filter(Boolean))];
    const note = (pr) => { inEmail.add(pr.id); famIn.add(famKey(pr)); };
    for (const sec of plan.sections || []) {
      if (sec.item && sec.item.product) { const pr = productById(cat, sec.item.product); if (pr) note(pr); }
      for (const st of sec.steps || []) if (st && st.item) { const pr = productById(cat, st.item.product); if (pr) note(pr); }
      if (Array.isArray(sec.items) && sec.items.length === 1 && sec.items[0] && sec.items[0].product) { const pr = productById(cat, sec.items[0].product); if (pr) note(pr); }
    }
    if (featured) { const pr = productById(cat, featured); if (pr) note(pr); }
    for (const sec of plan.sections || []) {
      if (isProductRow(sec)) {
        sec.items.forEach((it, i) => {
          const pr = productById(cat, it.product);
          if (!pr) return;
          if (pr.id === featured) return;
          const used = u.products[pr.id] || 0;
          // t57 v245 (the owner t496u): bundles / gift boxes never fill a generic card unless this email is about gifting or bundles
          const pool = products.filter((x) => !inEmail.has(x.id) && !famIn.has(famKey(x)) && !x.no_clean_photo && !(x.bundle && !bundleOk));
          pool.sort((a, b) => (u.products[a.id] || 0) - (u.products[b.id] || 0) || products.indexOf(a) - products.indexOf(b));
          const alt = pool[0];
          // t57 v245: a bundle already sitting in a generic card is swapped for a non-bundle even when it is not a repeat
          const bundleHere = pr.bundle && !bundleOk && alt && !alt.bundle;
          if (alt && ((u.products[alt.id] || 0) < used || bundleHere)) {
            const fresh = itemFor(cat, alt, {});
            sec.items[i] = fresh; note(alt);
            changes.push(`${slot}: ${pr.name}${pr.sub ? ' (' + pr.sub + ')' : ''} -> ${alt.name}${alt.sub ? ' (' + alt.sub + ')' : ''} (shown ${used}x before)`);
          } else note(pr);
        });
        // a row must not show the same product family twice after swaps
        const seenF = new Set();
        sec.items = sec.items.filter((x) => { const pr = productById(cat, x.product); const f = pr ? famKey(pr) : x.product; if (seenF.has(f)) return false; seenF.add(f); return true; });
      } else if (isReviewRow(sec)) {
        sec.items.forEach((r, i) => {
          const used = u.reviews[r.id] || 0;
          const len = String(r.quote || '').length;
          // same length band so the section design still fits (short cards stay short, long story quotes stay long)
          const fits = (x) => Math.abs(x.quote.length - len) <= Math.max(60, len * 0.6);
          const base = reviews.filter((x) => !revIn.has(x.id) && !sec.items.some((y) => y.id === x.id) && fits(x) && x.tidy !== false);
          // replacement order: another review of the same product, then a review of a product this email shows, then of any product
          // in the catalogue. Never a review of a product the brand's catalogue here does not carry (Ridge: "wall charger set" in a
          // power-bank email). In a product spotlight email the reviews stay on that product or are left as they are.
          const rp = norm(r.product);
          const tier = (x) => { const xp = norm(x.product); if (rp && xp === rp) return 0; if (spotlight) return 9; if (xp && emailNames.some((n) => xp.includes(n) || n.includes(xp))) return 1; if (xp && catNames.some((n) => xp.includes(n) || n.includes(xp))) return 2; if (!xp) return 3; return 9; };
          const pool = base.filter((x) => tier(x) < 9);
          pool.sort((a, b) => tier(a) - tier(b) || (u.reviews[a.id] || 0) - (u.reviews[b.id] || 0) || reviews.indexOf(a) - reviews.indexOf(b));
          const alt = pool[0];
          if (alt && (u.reviews[alt.id] || 0) < used) {
            const next = { ...alt };
            if ('item' in r) next.item = reviewProductItem(cat, alt);
            sec.items[i] = next; revIn.add(alt.id);
            changes.push(`${slot}: review ${r.id} -> ${alt.id} (shown ${used}x before)`);
          } else revIn.add(r.id);
        });
      }
    }
    countPlan(plan, u);
  }
  return { usage: u, changes };
}

// A product card shows one of that product's own photos (strict catalogue). Plans made before the switch (or by a planner that picked a
// shared gallery shot) can carry another variant's photo: Ridge's "San Francisco Giants" card showed the Patriots back shot.
export function fixCardPhotos(plans, cat) {
  const out = [];
  for (const [slot, plan] of Object.entries(plans || {})) for (const sec of (plan && plan.sections) || []) {
    const items = [...(sec.items || []), ...((sec.steps || []).map((x) => x && x.item).filter(Boolean)), ...(sec.item ? [sec.item] : [])];
    for (const it of items) {
      if (!it || !it.product || it.quote || !it.image) continue;
      const pr = productById(cat, it.product); if (!pr) continue;
      const own = (pr.photos || []).some((ph) => ph.url === it.image || (it.image_id && ph.id === it.image_id));
      if (own) continue;
      const fresh = itemFor(cat, pr, {});
      if (fresh.image && fresh.image !== it.image) { out.push(`${slot}: ${pr.name}${pr.sub ? ' (' + pr.sub + ')' : ''} card photo ${it.image_id || 'unknown'} -> ${fresh.image_id}`); it.image = fresh.image; it.image_id = fresh.image_id; it.alts = fresh.alts; }
    }
  }
  return out;
}

// coverage summary for status / QA: how many catalogue products and reviews the series showed at least once
export function usageSummary(u, cat) {
  const np = (cat.products || []).length, nr = (cat.reviews || []).length;
  const sp = Object.keys(u.products || {}).filter((id) => (cat.products || []).some((p) => p.id === id)).length;
  const sr = Object.keys(u.reviews || {}).length;
  const maxP = Math.max(0, ...Object.values(u.products || {}));
  const maxR = Math.max(0, ...Object.values(u.reviews || {}));
  return { products_shown: `${sp}/${np}`, reviews_shown: `${sr}/${nr}`, most_repeated_product: maxP, most_repeated_review: maxR };
}
