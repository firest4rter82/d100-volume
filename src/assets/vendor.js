// Owner brand of a store. Portfolio stores (taffy.com also sells Licorice.com / Pretzels.com products) carry sister-brand vendors; the
// owner brand is the vendor that matches the site / brand name, else the majority vendor. Spellings of the owner's own name ("Ridge" and
// "The Ridge Wallet", "Taffy" and "Taffy.com") are the same brand, never a sister brand. Used by the scrape (which products are kept)
// and by the label API (which products cards, corners and the gift box may use).
export const vendorKey = (s) => String(s || '').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '').replace(/\.(com|co|net|org|shop|store|io|us|ca|co\.uk|com\.au)$/, '').replace(/[^a-z0-9]/g, '').replace(/^the(?=[a-z0-9]{4})/, '');
// store-merchandising product types (never a brand's own product line): cross sells, cart upsells, add-ons
export const STORE_TYPE = /\b(cross[- ]?sells?|cart[- ]?upsells?|upsells?|add[- ]?ons?)\b/i;
export function ownerVendorOf(products = [], { brand = '', site = '' } = {}) {
  const counts = new Map();
  for (const p of products || []) { const v = String((p && p.vendor) || '').trim(); if (v) counts.set(v, (counts.get(v) || 0) + 1); }
  if (!counts.size) return null;
  const b = vendorKey(brand), s = vendorKey(site);
  const match = [...counts.keys()].find((v) => { const k = vendorKey(v); return k && (k === b || k === s); })
    || [...counts.keys()].find((v) => { const k = vendorKey(v); return k.length >= 4 && ((b && (b.includes(k) || k.includes(b))) || (s && (s.includes(k) || k.includes(s)))); });
  return match || [...counts.entries()].sort((x, y) => y[1] - x[1])[0][0];
}
// true when vendor v is the owner brand under another spelling (or the same vendor)
export function sameBrandVendor(v, owner, { brand = '', site = '' } = {}) {
  const k = vendorKey(v), o = vendorKey(owner);
  if (!k || !o || k === o) return true;
  if (k.length < 4) return false;
  return [o, vendorKey(brand), vendorKey(site)].filter((x) => x && x.length >= 4).some((x) => k.includes(x) || x.includes(k));
}
