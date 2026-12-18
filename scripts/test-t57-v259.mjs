// t57 v259 (the owner t596u): blocking means REPLACE, never empty. Replace pass, final structure check, budget, leases, series, logo wordmark.
import fs from 'node:fs';
import { emailStructure, replaceCards, fillerSection, replaceHero, verifiedAlternative, BLOCKING_GATES } from '../src/design/library/replace-qa.js';
import { ensureBody, copyFallback, finalReviewFixes, replacePlan } from '../src/design/library/loop.js';
import { bundleAllowed, verifiedFronts } from '../src/design/library/photo-rules.js';
import { popAccent, isVibrant } from '../src/pop-accent.js';
import { logoCheckFailed } from '../src/logo-rules.js';
import { leaseValue } from '../src/pipeline.js';

import { chat, MODEL } from '../src/generate.js';
import { evaluateEmailGates } from '../src/design/library/selfqa.js';
import { requiredEstimate, tryHold, REQ_EST } from '../src/design/library/gift-budget.js';
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.error('FAIL', m); } else console.log('ok -', m); };
const R = process.cwd() + '/';
const src = (p) => fs.readFileSync(R + p, 'utf8');

// ---- fixtures
const prod = (id, name, extra = {}) => ({ id, name, price: '12.00', url: 'https://shop/' + id, family: extra.family || 'candy', photos: [{ id: id + '-f', url: 'https://cdn/' + id + '-front.jpg' }], description: name + ' is a classic chewy treat made in small batches with real fruit.', ...extra });
const mkCat = (o = {}) => ({ brand: 'Taffy Town',
  products: [prod('P1', 'Cherry Taffy'), prod('P2', 'Lemon Taffy'), prod('P3', 'Grape Taffy'), prod('P4', 'Mint Taffy'), prod('B1', 'Holiday Gift Box', { bundle: true, price: '99.00' })],
  card_verified: { P1: ['https://cdn/P1-front.jpg'], P2: ['https://cdn/P2-front.jpg'], P3: ['https://cdn/P3-front.jpg'], P4: ['https://cdn/P4-front.jpg'], B1: ['https://cdn/B1-front.jpg'] },
  reviews: [{ id: 'R1', name: 'Anna K.', quote: 'These are the softest taffy pieces I have ever had, my kids love them.', rating: 5 }, { id: 'R2', name: 'Ben T.', quote: 'Great flavours and they arrived fresh and well packed for the holidays.', rating: 5 }, { id: 'R3', name: 'Cara M.', quote: 'Ordered for a party and every single piece was gone within an hour.', rating: 5 }],
  faqs: [{ q: 'How long does taffy stay fresh?', a: 'Our taffy stays soft and fresh for about six months when kept sealed at room temperature.' }, { q: 'Is your taffy gluten free?', a: 'Yes, every flavour we make is gluten free and made in a dedicated facility in Utah.' }],
  ...o });
const card = (id, name) => ({ product: id, name, image: 'https://cdn/' + id + '-back.jpg', blurb: 'x', cta: 'Shop ' + name });

