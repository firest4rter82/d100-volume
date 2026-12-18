// t57 v248 (the owner t510u / t512u / t514u, Taffy review): AI hero framing + sizing, hero sharpness, shared photos, scene budget,
// reviews, Shop Now product buttons, M-CARD footer seam, FAQ turns, and the holistic structural validator (every section family).
import fs from 'node:fs';
import { kitNeeds, attachKit, heroShaped, imageSize, weakRealHero, sceneBudget, photoTier, realLifestyle, COMPOSITION } from '../src/design/library/image-kit.js';
import { heroScene, smsThread } from '../src/design/library/sections.js';
import * as X from '../src/design/library/sections-x.js';

import { buildCatalogue } from '../src/design/library/catalogue.js';
import { cleanReviewQuote, cleanReviewerName, isRealReviewText } from '../src/review-filter.js';
import { READ_JS } from '../src/review-expand.js';
import { productButton } from '../src/design/library/cta-label.js';
import { visualClean } from '../src/design/library/visual-clean.js';
import { stripOfferFromPlan, turnOk } from '../src/design/library/campaign-copy.js';
import { structCheckPlan, htmlStructCheck, SECTION_FAMILIES, familyOf } from '../src/design/library/struct-qa.js';
import { contentCheckPlan, contentCheckHtml } from '../src/design/library/content-qa.js';
let failed = 0;
const ok = (c, m) => { if (c) console.log('ok  ', m); else { failed++; console.error('FAIL', m); } };
const src = (f) => fs.readFileSync(f, 'utf8');

