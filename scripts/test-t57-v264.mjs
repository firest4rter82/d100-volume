// v264 (the owner pt683u, Dec 16 2026): hero cap from the series, founder photo everywhere, one lockup script, two pop-up corners,
// the shared background always shipped (v265: the background is now the code-made gradient), scene placement rescued by a crop, E-TIPBAND retired, the email preview closes on any outside click. Offline.
import fs from 'node:fs';
import { assignHeroes, heroCap, seriesSceneSlots, capOf, MAX_USES, REUSE_GAP, rotateFounders, FOUNDER_LOOKS, heroSeriesCheck } from '../src/design/library/orchestrate.js';
import * as O from '../src/design/library/orchestrate.js';
import { WELCOME_SCENE_SLOTS, placeCrop, CROP_MAX_ZOOM, CTA_SAFE_TOP, CTA_SAFE_TOP_LOW, placementVerdict } from '../src/design/library/scene-kit.js';
import { libraryPopupHtml, cornersOk, POPUP_CORNERS } from '../src/design/library/popup.js';
import { SAME_CORNERS, POPUP_LAYOUTS, mutedInk } from '../src/templates/popup/index.js';
import { evaluatePopupGates } from '../src/design/library/selfqa.js';
import { founderQuote } from '../src/design/library/sections-y.js';

