// t406u: image kit. One small batch of AI images per brand, made once and reused across every email (the owner: images only where
// they fill a gap or add something unique; real product pixels always stay real). Switch: design-lib:kit-flag / IMAGE_KIT=on.
//   1. kitNeeds (code, no cost): what this brand is missing, from its plans and its real photos:
//        backdrops  calm scenes in the brand's palette with room for copy (no product drawn): 1 strong / 2 medium / 4 weak photos
//        cutouts    the REAL packshot with its background removed (transparent PNG) for the podium / flying-product layouts
//        patterns   one small icon tile per occasion on the calendar (hearts, stars, snow, leaves)
//        accents    2 small brand motifs (doodle / sticker) to place small in a corner
//      capped by KIT_MAX (default 8) and by what is already in the brand's kit (nothing is made twice).
//   2. generateKit (paid): one image call each (KIT_MODEL, default Nano Banana 3), then a check per image: cut-outs must be
//      transparent and the same product (vision compares with the real photo); scenes / patterns / accents must have no text,
//      logos or product. Failures are dropped and reported, never shown.
//   3. attachKit (code): backdrops join the photo pool, cut-outs / accents / patterns go on the plans so the library layouts
//      that need them (H-FLY, H-PODIUM, C-PODIUM, C-PHOTO, pattern divider, corner accent) become available.
import { cardPhotoOf } from '../../assets/catalogue-adapter.js';
import { sceneVerdict } from './scene-check.js';
import { visionJson } from '../../vision.js';
import { patternKind } from './sections-z.js';

