// t407u product identity (the owner: every product card must show THAT product: its own photo, its own name, its own price). The
// catalogue ties ids, names, prices and photos together, so this is an exact code check (no model, no render, milliseconds).
// repairIdentity runs before the first render (loop round -1) and fixes what it can from the catalogue; identityIssues is the gate
// on what is left.
const stem = (u) => decodeURIComponent(String(u || '').split('?')[0].split('/').pop() || '').toLowerCase().replace(/_[0-9a-f]{8}-[0-9a-f-]{20,}(?=\.)/, '');
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const money = (v) => { const n = Number(String(v || '').replace(/[^\d.]/g, '')); return Number.isFinite(n) && n > 0 ? n : null; };

const CAT_ID = /^PRD-\d+/i;
function walkItems(plan, fn) {
  const visit = (o, where) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) { o.forEach((x) => visit(x, where)); return; }
    if (o.product && (o.image || o.name) && CAT_ID.test(String(o.product))) fn(o, where); // t56: review items carry a product NAME, not a catalogue id
    for (const [k2, v] of Object.entries(o)) if (v && typeof v === 'object' && k2 !== 'photos' && k2 !== 'item_alts') visit(v, o.type || where);
  };
  visit((plan && plan.sections) || [], 'section');
  if (plan && plan.closing_data) visit(plan.closing_data, plan.closing || 'closing');
}
function photosOf(cat, pr, plan) {
  const own = new Set((pr.photos || []).map((x) => stem(x.url)));
  for (const l of (cat && cat.lifestyle) || []) if (l.product === pr.id) own.add(stem(l.url));
  const kit = plan && plan.kit && plan.kit.cutout; if (kit) own.add(stem(kit)); // cut-outs are made from this product's own photo
  return own;
}
const nameOk = (it, pr) => { const a = norm(it.name); return !a || a === norm(pr.name) || a === norm(pr.title) || norm(pr.title).includes(a) || a.includes(norm(pr.name)); };

export function identityIssues(plan, cat) {
  const out = [];
  const byId = new Map(((cat && cat.products) || []).map((p) => [p.id, p]));
  walkItems(plan, (it, where) => {
    const pr = byId.get(it.product);
    if (!pr) { out.push(`${where}: "${it.name || it.product}" is not in the catalogue`); return; }
    if (it.image && !photosOf(cat, pr, plan).has(stem(it.image))) out.push(`${where}: "${pr.name}" shows a photo that belongs to another product (${stem(it.image).slice(0, 40)})`);
    if (!nameOk(it, pr)) out.push(`${where}: card says "${it.name}" but the product is "${pr.name}"`);
    const ip = money(it.price), pp = money(pr.price);
    if (ip && pp && Math.abs(ip - pp) > 0.01) out.push(`${where}: "${pr.name}" shows $${ip} but the catalogue price is $${pp}`);
  });
  return [...new Set(out)];
}

// fixes from the catalogue: the product's own packshot, its real name, its real price. Returns the list of changes.
export function repairIdentity(plan, cat) {
  const fixes = [];
  const byId = new Map(((cat && cat.products) || []).map((p) => [p.id, p]));
  walkItems(plan, (it, where) => {
    const pr = byId.get(it.product); if (!pr) return;
    if (it.image && !photosOf(cat, pr, plan).has(stem(it.image))) {
      const ph = cardPhotoOf(pr, cat);
      if (ph) { fixes.push(`${where}: "${pr.name}" photo -> its own ${ph.kind || 'photo'}`); it.image = ph.url; if (ph.kind === 'packshot') it.fit = 'contain'; }
    }
    if (!nameOk(it, pr)) { fixes.push(`${where}: name "${it.name}" -> "${pr.name}"`); it.name = pr.name; }
    const ip = money(it.price), pp = money(pr.price);
    if (ip && pp && Math.abs(ip - pp) > 0.01) { fixes.push(`${where}: "${pr.name}" price $${ip} -> $${pp}`); it.price = pr.price; }
  });
  return fixes;
}import { cardPhotoOf } from '../../assets/catalogue-adapter.js';

