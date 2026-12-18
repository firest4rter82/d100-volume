// t61 (the owner t416u-t421u): v218 rules. Offline, no model calls.
import assert from 'node:assert';
import fs from 'node:fs';
import { assembleEmail, heroLayoutFor, museOnlyHero, bridgeRow, calloutLine, HERO_RENDER_DROPPED } from '../src/design/library/assemble.js';
import { HERO_OPTIONS, HERO_DROPPED } from '../src/design/library/variety.js';
import * as S from '../src/design/library/sections.js';
import * as Y from '../src/design/library/sections-y.js';
import * as Z from '../src/design/library/sections-z.js';
import { sceneBudget, kitNeeds, judge, momentsFor, COMPOSITION, attachKit } from '../src/design/library/image-kit.js';
import { artPrompt, validateArt, fallbackArt, artDirect, applyArt, artSlots } from '../src/design/library/art-director.js';
import { siteScreenshot } from '../src/design/library/site-shot.js';
import { libraryTokens } from '../src/design/library/tokens.js';
import { POPUP_LIB_SRC } from '../src/templates/popup/lib-src.js';
import { popupHtml, cornerCandidates, NOT_A_SINGLE } from '../src/templates/popup/index.js';
import { ANGLE_RULES } from '../src/calendar-angles.js';
const ok = (c, m) => { assert.ok(c, m); console.log('ok - ' + m); };

const p = { brand_name: 'Acme Tea', discount_percent: 15, discount_code: 'WELCOME15', theme: { url: 'https://acme.test', logo: 'https://img.test/logo.png', colors: { primary: '#3B2A4A', background: '#FBF8F3', text: '#1A1A1A', accent: '#7A2E4E' }, fonts: {}, nav: ['Black tea', 'Green tea', 'Gifts', 'About'], socials: {} } };
const k = libraryTokens(p, { amount: '15% off', code: 'WELCOME15' });
const cat = { brand: 'Acme Tea', products: [{ id: 'PRD-01', name: 'Kumaon Black', photos: [{ id: 'PRD-01-PH1', url: 'https://img.test/black.jpg', kind: 'packshot' }] }], lifestyle: [], reviews: [{ id: 'R1', quote: 'The smoothest black tea I have ever brewed, no bitterness at all.', name: 'Ana', photo: 'https://img.test/r1.jpg', rating: 5 }, { id: 'R2', quote: 'I re-steep these leaves three times and it still tastes great.', name: 'Ben', photo: 'https://img.test/r2.jpg', rating: 5 }] };
const ctx = { k, t: p.theme, origin: 'https://app.test', cat };

