import { assetProfile, profileDecision } from './asset-profile.js';
// The brand_read Generate step (deep brand read: ICP, voice, image tier, site design facts) and the pop-up copy hint. Called from
// pipeline.runTask. The old v6 art-director / copywriter / composer steps were removed: the design library plans, writes and renders.
import { baseIntel, icpPrompt, PROBE_JS } from './brand-intel.js';
import { withBrowser } from './browser.js';
import { withProspectLock } from './design/library/live-attach.js';
import { normImg } from './qa-loop.js';
import { svgColors } from './brand-palette.js';
import { siteDesignProbe, imagePalette } from './design/library/site-design.js';
import { kvImage } from './design/library/review.js';
import { KNOWLEDGE_VERSION, PACK } from './knowledge/index.js';
import { labelRanks, rankDecision, summaryOfRank, applyRanksToInventory } from './assets/rank-view.js';

// v262: site design facts (buttons, CSS colour vars, bars, full-page screenshot) + the screenshot pixel palette for a real gift, once per gift.
export const SITE_FACTS_KEY = (id) => 'design-lib:site-design:' + id;
export async function siteFactsForRun(env, id, url, origin) {
  if (!env.KV || !id || !url || !env.BROWSER) return { error: 'no site url / browser' };
  const hit = await env.KV.get(SITE_FACTS_KEY(id), { type: 'json' }).catch(() => null);
  if (hit && hit.site_design && !hit.site_design.error) return { ...hit, cached: true };
  const t0 = Date.now();
  const sd = await siteDesignProbe(env, url);
  const rec = { site_design: sd, probed_at: new Date().toISOString() };
  try { if (sd && sd.home_full) { const hs = await kvImage(env, sd.home_full, origin); if (hs) rec.home_palette = { ...(await imagePalette(env, hs)), source: 'full-page homepage screenshot' }; } } catch (e) { }
  await env.KV.put(SITE_FACTS_KEY(id), JSON.stringify(rec), { expirationTtl: 60 * 60 * 24 * 60 }).catch(() => { });
  return { ...rec, ms: Date.now() - t0 };
}

const at = () => new Date().toISOString();
const dec = (rule, label, scope, status, detail, extra = {}) => ({ rule, label, scope, status, detail, iteration: 0, at: at(), ...extra });

async function probeImages(env, urls) {
  if (!urls.length || !env.BROWSER) return {};
  try {
    return await withBrowser(env, async (browser) => {
      const page = await browser.newPage();
      try {
        await page.setContent('<html><body></body></html>');
        const res = await page.evaluate(`(${PROBE_JS})(${JSON.stringify(urls.slice(0, 60))})`);
        return Object.fromEntries((res || []).filter(r => r && !r.error).map(r => [normImg(r.u), r]));
      } finally { try { await page.close(); } catch (e) { } }
    });
  } catch (e) { return {}; }
}

