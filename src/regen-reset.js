// t57 v258 (the owner t594u): a gift-level Regenerate is a true top-down rebuild. Everything stored for the gift that a later run could reuse
// (the website scrape + brand knowledge, photo / product audits, scene + pop-up corner caches, logo checks, the spend record, the section
// and variety ledgers, art plan, image kit, D1 modules and the AI-spend counters) is cleared here, in one place, before the job starts.
// What stays: the gift's id, slug and links, everything the owner typed (website, photo, offer, brief, note, month, discount), designs the
// owner uploaded, open / visit events, old cost_events rows (history), the published page snapshot, and every 'backup:*' key.
import { ART_KEY } from './design/library/art-director.js';
import { KIT_KEY } from './design/library/image-kit.js';
import { SCENE_KEY, CORNER_KEY } from './design/library/scene-kit.js';
import { SPEND_KEY, IMAGE_PLAN_KEY } from './design/library/orchestrate.js';
import { outpaintKey } from './design/library/ai-cap.js';
import { LOGO_CLEAN_VERSION } from './logo-clean.js';
import { ensureModulesTable } from './variation.js';
import { ensureSeriesTable } from './design/library/series-store.js';
import { ensureBudgetTable } from './design/library/gift-budget.js';
import { now } from './util.js';
import { d1Store } from './assets/label-store.js';

// Regenerate clears all caches (the owner's rule), including this gift's vision labels: the next run labels its images again.
// Labels are reused only within one run (later steps of the same job read what the first step stored).
export async function clearAssetLabels(env, p) {
  if (!env || !env.DB || !p || !p.id) return 0;
  try { return await d1Store(env).clearProspect(p.id); } catch (e) { return 0; }
}

const brandKey = (p) => String(p.id || p.slug || (p.theme && p.theme.url) || 'brand').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60);
const logoIds = (theme) => { const out = new Set(); if (!theme || typeof theme !== 'object') return []; for (const [k, v] of Object.entries(theme)) { if (!/^logo/i.test(k) || typeof v !== 'string') continue; for (const m of v.matchAll(/img_[a-z0-9]+/g)) out.add(m[0]); } return [...out]; };

// every exact KV key and key prefix that belongs to one gift (never a 'backup:*' key)
export function giftKvKeys(p) {
  const id = p && p.id; if (!id) return { keys: [], prefixes: [] };
  const keys = [ART_KEY(id), KIT_KEY(id), SCENE_KEY(id), CORNER_KEY(id), SPEND_KEY(id), IMAGE_PLAN_KEY(id), outpaintKey(id),
    'design-lib:variety-picks:' + id, 'design-lib:rev-used:' + id, 'design-lib:accent-read:' + id, 'design-lib:motif:' + id,
    'design-lib:site-design:' + id, 'design-lib:logo-flag:' + id, 'design-lib:packshot:' + brandKey(p)];
  for (const lid of logoIds(p.theme)) keys.push('design-lib:logo-check:' + lid, 'design-lib:logo-clean:v' + LOGO_CLEAN_VERSION + ':' + lid);
  // legacy label caches (deleted photo audit / image ranker) are still cleared so old keys never linger
  const prefixes = ['design-lib:photo-audit:' + id + ':', 'imgrank:v3:' + id + ':', 'imgrank-x:v3:' + id + ':'];
  return { keys: [...new Set(keys)].filter((k) => !/^backup:/.test(k)), prefixes };
}

async function listAll(KV, prefix) {
  const out = []; let cursor;
  for (let i = 0; i < 20; i++) { const r = await KV.list({ prefix, cursor }); for (const k of r.keys || []) out.push(k.name); if (r.list_complete || !r.cursor) break; cursor = r.cursor; }
  return out;
}

// KV part: deletes every per-gift cache; returns what it removed and anything that failed (a failure is retried once)
export async function clearGiftKv(env, p) {
  const { keys, prefixes } = giftKvKeys(p);
  const all = [...keys];
  for (const pre of prefixes) { try { all.push(...await listAll(env.KV, pre)); } catch (e) { all.push(...[]); } }
  let failed = [];
  const del = async (list) => { const bad = []; for (let i = 0; i < list.length; i += 8) await Promise.all(list.slice(i, i + 8).map(async (k) => { try { await env.KV.delete(k); } catch (e) { bad.push(k); } })); return bad; };
  failed = await del(all);
  if (failed.length) failed = await del(failed);
  return { removed: all.length - failed.length, keys: all.length, failed };
}

