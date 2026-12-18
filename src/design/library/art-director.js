// t61 (the owner t420u/t421u): ONE upfront art & layout director call per brand. Sonnet (configurable: env.ART_DIRECTOR_MODEL) looks at
// the brand's own website screenshot, the scraped tokens, the photo pre-flight inventory and the WHOLE series (W1-W8 + the 15
// campaign calendar rows) and returns:
//   visual  brand visual system grounded in the screenshot (card radius, card style, transition style, band rhythm)
//   emails  per slot: callout line (supplements the theme), CTA label (fits the angle), body section ids, footer id, divider
//   images  the Nano Banana brief list (slot, placement, moment), sized AFTER seeing the plan and how strong the real photos are
// It never writes HTML or copy bodies. Code validates every field (unknown ids dropped, labels length-capped, the image list capped by
// sceneBudget) and a deterministic fallback plan is used when the model is off, fails or answers badly, so a run never depends on it.
import { sceneBudget } from './image-kit.js';
import { strictCall } from './haiku.js';

// t445u (the owner t446u): Haiku 5.5 ($0.10 / $0.50 per M tokens, vision + structured output) replaces Sonnet 5.5 ($2 / $10) as the default art director,
// about 20x cheaper per brand. env.ART_DIRECTOR_MODEL (Worker var) flips it back to Sonnet (or anything else) with no redeploy of code.
// If the model answers badly (not JSON, no usable emails, an HTTP error), ONE retry goes to ART_DIRECTOR_FALLBACK_MODEL (default Haiku 5.5 since t470u; was Sonnet 5.5)
// before the deterministic fallback plan, so a weak Haiku reply costs a few cents, never a worse design.
export const ART_DIRECTOR_MODEL = 'anthropic/claude-haiku-5.5';
export const ART_DIRECTOR_FALLBACK_MODEL = 'anthropic/claude-haiku-5.5'; // t470u: the retry is capped to Haiku (Sonnet retry cost $0.063 / 30 s on joecoffee-test)
export const ART_KEY = (pid) => `design-lib:art:${pid}`;
export const SURFACE = ['solid', 'tonal', 'gradient'];
const CARD = ['flat', 'bordered', 'soft-shadow'];
const TRANS = ['wave', 'slant', 'curve', 'scallop', 'torn', 'stripe', 'mountain', 'ribbon']; // t57 v225: no dots // t62: no checker
const RHYTHM = ['light-dark', 'light-tint', 'tint-dark'];
export const BUTTON_SHAPE = ['pill', 'rounded', 'sharp']; // t64r3 (the owner t429u): CTA corners follow the brand's website
const PLACE = ['hero-stacked', 'body-band']; // t62: no split heroes
const clean = (s, n) => String(s || '').replace(/<[^>]*>/g, ' ').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const PROMO = /\b\d{1,3}\s*%|\bpromo\b|\bcode\b|\bcoupon\b|\bdiscount\b|\bsale\b|\bcountdown\b|\bends (tonight|today|soon)\b|\bhours? left\b/i;

// t444u: scope 'all' (default, full package) | 'welcome' (pop-up + welcome package: W1-W8 only) | 'campaigns' (campaigns-only package)
export const scopeOfPackage = (pt) => (pt === 'popup_welcome' || pt === 'free_design' || pt === 'popup_w1' ? 'welcome' : pt === 'campaigns_only' ? 'campaigns' : 'all');
export const scopeEmails = (scope) => (scope === 'welcome' ? 8 : scope === 'campaigns' ? 15 : 23);
export function artSlots(calendar = [], scope = 'all') {
  const w = scope === 'campaigns' ? [] : [1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ slot: `welcome-${i}` }));
  if (scope === 'welcome') return w;
  return [...w, ...calendar.slice(0, 15).map((r, i) => ({ slot: `campaign-${i + 1}`, date: r.date || null, theme: clean(r.theme, 80), angle: clean(r.angle, 160), hook: clean(r.hook, 120) }))];
}

