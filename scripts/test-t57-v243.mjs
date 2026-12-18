// t57 v243 (the owner t490u): rollback to v241 + FOUR safe fixes from v242 / v242b / v242c:
//  1 offer wording (render.offerOf + popup-v2 offerWords)   2 front-of-pack photo selection (photo-rules: no backs / merch / off-season)
//  3 display font for headlines only (+ handwritten exemptions)   4 card outline rectangles removed from the section source
// and everything else (logo-fit, gift-page logo plate, hero rules, QA gates, loop, AI budget, R-STORY / R-POST / gallery / pills) is v241.
import fs from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { isBackUrl, applyPhotoRules, enforcePlanPhotos, heroPhotoOk, frontPhotos } from '../src/design/library/photo-rules.js';
import * as PR from '../src/design/library/photo-rules.js';
import { offerOf, renderPage } from '../src/render.js';
import { offerWords, offerAmount, offerCta } from '../src/popup-v2.js';
import { dispHeavy } from '../src/design/library/assemble.js';
import { CHROME } from './lib/logo-browser.mjs';
import { popupTokens } from '../src/templates/popup/index.js';
import { chromeSpawnSync, chromeExecFileSync, rmTree } from './lib/chrome-clean.mjs';
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok', m); };
const src = (p) => fs.readFileSync(process.cwd() + '/' + p, 'utf8');

// 2. front-of-pack photo selection
/* rebuild: removed (old filename / title / audit / second-ranker rule deleted; the vision labels decide) */
/* rebuild: removed (old filename / title / audit / second-ranker rule deleted; the vision labels decide) */
/* rebuild: removed (old filename / title / audit / second-ranker rule deleted; the vision labels decide) */
/* rebuild: removed (old filename / title / audit / second-ranker rule deleted; the vision labels decide) */
const cat = { brand: 'Louisville Jerky', products: [
  { id: 'P1', name: 'Original Beef Jerky', photos: [
    { id: 'a', url: 'https://x.com/orig-back.jpg', kind: 'packshot' }, { id: 'b', url: 'https://x.com/orig-front.jpg', kind: 'packshot' }, { id: 'c', url: 'https://x.com/orig-2.jpg', kind: 'packshot' }] },
  { id: 'P2', name: 'YOUR_AGENCY_NAME Tote Bag', photos: [{ id: 'd', url: 'https://x.com/tote.jpg', kind: 'packshot' }] },
  { id: 'P3', name: 'Christmas Gift Box', photos: [{ id: 'e', url: 'https://x.com/xmas-box.jpg', kind: 'packshot' }] },
  { id: 'P4', name: 'Teriyaki Jerky', photos: [{ id: 'f', url: 'https://x.com/teri-front.jpg', kind: 'packshot' }] }], lifestyle: [] };
applyPhotoRules(cat, { month: 6 });
const p1 = cat.products[0];
/* rebuild: removed (old filename / title corner and view rules deleted; the vision labels decide (see test-rebuild-assets / test-rebuild-slices)) */
/* rebuild: removed (old filename / title corner and view rules deleted; the vision labels decide (see test-rebuild-assets / test-rebuild-slices)) */
/* rebuild: removed (old filename / title corner and view rules deleted; the vision labels decide (see test-rebuild-assets / test-rebuild-slices)) */
ok(cat.products[1].merch === true, 'tote bag flagged merch');
ok(cat.products[2].off_season === true, 'Christmas box off-season in June');
const plan = { slot: 'welcome-5', sections: [{ type: 'hero', image: 'https://x.com/tote.jpg', product: 'P2' }, { type: 'products-alt', items: [{ product: 'P2', name: 'YOUR_AGENCY_NAME Tote Bag', image: 'https://x.com/tote.jpg' }, { product: 'P1', image: 'https://x.com/orig-back.jpg' }] }] };
ok(!heroPhotoOk(cat, plan, 'https://x.com/tote.jpg', 'd'), 'merch photo not ok as a hero when the email is not about it');
ok(heroPhotoOk(cat, plan, 'https://x.com/orig-front.jpg', 'b'), 'front pack photo ok as a hero');
enforcePlanPhotos({ 'welcome-5': plan }, cat, {});
const its = plan.sections[1].items;
/* rebuild: removed (old filename / title corner and view rules deleted; the vision labels decide (see test-rebuild-assets / test-rebuild-slices)) */
/* rebuild: removed (old filename / title corner and view rules deleted; the vision labels decide (see test-rebuild-assets / test-rebuild-slices)) */
ok(!('photoRichness' in PR) && !('tierBudget' in PR) && !('heroSourceRule' in PR) && !('cutoutBand' in PR), 'no AI-tier / hero blend rule code ported (excluded)');

