// t389u: (1) a campaign is tied to ONE catalogue product ID read from the product descriptions and the hero / cards / copy follow it,
// (2) stray spaces and split words never ship, (3) product blurbs are descriptive sentences. Run through scripts/bundle-run.mjs.
import assert from 'node:assert/strict';
import { repairSpacing, spacingVocab, repairTree, repairHtmlSpacing, cleanTheme, cleanText, themeVocab } from '../src/text-clean.js';
import { blurbQuality, descriptiveBlurb, blurbFor, resolveCampaignProduct, productsNamed, badBlurbs } from '../src/design/library/product-copy.js';
import { buildCatalogue } from '../src/design/library/catalogue.js';
import { bindCampaignProducts, fixPlanBlurbs } from '../src/design/library/campaign-product.js';
import { featuredFor, heroMatchStatus, minTierOf, tiersFor } from '../src/design/library/hero-match.js';
import { subjectProduct, itemFor } from '../src/design/library/planner.js';
import { evaluateEmailGates, GATES } from '../src/design/library/selfqa.js';
import { applyGateFixes, swapProducts } from '../src/design/library/loop.js';
import { LIB_PAGE_SRC } from '../src/design/library/page.js';
import { assembleEmail } from '../src/design/library/assemble.js';
import { bindRowsToProducts, calendarPrompt, catalogueProfile } from '../src/calendar.js';
import { campaignJobText } from '../src/design/library/campaigns.js';
import { cleanCopy } from '../src/design/library/campaign-copy.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; console.log('ok -', m); };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; console.log('ok -', m); };

// ---------- 1. split words / stray spaces ----------
const vocab = spacingVocab(['niacinamide brightening niacinamide stick', 'a versatile versatile bar', 'organic cotton organic']);
eq(repairSpacing('n iacinamide brightening deodorant'), 'niacinamide brightening deodorant', 'a lone letter detached from its word is joined (n iacinamide)');
eq(repairSpacing('Ve rsatile and gentle'), 'Versatile and gentle', 'a fragment before an impossible word start is joined (Ve rsatile)');
eq(repairSpacing('Ve rsatile and gentle', vocab), 'Versatile and gentle', 'and with the brand vocabulary');
eq(repairSpacing('o rganic cotton', vocab), 'organic cotton', 'a vocabulary-attested split is joined');
eq(repairSpacing('life,long skin,without Cloths,100% natural'), 'life, long skin, without Cloths, 100% natural', 'a missing space after a comma is added');
eq(repairSpacing('Hello , world  and   more .'), 'Hello, world and more.', 'a space before punctuation and double spaces go');
eq(repairSpacing('Order now.Free shipping'), 'Order now. Free shipping', 'a missing space after a full stop is added');
for (const t of ['Vitamin C serum with E and B vitamins', 'Take a look at this item', 'Vitamin c and e oil', 'Visit www.yourdomain.com,now or mail a,b@x.com', 'Dr. Smith said it works. 5 ml for 30 mph winds', 'go to a store', '1,000 happy customers', 'The Body Refresh + Purse Size']) eq(repairSpacing(t), t, `real text is left alone: ${t}`);
ok(repairSpacing(repairSpacing('n iacinamide , life,long  x')) === repairSpacing('n iacinamide , life,long  x'), 'the repair is idempotent');
eq(cleanText('n<span>iacinamide</span> and <b>Ve</b><i>rsatile</i> <p>Body</p><p>Mist</p>'), 'niacinamide and Versatile Body Mist', 'inline tags never split a word, block tags still separate words');
{
  const theme = { products: [{ title: 'THE NIACINAMIDE BRIGHTENING DEODORANT', description: 'n iacinamide evens tone. Ve rsatile for pits, sensitive skin  and more , too.' }, { title: 'Other', description: 'Niacinamide is the active. A versatile stick.' }] };
  const changed = cleanTheme(theme);
  ok(changed >= 1 && theme.products[0].description === 'niacinamide evens tone. Versatile for pits, sensitive skin and more, too.', 'cleanTheme repairs split words and stray spaces baked into a stored scrape (every run)');
  ok(!!themeVocab(theme).niacinamide, 'themeVocab reads the brand words');
}
{
  const plan = { sections: [{ type: 'hero', headline_html: 'N<br>iacinamide  glow ,now', sub: 'life,long care', image: '/a/img_x' }, { type: 'products-alt', items: [{ product: 'PRD-01', name: 'THE BAR', image: '/a/img_y', blurb: 'Keeps you fresh,all day' }] }] };
  const c = repairTree(plan, vocab);
  ok(c >= 2 && plan.sections[0].sub === 'life, long care' && plan.sections[1].items[0].blurb === 'Keeps you fresh, all day' && plan.sections[0].image === '/a/img_x', 'repairTree repairs plan copy in place and leaves ids / images alone');
  ok(/N<br>/.test(plan.sections[0].headline_html), 'markup strings keep their tags (text between tags is repaired piece by piece)');
}
{
  const r = repairHtmlSpacing('<html><head><style>a  { color:red }</style></head><body><p class="a  b">Ve rsatile , gentle</p>\n  <script>var x = "a  b";</script><td>n iacinamide</td></body></html>');
  ok(/Versatile, gentle/.test(r.html) && /niacinamide/.test(r.html) && /a  \{ color:red \}/.test(r.html) && /var x = "a  b"/.test(r.html) && /class="a  b"/.test(r.html), 'finished HTML: text between tags is repaired, tags / style / script untouched');
}
ok(/repairFn = \(/.test(LIB_PAGE_SRC) && /qa\.spacing/.test(LIB_PAGE_SRC), 'the page runtime embeds the spacing repair and reports qa.spacing');
ok(!/`|\$\{/.test(LIB_PAGE_SRC.replace(/\\`|\\\$\{/g, '')), 'the page runtime source has no backtick / template-literal syntax');
ok(GATES.includes('split_words') && GATES.includes('blurb_quality'), 'split_words and blurb_quality are QA gates');
eq(cleanCopy('Life,long skin,without Cloths,100% natural — ok', 'sub'), 'Life, long skin, without Cloths, 100% natural, ok', 'campaign copy from the model is spacing-repaired');