// t445u (the owner t446u): scene images move from Nano Banana 3 (~$0.052/img) to Gemini 3.1 Flash-Lite Image (~$0.034/img, already the model
// behind the hero and packshot fallbacks). KIT_IMAGE_MODEL (Worker var) still overrides it for every library image call.
export const KIT_MODEL = 'google/gemini-3.1-flash-lite-image';
// Gemini 3.1 Flash-Lite Image does not make transparent PNGs. Cut-outs and accents (the only transparent kinds) stay on Nano Banana 3,
// and are only ever made when KIT_EXTRAS=on (off by default: the strict scene cap below leaves no budget for them).
export const KIT_TRANSPARENT_MODEL = 'google/gemini-nano-banana-3';
// t57 fd2 (the owner t523u): the free-design Welcome Email 1 hero is made by Nano Banana 3 (OpenRouter id google/gemini-nano-banana-3), then checked
// for a flat band / cut head and regenerated once. D100 scenes keep KIT_MODEL.
export const FD_SCENE_MODEL = 'google/gemini-nano-banana-3';
export const FD_COMPOSITION = 'Portrait 2:3, ONE continuous full-bleed photograph from the top edge to the bottom edge: no solid-colour area, no panel, no border, no strip and no empty flat band anywhere. The UPPER 50% of the frame is a calm, soft out-of-focus background in the brand mood (natural depth, gentle gradient, subtle texture) with nothing in focus and no text, because a headline and a button are placed over it. The SUBJECT is either a person or the product itself beautifully staged on a display (a plinth, table or shelf with a few tasteful props); choose the product display when there is no good person for this brand. The subject sits in the LOWER 45%, close under where the button goes with only a small gap (the top of a head or of the product stack starts around 52-58% down from the top edge, never above 45%), and it never reaches up into the upper half. The image contains NO text of any kind: no letters, words, headlines, slogans, buttons, badges, logos drawn as text, captions or website-banner layouts; the only readable words are the ones already printed on the real product label. A person is shown whole: full head with hair and a little clear space above it, shoulders and hands in frame, nothing touching or cut by any edge. The product is fully visible, front of pack facing the camera, with a margin all round, lit well and rendered sharp and realistic.';
export const FD_CHECK_EXTRA = ' ALSO include "has_banner_text": bool (true if ANY headline, slogan, caption, button or banner text appears anywhere other than the printed product label), "head_cropped": bool (true if any person head, hair or face is cut off by ANY edge of the image) and "subject_top_pct": number 0-100 (how far down from the TOP edge the highest point of any person or the product is, as a percent of the image height) and "continuous_photo": bool (false if the image looks like a flat colour panel or strip joined to a photo).';
export const KIT_MAX = 8;
// t56 (the owner t405u, "Ridge on an airport conveyor belt"): campaign scenes. The REAL product (reference packshot) placed in a scene
// that shows the campaign's angle. Used only as that campaign's hero image (never on product cards, never in the photo pool), and
// only after a vision check says the product and its label are unchanged and nothing was written on the image. Budget: KIT_SCENES
// per series (default 6), spread over the campaign batches; sparse-image brands (under 4 real lifestyle photos) get them first.
export const KIT_SCENES = 3; // default when no art plan / pre-flight says otherwise
// t61 (the owner t418u/t419u): the AI budget follows the brand. Photo-rich brands lean on their real photos (2-3 scenes for variety),
// sparse brands get up to 8 bespoke scenes. Counted over the whole series (welcome + campaigns), one scene per slot.
// t445u: this is now a STRICT cap on every AI image made for the series (scenes, and cut-outs / patterns / accents when KIT_EXTRAS=on):
// photo-rich brands 2, sparse brands up to 6 on a Full package; Pop-Up + Welcome and Campaigns Only scale it down (1-2 / up to 4).
export const SCENE_CAP_FULL = 6;
// t57 v248: the photo tier comes from the catalogue's clean real lifestyle count (never the brand-read model's claim)
export const photoTier = (cleanLifestyle) => (cleanLifestyle >= 5 ? 'rich' : cleanLifestyle >= 3 ? 'mid' : 'poor');
export function sceneBudget({ realLifestyle = 0, packshots = 0, planned = null, emails = 23 } = {}) {
  // t57 v248 (the owner, Taffy): photo-poor brands (under 3 clean real lifestyle photos) get up to 6 AI heroes (~$0.23 per gift) on any
  // package with the 15 campaigns; photo-rich brands keep ~2 (~$0.09)
  if (photoTier(realLifestyle) === 'poor') {
    const e = Number.isFinite(emails) && emails > 0 ? emails : 23;
    let p = e >= 15 ? SCENE_CAP_FULL : Math.max(1, Math.round(SCENE_CAP_FULL * e / 23)); // a small package (Pop-Up + Welcome) keeps ~2
    if (Number.isFinite(planned) && planned >= 0) p = Math.max(0, Math.min(p, planned));
    return p;
  }
  let n = realLifestyle >= 8 ? 2 : realLifestyle >= 5 ? 3 : 4;
  if (packshots < 2) n += 1;
  n = Math.max(2, Math.min(SCENE_CAP_FULL, n));
  // t444u: the budget above is for the whole 23-email series (8 welcome + 15 campaigns); a smaller package scales it down
  // (t445u: min 1 scene, so a photo-rich Pop-Up + Welcome or Campaigns Only gift makes 1 AI image)
  if (Number.isFinite(emails) && emails > 0 && emails < 23) n = Math.max(1, Math.min(n, Math.round(n * emails / 23)));
  if (Number.isFinite(planned) && planned >= 0) n = Math.max(0, Math.min(n, planned));
  return n;
}
// ICP moments by category: intuitive scenes of the product in someone's day (the owner: pouring tea, mug by a laptop, after 5 PM)
export const MOMENTS = [
  [/tea|coffee|matcha|chai|cacao|drink|beverage|juice|soda|kombucha/i, ['being poured from a pot into a cup on a sunlit kitchen counter in the morning', 'a steaming mug beside an open laptop on a tidy desk mid-workday', 'unwinding after 5 PM: a cup on a side table by a reading chair with warm lamp light', 'the brewing moment: loose leaves in a strainer over a glass cup, hands just in frame']],
  [/skin|serum|cream|balm|lip|beauty|cosmetic|soap|lotion|oil|hair|shampoo/i, ['on a calm bathroom shelf in soft morning light, a hand reaching for it', 'in an evening self-care moment on a vanity with a folded towel', 'tucked in an open makeup bag on a bed, ready for a trip']],
  [/shirt|tee|hoodie|dress|jacket|sweater|pant|jean|sock|apparel|clothing|wear|hat|cap|beanie/i, ['neatly folded in a stack on a wooden shelf in soft daylight', 'worn by a person in an everyday moment, framed naturally with their whole head in frame', 'laid flat with simple accessories on a linen bed']],
  [/wallet|bag|backpack|watch|ring|jewel|bottle|case|gear|tool|knife|pan|cook/i, ['in use on the go: on a cafe table next to keys and a phone', 'in a hand mid-moment, close crop, natural light', 'on a clean workbench or kitchen counter where it is used every day']],
  [/snack|food|bar|cookie|chocolate|sauce|spice|honey|granola|protein|supplement|vitamin|gummy/i, ['on a breakfast table mid-meal with natural window light', 'packed into a lunch bag next to a laptop at work', 'shared on a picnic blanket in late-afternoon sun']],
];
export function momentsFor(text = '') { const m = MOMENTS.find(([re]) => re.test(String(text))); return m ? m[1] : ['in a calm, real everyday moment where this customer uses it, natural light', 'on a tidy surface in the customer\'s home, styled simply']; }
// composition contract per placement: the image is framed for the layout that shows it
export const COMPOSITION = {
  'hero-stacked': { aspect: '2:3', text: 'Tall portrait frame for a full-canvas email hero. The logo, eyebrow, headline, subheading and a button are overlaid on the TOP 50-55% of the frame, so that whole top area is clean, uncluttered, low-detail atmospheric background (soft wall, window light, sky, linen or blurred interior: no objects, no text, no busy pattern, no flat solid colour band or border along any edge). The focal product and the action sit fully inside the LOWER 45% of the frame, with the product top edge below the frame midline and nothing from it entering the top 50%.' },
  'hero-split': { aspect: '4:5', text: 'Portrait frame for a side column. Subject centred, fully inside the frame, soft even background behind it.' },
  'body-band': { aspect: '16:9', text: 'Wide frame for a full-width photo band between sections. Subject slightly right of centre, generous breathing room on all sides.' },
};

