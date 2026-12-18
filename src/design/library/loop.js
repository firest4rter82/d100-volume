import { cardPhotoOf } from '../../assets/catalogue-adapter.js';
import { contentCheckPlan, contentCheckHtml, newSeen } from './content-qa.js';
import { isBanned } from '../../assets/catalogue-adapter.js';
import { geoInPage } from './visual-clean.js';
const geoFails = (q) => { const g = q && q.geometry; if (!g) return []; return [...(g.slivers || []).map((x) => 'off-colour sliver at ' + x + ' divider'), ...(g.outlines || []).map((x) => 'card outline on ' + x), ...(g.clipped || []).map((x) => 'clipped text: ' + x), ...(g.images || [])]; };
import { stripOfferFromPlan, mentionsOffer } from './campaign-copy.js';
import { stripButtonArrows } from '../../no-arrows.js';
// Library loop for one email: assemble -> render desktop 600 + mobile 390 in Browser Rendering -> code audit + one cheap
// vision review (brand match vs the homepage screenshot + defect list) -> code-applied fixes -> re-render. Max 2 fix rounds; keep the best.
import { toBase64 } from '../../vision.js';
import { auditInPage } from '../../qa/audit.js';
import { assembleEmail } from './assemble.js';
import { reviewEmail } from './review.js';
import { codeDefects, applyVisualFixes } from './fixes.js';
import { alignCall, alignFindings, applyAlignFixes, centreFix } from './align-qa.js';
import { ignoreVisionDefect, dedupeDefects, echoesChecklist } from './vision-filter.js';
import { DEFECTS as REVIEW_DEFECTS } from './review.js';
import { evaluateEmailGates, MAX_QA_RETRIES, trackStuck, FUTILE_RETRY_CAP } from './selfqa.js';
import { repairIdentity } from './qa-identity.js';
import { capProductCta } from './cta-label.js';
import { repairCards } from './card-qa.js';
import { siteGuard, repairOffBrand, offBrandColours } from './brand-fidelity.js';
import { enforcePlanPhotos } from './photo-rules.js';
import { BLOCKING_GATES, replaceCards, replaceHero, fillerSection, integrityGate } from './replace-qa.js';
// t414u: layout gates that a re-render of the SAME layout rarely fixes; after 2 retries the email moves to the safe layouts
export const SAFE_SWAP_GATES = ['mobile_overflow', 'text_collision'];
export function safeLayoutSwap(plan) {
  const out = [];
  const hero = (plan.sections || []).find((x) => x.type === 'hero');
  if (hero && hero.layout && hero.layout !== 'H-A' && !hero.ai_scene) { out.push(`hero ${hero.layout} -> H-A`); delete hero.layout; }
  for (const k of ['header_style', 'topbar']) if (plan[k]) { out.push(`${k} ${plan[k]} -> as-is`); delete plan[k]; }
  if (plan.mode === 'M-CARD') { out.push('mode M-CARD -> as-is'); delete plan.mode; }
  if (plan.footer_style && /WATERMARK/.test(plan.footer_style)) { out.push(`footer ${plan.footer_style} -> as-is`); delete plan.footer_style; }
  return out;
}
import { featuredFor, tiersFor } from './hero-match.js';
import { itemFor } from './planner.js';
import { applyNoImage } from './orchestrate.js';
import { priceSane, catalogMedian, priceOf, NOT_FEATURABLE, isAiImageUrl } from '../../catalog-guard.js';
import { packageKindForSlot, screenshotPackagePreview } from '../../package-preview.js';
import { cleanText, repairTree, markupIn } from '../../text-clean.js';
import { fixPlanBlurbs } from './campaign-product.js';
import { reviewItemSet } from './photo-preflight.js';
import { completePlanCopy, fixEmailHtml, textHeroAllowed, haikuRule } from './rule-registry.js';
import { REGISTRY_GATES } from './selfqa.js';
import { fillReviewCardImages } from './quality-lock.js';
import { revPicUrl } from './sections.js';
import { verifiedFronts } from './photo-rules.js';
import { auditStem } from '../../assets/catalogue-adapter.js';

const TEXT_FINAL_GATES = ['text_collision', 'section_spacing', 'card_alignment'];
const PRODUCT_GATES = ['product_image_match', 'product_price'];

export { renderFrame as renderEmailFrame };
async function renderFrame(page, html, width, dsf, { packKind = null } = {}) {
  await page.setViewport({ width, height: 1000, deviceScaleFactor: dsf });
  await page.setContent(stripButtonArrows(html), { waitUntil: 'load', timeout: 28000 }).catch(() => { });
  try { await page.evaluate('Promise.race([window.__libReady || Promise.resolve(), new Promise(r => setTimeout(r, 20000))])'); } catch (e) { }
  let libQa = null; try { libQa = await page.evaluate('window.__libQa || null'); } catch (e) { }
  let audit = null; try { audit = await page.evaluate(auditInPage, { sel: '.email', minFont: 11 }); } catch (e) { }
  // t479u: geometry check in the same browser session (slivers, card outlines, clipped text); no extra render
  let geo = null; try { geo = await page.evaluate(geoInPage); } catch (e) { }
  if (libQa && geo) libQa.geometry = geo;
  // t57 v253: section centring / button fit / block overflow measured in code on this render (align-qa.js)
  let align = null; try { align = await page.evaluate(alignCall()); } catch (e) { }
  let pack = null;
  if (packKind) {
    try { pack = await screenshotPackagePreview(page, packKind, width, 1000, dsf); } catch (e) { pack = { error: String(e && e.message || e).slice(0, 160) }; }
  }
  const png = await page.screenshot({ type: 'png', fullPage: true });
  let jpg = null; try { jpg = toBase64(await page.screenshot({ type: 'jpeg', quality: 62, fullPage: true })); } catch (e) { }
  // t57 v252: the desktop render is sent to Haiku in slices (top to bottom) so small copy, buttons and alignment stay readable
  let slices = null;
  if (width >= 600) {
    try {
      const H = await page.evaluate('Math.ceil(document.documentElement.scrollHeight)');
      const step = 1100; slices = [];
      for (let y = 0; y < H && slices.length < 6; y += step) slices.push(toBase64(await page.screenshot({ type: 'jpeg', quality: 60, captureBeyondViewport: true, clip: { x: 0, y, width, height: Math.min(step, H - y) } })));
    } catch (e) { slices = null; }
  }
  return { png, jpg, slices, audit, libQa, pack, align, viewW: width, dsf };
}


