// D1 access for prospects and events.
import { now, uid, slugify } from './util.js';
const JSON_COLS = ['gen_opts', 'bullets', 'designs', 'samples', 'campaigns', 'theme', 'copy', 'slot_prompts', 'brand_intel'];
export const EDITABLE = ['gen_opts', 'slug', 'first_name', 'last_name', 'email', 'linkedin_url', 'brand_name', 'website_url', 'brief', 'personal_notes', 'headline', 'headline_accent', 'headline_sub', 'service_offer', 'bullets', 'offer', 'offer_accent', 'discount_percent', 'discount_code', 'discount_type', 'discount_value', 'discount_gift_label', 'discount_source', 'aov_estimate', 'calendar_month', 'loom_url', 'prospect_photo', 'prospect_email', 'close_lead_id', 'designs', 'samples', 'campaigns', 'theme', 'copy', 'slot_prompts', 'brand_intel', 'generate_status', 'generated_at', 'note', 'status', 'is_test', 'sent_at', 'sent_via', 'followup_count', 'last_followup_at', 'first_opened_at', 'last_opened_at', 'open_count', 'last_slack_at', 'ai_cost_usd', 'ai_calls_count'];
export const RESERVED = new Set(['app', 'www', 'api', 'mail', 'admin', 'dashboard', 'static', 'cdn', 'email', 'smtp', 'ftp', 'test']);
export function decode(row) {
  if (!row) return null;
  const p = { ...row };
  for (const k of JSON_COLS) { try { p[k] = row[k] ? JSON.parse(row[k]) : (k === 'bullets' || k === 'campaigns' ? [] : (k === 'theme' ? null : {})); } catch (e) { p[k] = null; } }
  p.is_test = !!row.is_test;
  return p;
}
export async function getProspect(env, id) { return decode(await env.DB.prepare('SELECT * FROM prospects WHERE id=?').bind(id).first()); }
export async function getBySlug(env, slug) { return decode(await env.DB.prepare('SELECT * FROM prospects WHERE slug=?').bind(slug).first()); }
export async function uniqueSlug(env, base, selfId) {
  base = slugify(base) || 'gift'; if (RESERVED.has(base)) base += 'gift';
  for (let i = 0; i < 50; i++) {
    const s = i ? base + (i + 1) : base;
    const hit = await env.DB.prepare('SELECT id FROM prospects WHERE slug=?').bind(s).first();
    if (!hit || hit.id === selfId) return s;
  }
  return base + uid(4);
}
export async function createProspect(env, data) {
  const id = uid(12), t = now();
  const slug = await uniqueSlug(env, data.slug || data.brand_name);
  await env.DB.prepare('INSERT INTO prospects (id, slug, status, created_at, updated_at) VALUES (?,?,?,?,?)').bind(id, slug, 'draft', t, t).run();
  await updateProspect(env, id, data);
  return getProspect(env, id);
}
export async function updateProspect(env, id, data) {
  const sets = [], vals = [];
  for (const k of EDITABLE) {
    if (!(k in data) || (k === 'slug' && !data.slug)) continue;
    let v = data[k];
    if (k === 'slug') v = await uniqueSlug(env, v, id);
    if (JSON_COLS.includes(k)) v = v == null ? null : JSON.stringify(v);
    if (k === 'is_test') v = v ? 1 : 0;
    if (k === 'discount_percent' || k === 'discount_value' || k === 'aov_estimate' || k === 'ai_cost_usd' || k === 'followup_count' || k === 'open_count' || k === 'ai_calls_count') v = v === '' || v == null ? null : Number(v);
    sets.push(k + '=?'); vals.push(v ?? null);
  }
  if (!sets.length) return;
  sets.push('updated_at=?'); vals.push(now());
  await env.DB.prepare(`UPDATE prospects SET ${sets.join(', ')} WHERE id=?`).bind(...vals, id).run();
}
export async function listProspects(env) {
  const { results } = await env.DB.prepare(`SELECT p.id, p.slug, p.first_name, p.last_name, p.email, p.prospect_email, p.close_lead_id, p.brand_name, p.website_url, p.status, p.is_test, p.sent_at, p.sent_via, p.published_at, p.created_at, p.updated_at, p.loom_url, p.service_offer, p.followup_count, p.last_followup_at, p.first_opened_at, p.last_opened_at, p.open_count, p.ai_cost_usd, p.ai_calls_count,
    CASE WHEN json_valid(p.gen_opts) THEN json_extract(p.gen_opts,'$.package_type') END AS package_type,
    json_extract(p.theme,'$.favicon') AS favicon, json_extract(p.theme,'$.colors.primary') AS primary_color,
    (SELECT COUNT(*) FROM events e WHERE e.prospect_id=p.id AND e.type='open') AS opens,
    (SELECT MIN(ts) FROM events e WHERE e.prospect_id=p.id AND e.type='open') AS first_open,
    (SELECT MAX(ts) FROM events e WHERE e.prospect_id=p.id) AS last_seen,
    (SELECT MAX(CAST(substr(type,8) AS INTEGER)) FROM events e WHERE e.prospect_id=p.id AND e.type LIKE 'scroll_%') AS max_scroll,
    (SELECT COUNT(*) FROM events e WHERE e.prospect_id=p.id AND e.type NOT LIKE 'scroll_%' AND e.type<>'open') AS clicks
    FROM prospects p ORDER BY COALESCE(p.sent_at, p.updated_at) DESC`).all();
  return results;
}
export async function eventsFor(env, id, limit = 60) {
  const { results } = await env.DB.prepare('SELECT type, ts, data, country, city, visitor FROM events WHERE prospect_id=? ORDER BY ts DESC LIMIT ?').bind(id, limit).all();
  return results;
}