const SCENE_RE = /travel|trip|airport|flight|commut|road|everywhere|on the go|carry|pocket|kitchen|cook|recipe|dinner|brunch|breakfast|morning|routine|ritual|gym|workout|run\b|hike|outdoor|camp|beach|summer|pool|office|desk|work|study|school|party|host|picnic|gift|unbox|holiday|christmas|valentin|mother|father|new year|winter|spring|autumn|fall|cozy|weekend|date night|self.?care|bath|night|sleep|garden|wedding|birthday/i;
export const sceneId = (slot, c = {}) => { let h = 2166136261; for (const ch of `${c.theme || ''}|${c.angle || ''}|${c.product_id || ''}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return `scene-${slot}-${(h >>> 0).toString(36)}`; };
export const KIT_KEY = (pid) => `design-lib:kit:${pid}`;
const OCC = /valentin|mother|father|july|independ|memorial|labor|halloween|thanksgiving|black friday|cyber|christmas|holiday|hanukkah|new year|easter|earth day|spring|summer|winter|birthday/i;
const LAUNCH = /launch|new|drop|introduc|meet|restock|back in stock|limited|edition|hero|best ?seller|favou?rite/i;
const hex = (c) => (/^#[0-9a-f]{6}$/i.test(String(c || '')) ? c : null);

// real lifestyle photos the brand already has (AI ones do not count)
export function realLifestyle(cat) {
  const seen = new Set();
  const clean = (x) => x && x.url && !x.bad && !x.excluded && !(Number(x.w) > 0 && Number(x.w) < 500); // t57 v248: clean photos only
  for (const l of (cat && cat.lifestyle) || []) if (clean(l) && l.source !== 'kit' && !/^AI-/.test(String(l.id || ''))) seen.add(String(l.url).split('?')[0]);
  for (const p of (cat && cat.products) || []) for (const ph of p.photos || []) if (clean(ph) && ph.kind === 'lifestyle') seen.add(String(ph.url).split('?')[0]);
  return seen.size;
}

const palette = (k) => [k.paper, k.sand, k.dominant, k.tint, k.pop, k.ink].map(hex).filter(Boolean).filter((c, i, a) => a.indexOf(c) === i);
const category = (cat) => { const t = ((cat && cat.products) || []).map((p) => p.type || p.category || p.family).filter(Boolean); return t[0] || 'products'; };
const BASE_RULES = 'No text, no letters, no numbers, no logos, no watermarks, no brand names. No people\'s faces.';

// scene settings, picked in order; each a different look so the backdrops do not repeat
const SCENES = [
  { id: 'surface', aspect: '3:4', text: 'a close, calm still-life surface (a table top or shelf) in soft natural light, an empty clear area in the upper half for a headline' },
  { id: 'setting', aspect: '3:4', text: 'a wider everyday setting where this brand\'s customer would use the product, shallow depth of field, empty space on one side' },
  { id: 'texture', aspect: '4:3', text: 'an abstract macro texture (paper, fabric, stone or liquid) with gentle light, even and calm across the frame' },
  { id: 'season', aspect: '3:4', text: 'a seasonal mood for this time of year, styled props only, empty foreground for copy' },
];

export function kitNeeds({ plans = {}, cat = null, k = {}, brandNote = '', existing = [], max = KIT_MAX, sceneMax = KIT_SCENES, calendar = [], artBriefs = null, extras = false, forceSlots = [], fdFree = false } = {}) {
  const force = new Set(forceSlots || []); // t57 fd1: slots that always get a scene (free-design W1); empty for every D100 gift
  const scenes = [];
  // every id already tried counts (made or failed): a failed image is not retried on the next run, so spend stays bounded
  const have = new Set((existing || []).filter(Boolean).map((a) => a.id));
  const L = realLifestyle(cat);
  const pal = palette(k).join(', ');
  const brand = (cat && cat.brand) || k.brand || 'the brand';
  const style = (k.motif && k.motif.style) || 'direct';
  const common = `Brand: ${brand} (${category(cat)}). ${brandNote ? `Customer and mood: ${String(brandNote).slice(0, 240)}. ` : ''}Colour palette to use: ${pal}. Site style: ${style === 'playful' ? 'warm, organic, playful' : 'clean, flat, direct'}. ${BASE_RULES}`;
  const out = []; const reasons = [];
  const plansL = Object.entries(plans);
  // cut-outs: featured products of launch / hero-product campaigns, else the most shown product (one for the podium layouts)
  const featured = [];
  for (const [, p] of plansL) { const c = p.campaign || {}; if (c.product_id && LAUNCH.test(`${c.theme || ''} ${c.angle || ''}`)) featured.push(c.product_id); }
  const counts = {}; for (const [, p] of plansL) for (const s of p.sections || []) for (const it of [...(s.items || []), ...(s.item ? [s.item] : [])]) if (it && it.product) counts[it.product] = (counts[it.product] || 0) + 1;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([id]) => id);
  const cutIds = [...new Set([...featured, ...top])].slice(0, featured.length ? 3 : 1);
  for (const pid of cutIds) {
    const pr = ((cat && cat.products) || []).find((x) => x.id === pid);
    const ph = pr && cardPhotoOf(pr, cat);
    if (!ph) continue;
    out.push({ id: `cutout-${pid}`, kind: 'cutout', product: pid, ref: ph.url, aspect: '1:1', prompt: `Remove the background from this product photo completely and return the same product on a fully transparent background. Keep every pixel of the product exactly as it is: the same shape, colours, label text and logo on the product. Do not redraw, restyle, add or remove anything. No shadow.` });
  }
  if (cutIds.length) reasons.push(`${cutIds.length} cut-out(s) of the real product for the podium / launch layouts`);
  // backdrops by how many real lifestyle photos exist
  const nb = 0; // t414u: backdrops were rejected or never shown; heroes use real photos, framed packshots or scenes
  SCENES.slice(0, nb).forEach((sc) => out.push({ id: `backdrop-${sc.id}`, kind: 'backdrop', aspect: sc.aspect, prompt: `Photograph: ${sc.text}. ${common} Do not show any product, packaging or bottle: the real product is added later.` }));
  reasons.push(`${nb} backdrop(s): the brand has ${L} real lifestyle photo(s)`);
  // occasion patterns from the campaign calendar
  // t56: occasions come from the whole calendar, so the first (welcome) batch already makes the patterns the campaigns need: one batch per brand
  const occTexts = [...plansL.map(([, p]) => p.campaign && `${p.campaign.theme || ''} ${p.campaign.angle || ''}`), ...(calendar || []).map((r) => r && `${r.theme || ''} ${r.angle || ''}`)];
  const occ = [...new Set(occTexts.filter((t) => t && OCC.test(t)).map(patternKind).filter((x) => x !== 'dots'))].slice(0, 2);
  const icons = { hearts: 'small hearts', stars: 'small stars', snow: 'small snowflakes', leaves: 'small leaves and sprigs' };
  occ.forEach((o) => out.push({ id: `pattern-${o}`, kind: 'pattern', occasion: o, aspect: '4:1', prompt: `A seamless horizontal pattern strip of ${icons[o]} in a hand-drawn line style, evenly spaced on a plain ${hex(k.paper) || 'light'} background, two colours from: ${pal}. Flat graphic, no shading. ${BASE_RULES}` }));
  if (occ.length) reasons.push(`${occ.length} occasion pattern(s): ${occ.join(', ')}`);
  // corner accents
  [].forEach((a) => // t414u: no corner accents (the sticker read as a random emblem in the hero)
 out.push({ id: `accent-${a}`, kind: 'accent', aspect: '1:1', prompt: a === 'doodle'
    ? `One small hand-drawn doodle that fits ${brand}'s world (an object or symbol from its category, not the product), single line colour ${hex(k.ink) || 'dark'}, on a fully transparent background. ${BASE_RULES}`
    : `One small round sticker-style badge with a simple symbol from ${brand}'s world (no words), flat colours from: ${pal}, on a fully transparent background. ${BASE_RULES}` }));
  // t56 campaign scenes: separate budget (KIT_SCENES per series, shared over the 4 campaign batches)
  // t61: welcome W2-W8 can get scenes too (W1 keeps its real photo hero); budget from the art plan / photo richness
  const camps = plansL.filter(([sl, p]) => force.has(sl) || (/^campaign-/.test(sl) && p.campaign)); // t57 v249 (the owner t543u): AI heroes are welcome-1 (always) + campaigns only, at most 3 per gift
  if (camps.length && sceneMax > 0) {
    const perBatch = Math.max(1, Math.round(sceneMax * camps.length / 15)); const sceneSlotsLeft = sceneMax - (existing || []).filter(Boolean).length; // t445u: strict cap: every AI image already made (any kind, ok or failed) counts
    const sparse = L < 4;
    const ranked = camps.map(([sl, p]) => {
      const hero0 = (p.sections || []).find((x) => x.type === 'hero') || {};
      const c = p.campaign || { theme: String(hero0.headline_html || hero0.headline || '').replace(/<[^>]*>/g, ' ').trim(), angle: hero0.sub || '', product_id: (((p.sections || []).flatMap((x) => x.items || [])[0]) || {}).product };
      const txt = `${c.theme || ''} ${c.angle || ''} ${c.hook || ''}`;
      const pr = ((cat && cat.products) || []).find((x) => x.id === c.product_id) || ((cat && cat.products) || []).find((x) => (x.photos || []).length);
      const ph = pr && cardPhotoOf({ photos: (pr.photos || []).filter((x) => x.kind !== 'lifestyle') }, cat);
      const weak = weakRealHero(p, cat); // t57 v248: an email with no good real hero photo gets a scene first
      return { sl, c, pr, ph, weak, brief: (artBriefs || {})[sl] || null, score: (weak ? 6 : 0) + ((artBriefs || {})[sl] ? 5 : 0) + (SCENE_RE.test(txt) ? 2 : 0) + (sparse ? 1 : 0) + (LAUNCH.test(txt) ? 1 : 0) + (/^welcome-/.test(sl) ? 0.5 : 0) };
    }).filter((x) => x.ph && (force.has(x.sl) || x.weak || x.score >= (sparse ? 1 : 2))).sort((a, b) => (force.has(b.sl) ? 1 : 0) - (force.has(a.sl) ? 1 : 0) || b.score - a.score).slice(0, Math.max(0, Math.min(Math.max(perBatch, Math.ceil(sceneMax * camps.length / 22)), sceneSlotsLeft)));
    for (const x of ranked) {
      let idd = sceneId(x.sl, x.c);
      // t57 v248 (Taffy campaign-1): a scene that failed its check is retried ONCE with a fresh id (still inside the strict cap,
      // every attempt counts), instead of the slot being lost
      if (have.has(idd)) { const prev = (existing || []).find((a) => a && a.id === idd); if (prev && !prev.ok && !have.has(idd + '-r')) idd += '-r'; else continue; }
      const place = 'hero-stacked'; const comp = COMPOSITION[place]; // t57 v248 (Taffy C6): a scene is only ever the stacked hero, so it is always made 2:3 (a 16:9 body-band brief made a letterboxed hero)
      const moments = momentsFor(`${category(cat)} ${x.pr.name || ''} ${x.pr.type || ''}`); const moment = (x.brief && x.brief.moment) || moments[[...idd].reduce((a, ch) => a + ch.charCodeAt(0), 0) % moments.length];
      scenes.push({ fd: true, ...(force.has(x.sl) && fdFree ? { model: FD_SCENE_MODEL } : {}), id: idd, kind: 'scene', tier: 'in-use', placement: place, slot: x.sl, product: x.pr.id, ref: x.ph.url, aspect: comp.aspect, prompt: `Editorial lifestyle photograph for ${brand}'s email "${String(x.c.theme || '').slice(0, 80)}" (angle: ${String(x.c.angle || '').slice(0, 160)}). Moment: the EXACT product from the reference photo (${String(x.pr.name || '').slice(0, 60)}) ${moment}. ${brandNote ? `Made for this customer: ${String(brandNote).slice(0, 160)}. ` : ''}${FD_COMPOSITION} 35mm lens, natural light, shallow depth of field, styled props and colours from the brand palette (${pal}). The product keeps its real shape, colours and packaging; people may appear, faces included: frame every person naturally with the whole head and shoulders in frame, never a torso-only crop and never a head or face cut by the frame edge, and keep every person and the product inside the lower half of the frame, below the headline and button area, blending softly into the calm background above. No added text, letters, numbers, signs or logos anywhere except the product's own label.` });
    }
    if (scenes.length) reasons.push(`${scenes.length} campaign scene(s) of the real product for: ${scenes.map((x) => x.slot).join(', ')}${sparse ? ' (sparse photos)' : ''}`);
  }
  // order of value when the cap bites: cut-outs, backdrops, patterns, accents; skip what the kit already has
  // t445u: strict cap. Scenes come first and are the only images made by default; cut-outs / patterns / accents (the old unbudgeted
  // extras that took Bite from 2 planned images to 4) are made only when KIT_EXTRAS=on, and then only inside what the scene budget leaves.
  const want = (extras ? out : []).filter((x) => !have.has(x.id));
  const room = Math.max(0, sceneMax - (existing || []).filter(Boolean).length - scenes.length);
  const capped = want.slice(0, Math.max(0, Math.min(room, max - (existing || []).filter(Boolean).filter((a) => a.kind !== 'scene').length)));
  if (!extras && out.length) reasons.push(`${out.length} extra asset(s) (cut-outs / patterns) skipped: strict AI image cap`);
  return { items: [...capped, ...scenes], skipped: [...out.filter((x) => !have.has(x.id) && !capped.includes(x)).map((x) => x.id)], reasons, real_lifestyle: L, scenes: scenes.map((x) => x.id), cap: sceneMax };
}