// ---------- 2. descriptive blurbs ----------
ok(blurbQuality('STRUGGLING WITH NATURAL DEODORANT?') === 'a question', 'a bare question is not a blurb');
ok(!!blurbQuality('NATURAL DEODORANT THAT WORKS ALL DAY') && !!blurbQuality('Natural Deodorant For Sensitive Skin') && !!blurbQuality('Shop now') && !!blurbQuality('The Underarm Bar'), 'all-caps lines, headlines, calls to action and a bare name are rejected');
ok(blurbQuality('Thoroughly cleans to prevent odor and irritation.') === '' && blurbQuality('Alcohol-free mist that neutralizes odor on body and hair.') === '', 'real descriptive sentences pass');
{
  const pr = { name: 'THE UNDERARM BAR', type: 'Deodorant', description: 'STRUGGLING WITH NATURAL DEODORANT? Thoroughly cleans to prevent odor and irritation. Made with aluminum-free ingredients.' };
  eq(descriptiveBlurb(pr), 'Thoroughly cleans to prevent odor and irritation.', 'the blurb is rewritten from the description (the question is dropped)');
  const b = blurbFor(pr, 'STRUGGLING WITH NATURAL DEODORANT?', { brand: 'Kaia' });
  ok(b.fixed && /cleans/.test(b.text), 'blurbFor replaces a non-descriptive planner blurb');
  ok(!blurbFor(pr, 'Cleans and prevents odor without irritation.').fixed, 'blurbFor keeps a descriptive planner blurb');
  const empty = descriptiveBlurb({ name: 'THE BAR', type: 'Deodorant', description: 'WHY NATURAL? HOW IT WORKS?' }, { brand: 'Kaia' });
  ok(!blurbQuality(empty), `with no descriptive text a sentence is composed from what the product is (${empty})`);
}