export function artPrompt({ brand, tokens = {}, inventory = {}, calendar = [], options = {}, hasSiteImage = false, scope = 'all' }) {
  const slots = artSlots(calendar, scope);
  const system = `You are the art director for a team that designs email marketing for e-commerce brands. You plan a whole email series at once so every email looks custom-designed for the brand and no two look like the same template. You choose from given layout ids only, never write HTML, and never invent discounts, promo codes, sales or countdowns. Reply with JSON only.`;
  const user = [
    `Brand: ${brand}.`, hasSiteImage ? 'The attached image is a screenshot of the brand\'s own website: match its visual language (corners, borders, shadows, colour blocks, photo style).' : 'No website screenshot is available: infer the style from the tokens.',
    `Brand tokens: ${JSON.stringify(tokens).slice(0, 600)}`,
    `Photo inventory (real scraped photos): ${JSON.stringify(inventory).slice(0, 500)}. Photo-rich brands need few AI images; sparse brands need more (max ${inventory.budget || 6}).`,
    `Series (${scope === 'welcome' ? 'W1-W8 welcome flow only' : scope === 'campaigns' ? 'the campaign calendar only, there is no welcome flow' : 'W1-W8 welcome flow, then the campaign calendar'}): ${JSON.stringify(slots)}`,
    `Layout ids you may use: body ${JSON.stringify(options.body || [])}; footer ${JSON.stringify(options.footer || [])}; divider ${JSON.stringify(TRANS)}.`,
    'Button rule: buttonShape is read from the website\'s own buttons: pill (fully rounded) for playful / soft / modern brands with pill buttons, rounded (8-12px) for friendly mainstream brands, sharp (0-2px rectangles) for minimalist, editorial or technical brands. Hero rule: every hero is ONE centred stack on one background (logo, eyebrow, headline, sub, Shop Now button, then a big full-width image / 3-photo strip / review cards below the button); never a side-by-side split or text over a photo. Rules: every email gets a different body mix and no footer repeats back to back; alternate light / tinted / dark section bands with a transition between each; the callout line (max 48 chars) adds something to that email\'s theme (a why-now or a concrete detail), never repeats the headline and never names an offer; the CTA label (max 22 chars) fits the email\'s angle ("Shop the ritual", "Find your blend"); images: only where the real photos are weak or repetitive (welcome-1 may get one ONLY when the inventory shows fewer than 2 real lifestyle photos), each tied to one slot, placement hero-stacked | body-band, and a concrete everyday moment of the customer using the product (e.g. pouring tea into a cup in the morning, a mug beside a laptop mid-workday, unwinding after 5 PM).',
    'CTA rule: each email\'s cta (2-4 words) names what THAT send is about: a reviews / social-proof send gets a proof CTA ("See Why They Love It", "Read the Reviews"), a restock / travel-kit send gets a stock-up CTA ("Restock Your Kit"), a product spotlight names the product ("Shop the Lip Treatment"), a how-to gets "See the Routine". Never a vague CTA ("Explore the thinking", "Discover more", "Learn more") and never "Shop top rated" on a non-reviews send. The callout line supplements the angle of that same send.',
    'Return JSON: {"visual":{"card":"flat|bordered|soft-shadow","radius":0-24,"surface":"solid|tonal|gradient","buttonShape":"pill|rounded|sharp","transition":"<divider id>","rhythm":"light-dark|light-tint|tint-dark","why":"..."},"emails":{"<slot>":{"callout":"","cta":"","body":["<id>"],"footer":"<id>","divider":"<id>"}},"images":[{"slot":"","placement":"","moment":""}]}',
  ].join('\n');
  return { system, user };
}

