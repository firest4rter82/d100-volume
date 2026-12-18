// Pure Generate-job state: the step list and the per-stage summary the dashboard shows. No I/O.
import { now } from './util.js';
import { SENDS_PER_MONTH } from './calendar.js';
import { PACKAGES, normalizePackageType } from './package-type.js';

export const STAGES = [
  { key: 'scrape', label: 'Reading their site', detail: 'Logo, colours, fonts, products, reviews and story' },
  { key: 'note', label: 'Brand & offer research', detail: 'Who they sell to, how they sound, and the note and offer' },
  { key: 'popup', label: 'Designing 4-step pop-up', detail: 'Copy first, then each step designed', total: 4 },
  { key: 'welcome', label: 'Building 8 welcome emails', detail: 'Copy first, then each email designed', total: 8 },
  { key: 'calendar', label: 'Planning campaign ideas', detail: `${SENDS_PER_MONTH} sends planned around the brand, its customers and the dates that matter`, total: SENDS_PER_MONTH },
  { key: 'campaigns', label: 'Building 15 campaigns', detail: 'Each send written and designed around its own theme', total: SENDS_PER_MONTH },
];
const R = (key, stage, label, extra = {}) => ({ key, stage, label, ...extra });
export function taskList(campaignCount = SENDS_PER_MONTH, packageType = 'full') {
  const pk = PACKAGES[normalizePackageType(packageType)];
  const n = Math.max(1, campaignCount);
  const camps = [];
  for (let i = 0; i < n; i += 5) camps.push(R('camp_copy_' + (i / 5 + 1), 'campaigns', `Write campaigns ${i + 1}-${Math.min(n, i + 5)}`, { from: i, to: Math.min(n, i + 5) }));
  for (let i = 0; i < n; i += 4) camps.push(R('camp_render_' + (i / 4 + 1), 'campaigns', `Design campaigns ${i + 1}-${Math.min(n, i + 4)}`, { slots: Array.from({ length: Math.min(n, i + 4) - i }, (_, k) => 'campaign-' + (i + k + 1)) }));
  const all = [
    R('scrape', 'scrape', 'Read their website'),
    R('intel', 'note', 'Brand brief + ICP'),
    R('brand_read', 'note', 'Deep brief: ICP, voice, story, image tier'),
    R('popup_copy', 'popup', 'Write pop-up copy'),
    R('popup_render', 'popup', 'Design pop-up steps 1-4', { slots: ['popup-1', 'popup-2', 'popup-3', 'popup-4'] }),
    R('plan_welcome', 'welcome', 'Art director: plan the welcome flow'),
    R('welcome_copy', 'welcome', 'Write welcome emails'),
    R('welcome_render_1', 'welcome', 'Design welcome emails 1-4', { slots: ['welcome-1', 'welcome-2', 'welcome-3', 'welcome-4'] }),
    R('welcome_render_2', 'welcome', 'Design welcome emails 5-8', { slots: ['welcome-5', 'welcome-6', 'welcome-7', 'welcome-8'] }),
    R('calendar', 'calendar', 'Plan the campaign calendar'),
    R('plan_campaigns', 'campaigns', 'Art director: plan the campaigns'),
    ...camps,
  ];
  // t444u: a gift only builds what its package includes. Omitted tasks never exist on the job, so the job reaches "ready" the moment
  // the included deliverables finish (runNext closes a job when nothing is pending or running).
  const keep = (t) => (t.stage === 'popup' ? pk.popup : t.stage === 'welcome' ? pk.welcome : t.stage === 'calendar' || t.stage === 'campaigns' ? pk.campaigns : true);
  // t57 fd1: the free-design page builds Welcome Email 1 only (one design step, no 5-8 batch)
  if (pk.welcome_slots) return all.filter(keep).filter((t) => !/^welcome_render_[2-9]$/.test(t.key)).map((t) => (t.key === 'welcome_render_1' ? { ...t, label: 'Design welcome email 1', slots: pk.welcome_slots.slice() } : t)).map(t => ({ ...t, status: 'pending' }));
  return all.filter(keep).map(t => ({ ...t, status: 'pending' }));
}
// stages shown for a package (the dashboard progress list never shows a deliverable the gift does not include)
export const stagesFor = (packageType = 'full') => { const pk = PACKAGES[normalizePackageType(packageType)]; return STAGES.filter((st) => (st.key === 'popup' ? pk.popup : st.key === 'welcome' ? pk.welcome : st.key === 'calendar' || st.key === 'campaigns' ? pk.campaigns : true)); };