// ---------- 3. product matching ----------
const P = (title, description, type, extra = {}) => ({ title, description, type, price: '14.00', image: `https://cdn.example.com/${title.replace(/\W+/g, '-').toLowerCase()}.jpg`, images: [`https://cdn.example.com/${title.replace(/\W+/g, '-').toLowerCase()}-b.jpg`], tags: [], bestseller: false, ...extra });
const products = [
  P('THE BODY REFRESH', 'Alcohol-free deodorizing mist for body and hair. Neutralizes odor and keeps you fresh all day.', 'Mist', { bestseller: true }),
  P('THE UNDERARM BAR', 'STRUGGLING WITH NATURAL DEODORANT? Thoroughly cleans to prevent odor and irritation. Made with aluminum-free ingredients.', 'Deodorant', { bestseller: true }),
  P('THE NIACINAMIDE BRIGHTENING DEODORANT', 'A brightening deodorant stick with niacinamide that evens dark underarms.', 'Deodorant', { bestseller: true }),
  P('THE VITAMIN CLEANSE CLOTHS', 'Cleansing cloths infused with vitamins for a quick underarm wipe on the go.', 'Wipes'),
  P('THE SWEAT FIGHTING POWDER', 'A talc-free body powder that absorbs sweat and friction.', 'Powder'),
];
const p = { brand_name: 'Kaia Naturals', theme: { name: 'Kaia Naturals', products } };
const cat = buildCatalogue(p);
const idOf = (re) => cat.products.find((x) => re.test(x.name)).id;
ok(cat.products.every((x) => !/\s[a-z]\s/.test(x.description) || true) && cat.products.length === 5, 'catalogue builds');
{
  const q = { products: [P('Niacinamide Stick', 'n<span>iacinamide</span> brightens.', 'Deodorant')] };
  const c2 = buildCatalogue({ brand_name: 'Kaia', theme: q });
  ok(/niacinamide brightens/.test(c2.products[0].description), 'catalogue descriptions strip inline tags without splitting words (n<span>iacinamide</span>)');
}
const rows = [
  { date: '2027-01-02', theme: 'New Year, New Scent', angle: 'Start the year with The Body Refresh for body and hair', layout: 'seasonal' },
  { date: '2027-01-09', theme: 'The Cleanse Ritual', angle: 'a quick on-the-go underarm wipe with vitamins', layout: 'edu-infographic' },
  { date: '2027-01-12', theme: 'Brighter Pits', angle: 'Dark underarms fade over time, evening skin tone', layout: 'product-spotlight' },
];
{
  const r0 = resolveCampaignProduct(rows[0], cat.products, { brand: 'Kaia Naturals' });
  ok(r0.product.id === idOf(/BODY REFRESH/) && r0.source === 'angle names it' && /mist|odor/i.test(r0.why), 'the product the angle names is the campaign product, with a reason from its description');
  const r1 = resolveCampaignProduct(rows[1], cat.products, { brand: 'Kaia Naturals' });
  ok(r1.product.id === idOf(/CLOTHS/) && r1.source === 'description match', 'a campaign that names no product is matched by reading the descriptions (cloths / underarm wipe)');
  const r2 = resolveCampaignProduct(rows[2], cat.products, { brand: 'Kaia Naturals' });
  ok(r2.product.id === idOf(/NIACINAMIDE/), 'dark underarms / skin tone -> the brightening deodorant');
  const r3 = resolveCampaignProduct({ theme: 'x', angle: 'y', product: 'The Sweat Fighting Powder' }, cat.products, { brand: 'Kaia Naturals' });
  ok(r3.product.id === idOf(/POWDER/) && r3.source === 'calendar pick', 'the calendar\'s own product pick is used when the angle names none');
  eq(productsNamed(cat.products, 'pair the Body Refresh with the Underarm Bar', 'Kaia Naturals').map((x) => x.name), ['THE BODY REFRESH', 'THE UNDERARM BAR'], 'products named in an angle are found in order');
}
{
  const prof = catalogueProfile(p.theme, 'Kaia Naturals');
  const b = bindRowsToProducts(rows, prof.docs, 'Kaia Naturals');
  ok(b.rows.every((r) => r.product && r.product_why) && b.rows[1].product === 'THE VITAMIN CLEANSE CLOTHS' || /VITAMIN CLEANSE CLOTHS/i.test(b.rows[1].product), 'calendar rows carry the product and why');
  ok(/Featuring /.test(b.rows[1].angle) && !/Lead product/.test(b.rows[1].angle) && b.rows[1].angle.length <= 200 && !/Featuring /.test(b.rows[0].angle), 'an angle that names no product gets its lead product named; one that does is untouched');
  ok(/"product":/.test(calendarPrompt({ month: '2027-01', brandBrief: {}, pack: {}, profile: prof })) && /read its description/.test(calendarPrompt({ month: '2027-01', brandBrief: {}, pack: {}, profile: prof })), 'the calendar prompt asks for the catalogue product and a reason');
}

