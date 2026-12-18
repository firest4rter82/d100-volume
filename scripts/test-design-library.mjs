import { brandPalette, contrast } from '../src/brand-palette.js';
// Design library unit tests: catalogue IDs, plan validation fallbacks, assembled structure (offer first, reminder then footer, 3 socials).
import assert from 'node:assert/strict';
import { buildCatalogue, resolveImage } from '../src/design/library/catalogue.js';
import { buildPlans, dedupeStory, plannerMessages } from '../src/design/library/planner.js';
import { assembleEmail } from '../src/design/library/assemble.js';
import { productAlt, product2up, logoBandFilter, founderNoteCard, founderInline, founderSigned } from '../src/design/library/sections.js';
import { libraryTokens } from '../src/design/library/tokens.js';

const p = {
  brand_name: 'Ridge',
  discount_type: 'percent', discount_value: 15, discount_code: 'RIDGE15',
  theme: {
    url: 'https://ridge.com',
    colors: { background: '#fcfbf6', accent: '#ff5e5e', primary: '#070a09', button_radius: '4px' },
    brand_palette: { paper: '#F0EFEA', tint: '#D7D8D8', tint2: '#B5B6B5', primary: '#070A09', cta: '#070A09', deep: '#070A09', text: '#111111' },
    products: [
      { ref: 'PRD-01', title: 'Ridge Power Bank - Matte Black', price: '79.00', image: 'https://cdn.shopify.com/a/pb-render.jpg', images: ['https://cdn.shopify.com/a/pb-render.jpg', 'https://cdn.shopify.com/a/pb-lifestyle1.jpg'] },
      { ref: 'PRD-02', title: 'Ridge Power Bank Bundle - 3-Pack', price: '158.00', image: 'https://cdn.shopify.com/a/bundle.jpg', images: ['https://cdn.shopify.com/a/bundle.jpg'] },
      { ref: 'PRD-03', title: 'Ridge Wallet - Rodeo Red', price: '95.00', image: 'https://cdn.shopify.com/a/w.jpg', images: ['https://cdn.shopify.com/a/w.jpg', 'https://cdn.shopify.com/a/Rodeo-Red-Wallet-Lifestyle2.jpg'] },
      { ref: 'PRD-04', title: 'Ridge KeyCase - Black', price: '59.00', image: 'https://cdn.shopify.com/a/k.jpg', images: ['https://cdn.shopify.com/a/k.jpg'] },
    ],
    reviews: [
      { ref: 'REV-0', quote: 'I love my Ridge MagSafe Powerbank. It holds two full phone charges between recharges.', name: 'Brett R.', rating: 5, product: 'Ridge Power Bank' },
      { ref: 'REV-1', quote: 'The ridge wallet is exactly what I was looking for. Compact and comfortable in my pocket.', name: 'Mac R.', rating: 5, product: 'Ridge Wallet' },
      { ref: 'REV-2', quote: 'Great product, my husband loves it and uses it every single day.', name: 'Ann', rating: 5, product: 'Ridge KeyCase' },
    ],
    founder: { photo: '/a/img_founder', story: 'We launched The Ridge with a simple belief. We launched The Ridge with a simple belief.' },
  },
  brand_intel: {},
};
const cat = buildCatalogue(p);
assert.ok(!cat.products.some((x) => /bundle/i.test(x.title)), 'bundle skipped when single exists');
assert.deepEqual(cat.reviews.map((r) => r.id), ['REV-01', 'REV-02', 'REV-03'], 'legacy REV-0 normalised to REV-01');
/* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */
// founder identity (t340u): the scraped founder photo is never used; only the prospect photo the owner uploads for the gift
assert.equal(resolveImage(cat, 'FOUNDER'), '', 'scraped founder photo is not used as the founder photo');
assert.equal(cat.founder.name, '', 'no prospect name -> no founder name');
assert.ok(cat.founder.story.length > 0, 'scraped story still feeds the letter copy');
const pProspect = { ...p, first_name: 'Justin', last_name: 'Schmidt', prospect_photo: '/a/img_prospect' };
const catP = buildCatalogue(pProspect);
assert.equal(resolveImage(catP, 'FOUNDER'), '/a/img_prospect', 'prospect photo is the founder photo');
assert.equal(catP.founder.name, 'Justin Schmidt', 'prospect first + last name is the founder name');
{
  const msgs = JSON.stringify(plannerMessages(pProspect, { type: 'percent', value: 15, code: 'RIDGE15' }, catP, ['welcome-2', 'welcome-8']));
  assert.ok(/first-person voice/.test(msgs) && /Justin Schmidt/.test(msgs), 'planner asks for founder first-person voice with the prospect name');
  const msgsNo = JSON.stringify(plannerMessages(p, { type: 'percent', value: 15, code: 'RIDGE15' }, cat, ['welcome-2']));
  assert.ok(/brand voice .{0,2}we/.test(msgsNo), 'no prospect name -> brand-voice we');
}
const offer = { type: 'percent', value: 15, code: 'RIDGE15' };
const k = libraryTokens(p, offer);
// palette rule (brandPalette): a site accent the logo does not verify is not the CTA; Ridge falls back to its deep ink
assert.equal(k.pop.toLowerCase(), String(brandPalette(p.theme).cta).toLowerCase(), 'library buttons use brandPalette().cta');
assert.notEqual(k.pop.toLowerCase(), '#ff5e5e', 'no scraped-accent override');
const { plans } = buildPlans(p, offer, cat, ['welcome-1', 'welcome-2', 'welcome-8'], { 'welcome-1': { products_alt: [{ product: 'PRD-99' }] } });
const ctx = { k, t: p.theme, origin: 'https://app.yourdomain.com' };
for (const slot of ['welcome-1', 'welcome-2', 'welcome-8']) {
  const html = assembleEmail(ctx, plans[slot]);
  const top = html.includes('data-sec="founder-note"') ? 'data-sec="founder-note"' : 'data-sec="hero"'; // founder emails open with a founder note-card (t339u)
  const order = ['data-sec="callout"', top, 'data-sec="reminder"', 'data-sec="footer"'].map((x) => html.indexOf(x));
  assert.ok(order.every((v, i) => v >= 0 && (i === 0 || v > order[i - 1])), slot + ' order callout < hero/founder-note < reminder < footer');
  for (const n of ['Instagram', 'TikTok', 'Pinterest']) assert.ok(html.includes(`aria-label="${n}"`), slot + ' footer ' + n);
  assert.ok(html.includes('RIDGE15'), slot + ' code shown');
  assert.ok(!/—/.test(html.replace(/<script[\s\S]*?<\/script>/g, '')), slot + ' no em dash');
}
assert.equal(dedupeStory('We launched it. We launched it. Then more.'), 'We launched it. Then more.');

