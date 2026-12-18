// Prospect List (lead backlog): CSV parsing, column mapping, dedupe and D1 access.
import { now, uid } from './util.js';

export const LEAD_FIELDS = ['brand_name', 'website_url', 'first_name', 'last_name', 'email', 'social_url', 'est_revenue', 'notes'];
export const LEAD_STATUSES = ['queued', 'in_pipeline', 'archived'];

// RFC-4180-ish CSV parser: quotes, escaped quotes, commas/newlines inside quotes, CRLF, BOM. Also handles ; and tab files.
export function parseCsv(text) {
  text = String(text || '').replace(/^\uFEFF/, '');
  const first = text.split(/\r?\n/, 1)[0] || '';
  const count = (ch) => first.split(ch).length - 1;
  const sep = count('\t') > count(',') && count('\t') >= count(';') ? '\t' : (count(';') > count(',') ? ';' : ',');
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += c;
    } else if (c === '"' && cell === '') q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.map(r => r.map(v => v.trim())).filter(r => r.some(v => v !== ''));
}

const norm = (h) => String(h || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// Order matters: the first rule that matches a header wins, and each field is used once.
const COLUMN_RULES = [
  ['email', /^(e ?mail|email address|work email|contact email|prospect email|business email|emails?)$|\bemail\b/],
  ['first_name', /^(first|first name|firstname|fname|given name|contact first name)$/],
  ['last_name', /^(last|last name|lastname|lname|surname|family name|contact last name)$/],
  ['full_name', /^(name|full name|contact|contact name|person|founder|owner|prospect|prospect name|decision maker)$/],
  ['website_url', /^(website|website url|url|domain|site|web|company website|company url|company domain|homepage|store url|shop url|link)$|website|domain/],
  ['social_url', /linkedin|instagram|^ig$|twitter|^x$|^x url$|tiktok|facebook|social|profile url|^handle$/],
  ['brand_name', /^(brand|brand name|company|company name|business|business name|store|store name|shop|organization|organisation|account|account name)$|brand|company|business/],
  ['est_revenue', /revenue|^rev$|arr|mrr|gmv|sales|annual/],
  ['notes', /notes?|comments?|description|about|context|why|personali[sz]ation|icebreaker/],
];

export function mapColumns(headers) {
  const map = {}; const used = new Set();
  headers.forEach((h, i) => {
    const n = norm(h);
    if (!n) return;
    for (const [field, re] of COLUMN_RULES) {
      if (used.has(field)) continue;
      if (re.test(n)) { map[i] = field; used.add(field); return; }
    }
  });
  return map;
}

export function normalizeWebsite(u) {
  u = String(u || '').trim();
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u.replace(/^\/+/, '');
  try { const x = new URL(u); return x.origin + (x.pathname === '/' ? '' : x.pathname.replace(/\/+$/, '')); } catch { return ''; }
}
export function leadDomain(u) {
  if (!u) return '';
  try { return new URL(/^https?:/i.test(u) ? u : 'https://' + u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; }
}
const brandFromDomain = (d) => d ? d.split('.')[0].replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : '';

// Turn one raw record (keys from CSV headers or our field names) into a clean lead.
export function cleanLead(raw = {}) {
  const l = {};
  for (const k of LEAD_FIELDS) if (raw[k] != null) l[k] = String(raw[k]).trim();
  if (raw.full_name && !l.first_name && !l.last_name) {
    const parts = String(raw.full_name).trim().split(/\s+/);
    l.first_name = parts.shift() || ''; l.last_name = parts.join(' ');
  }
  if (l.email) { const m = l.email.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i); l.email = m ? m[0].toLowerCase() : ''; }
  if (l.website_url) l.website_url = normalizeWebsite(l.website_url);
  // t57 v247 (the owner t509u): the contact's email domain is NOT the brand's website (clubwhit.com vs aldentepasta.com). A lead without a
  // website stays blank and is typed in by hand; the email is never turned into a website.
  if (l.social_url && !/^https?:/i.test(l.social_url) && /\./.test(l.social_url)) l.social_url = 'https://' + l.social_url;
  if (!l.brand_name) l.brand_name = brandFromDomain(leadDomain(l.website_url));
  for (const k of LEAD_FIELDS) if (l[k] === undefined || l[k] === '') l[k] = null;
  return l;
}

// rows: array of objects (any header names) OR raw CSV text. Returns { leads, columns }.
export function leadsFromInput({ csv, rows } = {}) {
  let records = [], columns = {};
  if (typeof csv === 'string' && csv.trim()) {
    const grid = parseCsv(csv);
    if (!grid.length) return { leads: [], columns };
    const headers = grid[0]; const map = mapColumns(headers);
    columns = Object.fromEntries(Object.entries(map).map(([i, f]) => [headers[i], f]));
    records = grid.slice(1).map(r => { const o = {}; for (const [i, f] of Object.entries(map)) if (r[i] != null && r[i] !== '') o[f] = r[i]; return o; });
  } else if (Array.isArray(rows)) {
    const headers = [...new Set(rows.flatMap(r => Object.keys(r || {})))];
    const map = mapColumns(headers);
    columns = Object.fromEntries(Object.entries(map).map(([i, f]) => [headers[i], f]));
    records = rows.map(r => { const o = {}; for (const [i, f] of Object.entries(map)) { const v = r?.[headers[i]]; if (v != null && v !== '') o[f] = v; } return o; });
  }
  const leads = records.map(cleanLead).filter(l => l.brand_name || l.website_url || l.email);
  return { leads, columns };
}

export function dedupeKeys(l) {
  const keys = [];
  const d = leadDomain(l.website_url);
  if (d) keys.push('d:' + d);
  if (l.email) keys.push('e:' + l.email.toLowerCase());
  if (!keys.length && l.brand_name) keys.push('b:' + l.brand_name.toLowerCase().replace(/[^a-z0-9]/g, ''));
  return keys;
}

// ---------------- D1 ----------------
export const LEADS_DDL = `CREATE TABLE IF NOT EXISTS lead_backlog (
  id TEXT PRIMARY KEY,
  brand_name TEXT, website_url TEXT, first_name TEXT, last_name TEXT, email TEXT, social_url TEXT,
  est_revenue TEXT, notes TEXT,
  prospect_id TEXT,
  status TEXT NOT NULL DEFAULT 'queued',
  created_at TEXT, updated_at TEXT
)`;

async function existingKeys(env) {
  const { results } = await env.DB.prepare('SELECT website_url, email, brand_name FROM lead_backlog').all();
  const keys = new Set();
  for (const r of results || []) dedupeKeys(r).forEach(k => keys.add(k));
  // also skip prospects that already have a gift in Dream 100 (same email or website)
  try { const { results: ps } = await env.DB.prepare('SELECT website_url, prospect_email, email, brand_name FROM prospects').all();
    for (const r of ps || []) { dedupeKeys({ website_url: r.website_url, email: r.prospect_email || r.email, brand_name: r.brand_name }).forEach(k => keys.add(k)); } } catch (e) { }
  return keys;
}

export async function listLeads(env) {
  const { results } = await env.DB.prepare(`SELECT l.*, p.slug AS prospect_slug, p.status AS prospect_status, p.close_lead_id AS close_lead_id, p.generated_at AS prospect_generated_at
    FROM lead_backlog l LEFT JOIN prospects p ON p.id = l.prospect_id ORDER BY l.created_at ASC`).all();
  const leads = results || [];
  // Leads without a link: match an existing gift by email or domain so you never build the same brand twice.
  const unlinked = leads.filter(l => !l.prospect_id);
  if (unlinked.length) {
    const { results: ps } = await env.DB.prepare('SELECT id, slug, status, close_lead_id, website_url, prospect_email, email, generated_at FROM prospects').all();
    const byKey = new Map();
    for (const p of ps || []) {
      const d = leadDomain(p.website_url); if (d) byKey.set('d:' + d, p);
      const e = (p.prospect_email || p.email || '').toLowerCase(); if (e) byKey.set('e:' + e, p);
    }
    for (const l of unlinked) {
      const hit = dedupeKeys(l).map(k => byKey.get(k)).find(Boolean);
      if (hit) { l.matched_prospect_id = hit.id; l.prospect_slug = hit.slug; l.prospect_status = hit.status; l.close_lead_id = hit.close_lead_id; l.prospect_generated_at = hit.generated_at || null; }
    }
  }
  return leads;
}

export async function getLead(env, id) { return env.DB.prepare('SELECT * FROM lead_backlog WHERE id=?').bind(id).first(); }

export async function insertLeads(env, leads) {
  const keys = await existingKeys(env);
  const t = now(); const stmts = []; let skipped = 0; const ids = [];
  for (const l of leads) {
    const k = dedupeKeys(l);
    if (!k.length || k.some(x => keys.has(x))) { skipped++; continue; }
    k.forEach(x => keys.add(x));
    const id = uid(12); ids.push(id);
    stmts.push(env.DB.prepare(`INSERT INTO lead_backlog (id, ${LEAD_FIELDS.join(', ')}, status, created_at, updated_at) VALUES (?, ${LEAD_FIELDS.map(() => '?').join(', ')}, 'queued', ?, ?)`)
      .bind(id, ...LEAD_FIELDS.map(f => l[f] ?? null), t, t));
  }
  for (let i = 0; i < stmts.length; i += 50) await env.DB.batch(stmts.slice(i, i + 50));
  return { imported: stmts.length, skipped, ids };
}

export async function updateLead(env, id, data) {
  const sets = [], vals = [];
  const clean = cleanLead({ ...(await getLead(env, id)), ...data });
  for (const k of LEAD_FIELDS) if (k in data) { sets.push(k + '=?'); vals.push(clean[k]); }
  if ('status' in data && LEAD_STATUSES.includes(data.status)) { sets.push('status=?'); vals.push(data.status); }
  if ('prospect_id' in data) { sets.push('prospect_id=?'); vals.push(data.prospect_id || null); }
  if (!sets.length) return getLead(env, id);
  sets.push('updated_at=?'); vals.push(now());
  await env.DB.prepare(`UPDATE lead_backlog SET ${sets.join(', ')} WHERE id=?`).bind(...vals, id).run();
  return getLead(env, id);
}

export async function linkLeadToProspect(env, leadId, prospectId) {
  if (!leadId || !prospectId) return;
  await env.DB.prepare("UPDATE lead_backlog SET prospect_id=?, status='in_pipeline', updated_at=? WHERE id=?").bind(prospectId, now(), leadId).run();
}

export async function leadForProspect(env, p) {
  const byLink = await env.DB.prepare('SELECT * FROM lead_backlog WHERE prospect_id=? LIMIT 1').bind(p.id).first();
  if (byLink) return byLink;
  const email = (p.prospect_email || p.email || '').toLowerCase();
  const d = leadDomain(p.website_url);
  const { results } = await env.DB.prepare('SELECT * FROM lead_backlog WHERE prospect_id IS NULL').all();
  return (results || []).find(l => (email && (l.email || '').toLowerCase() === email) || (d && leadDomain(l.website_url) === d)) || null;
}
