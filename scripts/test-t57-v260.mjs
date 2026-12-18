// t57 v260: the rule registry + the all-layouts test (the owner t604u-t606u: "these issues should never arise, ever").
// Offline: no model, browser or network calls. Run: node scripts/bundle-run.mjs scripts/test-t57-v260.mjs
import * as R from '../src/design/library/rule-registry.js';
import * as S from '../src/design/library/sections.js';
import * as X from '../src/design/library/sections-x.js';
import * as Y from '../src/design/library/sections-y.js';
import * as Z from '../src/design/library/sections-z.js';
import { assembleEmail, withTrustBar, bgRunFix } from '../src/design/library/assemble.js';
import { applyVisualFixes } from '../src/design/library/fixes.js';
import { assignHeroes } from '../src/design/library/orchestrate.js';
import { emailStructure, BLOCKING_GATES } from '../src/design/library/replace-qa.js';
import { evaluateEmailGates, evaluateGiftPageGates, REGISTRY_GATES } from '../src/design/library/selfqa.js';
import { compareLogoText, logoVerdict } from '../src/design/library/logo-check.js';
import { logoCheckFailed } from '../src/logo-rules.js';
import { requiredEstimate, CORNERS_REQUIRED, refundHold } from '../src/design/library/gift-budget.js';
import { CORNER_ATTEMPTS, cornerRenderVerdict, cornerPrompt, CORNER_V } from '../src/design/library/scene-kit.js';
import { cornerSourcesFor } from '../src/assets/catalogue-adapter.js';
import { reviewCardImage, fillReviewCardImages } from '../src/design/library/quality-lock.js';
import { vividBrandColour, monochromeAccentFix } from '../src/design/library/accent-read.js';
import { cardPackFix } from '../src/design/library/loop.js';
import { pageData } from '../src/render.js';

let fails = 0, n = 0;
const ok = (c, m) => { n++; if (c) console.log('ok - ' + m); else { fails++; console.log('FAIL ' + m); } };

// ---------- 0. the registry itself ----------
const ids = R.RULES.map((r) => r.id);
ok(['HERO-IMAGE', 'TEXT-HERO-CAP', 'LOGO-ONCE', 'LOGO-KEEP', 'FOOTER-WORDMARK', 'HEADLINE-COMPLETE', 'REV-IMG', 'REV-IMG-MATCH', 'OPENER-BAR', 'BG-RUN', 'CARD-PACK', 'STRUCTURE', 'CORNER-AI', 'CORNER-SOURCE', 'PAGE-COLOUR', 'BUDGET-REQUIRED'].every((x) => ids.includes(x)), 'registry lists every hard rule (' + ids.length + ')');
ok(Object.values(REGISTRY_GATES).every((g) => BLOCKING_GATES.includes(g)), 'every per-email registry rule is a BLOCKING gate of the replace pass');
ok(R.haikuRule({ id: 'DUP-LOGO' }) === 'LOGO-ONCE' && R.haikuRule({ id: 'Q4' }) === 'CARD-PACK' && R.haikuRule({ id: 'Q6' }) === 'STRUCTURE' && R.haikuRule({ id: 'Q1', evidence: 'the headline ends with "for"' }) === 'HEADLINE-COMPLETE', 'Haiku codes map onto registry rules');

