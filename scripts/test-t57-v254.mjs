// t57 v254: DeepSeek picks AI scene settings from brand identity + ICP; code hard-blocks clear mismatches
import fs from 'node:fs';
import { detectKind, resolveScene, chooseSettings, blockReason, clashOf, safeFor, SAFE, BATH, KITCHENISH, SETTING_SYSTEM, settingPrompt, isLow, fieldReason, preflightScene, guideCheck, DEFAULT_MOOD } from '../src/design/library/scene-setting.js';
import { failTypes, applySettings, scenePromptV2, guideFor, GUIDE_LOW, CTA_SAFE_TOP, CTA_SAFE_TOP_LOW, gateVerdict, settingClash, settingCtx } from '../src/design/library/scene-kit.js';
import { GUIDE } from '../src/design/library/hero-seedream.js';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } };

// Joe Coffee Honey Oat Latte, store type "Skincare"
const joe = { name: 'Honey Oat Latte', description: 'Cold oat milk latte with espresso and a touch of honey, ready to drink in a can.', identity: 'Joe Coffee is a New York coffee roaster serving busy city coffee lovers.', storeType: 'Skincare' };
ok(detectKind(joe).kind === 'coffee', 'detected as coffee from name / description / brand, not the Skincare tag');
ok(detectKind({ name: 'Serum', storeType: 'Skincare' }).kind === 'beauty' && detectKind({ name: 'Mystery item' }).kind === 'other', 'beauty / other still detected');
ok(detectKind({ name: 'Voyager Toddler Milk Organic Whole Milk Powder Travel Sachets', identity: 'organic baby and toddler nutrition' }).kind !== 'beauty', 'Voyager is edible');
const bad = resolveScene({ info: joe, ds: { category: 'beauty', setting: 'on a marble bathroom vanity beside a folded towel, in soft light.', placement: 'normal' }, variant: 0 });
ok(bad.source === 'rule' && /bathroom/.test(bad.blocked || '') && !BATH.test(bad.scene + ' ' + bad.bg) && /caf|kitchen|desk|windowsill/i.test(bad.scene), 'mocked DeepSeek bathroom answer is blocked, falls back to a cafe / kitchen / desk');
const good = resolveScene({ info: joe, ds: { category: 'coffee', setting: 'on a sunlit kitchen windowsill beside a ceramic mug and a small plant, in warm morning light.', bg: 'a softly blurred bright kitchen', placement: 'normal' } });
ok(good.source === 'deepseek' && /kitchen windowsill/.test(good.scene) && !good.low && good.kind === 'coffee', 'a valid kitchen pick is kept');
ok(resolveScene({ info: joe, ds: { setting: 'on a sandy beach blanket in the park at sunset, in warm light.' } }).source === 'rule', 'coffee on a park blanket is not allowed (coffee shop / kitchen / desk only)');
ok(resolveScene({ info: joe, ds: { setting: 'on a wooden desk beside a laptop, in soft light.' } }).source === 'deepseek', 'coffee at a desk is fine');
// Voyager: kitchen / outdoor table fine, park blanket fine but LOW
const voy = { name: 'Voyager Toddler Milk Organic Whole Milk Powder Travel Sachets', description: 'Organic whole milk powder for toddlers.', identity: 'Parents of toddlers who travel', storeType: 'Baby' };
ok(resolveScene({ info: voy, ds: { setting: 'on a light kitchen counter with a glass of milk beside the pack, in bright daylight.' } }).source === 'deepseek', 'Voyager in a kitchen');
const ot = resolveScene({ info: voy, ds: { setting: 'on a sunlit outdoor wooden table with a glass of milk beside the pack, in warm light.' } });
ok(ot.source === 'deepseek' && !ot.low, 'Voyager on an outdoor table');
const pb = resolveScene({ info: voy, ds: { setting: 'on a picnic blanket in a park with a glass of milk beside the pack, in warm afternoon light.', placement: 'low' } });
ok(pb.source === 'deepseek' && pb.low === true, 'park blanket is accepted and flagged LOW');
ok(isLow('on a picnic blanket in a park', 'normal') && isLow('on a table', 'low') && !isLow('on a kitchen counter', 'normal'), 'low = park words or the placement flag');
ok(resolveScene({ info: voy, ds: { setting: 'on the edge of a bathtub with a towel beside the pack, in soft light.' } }).source === 'rule', 'baby milk in a bathroom blocked');
// beauty
const kaia = { name: 'Charcoal Deodorant', description: 'Natural aluminum-free deodorant stick.', identity: 'natural body care', storeType: 'Deodorant' };
ok(resolveScene({ info: kaia, ds: { setting: 'on a light kitchen counter beside a bowl of fruit, in soft light.' } }).source === 'rule' && !KITCHENISH.test(resolveScene({ info: kaia, ds: { setting: 'on a light kitchen counter beside a bowl of fruit, in soft light.' } }).scene), 'beauty in a kitchen blocked, falls back to a bathroom setting');
ok(resolveScene({ info: kaia, ds: { setting: 'on a marble bathroom vanity beside the sink, in soft morning light.' } }).source === 'deepseek', 'beauty at a vanity kept');
ok(resolveScene({ info: joe, ds: { setting: 'on a bar with a person holding the can, in soft light.' } }).blocked.includes('people'), 'people blocked');
// failures never break: no DeepSeek, bad JSON, throwing call
const prods = [{ name: joe.name, description: joe.description, storeType: 'Skincare' }, { name: voy.name, description: voy.description, storeType: 'Baby' }, { name: kaia.name, description: kaia.description, storeType: 'Deodorant' }];
for (const [label, call] of [['no key', null], ['null json', async () => ({ json: null, error: 'bad', cost: 0 })], ['throws', async () => { throw new Error('boom'); }], ['wrong shape', async () => ({ json: { scenes: 'x' }, cost: 0 })]]) {
  const r = await chooseSettings({}, { brand: 'Joe Coffee', identity: joe.identity, icp: 'busy city coffee lovers', scenes: prods }, call ? { call } : {});
  ok(r.scenes.length === 3 && r.scenes.every((x) => x.source === 'rule') && !BATH.test(r.scenes[0].scene) && !BATH.test(r.scenes[1].scene) && !KITCHENISH.test(r.scenes[2].scene) && /caf|kitchen|desk/i.test(r.scenes[0].scene) && r.error, 'fallback (' + label + '): safe default per detected kind');
}
// one batched call with all three scenes, correct mapping, cost reported
let calls = 0, seen = '';
const r3 = await chooseSettings({}, { brand: 'Joe Coffee', identity: joe.identity, icp: 'busy city coffee lovers', scenes: prods }, { call: async ({ system, user }) => { calls++; seen = user; return { cost: 0.0004, json: { scenes: [
  { i: 0, category: 'beauty', setting: 'on a marble bathroom vanity top beside a towel, in soft light.' },
  { i: 1, category: 'food', setting: 'on a picnic blanket in a park beside a glass of milk, in warm light.', placement: 'low' },
  { i: 2, category: 'beauty', setting: 'on a white bathroom sink beside a folded towel, in soft daylight.' }] } }; } });
