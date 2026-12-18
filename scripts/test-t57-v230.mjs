// t57 v230 (the owner t461u, HexClad campaigns-only run): dark-brand gift-page contrast, no arrows in any button label, R-PILLS pills in a
// clean centred row (+ box-level pill overlap QA), and one ROI calculator (same inputs / math / copy, no "system") on every package.
import fs from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { renderPage } from '../src/render.js';
import { liftDarkTheme, isDarkTheme } from '../src/dark-lift.js';
import { noArrows, hasArrow, stripButtonArrows, stripArrowIcons } from '../src/no-arrows.js';
import { roiSectionHtml, patchRoi, ROI_RESULT_LABEL } from '../src/roi.js';
import { button } from '../src/design/library/sections.js';
import { reviewsPills } from '../src/design/library/sections-z.js';
import { COLLIDE_SRC } from '../src/design/library/collide.js';
import { contrast, parseColor } from '../src/util.js';
import { CHROME } from './lib/logo-browser.mjs';
import { chromeSpawnSync, chromeExecFileSync, rmTree } from './lib/chrome-clean.mjs';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok - ' + m); } else { fail++; console.log('FAIL ' + m); } };
const cr = (a, b) => +contrast(parseColor(a), parseColor(b)).toFixed(2);
const chrome = (html, W = 700, H = 1400) => {
  const dir = fs.mkdtempSync(os.tmpdir() + '/v230-'); const f = dir + '/p.html'; fs.writeFileSync(f, html);
  const r = chromeSpawnSync(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--window-size=' + W + ',' + H, '--virtual-time-budget=4000', '--dump-dom', 'file://' + f], { encoding: 'utf8', timeout: 90000, maxBuffer: 1 << 26 });
  rmTree(dir); // temp page dir removed after Chrome ran
  const m = String(r.stdout || '').match(/@@([\s\S]*?)@@/); if (!m) throw new Error('no result ' + String(r.stderr || '').slice(0, 300));
  return JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
};
// HexClad's real stored prospect (D1 jq7g3dbyhc3x, Dec 13 2026, campaigns only)
const HX = JSON.parse(fs.readFileSync('scripts/fixtures/hexclad-prospect.json', 'utf8'));
for (const k of Object.keys(HX)) if (typeof HX[k] === 'string' && /^[\[{]/.test(HX[k])) { try { HX[k] = JSON.parse(HX[k]); } catch (e) { } }
const rootOf = (html) => { const m = /:root\{--bg:([^;]+);--surface:([^;]+);--text:([^;]+);--primary:([^;]+);--on-primary:([^;]+);[\s\S]*?--muted:([^;]+);--primary-ink:([^;]+);/.exec(html); return m && { bg: m[1], surface: m[2], text: m[3], primary: m[4], on_primary: m[5], muted: m[6], primary_ink: m[7] }; };

// ---- 1. dark-brand contrast ----
const hc = HX.theme.colors;
ok(isDarkTheme(hc) && hc.background === '#0e0e0e' && hc.surface === '#11322c', 'HexClad stored theme is a dark brand (#0e0e0e page, #11322c surface, white text)');
const L = liftDarkTheme(hc, HX.theme.brand_palette);
const hxHtml = renderPage(HX, { preview: true });
const R = rootOf(hxHtml);
console.log('  before: page ' + hc.background + ' / surface ' + hc.surface + ' (surface vs page ' + cr(hc.background, hc.surface) + ':1)');
console.log('  after : ' + JSON.stringify(R) + ' band ' + JSON.stringify(L.band));
ok(R && R.bg === L.page.background && R.bg === '#fff9f0', 'content sections sit on HexClad\'s own light paper (#FFF9F0), not a wall of black');
ok(cr(R.text, R.bg) >= 7 && cr(R.text, R.surface) >= 7, 'headings/body ink >= 7:1 on page and surface (' + cr(R.text, R.bg) + ' / ' + cr(R.text, R.surface) + ')');
ok(cr(R.muted, R.bg) >= 4.5 && cr(R.muted, R.surface) >= 4.5, 'muted text >= 4.5:1 on page and surface (' + cr(R.muted, R.bg) + ' / ' + cr(R.muted, R.surface) + ')');
ok(cr(R.primary_ink, R.bg) >= 4.5, 'primary-as-text reads >= 4.5:1');
ok(cr(R.bg, R.surface) >= 1.08, 'surface sections are distinguishable from the page (' + cr(R.bg, R.surface) + ':1)');
ok(cr(R.on_primary, R.primary) >= 4.5, 'buttons / result card: ink on primary >= 4.5:1 (' + cr(R.on_primary, R.primary) + ')');
const b = L.band;
ok(cr(b.text, b.background) >= 7 && cr(b.text, b.surface) >= 7, 'brand band (strip + hero) text >= 7:1 on band ground and card (' + cr(b.text, b.background) + ' / ' + cr(b.text, b.surface) + ')');
ok(cr(b.muted, b.background) >= 4.5 && cr(b.muted, b.surface) >= 4.5, 'brand band muted text >= 4.5:1 (' + cr(b.muted, b.background) + ' / ' + cr(b.muted, b.surface) + ')');
ok(cr(b.background, b.surface) >= 1.2, 'hero package card lifted from the band ground (' + cr(b.background, b.surface) + ':1)');
ok(cr(b.on_primary, b.primary) >= 4.5 && cr(b.on_accent, b.accent) >= 4.5, 'band buttons carry readable ink');
ok(/<header class="strip dkband">/.test(hxHtml) && /<section class="hero dkband" id="top">/.test(hxHtml) && /\.dkband\{--bg:#0e0e0e;/.test(hxHtml), 'strip + hero keep the brand\'s dark ground as a contrast-checked band');
ok(/--pop:#e8c45a;/.test(hxHtml), 'highlights keep HexClad\'s gold pop colour');
// a pure black-dominant theme with no brand palette still lifts
const blk = liftDarkTheme({ background: '#000000', surface: '#050505', text: '#f2f2f2', primary: '#ffffff', accent: '#222222' }, {});
ok(blk && cr(blk.page.text, blk.page.background) >= 7 && cr(blk.page.background, blk.page.surface) >= 1.08 && cr(blk.band.background, blk.band.surface) >= 1.2, 'black-dominant theme without palette: readable light content + lifted band card');
// light brands untouched
const NG = { colors: { background: '#c1eaf8', surface: '#ffffff', text: '#000000', primary: '#ff5787', on_primary: '#111111', accent: '#000000', on_accent: '#ffffff', button_radius: '30px' }, brand_palette: { paper: '#FFFFFF' }, products: [] };
const RH = { colors: { background: '#f4f1ec', surface: '#ffffff', text: '#1a1a1a', primary: '#1a1a1a', on_primary: '#ffffff', accent: '#e9b8c4', on_accent: '#111111', button_radius: '0px' }, brand_palette: {}, products: [] };
for (const [n, t] of [['Nguyen', NG], ['Rhode', RH]]) {
  const h = renderPage({ id: 'x', slug: 's', first_name: 'A', brand_name: n, theme: t, gen_opts: '{"package_type":"full"}', campaigns: [] }, { preview: true });
  ok(liftDarkTheme(t.colors, t.brand_palette) === null && !/dkband/.test(h) && rootOf(h).bg === t.colors.background && rootOf(h).surface === t.colors.surface && rootOf(h).text === t.colors.text, n + ' (light brand) keeps its exact colours, no band');
}

// ---- 2. no arrows in button labels ----
ok(noArrows('SHOP ALL TOP PICKS →') === 'SHOP ALL TOP PICKS' && noArrows('12PC COOKWARE SET &rarr;') === '12PC COOKWARE SET', 'HexClad footer labels lose their arrows');
ok(['Shop now ->', 'Shop now =>', 'Shop now ›', 'Shop now »', 'Shop now ➜', 'Shop now ➔', 'Shop now ↗', '← Shop now', 'Shop now &raquo;', 'Shop now &#8594;', 'Shop now -&gt;'].every((s) => noArrows(s) === 'Shop now'), 'every arrow form stripped (→ ← ↗ › » ➜ ➔ -> => entities)');
ok(noArrows('Fall-Off-The-Bone Ribs') === 'Fall-Off-The-Bone Ribs' && noArrows('2-in-1 Pan') === '2-in-1 Pan', 'hyphens are not arrows');
const doc = '<p>Step 1 → Step 2</p><a class="btn" href="#">SHOP ALL TOP PICKS →</a><a href="#"><span>12PC COOKWARE SET &rarr;</span></a><button>Next ›</button><script>const f=(a)=>a;<\/script>';
const cleaned = stripButtonArrows(doc);
ok(/>SHOP ALL TOP PICKS<\/a>/.test(cleaned) && /<span>12PC COOKWARE SET<\/span>/.test(cleaned) && /<button>Next<\/button>/.test(cleaned) && /<p>Step 1 → Step 2<\/p>/.test(cleaned) && /const f=\(a\)=>a;/.test(cleaned), 'render-time sanitizer: arrows gone from <a>/<button> text only (body copy and scripts untouched)');
const k = { pop: '#111111', popInk: '#ffffff', paper: '#ffffff', ink: '#111111', outline: null, radius: 8, bodyStack: 'Arial', site: 'https://x.com' };
ok(!hasArrow(button({ k }, 'Shop the set →', '#').replace(/<[^>]+>/g, '')), 'button() strips an LLM arrow at the source');
const zsrc = fs.readFileSync('src/design/library/sections-z.js', 'utf8');
ok(!/&rarr;<\/a>/.test(zsrc) && /txt\(noArrows\(n\.label\)\)/.test(zsrc), 'O-CATTILES (the footer category buttons) no longer appends &rarr;');
ok(!/i-arrow"\/><\/svg><\/a>/.test(hxHtml) && /data-track="cta_book">Book a call<\/a>/.test(hxHtml), 'gift page "Book a call" has no arrow icon');
ok(stripArrowIcons('<a class="btn" href="#claim" data-track="cta_book">Book a call <svg><use href="#i-arrow"/></svg></a>') === '<a class="btn" href="#claim" data-track="cta_book">Book a call</a>', 'stored gift pages lose the arrow icon at serve time');
const asm = fs.readFileSync('src/design/library/assemble.js', 'utf8'), cc = fs.readFileSync('src/design/library/campaign-copy.js', 'utf8');
ok(/return (visualClean\()?stripButtonArrows\(repairHtmlSpacing/.test(asm) && /NEVER an arrow/.test(cc), 'assembled emails pass the sanitizer; campaign copy prompt forbids arrows');

// ---- 3. R-PILLS ----
const ctx = { k: { ...k, cardBg: '#ffffff', sand: '#eeeeee', tileBg: '#eeeeee' }, cat: {}, t: {} };
let pills = '';
try { pills = reviewsPills(ctx, { item: { image: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', fit: 'contain', href: '#' }, points: ['Fluffy Every Time', 'Crispy Bottom Layer', 'Stews And Soups', 'Fluffy every time'], cta: 'Shop the pot' }); } catch (e) { console.log('  reviewsPills threw ' + e.message); }
ok(pills && !/margin:-\d/.test(pills) && (pills.match(/class="z-pill"/g) || []).length === 3 && /class="z-pills" style="text-align:center;/.test(pills), 'R-PILLS: centred row, no negative margins / stagger, duplicate pill dropped');
if (CHROME && pills) {
  const probe = (body) => '<!doctype html><html><head><style>body{margin:0;font:14px Arial}.small{font-size:14px}</style></head><body><table width="600" align="center"><tbody>' + body + '</tbody></table><script>' + COLLIDE_SRC + ';var r=window.__collide({fix:false});var f=window.__collide({fix:true});document.body.insertAdjacentHTML("beforeend","<pre>"+"@"+"@"+JSON.stringify({found:r.found,remaining:f.remaining})+"@"+"@"+"</pre>")<\/script></body></html>';
  const nu = chrome(probe(pills.replace(/<tr>/, '<tr>')));
  ok(!nu.found.some((x) => /pill overlaps/.test(x)), 'new R-PILLS: no pill-on-pill or pill-on-image overlap (' + JSON.stringify(nu.found.filter((x) => /pill/.test(x))) + ')');
  const old = '<tr><td data-sec="reviews" align="center" style="padding:30px"><div class="z-photo" style="width:420px;height:380px;background-color:#111;background-image:url(data:image/gif;base64,R0lGODlhAQABAAAAACw=);margin:0 auto;"></div><div class="z-pills" style="text-align:center;">' + ['Flawless Rice', 'Crispy-Bottom Rice', 'Beyond Rice'].map((p, i) => '<div><div class="z-pill" style="display:inline-block;background:#fff;border:1.5px solid #111;border-radius:999px;padding:12px 22px;margin:' + (i ? -16 : -40) + 'px ' + (i % 2 ? 0 : 60) + 'px 10px ' + (i % 2 ? 60 : 0) + 'px;position:relative;"><span class="small">' + p + '</span></div></div>').join('') + '</div></td></tr>';
  const ol = chrome(probe(old));
  ok(ol.found.some((x) => /pill overlaps an image/.test(x)) && ol.found.some((x) => /pill overlaps pill/.test(x)), 'QA now flags the old HexClad stagger (pill over pill + pill over the product box): ' + ol.found.filter((x) => /pill/.test(x)).length + ' issues');
  ok(!ol.remaining.some((x) => /pill/.test(x)), 'QA fix un-stacks the pills into a clean row (remaining: ' + JSON.stringify(ol.remaining) + ')');
} else ok(true, 'chrome not available: browser pill checks skipped');

// ---- 4. ROI calculator ----
const sec = (h) => (/<section id="numbers"[\s\S]*?<\/section>/.exec(h) || [''])[0];
const base = { id: 'x', slug: 's', first_name: 'Danny', brand_name: 'HexClad', theme: HX.theme, campaigns: [] };
const secs = ['full', 'popup_welcome', 'campaigns_only'].map((pt) => sec(renderPage({ ...base, gen_opts: JSON.stringify({ package_type: pt }) }, { preview: true })));
ok(secs[0] && secs.every((s) => s === secs[0]), 'ROI calculator identical for full / pop-up + welcome / campaigns only');
ok(/Here's What the Next 30 Days Could Look Like <span class="nw">for&nbsp;<strong class="bn">HexClad<\/strong><\/span>/.test(secs[0].replace(/&#39;/g, "'")), 'header: "Here\'s What the Next 30 Days Could Look Like for HexClad" ("for" glued to the brand, no orphan)');
ok(secs[0].includes(ROI_RESULT_LABEL) && ROI_RESULT_LABEL === 'Extra revenue we could drive in the next 30 days', 'result label: "Extra revenue we could drive in the next 30 days"');
ok(!/system/i.test(secs[0]) && !/system/i.test(sec(hxHtml)), 'no "system" anywhere in the ROI section');
ok(['c-visits', 'c-aov', 'c-list', 'c-cap', 'c-conv', 'c-rpr', 'c-subs', 'c-orders', 'c-wrev', 'c-crev', 'c-total'].every((id) => secs[0].includes('id="' + id + '"')), 'every package gets the same inputs + result rows');
ok(/dozens of Klaviyo accounts we've worked on\. We'll go through everything on a call\./.test(secs[0].replace(/&#39;/g, "'")), 'subheading kept (run your own numbers / dozens of Klaviyo accounts)');
const oldStored = '<html><body><section id="numbers" data-mode="campaigns_only">\n  <div class="wrap">\n    <h2 class="measure">How much this system can make <strong class="bn">HexClad</strong></h2><div class="field"><span>$</span><input id="c-aov" type="number" value="246"></div><div class="label">Example: revenue from this system over 60 days</div></div></section><section class="about" id="about"></section></body></html>';
const patched = patchRoi(oldStored, { brand_name: 'HexClad', theme: HX.theme });
ok(!/system/i.test(sec(patched)) && patched.includes(ROI_RESULT_LABEL) && /id="c-aov"[^>]*value="246"/.test(patched) && patched.includes('class="about"') && patchRoi(patched, {}) === patched, 'stored pages: old calculator swapped at serve time (AOV kept, idempotent)');

// ---- 5. 30-day ROI (t57 v231, the owner t462u) ----
const hxAll = renderPage(HX, { preview: true });
const hxSec = sec(hxAll);
ok(!/60/.test(hxSec.replace(/value="60000"/, '')), 'HexClad ROI section has no "60" (the 60000 default visitor input aside)');
ok(/put\('c-total',money\(wrev\+crev\)\)/.test(hxAll) && !/\(wrev\+crev\)\*2/.test(hxAll), 'new pages total one month (30 days), not 2 months');
const v230stored = hxAll.replace('data-roi="v231"', 'data-roi="v230"').replace('Next 30 Days', 'Next 60 Days').replace('next 30 days', 'next 60 days').replace("put('c-total',money(wrev+crev))", "put('c-total',money((wrev+crev)*2))");
const served = patchRoi(v230stored, HX);
ok(/data-roi="v231"/.test(served) && served.includes('Next 30 Days') && served.includes('in the next 30 days') && !/put\('c-total',money\(\(wrev\+crev\)\*2\)\)/.test(served) && patchRoi(served, HX) === served, 'stored v230 pages: 60-day header/label replaced and the x2 total becomes x1 at serve time (idempotent)');
if (CHROME) {
  const run = (html) => chrome('<!doctype html>' + html.replace(/<\/body>/, '<script>window.addEventListener("load",function(){setTimeout(function(){document.body.insertAdjacentHTML("beforeend","<pre>"+"@"+"@"+JSON.stringify({t:document.getElementById("c-total").textContent,w:document.getElementById("c-wrev").textContent,c:document.getElementById("c-crev").textContent,a:document.getElementById("c-aov").value})+"@"+"@"+"</pre>")},300)})<\/script></body>'), 1280, 900);
  const a = run(v230stored), b = run(served);
  console.log('  stored 60-day: ' + JSON.stringify(a) + '  served 30-day: ' + JSON.stringify(b));
  const n = (x) => +String(x).replace(/[^0-9.]/g, '');
  ok(n(a.t) > 0 && Math.abs(n(b.t) * 2 - n(a.t)) <= 2 && n(b.w) === n(a.w) && n(b.c) === n(a.c), 'HexClad stored inputs: 30-day total is half the 60-day total (' + a.t + ' -> ' + b.t + '), monthly rows unchanged');
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