// t57 v259 (audit #3): the shared pre-render cleanup. Order: photo rules -> card QA -> content / struct check on the plan -> assemble ->
// logo filter -> centring -> content / struct check on the HTML (always last). Returns { html, contentHtml, planNotes }.
export function prepareRender(ctx, plan, { slot, cat, round = 0, gateFixes = [], timing = {}, state = {} }) {
  let planNotes = [];
  // t57 v242: product photo rules before every render (each card / gallery shows ITS OWN product's front photos, no back-of-pack,
  // no merch / out-of-season product in a generic slot, a gallery with < 3 clean front photos becomes reviews)
  try { const pr = enforcePlanPhotos({ [slot]: plan }, cat, { reviewsUsed: ctx.contentSeen && ctx.contentSeen.reviewIds }); if (pr.length) gateFixes.push({ round, failed: ['photo_rules'], fixes: pr.slice(0, 8).map((x) => x.why ? `${x.section}: ${x.from || ''}${x.to ? ' -> ' + x.to : ''} (${x.why})` : `${x.section}: ${x.product || ''} photos rebuilt (${(x.rebuilt || []).join(', ') || 'front'})`) }); } catch (e) { }
  // t469u: card QA on the plan before every render (copy owned by the card's product, no empty image slot, no Shop now default)
  try { const cq = repairCards(plan, cat, { brand: (cat && cat.brand) || '' }); timing.card_qa = (timing.card_qa || 0) + cq.ms; if (cq.fixes.length) gateFixes.push({ round, failed: ['card_copy'], fixes: cq.fixes.slice(0, 12) }); } catch (e) { }
  // t479u content half: deterministic pre-render content check (reviews, product slots, basics), shared review memory across the run
  try { ctx.contentSeen = ctx.contentSeen || newSeen(); const cc = contentCheckPlan(plan, cat, { seen: ctx.contentSeen, brand: (cat && cat.brand) || '', code: (ctx.k && ctx.k.ob && ctx.k.ob.code) || '' }); timing.content_qa = (timing.content_qa || 0) + cc.ms; planNotes = cc.notes || []; if (cc.fixes.length || cc.notes.length) gateFixes.push({ round, failed: ['content'], fixes: [...cc.fixes, ...cc.notes].slice(0, 12) }); } catch (e) { }
  // t57 v260 rule registry, plan side (every render, every path): complete copy, a matching picture on every review card, pack fronts in cards
  try { const cf = completePlanCopy(plan); if (cf.length) gateFixes.push({ round, failed: ['headline_complete'], fixes: cf.slice(0, 8) }); } catch (e) { }
  try { const ig = integrityGate(plan, cat, { site: (ctx.k && ctx.k.site) || '' }); if (ig.length) gateFixes.push({ round, failed: ['integrity'], fixes: ig.slice(0, 8) }); } catch (e) { } // v262 pre-render integrity gate (auto-swap, never blocks)
  try { const ri = fillReviewCardImages({ [slot]: plan }, [slot], cat); if (ri && ri.dropped_bundle) gateFixes.push({ round, failed: ['review_image_match'], fixes: [ri.dropped_bundle + ' bundle review(s) without a matching picture left the section'] }); } catch (e) { }
  try { const cp = cardPackFix(plan, cat, { site: (ctx.k && ctx.k.site) || '' }); if (cp.length) gateFixes.push({ round, failed: ['card_pack'], fixes: cp.slice(0, 8) }); } catch (e) { }
  let html = assembleEmail(ctx, plan);
  if (Array.isArray(plan.qa_centre) && plan.qa_centre.length) { const cf = centreFix(html, plan.qa_centre, plan.qa_centre_n); html = cf.html; if (cf.skipped) state.centreSkipped = cf.skipped; } // t57 v253 code centring fix (before the content / struct check, which stays last)
  let contentHtml = null;
  try { contentHtml = contentCheckHtml(html, { code: slot.startsWith('campaign') ? '' : ((ctx.k && ctx.k.ob && ctx.k.ob.code) || ''), site: (ctx.k && ctx.k.site) || '' }); html = contentHtml.html; timing.content_qa = (timing.content_qa || 0) + contentHtml.ms; if (planNotes.length) contentHtml.issues = [...(contentHtml.issues || []), ...planNotes.slice(0, 6)]; } catch (e) { }
  // t57 v260 rule registry, HTML side (before the render, so the screenshots match): one brand mark at the top, no giant footer
  // wordmark, no headline ending on a dangling word
  try { const fx = fixEmailHtml(html, { slot, brand: (cat && cat.brand) || '' }); if (fx.fixed.length) { html = fx.html; gateFixes.push({ round, failed: ['registry_html'], fixes: fx.fixed.slice(0, 6) }); } } catch (e) { }
  return { html, contentHtml, planNotes };
}

// t57 v260 (rule CARD-PACK, image-slot contract): a product card never shows a lifestyle / AI scene photo. The card takes its own
// product's pack front; a product with none is replaced by a verified alternative (replaceCards), never left with the scene.
const CARD_SECS = /^(products|products-.+|spotlight|annotated|cutout-stage|collection-bands)$/;
export function cardPackFix(plan, cat, { site = '' } = {}) {
  const log = []; if (!cat || !cat.hero_ready || !cat.hero_ready.size) return log;
  const isScene = (u) => !!u && cat.hero_ready.has(auditStem(u));
  const ownPack = (pid) => { const pr = (cat.products || []).find((p) => p && p.id === pid); if (!pr) return null;
    const v = (verifiedFronts(cat, pid) || []).filter((u) => !isScene(u)); if (v.length) return v[0];
    const ph = cardPhotoOf({ photos: (pr.photos || []).filter((x) => x && x.url && !x.scene && !isScene(x.url)) }, cat); return ph ? ph.url : null; };
  const bad = new Set();
  for (const s of (plan && plan.sections) || []) {
    if (!s || !CARD_SECS.test(String(s.type || ''))) continue;
    for (const it of [...(Array.isArray(s.items) ? s.items : []), ...(s.item ? [s.item] : [])]) {
      if (!it || typeof it.quote === 'string' || !it.product || !isScene(it.image)) continue;
      const u = ownPack(it.product);
      if (u) { log.push(it.product + ': scene photo -> pack front'); it.image = u; it.fit = 'contain'; delete it.alts; continue; }
      // v261 card ladder (the owner): pack front -> the product's OTHER real photos -> another single product (replaceCards) -> one fewer card.
      // The product's own scene photo is allowed in its own card when it has no pack front (recorded so the CARD-PACK gate accepts it).
      const pr = (cat.products || []).find((p) => p && p.id === it.product);
      const own = pr && (pr.photos || []).find((x) => x && x.url && !x.banned && x.view !== 'back' && x.kind !== 'text-image' && x.kind !== 'junk');
      if (own) { cat.card_own_ok = cat.card_own_ok || new Set(); cat.card_own_ok.add(auditStem(own.url)); if (own.url !== it.image) { it.image = own.url; it.fit = 'cover'; } log.push(it.product + ': no pack front -> its own real photo'); continue; }
      bad.add(it.product);
    }
  }
  if (bad.size) log.push(...replaceCards(plan, cat, bad, { site }).map((x) => x + ' (CARD-PACK: no pack front)'));
  return log;
}

const score = (defects, bm) => defects.filter((d) => d.severity === 'blocking').length * 10 + defects.filter((d) => d.severity === 'minor').length * 3 + bm.filter((b) => b.pass === false).length * 4;