// validate the model's answer against the allowed ids; returns a clean plan (never throws)
export function validateArt(raw, { calendar = [], options = {}, budget = 6, weakHero = false, scope = 'all' } = {}) {
  const slots = new Set(artSlots(calendar, scope).map((x) => x.slot));
  const bodyOk = new Set(options.body || []), footOk = new Set(options.footer || []);
  const v = (raw && raw.visual) || {};
  const visual = {
    card: CARD.includes(v.card) ? v.card : 'soft-shadow',
    radius: Number.isFinite(+v.radius) ? Math.max(0, Math.min(24, Math.round(+v.radius))) : 12,
    surface: SURFACE.includes(v.surface) ? v.surface : 'tonal',
    buttonShape: BUTTON_SHAPE.includes(v.buttonShape) ? v.buttonShape : (Number.isFinite(+v.radius) && +v.radius >= 14 ? 'rounded' : (Number.isFinite(+v.radius) && +v.radius <= 3 ? 'sharp' : 'rounded')),
    transition: TRANS.includes(v.transition) ? v.transition : 'wave',
    rhythm: RHYTHM.includes(v.rhythm) ? v.rhythm : 'light-tint',
    why: clean(v.why, 200),
  };
  const emails = {}; const rejected = [];
  for (const [sl, e] of Object.entries((raw && raw.emails) || {})) {
    if (!slots.has(sl) || !e || typeof e !== 'object') { rejected.push(`slot ${sl}`); continue; }
    const callout = clean(e.callout, 48); const cta = clean(e.cta, 22);
    emails[sl] = {
      callout: callout && !PROMO.test(callout) ? callout : null,
      cta: cta && !PROMO.test(cta) ? cta : null,
      body: (Array.isArray(e.body) ? e.body : []).filter((x) => bodyOk.has(x)).slice(0, 5),
      footer: footOk.has(e.footer) ? e.footer : null,
      divider: TRANS.includes(e.divider) ? e.divider : null,
    };
    if (callout && !emails[sl].callout) rejected.push(`${sl} callout (offer wording)`);
  }
  const seen = new Set(); const images = [];
  for (const im of ((raw && raw.images) || [])) {
    if (!im || !slots.has(im.slot) || seen.has(im.slot) || (im.slot === 'welcome-1' && !weakHero)) continue; // t64 (t426u): W1 may take a scene when the brand's real hero photos are weak
    seen.add(im.slot);
    images.push({ slot: im.slot, placement: PLACE.includes(im.placement) ? im.placement : 'hero-stacked', moment: clean(im.moment, 160) });
    if (images.length >= budget) break;
  }
  // no back-to-back footer repeats
  const order = artSlots(calendar, scope).map((x) => x.slot); let prevF = null;
  for (const sl of order) { const e = emails[sl]; if (!e) { prevF = null; continue; } if (e.footer && e.footer === prevF) e.footer = null; prevF = e.footer; }
  return { visual, emails, images, rejected };
}

// deterministic fallback: rotates footers / dividers, picks image slots by need (campaigns first, then welcome W4/W7/W3)
export function fallbackArt({ calendar = [], options = {}, budget = 3, style = 'direct', scope = 'all' } = {}) {
  const order = artSlots(calendar, scope).map((x) => x.slot);
  const foots = options.footer && options.footer.length ? options.footer : ['as-is'];
  const divs = style === 'playful' ? ['wave', 'scallop', 'torn', 'mountain'] : ['slant', 'stripe', 'wave', 'curve'];
  const emails = {};
  order.forEach((sl, i) => { emails[sl] = { callout: null, cta: null, body: [], footer: foots[i % foots.length], divider: divs[i % divs.length] }; });
  const pref = ['welcome-4', 'welcome-7', ...order.filter((s) => /^campaign-/.test(s)), 'welcome-3', 'welcome-5', 'welcome-6'];
  const images = [...new Set(pref)].filter((s) => order.includes(s)).slice(0, budget).map((slot) => ({ slot, placement: slot === 'welcome-4' ? 'body-band' : 'hero-stacked', moment: '' }));
  return { visual: { card: 'soft-shadow', radius: style === 'playful' ? 16 : 6, surface: 'tonal', buttonShape: style === 'playful' ? 'pill' : 'rounded', transition: divs[0], rhythm: 'light-tint', why: 'fallback' }, emails, images, rejected: [], fallback: true };
}

// t448u: a model plan must style at least 80% of the scoped email slots (ART_MIN_COVERAGE overrides) before it is accepted
export const ART_MIN_COVERAGE = 0.8;
export const coverageNeeded = (want, env) => { const f = env && env.ART_MIN_COVERAGE !== undefined && env.ART_MIN_COVERAGE !== '' && Number.isFinite(+env.ART_MIN_COVERAGE) ? Math.max(0, Math.min(1, +env.ART_MIN_COVERAGE)) : ART_MIN_COVERAGE; return Math.ceil(want * f - 1e-9); };
// one model attempt: { ok, v, cost, error }
async function askArt(env, model, { system, content, calendar, options, budget, inventory, scope, fetchImpl, timeoutMs }) {
  // t57 v252: strict Haiku JSON (json_object, reasoning off, max_tokens >= 12000, finish_reason check) - the old 6000-cap free-text call
  // failed twice on reasoning tokens
  const v0 = await strictCall(env, { system, content, maxTokens: 12000, timeoutMs, label: 'art-director', retries: 0, fetchImpl: fetchImpl === fetch ? null : fetchImpl });
  const cost = v0.cost || 0; const raw = v0.json;
  if (!raw) return { ok: false, error: v0.error || 'reply was not JSON', cost };
    const v = validateArt(raw, { calendar, options, budget, weakHero: (inventory.lifestyle || 0) < 2, scope });
    const got = Object.keys(v.emails).length;
    if (!got) return { ok: false, error: 'no usable emails', cost };
    // t448u: a plan that covers only a few of the emails leaves the rest unstyled (a one-email reply used to be accepted as "ok")
    const want = artSlots(calendar, scope).length, need = coverageNeeded(want, env);
    if (got < need) return { ok: false, error: `coverage ${got}/${want} (need ${need})`, cost, partial: v };
    return { ok: true, v, cost };
}

