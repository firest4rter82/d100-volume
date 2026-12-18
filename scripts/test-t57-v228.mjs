// t57 v228 (the owner t457u): pop-up corner products identical on all 4 steps (Step 1 geometry locks Steps 2-4) + equal one-line quiz
// buttons, bigger comparison-chart logo badge, desktop "See more" Welcome previews (and serve-time patch for stored pages), one-line
// bigger trust bar, footers without founder signature / second brand name, calmer hero headlines (2 balanced lines at 600px), and a
// centred campaign viewer.
import fs from 'node:fs';
import os from 'node:os';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { popupHtml } from '../src/templates/popup/index.js';
import { cornerLock, mergeLocks, libraryPopupHtml } from '../src/design/library/popup.js';
import { compareTable } from '../src/design/library/sections-x.js';
import { ticker, trustFit, SCRIPT_STACK } from '../src/design/library/sections.js';
import { topStars, footerScript, footerWatermark } from '../src/design/library/sections-z.js';
import { patchV228, V228_CSS, V228_JS } from '../src/viewer-patch.js';
import { LIB_PAGE_SRC } from '../src/design/library/page.js';
import { CHROME } from './lib/logo-browser.mjs';
import { chromeSpawnSync, chromeExecFileSync, rmTree } from './lib/chrome-clean.mjs';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok - ' + m); } else { fail++; console.log('FAIL ' + m); } };
const chrome = (html, W, H, budget = 25000) => {
  const dir = fs.mkdtempSync(os.tmpdir() + '/v228-'); const f = dir + '/p.html'; fs.writeFileSync(f, html);
  const r = chromeSpawnSync(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--window-size=' + W + ',' + H, '--virtual-time-budget=' + budget, '--dump-dom', 'file://' + f], { encoding: 'utf8', timeout: 120000, maxBuffer: 1 << 28 });
  rmTree(dir); // temp page dir removed after Chrome ran
  const m = String(r.stdout || '').match(/@@([\s\S]*?)@@/); if (!m) throw new Error('no result ' + String(r.stderr || '').slice(0, 300));
  return JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
};
// ---- tiny PNG encoder: white studio ground with one coloured product block ----
function png(w, h, box, rgb) {
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const i = y * (w * 3 + 1) + 1 + x * 3; const inb = x >= box[0] && x < box[2] && y >= box[1] && y < box[3]; raw[i] = inb ? rgb[0] : 255; raw[i + 1] = inb ? rgb[1] : 255; raw[i + 2] = inb ? rgb[2] : 255; } }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return 'data:image/png;base64,' + Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]).toString('base64');
}

