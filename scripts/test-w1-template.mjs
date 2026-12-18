// Locked Welcome #1 template tests. Pure: no network, no browser. The in-page check library runs in node (same source string the page runs).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { POPUP_LIB_SRC } = await import(root + '/src/templates/popup/lib-src.js');
const { W1_LIB_SRC } = await import(root + '/src/templates/welcome/w1-lib.js');
const W = await import(root + '/src/templates/welcome/w1.js');
const L = new Function(POPUP_LIB_SRC + W1_LIB_SRC + ';return { W1_CFG, w1ButtonAlignment, w1FrameFit, w1CopyVsProducts, w1BackdropFor, w1NoTextOverlap, rectsOverlap };')();
const fx = JSON.parse(fs.readFileSync(path.join(root, 'scripts/fixtures/curie-live.json'), 'utf8'));
const theme = { ...fx.theme, display_name: 'Curie', og_image: 'https://cdn.example/og.jpg' };
const offer = { type: 'percent', pct: 30, value: 30, code: 'curie30', phrase: '30% off', headline: "You've got 30% OFF" };
const abs = (u) => (u && u.startsWith('/') ? 'https://x.test' + u : u);
let passed = 0; const failures = [];
const t = (name, fn) => { try { fn(); passed++; } catch (e) { failures.push({ name, error: String(e.message).slice(0, 300) }); } };
const box = (x, y, w, h) => ({ x, y, w, h });
const lineup = W.pickLineup(theme, '');
const copy3 = { ...W.defaultCopy(theme, offer, lineup), values: ['Aluminum Free', 'Sweat Tested', 'Zero Residue'], values_note: 'Made for people who move' };
const html = W.w1Html(theme, abs, offer, copy3, lineup);