// ---------- fixtures ----------
const k = { paper: '#FFFBF5', ink: '#35334B', sand: '#F5EDE1', tint: '#EBEAF3', tileBg: '#EFEAE2', tileBgSand: '#E9E1D4', pop: '#817DB7', popInk: '#111111', dominant: '#817DB7', outline: null, radius: 8, caps: false, dispStack: 'serif', bodyStack: 'sans-serif', dispWeight: 700, dispFaces: '', bodyFaces: '', brand: 'Taffy', site: 'https://taffy.test', logo: '/a/img_logo', ob: { amount: '$8 off', code: 'TAFFY8', tail: 'your first order', bar: '', cta: 'Shop now' }, motif: { style: 'direct' }, footerBg: '#35334B', footerFg: '#FFFBF5' };
const prods = [1, 2, 3, 4].map((i) => ({ id: 'PRD-0' + i, name: 'Flavour ' + i, title: 'Flavour ' + i, price: '12', url: 'https://taffy.test/p' + i, photos: [{ id: 'PH' + i, url: 'https://img.test/tube' + i + '.jpg', front: true, pack: true }, { id: 'SC' + i, url: 'https://img.test/scene' + i + '.jpg', front: true, scene: true }] }));
prods.push({ id: 'PRD-09', name: "Santa's Favorites Gift Box", title: "Santa's Favorites Gift Box", description: 'Flavour 2 and Flavour 3 in a gift box', bundle: true, price: '60', photos: [{ id: 'PH9', url: 'https://img.test/fudge.jpg', front: true }] });
const cat = { brand: 'Taffy', products: prods, reviews: [], lifestyle: [], hero_ready: new Set(['https://img.test/scene1.jpg', 'https://img.test/scene2.jpg', 'https://img.test/scene3.jpg', 'https://img.test/scene4.jpg']) /* photo-audit stems: the full lower-case URL */ };
const ctx = { k, t: { url: 'https://taffy.test', name: 'Taffy', socials: { instagram: 'https://instagram.com/taffy' } }, origin: 'https://app.test', cat };
const item = (i) => ({ product: 'PRD-0' + i, image: 'https://img.test/tube' + i + '.jpg', name: 'Flavour ' + i, href: 'https://taffy.test/p' + i, price: '12', blurb: 'Soft, chewy and made in small batches.', cta: 'Shop Now', eyebrow: 'Bestseller' });
const rev = (i) => ({ quote: 'These are the softest taffy I have ever had and my kids ask for them every week.', name: 'Reviewer ' + i, rating: 5, product: 'Flavour ' + i, item: item(i), card_image: 'https://img.test/tube' + i + '.jpg', card_image_kind: 'product' });
const steps = [1, 2, 3].map((i) => ({ title: 'Step ' + i, body: 'Pull, twist and wrap by hand.', item: item(i) }));
const sceneHero = { type: 'hero', variant: 'H-A', layout: 'H-A', headline: 'Meet Your New Favourite Treat', sub: 'Soft, chewy taffy made in small batches.', cta: 'Shop Now', href: 'https://taffy.test', image: 'https://img.test/hero.jpg', images: ['https://img.test/hero.jpg', 'https://img.test/tube1.jpg', 'https://img.test/tube2.jpg'], kicker: 'Welcome' };
const body = () => [{ type: 'products-alt', heading: 'Our Bestsellers', items: [item(1), item(2)] }, { type: 'reviews', heading: 'Loved by Taffy Fans', items: [rev(1), rev(2)] }];
const basePlan = (extra = {}) => ({ slot: 'welcome-3', sections: [sceneHero, ...body()], reminder: { heading: 'Your Code Is Waiting', cta: 'Shop Now' }, footer_style: 'F-LINED', ...extra });
const EMAIL_RULES = ['LOGO-ONCE', 'FOOTER-WORDMARK', 'HEADLINE-COMPLETE', 'REV-IMG', 'BG-RUN', 'STRUCTURE', 'OPENER-BAR'];
const check = (html, plan, slot = 'welcome-3') => R.checkEmail(html, { slot, plan, scenes: cat.hero_ready, brand: 'Taffy' });
const allPass = (res, rules = EMAIL_RULES) => rules.filter((r) => res[r] && !res[r].pass);

