// t57 v252 (the owner t566u-t571u): Haiku-orchestrated D100 - strict Haiku JSON, factual photo audit (view per image, front only everywhere),
// photo-richness scene count, studio heroes (code-verified uniform ground), Seedream scene plan + light gate, pop-up corner renders,
// image + uniqueness ledgers, text heroes, visual-QA fixes, divider contrast, one-line exit link, collab logo size, gift AI budget.
import fs from 'node:fs';
import { strictCall, sniffB64, sniffMimeBytes, HAIKU_MODEL, HAIKU_MIN_TOKENS } from '../src/design/library/haiku.js';
import { isHeroReady, isBanned, heroCandidates } from '../src/assets/catalogue-adapter.js';
import { scenePromptV2, gateVerdict, SEEDREAM_MODEL, sceneCountFor, settingFor, cornerVerdict, cornerPrompt, STUDIO } from '../src/design/library/scene-kit.js';
import { sceneFor } from '../src/design/library/scene-map.js';
import { ledgerEnforce, canUse, quoteFor, seriesIdx, seriesAngles, GIFT_AI_CAP } from '../src/design/library/orchestrate.js';
import { heroText, textHeroOk, dividerContrastOk } from '../src/design/library/sections.js';
import { applyVisualFixes } from '../src/design/library/fixes.js';
import { POPUP_REMEDIES, OPTOUT_ONE_LINE, libraryPopupTheme } from '../src/design/library/popup.js';
import { cornerCandidates } from '../src/templates/popup/index.js';
import { VISION_MODEL, VISION_FALLBACK } from '../src/vision.js';
let failed = 0;
const ok = (c, m) => { if (c) console.log('ok  ', m); else { failed++; console.error('FAIL', m); } };
const src = (f) => fs.readFileSync(f, 'utf8');

// 1. strict Haiku calls
{
  const bodies = []; let n = 0;
  const fake = async (u, i) => { bodies.push(JSON.parse(i.body)); n++; const content = n === 1 ? '{"a":' : JSON.stringify({ a: 1 }); return { ok: true, status: 200, json: async () => ({ choices: [{ finish_reason: n === 1 ? 'length' : 'stop', message: { content } }], usage: { cost: 0.001 } }) }; };
  const png = btoa(String.fromCharCode(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0));
  const r = await strictCall({ OPENROUTER_API_KEY: 'x' }, { system: 's', content: [{ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + png } }], maxTokens: 500, fetchImpl: fake, validate: (j) => j.a === 1 || 'no a' });
  const b = bodies[0];
  ok(b.model === HAIKU_MODEL && HAIKU_MODEL === 'anthropic/claude-haiku-5.5', 'strict calls go to Haiku 5.5 only');
  ok(b.response_format && b.response_format.type === 'json_object' && b.reasoning && b.reasoning.enabled === false, 'json response_format + reasoning off');
  ok(b.max_tokens >= 12000 && HAIKU_MIN_TOKENS === 12000, 'max_tokens floored at 12k');
  ok(r.json && r.json.a === 1 && r.attempts === 2, 'a truncated reply (finish_reason length) is retried once');
  ok(/^data:image\/png;base64,/.test(b.messages[1].content[0].image_url.url), 'a PNG labelled image/jpeg is re-labelled by mime sniffing');
  ok(sniffB64(png) === 'image/png' && sniffMimeBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])) === 'image/jpeg', 'mime sniff reads magic bytes');
  let m = 0; const bad = async () => { m++; return { ok: true, status: 200, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: '{"x":1}' } }] }) }; };
  const r2 = await strictCall({ OPENROUTER_API_KEY: 'x' }, { system: 's', content: 'c', fetchImpl: bad, validate: (j) => j.a === 1 || 'no a' });
  ok(!r2.json && m === 2 && /invalid reply/.test(r2.error), 'an invalid reply retries once on Haiku, then code defaults take over');
}

// 2. (rebuild) the Haiku photo audit was deleted: the vision labels (src/assets) replace it; see scripts/test-rebuild-assets.mjs