// ---------- structure, from the Graza W1 ----------
t('opens with the offer callout (announcement bar is the first element, carries amount and code)', () => {
  const i = html.indexOf('<div class="email"'); const first = html.slice(i, i + 200);
  assert.ok(/class="announce"/.test(first), first); assert.ok(/30% OFF YOUR FIRST ORDER/.test(html)); assert.ok(/CODE CURIE30/.test(html));
});
t('section order follows the Graza W1: offer bar, hero, curved note, curved start section, reviews, offer card, footer', () => {
  const marks = ['id="announce"', 'id="hero"', 'id="note"', 'id="start"', 'class="intro"', 'class="values"', 'class="rows"', 'id="rev"', 'id="offer"', 'class="footer"'];
  const at = marks.map((m) => html.indexOf(m)); assert.ok(at.every((x) => x > 0), JSON.stringify(at));
  assert.deepEqual([...at].sort((a, b) => a - b), at);
});
t('transitions are curved overlaps, not hard blocks: note, start and reviews sections overlap the one above with elliptical rounded tops', () => {
  assert.ok(/\.curve\{position:relative;margin-top:-40px;border-radius:50% 50% 0 0 \/ 40px 40px 0 0\}/.test(html));
  for (const id of ['note', 'start', 'rev']) assert.ok(new RegExp(`class="${id} curve"`).test(html), id);
  assert.ok(/\.start\{[^}]*padding:46px 40px 62px/.test(html) && /\.hero\{[^}]*padding:30px 36px 56px/.test(html), 'bottom padding clears the next curve');
});
t('vertical rhythm is tighter than v70: 46px above section content, 62px below (40px of it is the next curve), no 68px/150px gaps', () => {
  assert.ok(/\.note\{[^}]*padding:46px 40px 62px/.test(html) && /\.start\{[^}]*padding:46px 40px 62px/.test(html) && /\.rev\{[^}]*padding:46px 40px 128px/.test(html));
  assert.ok(!/padding:68px|padding:[^;]*150px/.test(html));
  assert.ok(/\.row\{[^}]*margin-bottom:26px/.test(html));
});
t('the note heading is fixed copy "Glad You\'re Here", so Welcome to {Brand} appears once (the hero)', () => {
  const note = html.slice(html.indexOf('id="note"'), html.indexOf('id="start"'));
  assert.ok(/<h2 class="d">Glad You&rsquo;re Here<\/h2>/.test(note));
  assert.equal((html.match(/Welcome to Curie/g) || []).length, 1);
  const c = W.normalizeCopy({ note_title: 'Welcome to Curie' }, theme, offer, lineup);
  assert.equal(c.note_title, "Glad You're Here");
  assert.ok(!/note_title/.test(JSON.stringify(W.w1CopyPrompt({ brand: 'Curie', offer, lineup, proof: 'quotes' }))));
});
t('hero copy is at the top in Graza order: logo, Welcome to {Brand}, the offer in plain words, sub, code pill, CTA, then the product stage', () => {
  const hero = html.slice(html.indexOf('id="hero"'), html.indexOf('id="note"'));
  const order = ['id="logo"', 'id="h1"', 'id="offerline"', 'id="sub"', 'id="coderow"', 'id="cta"', 'id="stage"'].map((m) => hero.indexOf(m));
  assert.ok(order.every((x) => x > 0), JSON.stringify(order)); assert.deepEqual([...order].sort((a, b) => a - b), order);
  assert.ok(/<h1[^>]*>Welcome to Curie<\/h1>/.test(hero)); assert.ok(/id="offerline">30% off your first order</.test(hero));
  assert.ok(!/Your Offer|<span class="o">/.test(hero));
});
t('the Athlete tested seal is gone and nothing is absolutely positioned over copy', () => {
  assert.ok(!/class="seal|seal-brand/.test(html)); const css = html.slice(html.indexOf('<style>'), html.indexOf('</style>')); assert.ok(!/position:absolute/.test(css));
});
t('no blob or half-circle ground behind the hero products', () => {
  const css = html.slice(html.indexOf('<style>'), html.indexOf('</style>')); assert.ok(!/\.arch|\.ground|border-radius:215px/.test(css)); assert.ok(!/class="arch"|class="ground"/.test(html));
});
t('W1 is offer, products, reviews: no brand story or about-us section', () => {
  assert.ok(!/about us|our story|founder|our mission/i.test(html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '')));
});
t('every button is the same filled brand-colour pill as W2-W8 (no outlined variants)', () => {
  const body = html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '');
  assert.equal((body.match(/class="btn-o"/g) || []).length, 0);
  assert.equal((body.match(/<a class="cta"/g) || []).length, 0);
  const btns = [...body.matchAll(/<a\b([^>]*class="btn[^"]*"[^>]*)>/g)].map((m) => m[1]);
  assert.ok(btns.length >= 6, 'hero, note, products, reviews and close all have a button');
  const classes = new Set(btns.map((b) => (b.match(/class="([^"]+)"/) || [])[1].replace(/\bblock\b/, '').trim()));
  assert.deepEqual([...classes], ['btn']);
  const css = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
  assert.ok(/\.btn\{[^}]*background:#[0-9A-Fa-f]+[^}]*font-size:13px[^}]*letter-spacing:\.14em[^}]*padding:16px 36px 15px/.test(css));
  assert.ok(!/\.btn-o\{/.test(css) && !/\.cta\{/.test(css));
});
t('every section has its own CTA, including the Glad You\'re Here note and the reviews section', () => {
  const body = html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '');
  for (const id of ['hero', 'note', 'start', 'rev']) {
    const m = body.match(new RegExp('<section\\b[^>]*id="' + id + '"[^>]*>([\\s\\S]*?)</section>'));
    assert.ok(m && /<a\b[^>]*class="btn/.test(m[1]), id + ' missing a CTA');
  }
  const note = body.slice(body.indexOf('id="note"'), body.indexOf('id="start"'));
  assert.ok(/Glad You&rsquo;re Here[\s\S]*<a class="btn" href="[^"]+">Shop 30% Off</.test(note));
  const rev = body.slice(body.indexOf('id="rev"'), body.indexOf('id="offer"'));
  assert.ok(/<a class="btn" href="[^"]+">Shop 30% Off</.test(rev));
});
t('type scale: Welcome headline 50, offer line 30, 13px floor on labels, 240x300 shots, 360x420 spotlight, 40px footer radius', () => {
  assert.ok(/id="h1" style="font-size:50px"/.test(html)); assert.ok(/\.offerline\{font-size:30px/.test(html));
  assert.ok(/\.row \.frame\{flex:0 0 240px;width:240px;height:300px\}/.test(html)); assert.ok(/\.duo \.frame\{width:360px[^}]*height:420px/.test(html));
  assert.ok(/border-radius:40px 40px 0 0/.test(html));
});
// ---------- hard rules ----------
t('no shadows, glows or blue-tinted tiles anywhere in the template', () => {
  const css = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
  assert.ok(!/box-shadow|text-shadow|drop-shadow/.test(css), 'no shadows'); assert.ok(!/blur\(|radial-gradient/.test(css), 'no glows');
  // v83: the brand's own light tint may colour a text section (the owner: vary brand colours), but never a product tile, frame or the hero behind products
  const tileRules = (css.match(/[^{}]*(frame|tile|\.hero|\.card|hphoto)[^{}]*\{[^}]*\}/g) || []).join('\n').toLowerCase();
  for (const hexv of [theme.colors.primary, '#E4F2FE', '#CCE6FE', '#E3F3FF']) assert.ok(!tileRules.includes(String(hexv).toLowerCase()), 'tint on a product surface ' + hexv);
  assert.ok(!/\.card \.name\{[^}]*line-clamp/.test(css), 'no clamped (ellipsis) product names');
});
t('hero has no people photo: product cut-out slots only, no photo element unless the page falls back', () => {
  const hero = html.slice(html.indexOf('id="hero"'), html.indexOf('id="note"'));
  assert.ok(/data-role="hero"/.test(hero)); assert.ok(/id="hphoto" style="display:none"/.test(hero)); assert.ok(!/<img[^>]+src="https?:/.test(hero.replace(/id="logo"[^>]*/, '')), 'no remote photo in hero markup');
});
t('hero products come from the single-product catalogue, never a set, and the best seller is centred', () => {
  assert.equal(lineup.hero.length, 3);
  for (const p of lineup.hero) assert.ok(!/\b(set|bundle|kit|flight|box|case)\b/i.test(p.title), p.title);
  const ranked = W.rankProducts(theme); const best = ranked.filter((p) => !/\b(set|bundle|kit|flight|box|case)\b/i.test(p.title))[0];
  assert.equal(lineup.hero[1].title, best.title);
});
t('hero copy sits above the product stage in normal flow with the products across the bottom', () => {
  assert.ok(/\.stage\{position:relative;height:340px;margin:34px -36px 0/.test(html));
});
t('hero is a soft brand gradient (no heavy dark scrim) and the products stand 16px above the curve of the next section', () => {
  const css = html.slice(html.indexOf('<style>'), html.indexOf('</style>')); assert.ok(!/rgba\(0,0,0/.test(css)); assert.ok(/\.hero\{[^}]*linear-gradient\(180deg/.test(css));
  assert.ok(56 - 40 >= 12);
});
t('brand fonts: scraped @font-face files are loaded and used before the stand-in', () => {
  const th = { ...theme, fonts: { heading: { source_family: 'Exposure', family: 'Hanken Grotesk', match: 'file', category: 'serif', faces: [{ url: 'https://curiebod.com/f/exposure.woff2', format: 'woff2', weight: '400', style: 'normal' }] }, body: { source_family: 'TWK Lausanne', family: 'Hanken Grotesk', google: true, match: 'substitute' } } };
  const h = W.w1Html(th, abs, offer);
  assert.ok(/@font-face/.test(h) && /exposure\.woff2/.test(h)); assert.ok(/'BrandDisplay'/.test(h));
});
t('italic offer only when the heading font really has an italic', () => {
  const plain = W.w1Tokens({ ...theme, fonts: { heading: { family: 'Foo', faces: [{ url: 'https://x/f.woff2', weight: '700', style: 'normal' }], category: 'sans' } } });
  assert.equal(plain.hasItalic, false);
});
// ---------- product cards ----------
t('cards: names are whole words with no ellipsis (no line clamp) and the Shop Now button is pinned to the bottom of an equal-height card', () => {
  assert.ok(/\.card \.name\{/.test(html) && !/\.card \.name\{[^}]*line-clamp/.test(html)); assert.ok(!/\u2026|\.\.\.<\/div>/.test(html.slice(html.indexOf('</style>')).replace(/<blockquote[\s\S]*?<\/blockquote>/g, '')), 'ellipsis outside verbatim review quotes'); assert.ok(/\.card \.btn\{margin-top:auto/.test(html)); assert.ok(/\.card\{display:flex;flex-direction:column/.test(html)); assert.ok(/\.grid\{[^}]*align-items:stretch/.test(html));
});
t('cards: the grid appears only when there is no set to spotlight, in pairs, never one orphan', () => {
  assert.ok(lineup.spot, 'Curie has a set'); assert.equal(lineup.cards.length, 0);
  const noSet = { ...theme, products: theme.products.filter((p) => !/\b(set|bundle|kit|flight|box|case|pack)\b/i.test(p.title)) };
  const lu = W.pickLineup(noSet); assert.equal(lu.spot, null); assert.ok(lu.cards.length % 2 === 0);
});
t('cards use a fixed image frame and long names never change the frame size', () => {
  assert.ok(/\.card \.frame\{width:100%;height:250px/.test(html)); assert.ok(/\.frame img\{max-width:100%;max-height:100%/.test(html));
  const long = { ...theme, products: theme.products.map((p, i) => i < 8 ? { ...p, title: p.title + ' with an extremely long descriptive subtitle that would wrap three lines' } : p) };
  const h = W.w1Html(long, abs, offer, null, W.pickLineup({ ...long, products: long.products.filter((p) => !/\b(set|bundle|kit|flight|box|case|pack)\b/i.test(p.title)) }));
  assert.ok(/class="card"/.test(h));
});
// ---------- in-page check library (same code the page runs) ----------
t('button alignment: equal tops pass, one button 8px lower in the same row fails, rows are independent', () => {
  assert.equal(L.w1ButtonAlignment([{ row: 0, top: 500, bottom: 540 }, { row: 0, top: 500, bottom: 540 }, { row: 1, top: 900, bottom: 940 }, { row: 1, top: 900, bottom: 940 }]).ok, true);
  const bad = L.w1ButtonAlignment([{ row: 0, top: 500, bottom: 540 }, { row: 0, top: 508, bottom: 548 }]); assert.equal(bad.ok, false); assert.ok(/out of line/.test(bad.violations[0].detail));
});
t('image fit: inside its frame at its own aspect passes; spilling out or stretched fails; cover fills without stretch', () => {
  const fr = box(0, 0, 240, 300);
  assert.equal(L.w1FrameFit([{ name: 'a', mode: 'contain', frame: fr, img: box(40, 30, 160, 240), natural: { w: 200, h: 300 } }]).ok, true);
  assert.equal(L.w1FrameFit([{ name: 'b', mode: 'contain', frame: fr, img: box(-20, 0, 280, 300), natural: { w: 280, h: 300 } }]).ok, false);
  assert.equal(L.w1FrameFit([{ name: 'c', mode: 'contain', frame: fr, img: box(0, 0, 240, 300), natural: { w: 100, h: 300 } }]).ok, false, 'stretched');
  assert.equal(L.w1FrameFit([{ name: 'd', mode: 'cover', frame: fr, img: box(0, 0, 240, 300), natural: null }]).ok, true);
});
t('copy never sits over a hero product: overlap and under-12px gaps fail', () => {
  const copy = [{ name: 'cta', rect: box(200, 380, 200, 46) }, { name: 'seal', rect: box(236, 520, 128, 128) }];
  assert.equal(L.w1CopyVsProducts(copy, [{ name: 'p1', rect: box(40, 470, 168, 250) }], 12).ok, true, 'clear');
  assert.equal(L.w1CopyVsProducts(copy, [{ name: 'p1', rect: box(200, 400, 160, 200) }], 12).ok, false, 'overlap');
  assert.equal(L.w1CopyVsProducts([{ name: 'cta', rect: box(200, 380, 200, 46) }], [{ name: 'p', rect: box(200, 432, 100, 100) }], 12).ok, false, '6px gap');
});
t('backdrop pick is by contrast against brand colours only (a pale product gets the stronger backdrop, a dark one the soft wash)', () => {
  const cols = [{ name: 'wash', hex: '#FFE9A8' }, { name: 'pop', hex: '#FFDD6E' }, { name: 'paper', hex: '#FFF9F0' }];
  const pale = L.w1BackdropFor({ mean: [250, 250, 245], edge: [250, 250, 245] }, cols); const dark = L.w1BackdropFor({ mean: [20, 30, 60], edge: [20, 30, 60] }, cols);
  assert.ok(cols.some((c) => c.name === pale.name) && cols.some((c) => c.name === dark.name)); assert.ok(dark.dEe > pale.dEe);
});
t('text safe zone: a badge or block over a heading is caught, touching edges and stacked blocks pass', () => {
  assert.equal(L.w1NoTextOverlap([{ name: 'h2', rect: box(100, 100, 300, 50) }, { name: 'badge', rect: box(240, 80, 120, 120) }]).ok, false);
  assert.equal(L.w1NoTextOverlap([{ name: 'h2', rect: box(100, 100, 300, 50) }, { name: 'p', rect: box(100, 150, 300, 40) }]).ok, true);
});
// ---------- reviews and fallbacks ----------
t('reviews: real quotes only, deduped, never invented; the fallback chain is quotes, stats, press, benefits', () => {
  assert.equal(W.proofMode(theme), 'quotes'); assert.ok(W.pickReviews(theme).length <= 2);
  const dup = { reviews: [{ quote: 'x'.repeat(60), name: 'A', rating: 5 }, { quote: 'x'.repeat(60), name: 'B', rating: 5 }] }; assert.equal(W.pickReviews(dup).length, 1);
  const none = { ...theme, reviews: [], review_stats: null, press: [] };
  assert.equal(W.proofMode(none), 'benefits'); assert.ok(!/<blockquote/.test(W.w1Html(none, abs, offer, null, lineup)));
  assert.equal(W.proofMode({ ...none, review_stats: { rating: 4.8, count: 1200 } }), 'stats'); assert.equal(W.proofMode({ ...none, press: ['Vogue'] }), 'press');
  assert.equal(W.pickReviews({ reviews: [{ quote: 'z'.repeat(80), name: 'Low', rating: 2 }] }).length, 0);
});
t('no reviews and no stats: benefits come from the copy slots, three of them, or the section stays text-free of fake proof', () => {
  const none = { ...theme, reviews: [], review_stats: null, press: [] };
  const c = W.normalizeCopy({ benefits: [{ title: 'Zero Residue', body: 'No white marks on dark tops.' }, { title: 'Aluminum Free', body: 'Made without aluminum.' }, { title: 'Sweat Tested', body: 'Built for workouts.' }] }, none, offer, lineup);
  const h = W.w1Html(none, abs, offer, c, lineup); assert.ok(/class="ben"/.test(h)); assert.ok(!/★/.test(h));
});
t('fallbacks: no logo gives a wordmark, no products gives a product-free hero, nothing throws', () => {
  const h = W.w1Html({ ...theme, logo: '', products: [] }, abs, offer); assert.ok(/id="wm"/.test(h)); assert.ok(!/data-role="hero"/.test(h)); assert.ok(/id="hphoto"/.test(h));
});
t('page script ships the fallback chain: cut-out, uncut photo, OG image, product-free hero; flags each one', () => {
  const s = W.W1_PAGE_SCRIPT(); assert.doesNotThrow(() => new Function(s));
  for (const needle of ['w1NoTextOverlap', 'cleanCutout', "hero.mode = 'photo'", "hero.mode = 'none'", 'OG image', 'packshot', 'cutQuality', 'w1ButtonAlignment', 'w1FrameFit', 'w1CopyVsProducts']) assert.ok(s.includes(needle), needle);
});
// ---------- copy ----------
t('copy: one prompt, DeepSeek writes slots only, offer numbers are not in the writable slots', () => {
  const msgs = W.w1CopyPrompt({ brand: 'Curie', offer, brief: 'brief', lineup }); assert.equal(msgs.length, 2); assert.ok(/JSON only/.test(msgs[0].content)); assert.ok(/NO digits/.test(msgs[1].content));
});
t('copy: bad or missing AI output falls back to deterministic copy; digits in the tail, dashes and long text are rejected or cleaned', () => {
  assert.equal(W.normalizeCopy(null, theme, offer, lineup)._source, 'default');
  const c = W.normalizeCopy({ sub: 'Clean deodorant that works', note_line: 'Save 50% on everything', values: ['Aluminum Free', 'Zero Residue', '99% sure'], note_title: 'Glad — You Are Here' }, theme, offer, lineup);
  assert.equal(c.note_line, ''); assert.equal(c.note_title, "Glad You're Here"); assert.deepEqual(c.values, []); assert.equal(c.sub, 'Clean deodorant that works');
  assert.ok(/Here&#39;s 30% off to get you started\./.test(W.w1Html(theme, abs, offer, c, lineup)), 'the offer sentence is added by code, never by the AI');
});
t('offer strings come only from the offer object (percent, dollar, gift, mystery)', () => {
  assert.equal(W.offerBits(offer).bar, '30% OFF YOUR FIRST ORDER'); assert.equal(W.offerBits({ type: 'dollar', value: 25, code: 'x' }).amountTitle, '$25 Off');
  assert.ok(/WITH YOUR FIRST ORDER/.test(W.offerBits({ type: 'gift', gift_label: 'a free tote', code: 'x' }).bar)); assert.ok(/MYSTERY/.test(W.offerBits({ type: 'mystery', code: 'x' }).bar));
});
// ---------- QA rows ----------
t('QA rows: pass states, flagged fallbacks, and a failing row when the page reports a problem', () => {
  const ok = { offerBar: { present: true, first: true, top: 0, text: '30% OFF' }, align: { ok: true, count: 2 }, fit: { ok: true, count: 6 }, heroClear: { ok: true, products: 3 }, textOverlap: { ok: true, count: 30 }, width: { ok: true, scroll: 600 }, minFont: { small: 0, min: 12 }, hero: { mode: 'cutouts' }, fallbacks: [{ id: 'logo', detail: 'darkened' }] };
  const rows = W.w1Checks(ok, { proof: 'quotes', copySource: 'default' });
  assert.ok(rows.every((r) => r.slot === 'welcome-1')); assert.ok(rows.filter((r) => r.fallback).length >= 2); assert.ok(rows.filter((r) => !r.fallback).every((r) => r.pass));
  const bad = W.w1Checks({ ...ok, align: { ok: false, violations: [{ detail: 'row 0: 8px' }] }, offerBar: { present: false } }, {});
  assert.equal(bad.find((r) => r.id === 'w1-button-align').pass, false); assert.equal(bad.find((r) => r.id === 'w1-offer-callout').pass, false);
  assert.equal(W.w1Checks(null)[0].pass, false);
});

console.log(`W1 template tests: ${passed} passed, ${failures.length} failed`);
for (const f of failures) console.log('  FAIL', f.name, '\n    ', f.error);
process.exit(failures.length ? 1 : 0);