export async function runLibraryEmail(env, page, ctx, plan, { slot, cat, siteRef, productRefs = [], maxRounds = 0, review = true, heroPicked = false, heroBands = null, heroBody = {}, packageType = 'full', finalPass = false }) {
  const heroLock = heroPicked;
  const rounds = []; const state = { heroPicked: heroLock, offer: ctx.k && ctx.k.ob };
  // t57 v260: every fix path asks the ONE validator before a hero turns into text (welcome: never; campaigns: within the series caps)
  state.textOk = () => (ctx.textHeroOk ? ctx.textHeroOk(slot) : textHeroAllowed(slot, { plan }));
  const timing = { assembly: 0, render: 0, qa: 0 };
  let best = null;
  const gateFixes = [];
  // v263: no hero photo ladder (it walked real photos -> extension -> cut-out -> pack-shot -> frame for a failed seam / product gate);
  // heroes are Muse scenes, text heroes or no image, so a hero gate is fixed in code below or flagged, never by swapping in a photo
  // t389u: copy is repaired BEFORE the first render (descriptive product blurbs, split words / stray spaces); the gates re-check what was rendered
  state.vocab = ctx.vocab || null;
  // t407u: product identity repair before the first render (own photo, own name, own price from the catalogue)
  try { const idf = repairIdentity(plan, cat); if (idf.length) gateFixes.push({ round: -1, failed: ['product_identity'], fixes: idf.slice(0, 12) }); } catch (e) { }
  // t56: website colour fidelity before the first render: an accent the site does not use (e.g. a scraped sale red on Ridge) is
  // replaced with the nearest real site colour; what is left after that is reported on the email's self-QA
  let guard = null;
  try { guard = siteGuard(ctx.k || {}, ctx.t || {}); const bf = repairOffBrand(plan, guard, ctx.k || {}); state.brandAccent = { site_hues: guard.siteHues, banned: guard.banned, fixed: bf.slice(0, 12) }; if (bf.length) gateFixes.push({ round: -1, failed: ['brand_accent'], fixes: bf.slice(0, 12) }); } catch (e) { }
  try { const fb = fixPlanBlurbs(plan, cat); const sp = repairTree(plan, state.vocab); if (fb.length || sp) gateFixes.push({ round: -1, failed: [], fixes: [...(fb.length ? [`product descriptions rewritten (${fb.length})`] : []), ...(sp ? [`stray spaces repaired in ${sp} field(s)`] : [])] }); } catch (e) { }
  // t380u: featured product / category -> photo tiers, used by every hero swap in this loop
  { const feat = featuredFor(plan, cat); if (feat) { state.feat = feat; state.featTiers = tiersFor(cat, feat); state.featMin = feat.min || 1; state.featRequired = state.featMin >= 1 && [...state.featTiers.values()].some((t) => t >= state.featMin); } }
  // t479u single-pass QA: the first render, then at most ONE deterministic fix + re-render; no retry ladders or extensions
  let limitRounds = Math.min(1, maxRounds + MAX_QA_RETRIES), textExtended = false, productExtended = false;
  let rendered = 0;
  let contentHtml = null;
  let planNotes = []; // t57 v248: structural problems the plan check could not fix reach the dashboard with the HTML issues
  for (let round = 0; round <= limitRounds; round++) {
    const ta = Date.now();
    // t57 v259 (audit #3): the pre-render cleanup is ONE shared helper (prepareRender), so every render (QA rounds, the replace pass, the
    // final campaign review) gets the same photo rules, card QA, content + struct check, logo / centring fixes and the HTML check LAST
    const pre = prepareRender(ctx, plan, { slot, cat, round, gateFixes, timing, state });
    let html = pre.html; contentHtml = pre.contentHtml; planNotes = pre.planNotes;
    const tb = Date.now();
    const packKind = packageKindForSlot(slot, packageType);
    const d = await renderFrame(page, html, 600, 2, { packKind });
    const m = await renderFrame(page, html, 390, 1);
    const tc = Date.now();
    const code = codeDefects({ desktop: d.audit, mobile: m.audit });
    // automated mobile overflow / clutter check (the owner t330u), from the page runtime's mobile_fit pass
    const mf = (m.libQa && m.libQa.mobile_fit) || (d.libQa && d.libQa.mobile_fit) || null;
    if (mf) {
      for (const x of mf.overflow || []) code.push({ id: 'M1', severity: 'blocking', view: 'mobile', where: 'mobile overflow', evidence: String(x), fix: 'none', source: 'code' });
      for (const x of mf.clutter || []) code.push({ id: 'M2', severity: 'review', view: 'mobile', where: 'mobile clutter', evidence: String(x), fix: 'none', source: 'code' });
    }
    let vis = null;
    // vision review only on the first round (advisory); QA retries re-run the free code gates only
    const doReview = review && round === 0;
    if (doReview && d.jpg && m.jpg) {
      const candidates = [...cat.lifestyle.map((x) => x.id + ':' + x.kind), ...cat.products.slice(0, 10).map((p) => `${p.id} ${p.name} (${p.photos.slice(0, 4).map((x) => x.id + ':' + x.kind).join(', ')})`)].join('\n');
      vis = await reviewEmail(env, { desktopB64: d.jpg, desktopSlices: d.slices, mobileB64: m.jpg, siteRef, productRefs, slot, candidates });
      // preview v102 W2: the cheap reviewer returned no brand-match rows at all, so the email could not be judged.
      // One retry (about $0.0005) before the round is marked unreviewed.
      const hasRows = (v) => !!(v && v.brand_match && v.brand_match.some((b) => b.pass !== null));
      if (!hasRows(vis)) {
        const again = await reviewEmail(env, { desktopB64: d.jpg, desktopSlices: d.slices, mobileB64: m.jpg, siteRef, productRefs, slot, candidates });
        if (hasRows(again) || !vis) vis = again;
        if (vis) vis.retried = true;
      }
    }
    const rawVision = (vis && vis.defects) || [];
    const ctxv = { slot, plan, cat };
    const visionKept = [], visionIgnored = [];
    for (const x of rawVision) {
      let why = ignoreVisionDefect(x, ctxv);
      if (!why && echoesChecklist(x, REVIEW_DEFECTS.map((r) => r[2]))) why = 'echoes the checklist wording, not an observation';
      // the hero picker looked at the candidate photos; a vision hero_swap on that hero is not applied
      if (!why && x.fix === 'hero_swap' && x.id === 'B5' && state.heroPicked) why = 'hero chosen by the hero picker';
      // test AI hero source: never swap it out
      if (!why && x.fix === 'hero_swap' && String(((plan.sections || []).find((h) => h.type === 'hero') || {}).image_id || '').startsWith('AI-')) why = 'test AI hero source is fixed';
      if (why) visionIgnored.push({ ...x, ignored: why }); else visionKept.push(x);
    }
    const td = Date.now();
    timing.assembly += tb - ta; timing.render += tc - tb; timing.qa += td - tc;
    const visionOk = !doReview ? false : !!(vis && vis.brand_match && vis.brand_match.some((b) => b.pass !== null));
    const defects = [...dedupeDefects(code), ...dedupeDefects(visionKept)];
    const bm = (vis && vis.brand_match) || [];
    // A round whose vision review did not come back cannot be ranked against reviewed rounds: penalise it so it is
    // only chosen when every round lacks a review (Ridge run: W2/W8 "best" rounds had no vision rows, score 10).
    const entry = { round, plan_snapshot: JSON.parse(JSON.stringify(plan)), html, jpg: d.jpg || null, slices: d.slices || null, mjpg: m.jpg || null, align: [], desktop: d.png, mobile: m.png, pack: d.pack || null, libQa: d.libQa, code_defects: code, mobile_fit: (m.libQa && m.libQa.mobile_fit) || null, vision: vis, defects, vision_ignored: visionIgnored, vision_ok: visionOk, brand_match: bm, score: score(defects, bm) + (doReview && !visionOk ? 1000 : 0), fixes_applied: [] };
    rounds.push(entry);
    // Worker self-QA gates (code only): mobile overflow, off-palette, contrast, copy on product, broken images, baked text
    entry.gates = evaluateEmailGates({ slot, plan, cat, dAudit: d.audit, mAudit: m.audit, dLib: d.libQa, mLib: m.libQa, heroBand: heroBands, html, offer: ctx.k.ob });
    entry.gate_fixes = [];
    entry.degraded = copyDegraded(plan);
    if (!best || gateScore(entry) < gateScore(best)) best = entry;
    // t468u: welcome emails now render 3 at a time; only the best round's images / html / plan are kept (each round is ~3-4 MB)
    for (const r of rounds) if (r !== best) { r.desktop = null; r.mobile = null; r.pack = null; r.html = null; r.plan_snapshot = null; r.jpg = null; r.slices = null; r.mjpg = null; }
    rendered++;
    entry.align = alignFindings(d.align, m.align); // t57 v253
    const geoBad = geoFails(entry.libQa);
    if (geoBad.length) entry.geometry_fails = geoBad;
    // t57 v252 (the owner t561u/t568u): Haiku's single-pass visual QA -> deterministic fixes -> at most ONE re-render. What no fix covers is flagged.
    // t57 v253: the code alignment / button-fit fixes join the SAME single re-render (no extra round, no model call)
    if (round === 0) {
      const fixedNow = [];
      if (doReview) {
        const vf = applyVisualFixes(plan, visionKept, cat, state);
        state.visualQa = { codes: [...new Set(visionKept.filter((x) => x.severity === 'blocking').map((x) => x.id))], fixed: vf.applied, flagged: vf.flagged, reviewed: visionOk };
        fixedNow.push(...vf.applied);
      }
      if (entry.align.length) {
        const af = applyAlignFixes(plan, entry.align, state);
        if (Array.isArray(plan.qa_centre)) plan.qa_centre_n = (d.align && d.align.n) || null;
        state.layoutFixed = af.applied;
        fixedNow.push(...af.applied);
      }
      if (fixedNow.length) { entry.fixes_applied.push(...fixedNow); if (limitRounds < 1) limitRounds = 1; continue; }
    }
    if (entry.gates.pass && !geoBad.length) break;
    // t56: gates a re-render cannot fix stop after FUTILE_RETRY_CAP retries (surfaced as "needs a look", never re-rendered 6-7 times)
    const stk = trackStuck(state.qaTrack = state.qaTrack || {}, entry.gates);
    entry.stuck = stk.stuck;
    if (stk.stuck.length) state.stuckGates = [...new Set([...(state.stuckGates || []), ...stk.stuck])];
    if (!stk.live.length) { gateFixes.push({ round, failed: entry.gates.failed, fixes: [], stopped: (stk.no_progress || []).length ? `no progress: ${stk.no_progress.join(', ')} failed the same way twice; best render kept (round ${best.round})` : `only gates a re-render cannot fix are left (${stk.stuck.join(', ')}); capped at ${FUTILE_RETRY_CAP} retries` }); break; }
    // t414u retry cap: from the 2nd retry on, a layout gate (mobile overflow / text collision) that is still failing swaps the email to
    // the proven safe layouts (centred band hero, as-is header) instead of re-rendering the same layout 4-5 times
    if (round >= 2 && stk.live.some((g) => SAFE_SWAP_GATES.includes(g)) && !state.safeSwapped) {
      state.safeSwapped = true;
      const swapped = safeLayoutSwap(plan);
      if (swapped.length) state.safeSwapNote = `safe layout swap: ${swapped.join(', ')}`;
    }
    // t380u: a render that still has text outside its container / a cramped section after the normal rounds is never shipped: the loop
    // keeps going through the deterministic last-resort levels (CTA labels shortened, product copy tightened) until it passes
    if (!textExtended && entry.gates.failed.some((g) => TEXT_FINAL_GATES.includes(g))) { limitRounds += 2; textExtended = true; }
    // t386u: a product card that still shows a lifestyle crop keeps walking the ladder (same-product photos, then other products)
    if (!productExtended && stk.live.some((g) => PRODUCT_GATES.includes(g))) { limitRounds += 4; productExtended = true; }
    if (round >= limitRounds) break;
    const applied = [...(state.safeSwapNote ? [state.safeSwapNote] : []), ...applyGateFixes(plan, { ...entry.gates, failed: stk.live }, cat, state, slot)];
    state.safeSwapNote = null;
    entry.gate_fixes = applied;
    gateFixes.push({ round, failed: entry.gates.failed, fixes: applied });
    if (!applied.length && !geoBad.length) break; // nothing code can change: stop and surface it
  }
  // t57 v259 (the owner t596u, audit #1-#4): the REPLACE pass. A blocking gate still failing on the best render is never shipped as is: code
  // replaces what failed with a complete, known-good alternative (replace-qa.js) and renders ONCE more through the same cleanup
  // (prepareRender, struct check last). The new render ships when it fails fewer blocking gates (ties: fewer gates overall).
  const blockingOf = (e) => ((e && e.gates && e.gates.failed) || []).filter((g) => BLOCKING_GATES.includes(g));
  const renderFixed = async (fp, label, extra = {}) => {
    const pre = prepareRender(ctx, fp, { slot, cat, round: label, gateFixes, timing, state });
    const d = await renderFrame(page, pre.html, 600, 2, { packKind: packageKindForSlot(slot, packageType) });
    const m = await renderFrame(page, pre.html, 390, 1);
    rendered++;
    const gates = evaluateEmailGates({ slot, plan: fp, cat, dAudit: d.audit, mAudit: m.audit, dLib: d.libQa, mLib: m.libQa, heroBand: heroBands, html: pre.html, offer: ctx.k.ob });
    return { ...best, ...extra, vision: null, vision_ok: false, round: label, plan_snapshot: fp, html: pre.html, desktop: d.png, mobile: m.png, jpg: d.jpg || null, slices: d.slices || null, mjpg: m.jpg || null, pack: d.pack || null, libQa: d.libQa, mobile_fit: (m.libQa && m.libQa.mobile_fit) || null, align: alignFindings(d.align, m.align), gates, degraded: copyDegraded(fp), _content: pre.contentHtml, _notes: pre.planNotes };
  };
  const better = (a, b) => { const ba = blockingOf(a).length, bb = blockingOf(b).length; return ba < bb || (ba === bb && a.gates.failed.length < b.gates.failed.length); };
  const takeEntry = (fe) => { rounds.push(fe); for (const r of rounds) if (r !== fe) { r.desktop = null; r.mobile = null; r.pack = null; r.html = null; r.plan_snapshot = null; r.jpg = null; r.slices = null; r.mjpg = null; } best = fe; if (fe._content) contentHtml = fe._content; if (fe._notes) planNotes = fe._notes; };
  if (blockingOf(best).length && best.plan_snapshot) {
    try {
      const tf = Date.now();
      const fp = JSON.parse(JSON.stringify(best.plan_snapshot));
      const fx = replacePlan(fp, best.gates, { cat, ctx, slot, state, site: (ctx.k && ctx.k.site) || '' });
      if (fx.length) {
        const fe = await renderFixed(fp, 'replace');
        const ok = better(fe, best);
        gateFixes.push({ round: 'replace', failed: best.gates.failed, fixes: fx, kept: ok, after: fe.gates.failed });
        if (ok) { takeEntry(fe); if (fx.some((x) => /text hero/.test(x)) && ctx.noteTextHero) await ctx.noteTextHero(slot).catch(() => { }); }
      } else gateFixes.push({ round: 'replace', failed: best.gates.failed, fixes: ['nothing code could replace: most complete version kept, needs a look'] });
      timing.replace_pass = Date.now() - tf;
    } catch (e) { gateFixes.push({ round: 'replace', failed: [], fixes: ['replace pass error: ' + String(e && e.message || e).slice(0, 80)] }); }
  }
  // t57 v259 (audit #4): one cheap Haiku pass on the FINAL campaign render (desktop slices + mobile, no reference images). Its blocking
  // codes map to code fixes / replacements and ONE more render through the same cleanup; kept when it fails no more gates.
  let finalReview = null;
  if (finalPass && best.slices && best.mjpg && best.plan_snapshot) {
    try {
      const tr = Date.now();
      const vis = await reviewEmail(env, { desktopB64: best.jpg, desktopSlices: best.slices, mobileB64: best.mjpg, siteRef: null, productRefs: [], slot, candidates: '', fetchLabel: 'library-review-final' });
      const fp = JSON.parse(JSON.stringify(best.plan_snapshot));
      const kept = ((vis && vis.defects) || []).filter((x) => !ignoreVisionDefect(x, { slot, plan: fp, cat }) && !echoesChecklist(x, REVIEW_DEFECTS.map((r) => r[2])));
      const fixes = finalReviewFixes(fp, kept, { cat, ctx, slot, state, site: (ctx.k && ctx.k.site) || '' });
      finalReview = { reviewed: !!(vis && vis.ok), cost: (vis && vis.cost) || 0, codes: [...new Set(kept.filter((x) => x.severity === 'blocking').map((x) => x.id))], fixed: [], flagged: [], error: (vis && vis.error) || null };
      rounds.push({ round: 'final-review', vision: vis, gates: best.gates, defects: kept, vision_ok: !!(vis && vis.ok) });
      if (fixes.applied.length) {
        const fe = await renderFixed(fp, 'final-review-fix');
        const ok = fe.gates.failed.length <= best.gates.failed.length && blockingOf(fe).length <= blockingOf(best).length;
        gateFixes.push({ round: 'final-review', failed: finalReview.codes, fixes: fixes.applied, kept: ok, after: fe.gates.failed });
        if (ok) { takeEntry(fe); finalReview.fixed = fixes.applied; } else finalReview.flagged = kept.filter((x) => x.severity === 'blocking').map((x) => ({ id: x.id, evidence: String(x.evidence || '').slice(0, 140) }));
      }
      finalReview.flagged = [...finalReview.flagged, ...fixes.flagged];
      timing.final_review = Date.now() - tr;
    } catch (e) { finalReview = { reviewed: false, error: String(e && e.message || e).slice(0, 120) }; }
    if (finalReview) state.visualQa = { ...(state.visualQa || { codes: [], fixed: [], flagged: [] }), codes: [...new Set([...((state.visualQa && state.visualQa.codes) || []), ...(finalReview.codes || [])])], fixed: [...((state.visualQa && state.visualQa.fixed) || []), ...(finalReview.fixed || [])], flagged: [...((state.visualQa && state.visualQa.flagged) || []), ...(finalReview.flagged || [])], reviewed: !!finalReview.reviewed, final_pass: true };
  }
  const blocking = best.defects.filter((x) => x.severity === 'blocking');
  const selfQa = {
    pass: best.gates.pass,
    failed: best.gates.failed,
    checks: best.gates.checks,
    retries: gateFixes.length,
    retry_log: gateFixes,
    unresolved: [...best.gates.failed.map((g) => ({ gate: g, reasons: best.gates.checks[g].reasons, ...((state.stuckGates || []).includes(g) ? { capped: true } : {}) })), ...(geoFails(best.libQa).length ? [{ gate: 'geometry', reasons: geoFails(best.libQa).slice(0, 4) }] : []), ...(((contentHtml && contentHtml.issues) || []).length ? [{ gate: 'content', reasons: contentHtml.issues.slice(0, 4) }] : [])],
    // t56: unresolved gates are never shipped quietly: the job summary and dashboard list every email that still needs a look
    needs_look: !best.gates.pass || geoFails(best.libQa).length > 0 || !!((contentHtml && contentHtml.issues) || []).length || copyFallback(best.plan_snapshot || plan),
    // t57 v259 (audit #10): an email that got the deterministic fallback copy is flagged per email, never shipped quietly
    fallback_copy: copyFallback(best.plan_snapshot || plan),
    blocking_left: blockingOf(best),
    // t57 v260: the rule registry is the final blocking gate: what still fails after every fix is listed by rule id and the email is blocked
    rules: (() => { const ck = (best.gates && best.gates.checks) || {}; const fails = Object.entries(REGISTRY_GATES).filter(([, g]) => ck[g] && ck[g].pass === false).map(([rid, g]) => ({ rule: rid, reasons: (ck[g].reasons || []).slice(0, 3) })); return { checked: Object.keys(REGISTRY_GATES).length, failed: fails, blocked: fails.length > 0, haiku: [...new Set(((state.visualQa && state.visualQa.codes) || []).map((c) => haikuRule({ id: c })).filter(Boolean))] }; })(),
    final_review: finalReview,
    // t479u: geometry slips still present after the one fix render ship anyway, with this short dashboard note
    geometry: (best.libQa && best.libQa.geometry) || null,
    geometry_fails: geoFails(best.libQa),
    content_issues: (contentHtml && contentHtml.issues) || [],
    content_fixes: (contentHtml && contentHtml.fixes) || [],
    single_pass: true,
    renders: rendered,
    capped_gates: state.stuckGates || [],
    brand_accent: (() => { try { const rem = guard ? offBrandColours(best.plan_snapshot || plan, guard) : []; return { ...(state.brandAccent || {}), remaining: rem.slice(0, 6), pass: !rem.length }; } catch (e) { return { error: String(e && e.message || e).slice(0, 120) }; } })(),
    vision_advisory: blocking.filter((x) => x.source !== 'code').map((x) => ({ id: x.id, evidence: String(x.evidence || '').slice(0, 160) })),
    // t407u brand match vs the brand's own site screenshot (vision, round 0): colours, type, buttons, photo treatment, spacing.
    // Two or more misses flag the email as off-brand (surfaced, not retried: code cannot redesign the brand look).
    brand_match: (() => { const r0 = rounds.find((r) => (r.brand_match || []).some((b) => b.pass !== null)); const bm = (r0 && r0.brand_match) || []; const miss = bm.filter((b) => b.pass === false); return { checked: bm.some((b) => b.pass !== null), misses: miss.map((b) => ({ id: b.id, name: b.name, evidence: String(b.evidence || '').slice(0, 140) })), off_brand: miss.length >= 2 }; })(),
  };
  // t57 v253: code layout findings still measured on the best render are flagged next to Haiku's (L1 centring, L2 button fit, L3 overflow)
  const layoutQa = (() => { const left = best.align || []; const lay = { fixed: state.layoutFixed || [], flagged: left.slice(0, 8).map((x) => ({ id: x.id, where: x.view, evidence: String(x.evidence || '').slice(0, 140) })), skipped: state.centreSkipped || null };
    const b = state.visualQa; if (!b && !lay.fixed.length && !lay.flagged.length) return null;
    const v = b || { codes: [], fixed: [], flagged: [], reviewed: false };
    return { ...v, fixed: [...(v.fixed || []), ...lay.fixed], flagged: [...(v.flagged || []), ...lay.flagged], codes: [...new Set([...(v.codes || []), ...lay.flagged.map((x) => x.id)])], layout: lay }; })();
  return { visual_qa: layoutQa, slot, best_round: best.round, pass: best.gates.pass, self_qa: selfQa, pack: best.pack || null, rounds: rounds.map((r) => ({ round: r.round, score: r.score, vision_ok: r.vision_ok, vision_ignored: r.vision_ignored, defects: r.defects, brand_match: r.brand_match, fixes_applied: r.fixes_applied, libQa: r.libQa, gates: r.gates, gate_fixes: r.gate_fixes, vision_model: r.vision?.model || null, vision_cost: r.vision?.cost || 0, vision_error: r.vision?.error || null })), desktop: best.desktop, mobile: best.mobile, html: best.html, plan: best.plan_snapshot || plan, timing };
}

