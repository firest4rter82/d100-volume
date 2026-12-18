// t56 (the owner t405u/t406u) MVP upgrade. Offline: no model or image calls (fetch is faked).
import assert from 'node:assert';
import { trackStuck, RERENDER_FUTILE, FUTILE_RETRY_CAP } from '../src/design/library/selfqa.js';
import { enforceSeries, seriesHistory, seriesSameness } from '../src/design/library/series.js';
import { validatePicks, directorPrompt, directLayouts, DIRECTOR_MODEL } from '../src/design/library/director.js';
import { siteGuard, fitsSite, repairOffBrand, offBrandColours, fidelityNotes } from '../src/design/library/brand-fidelity.js';
import { kitNeeds, attachKit, judge, KIT_MODEL, sceneId } from '../src/design/library/image-kit.js';
import fs from 'node:fs';
import { redundancyHits, ANGLE_RULES, aiRewritePrompt } from '../src/calendar-angles.js';
import { campaignCopyMessages } from '../src/design/library/campaign-copy.js';
import { icpPrompt } from '../src/brand-intel.js';
const ok = (c, m) => { assert.ok(c, m); console.log('ok - ' + m); };
const kv = (m) => ({ get: async (k) => (k in m ? m[k] : null) });

// 1. switches: the six feature switches (variety, accuracy, director, kit, preflight, calendar) are gone: those paths always run
ok(!fs.existsSync('src/design/library/flags.js') && fs.existsSync('src/pipeline.js'), 'no feature-switch module');