// ---- 1. pop-up corners ----
const popSrc = fs.readFileSync('src/templates/popup/index.js', 'utf8');
ok(/\.answers\{width:100%;max-width:\$\{u\(312\)\};margin:0 auto;/.test(popSrc), 'quiz answers are centred with side margin (max 312u of the 450u card)');
ok(/data\.lockSlots/.test(popSrc) && /while \(!locked && guard\+\+ < 24\)/.test(popSrc) && /lockSlots: Array\.isArray\(t\._popup_lock\)/.test(popSrc), 'a locked step places the corners at the given scale/nudge and never re-fits them');
const rp = fs.readFileSync('src/design/library/render-popups.js', 'utf8');
ok(/let lock = cornerLock\(first\.qa\)/.test(rp) && /rest\.push\(await load\(html\(i \+ 1, lock\)\)\)/.test(rp) && /mergeLocks\(lock, \.\.\.fits\)/.test(rp) && /first = await load\(html\(1, lock\)\)/.test(rp), 'render: Steps 2-4 locked to Step 1, merged + all 4 re-rendered if a locked step would touch copy');
const L1 = cornerLock({ slots: [{ corner: 'tl', scale: 1, nudge: 0 }, { corner: 'br', scale: 0.8, nudge: 1 }, { corner: 'x', hidden: true }] });
ok(L1.length === 2 && L1[1].scale === 0.8 && L1[1].nudge === 1, 'cornerLock keeps the visible corners\' scale + nudge');
const M = mergeLocks(L1, [{ corner: 'br', scale: 0.7, nudge: 0 }, { corner: 'tl', scale: 1, nudge: 2 }]);
ok(M.find((x) => x.corner === 'br').scale === 0.7 && M.find((x) => x.corner === 'br').nudge === 1 && M.find((x) => x.corner === 'tl').nudge === 2, 'mergeLocks takes the smallest scale and largest nudge per corner');
if (CHROME) {
  // Rhode-like: slim pink lip tint + a wider jar, long quiz answers
  const tube = png(300, 900, [110, 120, 190, 800], [214, 120, 150]);
  const jar = png(600, 600, [140, 180, 460, 470], [120, 100, 90]);
  const t = { name: 'rhode', display_name: 'rhode', colors: { primary: '#2B2B2B', background: '#F4EFEA', text: '#1A1A1A' }, fonts: {},
    products: [{ title: 'Peptide Lip Tint', handle: 'lip-tint', image: tube }, { title: 'Glazing Milk', handle: 'glazing-milk', image: jar }],
    _copy: { popup: [{ question: 'What are you shopping for today?', answers: ['I want a glow foundation', 'Something for my lips', 'Just browsing for now'] }] } };
  const offer = { amount: '15% off', code: 'GLOW15' };
  const P = { brand_name: 'rhode', theme: t, copy: { popup: t._copy.popup } };
  const shot = (step, lock) => chrome(libraryPopupHtml(P, { cornerPool: [jar] }, (u) => u, step, offer, 0, 0, 0, lock || null).replace('</body>', '<pre id="out"></pre><script>window.__popupReady.then(function(){var q=window.__popupQa||{};document.getElementById("out").textContent="@@"+JSON.stringify({fixes:q.fixes,first:q.first,slots:q.slots,locked:q.locked,violations:(q.violations||[]).length,af:q.answer_fit})+"@@"});<\/script></body>'), 450, 720);
  const s1 = shot(1);
  const lock = cornerLock(s1);
  const unlocked = [2, 3, 4].map((n) => shot(n));
  const locked = [2, 3, 4].map((n) => shot(n, lock));
  const r = (q, c) => ((q.slots || []).find((x) => x.corner === c) || {}).rect;
  console.log('# step1 ' + JSON.stringify(s1.slots.map((x) => [x.corner, x.rect, x.scale])) + ' fixes ' + JSON.stringify(s1.fixes));
  console.log('# unlocked 2-4 TL ' + JSON.stringify(unlocked.map((q) => r(q, 'tl'))) + ' locked 2-4 TL ' + JSON.stringify(locked.map((q) => r(q, 'tl'))));
  ok(s1.slots.length === 2 && s1.slots.map((x) => x.corner).join() === 'tl,br' && s1.slots.every((x) => !x.hidden) && new Set(s1.slots.map((x) => x.id)).size === 1, 'v264: Step 1 shows the ONE shared render top-left AND bottom-right');
  const same = (a, b) => a && b && ['x', 'y', 'w', 'h'].every((k) => Math.abs(a[k] - b[k]) <= 1);
  ok(locked.every((q) => q.locked && same(r(q, 'tl'), r(s1, 'tl')) && same(r(q, 'br'), r(s1, 'br')) && (q.slots || []).filter((x) => !x.hidden).length === 2), 'Steps 2-4: the same render in both corners at exactly Step 1\'s size and position (within 1px)');
  ok(locked.every((q) => q.violations === 0) && s1.violations === 0, 'locked corners stay clear of every step\'s copy, fields and buttons');
  ok(r(s1, 'tl').h >= 0.12 * 720, 'Step 1 corner product is a real size (' + r(s1, 'tl').h + 'px tall of 720)');
  const af = s1.af;
  ok(af && !af.over && new Set(af.widths).size === 1 && new Set(af.heights).size === 1, 'quiz answers: same width and height, every answer fits on one line (' + JSON.stringify(af) + ')');
} else console.log('# chrome not installed: pop-up browser checks skipped');

// ---- 2. comparison chart badge ----
const k = { ink: '#111111', paper: '#F3F0EA', sand: '#E9E5DD', brand: 'rhode', logo: 'https://x.test/rhode.svg', ob: {}, radius: 12 };
const ctx = { k, A: (c, u) => u, t: { url: 'https://rhode.test', socials: {} }, cat: {} };
const vs = compareTable(ctx, { heading: 'Rhode vs the rest', them_label: 'The rest', rows: [{ label: 'A', them: 'x', us: 'y' }, { label: 'B', them: 'x', us: 'y' }] });
ok(/data-vs-badge="1" style="width:176px;height:70px;/.test(vs) && /max-width:140px;max-height:44px;/.test(vs) && !/max-width:58px;max-height:30px/.test(vs), 'comparison badge is a 176x70 pill and the logo fills up to 140x44 (was a 86px circle, logo 58x30)');
const vs2 = compareTable({ ...ctx, k: { ...k, logo: '' } }, { rows: [{ them: 'x', us: 'y' }, { them: 'x', us: 'y' }] });
ok(/data-logo-word="1"[^>]*font-size:30px/.test(vs2), 'no logo: the brand wordmark is set big in the same pill');

// ---- 4. trust bar ----
const tk = ticker(ctx, { facts: ['Free shipping', '30-day returns', '4.6★ from 105.2k reviews'], under_hero: true });
const fsz = Number((tk.match(/font-size:(\d+)px/) || [])[1]);
ok(/white-space:nowrap/.test(tk) && !/<br>/.test(tk) && />4\.6★ from 105\.2k reviews</.test(tk), 'trust bar: every fact on one line (no <br>, nowrap)');
ok(fsz >= 13, 'trust bar text is bigger than before (' + fsz + 'px with 3 facts, was 13px split on 2 lines)');
const one = trustFit(['4.6★ from 105.2k reviews', 'Free shipping'], true);
ok(one.fs >= 16 && one.facts.length === 2, 'two facts: ' + one.fs + 'px');
const long = trustFit(['Dermatologist tested', 'Free shipping over $50', '4.6★ from 105.2k reviews'], true);
const chars = long.facts.join('').length;
ok(long.fs >= 12 && chars * long.fs * 0.71 + long.facts.length * 20 <= 600 && long.facts.some((f) => /★/.test(f)), 'long facts: row fits 600px on one line, rating kept (' + JSON.stringify(long) + ')');
const ts = topStars(ctx, { stats: { rating: 4.6, count: 105200 } });
ok(/font-size:17px;font-weight:700;letter-spacing:\.06em;white-space:nowrap/.test(ts), 'stars bar line is 17px bold on one line (was 13px)');

// ---- 5. footers ----
const fsig = footerScript(ctx, { sign_name: 'Hailey Bieber' });
ok(fsig && !/Hailey Bieber/.test(fsig) && fsig.indexOf(SCRIPT_STACK) < 0 && /class="flogo"/.test(fsig) && /class="icons"/.test(fsig) && /All rights reserved/.test(fsig), 'F-SCRIPT footer: logo, buttons, socials, legal only (no signature, no second brand label)');
ok(!/>rhode<\/div>/i.test(fsig), 'no secondary brand caps label under the logo');
const fw = footerWatermark(ctx);
ok(!/z-water/.test(fw), 'v260 FOOTER-WORDMARK: the watermark footer has no giant brand name at all (no double brand)');
ok(/\{ id: 'F-SCRIPT', ok: \(\) => false \}/.test(fs.readFileSync('src/design/library/variety.js', 'utf8')), 'variety never picks the founder-signature footer');

// ---- 3. desktop See more ----
const css = fs.readFileSync('templates/page.css', 'utf8'), js = fs.readFileSync('templates/page.js.txt', 'utf8'), njk = fs.readFileSync('templates/page.njk', 'utf8');
ok(/aria-expanded="false" style="background:var\(--bg\)">See more<\/button>/.test(njk), 'Welcome cards: "See more" button');
ok(/\.email \.design\.capped\{max-height:720px\}/.test(css) && !/\.design\.capped::after,\.design \.open\{display:none\}/.test(css) && !/min-height:150vh/.test(css) && /\.email \.stage\{position:relative;top:auto;height:auto/.test(css), 'desktop: capped 720px preview with fade + See more (no 150vh scroll-scrub frame)');
ok(/\.design\.expanded \.open\{position:relative;[^}]*display:block/.test(css) && /b\.textContent=on\?'See less':'See more'/.test(js) && !/function scrub/.test(js), 'expanded: the button stays and toggles See more / See less; scroll scrub removed');
const stored = '<html><head></head><body><article class="email"><div class="stage"><div class="design capped"><img src="x.png"><button class="btn ghost open" type="button">See the full email</button></div></div></article><div class="viewer-wrap" id="viewer" hidden><div class="viewer-panel"><header></header><div class="v-body" id="v-body"></div></div></div></body></html>';
const pt = patchV228(stored);
ok(pt.indexOf('v228-fix') > 0 && pt.indexOf('v228-fix') < pt.indexOf('</body>') && patchV228(pt) === pt && patchV228('<html><body><p>x</p></body></html>') === '<html><body><p>x</p></body></html>', 'stored pages get the v228 patch once, before </body>; unrelated pages untouched');
ok(/@media \(min-width:900px\)/.test(V228_CSS) && /\.email \.design\.capped\{max-height:720px!important\}/.test(V228_CSS) && /\.email \.design img\{transform:none!important\}/.test(V228_CSS) && /See less/.test(V228_JS) && !/<\/script/i.test(V228_JS), 'serve-time patch: desktop capped preview, scrub transform off, See more / See less toggle');
ok(/patchV228\(patchV227\(patchV226\(patchV225\(bustHeadshot/.test(fs.readFileSync('src/index.js', 'utf8')), 'gift() serves stored pages through patchV228(...)');

// ---- 6. viewer centring + calmer headlines ----
ok(/\.viewer-panel \.v-body\{box-sizing:border-box;padding:12px;scrollbar-gutter:stable both-edges;text-align:center\}/.test(css) && /\.viewer-panel \.v-body>img\{display:block;margin:0 auto;width:100%;max-width:100%;height:auto/.test(css) && V228_CSS.includes('scrollbar-gutter:stable both-edges'), 'viewer: design centred, symmetric padding, stable gutter both edges (template + stored pages)');
const asm = fs.readFileSync('src/design/library/assemble.js', 'utf8');
ok(/\.h1\{font-size:52px;line-height:1\.02;/.test(asm) && /var HEAD_CAP = 54;/.test(LIB_PAGE_SRC), 'hero headline default 52px (was 62px), no hero headline above 54px');
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
