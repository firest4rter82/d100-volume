// t57 v251/v252 (the owner t566u): category -> a natural setting for a product-only hero scene. The product is never placed somewhere a
// customer would not keep or use it: beauty / skincare / body care at a bathroom sink or vanity (NEVER a kitchen), coffee at a cafe
// table, snacks and food in natural food settings, and so on. Each category has several settings so the 4 scenes of one gift differ.
// Matching reads the product's own category / title / type FIRST; the brand description is only used when those match nothing
// (Kaia Naturals got a kitchen in the v251 test because a description word matched a food row first).
const S = (scene, bg) => ({ scene, bg });
export const SCENES = [
  { id: 'skincare', re: /serum|cream|moisturi[sz]er|cleanser|skin ?care|lotion|balm|spf|sunscreen|face mask|toner|lip (balm|oil|treatment|tint)|body (wash|oil|butter|lotion)|soap|deodorant|scrub|exfoliat|retinol|beauty|cosmetic|natural care|bath/i, kind: 'beauty',
    alts: [S('on the edge of a clean white bathroom sink beside a folded white towel and a small green plant, in soft daylight.', 'a softly blurred bright bathroom with white tiles'),
      S('on a marble bathroom vanity top with a small ceramic dish and a sprig of eucalyptus beside the product, in soft morning light.', 'a softly blurred bathroom mirror and window glow'),
      S('on a light wooden bathroom shelf with rolled white towels and a small plant beside the product, in calm daylight.', 'a softly blurred spa-like bathroom'),
      S('on a stone tray beside a bathtub edge with a folded linen towel, in soft natural light.', 'a softly blurred calm bathroom with window light')] },
  { id: 'makeup', re: /makeup|mascara|lipstick|foundation|blush|concealer|eyeshadow|palette|nail polish|fragrance|perfume|cologne/i, kind: 'beauty',
    alts: [S('on a clean marble vanity top in soft daylight with a small dish and a single flower stem beside the product.', 'a softly blurred bright dressing room'),
      S('on a white dressing table beside a round mirror base and a small tray, in soft window light.', 'a softly blurred bright bedroom vanity'),
      S('on a bathroom vanity beside the sink with a folded hand towel, in soft daylight.', 'a softly blurred bright bathroom')] },
  { id: 'hair', re: /hair|shampoo|conditioner|scalp|brush|comb/i, kind: 'beauty',
    alts: [S('on a bathroom shelf with a rolled towel beside the product, in soft daylight.', 'a softly blurred bright bathroom'),
      S('on the edge of a white bathtub beside a folded towel, in soft natural light.', 'a softly blurred calm bathroom'),
      S('on a marble vanity beside the sink, in soft morning light.', 'a softly blurred bathroom mirror and window glow')] },
  { id: 'hot-drink', re: /coffee|espresso|\btea\b|teas\b|matcha|chai|cocoa|latte|cold brew|beans?\b|roast/i, kind: 'drink',
    alts: [S('on a wooden cafe table beside a window in soft morning light, with a ceramic cup and saucer of the drink beside the product.', 'a softly blurred warm cafe interior with window glow'),
      S('on a light kitchen counter in morning light beside a pour-over coffee set and a mug of the drink.', 'a softly blurred bright kitchen with a window'),
      S('on a small marble cafe table with a cup of the drink and a croissant on a plate beside the product.', 'a softly blurred bustling cafe in warm light'),
      S('on a cosy wooden breakfast table with a steaming mug of the drink and a folded newspaper beside the product.', 'a softly blurred cosy home in morning light')] },
  { id: 'breakfast', re: /oat|granola|cereal|muesli|porridge|breakfast|protein (bar|oats)|yogh?urt|pancake|waffle/i, kind: 'food',
    alts: [S('on a light stone kitchen counter in warm morning window light, a ceramic bowl of the food and a small jug beside the product.', 'a softly blurred bright airy kitchen with a window'),
      S('on a wooden breakfast table with a bowl of the food topped with fresh berries beside the product, in morning light.', 'a softly blurred sunny dining nook'),
      S('on a linen-covered table beside a glass of milk and a spoon, in soft morning light.', 'a softly blurred calm kitchen')] },
  { id: 'cold-drink', re: /soda|juice|kombucha|sparkling|lemonade|energy drink|beverage|\bdrinks?\b|milk|cider|beer|wine|spirit|seltzer|hydration/i, kind: 'drink',
    alts: [S('on a sunlit outdoor table with a tall glass of the drink with ice beside the product.', 'a softly blurred sunny patio with greenery'),
      S('on a light kitchen counter with a glass of the drink and sliced citrus beside the product, in bright daylight.', 'a softly blurred bright kitchen'),
      S('on a picnic blanket in a park with a glass of the drink beside the product, in warm afternoon light.', 'a softly blurred green park')] },
  { id: 'snack', re: /jerky|snack|chips|crisps|\bnuts?\b|trail mix|popcorn|crackers|pretzel|dried fruit|\bbars?\b|meat stick/i, kind: 'food',
    alts: [S('on a rustic wooden table with a small wooden board and a few of the snacks beside the product, as for a casual afternoon snack.', 'a softly blurred cosy kitchen or cabin interior'),
      S('on a picnic blanket outdoors with a few of the snacks on a small plate beside the product, in warm afternoon light.', 'a softly blurred green park'),
      S('on a flat rock at a scenic hiking spot with a small backpack strap and a few of the snacks beside the product, in golden light.', 'a softly blurred mountain trail view'),
      S('on a wooden counter beside a small bowl of the snacks and a cold drink, in warm light.', 'a softly blurred warm kitchen')] },
  { id: 'sweet', re: /candy|taffy|chocolate|caramel|sweets?|\bgum\b|gummies|toffee|lollipop|marshmallow|dessert|cookie|brownie|fudge/i, kind: 'food',
    alts: [S('on a pastel-coloured table with a few of the sweets beside the product and a small glass of lemonade.', 'a softly blurred sunlit window and garden haze'),
      S('on a wooden table with a small bowl of the sweets and a cup of cocoa beside the product, in warm light.', 'a softly blurred cosy living room'),
      S('on a light marble counter with a few of the sweets on a small plate beside the product.', 'a softly blurred bright kitchen')] },
  { id: 'pantry', re: /pasta|sauce|spice|seasoning|olive oil|vinegar|honey|syrup|\bjam\b|flour|\brice\b|soup|\bsalt\b|condiment|noodle|ramen|baking/i, kind: 'food',
    alts: [S('on a kitchen counter with a wooden board, a few fresh ingredients and a linen cloth beside the product.', 'a softly blurred warm kitchen with window light'),
      S('on a rustic dining table beside a plated dish made with the product, in warm evening light.', 'a softly blurred cosy dining room'),
      S('on an open pantry shelf with a few jars and fresh herbs beside the product, in soft daylight.', 'a softly blurred bright kitchen')] },
  { id: 'supplement', re: /supplement|vitamin|capsule|collagen|probiotic|creatine|protein powder|electrolyte|wellness|greens powder|gummy vitamins/i, kind: 'wellness',
    alts: [S('on a clean kitchen counter beside a glass of water and a small bowl of fresh fruit, in morning light.', 'a softly blurred bright kitchen'),
      S('on a bathroom shelf beside a glass of water and a small plant, in soft daylight.', 'a softly blurred bright bathroom'),
      S('on a gym bench beside a shaker bottle and a towel, in bright light.', 'a softly blurred bright gym')] },
  { id: 'baby', re: /baby|infant|toddler|formula|kids|little explorer|nursery/i, kind: 'family',
    alts: [S('on a light wooden nursery shelf beside a soft toy and a folded muslin cloth, in soft daylight.', 'a softly blurred bright nursery'),
      S('on a kitchen counter beside a baby bottle and a small bowl, in soft morning light.', 'a softly blurred bright family kitchen')] },
  { id: 'apparel', re: /shirt|\btee\b|hoodie|sweater|jacket|dress|pants|jeans|\bsocks?\b|\bhat\b|\bcap\b|beanie|apparel|clothing|leggings|shorts|swim/i, kind: 'style',
    alts: [S('folded neatly on a pale wooden shelf in soft daylight with a small plant beside the product.', 'a softly blurred airy bedroom or boutique wall'),
      S('laid on a made bed with a linen throw beside the product, in soft morning light.', 'a softly blurred calm bedroom')] },
  { id: 'accessory', re: /jewel|\bring\b|necklace|bracelet|earring|watch|wallet|\bbag\b|backpack|sunglass|\bbelt\b|accessor/i, kind: 'style',
    alts: [S('on a marble or linen-covered dresser top in soft daylight with a small dish beside the product.', 'a softly blurred calm bedroom'),
      S('on a wooden entryway console beside a small vase, in warm daylight.', 'a softly blurred bright hallway')] },
  { id: 'home', re: /candle|decor|blanket|pillow|towel|vase|diffuser|kitchenware|cookware|\bpan\b|\bpot\b|\bmug\b|tumbler|drinkware|cleaning|laundry/i, kind: 'home',
    alts: [S('on a living-room shelf or coffee table in warm natural light with a small plant beside the product.', 'a softly blurred cosy living room'),
      S('on a clean kitchen counter in bright daylight beside a small plant.', 'a softly blurred bright kitchen')] },
  { id: 'pet', re: /\bpets?\b|\bdogs?\b|\bcats?\b|puppy|kitten|chew/i, kind: 'pet',
    alts: [S('on a tidy floor corner next to a pet bed in warm daylight, with a food bowl beside the product.', 'a softly blurred bright living room'),
      S('on a wooden porch step beside a leash and a ball, in warm afternoon light.', 'a softly blurred garden')] },
  { id: 'gear', re: /tech|gadget|charger|cable|phone|headphone|speaker|camera|\btool\b|knife|outdoor|camp|fitness|\bgym\b|yoga|bike/i, kind: 'gear',
    alts: [S('on a tidy wooden desk in afternoon light with a notebook and a small plant beside the product.', 'a softly blurred bright home office'),
      S('on a flat rock outdoors in golden light beside a folded jacket.', 'a softly blurred mountain view')] },
];
export const DEFAULT_SCENE = { id: 'default', kind: 'other', scene: 'on a tidy wooden surface in a calm, bright room in soft natural light with one small plant beside the product.', bg: 'a softly blurred bright room with window light' };
const KITCHEN = /kitchen|counter|pantry|breakfast|dining/i;
// sceneFor(text, variant, { primary }) -> { id, kind, scene, bg }. primary (category + title + type) wins over the brand text.
export function sceneFor(text = '', variant = 0, { primary = null } = {}) {
  const tries = primary ? [String(primary || ''), String(text || '')] : [String(text || '')];
  let hit = null;
  for (const t of tries) { hit = SCENES.find((s) => s.re.test(t)); if (hit) break; }
  if (!hit) return DEFAULT_SCENE;
  const alts = hit.kind === 'beauty' ? hit.alts.filter((a) => !KITCHEN.test(a.scene + ' ' + a.bg)) : hit.alts; // beauty never in a kitchen
  const a = alts[Math.abs(variant | 0) % alts.length];
  return { id: hit.id + (variant ? '-' + (Math.abs(variant | 0) % alts.length) : ''), kind: hit.kind, scene: a.scene, bg: a.bg };
}