export function pipelineStatus(p) {
  const s = p?.status || 'draft';
  if (s === 'opened') return 'opened';
  if (s === 'sent' && (Number(p.open_count || p.opens || 0) > 0 || p.first_opened_at)) return 'opened';
  if (s === 'sent') return 'sent';
  if (s === 'ready') return 'ready';
  return 'draft';
}

export async function recordCost(env, prospectId, usage = {}, kind = 'generate') {
  const cost = Number(usage.cost) > 0
    ? Math.round(Number(usage.cost) * 10000) / 10000
    : (typeof usage.estimate === 'number' ? usage.estimate : 0);
  const model = usage.model || null;
  const source = usage.via || 'openrouter';
  await env.DB.prepare('INSERT INTO cost_events (prospect_id, ts, source, kind, model, cost_usd, data) VALUES (?,?,?,?,?,?,?)')
    .bind(prospectId || null, now(), source, kind, model, cost, JSON.stringify({ prompt: usage.prompt || 0, completion: usage.completion || 0 })).run();
  if (prospectId) {
    await env.DB.prepare('UPDATE prospects SET ai_cost_usd = coalesce(ai_cost_usd,0) + ?, ai_calls_count = coalesce(ai_calls_count,0) + 1, updated_at=? WHERE id=?')
      .bind(cost, now(), prospectId).run();
  }
  return cost;
}

// v266 (the owner pt688u, 1:31 PM Dec 16): Spend / Stats counts only D100 gifts. Free-design rows (gen_opts.package_type 'free_design',
// the same field the gift list filters on in index.js /api/prospects) and test rows (is_test) are left out; deleted gifts are already
// gone from prospects (index.js DELETE). Status is the stored status, folded to Sent (sent or opened) / Ready / Draft.
export function spendStatus(p) {
  const s = pipelineStatus(p);
  return s === 'opened' || s === 'sent' ? 'sent' : s === 'ready' ? 'ready' : 'draft';
}
const spendTotals = (rows) => {
  const total = rows.reduce((s, r) => s + Number(r.cost || 0), 0);
  return {
    total_spend: Math.round(total * 10000) / 10000,
    gift_count: rows.length,
    calls: rows.reduce((s, r) => s + Number(r.calls || 0), 0),
    average: rows.length ? Math.round((total / rows.length) * 10000) / 10000 : 0,
  };
};
export async function spendStats(env) {
  const { results } = await env.DB.prepare(`SELECT id, slug, first_name, brand_name, status, is_test, open_count, first_opened_at, sent_at,
    CASE WHEN json_valid(gen_opts) THEN json_extract(gen_opts,'$.package_type') END AS package_type,
    coalesce(ai_cost_usd,0) AS ai_cost_usd, coalesce(ai_calls_count,0) AS ai_calls_count, generated_at, updated_at
    FROM prospects ORDER BY coalesce(sent_at, updated_at) DESC`).all();
  const gifts = (results || []).filter(r => !r.is_test && r.package_type !== 'free_design').map(r => ({
    id: r.id, slug: r.slug, first_name: r.first_name, brand_name: r.brand_name,
    status: spendStatus(r), sent_at: r.sent_at || null,
    cost: Math.round(Number(r.ai_cost_usd || 0) * 10000) / 10000,
    calls: Number(r.ai_calls_count || 0),
  }));
  const groups = {};
  for (const k of ['sent', 'ready', 'draft']) groups[k] = spendTotals(gifts.filter(g => g.status === k));
  // top-level totals are the Sent gifts (the default view)
  return { ...groups.sent, default_status: 'sent', groups, brands: gifts };
}