// one image call (OpenRouter images endpoint, same shape as hero-ai.js)
export async function callKitImage(env, { model, prompt, refDataUrl = null, aspect = '1:1', transparent = false, fetchImpl = fetch }) {
  if (!env || !env.OPENROUTER_API_KEY) return { error: 'no image model key' };
  const body = { model, prompt, resolution: '1K', aspect_ratio: aspect, ...(transparent ? { background: 'transparent', output_format: 'png' } : {}) };
  if (refDataUrl) body.input_references = [{ type: 'image_url', image_url: { url: refDataUrl } }];
  const t0 = Date.now();
  try {
    const r = await fetchImpl('https://openrouter.ai/api/v1/images', { method: 'POST', headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(120000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { error: `http ${r.status}: ${JSON.stringify(j).slice(0, 160)}` };
    const d = (j.data || [])[0] || {};
    let b64 = d.b64_json || null, mime = d.media_type || 'image/png';
    if (!b64 && d.url && /^data:/.test(d.url)) { const m = d.url.match(/^data:([^;]+);base64,(.*)$/); if (m) { mime = m[1]; b64 = m[2]; } }
    if (!b64) return { error: 'no image in response' };
    return { b64, mime, cost: (j.usage && j.usage.cost) || 0, ms: Date.now() - t0 };
  } catch (e) { return { error: String(e && e.message || e).slice(0, 160) }; }
}

export const b64ToBytes = (b64) => { const bin = atob(b64); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return u8; };
// PNG with an alpha channel that is actually used (colour type 4 / 6 and some transparent pixels is not checkable without a
// decoder in the Worker; the colour type plus the vision check below is the gate)
export function pngHasAlpha(u8) { return !!(u8 && u8.length > 33 && u8[0] === 0x89 && u8[1] === 0x50 && (u8[25] === 6 || u8[25] === 4)); }

const CHECK_SYSTEM = {
  scene: 'You compare two images: A is the real product photo, B is an AI scene that should show that same product. Reply JSON {"same_product": bool, "label_changed": bool, "added_text": bool, "product_fully_visible": bool, "looks_real": bool, "flat_top_band": bool, "issues": [short strings]}. label_changed is true if any text, logo or colour on the product differs from A or is garbled. added_text is true if any words, letters, numbers, signs or logos appear that are not the product\'s own label. looks_real is false for warped, melted, duplicated or floating products. flat_top_band is true if ANY edge (especially the top) has a flat solid-colour or near-black band, bar, border or letterbox baked into the image instead of real scene content.',
  cutout: 'You compare two images: A is a real product photo, B should be the same product cut out on a transparent / empty background. Reply JSON {"same_product": bool, "label_changed": bool, "background_removed": bool, "issues": [short strings]}. same_product is false if the shape, colour or proportions differ; label_changed is true if any text or logo on the product differs, is missing or is garbled.',
  backdrop: 'You check one AI backdrop for an email. Reply JSON {"has_text": bool, "has_logo": bool, "has_product": bool, "has_face": bool, "calm_area": bool, "issues": [short strings]}. has_product is true if any packaged product, bottle, box or branded item appears. calm_area is true if a clear area could hold a headline.',
  pattern: 'You check one decorative pattern strip. Reply JSON {"has_text": bool, "has_logo": bool, "clean": bool, "issues": [short strings]}. clean is false if the icons are garbled, blurry or uneven.',
  accent: 'You check one small decorative accent image. Reply JSON {"has_text": bool, "has_logo": bool, "clean": bool, "issues": [short strings]}.',
};
export function judge(kind, j, tier = null) {
  if (!j) return { ok: false, issues: ['no check result'] };
  const iss = Array.isArray(j.issues) ? j.issues.map(String).slice(0, 4) : [];
  if (kind === 'cutout') return { ok: j.same_product === true && j.label_changed === false && j.background_removed !== false, issues: iss };
  // t61: in-use lifestyle scenes (pouring, desk, hands) only need the same product and no invented text; the label does not have to
  // read. Product cards never use scenes (they keep the real packshot), so strict label accuracy stays where it matters.
  if (kind === 'scene' && j.flat_top_band === true) return { ok: false, issues: [...iss, 'flat band baked into the image edge'] }; // t64 (t426u)
  if (kind === 'scene' && tier === 'in-use') return { ok: j.same_product !== false && j.added_text !== true && j.looks_real !== false, issues: iss };
  if (kind === 'scene') return { ok: j.same_product === true && j.label_changed === false && j.added_text !== true && j.product_fully_visible !== false && j.looks_real !== false, issues: iss };
  if (kind === 'backdrop') return { ok: !j.has_text && !j.has_logo && !j.has_product && !j.has_face && j.calm_area !== false, issues: iss };
  return { ok: !j.has_text && !j.has_logo && j.clean !== false, issues: iss };
}

// generate the batch. deps: { putImage(env, bytes, ct) -> url, loadRef(url) -> { b64, mime } | null, fetchImpl, vision }
export async function generateKit(env, items, { model = null, putImage, loadRef, fetchImpl = fetch, vision = visionJson, parallel = 3, analyze = null, retryBudget = 1 } = {}) {
  let retryLeft = retryBudget; // t57 v249: at most ONE retry per gift in total (every attempt is a paid image)
  const mdl = model || (env && env.KIT_IMAGE_MODEL) || KIT_MODEL;
  const assets = []; let cost = 0; const tKit = Date.now();
  // t57 fd2: free-design hero: Nano Banana 3, pixel check (flat band / busy top edge) + vision check (cut head, subject too high), one regeneration
  const RETRY_HINT = ' IMPORTANT: the last attempt had a flat plain-colour area at the top of the picture, or a subject that was too high or cut by the frame. This time the whole frame must be one continuous real photograph from the top edge to the bottom edge, and every person and the product must sit in the lower 40% with the full head in frame and clear space above it.';
  const fdScene = async (it, rec, ref) => {
    rec.attempts = []; rec.cost = 0;
    const refUrl = ref ? 'data:' + ref.mime + ';base64,' + ref.b64 : null;
    for (let n = 0; n < 2; n++) {
      if (n === 1) { if (retryLeft <= 0) break; retryLeft--; }
      const g = await callKitImage(env, { model: it.model || mdl, prompt: it.prompt + (n ? RETRY_HINT : ''), refDataUrl: refUrl, aspect: it.aspect, fetchImpl });
      cost += g.cost || 0; rec.cost += g.cost || 0; rec.ms = g.ms;
      if (g.error) { rec.issues = [g.error]; rec.attempts.push({ n, issues: [g.error] }); continue; }
      const bytes = b64ToBytes(g.b64); const issues = [];
      if (analyze) {
        try { const st = await analyze(g.b64, g.mime); const pv = sceneVerdict(st && st.rows); rec.pixel = { flat_rows: pv.flat_rows, top_detail: pv.top_detail, skipped: !!pv.skipped }; if (!pv.ok) issues.push(...pv.issues); }
        catch (e) { rec.pixel_error = String(e && e.message || e).slice(0, 120); }
      }
      const content = [{ type: 'text', text: 'A is the real product photo, B is the AI scene.' }];
      if (ref) content.push({ type: 'image_url', image_url: { url: refUrl } });
      content.push({ type: 'image_url', image_url: { url: 'data:' + g.mime + ';base64,' + g.b64 } });
      const v = await vision(env, { system: CHECK_SYSTEM.scene + FD_CHECK_EXTRA, content, maxTokens: 500, label: 'kit-check' }).catch(() => null);
      cost += (v && v.cost) || 0;
      const j = v && v.json;
      if (!j) issues.push('no check result');
      else {
        const ju = judge('scene', j, 'in-use'); if (!ju.ok) issues.push(...ju.issues);
        if (j.has_banner_text === true) issues.push('headline / button / banner text is baked into the image');
        if (j.head_cropped === true) issues.push('a head is cut by the frame');
        if (j.continuous_photo === false && (!rec.pixel || rec.pixel.skipped || rec.pixel.flat_rows >= 6)) issues.push('the image is not one continuous photo');
        if (Number.isFinite(+j.subject_top_pct) && +j.subject_top_pct < 25) issues.push('the subject starts too high (' + Math.round(+j.subject_top_pct) + '% from the top)');
        rec.subject_top_pct = Number.isFinite(+j.subject_top_pct) ? Math.round(+j.subject_top_pct) : null;
      }
      rec.attempts.push({ n, issues: issues.slice(0, 5), ms: g.ms });
      if (!issues.length) {
        { const dim = imageSize(bytes); if (dim) { rec.w = dim.w; rec.h = dim.h; } }
        if (it.aspect) rec.aspect = it.aspect;
        rec.issues = []; rec.url = await putImage(env, bytes, g.mime); rec.ok = true; return rec;
      }
      rec.issues = issues.slice(0, 5);
      // keep the rejected frame so a human can see why (diagnostics only, same store as the kit images)
      try { (rec.rejected_urls = rec.rejected_urls || []).push(await putImage(env, bytes, g.mime)); } catch (e) { /* diagnostics only */ }
    }
    rec.rejected = true; return rec;
  };
  const one = async (it) => {
    const itModel = it.fd && it.model ? it.model : (it.kind === 'cutout' || it.kind === 'accent') && !model && !(env && env.KIT_IMAGE_MODEL) ? ((env && env.KIT_TRANSPARENT_MODEL) || KIT_TRANSPARENT_MODEL) : mdl; // t445u: only Nano Banana makes transparent PNGs
    const rec = { id: it.id, kind: it.kind, model: itModel, ok: false, issues: [], ...(it.product ? { product: it.product } : {}), ...(it.occasion ? { occasion: it.occasion } : {}), ...(it.slot ? { slot: it.slot } : {}) };
    let ref = null;
    if (it.ref) { ref = loadRef ? await loadRef(it.ref) : null; if (!ref) { rec.issues.push('reference photo could not be loaded'); return rec; } }
    if (it.fd) return fdScene(it, rec, ref);
    const g = await callKitImage(env, { model: itModel, prompt: it.prompt, refDataUrl: ref ? `data:${ref.mime};base64,${ref.b64}` : null, aspect: it.aspect, transparent: it.kind === 'cutout' || it.kind === 'accent', fetchImpl });
    cost += g.cost || 0; rec.cost = g.cost || 0; rec.ms = g.ms;
    if (g.error) { rec.issues.push(g.error); return rec; }
    const bytes = b64ToBytes(g.b64);
    if ((it.kind === 'cutout' || it.kind === 'accent') && !pngHasAlpha(bytes)) { rec.issues.push('not a transparent PNG'); return rec; }
    const content = [{ type: 'text', text: it.kind === 'cutout' ? 'A is the real product photo, B is the cut-out.' : it.kind === 'scene' ? 'A is the real product photo, B is the AI scene.' : `Image to check (${it.kind}).` }];
    if (ref) content.push({ type: 'image_url', image_url: { url: `data:${ref.mime};base64,${ref.b64}` } });
    content.push({ type: 'image_url', image_url: { url: `data:${g.mime};base64,${g.b64}` } });
    const v = await vision(env, { system: CHECK_SYSTEM[it.kind], content, maxTokens: 400, label: 'kit-check' }).catch(() => null);
    cost += (v && v.cost) || 0;
    const ju = judge(it.kind, v && v.json, it.tier || null);
    rec.issues.push(...ju.issues);
    if (!ju.ok) { rec.rejected = true; return rec; }
    { const dim = imageSize(bytes); if (dim) { rec.w = dim.w; rec.h = dim.h; } } // t57 v248: real size, so the hero is sized from it
    if (it.aspect) rec.aspect = it.aspect;
    rec.url = await putImage(env, bytes, g.mime);
    rec.ok = true;
    return rec;
  };
  for (let i = 0; i < items.length; i += parallel) assets.push(...(await Promise.all(items.slice(i, i + parallel).map(one))));
  return { assets, cost: +cost.toFixed(5), model: mdl, ms: Date.now() - tKit };
}

// put the kit on the plans (mutates). Returns a short report per slot.
export function attachKit(plans, cat, assets) {
  const ok = (assets || []).filter((a) => a && a.ok && a.url);
  const scenes = ok.filter((a) => a.kind === 'scene'); const backs = ok.filter((a) => a.kind === 'backdrop'), cuts = ok.filter((a) => a.kind === 'cutout'), pats = ok.filter((a) => a.kind === 'pattern'), accs = ok.filter((a) => a.kind === 'accent');
  if (cat && backs.length) { cat.lifestyle = cat.lifestyle || []; for (const b of backs) if (!cat.lifestyle.some((l) => l.url === b.url)) cat.lifestyle.push({ id: `KIT-${b.id}`, url: b.url, kind: 'lifestyle', source: 'kit' }); }
  const report = {};
  const slotIdx = (sl) => { const m = String(sl).match(/^(welcome|campaign)-(\d+)$/); return m ? (m[1] === 'welcome' ? 0 : 8) + +m[2] - 1 : 0; };
  const slots = Object.keys(plans || {}).sort((a, b) => slotIdx(a) - slotIdx(b));
  for (const slot of slots) {
    const plan = plans[slot]; if (!plan || !Array.isArray(plan.sections)) continue;
    // t56: position in the whole series (welcome 0-7, campaigns 8-22), so batches never restart the rotation and the same
    // backdrop / accent never lands on neighbouring emails
    const i = slotIdx(slot);
    const c = plan.campaign || {};
    const mine = cuts.filter((x) => x.product === c.product_id);
    const order = [...mine, ...cuts.filter((x) => !mine.includes(x))];
    plan.kit = {
      ...(backs.length ? { backdrop: backs[i % backs.length].url } : {}),
      ...(order.length ? { cutout: order[0].url } : {}),
    };
    const occ = c.theme || c.angle ? patternKind(`${c.theme || ''} ${c.angle || ''}`) : 'dots';
    const pat = pats.find((p) => p.occasion === occ);
    if (pat) plan.kit.pattern = pat.url;
    const hero = plan.sections.find((x) => x.type === 'hero');
    if (hero && order.length) hero.cutouts = order.map((x) => x.url);
    // t56: this campaign's own scene becomes its hero photo (hero only: product cards keep real packshots). The hero gates still
    // run on it; a scene that fails the seam / product checks is replaced by the hero ladder with a real photo.
    const scene = scenes.find((x) => x.slot === slot && heroShaped(x)) || null; // t61: every generated scene is wired to the slot it was made for // t57 v248: only a portrait (2:3) scene becomes the hero
    if (hero && scene) { plan.kit.scene = scene.url; hero.image = scene.url; hero.copy_blur = scene.blur ? 1 : 0; hero.copy_lift = scene.lift || 0; hero.logo_zone = scene.logo_zone || null; hero.image_id = `AI-KIT-${scene.id}`; hero.ai_scene = true; hero.image_h = 940; hero.image_aspect = scene.aspect || null; hero.image_ratio = scene.w && scene.h ? +(scene.h / scene.w).toFixed(3) : null; hero.focus = 'center 60%'; hero.edge = null; hero.layout = null; } // t62: always the stacked hero, image under the CTA
    // t56 reuse: an email without its own scene borrows another campaign's scene (same product first) for its closing photo,
    // so a handful of AI images reach many emails without one image per email
    else if (false && scenes.length && slot !== 'welcome-1') { // t57 v249: a hero is never reused as another email's image
      const same = scenes.filter((x) => x.product && x.product === c.product_id && x.slot !== slot);
      const pool = same.length ? same : scenes.filter((x) => x.slot !== slot);
      if (pool.length) plan.kit.reuse_scene = pool[i % pool.length].url;
    }
    report[slot] = Object.keys(plan.kit);
  }
  return report;
}

// t57 v248: PNG / JPEG / WebP size from the bytes (no decoder)
export function imageSize(u8) {
  if (!u8 || u8.length < 30) return null;
  if (u8[0] === 0x89 && u8[1] === 0x50) return { w: (u8[16] << 24 | u8[17] << 16 | u8[18] << 8 | u8[19]) >>> 0, h: (u8[20] << 24 | u8[21] << 16 | u8[22] << 8 | u8[23]) >>> 0 };
  if (u8[0] === 0xff && u8[1] === 0xd8) {
    let i = 2;
    while (i + 9 < u8.length) {
      if (u8[i] !== 0xff) { i++; continue; }
      const m = u8[i + 1], len = u8[i + 2] << 8 | u8[i + 3];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: u8[i + 5] << 8 | u8[i + 6], w: u8[i + 7] << 8 | u8[i + 8] };
      i += 2 + len;
    }
    return null;
  }
  if (u8[0] === 0x52 && u8[1] === 0x49 && u8[8] === 0x57 && u8[12] === 0x56 && u8[13] === 0x50 && u8[14] === 0x38) {
    if (u8[15] === 0x20) return { w: (u8[26] | u8[27] << 8) & 0x3fff, h: (u8[28] | u8[29] << 8) & 0x3fff };
    if (u8[15] === 0x4c) { const b = u8[21] | u8[22] << 8 | u8[23] << 16 | u8[24] << 24; return { w: (b & 0x3fff) + 1, h: ((b >> 14) & 0x3fff) + 1 }; }
    if (u8[15] === 0x58) return { w: 1 + (u8[24] | u8[25] << 8 | u8[26] << 16), h: 1 + (u8[27] | u8[28] << 8 | u8[29] << 16) };
  }
  return null;
}
// a scene can be the stacked hero only when it is portrait (2:3 asked; measured h/w >= 1.3 when the size is known)
export function heroShaped(a) {
  if (!a) return false;
  if (a.w && a.h) return a.h / a.w >= 1.3;
  return !a.aspect || a.aspect === '2:3' || a.aspect === '3:4' || a.aspect === '9:16';
}
// t57 v248 (Taffy C4): the email has no good real hero photo: no image, or one that is not a real lifestyle photo (a lone gallery
// close-up / packshot is weak; the ladder would only frame it)
export function weakRealHero(plan, cat) {
  const hero = ((plan && plan.sections) || []).find((x) => x && x.type === 'hero');
  if (!hero) return false;
  const id = String(hero.image_id || hero.image || '');
  if (!id) return true;
  const all = [...((cat && cat.lifestyle) || []), ...((cat && cat.products) || []).flatMap((p) => p.photos || [])];
  const ph = all.find((x) => x && (x.id === id || x.url === hero.image));
  if (!ph) return true;
  return ph.kind !== 'lifestyle';
}