// 2. retry cap for gates a re-render cannot fix
{
  const tr = {}; const g = (failed) => ({ failed, checks: Object.fromEntries(failed.map((x) => [x, { reasons: ['same reason'] }])) });
  let r = trackStuck(tr, g(['product_image_match', 'text_collision']));
  ok(!r.stuck.length && r.live.length === 2, 'first render: nothing capped');
  // v232 (t466u): a gate that fails the same way twice is a no-progress retry, so the loop stops and keeps the best render
  r = trackStuck(tr, g(['product_image_match', 'text_collision']));
  ok(r.stuck.includes('text_collision') && (r.no_progress || []).includes('text_collision'), 'same gate failing the same way twice: no progress, stop retrying');
  const tr2 = {};
  trackStuck(tr2, g(['product_image_match']));
  const r2 = trackStuck(tr2, g(['product_image_match']));
  ok(r2.stuck.includes('product_image_match') && !r2.live.length, 'a futile gate that repeats is capped and the loop stops');
  ok(RERENDER_FUTILE.includes('product_identity') && !RERENDER_FUTILE.includes('text_collision'), 'only gates a re-render cannot change are capped');
  const loop = fs.readFileSync('src/design/library/loop.js', 'utf8');
  ok(/trackStuck\(/.test(loop) && /needs_look: !best.gates.pass/.test(loop) && /capped: true/.test(loop), 'loop stops on capped gates and marks the email needs_look');
  const app = fs.readFileSync('src/dashboard/app.js.txt', 'utf8');
  ok(/function sqCard/.test(app) && /Auto-QA notes/.test(app), 'dashboard lists every email that still fails QA');
}

// 3. series-wide anti-repeat over 4 campaign batches (15 campaigns)
{
  const heroes = ['as-is', 'H-OVER', 'H-SPLIT', 'H-EDIT', 'H-ARCH', 'H-PANEL', 'H-CARD', 'H-POLA', 'H-WORD', 'H-GRADIENT', 'H-FRAME', 'H-STRIP', 'H-CIRCLES', 'H-SCRIPT', 'H-PODIUM', 'H-FLY', 'H-WAVE'];
  const footers = ['as-is', 'F-WORD', 'F-LINED', 'F-BOXES', 'F-WATERMARK', 'F-PRESS'];
  const closings = ['as-is', 'C-STATEMENT', 'C-BAND', 'C-PICKS', 'C-CATS', 'C-PHOTO', 'C-PODIUM'];
  const opt = () => ({ hero: heroes, footer: footers, closing: closings, header: ['as-is', 'HEAD-PILL', 'HEAD-RULE', 'HEAD-MIX'], divider: ['auto', 'wave', 'dots'] });
  let stored = { 'welcome-1': { hero: 'as-is', footer: 'as-is', closing: 'as-is' }, 'welcome-2': { hero: 'H-EDIT', footer: 'F-LINED', closing: 'C-STATEMENT' } };
  const batches = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15]];
  for (const b of batches) {
    const slots = b.map((n) => `campaign-${n}`);
    const options = Object.fromEntries(slots.map((s) => [s, opt()]));
    // a lazy director that always wants the same hero / footer
    const force = Object.fromEntries(slots.map((s) => [s, { hero: 'H-OVER', footer: 'F-WORD', closing: 'C-BAND' }]));
    const hist = seriesHistory(stored, slots);
    ok(hist.every(([s]) => !slots.includes(s)), `batch ${b[0]}: history holds only earlier emails (${hist.length})`);
    const en = enforceSeries({ force, ranked: {}, options, history: hist });
    stored = { ...stored, ...en.force };
  }
  const camps = Object.entries(stored).filter(([s]) => /^campaign-/.test(s));
  const hs = camps.map(([, p]) => p.hero);
  ok(camps.length === 15 && new Set(hs).size === 15, `15 campaigns over 4 batches get 15 different heroes (${new Set(hs).size})`);
  ok(!hs.includes('H-EDIT'), 'a hero already used in a welcome email is not reused while unused ones exist');
  const ordered = camps.sort((a, b) => +a[0].split('-')[1] - +b[0].split('-')[1]);
  ok(ordered.every(([, p], i) => !i || (p.footer !== ordered[i - 1][1].footer && p.closing !== ordered[i - 1][1].closing)), 'no two campaigns in a row share a footer or closing');
  const sm = seriesSameness(Object.entries(stored));
  ok(sm.pass && sm.distinct_heroes >= 15, 'series uniqueness QA passes on the enforced series');
  const bad = seriesSameness([['campaign-1', { hero: 'H-OVER', footer: 'F-WORD', closing: 'C-BAND', 'products': 'products-grid3' }], ['campaign-2', { hero: 'H-OVER', footer: 'F-WORD', closing: 'C-BAND', 'products': 'products-grid3' }], ['campaign-3', { hero: 'H-OVER' }]]);
  ok(!bad.pass && bad.issues.some((x) => /H-OVER used 3x/.test(x)) && bad.issues.some((x) => /same body sections/.test(x)) && bad.issues.some((x) => /share the footer/.test(x)), 'uniqueness QA catches repeated heroes, identical bodies and back-to-back footers');
  // the director's ranked choice wins when it is unused
  const en2 = enforceSeries({ force: { 'campaign-1': { hero: 'H-OVER' } }, ranked: { 'campaign-1': { hero: ['H-OVER', 'H-ARCH'] } }, options: { 'campaign-1': opt() }, history: [['campaign-0', { hero: 'H-OVER' }]] });
  ok(en2.force['campaign-1'].hero === 'H-ARCH' && en2.adjusted.length, 'a used hero is replaced by the director\'s next ranked choice');
}

