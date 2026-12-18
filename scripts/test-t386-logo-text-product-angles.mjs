// t386u: logos always render to contrast (no solid boxes), product cards never ship a lifestyle crop, scraped markup never shows,
// and campaign angles come from the brand's real catalogue. Run through scripts/bundle-run.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { logoTool, contrastRgb } from '../src/logo-tool.js';
import { cleanText, markupIn, cleanTheme } from '../src/text-clean.js';
import { cleanLogoAsset, ensureCleanLogo, LOGO_CLEAN_VERSION } from '../src/logo-clean.js';
import { evaluateEmailGates, evaluatePopupGates, GATES } from '../src/design/library/selfqa.js';
import { applyGateFixes, swapProducts, scrubPlanText } from '../src/design/library/loop.js';
import { LIB_PAGE_SRC } from '../src/design/library/page.js';
import { LOGO_FIT_SRC } from '../src/design/library/logo-fit.js';
import { POPUP_QA_JS } from '../src/design/library/popup.js';
import { assembleEmail } from '../src/design/library/assemble.js';
import { catalogueProfile, angleSpecificity, weakAngleRows, refineAngles, fixWeakAngle, calendarPrompt, resolveCampaignCalendar, planCalendar, SENDS_PER_MONTH } from '../src/calendar.js';
import { fitLogosInChrome, CHROME } from './lib/logo-browser.mjs';
import { cornerPoolFor } from '../src/design/library/route.js';
import { shortBlurb, dropDangling } from '../src/design/library/planner.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; console.log('ok -', m); };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; console.log('ok -', m); };

// ---------- 1. logo pixel tool ----------
const img = (w, h, fn) => { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fn(x, y); const o = (y * w + x) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = c[3] === undefined ? 255 : c[3]; } return d; };
const word = (x, y, w, h) => x > w * 0.2 && x < w * 0.8 && y > h * 0.35 && y < h * 0.6;   // a thin horizontal "word"
{
  const W = 100, H = 40;
  const black = logoTool(img(W, H, (x, y) => (word(x, y, W, H) ? [20, 20, 20] : [255, 255, 255])), W, H, { key: true });
  ok(black.meta.kind === 'keyable' && black.out, 'black wordmark on white (an opaque JPG) is keyable');
  const y0 = Math.round(H * 0.45), y1 = 2;
  ok(black.out[(y0 * W + 50) * 4 + 3] === 255 && black.out[(y0 * W + 50) * 4] < 30, 'the mark keeps its ink colour at full alpha');
  ok(black.out[(y1 * W + 5) * 4 + 3] === 0, 'the white ground becomes transparent (no box)');
  const white = logoTool(img(W, H, (x, y) => (word(x, y, W, H) ? [250, 250, 250] : [0, 0, 0])), W, H, { key: true });
  ok(white.meta.kind === 'keyable' && white.out[(y0 * W + 50) * 4] > 240 && white.out[(y1 * W + 5) * 4 + 3] === 0, 'white wordmark on black is keyed too (white ink, transparent ground)');
  const red = logoTool(img(W, H, (x, y) => (word(x, y, W, H) ? [200, 30, 40] : [255, 255, 255])), W, H, { key: true });
  ok(Math.abs(red.out[(y0 * W + 50) * 4] - 200) < 6 && Math.abs(red.out[(y0 * W + 50) * 4 + 1] - 30) < 6, 'a coloured mark keeps its own colour after keying');
  const noisy = logoTool(img(W, H, (x, y) => (word(x, y, W, H) ? [20, 20, 20] : [253 - ((x * 7 + y * 3) % 4), 254, 255])), W, H, { key: true });
  ok(noisy.meta.kind === 'keyable' && noisy.out[(3 * W + 7) * 4 + 3] === 0, 'JPEG-style noise on the ground is removed by the dead-zone');
  const alpha = logoTool(img(W, H, (x, y) => (word(x, y, W, H) ? [20, 20, 20, 255] : [0, 0, 0, 0])), W, H, { key: true });
  ok(alpha.meta.kind === 'alpha' && alpha.out === null, 'a logo that already has alpha is kept as is');
  const badge = logoTool(img(W, H, (x, y) => (word(x, y, W, H) ? [255, 255, 255] : [20, 60, 200])), W, H, { key: true });
  ok(badge.meta.kind === 'lockup' && badge.out === null, 'a flat saturated badge (the brand\'s real lockup) is kept, never keyed or recoloured');
  const filled = logoTool(img(W, H, (x, y) => (x < 4 || y < 4 || x >= W - 4 || y >= H - 4 ? [255, 255, 255] : (word(x, y, W, H) ? [255, 255, 255] : [10, 10, 10]))), W, H, { key: true });
  ok(filled.meta.kind === 'lockup' && filled.out === null, 'a filled black badge with white text on a white border stays a lockup (not turned into a block)');
  const photo = logoTool(img(W, H, (x, y) => [(x * 5 + y) % 256, (x + y * 6) % 256, (x * y) % 256]), W, H, { key: true });
  ok(photo.meta.kind === 'complex' && photo.out === null, 'a photo-like image is kept as is');
  ok(contrastRgb([0, 0, 0], [255, 255, 255]) > 20.9 && contrastRgb([119, 119, 119], [119, 119, 119]) === 1, 'contrastRgb is WCAG');
}