// best round = fewest failed gates, then lowest vision/code score
// t468u: a round whose copy was cut by a last-resort fix (shortened button labels, tightened product copy) only wins when it fails FEWER
// gates; on a tie the earlier round with the written copy ships
const gateScore = (e) => (e.gates ? e.gates.failed.length : 0) * 10000 + (e.degraded ? 5000 : 0) + (e.score || 0);
export const copyDegraded = (plan) => !!(plan && (plan.qa_cta_short || plan.qa_blurb_short || (Array.isArray(plan.qa_cta_short_labels) && plan.qa_cta_short_labels.length)));
// t468u: the button labels in a plan (any string under a key containing "cta"), for the targeted collision fix
export function ctaLabelsOf(plan) {
  const out = new Set();
  const walk = (o, depth) => { if (!o || typeof o !== 'object' || depth > 8) return; for (const [k, v] of Object.entries(o)) { if (typeof v === 'string' && /cta/i.test(k) && !/href|url|link/i.test(k) && v.trim()) out.add(v.trim()); else if (v && typeof v === 'object') walk(v, depth + 1); } };
  walk(plan, 0);
  return [...out];
}
const normLabel = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 36);
// the colliding texts quoted in the gate reasons that are button labels of this plan
export function collidingCtas(plan, reasons) {
  const quoted = new Set();
  for (const r of reasons || []) for (const m of String(r).matchAll(/"([^"]+)"/g)) quoted.add(normLabel(m[1]));
  return ctaLabelsOf(plan).filter((l) => quoted.has(normLabel(l)) || quoted.has(normLabel(capProductCta(l))));
}

