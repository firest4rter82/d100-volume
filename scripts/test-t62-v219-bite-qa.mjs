// t62 v219 (the owner t438u / t439u, Bite bitetoothpastebits.com live review + scrape QA). Offline, no model calls.
import assert from 'node:assert';
import fs from 'node:fs';
import { logoVerdict, applyLogoGuard, usableLogo, isProductishLogo, svgLooksLikeLogo, logoPixelVerdict } from '../src/logo-guard.js';
import { logoTool } from '../src/logo-tool.js';
import { PAGE_JS } from '../src/scrape-page.js';
import { libraryTokens } from '../src/design/library/tokens.js';
import { assembleEmail, retiredCloseFor } from '../src/design/library/assemble.js';
import { CLOSING_OPTIONS } from '../src/design/library/variety.js';
import * as S from '../src/design/library/sections.js';
import * as Y from '../src/design/library/sections-y.js';
import * as Z from '../src/design/library/sections-z.js';
import { compareTable } from '../src/design/library/sections-x.js';
import { cleanReviewQuote, filterReviewList, isMerchantReply } from '../src/review-filter.js';
import { usableReviews } from '../src/qa-loop.js';
import { rankReviews } from '../src/review-providers.js';
import { planInfoPages, footerInfoPages, infoPromptLines, classifyInfoLink } from '../src/info-pages.js';
import { scrapeAudit } from '../src/scrape.js';
import { JOBS } from '../src/design/library/planner.js';
const ok = (c, m) => { assert.ok(c, m); console.log('ok - ' + m); };
let n = 0; const _ok = ok;

// ---------- 1. logo validation + wordmark fallback ----------
const biteTheme = () => ({ name: 'Bite', url: 'https://bitetoothpastebits.com', logo: '/a/img_nzaz5nirwyeb7wwhdf',
  logo_source: { home_link: false, alt: 'Shop Deodorant', label: '//bitetoothpastebits.com/cdn/shop/files/desktop-nav-tout-deo.jpg?v=1699977611&width=550', score: 1.99, candidates: 2 },
  logo_meta: { kind: 'complex', w: 375, h: 345, hasAlpha: false, coverage: 0.385, uniform: 0.4 }, fonts: { heading: { family: 'Queens' }, body: { family: 'Marr Sans Web' } },
  colors: { primary: '#1D1D1B', background: '#FFFFFF', text: '#1D1D1B', accent: '#F4C542' }, products: [{ title: 'Toothpaste Bits', image: 'https://cdn.shopify.com/s/files/1/0/products/bits.jpg', price: '30' }] });