// t315u: product-card tint, distinct from the email ground (paper and sand), never plain white
assert.ok(contrast(k.tileBg, k.paper) >= 1.18, 'tile tint contrasts with paper ground: ' + k.tileBg + ' vs ' + k.paper);
assert.ok(contrast(k.tileBgSand, k.sand) >= 1.18, 'tile tint contrasts with sand ground: ' + k.tileBgSand + ' vs ' + k.sand);
assert.notEqual(k.tileBg.toLowerCase(), '#ffffff');
// t315u: all 8 welcome emails are library-built, each with its own theme section
const all = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => 'welcome-' + n);
const { plans: pl8 } = buildPlans(p, offer, cat, all, null);
const sig = {};
for (const slot of all) {
  assert.ok(pl8[slot], slot + ' planned by the library');
  const html = assembleEmail({ k, t: p.theme, origin: '' }, pl8[slot]);
  const top = html.includes('data-sec="founder-note"') ? 'data-sec="founder-note"' : 'data-sec="hero"'; // founder emails open with a founder note-card (t339u)
  const order = ['data-sec="callout"', top, 'data-sec="reminder"', 'data-sec="footer"'].map((x) => html.indexOf(x));
  assert.ok(order.every((v, i) => v >= 0 && (i === 0 || v > order[i - 1])), slot + ' order callout < hero/founder-note < reminder < footer');
  assert.ok(html.includes('RIDGE15'), slot + ' code shown');
  assert.ok(!html.includes('background-color:#ECE6DB;background-image') && !/class="tile"[^>]*background-color:#fff/i.test(html), slot + ' product tiles tinted');
  sig[slot] = pl8[slot].sections.map((x) => x.type + (x.variant ? ':' + x.variant : '')).join('>');
}
assert.ok(sig['welcome-3'].includes('versus'), 'W3 versus card');
assert.ok(sig['welcome-4'].includes('step-pills') || sig['welcome-4'].includes('steps'), 'W4 steps (pills or numbered)');
assert.ok(sig['welcome-5'].includes('spotlight') || sig['welcome-5'].includes('callout-info'), 'W5 spotlight or numbered callouts');
assert.ok(sig['welcome-6'].includes('reviews-featured'), 'W6 featured reviews');
assert.ok(sig['welcome-7'].includes('sms-thread'), 'W7 SMS thread');
assert.ok(!['welcome-3', 'welcome-4', 'welcome-5', 'welcome-6'].some((x) => sig[x].includes('sms-thread')), 'SMS thread only in W7');
// ---- t343u: mobile product cards, logo treatment, logo on note card, no duplicate byline ----
{
  const ctx = { k: { ...k, logo: k.logo || '/a/logo.png', logoColor: '#070A09' }, t: p.theme, origin: '' };
  const items = [
    { name: 'Ridge Wallet', sub: 'Rodeo Red', price: '95', blurb: 'Slim.', cta: 'Shop Rodeo Red', image: '/a/w.jpg', href: '#' },
    { name: 'Ridge KeyCase', sub: 'Black Damascus', price: '95', blurb: 'Steel.', cta: 'Shop Damascus', image: '/a/k.jpg', href: '#' },
  ];
  const alt = productAlt(ctx, { items });
  assert.equal((alt.match(/class="m-name"/g) || []).length, 2, 'every alternating row gets a mobile-only name cell');
  assert.ok(alt.includes('p-img') && alt.includes('p-copy') && alt.includes('p-cta'), 'product rows carry mobile ordering classes');
  const two = product2up(ctx, { items });
  assert.ok(two.includes('class="d-2up"') && (two.match(/m-card/g) || []).length === 2, '2-up keeps desktop grid and adds two mobile cards');
  const dark = logoBandFilter({ logoColor: '#070A09' }, '#070A09');
  assert.ok(/invert\(1\)/.test(dark), 'black logo on black band -> white');
  assert.equal(logoBandFilter({ logoColor: '#070A09' }, '#F0EFEA'), '', 'black logo on light band -> as stored');
  assert.ok(/invert\(1\)/.test(logoBandFilter({ logoColor: '#FFFFFF' }, '#070A09')) === false, 'white logo on dark band -> as stored');
  const note = { paragraphs: ['Hi.'], kicker: 'A Note From Our Founder', heading: 'Hello', sign_name: 'Test Person', sign_role: 'Founder', from_line: 'Test Person, Founder', cta: 'Shop now' };
  const card = founderNoteCard(ctx, note);
  assert.ok(card.indexOf('class="fnlogo"') >= 0 && card.indexOf('class="fnlogo"') < card.indexOf('fcircle'), 'note card has the brand logo above the founder circle');
  for (const [nm, fn] of [['inline', founderInline], ['signed', founderSigned]]) {
    const h = fn(ctx, note);
    assert.equal((h.match(/Test Person, Founder/g) || []).length, 0, nm + ': no duplicate byline under the photo');
  }
}
console.log('DESIGN LIBRARY TESTS PASS');