// ---- 1. emailStructure: the final structural check
const sec = (s, inner) => '<table><tr><td data-sec="' + s + '">' + inner + '</td></tr></table>';
const good = sec('hero', '<h1>Sweet deals for the holidays</h1><img src="https://x/h.jpg">') + sec('products', '<p>Cherry taffy soft and chewy</p>') + sec('footer', '<p>Unsubscribe here anytime</p>');
ok(emailStructure(good).ok, 'a hero, a real body and a footer pass');
ok(emailStructure(good.replace('data-sec="hero"', 'data-sec="x-hero"')).issues.includes('hero missing'), 'a missing hero fails');
ok(emailStructure(good.replace('data-sec="footer"', 'data-sec="foot"')).issues.includes('footer missing'), 'a missing footer fails');
ok(emailStructure(good + sec('reviews', '<p> </p>')).issues.some((x) => /empty section: reviews/.test(x)), 'an empty section fails');
ok(emailStructure(sec('hero', '<h1>Hello there friend</h1>') + sec('footer', '<p>Unsubscribe here anytime</p>')).issues.includes('no real body section'), 'an email with no body fails');
ok(emailStructure(good + sec('products', '<img src="https://x/p.jpg">')).ok, 'an image-only section is not empty');
// ---- 2. replaceCards: replace, never empty
{ const cat = mkCat(); const plan = { campaign: {}, sections: [{ type: 'hero' }, { type: 'products-2', items: [card('P1', 'Cherry Taffy'), card('P2', 'Lemon Taffy')] }] };
  const log = replaceCards(plan, cat, new Set(['P1']));
  const it = plan.sections[1].items[0];
  ok(plan.sections[1].items.length === 2 && it.product !== 'P1' && it.product !== 'P2' && it.product !== 'B1', 'a failing card swaps to another product (never a bundle, never one already on the email)');
  ok(verifiedFronts(cat, it.product).includes(it.image) && it.cta === 'Shop Now' && it.fit === 'contain', 'the swap uses the code-verified front shot and a Shop Now button');
  ok(log.length >= 1, 'the swap is logged'); }
{ const cat = mkCat({ card_verified: { P2: ['https://cdn/P2-front.jpg'] } }); // no alternative left
  const plan = { campaign: {}, sections: [{ type: 'hero' }, { type: 'products-2', items: [card('P1', 'Cherry Taffy'), card('P2', 'Lemon Taffy')] }] };
  replaceCards(plan, cat, new Set(['P1']));
  const s = plan.sections[1];
  ok(plan.sections.length === 2 && s.type === 'reviews' && s.items.length >= 2 && s.items.every((r) => r.quote && r.name), 'no verified product: the section becomes a complete reviews section (never empty)'); }
{ const cat = mkCat({ card_verified: { P2: ['https://cdn/P2-front.jpg'] }, reviews: [] });
  const plan = { campaign: {}, sections: [{ type: 'hero' }, { type: 'products-2', items: [card('P1', 'Cherry Taffy'), card('P2', 'Lemon Taffy')] }] };
  replaceCards(plan, cat, new Set(['P1']));
  const s = plan.sections[1];
  ok(s.type === 'tips-list' && s.steps.length >= 2 && s.steps.every((x) => x.title && x.body), 'no reviews: an education section from the site FAQs'); }
{ const cat = mkCat({ card_verified: { P2: ['https://cdn/P2-front.jpg'], P3: ['https://cdn/P3-front.jpg'], P4: ['https://cdn/P4-front.jpg'] } });
  const plan = { campaign: {}, sections: [{ type: 'hero' }, { type: 'products-3', items: [card('P1', 'Cherry Taffy'), card('P2', 'Lemon Taffy'), card('P3', 'Grape Taffy')] }] };
  // P4 is the only spare: exclude it by putting it on the email
  plan.closing_data = { items: [{ product: 'P4', name: 'Mint Taffy' }] };
  replaceCards(plan, cat, new Set(['P1']));
  ok(plan.sections[1].type === 'products-3' && plan.sections[1].items.length === 2 && plan.sections[1].items.every((x) => x.product !== 'P1'), 'a 3-card row with 2 good cards shows one fewer card'); }
{ const cat = mkCat({ card_verified: {}, reviews: [], faqs: [] });
  ok(fillerSection({ sections: [] }, cat) === null, 'fillerSection is null when the brand has nothing real (no invented content)');
  const plan = { campaign: {}, sections: [{ type: 'hero' }, { type: 'products-2', items: [card('P1', 'Cherry Taffy'), card('P2', 'Lemon Taffy')] }] };
  const log = replaceCards(plan, cat, new Set(['P1']));
  ok(plan.sections.length === 2 && log.some((x) => /needs a look/.test(x)), 'nothing to replace with: the section is kept and flagged, never removed into a gap'); }
{ const cat = mkCat(); const plan = { campaign: { angle: 'Our holiday gift box is here' }, sections: [] };
  ok(verifiedAlternative({ campaign: {}, sections: [] }, mkCat({ card_verified: { B1: ['x'] } })) === null, 'a bundle is never a replacement on a non-bundle email');
  ok(verifiedAlternative(plan, mkCat({ card_verified: { B1: ['https://cdn/B1-front.jpg'] } })).id === 'B1', 'a bundle can replace only on a bundle email'); }