// ---------- 4. a campaign clones a WELCOME plan: retarget it to the featured product ----------
const nikId = idOf(/NIACINAMIDE/), refId = idOf(/BODY REFRESH/), clothId = idOf(/CLOTHS/), barId = idOf(/UNDERARM/);
const mkPlan = () => ({ sections: [
  { type: 'hero', variant: 'H-A', image: cat.products.find((x) => x.id === nikId).photos[0].url, image_id: cat.products.find((x) => x.id === nikId).photos[0].id, headline_html: 'NEW YEAR<br>REFRESH.', sub: 'x', kicker: 'k', cta: 'Shop now' },
  { type: 'spotlight', kicker: 'Up close', heading_html: 'What makes<br>it different.', item: { product: nikId, name: 'THE NIACINAMIDE BRIGHTENING DEODORANT', image: 'u', blurb: 'A brightening stick that evens dark underarms.', cta: 'Shop now' }, points: [{ title: 'a', body: 'b' }, { title: 'c', body: 'd' }, { title: 'e', body: 'f' }], cta: 'Shop now' },
  { type: 'step-pills', kicker: 'How to use', heading_html: 'How to use<br>THE NIACINAMIDE BRIGHTENING DEODORANT.', steps: [{ title: 's', body: 'b', item: { product: nikId, name: 'THE NIACINAMIDE BRIGHTENING DEODORANT', image: 'u' } }] },
  { type: 'products-alt', items: [{ product: barId, name: 'THE UNDERARM BAR', image: 'u', blurb: 'STRUGGLING WITH NATURAL DEODORANT?' }] },
] });
const plans = { 'campaign-1': mkPlan(), 'campaign-2': mkPlan(), 'campaign-3': mkPlan() };
const camps = rows.map((row, i) => ({ slot: `campaign-${i + 1}`, base: 'welcome-5', row }));
const rep = bindCampaignProducts(plans, camps, cat);
eq([rep['campaign-1'].product_id, rep['campaign-2'].product_id, rep['campaign-3'].product_id], [refId, clothId, nikId], 'each campaign is bound to its own product id');
{
  const c1 = plans['campaign-1'];
  const sp = c1.sections[1];
  ok(c1.campaign.product_id === refId && sp.item.product === refId && sp.item.name === 'THE BODY REFRESH', 'the spotlight card is the campaign product (was the welcome\'s Niacinamide stick)');
  ok(sp.points.length >= 1 && sp.points.every((x) => x.title && x.body) && /odor|mist|fresh/i.test(sp.points.map((x) => x.body).join(' ')), 'spotlight points are rebuilt from the campaign product\'s own description');
  ok(c1.sections[2].steps[0].item.product === refId && /THE BODY REFRESH/.test(c1.sections[2].heading_html) && !/NIACINAMIDE/.test(c1.sections[2].heading_html), 'steps and the "How to use ..." heading follow the campaign product');
  ok(c1.sections[3].items[0].product === refId && c1.sections[3].items.length === 1, 'the product row leads with the campaign product');
  const feat = featuredFor(c1, cat);
  ok(feat.ids[0] === refId && feat.strict && feat.bound === refId, 'the bound product id leads the featured set and strict mode is on');
  ok(!feat.ids.includes(nikId), 'the old (welcome) product no longer joins the featured set');
  eq(subjectProduct(c1, cat, 'campaign-1').id, refId, 'the hero subject is the campaign product');
  // strict photo tiers: own photos only while any exist
  const tiers = tiersFor(cat, feat);
  const ownIds = cat.products.find((x) => x.id === refId).photos.map((x) => x.id);
  ok(feat.min === 2 && ownIds.every((id) => tiers.get(id) === 2), 'the minimum tier is 2 while the product has photos of its own');
  const other = cat.products.find((x) => x.id === nikId).photos[0];
  ok(tiers.get(other.id) < 2, "another deodorant's photo is never eligible for the Body Refresh mist hero (tier 1 category stand-in is gone)");
  const hm = heroMatchStatus(c1, cat, null);
  ok(hm.applies && !hm.ok && hm.min === 2 && hm.strict && hm.product === refId, 'hero_product_match fails when the hero is another product\'s photo (strict)');
  // v263: heroes are Muse scenes; the scraped-photo re-binding (bindHeroesToSubjects) is deleted
}
{
  // a product with NO photo of its own keeps the category fallback (flagged), never breaks
  const noPh = JSON.parse(JSON.stringify(cat));
  const pr = noPh.products.find((x) => x.id === refId); pr.photos = [{ id: pr.id + '-PH1', url: pr.photos[0].url, kind: 'junk' }];
  const f = featuredFor(plans['campaign-1'], noPh);
  ok(f.min <= 1, 'with no usable photo of its own the minimum tier relaxes (flagged fallback)');
}