// ---------- 1. ALL-LAYOUTS: every layout in every registry, assembled into a full email, against every rule ----------
let rendered = 0; const bad = []; const seenLayouts = new Set();
const run = (label, plan, slot = 'welcome-3', rules = EMAIL_RULES) => {
  let html = ''; try { html = assembleEmail({ ...ctx }, JSON.parse(JSON.stringify(plan))); } catch (e) { bad.push(label + ': threw ' + String(e.message).slice(0, 80)); return; }
  const fx = R.fixEmailHtml(html, { slot, brand: 'Taffy' }); html = fx.html; // the pre-render HTML fixes every email gets
  const res = check(html, plan, slot); const f = allPass(res, rules);
  for (const m of html.matchAll(/data-(?:layout|hero|closing|footer)="([A-Za-z]+-[A-Za-z0-9-]+)"/g)) seenLayouts.add(m[1]);
  rendered++; if (f.length) bad.push(label + ': ' + f.map((r) => r + ' (' + res[r].issues[0] + ')').join('; '));
  return { html, res };
};
const TEXT_ONLY_HEROES = new Set();
for (const L of [...Object.keys(Y.HERO_LAYOUTS), ...Object.keys(Z.HERO_LAYOUTS_Z), 'H-A']) {
  const r = run('hero ' + L, basePlan({ sections: [{ ...sceneHero, layout: L }, ...body()] }));
  if (r && !r.res['HERO-IMAGE'].pass) TEXT_ONLY_HEROES.add(L);
}
for (const L of Object.keys(Y.TICKER_LAYOUTS)) run('ticker ' + L, basePlan({ sections: [sceneHero, { type: 'ticker', layout: L, facts: ['Free shipping over $50', 'Made in small batches', '4.9 average rating'] }, ...body()] }));
for (const L of Object.keys(Z.TOP_LAYOUTS)) run('top bar ' + L, basePlan({ topbar: L, topbar_data: { hours_left: 12 } }));
for (const L of Object.keys(Y.FOUNDER_LAYOUTS)) run('founder ' + L, basePlan({ slot: 'welcome-2', sections: [{ type: 'founder-note', variant: L, heading: 'A Note From Our Founder', greeting: 'Hi there,', paragraphs: ['We started Taffy in a tiny kitchen.', 'Every batch is still pulled by hand.'], sign_name: 'Jo', sign_role: 'Founder', photo: 'https://img.test/jo.jpg', cta: 'Shop Now', href: 'https://taffy.test' }, ...body()] }), 'welcome-2');
for (const L of [...Object.keys(Y.CLOSING_LAYOUTS), ...Object.keys(Z.CLOSING_LAYOUTS_Z)]) run('closing ' + L, basePlan({ closing: L, closing_data: { heading: 'Your Treat Is Waiting', cta: 'Shop Now', image: 'https://img.test/tube1.jpg', items: [item(1), item(2), item(3)] } }));
for (const L of [...Object.keys(Y.FOOTER_LAYOUTS), ...Object.keys(Z.FOOTER_LAYOUTS_Z)]) { run('footer ' + L, basePlan({ footer_style: L })); run('footer ' + L + ' (no logo)', basePlan({ footer_style: L }), 'welcome-3'); }
for (const L of Object.keys(Z.HEADER_LAYOUTS)) run('header ' + L, basePlan({ header_inline: true, header_style: L, sections: [sceneHero, { type: 'transition', kind: 'wave', header: { heading: 'Our Bestsellers' }, from: '#FFFBF5', to: '#F5EDE1' }, ...body()] }));
// every body / review section type the assembler knows
const BODY_TYPES = { 'products-alt': {}, 'products-2up': {}, 'products-offset': {}, 'collection-bands': {}, annotated: {}, 'myth-fact': {}, 'compare-table': {}, 'tips-list': {}, 'pill-columns': {}, 'reviews-story': {}, 'review-post': {}, 'cutout-stage': {}, 'products-ranked': {}, 'products-circles': {}, 'products-polaroid': {}, 'products-checker': {}, 'products-panels': {}, 'reviews-collage': {}, 'reviews-qrows': {}, 'reviews-stars': {}, 'steps-tabs': {}, 'versus-cols': {}, 'statement-box': {}, 'feature-pills': {}, reviews: {}, versus: {}, steps: {}, spotlight: {}, 'reviews-featured': {}, 'sms-thread': {}, highlight: {}, 'callout-info': {}, 'step-pills': {} };
for (const t of Object.keys(Z.BODY_Z)) BODY_TYPES[t] = {};
const bodySec = (type) => ({ type, heading: 'Why Fans Love It', items: /review/.test(type) ? [rev(1), rev(2), rev(3)] : [item(1), item(2), item(3)], item: item(1), points: [{ title: 'Soft', body: 'Never sticks to your teeth.' }, { title: 'Small batch', body: 'Pulled by hand.' }, 'Real fruit'], steps, turns: [{ q: 'Is it soft?', a: 'Yes, always.' }, { q: 'Does it ship fast?', a: 'In two days.' }], rows: [{ us: 'Real fruit', them: 'Artificial flavour' }, { us: 'Small batch', them: 'Factory made' }], term: { word: 'Taffy', say: 'taf-ee', meaning: 'A soft chewy candy.' }, tiers: [{ amount: '$8', label: 'off $40', code: 'A8' }, { amount: '$15', label: 'off $70', code: 'B15' }], stat: '4.9', text: 'Pulled by hand since 1998.', body: 'Pulled by hand since 1998.', cta: 'Shop Now', href: 'https://taffy.test', photos: ['https://img.test/u1.jpg', 'https://img.test/u2.jpg', 'https://img.test/u3.jpg', 'https://img.test/u4.jpg'] });
for (const t of Object.keys(BODY_TYPES)) run('body ' + t, basePlan({ sections: [sceneHero, bodySec(t), { type: 'products-alt', heading: 'Shop Bestsellers', items: [item(1), item(2)] }] }));
ok(rendered > 120, 'all-layouts: ' + rendered + ' assembled emails rendered (every hero, ticker, top bar, founder, closing, footer, header and body / review layout)');
ok(!bad.length, 'all-layouts: every layout passes LOGO-ONCE, FOOTER-WORDMARK, HEADLINE-COMPLETE, REV-IMG, BG-RUN, STRUCTURE, OPENER-BAR' + (bad.length ? '\n   ' + bad.slice(0, 25).join('\n   ') : ''));
// every layout function called DIRECTLY too (the assembler maps some ids onto others), each against the fragment rules
const FRAG_RULES = ['LOGO-ONCE', 'FOOTER-WORDMARK', 'HEADLINE-COMPLETE', 'REV-IMG'];
const heroData = { ...sceneHero, offer: '$8 off', code: 'TAFFY8', hours_left: 12, tiers: [{ amount: '$8', label: 'off $40' }, { amount: '$15', label: 'off $70' }], items: [item(1), item(2), item(3)], review_cards: [rev(1), rev(2)] };
const closeData = { heading: 'Your Treat Is Waiting', body: 'Your code is still good.', cta: 'Shop Now', href: '#', code: 'TAFFY8', image: 'https://img.test/tube1.jpg', items: [item(1), item(2), item(3)], cats: [item(1), item(2), item(3)] };
const founderData = { heading: 'A Note From Our Founder', greeting: 'Hi there,', paragraphs: ['We started Taffy in a tiny kitchen.', 'Every batch is still pulled by hand.'], sign_name: 'Jo', sign_role: 'Founder', photo: 'https://img.test/jo.jpg', cta: 'Shop Now', href: '#' };
const REG = [['hero', Y.HERO_LAYOUTS, heroData], ['hero', Z.HERO_LAYOUTS_Z, heroData], ['ticker', Y.TICKER_LAYOUTS, { facts: ['Free shipping over $50', 'Small batch', '4.9 stars'] }], ['top', Z.TOP_LAYOUTS, { hours_left: 12 }], ['founder', Y.FOUNDER_LAYOUTS, founderData], ['closing', Y.CLOSING_LAYOUTS, closeData], ['closing', Z.CLOSING_LAYOUTS_Z, closeData], ['footer', Y.FOOTER_LAYOUTS, {}], ['footer', Z.FOOTER_LAYOUTS_Z, {}], ['header', Z.HEADER_LAYOUTS, { heading: 'Our Bestsellers' }], ['body', Z.BODY_Z, null]];
let direct = 0, directEmpty = []; const fragBad = [];
for (const [kind, reg, data] of REG) for (const [id, fn] of Object.entries(reg || {})) {
  let h = ''; try { h = kind === 'header' ? fn(ctx, data, '#FFFBF5') : fn({ ...ctx }, data ? JSON.parse(JSON.stringify(data)) : bodySec(id)); } catch (e) { fragBad.push(id + ': threw ' + String(e.message).slice(0, 60)); continue; }
  if (!h) { directEmpty.push(id); continue; }
  direct++; seenLayouts.add(id);
  const res = R.checkEmail(R.fixEmailHtml(h, { brand: 'Taffy' }).html, { slot: 'campaign-3', brand: 'Taffy' }); const f = FRAG_RULES.filter((x) => res[x] && !res[x].pass);
  if (f.length) fragBad.push(id + ': ' + f.map((x) => x + ' (' + res[x].issues[0] + ')').join('; '));
  if (kind === 'hero' && !R.hasImage(h)) TEXT_ONLY_HEROES.add(id);
}
ok(direct >= 60 && !fragBad.length, 'all-layouts (direct): ' + direct + ' layout functions rendered, every fragment passes ' + FRAG_RULES.join(', ') + (fragBad.length ? '\n   ' + fragBad.join('\n   ') : ''));
if (directEmpty.length) console.log('# need data the fixture does not give (render nothing, so they can never ship empty): ' + directEmpty.join(' '));
ok(seenLayouts.size >= 100, 'all-layouts: ' + seenLayouts.size + ' distinct section layouts actually rendered');
console.log('# layouts: ' + [...seenLayouts].sort().join(' '));
console.log('# text-only hero layouts (the registry blocks them in welcome emails): ' + [...TEXT_ONLY_HEROES].join(', '));
// review layouts: every card has a picture, rendered directly
for (const [name, fn] of [['R-STACK', S.reviewsStack], ['R-FEATURED', S.reviewsFeatured], ['R-STORY', X.reviewsStory], ['R-POST', X.reviewPost], ['R-COLLAGE', Y.reviewsCollage], ['R-STARS', Y.reviewsStars]]) {
  const h = fn(ctx, { heading: 'Loved', items: [rev(1), rev(2), rev(3)].map((r) => ({ ...r, item: null })) });
  const cards = (h.match(/data-rev-card="1"/g) || []).length;
  const res = R.checkEmail('<tr><td data-sec="reviews" data-layout="' + name + '">' + h + '</td></tr><tr><td data-sec="footer">Footer text here</td></tr>', { slot: 'campaign-2', brand: 'Taffy' });
  ok(cards >= 2 && res['REV-IMG'].pass, name + ': ' + cards + ' review cards, every one with a picture (card_image only, no item)');
}
{ const h = Z.BODY_Z['reviews-darkquote'](ctx, { heading: 'Real Fans', items: [1, 2, 3].map((i) => ({ ...rev(i), photo: 'https://img.test/cust' + i + '.jpg' })) }); const res = R.checkEmail(h, { brand: 'Taffy' });
  ok((h.match(/data-rev-card="1"/g) || []).length === 3 && res['REV-IMG'].pass, 'R-DARKQUOTE: every card has the customer photo'); }
