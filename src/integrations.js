// Close CRM + Slack helpers. Secrets are optional and never returned to the client.
import { now } from './util.js';

const PUBLIC_DOMAINS = new Set(('gmail.com googlemail.com yahoo.com ymail.com hotmail.com outlook.com live.com msn.com icloud.com me.com mac.com aol.com proton.me protonmail.com gmx.com gmx.net mail.com zoho.com yandex.com fastmail.com hey.com pm.me tutanota.com').split(' '));

export function integrationsStatus(env, domain) {
  const host = env.APP_HOST || ('app.' + (domain || env.GIFT_DOMAIN || 'yourdomain.com'));
  return {
    slack: !!env.SLACK_WEBHOOK_URL,
    close_api: !!env.CLOSE_API_KEY,
    close_webhook_secret: !!env.CLOSE_WEBHOOK_SECRET,
    close_dream100: !!env.CLOSE_DREAM100_STATUS_ID,
    close_webhook_url: 'https://' + host + '/api/webhooks/close',
    secret_names: ['SLACK_WEBHOOK_URL', 'CLOSE_API_KEY', 'CLOSE_WEBHOOK_SECRET'],
  };
}

export function emailDomain(email) {
  const m = String(email || '').trim().toLowerCase().match(/@([^@\s>]+)$/);
  return m ? m[1].replace(/^www\./, '') : '';
}

export function siteDomain(url) {
  try { return new URL(/^https?:/i.test(url) ? url : 'https://' + url).hostname.replace(/^www\./, '').toLowerCase(); }
  catch { return ''; }
}

export function isPublicEmailDomain(domain) {
  return !domain || PUBLIC_DOMAINS.has(String(domain).toLowerCase());
}

export function closeLeadUrl(id) {
  if (!id) return null;
  return 'https://app.close.com/lead/' + id + '/';
}

function collectEmails(value, into = []) {
  if (!value) return into;
  if (typeof value === 'string') {
    for (const m of value.matchAll(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)) into.push(m[0].toLowerCase());
    return into;
  }
  if (Array.isArray(value)) { value.forEach(v => collectEmails(v, into)); return into; }
  if (typeof value === 'object') {
    collectEmails(value.email || value.address || value.to || value.recipient, into);
  }
  return into;
}

export function outgoingEmailsFromClose(payload) {
  const ev = payload?.event || payload || {};
  const data = ev.data || ev.object || payload?.data || payload;
  const objectType = ev.object_type || ev.objectType || payload?.object_type || data?._type || data?._object_type || '';
  const action = ev.action || ev.event || payload?.action || '';
  const direction = String(data?.direction || data?.email?.direction || '').toLowerCase();
  const status = String(data?.status || data?.email?.status || '').toLowerCase();
  const looksEmail = /activity\.email|email/i.test(String(objectType || ev.type || payload?.event || '')) || !!(data && (data.to || data.recipients || data.direction));
  const outgoing = !direction || direction === 'outgoing' || direction === 'sent' || direction === 'outbound';
  const notDraft = !status || !/draft|scheduled/i.test(status);
  const emails = [...new Set(collectEmails([data?.to, data?.recipient, data?.recipients, data?.cc, data?.email?.to, data?.envelope?.to, data?.contacts]))];
  const leadId = data?.lead_id || data?.leadId || data?.lead?.id || ev.lead_id || null;
  const activityId = data?.id || ev.object_id || ev.id || null;
  const date = data?.date_sent || data?.date_created || data?.created_at || ev.date_created || now();
  return { looksEmail, outgoing, notDraft, emails, leadId, activityId, action: String(action), date, rawStatus: status };
}

export async function verifyCloseSignature(req, raw, env) {
  const secret = env.CLOSE_WEBHOOK_SECRET;
  if (!secret) return true;
  const sig = req.headers.get('close-sig-hash') || req.headers.get('Close-Sig-Hash') || req.headers.get('x-close-signature') || '';
  if (!sig) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(raw));
  const hex = [...new Uint8Array(mac)].map(b => b.toString(16).padStart(2, '0')).join('');
  return hex === String(sig).toLowerCase();
}