// Code fixes for failed gates (bounded by MAX_QA_RETRIES). Returns the list of fixes applied.
export function applyGateFixes(plan, gates, cat, state, slot) {
  const applied = [];
  const hero = (plan.sections || []).find((s) => s.type === 'hero');
  for (const g of gates.failed) {
    const key = 'gate:' + g;
    // mobile overflow gets two steps (t355u: one long word in a written campaign heading still overflowed after step 1)
    if (g === 'mobile_overflow' && state[key] === 1) { plan.qa_mobile_smaller = 2; applied.push('mobile headings reduced a second step (long word)'); state[key] = 2; continue; }
    // t373u: text collisions escalate in two steps (more space + one size smaller, then looser type and the smaller mobile scale)
    if (g === 'text_collision') {
      let lvl = (state[key] || 0) + 1;
      if (lvl > 4) continue;
      plan.qa_textgap = Math.min(lvl, 2); plan.qa_pname = true;
      if (lvl >= 2) plan.qa_mobile_smaller = 2;
      // t380u: levels 3-4 are the deterministic last resorts (a failing text block must never ship): 3 = every CTA label shortened
      // ("Shop now"), 4 = a further type step down on every product name / blurb and tighter product copy
      // t468u: level 3 shortens ONLY the button labels that collide (never every CTA to "Shop now"); with no colliding button it goes
      // straight to level 4
      if (lvl === 3) { const hit = collidingCtas(plan, ((gates.checks || {})[g] || {}).reasons || []); if (hit.length) plan.qa_cta_short_labels = [...new Set([...(plan.qa_cta_short_labels || []), ...hit])]; else lvl = 4; }
      if (lvl === 4) { plan.qa_blurb_short = true; plan.qa_textgap = 3; }
      applied.push(lvl === 1 ? 'text spacing and line-height increased, product names one size smaller (collision)' : lvl === 2 ? 'text spacing increased again and the mobile type scale reduced (collision)' : lvl === 3 ? 'colliding button label(s) shortened: ' + (plan.qa_cta_short_labels || []).slice(0, 4).map((x) => '"' + x + '"').join(', ') + ' (collision last resort; other buttons keep their copy)' : 'product copy tightened and type stepped down once more (collision last resort)');
      state[key] = lvl; continue;
    }
    if (g === 'transition_solid') {
      if ((state[key] || 0) >= 2) continue;
      const dark = gates.checks[g] && gates.checks[g].fix === 'dark_transition';
      if (dark) { plan.qa_transition_dark = true; applied.push('transitions switched to the brand dark tone for contrast'); }
      else { plan.qa_solid_transition = true; applied.push('transitions forced to a single solid block'); }
      state[key] = (state[key] || 0) + 1; continue;
    }
    if (g === 'card_alignment') {
      plan.qa_textgap = Math.max(plan.qa_textgap || 0, 1); plan.qa_mobile_smaller = plan.qa_mobile_smaller || true;
      applied.push('step cards: smaller type scale, more spacing (cards could not be aligned at full size)'); state[key] = 1; continue;
    }
    // t386u: product-card gates keep walking the ladder one rung per round (never "tried once, stop")
    if (g === 'product_image_match' || g === 'product_price') {
      const lvl = (state[key] || 0) + 1;
      if (lvl > 8) continue;
      const bad = new Set((gates.checks[g] && gates.checks[g].bad) || []);
      const swaps = swapProducts(plan, cat, bad, state, { reason: g === 'product_price' ? 'price' : 'image' });
      if (swaps.length) { applied.push(...swaps); state[key] = lvl; } else state[key] = 99;
      continue;
    }
    // t397u: an empty band of ground around the hero product that the page could not trim: a shorter photo box, up to two steps
    if (g === 'hero_gap' && hero) {
      const lvl = (state[key] || 0) + 1; if (lvl > 2) continue;
      hero.image_h = Math.max(300, (Number(hero.image_h) || 440) - 90); hero.focus = 'center bottom';
      applied.push(`hero photo box shortened to ${hero.image_h}px (empty ground around the product)`); state[key] = lvl; continue;
    }
    if (state[key]) continue;
    if (g === 'mobile_overflow') {
      plan.qa_mobile_smaller = true; applied.push('mobile type reduced one more step'); state[key] = 1;
    } else if (g === 'copy_on_product' && hero) {
      // show the product lower: taller photo + focus toward the bottom of the photo
      hero.image_h = Math.min(640, (hero.image_h || 440) + 90);
      hero.focus = 'center bottom';
      applied.push(`hero photo taller (${hero.image_h}px), focus bottom so the product sits below the copy`); state[key] = 1;
    } else if ((g === 'broken_images' || ((g === 'baked_text_image' || g === 'low_res_image') && ((gates.checks[g] && gates.checks[g].reasons) || []).some((r) => /\bhero\b/i.test(r)))) && hero) {
      // t371u: the hero is only swapped when the hero is what failed (a 1.09x footer logo or a label-panel step image used to
      // swap every email's hero for the same photo)
      // v263: a hero is never swapped to a real photo; a broken / unusable Muse hero image ships as the clean no-image hero band
      if (hero.image && hero.variant !== 'H-P') { applyNoImage(hero); applied.push('hero image dropped -> no-image hero band (' + g + '; Muse-only heroes, never a real photo)'); state[key] = 1; }
    } else if (g === 'baked_text_image' && !((gates.checks[g] && gates.checks[g].reasons) || []).some((r) => /\bhero\b/i.test(r))) {
      // a label panel / infographic in a non-hero slot (step-pills, product card): use that product's own clean photo, else drop the image
      const stem = (u) => decodeURIComponent(String(u || '').split('?')[0].split('/').pop() || '').toLowerCase();
      const isBad = (u) => !!u && (!!(cat.bad_images && cat.bad_images.has(stem(u))) || isBanned(cat, u)); // vision labels (adapter), no file names
      let fixed = 0;
      const walk = (o) => {
        if (!o || typeof o !== 'object') return;
        if (Array.isArray(o)) { o.forEach(walk); return; }
        if (typeof o.image === 'string' && isBad(o.image) && o !== hero) {
          const pr = (cat.products || []).find((x) => x.id === o.product);
          const ph = pr && (pr.photos || []).find((x) => x.kind !== 'junk' && x.kind !== 'text-image' && x.kind !== 'lifestyle' && !isBad(x.url));
          if (ph) { o.image = ph.url; o.image_id = ph.id; } else { delete o.image; delete o.image_id; }
          fixed++;
        }
        for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v);
      };
      walk((plan.sections || []).filter((x) => x !== hero));
      if (fixed) { applied.push(`label-panel image replaced in ${fixed} non-hero slot(s)`); state[key] = 1; }
    } else if (g === 'section_spacing') {
      plan.qa_spacing = true; applied.push('spacer / transition added between sections that ran together'); state[key] = 1;
    } else if (g === 'product_names') {
      plan.qa_pname = true; applied.push('product names set one size smaller (kept clear of the images)'); state[key] = 1;
    } else if ((g === 'hero_product_visible' || g === 'hero_product_match') && hero) {
      // v263: these used to swap the hero to a real product photo; Muse scenes are exempt from photo matching, so the finding is reported only
      applied.push(g + ': flagged (Muse-only heroes: no real-photo swap)'); state[key] = 1;
    } else if (g === 'split_words') {
      const n = repairTree(plan, state.vocab || null);
      applied.push(`stray spaces / split words repaired in ${n} copy field(s)`); state[key] = 1;
    } else if (g === 'blurb_quality') {
      const fx = fixPlanBlurbs(plan, cat);
      applied.push(fx.length ? `product descriptions rewritten from the product copy (${fx.length}): ${fx.slice(0, 2).join('; ')}` : 'no descriptive sentence could be built'); state[key] = 1;
    } else if (g === 'markup_text') {
      // t386u: scrub every text field of the plan (the page runtime already cleaned the rendered copy; this fixes the source)
      const n = scrubPlanText(plan);
      applied.push(`markup removed from ${n} copy field(s)`); state[key] = 1;
    } else if (g === 'step_image') {
      for (const sec of plan.sections || []) if (sec.type === 'steps' || sec.type === 'step-pills') for (const st of sec.steps || []) delete st.item;
      applied.push('product images removed from step cards'); state[key] = 1;
    } else if (g === 'campaign_offer' && state.offer) {
      stripOfferFromPlan(plan, state.offer, (plan.campaign && plan.campaign.theme) || '');
      if (hero && mentionsOffer(hero.headline_html, state.offer)) hero.headline_html = 'MADE FOR<br>EVERY DAY.';
      if (hero && mentionsOffer(hero.sub, state.offer)) hero.sub = '';
      applied.push('welcome offer stripped from campaign copy'); state[key] = 1;
    }
  }
  return applied;
}

