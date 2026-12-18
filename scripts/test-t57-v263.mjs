// v263 (the owner 11:06-11:11 AM Dec 16): six Muse heroes + zero blend, shared pop-up art + one corner, code-owned layout. Offline.
// v265 (the owner 12:58 PM): the shared pop-up art is the code-made brand gradient + the one corner render top-left and bottom-right (no Muse background).
import assert from 'node:assert';
import fs from 'node:fs';
import { sceneCountFor, SCENE_N, WELCOME_SCENE_SLOTS, assignWelcomeCovers } from '../src/design/library/scene-kit.js';
import { assignHeroes, MAX_USES, REUSE_GAP, seriesIdx, capOf } from '../src/design/library/orchestrate.js';
import { museOnlyHero } from '../src/design/library/assemble.js';
import * as R from '../src/design/library/rule-registry.js';
import { BLOCKING_GATES } from '../src/design/library/replace-qa.js';
import { evaluatePopupGates } from '../src/design/library/selfqa.js';
import { applyVisualFixes } from '../src/design/library/fixes.js';
import { libraryPopupHtml, OPTOUT_ONE_LINE } from '../src/design/library/popup.js';
import { POPUP_LAYOUTS, SAME_CORNERS } from '../src/templates/popup/index.js';

let n = 0, fail = 0; const ok = (c, m) => { if (c) { n++; console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };
const src = (p) => fs.readFileSync(p, 'utf8');
const noComments = (s) => s.replace(/^\s*\/\/.*$/gm, '');

// ---------- 1. six Muse scenes, distinct welcome heroes, W2 / W8 none, campaign reuse caps ----------
ok(sceneCountFor() === 6 && sceneCountFor(0) === 6 && sceneCountFor(30) === 6 && SCENE_N === 6, 'sceneCountFor === 6 for every brand');
ok(JSON.stringify(WELCOME_SCENE_SLOTS) === JSON.stringify(['welcome-1', 'welcome-3', 'welcome-4', 'welcome-5', 'welcome-6', 'welcome-7']), 'the 6 scenes open W1, W3-W7');
{ const sc = Array.from({ length: 6 }, (_, i) => ({ id: 'S' + i, covers: i === 2 ? ['welcome-1'] : [] })); assignWelcomeCovers(sc);
  ok(new Set(sc.map((s) => s.covers[0])).size === 6 && sc[2].covers[0] === 'welcome-1', 'assignWelcomeCovers: each scene opens a different welcome email, Haiku pick first'); }
const slots = [...Array.from({ length: 8 }, (_, i) => 'welcome-' + (i + 1)), ...Array.from({ length: 15 }, (_, i) => 'campaign-' + (i + 1))];
const mkPlans = () => { const plans = {}; for (const s of slots) plans[s] = { campaign: /campaign/.test(s) ? { theme: 'T ' + s, product_id: 'P1' } : null, sections: [{ type: 'hero', variant: s === 'welcome-2' ? 'H-P' : 'H-A', image: 'https://cdn.shop/real-photo.jpg', framed: s !== 'welcome-2', cutout: s !== 'welcome-2' }, { type: 'products-2' }] }; return plans; };
const scenes = Array.from({ length: 6 }, (_, i) => ({ id: 'S' + (i + 1), url: 'https://k/s' + (i + 1) + '.jpg', pass: true, score: 9 - i, covers: [WELCOME_SCENE_SLOTS[i]] }));
{ const plans = mkPlans(); const ledger = {}; const rep = assignHeroes(plans, { scenes, cat: { products: [], reviews: [] }, k: {}, picks: {}, ledger });
  const wScenes = WELCOME_SCENE_SLOTS.map((s) => rep[s] && rep[s].type === 'scene' && rep[s].asset);
  ok(wScenes.every(Boolean) && new Set(wScenes).size === 6, 'W1, W3-W7 each get a DISTINCT Muse scene (' + wScenes.join(',') + ')');
  ok(rep['welcome-2'].type !== 'scene' && rep['welcome-8'].type !== 'scene', 'W2 and W8 get no scene (' + rep['welcome-2'].type + ', ' + rep['welcome-8'].type + ')');
  let capOk = true; for (const idxs of Object.values(ledger.uses)) { if (idxs.length > capOf(ledger)) capOk = false; const s = [...idxs].sort((a, b) => a - b); for (let i = 1; i < s.length; i++) if (s[i] - s[i - 1] < REUSE_GAP) capOk = false; }
  ok(capOk && MAX_USES === 3 && capOf(ledger) === 4, 'v264: 21 non-founder slots -> every scene used at most 4x (floor 3) and never back to back (uses ' + JSON.stringify(ledger.uses) + ')');
  const camps = slots.filter((s) => /campaign/.test(s));
  ok(camps.every((s) => rep[s].type === 'scene' || rep[s].type === 'none'), 'campaigns reuse the 6 scenes or ship no hero image (never a photo / studio)');
  let adj = false; const seq = slots.map((s) => rep[s] && rep[s].type === 'scene' ? rep[s].asset : null); for (let i = 1; i < seq.length; i++) if (seq[i] && seq[i] === seq[i - 1]) adj = true;
  ok(!adj, 'no scene back to back anywhere in the series');
  const heroes = slots.map((s) => plans[s].sections[0]);
  ok(heroes.every((h) => !h.framed && !h.cutout && (!h.image || h.variant === 'H-P' || /^https:\/\/k\/s\d\.jpg$/.test(h.image))), 'no hero keeps a real photo, framed card or cut-out after assignment');
  ok(Object.values(rep).every((r) => !['photo', 'studio'].includes(r.type)), 'the hero pool is Muse only (no photo / studio types)'); }
{ const plans = mkPlans(); const rep = assignHeroes(plans, { scenes: [], cat: { products: [], reviews: [] }, k: {}, picks: {}, ledger: {} });
  ok(slots.filter((s) => !/welcome-[28]/.test(s)).every((s) => rep[s].type === 'none' && plans[s].sections[0].no_image && !plans[s].sections[0].image), 'no scene passed: a clean no-image band, never a real photo'); }
{ const g = museOnlyHero({ type: 'hero', image: 'https://cdn.shop/pack.jpg', framed: true });
  ok(!g.image && g.no_image && !g.framed, 'museOnlyHero drops any non-Muse hero image at render time');
  ok(museOnlyHero({ type: 'hero', image: 'https://k/s1.jpg', ai_scene: true }).image === 'https://k/s1.jpg', 'a Muse scene passes the render guard'); }

// ---------- 2. zero blend: code gate on the final HTML ----------
for (const bad of ['data-white-blend="1"', 'class="hero-blend"', 'data-framed="1"', 'data-studio="1"', 'style="mix-blend-mode:multiply"']) {
  const html = '<table class="email"><tr><td data-sec="hero" data-hero="H-A" ' + bad + '><img src="x.jpg"></td></tr></table>';
  ok(R.checkEmail(html, {})['HERO-MUSE-ONLY'].pass === false, 'HERO-MUSE-ONLY fails on ' + bad);
}
ok(BLOCKING_GATES.includes('hero_muse_only') && BLOCKING_GATES.includes('button_style') && BLOCKING_GATES.includes('contrast') && BLOCKING_GATES.includes('divider_drop') && BLOCKING_GATES.includes('hero_image'), 'per-email blocking code gates: hero present, Muse-only, buttons, contrast, planned dividers');
{ const sc = noComments(src('src/design/library/sections.js')) + noComments(src('src/design/library/assemble.js')) + noComments(src('src/design/library/orchestrate.js'));
  ok(!/heroFramed|heroImageGuard|applyStudio|applyPhoto|cutoutHero|packshotHero|framedHero|forceImageHero/.test(sc), 'the framed / studio / photo / cut-out hero builders are deleted');
  ok(!fs.existsSync('src/design/library/hero-band.js') && !fs.existsSync('src/design/library/hero-extend.js') && !fs.existsSync('src/design/library/hero-verify.js'), 'hero-band / hero-extend / hero-verify (real-photo hero ladder) are deleted'); }
ok(!/\/\^rg\//.test(src('src/design/library/route.js')), 'the dead single-slot regenerate branches are gone from the run');

// ---------- 3. layout is code-measured, Haiku judges taste only ----------
{ const plan = { sections: [{ type: 'hero', variant: 'H-A', image: 'x' }, { type: 'transition', kind: 'slant' }] };
  const r = applyVisualFixes(plan, [{ id: 'Q2', severity: 'blocking', fix: 'button_fit' }, { id: 'Q7', severity: 'blocking', fix: 'transition_swap' }, { id: 'Q5', severity: 'blocking', fix: 'logo_light' }], {}, {});
  ok(!plan.qa_cta_short && plan.sections[1].kind === 'slant' && !plan.logo_filter && r.flagged.length === 3 && !r.applied.length, 'Haiku button-fit / divider / logo-colour findings are flagged, never applied'); }

// ---------- 4. pop-ups: code-made brand gradient (v265), one render in both corners, only copy + buttons differ ----------
ok(JSON.stringify(SAME_CORNERS) === JSON.stringify([{ corner: 'tl', use: 'first' }, { corner: 'br', use: 'first' }]) && POPUP_LAYOUTS.every((l) => l.corners === SAME_CORNERS), 'v264: all four steps place the SAME single render top-left AND bottom-right');
{ const P = { brand_name: 'Taffy', theme: { name: 'Taffy', colors: { primary: '#C8102E', background: '#FFF6EE', text: '#2A1A12' }, fonts: {}, products: [] }, copy: {} };
  const k = { cornerPool: [{ url: 'https://img.test/render.png', key: 'PRD-01' }], popupBg: { url: '/a/img_bg123', data: 'data:image/jpeg;base64,AAAA' }, popupBgAlpha: 0.35, paper: '#FFF6EE' };
  const htmls = [1, 2, 3, 4].map((s) => libraryPopupHtml(P, k, (u) => u, s, { amount: '$8 off', code: 'TAFFY8' }));
  const cfg = (h) => { const m = h.match(/window\.__POPUP_BG__=(\{.*?\});window\.__bgReady/); return m ? JSON.parse(m[1]) : null; };
  const cs = htmls.map(cfg);
  void cs;
  ok(htmls.every((h) => !/__POPUP_BG__|__bgReady|data-popup-bg|url\("data:image/.test(h)), 'v265: no step carries a background image, even when a stale kit still names one (code-made gradient)');
  ok(htmls.every((h) => /background:radial-gradient\(85% 55% at 90% 6%/.test(h)), 'v265: every step shows the template gradient');
  const pools = htmls.map((h) => (h.match(/"src":"https:\/\/img\.test\/render\.png"/g) || []).length);
  ok(pools.every((x) => x === 1) && htmls.every((h) => !/popup_cutouts|"preset-/.test(h)), 'all four steps place the same one corner render and nothing else');
  ok(/white-space:nowrap!important/.test(OPTOUT_ONE_LINE) && htmls.filter((h) => h.includes("No thanks, I'd rather pay full price") || h.includes('No thanks, I&#39;d rather pay full price')).every((h) => h.includes(OPTOUT_ONE_LINE)), '"No thanks, I\'d rather pay full price" is forced onto one line');
  const strip = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/>[^<]*</g, '><').replace(/data-step="\d"/g, '');
  ok(new Set(htmls.map((h) => (h.match(/<style id="lib-popup">[\s\S]*?<\/style>/) || [''])[0])).size === 1, 'the four steps share the same library pop-up styling (only copy and buttons differ)');
  void strip; }
{ const base = { slots: [{ corner: 'tl' }, { corner: 'br' }], rejected: [] };
  ok(evaluatePopupGates({ qa: { ...base, diag: { optout_lines: 2 } }, audit: null }).failed.includes('optout_one_line'), 'a wrapped opt-out line fails the pop-up gate');
  ok(evaluatePopupGates({ qa: { slots: [], rejected: [] }, audit: null }).failed.includes('corner_products'), 'a missing corner fails (never hidden)');
  ok(evaluatePopupGates({ qa: { ...base, diag: { optout_lines: 1 }, bg: { present: true, fails: [] } }, audit: null }).pass, 'both corners, one-line opt-out, readable text: pass'); }
{ const rp = src('src/design/library/render-popups.js');
  ok(/popup_shared_art/.test(rp) && !/background differs between steps/.test(rp) && /corner product or position differs between steps/.test(rp), 'v265: render-popups fails every step when the corner differs between steps (no background image to compare)');
  ok(!/popupBgAlpha/.test(rp), 'v265: no scrim measurement or lock'); }
{ const rt = src('src/design/library/route.js');
  ok(/const cr = fronts\.length \? await makeCorners\(/.test(rt) && !/makePopupBg|popup-bg\.js/.test(rt), 'v265: the corner render is made once in the one Generate run; no pop-up background is generated');
  ok(rt.indexOf('scenesEarlyP = (async') > 0 && rt.indexOf('scenesEarlyP = (async') < rt.indexOf('let popupP = null'), 'the 6 hero scenes start before the pop-up block (all image generations overlap)'); }

// ---------- 5. no per-section Regenerate buttons ----------
{ const app = src('src/dashboard/app.js.txt'), idx = src('src/index.js');
  ok(!/Regenerate with prompt|data-act="regen|lib-regen/.test(app) && !/lib-regen/.test(idx), 'no per-section Regenerate / Regenerate-with-prompt buttons or routes'); }

console.log(fail ? 't57 v263: ' + fail + ' FAILED of ' + (n + fail) : 't57 v263: all ' + n + ' passed');
if (fail) process.exit(1);
