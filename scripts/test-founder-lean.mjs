// Unit checks for the t339u batch: founder note-card variants, lean scrape flag, CSV dedupe keys, queue helpers.
import assert from 'node:assert/strict';
import { buildPlans } from '../src/design/library/planner.js';
import { assembleEmail } from '../src/design/library/assemble.js';
import { buildCatalogue } from '../src/design/library/catalogue.js';
import { libraryTokens } from '../src/design/library/tokens.js';
import { leanScrape, LEAN } from '../src/scrape.js';
import { dedupeKeys } from '../src/leads.js';

const img = (n) => `https://cdn.example.com/${n}.jpg`;
const theme = {
  url: 'https://ridge.example', logo: img('logo'),
  colors: { background: '#F0EFEA', text: '#070A09', primary: '#070A09' },
  fonts: { heading: { family: 'Helvetica' }, body: { family: 'Helvetica' } },
  products: Array.from({ length: 6 }, (_, i) => ({ title: ['Ridge Wallet', 'Power Bank', 'Keycase', 'Packing Cubes', 'Charging Cable', 'Card Holder'][i], handle: 'p' + i, price: '95', images: [{ src: img('p' + i) }, { src: img('p' + i + 'b') }] })),
  reviews: [{ quote: 'Best wallet I have owned, slim and tough.', name: 'Sam' }],
  founder: { name: 'Daniel', title: 'Founder', photo: img('founder'), story: 'I started Ridge because my old wallet was falling apart.' },
  policies: { returns: '99-day returns', guarantee: 'lifetime warranty' },
};
const p = { id: 't', brand_name: 'Ridge', website_url: theme.url, theme, discount_type: 'percent', discount_value: 15, discount_code: 'RIDGE15', campaigns: [] };
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };

// founder variants
let cat = buildCatalogue(p, {});
const offer = { type: 'percent', value: 15, code: 'RIDGE15' };
const k = libraryTokens(p, offer);
let { plans, notes } = buildPlans(p, offer, cat, ['welcome-1', 'welcome-2', 'welcome-8'], {});
const v2 = plans['welcome-2'].sections.find((s) => s.type === 'founder-note').variant;
const v8 = plans['welcome-8'].sections.find((s) => s.type === 'founder-note').variant;
ok(v2 !== v8, 'W2 and W8 use different founder variants');
ok(!plans['welcome-2'].sections.some((s) => s.type === 'hero'), 'W2 has no separate hero/portrait');
const ctx = { k, t: theme, origin: '' };
for (const slot of ['welcome-2', 'welcome-8']) {
  const html = assembleEmail(ctx, plans[slot]);
  ok(html.includes('data-sec="founder-note"'), slot + ' renders founder note');
  ok(html.includes('Homemade Apple'), slot + ' script signature font');
  ok(html.includes(img('founder')), slot + ' uses the real founder photo');
  ok(html.includes('products') || html.includes('Founder Picks') || /products-alt|data-sec="products/.test(html), slot + ' followed by product picks');
}
// planner choice honoured, collision avoided
({ plans } = buildPlans(p, offer, cat, ['welcome-2', 'welcome-8'], { 'welcome-2': { letter: { variant: 'FN-INLINE' } }, 'welcome-8': { letter: { variant: 'FN-INLINE' } } }));
const a = plans['welcome-2'].sections.find((s) => s.type === 'founder-note').variant;
const b = plans['welcome-8'].sections.find((s) => s.type === 'founder-note').variant;
ok(a === 'FN-INLINE' && b !== 'FN-INLINE', 'planner variant used for W2, W8 switched to a different one');
// campaign founder send
({ plans } = buildPlans(p, offer, cat, ['campaign-3'], {}, { 'campaign-3': 'welcome-2' }));
ok(plans['campaign-3'].sections.some((s) => s.type === 'founder-note' && s.variant === 'FN-SIGNED'), 'founder campaign gets FN-SIGNED');
// no founder photo: logo / monogram circle, no image of a person
const t2 = { ...theme, founder: { name: 'Daniel', story: 'story' } };
cat = buildCatalogue({ ...p, theme: t2 }, {});
({ plans } = buildPlans(p, offer, cat, ['welcome-2'], {}));
const fn = plans['welcome-2'].sections.find((s) => s.type === 'founder-note');
ok(fn.photo === '', 'no founder photo -> empty photo');
const h2 = assembleEmail({ k, t: t2, origin: '' }, plans['welcome-2']);
ok(/class="fcircle"/.test(h2) && !/LIFE-/.test(h2), 'logo / monogram circle used');

// lean scrape flag
ok(leanScrape({}) === true && leanScrape({ SCRAPE_LEAN: 'off' }) === false, 'lean scrape default on, off via env');
ok(LEAN.products >= 10 && LEAN.products <= 12, 'lean keeps 10-12 products');

// dedupe keys
const ka = dedupeKeys({ website_url: 'https://www.graza.co/', email: 'A@Graza.co' });
ok(ka.includes('e:a@graza.co') && ka.some((x) => x.startsWith('d:') && x.includes('graza.co')), 'dedupe by email or website');

console.log(`founder/lean tests: ${pass} passed`);