// 4. director: ranked heroes, series history, site notes + screenshot
{
  const options = { 'campaign-5': { hero: ['as-is', 'H-OVER', 'H-ARCH'], footer: ['as-is', 'F-WORD'] }, 'welcome-1': { hero: ['as-is', 'H-OVER'] } };
  const v = validatePicks({ slots: { 'campaign-5': { hero: ['H-NOPE', 'H-ARCH', 'H-OVER'], footer: 'F-WORD', why: 'travel' }, 'welcome-1': { hero: 'H-OVER' } } }, options);
  ok(v.force['campaign-5'].hero === 'H-ARCH' && v.ranked['campaign-5'].hero.join() === 'H-ARCH,H-OVER' && v.rejected.some((x) => /H-NOPE/.test(x)) && !v.force['welcome-1'], 'ranked hero lists are validated; unknown ids dropped; W1 kept');
  const plans = { 'campaign-5': { campaign: { theme: 'Bring it everywhere', angle: 'travel' }, kit: { scene: 'https://x/s.png' }, sections: [{ type: 'hero', headline: 'Go' }] } };
  const pr = directorPrompt({ plans, options, brand: 'Ridge', siteNotes: 'Forbidden accents: #FF5E5E (red)', history: [['campaign-1', { hero: 'H-EDIT', footer: 'F-LINED' }]], hasSiteImage: true });
  ok(/WHOLE series/.test(pr.system) && /campaign-1: hero H-EDIT/.test(pr.system) && /Forbidden accents/.test(pr.system) && /screenshot is attached/.test(pr.system) && /bespoke AI scene/.test(pr.user), 'prompt carries series history, website notes, screenshot and kit scenes');
  ok(DIRECTOR_MODEL === 'anthropic/claude-haiku-5.5', 'v252: no Sonnet anywhere (director constant is Haiku)');
  let sent = null;
  const fake = async (u, o) => { sent = JSON.parse(o.body); return { ok: true, json: async () => ({ usage: { cost: 0.01 }, choices: [{ message: { content: JSON.stringify({ slots: { 'campaign-5': { hero: ['H-OVER'], footer: 'F-WORD' } } }) } }] }) }; };
  const d = await directLayouts({ OPENROUTER_API_KEY: 'test' }, { plans, options, brand: 'Ridge', history: [], siteImage: { b64: 'AAAA', mime: 'image/jpeg' }, fetchImpl: fake });
  ok(d.ok && Array.isArray(sent.messages[1].content) && sent.messages[1].content[1].image_url.url.startsWith('data:image/jpeg;base64,'), 'the homepage screenshot is sent to the director as an image');
  const route = fs.readFileSync('src/design/library/route.js', 'utf8');
  ok(/seriesHistory\(stored/.test(route) && /enforceSeries\(/.test(route) && /seriesSameness\(/.test(route) && /ledgerEnforce\(/.test(route), 'route wires history, enforcement, uniqueness QA and the v252 uniqueness ledger');
}

// 5. website accent fidelity (Ridge red)
{
  const k = { paper: '#FCFBF6', ink: '#111111', pop: '#111111', dominant: '#5B6B3A', brandPrimary: '#5B6B3A', displayAccent: null, sitePalette: { dominant: '#5B6B3A', ink: '#111111', bg: '#FCFBF6' } };
  const theme = { colors: { accent: '#FF5E5E', primary: '#5B6B3A' }, home_palette: { swatches: ['#5B6B3A', '#FF5E5E', '#FCFBF6'] } };
  const g = siteGuard(k, theme);
  ok(g.banned.includes('#FF5E5E') && !g.allowed.includes('#FF5E5E'), 'an unverified scraped sale red is banned even when the screenshot histogram saw it');
  ok(!fitsSite('#E53935', g) && fitsSite('#6B7B45', g) && fitsSite('#222222', g), 'reds are off-brand on an olive site; olive shades and neutrals are fine');
  const plan = { sections: [{ type: 'hero', accent: '#FF5E5E', bg: '#FF0000' }, { type: 'callout', sticker: '#E53935', items: [{ product: 'PRD-01', swatch: '#C62828' }] }] };
  ok(offBrandColours(plan, g).length === 2, 'two off-brand accents found (section ground and product swatch left alone)');
  const fx = repairOffBrand(plan, g, k);
  ok(fx.length === 2 && plan.sections[0].accent === '#5B6B3A' && plan.sections[1].items[0].swatch === '#C62828' && plan.sections[0].bg === '#FF0000', 'off-brand accents replaced with the site colour; swatches and grounds untouched');
  ok(/Forbidden accents/.test(fidelityNotes(k, theme)) && /green/.test(fidelityNotes(k, theme)), 'director notes name the site colours and the forbidden accent');
  const loop = fs.readFileSync('src/design/library/loop.js', 'utf8');
  ok(/repairOffBrand\(plan, guard/.test(loop) && /brand_accent:/.test(loop), 'every email is colour-checked against the site before its first render and reported');
}

// 6. image kit: one batch per brand, Nano Banana 3, campaign scenes on heroes only, reused across emails
{
  ok(KIT_MODEL === 'google/gemini-3.1-flash-lite-image', 'kit scene model is Gemini 3.1 Flash-Lite Image (t445u; was Nano Banana 3)');
  const cat = { brand: 'Ridge', products: [{ id: 'PRD-01', name: 'Ridge Wallet', photos: [{ url: 'https://c/w.jpg', kind: 'packshot' }] }], lifestyle: [] };
  const mk = (n, theme, angle) => [`campaign-${n}`, { campaign: { theme, angle, product_id: 'PRD-01' }, sections: [{ type: 'hero', image: 'https://c/w.jpg', image_id: 'PRD-01-1' }, { type: 'products-grid3', items: [{ product: 'PRD-01', image: 'https://c/w.jpg' }] }] }];
  const plans = Object.fromEntries([mk(1, 'Bring Ridge everywhere', 'travel: airport security in 5 seconds'), mk(2, 'Gift guide', 'holiday gifts for him'), mk(3, 'Restock', 'back in stock'), mk(4, 'Founder note', 'why we started')]);
  const need = kitNeeds({ plans, cat, k: { paper: '#ffffff', ink: '#111111' }, existing: [], max: 8, sceneMax: 6, extras: true });
  const scenes = need.items.filter((x) => x.kind === 'scene');
  ok(scenes.length >= 1 && scenes.length <= 2 && scenes[0].ref === 'https://c/w.jpg' && /Moment:/.test(scenes[0].prompt) && /faces included/.test(scenes[0].prompt) && !/no faces/.test(scenes[0].prompt), `campaign scenes use the real packshot as reference (${scenes.map((x) => x.slot)})`);
  ok(scenes.every((x) => /real shape, colours and packaging/.test(x.prompt) && /own label/.test(x.prompt)), 'scene prompts keep the real product (t61 in-use moments)');
  ok(sceneId('campaign-1', plans['campaign-1'][1] ? {} : plans['campaign-1'].campaign) !== sceneId('campaign-1', { theme: 'x' }), 'a new angle gets a new scene id (never reuses an old angle\'s scene)');
  const again = kitNeeds({ plans, cat, k: {}, existing: need.items.map((x) => ({ id: x.id, kind: x.kind, ok: true })), max: 8, sceneMax: 6, extras: true });
  ok(!again.items.length, 'nothing is made twice: the next batch reuses the kit');
  ok(judge('scene', { same_product: true, label_changed: false, added_text: false, product_fully_visible: true, looks_real: true }).ok && !judge('scene', { same_product: true, label_changed: true }).ok && !judge('scene', { same_product: true, label_changed: false, added_text: true }).ok, 'a scene with a changed label or added text is rejected');
  const assets = scenes.map((x) => ({ id: x.id, kind: 'scene', ok: true, url: `https://kit/${x.id}.png`, slot: x.slot }));
  const before = cat.lifestyle.length;
  attachKit(plans, cat, assets);
  const sl = scenes[0].slot;
  const hero = plans[sl].sections[0];
  ok(hero.image === `https://kit/${scenes[0].id}.png` && /^AI-KIT-/.test(hero.image_id) && hero.edge === null, 'the scene becomes that campaign\'s hero photo');
  ok(plans[sl].sections[1].items[0].image === 'https://c/w.jpg' && cat.lifestyle.length === before, 'product cards keep the real packshot; scenes never enter the photo pool');
  // one batch, reused: patterns for the whole calendar are made with the first batch; other emails borrow scenes; rotation by series position
  const wplans = { 'welcome-2': { sections: [{ type: 'hero' }] }, 'welcome-3': { sections: [{ type: 'hero' }] } };
  const wn = kitNeeds({ plans: wplans, cat, k: {}, existing: [], max: 12, extras: true, sceneMax: 6, calendar: [{ theme: 'Valentine\'s Day', angle: 'for him' }, { theme: 'Christmas gifting', angle: 'stocking' }] });
  ok(wn.items.some((x) => x.kind === 'pattern'), 'occasion patterns for the whole calendar are made in the first (welcome) batch');
  const other = plans['campaign-3'];
  ok(!other.kit.reuse_scene && other.sections[0].image === 'https://c/w.jpg', 'an email without its own scene never borrows another email scene (v249); its hero keeps the real photo');
  const b1 = { 'campaign-1': { campaign: {}, sections: [{ type: 'hero' }] } }, b2 = { 'campaign-5': { campaign: {}, sections: [{ type: 'hero' }] } };
  const backs = [1, 2, 3].map((n) => ({ id: `backdrop-${n}`, kind: 'backdrop', ok: true, url: `https://kit/b${n}.png` }));
  attachKit(b1, { lifestyle: [] }, backs); attachKit(b2, { lifestyle: [] }, backs);
  ok(b1['campaign-1'].kit.backdrop !== b2['campaign-5'].kit.backdrop, 'batches do not restart the backdrop rotation (campaign-1 and campaign-5 differ)');
  const vs = fs.readFileSync('src/design/library/variety.js', 'utf8');
  ok(/kitScene: plan.kit && plan.kit.reuse_scene/.test(vs), 'closing photo layout can use a reused scene');
}
// 7. DeepSeek copy: specific ICP, distinct angles across 15 sends, copy that knows the rest of the series
{
  const rows = [{ date: '2027-01-05', theme: 'Airport security made easy', angle: 'travel', hook: 'the TSA tray moment with one card slot' }, { date: '2027-01-12', theme: 'Airport security made easy', angle: 'travel tips', hook: 'TSA tray moment again' }, { date: '2027-01-19', theme: 'Gift for dad', angle: 'birthday', hook: 'the wallet he will not lose' }];
  const rh = redundancyHits(rows);
  ok(rh.length === 1 && rh[0].i === 1 && /repeats the idea/.test(rh[0].reasons[0]), 'a send that repeats an earlier idea is flagged for the rewrite');
  ok(/15 sends = 15 different ideas/.test(ANGLE_RULES) && /stay clear of these ideas/.test(aiRewritePrompt({ month: 'January', hits: rh, rows })), 'calendar rules and rewrite prompt keep the 15 ideas apart');
  const msgs = campaignCopyMessages({ brand_intel: {}, theme: {} }, { brand: 'Ridge', products: [], trust: [] }, [{ slot: 'campaign-1', row: rows[0], fields: {}, formats: {} }], [{ slot: 'campaign-1', row: rows[0] }, { slot: 'campaign-3', row: rows[2] }]);
  ok(/OTHER SENDS IN THIS SERIES/.test(msgs[1].content) && /Gift for dad/.test(msgs[1].content) && !/- 2027-01-05/.test(msgs[1].content), 'copy prompt lists the other sends of the series (not this one)');
  ok(/SPEAK TO ONE PERSON/.test(msgs[0].content) && /NO FILLER/.test(msgs[0].content), 'copy prompt asks for direct, specific, filler-free copy');
  const icp = icpPrompt({ brand: 'Ridge', url: '', about: '', products: [], reviews: [], faqs: [] });
  ok(/never generic/.test(icp[0].content) && /busy professionals/.test(icp[0].content), 'ICP prompt bans demographic filler');
}
console.log('t56 mvp: all passed');
