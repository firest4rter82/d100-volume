// t57 v252 (the owner t560u/t561u): Haiku is the single orchestrator of the 23 emails (8 welcome + 15 campaigns).
// Per batch of emails in a run, Haiku reads each email's angle (DeepSeek's copy plan / the calendar row), the layout options that have
// data for that email and the brand's 6 Muse scenes, and picks, by IDs only:
//   hero        which scene suits a campaign (a preference; code enforces MAX_USES / REUSE_GAP) / which text style for founder-type emails
//   sections    each body family (product, review / education, founder), closing, footer, divider, top bar, header, card mode
// Strict JSON, batches of 4-5 emails in parallel, one retry per invalid batch, then a deterministic default plan. Code then enforces
// the uniqueness ledger (no two emails with the same section set, no section shared by neighbours, closings <= 2x, reuse spread out)
// and the image ledger (assignHeroes: Muse scenes only, W1/W3-W7 distinct, <= MAX_USES, >= REUSE_GAP apart). Never throws.
import { strictCall, pool, chunk } from './haiku.js';
import { LAYOUT_NOTES } from './director.js';
import { fitOptions, enforceFit } from './section-fit.js';
import { TEXT_HERO_STYLES } from './sections.js';
import { isFounderEmail } from './rule-registry.js';
import { WELCOME_SCENE_SLOTS } from './scene-kit.js';