// t386u: strip markup-like text (tags, entities, Liquid, JSON, data- attributes) from every copy string in a plan
const NON_TEXT_KEY = /^(image|images|src|url|href|link|id|ids|product|products|image_id|photo|photos|logo|cta_href|sku|handle|layout|type|variant|kind|date|slot|motif|focus|color|colour|bg|background|fill)$/i;
export function scrubPlanText(plan) {
  let n = 0;
  const walk = (o) => {
    if (!o || typeof o !== 'object') return;
    for (const k of Array.isArray(o) ? o.keys() : Object.keys(o)) {
      const v = o[k];
      if (typeof v === 'string') {
        if (NON_TEXT_KEY.test(String(k)) || /^(https?:)?\/\//.test(v) || /^\/a\/img_/.test(v) || !markupIn(v)) continue;
        // headline_html / *_html fields are markup on purpose: only strip what is not a plain inline tag we write ourselves
        if (/_html$/i.test(String(k))) { const stripped = v.replace(/\sdata-[\w-]+="[^"]*"/gi, '').replace(/&nbsp;/g, ' '); if (stripped !== v) { o[k] = stripped; n++; } continue; }
        const c = cleanText(v);
        if (c !== v) { o[k] = c; n++; }
      } else if (v && typeof v === 'object') walk(v);
    }
  };
  walk(plan);
  return n;
}

// t371u / t386u: GUARANTEED product-card fixer. A product card never ships a lifestyle / person / cropped scene. Ladder per card:
//   1. the next photo of the SAME product that is not a lifestyle / text image and was not tried yet (packshots first),
//   2. (the page runtime already tried each product photo as a strict packshot, then as a clean whole photo contained on the card colour)
//   3. swap the card to another product that has a real, untried packshot (never the same name or the same photo again: Kaia listed
//      THE UNDERARM BAR twice with one photo, so the old swap "replaced" the card with itself), a sane price and a real image,
//   4. nothing left: drop the card when the section keeps at least one other product.
// `state` carries what was already tried across rounds (the loop keeps going while a fix exists).
export function swapProducts(plan, cat, badIds, state = {}, { reason = 'image' } = {}) {
  const out = [];
  if (!badIds || !badIds.size) return out;
  state.pimImgs = state.pimImgs || new Set(); state.pimProds = state.pimProds || new Set(); state.pimNames = state.pimNames || new Set();
  const stem = (u) => decodeURIComponent(String(u || '').split('?')[0].split('/').pop() || '').toLowerCase().replace(/_[0-9a-f]{8}-[0-9a-f-]{27}(?=\.)/, '');
  const nameKey = (n) => String(n || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const median = catalogMedian(cat.products || []);
  const used = new Set();
  const items = [];
  const walk = (o, parent) => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) { o.forEach((x) => walk(x, o)); return; } if (o.product && o.name && 'image' in o) { items.push({ it: o, arr: parent }); used.add(o.product); } for (const v of Object.values(o)) if (typeof v === 'object') walk(v, null); };
  walk(plan.sections || [], null);
  const realPhoto = (x) => x && x.url && x.kind !== 'lifestyle' && x.kind !== 'junk' && x.kind !== 'text-image' && !isAiImageUrl(x.url);
  // a studio / product-shot file name beats a scene or usage graphic of the same product (Kaia Body Refresh: mist_01 over where-to-use)
  const photoRank = (x) => (x.kind === 'packshot' ? 2 : 0) + (/front|thumb|packshot/i.test(stem(x.url)) ? 1 : 0) + (/(^|[-_])(mist|product|bottle|stick|bar|jar|tube|pack|studio|cutout|white|front)([-_.\d]|$)/i.test(stem(x.url)) ? 0.5 : 0) - (/lifestyle|model|skin|fizz|texture|swatch|hand|where|how|use|scene|ingredient|award|benefit/i.test(stem(x.url)) ? 0.5 : 0);
  const revSet = reviewItemSet(plan); // t57 v225
  for (const { it, arr } of items) {
    if (!badIds.has(it.product)) continue;
    const cur = (cat.products || []).find((x) => x.id === it.product);
    state.pimProds.add(it.product); state.pimNames.add(nameKey(it.name)); if (it.image) state.pimImgs.add(stem(it.image));
    // 1. next photo of the same product
    if (reason === 'image' && cur) {
      const same = (cur.photos || []).filter((x) => realPhoto(x) && !state.pimImgs.has(stem(x.url))).sort((a, b) => photoRank(b) - photoRank(a));
      if (same.length) {
        const ph = same[0];
        it.image = ph.url; it.image_id = ph.id; it.alts = same.slice(1).map((x) => x.url);
        out.push(`product card ${it.name}: next photo of the same product (${ph.id})`);
        continue;
      }
    }
    // t391u: a campaign's featured product is never swapped out for a different product (C2 Body Refresh was replaced with the
    // welcome email's Niacinamide stick after its first photo failed packshot QA). Keep walking this product's own photos; if
    // none are left, leave the card and surface it rather than featuring the wrong product.
    const featuredId = (plan.campaign && plan.campaign.product_id) || (state.feat && state.feat.ids && state.feat.ids[0]);
    if (featuredId && it.product === featuredId) { out.push(`product card ${it.name}: kept (campaign featured product; not replaced)`); continue; }
    // 3. another product with a real, untried packshot
    const good = (p) => p && !used.has(p.id) && !state.pimProds.has(p.id) && !state.pimNames.has(nameKey(p.name)) && (String(p.price || '') === '' || priceSane(priceOf(p), median)) && !NOT_FEATURABLE.test(p.name || '')
      && (p.photos || []).some((x) => realPhoto(x) && !state.pimImgs.has(stem(x.url)));
    const rank = (p) => ((p.photos || []).some((x) => x.kind === 'packshot' && !state.pimImgs.has(stem(x.url))) ? 2 : 0) + (p.bestseller ? 1 : 0);
    if (revSet.has(it)) { out.push(`review card ${it.name}: kept on its own product`); continue; }
    // t469u: a single-product section (statement box, spotlight) is written around ITS product (heading, points): never swap it
    if (!arr) { out.push(`product ${it.name}: kept (single-product section; its copy is about this product)`); continue; } // never relabel a review to another product
    const rep = (cat.products || []).filter(good).sort((a, b) => rank(b) - rank(a))[0];
    if (rep) {
      const fresh = itemFor(cat, rep, {});
      // itemFor prefers the product's best packshot; make sure it is not a photo that already failed
      if (state.pimImgs.has(stem(fresh.image))) { const alt = (rep.photos || []).filter((x) => realPhoto(x) && !state.pimImgs.has(stem(x.url))).sort((a, b) => photoRank(b) - photoRank(a))[0]; if (alt) { fresh.image = alt.url; fresh.image_id = alt.id; } }
      used.add(rep.id);
      // t469u: the swapped-in product brings its OWN copy (eyebrow, blurb, button); the old card's wording named the old product
      for (const k of Object.keys(it)) delete it[k];
      Object.assign(it, fresh);
      out.push(`product card -> ${rep.name} (previous product image/price failed QA)`);
      continue;
    }
    // 4. nothing left to swap in: drop the card when another product stays in the section
    if (arr && arr.length > 1) { const i = arr.indexOf(it); if (i >= 0) { arr.splice(i, 1); out.push(`product card ${it.name} removed (no real packshot available for it or a substitute)`); } }
  }
  return out;
}

// t57 v259 (audit #10)
export const copyFallback = (plan) => !!(plan && (plan.copy_fallback || (plan.campaign && plan.campaign.copy === 'fallback-welcome-copy')));
// product ids named by a gate's reasons (identity / price gates report names, the photo gate reports ids)
function badProductsOf(plan, gates) {
  const bad = new Set();
  const ck = (gates && gates.checks) || {};
  for (const g of ['product_image_match', 'product_price']) for (const id of ((ck[g] && ck[g].bad) || [])) bad.add(id);
  const reasons = ['product_identity', 'product_price', 'product_image_match'].flatMap((g) => (ck[g] && !ck[g].pass && ck[g].reasons) || []).join(' | ').toLowerCase();
  if (reasons) { const walk = (o) => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) { o.forEach(walk); return; } if (o.product && typeof o.quote !== 'string' && o.name && reasons.includes(String(o.name).toLowerCase())) bad.add(o.product); for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v); }; walk(plan && plan.sections); }
  return bad;
}
// a plan always keeps a real body: no content section left -> a complete filler (reviews / education), never an empty email
export function ensureBody(plan, cat, site = '') {
  const content = (plan.sections || []).filter((x) => x && x.type !== 'hero' && x.type !== 'transition');
  if (content.length) return null;
  const f = fillerSection(plan, cat, { site });
  if (!f) return null;
  plan.sections.push(f); return 'empty body -> ' + f._filler + ' section';
}
// the replace pass on a copy of the best plan; returns the change log
export function replacePlan(fp, gates, { cat, ctx = {}, slot = '', state = {}, site = '' } = {}) {
  const failed = (gates && gates.failed) || [];
  const log = [];
  if (failed.some((g) => g === 'product_image_match' || g === 'product_identity' || g === 'product_price')) log.push(...replaceCards(fp, cat, badProductsOf(fp, gates), { site }));
  const es = (gates.checks && gates.checks.email_structure) || null;
  const heroBad = failed.includes('hero_gap') || (es && !es.pass && (es.reasons || []).some((r) => /hero/.test(r)));
  if (heroBad) {
    const r = replaceHero(fp, { textOk: () => (ctx.textHeroOk ? ctx.textHeroOk(slot) : textHeroAllowed(slot)) });
    if (r) log.push(r);
  }
  // t57 v260 registry gates -> code replacements
  if (failed.includes('card_pack')) log.push(...cardPackFix(fp, cat, { site }));
  if (failed.includes('review_image')) {
    for (let i = 0; i < (fp.sections || []).length; i++) { const s = fp.sections[i]; if (!s || !/^review/.test(String(s.type || '')) || !Array.isArray(s.items)) continue;
      const keep = s.items.filter((r) => typeof r.quote !== 'string' || revPicUrl(r, cat));
      if (keep.length !== s.items.length) { if (keep.some((r) => typeof r.quote === 'string')) { s.items = keep; log.push('review card(s) without a picture removed (REV-IMG)'); } else { const f = fillerSection(fp, cat, { site }); if (f) { fp.sections[i] = f; log.push('review section without pictures -> ' + f._filler + ' (REV-IMG)'); } } } }
    if (!log.some((x) => /REV-IMG/.test(x))) { for (const s of fp.sections || []) if (s && /^reviews?(-collage|-qrows|-story)?$|^review-post$/.test(String(s.type || ''))) { s.type = 'reviews'; s.layout = null; } log.push('review layout -> R-STACK with a picture per card (REV-IMG)'); }
  }
  if (failed.includes('button_wrap') && !fp.qa_cta_short) { fp.qa_cta_short = true; log.push('button labels shortened (still wrapping after the in-page fit)'); }
  if (es && !es.pass) { const b = ensureBody(fp, cat, site); if (b) log.push(b); if ((es.reasons || []).some((r) => /^empty section/.test(r))) log.push('empty section(s) re-checked by the struct pass'); }
  return log;
}
// Haiku's final-pass codes -> code fixes / replacements (applyVisualFixes covers buttons, copy, logo, text hero, transitions)
export function finalReviewFixes(fp, defects, { cat, ctx = {}, slot = '', state = {}, site = '' } = {}) {
  const block = (defects || []).filter((x) => x && x.severity === 'blocking');
  const vf = applyVisualFixes(fp, block.filter((x) => x.id !== 'Q4' && x.id !== 'Q6'), cat, { textOk: () => (ctx.textHeroOk ? ctx.textHeroOk(slot) : textHeroAllowed(slot)) });
  const applied = [...vf.applied]; const flagged = [...vf.flagged.filter((x) => x.id !== 'Q4' && x.id !== 'Q6')];
  const q4 = block.filter((x) => x.id === 'Q4');
  if (q4.length) {
    const txt = q4.map((x) => (x.where || '') + ' ' + (x.evidence || '')).join(' | ').toLowerCase();
    const bad = new Set();
    const walk = (o) => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) { o.forEach(walk); return; } if (o.product && typeof o.quote !== 'string' && o.name && txt.includes(String(o.name).toLowerCase())) bad.add(o.product); for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v); };
    walk(fp.sections);
    if (bad.size) { const r = replaceCards(fp, cat, bad, { site }); if (r.length) applied.push(...r.map((x) => x + ' (Haiku Q4)')); }
    else flagged.push(...q4.map((x) => ({ id: x.id, where: String(x.where || '').slice(0, 60), evidence: String(x.evidence || '').slice(0, 140) })));
  }
  if (block.some((x) => x.id === 'Q6')) { const b = ensureBody(fp, cat, site); if (b) applied.push(b + ' (Haiku Q6)'); else flagged.push(...block.filter((x) => x.id === 'Q6').map((x) => ({ id: x.id, where: String(x.where || '').slice(0, 60), evidence: String(x.evidence || '').slice(0, 140) }))); }
  return { applied, flagged };
}
