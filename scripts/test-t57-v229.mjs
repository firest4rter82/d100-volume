// t57 v229 (the owner t458u, Nguyen Coffee Supply test run): vibrant on-brand highlight + "Reminds them of" pill colour, razor-sharp
// email logos (no 70px canvas copies of SVG logos, hi-res CDN logo URLs), regular-weight body copy (no heavy display face on body
// text) and centred, untruncated trust / transition bars.
import fs from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { popAccent, isVibrant } from '../src/pop-accent.js';
import { renderPage } from '../src/render.js';
import { hiResLogoUrl } from '../src/image-url.js';
import { LOGO_FIT_SRC } from '../src/design/library/logo-fit.js';
import { safeBodyFonts, heavyBodyReason } from '../src/palette.js';
import { w1Tokens } from '../src/templates/welcome/w1.js';
import { ticker, conciseTrust } from '../src/design/library/sections.js';
import { trustMarquee } from '../src/design/library/sections-y.js';
import { LIB_PAGE_SRC } from '../src/design/library/page.js';
import { contrast, parseColor } from '../src/util.js';
import { CHROME } from './lib/logo-browser.mjs';
import { chromeSpawnSync, chromeExecFileSync, rmTree } from './lib/chrome-clean.mjs';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok - ' + m); } else { fail++; console.log('FAIL ' + m); } };
const chrome = (html, W, H, budget = 20000) => {
  const dir = fs.mkdtempSync(os.tmpdir() + '/v229-'); const f = dir + '/p.html'; fs.writeFileSync(f, html);
  const r = chromeSpawnSync(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2', '--window-size=' + W + ',' + H, '--virtual-time-budget=' + budget, '--dump-dom', 'file://' + f], { encoding: 'utf8', timeout: 120000, maxBuffer: 1 << 28 });
  rmTree(dir); // temp page dir removed after Chrome ran
  const m = String(r.stdout || '').match(/@@([\s\S]*?)@@/); if (!m) throw new Error('no result ' + String(r.stderr || '').slice(0, 300));
  return JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
};
// Nguyen Coffee Supply's real stored theme (D1 hw95ysy2tdhc, Dec 13 2026)
const NG_FACE = { weight: '100 900', style: 'normal', url: 'https://nguyencoffeesupply.com/cdn/shop/t/228/assets/agrandir-tight-lp.woff2?v=1', format: 'woff2', urls: [{ url: 'https://nguyencoffeesupply.com/cdn/shop/t/228/assets/agrandir-tight-lp.woff2?v=1', format: 'woff2' }] };
const NG = {
  name: 'Nguyen Coffee Supply', url: 'https://nguyencoffeesupply.com',
  colors: { background: '#c1eaf8', surface: '#ffffff', text: '#000000', primary: '#ff5787', on_primary: '#111111', accent: '#000000', accent_on_button: true, on_accent: '#ffffff', button_radius: '30px' },
  brand_palette: { paper: '#FFFFFF', tint: '#FFE4EC', tint2: '#FFCDDB', primary: '#FF5787', cta: '#0032A0', deep: '#682437', text: '#111111' },
  fonts: { heading: { source_family: 'BebasNeue', family: 'BebasNeue', google: false, match: 'file', category: 'sans', faces: [NG_FACE] }, body: { source_family: 'BebasNeue', family: 'BebasNeue', google: false, match: 'file', category: 'sans', faces: [NG_FACE] }, heading_weight: '700', heading_transform: 'uppercase' },
  products: [], logo: 'https://nguyencoffeesupply.com/cdn/shop/files/Group.svg?v=1', logo_meta: { v: 1, kind: 'svg' },
};

// ---- 1. highlight + reminder pill colour ----
const pa = popAccent(NG.colors, NG.brand_palette);
ok(pa.pop === '#ff5787' && pa.source === 'colors.primary', 'Nguyen: black accent skipped, vibrant pink primary picked (' + JSON.stringify(pa) + ')');
ok(pa.onPop === '#111111' && contrast(parseColor(pa.onPop), parseColor(pa.pop)) >= 4.5, 'ink on the pink pop colour reads >= 4.5:1 (' + pa.ratio + ':1)');
ok(!isVibrant('#000000') && !isVibrant('#6b6b6b') && !isVibrant('#f4f1ec') && isVibrant('#ff5787') && isVibrant('#0032a0'), 'black / grey / off-white are never "vibrant"; pink and cobalt are');
const pv = popAccent({ accent: '#0032a0', primary: '#111111' }, {});
ok(pv.pop === '#0032a0' && pv.onPop === '#ffffff', 'dark vibrant accent gets white ink (' + JSON.stringify(pv) + ')');
ok(isVibrant(popAccent({ accent: '#000000', primary: '#222222' }, { primary: '#333333' }).pop), 'fully monochrome brand: no vibrant brand colour, so v247 gives a vivid fallback (never null / the soft mix)');
const html = renderPage({ id: 'x', slug: 'nguyen', first_name: 'Sahra', brand_name: 'Nguyen Coffee Supply', discount_code: 'WELCOME-8T48DLPT', discount_value: 15, discount_type: 'percent', theme: NG, gen_opts: '{"package_type":"full"}' }, { preview: true });
ok(/--pop:#ff5787;--pill:#ff5787;--on-pop:#111111;--on-pop-hero:#111111;/.test(html), 'Nguyen gift page :root carries the pink pop + readable ink');
ok(/mark\.hl\{background:linear-gradient\(transparent 20%,var\(--pop\) 20%,var\(--pop\) 84%,transparent 84%\);color:var\(--on-pop,var\(--ink\)\)/.test(html) && !/mark\.hl\{background:linear-gradient\(transparent 20%,color-mix\(in srgb,var\(--accent\) 55%/.test(html), 'hero / headline highlight uses the pop colour (no 55% mix of the black accent)');
ok(/\.email \.remind\{[^}]*background:var\(--pill\);color:var\(--on-pop,var\(--ink\)\)/.test(html), '"Reminds them of ..." pill uses the pop colour with readable ink');
ok(/\.hero h1 mark\.hl\{font-weight:inherit;color:var\(--on-pop-hero,inherit\)\}/.test(html), 'hero headline highlight text takes the pop ink');
const mono = renderPage({ id: 'y', slug: 'mono', first_name: 'A', brand_name: 'Mono', theme: { ...NG, colors: { ...NG.colors, primary: '#111111' }, brand_palette: {} } }, { preview: true });
ok(/--pop:#[0-9a-f]{6};--pill:#[0-9a-f]{6};/.test(mono) && !/--pop:color-mix/.test(mono), 'monochrome brand: v247 gives a vivid fallback colour instead of the muddy soft highlight');

// ---- 2. sharp logos ----
ok(hiResLogoUrl('https://brand.com/cdn/shop/files/logo.png?v=12&width=120') === 'https://brand.com/cdn/shop/files/logo.png?v=12&width=1000', 'Shopify logo ?width=120 -> width=1000');
ok(hiResLogoUrl('https://cdn.shopify.com/s/files/1/0001/files/logo_150x.png?v=3').includes('logo.png') && hiResLogoUrl('https://cdn.shopify.com/s/files/1/0001/files/logo_150x.png?v=3').includes('width=1000'), 'Shopify _150x size suffix stripped, width=1000');
ok(hiResLogoUrl('https://nguyencoffeesupply.com/cdn/shop/files/Group.svg?v=1') === 'https://nguyencoffeesupply.com/cdn/shop/files/Group.svg?v=1' && hiResLogoUrl('/a/img_abc123') === '/a/img_abc123', 'SVG and stored assets untouched');
ok(hiResLogoUrl('https://example.com/logo.png') === 'https://example.com/logo.png', 'plain non-CDN logo untouched');
ok(/var rasterW = function \(im\)/.test(LOGO_FIT_SRC) && !/Math\.min\(lim\.naturalWidth, 600\)/.test(LOGO_FIT_SRC) && !/Math\.min\(cur\.naturalWidth, 600\)/.test(LOGO_FIT_SRC), 'logo canvases sized from the display width x DPR x 1.5, never min(natural, 600)');
const scr = fs.readFileSync('src/scrape.js', 'utf8'), lc = fs.readFileSync('src/logo-clean.js', 'utf8');
ok(/hiResLogoUrl\(c\.src\)/.test(scr) && /hiResLogoUrl\(s\)/.test(scr) && /hiResLogoUrl\(logo\)/.test(lc), 'scrape + logo clean fetch the hi-res logo first (original as fallback)');

// ---- 3. regular-weight body copy ----
ok(/heavy display face/.test(heavyBodyReason(NG.fonts.body)), 'Nguyen body font (BebasNeue / agrandir-tight file) detected as a heavy display face');
const sf = safeBodyFonts(NG.fonts);
ok(sf.body.family === 'Inter' && sf.body.faces.length === 0 && sf.heading.family === 'BebasNeue' && sf.heading.faces.length === 1, 'body swapped to Inter, heading keeps the brand display file');
const ok1 = { heading: { family: 'Playfair Display', google: true, faces: [] }, body: { family: 'Lato', google: true, category: 'sans', faces: [{ weight: '400', url: 'https://x/lato-regular.woff2' }] } };
ok(safeBodyFonts(ok1) === ok1, 'a normal regular body font is left alone');
ok(/no regular weight/.test(heavyBodyReason({ family: 'Brand Sans', faces: [{ weight: '700', url: 'https://x/brand-sans-b.woff2' }, { weight: '800', url: 'https://x/brand-sans-xb.woff2' }] })), 'a body font with only 700/800 faces is not used for body copy');
const k = w1Tokens(NG);
ok(/^'Inter'/.test(k.bodyStack) && !/BrandBody/.test(k.bodyStack) && /BrandDisplay/.test(k.dispStack) && /family=Inter/.test(k.href || ''), 'email tokens: body stack Inter (loaded from Google), display stays the brand file (' + k.bodyStack.slice(0, 40) + ')');
const asm = fs.readFileSync('src/design/library/assemble.js', 'utf8');
ok(/\.body,\.letter\{font-family:\$\{k\.bodyStack\};font-size:22px;line-height:1\.5;font-weight:400\}/.test(asm) && /\.small\{font-family:\$\{k\.bodyStack\};font-size:19px;line-height:1\.5;font-weight:400\}/.test(asm) && /overflow-wrap:break-word;font-family:\$\{k\.bodyStack\};font-weight:400\}/.test(asm), 'email body / letter / small copy pinned to font-weight 400');

// ---- 4. trust / transition bars ----
ok(conciseTrust('Small', 'our small-batch roasts are small-batch and single-origin') === 'Small-batch' && conciseTrust('SMALL', 'small-batch roasting') === 'SMALL-BATCH', 'a half compound ("SMALL" of "small-batch") is completed, never left cut');
ok(conciseTrust('Small cups', 'small cups small') === 'Small cups', 'ordinary words untouched');
const ctx = { k: { ink: '#111111', paper: '#FFFFFF', dominant: '#ff5787', sand: '#eee' }, t: { about_text: 'Single-origin, small-batch roasted Vietnamese coffee.' }, A: (x) => x };
const tk = ticker(ctx, { facts: ['Single-origin', 'Small-batch roasted', 'Robusta forward'], under_hero: true });
ok(/data-trust-row="1"/.test(tk) && /align="center"/.test(tk) && /margin:0 auto/.test(tk) && !/width:\d+%/.test(tk) && !/width="100%"/.test(tk), 'ticker: one centred auto-width row, no lopsided percentage columns');
const tc = ticker(ctx, { facts: ['Direct-trade with Vietnamese coffee farmers', "America's first specialty Vietnamese coffee company", 'Single-origin', 'Small-batch roasted'], under_hero: true });
ok(/Single-origin/.test(tc) && /Small-batch roasted/.test(tc) && !/America/.test(tc) && !/Direct-trade/.test(tc), 'long claims that would be cut to half a phrase give way to whole short facts');
const mq = trustMarquee(ctx, { facts: ['Single-origin', 'Small-batch roasted', 'Direct trade'] });
ok(/data-trust-row="1"/.test(mq) && (mq.match(/SINGLE-ORIGIN/g) || []).length === 1 && !/overflow:hidden/.test(mq), 'marquee strip: facts set once, centred, never clipped');
ok(/qa\.trust_fit = \[\]/.test(LIB_PAGE_SRC) && /table\[data-trust-row\]/.test(LIB_PAGE_SRC), 'in-page trust fit runs on every trust row');
if (CHROME) {
  const page = (rows, font) => '<!doctype html><meta charset="utf-8"><style>body{margin:0}.caps{font-family:' + font + ';font-weight:900;text-transform:uppercase}</style><table class="email" width="600" style="width:600px;margin:0 auto;table-layout:fixed"><tbody>' + rows + '</tbody></table>'
    + '<script type="application/json" id="lib-data">{"ink":"#111111","paper":"#FFFFFF","brandPalette":["#111111"]}<\/script><script>' + LIB_PAGE_SRC + '<\/script><pre id="o"></pre><script>window.__libReady.then(function(q){document.getElementById("o").textContent="@@"+JSON.stringify(q.trust_fit)+"@@"});<\/script>';
  const tf = chrome(page(ticker(ctx, { facts: ['Single-origin coffee', 'Small-batch roasted', '4.8★ from 12.4k reviews'], under_hero: true }), 'Impact,Arial Black,sans-serif'), 620, 800);
  console.log('# ' + JSON.stringify(tf));
  const r0 = tf[0] || {};
  ok(r0.fits === true && Math.abs(r0.centre_offset) <= 1 && r0.text.every((x) => /^(SINGLE-ORIGIN COFFEE|SMALL-BATCH ROASTED|4\.8★ FROM 12\.4K REVIEWS)$/i.test(x)), 'wide heavy font: row fits on one line, centred (offset ' + r0.centre_offset + 'px), every phrase whole');
  const tf2 = chrome(page(trustMarquee(ctx, { facts: ['Single-origin', 'Small-batch', 'Direct trade'] }), 'Arial,sans-serif'), 620, 800);
  ok(tf2[0] && tf2[0].fits && Math.abs(tf2[0].centre_offset) <= 1 && tf2[0].text.length === 3, 'strip centred with all 3 facts whole (' + JSON.stringify(tf2[0]) + ')');
  // logo: 70x30 SVG wordmark shown 60px tall, brand-tinted on a light band -> the canvas copy is >= 3x its intrinsic size
  const svg = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="70" height="30" viewBox="0 0 70 30"><path d="M2 2h10v26H2zM20 2h4l10 20V2h4v26h-4L24 8v20h-4zM44 2h22v4H48v7h14v4H48v7h18v4H44z" fill="#000"/></svg>').toString('base64');
  const lh = '<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff"><img class="logo" id="lg" src="' + svg + '" style="height:60px;width:auto"><script>' + LOGO_FIT_SRC + '<\/script><pre id="o"></pre><script>window.addEventListener("load",async function(){var lg=document.getElementById("lg");var rec=await window.__fitLogo(lg,[255,255,255],{brand:[104,36,55]});var im=new Image();im.onload=function(){document.getElementById("o").textContent="@@"+JSON.stringify({rec:rec,w:im.naturalWidth,shown:Math.round(lg.getBoundingClientRect().width),dpr:devicePixelRatio,src:lg.src.slice(0,22)})+"@@"};im.src=lg.src;});<\/script>';
  const lr = chrome(lh, 400, 300);
  console.log('# logo ' + JSON.stringify({ ...lr, rec: { decision: lr.rec.decision, raster_w: lr.rec.raster_w, tint_w: lr.rec.tint_w } }));
  ok(/brand-tinted/.test(lr.rec.decision) && lr.w >= lr.shown * 2, 'brand-tinted SVG logo copy is ' + lr.w + 'px wide for ' + lr.shown + 'px shown (>= 2x, was 70px = blurry)');
} else console.log('# chrome not installed: browser checks skipped');
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