let n = 0, fail = 0; const ok = (c, m) => { if (c) { n++; console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };
const src = (p) => fs.readFileSync(p, 'utf8');
const noComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{#[\s\S]*?#\}/g, '');

// ---------- 1. hero cap: max(3, ceil(slots / 6)); every non-founder email gets a scene, never back to back ----------
ok(heroCap(12) === 3 && heroCap(18) === 3 && heroCap(19) === 4 && heroCap(21) === 4 && heroCap(25) === 5 && heroCap(0) === 3 && MAX_USES === 3 && REUSE_GAP === 2, 'heroCap = max(3, ceil(slots/6)): 12->3, 19->4, 21->4, 25->5');
ok(seriesSceneSlots({ campaigns: Array.from({ length: 15 }, () => ({})) }) === 21 && seriesSceneSlots({ campaigns: [{}, {}] }, { welcome: false }) === 2, 'seriesSceneSlots counts W1, W3-W7 plus the campaigns');
ok(capOf({}) === 3 && capOf({ hero_cap: 4 }) === 4, 'capOf reads the series cap from the ledger (floor 3)');
{ // the Taffy pjab8suo8c shape: W1-W8 + 15 campaigns, C4 and C11 founder notes -> 6 + 13 = 19 non-founder scene slots, cap 4
  const FOUNDER_C = ['campaign-4', 'campaign-11'];
  const hero = (s) => ({ type: 'hero', variant: s === 'welcome-2' || s === 'welcome-8' ? 'H-P' : 'H-A', image: 'https://cdn.shop/real.jpg' });
  const plan = (s) => FOUNDER_C.includes(s) ? { campaign: { theme: s }, sections: [{ type: 'founder-note', variant: 'FN-CARD', photo: 'https://x/p.jpg', paragraphs: ['Hi.'] }] } : { campaign: /campaign/.test(s) ? { theme: s } : null, sections: [hero(s), { type: 'products' }] };
  const scenes = Array.from({ length: 6 }, (_, i) => ({ id: 'S' + (i + 1), url: 'https://k/s' + (i + 1) + '.jpg', pass: true, score: 9 - i, covers: [WELCOME_SCENE_SLOTS[i]] }));
  const ledger = { hero_cap: heroCap(19) }; const rep = {};
  const run = (slots) => { const plans = Object.fromEntries(slots.map((s) => [s, plan(s)])); Object.assign(rep, assignHeroes(plans, { scenes, cat: { products: [], reviews: [] }, k: {}, picks: {}, ledger })); };
  run(Array.from({ length: 8 }, (_, i) => 'welcome-' + (i + 1)));
  for (const b of [[1, 4], [5, 8], [9, 12], [13, 15]]) run(Array.from({ length: b[1] - b[0] + 1 }, (_, i) => 'campaign-' + (b[0] + i)));
  const all = [...Array.from({ length: 8 }, (_, i) => 'welcome-' + (i + 1)), ...Array.from({ length: 15 }, (_, i) => 'campaign-' + (i + 1))];
  const nonF = all.filter((s) => !/^welcome-[28]$/.test(s) && !FOUNDER_C.includes(s));
  ok(nonF.length === 19 && capOf(ledger) === 4, 'Taffy shape: 19 non-founder scene slots, cap 4');
  ok(nonF.every((s) => rep[s] && rep[s].type === 'scene'), 'every non-founder email gets a Muse scene (' + nonF.filter((s) => !(rep[s] && rep[s].type === 'scene')).join(',') + ')');
  ok(rep['campaign-15'] && rep['campaign-15'].type === 'scene', 'C15 (Jan 31) gets a scene');
  const seq = all.map((s) => (rep[s] && rep[s].type === 'scene' ? rep[s].asset : null)); let adj = []; for (let i = 1; i < seq.length; i++) if (seq[i] && seq[i] === seq[i - 1]) adj.push(all[i]);
  ok(!adj.length, 'no scene in two adjacent emails (' + adj.join(',') + ')');
  ok(Object.values(ledger.uses).every((u) => u.length <= 4) && Object.values(ledger.uses).some((u) => u.length === 4), 'uses per scene <= 4 (' + JSON.stringify(Object.fromEntries(Object.entries(ledger.uses).map(([k, v]) => [k, v.length]))) + ')');
  ok(heroSeriesCheck(ledger).pass, 'the series hero check passes at the raised cap'); }

// ---------- 2. founder photo in every founder email ----------
ok(!('FOUNDER_PHOTO_MAX' in O), 'FOUNDER_PHOTO_MAX is removed');
ok(FOUNDER_LOOKS.find((l) => l.id === 'FN-QUOTE').photo === true, 'FN-QUOTE is a photo look (founder circle)');
{ const fn = () => ({ sections: [{ type: 'topbar' }, { type: 'founder-note', variant: 'FN-CARD', photo: 'https://x/p.jpg', sign_name: 'Pat', paragraphs: ['Hi, I started this in my kitchen with one pot.', 'Thanks for being here.'], heading_html: 'A note' }] });
  const plans = { 'welcome-2': fn(), 'welcome-8': fn(), 'campaign-4': fn(), 'campaign-11': fn(), 'campaign-13': fn() };
  const rep = rotateFounders(plans, { slots: {} }, {});
  ok(Object.values(rep).length === 5 && Object.values(rep).every((r) => r.photo), 'five founder emails: every one shows the uploaded photo (' + Object.values(rep).map((r) => r.style).join(',') + ')');
  ok(new Set(Object.values(rep).map((r) => r.style)).size === 5, 'the founder looks still rotate (5 different)');
  ok(Object.values(plans).every((p) => p.sections[1].photo === 'https://x/p.jpg'), 'the photo is kept on every founder section');
  let html = ''; try { html = founderQuote({ k: { paper: '#FFFFFF', ink: '#111111', dispCat: 'sans' }, brand: 'B', logo: '' }, { photo: 'https://x/p.jpg', sign_name: 'Pat', paragraphs: ['I started this company in my kitchen because I could not find candy I liked.', 'Thanks for being here.'] }); } catch (e) { html = 'ERR ' + e.message; }
  ok(/https:\/\/x\/p\.jpg/.test(html), 'FN-QUOTE renders the founder photo circle' + (html.startsWith('ERR') ? ' (' + html.slice(0, 80) + ')' : '')); }

// ---------- 3. one lockup script, width + height together ----------
{ const njk = src('templates/page.njk'), js = src('templates/page.js.txt'), gen = src('src/templates.gen.js');
  ok(!/equal on-screen area|v252 \(the owner 12:02 PM\): the brand's collab logo/.test(noComments(njk)), 'the v252 lockup script is gone from page.njk');
  ok(!/header lockup \(t444u\)/.test(js) && (js.match(/document\.querySelector\('\.lockup'\)/g) || []).length === 2, 'page.js.txt has ONE lockup sizing script (plus the logo-contrast net)');
  ok(/img\.style\.height=ht\.toFixed\(1\)\+'px';img\.style\.width=wd\.toFixed\(1\)\+'px'/.test(js), 'brand logo width and height are set together from the natural aspect');
  ok(/const band=img=>/.test(js) && /rows\.reduce/.test(js) && /cols\.reduce/.test(js), 'the main band is measured from the artwork row profile (widest ink block)');
  ok(/addEventListener\('load',go\)/.test(js) && !/\{once:true\}\)\);L\.querySelectorAll\('\.lg-text'\)/.test(js), 're-fits on every image load (no load-order dependence)');
  ok(!gen.includes('equal on-screen area') && !gen.includes('Math.sqrt(W*H/a)'), 'templates.gen.js (the compiled page.njk) no longer carries the v252 lockup script'); }

// ---------- 4. pop-up corners: one render, top-left AND bottom-right ----------
ok(JSON.stringify(SAME_CORNERS) === JSON.stringify([{ corner: 'tl', use: 'first' }, { corner: 'br', use: 'first' }]) && POPUP_LAYOUTS.every((l) => l.corners === SAME_CORNERS), 'SAME_CORNERS = the one render in tl + br on all four steps');
ok(JSON.stringify(POPUP_CORNERS) === '["tl","br"]', 'POPUP_CORNERS = tl, br');
ok(!cornersOk({ slots: [{ corner: 'tl' }] }) && cornersOk({ slots: [{ corner: 'tl' }, { corner: 'br' }], violations: 0 }) && !cornersOk({ slots: [{ corner: 'tl' }, { corner: 'br', hidden: true }] }) && !cornersOk({ slots: [{ corner: 'tl' }, { corner: 'br' }], violations: 1 }), 'cornersOk needs both corners visible and no overlap');
ok(evaluatePopupGates({ qa: { slots: [{ corner: 'tl' }], rejected: [] }, audit: null }).failed.includes('corner_products') && evaluatePopupGates({ qa: { slots: [{ corner: 'tl' }, { corner: 'br' }], rejected: [], violations: 2 }, audit: null }).failed.includes('corner_products'), 'the pop-up gate fails a missing bottom-right corner or a corner touching copy');
ok(/is missing a corner \(needs top-left and bottom-right\)/.test(src('src/design/library/render-popups.js')) && /corners show different images/.test(src('src/design/library/render-popups.js')), 'popup_shared_art checks both corners on every step');
ok(/C\.neverHide && state\.scale > 0\.301/.test(src('src/templates/popup/lib-src.js')), 'a corner that would touch copy keeps shrinking (to 0.3) instead of hiding');

// ---------- 5. v265: the pop-up background is the code-made brand gradient; the muted-ink contrast fix stays ----------
{ const rp = noComments(src('src/design/library/render-popups.js'));
  ok(!/popupBg/.test(rp), 'render-popups has no background image path');
  const L = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const cr = (a, b) => { const x = L(hx(a)), y = L(hx(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const pals = [['#191621', '#FFFBF5'], ['#2A1A12', '#FFF6EE'], ['#3B5B4A', '#F4F1EA'], ['#555555', '#FFFFFF'], ['#1E3A8A', '#EEF3F1']];
  ok(pals.every(([d, p]) => { const m = mutedInk(d, p); return /^#[0-9a-f]{6}$/.test(m) && cr(m, p) >= 4.5; }), 'muted (consent / placeholder) ink reaches 4.5:1 on the gradient\'s paper for every palette (' + pals.map(([d, p]) => cr(mutedInk(d, p), p).toFixed(2)).join(', ') + ')');
  const P = { brand_name: 'Taffy', theme: { name: 'Taffy', colors: { primary: '#C8102E', background: '#FFF6EE', text: '#2A1A12' }, fonts: {}, products: [] }, copy: {} };
  const k = { cornerPool: [{ url: 'https://img.test/render.png', key: 'PRD-01' }], popupBg: { url: '/a/img_bg123', data: 'data:image/jpeg;base64,AAAA' }, popupBgAlpha: null, paper: '#FFF6EE' };
  const h3 = libraryPopupHtml(P, k, (u) => u, 3, { amount: '$8 off', code: 'TAFFY8' });
  const iReset = h3.indexOf('window.__popupReady=undefined;window.__popupQa=undefined;');
  ok(iReset > 0 && h3.indexOf('<head') < iReset && !/__bgReady/.test(h3), 'every pop-up load clears the previous step\'s globals first (page.setContent keeps the window)');
  ok(!/color-mix\(in srgb, #2A1A12 62%/i.test(h3), 'the pop-up no longer ships the color-mix() muted ink'); }

// ---------- 6. scene placement rescued by a crop (no Muse retry) ----------
{ const m = { ok: true, ncc: 0.72, alt_ncc: 0.3, top: 0.42, bottom: 0.78, left: 0.3, right: 0.7 };
  const c = placeCrop(m, CTA_SAFE_TOP);
  ok(c && c.zoom <= CROP_MAX_ZOOM && c.place.top >= CTA_SAFE_TOP && c.place.bottom <= 0.99 && c.place.left >= 0 && c.place.right <= 1 && placementVerdict(c.place, { minTop: CTA_SAFE_TOP }).pass, 'a pack at 42% (needs 48%) is cropped x' + (c && c.zoom) + ' and then passes placement');
  ok(placeCrop({ ...m, top: 0.3 }, CTA_SAFE_TOP) === null, 'a pack far too high (needs > 1.25x) is not cropped (a real retry)');
  ok(placeCrop({ ...m, alt_ncc: 0.68 }, CTA_SAFE_TOP) === null && placeCrop({ ...m, ncc: 0.4 }, CTA_SAFE_TOP) === null, 'an ambiguous or weak match is never cropped');
  ok(placeCrop({ ...m, bottom: 0.95 }, CTA_SAFE_TOP) === null, 'a crop that would cut the pack is refused');
  ok(placeCrop({ ...m, top: 0.5 }, CTA_SAFE_TOP_LOW) && placeCrop({ ...m, top: 0.5 }, CTA_SAFE_TOP) === null, 'low scenes use the stricter line; a passing pack is never cropped');
  const sk = src('src/design/library/scene-kit.js'), rt = src('src/design/library/route.js');
  ok(/const cp = placeCrop\(x\.place/.test(sk) && sk.indexOf('const cp = placeCrop(') < sk.indexOf('const chk = await gate('), 'the crop happens before the Haiku gate (it judges the image that ships)');
  ok(/first_reasons/.test(sk) && /first_reasons: a\.first_reasons/.test(rt), 'first-attempt failure reasons are stored per scene and copied to status.kit');
  ok(!/photoSet|studioSet|sceneB\b/.test(noComments(rt)), 'route.js no longer references the removed photoSet / studioSet / sceneB (status.image_plan was silently lost)'); }

// ---------- 7. E-TIPBAND retired ----------
{ const files = fs.readdirSync('src/design/library').filter((f) => f.endsWith('.js')).map((f) => noComments(src('src/design/library/' + f))).join('\n');
  ok(!/edu-tipband|E-TIPBAND|eduTipBand/.test(files), 'no picker, swap, option list or renderer can produce E-TIPBAND');
  ok(/E-TIPBAND: Full-photo tip band \[RETIRED\]/.test(src('docs/figma/SECTION-LIBRARY.md')) && JSON.parse(src('docs/figma/section-library.json')).find((x) => x.id === 'E-TIPBAND').status === 'RETIRED', 'E-TIPBAND is marked RETIRED in the section library docs'); }

// ---------- 8. the email preview closes on any outside click, X or Escape, instantly ----------
{ const js = src('templates/page.js.txt');
  ok(/const vOut=e=>\{const im=\$\('#v-img'\);return !\(im&&im\.contains\(e\.target\)\)&&!vx\.contains\(e\.target\)\}/.test(js) && /dlg\.addEventListener\('click',e=>\{if\(vOut\(e\)\)vClose\(e\)\}\)/.test(js), 'a click anywhere outside the open email closes the viewer (not only the dark backdrop)');
  ok(/vAt&&Math\.abs\(e\.clientX-vAt\.x\)<16/.test(js) && !/if\(Date\.now\(\)-vShut<450&&e\.target\.closest&&e\.target\.closest\('\.camp'\)\)/.test(js), 'the 450 ms guard only swallows the ghost click at the closing spot');
  ok(/document\.addEventListener\('keydown',e=>\{if\(e\.key==='Escape'&&vIsOpen\(\)\)vClose\(e\)\}\)/.test(js) && /dlg\.hidden=true/.test(js), 'Escape and X close synchronously (hidden, no transition)'); }

console.log(fail ? fail + ' failure(s)' : 't57 v264: all ' + n + ' passed');
if (fail) process.exit(1);