// the generated parts of the prospect row, reset to what a never-generated gift holds. Owner inputs and uploads are untouched.
export function resetColumns(p) {
  // v262: design uploads are retired, so nothing uploaded is carried over (owner inputs, photo and logo stay on their own columns)
  return { theme: null, samples: '{}', campaigns: '[]', copy: null, brand_intel: null, slot_prompts: null, generated_at: null, ai_cost_usd: 0, ai_calls_count: 0 };
}

// snapshot of what is about to be cleared (KV, 14 days): a failed rescrape never loses the previous brand record for good
async function snapshot(env, p, jobId) {
  try {
    const snap = { at: now(), id: p.id, theme: p.theme || null, samples: p.samples || null, campaigns: p.campaigns || [], copy: p.copy || null, brand_intel: p.brand_intel || null, ai_cost_usd: p.ai_cost_usd || 0, ai_calls_count: p.ai_calls_count || 0 };
    await env.KV.put('backup:regen:' + p.id + ':' + jobId, JSON.stringify(snap), { expirationTtl: 86400 * 14 });
    return true;
  } catch (e) { return false; }
}

// statements that reset the gift's D1 state (run inside one batch with the new job row, so it is all-or-nothing)
export function d1ResetStatements(env, p, extra = {}) {
  const c = resetColumns(p);
  return [
    env.DB.prepare('DELETE FROM email_modules WHERE prospect_id=?').bind(p.id),
    // v259: the gift's D1 series records (layout picks, image ledger, used quotes) and budget holds
    env.DB.prepare('DELETE FROM gift_series WHERE prospect_id=?').bind(p.id),
    env.DB.prepare('DELETE FROM gift_budget WHERE prospect_id=?').bind(p.id),
    env.DB.prepare('UPDATE prospects SET theme=?, samples=?, campaigns=?, copy=?, brand_intel=?, slot_prompts=?, generated_at=?, ai_cost_usd=?, ai_calls_count=?, updated_at=? WHERE id=?')
      .bind(c.theme, c.samples, c.campaigns, c.copy, c.brand_intel, c.slot_prompts, c.generated_at, c.ai_cost_usd, c.ai_calls_count, now(), p.id),
  ];
}
// tables created lazily: make sure they exist before the batch deletes from them
async function ensureTables(env) { try { await ensureModulesTable(env); } catch (e) { } try { await ensureSeriesTable(env); } catch (e) { } try { await ensureBudgetTable(env); } catch (e) { } }

// Start of a fresh (top-down) Generate: snapshot, clear KV, then ONE D1 batch = reset the gift + write the new job. Throws (and changes
// nothing in D1) when the KV clear could not finish, so a half-cleared gift never starts a run.
export async function freshStart(env, p, job, { keepLease = false } = {}) {
  const snap = await snapshot(env, p, job.id);
  const kv = await clearGiftKv(env, p);
  if (kv.failed.length) throw new Error('Could not clear ' + kv.failed.length + ' saved item(s) for this gift; nothing was started. Try again.');
  await ensureTables(env);
  const prev = Number(p.ai_cost_usd) || 0;
  job.prev_ai_cost_usd = +prev.toFixed(4); job.fresh = true; job.fresh_at = now(); job.spend_since = job.started_at;
  const stmts = d1ResetStatements(env, p);
  stmts.push(env.DB.prepare('UPDATE prospects SET gen_job=?, ' + (keepLease ? '' : 'gen_lease=NULL, ') + 'generate_status=?, updated_at=? WHERE id=?').bind(JSON.stringify(job), 'running', now(), p.id));
  await env.DB.batch(stmts);
  await clearAssetLabels(env, p);
  return { kv, snapshot: snap, prev_ai_cost_usd: job.prev_ai_cost_usd };
}

// first step of a fresh job (under its lease): a step of the OLD job that was still in flight may have written caches / rows after the
// reset; clear them again and restart the spend window so the dashboard counts only this run
export async function sweepAfterOldRun(env, p, job) {
  const kv = await clearGiftKv(env, p);
  await clearAssetLabels(env, p);
  await ensureTables(env);
  await env.DB.batch(d1ResetStatements(env, p));
  job.spend_since = now(); job.swept_at = job.spend_since;
  return kv;
}