// 3. hero richness: scene count, studio + scene photo checks (code), Seedream prompts, light gates
{
  ok([0, 2, 4, 6, 12].every((b) => sceneCountFor(b) === 6), 'v263: always 6 Muse scenes, whatever the brand photos');
  ok(SEEDREAM_MODEL === 'meta/muse-image', 'one image model (Muse since v253)');
  const p = scenePromptV2({ scene: sceneFor('vitamin c serum') });
  ok(/exactly/i.test(p) && /sharp focus/i.test(p) && /out of focus/i.test(p) && /no people/i.test(p), 'scene prompt: label / logo / text exactly, sharp product, soft background, no people');
  ok(settingFor('face serum', 'on a kitchen counter beside a kettle').source === 'map' && settingFor('coffee', 'on a sunny cafe table with a croissant beside it').source === 'haiku' && settingFor('coffee', 'held by a woman in a cafe').source === 'map', 'Haiku settings are code-checked: no people, beauty never in a kitchen');
  let kitchen = false; for (const t of ['face serum', 'deodorant', 'lip balm', 'bar soap', 'shampoo', 'mascara']) for (let v = 0; v < 6; v++) { const s = sceneFor(t, v); if (/kitchen|counter|pantry|breakfast|dining/i.test(s.scene + ' ' + s.bg)) kitchen = true; }
  ok(!kitchen, 'beauty scenes are never in a kitchen');
  ok(gateVerdict({ looks_good: true, product_recognisable: true, name_badly_wrong: false, setting_fits: true, people: false, added_text: false, product_box: [600, 300, 950, 700], score: 7 }).pass, 'light gate: small blur passes');
  ok(!gateVerdict({ looks_good: true, people: true, product_box: [600, 300, 950, 700] }).pass && !gateVerdict({ looks_good: true }, { place: { ok: true, ncc: 0.85, alt_ncc: 0.2, top: 0.3 } }).pass && !gateVerdict(null).pass, 'gate fails people, a product up in the copy, or an unreadable verdict');
  ok(/pure white/i.test(cornerPrompt()) && /front of pack/i.test(cornerPrompt()) && /EXACTLY/.test(cornerPrompt()), 'pop-up corner render: front of pack, plain white, label exact');
  ok(cornerVerdict({ looks_good: true, front_facing: true, plain_background: true }).pass && !cornerVerdict({ looks_good: true, front_facing: false }).pass, 'corner gate is light but fails a non-front render');
}

// 4. image ledger + uniqueness ledger
{
  // v263: assignHeroes (6 Muse scenes, W2/W8 none, distinct welcome scenes, campaign reuse caps) is asserted in test-t57-v263.mjs
  ok(!canUse({ uses: { 'S:a': [0] } }, 'S:a', 1) && canUse({ uses: { 'S:a': [0] } }, 'S:a', 2) && canUse({ uses: { 'S:a': [0, 9] } }, 'S:a', 20) && !canUse({ uses: { 'S:a': [0, 9, 14] } }, 'S:a', 20), 'canUse (v261): never adjacent, at most 3 uses');
  const k = { ink: '#111111', paper: '#FFFFFF', sand: '#F3EEE6', brand: 'B', bodyStack: 'sans-serif', radius: 8 };
  const options = {}; const force = {};
  for (const s of ['campaign-1', 'campaign-2', 'campaign-3', 'campaign-4']) { options[s] = { closing: ['C1', 'C2', 'C3'], review: ['R1', 'R2'] }; force[s] = { closing: 'C1', review: 'R1' }; }
  const { force: f } = ledgerEnforce({ force, options, history: [] });
  const seq = Object.keys(force);
  ok(seq.every((s, i) => !i || (f[s].closing !== f[seq[i - 1]].closing && f[s].review !== f[seq[i - 1]].review)), 'no body section shared with the email before');
  const cc = {}; for (const s of seq) cc[f[s].closing] = (cc[f[s].closing] || 0) + 1;
  ok(Object.values(cc).every((v) => v <= 2), 'closings used at most twice');
  ok(new Set(seq.map((s) => f[s].closing + '|' + f[s].review)).size === seq.length, 'no two emails share a section set');
  ok(quoteFor({ reviews: [{ quote: '.jdgm-rev{font-size:12px} this review was written on 2024', name: 'x' }] }) === null, 'text-hero quotes are real reviews only');
  const ang = seriesAngles({ campaigns: [{ row: { theme: 'Holiday gifting', angle: 'gift guide' } }] });
  ok(ang.length === 9 && ang[8].slot === 'campaign-1' && /Holiday/.test(ang[8].angle), 'the scene plan sees every email angle upfront');
  ok(GIFT_AI_CAP === 0.15, 'gift AI budget cap is $0.15');
}

// 5. text heroes
{
  const k = { ink: '#111111', paper: '#FFFFFF', sand: '#F3EEE6', pop: '#E8452C', popInk: '#FFFFFF', brand: 'B', bodyStack: 'sans-serif', radius: 8, ob: { amount: '15% off' } };
  const ctx = { k, t: { url: 'https://b.test' }, origin: 'https://app.test', cat: { products: [] } };
  for (const st of ['T-HEADLINE', 'T-OFFER', 'T-QUOTE', 'T-STAT', 'T-LETTER']) {
    let h = ''; try { h = heroText(ctx, { text_style: st, headline: 'Hello there', sub: 'A short line', cta: 'Shop Now', href: '#', text_quote: { quote: 'Lovely stuff, I buy it every month for the whole family.', name: 'Anonymous' }, text_stat: { rating: 4.8, count: 1200 } }); } catch (e) { h = 'ERR ' + e.message; }
    ok(/data-text-hero="1"/.test(h) && /text-align:center/.test(h) && /Shop Now/.test(h), st + ' renders centred with logo, headline and button');
  }
  ok(/data-hero="T-HEADLINE"/.test(heroText(ctx, { text_style: 'T-STAT', headline: 'H', cta: 'Shop Now', href: '#', text_stat: null })), 'a stat hero with no real stats falls back to the headline style');
  ok(!textHeroOk('T-OFFER', {}) && textHeroOk('T-LETTER'), 'offer hero only with a real offer');
}