// ---- 3. ensureBody / replaceHero / copyFallback / finalReviewFixes / replacePlan
{ const plan = { sections: [{ type: 'hero' }] }; const r = ensureBody(plan, mkCat());
  ok(r && plan.sections.length === 2 && plan.sections[1].items.length >= 2, 'an email left with no body gets a complete filler section');
  ok(ensureBody({ sections: [{ type: 'hero' }, { type: 'products-2' }] }, mkCat()) === null, 'ensureBody leaves a real body alone'); }
{ const p = { sections: [{ type: 'hero', image: 'https://x/a.jpg' }] };
  ok(/text hero/.test(replaceHero(p, {})) && !p.sections[0].image, 'v263: a failed non-scene hero never goes to another scraped photo');
  const t = { sections: [{ type: 'hero', image: 'https://x/a.jpg' }] };
  ok(/text hero/.test(replaceHero(t, {})) && t.sections[0].text_only && t.sections[0].text_style === 'T-HEADLINE', 'no photo left: a text hero');
  const c = { sections: [{ type: 'hero', image: 'https://x/a.jpg' }] };
  ok(/no-image hero band/.test(replaceHero(c, { textOk: () => false }) || '') && c.sections[0].no_image && !c.sections[0].image, 'v263: text cap reached: a clean no-image band, never the scraped photo');
  const ai = { sections: [{ type: 'hero', image: 'https://x/a.jpg', ai_scene: true }] };
  ok(replaceHero(ai, {}) === null, 'a paid AI scene hero is never thrown away');
  const f = { sections: [{ type: 'hero', variant: 'H-P', image: 'https://x/a.jpg' }] };
  ok(replaceHero(f, {}) === null, 'a founder hero is never replaced'); }
ok(copyFallback({ copy_fallback: true }) && copyFallback({ campaign: { copy: 'fallback-welcome-copy' } }) && !copyFallback({}), 'fallback copy is detected (flagged needs_look)');
{ const cat = mkCat(); const fp = { campaign: {}, sections: [{ type: 'hero' }, { type: 'products-2', items: [card('P1', 'Cherry Taffy'), card('P2', 'Lemon Taffy')] }] };
  const r = finalReviewFixes(fp, [{ id: 'Q4', severity: 'blocking', where: 'product row', evidence: 'Cherry Taffy card shows the back of the bag' }], { cat });
  ok(fp.sections[1].items[0].product !== 'P1' && r.applied.some((x) => /Haiku Q4/.test(x)), 'Haiku Q4 (wrong product photo) -> the card is replaced');
  const fp2 = { sections: [{ type: 'hero' }] };
  const r2 = finalReviewFixes(fp2, [{ id: 'Q6', severity: 'blocking', where: 'body', evidence: 'empty email' }], { cat });
  ok(fp2.sections.length === 2 && r2.applied.some((x) => /Haiku Q6/.test(x)), 'Haiku Q6 (empty / broken body) -> a complete section is added');
  const r3 = finalReviewFixes({ sections: [{ type: 'hero' }] }, [{ id: 'Q4', severity: 'minor', where: 'x', evidence: 'y' }], { cat });
  ok(!r3.applied.length && !r3.flagged.length, 'minor findings change nothing'); }
{ const cat = mkCat(); const fp = { campaign: {}, sections: [{ type: 'hero', image: 'https://x/a.jpg' }, { type: 'products-2', items: [card('P1', 'Cherry Taffy'), card('P2', 'Lemon Taffy')] }] };
  const log = replacePlan(fp, { failed: ['product_image_match'], checks: { product_image_match: { pass: false, bad: ['P1'], reasons: [] } } }, { cat });
  ok(fp.sections[1].items[0].product !== 'P1' && log.length, 'replacePlan: a blocking photo gate replaces the card'); }
