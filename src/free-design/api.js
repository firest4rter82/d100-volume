// t57 fd1: free-design reply page API + public page + admin keys.
//   POST /api/free-design            {email, website?, first_name?, brand_name?} -> 202 {id, url, status}   (API key or dashboard session)
//   GET  /api/free-design/<id>       -> {id, url, status: queued|running|ready|failed, reason?, ...}         (API key or dashboard session)
//   GET  /api/free-design            -> recent records (dashboard session only)
//   GET|POST /api/free-design/keys, DELETE /api/free-design/keys/<keyId>   (dashboard session only; the key is shown once, only its SHA-256 is stored)
//   GET  /design/<id>                -> the public page (holding page until ready)
// Generation reuses the D100 Generate job (prospects.gen_job + the every-minute cron) on a hidden prospect row with
// gen_opts.package_type 'free_design' (scrape, brand read, Welcome Email 1 from the design library with one AI hero, v248 QA).
// Storage: KV fd:rec:<id>, fd:site:<host> (dedupe), fd:index (recent ids), fd:key:<sha256>, fd:keys. No new binding or secret.
//
// Webhook callback (later, once the reply platform is known): the job closes in pipeline.js closeJob(); a callback_url stored on
// the fd:rec record could be POSTed {id, url, status} from there (or from tickJobs after runNext) when package_type is 'free_design'.
import { json, html, now, uid } from '../util.js';
import { isAuthed } from '../auth.js';
import { getProspect, createProspect } from '../db.js';
import { startJob, runNext, ensureGenCols } from '../pipeline.js';
import { resolveWebsite, brandFromHost, hashKey, newApiKey, keyFromRequest, statusOf, FD_OFFER } from './core.js';
import { renderFreeDesign, holdingPage } from './page.js';
import ADMIN_HTML from './admin.html';

const REC = (id) => 'fd:rec:' + id, SITE = (h) => 'fd:site:' + h, INDEX = 'fd:index', KEYS = 'fd:keys', KEYH = (h) => 'fd:key:' + h;
const DEDUPE_MS = 30 * 86400e3;
const pageUrl = (env, url, id) => 'https://' + (env.APP_HOST || ('app.' + (env.GIFT_DOMAIN || 'yourdomain.com'))) + '/design/' + id;

async function getRec(env, id) { return env.KV.get(REC(id), { type: 'json' }).catch(() => null); }
async function putRec(env, rec) { await env.KV.put(REC(rec.id), JSON.stringify(rec)); }
async function addIndex(env, id) {
  const ids = (await env.KV.get(INDEX, { type: 'json' }).catch(() => null)) || [];
  await env.KV.put(INDEX, JSON.stringify([id, ...ids.filter((x) => x !== id)].slice(0, 200)));
}

async function keyOk(env, req) {
  const k = keyFromRequest(req);
  if (!k || !/^lm_[0-9a-f]{48}$/.test(k)) return null;
  const h = await hashKey(k);
  const meta = await env.KV.get(KEYH(h), { type: 'json' }).catch(() => null);
  return meta && !meta.revoked_at ? meta : null;
}

export async function viewOf(env, url, rec) {
  const p = rec.prospect_id ? await getProspect(env, rec.prospect_id) : null;
  const s = statusOf(rec, p);
  let job = p && p.gen_job; if (typeof job === 'string') { try { job = JSON.parse(job); } catch (e) { job = null; } }
  const t0 = job && job.started_at ? Date.parse(job.started_at) : null, t1 = job && job.finished_at ? Date.parse(job.finished_at) : null;
  return {
    id: rec.id, url: pageUrl(env, url, rec.id), status: s.status, ...(s.reason ? { reason: s.reason } : {}), ...(s.step ? { step: s.step } : {}),
    brand_name: (p && p.brand_name) || rec.brand_name || null, website: rec.website || null, website_source: rec.website_source || null,
    email: rec.email || null, first_name: rec.first_name || null, created_at: rec.created_at,
    started_at: job ? job.started_at : null, finished_at: (job && job.finished_at) || null,
    seconds: t0 && t1 ? Math.round((t1 - t0) / 1000) : null,
    cost_usd: p ? +(+(p.ai_cost_usd || 0)).toFixed(4) : 0,
  };
}