ok(calls === 1 && r3.cost === 0.0004 && /Skincare/.test(seen) && /busy city coffee lovers/.test(seen) && /IDENTITY/.test(seen), 'one DeepSeek call for the whole gift, with identity, ICP and the store tag as context');
ok(r3.scenes[0].source === 'rule' && /caf|kitchen|desk/i.test(r3.scenes[0].scene) && r3.scenes[1].low === true && r3.scenes[2].source === 'deepseek', 'mixed batch: latte bathroom blocked, Voyager park kept low, beauty vanity kept');
ok(/NEVER in a bathroom/.test(SETTING_SYSTEM) && /kitchen windowsill/.test(SETTING_SYSTEM) && /"low"/.test(SETTING_SYSTEM) && /NEVER a kitchen/.test(SETTING_SYSTEM) && /least reliable/.test(SETTING_SYSTEM), 'the owner rules are in the prompt');
ok(!SAFE.coffee.concat(SAFE.drink, SAFE.food).some((x) => BATH.test(x.scene + ' ' + x.bg)) && safeFor('beauty').scene && !KITCHENISH.test(safeFor('beauty', 1).scene), 'safe defaults honour the rules');
// planScenes end to end with a mocked DeepSeek (Haiku plan offline -> deterministic default products)
{ const out = [{ pick: { url: 'u1', product: 'Honey Oat Latte', type: 'Skincare', id: 'p1' }, covers: ['welcome-1'], scene: null }];
  const cat = { products: [{ id: 'p1', description: joe.description, type: 'Skincare' }] };
  const st = await applySettings({}, out, { brand: 'Joe Coffee', identity: joe.identity, icp: 'coffee lovers', cat }, { call: async () => ({ cost: 0.0003, json: { scenes: [{ i: 0, category: 'beauty', setting: 'on the edge of a clean white bathroom sink beside a folded towel, in soft daylight.' }] } }) });
  ok(out[0].scene.source === 'rule' && !BATH.test(out[0].scene.scene) && /caf|kitchen|desk/i.test(out[0].scene.scene) && st.cost === 0.0003, 'applySettings (planScenes): Joe Coffee Honey Oat Latte (store type Skincare) never gets a bathroom');
  const out2 = [{ pick: { url: 'u1', product: 'Honey Oat Latte', type: 'Skincare', id: 'p1' }, covers: [], scene: null }];
  await applySettings({}, out2, { cat }, { call: async () => { throw new Error('down'); } });
  ok(out2[0].scene.source === 'rule' && !BATH.test(out2[0].scene.scene), 'DeepSeek down: still a safe coffee setting'); }
