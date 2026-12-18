import assert from 'node:assert/strict';
import fs from 'node:fs';
import { hiRes } from '../src/design/library/catalogue.js';
import { flowTransition, RIBBON_T } from '../src/design/library/sections.js';
import { assembleEmail } from '../src/design/library/assemble.js';
import { libraryTokens } from '../src/design/library/tokens.js';
import { campaignsFromWelcome, HERO_STYLES } from '../src/design/library/campaign-reuse.js';
import { evaluateEmailGates } from '../src/design/library/selfqa.js';
import { LIB_PAGE_SRC } from '../src/design/library/page.js';
import { savedPaletteVerified } from '../src/data-qa.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('ok -', m); };

// 1. sharpness: highest-res source, low-res gate
ok(hiRes('https://cdn.shopify.com/s/files/1/x/files/a.jpg?v=1&width=700') === 'https://cdn.shopify.com/s/files/1/x/files/a.jpg?v=1&width=1800', 'hiRes raises a small Shopify width to 1800');
ok(hiRes('https://cdn.shopify.com/s/files/1/x/files/a.jpg?v=1&width=3840').includes('width=3840') && hiRes('https://example.com/a.jpg') === 'https://example.com/a.jpg', 'hiRes keeps larger widths and non-Shopify urls');
ok(/qa\.lowres/.test(LIB_PAGE_SRC) && /ratio < 1\.2/.test(LIB_PAGE_SRC) && /objectFit === 'cover'/.test(LIB_PAGE_SRC), 'runtime reports images under 1.2x their displayed (cover-scaled) width');
const gate = evaluateEmailGates({ slot: 'welcome-3', plan: { sections: [{ type: 'hero', image: '/a/x', image_id: 'LIFE-02' }] }, cat: {}, dAudit: null, mAudit: null, dLib: { lowres: [{ where: 'hero', natural: 700, shown: 900, ratio: 0.78, hero: true }] }, mLib: null, heroBand: {} });
ok(!gate.pass && gate.failed.includes('low_res_image') && gate.checks.low_res_image.fix === 'swap_photo', 'low_res_image gate fails and asks for a photo swap');
const gate2 = evaluateEmailGates({ slot: 'welcome-3', plan: { sections: [{ type: 'hero', image: '/a/x', image_id: 'LIFE-02' }] }, cat: {}, dLib: { lowres: [] }, mLib: { lowres: [] }, heroBand: {} });
ok(!gate2.failed.includes('low_res_image'), 'sharp images pass the low_res_image gate');