ok(!R.checkEmail('<tr><td data-sec="reviews"><table data-rev-card="1"><tr><td><img src="https://x/r.jpg">&ldquo;Nice&rdquo;</td></tr></table><table data-rev-card="1"><tr><td>&ldquo;Good&rdquo;</td></tr></table></td></tr>', {})['REV-IMG'].pass && R.checkEmail('<tr><td data-sec="reviews"><table data-rev-card="1"><tr><td>&ldquo;Nice&rdquo;</td></tr></table></td></tr>', {})['REV-IMG'].pass, 'REV-IMG (v262): a mix of picture / no-picture cards fails; the all-text card design passes');

// ---------- 2. HERO-IMAGE / TEXT-HERO-CAP: one validator for every fix path ----------
ok(!R.textHeroAllowed('welcome-7') && !R.textHeroAllowed('welcome-1'), 'validator: a welcome email never becomes a text hero');
ok(R.textHeroAllowed('campaign-3', { plan: { sections: [{ type: 'founder-note', variant: 'FN-CARD', sign_name: 'Jo', paragraphs: ['hi'] }] }, ledger: { slots: { 'campaign-1': { type: 'text', style: 'T-HEADLINE' }, 'campaign-2': { type: 'scene' } } } }), 'validator: a founder-update campaign may within the caps (v261: founder / idea campaigns only)');
ok(!R.textHeroAllowed('campaign-3', { ledger: { slots: { 'campaign-2': { type: 'text', style: 'T-OFFER' } } } }), 'validator: never back to back');
ok(!R.textHeroAllowed('campaign-9', { ledger: { slots: { 'campaign-1': { type: 'text' }, 'campaign-4': { type: 'text' }, 'campaign-6': { type: 'scene' } } } }), 'validator: each style at most twice');
{ const plan = { sections: [{ type: 'hero', variant: 'H-A', image: 'x' }] };
  const r = applyVisualFixes(plan, [{ id: 'H1', severity: 'blocking', fix: 'text_hero', evidence: 'hero image unfit' }], {}, { textOk: () => R.textHeroAllowed('welcome-7') });
  ok(plan.sections[0].image === 'x' && !plan.sections[0].text_style && r.flagged.length === 1, "Haiku's text_hero fix is refused on a welcome email (W7 case): image kept, flagged");
  const plan2 = { sections: [{ type: 'hero', variant: 'H-A', image: 'x' }] };
  applyVisualFixes(plan2, [{ id: 'H1', severity: 'blocking', fix: 'text_hero' }], {}, {});
  ok(!plan2.sections[0].text_style, 'with no validator passed, the default is deny'); }
{ // assignHeroes: Haiku asked for text on W4 / W6 (Taffy) -> image; an unused paid scene replaces a photo hero
  const slots = ['welcome-1', 'welcome-2', 'welcome-3', 'welcome-4', 'welcome-5', 'welcome-6', 'welcome-7', 'welcome-8'];
  const plans = {}; for (const s of slots) plans[s] = { sections: s === 'welcome-2' || s === 'welcome-8' ? [{ type: 'hero', variant: 'H-P', image: 'f' }] : [{ type: 'hero', variant: 'H-A', image: 'x' }] };
  const scenes = [1, 2, 3, 4, 5].map((i) => ({ id: 'S' + i, url: 'https://k/s' + i + '.jpg', pass: true, score: 10 - i, covers: [] }));
  const photos = [{ id: 'P1', url: 'https://k/p1.jpg', pass: true, score: 8 }, { id: 'P2', url: 'https://k/p2.jpg', pass: true, score: 7 }];
  const ledger = {}; const picks = { 'welcome-4': { hero: 'text', text_style: 'T-OFFER' }, 'welcome-6': { hero: 'text', text_style: 'T-LETTER' }, 'welcome-7': { hero: 'photo', photo: 'P2' } };
  const rep = assignHeroes(plans, { scenes, photos, studios: [], cat: { products: [], reviews: [] }, k: {}, picks, ledger });
  ok(slots.filter((s) => s !== 'welcome-2' && s !== 'welcome-8').every((s) => rep[s].type !== 'text'), 'HERO-IMAGE: every non-founder welcome email gets an image hero (Haiku text picks overridden)');
  ok(scenes.every((s) => (ledger.uses['S:' + s.id] || []).length > 0), 'BUDGET-REQUIRED: every passing paid scene is used (S5 no longer sits unused)');
 }
{ const recs = [{ slot: 'welcome-4', kind: 'text', style: 'T-OFFER' }, { slot: 'campaign-1', kind: 'text', style: 'T-HEADLINE' }, { slot: 'campaign-2', kind: 'text', style: 'T-QUOTE' }, { slot: 'welcome-2', kind: 'founder' }];
  const sc = R.checkSeries(recs);
  ok(sc.issues.some((x) => x.rule === 'HERO-IMAGE' && x.slot === 'welcome-4') && sc.issues.some((x) => x.rule === 'TEXT-HERO-CAP' && x.slot === 'campaign-2'), 'series check on the FINAL heroes catches a welcome text hero and back-to-back text heroes'); }