// gate / placement for the low setting
ok(guideFor({ low: true }).maxHFrac === GUIDE_LOW.maxHFrac && guideFor({ low: true }).bottomFrac > GUIDE.bottomFrac && guideFor({ low: false }) === GUIDE && GUIDE_LOW.maxHFrac < GUIDE.maxHFrac, 'low setting uses a smaller, lower layout guide');
ok(CTA_SAFE_TOP_LOW > CTA_SAFE_TOP, 'low setting has a stricter CTA-safe line');
const good8 = { looks_good: true, product_recognisable: true, name_badly_wrong: false, people: false, added_text: false, score: 8 };
const m = { ok: true, ncc: 0.85, alt_ncc: 0.2, top: 0.52 };
ok(gateVerdict(good8, { place: m }).pass && !gateVerdict(good8, { place: m, minTop: CTA_SAFE_TOP_LOW }).pass, 'a pack at 52% passes normally but fails the stricter low-setting line');
ok(gateVerdict(good8, { place: { ...m, top: 0.6 }, minTop: CTA_SAFE_TOP_LOW }).pass, 'a pack at 60% passes the low line');
ok(/70% down/.test(scenePromptV2({ scene: { scene: 'on a picnic blanket.', bg: 'x', low: true } })) && /60% down/.test(scenePromptV2({ scene: { scene: 'on a table.', bg: 'x' } })), 'prompt: low scenes ask for a lower pack');
ok(settingClash('drink', 'on a bathroom sink') && settingClash('coffee', 'on a vanity') && settingClash('beauty', 'on a kitchen counter') && !settingClash('food', 'on a kitchen counter') && !settingClash('beauty', 'on a bathroom vanity') && !settingClash('other', 'bathroom'), 'gate clash rule: edible + bath words, beauty + kitchen words');
ok(!gateVerdict(good8, { clash: settingClash('coffee', 'on a bathroom sink') }).pass, 'gate fails a clash');
const sk = fs.readFileSync('src/design/library/scene-kit.js', 'utf8');
ok(/chooseSettings\(env/.test(sk) && !/settingFor\(category \+/.test(sk) && /guides\[sl\.pick\.url \+ \(sl\.scene\.low/.test(sk) && /minTop: x\.sl\.scene\.low/.test(sk), 'wired into planScenes + makeScenes (low guide, low line)');
const ss = fs.readFileSync('src/design/library/scene-setting.js', 'utf8');
ok(/MODEL, PROVIDER_PREF/.test(ss) && !/FALLBACK_MODELS|chatWorkersAI|claude|gemini|sonnet/i.test(ss), 'DeepSeek only, no fallback model');
ok(settingCtx({ brand_name: 'B', theme: { description: 'We roast coffee.' }, brand_intel: { icp: 'coffee lovers' } }, {}).identity.includes('roast coffee'), 'settingCtx reads brand identity');

// ---- v254b: DeepSeek writes the prompt variables (setting, bg, angle, mood); code validates every field ----
{ const k = 'coffee';
  ok(!fieldReason('setting', 'on a sunlit kitchen windowsill beside a ceramic mug, in warm morning light.', k), 'a clean setting passes');
  ok(/too short/.test(fieldReason('setting', 'on a table', k)) && /too long/.test(fieldReason('setting', 'on a table '.repeat(30), k)), 'length bounds');
  ok(/people/.test(fieldReason('setting', 'on a wooden desk with a barista pouring a coffee nearby, in soft light.', k)), 'people words');
  ok(/text|sign/.test(fieldReason('setting', 'on a cafe table next to a chalkboard menu with a slogan, in soft light.', k)) && /text|sign|number/.test(fieldReason('angle', 'save 30% on your first order today', k)), 'text / sign / slogan / number words');
  ok(/above|top/.test(fieldReason('setting', 'on a table with pendant lamps hanging above the product, in soft light.', k)) && !fieldReason('setting', 'on top of a wooden kitchen counter beside a mug, in soft light.', k), 'top / above placement words blocked, "on top of" allowed');
  ok(/instruction/.test(fieldReason('setting', 'on a kitchen counter, move the pack up and make it larger, in soft light.', k)), 'instructions to move or resize the pack');
  ok(/clash|bathroom/.test(fieldReason('setting', 'on a bathroom vanity beside a towel, in soft light.', 'drink')) && /clash/.test(fieldReason('bg', 'a softly blurred bathroom mirror and window', 'drink')), 'category hard-block on setting and bg');
  const r1 = resolveScene({ info: joe, ds: { category: 'coffee', setting: 'on a sunlit kitchen windowsill beside a ceramic mug, in warm morning light.', bg: 'a softly blurred bright kitchen with a banner above', angle: 'a calm slow morning with a good cup', mood: 'warm, slow, cozy' } });
  ok(r1.source === 'deepseek' && r1.fell_back.length === 1 && r1.fell_back[0].field === 'bg' && r1.bg === 'a softly blurred continuation of that same setting' && r1.mood === 'warm, slow, cozy' && /calm slow morning/.test(r1.angle), 'only the violating field falls back (bg), the rest is kept, and it is logged');
  const r2 = resolveScene({ info: joe, ds: { setting: 'on a bar with people holding cups, in soft light.', angle: 'buy now, 20% off', mood: 'x' } });
  ok(r2.source === 'rule' && r2.fell_back.map((f) => f.field).sort().join() === 'angle,mood,setting' && r2.mood === DEFAULT_MOOD && r2.angle === '' && r2.fell_back.every((f) => f.why), 'setting + angle + mood fall back, each with a reason');
  ok(preflightScene(r1).length === 0 && preflightScene({ ...r1, scene: 'on a bathroom sink beside a towel, in soft light.' }).length >= 1 && preflightScene({ ...r1, kind: 'beauty', scene: 'on a kitchen counter beside a bowl, in soft light.' }).some((f) => /clash|kitchen/.test(f.why)), 'pre-flight re-validates the resolved scene and the category clash');
  ok([...SAFE.coffee, ...SAFE.drink, ...SAFE.food, safeFor('beauty', 0), safeFor('beauty', 1), safeFor('other')].every((x) => !fieldReason('setting', x.scene, x.kind) && !fieldReason('bg', x.bg, x.kind)), 'every safe default passes its own validator');
  const g = { jpeg: 'data:image/jpeg;base64,AA', box: [200, 760, 380, 350] };
  ok(guideCheck(g).ok && !guideCheck({ ...g, box: [200, 500, 380, 350] }).ok && /NOT a front/.test(guideCheck(g, { front: false }).why[0]) && !guideCheck({ ...g, box: [200, 760, 20, 350] }).ok && !guideCheck(null).ok && !guideCheck({ ...g, box: [600, 760, 380, 350] }).ok, 'guide check: front of pack, top >= 55%, sane size, inside the canvas');
  ok(JSON.stringify(failTypes(['does not look good at first glance', 'product sits too high (44% down, code-measured): crowds', 'setting clashes with the product category (code rule)', 'image model: http 500'])) === JSON.stringify(['taste', 'placement', 'clash', 'model_error']), 'fail types for the first-pass log');
  const pr = scenePromptV2({ scene: { scene: 'on a kitchen counter.', bg: 'a softly blurred kitchen', mood: 'warm', angle: 'a slow morning' }, palette: '#112233' });
  ok(/60% down/.test(pr) && /UPPER 55%/.test(pr) && /NO people/.test(pr) && /NO added text/.test(pr) && /SHARP FOCUS/.test(pr) && /#112233/.test(pr) && /Mood: warm/.test(pr) && /a slow morning/.test(pr) && /Never raise it/.test(pr), 'hardcoded rails stay, DeepSeek values slot in, tightened wording');
  ok(!/Mood:/.test(scenePromptV2({ scene: { scene: 'on a table.', bg: 'x' } })) && scenePromptV2({ scene: { scene: 'a.', bg: 'x' } }).length < 1700, 'no mood / angle when absent; prompt stays short');
  const sk2 = fs.readFileSync('src/design/library/scene-kit.js', 'utf8');
  ok(/preflightScene\(sc\)/.test(sk2) && /guideCheck\(guides\[gk\]/.test(sk2) && /x\.preflightBlock = true; x\.done = true/.test(sk2) && /out\.first_pass = /.test(sk2) && /n === 0\) x\.first = /.test(sk2), 'makeScenes: pre-flight before Muse, guide check + rebuild, first-pass log');
  ok(/n <= 2/.test(sk2) && /rescue = 'prompt-only'/.test(sk2) && fs.readFileSync('src/design/library/orchestrate.js', 'utf8').includes('GIFT_AI_CAP = 0.15'), 'v263: two Muse attempts + one description-only rescue; the 0.15 cap unchanged');
  const rt = fs.readFileSync('src/design/library/route.js', 'utf8'), gs = fs.readFileSync('src/gen-state.js', 'utf8'), db = fs.readFileSync('src/dashboard/app.js.txt', 'utf8');
  ok(/first_pass: sceneFirst/.test(rt) && /first_pass: \(ip && ip\.first_pass\)/.test(gs) && /First-pass:/.test(db) && /fell back to the safe default/.test(db), 'first-pass log reaches image_plan, gen-state and the dashboard card'); }
if (fails) { console.error(fails + ' failed'); process.exit(1); }
console.log('t57 v254 OK');
