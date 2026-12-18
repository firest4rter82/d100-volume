import { enforcePlanPhotos } from './photo-rules.js';
import { applyLogoGuard } from '../../logo-guard.js';
// Owner-only preview route for the design library. Writes ONLY its own KV keys (design-lib:<run>:...), never the prospect's
// samples or designs, so it is safe to run on a preview version that shares production storage.
//   POST /api/design/library            { prospect_id, slots: ["welcome-1",...,"welcome-8","popup"], review?: true }
//   GET  /api/design/library/<run>      status + QA + cost
//   GET  /api/design/library/<run>/<slot>/<desktop|mobile>.png
//   GET/POST /api/design/library/flag   read / set the runtime switch ({ enabled: true|false })
import { isAuthed } from '../../auth.js';
import { uid } from '../../util.js';
import { getProspect } from '../../db.js';
import { ensureCleanLogo } from '../../logo-clean.js';
import { cleanTheme, themeVocab } from '../../text-clean.js';
import { withBrowser } from '../../browser.js';
import { SCENE_STATS_JS } from './scene-check.js';
import { renderPageCount, runSlotQueue } from './render-pool.js';
import { offerOf, renderPage } from '../../render.js';
import { runAssets, unlabelledAssets, shadowSummary } from '../../assets/run.js';
import { applyAssetsToCatalogue, cornerPoolFromIndex } from '../../assets/catalogue-adapter.js';
import { homeRefFor } from '../site.js';
import { buildCatalogue } from './catalogue.js';
import { dedupeReviewsAcrossPlans, productLockIssues, fillReviewCardImages } from './quality-lock.js';
import { libraryTokens } from './tokens.js';
import { planFlow, buildPlans, JOBS, leadWithHeroProduct, assignHeroEdges, founderValues } from './planner.js';
import { runLibraryEmail } from './loop.js';
import { kvImage } from './review.js';
import { pickMotif } from './motifs.js';
import { scrapeBrandMode, suggestedDiscount } from '../../scrape.js';
import { expandReviews } from '../../review-expand.js';
import { siteDesignProbe, imagePalette } from './site-design.js';
import { ensureRiskBar, fixProductCardImages } from './planner.js';
import { campaignSlots, isCampaignSlot } from './campaigns.js';
import { packageTypeOf, normalizePackageType } from '../../package-type.js';
import { writeCampaignCopy, stripOfferFromPlan } from './campaign-copy.js';
import { campaignsFromWelcome } from './campaign-reuse.js';
import { bindCampaignProducts } from './campaign-product.js';
import { resolveCampaignProduct } from './product-copy.js';
import { createPreviewJob, stepPreviewJob, previewJobSummary } from './preview-job.js';
import { applySectionVariety, previousVarietyRun } from './variety.js';
import { spreadUsage, countPlan, emptyUsage, fixCardPhotos, usageSummary } from './usage.js';
import { photoPreflight } from './photo-preflight.js';
import { kitNeeds, generateKit, attachKit, KIT_KEY, KIT_MAX, realLifestyle } from './image-kit.js';
import { artDirect, applyArt, ART_KEY, scopeOfPackage } from './art-director.js';
import { markChain, waitChain } from './chain.js';
import { seriesGet, seriesPut } from './series-store.js';
import { logoCheckFailed } from '../../logo-rules.js';
import { openHold, topUpHold, tryHold, projected, requiredEstimate, refundHold, CORNERS_REQUIRED } from './gift-budget.js';
import { siteScreenshot } from './site-shot.js';
import { putImage } from '../../images.js';
import { cornerSourcesFor, cardPhotoOf, giftProductsFor } from '../../assets/catalogue-adapter.js';
import { makeScenes, SCENE_KEY, SCENE_N, makeCorners, makePromptCorners, SEEDREAM_MODEL } from './scene-kit.js';
import { FIT_PARTS } from './section-fit.js';
import { orchestrate, assignHeroes, ledgerEnforce, applyScene, applyText, applyNoImage, IMAGE_PLAN_KEY, seriesAngles, GIFT_AI_CAP, RESERVE_PER_EMAIL, SPEND_KEY, rotateFounders, heroSeriesCheck, heroCap, seriesSceneSlots } from './orchestrate.js';
import { textHeroAllowed, checkSeries, heroOfHtml, checkPopup, isFounderEmail } from './rule-registry.js';
import { seriesHistory, enforceSeries, seriesSameness } from './series.js';
import { checkLogo } from './logo-check.js';
import { readAccent, shouldReplaceAccent, monochromeAccentFix } from './accent-read.js';
import { renderLibraryPopups } from './render-popups.js';
import { slotRenderDone } from './live-attach.js';
import { packageKindForSlot, cropPackagePreview } from '../../package-preview.js';
import { previewOpenDecision } from '../../open-filter.js';

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const KEY = (run, part) => `design-lib:${run}:${part}`;
const TTL = { expirationTtl: 86400 * 7 };