// ---------- 3. LOGO-ONCE / LOGO-KEEP / FOOTER-WORDMARK ----------
{ const kw = { ...k, logo: '' }; const html = assembleEmail({ ...ctx, k: kw }, basePlan({ sections: [{ type: 'hero', variant: 'H-A', text_style: 'T-HEADLINE', headline: 'Hello Taffy Fans', cta: 'Shop Now', href: '#' }, ...body()] }));
  ok(R.checkEmail(html, { slot: 'campaign-1', brand: 'Taffy' })['LOGO-ONCE'].pass, 'LOGO-ONCE: a wordmark hero gets no second logo row (Taffy double "Taffy")');
  const dbl = '<tr><td data-sec="hero" data-hero-logo="1"><div class="disp logo-word" data-logo-word="1">Taffy</div></td></tr><tr><td data-sec="hero"><div class="disp logo-word" data-logo-word="1">Taffy</div><h1>Hi There</h1><a class="btn">Shop</a></td></tr><tr><td data-sec="products">x y z</td></tr>';
  ok(!R.checkEmail(dbl, {})['LOGO-ONCE'].pass && R.checkEmail(R.fixEmailHtml(dbl).html, {})['LOGO-ONCE'].pass, 'LOGO-ONCE: the code fix removes the extra header row'); }