export async function findProspectForEmails(env, emails, leadId) {
  const unique = [...new Set((emails || []).map(e => String(e).toLowerCase().trim()).filter(Boolean))];
  if (leadId) {
    const byLead = await env.DB.prepare('SELECT * FROM prospects WHERE close_lead_id=? LIMIT 1').bind(leadId).first();
    if (byLead) return byLead;
  }
  for (const email of unique) {
    const row = await env.DB.prepare('SELECT * FROM prospects WHERE lower(coalesce(prospect_email, email, \'\'))=? LIMIT 1').bind(email).first();
    if (row) return row;
  }
  const domains = [...new Set(unique.map(emailDomain).filter(d => d && !isPublicEmailDomain(d)))];
  for (const domain of domains) {
    const row = await env.DB.prepare(
      // t57 v246: no LIKE (D1 refuses patterns over 50 characters, so a long domain would have thrown): same match as a suffix test + instr()
      "SELECT * FROM prospects WHERE (length(coalesce(prospect_email, email, '')) >= ? AND substr(lower(coalesce(prospect_email, email, '')), -?) = ?) OR instr(lower(replace(replace(coalesce(website_url,''), 'https://', ''), 'http://', '')), ?) > 0 LIMIT 1"
    ).bind(('@' + domain).length, ('@' + domain).length, ('@' + domain).toLowerCase(), String(domain).toLowerCase()).first();
    if (row) return row;
  }
  return null;
}

export async function postCloseNote(env, leadId, note) {
  if (!env.CLOSE_API_KEY || !leadId || !note) return { skipped: true };
  const auth = 'Basic ' + btoa(env.CLOSE_API_KEY + ':');
  const r = await fetch('https://api.close.com/api/v1/activity/note/', {
    method: 'POST',
    headers: { authorization: auth, 'content-type': 'application/json' },
    body: JSON.stringify({ lead_id: leadId, note }),
  });
  if (!r.ok) return { ok: false, status: r.status, body: await r.text().catch(() => '') };
  return { ok: true };
}

export async function findCloseLeadId(env, email) {
  if (!env.CLOSE_API_KEY || !email) return null;
  const auth = 'Basic ' + btoa(env.CLOSE_API_KEY + ':');
  const r = await fetch('https://api.close.com/api/v1/lead/?query=' + encodeURIComponent('email:' + email) + '&_limit=1&_fields=id', {
    headers: { authorization: auth, accept: 'application/json' },
  });
  if (!r.ok) return null;
  const j = await r.json().catch(() => ({}));
  return j.data?.[0]?.id || j.id || null;
}

