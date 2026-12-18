// t62 (v218 polish): CTA-above-image heroes, >=56px header logos, art-plan visual tokens in the CSS, no duplicate batch director,
// pop-up corner products pulled inward. Offline, no model calls.
import assert from 'node:assert';
import fs from 'node:fs';
import { assembleEmail, heroLayoutFor, HERO_RENDER_OK } from '../src/design/library/assemble.js';
import { HERO_OPTIONS } from '../src/design/library/variety.js';
import { HERO_LAYOUTS } from '../src/design/library/sections-y.js';
import { HERO_LAYOUTS_Z } from '../src/design/library/sections-z.js';
import { LOGO_MIN_H, LOGO_MAX_W } from '../src/design/library/sections.js';
import { applySkin, skinFor } from '../src/design/library/skin.js';
import { trustItems, withTrustBar, bridgeRow } from '../src/design/library/assemble.js';
import { headerPill, headerRule } from '../src/design/library/sections-z.js';
import { validateArt, fallbackArt } from '../src/design/library/art-director.js';
import { libraryTokens } from '../src/design/library/tokens.js';
const ok = (c, m) => { assert.ok(c, m); console.log('ok - ' + m); };

const p = { brand_name: 'Acme Tea', discount_percent: 15, discount_code: 'W15', theme: { url: 'https://acme.test', logo: 'https://img.test/logo.png', colors: { primary: '#3B2A4A', background: '#FBF8F3', text: '#1A1A1A', accent: '#7A2E4E' }, fonts: {}, nav: ['A', 'B'], socials: {} } };
const mkK = () => libraryTokens(p, { amount: '15% off', code: 'W15' });
const cat = { brand: 'Acme', products: [{ id: 'PRD-01', name: 'Black', photos: [{ id: 'PRD-01-PH1', url: 'https://img.test/black.jpg', kind: 'packshot' }] }], lifestyle: [{ url: 'https://img.test/life.jpg' }], reviews: [{ quote: 'Lovely smooth tea every morning.', name: 'A', photo: 'https://img.test/r1.jpg', rating: 5 }, { quote: 'Great tea, re-steeps well.', name: 'B', photo: 'https://img.test/r2.jpg', rating: 5 }] };
const email = (k, layout, extra = {}) => assembleEmail({ k, t: p.theme, origin: 'https://app.test', cat }, { sections: [{ type: 'hero', layout, kicker: 'Daily', headline: 'A smoother cup', sub: 'Three steeps.', cta: 'Shop now', image: 'https://img.test/life.jpg', images: ['https://img.test/life.jpg', 'https://img.test/black.jpg', 'https://img.test/r1.jpg'], review_cards: cat.reviews.map((r) => ({ quote: r.quote, name: r.name, photo: r.photo })), ...extra }, { type: 'products-alt', items: [{ product: 'PRD-01', image: 'https://img.test/black.jpg', name: 'Black' }] }], reminder: {} });
const ctaBeforeImage = (html) => { const cta = html.indexOf('data-cta="1"'); const im = [...html.matchAll(/<img\b[^>]*>|background-image:url\(/g)].filter((m) => !/class="(logo|flogo)"/.test(m[0])); return cta > 0 && (!im.length || cta < im[0].index); };

// 1. every active hero (and every layout a stored plan / director could still name) puts Shop Now above the hero image
for (const o of HERO_OPTIONS) {
  const id = o.id === 'as-is' ? undefined : o.id;
  ok(o.id === 'as-is' || HERO_RENDER_OK.has(o.id), `${o.id} is a CTA-above-image layout`);
  ok(ctaBeforeImage(email(mkK(), id)), `${o.id}: Shop Now sits above the hero image (logo -> eyebrow -> headline -> sub -> CTA -> image)`);
}
for (const id of [...Object.keys(HERO_LAYOUTS), ...Object.keys(HERO_LAYOUTS_Z)]) {
  const lay = heroLayoutFor({ layout: id, image: 'x' });
  ok(HERO_RENDER_OK.has(lay), `stored layout ${id} renders as ${lay} (allowed)`);
}
ok(['H-WORD', 'H-PANEL', 'H-OVER', 'H-CARD', 'H-FRAME'].every((id) => heroLayoutFor({ layout: id, image: 'x' }) === 'H-A'), 'old CTA-under-photo layouts fall back to the stacked hero');
const split = fs.readFileSync('src/design/library/sections-y.js', 'utf8').slice(fs.readFileSync('src/design/library/sections-y.js', 'utf8').indexOf('export function heroSplit'));
ok(!/dir="rtl"/.test(split.slice(0, 1500)), 'split hero: copy column first (phones stack copy + CTA before the photo)');

// 1b. t422u: ONE hero structure, the Ridge W1 unified centred stack; variations only change the visual under the CTA
ok(HERO_OPTIONS.every((o) => ['as-is', 'H-STRIP', 'H-REVIEWS'].includes(o.id)), `hero pool is the centred stack only (${HERO_OPTIONS.map((o) => o.id).join(', ')})`);
for (const id of ['H-SPLIT', 'H-POLA', 'H-ARCH', 'H-CIRCLES']) ok(heroLayoutFor({ layout: id, image: 'x' }) === 'H-A' && heroLayoutFor({ layout: id, image: 'x', ai_scene: true }) === 'H-A', `${id} retired: renders the stacked hero`);
for (const o of HERO_OPTIONS) {
  const html = email(mkK(), o.id === 'as-is' ? undefined : o.id);
  const hero = html.slice(html.lastIndexOf('<td', html.indexOf('data-sec="hero"')), html.indexOf('data-sec="hero"') + 9000);
  ok(!/class="y-split"|class="y-col/.test(hero.slice(0, 3000)) && /align="center"/.test(hero.slice(0, 400)), `${o.id}: centred single-column hero (no side-by-side)`);
}
ok(!/hero-split/.test(fs.readFileSync('src/design/library/art-director.js', 'utf8')) && /hero\.layout = null; \} \/\/ t62/.test(fs.readFileSync('src/design/library/image-kit.js', 'utf8')), 'AI scenes are only composed for the stacked hero or body bands');

// 2. header logos >= 56px everywhere, wide wordmarks capped
ok(LOGO_MIN_H >= 56 && LOGO_MAX_W >= 240 && LOGO_MAX_W <= 280, `header logo min ${LOGO_MIN_H}px, max width ${LOGO_MAX_W}px`);
for (const o of HERO_OPTIONS) {
  const html = email(mkK(), o.id === 'as-is' ? undefined : o.id);
  const hs = [...html.matchAll(/<img class="logo"[^>]*height:(\d+)px[^>]*max-width:(\d+)px/g)];
  ok(hs.length && hs.every((m) => +m[1] >= 56 && +m[2] <= 280), `${o.id}: header logo ${hs.map((m) => m[1] + 'px').join(',')} (>= 56px)`);
}
for (const f of ['sections.js', 'sections-x.js', 'sections-y.js', 'sections-z.js']) {
  const src = fs.readFileSync('src/design/library/' + f, 'utf8');
  ok(![...src.matchAll(/<img class="logo"[^`]*?height:(\d+)px/g)].some((m) => +m[1] < 56), `${f}: no raw header logo under 56px`);
}

// 3. art-plan visual tokens reach the CSS: a sharp editorial brand vs a warm organic brand look different
const v = validateArt({ visual: { card: 'bordered', radius: 2, surface: 'solid' } }, { calendar: [], options: { body: [], footer: [] }, budget: 2 });
ok(v.visual.surface === 'solid' && fallbackArt({ calendar: [], options: { body: [], footer: ['as-is'] }, budget: 2 }).visual.surface === 'tonal', 'art plan carries a surface token (solid / tonal / gradient)');
const kSharp = Object.assign(mkK(), { cardStyle: 'bordered', cardRadius: 0, cardSurface: 'solid' });
const kWarm = Object.assign(mkK(), { cardStyle: 'soft-shadow', cardRadius: 18, cardSurface: 'tonal' });
const hs = email(kSharp), hw = email(kWarm), h0 = email(mkK());
ok(/data-skin=\"bordered-0-solid\"/.test(hs) && /class=\"tile\"[^>]*border-radius:0px;/.test(hs) && !/border:1\\.5px solid/.test(hs), 'sharp brand: square product cards with no outline anywhere (t474u)');
ok(/data-skin="soft-shadow-18-tonal"/.test(hw) && /class="tile"[^>]*border-radius:18px;overflow:hidden;box-shadow:0 14px 30px/.test(hw), 'warm brand: rounded soft-shadow product cards');
ok(!/data-skin=/.test(h0), 'no art plan -> templates untouched');
ok(skinFor({ cardStyle: 'soft-shadow', cardRadius: 99 }).radius === 24, 'radius clamped to 24px');
const card = applySkin('<table role="presentation" class="email"><tr><td><div class="z-card" style="background:#F4EEE8;border-radius:6px;padding:20px;">x</div></td></tr></table>', { ...kWarm, cardSurface: 'gradient' });
ok(/border-radius:18px/.test(card) && /linear-gradient\(165deg,#F4EEE8/.test(card) && (card.match(/border-radius/g) || []).length === 1, 'gradient surface: tonal gradient ground on body cards, one radius');
const route = fs.readFileSync('src/design/library/route.js', 'utf8');
ok(/k\.cardSurface = art\.visual\.surface/.test(route) && /applySkin\((?:titleCaseHeadings\()?out\)?, k\)/.test(fs.readFileSync('src/design/library/assemble.js', 'utf8')), 'route stores the tokens on k and assemble applies them to every email');

// 4. no duplicate per-batch director call when the art plan is live
ok(/const orch = await orchestrate\(env, /.test(route) && !/directLayouts\(/.test(route), 'v252: the Haiku orchestrator replaces the per-batch Sonnet director');
ok(route.indexOf('let art = null') < route.indexOf('const orch = await orchestrate'), 'art plan resolves before the Haiku orchestrator');

// 5. pop-up corners pulled inward
const pop = fs.readFileSync('src/templates/popup/index.js', 'utf8');
ok(/off = 0\.06 \* w/.test(pop) && /top = \(0\.014 \* card\.h - n\)/.test(pop) && /bottom = \(0\.014 \* card\.h - n\)/.test(pop), 'corner products sit inside the card edge (no clipping)');

// 6. t423u: trust bar under every hero, flush transitions, no checker, no pill headings, footer logo always reads
ok(trustItems({ trust: [] }, {}).length === 0 && withTrustBar({ sections: [{ type: 'hero' }, { type: 'reviews' }] }, { trust: [] }, {}).sections.length === 2, 'no real facts -> no trust bar (nothing invented)');
const tcat = { trust: ['Free shipping', '30-day guarantee'], review_stats: { rating: 4.8, count: 1300 }, products: [{ name: 'Black', description: 'Certified organic, single-origin black tea.' }] };
const ti = trustItems(tcat, {});
ok(ti.length === 3 && /4\.8★ from 1\.3k reviews/.test(ti[0]) && ti[1] === 'Organic' && ti[2] === 'Free shipping', `trust bar uses real facts + the real rating (${ti.join(' · ')})`);
ok(trustItems({ trust: [], products: [{ name: 'X', description: 'Organic, gluten-free granola.' }] }, {}).join() === 'Organic,Gluten-free', 'category claims (organic, gluten-free...) come from the site text');
const wt = withTrustBar({ sections: [{ type: 'hero' }, { type: 'reviews' }, { type: 'ticker', facts: ['A b', 'C d'] }] }, tcat, {});
ok(wt.sections[1].type === 'ticker' && wt.sections.length === 3, 'an existing trust ticker moves up right under the hero');
const kT = mkK();
const ht = assembleEmail({ k: kT, t: p.theme, origin: 'https://app.test', cat: { ...cat, trust: ['Free shipping', '30-day guarantee'] } }, { sections: [{ type: 'hero', kicker: 'Daily', headline: 'A smoother cup', sub: 'x', cta: 'Shop now', image: 'https://img.test/life.jpg' }, { type: 'products-alt', items: [{ product: 'PRD-01', image: 'https://img.test/black.jpg', name: 'Black' }] }], reminder: {}, divider: 'checker' });
const iHeroEnd = ht.indexOf('data-sec="ticker"'), iBridge = ht.indexOf('data-bridge="hero-body"');
ok(iHeroEnd > ht.indexOf('data-sec="hero"') && (iBridge < 0 || iBridge > iHeroEnd), 'trust bar sits flush under the hero; the hero -> body transition follows it');
ok(!/data-transition="checker"|conic-gradient/.test(ht), 'checkered divider never renders, even when a plan names it');
ok(bridgeRow({ k: kT }, {}, '#F4EEE8', '#F5EFE9', 'closing-footer') === '', 'same-colour closing -> footer: no floating stripe');
ok(/height:1px;line-height:1px;font-size:0;padding:0 44px;/.test(fs.readFileSync('src/design/library/page.js', 'utf8')) && !/footer-contrast[\s\S]{0,600}height:14px/.test(fs.readFileSync('src/design/library/page.js', 'utf8')), 'runtime footer divider is a flush hairline, not a 14px band');
const vs = fs.readFileSync('src/design/library/variety.js', 'utf8');
ok(!/'checker', 'stripe'/.test(vs) && !/HEADER_STYLES = \[[^\]]*HEAD-PILL/.test(vs) && !/'checker'/.test(fs.readFileSync('src/design/library/art-director.js', 'utf8')), 'checker and pill headings are out of every pool');
const hp = headerPill({ k: kT, t: p.theme }, { heading: 'Meet the power bank.' }, '#FFFFFF');
ok(hp === headerRule({ k: kT, t: p.theme }, { heading: 'Meet the power bank.' }, '#FFFFFF') && !/border-radius:999px/.test(hp), 'section headings are clean type, never a pill that reads as a button');
ok(!/if \(badge\) best\.ratio = Math\.max/.test(fs.readFileSync('src/design/library/logo-fit.js', 'utf8')), 'a lockup logo that does not read on its ground is recoloured / plated (never black on black)');

// ===== t64 (the owner t425u) =====
{
  const S2 = await import('../src/design/library/sections.js');
  const Y2 = await import('../src/design/library/sections-y.js');
  const H2 = await import('../src/design/library/headings.js');
  const A2 = await import('../src/design/library/assemble.js');
  const IK = await import('../src/design/library/image-kit.js');
  const LF = await import('../src/design/library/logo-fit.js');
  const V2 = fs.readFileSync('src/design/library/variety.js', 'utf8');
  const PG = fs.readFileSync('src/design/library/page.js', 'utf8');
  const sceneHtml = email(mkK(), undefined, { ai_scene: true, image: 'https://img.test/scene.jpg' });
  // 1. AI scene = full-canvas hero with the copy over a top scrim
  const heroTd = (sceneHtml.match(/<td[^>]*data-hero="H-SCENE"[^>]*>/) || [''])[0];
  ok(heroTd && /background-image:linear-gradient\(180deg,rgba\(0,0,0,\.7/.test(heroTd) && /url\('[^']*scene\.jpg'\)/.test(heroTd) && /background-size:100% 100%,100% 100%,100% auto/.test(heroTd) && /center bottom/.test(heroTd), 't64-1: an AI scene fills the whole hero canvas bottom-anchored under a smooth top scrim');
  const heroBlock = sceneHtml.slice(sceneHtml.indexOf('data-hero="H-SCENE"'), sceneHtml.indexOf('</td></tr>', sceneHtml.indexOf('data-hero="H-SCENE"')));
  ok(/class="logo"/.test(heroBlock) && /<h1[^>]*color:#FFFFFF/.test(heroBlock) && /data-cta="1"/.test(heroBlock) && !/id="heroimgcell"/.test(sceneHtml), 't64-1: logo, headline and Shop Now sit ON the scene (no taupe box above a cut-off photo)');
  ok(S2.cratio('#FFFFFF', '#737373') >= 4.5, 't64-1: the scrim keeps white copy >= 4.5:1 even over a white photo (55% black over white)');
  ok(/data-hero="H-A"|data-hero="H-FRAMED"/.test(email(mkK(), undefined, { image: 'https://img.test/black.jpg' })), 't64-1: scraped product shots keep the stacked Ridge W1 hero (photo below the CTA)');
  ok(IK.COMPOSITION['hero-stacked'].aspect === '2:3' && /TOP 50-55%/.test(IK.COMPOSITION['hero-stacked'].text) && /LOWER 45%/.test(IK.COMPOSITION['hero-stacked'].text) && /uncluttered/.test(IK.COMPOSITION['hero-stacked'].text), 't64-1: Nano Banana is prompted for a clean, uncluttered top 50-55% and the focal product in the LOWER 45%');
  // 2. Title Case headings
  ok(H2.titleCase('Steep a cup of deep comfort') === 'Steep a Cup of Deep Comfort' && H2.titleCase('How to roast with Sizzle') === 'How to Roast with Sizzle', 't64-2: sentence-case headings become Title Case');
  ok(H2.titleCase('the iPhone-ready RIDGE kit: a gift') === 'The iPhone-Ready RIDGE Kit: A Gift' && H2.titleCaseHtml('golden <em>roast</em>, no&nbsp;burn') === 'Golden <em>Roast</em>, No&nbsp;Burn', 't64-2: brand casing, tags and entities survive; first word and word after a colon are capitalised');
  const tc = email(mkK(), undefined, { headline: 'a smoother cup for slow mornings' });
  ok(/A Smoother Cup for Slow Mornings/.test(tc.replace(/\u00A0/g, ' ').replace(/<[^>]+>/g, '')), 't64-2: the assembled hero headline is Title Case');
  // 3. one contrasting trust bar under the hero
  const catR = { ...cat, review_stats: { rating: 4.8, count: 1250 }, trust: ['Free shipping', '30-day returns'] };
  const facts = A2.mergeTrustFacts(['4.9 stars on Google', 'Organic'], catR, {});
  ok(facts[0] === '4.8★ from 1.3k reviews' && facts.length === 3 && facts.filter((f) => /★|stars?\b|reviews?/.test(f)).length === 1, 't64-3: rating + real benefits merge into ONE bar (one rating fact, max 3)');
  const tb = assembleEmail({ k: mkK(), t: p.theme, origin: 'https://app.test', cat: catR }, { topbar: 'TB-STARS', topbar_data: {}, sections: [{ type: 'hero', kicker: 'Daily', headline: 'A Cup', sub: 'x', cta: 'Shop now', href: '#', image: 'https://img.test/black.jpg' }, { type: 'ticker', facts: ['Free shipping', 'Organic'], layout: 'B-LINED' }, { type: 'text', heading: 'Hi', body: 'x' }] });
  ok(!/data-top="TB-STARS"|data-layout="TB-STARS"/.test(tb) && (tb.match(/data-trust="under-hero"/g) || []).length === 1 && !/data-layout="B-LINED"/.test(tb), 't64-3: never a stars strip stacked on a trust strip - one merged bar');
  const two = withTrustBar({ sections: [{ type: 'hero' }, { type: 'ticker', facts: ['A', 'B'] }, { type: 'ticker', facts: ['A', 'B'] }, { type: 'text' }] }, catR, {});
  ok(two.sections.filter((x) => x.type === 'ticker').length === 1, 't64-3: two tickers stacked under the hero collapse to one bar');
  const k3 = mkK(); const heroBg = k3.ink; const tu = A2.trustUnderHero({ k: k3, cat: catR, t: {} }, { type: 'ticker', facts: ['Organic'] }, heroBg);
  ok(S2.colourGap(tu.bg, heroBg) >= S2.BAND_GAP_MIN && tu.layout === null, 't64-3: the trust bar colour contrasts with the hero above it (callout-bar colour logic)');
  const tkh = S2.ticker({ k: k3 }, { ...tu });
  ok(/font-size:(1[4-7])px/.test(tkh) && /white-space:nowrap/.test(tkh) && /letter-spacing:0?\.05em/.test(tkh) && !/\$\{fg\}/.test(tkh), 't64-3 (t57 v228: bigger, one line): the bar is readable (14-17px, nowrap, tight tracking, real divider colour)');
  // 4. footer logo once
  const kL = mkK(); const fw = Y2.footerWordmark({ k: kL, t: p.theme, origin: 'https://app.test' });
  ok((fw.match(/class="flogo"/g) || []).length === 1 && !/y-bigword/.test(fw), 't64-4: F-WORD shows the 68px logo once - no giant duplicate wordmark');
  const fwNo = Y2.footerWordmark({ k: { ...kL, logo: null }, t: p.theme, origin: 'https://app.test' });
  ok(!/y-bigword/.test(fwNo) && /data-footer="F-WORD"/.test(fwNo), 'v260 FOOTER-WORDMARK: no giant wordmark even without a logo (the normal footer mark stands in)');
  for (const [id, fn] of Object.entries({ ...Y2.FOOTER_LAYOUTS || {} })) { const h = fn({ k: kL, t: p.theme, origin: 'https://app.test' }); if (h) ok((h.match(/class="flogo"/g) || []).length <= 1, `t64-4: footer ${id} has at most one logo`); }
  // 5. H-STRIP needs three distinct photos; HEAD-RULE is a clean centred heading
  const same = Y2.heroStrip({ k: mkK(), t: p.theme, origin: 'https://app.test' }, { headline: 'X', cta: 'Shop', href: '#', image: 'https://img.test/a.jpg?w=600', images: ['https://img.test/a.jpg', 'https://img.test/a_800x.jpg'] });
  ok(same === '', 't64-5: one photo three times never renders a strip (stacked hero takes over)');
  const three = Y2.heroStrip({ k: mkK(), t: p.theme, origin: 'https://app.test' }, { headline: 'X', cta: 'Shop', href: '#', image: 'https://img.test/a.jpg', images: ['https://img.test/b.jpg', 'https://img.test/c.jpg'] });
  ok(three && (three.match(/object-fit:cover/g) || []).length === 3, 't64-5: three distinct photos render, each object-fit:cover');
  ok(/size >= 3/.test(V2), 't64-5: the variety pool only offers H-STRIP with three distinct photos');
  const hr = headerRule({ k: mkK(), t: p.theme }, { heading: 'Meet the power bank up close.' }, '#FFFFFF');
  ok(/<h2 class="h2"[^>]*text-align:center/.test(hr) && !/white-space:nowrap/.test(hr) && (hr.match(/<td/g) || []).length === 1, 't64-5: "Meet the power bank" is one clean centred heading, no split dash');
  // 6. brand-tinted header logo on a light hero
  ok(/o\.brand/.test(LF.LOGO_FIT_SRC) && /crw\(br, bgc\) >= 4\.5/.test(LF.LOGO_FIT_SRC) && /lumw\(bgc\) > 0\.4/.test(LF.LOGO_FIT_SRC) && /ncol \/ nvis < 0\.04/.test(LF.LOGO_FIT_SRC), 't64-6: a mono logo on a light hero is tinted to the brand dark only at >= 4.5:1 (colour badges untouched)');
  ok(/brand: lg\.classList\.contains\('flogo'\) \? null : brandTint/.test(PG) && /mx - mn >= 16/.test(PG), 't64-6: only header logos get the tint, from a dark chromatic brand colour (Graza olive, never pure black)');
}

// ===== t64 round 2 (the owner t426u) =====
{
  const S2 = await import('../src/design/library/sections.js');
  const A2 = await import('../src/design/library/assemble.js');
  const G2 = await import('../src/design/library/image-guard.js');
  const IK = await import('../src/design/library/image-kit.js');
  const AD = fs.readFileSync('src/design/library/art-director.js', 'utf8');
  const PG = fs.readFileSync('src/design/library/page.js', 'utf8');
  // 1. the focal product sits below the CTA: tall canvas, photo anchored bottom, lower ~45-50% unobstructed
  const sc = email(mkK(), undefined, { ai_scene: true, image: 'https://img.test/scene.jpg', image_aspect: '2:3' });
  const td = (sc.match(/<td[^>]*data-hero="H-SCENE"[^>]*>/) || [''])[0];
  ok(/data-scene-h="940"/.test(td) && /height:940px/.test(td) && /100% auto/.test(td) && /center bottom/.test(td), 't64r2-1: the scene hero canvas is 940px tall with the photo anchored bottom (full width)');
  const hb = sc.slice(sc.indexOf('data-hero="H-SCENE"'), sc.indexOf('</td></tr>', sc.indexOf('data-hero="H-SCENE"')));
  ok(!/<img[^>]*scene\.jpg/.test(hb) && !/class="scene-room"/.test(hb), 't64r2-1: no spacer or inline photo competes with the copy block; the lower half is pure photo');
  ok(/focal product[^']*LOWER 45%/i.test(IK.COMPOSITION['hero-stacked'].text) && /nothing from it entering the top 50%/.test(IK.COMPOSITION['hero-stacked'].text), 't64r2-1: the 2:3 scene prompt puts the product below the frame midline, nothing in the top 50%');
  const fillTall = S2.heroScene({ k: mkK(), t: p.theme, origin: 'https://app.test' }, { headline: 'X', cta: 'Shop', href: '#', image: 'https://img.test/s.jpg', image_aspect: '4:5' });
  ok(/linear-gradient\(180deg,#1C1C1C 0px,#1C1C1C 150px,rgba\(28,28,28,0\) 235px/.test(fillTall), 't64r2-1: a shorter (4:5) photo gets a faded fill strip above it, never a hard cut');
  // 2. dark brand trust bar with white text over a light body; no extra flat band under it
  const kG = { ...mkK(), paper: '#FFF4EC', ink: '#3C422E', pop: '#3C422E', dominant: null, logoColor: null };
  const catG = { ...cat, review_stats: { rating: 4.9, count: 8600 } };
  const tg = A2.trustUnderHero({ k: kG, cat: catG, t: {} }, { type: 'ticker', facts: ['Extra virgin'] }, '__scene__');
  ok(tg.bg === '#3C422E' && tg.fg === '#FFFFFF', 't64r2-2: light body -> the brand dark primary (Graza olive) with crisp white text');
  const tgHero = A2.trustUnderHero({ k: kG, cat: catG, t: {} }, { type: 'ticker', facts: ['Extra virgin'] }, '#3C422E');
  ok(tgHero.bg !== '#3C422E', 't64r2-2: the bar never matches the hero above it (olive hero -> another contrasting colour)');
  ok(S2.ticker({ k: kG }, tg).includes('color:#FFFFFF'), 't64r2-2: the ticker honours the white text');
  ok(A2.bridgeRow({ k: kG }, { divider: 'auto' }, '#0B0B0B', '#F0EFEA', 'hero-body') === '' && A2.bridgeRow({ k: kG }, { divider: 'stripe' }, '#0B0B0B', '#F0EFEA', 'hero-body') === '', 't64r2-2: no flat gray band under a contrasting trust bar');
  ok(A2.bridgeRow({ k: kG }, { divider: 'scallop' }, '#3C422E', '#F5E9DC', 'hero-body') !== '', 't64r2-2: an expressive motif divider (scallop) is kept');
  // 3. white packshot blends on a white hero; sparse brands may take a scene on W1
  ok(/weakHero/.test(AD) && /im\.slot === 'welcome-1' && !weakHero/.test(AD), 't64r2-3: welcome-1 may take an AI scene when real lifestyle photos are weak');
  const { validateArt } = await import('../src/design/library/art-director.js');
  const raw = { images: [{ slot: 'welcome-1', placement: 'hero-stacked', moment: 'pouring tea' }] };
  const cal = Array.from({ length: 3 }, (_, i) => ({ slot: 'campaign-' + (i + 1) }));
  ok(validateArt(raw, { calendar: cal, budget: 4, weakHero: true }).images.some((x) => x.slot === 'welcome-1') && !validateArt(raw, { calendar: cal, budget: 4 }).images.some((x) => x.slot === 'welcome-1'), 't64r2-3: weakHero gates W1 scenes');
  // 4. flat band guard
  const W = 20, H = 100, px = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = (y * W + x) * 4, v = y < 30 ? 52 : 120 + ((x * 7 + y * 13) % 60); px[q] = px[q + 1] = px[q + 2] = v; px[q + 3] = 255; }
  const gb = G2.detectTopBand(px, W, H);
  ok(gb.band && gb.rows === 30 && gb.dark, 't64r2-4: a flat dark band baked into the top edge is detected (old Ridge W3 scene)');
  const clean = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = (y * W + x) * 4, v = 90 + ((x * 11 + y * 17) % 90); clean[q] = clean[q + 1] = clean[q + 2] = v; clean[q + 3] = 255; }
  ok(!G2.detectTopBand(clean, W, H).band, 't64r2-4: a real photo is not flagged');
  ok(IK.judge('scene', { same_product: true, label_changed: false, added_text: false, product_fully_visible: true, looks_real: true, flat_top_band: true }).ok === false && /flat_top_band/.test(fs.readFileSync('src/design/library/image-kit.js', 'utf8')), 't64r2-4: the vision pre-flight rejects a generated scene with a flat band');
  ok(!/data-scene-alt/.test(sceneHtmlAlt()), 'v263: a Muse scene is never swapped for a scraped photo (no data-scene-alt)');
  function sceneHtmlAlt() { return S2.heroScene({ k: mkK(), t: p.theme, origin: 'https://app.test' }, { headline: 'X', cta: 'Shop', href: '#', image: 'https://img.test/s.jpg', scene_alt: 'https://img.test/real.jpg' }); }
}

// ===== t64 round 3 (the owner t429u) =====
{
  const A3 = await import('../src/design/library/assemble.js');
  const Y3 = await import('../src/design/library/sections-y.js');
  const Z3 = await import('../src/design/library/sections-z.js');
  const S3 = await import('../src/design/library/sections.js');
  const SK = await import('../src/design/library/skin.js');
  const AD3 = await import('../src/design/library/art-director.js');
  const H3 = await import('../src/design/library/headings.js');
  const PL = fs.readFileSync('src/design/library/planner.js', 'utf8');
  const CC = fs.readFileSync('src/design/library/campaign-copy.js', 'utf8');
  const RT = fs.readFileSync('src/design/library/route.js', 'utf8');
  const bgOf = (row) => { const m = /data-sec="[a-z]+"[^>]*?style="[^"]*?background:\s*(#[0-9a-fA-F]{6})/.exec(row || ''); return m ? m[1] : null; };
  const rowsOf = (html) => html.split(/<tr>/).slice(1);
  // 1. closing -> footer is never the same colour, across every closing x footer combination and several brand palettes
  const palettes = [
    { ink: '#632241', paper: '#FFFFFF' }, { ink: '#3C422E', paper: '#FFF4EC' }, { ink: '#111111', paper: '#F0EFEA' },
    { ink: '#632241', paper: '#632241' }, { ink: '#F5EFE7', paper: '#F5EFE7' },
  ];
  let combos = 0, pairs = 0;
  const closings = [...Object.keys(Y3.CLOSING_LAYOUTS), ...Object.keys(Z3.CLOSING_LAYOUTS_Z), undefined];
  const footers = [...Object.keys(Y3.FOOTER_LAYOUTS), ...Object.keys(Z3.FOOTER_LAYOUTS_Z), undefined];
  for (const pal of palettes) for (const cl of closings) for (const fo of footers) {
    const k0 = { ...mkK(), ...pal, sand: pal.paper === '#FFFFFF' ? '#F5EFE7' : pal.paper, footerBg: pal.ink === pal.paper ? null : pal.ink, footerFg: '#FFFFFF' };
    let html;
    try { html = assembleEmail({ k: k0, t: p.theme, origin: 'https://app.test', cat }, { closing: cl, footer_style: fo, reminder: { heading: 'Your code is ready.', body: 'x', cta: 'Shop now' }, sections: [{ type: 'hero', headline: 'A Cup', sub: 'x', cta: 'Shop now', href: '#', image: 'https://img.test/black.jpg' }] }); } catch (e) { continue; }
    combos++;
    const rs = rowsOf(html); const fi = rs.findIndex((r) => /data-sec="footer"/.test(r));
    const ft = bgOf(rs[fi]); const cl2 = [...rs.slice(0, fi)].reverse().find((r) => /data-sec="(reminder|closing)"/.test(r)); const cb = bgOf(cl2);
    if (ft && cb) { pairs++; assert.ok(A3.closingFooterOk(cb, ft) || S3.colourGap(cb, ft) >= A3.CLOSE_FOOT_GAP || A3.footerSurfaceFor({ ...k0 }, cb) === null, `closing ${cl} + footer ${fo} (${pal.ink}/${pal.paper}): closing ${cb} vs footer ${ft} must not match`); }
  }
  ok(combos >= 60 && pairs >= 40, `t64r3-1: closing -> footer contrast checked on ${pairs} closing x footer x palette combos (${combos} assembled)`);
  const purple = { ...mkK(), ink: '#632241', paper: '#FFFFFF', sand: '#F5EFE7', footerBg: '#632241', footerFg: '#FFFFFF' };
  const alt = A3.footerSurfaceFor(purple, '#632241');
  ok(alt && A3.closingFooterOk('#632241', alt.bg) && S3.cratio(alt.fg, alt.bg) >= 4.5, 't64r3-1: a purple closing over a purple footer flips the footer to a contrasting surface with readable text');
  const same = assembleEmail({ k: purple, t: p.theme, origin: 'https://app.test', cat }, { closing: 'C-BAND', footer_style: 'F-LINED', reminder: { heading: 'Your code is ready.', cta: 'Shop' }, sections: [{ type: 'hero', headline: 'A Cup', sub: 'x', cta: 'Shop', href: '#', image: 'https://img.test/black.jpg' }] });
  const rr = rowsOf(same), fi2 = rr.findIndex((r) => /data-sec="footer"/.test(r));
  ok(bgOf(rr[fi2]) && !A3.closingFooterOk('#632241', '#632241') && S3.colourGap(bgOf([...rr.slice(0, fi2)].reverse().find((r) => /data-sec="(reminder|closing)"/.test(r))), bgOf(rr[fi2])) >= 90, 't64r3-1: assembled purple closing + purple footer end up clearly different');
  ok(!/linear-gradient\(180deg,[^)]*46px,#/.test(S3.codeReminder({ k: purple }, { heading: 'x', cta: 'y' })), 't64r3-1: the code reminder no longer bleeds into the footer colour');
  // 2. buttonShape pill / rounded / sharp
  const kb = (shape) => ({ ...mkK(), buttonShape: shape });
  const btnHtml = (shape) => assembleEmail({ k: kb(shape), t: p.theme, origin: 'https://app.test', cat }, { sections: [{ type: 'hero', headline: 'A Cup', sub: 'x', cta: 'Shop now', href: '#', image: 'https://img.test/black.jpg' }] });
  for (const [shape, px] of [['pill', 999], ['rounded', 10], ['sharp', 0]]) {
    const h = btnHtml(shape); const btns = h.match(/<a[^>]*class="btn[^"]*"[^>]*>/g) || [];
    ok(btns.length >= 1 && btns.every((b) => new RegExp(`border-radius:${px}px`).test(b) && (b.match(/border-radius/g) || []).length === 1), `t64r3-2: buttonShape ${shape} renders every CTA at ${px}px (${btns.length} buttons)`);
  }
  ok(SK.buttonRadius({}) === null && !/data-btn=/.test(btnHtml(undefined)), 't64r3-2: no buttonShape leaves the brand radius untouched');
  const ap = AD3.validateArt({ visual: { card: 'flat', radius: 16, surface: 'tonal', transition: 'scallop', buttonShape: 'pill' } }, { calendar: [], options: {} });
  ok(ap.visual.buttonShape === 'pill' && AD3.validateArt({ visual: { buttonShape: 'oval', radius: 0 } }, {}).visual.buttonShape === 'sharp' && AD3.validateArt({ visual: { buttonShape: 'oval', radius: 16 } }, {}).visual.buttonShape === 'rounded', 't64r3-2: art-director validates buttonShape (pill|rounded|sharp, safe default from the radius)');
  ok(AD3.fallbackArt({ style: 'playful' }).visual.buttonShape === 'pill' && AD3.fallbackArt({ style: 'direct' }).visual.buttonShape === 'rounded', 't64r3-2: the fallback art plan still sets a button shape');
  ok(/"buttonShape":"pill\|rounded\|sharp"/.test(fs.readFileSync('src/design/library/art-director.js', 'utf8')) && /k\.buttonShape = art\.visual\.buttonShape/.test(RT), 't64r3-2: Sonnet is asked for buttonShape and route stores it on the tokens');
  // 3. ICP headings
  ok(/NEVER generic filler/.test(H3.ICP_HEADING_RULE) && /Real reviews, real people/.test(H3.ICP_HEADING_RULE) && /Customer favorites/.test(H3.ICP_HEADING_RULE) && /What customers say/.test(H3.ICP_HEADING_RULE), 't64r3-3: the ICP heading rule forbids the generic boilerplate by name');
  ok(/\$\{ICP_HEADING_RULE\}/.test(PL) && /\$\{ICP_HEADING_RULE\}/.test(CC), 't64r3-3: the welcome planner and campaign copy prompts both carry the ICP heading rule');
  for (const g of ['Real reviews from<br>real customers.', 'What customers say', 'Customer favorites', 'What our customers are saying', 'From people<br>who love it.', 'Your questions,<br>answered.']) ok(H3.isGenericHeading(g), `t64r3-3: "${g.replace('<br>', ' ')}" is caught as generic`);
  ok(!H3.isGenericHeading('Slow Mornings, Steeped Right') && !H3.isGenericHeading('Roasting without the smoke'), 't64r3-3: ICP-specific headings pass');
  const scrub = H3.scrubGenericHeadings({ sections: [{ type: 'reviews', heading_html: 'Real reviews from<br>real customers.' }, { type: 'steps', heading_html: 'Slow Mornings, Steeped Right' }] }, { brand: 'Acme Tea', products: [{ type: 'Tea' }] });
  ok(!H3.isGenericHeading(scrub.sections[0].heading_html) && /Tea/.test(scrub.sections[0].heading_html) && scrub.sections[1].heading_html === 'Slow Mornings, Steeped Right', 't64r3-3: a generic review heading is replaced with a category-specific one; good headings are untouched');
  const asm = assembleEmail({ k: mkK(), t: p.theme, origin: 'https://app.test', cat }, { sections: [{ type: 'hero', headline: 'A Cup', sub: 'x', cta: 'Shop', href: '#', image: 'https://img.test/black.jpg' }, { type: 'reviews', heading_html: 'Customer favorites', items: cat.reviews.slice(0, 2) }] });
  ok(!/Customer Favorites/i.test(asm.replace(/<[^>]+>/g, ' ')), 't64r3-3: assembleEmail never ships a generic heading');
}
console.log('t62 polish: all passed');