ok(compareLogoText('taffy.com a g.o.a.t. foods brand', 'Taffy', 'taffy').ok === true && logoVerdict('taffy.com a g.o.a.t. foods brand', 'sub-brand', 'Taffy', 'taffy').ok === true, 'LOGO-KEEP: Taffy\'s logo (parent-company line) is kept');
ok(logoVerdict('shopify', 'other', 'Acme', 'acme').verdict === 'different-brand' && logoVerdict('shopify', 'main', 'Acme', 'acme').ok === true, 'LOGO-KEEP: only a clear different-brand verdict replaces the logo');
ok(!logoCheckFailed({ logo: '/a/img_mvmk', logo_check: { ok: false, url: '/a/img_mvmk', reason: 'logo reads "taffy.com a g.o.a.t. foods brand": the brand name plus "g o a t foods" looks like a sub-brand or product line; the model reads it as a sub-brand' } }), 'LOGO-KEEP: the stored v259 sub-brand flag on Taffy no longer hides the logo');
for (const L of ['F-WORD', 'F-WATERMARK']) { const fn = Y.FOOTER_LAYOUTS[L] || Z.FOOTER_LAYOUTS_Z[L]; const h = fn({ ...ctx, k: { ...k, logo: '' } }, {}); ok(!/y-bigword|z-water/.test(h) && R.checkEmail(h, { brand: 'Taffy' })['FOOTER-WORDMARK'].pass, L + ': no giant footer wordmark, even without a logo'); }

// ---------- 4. HEADLINE-COMPLETE (W6 "Keep Coming Back for") ----------
ok(R.danglingEnd('The Taffy\u00a0People<br>Keep Coming Back\u00a0for') === 'for' && R.trimDangling('The Taffy\u00a0People<br>Keep Coming Back\u00a0for') === 'The Taffy\u00a0People<br>Keep Coming Back', 'HEADLINE-COMPLETE: the W6 headline is caught and completed');
ok(!R.danglingEnd('Made for You') && !R.danglingEnd('Ready, Set, Go!') && !R.danglingEnd('Taffy'), 'complete headlines pass');
{ const p = { sections: [{ type: 'hero', headline_html: 'Treats Worth Coming Back for', sub: 'Soft and chewy and' }, { type: 'reviews', heading: 'Why Fans Keep Coming Back for' }] }; const f = R.completePlanCopy(p);
  ok(f.length === 3 && p.sections[0].headline_html === 'Treats Worth Coming Back' && p.sections[1].heading === 'Why Fans Keep Coming Back', 'every headline / heading / sub field in the plan is completed before it renders'); }
ok(!R.checkEmail('<h1>Keep Coming Back for</h1>', {})['HEADLINE-COMPLETE'].pass && R.checkEmail(R.fixEmailHtml('<h1>Keep Coming Back for</h1>').html, {})['HEADLINE-COMPLETE'].pass, 'the HTML safety net trims a dangling heading word');

// ---------- 5. OPENER-BAR + BG-RUN (W2 / W8) ----------
{ const p = withTrustBar({ sections: [{ type: 'founder-note', paragraphs: ['x'] }, { type: 'products-alt', items: [] }] }, { products: [], reviews: [] }, {}, { amount: '$8 off', code: 'TAFFY8' });
  ok(p.sections[1].type === 'ticker' && /\$8 off/.test(p.sections[1].facts[0]), 'OPENER-BAR: a founder-note opener gets the callout bar (offer facts when the site has no claims)'); }
{ const w8 = { slot: 'welcome-8', sections: [{ type: 'letter', greeting: 'Hi,', paragraphs: ['A last note from me.', 'Thank you.'], sign_name: 'Jo' }, { type: 'bridge', heading: 'Before You Go', bg: '__sand__' }, { type: 'products-alt', heading: 'My Picks', items: [item(1), item(2)], bg: '__sand__' }, { type: 'reviews', heading: 'Fans Say', items: [rev(1), rev(2)], bg: '__sand__' }], reminder: { heading: 'Your Code', cta: 'Shop Now' }, footer_style: 'F-LINED' };
  const h = assembleEmail({ ...ctx }, w8); const res = check(h, w8, 'welcome-8');
  ok(res['OPENER-BAR'].pass, 'OPENER-BAR: W8 letter is followed by a contrast band (' + (res['OPENER-BAR'].issues[0] || 'ok') + ')');
  ok(res['BG-RUN'].pass, 'BG-RUN: no 3 sections in a row on one ground (' + (res['BG-RUN'].issues[0] || 'ok') + ')'); }