// run the first steps right away (the cron picks the job up every minute after that)
async function kick(env, id, origin) {
  const t0 = Date.now();
  while (Date.now() - t0 < 25e3) {
    const out = await runNext(env, id, { origin }).catch(() => ({ ran: false }));
    if (!out.ran || !out.job || out.job.status !== 'running') break;
  }
}

export async function createFreeDesign(env, ctx, url, d, { source = 'api', keyId = null } = {}) {
  const email = String(d.email || '').trim().slice(0, 200);
  const first_name = String(d.first_name || '').trim().slice(0, 80);
  if (!email && !d.website) return { code: 400, body: { error: 'email (or website) is required' } };
  const rw = resolveWebsite({ email, website: d.website });
  const base = { email, first_name, brand_name: String(d.brand_name || '').trim().slice(0, 120) || null, source, key_id: keyId, created_at: now() };
  if (rw.error) {
    const rec = { id: uid(12), ...base, status: 'failed', reason: rw.reason, error: rw.error, website: null };
    await putRec(env, rec); await addIndex(env, rec.id);
    return { code: 200, body: { id: rec.id, url: pageUrl(env, url, rec.id), status: 'failed', reason: rw.reason } };
  }
  // the reply platform may call twice for one reply: the same site within 30 days returns the page already made / in flight
  if (!d.force) {
    const prevId = await env.KV.get(SITE(rw.host)).catch(() => null);
    const prev = prevId ? await getRec(env, prevId) : null;
    if (prev && Date.now() - Date.parse(prev.created_at) < DEDUPE_MS) {
      const v = await viewOf(env, url, prev);
      if (v.status !== 'failed') return { code: 200, body: { id: v.id, url: v.url, status: v.status, deduped: true } };
    }
  }
  const brand = base.brand_name || brandFromHost(rw.host);
  await ensureGenCols(env);
  const n = new Date(); n.setUTCMonth(n.getUTCMonth() + 1);
  const p = await createProspect(env, {
    slug: 'fd' + uid(8), brand_name: brand, first_name, email: email || null, prospect_email: email || null, website_url: rw.website,
    ...FD_OFFER, gen_opts: { package_type: 'free_design', free_design: true }, status: 'draft', calendar_month: n.toISOString().slice(0, 7),
    bullets: [], designs: { popup: [], welcome: [null] }, samples: {}, campaigns: [], is_test: !!d.test,
  });
  const rec = { id: p.id, prospect_id: p.id, ...base, brand_name: brand, website: rw.website, website_source: rw.source, host: rw.host };
  await putRec(env, rec); await addIndex(env, rec.id); await env.KV.put(SITE(rw.host), rec.id);
  await startJob(env, p.id, { package_type: 'free_design' });
  if (ctx && ctx.waitUntil) ctx.waitUntil(kick(env, p.id, url.origin));
  return { code: 202, body: { id: rec.id, url: pageUrl(env, url, rec.id), status: 'queued' } };
}