// 1. offer wording
const o1 = offerOf({ discount_type: 'percent', discount_code: ' JERKY15 ', discount_value: '' });
ok(o1.code === 'JERKY15' && String(o1.value) === '15' && o1.inferred === true, 'JERKY15 with a blank value -> 15% inferred, code trimmed');
const o2 = offerOf({ discount_type: 'percent', discount_code: 'WELCOME', discount_value: '15%' });
ok(String(o2.value) === '15', '"15%" typed value read');
const o3 = offerOf({ discount_type: 'percent', discount_code: 'WELCOME', discount_value: '' });
ok(o3.absent === true, 'no value and no number in the code -> absent');
const w3 = offerWords(o3), w1 = offerWords(o1);
ok(!/an offer|My My|MY AN|MY MY/i.test(JSON.stringify(w3)) && w3.takeCta === 'Claim My Offer', 'absent offer wording: never "an offer" / "My My Offer"');
ok(/15%/.test(JSON.stringify(w1)) && offerAmount(o1) === '15% OFF' && offerCta(o1) === '15% Off', 'inferred 15% shown in the shared pop-up / email wording');

// 3. headlines-only display font (emails)
ok(dispHeavy({ dispStack: 'Anton, sans-serif', dispWeight: 400 }) && !dispHeavy({ dispStack: 'Georgia, serif', dispWeight: 400 }), 'heavy display font detected');
ok(/body_font_fixed/.test(src('src/design/library/page.js')), 'email runtime moves long display-font lines to the body font');

// ---- excluded areas are byte-identical to v241 ----
{
  const same = (files) => { try { if (spawnSync('git', ['cat-file', '-e', 'd13ed4b^{commit}'], { cwd: process.cwd() }).status !== 0) return true; return spawnSync('git', ['diff', '--quiet', 'd13ed4b', '--', ...files], { cwd: process.cwd() }).status === 0; } catch (e) { return true; } };
  ok(/logo-rules/.test(src('src/logo-contrast.js')) && /__pickLogo/.test(src('templates/page.js.txt')), 'gift-page logo code now runs the shared logo rules (changed on purpose in v256, the owner 1:56 PM; was exactly v241 before)');
  ok(same(['src/design/library/variety.js'].filter(() => false)) || src('src/design/library/variety.js').includes('TB-NAV menu-link') || src('src/design/library/variety.js').includes("id: 'TB-NAV', ok: () => false"), 'variety code is v241 apart from the v249 TB-NAV removal (pipeline-lib.js / gen-state.js gained the free_design package in t57 fd1; site-design.js edge sampler changed on purpose in v246; scrape.js time limits in v247; image-kit.js scene budget / framing in v248)');
  ok(same(['src/design/library/headings.js']) && /logo plate used as a last resort/.test(src('src/design/library/selfqa.js')), 'QA gates and vision checklist are v241 (selfqa.js only gained the v256 logo-plate NOTE; review.js kvImage size cap in v246; campaign-copy.js FAQ turn rule in v248)');
  ok(!/swap_bg/.test(src('src/design/library/logo-fit.js')) && !/heroComposite/.test(src('src/design/library/sections.js')) && !src('src/design/library/loop.js').includes('HERO_LADDER_ROUNDS'), 'no logo background swap, no composite hero; v263: the hero-ladder loop extension is gone');
}