const CLOSE_API = 'https://api.close.com/api/v1';
async function closeApi(env, path, { method = 'GET', body } = {}) {
  const r = await fetch(CLOSE_API + path, {
    method,
    headers: { authorization: 'Basic ' + btoa(env.CLOSE_API_KEY + ':'), accept: 'application/json', ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text().catch(() => '');
  let data = {}; try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
  if (!r.ok) { const e = new Error(`Close API ${method} ${path.split('?')[0]} failed (${r.status}): ${(data.error || data.errors || data['field-errors'] && JSON.stringify(data['field-errors']) || text || '').toString().slice(0, 200)}`); e.status = r.status; throw e; }
  return data;
}

const fullName = (p) => [p.first_name, p.last_name].filter(Boolean).join(' ').trim();
export const giftUrlOf = (env, p) => `https://${p.slug}.${env.GIFT_DOMAIN || 'yourdomain.com'}/`;

// Close lead payload for a gift (pure; unit tested).
export function buildCloseLeadPayload(p, lead = null) {
  const email = (p.prospect_email || p.email || lead?.email || '').trim();
  const name = fullName(p) || fullName(lead || {}) || null;
  const social = lead?.social_url || p.linkedin_url || null;
  const contact = {};
  if (name) contact.name = name;
  if (email) contact.emails = [{ email, type: 'office' }];
  if (social) contact.urls = [{ url: social, type: 'url' }];
  const out = { name: p.brand_name || lead?.brand_name || 'Untitled brand' };
  const url = p.website_url || lead?.website_url;
  if (url) out.url = url;
  if (Object.keys(contact).length) out.contacts = [contact];
  return out;
}

export function buildCloseOpportunityPayload(env, p, leadId) {
  return {
    lead_id: leadId,
    status_id: env.CLOSE_DREAM100_STATUS_ID,
    note: `Dream 100 gift: ${giftUrlOf(env, p)}`,
    confidence: 10,
  };
}

export function buildPushNote(env, p, lead = null) {
  const lines = [`🎁 Dream 100 gift for ${p.brand_name || 'this brand'}${fullName(p) ? ' (' + fullName(p) + ')' : ''}`, '', `Gift page: ${giftUrlOf(env, p)}`];
  if (p.loom_url) lines.push(`Loom: ${p.loom_url}`);
  if (p.website_url) lines.push(`Website: ${p.website_url}`);
  const social = lead?.social_url || p.linkedin_url;
  if (social) lines.push(`Social: ${social}`);
  if (lead?.est_revenue) lines.push(`Est. revenue: ${lead.est_revenue}`);
  if (lead?.notes) lines.push('', `Notes: ${lead.notes}`);
  return lines.join('\n');
}

// Find an existing Close lead: stored id → exact email → company domain (verified against lead.url) → exact company name.
export async function findExistingCloseLead(env, p, lead = null) {
  if (p.close_lead_id) {
    try { const l = await closeApi(env, `/lead/${p.close_lead_id}/?_fields=id`); if (l.id) return l.id; } catch (e) { if (e.status !== 404) throw e; }
  }
  const email = p.prospect_email || p.email || lead?.email;
  if (email) { const id = await findCloseLeadId(env, email); if (id) return id; }
  const domain = siteDomain(p.website_url || lead?.website_url || '');
  if (domain) {
    const j = await closeApi(env, '/lead/?' + new URLSearchParams({ query: domain, _fields: 'id,name,url', _limit: '10' }));
    const hit = (j.data || []).find(l => siteDomain(l.url || '') === domain);
    if (hit) return hit.id;
  }
  const brand = (p.brand_name || '').trim();
  if (brand) {
    const j = await closeApi(env, '/lead/?' + new URLSearchParams({ query: `name:"${brand.replace(/"/g, '')}"`, _fields: 'id,name,url', _limit: '10' }));
    const hit = (j.data || []).find(l => String(l.name || '').trim().toLowerCase() === brand.toLowerCase());
    if (hit) return hit.id;
  }
  return null;
}

// 1-click Push to Close. Idempotent: reuses the lead, and only adds a Dream 100 opportunity if none is there yet.
export async function pushProspectToClose(env, p, lead = null) {
  if (!env.CLOSE_API_KEY) { const e = new Error('Close is not connected. Set the CLOSE_API_KEY secret on the d100-gifts Worker.'); e.status = 400; throw e; }
  let leadId = await findExistingCloseLead(env, p, lead);
  let created_lead = false;
  if (!leadId) {
    const made = await closeApi(env, '/lead/', { method: 'POST', body: buildCloseLeadPayload(p, lead) });
    leadId = made.id; created_lead = true;
  }
  let created_opportunity = false, opportunity_id = null, opportunity_skipped = null;
  if (env.CLOSE_DREAM100_STATUS_ID) {
    const opps = await closeApi(env, '/opportunity/?' + new URLSearchParams({ lead_id: leadId, _fields: 'id,status_id,status_type', _limit: '100' }));
    const existing = (opps.data || []).find(o => o.status_id === env.CLOSE_DREAM100_STATUS_ID);
    if (existing) opportunity_id = existing.id;
    else { const o = await closeApi(env, '/opportunity/', { method: 'POST', body: buildCloseOpportunityPayload(env, p, leadId) }); opportunity_id = o.id; created_opportunity = true; }
  } else opportunity_skipped = 'CLOSE_DREAM100_STATUS_ID is not set';
  // Note only on first push (new lead or new opportunity) so double clicks do not stack notes.
  let note = { skipped: true };
  if (created_lead || created_opportunity || !p.close_lead_id) note = await postCloseNote(env, leadId, buildPushNote(env, p, lead));
  return { ok: true, close_lead_id: leadId, close_url: closeLeadUrl(leadId), created_lead, created_opportunity, opportunity_id, opportunity_skipped, note_posted: !!note.ok };
}

const ET = (iso) => new Date(iso || Date.now()).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }) + ' ET';

// Slack Block Kit body for an open alert (pure; unit tested).
export function slackOpenPayload(p, { visitCount, first, city, country, giftUrl, at } = {}) {
  const brand = p.brand_name || 'A prospect';
  const title = first ? `🎁 Dream 100 Alert — ${brand} opened their gift` : `👀 Dream 100 Alert — ${brand} came back`;
  const email = p.prospect_email || p.email || '';
  const name = fullName(p) || 'Unknown contact';
  const domain = siteDomain(p.website_url || '');
  const site = p.website_url ? `<${p.website_url}|${domain || p.website_url}>` : '';
  const n = visitCount || 1;
  const where = city ? `${city}${country ? ', ' + country : ''}` : (country || '');
  const activity = [`${first ? 'Opened' : 'Came back'} ${ET(at)}`, `${n} visit${n === 1 ? '' : 's'}`, where].filter(Boolean).join(' · ');
  const closeUrl = closeLeadUrl(p.close_lead_id);
  const fields = [
    { type: 'mrkdwn', text: `*Prospect:*\n${name}${email ? `\n${email}` : ''}` },
    { type: 'mrkdwn', text: `*Business:*\n${brand}${site ? `\n${site}` : ''}` },
  ];
  const buttons = [
    giftUrl ? { type: 'button', text: { type: 'plain_text', text: 'Open Gift Page', emoji: true }, url: giftUrl, style: 'primary' } : null,
    closeUrl ? { type: 'button', text: { type: 'plain_text', text: 'Open in Close', emoji: true }, url: closeUrl } : null,
    p.website_url ? { type: 'button', text: { type: 'plain_text', text: 'Visit Website', emoji: true }, url: p.website_url } : null,
  ].filter(Boolean);
  const text = `${title}\nProspect: ${name}${email ? ' (' + email + ')' : ''}\nBusiness: ${brand}${p.website_url ? ' ' + p.website_url : ''}\nActivity: ${activity}`;
  return {
    text,
    blocks: [
      { type: 'header', text: { type: 'plain_text', text: title.slice(0, 150), emoji: true } },
      { type: 'section', fields },
      { type: 'section', text: { type: 'mrkdwn', text: `*Activity:* ${activity}` } },
      ...(buttons.length ? [{ type: 'actions', elements: buttons }] : []),
    ],
  };
}

export async function notifySlackOpen(env, p, opts = {}) {
  // t382u: central guard. The only way into Slack is an event the Worker judged to be a real person (decideOpen verdict 'human').
  if (opts.verdict !== 'human') return { skipped: 'not_human' };
  if (!env.SLACK_WEBHOOK_URL) return { skipped: true };
  const body = slackOpenPayload(p, opts);
  const r = await fetch(env.SLACK_WEBHOOK_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { ok: r.ok, status: r.status };
}

export function openNoteText(p, { visitCount, giftUrl, calendly } = {}) {
  const when = new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }) + ' ET';
  if (calendly) return `Booked or opened Calendly from their YOUR_AGENCY_NAME gift page (${when}).\n${giftUrl}`;
  return `${p.first_name || 'The prospect'} viewed their YOUR_AGENCY_NAME gift page (${when}). Visits: ${visitCount || 1}.\n${giftUrl}`;
}