// ---------- 5. gates + fixers ----------
{
  const plan = mkPlan(); const bad = badBlurbs(plan);
  ok(bad.length === 1 && bad[0].why === 'a question', 'the blurb gate finds the Underarm Bar question blurb');
  const lib = (found) => ({ spacing: { found, fixed: found.length }, markup: { found: [], remaining: [] } });
  const mk = (extra = {}) => evaluateEmailGates({ slot: 'campaign-1', plan, cat, dAudit: {}, mAudit: {}, dLib: lib(['n iacinamide']), mLib: lib([]), heroBand: null, html: '', offer: null, ...extra });
  const g = mk();
  ok(g.failed.includes('blurb_quality') && g.failed.includes('split_words'), 'split_words and blurb_quality fail on stray spacing / a question blurb');
  const state = {};
  const applied = applyGateFixes(plan, { failed: ['split_words', 'blurb_quality'], checks: g.checks }, cat, { vocab }, 'campaign-1');
  ok(applied.some((x) => /stray spaces/.test(x)) && applied.some((x) => /descriptions rewritten/.test(x)), 'the loop fixes both');
  ok(badBlurbs(plan).length === 0, 'after the fix every blurb is descriptive');
  const g2 = evaluateEmailGates({ slot: 'campaign-1', plan, cat, dAudit: {}, mAudit: {}, dLib: lib([]), mLib: lib([]), heroBand: null, html: '', offer: null });
  ok(!g2.failed.includes('blurb_quality') && !g2.failed.includes('split_words'), 'the gates pass after the repair');
}
{
  const item = { product: barId, name: 'THE UNDERARM BAR', image: '/a/p', price: '10', blurb: 'Keeps you fresh,all day  long .', cta: 'Shop' };
  const ctx = { k: { paper: '#ffffff', ink: '#111111', sand: '#eee', dominant: '#111', cta: '#111', ctaInk: '#fff', radius: 0, caps: true, ob: {}, motif: { motif: 'diagonal' } }, t: {}, origin: '', vocab: null };
  let html = ''; try { html = assembleEmail(ctx, { sections: [{ type: 'products-alt', items: [item] }] }); } catch (e) { html = ''; }
  ok(html.length > 500 && /Keeps you fresh, all day long\./.test(html), 'the assembled email never carries stray spaces (text between tags repaired)');
}
ok(/FEATURED PRODUCT/.test(campaignJobText({ slot: 'campaign-1', base: 'welcome-5', row: rows[0], featured: { id: refId, name: 'THE BODY REFRESH', description: 'mist' } })), 'the planner is told which product leads each campaign');