export async function runV6Task(env, id, task, job, origin, H) {
  const { getProspect, updateProspect, chat, useAi, writeJob, mergeQa, otherBrandNames, newUsage } = H;
  let p = await getProspect(env, id);
  const opts = p.gen_opts || {};
  const usage = newUsage();

  if (task.key === 'brand_read') {
    const t = p.theme || {};
    const abs = (u) => !u ? '' : (u.startsWith('/') ? origin + u : u);
    // logo colours (SVG logos stored in KV) feed the palette when the CSS had none
    if (t.logo && !t.logo_colors) { try { const r = await fetch(abs(t.logo)); const ct = r.headers.get('content-type') || ''; if (/svg/.test(ct)) t.logo_colors = svgColors(await r.text()); } catch (e) { } }
    const urls = [];
    for (const pr of (t.products || []).filter(x => !x.hidden)) for (const u of [pr.image, ...(pr.images || [])].filter(Boolean).slice(0, 6)) urls.push(abs(u));
    for (const u of Object.values(t.heroes || {})) if (u) urls.push(abs(u));
    // image ranking (vision, cached) starts now and runs while the browser probes the same images (t362u)
    const rankP = opts.withhold_images ? null : labelRanks(env, { ...p, theme: t }, { origin });
    if (rankP) rankP.catch(() => { });
    // v262 (the owner): the screenshot palette + site design are computed in REAL runs (they were preview-only). Probed once here, beside the
    // image ranking, and kept in the read-only per-gift KV key the library route merges into the theme (Regenerate clears it).
    const siteP = siteFactsForRun(env, id, p.website_url || t.url, origin).catch((e) => ({ error: String(e && e.message || e).slice(0, 120) }));
    const probesAbs = opts.withhold_images ? {} : await probeImages(env, [...new Set(urls)]);
    // probes are keyed by absolute URL; re-key by the theme's own URL form
    const probes = {};
    for (const u of urls) { const v = probesAbs[normImg(u)]; if (v) probes[normImg(u.replace(origin, ''))] = v; probes[normImg(u)] = v || probes[normImg(u)]; }
    const intel = baseIntel({ ...p, theme: t }, { probes, withhold: !!opts.withhold_images });
    // the ICP read (DeepSeek) runs beside the image ranking (t362u)
    const icpP = chat(env, icpPrompt(intel, p.brief || ''), usage);
    icpP.catch(() => { });
    intel.knowledge_version = KNOWLEDGE_VERSION;
    const inv = intel._inv;
    // vision image ranking (one batched Flash-Lite call, cached per brand). Failure keeps the scrape-order inventory and logs a fallback row.
    if (!opts.withhold_images) try {
      const rk = await rankP;
      mergeQa(job, [], [], [rankDecision(rk.info)]);
      job.imgrank = summaryOfRank(rk.info);
      if (rk.ranks) applyRanksToInventory(inv, rk.ranks);
      if (rk.ranks) { const ap = assetProfile(t, rk.ranks); job.assets = ap; mergeQa(job, [], [], [profileDecision(ap, 'brand')]); }
    } catch (e) { mergeQa(job, [], [], [rankDecision({ ok: false, reason: String(e && e.message || e).slice(0, 80) })]); }
    if (!job.assets) { const ap = assetProfile(t, null); job.assets = ap; mergeQa(job, [], [], [profileDecision(ap, 'brand')]); }
    const out = await icpP;
    const sf = await siteP;
    job.site_design = sf && !sf.error ? { cached: !!sf.cached, palette: !!sf.home_palette, buttons: ((sf.site_design || {}).buttons || []).length, bars: ((sf.site_design || {}).bars || []).length, ms: sf.ms || 0 } : { error: (sf && sf.error) || 'none' };
    if (out && typeof out === 'object') Object.assign(intel, { icp: out.icp, voice: out.voice, story_beats: out.story_beats, proof: out.proof, differentiators: out.differentiators, hero_product: out.hero_product, quiz: out.quiz });
    else mergeQa(job, [], [], [dec('BI-model', 'Brand read', 'brand', 'fallback', 'model returned nothing: using scraped facts only', { fallback: 'facts-only' })]);
    mergeQa(job, [], [], [
      dec('IT-tier', 'Image tier', 'brand', inv.tier === 'rich' ? 'pass' : 'fallback', `${inv.tier}: ${inv.reason}; blendable packshots ${inv.counts.blendable ?? 0}, excluded ${inv.counts.excluded}; heroes supported: ${intel.heroes_supported.join(', ')}`, { fallback: inv.tier === 'rich' ? null : inv.tier + '-path' }),
      dec('R7-palette', 'Brand palette', 'brand', 'pass', Object.entries(intel.palette).map(([k, v]) => k + ' ' + v).join(', ') + (t.logo_colors ? ` (logo colours ${t.logo_colors.join(', ')})` : '')),
    ]);
    if (inv.tier === 'worst') { t.popup_plan = { ...(t.popup_plan || {}), corners: 'hide' }; mergeQa(job, [], [], [dec('R5-popup', 'Pop-up corners', 'P1-4', 'fallback', 'no usable product images: corners hidden, type-led pop-up', { fallback: 'hide' })]); }
    // t468u: the intel step may run beside this one: read-merge-write under the per-prospect lock so neither write drops the other's
    await withProspectLock(id, async () => {
      p = await getProspect(env, id);
      await updateProspect(env, id, { brand_intel: { ...(p.brand_intel || {}), v6: intel }, theme: { ...p.theme, logo_colors: t.logo_colors || p.theme.logo_colors, popup_plan: t.popup_plan || p.theme.popup_plan } });
    });
    await writeJob(env, id, job);
    return { cost: await useAi(env, id, usage, 'generate'), note: `Image tier: ${inv.tier} (${inv.reason}). ICP: ${String(intel.icp?.who || '').slice(0, 120)}` };
  }

  return null;
}

// popup copy: add the knowledge pack's pop-up role + the brand read's ICP quiz to the legacy prompt
export function popupHint(p) {
  const v = p.brand_intel?.v6; if (!v) return '';
  return `\n\nPOP-UP KNOWLEDGE (approved patterns):\n${PACK.popup}\n\nWrite only the Step 1 quiz: one question and 3 answers. Pop-up steps 2-4 (email capture, SMS ask, reply-Y confirmation) are fixed template copy: do not write them.\n\nICP MOMENTS: ${JSON.stringify(v.icp?.moments || [])}\nSUGGESTED QUIZ (from the brand read; improve if needed, keep <= 32 chars): ${JSON.stringify(v.quiz || {})}`;
}