export function newJob(opts = {}) {
  return { id: Math.random().toString(36).slice(2, 10), status: 'running', started_at: now(), finished_at: null, error: null, cost: 0, rescrape: !!opts.rescrape, package_type: normalizePackageType(opts.package_type), tasks: taskList(15, opts.package_type) };
}

// t449u: the one calm line the dashboard shows while a gift is generating, built from what is really running right now.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthName = (ym) => { const m = /^(\d{4})-(\d{2})/.exec(String(ym || '')); return m ? MONTHS[+m[2] - 1] || '' : String(ym || '').replace(/\s*\d{4}$/, '').trim(); };
export function nowLine(job, p, count = {}) {
  const pk = PACKAGES[normalizePackageType(job.package_type)];
  const running = (job.tasks || []).filter((t) => t.status === 'running');
  const items = [];
  const add = (s) => { if (s && !items.includes(s)) items.push(s); };
  const designTotal = (pk.popup ? 4 : 0) + (pk.welcome ? (pk.welcome_slots ? pk.welcome_slots.length : 8) : 0);
  const designDone = (pk.popup ? count.popup || 0 : 0) + (pk.welcome ? count.welcome || 0 : 0);
  const month = monthName(p && p.calendar_month);
  for (const t of running) {
    const k = t.key;
    if (k === 'scrape') add('Reading their site');
    else if (k === 'intel' || k === 'brand_read') add('Researching their brand and offer');
    else if (k === 'popup_copy') add('Writing the pop-up copy');
    else if (k === 'plan_welcome') add('Planning the welcome flow design');
    else if (k === 'welcome_copy') add('Writing the welcome emails');
    else if (k === 'popup_render' || /^welcome_render_/.test(k)) add(pk.popup && pk.welcome ? `Designing pop-ups & welcome emails (${designDone}/${designTotal} done)` : pk.popup ? `Designing the pop-up (${designDone}/${designTotal} done)` : `Designing welcome emails (${designDone}/${designTotal} done)`);
    else if (k === 'calendar') add(`Planning ${SENDS_PER_MONTH} campaign ideas${month ? ' for ' + month : ''}`);
    else if (k === 'plan_campaigns') add('Planning the campaign designs');
    else if (/^camp_copy_/.test(k)) add(`Writing campaign copy (${count.campaigns || 0}/${SENDS_PER_MONTH} done)`);
    else if (/^camp_render_/.test(k)) add(`Building campaigns (${count.campaigns || 0}/${SENDS_PER_MONTH} done)`);
  }
  const retrying = (job.tasks || []).filter((t) => (t.auto_retries || 0) > 0 && (t.status === 'pending' || t.status === 'running'));
  const text = items.join(' · ') || (retrying.length ? 'Retrying a step' : (job.tasks || []).some((t) => t.status === 'pending') ? 'Starting the next step' : '');
  return { text, items, retrying: retrying.map((t) => t.label) };
}
// One short QA verdict for the gift (the full lists stay in the collapsed details)
export function qaStatus(job, extra = {}) {
  const q = job.qa, su = extra.self_qa, un = extra.uniqueness;
  const checked = !!(q || su || un || (job.critiques && Object.keys(job.critiques).length));
  if (!checked) return null;
  const notes = (q && ((q.failed || []).length || (q.passed === false ? 1 : 0)) || 0) + ((su && su.needs_look && su.needs_look.length) || 0) + (un && un.pass === false ? 1 : 0);
  // t57 v225 (the owner t452u): no noisy note counts in the generate UX; minor / auto-handled notes stay in the closed details
  return { notes, level: 'passed', label: 'QA complete' };
}