// ---------- 1. AI heroes: always 2:3, faces allowed and framed naturally, sized from the real aspect, fade never over the photo ----------
{
  const cat = { brand: 'Taffy', products: [{ id: 'PRD-01', name: 'Cotton Candy Tube', photos: [{ id: 'PRD-01-PH1', url: 'https://c/t.jpg', kind: 'packshot' }] }], lifestyle: [] };
  const plans = { 'campaign-6': { campaign: { theme: 'The gift they keep', angle: 'holiday gifting', product_id: 'PRD-01' }, sections: [{ type: 'hero', image: 'https://c/t.jpg', image_id: 'PRD-01-PH1' }] } };
  const need = kitNeeds({ plans, cat, k: { paper: '#ffffff', ink: '#111111' }, existing: [], sceneMax: 3, artBriefs: { 'campaign-6': { slot: 'campaign-6', placement: 'body-band', moment: 'unwrapping gifts' } } });
  const sc = need.items.find((x) => x.kind === 'scene');
  ok(sc && sc.aspect === '2:3' && sc.placement === 'hero-stacked', 'a scene is always made 2:3 for the stacked hero, even when the brief says body-band (Taffy C6 was 16:9)');
  ok(sc && /faces included/.test(sc.prompt) && !/no faces/i.test(sc.prompt) && /whole head/.test(sc.prompt) && /never a torso-only crop/.test(sc.prompt) && /lower half of the frame/.test(sc.prompt), 'AI scene prompt allows faces, frames people naturally with the whole head, subject in the lower half under the button');
  ok(/LOWER 45%/.test(COMPOSITION['hero-stacked'].text), 'the stacked composition still keeps the subject below the copy and button');
  ok(!/no face shows/.test(src('src/design/library/image-kit.js')), 'apparel moment no longer crops faces out');
  // 16:9 scene from an older run is never wired as the hero
  const wide = { id: 'scene-campaign-6-x', kind: 'scene', slot: 'campaign-6', ok: true, url: 'https://k/wide.jpg', aspect: '16:9', w: 1376, h: 768 };
  const p1 = JSON.parse(JSON.stringify(plans)); attachKit(p1, cat, [wide]);
  ok(p1['campaign-6'].sections[0].image === 'https://c/t.jpg' && !p1['campaign-6'].sections[0].ai_scene, 'a landscape (16:9) scene is never the stacked hero');
  const tall = { id: 'scene-campaign-6-y', kind: 'scene', slot: 'campaign-6', ok: true, url: 'https://k/tall.jpg', aspect: '2:3', w: 832, h: 1248 };
  const p2 = JSON.parse(JSON.stringify(plans)); attachKit(p2, cat, [tall]);
  const h2 = p2['campaign-6'].sections[0];
  ok(h2.ai_scene && h2.image === 'https://k/tall.jpg' && h2.image_ratio === 1.5, 'a portrait scene becomes the hero and carries its measured ratio (' + h2.image_ratio + ')');
  ok(heroShaped({ aspect: '2:3' }) && !heroShaped({ aspect: '16:9' }) && !heroShaped({ w: 1376, h: 768, aspect: '2:3' }), 'heroShaped trusts the measured size over the asked aspect');
  // PNG / JPEG size readers
  const png = new Uint8Array(40); png.set([0x89, 0x50, 0x4e, 0x47]); png.set([0, 0, 3, 64], 16); png.set([0, 0, 4, 224], 20);
  { const z = imageSize(png); ok(z && z.w === 832 && z.h === 1248, 'PNG size read from the header'); }
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, 4, 0xe0, 3, 0x40, 3, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  { const z = imageSize(jpg); ok(z && z.w === 832 && z.h === 1248, 'JPEG size read from the SOF marker'); }
  // heroScene: 2:3 photo -> 900px photo in a 940 canvas, soft edge only in the fill strip + top 6% headroom
  const k = { ink: '#111111', paper: '#FFFFFF', brand: 'Taffy', bodyStack: 'sans-serif', radius: 0 };
  const ctx = { k, t: { url: 'https://taffy.test' }, origin: 'https://app.test', cat: { products: [] } };
  let html = ''; try { html = heroScene(ctx, { headline: 'Gift', cta: 'Shop Now', href: '#', image: 'https://k/tall.jpg', image_aspect: '2:3', image_ratio: 1.5 }); } catch (e) { html = 'ERR ' + e.message; }
  const fadeEnd = +((html.match(/rgba\(\d+,\d+,\d+,0\) (\d+)px/) || [])[1] || 0);
  ok(/data-img-h="900"/.test(html) && fadeEnd > 0 && fadeEnd <= 40 + 56, 'scene hero sized from the real ratio (900px photo), fade ends at ' + fadeEnd + 'px, never 150px into the photo');
  let wideH = ''; try { wideH = heroScene(ctx, { headline: 'Gift', cta: 'Shop Now', href: '#', image: 'https://k/w.jpg', image_aspect: '16:9' }); } catch (e) { }
  const fe2 = +((wideH.match(/rgba\(\d+,\d+,\d+,0\) (\d+)px/) || [])[1] || 0), img2 = +((wideH.match(/data-img-h="(\d+)"/) || [])[1] || 0);
  ok(img2 === 338 && fe2 - (940 - img2) <= 21, 'even a legacy wide scene is faded only over its top ' + (fe2 - (940 - img2)) + 'px (Taffy C6 faded 150px over the heads)');
}

