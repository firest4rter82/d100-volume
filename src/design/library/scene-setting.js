// t57 v254 (the owner 1:50 PM): the setting of every D100 AI scene is chosen by DeepSeek from the brand's IDENTITY and IDEAL CUSTOMER PROFILE
// (product name + description are supporting context, the store's product tag is the lowest priority), and CODE hard-blocks clear
// mismatches afterwards. Explicit exception to "DeepSeek writes copy only": one batched call per gift, DeepSeek only (no fallback model).
// the owner's rules live in the prompt AND in resolveScene:
//   coffee brands -> coffee shop / kitchen (windowsill, counter) / desk; drinks never in a bathroom; baby / toddler milk and food ->
//   kitchen or an outdoor table; a park blanket is fine but the pack sits LOWER in the frame (low placement: lower layout guide,
//   stricter CTA-safe line); beauty / skincare at a sink or vanity, never a kitchen.
// Any block, DeepSeek failure or bad JSON -> a deterministic safe default for the DETECTED kind. Never throws.
import { MODEL, PROVIDER_PREF } from '../../generate.js';
import { sceneFor, DEFAULT_SCENE } from './scene-map.js';

export const SETTING_COST_EST = 0.0006;
const RX = {
  coffee: /coffee|espresso|latte|cappuccino|cold ?brew|mocha|macchiato|\bbarista|\broast(er|ed|ery)?\b|\bbrew(ed|ing)?\b/i,
  drink: /\btea\b|matcha|chai|kombucha|juice|soda|smoothie|\bmilk\b|beverage|\bdrinks?\b|hydration|electrolyte|energy drink|lemonade|(?<!salt[- ])\bwater\b|\bwine\b|\bbeer\b|cocktail|seltzer|\bsyrup\b|\bcan\b of/i,
  food: /snack|granola|\boats?\b|cereal|pasta|sauce|jerky|chocolate|cookie|protein|formula|toddler|\bbaby\b|puree|noodle|ramen|spice|seasoning|olive oil|honey|\bjam\b|cracker|chips|candy|candies|gummies|taff(?:y|ies)|\bsweets?\b|confection\w*|toffee|caramels?|fudge|licorice|liquorice|lollipops?|marshmallows?|\bdesserts?\b|ice cream|sherbe?rt|gelato|\bfood\b|\bmeal\b|snacks?\b|\bbites?\b|pancake|waffle|flour|\brice\b|soup|cheese|nuts?\b/i,
  beauty: /skin ?care|serum|(?:face|hand|eye|body|night|day|skin|foot|shaving|moisturi[sz]ing|anti-?aging|barrier|cold|sun|retinol) cream\b|lotion|moisturi[sz]er|cleanser|toner|sunscreen|\bspf\b|deodorant|shampoo|conditioner|body (wash|oil|butter|mist|scrub)|hair (oil|mask|mist)|\bmist\b|soap|makeup|mascara|lipstick|foundation|perfume|fragrance|cologne|nail polish|retinol|exfoliat|face (mask|wash|oil)|lip (balm|oil)|\bbalm\b|beauty|cosmetic/i,
};
export const BATH = /\bbath(room|tub)?s?\b|\bsink\b|vanity|shower|toilet|\bspa\b|towel|medicine cabinet|bidet/i;
export const KITCHENISH = /kitchen|counter|pantry|breakfast|dining|stove|chopping|\bfridge/i;
export const PEOPLE = /\b(person|people|woman|women|man|men|hand|hands|face|faces|model|girl|boy|child|kid|baby's face|someone|barista|customer)\b/i;
export const PARK = /blanket|picnic|\bpark\b|grass|lawn|on the ground|beach|\bsand\b|meadow/i;
export const COFFEE_OK = /caf[eé]|coffee ?shop|coffee bar|kitchen|desk|windowsill|window sill|breakfast|counter|office|work ?space|dining|\btable\b/i;
export const EDIBLE = new Set(['coffee', 'drink', 'food']);

// kind from the product's own words first (name 3, description 2, brand identity 1), the store tag last (0.5); ties favour coffee > drink > food > beauty
export function detectKind({ name = '', description = '', identity = '', storeType = '' } = {}) {
  const fields = [[name, 3], [description, 2], [identity, 1], [storeType, 0.5]]; const score = { coffee: 0, drink: 0, food: 0, beauty: 0 };
  for (const [txt, w] of fields) for (const k of Object.keys(score)) if (RX[k].test(String(txt || ''))) score[k] += w;
  // a coffee / drink word in the name or description outranks food words that merely describe flavour ("Honey Oat Latte")
  const order = ['coffee', 'drink', 'food', 'beauty']; let best = null;
  for (const k of order) if (score[k] > 0 && (best === null || score[k] > score[best])) best = k;
  return { kind: best || 'other', score };
}

const S = (id, kind, scene, bg, low = false) => ({ id, kind, scene, bg, low });
export const SAFE = {
  coffee: [
    S('coffee-cafe', 'coffee', 'on a wooden cafe table beside a window, with a steaming cup of coffee on a saucer beside the product, in soft morning light.', 'a softly blurred cozy coffee shop interior with window light'),
    S('coffee-windowsill', 'coffee', 'on a sunlit kitchen windowsill beside a ceramic mug and a small herb plant, in warm morning light.', 'a softly blurred bright kitchen with window light'),
    S('coffee-desk', 'coffee', 'on a tidy wooden desk beside a mug of coffee and a closed notebook, in soft daylight.', 'a softly blurred calm home office with window light'),
  ],
  drink: [
    S('drink-kitchen', 'drink', 'on a light kitchen counter with a filled glass of the drink beside the product, in bright morning light.', 'a softly blurred bright kitchen'),
    S('drink-outdoor', 'drink', 'on a sunlit outdoor wooden table with a tall glass of the drink beside the product, in warm afternoon light.', 'a softly blurred green garden with sun flare'),
    S('drink-cafe', 'drink', 'on a small marble cafe table beside a glass of the drink, in soft daylight.', 'a softly blurred bright cafe interior'),
  ],
  food: [
    S('food-kitchen', 'food', 'on a light wooden kitchen counter beside a bowl and a linen napkin, in soft morning light.', 'a softly blurred bright kitchen'),
    S('food-outdoor', 'food', 'on a sunlit outdoor wooden table beside a glass and a small bowl, in warm daylight.', 'a softly blurred green garden'),
    S('food-table', 'food', 'on a rustic wooden dining table beside a folded linen napkin, in calm window light.', 'a softly blurred warm dining room'),
  ],
};
export function safeFor(kind, variant = 0) {
  const v = Math.abs(variant | 0);
  if (SAFE[kind]) return { ...SAFE[kind][v % SAFE[kind].length] };
  if (kind === 'beauty') { const b = sceneFor('', v, { primary: 'skincare serum' }); return { id: b.id, kind: 'beauty', scene: b.scene, bg: b.bg, low: false }; }
  return { ...DEFAULT_SCENE, low: false };
}

// why a setting must not be used for this kind (null = fine). Code-enforced version of the owner's rules.
export function blockReason(kind, setting) {
  const s = String(setting || '').replace(/\s+/g, ' ').trim();
  if (s.length < 15) return 'empty or too short';
  if (PEOPLE.test(s)) return 'people in the setting';
  if (EDIBLE.has(kind) && BATH.test(s)) return 'food or drink in a bathroom';
  if (kind === 'beauty' && KITCHENISH.test(s)) return 'beauty in a kitchen';
  if (kind === 'coffee' && (!COFFEE_OK.test(s) || PARK.test(s))) return 'coffee outside a coffee shop / kitchen / desk setting';
  return null;
}
export const isLow = (setting, placement) => PARK.test(String(setting || '')) || String(placement || '').toLowerCase() === 'low';
// the clash used by the scene gate (scene-kit settingClash): same rules, on the scene's kind
export const clashOf = (kind, setting) => { const t = String(setting || ''); return (EDIBLE.has(kind) && BATH.test(t)) || (kind === 'beauty' && KITCHENISH.test(t)); };

// ---- prompt variables DeepSeek writes (v254b, the owner 1:55 PM): setting, bg, angle, mood. The RAILS stay hardcoded in scenePromptV2 (pack low
// with its top no higher than ~60% down, sharp pack / soft background, top 55% empty, no people, no added text, brand palette). DeepSeek only
// fills slots; every field is validated by code and a violating field falls back to the safe deterministic default, logged as { field, why }.
export const TEXTY = /\b(text|texts|sign|signs|signage|slogan|headline|caption|banner|logo|logos|label|labels|words?|letters?|lettering|written|writing|poster|billboard|neon|menu|chalkboard|quote|price tag|typography|font)\b/i;
export const TOPPLACE = /\b(at the top|top of the (frame|image|photo|picture)|in the top|upper (half|part|frame|third|left|right)|overhead|above|hanging|hangs|ceiling|floating|pendant|suspended|from the ceiling|skylight|chandelier)\b/i;
export const INSTRUCT = /\b(move|moved|resize|enlarge|enlarged|bigger|larger|zoom|crop|shrink|scale|rotate|tilt|redraw|restyle|replace|ignore|close-?up|macro|fill the frame|centre the|center the|raise|lift|do not|don't|never|must|always)\b/i;
export const BOUNDS = { setting: [15, 240], bg: [8, 120], angle: [6, 120], mood: [3, 60] };
// why a field's text is unusable (null = fine). kind drives the category hard-blocks (settings and backgrounds only).
export function fieldReason(field, text, kind = 'other') {
  const t = String(text == null ? '' : text).replace(/\s+/g, ' ').trim(); const [lo, hi] = BOUNDS[field] || [1, 200];
  if (t.length < lo) return 'too short (' + t.length + ' < ' + lo + ')';
  if (t.length > hi) return 'too long (' + t.length + ' > ' + hi + ')';
  if (PEOPLE.test(t)) return 'people words';
  if (TEXTY.test(t) || /\d|%|\$|#/.test(t)) return 'text, sign or number words';
  if (TOPPLACE.test(t)) return 'top / above placement words (would fill the copy zone)';
  if (INSTRUCT.test(t)) return 'instruction words (moves or resizes the pack)';
  if (field === 'setting') { const c = blockReason(kind, t); if (c) return c; }
  if (field === 'bg' && clashOf(kind, t)) return 'category clash (' + (kind === 'beauty' ? 'beauty + kitchen' : 'food / drink + bathroom') + ')';
  return null;
}
export const DEFAULT_MOOD = 'natural, calm and inviting';

// one scene: DeepSeek's pick (or none) -> { id, kind, scene, bg, angle, mood, low, source, category, blocked, fell_back: [{field, why}] }
export function resolveScene({ info = {}, ds = null, variant = 0 } = {}) {
  const det = detectKind(info);
  const dsCat = ds && ['coffee', 'drink', 'food', 'beauty', 'other'].includes(String(ds.category || '').toLowerCase()) ? String(ds.category).toLowerCase() : null;
  // v257 (the owner t593u, Taffy: "Orange Creamsicle" matched the beauty word "cream" and overruled DeepSeek's kitchen): DeepSeek's category
  // decides the kind (it reads the brand identity + ICP); the keyword detector is only the fallback when DeepSeek gave no category.
  let kind = dsCat && dsCat !== 'other' ? dsCat : det.kind !== 'other' ? det.kind : (dsCat || 'other');
  const clean = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  const hasDs = !!(ds && typeof ds === 'object');
  let setting = hasDs ? clean(ds.setting).slice(0, 400) : ''; let sWhy = hasDs ? (typeof ds.setting === 'string' ? fieldReason('setting', setting, kind) : 'missing') : null;
  // code hard-blocks only a CLEAR contradiction: the product's own name names another kind and DeepSeek's setting clashes with it
  // (a latte DeepSeek called beauty, set at a bathroom vanity). Then the safe default follows the named kind.
  const named = detectKind({ name: info.name });
  if (hasDs && !sWhy && named.kind !== 'other' && named.kind !== kind) { const c = blockReason(named.kind, setting); if (c) { sWhy = c + ' (the product name says ' + named.kind + ')'; kind = named.kind; } }
  const safe = safeFor(kind, variant); const fell = [];
  const base = { ...safe, kind, source: 'rule', category: kind, blocked: null, angle: '', mood: DEFAULT_MOOD, fell_back: fell };
  if (!hasDs) return base;
  if (sWhy) { fell.push({ field: 'setting', why: sWhy }); base.blocked = sWhy; setting = null; }
  let bg = clean(ds.bg).slice(0, 300); const bWhy = bg ? fieldReason('bg', bg, kind) : null;
  if (bg && bWhy) { fell.push({ field: 'bg', why: bWhy }); bg = ''; }
  let ang = clean(ds.angle).slice(0, 300); const aWhy = ang ? fieldReason('angle', ang, kind) : null;
  if (ang && aWhy) { fell.push({ field: 'angle', why: aWhy }); ang = ''; }
  let mood = clean(ds.mood).slice(0, 200); const mWhy = mood ? fieldReason('mood', mood, kind) : null;
  if (mood && mWhy) { fell.push({ field: 'mood', why: mWhy }); mood = ''; }
  const mixed = { ...base, angle: ang, mood: mood || DEFAULT_MOOD };
  if (!setting) return mixed; // setting fell back: the safe scene (its own bg), valid angle / mood kept
  return { ...mixed, id: kind + '-ds', scene: /[.!]$/.test(setting) ? setting : setting + '.', bg: bg || 'a softly blurred continuation of that same setting', low: isLow(setting, ds.placement), source: 'deepseek' };
}
// pre-flight (before any Muse call): the prompt variables of an already resolved scene, re-validated + the category clash rule
export function preflightScene(scene) {
  const out = []; const kind = scene && scene.kind;
  if (!scene) return ['no scene'];
  const w = fieldReason('setting', scene.scene, kind); if (w) out.push({ field: 'setting', why: w });
  if (scene.bg) { const b = fieldReason('bg', scene.bg, kind); if (b) out.push({ field: 'bg', why: b }); }
  if (scene.angle) { const a = fieldReason('angle', scene.angle, kind); if (a) out.push({ field: 'angle', why: a }); }
  if (scene.mood) { const m = fieldReason('mood', scene.mood, kind); if (m) out.push({ field: 'mood', why: m }); }
  if (clashOf(kind, scene.scene + ' ' + (scene.bg || ''))) out.push({ field: 'setting', why: 'category clash' });
  return out;
}
// the layout guide drives placement, so it is checked before Muse is called. NOTE (honest limit): this checks the guide and the prompt
// rails; the real placement can only be measured on the OUTPUT image (scene-kit PLACE_JS), never predicted.
export function guideCheck(g, { W = 786, H = 1176, minTop = 0.55, front = true } = {}) {
  const why = [];
  if (!g || !Array.isArray(g.box) || g.box.length !== 4 || !g.jpeg) return { ok: false, why: ['no layout guide'] };
  const [dx, dy, w, h] = g.box.map(Number);
  if (![dx, dy, w, h].every(Number.isFinite)) return { ok: false, why: ['guide box unreadable'] };
  if (front === false) why.push('the photo is audited as NOT a front-of-pack view');
  if (dy / H < minTop) why.push('pack top at ' + Math.round(dy / H * 100) + '% (needs >= ' + Math.round(minTop * 100) + '%)');
  if (w < 0.08 * W || w > 0.7 * W || h < 0.08 * H || h > 0.4 * H) why.push('pack size out of range (' + Math.round(w / W * 100) + '% wide, ' + Math.round(h / H * 100) + '% tall)');
  if (dx < 0 || dx + w > W || dy + h > H) why.push('pack outside the canvas');
  return { ok: !why.length, why };
}

export const SETTING_SYSTEM = 'You choose WHERE each AI product photo is set, for one brand\'s email hero images. Read the BRAND IDENTITY and IDEAL CUSTOMER PROFILE first and imagine where this buyer really uses or keeps the product; the product name and description are supporting context only; the store\'s product tag is the least reliable signal and may be wrong (a coffee drink tagged Skincare is still a coffee drink). ' +
  'Hard rules: coffee brands get a coffee shop or a kitchen setting (kitchen windowsill, kitchen counter) or a desk; drinks of any kind (coffee, tea, latte, milk, juice, any beverage) are NEVER in a bathroom; baby / toddler milk and food go in a kitchen or on an outdoor table; a park blanket or picnic is acceptable but then set placement to "low" (the pack sits low in the frame); beauty and skincare stay at a bathroom sink or vanity, NEVER a kitchen. ' +
  'The photo is product-only: NO people, hands or faces; no text, signs or captions; the upper half of the frame stays calm and empty. Write each setting as one sentence that starts with "on" and says the surface, 1-2 small props that fit the product, and the light (max 30 words). ' +
  'Also write for each scene: "angle" (6-14 words, the feeling of the emails this photo opens, no numbers, no offer or price words) and "mood" (2-5 words, e.g. warm, calm, cozy). Never describe text, signs, logos, labels or anything above or at the top of the frame, and never tell the model to move, resize or crop the pack. ' +
  'Reply JSON only: {"scenes":[{"i":<number>,"category":"coffee|drink|food|beauty|other","setting":"on ...","bg":"a softly blurred ... (max 12 words)","angle":"...","mood":"...","placement":"normal|low"}]} with one entry per scene given.';

export function settingPrompt({ brand = '', identity = '', icp = '', scenes = [] } = {}) {
  return 'BRAND: ' + brand + '\nBRAND IDENTITY: ' + (String(identity || '').replace(/\s+/g, ' ').slice(0, 700) || '(not available)') + '\nIDEAL CUSTOMER PROFILE:\n' + (String(icp || '').slice(0, 1200) || '(not available)') +
    '\n\nScenes to set (supporting context per product):\n' + scenes.map((x, i) => i + ': product "' + String(x.name || '').slice(0, 80) + '"; description: ' + String(x.description || '').replace(/\s+/g, ' ').slice(0, 220) + '; store tag (least reliable): ' + String(x.storeType || '-').slice(0, 40) + (x.covers && x.covers.length ? '; used for emails ' + x.covers.join(' ') : '') + (x.angles ? '; their angles: ' + String(x.angles).slice(0, 260) : '')).join('\n') +
    '\nGive each scene a DIFFERENT setting from the others where the rules allow.';
}

// the one DeepSeek call (DeepSeek only, no fallback model); inject deps.call in tests
export async function deepseekSettings(env, user, deps = {}) {
  if (deps.call) return deps.call({ system: SETTING_SYSTEM, user });
  if (!env || !env.OPENROUTER_API_KEY) return { json: null, error: 'no OpenRouter key', cost: 0 };
  try {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + env.OPENROUTER_API_KEY, 'content-type': 'application/json', 'HTTP-Referer': 'https://app.yourdomain.com', 'X-Title': 'YOUR_AGENCY_NAME Gift Platform' },
      body: JSON.stringify({ model: MODEL, messages: [{ role: 'system', content: SETTING_SYSTEM }, { role: 'user', content: user }], temperature: 0.4, response_format: { type: 'json_object' }, usage: { include: true }, reasoning: { enabled: false }, provider: PROVIDER_PREF(env) }), signal: AbortSignal.timeout(45000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { json: null, error: 'deepseek http ' + r.status, cost: 0 };
    const u = j.usage || {}; const cost = Number(u.cost) || Number(u.total_cost) || 0;
    const text = String(j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content || '');
    let json = null; try { json = JSON.parse(text.replace(/^[^{]*/, '').replace(/[^}]*$/, '')); } catch (e) { }
    return { json, error: json ? null : 'deepseek reply was not JSON', cost };
  } catch (e) { return { json: null, error: String(e && e.message || e).slice(0, 100), cost: 0 }; }
}

// all planned scenes in one call; always returns one resolved scene per input (code fallback on any failure)
export async function chooseSettings(env, { brand = '', identity = '', icp = '', scenes = [] } = {}, deps = {}) {
  let res = null; let cost = 0; let error = null;
  if (scenes.length) {
    try { res = await deepseekSettings(env, settingPrompt({ brand, identity, icp, scenes }), deps); cost = (res && res.cost) || 0; error = res && res.error || null; } catch (e) { error = String(e && e.message || e).slice(0, 100); }
  }
  const list = res && res.json && Array.isArray(res.json.scenes) ? res.json.scenes : [];
  const out = scenes.map((x, i) => {
    const ds = list.find((y) => y && +y.i === i) || null;
    const r = resolveScene({ info: { name: x.name, description: x.description, identity, storeType: x.storeType }, ds, variant: i });
    if (ds && !ds.setting && !r.fell_back.length) r.fell_back.push({ field: 'setting', why: 'missing' });
    return { ...r, ds_failed: !ds };
  });
  return { scenes: out, cost: +cost.toFixed(6), error: out.every((x) => x.source === 'rule') ? (error || 'no DeepSeek setting was usable') : null };
}