// 6. visual QA fixes, dividers, pop-up, gift page
{
  const plan = { sections: [{ type: 'hero', variant: 'H-A', image: 'x' }, { type: 'transition', kind: 'slant' }] };
  const r = applyVisualFixes(plan, [{ id: 'Q2', severity: 'blocking', fix: 'button_fit' }, { id: 'H1', severity: 'blocking', fix: 'text_hero' }, { id: 'Q5', severity: 'blocking', fix: 'logo_dark' }, { id: 'Q3', severity: 'blocking', fix: 'other' }, { id: 'Q1', severity: 'minor', fix: 'copy_short' }], {}, { textOk: () => true }); // v260: the validator allows a text hero here (a campaign within the caps)
  ok(!plan.qa_cta_short && plan.sections[0].text_style === 'T-HEADLINE' && !plan.logo_filter && ['Q2', 'Q5'].every((id) => r.flagged.some((x) => x.id === id)), 'v263: Haiku button-fit and logo-colour findings are flagged only (code measures layout and logo contrast); the hero finding still maps to a fix');
  ok(r.flagged.some((x) => x.id === 'Q3') && !plan.qa_blurb_short, 'unfixable issues are flagged; minor ones ignored');
  ok(/HERO logo and the FOOTER logo/.test(src('src/design/library/review.js')), 'Haiku QA checks hero and footer logo visibility');
  ok(!dividerContrastOk('#FFFFFF', '#F3EEE6') && !dividerContrastOk('#FFFFFF', '#FAFAFA') && dividerContrastOk('#FFFFFF', '#1C1C1C') && dividerContrastOk('#F3EEE6', '#E8452C'), 'dividers only where the two section colours clearly contrast');
  ok(/S\.dividerContrastOk\(prevBottom, topBg\)/.test(src('src/design/library/assemble.js')), 'auto dividers use the contrast threshold');
  ok(POPUP_REMEDIES.every((x) => !x.narrow) && /white-space:nowrap!important/.test(OPTOUT_ONE_LINE), '"No thanks, I\u2019d rather pay full price" always stays on one line');
  const th = libraryPopupTheme({ theme: { products: [{ title: 'Pasta', image: 'https://c/side.jpg' }] }, brand_name: 'A' }, { cornerPool: ['https://c/front.jpg'], cornerOnly: true });
  const cc = cornerCandidates(th);
  ok(cc.length === 1 && /front\.jpg/.test(cc[0].src), 'an audited pop-up never falls back to the store gallery (side shots)');
  ok(/every collab logo the same size as YOUR_AGENCY_NAME's/.test(src('templates/page.js.txt')) && !/collab logo renders at the same VISUAL size/.test(src('templates/page.njk')), 'gift page sizes the collab logo to the YOUR_AGENCY_NAME logo (v264: one script in page.js.txt)');
}

// 7. regressions + model scope
{
  /* rebuild: removed (old filename / title / audit / second-ranker rule deleted; the vision labels decide) */
  const page = src('src/design/library/page.js');
  ok(/Math\.min\(1\.6, 0\.84 \/ fill\)/.test(page) && !/Math\.min\(2\.2/.test(page), 'packshot zoom capped at 1.6');
  ok(VISION_MODEL === 'anthropic/claude-haiku-5.5' && !VISION_FALLBACK, 'vision is Haiku with no fallback');
  const d100 = ['src/vision.js', 'src/design/library/haiku.js', 'src/assets/vision-labels.js', 'src/design/library/scene-kit.js', 'src/design/library/orchestrate.js', 'src/design/library/director.js', 'src/design/library/review.js'].map((f) => src(f).split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n')).join('\n');
  ok(!/['"]anthropic\/claude-sonnet|['"]google\/gemini/.test(d100), 'no Sonnet or Gemini model ids in the D100 model paths');
  const route = src('src/design/library/route.js');
  ok(/runAssets\(/.test(route) && /makeScenes\(/.test(route) && /makeCorners\(/.test(route) && /orchestrate\(env/.test(route) && /assignHeroes\(/.test(route) && /ledgerEnforce\(/.test(route) && /budgetAllow/.test(route) && /SPEND_KEY/.test(route), 'route wires audit, scenes, corners, orchestrator, ledgers and the gift budget');
  ok(!/LIB_RENDER_PAGES\s*[:=]|LIB_POPUP_PARALLEL\s*[:=]/.test(src('scripts/make-mcp-deploy.mjs')), 'deploy never sets LIB_RENDER_PAGES / LIB_POPUP_PARALLEL');
  ok(/imgPlanCard/.test(src('src/dashboard/app.js.txt')) && /B = /.test(src('src/dashboard/app.js.txt')), 'dashboard image-plan card shows B, AI count and spend');
}
if (failed) { console.error(failed + ' failed'); process.exit(1); }
console.log('t57 v252: all ok');