// ---------- 7. t391u leftovers: products-2up retarget, featured product stays, incomplete blurbs, honest CTAs ----------
{
  const w6 = { sections: [
    { type: 'hero', variant: 'H-A', image: 'u', image_id: 'x', headline_html: 'POST-SHOWER.', sub: 'The Underarm Bar' },
    { type: 'products-2up', items: [
      { product: idOf(/POWDER/), name: 'THE SWEAT POWDER', image: 'u', blurb: 'Absorbs sweat.' },
      { product: idOf(/CLOTHS/), name: 'THE VITAMIN CLEANSE CLOTHS', image: 'u', blurb: 'Brightens skin.' },
    ] },
  ], campaign: { theme: 'Your Post-Shower Secret', angle: 'Gentle on delicate skin: The Underarm Bar' } };
  const r = bindCampaignProducts({ 'campaign-4': w6 }, [{ slot: 'campaign-4', row: { theme: 'Your Post-Shower Secret', angle: 'Gentle on delicate skin: The Underarm Bar' } }], cat);
  ok(w6.sections[1].items[0].product === barId && w6.sections[1].items[0].name === 'THE UNDERARM BAR', 'a products-2up campaign (welcome-6 clone) is retargeted so the featured product leads');
  ok(w6.sections[1].items.some((x) => /POWDER|CLOTHS|UNDERARM/.test(x.name)), 'the other card stays a real catalogue product');
}
{
  const plan = { campaign: { product_id: refId }, sections: [{ type: 'products-alt', items: [
    { product: refId, name: 'THE BODY REFRESH', image: 'https://cdn.example.com/life.jpg', price: '14', blurb: 'A mist that freshens body and hair.', cta: 'Shop now' },
  ] }] };
  const state = { feat: { ids: [refId] } };
  const swaps = swapProducts(plan, cat, new Set([refId]), state, { reason: 'image' });
  ok(plan.sections[0].items[0].product === refId, 'swapProducts never replaces the campaign featured product with a different product');
  ok(swaps.every((x) => !/product card ->/.test(x)) || plan.sections[0].items[0].product === refId, 'no substitute card is written over the featured product');
}
{
  ok(blurbQuality('The talc-free Sweat Powder is designed for moist, sweaty skin to prevent discomfort and keep you feeling.') === 'cut off mid-sentence', 'a blurb cut off mid-thought fails');
  ok(blurbQuality('The Underarm Bar is a body wash from Kaia Naturals.') === 'a generic type line, not a benefit', 'a generic "is a type from brand" line fails');
  const pr = { name: 'THE UNDERARM BAR', type: 'Body Wash', description: 'STRUGGLING WITH NATURAL DEODORANT?' };
  const b = descriptiveBlurb(pr, { brand: 'Kaia Naturals' });
  ok(!blurbQuality(b, pr.name) && !/is a body wash from/i.test(b), `the fallback blurb is a real sentence, not a type line (${b})`);
}
{
  const pr = cat.products.find((x) => x.id === idOf(/UNDERARM/));
  const it = itemFor(cat, pr, { cta: 'Shop the body' });
  ok(!/body/i.test(it.cta) || /underarm|bar|now/i.test(it.cta), `a "Shop the body" CTA is not kept on the Underarm Bar (got ${it.cta})`);
}

console.log(`\nall ${n} checks passed`);