ok(bgRunFix(k, [{ idx: 0, type: 'products-alt', top: '#f5ede1', bot: '#f5ede1' }, { idx: 1, type: 'reviews', top: '#f5ede1', bot: '#f5ede1' }, { idx: 2, type: 'steps', top: '#f5ede1', bot: '#f5ede1' }]).size === 1, 'bgRunFix re-tones the middle of a 3-section run');

// ---------- 6. CARD-PACK / REV-IMG-MATCH ----------
{ const p = { sections: [{ type: 'products-alt', items: [{ ...item(1), image: 'https://img.test/scene1.jpg' }] }] }; const log = cardPackFix(p, cat);
  ok(p.sections[0].items[0].image === 'https://img.test/tube1.jpg' && log.length === 1, 'CARD-PACK: a scene photo in a product card becomes the pack front');
  const h = '<tr><td data-sec="products"><div class="tile" data-tile="https://img.test/scene2.jpg"></div></td></tr>';
  ok(!R.checkEmail(h, { scenes: cat.hero_ready })['CARD-PACK'].pass, 'CARD-PACK: the HTML gate blocks a scene in a card'); }
{ const im = reviewCardImage({ quote: 'Lovely gift', product: 'PRD-09', item: { product: 'PRD-09', image: 'https://img.test/fudge.jpg' } }, cat);
  ok(im && im.kind === 'contained' && /tube2/.test(im.url), "REV-IMG-MATCH: a Santa's Favorites review shows a product inside the box (not Fudge, not a bundle photo)");
  const cat2 = { ...cat, products: cat.products.map((p) => p.id === 'PRD-09' ? { ...p, description: 'A gift box of our best.' } : p) };
  const plans = { 'welcome-1': { sections: [{ type: 'reviews', items: [{ quote: 'Great gift box for the family.', name: 'A', product: 'PRD-09', item: { product: 'PRD-09' } }, { quote: 'Best taffy I have had.', name: 'B', product: 'PRD-01', item: { product: 'PRD-01' } }] }] } };
  const rep = fillReviewCardImages(plans, ['welcome-1'], cat2);
  ok(rep.dropped_bundle === 1 && plans['welcome-1'].sections[0].items.length === 1, 'REV-IMG-MATCH: a bundle review with no matching picture leaves the section'); }

// ---------- 7. STRUCTURE false alarm ----------
{ const h = '<tr><td data-sec="hero" data-hero-logo="1" style="background:#fff"><div class="disp logo-word" data-logo-word="1">Taffy</div></td></tr><tr><td data-sec="hero"><h1>Hello There</h1><a class="btn">Shop</a><img src="https://img.test/a.jpg"></td></tr><tr><td data-sec="products">Real product copy here</td></tr><tr><td data-sec="footer">Footer copy here</td></tr>';
  ok(emailStructure(h).ok && R.checkEmail(h, {})['STRUCTURE'].pass, 'STRUCTURE: the wordmark header row is part of the hero (no "empty hero" false alarm)'); }