// ---------- 2. the real in-page logo fitter, in Chrome (skipped when Chrome is not installed) ----------
{
  ok(/window\.__fitLogo = async function/.test(LIB_PAGE_SRC) && /__fitLogo\(lg, bgc/.test(LIB_PAGE_SRC), 'the email runtime embeds the shared logo fitter and uses it for header and footer logos');
  ok(/__fitLogo\(lgs\[li\]/.test(POPUP_QA_JS) && /logos: logoRecs/.test(POPUP_QA_JS), 'the pop-up runtime fits its logo too and reports it');
  if (!CHROME) console.log('skip - Chrome not installed, in-browser logo checks skipped');
  else {
    const jpg = 'data:image/jpeg;base64,' + fs.readFileSync('scripts/fixtures/t386/kaia-logo.jpg').toString('base64');
    const png = (draw) => { /* tiny PNGs are built in the page-independent way below */ return draw; };
    const bands = ['#f3f3f3', '#ffffff', '#e8d9c9', '#808080', '#000000', '#1b3a6b', '#c0392b'];
    const res = fitLogosInChrome(bands.map((bg) => ({ bg, src: jpg, h: 40 })), { screenshot: process.env.LOGO_SHOT || null });
    ok(res.every((r) => r.kind === 'keyable' && r.keyed && !r.solid && !r.plate), 'Kaia\'s white-background JPG is keyed on every band (no solid rectangle, no plate)');
    ok(res.every((r) => r.contrast >= 4.5), 'Kaia\'s wordmark measures >= 4.5:1 on light, mid, dark and brand-colour bands: ' + res.map((r) => r.contrast).join(', '));
    ok(/as stored/.test(res[0].decision) && /white/.test(res[4].decision) && /white/.test(res[5].decision), 'dark ink on light bands, white on black / navy');
    // a real lockup: blue badge with white text (PNG data URL drawn through a canvas-free minimal PNG is not needed: use an SVG image)
    const svgBadge = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="80"><rect width="200" height="80" fill="#1447c8"/><text x="100" y="52" font-size="36" font-family="Arial" fill="#fff" text-anchor="middle">BRAND</text></svg>').toString('base64');
    const lk = fitLogosInChrome([{ bg: '#f3f3f3', src: svgBadge, h: 40 }, { bg: '#000000', src: svgBadge, h: 40 }]);
    ok(lk.every((r) => r.kind === 'lockup' && !r.solid && /badge kept/.test(r.decision)), 'a coloured lockup is kept as stored on light and dark bands (never filtered into a block)');
    // transparent logo (SVG with no ground): dark ink goes white on a dark band
    const svgInk = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="60"><text x="100" y="44" font-size="40" font-family="Arial" font-weight="bold" fill="#222" text-anchor="middle">INK</text></svg>').toString('base64');
    const ik = fitLogosInChrome([{ bg: '#ffffff', src: svgInk, h: 40 }, { bg: '#101010', src: svgInk, h: 40 }]);
    ok(ik[0].kind === 'alpha' && /as stored/.test(ik[0].decision) && ik[1].kind === 'alpha' && /white/.test(ik[1].decision) && ik.every((r) => r.contrast >= 4.5), 'a transparent logo is kept as stored on light and recoloured white on dark');
  }
}

// ---------- 3. the server-side cleaner ----------
{
  const store = new Map(); const writes = []; const d1 = [];
  const env = {
    KV: {
      async getWithMetadata(k) { const v = store.get(k); return v ? { value: v.value, metadata: v.metadata } : { value: null, metadata: null }; },
      async get(k, o) { const v = store.get(k); if (!v) return null; return o && o.type === 'json' ? JSON.parse(typeof v.value === 'string' ? v.value : new TextDecoder().decode(v.value)) : v.value; },
      async put(k, v, o) { store.set(k, { value: v, metadata: o && o.metadata }); writes.push(k); },
    },
    DB: { prepare(sql) { return { bind(...a) { return { async run() { d1.push({ sql, a }); return {}; } }; } }; } },
  };
  store.set('img_old', { value: new Uint8Array([1, 2, 3]).buffer, metadata: { ct: 'image/jpeg' } });
  let runs = 0;
  const png = 'data:image/png;base64,' + Buffer.from('PNGDATA').toString('base64');
  const runner = async () => { runs++; return { meta: { kind: 'keyable', ink: [20, 20, 20] }, png }; };
  const r1 = await cleanLogoAsset(env, '/a/img_old', { runner });
  ok(r1.changed && /^\/a\/img_/.test(r1.logo) && r1.logo !== '/a/img_old' && r1.meta.original === '/a/img_old' && r1.meta.v === LOGO_CLEAN_VERSION, 'a keyable logo is stored as a new transparent asset and remembers the original');
  ok(store.get(r1.logo.replace('/a/', '')).metadata.ct === 'image/png', 'the clean asset is a PNG');
  const r2 = await cleanLogoAsset(env, '/a/img_old', { runner });
  ok(r2.cached && runs === 1 && r2.logo === r1.logo, 'the result is cached by asset id (no second browser run)');
  store.set('img_svg', { value: new TextEncoder().encode('<svg/>').buffer, metadata: { ct: 'image/svg+xml' } });
  const r3 = await cleanLogoAsset(env, '/a/img_svg', { runner });
  ok(!r3.changed && r3.meta.kind === 'svg' && runs === 1, 'an SVG logo (vector, already transparent) is untouched and never sent to the browser');
  const p = { id: 'abc123', theme: { logo: '/a/img_old' } };
  const e1 = await ensureCleanLogo(env, p, { runner });
  ok(e1.changed && p.theme.logo === r1.logo && p.theme.logo_original === '/a/img_old' && p.theme.logo_meta.kind === 'keyable', 'ensureCleanLogo updates the theme in memory');
  ok(d1.length === 1 && /json_set\(theme/.test(d1[0].sql) && d1[0].a[0] === r1.logo && d1[0].a[3] === 'abc123', 'a real prospect gets one json_set on just the logo keys (gift page + later runs use the clean asset)');
  const pv = { id: 'abc123', theme: { logo: '/a/img_old' } };
  await ensureCleanLogo(env, pv, { runner, persist: false });
  ok(d1.length === 1, 'persist:false (preview jobs) never writes D1');
  const again = await ensureCleanLogo(env, p, { runner });
  ok(again.skipped === 'already clean', 'an already-clean theme is skipped');
  const fail = await ensureCleanLogo(env, { id: 'x', theme: { logo: '/a/img_missing' } }, { runner });
  ok(!!fail.error, 'a missing logo asset reports an error and never throws');
}

// ---------- 4. text sanitiser ----------
{
  const leak1 = 'STRUGGLING WITH NATURAL DEODORANT? <p class="Paragraph SCXW10762496 BCX4" data-ccp-border-';
  eq(cleanText(leak1), 'STRUGGLING WITH NATURAL DEODORANT?', 'the W1 leak (a tag cut off mid-attribute) is removed');
  eq(cleanText('Body &amp; Hair Deodorizing Mist Alcohol-Free MIST <span'), 'Body & Hair Deodorizing Mist Alcohol-Free MIST', 'a dangling open tag and an entity are cleaned');
  eq(cleanText('CHOICE?&nbsp;New <span class="NormalTextRun SCXW152084851 BCX4" data-ccp-parastyle="x">Gentle</span> on skin'), 'CHOICE? New Gentle on skin', 'whole spans and &nbsp; are cleaned');
  eq(cleanText('Hello {{ product.title }} and {% if x %}yes{% endif %} friends'), 'Hello and yes friends', 'Liquid markup is removed');
  eq(cleanText('{"a":1,"b":"x"} Great <b>bold</b> stuff &amp;nbsp; ok'), 'Great bold stuff ok', 'JSON fragments and double-encoded entities are removed');
  eq(cleanText('Ve rsatile <script>alert(1)</script>Kojic'), 'Ve rsatile Kojic', 'script blocks are dropped with their content');
  eq(cleanText('\\u003cp class=\\"x\\"\\u003eHi\\u003c/p\\u003e there'), 'Hi there', 'JSON-escaped markup is decoded and stripped');
  eq(cleanText('  two   spaces\n\nand\tmore  '), 'two spaces and more', 'whitespace is collapsed');
  eq(cleanText('Price < $20 and 3 > 2'), 'Price < $20 and 3 > 2', 'plain comparisons are left alone');
  eq(cleanText('Charcoal Deodorant: a better natural choice'), 'Charcoal Deodorant: a better natural choice', 'normal copy is unchanged');
  ok(markupIn(leak1) && markupIn('&nbsp;') && markupIn('{{ x }}') && markupIn('<div>') && markupIn('data-ccp-border') && !markupIn('Body & Hair Mist') && !markupIn(cleanText(leak1)), 'markupIn flags markup-like text and passes clean copy');
  const theme = { name: 'x', logo: '/a/img_1', products: [{ title: 'A &amp; B', description: leak1, handle: 'a-b', image: 'https://cdn/x.jpg?v=1&w=2' }], faqs: [{ q: 'Why <b>this</b>?', a: 'Because&nbsp;it works' }] };
  const changed = cleanTheme(theme);
  ok(changed === 4 && theme.products[0].title === 'A & B' && theme.products[0].description === 'STRUGGLING WITH NATURAL DEODORANT?' && theme.faqs[0].q === 'Why this?' && theme.faqs[0].a === 'Because it works', 'cleanTheme cleans text fields across products and FAQs');
  ok(theme.products[0].image === 'https://cdn/x.jpg?v=1&w=2' && theme.logo === '/a/img_1', 'cleanTheme never touches URLs or asset ids');
  // the library escaper cleans on render too
  const ctx = { origin: 'https://x.test', k: { ink: '#111111', paper: '#ffffff', sand: '#eeeeee', dominant: '#111111', bodyStack: 'Arial', displayStack: 'Georgia', brand: 'Kaia', logo: '', ob: {} }, t: {} };
  let rendered = '';
  try { rendered = assembleEmail(ctx, { sections: [{ type: 'callout', text: leak1 }] }); } catch (e) { rendered = ''; }
  ok(rendered.length > 1000 && !/SCXW10762496|data-ccp-border-/.test(rendered), 'rendering a plan with leaked markup never prints it');
}

// ---------- 5. gates ----------
{
  ok(GATES.includes('markup_text') && GATES.includes('logo_contrast'), 'markup_text and logo_contrast are self-QA gates');
  const base = { slot: 'welcome-1', plan: { sections: [] }, cat: { products: [] }, dAudit: null, mAudit: null, heroBand: {} };
  const clean = { logos: [{ where: 'hero band', bg: '#f3f3f3', decision: 'as stored (18.9:1 on band), ground removed', contrast: 18.9, solid: false }], markup: { found: ['<p class'], fixed: 1, remaining: [] } };
  const g0 = evaluateEmailGates({ ...base, dLib: clean, mLib: clean });
  ok(!g0.failed.includes('logo_contrast') && !g0.failed.includes('markup_text') && g0.checks.markup_text.cleaned === 2, 'cleaned markup passes the gate and is counted');
  const solid = { logos: [{ where: 'hero band', bg: '#f3f3f3', decision: 'black for contrast', contrast: 21, solid: true }], markup: { found: [], fixed: 0, remaining: [] } };
  const g1 = evaluateEmailGates({ ...base, dLib: solid, mLib: clean });
  ok(g1.failed.includes('logo_contrast') && /desktop: logo in hero band renders as a solid block/.test(g1.checks.logo_contrast.reasons[0]), 'a logo that renders as a solid block fails logo_contrast');
  const low = { logos: [{ where: 'footer', bg: '#777777', decision: 'as stored (1.4:1 on band)', contrast: 1.4 }], markup: { found: [], fixed: 0, remaining: [] } };
  const g2 = evaluateEmailGates({ ...base, dLib: clean, mLib: low });
  ok(g2.failed.includes('logo_contrast') && /^mobile: logo in footer/.test(g2.checks.logo_contrast.reasons[0]), 'a low-contrast footer logo fails on mobile');
  const mk = { logos: [], markup: { found: ['&nbsp;'], fixed: 1, remaining: ['{{ product.title }}'] } };
  const g3 = evaluateEmailGates({ ...base, dLib: mk, mLib: clean });
  ok(g3.failed.includes('markup_text') && /visible markup in copy/.test(g3.checks.markup_text.reasons[0]) && g3.checks.markup_text.fix === 'scrub_text', 'markup left after the in-page clean fails markup_text with the scrub fix');
  const pp = evaluatePopupGates({ qa: { slots: [{ corner: 'tl' }, { corner: 'br' }], logos: [{ where: 'pop-up', bg: '#ffffff', decision: 'x', contrast: 1.2 }], collisions: { remaining: [] } }, audit: {} });
  ok(pp.failed.includes('logo_contrast'), 'the pop-up logo is gated on contrast too');
  const pp2 = evaluatePopupGates({ qa: { slots: [{ corner: 'tl' }, { corner: 'br' }], logos: [{ where: 'pop-up', bg: '#ffffff', decision: 'as stored (18:1)', contrast: 18, solid: false }], collisions: { remaining: [] } }, audit: {} });
  ok(!pp2.failed.includes('logo_contrast'), 'a readable pop-up logo passes');
  // the fixer scrubs the plan
  const plan = { sections: [{ type: 'hero', headline_html: 'HELLO<br>THERE', sub: 'Great <span class="x" data-ccp-b="1">stuff</span>', image: 'https://cdn/x.jpg?a=1&b=2' }, { type: 'products', items: [{ product: 'PRD-01', name: 'A', blurb: leakBlurb() }] }] };
  function leakBlurb() { return 'Fresh <p class="Paragraph SCXW1 BCX4" data-ccp-border-'; }
  const gates = { failed: ['markup_text'], checks: { markup_text: { pass: false, reasons: ['x'] } } };
  const applied = applyGateFixes(plan, gates, { products: [] }, {}, 'welcome-1');
  ok(applied.length === 1 && plan.sections[0].sub === 'Great stuff' && plan.sections[1].items[0].blurb === 'Fresh' && plan.sections[0].headline_html === 'HELLO<br>THERE' && /a=1&b=2/.test(plan.sections[0].image), 'the markup_text fixer scrubs copy fields, keeps <br> headlines and URLs');
  ok(scrubPlanText({ sections: [{ sub: 'clean text' }] }) === 0, 'scrubPlanText leaves clean copy alone');
}

// ---------- 6. guaranteed product-card ladder ----------
{
  const P = (id, name, photos, extra = {}) => ({ id, name, price: '27.00', photos, ...extra });
  const ph = (id, file, kind) => ({ id, url: `https://cdn/${file}`, kind });
  const cat = { products: [
    P('PRD-03', 'THE UNDERARM BAR', [ph('P3a', 'bar-lifestyle.jpg', 'unknown'), ph('P3b', 'bar-second.jpg', 'unknown')]),
    P('PRD-04', 'THE UNDERARM BAR', [ph('P4a', 'bar-lifestyle.jpg', 'unknown')]),                   // duplicate listing, same photo
    P('PRD-05', 'Charcoal Deodorant', [ph('P5a', 'charcoal-packshot.jpg', 'packshot')], { bestseller: true }),
    P('PRD-06', 'Niacinamide Deodorant', [ph('P6a', 'niac-packshot.jpg', 'packshot')]),
    P('PRD-07', 'Mist', [ph('P7a', 'mist-model.jpg', 'lifestyle')]),
  ] };
  const mk = () => ({ sections: [{ type: 'products-alt', items: [{ product: 'PRD-03', name: 'THE UNDERARM BAR', price: '27.00', image: 'https://cdn/bar-lifestyle.jpg', image_id: 'P3a', cta: 'Shop now' }, { product: 'PRD-05', name: 'Charcoal Deodorant', price: '27.00', image: 'https://cdn/charcoal-packshot.jpg', image_id: 'P5a', cta: 'Shop now' }] }] });
  let plan = mk(); const state = {};
  const l1 = swapProducts(plan, cat, new Set(['PRD-03']), state);
  ok(l1.length === 1 && /next photo of the same product/.test(l1[0]) && plan.sections[0].items[0].image === 'https://cdn/bar-second.jpg' && plan.sections[0].items[0].product === 'PRD-03', 'rung 1: the next real photo of the SAME product is tried first');
  const l2 = swapProducts(plan, cat, new Set(['PRD-03']), state);
  const it = plan.sections[0].items[0];
  ok(l2.length === 1 && /-> Niacinamide Deodorant/.test(l2[0]) && it.product === 'PRD-06' && it.image === 'https://cdn/niac-packshot.jpg' && it.cta === 'Shop now', 'rung 2: then the card swaps to a different product with a real packshot (never the duplicate-named listing with the same photo, never lifestyle)');
  ok(!['PRD-04', 'PRD-07', 'PRD-05'].includes(it.product), 'the substitute is not the duplicate listing, the lifestyle-only product, or a product already on the email');
  // nothing left -> the card is dropped (another product stays), never a lifestyle crop
  const cat2 = { products: [P('PRD-03', 'THE UNDERARM BAR', [ph('P3a', 'bar-lifestyle.jpg', 'lifestyle')]), P('PRD-05', 'Charcoal Deodorant', [ph('P5a', 'charcoal-packshot.jpg', 'packshot')])] };
  const plan2 = mk(); const l3 = swapProducts(plan2, cat2, new Set(['PRD-03']), {});
  ok(l3.length === 1 && /removed/.test(l3[0]) && plan2.sections[0].items.length === 1 && plan2.sections[0].items[0].product === 'PRD-05', 'rung 4: with no packshot anywhere the card is dropped rather than shipping a lifestyle crop');
  // the loop keeps walking the ladder across rounds (the old fixer ran once and stopped)
  const plan3 = mk(); const st = {};
  const gates = { failed: ['product_image_match'], checks: { product_image_match: { pass: false, bad: ['PRD-03'], reasons: [] } } };
  const a1 = applyGateFixes(plan3, gates, cat, st, 'welcome-1');
  const gates2 = { failed: ['product_image_match'], checks: { product_image_match: { pass: false, bad: ['PRD-03'], reasons: [] } } };
  const a2 = applyGateFixes(plan3, gates2, cat, st, 'welcome-1');
  ok(a1.length === 1 && a2.length === 1 && plan3.sections[0].items[0].product === 'PRD-06', 'applyGateFixes performs a fix in EVERY round while the gate fails (round 1: same-product photo, round 2: another product)');
  // runtime: tier-2 clean whole photo contained; lifestyle never accepted
  ok(/tier = 2/.test(LIB_PAGE_SRC) && /contain \(whole photo\)/.test(LIB_PAGE_SRC) && /edgeToEdge/.test(LIB_PAGE_SRC), 'the page runtime accepts a clean whole photo of the exact product, contained on the card colour, and rejects edge-to-edge graphics');
  const gk = evaluateEmailGates({ slot: 'welcome-1', plan: { sections: [] }, cat, dAudit: null, mAudit: null, heroBand: {}, dLib: { tile_checks: [{ pid: 'PRD-03', name: 'THE UNDERARM BAR', studio: true, tier: 2, split: false, cut: false, src: 'bar.jpg' }] }, mLib: {} });
  ok(!gk.failed.includes('product_image_match'), 'a tier-2 contained product photo passes product_image_match');
}

// ---------- 7. campaign angles from the real catalogue ----------
{
  const theme = { products: [
    { title: 'THE UNDERARM BAR', category: 'Deodorant' }, { title: 'Charcoal Deodorant', category: 'Deodorant' }, { title: 'Niacinamide Brightening Deodorant', category: 'Deodorant' },
    { title: 'THE BODY REFRESH', category: 'Hair & Body Mist' }, { title: 'Bamboo Cleansing Cloths', category: 'Body care' }, { title: 'Chafe Relief Balm 50ml', category: 'Body care' },
  ] };
  const pr = catalogueProfile(theme, 'Kaia Naturals');
  ok(pr.hasProducts && pr.category === 'deodorant' && pr.names.includes('Charcoal Deodorant') && pr.names.includes('Chafe Relief Balm'), 'catalogueProfile reads the real products and the category (deodorant)');
  const rows = [
    { date: '2027-01-02', theme: 'The New Year Reset', angle: 'Kick off the year with a simple cleanser and moisturizer routine for your skin.', tag: 'moment' },
    { date: '2027-01-04', theme: 'Mask Monday', angle: 'Why a weekly mask changes how your skin looks. New skin starts here.', tag: 'product' },
    { date: '2027-01-06', theme: 'Customer Love', angle: 'Real reviews of Charcoal Deodorant from people who switched.', tag: 'proof' },
    { date: '2027-01-08', theme: 'Weekend Plans', angle: 'Relax with something nice.', tag: 'moment' },
    { date: '2027-01-10', theme: 'Serum Sunday', angle: 'A serum for glowing skin.', tag: 'product' },
  ];
  const sp = angleSpecificity(rows, pr);
  ok(!sp[0].ok && /moisturizer/.test(sp[0].reasons.join()), 'borrowed "moisturizer" is flagged for a deodorant brand');
  ok(!sp[1].ok && /mask/.test(sp[1].reasons.join()) && /new skin/.test(sp[1].reasons.join()), '"mask" and "new skin" are flagged');
  ok(sp[2].ok, 'an angle that names a real product passes');
  ok(!sp[3].ok && /no real product/.test(sp[3].reasons[0]), 'a generic angle that names no product or category is flagged');
  ok(!sp[4].ok, '"serum" is flagged when the catalogue sells none');
  ok(!/cleanser/.test(sp[0].reasons.join()), '"cleanser" is allowed because the catalogue sells Cleansing Cloths (data-driven, not a fixed ban)');
  const serumBrand = catalogueProfile({ products: [{ title: 'Vitamin C Serum', category: 'Serum' }, { title: 'Night Serum', category: 'Serum' }] }, 'Glow Co');
  ok(angleSpecificity([{ date: 'd', theme: 'Serum Sunday', angle: 'Vitamin C Serum for your evening routine', tag: 'product' }], serumBrand)[0].ok, 'a brand that sells serums may talk about serums');
  const noCat = catalogueProfile({}, 'X');
  ok(!noCat.hasProducts && angleSpecificity(rows, noCat).every((x) => x.ok), 'with no catalogue the check does not invent failures');
  // regeneration, then deterministic rewrite
  let asked = 0, prompt = '';
  const ask = async (kind, p) => { asked++; prompt = p; return { campaigns: [{ date: '2027-01-02', theme: 'Fresh Underarms For January', angle: 'Start the year with The Underarm Bar for all-day odor control.' }] }; };
  const ref = await refineAngles({ rows, profile: pr, ask, month: 'January 2027' });
  ok(asked === 1 && ref.diag.weak_before === 4 && ref.diag.regenerated === 1 && ref.diag.replaced === 3 && ref.diag.weak_after === 0, 'weak angles are regenerated once through the model, then the rest are rewritten: ' + JSON.stringify({ b: ref.diag.weak_before, r: ref.diag.regenerated, x: ref.diag.replaced, a: ref.diag.weak_after }));
  ok(/Charcoal Deodorant|THE UNDERARM BAR|Niacinamide/.test(prompt) && /Never mention product types the brand does not sell/.test(prompt), 'the regeneration prompt carries the real product list and the ban');
  ok(weakAngleRows(ref.rows, pr).length === 0 && ref.rows[2].angle === rows[2].angle, 'after the check every row names a real product and strong rows are untouched');
  const fixed = fixWeakAngle({ date: 'd', theme: 'Mask Monday', angle: 'x', tag: 'product' }, pr, 0);
  ok(!/mask/i.test(fixed.theme) && /THE UNDERARM BAR/.test(fixed.angle), 'a trope in the THEME is replaced as well');
  const failAsk = async () => { throw new Error('model down'); };
  const ref2 = await refineAngles({ rows, profile: pr, ask: failAsk, month: 'January 2027' });
  ok(ref2.diag.ai_error && ref2.diag.replaced === 4 && ref2.diag.weak_after === 0, 'when the model is down every weak angle is still rewritten from real products');
  // prompts + resolver
  const prompt1 = calendarPrompt({ month: '2027-01', brandBrief: {}, pack: {}, profile: pr });
  ok(/CATALOGUE \(the ONLY products this brand sells\)/.test(prompt1) && /Charcoal Deodorant/.test(prompt1) && /Category: deodorant/.test(prompt1) && /deodorant brand talks about deodorant/.test(prompt1), 'the calendar prompt feeds the real product list and category');
  ok(!/CATALOGUE \(/.test(calendarPrompt({ month: '2027-01', brandBrief: {}, pack: {} })), 'the prompt is unchanged when no profile is given');
  const days = ['02', '04', '06', '08', '10', '12', '14', '16', '18', '20', '22', '24', '26', '28', '30'];
  const planRows = days.map((d, i) => ({ date: `2027-01-${d}`, theme: i % 3 === 0 ? 'Mask Monday' : `Send ${i}`, angle: i % 3 === 0 ? 'A weekly mask for new skin' : 'Lead with Charcoal Deodorant', tag: 'product', layout: ['reviews', 'product-spotlight', 'edu-infographic'][i % 3] }));
  const res = await resolveCampaignCalendar({ ask: async (kind) => (kind === 'refine' ? { campaigns: [] } : { campaigns: planRows }), month: '2027-01', seed: [], profile: pr });
  ok(res.rows.length === 15 && res.diagnostic.angles && res.diagnostic.angles.weak_before === 5 && res.diagnostic.angles.weak_after === 0 && !res.rows.some((r) => /mask|new skin/i.test(r.theme + ' ' + r.angle)), 'resolveCampaignCalendar checks every row and records the angle diagnostic');
  const seed = planCalendar({ year: 2027, month: 1, brand: 'Kaia Naturals', products: pr.names, category: pr.category });
  const seedWeak = weakAngleRows(seed.campaigns, pr);
  const fixedSeed = (await refineAngles({ rows: seed.campaigns, profile: pr, ask: null, month: 'January 2027' })).rows;
  ok(weakAngleRows(fixedSeed, pr).length === 0, `the seed calendar is checked too (${seedWeak.length} weak rows fixed)`);
}

// ---------- 6. brand marks and usage graphics never reach a hero or a product card ----------
{
  /* rebuild: removed the filename text-image and second-ranker tests (image-class.js / rankMoreImages deleted; vision labels decide) */
}

// ---------- 7. split words and cut-off descriptions ----------
{
  eq(cleanText('natural <span class="x">n</span>iacinamide <b>bar</b>'), 'natural niacinamide bar', 'inline tags vanish so a split word stays one word');
  eq(cleanText('one<p>two</p><br>three'), 'one two three', 'block tags still separate words');
  eq(dropDangling('This deodorant is made with natural brightening ingredients niacinamide & a'), 'This deodorant is made with natural brightening ingredients niacinamide.', 'a description cut off on "& a" ends on the last real word');
  eq(dropDangling('A better natural choice with a cream-powder finish.'), 'A better natural choice with a cream-powder finish.', 'a finished sentence is untouched');
  ok(!/\b(a|the|and|with|&)\.?$/i.test(shortBlurb('Made with natural brightening ingredients niacinamide and a gentle sandalwood blend that keeps you fresh for the whole of the day and a', 90)), 'shortBlurb never ends on a dangling joiner');
}

// ---------- 8. pop-up corners never cut a person / scene out of its background ----------
{
  const mk = (k, f) => ({ id: 'P' + k, photos: [{ id: 'x' + k, url: `https://c/${f}`, kind: f.includes('model') ? 'lifestyle' : 'packshot' }] });
  const pool = cornerPoolFor({ products: [...Array.from({ length: 10 }, (_, i) => mk(i + 1, `p${i}_front.jpg`)), mk(40, 'd_model-lifestyle.jpg')], lifestyle: [{ id: 'L1', url: 'https://c/scene.jpg', kind: 'lifestyle' }], alpha_pngs: [] });
  /* rebuild: removed (old filename / title corner and view rules deleted; the vision labels decide (see test-rebuild-assets / test-rebuild-slices)) */
  const few = cornerPoolFor({ products: [mk(1, 'a_front.jpg'), mk(4, 'd_model-lifestyle.jpg')], lifestyle: [], alpha_pngs: [] });
  /* rebuild: removed (old filename / title corner and view rules deleted; the vision labels decide (see test-rebuild-assets / test-rebuild-slices)) */
}

console.log(`\n${n} checks passed (t386u)`);