export async function artDirect(env, { brand, tokens, inventory, calendar, options, siteImage = null, style = 'direct', fetchImpl = fetch, timeoutMs = 90000, scope = 'all' }) {
  const t0 = Date.now();
  const budget = sceneBudget({ realLifestyle: inventory.lifestyle || 0, packshots: inventory.packshots || 0, emails: scopeEmails(scope) });
  const fb = () => ({ ...fallbackArt({ calendar, options, budget, style, scope }), budget, scope });
  if (!env || !env.OPENROUTER_API_KEY) return { ok: false, error: 'no model key', ...fb(), cost: 0 };
  const model = ART_DIRECTOR_MODEL /* v252: Haiku only, env override removed */;
  const { system, user } = artPrompt({ brand, tokens, inventory: { ...inventory, budget }, calendar, options, hasSiteImage: !!(siteImage && siteImage.b64), scope });
  const content = siteImage && siteImage.b64 ? [{ type: 'text', text: user }, { type: 'image_url', image_url: { url: `data:${siteImage.mime || 'image/jpeg'};base64,${siteImage.b64}` } }] : user;
  const args = { system, content, calendar, options, budget, inventory, scope, fetchImpl, timeoutMs };
  const attempts = [];
  let cost = 0;
  let a1 = await askArt(env, model, args);
  cost += a1.cost || 0; attempts.push({ model, ok: a1.ok, error: a1.error || null, cost: a1.cost || 0 });
  let used = model, res = a1;
  // t445u: a weak reply from the cheap default model gets ONE retry on the fallback model before the deterministic fallback plan
  const fbModel = ART_DIRECTOR_FALLBACK_MODEL; // v252: the one retry stays on Haiku
  if (!a1.ok && fbModel && env.ART_DIRECTOR_RETRY !== 'off') { // t470u: a same-model (Haiku) retry is allowed
    const a2 = await askArt(env, fbModel, args);
    cost += a2.cost || 0; attempts.push({ model: fbModel, ok: a2.ok, error: a2.error || null, cost: a2.cost || 0 });
    used = fbModel; res = a2;
  }
  const ms = Date.now() - t0;
  if (!res.ok) {
    // t448u: both attempts came back thin: keep the best partial plan and let the deterministic plan fill the emails it skipped
    const partials = [a1, res].map((x) => x && x.partial).filter(Boolean).sort((a, b) => Object.keys(b.emails).length - Object.keys(a.emails).length);
    const part = partials[0];
    if (part && !(res.error && !/^coverage/.test(res.error) && !/^coverage/.test(a1.error || ''))) {
      const f = fb(); const filled = [];
      const emails = { ...part.emails };
      for (const [sl, e] of Object.entries(f.emails || {})) if (!emails[sl]) { emails[sl] = e; filled.push(sl); }
      return { ok: true, ...part, emails, images: (part.images && part.images.length) ? part.images : f.images, budget, scope, cost, model: used, attempts, ms, filled };
    }
    return { ok: false, error: res.error, ...fb(), cost, model: used, attempts, ms };
  }
  return { ok: true, ...res.v, budget, scope, cost, model: used, attempts, ms };
}

// apply the art plan to the plans of this batch (mutates): callout line, CTA label, divider; returns the director force picks
export function applyArt(plans, art) {
  const force = {}; const applied = [];
  if (!art || !art.emails) return { force, applied };
  for (const [sl, plan] of Object.entries(plans || {})) {
    const e = art.emails[sl]; if (!e || !plan) continue;
    const hero = (plan.sections || []).find((x) => x.type === 'hero');
    // t57 v252 (the owner: DeepSeek writes the copy): the art plan's callout / CTA wording is no longer applied
    force[sl] = { ...(e.footer ? { footer: e.footer } : {}), ...(e.divider ? { divider: e.divider } : {}) };
  }
  return { force, applied };
}
