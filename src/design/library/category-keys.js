// t380u: product category keys. A hero / product association must never rest on a brand-wide guess: every product and every
// scene photo carries the category keys read from its Shopify type / category / collections / tags / title (and, for a
// scene photo with no owning product, the vision tag the image ranker returned). Pure text, no imports.
//   PRIMARY keys name WHAT the product is for or worn on (lip, hair, eye ...), SECONDARY keys name its form (serum, scrub ...).
//   A "type:<normalised Shopify type>" key is added too, so non-beauty catalogues (wallets, cases, chargers) match by type.
const PRIMARY = {
  lip: /\blips?\b/, hair: /\b(hair|scalp|shampoo|conditioner|curl)\b/, eye: /\b(eyes?|lash|brow)\b/, hand: /\bhands?\b/, foot: /\b(foot|feet)\b/,
  nail: /\bnails?\b/, body: /\b(body|bath|shower)\b/, face: /\b(face|facial|cleanser|toner|moisturi[sz]er)\b/, deo: /\bdeodorant|antiperspirant\b/,
  sun: /\b(sunscreen|spf|sun ?care)\b/, intimate: /\b(intimate|feminine)\b/, wallet: /\bwallets?\b/, bag: /\b(bags?|backpack|tote)\b/, case: /\b(phone )?cases?\b/,
  charger: /\b(charger|power ?bank|cable)\b/, shoe: /\b(shoes?|sneakers?|boots?)\b/, shirt: /\b(t-?shirts?|tee|hoodie|jacket|shirt)\b/, coffee: /\bcoffee\b/, tea: /\btea\b/,
  supplement: /\b(supplements?|capsules?|gummies|multivitamins?)\b/, candle: /\bcandles?\b/, pet: /\b(dog|cat|pet)\b/,
};
const SECONDARY = {
  serum: /\b(serum|elixir)\b/, oil: /\boils?\b/, scrub: /\b(scrub|exfoliat\w*|polish)\b/, balm: /\b(balm|salve)\b/, mask: /\bmasks?\b/, cream: /\b(cream|lotion|moisturi[sz]er)\b/,
  cleanse: /\b(cleans\w*|wash)\b/, soap: /\bsoaps?\b/, set: /\b(sets?|kit|duo|bundle|collection)\b/,
};
const norm = (s) => ' ' + String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
const sing = (w) => w.replace(/ies$/, 'y').replace(/(ss)$/, '$1').replace(/s$/, '');
export function categoryKeys(...texts) {
  const t = norm(texts.flat().filter(Boolean).join(' '));
  const primary = Object.keys(PRIMARY).filter((k) => PRIMARY[k].test(t));
  const secondary = Object.keys(SECONDARY).filter((k) => SECONDARY[k].test(t));
  return { primary, secondary };
}
// keys of a catalogue product from the Shopify JSON fields kept by the scrape (type, category, collections, tags) + its title
export function productKeys(pr = {}) {
  const typeStr = [pr.type, pr.category].filter(Boolean).join(' ');
  const k = categoryKeys(pr.title || pr.name, typeStr, (pr.collections || []).join(' '), (pr.tags || []).join(' '));
  const types = [pr.type, pr.category].filter(Boolean).map((x) => 'type:' + norm(x).trim().split(' ').map((w, i, a) => (i === a.length - 1 ? sing(w) : w)).join(' ')).filter((x) => x.length > 5 && !/^type:(default|product|all|none|other)$/.test(x));
  return { primary: [...new Set([...k.primary, ...types])], secondary: k.secondary };
}
// two key sets match on a shared PRIMARY key; only when neither side has any primary key do the secondary keys decide
export function keysMatch(a, b) {
  if (!a || !b) return false;
  const pa = a.primary || [], pb = b.primary || [];
  if (pa.length || pb.length) return pa.some((x) => pb.includes(x));
  return (a.secondary || []).some((x) => (b.secondary || []).includes(x));
}
export const hasKeys = (k) => !!k && ((k.primary || []).length > 0 || (k.secondary || []).length > 0);
