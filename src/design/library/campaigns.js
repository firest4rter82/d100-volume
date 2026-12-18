// Campaign emails from the welcome library (the owner t329u): each calendar send reuses a welcome-flow section plan (hero,
// products, reviews, steps, comparison, FAQ thread, founder letter) and the planner swaps products / images / copy to the
// send's theme and angle. No separate campaign templates.
export const CAMPAIGN_BASE = {
  'product-spotlight': 'welcome-5', 'edu-infographic': 'welcome-5', 'refill': 'welcome-5',
  'recipe-howto': 'welcome-4',
  'reviews': 'welcome-6', 'community': 'welcome-6',
  'comparison': 'welcome-3',
  'myth-faq': 'welcome-7',
  'founder-pick': 'welcome-2',
  'gift-guide': 'welcome-1', 'bestseller': 'welcome-1', 'pairing': 'welcome-1', 'seasonal': 'welcome-1', 'sale-hero': 'welcome-1', 'urgency': 'welcome-1',
};
export const isCampaignSlot = (s) => /^campaign-\d+$/.test(String(s || ''));
export function campaignIndex(slot) { return +String(slot).split('-')[1] - 1; }
// t358u: the body format follows the ANGLE, not just the calendar's layout label. A taste test / top-questions send is a Q&A
// (FAQ thread), a trip / origin / founder-check-in send is the founder letter, "X vs Y" is the comparison, reviews / real
// results is the proof layout. Anything else keeps the calendar layout. Returns the layout key that fits, or null.
const ANGLE_KINDS = [
  ['myth-faq', /\b(top questions?|common questions?|questions?|faq|myths?|taste test|tastes? like|how does it taste|what does it taste|honest answers?|straight answers?|worried about|what to expect)\b/i],
  ['founder-pick', /\b(trip|journey|our story|my story|my mom|mom (&|and) son|why (we|i)\b|from the founder|a note from|note from|behind the|discovery)\b/i],
  ['comparison', /\b(vs\.?|versus|compared to|better than|instead of|switch(ing)? from)\b/i],
  ['reviews', /\b(real (people|results)|reviews?|what (people|customers) say|testimonials?)\b/i],
];
export function angleKind(row = {}) {
  const text = `${row.theme || ''} ${row.angle || ''}`;
  const hit = ANGLE_KINDS.find(([, re]) => re.test(text));
  return hit ? hit[0] : null;
}
export function campaignBase(row = {}) {
  const kind = angleKind(row);
  if (kind && !['sale-hero', 'urgency'].includes(String(row.layout || ''))) return CAMPAIGN_BASE[kind];
  return CAMPAIGN_BASE[row.layout] || (row.tag === 'proof' ? 'welcome-6' : row.tag === 'moment' ? 'welcome-1' : 'welcome-5');
}
// rows: prospect.campaigns (calendar). Returns [{ slot, base, row }]
export function campaignSlots(rows = []) {
  return rows.map((row, i) => {
    const kind = angleKind(row);
    const base = campaignBase(row);
    // the row keeps its calendar layout label unless the angle moved it to another format (eyebrow + hero follow the new kind)
    const moved = !!kind && CAMPAIGN_BASE[kind] === base && CAMPAIGN_BASE[String(row.layout || '')] !== base && !['sale-hero', 'urgency'].includes(String(row.layout || ''));
    return { slot: `campaign-${i + 1}`, base, row: moved ? { ...row, layout: kind, layout_calendar: row.layout } : row };
  });
}
export function campaignJobText(c) {
  const r = c.row || {};
  return `Campaign send${r.date ? ' on ' + r.date : ''}: "${r.theme || ''}"${r.angle ? ' - ' + r.angle : ''}. Build it from the ${c.base} section plan (same sections and craft as that welcome email), with the hero, products, images and copy about this send's theme. Never "Welcome".${c.featured ? ` FEATURED PRODUCT (chosen from the product descriptions): ${c.featured.id} ${c.featured.name}${c.featured.description ? ' - ' + c.featured.description : ''}. Its id MUST be the product of the lead / spotlight / feature card, the hero photo must show it, and the copy describes ITS real benefits.` : ''}`;
}