// Per-stage summary for the dashboard: status + counts of what actually rendered
export function jobSummary(job, p) {
  if (!job) return null;
  const s = p?.samples || {}, d = p?.designs || {};
  const count = { popup: [0, 1, 2, 3].filter(i => (d.popup || [])[i] || (s.popup || [])[i]).length, welcome: [0, 1, 2, 3, 4, 5, 6, 7].filter(i => (d.welcome || [])[i] || (s.welcome || [])[i]).length, campaigns: (p?.campaigns || []).filter(c => c.image || c.sample).length, calendar: (p?.campaigns || []).length };
  const stages = stagesFor(job.package_type).map(st => {
    const ts = job.tasks.filter(t => t.stage === st.key);
    let status = ts.some(t => t.status === 'error') ? 'error' : ts.every(t => t.status === 'done' || t.status === 'skipped') ? 'done' : ts.some(t => t.status === 'running') ? 'running' : ts.some(t => t.status === 'done') ? 'running' : 'pending';
    // The library flow step designs pop-ups AND welcome emails together, so welcome is in progress while popup_render is running.
    const flowRunning = job.tasks.some(t => t.key === 'popup_render' && t.status === 'running');
    if (st.key === 'welcome' && status === 'pending' && flowRunning) status = 'running';
    const err = ts.find(t => t.status === 'error');
    const retrying = ts.some(t => (t.auto_retries || 0) > 0 && (t.status === 'pending' || t.status === 'running'));
    if (retrying && status === 'pending') status = 'running';
    const grp = ts.filter(t => t.group && t.ms), solo = ts.filter(t => !(t.group && t.ms));
    const ms = solo.reduce((a, t) => a + (t.ms || 0), 0) + (grp.length ? Math.max(...grp.map(t => t.ms)) : 0);
    const total = st.key === 'calendar' || st.key === 'campaigns' ? (p?.campaigns || []).length || st.total : st.total ?? null;
    const rendered = count[st.key] ?? null;
    const building = status === 'running' && total ? Math.max(0, total - (rendered || 0)) : 0;
    return { key: st.key, label: st.label, detail: st.detail, status, retrying, blocked: !!(err && err.blocked_by), ms: status === 'done' && ms ? ms : null, error: err ? err.error : null, done: ts.filter(t => t.status === 'done' || t.status === 'skipped').length, steps: ts.length, rendered, total, building, note: ts.map(t => t.note).filter(Boolean).join(' ') || null };
  });
  const current = job.tasks.find(t => t.status === 'running') || job.tasks.find(t => t.status === 'pending');
  const qa = job.qa ? { passed: job.qa.passed, failed: job.qa.failed || [], fallbacks: job.qa.fallbacks || [], decisions: (job.qa.decisions || []).slice(-300), checked_at: job.qa.checked_at || null } : null;
  const crit = job.critiques ? Object.fromEntries(Object.entries(job.critiques).map(([k, v]) => [k, { score: v.score ?? null, issues: (v.issues || []).slice(0, 2) }])) : null;
  const cov = job.coverage && (job.coverage.all || job.coverage.welcome) || null;
  const extra = { critiques: crit, vqa: job.vqa || null, imgrank: job.imgrank || null, assets: job.assets || null, timing: job.timing || null, coverage: cov ? { catalogue: cov.catalogue, featured_products: cov.featured_products, assets: cov.assets, top3_share: cov.top3_share, categories_covered: cov.categories_covered, categories_major: cov.categories_major, by_category: cov.by_category } : null, cost_split: job.cost_split || null, critic: job.critic ? { usd: job.critic.usd, calls: job.critic.calls, model: job.critic.model } : null };
  // Measured model cost per stage (scrape / note+brief / pop-up / welcome / calendar / campaigns), from the per-task costs.
  const stage_costs = {};
  for (const st of STAGES) stage_costs[st.key] = 0;
  for (const t of job.tasks) if (stage_costs[t.stage] !== undefined) stage_costs[t.stage] += (job.cost_by_task || {})[t.key] || 0;
  // Design library: its model cost per stage is recorded on the job (job.library.stage_costs) and added on top of the
  // per-task costs of the other stages (scrape, note/brief, pop-up copy, calendar).
  const lsc = (job.library && job.library.stage_costs) || null;
  if (lsc) for (const k of ['popup', 'welcome', 'campaigns']) stage_costs[k] += lsc[k] || 0;
  for (const k of Object.keys(stage_costs)) stage_costs[k] = +stage_costs[k].toFixed(5);
  stage_costs.total = +Object.values(stage_costs).reduce((a, b) => a + b, 0).toFixed(5);
  extra.stage_costs = stage_costs;
  if (job.design_engine) extra.design_engine = job.design_engine;
  if (job.library) extra.library = job.library;
  // Wall-clock per stage = sum of its task durations (task.ms), plus the design library's own phase timings per run.
  const stage_timing_ms = {};
  for (const t of job.tasks || []) if (t.ms) stage_timing_ms[t.stage] = (stage_timing_ms[t.stage] || 0) + t.ms;
  stage_timing_ms.total = Object.values(stage_timing_ms).reduce((a, b) => a + b, 0);
  extra.stage_timing_ms = stage_timing_ms;
  // t445u: wall-clock per task (duration_ms is also on each task of the job record) so the next live run shows exactly where the minutes went
  extra.task_duration_ms = Object.fromEntries((job.tasks || []).filter((t) => t.duration_ms || t.ms).map((t) => [t.key, t.duration_ms || t.ms]));
  if (job.started_at) extra.wall_ms = Math.max(0, Date.parse(job.finished_at || new Date().toISOString()) - Date.parse(job.started_at)) || null;
  if (job.parallel_campaigns) extra.parallel_campaigns = job.parallel_campaigns;
  const libRuns = (job.library && job.library.runs) || {};
  const libTiming = {};
  for (const [part, r] of Object.entries(libRuns)) if (r && r.timing_ms) libTiming[part] = r.timing_ms;
  if (Object.keys(libTiming).length) extra.library_timing_ms = libTiming;
  // t445u: art director and image kit wall-clock (summed over the library runs), split out so a live run shows each one
  extra.art_director_ms = Object.values(libTiming).reduce((a, tm) => a + ((tm && tm.art_director_ms) || 0), 0);
  extra.image_kit_ms = Object.values(libTiming).reduce((a, tm) => a + ((tm && tm.image_kit_ms) || 0), 0);
  extra.chain_wait_ms = Object.values(libTiming).reduce((a, tm) => a + ((tm && tm.chain_wait_ms) || 0), 0);
  // Worker self-QA summary: only unresolved gates are listed (the owner t335u: the Worker QAs itself, no dashboard QA sheet)
  const unresolved = [];
  let checked = 0, passed = 0, retries = 0;
  for (const r of Object.values(libRuns)) {
    for (const [slot, q] of Object.entries((r && r.self_qa) || {})) {
      checked++;
      if (q.pass) passed++; else for (const u of q.unresolved || []) unresolved.push({ slot, gate: u.gate, reasons: (u.reasons || []).slice(0, 3), ...(u.capped ? { capped: true } : {}) });
      retries += q.retries || 0;
    }
  }
  if (checked) extra.self_qa = { checked, passed, retries, unresolved, needs_look: [...new Set(unresolved.map((u) => u.slot))] };
  // t56: series uniqueness (15 campaigns + welcome) from the last library run that measured it
  for (const r of Object.values(libRuns)) if (r && r.uniqueness) extra.uniqueness = r.uniqueness;
  // t57 v252: image-plan card (scenes made, pass / fail with reason, which emails use what, AI spend) + Haiku visual-QA flags, merged over the runs
  { let ip = null; const heroes = {}; const sections = {}; const vq = {}; let spend = 0; let corners = null; let gift = 0; let skipped = 0;
    for (const r of Object.values(libRuns)) {
      if (!r) continue;
      spend += r.cached ? 0 : (r.run_ai_cost != null ? r.run_ai_cost : ((r.image_plan && r.image_plan.ai_cost) || 0));
      if (r.corners && !r.corners.error) corners = r.corners;
      if (r.budget) { gift = Math.max(gift, r.budget.gift_usd || 0); skipped += r.budget.skipped_optional || 0; }
      if (r.image_plan) { ip = ip || r.image_plan; if (r.image_plan.scenes && r.image_plan.scenes.length) ip = { ...ip, scenes: r.image_plan.scenes, b: r.image_plan.b, ai_count: r.image_plan.ai_count, plan: r.image_plan.plan, photos: r.image_plan.photos, studios: r.image_plan.studios, first_pass: r.image_plan.first_pass || (ip && ip.first_pass), setting_log: r.image_plan.setting_log || (ip && ip.setting_log) }; Object.assign(heroes, r.image_plan.heroes || {}); Object.assign(sections, r.image_plan.sections || {}); }
      Object.assign(vq, r.visual_qa || {});
    }
    if (ip || corners) extra.image_plan = { scenes: (ip && ip.scenes) || [], b: ip ? ip.b : null, ai_count: ip ? ip.ai_count : null, plan: (ip && ip.plan) || null, photos: (ip && ip.photos) || [], studios: (ip && ip.studios) || [], corners, heroes, sections, first_pass: (ip && ip.first_pass) || null, setting_log: (ip && ip.setting_log) || null, audit: (ip && ip.audit) || null, ai_spend: +Math.max(spend, gift, Number(job.cost) || 0).toFixed(4), cap: 0.15, skipped_optional: skipped, visual_qa: vq }; }
  const nl = nowLine(job, p, count);
  const failed_steps = (job.tasks || []).filter((t) => t.status === 'error').map((t) => ({ key: t.key, label: t.label, stage: t.stage, error: t.error || null, blocked: !!t.blocked_by }));
  extra.now = nl.text; extra.now_items = nl.items; extra.retrying = nl.retrying; extra.failed_steps = failed_steps;
  extra.qa_status = qaStatus(job, extra);
  return { qa, ...extra, id: job.id, status: job.status, started_at: job.started_at, finished_at: job.finished_at, error: job.error, cost: Math.round((job.cost || 0) * 10000) / 10000, current: current ? current.label : null, done: job.tasks.filter(t => t.status === 'done' || t.status === 'skipped').length, total: job.tasks.length, stages, package_type: normalizePackageType(job.package_type), library: !!job.library };
}