// t61: the art plan's footer / divider picks apply wherever the batch director left that part open
export function mergeForce(a, b) { const out = { ...(a || {}) }; for (const [sl, f] of Object.entries(b || {})) out[sl] = { ...f, ...(out[sl] || {}) }; return out; }
export async function runLibrary(env, run, body, origin, hooks = {}) {
  const t0 = Date.now();
  const cost = { planner: 0, vision: 0, image_rank: 0, hero_pick: 0, director: 0, kit: 0 };
  const stageVision = {}; // v257: vision cost per stage (welcome / popup / campaigns), not part of the summed gift spend
  const slotStage = {};
  let spendRec = null, budgetSkips = 0, spendPid = null; // v252 gift AI budget (set once the prospect is known)
  const timing = { catalogue_rank: 0, planning: 0, hero: 0, render_popup: 0, assembly: 0, render: 0, qa: 0 };
  let tmark = Date.now();
  const lap = (k) => { const n = Date.now(); timing[k] = (timing[k] || 0) + (n - tmark); tmark = n; };
  const stageOf = (s) => (isCampaignSlot(s) ? 'campaigns' : s === 'popup' ? 'popup' : 'welcome');
  const prev = await env.KV.get(KEY(run, 'status'), { type: 'json' }).catch(() => null);
  const status = { ...(prev && typeof prev === 'object' ? prev : {}), status: 'running', started: (prev && prev.started) || new Date().toISOString(), slots: (prev && prev.slots) || {}, notes: (prev && Array.isArray(prev.notes) ? prev.notes : []) };
  const onSlotReady = hooks && hooks.onSlotReady;
  await env.KV.put(KEY(run, 'status'), JSON.stringify(status), TTL);
  try {
    // preview-only brand (scraped by /api/design/library/preview-scrape into KV design-lib:preview-brand:<name>)
    let p = body.preview_brand ? await env.KV.get(`design-lib:preview-brand:${String(body.preview_brand).toLowerCase()}`, { type: 'json' }) : await getProspect(env, body.prospect_id);
    if (!p) throw new Error('prospect not found');
    // t386u: scraped text is sanitised again at render (stored themes scraped before the scrape-time clean still carry Word / Docs
    // markup) and the logo becomes a clean transparent-ground asset once (cached by asset id; D1 only for real prospects, never
    // for a preview run).
    try { status.text_clean = cleanTheme(p.theme || {}); } catch (e) { status.text_clean = -1; }
    try { status.logo_clean = await ensureCleanLogo(env, p, { persist: body.persist_logo !== false }); } catch (e) { status.logo_clean = { error: String(e && e.message || e).slice(0, 120) }; }
    try { status.logo_guard = applyLogoGuard(p.theme || null); } catch (e) { }   // t438u
    if (body.popup_copy && Array.isArray(body.popup_copy)) p = { ...p, copy: { ...(p.copy || {}), popup: body.popup_copy } };
    // preview-brand only: campaign calendar rows supplied by the smoke caller (the dashboard job passes the prospect's own)
    if (body.preview_brand && Array.isArray(body.campaigns)) p = { ...p, campaigns: body.campaigns.slice(0, 20) };
    // Preview-only test prospect (t340u smoke): body.test_prospect {first_name, last_name, prospect_photo} stands in for the
    // prospect the owner enters for the gift. Only honoured on preview-brand runs, so a D1 prospect's own fields are never overridden.
    if (body.preview_brand && body.test_prospect && typeof body.test_prospect === 'object') {
      const tp = body.test_prospect;
      p = { ...p, first_name: String(tp.first_name || ''), last_name: String(tp.last_name || ''), prospect_photo: String(tp.prospect_photo || '') };
      status.test_prospect = { name: [p.first_name, p.last_name].filter(Boolean).join(' '), photo: !!p.prospect_photo };
    }
    // Site-level design facts for D1 prospects (read-only): kept in preview KV design-lib:site-design:<prospect>, never written to D1.
    if (!body.preview_brand && p.id && !(p.theme && p.theme.site_design)) {
      const sd = await env.KV.get(`design-lib:site-design:${p.id}`, { type: 'json' }).catch(() => null);
      if (sd) { const { extra_reviews, ...rest } = sd; p.theme = { ...(p.theme || {}), ...rest }; if (Array.isArray(extra_reviews) && extra_reviews.length) p.theme.reviews = [...(p.theme.reviews || []), ...extra_reviews]; }
    }
    const offer = offerOf(p);
    const slots = (Array.isArray(body.slots) && body.slots.length ? body.slots : ['welcome-1', 'welcome-2', 'welcome-3', 'welcome-4', 'welcome-5', 'welcome-6', 'welcome-7', 'welcome-8', 'popup']).filter((s) => JOBS[s] || s === 'popup' || isCampaignSlot(s));
    if (body.campaigns_only === true) slots.length = 0;
    // t398u: a dashboard campaign step renders only its own batch (body.campaign_slots), never all 15 in one Worker invocation
    const batchSlots = Array.isArray(body.campaign_slots) && body.campaign_slots.length ? new Set(body.campaign_slots.map(String)) : null;
    // t444u: what this gift includes ('full' | 'popup_welcome' | 'campaigns_only'), read from the prospect's gen_opts (preview runs may pass body.package_type)
    const pkgType = body.package_type ? normalizePackageType(body.package_type) : packageTypeOf(p);
    const artScope = scopeOfPackage(pkgType);
    // campaigns-only has no flow run, so its FIRST campaign batch does the flow-only set-up (site accent read, review-dedupe reset, art director)
    const campaignsLead = pkgType === 'campaigns_only' && (!batchSlots || batchSlots.has('campaign-1'));
    if ((body.campaigns === true || body.campaigns_only === true) && !slots.some(isCampaignSlot)) for (const c of campaignSlots(p.campaigns || [])) if (!batchSlots || batchSlots.has(c.slot)) slots.push(c.slot);
    const camps = campaignSlots(p.campaigns || []).filter((c) => slots.includes(c.slot));
    const baseOf = Object.fromEntries(camps.map((c) => [c.slot, c.base]));
    status.campaigns = camps.map((c) => ({ slot: c.slot, base: c.base, date: c.row.date, theme: c.row.theme, angle: c.row.angle, layout: c.row.layout }));
    // t401u: brand highlight colour read from home + collection + product page screenshots (runs while the images are ranked).
    // Flow run only (the step that has the pop-ups); campaign batches read the colour the flow run saved.
    const accentP = (slots.includes('popup') || (campaignsLead && body.campaigns_only === true) || pkgType === 'free_design') && !(p.theme && p.theme.accent_read && p.theme.accent_read.v === 1)
      ? withBrowser(env, (browser) => readAccent(env, browser, p)).catch((e) => ({ accent: null, why: String(e && e.message || e).slice(0, 160) }))
      : null;
    // rebuild: ONE label store. The asset pipeline (ingest -> vision labels -> label index -> pixel palette) feeds the catalogue, palette,
    // corners, cards, planner and hero ladder. If it fails outright, an unlabelled index from the scraped theme keeps every slot fillable.
    let v2 = await runAssets(env, p, { origin, withBrowser }).catch((e) => ({ error: String(e && e.message || e).slice(0, 200) }));
    if (!v2 || v2.error || !v2.index) { status.notes.push('Asset labels failed (' + ((v2 && v2.error) || 'no index') + '); unlabelled photos used'); v2 = { ...(await unlabelledAssets(p)), error: (v2 && v2.error) || 'no index' }; }
    const cat = buildCatalogue(p, { strict: true });
    {
      const ar = applyAssetsToCatalogue(cat, v2.index);
      cost.asset_labels = (v2.report && v2.report.cost) || 0;
      status.assets_v2 = { ...shadowSummary(v2, { cat, theme: p.theme }), applied: ar, error: v2.error || null };
      if (v2.palette && v2.palette.from === 'pixels' && !v2.palette.error) p = { ...p, theme: { ...(p.theme || {}), pixel_palette: v2.palette } };
      // the gift page's product box reads the same label API (owner brand's single products, each with its card photo), never the raw scrape
      const gp = giftProductsFor(cat);
      if (gp.length) { p = { ...p, theme: { ...(p.theme || {}), gift_products: gp } }; if (!body.preview_brand && p.id && env.DB) await env.DB.prepare("UPDATE prospects SET theme=json_set(theme,'$.gift_products',json(?)) WHERE id=?").bind(JSON.stringify(gp), p.id).run().catch(() => { }); }
    }
    // t445u (the owner t446u): campaign batches of one job run in PARALLEL (pipeline.js runs them as a group). The series stays unique because the
    // few steps that read an earlier batch's results are ordered by two gates, 'early' (featured products + usage spread, code only) and
    // 'late' (hero photos, image kit, section variety, review dedupe). The slow part, the DeepSeek copy, runs beside the other batches.
    const ch = body.chain && body.chain.key && body.chain.idx ? body.chain : null;
    const chPrev = ch && ch.idx > 1 ? ch.idx - 1 : 0;
    const chWait = async (stage) => { if (!chPrev) return; const w = await waitChain(ch.key, chPrev, stage); timing.chain_wait_ms = (timing.chain_wait_ms || 0) + (w.waited || 0); if (w.timedOut) status.notes.push(`chain: waited too long for the ${stage} gate of batch ${chPrev}; continued`); };
    const chMark = (stage) => { if (ch) markChain(ch.key, ch.idx, stage); };
    if (ch) status.chain = { key: ch.key, idx: ch.idx, prev: chPrev || null };
    await chWait('early');
    // t389u: tie each campaign to its product (theme + angle read against the product descriptions) before planning, so the planner is told which product leads
    // t401u (accuracy): featured products are spread across the 15 sends, counting the batches before (KV featured-out of the previous run)
    let featUsed = null;
    if (camps.length) {
      let fin = await env.KV.get(KEY(run, 'featured-in'), { type: 'json' }).catch(() => null);
      if (!fin) { const pr0 = previousVarietyRun(run); fin = (pr0 ? await env.KV.get(KEY(pr0, 'featured-out'), { type: 'json' }).catch(() => null) : null) || {}; await env.KV.put(KEY(run, 'featured-in'), JSON.stringify(fin), TTL).catch(() => { }); }
      featUsed = new Map(Object.entries(fin));
    }
    for (const c of camps) { try { const r = resolveCampaignProduct(c.row || {}, cat.products || [], { brand: cat.brand || '', used: featUsed }); if (r) { c.featured = { id: r.product.id, name: r.product.name, description: String(r.product.description || '').slice(0, 240), source: r.source, why: r.why }; if (featUsed) featUsed.set(r.product.id, (featUsed.get(r.product.id) || 0) + 1); } } catch (e) { } }
    if (featUsed) { await env.KV.put(KEY(run, 'featured-out'), JSON.stringify(Object.fromEntries(featUsed)), TTL).catch(() => { }); status.featured_spread = Object.fromEntries(camps.map((c) => [c.slot, c.featured ? `${c.featured.id} ${c.featured.name}` : null])); }
    if (accentP) {
      const ar = await accentP;
      cost.accent_read = ar.cached ? 0 : (ar.cost || 0);
      const colors = (p.theme && p.theme.colors) || {};
      const replace = shouldReplaceAccent(ar, colors);
      status.accent_read = { ...ar, applied: replace };
      // t57 v225 (Rhode #44be70): a monochrome site has no accent; a stale saturated scraped accent is replaced by the brand's neutral
      const mono = pkgType === 'free_design' ? monochromeAccentFix(ar, colors) : monochromeAccentFix(ar, colors, (p.theme && p.theme.brand_palette) || {}); // v260: a vivid brand colour is the accent
      if (!replace && mono) {
        const meta = { v: 1, accent: mono.accent, previous: colors.accent || null, why: mono.vivid ? 'no saturated colour on the pages, but the brand palette has a vivid colour: it is the accent' : 'monochrome site: stale scraped accent cleared', pages: ar.pages, at: ar.at };
        p = { ...p, theme: { ...(p.theme || {}), colors: { ...colors, ...mono }, accent_read: meta } };
        status.notes.push(`Accent colour: ${colors.accent} -> ${mono.accent} (monochrome site, stale accent cleared)`);
        if (!body.preview_brand && p.id && env.DB) await env.DB.prepare("UPDATE prospects SET theme=json_set(theme,'$.colors.accent',?,'$.colors.on_accent',?,'$.accent_read',json(?)) WHERE id=?").bind(mono.accent, mono.on_accent, JSON.stringify(meta), p.id).run().catch(() => { });
      }
      if (replace) {
        const rgb = ar.accent.replace('#', '').match(/../g).map((x) => parseInt(x, 16));
        const lum = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
        const next = { ...colors, accent: ar.accent, on_accent: lum > 0.55 ? '#111111' : '#ffffff' };
        const meta = { v: 1, accent: ar.accent, previous: colors.accent || null, why: ar.why, pages: ar.pages, at: ar.at };
        p = { ...p, theme: { ...(p.theme || {}), colors: next, accent_read: meta } };
        status.notes.push(`Accent colour: ${colors.accent || 'none'} -> ${ar.accent} (${ar.why}); read from ${(ar.pages || []).length} pages`);
        // the gift page reads theme.colors.accent from D1; the previous value is kept in theme.accent_read.previous for undo
        if (!body.preview_brand && p.id && env.DB) await env.DB.prepare("UPDATE prospects SET theme=json_set(theme,'$.colors.accent',?,'$.colors.on_accent',?,'$.accent_read',json(?)) WHERE id=?").bind(ar.accent, next.on_accent, JSON.stringify(meta), p.id).run().catch(() => { });
      }
    }
    const k = libraryTokens(p, offer);
    if (logoCheckFailed(p.theme)) { k.logo = ''; k.logoMeta = null; } // v259: logo-rules.js rule 8 (a failed logo check -> brand wordmark)
    k.cornerPool = cornerPoolFor(cat);
    // v252 (the owner 12:02 PM): with a photo audit, the pop-up corners use ONLY audited front views (no gallery fallback to side / panel shots)
    k.cornerOnly = !!(cat.assets && k.cornerPool.length); // rebuild: labelled catalogue -> corners only from the label API
    status.tokens = { paper: k.paper, ink: k.ink, sand: k.sand, pop: k.pop, popInk: k.popInk, popSource: k.popSource, radius: k.radius, caps: k.caps, notes: k.notes };
    status.catalogue = { products: cat.products.length, reviews: cat.reviews.length, lifestyle: cat.lifestyle.length, founder: !!(cat.founder && cat.founder.url), trust: cat.trust };
    lap('catalogue_rank');
    // t396u: pop-ups first, before the welcome/campaign planner. Already-rendered steps are skipped on resume.
    // t468u (the owner t466u): the pop-up renders BESIDE the planner (it needs only the catalogue, tokens and pop-up copy; the planner is a
    // DeepSeek call that never reads the pop-up). Awaited right after the planner, so everything after it sees the same state as before.
    // t57 v252 (the owner 12:09 PM): live AI spend per gift (KV, summed over the flow run and the campaign batches). Optional calls (Seedream
    // regens, the second pop-up corner) run only while the projected gift total stays <= GIFT_AI_CAP; otherwise the slot falls back in code.
    const flowStart = (slots.includes('popup') || slots.includes('welcome-1') || (pkgType === 'campaigns_only' && slots.includes('campaign-1')));
    spendRec = { usd: 0, emails: 0, skipped: 0 }; spendPid = p.id || null;
    body._gen_salt = (p.id || 'preview') + ':' + String(run).replace(/^pj/, '').replace(/[fc]\d*$/, ''); // v259: hero-band cache salt (gift + job)
    if (p.id && !flowStart) spendRec = { ...spendRec, ...((await env.KV.get(SPEND_KEY(p.id), { type: 'json' }).catch(() => null)) || {}) };
    // v257 (the owner t593u: cap and dashboard must agree): the gift total starts from what this Generate job already recorded in D1 cost_events
    // (DeepSeek copy, earlier library parts). Image-rank rows are left out: the run counts them in cost.image_rank.
    if (p.id && env.DB) { try { spendRec.usd = Math.max(flowStart ? 0 : (spendRec.usd || 0), await jobSpendSoFar(env, p.id)); } catch (e) { } }
    const giftEmails = pkgType === 'campaigns_only' ? 15 : pkgType === 'popup_welcome' ? 8 : pkgType === 'popup_w1' ? 1 : pkgType === 'free_design' ? 0 : 23;
    const runSpend = () => Object.values(cost).reduce((a, v) => a + (Number(v) || 0), 0);
    // t57 v259 (audit #7): ONE D1 budget for the gift (gift-budget.js). This run first holds its REQUIRED cost (copy + QA per email, base
    // scenes, first corner, logo / photo audit); every OPTIONAL call (regen, extra scene, second corner) is then reserved atomically against
    // committed spend (cost_events) + every live hold (the parallel batches included) + emails not yet in any run. Optional work is cut first
    // (regens are checked after the extra scenes have been granted), then extra scenes. Without D1 (preview) the old in-memory check runs.
    let budgetSince = null;
    const nRunEmails = slots.filter((s) => s !== 'popup').length;
    if (p.id && env.DB && !body.preview_brand) {
      try {
        const j = await env.DB.prepare("SELECT coalesce(json_extract(gen_job,'$.spend_since'), json_extract(gen_job,'$.started_at')) AS s FROM prospects WHERE id=?").bind(p.id).first();
        budgetSince = (j && j.s) || null;
        if (budgetSince) await openHold(env, { pid: p.id, run, since: budgetSince, required: requiredEstimate({ emails: nRunEmails, baseScenes: flowStart ? SCENE_N : 0, corner: slots.includes('popup') ? CORNERS_REQUIRED : 0, firstRun: flowStart }), emails: nRunEmails });
      } catch (e) { budgetSince = null; }
    }
    const budgetAllow = async (extra, inflight = 0) => {
      if (budgetSince) {
        try {
          await topUpHold(env, { pid: p.id, run, spent: runSpend() + (inflight || 0) });
          const committed = await jobSpendSoFar(env, p.id);
          const ok = await tryHold(env, { pid: p.id, run, since: budgetSince, extra: extra || 0, cap: GIFT_AI_CAP, committed, giftEmails, reservePerEmail: RESERVE_PER_EMAIL });
          if (ok !== null) { if (!ok) budgetSkips++; return ok; }
        } catch (e) { }
      }
      const reserve = Math.max(0, giftEmails - (spendRec.emails || 0)) * RESERVE_PER_EMAIL; const ok = (spendRec.usd || 0) + runSpend() + (inflight || 0) + (extra || 0) + reserve <= GIFT_AI_CAP; if (!ok) budgetSkips++; return ok;
    };
    // t57 v260 (rule BUDGET-REQUIRED): a granted optional call that failed at $0 gives its reservation back
    const budgetRefund = async (amt) => { if (budgetSince) { try { await refundHold(env, { pid: p.id, run, amount: amt || 0, spent: runSpend() }); } catch (e) { } } };
    const emailSlots = slots.filter((s) => s !== 'popup');
    // v263 (the owner 11:09 AM: parallelize the image generations): the 6 Muse hero scenes start BEFORE the pop-up block, so they render
    // beside the pop-up corner render (started in the pop-up block) instead of after it.
    // v262 runtime (the owner: a full run under 7 min): the Muse scene kit needs only the catalogue, the tokens and the series angles, so on the
    // first run it renders BESIDE the planner + art director instead of after them (it was the longest serial stage on photo-thin brands)
    let scenesEarlyP = null;
    if (emailSlots.length && p.id && pkgType !== 'free_design' && (emailSlots.includes('welcome-1') || (pkgType === 'campaigns_only' && emailSlots.includes('campaign-1')))) {
      scenesEarlyP = (async () => {
        const hit = await env.KV.get(SCENE_KEY(p.id), { type: 'json' }).catch(() => null);
        if (hit && body.remake_scenes !== true) return null;
        const t1 = Date.now();
        const sk = await makeScenes(env, { p, cat, k, origin, putImage, withBrowser, force: true, angles: seriesAngles(p, artScope), allow: budgetAllow, refund: budgetRefund });
        return { sk, ms: Date.now() - t1 };
      })().catch((e) => ({ error: String(e && e.message || e).slice(0, 160) }));
    }
    let popupP = null;
    if (slots.includes('popup')) {
      const tPop = Date.now();
      popupP = (async () => {
        await withBrowser(env, async (browser) => {
          const page = await browser.newPage();
          // t401u: is the stored logo the brand's main logo (not a sub-brand / product-line mark)? Reported, never auto-replaced.
          if (!status.logo_check) {
            try {
              const lc = await checkLogo(env, page, p, { origin });
              status.logo_check = lc; cost.logo_check = lc.cached ? 0 : (lc.cost || 0);
              // t57 v259 (audit #12, logo-rules.js rule 8): a logo that is not the brand's main logo is never shown: every email, the pop-up
              // and the gift page use the brand name as a wordmark in the brand font until the main logo is uploaded (theme.logo_check in D1)
              if (lc.ok === false) { k.logo = ''; k.logoMeta = null; status.logo_wordmark = true; if (p.id && !body.preview_brand && env.DB) await env.DB.prepare("UPDATE prospects SET theme=json_set(coalesce(theme,'{}'),'$.logo_check',json(?)) WHERE id=?").bind(JSON.stringify({ ok: false, verdict: lc.verdict || 'different-brand', reason: String(lc.reason || '').slice(0, 200), url: (p.theme && p.theme.logo) || '', at: new Date().toISOString() }), p.id).run().catch(() => { }); }
              // t57 v260 (rule LOGO-KEEP): a kept logo clears an older v259 sub-brand flag so the gift page shows the logo again
              else if (p.id && !body.preview_brand && env.DB && p.theme && p.theme.logo_check && p.theme.logo_check.ok === false) { await env.DB.prepare("UPDATE prospects SET theme=json_remove(theme,'$.logo_check') WHERE id=?").bind(p.id).run().catch(() => { }); try { delete p.theme.logo_check; } catch (e) { } }
              if (lc.ok === false) { status.notes.push(`Logo check: ${lc.reason}. The emails, pop-up and gift page show the brand name as a wordmark in the brand font; upload the brand's main logo on the dashboard and regenerate.`); if (p.id) await env.KV.put(`design-lib:logo-flag:${p.id}`, JSON.stringify(lc), { expirationTtl: 86400 * 90 }).catch(() => { }); }
            } catch (e) { status.logo_check = { ok: null, reason: String(e && e.message || e).slice(0, 160) }; }
          }
          // v252 (the owner 12:02 PM): pop-up corners = a Seedream studio render of the real FRONT of pack (made once per gift, reused on all 4
          // steps), cut out by the page like any packshot; fallback = the audited front photos. Never side / panel shots.
          // t57 v260 (rules CORNER-AI / CORNER-SOURCE): the corners are ALWAYS a Muse render of the real pack front (required work, reserved up
          // front, 1 retry), the same pair on all 4 steps. The pool is the renders ONLY (never mixed with photos). A fallback runs only after a
          // true double failure and is flagged: a code-verified plain front shot -> a decorative shape (corner products hidden). Never a scene.
          if (pkgType !== 'free_design' && cat.photo_audit && cat.photo_audit.ok) {
            try {
              // v263 -> v265: ONE corner render, made once per gift and shown top-left and bottom-right on all 4 pop-ups (v265 dropped the v263 Muse background).
              // Corner ladder: the first product's AI render -> the next product's AI render (makeCorners) -> a prompt-only Muse render
              // (makePromptCorners). Never a real photo, never a text treatment, never hidden. Removed, with why it existed: the v261 real-photo
              // rungs (that product's other photos / another product's clean front, cornerFallbackFor) and the page-side retry with that pool
              // (render-popups cornerRetryPool) were there so a corner was never empty; when the page's cut-out aspect check rejected both Taffy
              // renders (aspect 1.37-1.39 > maxAspect 0.85) that pool put a real mixed-candy stack photo in both corners (live run pjkfm3jk0gf).
              // The 'shape' rung (k.cornerHide -> popup_plan.corners = 'hide') existed for brands with no photo at all; it hid the product.
              const fronts = cornerSourcesFor(cat, 4);
              // v265 (the owner 12:58 PM Dec 16: "Gradient like this one, drop the Muse background"): no background image is generated. The pop-ups
              // use the template's code-made brand gradient (templates/popup/index.js bgGrad), the look of the 1059a3b test.
              const cr = fronts.length ? await makeCorners(env, { p, fronts, page, origin, putImage }) : { corners: [], cost: 0 };
              if (!cr.reused) cost.corners = cr.cost || 0;
              let render = (cr.corners || []).find((c) => c.pass && c.url) || null; let mode = render ? 'ai' : 'none', why = '';
              if (!render) {
                const pc = await makePromptCorners(env, { p, cat, page, putImage });
                if (!pc.reused) cost.corners = (cost.corners || 0) + (pc.cost || 0);
                status.corners_prompt = { reused: !!pc.reused, cost: pc.reused ? 0 : pc.cost, brief: pc.brief || null, made: (pc.corners || []).map((c) => ({ variant: c.product, ok: !!c.pass, attempts: c.attempts, reasons: c.reasons, cost: c.cost })), error: pc.error || null };
                render = (pc.corners || []).find((c) => c.pass && c.url) || null;
                if (render) { mode = 'prompt'; why = 'the product renders failed twice each: Muse rendered the product from its name and the brand (no reference photo)'; }
                else why = 'every corner render failed (2 products x 2 attempts + prompt-only x 2): no corner product (flagged)';
              }
              k.cornerPool = render ? [{ url: render.url, key: render.product || render.url, fam: render.product || null }] : [];
              k.cornerFallback = []; k.cornerOnly = true;
              const rec = { mode, why, images: (k.cornerPool || []).map((u) => ({ url: u.url, kind: 'render' })) };
              status.corners = { model: SEEDREAM_MODEL, reused: !!cr.reused, mode, flagged: mode === 'none', why: why || null, made: (cr.corners || []).map((c) => ({ product: c.product, src: c.src, ok: !!c.pass, attempts: c.attempts, reasons: c.reasons, cost: c.cost, source_plain: !!c.source_plain, fill: c.fill || null })), cost: cr.reused ? 0 : cr.cost, sources: fronts.length, rules: checkPopup(rec) };
              if (mode !== 'ai') { status.qa_log = status.qa_log || []; status.qa_log.push('Pop-up corner: ' + why); }
            } catch (e) { status.corners = { error: String(e && e.message || e).slice(0, 160) }; }
          }
          try { await renderLibraryPopups(env, page, { run, p, k, offer, cat, origin, body, status, onSlotReady }); }
          finally { try { await page.close(); } catch (e) { } }
        });
        timing.render_popup = Date.now() - tPop;
      })();
      popupP.catch(() => { });
      // v234: beside-the-planner is opt-in (LIB_POPUP_PARALLEL=on). Default: finish the pop-up first, as before v232 (the live test lost its browser session while the planner's parallel calls were running).
      if (String(env.LIB_POPUP_PARALLEL || '').toLowerCase() !== 'on') { await popupP; popupP = null; }
    }
    let planned = null;
    if (emailSlots.length) {
      const cp = await env.KV.get(KEY(run, 'plan-checkpoint'), { type: 'json' }).catch(() => null);
      if (cp && cp.raw) { planned = { raw: cp.raw, usage: { ...(cp.usage || {}), cost: 0 }, checkpoint: true }; status.planner_checkpoint = true; }
    }
    // Campaigns from the welcome plans (the owner t348u): clone each send's welcome base plan (same sections and craft), then
    // swap the hero copy to the send's theme/angle. Skips the slow 15-email planner call (Liquid Plus: ~8.3 min).
    if (!planned && body.reuse_flow_run && camps.length && emailSlots.length && emailSlots.every(isCampaignSlot)) {
      const flow = await env.KV.get(KEY(String(body.reuse_flow_run), 'status'), { type: 'json' }).catch(() => null);
      const base = {};
      for (const [sl, v] of Object.entries((flow && flow.slots) || {})) if (/^welcome-/.test(sl) && v && v.plan) base[sl] = v.plan;
      if (Object.keys(base).length >= 4) {
        planned = { raw: null, usage: { cost: 0 }, reused: true };
        status.campaign_source = { mode: 'welcome-plans', bases: camps.map((c) => `${c.slot}<-${c.base}`) };
        // a batch continues the hero-style / founder-variant rotation where the earlier batches stopped (the 15 sends never repeat one look)
        const startIdx = batchSlots ? Math.max(0, campaignSlots(p.campaigns || []).findIndex((c) => c.slot === camps[0].slot)) : 0;
        status.reused_plans = campaignsFromWelcome(base, camps, offer, { accent: k.displayAccent || null, styleOffset: startIdx, founderOffset: startIdx });
      }
    }
    // t396u: re-render slots from the plans (copy, sections, products) of earlier runs, resetting only the hero photo to the plan's own
    // catalogue pick so the hero ladder runs again under the current rules. No planner or copy call: the words stay exactly as approved.
    if (!planned && Array.isArray(body.reuse_plan_runs) && emailSlots.length) {
      const saved = {};
      for (const rid of body.reuse_plan_runs.slice(0, 4)) {
        const st = await env.KV.get(KEY(String(rid), 'status'), { type: 'json' }).catch(() => null);
        for (const sl of emailSlots) if (!saved[sl] && st && st.slots && st.slots[sl] && st.slots[sl].plan) saved[sl] = { plan: st.slots[sl].plan, band: (st.hero_band || {})[sl] || null };
      }
      if (emailSlots.every((sl) => saved[sl])) {
        const photos = new Map();
        for (const l of cat.lifestyle || []) photos.set(l.id, l.url);
        for (const pr of cat.products || []) for (const ph of pr.photos || []) photos.set(ph.id, ph.url);
        status.reused_plans = {};
        status.plan_reuse = { runs: body.reuse_plan_runs.slice(0, 4), slots: emailSlots, hero_reset: {} };
        for (const sl of emailSlots) {
          const plan = JSON.parse(JSON.stringify(saved[sl].plan));
          const hero = (plan.sections || []).find((x) => x.type === 'hero');
          const orig = saved[sl].band && saved[sl].band.current;
          if (hero && hero.variant === 'H-A' && orig && photos.get(orig)) { hero.image = photos.get(orig); hero.image_id = orig; hero.edge = null; delete hero.focus; status.plan_reuse.hero_reset[sl] = orig; }
          status.reused_plans[sl] = plan;
        }
        planned = { raw: null, usage: { cost: 0 }, reused: true, planReuse: true };
      }
    }
    if (!planned) planned = emailSlots.length ? await planFlow(env, p, offer, cat, emailSlots, { campaigns: camps, instructions: body.instructions && typeof body.instructions === 'object' ? body.instructions : null }) : { raw: null, usage: {} };
    if (popupP) { const tw = Date.now(); await popupP; timing.popup_wait_ms = Date.now() - tw; }
    cost.planner = planned.usage?.cost || 0;
    status.planner = { ok: !!planned.raw, error: planned.error, usage: planned.usage, chunks: planned.chunks || undefined, ms: planned.ms || undefined };
    await env.KV.put(KEY(run, 'plan-raw'), JSON.stringify(planned.raw || null), TTL);
    // checkpoint the plan so a restarted step (lease expired / Worker limit) does not pay for or wait on the planner again
    if (planned.raw) await env.KV.put(KEY(run, 'plan-checkpoint'), JSON.stringify({ raw: planned.raw, usage: planned.usage }), { expirationTtl: 86400 * 2 });
    let { plans, notes } = buildPlans(p, offer, cat, emailSlots, planned.raw, baseOf);
    if (status.reused_plans) { plans = status.reused_plans; delete status.reused_plans; notes = [...notes, 'campaigns built from the welcome library plans']; }
    // t355u: campaign body copy is written for each campaign's theme and angle (DeepSeek, batched, parallel); campaigns never
    // carry the welcome offer (plan.campaign set -> assembler drops offer bar, code chips and the offer reminder card).
    // t401u: spread products and reviews across the series (W1-W8 then campaigns, batch after batch). Seeded from the run before
    // (the welcome flow for campaign batch 1, batch N-1 for batch N). A plan-reuse regenerate keeps its approved plan untouched.
    const runSpread = async () => {
      if (!(emailSlots.length && !planned.planReuse)) return;
      try {
        let seed = await env.KV.get(KEY(run, 'usage-in'), { type: 'json' }).catch(() => null);
        if (!seed) {
          const prevRun = previousVarietyRun(run);
          if (prevRun) seed = await env.KV.get(KEY(prevRun, 'usage-out'), { type: 'json' }).catch(() => null);
          // a welcome flow rendered before this switch existed: count what its plans showed
          if (!seed && body.reuse_flow_run) {
            const flow = await env.KV.get(KEY(String(body.reuse_flow_run), 'status'), { type: 'json' }).catch(() => null);
            seed = emptyUsage();
            for (const v of Object.values((flow && flow.slots) || {})) if (v && v.plan) countPlan(v.plan, seed);
          }
          if (seed) await env.KV.put(KEY(run, 'usage-in'), JSON.stringify(seed), TTL);
        }
        const order = emailSlots.filter((sl) => plans[sl]);
        const sp = spreadUsage(plans, order, cat, seed);
        const photoFixes = fixCardPhotos(plans, cat);
        await env.KV.put(KEY(run, 'usage-out'), JSON.stringify(sp.usage), TTL);
        status.usage_spread = { ...usageSummary(sp.usage, cat), swaps: sp.changes.slice(0, 40), card_photos: photoFixes.slice(0, 20) };
      } catch (e) { status.usage_spread = { error: String(e && e.message || e).slice(0, 160) }; }
    };
    const campSlotsNow = emailSlots.filter(isCampaignSlot);
    if (!campSlotsNow.length) await runSpread();
    if (campSlotsNow.length) {
      // t389u: every campaign is tied to ONE catalogue product ID (theme + angle read against the product descriptions); the cloned welcome
      // plan is retargeted to it BEFORE the copy is written, so hero, product cards, spotlight and copy describe the same product
      if (!planned.planReuse) try { status.campaign_products = bindCampaignProducts(plans, camps.filter((c) => campSlotsNow.includes(c.slot)), cat); } catch (e) { status.campaign_products = { error: String(e && e.message || e).slice(0, 160) }; }
      await runSpread(); // after each campaign is tied to its product, before its copy is written
      chMark('early'); // t445u: the next batch may now read this batch's featured / usage state while the copy below is written
      if (planned.reused && !planned.planReuse) {
        // t398u: the written copy is checkpointed (per run = per batch), so a restarted step never pays for or waits on it again
        const ccp = batchSlots ? await env.KV.get(KEY(run, 'copy-checkpoint'), { type: 'json' }).catch(() => null) : null;
        if (ccp && ccp.plans && campSlotsNow.every((sl) => ccp.plans[sl])) {
          for (const sl of campSlotsNow) plans[sl] = ccp.plans[sl];
          status.campaign_copy = { ...(ccp.report || {}), resumed: true };
        } else {
        const tcc = Date.now();
        const cc = await writeCampaignCopy(env, { p, cat, ob: k.ob, plans, camps, series: campaignSlots(p.campaigns || []) }, body.copy_batch ? { batchSize: Math.max(1, Math.min(8, +body.copy_batch || 5)) } : {}).catch((e) => ({ usage: { cost: 0 }, report: { error: String(e && e.message || e).slice(0, 200) } }));
        cost.campaign_copy = cc.usage.cost || 0;
        status.campaign_copy = { ...cc.report, ms: Date.now() - tcc, cost: +(cost.campaign_copy).toFixed(5), prompt: cc.usage.prompt, completion: cc.usage.completion };
          if (batchSlots) await env.KV.put(KEY(run, 'copy-checkpoint'), JSON.stringify({ plans: Object.fromEntries(campSlotsNow.filter((sl) => plans[sl]).map((sl) => [sl, plans[sl]])), report: status.campaign_copy }), { expirationTtl: 86400 * 2 }).catch(() => { });
        }
      }
      for (const sl of campSlotsNow) if (plans[sl]) {
        const row = (camps.find((c) => c.slot === sl) || {}).row || {};
        plans[sl].campaign = plans[sl].campaign || { date: row.date || null, theme: row.theme || null, angle: row.angle || null };
        stripOfferFromPlan(plans[sl], k.ob, row.theme || '');
        // t61 (the owner t419u): no invented promo codes, discounts, tiers or countdowns are ever added to a campaign (mock promos removed)
      }
    }
    // preview-only test knob: force founder note variants per slot, e.g. { "welcome-2": "FN-INLINE" } (smoke sheets)
    if (body.force_founder && typeof body.force_founder === 'object') for (const [sl, v] of Object.entries(body.force_founder)) {
      const fn = plans[sl] && (plans[sl].sections || []).find((x) => x.type === 'founder-note');
      if (fn && ['FN-CARD', 'FN-INLINE', 'FN-SIGNED'].includes(v)) { fn.variant = v; if (v === 'FN-CARD' && !(fn.values || []).length) fn.values = founderValues(cat); notes.push(`${sl}: founder note forced to ${v} (test)`); }
    }
    status.notes.push(...notes);
    const siteRef = await homeRefFor(env, p);
    if (plans['welcome-1']) {
      // v263: no W1 photo hero pick (heroes are Muse scenes only, assigned by assignHeroes); the W1 body still leads with its product
      cost.hero_pick = 0; status.hero_pick = { source: 'muse scenes only' };
      const lead = leadWithHeroProduct(plans['welcome-1'], cat);
      if (lead) status.hero_pick.lead_product = lead;
    }
    status.site = { used: !!siteRef.b64, warnings: siteRef.warnings || [] };
    // brand-derived motif family from the homepage screenshot (one cached cheap vision call per prospect)
    // style (direct/playful) from the site-design probe wins when present (full-page homepage screenshot)
    let motif = (p.theme && p.theme.style_motif && p.theme.style_motif.style) ? { ...p.theme.style_motif, from: 'site-design probe' } : await pickMotif(env, siteRef, p.id || `preview-${p.slug || ''}`).catch((e) => ({ motif: 'diagonal', secondary: 'wave', error: String(e && e.message || e) }));
    k.motif = motif; cost.motif = motif.cost || 0;
    status.motif = motif;
    status.hero_edges = assignHeroEdges(plans, motif);
    // product-page reference crops: 2 clean product photos (packshots) from different families
    const productRefs = [];
    const fams = new Set();
    for (const pr of cat.products) {
      if (productRefs.length >= 2 || fams.has(pr.family)) continue;
      const ph = cardPhotoOf(pr, cat);
      const img = ph ? await kvImage(env, ph.url, origin) : null;
      if (img) { productRefs.push(img); fams.add(pr.family); }
    }
    chMark('early'); // (no-op when already marked)
    lap('planning');
    // t445u: hero photos, image kit, variety and review dedupe read what the earlier batches chose, so they wait for the batch before
    await chWait('late');
    // t398u: a campaign batch checkpoints its hero stage (hero photo choices, ladder results, verification) once done; a restarted step
    // restores it instead of repeating the hero work (and any image-model spend) for the batch
    const heroCp = batchSlots ? await env.KV.get(KEY(run, 'hero-checkpoint'), { type: 'json' }).catch(() => null) : null;
    if (heroCp && heroCp.plans && emailSlots.every((sl) => heroCp.plans[sl])) {
      for (const sl of emailSlots) plans[sl] = heroCp.plans[sl];
      status.hero_band = heroCp.hero_band || {}; status.hero_verify = heroCp.hero_verify || null; status.risk_bar = heroCp.risk_bar || null; status.hero_checkpoint = true;
    } else {
      try { status.photo_rules = { catalogue: cat._photo_rules || null, plan: enforcePlanPhotos(plans, cat).slice(0, 30) }; } catch (e) { status.photo_rules = { error: String(e && e.message || e).slice(0, 160) }; }
      // v263 (the owner zero-blend rule): the real-photo hero machinery is gone. bindHeroesToSubjects / varyHeroImages (swap + crop real
      // photos per subject), fitHeroBands (sampled band / extension / cut-out / pack-shot / framed photo ladder) and verifyHeroProducts
      // (vision check of a real hero photo) only served real-photo heroes; every hero is now a Muse scene, a text hero or no image.
      status.product_card_images = fixProductCardImages(plans, cat);
      status.hero_band = {};
      status.risk_bar = ensureRiskBar(plans, cat);
      if (batchSlots) await env.KV.put(KEY(run, 'hero-checkpoint'), JSON.stringify({ plans: Object.fromEntries(emailSlots.filter((sl) => plans[sl]).map((sl) => [sl, plans[sl]])), hero_band: status.hero_band, hero_verify: status.hero_verify, risk_bar: status.risk_bar }), { expirationTtl: 86400 * 2 }).catch(() => { });
    }
    lap('hero');
    // t400u: rotate body-section designs across the series (code only, no model call). Picks are stored per prospect so a
    // single-slot regenerate keeps the design that slot had.
    // t406u: image kit (switch design-lib:kit-flag). Needs list from the plans, then only the missing images are made (cached per
    // prospect, never remade), then the kit goes on the plans so the layouts that need it can be picked.
    // t61: ONE upfront art & layout director call per brand (W1-W8 + all 15 campaigns), made on the flow run and stored per prospect;
    // campaign batches reuse it. Website screenshot (stored scrape shot, else a fresh BROWSER capture) grounds the visual system.
    let art = null, artForce = {};
    if (emailSlots.length && p.id) {
      try {
        art = await env.KV.get(ART_KEY(p.id), { type: 'json' }).catch(() => null);
        // t444u: a stored plan made for another package (scope) is not reused; plans made before packages existed are 'all' (full)
        if (art && (art.scope || 'all') !== artScope) art = null;
        if (!art && (emailSlots.some((s) => /^welcome-/.test(s)) || (pkgType === 'campaigns_only' && emailSlots.some(isCampaignSlot)))) {
          let shot = siteRef && siteRef.b64 ? siteRef : null;
          if (!shot && (cat.url || p.website_url)) shot = await siteScreenshot(env, cat.url || p.website_url).catch(() => null);
          const packs = (cat.products || []).reduce((a, pr) => a + (pr.photos || []).filter((x) => x.kind === 'packshot').length, 0);
          const inventory = { lifestyle: realLifestyle(cat), packshots: packs, products: (cat.products || []).length, reviews_with_photos: (cat.reviews || []).filter((r) => r.photo).length };
          const options = { body: ['products-offset', 'products-ranked', 'products-checker', 'products-polaroid', 'products-circles', 'products-grid3', 'products-gallery', 'reviews-stars', 'reviews-darkquote', 'reviews-story', 'reviews-pills', 'steps-tabs', 'edu-stagger', 'edu-checks', 'myth-fact', 'statement-box', 'tips-list'], footer: ['as-is', 'F-WORD', 'F-LINED', 'F-BOXES', 'F-SCRIPT', 'F-PRESS'] };
          art = await artDirect(env, { brand: p.brand_name || cat.brand || '', tokens: { paper: k.paper, ink: k.ink, sand: k.sand, pop: k.pop, radius: k.radius, motif: k.motif || null }, inventory, calendar: artScope === 'welcome' ? [] : (p.campaigns || []).map((c) => c && (c.row || c)).filter(Boolean), options, siteImage: shot, style: (k.motif && k.motif.style) || 'direct', scope: artScope });
          cost.director += art.cost || 0; timing.art_director_ms = (timing.art_director_ms || 0) + (art.ms || 0);
          art.site_shot = shot ? (shot === siteRef ? 'stored' : 'captured') : 'none'; art.scope = artScope;
          await env.KV.put(ART_KEY(p.id), JSON.stringify(art), { expirationTtl: 86400 * 60 }).catch(() => { });
        }
        if (art) { const ap = applyArt(Object.fromEntries(emailSlots.filter((sl) => plans[sl]).map((sl) => [sl, plans[sl]])), art); artForce = ap.force; status.art = { ok: art.ok !== false, model: art.model || null, ms: art.ms || null, attempts: art.attempts || null, fallback: !!art.fallback, visual: art.visual, images: (art.images || []).length, budget: art.budget, site_shot: art.site_shot || null, applied: ap.applied.length, error: art.error || null }; if (art.visual) { k.cardStyle = art.visual.card; k.cardRadius = art.visual.radius; k.cardSurface = art.visual.surface || 'tonal'; k.buttonShape = art.visual.buttonShape || null; } }
      } catch (e) { status.art = { ok: false, error: String(e && e.message || e).slice(0, 160) }; }
    }
    // t57 v252 (the owner t561u/t566u): D100 = a FIXED set of 4 Seedream 5.0 Flash scenes per gift, made once on the flow run (or the first
    // campaign batch of a campaigns-only gift), stored per prospect and reused. The old Gemini / Nano Banana kit only runs for free-design.
    let sceneSet = [], sceneN = null, sceneFirst = null, sceneLog = null; // v254b: first-pass log
    if (emailSlots.length && p.id && pkgType !== 'free_design') {
      try {
        const firstRun = emailSlots.includes('welcome-1') || (pkgType === 'campaigns_only' && emailSlots.includes('campaign-1'));
        let sk = await env.KV.get(SCENE_KEY(p.id), { type: 'json' }).catch(() => null);
        const tSk = Date.now();
        let earlyDone = false;
        if (scenesEarlyP) { const ev = await scenesEarlyP; if (ev && ev.sk) { sk = ev.sk; earlyDone = true; timing.image_kit_parallel_ms = ev.ms; } else if (ev && ev.error) status.kit_early_error = ev.error; else earlyDone = !!sk; }
        if (!earlyDone && (!sk || (firstRun && body.remake_scenes === true)) && firstRun) sk = await makeScenes(env, { p, cat, k, origin, putImage, withBrowser, force: true, angles: seriesAngles(p, artScope), allow: budgetAllow, refund: budgetRefund });
        sceneSet = (sk && sk.scenes) || []; sceneN = sk ? sk.n : null; sceneFirst = (sk && sk.first_pass) || null; sceneLog = (sk && sk.setting_log) || null;
        if (sk && !sk.reused && firstRun) cost.kit += sk.cost || 0;
        timing.image_kit_ms = (timing.image_kit_ms || 0) + (Date.now() - tSk);
        status.kit = { model: SEEDREAM_MODEL, n: sceneN, plan: (sk && sk.plan) || null, scenes: sceneSet.length, passed: sceneSet.filter((x) => x.pass).length, made: sceneSet.map((a) => ({ id: a.id, ok: !!a.pass, product: a.product_name, scene: a.scene_id, score: a.score, issues: a.reasons, attempts: a.attempts, cost: a.cost, first_fail: a.first_fail || [], first_reasons: a.first_reasons || [], crop: a.crop || null })), first_pass: (sk && sk.first_pass) || null, cost: sk && !sk.reused ? sk.cost : 0, reused: !!(sk && sk.reused), errors: (sk && sk.errors) || [] };
      } catch (e) { status.kit = { error: String(e && e.message || e).slice(0, 160) }; }
    }
    if (emailSlots.length && p.id && pkgType === 'free_design') {
      try {
        const tKit0 = Date.now();
        const kkey = KIT_KEY(p.id);
        const stored = (await env.KV.get(kkey, { type: 'json' }).catch(() => null)) || { assets: [] };
        const sub0 = Object.fromEntries(emailSlots.filter((sl) => plans[sl]).map((sl) => [sl, plans[sl]]));
        const fdKit = pkgType === 'free_design'; // t57 fd1: the free-design welcome email always gets one AI hero scene (2 = one retry on a re-run)
        const need = kitNeeds({ forceSlots: ['welcome-1'], fdFree: fdKit, plans: sub0, cat, k, brandNote: (p.brand_intel && (p.brand_intel.icp || p.brand_intel.voice)) || '', existing: stored.assets, max: +env.KIT_MAX || KIT_MAX, extras: env.KIT_EXTRAS === 'on', sceneMax: fdKit ? 2 : 3, artBriefs: art && art.images ? Object.fromEntries(art.images.map((x) => [x.slot, x])) : null, calendar: (p.campaigns || []).map((c) => c && (c.row || c)).filter(Boolean) });
        let gen = { assets: [], cost: 0, model: null };
        if (need.items.length) gen = await generateKit(env, need.items, { retryBudget: fdKit ? 1 : Math.max(0, 1 - (stored.assets || []).reduce((a, x) => a + Math.max(0, ((x && x.attempts) || []).length - 1), 0)), putImage, loadRef: (u) => kvImage(env, u, origin), analyze: (true) ? (b64, mime) => withBrowser(env, async (browser) => { const pg = await browser.newPage(); try { await pg.setContent('<!doctype html><html><body></body></html>'); return await pg.evaluate('(' + SCENE_STATS_JS + ')(' + JSON.stringify(b64) + ',' + JSON.stringify(mime) + ')'); } finally { try { await pg.close(); } catch (e) { } } }) : null });
        cost.kit += gen.cost || 0; timing.image_kit_ms = (timing.image_kit_ms || 0) + (Date.now() - tKit0);
        const assets = [...(stored.assets || []), ...gen.assets];
        if (gen.assets.length) await env.KV.put(kkey, JSON.stringify({ assets, model: gen.model, at: new Date().toISOString() }), { expirationTtl: 86400 * 90 });
        const used = attachKit(sub0, cat, assets);
        status.kit = { scenes: need.scenes, reasons: need.reasons, real_lifestyle: need.real_lifestyle, made: gen.assets.map((a) => ({ id: a.id, ok: a.ok, issues: a.issues, cost: a.cost, ...(a.attempts ? { attempts: a.attempts, pixel: a.pixel, pixel_error: a.pixel_error, subject_top_pct: a.subject_top_pct, rejected_urls: a.rejected_urls } : {}) })), reused: (stored.assets || []).filter((a) => a.ok).map((a) => a.id), skipped_cap: need.skipped, cap: need.cap, cost: gen.cost, model: gen.model, used };
      } catch (e) { status.kit = { error: String(e && e.message || e).slice(0, 160) }; }
    }
    // t57 v252: image ledger per prospect (reset on the flow run): which scene / photo / text hero each email got
    const flowRunImg = emailSlots.includes('welcome-1') || (pkgType === 'campaigns_only' && emailSlots.includes('campaign-1'));
    let imgLedger = { uses: {}, slots: {} };
    if (p.id && !flowRunImg) imgLedger = (await seriesGet(env, p.id, 'image-ledger', IMAGE_PLAN_KEY(p.id))) || imgLedger; // v259: D1 first (consistent)
    imgLedger.uses = imgLedger.uses || {}; imgLedger.slots = imgLedger.slots || {};
    // v264 (the owner pt683u): the scene reuse cap is sized ONCE per series from its scene-hero slots (W1, W3-W7 + the campaign rows) and kept
    // on the ledger, so all four campaign batches share it (Taffy ab8suo8c: 6 + 15 -> 4, so Jan 31 gets a scene)
    if (!imgLedger.hero_cap) imgLedger.hero_cap = heroCap(seriesSceneSlots(p, { welcome: pkgType !== 'campaigns_only' }));
    let heroReport = null; let sectionFit = null; // t57 v253: per email angle intents + section picks + Haiku's why (dashboard)
    if (emailSlots.length) {
      try {
        const pkKey = p.id ? `design-lib:variety-picks:${p.id}` : null;
        const stored = pkKey ? await seriesGet(env, p.id, 'variety-picks', pkKey) : null; // v259: D1 first (consistent across parallel batches)
        let start = await env.KV.get(KEY(run, 'variety-in'), { type: 'json' }).catch(() => null);
        const prevRun = previousVarietyRun(run);
        if (!start && prevRun) { start = await env.KV.get(KEY(prevRun, 'variety-out'), { type: 'json' }).catch(() => null); if (start) await env.KV.put(KEY(run, 'variety-in'), JSON.stringify(start), TTL); }
        const sub = Object.fromEntries(emailSlots.filter((sl) => plans[sl]).map((sl) => [sl, plans[sl]]));
        // t405u: layout director (switch design-lib:director-flag): a model picks each email's layouts from the options that have
        // their data; picks it cannot use are dropped and those parts keep the rotation.
        let dirForce = null;
        // t56: the series so far (earlier welcome emails and campaign batches) so a batch never repeats what came before
        const history = seriesHistory(stored, Object.keys(sub));
        {
          try {
            const dry = applySectionVariety(structuredClone(sub), { k, cat, brand: p.brand_name || cat.brand || '', start: start ? structuredClone(start) : null, theme: p.theme || {}, collect: true });
            let d = { ok: false, force: {}, ranked: {}, error: 'director off' };
            // t62: the upfront art plan replaces the per-batch director (no second model call, no conflicting picks); the batch
            // director only runs when the art plan is missing or fell back
            // t57 v252 (the owner t560u/t561u): Haiku orchestrates every email (hero type + body sections by angle, IDs only, small parallel
            // batches, strict JSON); code then enforces the series ledger and the image ledger. No Sonnet, no rotation-only plan.
            const orch = await orchestrate(env, { plans: sub, options: dry.options, scenes: sceneSet, cat, k, history, brand: p.brand_name || cat.brand || '', cap: imgLedger.hero_cap });
            cost.director += orch.cost || 0;
            heroReport = assignHeroes(sub, { scenes: sceneSet, cat, k, picks: orch.emails, ledger: imgLedger });
            const oForce = {};
            for (const [sl, e] of Object.entries(orch.emails || {})) oForce[sl] = { ...(e.parts || {}) };
            const fitOpts = orch.options || dry.options; // t57 v253: the series / ledger swaps stay inside the angle-fitted options
            const en = enforceSeries({ force: oForce, ranked: {}, options: fitOpts, history });
            const le = ledgerEnforce({ force: en.force, options: fitOpts, history });
            dirForce = le.force;
            sectionFit = Object.fromEntries(Object.keys(orch.intents || {}).map((sl) => [sl, { intents: orch.intents[sl].intents, src: orch.intents[sl].source, why: ((orch.emails || {})[sl] || {}).why || '', parts: Object.fromEntries(Object.entries(dirForce[sl] || {}).filter(([pt]) => FIT_PARTS.has(pt))) }]));
            for (const [sl, h] of Object.entries(heroReport || {})) if (h && (h.type === 'scene' || h.type === 'text' || h.type === 'none')) (dirForce[sl] = dirForce[sl] || {}).hero = 'as-is';
            status.director = { fit_fixes: (orch.fit_fixes || []).slice(0, 20), ok: !orch.defaulted.length, model: 'anthropic/claude-haiku-5.5', cost: orch.cost || 0, error: (orch.errors || [])[0] || null, defaulted: orch.defaulted, history: history.length, adjusted: [...en.adjusted, ...le.adjusted].slice(0, 40) };
          } catch (e) { status.director = { ok: false, error: String(e && e.message || e).slice(0, 160) }; }
        }
        const v = applySectionVariety(sub, { k, cat, brand: p.brand_name || cat.brand || '', start, force: mergeForce(dirForce, artForce), theme: p.theme || {} });
        status.variety = v.summary;
        await env.KV.put(KEY(run, 'variety-out'), JSON.stringify(v.state), TTL);
        if (pkKey) { const fresh = (await seriesGet(env, p.id, 'variety-picks', null)) || stored || {}; await seriesPut(env, p.id, 'variety-picks', { ...fresh, ...v.picks }, pkKey); }
        // t56: series uniqueness QA over everything picked so far (earlier batches + this one)
        try { status.uniqueness = seriesSameness([...history, ...Object.entries(v.picks || {})]); } catch (e) { status.uniqueness = { error: String(e && e.message || e).slice(0, 120) }; }
      } catch (e) { status.variety = { error: String(e && e.message || e).slice(0, 160) }; }
    }
    // v257 (the owner t593u): founder openings rotate through different founder templates (look once; v264: every founder email uses the uploaded photo), then the series hero
    // check reads the image ledger (what each email actually got) instead of the director's layout ids
    if (emailSlots.length) {
      try {
        const fr = rotateFounders(Object.fromEntries(emailSlots.filter((sl) => plans[sl]).map((sl) => [sl, plans[sl]])), imgLedger, { archOk: !!(p.theme && p.theme.founder && +p.theme.founder.headroom >= 0.2) });
        if (heroReport && typeof heroReport === 'object' && !heroReport.error) Object.assign(heroReport, fr);
        status.founder_rotation = fr;
        // v264: the planner's note ("<slot>: founder note FN-SIGNED (prospect photo)", planner.js) was written BEFORE the rotation and
        // went stale (Taffy campaign-13 said FN-SIGNED + photo but shipped FN-QUOTE without one); it now states what shipped
        for (const [sl, rec] of Object.entries(fr || {})) if (rec && rec.type === 'founder') status.notes = (status.notes || []).map((n) => String(n).startsWith(sl + ': founder note ') ? sl + ': founder note ' + rec.style + (rec.photo ? ' (prospect photo)' : ' (no prospect photo)') : n);
      } catch (e) { status.founder_rotation = { error: String(e && e.message || e).slice(0, 120) }; }
    }
    if (!heroReport && emailSlots.length) { try { heroReport = assignHeroes(Object.fromEntries(emailSlots.filter((sl) => plans[sl]).map((sl) => [sl, plans[sl]])), { scenes: sceneSet, cat, k, picks: {}, ledger: imgLedger }); } catch (e) { heroReport = { error: String(e && e.message || e).slice(0, 120) }; } }
    try {
      if (p.id) await seriesPut(env, p.id, 'image-ledger', imgLedger, IMAGE_PLAN_KEY(p.id), 86400 * 90);
      try { const hs = heroSeriesCheck(imgLedger); const u = status.uniqueness && !status.uniqueness.error ? status.uniqueness : { pass: true, issues: [] }; status.uniqueness = { ...u, pass: u.pass !== false && hs.pass, issues: [...(u.issues || []), ...hs.issues].slice(0, 16), distinct_heroes: hs.distinct_heroes, repeated_heroes: hs.repeated_heroes, hero_check: hs }; } catch (e) { }
      // v264: this line referenced photoSet / studioSet / sceneB, which v263 removed: a ReferenceError the bare catch below swallowed, so
      // status.image_plan (per-scene reasons, placement, first-pass log, hero report) was never written on any v263 run.
      status.image_plan = { model: SEEDREAM_MODEL, scenes: sceneSet.map((a) => ({ id: a.id, pass: !!a.pass, product: a.product_name, scene: a.scene_id, score: a.score, reasons: a.reasons, attempts: a.attempts, cost: a.cost, place: a.place ? { known: !!a.place.known, top: a.place.top == null ? null : a.place.top, ncc: a.place.ncc == null ? null : a.place.ncc } : null, notes: a.notes || [], logo: a.logo || null, blur: a.blur ? 1 : 0, lift: a.lift == null ? null : a.lift })), heroes: heroReport, sections: sectionFit || undefined, first_pass: sceneFirst || undefined, setting_log: sceneLog || undefined, ai_count: sceneN, plan: (status.kit && status.kit.plan) || null, scene_cost: (status.kit && status.kit.cost) || 0, corners: status.corners || null, audit: status.photo_audit ? { ok: status.photo_audit.ok, hero_ready: status.photo_audit.hero_ready, banned: (status.photo_audit.banned || []).length } : null };
    } catch (e) { }
    // t64r4 (the owner t431u): sequence-wide review dedupe (W1-W8 + every campaign batch): a quote is shown once across the series;
    // a repeat is swapped for an unused review (same product first) or the block is dropped. Used quotes persist per prospect
    // (reset on the flow run) so later campaign batches keep going down the pool. Plus a product-lock pre-check for the status.
    try {
      const usedKey = `design-lib:rev-used:${p.id || String(p.brand_name || "brand").toLowerCase()}`;
      const flowRun = slots.includes('popup') || emailSlots.includes('welcome-1') || (pkgType === 'campaigns_only' && emailSlots.includes('campaign-1'));
      const prior = flowRun ? [] : ((await seriesGet(env, p.id || null, 'rev-used', usedKey)) || []);
      const order = emailSlots.filter((sl) => plans[sl]);
      await hashReviewPhotos(env, cat, origin).catch(() => { });
      const dd = dedupeReviewsAcrossPlans(Object.fromEntries(order.map((sl) => [sl, plans[sl]])), order, cat, prior);
      for (const sl of order) plans[sl] = dd.plans[sl];
      // v257: later per-email review swaps (struct check) skip quotes already shown in the series; every review card gets a picture
      Object.defineProperty(cat, '_series_used_quotes', { value: new Set(dd.used), enumerable: false, configurable: true, writable: true });
      try { status.review_images = fillReviewCardImages(plans, order, cat); } catch (e) { status.review_images = { error: String(e && e.message || e).slice(0, 120) }; }
      status.review_dedupe = { ...dd.report, pool: (cat.reviews || []).length, used: dd.used.length };
      await seriesPut(env, p.id || null, 'rev-used', dd.used.slice(-400), usedKey);
      status.product_lock = Object.fromEntries(order.map((sl) => [sl, productLockIssues(plans[sl])]).filter(([, v]) => v.length));
    } catch (e) { status.review_dedupe = { error: String(e && e.message || e).slice(0, 120) }; }
    chMark('late'); // t445u: the next batch may now choose its heroes, kit, variety and review dedupe
    const ctx = { k, t: { ...(p.theme || {}) }, origin, cat, vocab: (() => { try { return themeVocab(p.theme || {}); } catch (e) { return null; } })() };
    // t57 v259: the replace pass may turn a failing hero into a text hero only within the series caps (T-HEADLINE at most TEXT_STYLE_MAX
    // times per series, never the email right before), read from the image ledger; a use is written back (D1 series store)
    // t57 v260: the one validator (rule-registry.js textHeroAllowed): never a welcome email, campaigns within the caps, never back to back
    ctx.textHeroOk = (slot) => textHeroAllowed(slot, { ledger: imgLedger, style: 'T-HEADLINE', plan: plans[slot] });
    ctx.noteTextHero = async (slot) => { if (!imgLedger || !imgLedger.slots) return; imgLedger.slots[slot] = { type: 'text', style: 'T-HEADLINE', fallback: 'replace pass' }; if (p.id) await seriesPut(env, p.id, 'image-ledger', imgLedger, IMAGE_PLAN_KEY(p.id), 86400 * 90); };
    // TEST hero source (preview param): body.test_ai_heroes = { "<slot>": { name: "<stored ai hero>", copy_from: "welcome-1",
    // image_h: 560, focus: "center bottom" } }. Images live in KV design-lib:aihero:<name> and are served by the preview
    // route below. copy_from swaps in that slot's hero copy block (logo, kicker, headline, sub, chip, CTA) unchanged.
    if (body.test_ai_heroes && typeof body.test_ai_heroes === 'object') {
      const applied = {};
      for (const [slot, spec] of Object.entries(body.test_ai_heroes)) {
        const plan = plans[slot]; const sp = typeof spec === 'string' ? { name: spec } : (spec || {});
        const hero = plan && (plan.sections || []).find((x) => x.type === 'hero');
        if (!hero || !/^[a-z0-9-]+$/.test(sp.name || '')) { applied[slot] = 'skipped'; continue; }
        hero.image = `${origin}/api/design/library/aihero/${sp.name}${env.DESIGN_LIB_PREVIEW_TOKEN ? '?k=' + encodeURIComponent(env.DESIGN_LIB_PREVIEW_TOKEN) : ''}`; hero.image_id = `AI-${sp.name}`;
        hero.image_h = Number(sp.image_h) || 560; hero.focus = sp.focus || 'center bottom'; hero.edge = null;
        if (sp.copy && typeof sp.copy === 'object') {
          for (const f of ['kicker', 'headline_html', 'headline', 'sub', 'cta']) if (typeof sp.copy[f] === 'string') hero[f] = sp.copy[f];
        } else if (sp.copy_from && plans[sp.copy_from]) {
          const src = (plans[sp.copy_from].sections || []).find((x) => x.type === 'hero');
          if (src) for (const f of ['kicker', 'headline_html', 'headline', 'sub', 'cta', 'href', 'accent']) { if (src[f] !== undefined) hero[f] = src[f]; else delete hero[f]; }
        }
        applied[slot] = { image: hero.image_id, image_h: hero.image_h, focus: hero.focus, copy_from: sp.copy_from || null, copy_override: !!(sp.copy && typeof sp.copy === 'object'), hero_copy: { kicker: hero.kicker, headline_html: hero.headline_html, sub: hero.sub } };
      }
      status.test_ai_heroes = applied;
    }
    await withBrowser(env, async (browser) => {
      const page = await browser.newPage();
      // t468u (the owner t466u): welcome emails render on up to RENDER_PAGES pages of the same browser at once (they were one after the
      // other: Joe Coffee W1-W8 render + QA 68s). Each email's QA loop is self-contained (own plan, own state); the shared status
      // object, KV writes and onSlotReady (serialised per prospect by withProspectLock) are safe to interleave. Campaign batches keep
      // one page each (four batches already run in parallel, each in its own browser).
      const extra = [];
      try {
        // t408u: check every product photo once (one page) and give each card a passing photo before any email renders
        try {
          const pctx = { k, t: { ...(p.theme || {}) }, origin, cat };
          const todo = Object.fromEntries(emailSlots.filter((sl) => plans[sl] && !slotRenderDone(status, sl)).map((sl) => [sl, plans[sl]]));
          status.preflight = await photoPreflight(page, pctx, cat, todo);
        } catch (e) { status.preflight = { error: String(e && e.message || e).slice(0, 160) }; }
        const renderOne = async (pg, slot) => {
          if (!plans[slot]) return;
          if (slotRenderDone(status, slot)) {
            if (onSlotReady) {
              const buf = await env.KV.get(KEY(run, `${slot}:desktop`), { type: 'arrayBuffer' });
              const pk = packageKindForSlot(slot, pkgType);
              const packageBuf = pk ? await env.KV.get(KEY(run, 'package-' + pk), { type: 'arrayBuffer' }) : null;
              if (buf) await onSlotReady({ slot, buf, packageKind: pk, packageBuf });
            }
            slotStage[slot] = stageOf(slot);
            return;
          }
          const rv = body.review !== false && !(isCampaignSlot(slot) && body.review_campaigns === false); // t57 v252: Haiku visual QA on every email
          const r = await runLibraryEmail(env, pg, ctx, plans[slot], { slot, cat, siteRef, productRefs, review: rv, heroPicked: slot === 'welcome-1' && !!(status.hero_pick && status.hero_pick.id), heroBands: status.hero_band, heroBody: body, packageType: pkgType, finalPass: isCampaignSlot(slot) && !rv && body.final_review !== false });
          await env.KV.put(KEY(run, `${slot}:desktop`), r.desktop, TTL);
          await env.KV.put(KEY(run, `${slot}:mobile`), r.mobile, TTL);
          await env.KV.put(KEY(run, `${slot}:html`), r.html, TTL);
          if (r.pack && r.pack.png) {
            await env.KV.put(KEY(run, `package-${packageKindForSlot(slot, pkgType)}`), r.pack.png, TTL);
            status.package_preview = { ...(status.package_preview || {}), [packageKindForSlot(slot, pkgType)]: { ...r.pack.qa, dsf: r.pack.dsf, retried: r.pack.dsf > 2 } };
          } else if (packageKindForSlot(slot, pkgType) && r.desktop) {
            try {
              const c = await cropPackagePreview(r.desktop, packageKindForSlot(slot, pkgType));
              await env.KV.put(KEY(run, `package-${packageKindForSlot(slot, pkgType)}`), c.png, TTL);
              status.package_preview = { ...(status.package_preview || {}), [packageKindForSlot(slot, pkgType)]: { ...c.qa, cropped_from_full: true } };
            } catch (e) { status.package_preview = { ...(status.package_preview || {}), [packageKindForSlot(slot, pkgType)]: { pass: false, reason: String(e && e.message || e).slice(0, 160) } }; }
          }
          for (const rr of r.rounds) { cost.vision += rr.vision_cost || 0; stageVision[stageOf(slot)] = (stageVision[stageOf(slot)] || 0) + (rr.vision_cost || 0); } // v257: per-stage split kept OUTSIDE cost (cost.*_vision was summed twice into the gift spend)
          slotStage[slot] = stageOf(slot);
          if (r.timing) for (const kk of ['assembly', 'render', 'qa']) timing[kk] += r.timing[kk] || 0;
          status.slots[slot] = { visual_qa: r.visual_qa || null, pass: r.pass, self_qa: r.self_qa, best_round: r.best_round, stage: stageOf(slot), base: baseOf[slot] || null, rounds: r.rounds, plan: r.plan };
          // t57 v260: the series rules are checked on the FINAL HTML (what shipped), not on the plan / ledger
          try { const hf = heroOfHtml(r.html); status.slots[slot].hero_final = { kind: hf.kind, style: hf.style || null, founder: hf.kind === 'founder' || isFounderEmail(r.plan || plans[slot]) }; } catch (e) { }
          await env.KV.put(KEY(run, 'status'), JSON.stringify(status), TTL);
          if (onSlotReady) {
            const pk = packageKindForSlot(slot, pkgType);
            let packageBuf = (r.pack && r.pack.png) || null;
            if (!packageBuf && pk) packageBuf = await env.KV.get(KEY(run, 'package-' + pk), { type: 'arrayBuffer' });
            await onSlotReady({ slot, buf: r.desktop, packageKind: pk, packageBuf });
          }
        };
        const queue = emailSlots.filter((sl) => plans[sl]);
        const nPages = renderPageCount(env, queue, { campaignBatch: !!batchSlots });
        const pages = [page];
        for (let i = 1; i < nPages; i++) { try { const pg = await browser.newPage(); extra.push(pg); pages.push(pg); } catch (e) { break; } }
        status.render_pages = pages.length;
        await runSlotQueue(queue, pages, renderOne);
        // t57 v260 (rules HERO-IMAGE / TEXT-HERO-CAP, final gate): the whole series so far (earlier batches from the D1 series store + this batch)
        try {
          const mine = Object.fromEntries(Object.entries(status.slots || {}).filter(([, v]) => v && v.hero_final).map(([sl, v]) => [sl, v.hero_final]));
          const prevF = p.id && !mine['welcome-1'] ? (await seriesGet(env, p.id, 'hero-final', null).catch(() => null)) || {} : {};
          const all = { ...prevF, ...mine };
          const sc = checkSeries(Object.entries(all).map(([slot, v]) => ({ slot, ...v })));
          status.rules = { ...(status.rules || {}), series: sc };
          if (!sc.pass) { status.notes = status.notes || []; status.notes.push('Rule registry (series): ' + sc.issues.map((x) => x.slot + ' ' + x.rule + ': ' + x.why).join('; ')); for (const x of sc.issues) if (status.slots[x.slot] && status.slots[x.slot].self_qa) { status.slots[x.slot].self_qa.needs_look = true; status.slots[x.slot].self_qa.rules = { ...(status.slots[x.slot].self_qa.rules || {}), blocked: true, series: x }; } }
          if (p.id) await seriesPut(env, p.id, 'hero-final', all, null).catch(() => { });
        } catch (e) { status.rules = { ...(status.rules || {}), series: { error: String(e && e.message || e).slice(0, 120) } }; }
      } finally { for (const pg of [page, ...extra]) { try { await pg.close(); } catch (e) { } } }
    });
    lap('browser_render_total');
    status.status = 'done';
  } catch (e) {
    status.status = 'error'; status.error = String(e && e.stack || e).slice(0, 800);
  }
  // measured model cost per stage: welcome = welcome planner share + welcome vision; campaigns = campaign planner share + campaign vision
  const nCamp = Object.values(slotStage).filter((x) => x === 'campaigns').length, nEmail = Object.keys(slotStage).length || 1;
  const share = (cost.planner || 0) * nCamp / nEmail;
  status.stage_costs = {
    welcome: +(((cost.planner || 0) - share) + (stageVision.welcome || 0) + (cost.hero_pick || 0) + (cost.motif || 0) + (cost.image_rank || 0) + (nCamp >= nEmail ? 0 : (cost.hero_verify || 0))).toFixed(5),
    popup: +(stageVision.popup || 0).toFixed(5),
    campaigns: +(share + (stageVision.campaigns || 0) + (cost.campaign_copy || 0) + (nCamp >= nEmail ? (cost.hero_verify || 0) : 0)).toFixed(5),
  };
  status.stage_costs.total = +(status.stage_costs.welcome + status.stage_costs.popup + status.stage_costs.campaigns).toFixed(5);
  // hero AI fallback cost (t331u), by stage
  const hb = status.hero_band && typeof status.hero_band === 'object' ? status.hero_band : {};
  for (const [slot, h] of Object.entries(hb)) { if (h && h.cost) { const st = stageOf(slot); status.stage_costs[st] = +((status.stage_costs[st] || 0) + h.cost).toFixed(5); cost.hero_ai = +((cost.hero_ai || 0) + h.cost).toFixed(5); } }
  // t406u: image kit cost goes to the stage that made it
  if (cost.kit) { const st = nCamp >= nEmail ? 'campaigns' : 'welcome'; status.stage_costs[st] = +((status.stage_costs[st] || 0) + cost.kit).toFixed(5); }
  // t405u: layout director cost goes to the stage that ran it
  if (cost.director) { const st = nCamp >= nEmail ? 'campaigns' : 'welcome'; status.stage_costs[st] = +((status.stage_costs[st] || 0) + cost.director).toFixed(5); }
  // v257: every measured cost lands in a stage (pop-up corners, photo audit, logo check, art read ... were never recorded in cost_events)
  { const tot = Object.values(cost).reduce((a, v) => a + (Number(v) || 0), 0); const st0 = ['welcome', 'popup', 'campaigns'].reduce((a, k2) => a + (status.stage_costs[k2] || 0), 0); let gap = +(tot - st0).toFixed(6);
    if (gap > 0.000005) { const cp = Math.min(gap, (Number(cost.corners) || 0)); if (cp) status.stage_costs.popup = +((status.stage_costs.popup || 0) + cp).toFixed(5); gap -= cp; const st = nCamp >= nEmail ? 'campaigns' : 'welcome'; if (gap > 0.000005) status.stage_costs[st] = +((status.stage_costs[st] || 0) + gap).toFixed(5); }
    status.stage_costs.total = +(['welcome', 'popup', 'campaigns'].reduce((a, k2) => a + (status.stage_costs[k2] || 0), 0)).toFixed(5); }
  status.stage_costs.total = +(['welcome', 'popup', 'campaigns'].reduce((a, k2) => a + (status.stage_costs[k2] || 0), 0)).toFixed(5);
  if (status.hero_band && typeof status.hero_band === 'object') for (const [sl, h] of Object.entries(status.hero_band)) if (h && h._prior) delete status.hero_band[sl]; // t398u: earlier batches' heroes were only used to spread photos
  try {
    const runUsd = Object.values(cost).reduce((a, v) => a + (Number(v) || 0), 0);
    if (spendPid && spendRec) {
      const rec2 = { usd: +((spendRec.usd || 0) + runUsd).toFixed(5), emails: (spendRec.emails || 0) + Object.keys(slotStage).filter((sl) => sl !== 'popup').length, skipped: (spendRec.skipped || 0) + (budgetSkips || 0), at: new Date().toISOString() };
      await env.KV.put(SPEND_KEY(spendPid), JSON.stringify(rec2), { expirationTtl: 86400 * 90 }).catch(() => { });
      status.budget = { cap: GIFT_AI_CAP, run_usd: +runUsd.toFixed(5), gift_usd: rec2.usd, skipped_optional: budgetSkips || 0, d1: !!budgetSince };
      if (budgetSince) { try { await topUpHold(env, { pid: p.id, run, spent: runUsd }); status.budget.projected = await projected(env, { pid: p.id, since: budgetSince, committed: await jobSpendSoFar(env, p.id), giftEmails, reservePerEmail: RESERVE_PER_EMAIL }); status.budget.over = !!(status.budget.projected && status.budget.projected.total > GIFT_AI_CAP + 1e-6); } catch (e) { } }
    }
  } catch (e) { }
  timing.total = Date.now() - t0;
  status.timing_ms = timing;
  status.cost_usd = cost; status.ms = Date.now() - t0; status.finished = new Date().toISOString();
  await env.KV.put(KEY(run, 'status'), JSON.stringify(status), TTL);
}