// ---------- 2. hero quality: sharpness screen, shared photos, scene ranking, failed scene retried, tier from the catalogue, budget ----------
{
  const sd = src('src/design/library/site-design.js');
  ok(/blur_share/.test(sd) && /blurShare >= 0\.4/.test(sd) && /L\[t\] \/ N\[t\] < 2/.test(sd), 'edge sampler measures focus (soft content-tile share) on every hero candidate, in the same browser pass');
  const rows = [{ id: 'A', url: 'https://x/macro.jpg', kind: 'unknown', soft: true, match: 3 }, { id: 'B', url: 'https://x/tube.jpg', kind: 'packshot', soft: false, match: 3 }];
  // catalogue: a product with one own photo keeps the photos it shares with ONE sibling; 3+ owners stay dropped
  const theme = { name: 'Taffy', products: [
    { title: 'Cotton Candy Half Size Tube', url: 'https://t/cc-half', price: '10', image: 'https://cdn/cc_closeup.jpg', images: ['https://cdn/cc_closeup.jpg', 'https://cdn/cc_tube.jpg', 'https://cdn/generic_back.jpg'] },
    { title: 'Cotton Candy Full Tube', url: 'https://t/cc-full', price: '18', image: 'https://cdn/cc_full.jpg', images: ['https://cdn/cc_full.jpg', 'https://cdn/cc_tube.jpg', 'https://cdn/generic_back.jpg'] },
    { title: 'Orange Taffy Tube', url: 'https://t/or', price: '18', image: 'https://cdn/or.jpg', images: ['https://cdn/or.jpg', 'https://cdn/generic_back.jpg'] },
  ] };
  let catT = null; try { catT = buildCatalogue({ brand_name: 'Taffy', theme }, { strict: true }); } catch (e) { console.error(e); }
  const half = catT && catT.products.find((p) => /half/i.test(p.name + ' ' + (p.title || '')));
  const urls = half ? half.photos.map((p) => p.url).join(' ') : '';
  /* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */
  // weak real hero ranks first
  const cat = { brand: 'B', products: [{ id: 'P1', name: 'Tube', photos: [{ id: 'P1-PH1', url: 'https://x/p.jpg', kind: 'packshot' }, { id: 'P1-PH2', url: 'https://x/l.jpg', kind: 'lifestyle' }] }], lifestyle: [] };
  const mk = (n, img, theme2) => ['campaign-' + n, { campaign: { theme: theme2, angle: theme2, product_id: 'P1' }, sections: [{ type: 'hero', image: img, image_id: img === 'https://x/l.jpg' ? 'P1-PH2' : 'P1-PH9' }] }];
  ok(weakRealHero(mk(1, 'https://x/l.jpg', 'x')[1], cat) === false && weakRealHero(mk(2, 'https://x/zz.jpg', 'x')[1], cat) === true, 'weakRealHero: a real lifestyle hero is strong, an unknown close-up is weak');
  const plans = Object.fromEntries([mk(1, 'https://x/l.jpg', 'Summer picnic travel kitchen'), mk(4, 'https://x/zz.jpg', 'Quit the resolution')]);
  const need = kitNeeds({ plans, cat, k: {}, existing: [], sceneMax: 1 });
  ok(need.scenes.length === 1 && /campaign-4/.test(need.scenes[0]), 'with one scene left, the email with no good real hero gets it (Taffy C4), not the photo-rich one (' + need.scenes + ')');
  const failedOne = { id: need.scenes[0], kind: 'scene', ok: false, slot: 'campaign-4' };
  const again = kitNeeds({ plans, cat, k: {}, existing: [failedOne], sceneMax: 2 });
  ok(again.scenes.length === 1 && again.scenes[0] === need.scenes[0] + '-r', 'a scene that failed its check is retried once inside the cap (' + again.scenes + ')');
  const third = kitNeeds({ plans, cat, k: {}, existing: [failedOne, { id: need.scenes[0] + '-r', kind: 'scene', ok: false }], sceneMax: 3 });
  ok(!third.scenes.some((s) => /-r-r$/.test(s)) && !third.scenes.includes(need.scenes[0]), 'never retried twice');
  // budget: photo-poor up to 6 (~$0.23), photo-rich stays 2 (~$0.09)
  ok(photoTier(10) === 'rich' && photoTier(4) === 'mid' && photoTier(1) === 'poor', 'photo tier from the clean lifestyle count');
  ok(sceneBudget({ realLifestyle: 1, packshots: 5, emails: 15 }) === 6 && sceneBudget({ realLifestyle: 1, packshots: 5, emails: 23 }) === 6, 'photo-poor brand (Taffy: 1 clean lifestyle photo) gets 6 AI heroes on Campaigns Only and Full (~$0.23)');
  ok(sceneBudget({ realLifestyle: 10, packshots: 8, emails: 23 }) === 2 && sceneBudget({ realLifestyle: 10, packshots: 8, emails: 15 }) <= 2, 'photo-rich brands stay at ~2 (~$0.09)');
  ok(sceneBudget({ realLifestyle: 0, packshots: 0, emails: 8 }) === 2, 'small Pop-Up + Welcome package stays at 2');
  ok(realLifestyle({ lifestyle: [{ url: 'https://x/a.jpg', w: 300 }, { url: 'https://x/b.jpg' }], products: [] }) === 1, 'tiny lifestyle photos do not count toward the photo tier');
  ok(/sceneMax: fdKit \? 2 : 3/.test(src('src/design/library/route.js')), 'route: scene budget is the fixed v249 cap (the v248 photo-poor art.budget rule was replaced in v249)');
}