// 2. transitions hug the boundary
const k = libraryTokens(JSON.parse(fs.readFileSync(process.cwd() + '/scripts/fixtures-liquidplus-brand.json', 'utf8')), null);
const tr = flowTransition('wave', k.paper, k.sand, { ...k, motif: { motif: 'wave', style: 'playful' } });
ok(!/translate\(0,-/.test(tr) && /height="64"/.test(tr) && (tr.match(/<path /g) || []).length === 1, 't373u: transition is ONE solid path (no lifted second band), 64px tall');
const sc = flowTransition('scallop', k.paper, k.sand, { ...k, motif: { motif: 'scallop', style: 'playful' } });
ok(!/translate\(0,-/.test(sc) && (sc.match(/<path /g) || []).length === 1, 'scallop is a single solid fill too');

// 3. closing section = one solid band
const ctx = { k: { ...k, motif: { motif: 'wave', style: 'playful' } }, t: {}, origin: '' };
const item = { product: 'PRD-01', name: 'Drink', image: '/a/p', price: '10', blurb: 'x', cta: 'Shop' };
const html = assembleEmail(ctx, { sections: [{ type: 'transition', kind: 'auto', from: '__sand__', to: '__paper__', header: { kicker: 'Up close', heading_html: 'Meet the<br>Drink.' } }, { type: 'products-alt', items: [item] }, { type: 'transition', kind: 'auto', from: '__paper__', to: '__sand__' }] });
const band = ctx.k.dominant;
ok(new RegExp(`data-layout="P-ALT" style="background:${band}`, 'i').test(html), 'closing product section takes the header band colour (no split)');
const dark = { ...ctx, k: { ...ctx.k, dominant: '#111111', ink: '#111111', motif: { motif: 'wave', style: 'direct' } } };
const html2 = assembleEmail(dark, { sections: [{ type: 'transition', kind: 'auto', from: '__sand__', to: '__paper__', header: { heading_html: 'Meet<br>It.' } }, { type: 'products-alt', items: [item] }] });
ok(!/data-layout="P-ALT" style="background:#111111/i.test(html2), 'band is not carried when ink would not read on it (dark band)');

// 4. pop-up quiz question bold
const popSrc = fs.readFileSync(process.cwd() + '/src/templates/popup/index.js', 'utf8');
ok(/\n\.q\{font-weight:700\}/.test(popSrc), 'pop-up quiz question is bold');

// 5. campaign hero variety
const base = {}; for (let i = 1; i <= 6; i++) base[`welcome-${i}`] = { sections: [{ type: 'hero', variant: 'H-A', image: 'x' + i, kicker: 'Welcome', headline_html: 'Hello', image_h: 440 }, { type: 'products-alt', items: [] }] };
const camps = ['seasonal', 'reviews', 'urgency', 'comparison', 'community', 'sale-hero', 'myth-faq', 'pairing'].map((l, i) => ({ slot: `campaign-${i + 1}`, base: `welcome-${(i % 6) + 1}`, row: { date: `2027-01-${String(i + 2).padStart(2, '0')}`, theme: ['A fresh start every single morning', 'Real results from real people', 'Back on track after the long weekend', 'Us versus the salad bar', 'Why we are a mom and son mission', 'Your offer reminder is here', 'Answering your top questions', 'Make it a daily habit'][i], angle: 'angle', layout: l } }));
const cp = campaignsFromWelcome(base, camps, {}, { accent: '#386021' });
const heroes = Object.values(cp).map((p) => p.sections[0]);
const looks = new Set(heroes.map((h) => `${h.image_h}|${h.hero_style.split}|${h.hero_style.accent}`));
ok(looks.size >= 4, `campaign hero looks vary (${looks.size} distinct layout/headline treatments)`);
ok(new Set(heroes.map((h) => h.kicker)).size >= 7 && heroes.every((h) => h.kicker && !/welcome/i.test(h.kicker)), 'every campaign hero has its own eyebrow from its angle');
ok(heroes.some((h) => h.accent) && heroes.some((h) => !h.accent), 'accent line on some heroes only');
ok(HERO_STYLES.length >= 5 && cp['campaign-1'].sections.length === 2, 'welcome section pieces are reused unchanged below the hero');
// 6. gift page desktop video (t353u/t354u): TV below the hero, don't-skip strip directly under the screen, mobile markup untouched
{
  const njk = fs.readFileSync(process.cwd() + '/templates/page.njk', 'utf8');
  const css = fs.readFileSync(process.cwd() + '/templates/page.css', 'utf8');
  ok(/<div class="vid-m">\s*<div class="video">[\s\S]*?class="dontskip"[\s\S]*?<\/div>\s*<\/div>/.test(njk), 'mobile video + callout markup kept inside the hero (wrapped, unchanged)');
  const tv = njk.slice(njk.indexOf('class="tv-zone"'));
  ok(tv.indexOf('tv-screen') > 0 && tv.indexOf('tv-screen') < tv.indexOf('class="dontskip"'), 'desktop: callout comes AFTER the screen inside the same frame');
  ok(njk.indexOf('</section>') < njk.indexOf('class="tv-zone"') && njk.indexOf('class="tv-zone"') < njk.indexOf('<!-- NOTE -->'), 'TV zone sits between the hero and the note');
  ok(/\.tv-zone\{display:none\}\s*@media \(min-width:900px\)\{[\s\S]*\.hero \.vid-m\{display:none\}[\s\S]*min\(1080px,100%\)[\s\S]*aspect-ratio:16\/9/.test(css), 'desktop-only media query: hides in-hero video, 1080px 16:9 TV frame');
}
{
  const src = fs.readFileSync(process.cwd() + '/src/design/library/sections.js', 'utf8');
  ok(/<td width="48"[^>]*white-space:nowrap[^>]*><span class="disp" style="white-space:nowrap;/.test(src) && /<div class="disp" style="white-space:nowrap;[^"]*font-size:56px/.test(src), 'two-digit list numbers never wrap (01 stays on one line for wide display fonts)');
}
// 7. t355u: AI packshot must pass a vision check; one stricter retry from another source; never stored when it fails
/* rebuild: removed the AI packshot tests (packshot-ai.js deleted; Muse is the only image model) */
{
  const pal = { paper: '#EBEBDF', primary: '#386021', cta: '#FCB440', deep: '#264117', text: '#111111' };
  const th = (extra) => ({ logo_colors: ['#1E1E1D'], colors: { primary: '#386021', text: '#283f19', accent: '#fcb440', accent_on_button: true, ...extra }, brand_palette: pal });
  ok(savedPaletteVerified(th()) === true, 'saved palette kept when its CTA is the scraped accent that is a real button colour (black logo, yellow buttons)');
  ok(savedPaletteVerified(th({ accent_on_button: false })) === false, 'a sale-only accent (accent_on_button false) still fails verification');
  ok(savedPaletteVerified(th({ accent: '#ff5533' })) === false, 'a CTA that is neither the logo, ink nor the button accent still fails');
}
console.log(`T351 TESTS PASS: ${n}`);
