// t57 v253: code placement for AI scenes, code alignment / button-fit QA, section fit for the email angle
import fs from 'node:fs';
import { placementVerdict, gateVerdict, settingClash, GATE_SYSTEM, PLACE_JS, CTA_SAFE_TOP, PLACE_NCC_MIN, PLACE_MARGIN, measurePlacements } from '../src/design/library/scene-kit.js';
import { ALIGN_JS, alignCall, alignFindings, applyAlignFixes, centreFix } from '../src/design/library/align-qa.js';
import { SECTION_PURPOSE, PURPOSES, NEUTRAL, emailIntents, fitScore, fitFamily, fitOptions, enforceFit, FIT_PARTS } from '../src/design/library/section-fit.js';
import { validateOrch, orchPrompt } from '../src/design/library/orchestrate.js';
import { LAYOUT_NOTES } from '../src/design/library/director.js';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } };

// ---- step 1: placement measured in code ----
ok(CTA_SAFE_TOP > 0.4 && CTA_SAFE_TOP <= 0.5, 'CTA-safe line lets the ~52% packs pass');
ok(typeof new Function('return ' + PLACE_JS)() === 'function', 'PLACE_JS parses');
ok(placementVerdict(null).pass && !placementVerdict(null).known, 'no measurement -> not failed');
ok(placementVerdict({ ok: true, ncc: PLACE_NCC_MIN - 0.05, alt_ncc: 0, top: 0.1 }).pass, 'low confidence -> not failed');
ok(placementVerdict({ ok: true, ncc: 0.8, alt_ncc: 0.8 - PLACE_MARGIN / 2, top: 0.1 }).pass, 'ambiguous match -> not failed');
ok(!placementVerdict({ ok: true, ncc: 0.85, alt_ncc: 0.27, top: 0.153 }).pass, 'confident high pack fails (synthetic Muse, 15%)');
// the real measurements on /workspace/model-test raws (headless Chrome, PLACE_JS): FLUX s2 + Muse s3 were Haiku false fails
for (const [n, m] of [['flux s2', { ok: true, ncc: 0.651, alt_ncc: 0.314, top: 0.537 }], ['muse s3', { ok: true, ncc: 0.833, alt_ncc: 0.266, top: 0.542 }], ['muse s2', { ok: true, ncc: 0.617, alt_ncc: 0.459, top: 0.556 }]]) {
  const v = placementVerdict(m); ok(v.pass && v.known, n + ' measured and passes');
}
const good = { looks_good: true, product_recognisable: true, name_badly_wrong: false, people: false, added_text: false, score: 8 };
ok(gateVerdict({ ...good, product_box: [100, 0, 300, 1000], setting_fits: false }, { place: { ok: true, ncc: 0.8, alt_ncc: 0.3, top: 0.55 } }).pass, 'Haiku box + setting opinion ignored');
ok(!gateVerdict(good, { place: { ok: true, ncc: 0.8, alt_ncc: 0.3, top: 0.3 } }).pass, 'code-measured high pack fails');
ok(gateVerdict(good, {}).pass && gateVerdict(good, {}).notes.length === 1, 'unmeasured passes with a note');
ok(!gateVerdict(good, { clash: true }).pass, 'code category clash fails');
ok(settingClash('beauty', 'on a kitchen counter by the window') && !settingClash('beauty', 'on a marble bathroom vanity') && !settingClash('food', 'kitchen counter'), 'settingClash');
ok(!/product_box|setting_fits/.test(GATE_SYSTEM), 'Haiku no longer asked for coordinates or setting fit');
const sk = fs.readFileSync('src/design/library/scene-kit.js', 'utf8');
ok(/measurePlacements\(page, x\.g\.jpeg, x\.g\.box/.test(sk) && /settingClash\(x\.sl\.scene\.kind/.test(sk), 'makeScenes measures in code and passes the clash rule');
const mc = fs.readFileSync('src/design/library/model-compare.js', 'utf8');
ok(/measurePlacements/.test(mc) && /gateVerdict\(chk\.json, \{ place/.test(mc), 'compare route uses the same code placement');

// ---- step 2: alignment / button fit in code ----
ok(typeof new Function('return ' + ALIGN_JS)() === 'function' && alignCall().startsWith('('), 'ALIGN_JS parses');
const f = alignFindings({ n: 5, sections: [{ i: 2, type: 'bridge', shift: 0, content_shift: 30 }], buttons: [{ i: 1, label: 'Shop', issues: ['label wraps onto 2 lines'] }], blocks: [{ i: 3, what: 'img', issue: 'runs past the email edge (640px in 600px)' }] }, { n: 5, sections: [], buttons: [{ i: 4, label: 'Go', issues: ['button off-centre by 9px'] }], blocks: [] });
ok(f.length === 4 && f.filter((x) => x.kind === 'centre').length === 2 && f.some((x) => x.kind === 'button_fit') && f.some((x) => x.id === 'L3'), 'findings');
const plan = {}; const st = {}; const af = applyAlignFixes(plan, f, st);
ok(plan.qa_cta_short === true && JSON.stringify(plan.qa_centre) === '[2,4]' && af.applied.length === 2 && af.flagged.some((x) => x.id === 'L3'), 'fixes: short labels + centring, overflow flagged');
const af2 = applyAlignFixes(plan, f, st); ok(!af2.applied.length && af2.flagged.length >= 3, 'second pass flags, never fixes twice');
const html = '<table><tr><td data-sec="hero">x</td></tr><tr><td class="px" data-sec="products" style="padding:4px"><table><tr><td><img src="a" style="display:block;width:200px;margin:0 auto;margin-left:20px;"></td></tr></table></td></tr></table>';
const cf = centreFix(html, [1], 2);
ok(cf.done[0] === 1 && /data-sec="products" style="padding:4px;text-align:center;"/.test(cf.html) && /<table align="center">/.test(cf.html) && /margin-left:auto;margin-right:auto;/.test(cf.html) && !/margin-left:20px/.test(cf.html), 'centreFix');
ok(centreFix(html, [1], 3).done.length === 0, 'centreFix skips when the section count does not line up');
const lp = fs.readFileSync('src/design/library/loop.js', 'utf8');
ok(/align = await page\.evaluate\(alignCall\(\)\)/.test(lp) && /applyAlignFixes\(plan, entry\.align, state\)/.test(lp) && /centreFix\(html, plan\.qa_centre/.test(lp), 'loop: measure, fix in the same single re-render');
ok(lp.indexOf('centreFix(html') < lp.indexOf('contentCheckHtml(html'), 'centring fix applied before the content / struct check (struct-qa stays last)');

// ---- step 4: section fit for the angle ----
const vs = fs.readFileSync('src/design/library/variety.js', 'utf8');
const ids = [...new Set([...vs.slice(vs.indexOf('const FAMILIES = {'), vs.indexOf('\n};', vs.indexOf('const FAMILIES = {'))).matchAll(/id: '([^']*)'/g), ...vs.slice(vs.indexOf('export const CLOSING_OPTIONS'), vs.indexOf('const FOOTER_OPTIONS')).matchAll(/id: '([^']*)'/g)].map((m) => m[1]))].filter((x) => x !== 'as-is');
ok(ids.length >= 60 && ids.every((id) => (SECTION_PURPOSE[id] || []).length && SECTION_PURPOSE[id].every((t) => PURPOSES.includes(t))), 'every body / closing layout has a purpose tag set');
ok(ids.every((id) => LAYOUT_NOTES[id]), 'LAYOUT_NOTES covers every body / closing id');
const I = (slot, theme, angle) => emailIntents(slot, theme || angle ? { campaign: { theme, angle } } : {}).intents;
ok(I('welcome-6')[0] === 'social_proof' && I('welcome-2')[0] === 'story' && I('welcome-1')[0] === 'offer' && I('welcome-5')[0] === 'education', 'welcome steps');
ok(I('campaign-1', 'Black Friday Sale: 25% off everything')[0] === 'offer', 'sale');
ok(I('campaign-2', 'Holiday Gift Guide')[0] === 'gifting', 'gifting');
ok(I('campaign-3', 'Customer favourites', 'what reviewers say')[0] === 'social_proof', 'proof');
ok(I('campaign-4', 'How to brew the perfect pour-over')[0] === 'education', 'education');
ok(I('campaign-5', 'Meet our founder')[0] === 'story', 'story');
ok(I('campaign-6', 'New flavour drop')[0] === 'product_spotlight' && I('campaign-7', 'Hello', 'just because')[0] === 'product_spotlight', 'spotlight + default');
const rev = ['as-is', 'review-post', 'reviews-story', 'reviews-collage', 'reviews-stars', 'reviews-darkquote'];
const ff = fitFamily(rev, ['offer']); ok(ff.keep.length >= 2 && ff.keep[0] === 'reviews-stars', 'reviews in a sale email: stars first, still 2+ options');
const prod = ['as-is', 'products-offset', 'products-salecard', 'products-guide', 'products-stack', 'edu-options', 'products-ranked'];
ok(JSON.stringify(fitFamily(prod, ['gifting']).keep) === JSON.stringify(['products-guide', 'products-stack']), 'gifting keeps guide + stack');
ok(fitFamily(['as-is', 'FN-POLA', 'FN-CARD'], ['offer']).neutral_only && fitFamily(['as-is', 'FN-POLA', 'FN-CARD'], ['offer']).keep.includes('as-is'), 'none fit -> neutral');
const opts = { 'campaign-1': { products: prod, closing: ['as-is', 'C-TICKET', 'C-SIGNED', 'C-PICKS'], hero: ['as-is', 'H-OVER'] }, 'campaign-2': { products: prod, closing: ['as-is', 'C-TICKET', 'C-SIGNED', 'C-PICKS'] } };
const plans = { 'campaign-1': { campaign: { theme: 'Flash sale: 30% off' } }, 'campaign-2': { campaign: { theme: 'Gift guide for coffee lovers' } } };
const fo = fitOptions(opts, plans);
ok(fo.options['campaign-1'].products.includes('products-salecard') && !fo.options['campaign-1'].products.includes('products-guide') && fo.options['campaign-1'].hero.length === 2, 'pre-filter (hero untouched)');
const ef = enforceFit({ 'campaign-1': { parts: { products: 'products-guide', closing: 'C-TICKET' }, why: 'x' } }, fo.options, fo.intents, [], ['campaign-1', 'campaign-2']);
ok(fo.options['campaign-1'].products.includes(ef.emails['campaign-1'].parts.products) && ef.emails['campaign-1'].parts.products !== 'products-guide' && ef.emails['campaign-1'].parts.closing === 'C-TICKET', 'off-angle pick replaced, fitting pick kept');
ok(['products-guide', 'products-stack'].includes(ef.emails['campaign-2'].parts.products) && ef.fixes.length >= 2, 'Haiku failure -> deterministic best fit');
const ef2 = enforceFit({}, { 'campaign-9': { products: ['products-guide', 'products-stack'] } }, { 'campaign-9': { intents: ['gifting'] } }, [['campaign-8', { products: 'products-guide' }]], ['campaign-9']);
ok(ef2.emails['campaign-9'].parts.products === 'products-stack', 'fallback never repeats the email before');
const vo = validateOrch({ emails: { 'campaign-1': { hero: 'text', parts: { products: 'products-salecard' }, why: ' sale email:  price cards ' } } }, ['campaign-1'], fo.options, [], { 'campaign-1': [] });
ok(vo.ok && vo.emails['campaign-1'].why === 'sale email: price cards', 'why kept');
const pr = orchPrompt({ batch: ['campaign-1'], plans, options: fo.options, scenes: [], heroReady: {}, history: [], brand: 'B', textStyles: {}, intents: fo.intents });
ok(/angle intents \(code\): offer/.test(pr.user) && /"why"/.test(pr.user), 'prompt shows intents and asks why');
const rt = fs.readFileSync('src/design/library/route.js', 'utf8');
ok(/ledgerEnforce\(\{ force: en\.force, options: fitOpts/.test(rt) && /sections: sectionFit/.test(rt), 'route: ledger respects the fitted options; sections reach the image plan');
const dash = fs.readFileSync('src/dashboard/app.js.txt', 'utf8');
ok(/Body sections by angle/.test(dash) && /pack top/.test(dash) && /L1 centring/.test(dash), 'dashboard');

// ---- step 3: Muse swapped in as the only scene / corner model ----
{ const m = await import('../src/design/library/scene-kit.js');
  ok(m.SEEDREAM_MODEL === 'meta/muse-image' && m.IMAGE_MODEL === 'meta/muse-image' && m.REGEN_EST > 0.01 && m.REGEN_EST < 0.015, 'Muse is the one image model, regen estimate ~1.1c');
  const src = fs.readFileSync('src/design/library/scene-kit.js', 'utf8');
  ok((src.match(/model: SEEDREAM_MODEL, prompt/g) || []).length === 3 && !/seedream-5-0-flash/.test(src), 'makeScenes + makeCorners + makePromptCorners all use the single constant'); }
if (fails) { console.error(fails + ' failed'); process.exit(1); }
console.log('t57 v253 OK');
