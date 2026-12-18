// t380u: CTA label cap. A button label is short by construction ("Shop Bakuchiol", never "Shop Bakuchiol Complex" in a 250px card).
// Deterministic: drop trailing words until the label fits the cap; "Shop <name>" keeps the product's first word(s); nothing left -> "Shop now".
export const CTA_MAX = 24;          // any button
export const CTA_PRODUCT_MAX = 20;  // "Shop <product name>" in a product card column
const TRAIL = /^(and|&|of|the|for|with|to|a|an|in|on)$/i;
export function capCta(label, max = CTA_MAX) {
  const s = String(label || '').replace(/\s+/g, ' ').trim();
  if (!s) return 'Shop now';
  if (s.length <= max) return s;
  const words = s.split(' ');
  while (words.length > 1 && (words.join(' ').length > max || TRAIL.test(words[words.length - 1]))) words.pop();
  let out = words.join(' ');
  const shop = /^shop$/i.test(out);
  if (shop || out.length > max || words.length < 2) return 'Shop now';
  return out;
}
// "Shop <name>" labels name a product: cap them for the narrow product-card column
export const capProductCta = (label) => (/^shop\s+\S/i.test(String(label || '').trim()) ? capCta(label, CTA_PRODUCT_MAX) : capCta(label, CTA_MAX));

// t57 v248 (the owner, Taffy): a product card's button always says "Shop Now" (never "Shop Orange" / "Shop Cinnamon Sugar ...").
// The product name already sits on the card; replaces the t470u "Shop <name>" label.
export const PRODUCT_CTA = 'Shop Now';
export function productButton() { return PRODUCT_CTA; }
export const isProductCtaOk = (label) => /^shop now$/i.test(String(label || '').replace(/\s+/g, ' ').trim());