const url0 = (req) => new URL(req.url);

export async function libraryRoute(req, env, ctx) {
  // Preview-only trigger: a version uploaded (not deployed) with the plain-text var DESIGN_LIB_PREVIEW_TOKEN accepts
  // ?k=<token>. Production has no such var, so there the route stays owner-session only.
  const kq = url0(req).searchParams.get('k') || req.headers.get('x-design-lib-token') || '';
  const previewOk = !!env.DESIGN_LIB_PREVIEW_TOKEN && kq.length >= 16 && kq === env.DESIGN_LIB_PREVIEW_TOKEN;
  const authed = previewOk || (await isAuthed(env, req));
  if (!authed) return json({ error: 'not signed in' }, 401);
  const url = new URL(req.url);
  // t369u: classify a would-be gift open without writing D1 or posting to Slack (preview token only).
  if (url.pathname === '/api/design/library/preview-open' && req.method === 'POST') {
    const body = await req.json().catch(() => ({}));
    return json(previewOpenDecision(req, body));
  }
  // t396u: preview-token only. Publish ONE slot of a finished preview render (KV run) as a public /a/ image (+ the gift-package crop), so a
  // single email can be refreshed from a preview version without a full rebuild. No D1 write; the caller patches the prospect.
  if (url.pathname === '/api/design/library/publish-slot' && req.method === 'POST') {
    if (!previewOk) return json({ error: 'preview token only' }, 403);
    const b = await req.json().catch(() => ({}));
    if (!/^[a-z0-9]{6,20}$/.test(String(b.run || '')) || !/^(popup|welcome|campaign)-\d+$/.test(String(b.slot || ''))) return json({ error: 'run and slot required' }, 400);
    const { publishLibrarySlot } = await import('./pipeline-lib.js');
    const r = await publishLibrarySlot(env, b.run, b.slot);
    if (!r.url) return json({ error: 'no render for that slot' }, 404);
    return json({ slot: b.slot, url: r.url, package: r.packageUrl ? { [r.pk]: r.packageUrl, qa: r.packageQa } : null, status: r.st && r.st.status });
  }
  // t405u: model check. One tiny text call to a model through OpenRouter, to confirm the model id works and see its price before
  // a full run (owner session or preview token). GET /api/design/library/model-check?model=anthropic/claude-haiku-5.5
  // t57 v251 (the owner t561u): Seedream hero test (admin-only, writes only test: KV keys)
  if (url.pathname.startsWith('/api/design/library/seedream-test')) { const { seedreamTestRoute } = await import('./hero-seedream.js'); return seedreamTestRoute(req, env, url); }
  if (url.pathname === '/api/design/library/model-check' && req.method === 'GET') {
    const model = String(url.searchParams.get('model') || 'anthropic/claude-haiku-5.5').slice(0, 80);
    if (!/^[a-z0-9-]+\/[a-z0-9._:-]+$/i.test(model)) return json({ error: 'bad model id' }, 400);
    if (!env.OPENROUTER_API_KEY) return json({ error: 'no OpenRouter key' }, 500);
    const t0 = Date.now();
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model, max_tokens: 20, usage: { include: true }, messages: [{ role: 'user', content: 'Reply with the single word OK.' }] }) }).catch((e) => ({ ok: false, status: 0, json: async () => ({ error: String(e) }) }));
    const j = await r.json().catch(() => ({}));
    return json({ model, ok: !!r.ok, status: r.status, ms: Date.now() - t0, reply: j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content, usage: j && j.usage, error: !r.ok ? (j && (j.error && (j.error.message || j.error))) : null });
  }
  if (req.method === 'POST' && url.pathname === '/api/design/library') {
    const body = await req.json().catch(() => null);
    if (!body || (!body.prospect_id && !body.preview_brand)) return json({ error: 'prospect_id required' }, 400);
    const run = uid(10);
    // Stream heartbeats while the run works: a waitUntil() task is cancelled ~30 s after the response, which killed
    // the first preview run (status stuck at "running"). While the client keeps the streamed response open, the run continues.
    const { readable, writable } = new TransformStream();
    const w = writable.getWriter(); const enc = new TextEncoder();
    const write = (o) => w.write(enc.encode(JSON.stringify(o) + '\n')).catch(() => { });
    (async () => {
      await write({ run, status: 'running' });
      const hb = setInterval(() => write({ run, heartbeat: new Date().toISOString() }), 10000);
      try { await runLibrary(env, run, body, url.origin); } finally { clearInterval(hb); }
      const st = await env.KV.get(KEY(run, 'status'), { type: 'json' });
      await write({ run, status: st?.status || 'unknown', error: st?.error });
      await w.close().catch(() => { });
    })();
    return new Response(readable, { status: 202, headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' } });
  }
  if (url.pathname === '/api/design/library/preview-scrape' && req.method === 'POST') {
    // Preview-only scrape: runs the Worker's own scrapeBrand (Browser Rendering + products.json + reviews) and stores the
    // prospect-shaped record ONLY in KV design-lib:preview-brand:<name>. No production D1 write.
    const b = await req.json().catch(() => ({}));
    if (!b.url) return json({ error: 'url required' }, 400);
    const name = String(b.name || new URL(b.url).hostname.replace(/^www\./, '').split('.')[0]).toLowerCase().replace(/[^a-z0-9-]/g, '');
    const t0 = Date.now();
    const theme = await scrapeBrandMode(env, b.url, typeof b.lean === 'boolean' ? b.lean : undefined);
    theme.scrape_request_ms = Date.now() - t0;
    // site-level design facts from the live homepage in Browser Rendering (preview only): full-page screenshot, real button
    // background colours, CSS custom properties, announcement-bar colour. Brand palette must come from the SITE, not product photos.
    try { theme.site_design = await siteDesignProbe(env, b.url); } catch (e) { theme.site_design = { error: String(e && e.message || e).slice(0, 200) }; }
    // logo SVG colours, including rgb() fills (svgColors only reads hex)
    try {
      if (theme.logo) { const lm = String(theme.logo).match(/\/a\/(img_[a-z0-9]+)$/);
        const lt = lm ? ((await env.KV.get(lm[1], { type: 'text' })) || '') : await (await fetch(theme.logo)).text();

                const cols = [...lt.matchAll(/(?:fill|stroke)\s*[:=]\s*["']\s*(#[0-9a-f]{3,8}|rgba?\([^)]*\))/gi)].map((m) => m[1]).filter((c) => !/none/i.test(c));
        if (cols.length) theme.logo_svg_colors = [...new Set(cols)].slice(0, 4); }
    } catch (e) { }
    // homepage screenshot dominant colours (pixel sampling in the browser)
    try { const src = (theme.site_design && theme.site_design.home_full) || theme.home; const hs = await kvImage(env, src, new URL(req.url).origin); if (hs) theme.home_palette = { ...(await imagePalette(env, hs)), source: src === theme.home ? 'viewport homepage screenshot' : 'full-page homepage screenshot' }; } catch (e) { }
    // brand design style for section transitions (direct/minimal -> solid block dividers; playful/rounded -> curved shapes)
    try { const src = (theme.site_design && theme.site_design.home_full) || theme.home; const hs = await kvImage(env, src, new URL(req.url).origin); theme.style_motif = await pickMotif(env, hs, `preview-${name}`, { refresh: true }); } catch (e) { }
    const sug = suggestedDiscount(theme);
    const rec = {
      id: '', slug: `preview-${name}`, brand_name: b.brand_name || theme.name || name, website_url: b.url, theme,
      discount_type: b.discount_type || sug.type, discount_value: b.discount_value ?? sug.value, discount_code: b.discount_code || 'WELCOME',
      preview_only: true, scraped_at: new Date().toISOString(),
    };
    await env.KV.put(`design-lib:preview-brand:${name}`, JSON.stringify(rec), { expirationTtl: 86400 * 14 });
    return json({ ok: true, name, ms: Date.now() - t0, brand_name: rec.brand_name, products: (theme.products || []).length, reviews: (theme.reviews || []).length, faqs: (theme.faqs || []).length, home: theme.home || null, logo: theme.logo || null, colors: theme.colors || null, fonts: theme.fonts ? Object.keys(theme.fonts) : null, browser_error: theme.browser_error || null, offer: { type: rec.discount_type, value: rec.discount_value, code: rec.discount_code }, scrape_lean: theme.scrape_lean, scrape_timing: theme.scrape_timing || null, founder: !!(theme.founder && theme.founder.photo) });
  }
  if (url.pathname === '/api/design/library/preview-site-design' && req.method === 'POST') {
    // Preview-only: collect site-level design facts (full-page homepage screenshot, real button colours, CSS vars, announcement
    // bars, logo SVG colours, homepage pixel palette, design style) for a prospect and store them ONLY in KV
    // design-lib:site-design:<prospect_id> (D1 prospects) or inside design-lib:preview-brand:<name>. No D1 write.
    const b = await req.json().catch(() => ({}));
    const p = b.preview_brand ? await env.KV.get(`design-lib:preview-brand:${String(b.preview_brand).toLowerCase()}`, { type: 'json' }) : await getProspect(env, b.prospect_id);
    if (!p) return json({ error: 'prospect not found' }, 404);
    const theme = p.theme || {};
    const siteUrl = b.url || p.website_url || theme.url;
    const out = {};
    try { out.site_design = await siteDesignProbe(env, siteUrl); } catch (e) { out.site_design = { error: String(e && e.message || e).slice(0, 200) }; }
    try {
      if (theme.logo) { const lm = String(theme.logo).match(/\/a\/(img_[a-z0-9]+)$/);
        const lt = lm ? ((await env.KV.get(lm[1], { type: 'text' })) || '') : await (await fetch(theme.logo)).text();
        const cols = [...lt.matchAll(/(?:fill|stroke)\s*[:=]\s*["']\s*(#[0-9a-f]{3,8}|rgba?\([^)]*\))/gi)].map((m) => m[1]).filter((c) => !/none/i.test(c));
        if (cols.length) out.logo_svg_colors = [...new Set(cols)].slice(0, 4); }
    } catch (e) { }
    try { const src = (out.site_design && out.site_design.home_full) || theme.home; const hs = await kvImage(env, src, new URL(req.url).origin); if (hs) { out.home_palette = { ...(await imagePalette(env, hs)), source: src === theme.home ? 'viewport homepage screenshot' : 'full-page homepage screenshot' }; out.style_motif = await pickMotif(env, hs, b.preview_brand ? `preview-${b.preview_brand}` : `site-${p.id}`, { refresh: true }); } } catch (e) { out.palette_error = String(e && e.message || e).slice(0, 160); }
    if (b.preview_brand) { p.theme = { ...theme, ...out }; await env.KV.put(`design-lib:preview-brand:${String(b.preview_brand).toLowerCase()}`, JSON.stringify(p), { expirationTtl: 86400 * 14 }); }
    else await env.KV.put(`design-lib:site-design:${p.id}`, JSON.stringify(out), { expirationTtl: 86400 * 30 });
    const { sitePalette } = await import('./site-palette.js');
    return json({ ok: true, site_url: siteUrl, site_design: out.site_design ? { ...out.site_design, vars: Object.fromEntries(Object.entries(out.site_design.vars || {}).slice(0, 40)) } : null, logo_svg_colors: out.logo_svg_colors || null, home_palette: out.home_palette || null, style_motif: out.style_motif || null, derived_palette: sitePalette({ ...theme, ...out }) });
  }
  // Preview-version only (needs the preview token, never the owner session): renders an existing prospect's gift page read-only
  // with a test Loom URL, so layout changes to the gift page can be screenshotted from the Worker's own renderer. No writes.
  const pg = url.pathname.match(/^\/api\/design\/library\/preview-gift\/([a-z0-9]+)$/);
  if (pg && previewOk) {
    const pp = await getProspect(env, pg[1]); if (!pp) return json({ error: 'not found' }, 404);
    const loom = url.searchParams.get('loom');
    const out = renderPage(loom ? { ...pp, loom_url: loom } : pp, { preview: true });
    return new Response(out, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
  }
  // Preview-only dashboard job mode (KV only, no production D1 writes):
  //   POST /api/design/library/preview-job            { prospect_id } | { preview_brand, campaigns? }  -> create
  //   POST /api/design/library/preview-job/<id>/step  -> run the next dashboard task with the library engine
  //   GET  /api/design/library/preview-job/<id>       -> job summary (stages, stage_costs, samples)
  if (url.pathname === '/api/design/library/preview-job' && req.method === 'POST') {
    const b = await req.json().catch(() => ({}));
    if (!b.prospect_id && !b.preview_brand) return json({ error: 'prospect_id required' }, 400);
    return json(await createPreviewJob(env, b));
  }
  const pjm = url.pathname.match(/^\/api\/design\/library\/preview-job\/([a-z0-9]+)(\/step)?$/);
  if (pjm) {
    const job = await env.KV.get(`design-lib:pjob:${pjm[1]}:job`, { type: 'json' });
    if (!job) return json({ error: 'preview job not found' }, 404);
    if (pjm[2] && req.method === 'POST') {
      const { readable, writable } = new TransformStream();
      const w = writable.getWriter(); const enc = new TextEncoder();
      const write = (o) => w.write(enc.encode(JSON.stringify(o) + '\n')).catch(() => { });
      (async () => {
        await write({ job: job.id, status: 'running' });
        const hb = setInterval(() => write({ job: job.id, heartbeat: new Date().toISOString() }), 10000);
        let r = null;
        try { r = await stepPreviewJob(env, job.id, url.origin); } catch (e) { r = { error: String(e && e.message || e) }; } finally { clearInterval(hb); }
        const j2 = await env.KV.get(`design-lib:pjob:${job.id}:job`, { type: 'json' });
        const p = j2 && j2.preview_brand ? await env.KV.get(`design-lib:preview-brand:${j2.preview_brand}`, { type: 'json' }) : (j2 ? await getProspect(env, j2.prospect_id) : null);
        await write({ ran: r && r.task, error: r && r.error, summary: j2 ? previewJobSummary(j2, p) : null });
        await w.close().catch(() => { });
      })();
      return new Response(readable, { status: 202, headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' } });
    }
    const p = job.preview_brand ? await env.KV.get(`design-lib:preview-brand:${job.preview_brand}`, { type: 'json' }) : await getProspect(env, job.prospect_id);
    return json(previewJobSummary(job, p));
  }
  if (url.pathname === '/api/design/library/preview-product-reviews' && req.method === 'POST') {
    // Preview-only: widen review sources to PRODUCT PAGES (Browser Rendering, clicks "Load more"), tagging each review with the
    // product whose page it came from, so a spotlight / W5 can show reviews about its own product. Stored only in preview KV
    // (design-lib:preview-brand:<name> or design-lib:site-design:<prospect_id>). No D1 write.
    const b = await req.json().catch(() => ({}));
    const isPreview = !!b.preview_brand;
    const p = isPreview ? await env.KV.get(`design-lib:preview-brand:${String(b.preview_brand).toLowerCase()}`, { type: 'json' }) : await getProspect(env, b.prospect_id);
    if (!p) return json({ error: 'prospect not found' }, 404);
    const theme = p.theme || {};
    const prods = (theme.products || []).filter((x) => x && x.url);
    const want = Array.isArray(b.products) && b.products.length ? prods.filter((x) => b.products.some((w) => String(x.title || x.name || '').toLowerCase().includes(String(w).toLowerCase()))) : prods;
    const targets = want.slice(0, 6).map((x) => ({ url: x.url, product: x.title || x.name }));
    let ex = { reviews: [], log: [] };
    try {
      if (!targets.length) throw new Error('no product pages');
      ex = await withBrowser(env, async (browser) => {
        const page = await browser.newPage();
        try { await page.setViewport({ width: 1280, height: 900 }); return await expandReviews(page, targets, { origin: new URL(targets[0].url).origin, deadlineMs: 90000 }); }
        finally { try { await page.close(); } catch (e) { } }
      });
    } catch (e) { ex = { reviews: [], log: [{ error: String(e && e.message || e).slice(0, 160) }] }; }
    const existing = Array.isArray(theme.reviews) ? theme.reviews : [];
    const keys = new Set(existing.map((r) => String(r.quote || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').slice(0, 60)));
    const added = [];
    for (const r of ex.reviews || []) { const k = String(r.quote || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').slice(0, 60); if (!k || keys.has(k)) continue; keys.add(k); added.push({ ...r, source: 'product-page' }); }
    const merged = [...existing, ...added];
    if (isPreview) { p.theme = { ...theme, reviews: merged }; await env.KV.put(`design-lib:preview-brand:${String(b.preview_brand).toLowerCase()}`, JSON.stringify(p), { expirationTtl: 86400 * 14 }); }
    else { const sd = (await env.KV.get(`design-lib:site-design:${p.id}`, { type: 'json' }).catch(() => null)) || {}; sd.extra_reviews = [...(sd.extra_reviews || []), ...added]; await env.KV.put(`design-lib:site-design:${p.id}`, JSON.stringify(sd), { expirationTtl: 86400 * 30 }); }
    const byProduct = {}; for (const r of added) byProduct[r.product || '?'] = (byProduct[r.product || '?'] || 0) + 1;
    return json({ ok: true, targets: targets.map((t) => t.url), added: added.length, total: merged.length, by_product: byProduct, log: ex.log });
  }
  const ai = url.pathname.match(/^\/api\/design\/library\/aihero\/([a-z0-9-]+)$/);
  if (ai) {
    const key = `design-lib:aihero:${ai[1]}`;
    if (req.method === 'PUT' || req.method === 'POST') {
      const ct = (req.headers.get('content-type') || '').split(';')[0];
      if (!/^image\/(png|jpeg|webp)$/.test(ct)) return json({ error: 'content-type must be image/png|jpeg|webp' }, 400);
      const buf = await req.arrayBuffer();
      if (!buf.byteLength || buf.byteLength > 8_000_000) return json({ error: 'empty or too large' }, 400);
      await env.KV.put(key, buf, { metadata: { ct }, expirationTtl: 86400 * 30 });
      return json({ ok: true, key, bytes: buf.byteLength, ct });
    }
    const { value, metadata } = await env.KV.getWithMetadata(key, { type: 'arrayBuffer' });
    return value ? new Response(value, { headers: { 'content-type': metadata?.ct || 'image/png', 'cache-control': 'no-store', 'access-control-allow-origin': '*' } }) : json({ error: 'not found' }, 404);
  }
  const img = url.pathname.match(/^\/api\/design\/library\/([a-z0-9]+)\/([a-z0-9-]+)\/(desktop|mobile)\.png$/);
  if (req.method === 'GET' && img) {
    const buf = await env.KV.get(KEY(img[1], `${img[2]}:${img[3]}`), { type: 'arrayBuffer' });
    return buf ? new Response(buf, { headers: { 'content-type': 'image/png', 'cache-control': 'no-store' } }) : json({ error: 'not found' }, 404);
  }
  const htm = url.pathname.match(/^\/api\/design\/library\/([a-z0-9]+)\/([a-z0-9-]+)\.html$/);
  if (req.method === 'GET' && htm) {
    const h = await env.KV.get(KEY(htm[1], `${htm[2]}:html`));
    return h ? new Response(h, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } }) : json({ error: 'not found' }, 404);
  }
  const m = url.pathname.match(/^\/api\/design\/library\/([a-z0-9]+)$/);
  if (req.method === 'GET' && m) {
    const v = await env.KV.get(KEY(m[1], 'status'), { type: 'json' });
    return v ? json(v) : json({ error: 'not found' }, 404);
  }
  return json({ error: 'not found' }, 404);
}

// Clean images for pop-up corners: AI packshot, transparent cut-outs, clean packshots and lifestyle scenes from the
// catalogue (text/label images already removed by the catalogue's content classification).
// t381u (Herbal Gardens: no example products): the old pool kept only the first 8 photos, which on a brand whose main images are
// styled flat-lays (props, petals, coloured ground) were all uncuttable, while the clean white-ground packshots sat further down
// each gallery. The pool now covers the WHOLE catalogue, ranked: real alpha cut-outs, the AI packshot, packshot-class photos, then
// every product's photos round-robin by gallery position (each product's main first, then its 2nd shot, ...), scene/model-looking
// files last, lifestyle last of all. The pop-up page cuts them out in chunks and stops once it has 5 usable ones.
export function cornerPoolFor(cat) {
  // rebuild: corners come from the label index only (per single product its clean front, else its best own photo; never a bundle / merch)
  const c = cornerPoolFromIndex(cat);
  return c ? c.slice(0, 30) : [];
}

export async function hashReviewPhotos(env, cat, origin = '') {
  const revs = ((cat && cat.reviews) || []).filter((r) => r && (r.photo || r.customerPhotoUrl) && !r.photo_hash).slice(0, 60);
  if (!revs.length || !(globalThis.crypto && crypto.subtle)) return 0;
  let n = 0;
  // t57 v246: 4 photos at a time (was up to 60 whole images at once) and none over 6 MB; the hash is the same
  const hashOne = async (r) => {
    try {
      const u = String(r.photo || r.customerPhotoUrl);
      let buf = null;
      if (u.startsWith('/a/') && env.KV) buf = await env.KV.get(u.slice(3), { type: 'arrayBuffer' });
      else if (/^https?:/.test(u)) { const res = await fetch(u, { signal: AbortSignal.timeout(6000) }); if (res.ok) { if (Number(res.headers.get('content-length')) > 6e6) { try { await res.body.cancel(); } catch (e) { } return; } buf = await res.arrayBuffer(); } }
      if (!buf || buf.byteLength < 200 || buf.byteLength > 6e6) return;
      const d = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
      r.photo_hash = Array.from(d.slice(0, 12)).map((b) => b.toString(16).padStart(2, '0')).join(''); n++;
    } catch (e) { }
  };
  let next = 0;
  await Promise.all([0, 1, 2, 3].map(async () => { while (next < revs.length) await hashOne(revs[next++]); }));
  return n;
}

// v257: this Generate job's spend already recorded in D1 (since the job's start), image-rank rows excluded (counted in the run's cost)
export async function jobSpendSoFar(env, pid) {
  const j = await env.DB.prepare("SELECT coalesce(json_extract(gen_job,'$.spend_since'), json_extract(gen_job,'$.started_at')) AS s FROM prospects WHERE id=?").bind(pid).first().catch(() => null);
  const since = j && j.s; if (!since) return 0;
  const r = await env.DB.prepare("SELECT coalesce(sum(cost_usd),0) AS s FROM cost_events WHERE prospect_id=? AND ts>=? AND kind<>'image-rank'").bind(pid, since).first().catch(() => null);
  return +(Number(r && r.s) || 0).toFixed(5);
}