export const ORCH_BATCH = 5;
export const REUSE_GAP = 2; // v261 (the owner): a shared hero is never in two adjacent emails
export const MAX_USES = 3; // v261 (the owner): one hero image in at most 3 emails, spread across welcomes and campaigns (the FLOOR; see heroCap)
// v264 (the owner pt683u, Taffy ab8suo8c Jan 31 shipped with no hero): 6 scenes x 3 = 18 hero images, but that series had 19 non-founder
// emails (W1, W3-W7 + 13 non-founder campaigns), so the 19th (campaign-15) hit applyNoImage. The cap now grows with the series:
// max(3, ceil(scene-hero slots / 6)) -> 4 for a 6 + 15 series. It is computed ONCE per series on the flow run and stored on the image
// ledger (ledger.hero_cap) so every campaign batch uses the same cap. REUSE_GAP still holds (never in adjacent emails).
export const heroCap = (slots, scenes = 6) => Math.max(MAX_USES, Math.ceil((+slots || 0) / Math.max(1, +scenes || 6)));
// scene-hero slots of a whole series, counted up front: W1, W3-W7 + every campaign row (a founder campaign is only known once its plan
// exists, so every campaign counts; the cap is an upper bound, the assignment still spreads by least-used)
export const seriesSceneSlots = (p, { welcome = true } = {}) => (welcome ? WELCOME_SCENE_SLOTS.length : 0) + (((p && p.campaigns) || []).filter(Boolean).slice(0, 15).length);
export const capOf = (ledger) => (ledger && +ledger.hero_cap) || MAX_USES;
export const CLOSING_MAX = 2;
export const TEXT_STYLE_MAX = 2; // v257: each text-hero style at most twice per series
// gift AI budget (the owner 12:09 PM: 10-15 cents per gift): optional calls only while the projected total stays <= the cap
export const GIFT_AI_CAP = 0.15;
export const RESERVE_PER_EMAIL = 0.0025; // per email still to make: DeepSeek copy share + Haiku orchestration + visual QA
export const SPEND_KEY = (pid) => 'design-lib:spend:' + pid;
export const IMAGE_PLAN_KEY = (pid) => 'design-lib:image-plan:' + pid;
const NON_BODY = new Set(['hero', 'closing', 'footer', 'header', 'topbar', 'divider', 'mode']);
export const seriesIdx = (s) => { const m = String(s).match(/^(welcome|campaign)-(\d+)$/); return m ? (m[1] === 'welcome' ? +m[2] - 1 : 7 + +m[2]) : 99; };
const strip = (h) => String(h || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const WELCOME_JOB = { 1: 'welcome + offer', 2: 'founder letter', 3: 'why choose us', 4: "how it's made", 5: 'product education', 6: 'social proof / reviews', 7: 'FAQ / objections', 8: 'last founder note + offer reminder' };
export function angleOf(slot, plan) {
  const c = (plan && plan.campaign) || {}; const hero = ((plan && plan.sections) || []).find((x) => x.type === 'hero') || {};
  const job = c.theme || c.angle ? 'campaign "' + strip(c.theme) + '"' + (c.angle ? ' - ' + strip(c.angle) : '') : 'welcome ' + String(slot).split('-')[1] + ': ' + (WELCOME_JOB[+String(slot).split('-')[1]] || '');
  return (job + ' | hero: ' + strip(hero.kicker) + ' / ' + strip(hero.headline_html || hero.headline)).slice(0, 260);
}

// ---------- real data for text heroes ----------
const BAD_Q = /[{}<>]|https?:|\.css|font-|judge\.?me|this review was|written on|\bwidget\b|verified buyer\s*$|^\s*$/i;
export function quoteFor(cat, n = 0) {
  const qs = ((cat && cat.reviews) || []).filter((r) => r && r.quote && r.quote.length >= 40 && r.quote.length <= 220 && !BAD_Q.test(r.quote));
  if (!qs.length) return null;
  const r = qs[(qs.length - 1 - (n % qs.length) + qs.length) % qs.length];
  return { quote: r.quote, name: r.name || 'Verified Customer' };
}
export function textStylesFor(slot, plan, cat, k) {
  const welcome = /^welcome-/.test(slot) && !(plan && plan.campaign);
  return TEXT_HERO_STYLES.filter((st) => st !== 'T-OFFER' || (welcome && k && k.ob && /\d/.test(String(k.ob.amount || ''))))
    .filter((st) => st !== 'T-QUOTE') // v257 (the owner t593u): a customer quote is never an email's hero (it read as "no hero, a review on top"); quotes stay body sections
    .filter((st) => st !== 'T-STAT' || !!(cat && cat.review_stats && cat.review_stats.rating));
}

// ---------- the Haiku batch ----------
export function orchPrompt({ batch, plans, options, scenes, history, brand, textStyles, intents = {}, cap = MAX_USES }) {
  const sc = (scenes || []).filter((s) => s.pass).map((s) => s.id + ' (' + String(s.product_name || '').slice(0, 40) + ', ' + String(s.setting || s.scene_id || '').slice(0, 70) + (s.covers && s.covers.length ? ', planned for ' + s.covers.join(' ') : '') + ')').join('; ') || 'none';
  const lines = batch.map((sl) => {
    const opts = Object.entries(options[sl] || {}).filter(([, ids]) => ids.length > 1).map(([part, ids]) => '    ' + part + ': ' + ids.map((id) => id + (LAYOUT_NOTES[id] ? ' (' + LAYOUT_NOTES[id] + ')' : '')).join(' | ')).join('\n');
    const it = intents[sl] && intents[sl].intents && intents[sl].intents.length ? '\n  angle intents (code): ' + intents[sl].intents.join(', ') : '';
    return sl + ': ' + angleOf(sl, plans[sl]) + it + '\n  text styles: ' + (textStyles[sl] || []).join(', ') + '\n' + opts;
  }).join('\n');
  const hist = (history || []).slice(-6).map(([s, p]) => s + ': ' + Object.entries(p || {}).filter(([kk]) => kk !== 'why').map(([kk, v]) => kk + '=' + v).join(', ')).join('\n') || 'none';
  const system = 'You are the creative director orchestrating one brand\'s email series. You pick layouts and hero types by ID only; you never write copy or HTML. Every email must look different from the others: different body sections per email, fitted to that email\'s angle (reviews layouts for social proof, education layouts for how-to, product layouts for launches and spotlights), never the same section as the email before. The options listed per email were already narrowed by code to layouts that suit its angle intents; pick the one that best fits the story of THIS email.';
  const user = 'Brand: ' + brand + '.\nHero scenes (Muse, the only hero images; each at most ' + cap + ' emails, never in neighbouring emails; code assigns the welcome emails): ' + sc + '.\nText-hero styles (founder letters and founder-update campaigns only): T-HEADLINE (headline-led), T-OFFER (welcome offer number), T-STAT (review rating), T-LETTER (personal note card).\n' +
    'Hero rules: for a campaign give "scene": the S id whose subject best fits the email\'s angle (prefer the emails a scene was planned for); for a founder-type email give a "text_style" that fits the angle.\n' +
    'Earlier emails in the series (do not repeat their sections next to them):\n' + hist + '\nEmails to plan:\n' + lines +
    '\nReturn {"emails":{"<slot>":{"scene":"<S id or empty>","text_style":"<style or empty>","parts":{"<part>":"<id>"},"why":"<max 15 words: why these sections fit this email\'s angle>"}}} for every email listed.';
  return { system, user };
}
export function validateOrch(j, batch, options, scenes, textStyles) {
  if (!j || !j.emails || typeof j.emails !== 'object') return { ok: false, why: 'no emails object' };
  const out = {}; const sceneIds = new Set((scenes || []).filter((s) => s.pass).map((s) => s.id));
  for (const sl of batch) {
    const e = j.emails[sl]; if (!e || typeof e !== 'object') continue;
    const parts = {};
    for (const [part, id] of Object.entries(e.parts || {})) if ((options[sl] || {})[part] && options[sl][part].includes(id)) parts[part] = id;
    out[sl] = { scene: sceneIds.has(e.scene) ? e.scene : null, text_style: (textStyles[sl] || []).includes(e.text_style) ? e.text_style : null, parts, why: typeof e.why === 'string' ? e.why.replace(/\s+/g, ' ').trim().slice(0, 140) : '' };
  }
  const n = Object.keys(out).length;
  return n >= Math.ceil(batch.length * 0.8) ? { ok: true, emails: out } : { ok: false, why: 'covered ' + n + '/' + batch.length };
}
export async function orchestrate(env, { plans, options, scenes = [], cat, k, history = [], brand = '', cap = MAX_USES }) {
  const slots = Object.keys(options || {}).filter((s) => plans[s]).sort((a, b) => seriesIdx(a) - seriesIdx(b));
  const textStyles = {};
  for (const sl of slots) textStyles[sl] = textStylesFor(sl, plans[sl], cat, k);
  // t57 v253 step 4: options narrowed to the email's angle in code before Haiku sees them; picks re-checked after (enforceFit)
  const fit = fitOptions(Object.fromEntries(slots.map((sl) => [sl, options[sl]])), plans); const fopts = fit.options;
  const batches = chunk(slots, ORCH_BATCH);
  const res = await pool(batches, 5, async (batch) => {
    const { system, user } = orchPrompt({ batch, plans, options: fopts, scenes, history, brand, textStyles, intents: fit.intents, cap });
    let got = null;
    const v = await strictCall(env, { system, content: user, maxTokens: 12000, timeoutMs: 70000, label: 'orchestrate', validate: (j) => { got = validateOrch(j, batch, fopts, scenes, textStyles); return got.ok ? true : got.why; } });
    return { emails: v.json && got && got.ok ? got.emails : {}, cost: v.cost || 0, error: v.json ? null : v.error, batch };
  });
  const emails = {}; let cost = 0; const errors = []; const defaulted = [];
  for (const r of res) { cost += (r && r.cost) || 0; if (r && r.error) errors.push(r.error); Object.assign(emails, (r && r.emails) || {}); for (const sl of (r && r.batch) || []) if (!emails[sl]) defaulted.push(sl); }
  const ef = enforceFit(emails, fopts, fit.intents, history, slots);
  return { emails: ef.emails, cost: +cost.toFixed(5), errors: errors.slice(0, 4), defaulted, textStyles, options: { ...options, ...fopts }, intents: fit.intents, fit_report: fit.report, fit_fixes: ef.fixes };
}

// ---------- uniqueness ledger (code, after enforceSeries) ----------
// force: { slot: { part: id } } (mutated copy returned); options from applySectionVariety({ collect }); history [[slot, picks]]
export function ledgerEnforce({ force = {}, options = {}, history = [] } = {}) {
  const out = JSON.parse(JSON.stringify(force || {})); const adjusted = [];
  const count = {}; const last = {}; const sigs = new Set();
  const sigOf = (p) => Object.entries(p || {}).filter(([kk, v]) => !['footer', 'divider', 'mode', 'why'].includes(kk) && v && v !== 'as-is').map(([kk, v]) => kk + '=' + v).sort().join('|');
  const bump = (part, id) => { (count[part] = count[part] || {})[id] = (count[part][id] || 0) + 1; last[part] = id; };
  for (const [, p] of (history || []).slice().sort((a, b) => seriesIdx(a[0]) - seriesIdx(b[0]))) { for (const [part, id] of Object.entries(p || {})) if (part !== 'why') bump(part, id); const s = sigOf(p); if (s) sigs.add(s); }
  const slots = Object.keys(options || {}).sort((a, b) => seriesIdx(a) - seriesIdx(b));
  for (const slot of slots) {
    const f = (out[slot] = out[slot] || {}); const opts = options[slot] || {};
    const n = (part, id) => ((count[part] || {})[id] || 0);
    const choose = (part, avoid) => { const allowed = (opts[part] || []).filter((id) => !avoid.includes(id)); if (!allowed.length) return null; const min = Math.min(...allowed.map((id) => n(part, id))); return allowed.find((id) => n(part, id) === min); };
    if (slot !== 'welcome-1') {
      for (const part of Object.keys(opts)) {
        if (part === 'hero' || part === 'footer' || part === 'divider' || part === 'mode' || part === 'topbar' || part === 'header') continue;
        const cur = f[part];
        // body sections: never the same as the email before that had the family; closings at most CLOSING_MAX times in the series
        const bad = (cur && cur !== 'as-is' && cur === last[part]) || (part === 'closing' && cur && cur !== 'as-is' && n(part, cur) >= CLOSING_MAX);
        if (cur === undefined && !NON_BODY.has(part) && last[part] && (opts[part] || []).length > 1) { const c = choose(part, [last[part]]); if (c) { f[part] = c; adjusted.push(slot + '.' + part + ': (rotation) -> ' + c + ' (spread)'); } continue; }
        if (bad) { const c = choose(part, [cur, last[part]].filter(Boolean)); if (c) { adjusted.push(slot + '.' + part + ': ' + cur + ' -> ' + c + (part === 'closing' ? ' (closing cap / neighbour)' : ' (same as the email before)')); f[part] = c; } }
      }
      // no two emails with the same section set: swap the first body family that has another option
      if (sigOf(f) && sigs.has(sigOf(f))) {
        for (const part of Object.keys(opts).filter((p) => !['hero', 'footer', 'divider', 'mode'].includes(p))) {
          const c = choose(part, [f[part]]); if (!c) continue;
          adjusted.push(slot + '.' + part + ': ' + f[part] + ' -> ' + c + ' (same section set as an earlier email)'); f[part] = c;
          if (!sigs.has(sigOf(f))) break;
        }
      }
    }
    for (const [part, id] of Object.entries(f)) if (id !== undefined) bump(part, id);
    const s = sigOf(f); if (s) sigs.add(s);
  }
  return { force: out, adjusted };
}

// ---------- image ledger: which hero each email gets ----------
// ledger: { uses: { key: [seriesIdx] }, slots: { slot: { type, asset, style, why } } } (per prospect, reset on the flow run)
export function canUse(ledger, key, idx) { const u = (ledger.uses[key] || []); return u.length < capOf(ledger) && u.every((j) => Math.abs(j - idx) >= REUSE_GAP); }
export function applyScene(hero, sc) {
  hero.image = sc.url; hero.copy_blur = sc.blur ? 1 : 0; hero.copy_lift = sc.lift || 0; hero.logo_zone = sc.logo_zone || null; hero.image_id = 'AI-KIT-' + sc.id; hero.ai_scene = true; hero.image_h = 940; hero.image_aspect = '2:3'; hero.image_ratio = sc.w && sc.h ? +(sc.h / sc.w).toFixed(3) : 1.5; hero.focus = 'center 60%'; hero.edge = null; hero.layout = null; hero.text_only = false; hero.text_style = null; hero.framed = false; hero.cutout = false;
}
export function applyText(hero, style, { cat, k, idx = 0 } = {}) {
  hero.image = null; hero.image_id = null; hero.ai_scene = false; hero.edge = null; hero.layout = null; hero.framed = false; hero.cutout = false; hero.text_only = true; hero.text_style = style;
  if (style === 'T-QUOTE') hero.text_quote = quoteFor(cat, idx);
  if (style === 'T-STAT') hero.text_stat = cat && cat.review_stats ? { rating: cat.review_stats.rating, count: cat.review_stats.count } : null;
}
// v263 (the owner 11:06 / 11:09 AM Dec 16): the hero pool is the brand's 6 Muse scenes ONLY. Removed here, with why they existed:
//  - photo heroes (applyPhoto, P*) and studio heroes (applyStudio, T*: a front shot shown on its sampled ground, rendered by heroFramed)
//    were the v252 "photo-rich brand" pool that let fewer scenes be bought; they put real photos (and the framed / blended pack look)
//    into heroes.
//  - the least-used reuse after the pools ran dry (v260 HERO-IMAGE) and forceImageHero (the replace pass) existed so a welcome email
//    never shipped without a picture; both ignored MAX_USES / REUSE_GAP, which is how one image landed back to back / over the cap.
//  - the "unused paid scene" pass (v260 BUDGET-REQUIRED) swapped photo / studio heroes for unused scenes; with every scene owned by
//    a welcome email (below) nothing is left unused.
// Now: W1, W3, W4, W5, W6, W7 each get a DISTINCT scene (the scene whose covers[0] is that email, else the next free one); W2 / W8
// never get a scene; founder-type (text) campaigns keep their text hero; every other campaign reuses a scene only within MAX_USES and
// REUSE_GAP. When no scene is left (fewer than 6 passed, or the cap / gap holds) the email ships with NO hero image: a clean copy band
// (applyNoImage), never a real photo.
export function applyNoImage(hero) {
  hero.image = null; hero.image_id = null; hero.images = []; hero.ai_scene = false; hero.edge = null; hero.layout = null; hero.framed = false; hero.cutout = false;
  hero.text_only = false; hero.text_style = null; hero.no_image = true; hero.ledger = true;
}
export function assignHeroes(plans, { scenes = [], cat, k, picks = {}, ledger }) {
  ledger.uses = ledger.uses || {}; ledger.slots = ledger.slots || {};
  const pool = (scenes || []).filter((s) => s && s.pass && s.url).sort((a, b) => (b.score || 0) - (a.score || 0));
  const slots = Object.keys(plans).filter((s) => plans[s] && /^(welcome|campaign)-\d+$/.test(s)).sort((a, b) => seriesIdx(a) - seriesIdx(b));
  const report = {}; let lastStyle = null;
  const prevSlot = (i) => Object.entries(ledger.slots).filter(([s]) => seriesIdx(s) === i - 1)[0];
  const uses = (sc) => (ledger.uses['S:' + sc.id] || []);
  const welcomeOwner = (sc) => Object.entries(ledger.slots).find(([s, r]) => /^welcome-/.test(s) && r && r.type === 'scene' && r.asset === sc.id);
  // v264: the series cap (ledger.hero_cap, set once on the flow run); without one, size it from the scene-hero slots in this call
  if (!ledger.hero_cap) ledger.hero_cap = heroCap(slots.filter((sl) => !/^welcome-[28]$/.test(sl) && !isFounderEmail(plans[sl])).length);
  const CAP = capOf(ledger);
  for (const slot of slots) {
    const plan = plans[slot]; const hero = (plan.sections || []).find((x) => x.type === 'hero');
    if (!hero || hero.variant === 'H-P') { report[slot] = { type: 'founder' }; continue; } // founder portrait heroes stay
    const idx = seriesIdx(slot); const pick = picks[slot] || {};
    const pv = prevSlot(idx); if (pv) lastStyle = pv[1].style || null;
    // free-design package: the kit's own AI hero (image-kit attachKit) stays when there is no scene kit
    if (!pool.length && hero.ai_scene && /^AI-/.test(String(hero.image_id || '')) && hero.image) { report[slot] = { type: 'kit', asset: hero.image_id }; continue; }
    let rec = null;
    if (/^welcome-[28]$/.test(slot) || isFounderEmail(plan)) {
      // founder letters / founder-update campaigns: a text-led hero (capped styles), never a scene from the 6
      const styles = textStylesFor(slot, plan, cat, k);
      const usedN = (s) => Object.values(ledger.slots).filter((x) => x && x.type === 'text' && x.style === s).length;
      const ok = styles.filter((s) => s !== lastStyle && usedN(s) < TEXT_STYLE_MAX);
      const st = (pick.text_style && ok.includes(pick.text_style) && pick.text_style) || ok.filter((s) => s !== 'T-HEADLINE').sort((a, b) => usedN(a) - usedN(b))[0] || (ok.includes('T-HEADLINE') ? 'T-HEADLINE' : null);
      if (st) { applyText(hero, st, { cat, k, idx }); hero.ledger = true; rec = { type: 'text', style: st, why: 'founder letter / founder-type campaign: text hero' }; }
      else { applyNoImage(hero); rec = { type: 'none', why: 'founder-type email, text styles capped: copy band' }; }
    } else {
      let free = pool.filter((sc) => uses(sc).length < CAP && uses(sc).every((j) => Math.abs(j - idx) >= REUSE_GAP));
      // v264 (the owner pt683u: "hero images everywhere, always"): a non-founder email never ships without a scene while any scene passed.
      // When every scene is at the cap (more campaign rows than the up-front count, or fewer than 6 scenes passed), the least-used scene
      // that is NOT in the email right before is used over the cap (REUSE_GAP still holds); recorded on the ledger as over_cap.
      let overCap = false;
      if (!free.length) { const g = pool.filter((sc) => uses(sc).every((j) => Math.abs(j - idx) >= REUSE_GAP)).sort((x, y) => uses(x).length - uses(y).length || (y.score || 0) - (x.score || 0)); if (g.length) { free = [g[0]]; overCap = true; } }
      let a = null; let why = '';
      if (WELCOME_SCENE_SLOTS.includes(slot)) {
        const own = free.filter((sc) => !welcomeOwner(sc));
        a = own.find((sc) => (sc.covers || [])[0] === slot) || own.find((sc) => (sc.covers || []).includes(slot)) || own[0] || null; why = a ? 'welcome email: its own scene' : '';
        if (!a) { a = free[0] || null; why = a ? 'welcome email: fewer than 6 scenes passed, reused within MAX_USES / REUSE_GAP' : ''; }
      } else {
        const camp = plan.campaign || {};
        a = (pick.scene && free.find((sc) => sc.id === pick.scene)) || free.find((sc) => (sc.covers || []).includes(slot)) || free.find((sc) => sc.product && sc.product === camp.product_id) ||
          free.slice().sort((x, y) => uses(x).length - uses(y).length || (y.score || 0) - (x.score || 0))[0] || null;
        why = a ? 'campaign: scene reused within MAX_USES / REUSE_GAP' : '';
      }
      if (a) { applyScene(hero, a); hero.ledger = true; (ledger.uses['S:' + a.id] = ledger.uses['S:' + a.id] || []).push(idx); rec = { type: 'scene', asset: a.id, why: overCap ? 'every scene at the cap (' + CAP + '): least-used scene, never adjacent' : why, ...(overCap ? { over_cap: true } : {}) }; }
      else { applyNoImage(hero); rec = { type: 'none', why: pool.length ? 'only one scene passed and it is in the email right before: no hero image' : 'no Muse scene passed (2 attempts + 1 description-only): no hero image' }; }
    }
    ledger.slots[slot] = rec; report[slot] = rec; lastStyle = rec.style || null;
  }
  return report;
}

// the 23 email angles known upfront (welcome jobs + the prospect's campaign calendar rows), for the scene plan
export function seriesAngles(p, scope = 'all') {
  const out = [];
  if (scope !== 'campaigns') for (let i = 1; i <= 8; i++) out.push({ slot: 'welcome-' + i, angle: 'welcome ' + i + ': ' + WELCOME_JOB[i] });
  if (scope !== 'welcome') ((p && p.campaigns) || []).map((c) => c && (c.row || c)).filter(Boolean).slice(0, 15).forEach((c, i) => out.push({ slot: 'campaign-' + (i + 1), angle: [c.theme || c.title || c.name, c.angle || c.hook || c.brief].filter(Boolean).map((x) => String(x).slice(0, 80)).join(' - ') }));
  return out;
}

// ---------- v257 (the owner t593u): founder emails rotate through DIFFERENT founder templates ----------
// Taffy: W2 (FN-CARD) and W8 (FN-STORY) both rendered "circle headshot + centred letter", C4 turned the founder letter into a short
// article (no photo, no greeting, no sign-off) and C15 used the email card. Every founder opening (W2, W8 and founder campaigns) now gets
// a template whose LOOK was not used before in the series; recorded in the image ledger
// so later campaign batches and single-email regenerates keep going down the list. Deterministic, no model call.
// v264 (the owner pt683u, Taffy Jan 26 shipped without Jonathan's photo): FOUNDER_PHOTO_MAX (2) is removed. It let only 2 founder emails
// show the uploaded photo, so the 3rd (campaign-13) could only take a photo-less look (FN-QUOTE was marked photo:false) and
// applyFounderLook blanked the photo. Now, with an uploaded founder photo every founder email rotates through the PHOTO looks
// (FN-QUOTE shows the founder circle, as its layout comment says); without one, only the photo-less looks are used.
export const FOUNDER_LOOKS = [
  { id: 'FN-CARD', look: 'circle', photo: true }, // v261 (the owner): the round-photo founder card is the default
  { id: 'letter-email', look: 'mail', photo: false },
  { id: 'FN-POLA', look: 'polaroid', photo: true },
  { id: 'FN-QUOTE', look: 'quote', photo: true }, // v264: the founder circle beside the name (sections-y.js founderQuote)
  { id: 'FN-SIGNED', look: 'letterhead', photo: true },
  { id: 'FN-MAIL', look: 'mail', photo: true },
  { id: 'FN-STORY', look: 'circle', photo: true },
  { id: 'FN-ARCH', look: 'arch', photo: true, needsHeadroom: true }, // v261: only when code measured room around the founder's head
];
const FOUNDER_TYPES = new Set(['founder-note', 'letter-email', 'edu-article', 'letter']);
export function founderOpening(plan) {
  const secs = (plan && plan.sections) || [];
  const i = secs.findIndex((x) => x && x.type !== 'topbar');
  const s = secs[i];
  if (!s || !FOUNDER_TYPES.has(s.type) || !(s.sign_name || s.from_line || /^FN-/.test(String(s.variant || '')))) return null;
  if (!(s.paragraphs || []).filter(Boolean).length) return null;
  return { i, s };
}
export function applyFounderLook(s, opt, { photo = true, plan = null } = {}) {
  const heading = strip(s.heading_html || s.heading);
  if (opt.id === 'letter-email') return { ...s, type: 'letter-email', variant: s.variant, subject: s.subject || heading || ((plan && plan.campaign && strip(plan.campaign.theme)) || ''), photo: '', photo_hidden: true };
  return { ...s, type: 'founder-note', variant: opt.id, photo: photo ? s.photo : '', ...(photo ? {} : { photo_hidden: true }) };
}
export function rotateFounders(plans, ledger, { archOk = false } = {}) {
  ledger.slots = ledger.slots || {};
  const slots = Object.keys(plans || {}).filter((s) => plans[s] && /^(welcome|campaign)-\d+$/.test(s)).sort((a, b) => seriesIdx(a) - seriesIdx(b));
  const report = {};
  for (const slot of slots) {
    const fo = founderOpening(plans[slot]); if (!fo) continue;
    const idx = seriesIdx(slot);
    const prior = Object.entries(ledger.slots).filter(([sl, r]) => sl !== slot && r && r.type === 'founder' && seriesIdx(sl) < idx);
    const usedLooks = new Set(prior.map(([, r]) => r.look));
    const hasPhoto = !!fo.s.photo;
    const prevLook = (prior.sort((a, b) => seriesIdx(b[0]) - seriesIdx(a[0]))[0] || [])[1];
    const photoOk = (o) => (hasPhoto ? !!o.photo : !o.photo || o.id === 'FN-QUOTE'); // FN-QUOTE without a photo shows the logo circle
    const fits = (o) => !usedLooks.has(o.look) && (!o.needsHeadroom || archOk) && photoOk(o);
    let opt = FOUNDER_LOOKS.find(fits);
    // more founder emails than looks: the least-used look that is not the previous one, photo only within the cap
    if (!opt) { const cnt = (lk) => prior.filter(([, r]) => r.look === lk).length; opt = FOUNDER_LOOKS.filter((o) => (!o.needsHeadroom || archOk) && photoOk(o) && (!prevLook || o.look !== prevLook.look)).sort((a, b) => cnt(a.look) - cnt(b.look))[0] || (hasPhoto ? FOUNDER_LOOKS[0] : FOUNDER_LOOKS[1]); }
    const usePhoto = !!(opt.photo && hasPhoto);
    const before = fo.s.type + (fo.s.variant ? ':' + fo.s.variant : '');
    plans[slot].sections[fo.i] = applyFounderLook(fo.s, opt, { photo: usePhoto, plan: plans[slot] });
    const rec = { type: 'founder', style: opt.id, look: opt.look, photo: usePhoto, why: 'founder rotation (' + before + ' -> ' + opt.id + ')' };
    ledger.slots[slot] = rec; report[slot] = rec;
  }
  return report;
}

// ---------- v257: series hero check over the image ledger (what each email ACTUALLY got) ----------
// families: a Muse scene by asset, a text hero by style, a founder template by look. Caps: an image asset or a
// text style at most 2x, a founder look once (v264: no founder-photo cap), a scene at most ledger.hero_cap, no customer-quote hero, no text hero right
// after a text hero.
export function heroSeriesCheck(ledger) {
  const rows = Object.entries((ledger && ledger.slots) || {}).filter(([s, r]) => r && /^(welcome|campaign)-\d+$/.test(s)).sort((a, b) => seriesIdx(a[0]) - seriesIdx(b[0]));
  const famOf = (r) => r.type === 'text' ? 'text:' + r.style : r.type === 'founder' ? 'founder:' + r.look : r.type + ':' + r.asset;
  const by = {};
  for (const [s, r] of rows) (by[famOf(r)] = by[famOf(r)] || []).push(s);
  const issues = [];
  for (const [f, ss] of Object.entries(by)) { const cap = /^founder:/.test(f) ? 1 : /^text:/.test(f) ? 2 : capOf(ledger); if (ss.length > cap) issues.push(f + ' used ' + ss.length + 'x (' + ss.join(', ') + '), cap ' + cap); }
  for (let i = 1; i < rows.length; i++) if (rows[i][1].type === 'scene' && rows[i - 1][1].type === 'scene' && rows[i][1].asset === rows[i - 1][1].asset && seriesIdx(rows[i][0]) === seriesIdx(rows[i - 1][0]) + 1) issues.push(rows[i - 1][0] + ' and ' + rows[i][0] + ': the same scene back to back');
  for (const [s, r] of rows) if (r.type === 'text' && r.style === 'T-QUOTE') issues.push(s + ': a customer quote as the hero');
  for (let i = 1; i < rows.length; i++) if (rows[i][1].type === 'text' && rows[i - 1][1].type === 'text' && seriesIdx(rows[i][0]) === seriesIdx(rows[i - 1][0]) + 1) issues.push(rows[i - 1][0] + ' and ' + rows[i][0] + ': two text heroes in a row');
  return { pass: !issues.length, issues: issues.slice(0, 12), emails: rows.length, distinct_heroes: Object.keys(by).length, repeated_heroes: Object.entries(by).filter(([, ss]) => ss.length > 1).map(([f, ss]) => f + ' x' + ss.length), text_heroes: rows.filter(([, r]) => r.type === 'text').length, image_heroes: rows.filter(([, r]) => r.type === 'scene').length, no_image_heroes: rows.filter(([, r]) => r.type === 'none').length, founder_heroes: rows.filter(([, r]) => r.type === 'founder').length };
}