// 1. no fake promos
const route = fs.readFileSync('src/design/library/route.js', 'utf8');
ok(!/applyMockPromos\(/.test(route), 'campaigns never get mock promo codes, tiers, countdowns or refer cards');
ok(/Never invent a discount, promo code/.test(ANGLE_RULES), 'calendar prompt forbids invented discounts / codes / countdowns');
ok(!HERO_OPTIONS.some((o) => ['H-COUNTDOWN', 'H-TIERS'].includes(o.id)), 'no mock-data heroes in the pool');

// 2. heroes
for (const id of ['H-OVER', 'H-CARD', 'H-FRAME']) ok(HERO_DROPPED.includes(id) && HERO_RENDER_DROPPED.has(id) && !HERO_OPTIONS.some((o) => o.id === id), `full-bleed / text-over-photo hero ${id} is retired`);
ok(!HERO_OPTIONS.some((o) => o.id === 'H-SPLIT') && HERO_OPTIONS.some((o) => o.id === 'H-REVIEWS'), 't62: split hero retired; customer-reviews hero stays');
ok(heroLayoutFor({ ai_scene: true, image: 'x', layout: 'H-OVER' }) === 'H-A', 'a generated scene renders under the CTA (stacked), never full-bleed');
ok(heroLayoutFor({ image: 'x', layout: 'H-OVER' }) === 'H-A', 'an old plan naming H-OVER renders as the stacked hero');
const g = museOnlyHero({ type: 'hero', headline: 'Hi', image: 'https://img.test/black.jpg' });
ok(!g.image && g.no_image && !g.framed, 'v263: a non-Muse hero image is dropped (clean no-image band), never a framed product photo');
const plan = { sections: [{ type: 'hero', kicker: 'Daily steep', headline: 'A smoother cup', sub: 'Three steeps from one scoop.', cta: 'Shop the ritual' }, { type: 'products-alt', items: [{ product: 'PRD-01', image: 'https://img.test/black.jpg', name: 'Kumaon Black' }] }], reminder: {} };
const html = assembleEmail(ctx, plan);
const heroHtml = html.slice(html.indexOf('data-sec="hero"'), html.indexOf('data-sec="hero"') + 6000);
ok(/data-hero-noimg="1"/.test(heroHtml) && !/data-framed="1"|heroimg|data-white-blend/.test(heroHtml), 'v263: a hero with no Muse scene renders as the clean no-image band (never a framed / blended product photo)');
const iLogo = html.indexOf('class="logo"'), iH1 = html.indexOf('class="h1"'), iCta = html.indexOf('data-cta="1"'), iImg = Math.max(html.indexOf('data-framed="1"'), html.indexOf('id="heroimg"'));
ok(iLogo > 0 && iLogo < iH1 && iH1 < iCta && iImg < 0, 'default hero order: logo -> eyebrow/headline -> CTA (v263: no scene -> no image, never a framed photo)');
ok(!/codeChip|Use code/.test(heroHtml.slice(0, heroHtml.indexOf('data-cta="1"'))), 'no code chip in the hero (the top bar carries it; keeps the image above the fold)');
const rv = S.heroReviews(ctx, { headline: 'Loved by 900 tea drinkers', cta: 'Shop now', review_cards: cat.reviews.map((r) => ({ quote: r.quote, name: r.name, photo: r.photo })) });
ok(/data-hero="H-REVIEWS"/.test(rv) && (rv.match(/img\.test\/r\d\.jpg/g) || []).length === 2 && /data-cta="1"/.test(rv), 'reviews hero: header + Shop now + real customer review cards with photos');

// 3. logos
const foots = [S.footer(ctx, {}), Y.footerWordmark(ctx), Y.footerLined(ctx), Y.footerBoxes(ctx), Z.footerScript(ctx, { sign_name: 'Ana' }), Z.footerWatermark(ctx)];
ok(foots.every((f) => /class="flogo"[^>]*height:(\d+)px/.test(f) && +f.match(/class="flogo"[^>]*height:(\d+)px/)[1] >= 64), 'every footer carries the brand logo at >= 64px');
ok(S.FOOTER_LOGO_H >= 1.4 * S.FOOTER_BTN_MAX_H, 'footer logo is visibly bigger than the footer buttons');
ok(S.LOGO_MIN_H >= 52, 'header logos >= 52px');

// 4. callout + transitions
const bc = S.barColours({ ...k, dominant: '#3B2A4A', ink: '#3B2A4A', displayAccent: null, pop: '#3B2A4A', sand: '#3B2A4A', tint: null, paper: '#3B2A4A' }, '#3B2A4A');
ok(bc.bg !== '#3B2A4A', 'the top bar never falls back to the hero colour, even with a one-colour palette');
ok(calloutLine({ campaign: { theme: 'Winter comfort', why_now: 'First cold week of January' }, sections: [{ type: 'hero', headline_html: 'Winter comfort' }] }) === 'First cold week of January', 'campaign bar supplements the theme (why-now), not a repeat of the headline');
ok(/data-bridge="hero-body"/.test(bridgeRow(ctx, {}, '#FBF8F3', '#FBF8F3', 'hero-body')) && /accent-band/.test(bridgeRow(ctx, {}, '#FBF8F3', '#FBF8F3', 'x')), 'same-colour neighbours get a contrasting accent band');
ok(/data-sec="transition"/.test(bridgeRow(ctx, { divider: 'wave' }, '#FBF8F3', '#3B2A4A', 'x')), 'different colours get a shaped transition');
ok(/data-bridge="closing-footer"|data-bridge="hero-body"/.test(html), 'assembled email has designed bridges (hero -> body / closing -> footer)');
const btnLinks = ['sections.js', 'sections-y.js', 'sections-z.js', 'sections-x.js'].map((f) => fs.readFileSync('src/design/library/' + f, 'utf8')).join('\n');
ok(!/text-decoration:underline[^"]*">\s*\$\{[^}]*(Shop|shop)/.test(btnLinks), 'no underlined Shop-now link CTAs');

// 5. adaptive Nano Banana
ok(sceneBudget({ realLifestyle: 10, packshots: 8 }) <= 3 && sceneBudget({ realLifestyle: 0, packshots: 1 }) >= 6 && sceneBudget({ realLifestyle: 0, packshots: 0 }) <= 8, 'scene budget: photo-rich 2-3, sparse 6-8');
ok(/poured|laptop|after 5 PM/.test(momentsFor('loose leaf tea').join(' ')), 'tea brands get intuitive ICP moments (pouring, laptop, after 5 PM)');
ok(COMPOSITION['hero-stacked'].aspect === '2:3' && /TOP 50-55%/.test(COMPOSITION['hero-stacked'].text), 'composition contract matches the full-canvas scene hero (t64: clean top headroom for the overlaid copy)');
const wplans = { 'welcome-4': { sections: [{ type: 'hero', headline: 'Brew it right', image: 'https://img.test/black.jpg' }, { type: 'products-alt', items: [{ product: 'PRD-01' }] }] }, 'campaign-1': { campaign: { theme: 'Desk tea', angle: 'a mid-afternoon cup at work', product_id: 'PRD-01' }, sections: [{ type: 'hero', image: 'https://img.test/black.jpg' }] } };
const need = kitNeeds({ plans: wplans, cat, k, existing: [], max: 8, sceneMax: 6, forceSlots: ['welcome-4'], artBriefs: { 'welcome-4': { slot: 'welcome-4', placement: 'hero-stacked', moment: 'a mug beside an open laptop' } } });
const sc = need.items.filter((x) => x.kind === 'scene');
ok(sc.some((x) => x.slot === 'welcome-4' && /laptop/.test(x.prompt) && x.aspect === '2:3' && x.tier === 'in-use'), 'welcome-1 (forced slot) gets a scene (other welcome emails do not, v249), using the art director brief and the layout composition');
ok(judge('scene', { same_product: true, label_changed: true, added_text: false, product_fully_visible: false, looks_real: true }, 'in-use').ok, 'in-use lifestyle scenes pass without a readable label');
ok(!judge('scene', { same_product: true, label_changed: true, added_text: false, looks_real: true }).ok, 'strict check stays for label-critical scenes');
ok(!judge('scene', { same_product: false, added_text: false, looks_real: true }, 'in-use').ok && !judge('scene', { same_product: true, added_text: true, looks_real: true }, 'in-use').ok, 'in-use scenes still reject a different product or invented text');
const ap = structuredClone(wplans); attachKit(ap, cat, [{ ok: true, url: 'https://img.test/scene.jpg', kind: 'scene', slot: 'welcome-4', id: 'scene-welcome-4-x', placement: 'hero-stacked' }]);
ok(ap['welcome-4'].sections[0].image === 'https://img.test/scene.jpg' && ap['welcome-4'].sections[0].ai_scene, 'every generated scene is wired to the slot it was made for (no wasted images)');

// 6. art director
const cal = Array.from({ length: 15 }, (_, i) => ({ date: `2027-01-${String(i + 2).padStart(2, '0')}`, theme: `Theme ${i + 1}`, angle: `Angle ${i + 1}` }));
ok(artSlots(cal).length === 23, 'one plan covers W1-W8 + 15 campaigns');
const opts = { body: ['products-offset', 'reviews-stars'], footer: ['as-is', 'F-WORD', 'F-LINED'] };
const pr = artPrompt({ brand: 'Acme', calendar: cal, options: opts, hasSiteImage: true });
ok(/screenshot of the brand's own website/.test(pr.user) && /campaign-15/.test(pr.user) && /never invent discounts/.test(pr.system), 'prompt carries the screenshot, the full series and the no-promo rule');
const raw = { visual: { card: 'bordered', radius: 40, transition: 'wave', rhythm: 'light-dark' }, emails: { 'welcome-3': { callout: 'Brewed by 900 households', cta: 'Find your blend', body: ['products-offset', 'BOGUS'], footer: 'F-WORD', divider: 'wave' }, 'welcome-4': { footer: 'F-WORD', callout: '20% off today only', cta: 'Use code SAVE' }, 'campaign-99': { cta: 'x' } }, images: [{ slot: 'welcome-1', placement: 'hero-stacked' }, { slot: 'welcome-4', placement: 'body-band', moment: 'pouring' }, { slot: 'welcome-4', placement: 'hero-split' }] };
const v = validateArt(raw, { calendar: cal, options: opts, budget: 3 });
ok(v.visual.radius === 24 && v.visual.card === 'bordered', 'visual tokens are validated and clamped');
ok(v.emails['welcome-3'].body.join() === 'products-offset' && !v.emails['campaign-99'], 'unknown layout ids and slots are dropped');
ok(v.emails['welcome-4'].callout === null && v.emails['welcome-4'].cta === null, 'offer wording in callouts / CTAs is rejected');
ok(v.emails['welcome-4'].footer === null, 'no back-to-back footer repeats');
ok(v.images.length === 1 && v.images[0].slot === 'welcome-4', 'image briefs: W1 keeps its real photo, one image per slot, capped by budget');
const fb = fallbackArt({ calendar: cal, options: opts, budget: 4 });
ok(fb.fallback && Object.keys(fb.emails).length === 23 && fb.images.length === 4, 'deterministic fallback plan when the model is off');
const off = await artDirect({}, { brand: 'A', tokens: {}, inventory: { lifestyle: 0, packshots: 1 }, calendar: cal, options: opts });
ok(!off.ok && off.fallback && off.images.length >= 6, 'no key -> fallback with the sparse-brand budget');
const ALL23 = Object.fromEntries([...Array.from({ length: 8 }, (_, i) => 'welcome-' + (i + 1)), ...Array.from({ length: 15 }, (_, i) => 'campaign-' + (i + 1))].map((s) => [s, { cta: 'Shop the ritual' }]));
const rawFull = { ...raw, emails: { ...ALL23, ...raw.emails } };
const fake = async (u, init) => { const b = JSON.parse(init.body); assert.equal(b.model, 'anthropic/claude-haiku-5.5'); assert.ok(Array.isArray(b.messages[1].content)); return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: '```json\n' + JSON.stringify(rawFull) + '\n```' } }], usage: { cost: 0.05 } }) }; };
const live = await artDirect({ OPENROUTER_API_KEY: 'x' }, { brand: 'A', tokens: {}, inventory: { lifestyle: 10, packshots: 8 }, calendar: cal, options: opts, siteImage: { b64: 'AAAA' }, fetchImpl: fake });
ok(live.ok && live.cost === 0.05 && live.model === 'anthropic/claude-haiku-5.5', 'Haiku 5.5 is the default art director model (t445u), screenshot sent as an image');
const bad = await artDirect({ OPENROUTER_API_KEY: 'x' }, { brand: 'A', tokens: {}, inventory: {}, calendar: cal, options: opts, fetchImpl: async () => ({ ok: false, status: 500, json: async () => ({}) }) });
ok(!bad.ok && bad.fallback, 'a failed call falls back cleanly');
ok((await artDirect({ OPENROUTER_API_KEY: 'x', ART_DIRECTOR_MODEL: 'x/y' }, { brand: 'A', tokens: {}, inventory: {}, calendar: cal, options: opts, fetchImpl: async (u, i) => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: JSON.stringify({ emails: ALL23 }) } }], model: JSON.parse(i.body).model }) }) })).model === 'anthropic/claude-haiku-5.5', 'v252: env override ignored, Haiku only');
const plans2 = { 'campaign-1': { campaign: { theme: 'x' }, sections: [{ type: 'hero', cta: 'Shop now' }] } };
const a2 = applyArt(plans2, { emails: { 'campaign-1': { callout: 'Cold mornings start here', cta: 'Shop the ritual', footer: 'F-LINED', divider: 'wave' } } });
ok(!plans2['campaign-1'].campaign.callout && plans2['campaign-1'].sections[0].cta === 'Shop now' && a2.force['campaign-1'].footer === 'F-LINED', 'v252: Haiku never writes copy (callout / CTA stay DeepSeek copy); the footer pick applies');
ok(/artDirect\(env/.test(route) && /ART_KEY\(p\.id\)/.test(route) && /mergeForce\(dirForce, artForce\)/.test(route), 'route makes one stored art plan per brand and feeds it to variety + the kit');

// 7. website screenshot fallback
ok(await siteScreenshot({}, 'https://acme.test') === null, 'no BROWSER binding -> null (art director runs on tokens)');
ok(await siteScreenshot({ BROWSER: {} }, 'https://acme.test', { browserImpl: async () => { throw new Error('blocked'); } }) === null, 'a blocked site -> null, never throws');
ok(await siteScreenshot({ BROWSER: {} }, 'https://acme.test', { timeoutMs: 50, browserImpl: () => new Promise(() => { }) }) === null, 'a hung capture times out -> null');
const shot = await siteScreenshot({ BROWSER: {} }, 'https://acme.test', { browserImpl: async (env, fn) => fn({ newPage: async () => ({ setViewport: async () => { }, goto: async () => { }, screenshot: async () => new Uint8Array([1, 2, 3]), close: async () => { } }) }) });
ok(shot && shot.b64 === 'AQID' && shot.mime === 'image/jpeg', 'a captured screenshot comes back as base64 JPEG');
ok(/"browser":\s*\{\s*"binding":\s*"BROWSER"\s*\}/.test(fs.readFileSync('wrangler.jsonc', 'utf8')), 'wrangler.jsonc binds BROWSER');

// 8. pop-ups
const C = new Function(POPUP_LIB_SRC + '; return POPUP_CFG;')();
ok(C.cap.w >= 0.3 && C.neverHide === true, 'corner products are bigger and never hidden');
ok(!NOT_A_SINGLE.test('Organic Cotton Tee') && !NOT_A_SINGLE.test('Wool Beanie') && NOT_A_SINGLE.test('Gift Card'), 'apparel is no longer excluded from the corners');
const ph = popupHtml({ name: 'Acme', logo: 'https://img.test/logo.png', colors: p.theme.colors, fonts: { body: { family: 'Lora' } }, products: [] }, (u) => u, 1, { amount: '15% off', code: 'X' });
ok(!/Courier Prime','Courier New'/.test(ph) && /\.logo\{height:calc\(var\(--u\)\*60\)/.test(ph), 'pop-up copy uses the brand font (no Courier) and the logo is 60u');
console.log('t61 v218: all passed');
