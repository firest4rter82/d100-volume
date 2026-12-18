// t408u speed: product photo pre-flight. The loop used to find a bad card photo (lifestyle scene, split collage, cropped product)
// only after rendering the whole email, then try the next photo with another full render (YMT: up to 9 renders per email, 57
// failed product_image_match checks in one welcome flow, ~7 minutes). Here every photo of every product the plans show is checked
// ONCE, in one page, by the same in-page tests (page.js .tile checks), and each card gets its product's first passing photo before
// any email is rendered. Products with no passing photo are left for the loop (it swaps the product).
import { _x } from './sections.js';
import { auditStem } from '../../assets/catalogue-adapter.js';
import { LIB_PAGE_SRC } from './page.js';
import { descriptiveBlurb } from './product-copy.js';
import { PRODUCT_CTA } from './cta-label.js';
import { isBundleProduct, bundleAllowed, renameProductInPlan } from './photo-rules.js';

const stem = (u) => String(u || '').split('?')[0];
// t57 v225 (Rhode: Lucia S.'s Salty Tan review labelled CAFFEINE RESET): product items that belong to a review
export function reviewItemSet(plan) {
  const set = new Set();
  const visit = (o, inRev) => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) { o.forEach((x) => visit(x, inRev)); return; } const rev = inRev || (typeof o.quote === 'string' && o.quote.length > 0); if (rev && o.product && o.image) set.add(o); for (const [k2, v] of Object.entries(o)) if (v && typeof v === 'object' && k2 !== 'photos') visit(v, rev); };
  visit(plan && plan.sections, false);
  return set;
}
export function preflightItems(plans) {
  const items = [];
  const visit = (o) => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) { o.forEach(visit); return; } if (o.product && o.image) items.push(o); for (const [k2, v] of Object.entries(o)) if (v && typeof v === 'object' && k2 !== 'photos') visit(v); };
  for (const p of Object.values(plans || {})) visit(p && p.sections);
  return items;
}
// the check page: one .tile per photo, data-pid "<product>#<photo index>"
export function preflightHtml(ctx, cat, pids) {
  const tiles = [];
  for (const pid of pids) {
    const pr = ((cat && cat.products) || []).find((p) => p.id === pid); if (!pr) continue;
    (pr.photos || []).slice(0, 4).forEach((ph, i) => tiles.push(`<div style="display:inline-block;width:120px;margin:4px;vertical-align:top;">${_x.tile(ctx, { product: `${pid}#${i}`, image: ph.url, name: pr.name, href: '#' }, 120)}</div>`));
  }
  const k = ctx.k;
  const data = JSON.stringify({ ink: k.ink, paper: k.paper, pop: k.pop, palette: [k.paper, k.sand, k.ink].filter(Boolean), brandPalette: [k.paper, k.ink].filter(Boolean) }).replace(/</g, '\\u003c');
  return `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:${k.paper};"><table class="email" width="600" style="width:600px;"><tr><td data-sec="products">${tiles.join('')}</td></tr></table><script type="application/json" id="lib-data">${data}</script><script>${LIB_PAGE_SRC}</script></body></html>`;
}
// verdicts: { pid: { pass: [urls in order, strict packshots first], fail: [urls] } }
export function readVerdicts(cat, tileChecks) {
  const out = {};
  for (const t of tileChecks || []) {
    const [pid, idx] = String(t.pid || '').split('#'); const pr = ((cat && cat.products) || []).find((p) => p.id === pid); const ph = pr && (pr.photos || [])[+idx];
    if (!ph) continue;
    const v = (out[pid] = out[pid] || { strict: [], ok: [], fail: [] });
    // v242: a back-of-pack photo never passes
    if (t.split || !t.studio || t.cut || t.back || ph.view === 'back') v.fail.push(ph.url); else if (t.tier === 1) v.strict.push(ph.url); else v.ok.push(ph.url);
  }
  // rebuild: the label API's photo order stays the ranking; the pixel check only removes failing photos (strict / ok keep that order)
  for (const [pid, v] of Object.entries(out)) { const pr = ((cat && cat.products) || []).find((p) => p.id === pid); const at = (u) => ((pr && pr.photos) || []).findIndex((x) => x.url === u); v.pass = [...v.strict, ...v.ok].sort((x, y) => at(x) - at(y)); }
  return out;
}
// swap failing card photos to the product's first passing photo; a product with no passing photo is swapped for another
// product that has one (same family first, never one already on that email). Returns the changes.
export function applyVerdicts(plans, verdicts, cat = null) {
  const fixes = [];
  const good = (pid) => verdicts[pid] && verdicts[pid].pass.length;
  for (const plan of Object.values(plans || {})) {
    const items = preflightItems({ x: plan });
    const inReview = reviewItemSet(plan);
    const single = new Set(((plan && plan.sections) || []).map((s) => s && s.item).filter(Boolean)); // t469u
    const onEmail = new Set(items.map((x) => x.product));
    for (const it of items) {
      const v = verdicts[it.product]; if (!v) continue;
      if (v.pass.some((u) => stem(u) === stem(it.image))) continue;
      if (!v.fail.some((u) => stem(u) === stem(it.image))) continue; // not checked (e.g. a kit cut-out): leave it
      if (v.pass.length) { fixes.push(`${it.name || it.product}: photo ${stem(it.image).split('/').pop().slice(0, 40)} -> ${stem(v.pass[0]).split('/').pop().slice(0, 40)}`); it.image = v.pass[0]; it.fit = 'contain'; continue; }
      if (inReview.has(it)) { fixes.push(`${it.name || it.product}: review card kept on its own product (no other product swapped in)`); continue; } // t57 v225
      if (single.has(it)) { fixes.push(`${it.name || it.product}: single-product section kept on its own product (no clean photo; not swapped)`); continue; } // t469u
      const prods = ((cat && cat.products) || []);
      const me = prods.find((p) => p.id === it.product) || {};
      const alt = prods.filter((p) => good(p.id) && !onEmail.has(p.id) && !p.merch && (!isBundleProduct(p, cat) || bundleAllowed(plan, p))) /* v261: never a bundle unless the email is about it */.sort((a, b) => ((b.family && b.family === me.family) ? 1 : 0) - ((a.family && a.family === me.family) ? 1 : 0))[0];
      if (!alt) continue;
      fixes.push(`${it.name || it.product} (no clean photo) -> ${alt.name}`);
      onEmail.add(alt.id);
      const oldName = it.name || ((prods.find((p) => p.id === it.product) || {}).name) || '';
      // t469u (Joe test: Baratza grinder card kept the Miir canister's eyebrow + blurb): the swapped-in product brings its own copy
      const ph = (alt.photos || []).find((x) => stem(x.url) === stem(verdicts[alt.id].pass[0]));
      Object.assign(it, { product: alt.id, name: alt.name, sub: alt.sub || '', price: alt.price, compare_at: alt.compare_at || '', href: alt.url, image: verdicts[alt.id].pass[0], image_id: ph ? ph.id : '', fit: 'contain', eyebrow: '', blurb: descriptiveBlurb(alt, { brand: (cat && cat.brand) || '' }), cta: PRODUCT_CTA }); // v259: product buttons say "Shop Now"
      renameProductInPlan(plan, oldName, alt.name); // v261: the heading above the card names the swapped-in product
    }
  }
  return fixes;
}
// run on an open Browser Rendering page. Returns { checked, fixes, no_good: [pids], ms }
export async function photoPreflight(page, ctx, cat, plans) {
  const t0 = Date.now();
  const items = preflightItems(plans);
  const shown = [...new Set(items.map((x) => x.product))];
  // plus up to 12 more catalogue products, so a product with no clean photo can be swapped for one that has
  const pids = [...shown, ...((cat && cat.products) || []).filter((p) => (p.photos || []).length && !shown.includes(p.id)).slice(0, 12).map((p) => p.id)];
  if (!pids.length) return { checked: 0, fixes: [], no_good: [], ms: 0 };
  await page.setViewport({ width: 600, height: 1000, deviceScaleFactor: 1 });
  await page.setContent(preflightHtml(ctx, cat, pids), { waitUntil: 'load', timeout: 28000 }).catch(() => { });
  try { await page.evaluate('Promise.race([window.__libReady || Promise.resolve(), new Promise(r => setTimeout(r, 20000))])'); } catch (e) { }
  let qa = null; try { qa = await page.evaluate('window.__libQa || null'); } catch (e) { }
  const verdicts = readVerdicts(cat, qa && qa.tile_checks);
  // t57 v259 (audit #2): the measured card-worthy front shots become the single source of truth for every later card swap
  // (photo rules, card QA, the loop's replace pass). A product that was checked and has none maps to [] (never used in a card swap).
  if (cat && Object.keys(verdicts).length) cat.card_verified = { ...(cat.card_verified || {}), ...Object.fromEntries(Object.entries(verdicts).map(([pid, v]) => [pid, v.pass.filter((u) => !(cat.back_images && cat.back_images.has && cat.back_images.has(u)) && !(cat.hero_ready && cat.hero_ready.has && cat.hero_ready.has(auditStem(u))) /* v260 CARD-PACK: never a scene */)])) };
  const fixes = applyVerdicts(plans, verdicts, cat);
  const checked = (qa && qa.tile_checks || []).length;
  // nothing in the catalogue passes (YMT: loose tea in scenes, no studio packshots): retrying photos cannot help, so the card-photo
  // gate is advisory for these emails (no re-renders); the image kit's cut-outs are the real fix
  // t414u: none only when the tile check passed nothing AND the catalogue has no photo classed as a packshot
  const catPack = ((cat && cat.products) || []).some((p) => (p.photos || []).some((ph) => ph && ph.kind === 'packshot'));
  const none = checked > 0 && !Object.values(verdicts).some((v) => v.pass.length) && !catPack;
  if (none) for (const pl of Object.values(plans)) if (pl) pl.qa_packshots_none = true;
  return { checked, fixes, no_good: Object.entries(verdicts).filter(([, v]) => !v.pass.length).map(([pid]) => pid), packshots_none: none, ms: Date.now() - t0 };
}