// Public + API routes. Returns null when the path is not a free-design path.
export async function freeDesignRoute(req, env, ctx, url) {
  const path = url.pathname, method = req.method;
  let m;
  if ((m = path.match(/^\/design\/([a-z0-9]{6,20})\/?$/))) {
    // PREPARED, NOT APPLIED. Only needed if, after the switch, app.yourdomain.com is still
    // answered by d100-gifts (D100). Old links then forward to freedesigns /design/<id>, which
    // 301s to the short brand address once BRAND_ADDRESSES=on there.
    // Turn on only at the switch, with the D100 variable FD_SHORT_REDIRECT=on.
    if (String(env.FD_SHORT_REDIRECT || 'off') === 'on' && url.hostname === 'app.' + (env.GIFT_DOMAIN || 'yourdomain.com')) {
      return new Response(null, { status: 301, headers: { location: 'https://freedesigns.yourdomain.com/design/' + m[1], 'cache-control': 'no-cache' } });
    }
    const rec = await getRec(env, m[1]);
    const h = { 'cache-control': 'no-cache', 'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'strict-origin-when-cross-origin' };
    if (!rec) return html(holdingPage('failed'), 404, h);
    const p = rec.prospect_id ? await getProspect(env, rec.prospect_id) : null;
    const s = statusOf(rec, p);
    if (s.status !== 'ready') return html(holdingPage(s.status), s.status === 'failed' ? 404 : 200, h);
    return html(renderFreeDesign(p), 200, h);
  }
  if (path === '/free-design' || path === '/free-design/') {
    if (!(await isAuthed(env, req))) return new Response(null, { status: 303, headers: { location: '/login' } });
    return html(ADMIN_HTML.replace('__APP__', pageUrl(env, url, '').replace(/\/design\/$/, '')));
  }
  if (!path.startsWith('/api/free-design')) return null;
  const session = await isAuthed(env, req);
  // ---- keys (dashboard session only) ----
  if (path === '/api/free-design/keys' || path.startsWith('/api/free-design/keys/')) {
    if (!session) return json({ error: 'auth' }, 401);
    const list = (await env.KV.get(KEYS, { type: 'json' }).catch(() => null)) || [];
    if (path === '/api/free-design/keys' && method === 'GET') return json({ keys: list.map(({ hash, ...k }) => k) });
    if (path === '/api/free-design/keys' && method === 'POST') {
      const d = await req.json().catch(() => ({}));
      const key = newApiKey(), hash = await hashKey(key);
      const meta = { id: uid(8), label: String(d.label || 'API key').slice(0, 60), created_at: now(), revoked_at: null, prefix: key.slice(0, 8) };
      await env.KV.put(KEYH(hash), JSON.stringify(meta));
      await env.KV.put(KEYS, JSON.stringify([{ ...meta, hash }, ...list]));
      return json({ key, ...meta, note: 'Copy this key now. Only its hash is stored, so it cannot be shown again.' });
    }
    if ((m = path.match(/^\/api\/free-design\/keys\/([a-z0-9]+)$/)) && method === 'DELETE') {
      const k = list.find((x) => x.id === m[1]);
      if (!k) return json({ error: 'not found' }, 404);
      k.revoked_at = now();
      await env.KV.put(KEYH(k.hash), JSON.stringify({ id: k.id, label: k.label, created_at: k.created_at, revoked_at: k.revoked_at, prefix: k.prefix }));
      await env.KV.put(KEYS, JSON.stringify(list));
      return json({ ok: true, id: k.id, revoked_at: k.revoked_at });
    }
    return json({ error: 'not found' }, 404);
  }
  const key = session ? null : await keyOk(env, req);
  if (!session && !key) return json({ error: 'auth', hint: 'Send Authorization: Bearer <lm_ key>' }, 401);
  if (path === '/api/free-design' && method === 'POST') {
    const d = await req.json().catch(() => null);
    if (!d || typeof d !== 'object') return json({ error: 'JSON body required' }, 400);
    const out = await createFreeDesign(env, ctx, url, d, { source: session ? 'admin' : 'api', keyId: key ? key.id : null });
    return json(out.body, out.code);
  }
  if (path === '/api/free-design' && method === 'GET') {
    if (!session) return json({ error: 'auth' }, 401);
    const ids = ((await env.KV.get(INDEX, { type: 'json' }).catch(() => null)) || []).slice(0, 30);
    const recs = (await Promise.all(ids.map((id) => getRec(env, id)))).filter(Boolean);
    return json({ items: await Promise.all(recs.map((r) => viewOf(env, url, r))) });
  }
  if ((m = path.match(/^\/api\/free-design\/([a-z0-9]{6,20})$/)) && method === 'GET') {
    const rec = await getRec(env, m[1]);
    if (!rec) return json({ error: 'not found' }, 404);
    return json(await viewOf(env, url, rec));
  }
  return json({ error: 'not found' }, 404);
}