ok(['product_image_match', 'product_identity', 'hero_gap', 'button_wrap', 'email_structure'].every((g) => BLOCKING_GATES.includes(g)), 'the blocking gates are listed');

// ---- 4. bundles, planner, Shop Now
ok(!bundleAllowed({ campaign: { theme: 'Holiday gift box season' } }, { id: 'B1', name: 'The Louisville Jerky Boombox' }), 'the month theme alone never allows a bundle');
ok(bundleAllowed({ campaign: { angle: 'Meet our new sampler' } }, { id: 'B1', name: 'Holiday Gift Box' }), 'an email angle about a sampler / gift box allows bundles');
ok(/cat\.products\.(?:find|filter)\(\(x\) => !used\.has\(x\.id\) && !x\.bundle\)/.test(src('src/design/library/planner.js')), 'planner pickProduct fallback never returns a bundle');
ok(/it\.cta = PRODUCT_CTA/.test(src('src/design/library/photo-rules.js')) && /cta: PRODUCT_CTA/.test(src('src/design/library/photo-preflight.js')), 'photo swaps set Shop Now');

// ---- 5. pop accent, logo wordmark, leases, gen salt
{ const r = popAccent({ accent: '#1b2a4a', primary: '#1b2a4a', background: '#ffffff' }, {}, {});
  const c = r && (r.pop || r.color || r.hex || r.value);
  ok(typeof c === 'string' && c.toLowerCase() !== '#1b2a4a', 'a dark navy brand colour is never the pop accent (' + c + ')'); }
ok(logoCheckFailed({ logo: '/a/x', logo_check: { ok: false, verdict: 'different-brand', url: '/a/x' } }) && !logoCheckFailed({ logo: '/a/y', logo_check: { ok: false, verdict: 'different-brand', url: '/a/x' } }) && !logoCheckFailed({ logo: '/a/x' }) && !logoCheckFailed({ logo: '/a/x', logo_check: { ok: false, url: '/a/x', reason: 'logo reads "taffy.com a g.o.a.t. foods brand": the brand name plus "g o a t foods" looks like a sub-brand or product line' } }), 'logoCheckFailed: only a different-brand verdict, only while theme.logo is the failed url (v260 LOGO-KEEP)');
ok(/logoCheckFailed\(t\)/.test(src('src/render.js')) && /wordmark/.test(src('src/render.js')), 'the gift page uses the brand wordmark when the logo check failed');
{ const iso = new Date().toISOString(); const v = leaseValue(iso, 'job1');
  ok(v === iso + '|job1' && v.slice(25) === 'job1' && leaseValue(iso, null) === iso, 'the lease names its owner job (ISO|job), owner read at char 26'); }
ok(!/LIKE \?/.test(src('src/pipeline.js')), 'lease SQL uses no bound LIKE pattern');
/* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */

// ---- 6. DeepSeek only
ok(!/chatWorkersAI|@cf\/meta|env\.AI\.run/i.test(src('src/generate.js')), 'no Workers AI Llama fallback in generate.js');
{ const realFetch = globalThis.fetch; const seen = []; let aiCalled = false;
  globalThis.fetch = async (url, init) => { seen.push(JSON.parse(init.body).model); return new Response('{"error":{"message":"boom"}}', { status: 502 }); };
  const usage = { prompt: 0, completion: 0, cost: 0 };
  const r = await chat({ OPENROUTER_API_KEY: 'x', AI: { run: async () => { aiCalled = true; return { response: '{}' }; } } }, [{ role: 'user', content: 'hi' }], usage, { pauseMs: 0 });
  globalThis.fetch = realFetch;
  ok(r === null && !aiCalled && seen.every((m) => m === MODEL) && usage.retried === 1, 'a failed DeepSeek call retries DeepSeek, never Workers AI; still failing -> null (flagged fallback)'); }