const bt = biteTheme();
ok(!logoVerdict(bt).ok, 'Bite: the nav-tout product photo ("Shop Deodorant", desktop-nav-tout-deo.jpg) is rejected as the logo');
applyLogoGuard(bt);
ok(bt.logo === '' && bt.fallbacks.logo === 'wordmark' && bt.logo_rejected && bt.logo_rejected.reason, 'Bite: guard clears the logo and sets the wordmark fallback (' + (bt.logo_rejected && bt.logo_rejected.reason) + ')');
ok(!logoVerdict({ ...biteTheme(), logo_source: { home_link: false, alt: '', label: 'header image' } }).ok, 'an opaque photo-proportion raster off the home link without logo labels is rejected (photo-not-logo)');
ok(logoVerdict({ ...biteTheme(), logo_source: { home_link: true, alt: 'Bite', label: 'bite logo' } }).ok, 'a photo-like raster that sits on the home link AND is labelled logo / brand is still trusted');
ok(logoVerdict({ name: 'Bite', logo: '/a/img_x', logo_source: { home_link: true, alt: 'Bite', label: 'bite' }, logo_meta: { kind: 'alpha', w: 300, h: 80, hasAlpha: true, coverage: 0.3, dominant: 0.6, opaque: 0.3 } }).ok, 'a transparent wordmark on the home link is accepted');
ok(!logoPixelVerdict({ kind: 'lockup', w: 200, h: 200, hasAlpha: false, coverage: 0.9, dominant: 0.96, opaque: 1 }).ok, 'a solid one-colour block (>85% one colour) is rejected');
ok(!logoPixelVerdict({ kind: 'alpha', w: 200, h: 200, hasAlpha: true, coverage: 0.92 }).ok, 'an alpha mark that fills the whole frame (black square) is rejected');
ok(isProductishLogo('https://cdn.shopify.com/s/files/1/0/products/x.jpg') && isProductishLogo('https://x.com/cdn/shop/files/desktop-nav-tout-bits.jpg') && isProductishLogo('', 'Shop Deodorant'), 'product URLs, nav touts and "Shop ..." alts are product-ish');
ok(!isProductishLogo('https://x.com/cdn/shop/files/bite-logo.svg', 'Bite'), 'a real logo URL is not product-ish');
ok(!svgLooksLikeLogo('<svg viewBox="0 0 10 10"><rect width="10" height="10" fill="#000"/></svg>').ok, 'a single-rect svg is not a logo');
ok(svgLooksLikeLogo('<svg viewBox="0 0 100 30"><path d="M10 10 L20 20 L30 10 L40 20 L50 10 C60 0 70 30 80 10 Z"/><path d="M1 1 L2 2 L3 3 Z"/></svg>').ok, 'an svg with real paths is a logo');
{ const W = 40, H = 40, d = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) { d[i * 4 + 3] = 255; } const m = logoTool(d, W, H, {}).meta; ok(m.dominant >= 0.85 && !logoPixelVerdict(m).ok, 'logoTool measures a solid black image as dominant ' + m.dominant + ' and the verdict rejects it'); }
ok(usableLogo(biteTheme()) === '', 'usableLogo() gives no logo for Bite (renderers fall back to the wordmark)');
ok(/data-bs-logo-alt/.test(PAGE_JS) && /pseudoOf/.test(PAGE_JS) && /application\/ld\+json/.test(PAGE_JS) && /footer img, footer svg/.test(PAGE_JS) && /MERCH/.test(PAGE_JS), 'page script: product/tout filter, CSS-sprite (::before) logos, footer logos and JSON-LD Organization.logo alternates');
ok((() => { try { new Function('return ' + PAGE_JS); return true; } catch (e) { return false; } })(), 'page script parses');
const scrapeSrc = fs.readFileSync('src/scrape.js', 'utf8');
ok(/PSEUDO_CLONE_JS/.test(scrapeSrc) && /logoPixelVerdict\(meta\)/.test(scrapeSrc) && /applyLogoGuard\(t\)/.test(scrapeSrc), 'scrape: validated pick loop (pseudo clone screenshot, pixel verdict) and the guard in finishScrape');