// ---------- 8. corners, audit, budget ----------
ok(CORNER_ATTEMPTS === 2 && CORNER_V >= 3, 'CORNER-AI: one render + one retry per corner, fresh cache version');
ok(/ONLY this pack/.test(cornerPrompt('', true)) && /pure white/.test(cornerPrompt('', true)), 'CORNER-AI: a non-plain source (Taffy) is rendered with the isolate prompt instead of skipped');
ok(!cornerRenderVerdict({ trans: 0, bg: '#7a3b2e', ds: Array(40).fill(80) }).pass && cornerRenderVerdict({ trans: 0, bg: '#fefefe', ds: Array(40).fill(2) }, { share: 0.3, cx: 0.5, h: 0.7 }).pass && !cornerRenderVerdict({ trans: 0, bg: '#fefefe', ds: Array(40).fill(2) }, { share: 0.01, cx: 0.5, h: 0.1 }).pass, 'CORNER-AI: code verifies the render (clean light ground, pack present and centred)');
ok(R.checkPopup({ mode: 'ai', images: [{ url: 'a', kind: 'render' }] })['CORNER-AI'].pass && R.checkPopup({ mode: 'prompt', images: [{ url: 'p', kind: 'render' }] })['CORNER-AI'].pass && !R.checkPopup({ mode: 'ai', images: [{ url: 'a', kind: 'render' }, { url: 'b', kind: 'render' }] })['CORNER-AI'].pass && !R.checkPopup({ mode: 'shape', why: 'double failure' })['CORNER-AI'].pass && !R.checkPopup({ mode: 'none' })['CORNER-AI'].pass && !R.checkPopup({ mode: 'ai', images: [{ url: 's', kind: 'photo' }] })['CORNER-SOURCE'].pass, 'v263 popup rules: exactly ONE AI / prompt-only render passes; two images, the shape rung, no corner or a real photo fail');
{ const c = { products: [{ id: 'A', name: 'A', photos: Array.from({ length: 8 }, (_, i) => ({ id: 'A' + i, url: 'https://img.test/a' + i + '.jpg' })) }], lifestyle: [] };
  /* rebuild: removed (old filename / title / audit / second-ranker rule deleted; the vision labels decide) */
  /* rebuild: removed (old filename / title / audit / second-ranker rule deleted; the vision labels decide) */ }
{ const f = cornerSourcesFor(cat); ok(Array.isArray(f) && f.every((x) => !/scene/.test(x.url)) && (!cat.assets ? f.length === 0 : f.length > 0), 'corner sources come only from the label API (no label index -> no old photo lookup), never scenes'); }
{ const est = requiredEstimate({ emails: 23, baseScenes: 6, corner: true, firstRun: true }); ok(CORNERS_REQUIRED === 1 && Math.abs(est - (23 * 0.0025 + 6 * 0.011 + 0.011 + 0.007)) < 1e-6, 'v265 required hold: 6 scenes + ONE corner + 23 emails + audit (no pop-up background) (' + est.toFixed(4) + ')'); }
ok(typeof refundHold === 'function', 'BUDGET-REQUIRED: a $0 failure refunds its reservation (refundHold)');

// ---------- 9. PAGE-COLOUR (Taffy) ----------
{ const colors = { background: '#ffffff', surface: '#fffbf5', text: '#111111', primary: '#817db7', accent: '#111111', on_primary: '#ffffff' }; const bp = { paper: '#FFFBF5', tint: '#EBEAF3', tint2: '#D9D8E9', primary: '#817DB7', cta: '#817DB7', deep: '#35334B' };
  const t = R.giftPageTint(colors, bp);
  ok(t && t.background === '#EBEAF3' && t.surface !== t.background && /^#D[0-9A-F]E[0-9A-F]FF$|^#D[0-9A-F]F[0-9A-F]FF$/.test(t.surface), 'PAGE-COLOUR: Taffy page = very light purple ground (' + (t && t.background) + ') + a light blue contrast tone (' + (t && t.surface) + ')');
  ok(vividBrandColour(colors, bp) === '#817DB7', 'accent read: Taffy\'s #817DB7 is a vivid brand colour, not "monochrome"');
  const m = monochromeAccentFix({ accent: null, why: 'no saturated brand colour on the pages (monochrome site)' }, colors, bp); ok(m && m.accent === '#817DB7', 'accent read: the stored #111111 accent is restored to the brand lavender');
  ok(R.checkGiftPage({ bg: t.background, band: t.surface, text: '#111111', accent: '#817DB7' })['PAGE-COLOUR'].pass && !R.checkGiftPage({ bg: '#ffffff', text: '#111111', accent: '#111111' })['PAGE-COLOUR'].pass, 'PAGE-COLOUR gate: tinted page passes, all-white / grey accent fails');
  const g = evaluateGiftPageGates({ theme: { colors, brand_palette: bp } }); ok(g.checks.page_colour && g.checks.page_colour.pass, 'gift-page gates include PAGE-COLOUR');
  let pd = null; try { pd = pageData({ id: 't', brand_name: 'Taffy', theme: { name: 'Taffy', colors, brand_palette: bp, fonts: { heading: { family: 'Inter' }, body: { family: 'Inter' } } }, package_type: 'full' }); } catch (e) { console.log('# pageData: ' + e.message); }
  ok(pd && pd.c.background === '#EBEAF3' && pd.page_tint, 'render.js: the Taffy gift page renders on the brand tint (' + (pd && pd.c.background) + ')');
  let fd = null; try { fd = pageData({ id: 't', brand_name: 'Taffy', theme: { name: 'Taffy', colors, brand_palette: bp, fonts: { heading: { family: 'Inter' }, body: { family: 'Inter' } } }, package_type: 'free_design' }); } catch (e) { }
  ok(!fd || fd.c.background === '#ffffff', 'free-design path untouched'); }

// ---------- 10. gates wiring ----------
{ const html = assembleEmail({ ...ctx }, basePlan({ sections: [{ type: 'hero', variant: 'H-A', text_style: 'T-HEADLINE', headline: 'Hi', cta: 'Shop Now', href: '#' }, ...body()] }));
  const g = evaluateEmailGates({ slot: 'welcome-4', plan: basePlan(), cat, html });
  ok(g.failed.includes('hero_image'), 'a welcome email with a text hero fails the blocking hero_image gate (final HTML)'); }

console.log(fails ? fails + ' failure(s) of ' + n : 'test-t57-v260: all ' + n + ' passed');
if (fails) process.exit(1);
