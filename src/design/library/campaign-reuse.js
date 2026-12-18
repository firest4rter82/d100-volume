// Campaign emails from the welcome library plans (the owner t348u: "we can use the same structures again, just templatize the
// bodies from the welcome emails ... hero sections could all be a little different"). Each send clones its welcome base plan
// and only the hero copy (kicker / headline / sub) changes to the send's theme and angle. Welcome wording ("Welcome ...") is
// never kept in a campaign hero.
const clean = (s) => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function headlineFromTheme(theme) {
  const t = clean(theme).replace(/[.!]+$/, '');
  if (!t) return '';
  const words = t.split(/\s+/);
  if (words.length <= 4) return esc(t.toUpperCase()) + '.';
  const mid = Math.ceil(words.length / 2);
  return `${esc(words.slice(0, mid).join(' ').toUpperCase())}<br>${esc(words.slice(mid).join(' ').toUpperCase())}.`;
}

// Eyebrow per campaign angle (layout key from the calendar); falls back to the send date.
const EYEBROW = {
  seasonal: 'This season', 'founder-pick': 'From the founder', 'edu-infographic': 'Inside the product', reviews: 'What people say',
  'recipe-howto': 'How to use it', comparison: 'Side by side', 'product-spotlight': 'Spotlight', urgency: 'Heads up',
  'myth-faq': 'Straight answers', community: 'Our community', pairing: 'Make it a habit', 'sale-hero': 'Shop the edit',
};
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const eyebrowFor = (row) => {
  const e = EYEBROW[String(row.layout || '').toLowerCase()];
  if (e) return e;
  const m = String(row.date || '').match(/^\d{4}-(\d{2})-(\d{2})/);
  return m ? `${MONTHS[+m[1] - 1]} ${+m[2]}` : '';
};
// Hero styling variants (t351u): each campaign gets its own layout/crop (photo height), headline treatment (line split +
// accent line) and eyebrow, chosen deterministically from its position and angle so a calendar never repeats one hero look.
// Only options the hero section already supports: image_h, headline_html split, accent colour, kicker. No extra AI call.
export const HERO_STYLES = [
  { h: 440, split: 'half', accent: true },
  { h: 500, split: 'last', accent: false },
  { h: 400, split: 'three', accent: true },
  { h: 470, split: 'half', accent: false },
  { h: 520, split: 'last', accent: true },
];
function splitHeadline(theme, mode) {
  const t = clean(theme).replace(/[.!]+$/, ''); if (!t) return '';
  const w = t.toUpperCase().split(/\s+/);
  if (w.length <= 2) return esc(w.join(' ')) + '.';
  let lines;
  if (mode === 'last') lines = [w.slice(0, -1).join(' '), w[w.length - 1]];
  else if (mode === 'three' && w.length >= 5) { const a = Math.ceil(w.length / 3), b = Math.ceil((w.length - a) / 2); lines = [w.slice(0, a).join(' '), w.slice(a, a + b).join(' '), w.slice(a + b).join(' ')]; }
  else { const mid = Math.ceil(w.length / 2); lines = [w.slice(0, mid).join(' '), w.slice(mid).join(' ')]; }
  return lines.map(esc).join('<br>') + '.';
}
// t356u: founder campaigns rotate across the library's founder-note variants so they never all look the same
export const FOUNDER_VARIANTS = ['FN-INLINE', 'FN-SIGNED', 'FN-CARD'];
export function campaignsFromWelcome(basePlans, camps, offer = {}, opts = {}) {
  const plans = {};
  let n = opts.styleOffset || 0, fn = 0;
  for (const c of camps) {
    const style = HERO_STYLES[(n++ + (String((c.row || {}).layout || '').length % 2)) % HERO_STYLES.length];
    const src = basePlans[c.base] || basePlans['welcome-1'];
    if (!src) continue;
    const plan = JSON.parse(JSON.stringify(src));
    const row = c.row || {};
    const hero = (plan.sections || []).find((s) => s.type === 'hero' || s.type === 'founder-note');
    if (hero) {
      const theme = clean(row.theme);
      if (hero.type === 'hero') {
        if (theme) hero.headline_html = splitHeadline(theme, style.split);
        if (row.angle) hero.sub = clean(row.angle).replace(/\s*\(?\b(lead|featured|hero)\s+product\s*:[^.)]*[.)]?/gi, '').trim().slice(0, 150); // t414u: no internal "Lead product:" text
        hero.kicker = eyebrowFor(row);
        hero.accent = style.accent && opts.accent ? opts.accent : null;
        hero.image_h = style.h;
        hero.hero_style = { h: style.h, split: style.split, accent: !!(style.accent && opts.accent) };
      } else if (hero.type === 'founder-note') {
        const pool = FOUNDER_VARIANTS.filter((v) => v !== 'FN-CARD' || (hero.values || []).length);
        hero.variant = pool[(fn++ + (opts.founderOffset || 0)) % pool.length];
        if (theme) hero.heading_html = headlineFromTheme(theme);
        if (/welcome/i.test(clean(hero.kicker))) hero.kicker = 'A note from our founder';
      }
    }
    for (const s of plan.sections || []) {
      if (s !== hero && s.kicker && /welcome/i.test(clean(s.kicker))) s.kicker = '';
    }
    plan.campaign = { date: row.date || null, theme: row.theme || null, angle: row.angle || null, base: c.base };
    plans[c.slot] = plan;
  }
  return plans;
}