// email header / footer / comparison table use the brand-font wordmark
const p = { brand_name: 'Bite', discount_percent: 15, discount_code: 'BITE15', theme: biteTheme() };
const k = libraryTokens(p, { amount: '15% off', code: 'BITE15' });
ok(k.logo === '', 'tokens: no logo for Bite');
const cat = { brand: 'Bite', products: [{ id: 'PRD-01', name: 'Toothpaste Bits', photos: [{ id: 'PRD-01-PH1', url: 'https://img.test/bits.jpg', kind: 'packshot' }] }, { id: 'PRD-02', name: 'Mouthwash Bits', photos: [{ id: 'PRD-02-PH1', url: 'https://img.test/mw.jpg', kind: 'packshot' }] }], lifestyle: [{ url: 'https://img.test/life.jpg' }], reviews: [] };
const ctx = { k, t: { ...p.theme, nav: [{ label: 'Shop All' }, { label: 'Oral Care' }, { label: 'Mouthwash Bits' }, { label: 'Whitening Gel' }, { label: 'Toothbrush' }] }, origin: 'https://app.test', cat };
const html = assembleEmail(ctx, { sections: [{ type: 'hero', kicker: 'Daily', headline: 'The Last Plastic Tube', sub: 'Bits.', cta: 'Shop now', image: 'https://img.test/life.jpg' }, { type: 'products-alt', items: [{ product: 'PRD-01', image: 'https://img.test/bits.jpg', name: 'Toothpaste Bits' }] }], reminder: { heading: 'Your code', cta: 'Shop now' }, closing: 'C-BLEED' });
ok(/data-logo-word="1"/.test(html) && !/img_nzaz5nirwyeb7wwhdf/.test(html), 'email: header/footer show the brand wordmark, never the product photo');
ok(!/brightness\(0\)[^"]*"[^>]*img_nzaz/.test(html), 'email: no filtered black square');
const tbl = compareTable(ctx, { rows: [{ us: 'Zero plastic', them: 'Plastic tube' }, { us: 'Pre-measured', them: 'Messy' }], heading: 'Bits vs paste' });
ok(/data-layout="C-TABLE"/.test(tbl) && /data-logo-word="1"[^>]*>Bite</.test(tbl), 'comparison table: brand wordmark in the logo circle when there is no logo');
const tplSrc = fs.readFileSync('templates/page.njk', 'utf8');
ok(/lg-text/.test(tplSrc), 'gift page collab pill falls back to the typographic wordmark');
const popSrc = fs.readFileSync('src/templates/popup/index.js', 'utf8');
ok(/usableLogo\(t\)/.test(popSrc) && /logo-word/.test(popSrc), 'pop-ups: guarded logo, logo-word fallback');

// ---------- 2. light scene hero: no scrim, white stacked ----------
const sc = S.heroScene({ k: libraryTokens({ ...p, theme: { ...biteTheme(), logo: '' } }, { amount: '15% off', code: 'X' }), t: p.theme, origin: 'https://app.test', cat }, { image: 'https://img.test/ai_scene_tray.jpg', headline: 'The TSA Tray Test', kicker: 'Travel', sub: 'Carry on.', cta: 'Shop now' });
ok(/scene-light-cta/.test(sc) && /data-ink="#/.test(sc) && /data-light-logo-filter=/.test(sc), 'H-SCENE carries a light-variant CTA, ink and logo filter for the runtime');
const pageSrc = fs.readFileSync('src/design/library/page.js', 'utf8');
ok(/H-SCENE-LIGHT/.test(pageSrc) && /tl > 0\.6/.test(pageSrc) && /backgroundImage = 'none'/.test(pageSrc) && /data-scene-light/.test(pageSrc), 'runtime: a light / white scene drops the scrim and becomes Logo -> Eyebrow -> Headline -> Sub -> CTA -> full image below');

// ---------- 3. C-BLEED retired ----------
ok(!CLOSING_OPTIONS.find((o) => o.id === 'C-BLEED').ok({ bleed: 'x', kit: true }) && !CLOSING_OPTIONS.find((o) => o.id === 'C-PHOTO').ok({ kitBackdrop: 'x' }), 'variety: C-BLEED and C-PHOTO never picked');
ok(['C-STATEMENT', 'C-TICKET', 'C-BAND'].includes(retiredCloseFor({ slot: 'welcome-8' }, Y, Z)), 'a stored C-BLEED plan routes to ' + retiredCloseFor({ slot: 'welcome-8' }, Y, Z));
ok(!/data-closing="C-BLEED"/.test(html) && /data-closing="C-(STATEMENT|TICKET|BAND)"/.test(html), 'W8 code reminder renders a clean close, not text over a photo');

// ---------- 4. layout polish ----------
ok(/footer_shaped/.test(pageSrc) && /!shaped && adj\.footer_gap > 0/.test(pageSrc), 'footer: no hairline under a wave / shaped transition or a same-colour join');
const cats = Z.closingCats(ctx, {});
ok(/z-cats-flow/.test(cats) && /text-align:center/.test(cats) && !/<td class="z-cat"/.test(cats) && (cats.match(/z-cat-pill/g) || []).length === 5, 'C-CATS: 5 category pills in one centred flow (no left-packed partial row)');
ok(/cta_baseline/.test(pageSrc) && /b\.style\.marginTop/.test(pageSrc), 'runtime: Shop Now buttons in side-by-side product cards share a baseline (C-PICKS "You might also love")');

// ---------- 5. reviews / trust / info pages ----------
const bad = ['Thanks for sharing your feedback! We are so glad the bits work for you.', 'We appreciate your support, Jess!', 'Thank you for supporting our brand and the planet.', 'So happy to hear you loved the mint flavor!', 'Thank you for your review, Sam.', "Glad you're enjoying the whitening gel!"];
ok(bad.every((q) => isMerchantReply(q) && !cleanReviewQuote(q)), 'merchant replies are filtered (6 phrasings)');
ok(cleanReviewQuote('I love these, my teeth feel so clean and no plastic tube. Review left on: Toothpaste Bits') === 'I love these, my teeth feel so clean and no plastic tube.', '"Review left on:" widget metadata is stripped');
ok(!cleanReviewQuote('Review left on: Mouthwash Bits'), 'a metadata-only block is dropped');
const fr = filterReviewList([{ quote: bad[0] }, { quote: 'Best toothpaste switch I ever made, travel is so easy now.' }]);
ok(fr.kept.length === 1 && fr.filtered === 1, 'filterReviewList keeps the real review only');
ok(usableReviews({ reviews: [{ quote: bad[1], rating: 5 }, { quote: 'Fresh breath all day and the jar looks great.', rating: 5 }] }).length === 1, 'read time: usableReviews drops merchant replies for stored themes');
ok(rankReviews([{ quote: 'Thanks for sharing your feedback, we love hearing from customers like you!', rating: 5 }, { quote: 'These bits replaced my toothpaste completely and I never looked back.', rating: 5 }]).length === 1, 'provider ranking drops merchant replies');
const corp = 'Our glass jars are refillable. 1,000,000 plastic tubes saved from landfill. Recyclable glass.';
ok(S.conciseTrust('Recyclable Glas', corp) === 'Recyclable', 'trust bar: a cut word fragment ("GLAS") is dropped');
ok(S.conciseTrust('Plastic tubes saved from', corp) === 'Plastic tubes saved', 'trust bar: a dangling connector ("SAVED FROM") is dropped');
ok(S.conciseTrust('Free shipping on every single order over $40', corp).split(' ').length <= 4, 'trust bar: items are at most 4 whole words');
const tk = S.ticker({ k, t: { about_text: corp } }, { facts: ['Recyclable Glas', 'Plastic tubes saved from', 'Free shipping'], under_hero: true });
ok(!/Glas</.test(tk) && !/saved from/i.test(tk), 'ticker renders whole-word items');
const biteFooter = [['Ingredients', '/pages/ingredients'], ['Our Story', '/pages/about-us'], ['FAQs', '/pages/frequently-asked-questions'], ['Sustainability', '/pages/sustainability'], ['Blog - The Good Bits', '/blogs/blog'], ['Oral Care', '/collections/oral-care'], ['Privacy policy', '/policies/privacy-policy']].map(([label, h]) => ({ label, href: 'https://bitetoothpastebits.com' + h }));
const plan = planInfoPages(biteFooter, 'https://bitetoothpastebits.com', { have: { about: true } });
ok(plan.plan.length <= 5 && plan.plan.some((x) => x.kind === 'ingredients' && x.from === 'footer') && plan.plan.some((x) => x.kind === 'faq' && /frequently-asked-questions/.test(x.url)) && plan.plan.some((x) => x.kind === 'sustainability'), 'Bite footer: ingredients, FAQs and sustainability pages are planned (' + plan.plan.map((x) => x.kind).join(', ') + ')');
ok(classifyInfoLink('Oral Care', 'https://b.com/collections/oral-care') === '' && classifyInfoLink('Privacy policy', 'https://b.com/policies/privacy-policy') === '', 'collections / policies are not info pages');
const pagesHtml = {
  'https://bitetoothpastebits.com/pages/ingredients': '<main><h1>Our Ingredients</h1><h3>Erythritol</h3><p>A natural sweetener made from fermented corn that helps keep your mouth balanced.</p><h3>Nano-Hydroxyapatite</h3><p>A mineral that remineralizes enamel and reduces sensitivity without fluoride.</p><h3>Calcium Carbonate</h3><p>A gentle natural abrasive that polishes away surface stains every day.</p></main>',
  'https://bitetoothpastebits.com/pages/frequently-asked-questions': '<main><details><summary>How do I use Bits?</summary><p>Chew one Bit, then brush with a wet toothbrush and spit.</p></details><details><summary>Is it safe for kids?</summary><p>Yes, for ages 6 and up with supervision.</p></details></main>',
  'https://bitetoothpastebits.com/pages/sustainability': '<main><p>Every order ships in recyclable glass jars and compostable refill pouches, so your bathroom stays plastic free. We have kept millions of plastic tubes out of landfill since we started selling Bits in 2018.</p></main>',
};
const info = await footerInfoPages(async (u) => pagesHtml[u] || '', 'https://bitetoothpastebits.com', { links: biteFooter, have: { about: true } });
ok(info.ingredients.length >= 3 && info.ingredients.some((i) => /Hydroxyapatite/.test(i.name)), 'ingredients page: ' + info.ingredients.length + ' structured ingredient facts');
ok(info.faqs.length === 2 && info.how_to_use.length >= 1, 'FAQ page: 2 Q&A pairs and how-to-use steps');
ok(info.sustainability.length > 40 && info.pages.filter((x) => x.ok).length === 3, 'sustainability snippet; 3 info pages fetched');
const lines = infoPromptLines(info).join('\n');
ok(/INGREDIENTS \/ HOW IT'S MADE/.test(lines) && /HOW TO USE \/ DAILY RITUAL/.test(lines), "planner gets INGREDIENTS (W4 How It's Made) and HOW TO USE (W5 Product Education) lines");
ok(/How it's made/i.test(JOBS['welcome-4'].name) && /INGREDIENTS/.test(JOBS['welcome-4'].job) && /DAILY RITUAL/.test(JOBS['welcome-5'].job), "W4 = How it's made from ingredients; daily ritual moves to W5 Product Education");
const audit = scrapeAudit({ products: new Array(12).fill({ description: 'x'.repeat(80) }), reviews: new Array(47).fill({ quote: 'q' }), review_scrape: { total_found: 74, pdps_opened: 3, filtered_replies: 13 }, about_text: 'a'.repeat(300), info_pages: info, faqs: info.faqs, logo: '' });
ok(audit.pages_scraped === 8 && audit.products === 12 && audit.reviews_real === 47 && audit.reviews_filtered_replies === 13 && audit.footer_pages_fetched.length === 3 && audit.logo === 'wordmark', 'scrape_audit: pages, products, real vs filtered reviews, footer pages, logo source');

// ---------- 6. gift page copy ----------
ok(/Your new 4-step pop up<\/h2>\s*<p class="lede lede-stack"><span class="starts">Capitalize on your ad spend<\/span><span class="lede-line">Capture more emails with engaging pop-ups so you make money back from your traffic\.<\/span>/.test(tplSrc), 'gift page: "Your new 4-step pop up" + "Capitalize on your ad spend" pill + subcopy on its own line');
ok(/<span class="starts">Starts right after sign up<\/span><span class="lede-line">One email a day for 8 days\./.test(tplSrc), 'gift page: welcome pill on its own line, "One email a day for 8 days" below it');
const css = fs.readFileSync('templates/page.css', 'utf8');
ok(/\.lede\.lede-stack\{display:flex;flex-direction:column/.test(css), 'page.css stacks the pill above the subcopy');
const gen = fs.readFileSync('src/templates.gen.js', 'utf8');
ok(/Your new 4-step pop up/.test(gen) && /Capitalize on your ad spend/.test(gen), 'templates.gen.js rebuilt');
console.log('t62 v219 bite qa: all passed');