// ---------- 3. reviews ----------
{
  ok(cleanReviewQuote('This review was written on December 19, 2025') === '' && cleanReviewQuote('Review date: 12/19/2025') === '' && cleanReviewQuote('December 19, 2025') === '', 'widget meta / date-only quotes are not reviews (Taffy Janice R.)');
  ok(cleanReviewQuote('Posted on 11/25/2025') === '' && !isRealReviewText('5.0 \u2605\u2605\u2605\u2605\u2605 12/27/2024'), 'posted-on / rating-only text is not a review');
  ok(cleanReviewQuote('Verified Buyer The boxes loved by the taffy lover I gifted, had to buy two for myself') === 'The boxes loved by the taffy lover I gifted, had to buy two for myself', 'a leading Verified Buyer badge is stripped, the real words stay');
  ok(cleanReviewQuote('Soft, fresh and the kids loved every flavour in the box') !== '', 'a real review passes');
  ok(cleanReviewerName('Janice R. \u{1F1FA}\u{1F1F8} Verified Buyer') === 'Janice R.' && cleanReviewerName('JANICE R. \u2713 VERIFIED BUYER') === 'JANICE R.' && cleanReviewerName('Nayusa O.') === 'Nayusa O.', 'reviewer names lose flags, check marks and the Verified Buyer badge');
  ok(/this review was \(written\|posted/.test(READ_JS), 'the in-page review reader skips "This review was written on" blocks');
  const k = { paper: '#F0EFEA', ink: '#070A09', sand: '#ECE6DB', pop: '#E0457B', radius: 4, brand: 'Taffy', bodyStack: 'sans-serif', site: 'https://taffy.test' };
  const ctx = { k, t: { url: 'https://taffy.test' }, origin: 'https://app.test', cat: { products: [] } };
  const html = X.reviewPost(ctx, { heading: 'Loved', cta: 'See why', items: [{ quote: 'The boxes loved by the taffy lover I gifted, had to buy two', name: 'Nayusa O.' }, { quote: 'Soft and fresh, the kids loved every single flavour', name: 'Debra W. \u{1F1FA}\u{1F1F8} Verified Buyer' }, { quote: 'Best saltwater taffy we have had since our beach trip', name: 'Mark T.' }] });
  ok((html.match(/class="x-post"/g) || []).length === 3, 'every review in an R-POST section is the same social post card (was 1 card + 2 plain blocks)');
  ok(/<b>Debra W\.<\/b>/.test(html) && !/Verified Buyer<\/b>/.test(html), 'card names are cleaned');
}

// ---------- 4. product buttons ----------
{
  ok(productButton({ name: 'Cinnamon Sugar Peanut Butter Pretzel Bites', cta: 'Shop Cinnamon Sugar' }) === 'Shop Now' && productButton({}) === 'Shop Now', 'product-card buttons always say Shop Now');
  const k = { paper: '#F0EFEA', ink: '#070A09', sand: '#ECE6DB', pop: '#070A09', radius: 4, brand: 'Taffy', bodyStack: 'sans-serif', site: 'https://taffy.test' };
  const ctx = { k, t: { url: 'https://taffy.test' }, origin: 'https://app.test', cat: { products: [] } };
  const html = X.productsOffset(ctx, { items: [{ product: 'P1', name: 'Orange', image: 'https://x/o.jpg', cta: 'Shop Orange' }, { product: 'P2', name: 'Peppermint', image: 'https://x/p.jpg', cta: 'Shop Peppermint' }] });
  const labels = [...html.matchAll(/data-cta="1"[^>]*>([^<]*)</g)].map((m) => m[1].trim());
  ok(labels.length && labels.every((l) => l === 'Shop Now'), 'rendered product cards say Shop Now (' + labels.join(', ') + ')');
}

// ---------- 5. divider seams (Taffy C11 footer sliver reproduced offline) ----------
{
  const navy = '#35334B', lilac = '#EBE7EB', paper = '#FFFBF5', foot = '#F5EDE1';
  const slant = (from, to, br) => '<tr><td data-sec="transition"' + (br ? ' data-bridge="closing-footer"' : '') + ' data-transition="slant" style="line-height:0;font-size:0;background:' + from + ';"><svg class="fluid motif" width="600" height="46" viewBox="0 0 600 46" preserveAspectRatio="none" style="display:block;width:600px;height:46px;background:' + from + ';"><path d="M0,46 L600,0 L600,46 Z" fill="' + to + '"/></svg></td></tr>';
  const doc = (bridgeFrom) => '<html><body><table role="presentation" class="email" width="600">' +
    '<tr><td data-sec="callout" style="background:' + navy + ';">Bar</td></tr>' +
    '<tr><td data-sec="mode" data-layout="M-CARD" style="background:' + lilac + ';padding:26px 18px;"><table role="presentation" class="z-card z-cardmode" width="564" style="margin:0 auto;background:' + paper + ';">' +
    '<tr><td data-sec="reviews" style="background:' + foot + ';">Reviews</td></tr>' + slant(foot, navy) +
    '<tr><td class="px" data-sec="reminder" style="background:' + navy + ';">Ready When You Are.</td></tr></table></td></tr>' +
    slant(bridgeFrom, foot, true) + '<tr><td data-sec="footer" style="background:' + foot + ';">Footer</td></tr></table></body></html>';
  const out = visualClean(doc(navy)).html;
  const br = (out.match(/<td data-sec="transition" data-bridge="closing-footer"[^>]*>/) || [''])[0];
  ok(new RegExp('background:' + lilac, 'i').test(br), 'M-CARD body: the closing->footer slant starts in the lilac ground, no paper wedge (was ' + paper + ')');
  const inner = out.match(/<td data-sec="transition" data-transition="slant" style="[^"]*background:(#[0-9A-Fa-f]{6})/);
  ok(inner && inner[1].toUpperCase() === foot, 'the slant inside the card still sits on the reviews colour');
  const hs = htmlStructCheck(doc(paper), { visualClean });
  ok(hs.fixes.some((f) => /divider seams re-matched/.test(f)) && new RegExp('data-bridge="closing-footer"[^>]*background:' + lilac, 'i').test(hs.html), 'the final seam pass fixes a stored paper wedge too');
  ok(/rowBg\(lastRow, 'first'\)/.test(src('src/design/library/assemble.js')), 'assembler builds the footer bridge from the M-CARD ground');
}

// ---------- 6. FAQ turns ----------
{
  const plan = { sections: [{ type: 'hero', headline_html: 'Quit the resolution' }, { type: 'sms-thread', heading_html: 'Small tube', turns: [{ q: 'How big is the half size tube?', a: 'It is our Cotton Candy taffy in a half-size tube, made for a single treat.' }, { q: 'Is Cotton Candy taffy actually cotton candy flavored?', a: 'Yes. It is soft, chewy saltwater taffy made with the family recipe since 1948.' }, { q: 'Can I use the $8 code on it?', a: 'Yes. TAFFY8 takes $8 off your order, and free shipping applies.' }] }], reminder: { heading_html: 'Ready when<br>you are.', cta: 'Shop now' } };
  stripOfferFromPlan(plan, { amount: '$8 off', code: 'TAFFY8' });
  const turns = plan.sections[1].turns;
  ok(turns.length === 2 && turns.every((t) => t.q && t.a.length > 10), 'the offer turn the scrub emptied is dropped whole, never an empty bubble + "Yes." (Taffy C4)');
  ok(!turnOk({ q: '', a: 'Yes.' }) && !turnOk({ q: 'Is it vegan?', a: 'Yes.' }) && turnOk({ q: 'Is it vegan?', a: 'Yes, every flavour is made without animal products.' }), 'turnOk: no empty question, no stub answer');
  const k = { paper: '#F0EFEA', ink: '#070A09', brand: 'Taffy', bodyStack: 'sans-serif', site: 'https://taffy.test' };
  const ctx = { k, t: {}, origin: 'https://app.test', cat: { products: [] } };
  let h = ''; try { h = smsThread(ctx, { heading_html: 'FAQ', cta: 'Shop Now', turns: [{ q: 'How big is it?', a: 'Half the full tube.' }, { q: '', a: 'Yes.' }, { q: 'Does it ship?', a: 'Every order ships in two days.' }] }); } catch (e) { h = ''; }
  ok(h && (h.match(/data-fit="sms"/g) || []).length === 4, 'the SMS renderer skips an empty turn');
  ok(/FAQ \/ text-message turns \(t57 v248\) never ask or answer about a discount/.test(src('src/design/library/campaign-copy.js')) && /never about a discount, code or offer/.test(src('src/design/library/planner.js')), 'campaign copy and planner prompts keep FAQ turns offer-free');
  // structural refill from the site FAQs
  const p2 = { sections: [{ type: 'hero', headline_html: 'Q', cta: 'Shop Now' }, { type: 'sms-thread', heading_html: 'FAQ', turns: [{ q: 'How big is the tube?', a: 'Half the size of the full tube, about 30 pieces.' }, { q: '', a: 'Yes.' }, { q: 'Can I use the code?', a: 'Yes.' }] }] };
  const st = structCheckPlan(p2, { products: [], reviews: [], faqs: [{ q: 'How long does taffy stay fresh?', a: 'Up to six months sealed, kept cool and dry.' }, { q: 'Do you ship nationwide?', a: 'We ship to every US state from our Ohio kitchen.' }] });
  ok(p2.sections[1].turns.length === 3 && p2.sections[1].turns.every(turnOk) && st.fixes.some((f) => /refilled from the site FAQs/.test(f)), 'empty / stub turns removed and refilled from the real site FAQs');
}

// ---------- 7. holistic structural validator: every section family ----------
{
  const fams = Object.values(SECTION_FAMILIES).flat();
  const assembled = [...src('src/design/library/assemble.js').matchAll(/case '([a-z0-9-]+)'/g)].map((m) => m[1]);
  const missing = [...new Set(assembled)].filter((t) => !fams.includes(t));
  ok(missing.length === 0, 'every section type the assembler renders belongs to a validator family (' + (missing.join(', ') || 'all ' + new Set(assembled).size + ' covered') + ')');
  const cat = { brand: 'Taffy', products: [{ id: 'P1', name: 'Orange Taffy', photos: [{ id: 'P1-PH1', url: 'https://x/orange.jpg', kind: 'packshot' }] }, { id: 'P2', name: 'Peppermint Taffy', photos: [{ id: 'P2-PH1', url: 'https://x/pepper.jpg', kind: 'packshot' }] }],
    reviews: [{ quote: 'Soft, fresh and the kids loved every single flavour in the box', name: 'Ann B.' }, { quote: 'Best saltwater taffy since our last beach trip, truly', name: 'Carl D.' }, { quote: 'Gifted three boxes and everyone asked where I got them', name: 'Eve F.' }],
    faqs: [{ q: 'How long does taffy stay fresh?', a: 'Up to six months sealed, kept cool and dry.' }, { q: 'Do you ship nationwide?', a: 'We ship to every US state from our kitchen.' }] };
  const plan = { campaign: { theme: 'Sweet meets salty' }, sections: [
    { type: 'hero', headline_html: '', cta: 'Shop now \u2192' },
    { type: 'ticker', facts: ['Free shipping over $50', 'undefined', ''] },
    { type: 'bridge', heading_html: '', body: '{{body}}' },
    { type: 'products-2up', items: [{ product: 'P1', name: 'Peppermint Taffy', image: 'https://x/pepper.jpg', cta: 'Shop Orange', blurb: 'Bright citrus chew.' }, { product: 'P9', name: 'Ghost', image: 'https://x/g.jpg' }] },
    { type: 'callout-info', heading_html: 'Up close', item: { product: 'P2', name: 'Peppermint Taffy', image: 'https://x/pepper.jpg', cta: 'Shop Peppermint' }, points: [{ title: 'Cool', body: 'A clean mint finish.' }, { title: '', body: '' }, { title: 'Soft', body: 'Pulled fresh daily.' }] },
    { type: 'transition', kind: 'torn', from: '#F5EDE1', to: '#F5EDE1' },
    { type: 'reviews', heading_html: 'Loved', items: [{ quote: 'This review was written on December 19, 2025', name: 'Janice R. \u{1F1FA}\u{1F1F8} Verified Buyer' }, { quote: 'Soft, fresh and the kids loved every single flavour in the box', name: 'Ann B.' }, { quote: 'Truly the best gift box I have ever ordered for family', name: 'Ann B.' }] },
    { type: 'sms-thread', heading_html: 'FAQ', turns: [{ q: 'How big is the half size tube?', a: 'About thirty pieces in a half-size tube.' }, { q: '', a: 'Yes.' }] },
    { type: 'steps', steps: [{ title: 'Unwrap', body: 'Twist the paper open.' }, { title: '', body: 'null' }] },
    { type: 'compare-table', rows: [{ us: 'Pulled fresh daily', them: 'Sits in a warehouse' }, { us: 'Real fruit', them: '' }, { us: 'Family recipe', them: 'Factory formula' }] },
    { type: 'transition', kind: 'slant', from: '#F5EDE1', to: '#35334B' },
    { type: 'transition', kind: 'slant', from: '#F5EDE1', to: '#35334B' },
  ], reminder: { heading_html: '', cta: '' }, closing_data: { items: [{ product: 'P2', name: 'Orange Taffy', image: 'https://x/orange.jpg', cta: 'Shop Orange' }] } };
  const st = structCheckPlan(plan, cat);
  const S = (t) => plan.sections.find((s) => s.type === t);
  ok(S('hero').headline_html === 'Sweet meets salty' && S('hero').cta === 'Shop now', 'hero: empty headline -> campaign theme, arrow stripped from the button');
  ok(S('ticker').facts.length === 1, 'trust bar: junk / empty facts removed');
  ok(!S('bridge'), 'statement block with only template junk removed');
  const p2 = S('products-alt') || S('products-2up');
  ok(p2 && p2.items.length === 1 && p2.items[0].name === 'Orange Taffy' && p2.items[0].image === 'https://x/orange.jpg' && p2.items[0].cta === 'Shop Now', 'product cards: unknown product removed, name and image matched to the product id, Shop Now');
  ok(S('callout-info').points.length === 2 && S('callout-info').item.cta === 'Shop Now', 'product feature: empty point removed, item button Shop Now');
  ok(!plan.sections.some((s) => s.type === 'transition' && s.from === s.to), 'divider between same-colour sections removed');
  ok(plan.sections.filter((s) => s.type === 'transition').length <= 1, 'stacked / trailing dividers reduced');
  const rv = S('reviews');
  ok(rv && rv.items.length >= 2 && rv.items.every((r) => isRealReviewText(r.quote)) && new Set(rv.items.map((r) => r.name)).size === rv.items.length && !rv.items.some((r) => /written on/.test(r.quote)), 'reviews: widget meta replaced, second card from the same person replaced, distinct real people (' + (rv ? rv.items.map((r) => r.name).join(', ') : '') + ')');
  ok(S('sms-thread').turns.length >= 2 && S('sms-thread').turns.every(turnOk), 'FAQ: stub turn removed and refilled');
  ok(!S('steps'), 'steps block with under 2 real steps removed');
  ok(S('compare-table').rows.length === 2, 'comparison: half-empty row removed');
  ok(plan.reminder.heading_html && plan.reminder.cta, 'closing: heading and button filled');
  ok(plan.closing_data.items[0].name === 'Peppermint Taffy' && plan.closing_data.items[0].image === 'https://x/pepper.jpg' && plan.closing_data.items[0].cta === 'Shop Now', 'closing picks: name / image owned by the product id, Shop Now');
  ok(st.ms < 50 && st.fixes.length >= 12, 'single deterministic pass: ' + st.fixes.length + ' fixes in ' + st.ms + 'ms');
  ok(familyOf('review-post') === 'reviews' && familyOf('myth-fact') === 'faq' && familyOf('transition') === 'divider', 'family lookup');
  // wired LAST in the content check, and unresolved notes reach the dashboard
  const cq = src('src/design/library/content-qa.js');
  ok(cq.indexOf('structCheckPlan(plan, cat)') > cq.indexOf('checkReviews(plan, cat'), 'the structural validator runs after every other plan check (after the offer scrub, photo rules, cards, reviews)');
  const lp = src('src/design/library/loop.js');
  ok(/planNotes = cc\.notes/.test(lp) && /contentHtml\.issues = \[\.\.\.\(contentHtml\.issues \|\| \[\]\), \.\.\.planNotes/.test(lp), 'unfixable structural problems are added to the email\'s dashboard issues (needs a look)');
  ok(lp.indexOf('contentCheckPlan(plan') < lp.indexOf('assembleEmail(ctx, plan)'), 'it runs before the render (pre-render, no extra render round)');
  // contentCheckPlan end-to-end keeps working
  const p3 = { sections: [{ type: 'hero', headline_html: 'Hi', cta: 'Shop Now' }, { type: 'sms-thread', heading_html: 'FAQ', turns: [{ q: 'How big is it?', a: 'About thirty pieces in the tube.' }, { q: 'Can I use the code?', a: 'Yes.' }] }] };
  const cc = contentCheckPlan(p3, cat, {});
  ok(p3.sections[1].turns.length >= 2 && p3.sections[1].turns.every(turnOk), 'contentCheckPlan runs the validator (FAQ refilled)');
}

// ---------- 8. HTML-level structure check ----------
{
  const html = '<table class="email">' +
    '<tr><td data-sec="products" data-layout="P-ALT" style="background:#FFFFFF;"><a class="btn" data-cta="1" href="#">Shop Orange</a><a class="btn" data-cta="1" href="#">Shop best sellers</a></td></tr>' +
    '<tr><td data-sec="sms" style="background:#111111;"><td data-fit="sms">How big is it?</td><td data-fit="sms"></td></td></tr>' +
    '<tr><td data-sec="reviews" style="background:#F5EDE1;"><div data-fit="quote">\u201cThis review was written on December 19, 2025\u201d</div><div data-fit="who">Janice R. \u{1F1FA}\u{1F1F8} Verified Buyer</div><div data-fit="quote">Soft and fresh every time we order</div><div data-fit="who">Ann B.</div><div data-fit="quote">Lovely gift box for the whole family</div><div data-fit="who">Ann B.</div></td></tr>' +
    '<tr><td data-sec="footer"><a class="btn" href="#"> </a></td></tr></table>';
  const r = htmlStructCheck(html, {});
  ok(/>Shop Now</.test(r.html) && />Shop best sellers</.test(r.html), 'HTML: product-name buttons in a products row -> Shop Now; collection buttons kept');
  ok(r.issues.some((x) => /empty question \/ answer/.test(x)), 'HTML: an empty FAQ bubble is flagged');
  ok(r.issues.some((x) => /not a real review/.test(x)), 'HTML: widget text in a review card is flagged');
  ok(r.issues.some((x) => /badge \/ flag/.test(x)), 'HTML: a reviewer name with a badge / flag is flagged');
  ok(r.issues.some((x) => /same person/.test(x)), 'HTML: two cards from the same person are flagged');
  ok(r.issues.some((x) => /no label/.test(x)), 'HTML: an empty button is flagged');
  const c = contentCheckHtml(html, {});
  ok(c.issues.some((x) => /same person/.test(x)) && />Shop Now</.test(c.html), 'contentCheckHtml runs the HTML structure check last');
}

// ---------- 9. guard rails ----------
{
  const kit = src('src/design/library/image-kit.js');
  ok(/KIT_MODEL = 'google\/gemini-3\.1-flash-lite-image'/.test(kit) || /gemini-3\.1-flash-lite-image/.test(kit), 'same image model (no new model)');
  ok(!/chat\(|visionJson\(|fetch\(/.test(src('src/design/library/struct-qa.js')), 'the structural validator makes no model or network call');
}

if (failed) { console.error('FAILED ' + failed); process.exit(1); }
console.log('t57 v248: all passed');