// ---- 7. button_wrap gate
{ let g = null; try { g = evaluateEmailGates({ slot: 'campaign-1', plan: { sections: [] }, cat: mkCat(), dAudit: {}, mAudit: {}, dLib: { btn_fit: [{ from: 'Shop the Holiday Collection', to: 'Shop Now', still_over: true }] }, mLib: {} }); } catch (e) { console.error('gate eval threw', e.message); }
  ok(g && g.failed.includes('button_wrap'), 'a button still wrapping after the in-page fit fails button_wrap');
  let g2 = null; try { g2 = evaluateEmailGates({ slot: 'campaign-1', plan: { sections: [] }, cat: mkCat(), dAudit: {}, mAudit: {}, dLib: { btn_fit: [{ from: 'Shop the Holiday Collection', to: 'Shop Now', still_over: false }] }, mLib: {} }); } catch (e) { }
  ok(g2 && !g2.failed.includes('button_wrap'), 'a button fixed in-page passes'); }
ok(/qa\.btn_fit/.test(src('src/design/library/page.js')), 'page.js measures buttons and shortens a wrapping label');

// ---- 8. budget
{ const est = requiredEstimate({ emails: 23, baseScenes: 4, corner: true });
  ok(est > 0.09 && est <= 0.15, 'the required hold for a full gift fits the 15c target (' + est.toFixed(4) + ')');
  ok(requiredEstimate({ emails: 1 }) === REQ_EST.per_email || requiredEstimate({ emails: 1 }) > 0, 'a single email reserves its own share');
  ok(await tryHold({}, { pid: 'p', run: 'r', since: '', extra: 0.01, cap: 0.15 }) === null, 'no D1: tryHold returns null (the in-memory check runs)'); }
ok(/UPDATE gift_budget[\s\S]*RETURNING/.test(src('src/design/library/gift-budget.js')), 'the budget hold is one atomic conditional UPDATE ... RETURNING');
ok(/await allow\(REGEN_EST/.test(src('src/design/library/scene-kit.js')), 'scene regens / extra scenes ask the shared budget first');

// ---- 9. loop wiring: shared pre-render cleanup, replace pass, final Haiku pass
{ const loop = src('src/design/library/loop.js');
  ok((loop.match(/prepareRender\(/g) || []).length >= 3, 'the QA loop and the replace pass share prepareRender');
  ok(/blockingOf\(best\)/.test(loop) && /replacePlan\(/.test(loop), 'blocking gates run the replace pass');
  ok(/library-review-final/.test(loop) && /finalReviewFixes\(/.test(loop), 'campaigns get one final Haiku pass mapped to code fixes');
  ok(!/photoFallback\(/.test(loop), 'the old remove-only photo fallback is gone from the loop');
  ok(/needs_look[^\n]*copyFallback|copyFallback[^\n]*needs_look/.test(loop), 'fallback copy flags the email needs_look'); }
{ const route = src('src/design/library/route.js');
  ok(/seriesGet\(/.test(route) && /'variety-picks'/.test(route), 'series variety picks live in D1 and are passed to every batch');
  ok(/finalPass: isCampaignSlot\(slot\)/.test(route), 'the final pass runs on campaigns'); }
ok(/gift_series/.test(src('src/regen-reset.js')) && /gift_budget/.test(src('src/regen-reset.js')), 'Regenerate clears the series and budget rows');

console.log(fails ? fails + ' failure(s) of ' + n : 'test-t57-v259: all ' + n + ' passed');
if (fails) process.exit(1);