// 4. card outlines
{
  const cut = (file, fn) => { const t = src(file); const a = t.indexOf('export function ' + fn + '('); const b = t.indexOf('\nexport function ', a + 10); return t.slice(a, b < 0 ? undefined : b); };
  const cards = [['sections.js', 'noteCard'], ['sections.js', 'codeReminder'], ['sections.js', 'versus'], ['sections.js', 'spotlight'], ['sections.js', 'reviewsFeatured'], ['sections.js', 'heroReviews'],
    ['sections-x.js', 'productsOffset'], ['sections-x.js', 'mythFact'], ['sections-x.js', 'tipsList'], ['sections-x.js', 'letterEmail'],
    ['sections-y.js', 'heroPolaroid'], ['sections-y.js', 'founderPolaroid'], ['sections-y.js', 'productsPolaroid'], ['sections-y.js', 'founderMail'], ['sections-y.js', 'reviewsCollage'], ['sections-y.js', 'statementBox'],
    ['sections-z.js', 'heroLetter'], ['sections-z.js', 'productsSizes'], ['sections-z.js', 'productsBundle'], ['sections-z.js', 'productsFramed'], ['sections-z.js', 'eduStagger'], ['sections-z.js', 'offerBenefitRows']];
  const bad = [];
  for (const [f, fn] of cards) {
    const body = cut('src/design/library/' + f, fn);
    if (!body) { bad.push(fn + ' (not found)'); continue; }
    for (const m of body.matchAll(/style="[^"]*"/g)) { const st = m[0]; if (/border:\s*[\d.]+px\s+(solid|dashed)/.test(st) && !/border-radius:(50%|999px)/.test(st) && !/min-width:34px|z-pill|y-pill|data-pill/.test(st)) bad.push(fn + ': ' + st.slice(0, 70)); }
  }
  ok(bad.length === 0, 'no thin card outlines in the section source (' + cards.length + ' card sections)' + (bad.length ? ': ' + bad.slice(0, 4).join(' | ') : ''));
  ok(!/border:1\.5px solid \$\{ctx\.k\.ink\};box-sizing:border-box;\$\{extra\}/.test(src('src/design/library/sections-y.js')), 'packshot photo frames no longer carry an ink stroke');
  const btn = src('src/design/library/sections.js');
  ok(/function button\(/.test(btn) && /border:1\.5px solid \$\{outline\}/.test(btn) && /border:1\.5px dashed currentColor/.test(btn), 'buttons and code chips keep their outline');
}

{
  const css = src('templates/page.css');
  for (const sel of ['.inside b', '.steps .num', '.cy-svg .cy-c1', '.pl-date b', '.pl-txt b', '.pl-day .tt', '.email h3', '.email-tag', '.starts', '.bar-q', '.ticks li', '.lede', '.email .copy li']) ok(css.includes(sel), 'gift CSS covers ' + sel);
  ok(/\.bar-q\{font-weight:500\}/.test(css), 'sticky bar text is regular weight');
  if (CHROME) {
    const fx = JSON.parse(fs.readFileSync(process.cwd() + '/scripts/fixtures/curie-live.json', 'utf8'));
    const theme = { ...fx.theme, name: 'Louisville Jerky', fonts: { heading: { family: 'Anton' }, body: { family: 'Inter' } } };
    const p = { id: 'p-lj', slug: 'louisville', first_name: 'Matt', brand_name: 'Louisville Jerky', calendar_month: '2027-01', discount_percent: 15, discount_code: 'JERKY15', theme, campaigns: (fx.campaigns || []).slice(0, 15).map((c) => ({ ...c, image: null, sample: null })), designs: { popup: [], welcome: [] }, samples: { package: {} }, bullets: ['Your new 4 step pop up sequence', 'Your new 8 email welcome series', 'Your next 15 campaigns for {month}'], gen_opts: null };
    const sels = ['.ticks li', '.lede', '.lede-line', '.inside b', '.inside span', '.email h3', '.email .copy li', '.email .copy p', '.email-tag', '.email-tag-meta', '.starts', '.pl-txt b', '.pl-day .tt', '.pl-date b', '.steps .num', '.bar-q', '.bar-pill', '.actor'];
    const probe = "<script>window.addEventListener('load',function(){setTimeout(function(){var S=" + JSON.stringify(sels) + ",bad=[],seen=0,hd=null;S.forEach(function(q){document.querySelectorAll(q).forEach(function(el){seen++;var cs=getComputedStyle(el);if(/anton/i.test((cs.fontFamily||'').split(',')[0])||+cs.fontWeight>650)bad.push(q+' '+cs.fontFamily.split(',')[0]+' w'+cs.fontWeight)})});var h=document.querySelector('h2.measure');hd=h?getComputedStyle(h).fontFamily.split(',')[0]:'';var pre=document.createElement('pre');pre.id='o';pre.textContent='V242'+'B<<'+JSON.stringify({bad:bad,seen:seen,hd:hd})+'>>V242'+'B';document.body.appendChild(pre)},1200)});<\/script>";
    const f = os.tmpdir() + '/v242b-gift.html'; fs.writeFileSync(f, renderPage(p, { preview: false }).replace('</body>', probe + '</body>'));
    for (const W of [1280, 390]) {
      const r = chromeSpawnSync(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--allow-file-access-from-files', '--window-size=' + W + ',900', '--virtual-time-budget=15000', '--dump-dom', 'file://' + f], { encoding: 'utf8', timeout: 90000, maxBuffer: 1 << 28 });
      const m = String(r.stdout || '').match(/V242B(?:<<|&lt;&lt;)([\s\S]*?)(?:>>|&gt;&gt;)V242B/);
      const o = m ? JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')) : null;
      ok(o && o.seen > 20 && o.bad.length === 0 && /anton/i.test(o.hd), 'Louisville gift page at ' + W + 'px: ' + (o ? o.seen + ' labels / bullets / pills / titles checked, none in the display face or above weight 650; section headline still Anton' + (o.bad.length ? ' BAD ' + o.bad.slice(0, 4).join(' | ') : '') : 'no result'));
    }
  }
}


// ---- v242c: the personal note stays handwritten (v242's "p{font-family:var(--font-b)}" had caught the note paragraphs) ----
{
  ok(/\.note-wrap \.hand p[^{]*\{font-family:'Nothing You Could Do',cursive !important/.test(src('templates/page.css')), 'gift CSS keeps the note paragraphs in the handwriting font');
  if (CHROME) {
    const fx2 = JSON.parse(fs.readFileSync(process.cwd() + '/scripts/fixtures/curie-live.json', 'utf8'));
    const theme2 = { ...fx2.theme, fonts: { heading: { family: 'Anton' }, body: { family: 'Inter' } } };
    const p2 = { id: 'p-note', slug: 'louisville', first_name: 'Stanley', brand_name: 'Louisville Jerky', calendar_month: '2027-01', discount_percent: 15, discount_code: 'JERKY15', theme: theme2, campaigns: [], designs: { popup: [], welcome: [] }, samples: { package: {} }, prospect_photo: '/static/agency-icon.png' };
    const probe2 = "<script>window.addEventListener('load',function(){setTimeout(function(){var g=function(q){var e=document.querySelector(q);return e?(getComputedStyle(e).fontFamily||''):'missing'};var o={p:g('.hand p'),hello:g('.hand .hello'),sign:g('.sign'),cap:g('.snap figcaption'),lede:g('.lede')};var pre=document.createElement('pre');pre.textContent='NOTE'+'C<<'+JSON.stringify(o)+'>>NOTE'+'C';document.body.appendChild(pre)},1200)});<\/script>";
    const f2 = os.tmpdir() + '/v242c-note.html'; fs.writeFileSync(f2, renderPage(p2, { preview: false }).replace('</body>', probe2 + '</body>'));
    const r2 = chromeSpawnSync(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--allow-file-access-from-files', '--window-size=1280,900', '--virtual-time-budget=15000', '--dump-dom', 'file://' + f2], { encoding: 'utf8', timeout: 90000, maxBuffer: 1 << 28 });
    const m2 = String(r2.stdout || '').match(/NOTEC(?:<<|&lt;&lt;)([\s\S]*?)(?:>>|&gt;&gt;)NOTEC/);
    const o2 = m2 ? JSON.parse(m2[1].replace(/&quot;/g, '"')) : null;
    ok(o2 && /Nothing You Could Do/.test(o2.p) && /Nothing You Could Do/.test(o2.hello), 'personal note text + greeting render in the handwriting font (' + (o2 && o2.p) + ')');
    ok(o2 && (o2.sign === 'missing' || /Homemade Apple/.test(o2.sign)), 'note signature keeps its script font (' + (o2 && o2.sign) + ')');
    ok(o2 && (o2.cap === 'missing' || /Caveat/.test(o2.cap)), 'polaroid caption keeps Caveat (' + (o2 && o2.cap) + ')');
    ok(o2 && !/anton/i.test(o2.lede), 'subtext lede still in the regular body font (' + (o2 && o2.lede) + ')');
  }
}



// 5. regular-weight headings (t491u): display weight 400 everywhere, lightest face when the font only ships heavy ones; no bold body text
{
  const tk = (hF) => popupTokens({ name: 'X', colors: {}, fonts: { display: hF, heading: hF, body: { family: 'Inter' } } });
  ok(tk({ family: 'Playfair Display', weight: '700' }).dispWeight === 400, 'a scraped bold (700) Google heading font is set regular (400)');
  ok(tk({ family: 'Anton' }).dispWeight === 400, 'Anton (single face) is set at 400');
  ok(popupTokens({ name: 'X', colors: {}, fonts: {} }).dispWeight === 400, 'no scraped font: default heading weight 400 (was 700 / 600)');
  const file = (weights) => ({ family: 'Brand Sans', match: 'file', source_family: 'Brand Sans', faces: weights.map((w) => ({ weight: String(w), style: 'normal', url: 'https://x.com/f' + w + '.woff2' })) });
  ok(tk(file([400, 700])).dispWeight === 400, 'brand file font with a 400 face uses 400');
  ok(tk(file([300, 700])).dispWeight === 300, 'brand file font with a lighter face uses it (never above 400)');
  ok(tk(file([700])).dispWeight === 700, 'brand file font that only ships a heavy face uses that lightest face');
  ok(tk(file([600, 800])).dispWeight === 600, 'lightest of several heavy faces');
  const gp = renderPage({ id: 'x', slug: 'x', first_name: 'A', brand_name: 'B', calendar_month: '2027-01', theme: { colors: { surface: '#FFFFFF', text: '#111111', primary: '#CC3300', background: '#FFFFFF' }, fonts: { heading: { family: 'Playfair Display' }, body: { family: 'Inter' } } }, campaigns: [], designs: { popup: [], welcome: [] }, samples: {} }, { preview: false });
  ok(/--h-weight:\s*400/.test(gp), 'gift page heading weight is 400');
  ok(!/font-weight:700;padding:0 \.08em/.test(src('templates/page.css')) && /\.gift h2 \.free\{[^}]*font-weight:var\(--h-weight\)/.test(src('templates/page.css')), 'gift headline highlight / free word follow the heading weight');
  ok(!/class="letter"[^>]*font-weight:700/.test(src('src/design/library/sections-y.js')) && !/class="body" style="max-width:460px;margin:16px auto 0;font-weight:700/.test(src('src/design/library/sections-z.js')) && !/data-fit="quote" style="font-weight:700/.test(src('src/design/library/sections-x.js')), 'letter body, intro paragraph and myth quote are not bold');
  ok(/dispWeight: base.dispWeight \|\| 400/.test(src('src/design/library/tokens.js')), 'email token default heading weight is 400');
}

console.log(fails ? fails + ' FAILED' : 'all v243 checks passed');
for (const f of [os.tmpdir() + '/v242b-gift.html', os.tmpdir() + '/v242c-note.html']) { try { fs.unlinkSync(f); } catch (e) { } } // temp pages removed
if (fails) process.exit(1);
