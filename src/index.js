// YOUR_AGENCY_NAME Gifts: one Worker for the dashboard (app.<domain>) and every gift page (<slug>.<domain>).
import { serveRef } from './refs.js';
import { json, html, now, esc } from './util.js';
import { isAuthed, makeSession, cookieHeader, checkPassword, ownerToken, hasOwnerCookie, ownerCookieHeader, markOwnerIp, isOwnerIp, issueViewToken, viewCookieHeader, readViewToken, touchOwnerIp } from './auth.js';
import { classifyOpen, suppressedType, eventPayload, decideOpen } from './open-filter.js';
import { upgradeTracker } from './tracker.js';
import { resolveGiftOwner, giftAccess } from './gift-access.js';
import { getProspect, getBySlug, createProspect, updateProspect, listProspects, eventsFor, recordCost, spendStats, decode } from './db.js';
import { renderPage, ctxOf } from './render.js';
import { normalizeUrl } from './scrape.js';
import { integrationsStatus, verifyCloseSignature, outgoingEmailsFromClose, findProspectForEmails, postCloseNote, findCloseLeadId, notifySlackOpen, openNoteText, pushProspectToClose } from './integrations.js';
import { LEADS_DDL, leadsFromInput, cleanLead, listLeads, getLead, insertLeads, updateLead, linkLeadToProspect, leadForProspect } from './leads.js';
import { generateNote, defaultNote } from './note.js';
// the note template, shown in the editor until a note is saved (never overwrites a saved note)
const withNoteDefault = (p) => { if (!p || String(p.note || '').trim()) return p; try { return { ...p, note_default: defaultNote(p, ctxOf(p)) }; } catch (e) { return p; } };
import { planCalendar } from './calendar.js';
import { PACKAGE_TYPES, normalizePackageType, packageTypeOf } from './package-type.js';
import { startJob, retryJob, runNext, getJob, jobSummary, tickJobs, applyScrape, ensureGenCols, stopJob } from './pipeline.js';
import { freeDesignRoute } from './free-design/api.js'; // t57 fd1: free-design reply pages (/design/<id>, /api/free-design)
import { libraryRoute } from './design/library/route.js';
import { compressPhoto } from './photo-compress.js';
import { putImage, serveImage } from './images.js';
import { shortName } from './util.js';
import DEMO_HTML from '../templates/demo.html';
import APP_HTML from './dashboard/app.html';
import APP_CSS from './dashboard/app.css';
import APP_JS from './dashboard/app.js.txt';
import LOGIN_HTML from './dashboard/login.html';
import S_EDGE from '../static/paper-edge.png';
import S_TAPE_A from '../static/tape-a.png';
import S_TAPE_B from '../static/tape-b.png';
import S_FOUNDER from '../static/founder.jpg';
import S_LOGO from '../static/agency-logo.webp';
import S_SOC_instagram_white from '../static/social-instagram-white.png';
import S_SOC_instagram_dark from '../static/social-instagram-dark.png';
import S_SOC_tiktok_white from '../static/social-tiktok-white.png';
import S_SOC_tiktok_dark from '../static/social-tiktok-dark.png';
import S_SOC_x_white from '../static/social-x-white.png';
import S_SOC_x_dark from '../static/social-x-dark.png';
import S_SOC_facebook_white from '../static/social-facebook-white.png';
import S_SOC_facebook_dark from '../static/social-facebook-dark.png';
import S_SOC_pinterest_white from '../static/social-pinterest-white.png';
import S_SOC_pinterest_dark from '../static/social-pinterest-dark.png';
import S_SOC_youtube_white from '../static/social-youtube-white.png';
import S_SOC_youtube_dark from '../static/social-youtube-dark.png';
import S_ICON from '../static/agency-icon.png';
import S_LOCK from '../static/agency-lockup.webp';

import S_FONT_HAND from '../static/fonts/nothing-you-could-do.woff2';
import S_FONT_SIGN from '../static/fonts/homemade-apple.woff2';
const STATIC = { 'fonts/nothing-you-could-do.woff2': [S_FONT_HAND, 'font/woff2'], 'fonts/homemade-apple.woff2': [S_FONT_SIGN, 'font/woff2'], 'social-instagram-white.png': [S_SOC_instagram_white, 'image/png'], 'social-instagram-dark.png': [S_SOC_instagram_dark, 'image/png'], 'social-tiktok-white.png': [S_SOC_tiktok_white, 'image/png'], 'social-tiktok-dark.png': [S_SOC_tiktok_dark, 'image/png'], 'social-x-white.png': [S_SOC_x_white, 'image/png'], 'social-x-dark.png': [S_SOC_x_dark, 'image/png'], 'social-facebook-white.png': [S_SOC_facebook_white, 'image/png'], 'social-facebook-dark.png': [S_SOC_facebook_dark, 'image/png'], 'social-pinterest-white.png': [S_SOC_pinterest_white, 'image/png'], 'social-pinterest-dark.png': [S_SOC_pinterest_dark, 'image/png'], 'social-youtube-white.png': [S_SOC_youtube_white, 'image/png'], 'social-youtube-dark.png': [S_SOC_youtube_dark, 'image/png'], 'paper-edge.png': [S_EDGE, 'image/png'], 'tape-a.png': [S_TAPE_A, 'image/png'], 'tape-b.png': [S_TAPE_B, 'image/png'], 'founder.jpg': [S_FOUNDER, 'image/jpeg'], 'agency-logo.webp': [S_LOGO, 'image/webp'], 'agency-icon.png': [S_ICON, 'image/png'], 'agency-lockup.webp': [S_LOCK, 'image/webp'] };
// v224: stored gift pages keep the headshot URL they were published with. Point the old bare
// /static/founder.jpg at the cache-busted URL on serve so browsers fetch the sharper 800x800 photo.
// Response-only: nothing stored in KV is changed.
// t57 v225: stored gift pages (rendered before v225) get the v225 viewer / logo / calendar fixes at serve time; the stored HTML is not changed.
export const V225_PATCH = '<style id="v225-fix">.viewer header{z-index:20}.viewer .x{width:44px!important;height:44px!important;min-width:44px;min-height:44px;position:relative;z-index:21;touch-action:manipulation;-webkit-tap-highlight-color:transparent}.viewer .x svg{pointer-events:none}.viewer .x::after{content:"";position:absolute;inset:-8px;border-radius:50%}.lockup .lg:not(.agency-logo){height:calc(var(--lg-h,26px)*1.12);object-position:center}</style><script id="v225-fix-js">(function(){try{var d=document.getElementById("viewer"),x=document.getElementById("v-close");if(d&&x){var shut=0,c=function(e){if(e){e.preventDefault();e.stopPropagation()}if(d.open){d.close();shut=Date.now()}};x.addEventListener("pointerup",c);x.addEventListener("click",c);d.addEventListener("click",function(e){if(e.target===d)c(e)});document.addEventListener("click",function(e){if(Date.now()-shut<450&&e.target.closest&&e.target.closest(".camp")){e.preventDefault();e.stopPropagation()}},true)}var SM={a:1,an:1,the:1,and:1,but:1,or:1,nor:1,"for":1,so:1,yet:1,on:1,at:1,to:1,by:1,of:1,"in":1,"with":1,as:1,vs:1,via:1,per:1,from:1,into:1,off:1,up:1};var tc=function(t){var f=1,b=0;return String(t).replace(/([:!?.\u2014\u2013]\s*)|([A-Za-z\u00C0-\u00FF][A-Za-z\u00C0-\u00FF0-9\u2019\x27]*)/g,function(m,p,w){if(p){b=1;return m}var o=/[A-Z]/.test(w.slice(1))||/\d/.test(w)?w:(!f&&!b&&SM[w.toLowerCase()]?w.toLowerCase():w.charAt(0).toUpperCase()+w.slice(1).toLowerCase());f=0;b=0;return o})};document.querySelectorAll(".camp[data-title]").forEach(function(el){el.setAttribute("data-title",tc(el.getAttribute("data-title")));var t=el.querySelector(".pl-txt b")||el.querySelector(".tt");if(t){var n=t.lastChild;if(n&&n.nodeType===3)n.nodeValue=tc(n.nodeValue)}});document.querySelectorAll(".lockup img.lg:not(.agency-logo)").forEach(function(im){var u=im.getAttribute("src");if(!u||u.indexOf("data:")===0)return;fetch(u).then(function(r){if(!/svg/.test(r.headers.get("content-type")||"")&&!/\.svg(\?|$)/i.test(u))return null;return r.text()}).then(function(t){if(!t)return;var bx=document.createElement("div");bx.style.cssText="position:absolute;left:-9999px;top:0;width:800px;visibility:hidden";bx.innerHTML=t;document.body.appendChild(bx);var sv=bx.querySelector("svg");if(sv){var b=sv.getBBox();if(b&&b.width>2&&b.height>2){var q=Math.max(b.width,b.height)*.01;sv.setAttribute("viewBox",[b.x-q,b.y-q,b.width+2*q,b.height+2*q].join(" "));sv.setAttribute("height","100");sv.setAttribute("width",String(Math.round(100*(b.width+2*q)/(b.height+2*q))));sv.removeAttribute("style");sv.setAttribute("xmlns","http://www.w3.org/2000/svg");im.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(sv.outerHTML)}}bx.remove()}).catch(function(){})})}catch(e){}})();<\/script>';
export const patchV225 = (s) => { const h = String(s || ''); if (h.indexOf("pointerup',vClose") >= 0 || h.indexOf('v225-fix') >= 0 || h.indexOf('</body>') < 0) return h; const i = h.lastIndexOf('</body>'); return h.slice(0, i) + V225_PATCH + h.slice(i); };
import { patchV226, patchV227, patchV228 } from './viewer-patch.js';
import { patchRoi } from './roi.js';
import { stripArrowIcons } from './no-arrows.js'; // t57 v230
export { V226_PATCH, patchV226, V227_CSS, V227_SHIM, patchV227, V228_CSS, V228_JS, patchV228 } from './viewer-patch.js';
const bustHeadshot = (s) => String(s || '').replace(/(src=(["']))\/static\/founder\.jpg\2/g, '$1/static/founder.jpg?v=224$2');
const pageKey = (slug) => 'page:' + slug;
const DEFAULT_BULLETS = ['Your new 4 step pop up sequence', 'Your new 8 email welcome series', 'Your next 15 campaigns for {month}'];

export default {
  // Cron (every minute): keeps a Generate run moving if the dashboard tab was closed.
  async scheduled(event, env, ctx) { ctx.waitUntil(tickJobs(env).catch(e => console.error('tick', e && e.message || e))); },
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const host = url.hostname.toLowerCase();
    const domain = env.GIFT_DOMAIN || 'yourdomain.com';
    // never handle the marketing site (apex / www): pass straight through to its origin (Pages)
    if (host === domain || host === 'www.' + domain) return fetch(req);
    if (url.pathname.startsWith('/static/')) {
      const s = STATIC[url.pathname.slice(8)];
      return s ? new Response(s[0], { headers: { 'content-type': s[1], 'cache-control': 'public, max-age=604800' } }) : new Response('Not found', { status: 404 });
    }
    if (url.pathname.startsWith('/a/')) return serveImage(env, url.pathname.slice(3));
    if (url.pathname.startsWith('/ref/')) return serveRef(env, url.pathname);
    if (url.pathname === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain' } });
    const isApp = host === (env.APP_HOST || 'app.' + domain) || host.endsWith('.workers.dev');
    try {
      if (isApp) return await app(req, env, ctx, url);
      if (host.endsWith('.' + domain)) return await gift(req, env, ctx, url, host.slice(0, -(domain.length + 1)));
      return new Response('Not found', { status: 404 });
    } catch (e) {
      console.error(e && e.stack || e);
      return url.pathname.startsWith('/api/') ? json({ error: String(e && e.message || e) }, 500) : html(`<p style="font:16px system-ui;padding:40px">Something went wrong: ${esc(e && e.message || e)}</p>`, 500);
    }
  },
};

// ---------------- gift pages ----------------
// Pages that existed before the platform (served by their own Worker). Used only while the platform has no live page for that slug.
async function gift(req, env, ctx, url, slug) {
  if (url.pathname === '/api/track' && req.method === 'POST') return track(req, env, ctx, slug);
  if (url.pathname === '/demo' || url.pathname === '/demo/') {
    const p = await getBySlug(env, slug);
    if (!p || !(await env.KV.get(pageKey(slug)))) return notFound();
    return html(DEMO_HTML.replace('__TITLE__', esc(p.brand_name + ' Special Package')).replace('__FAVICON__', esc(p.theme?.favicon || '/static/agency-icon.png')));
  }
  if (url.pathname !== '/' && url.pathname !== '/index.html') return notFound();
  const p = await getBySlug(env, slug);
  const pv = url.searchParams.get('preview');
  const { validPreview, isOwner } = await resolveGiftOwner(env, req, pv);
  const page = await env.KV.get(pageKey(slug));
  const kind = giftAccess({ prospect: p, hasKvPage: !!page, isOwner });
  if (kind === 'not_found') return notFound();
  const h = { 'cache-control': 'no-cache', 'referrer-policy': 'strict-origin-when-cross-origin' };
  // the owner's 'Copy preview link': marks this device as the owner's for 400 days, so it is never counted
  const cookies = [];
  if (validPreview) { h['set-cookie'] = ownerCookieHeader(env, pv, url.hostname); }
  // Owner / preview always renders live from the DB (including Draft) with tracking off.
  if (kind === 'preview') return html(renderPage(p, { preview: true }), 200, h);
  // t382u: hand out the page-fetch token. It records when the HTML was fetched and whether the fetcher looked like a bot
  // or a data-centre network; the beacon must present it, so a link-preview fetch can never later pass as a human.
  // A valid, same-class token from the last 12h is kept so a second tab does not shorten the first tab's page age.
  const fetchedBy = classifyOpen({ ua: req.headers.get('user-agent') || '', cf: req.cf || {}, body: { vid: 'aaaaaaaaaaaa' } });
  const flag = /^(bot_ua|verified_bot|bot_score|datacenter_asn)$/.test(fetchedBy) ? 'd' : 'h';
  const have = await readViewToken(env, req, slug);
  if (!(have.valid && have.flag === flag && Date.now() - have.ts < 12 * 3600e3)) {
    cookies.push(viewCookieHeader(await issueViewToken(env, slug, flag)));
  }
  const out = html(stripArrowIcons(patchRoi(patchV228(patchV227(patchV226(patchV225(bustHeadshot(upgradeTracker(page)))))), p)), 200, h); // t57 v230: no arrow icons in buttons + same ROI calculator + copy on every stored page
  for (const c of cookies) out.headers.append('set-cookie', c);
  return out;
}
// prospects carry the raw job/lease columns; the dashboard gets the summary instead
const clean = (p) => { if (!p) return p; const { gen_job, gen_lease, ...rest } = p; return rest; };
function seedCalendar(d, products) {
  const [y, mo] = String(d.calendar_month || '').split('-').map(Number);
  return planCalendar({ year: y, month: mo, brief: d.brief || '', notes: d.personal_notes || '', brand: d.brand_name || '', products }).campaigns;
}
const notFound = () => html(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Not found</title><div style="font:17px/1.5 system-ui;max-width:520px;margin:18vh auto;padding:0 24px;color:#081c43"><img src="/static/agency-logo.webp" alt="YOUR_AGENCY_NAME" width="120"><p style="margin-top:28px">This page isn't available. If someone sent you a link, ask them for a fresh one.</p></div>`, 404);

// Opens = real human views only (t382u, see open-filter.js): hard bot signals, any data-centre / cloud / platform network,
// owner devices and networks, then PROOF of a person (>= ~10s visible AND trusted input AND sane screen) re-checked here
// against the page-fetch token. Anything else is stored as 'bot' / 'owner' / 'suspect' with the reason and never alerts.
// One open per visitor per gift; later visits are 'visit'. Slack and Close only ever receive a 'human' verdict.

async function track(req, env, ctx, slug) {
  const p = await env.DB.prepare('SELECT * FROM prospects WHERE slug=?').bind(slug).first();
  if (!p) return new Response(null, { status: 204 });
  let body = {}; try { body = JSON.parse(await req.text()); } catch (e) { }
  const ua = req.headers.get('user-agent') || '';
  const cf = req.cf || {};
  const shared = Math.max(Date.parse(p.sent_at || '') || 0, Date.parse(p.published_at || '') || 0);
  const decision = decideOpen({
    ua, cf, body,
    owner: { authed: await isAuthed(env, req), cookie: await hasOwnerCookie(env, req), network: await isOwnerIp(env, req) },
    view: await readViewToken(env, req, slug),
    sinceShareMs: shared ? Date.now() - shared : null,
  });
  const why = decision.reason || '';
  const data = JSON.stringify(eventPayload({ ua, cf, body, reason: why, decision }));
  if (why) {
    const visitor = String(body.vid || '').slice(0, 40) || null;
    await env.DB.prepare('INSERT INTO events (prospect_id, type, ts, data, country, city, visitor) VALUES (?,?,?,?,?,?,?)').bind(p.id, suppressedType(why), now(), data, cf.country || null, cf.city || null, visitor).run();
    return new Response(null, { status: 204, headers: { 'x-ignored': why } });
  }
  let type = String(body.event || 'event').slice(0, 40).replace(/[^a-z0-9_]/gi, '');
  const visitor = String(body.vid).slice(0, 40);
  let ping = '';
  if (type === 'open') {
    const prev = await env.DB.prepare("SELECT MAX(ts) AS last FROM events WHERE prospect_id=? AND visitor=?").bind(p.id, visitor).first();
    const hadOpen = await env.DB.prepare("SELECT 1 AS x FROM events WHERE prospect_id=? AND visitor=? AND type='open' LIMIT 1").bind(p.id, visitor).first();
    if (hadOpen) { type = 'visit'; if (prev && prev.last && Date.now() - Date.parse(prev.last) > 30 * 60e3) ping = 'back'; }
    else ping = 'first';
  }
  await env.DB.prepare('INSERT INTO events (prospect_id, type, ts, data, country, city, visitor) VALUES (?,?,?,?,?,?,?)').bind(p.id, type, now(), data, cf.country || null, cf.city || null, visitor).run();
  const giftUrl = `https://${p.slug}.${env.GIFT_DOMAIN || 'yourdomain.com'}/`;
  if (type === 'open' || type === 'visit') {
    const opens = await env.DB.prepare("SELECT COUNT(*) AS n, MIN(ts) AS first, MAX(ts) AS last FROM events WHERE prospect_id=? AND type='open'").bind(p.id).first();
    const visitCount = Number(opens?.n || 0) || 1;
    const firstOpen = opens?.first || now();
    const lastOpen = opens?.last || now();
    // Draft pages (and owner-filtered traffic already excluded) stay in Draft so a public test URL like Graza is not flipped.
    const canOpen = p.status === 'sent' || p.status === 'ready' || p.status === 'opened';
    const nextStatus = (canOpen && !p.is_test) ? 'opened' : p.status;
    await env.DB.prepare('UPDATE prospects SET open_count=?, first_opened_at=coalesce(first_opened_at, ?), last_opened_at=?, status=?, updated_at=? WHERE id=?')
      .bind(visitCount, firstOpen, lastOpen, nextStatus, now(), p.id).run();
    p.open_count = visitCount;
    p.status = nextStatus;
    if (ping) {
      const lastSlack = p.last_slack_at ? Date.parse(p.last_slack_at) : 0;
      const slackOk = ping === 'first' || !lastSlack || (Date.now() - lastSlack > 30 * 60e3);
      if (slackOk) {
        ctx.waitUntil((async () => {
          await notifySlackOpen(env, p, { visitCount, first: ping === 'first', city: cf.city, country: cf.country, giftUrl, verdict: decision.verdict });
          await env.DB.prepare('UPDATE prospects SET last_slack_at=? WHERE id=?').bind(now(), p.id).run();
        })().catch(() => { }));
      }
      ctx.waitUntil(syncCloseOpen(env, p, { visitCount, giftUrl, calendly: false, verdict: decision.verdict }).catch(() => { }));
    }
  }
  if (type === 'cta_calendly_open' || type === 'cta_book') {
    ctx.waitUntil(syncCloseOpen(env, p, { visitCount: p.open_count || 1, giftUrl, calendly: true, verdict: decision.verdict }).catch(() => { }));
  }
  return new Response(null, { status: 204, headers: { 'x-counted': type } });
}

async function syncCloseOpen(env, p, opts) {
  if (!opts || opts.verdict !== 'human') return { skipped: 'not_human' }; // t382u: central guard, nothing reaches Close without a human verdict
  let leadId = p.close_lead_id;
  if (!leadId && env.CLOSE_API_KEY) leadId = await findCloseLeadId(env, p.prospect_email || p.email);
  if (leadId && leadId !== p.close_lead_id) await env.DB.prepare('UPDATE prospects SET close_lead_id=? WHERE id=?').bind(leadId, p.id).run();
  if (!leadId) return;
  return postCloseNote(env, leadId, openNoteText(p, opts));
}

async function closeWebhook(req, env, ctx) {
  if (req.method === 'GET' || req.method === 'HEAD') return json({ ok: true, endpoint: '/api/webhooks/close' });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const raw = await req.text();
  if (!(await verifyCloseSignature(req, raw, env))) return json({ error: 'invalid signature' }, 401);
  let payload = {}; try { payload = raw ? JSON.parse(raw) : {}; } catch { return json({ error: 'invalid json' }, 400); }
  const ev = outgoingEmailsFromClose(payload);
  if (!ev.looksEmail || !ev.outgoing || !ev.notDraft) return json({ ok: true, ignored: true, reason: 'not an outgoing email' });
  if (!ev.emails.length && !ev.leadId) return json({ ok: true, ignored: true, reason: 'no recipients' });
  if (ev.activityId) {
    // t57 v246: exact id match. The old LIKE pattern ('%"id":"' + a 48-character Close id + '"%') is 57 characters and D1 refuses patterns over 50 ('LIKE or GLOB pattern too complex'), so every webhook with an activity id returned 500.
    const dup = await env.DB.prepare("SELECT 1 AS x FROM events WHERE type IN ('close_sent','close_followup') AND CASE WHEN json_valid(data) THEN json_extract(data,'$.id') END = ? LIMIT 1").bind(String(ev.activityId)).first();
    if (dup) return json({ ok: true, duplicate: true });
  }
  const row = await findProspectForEmails(env, ev.emails, ev.leadId);
  if (!row) return json({ ok: true, matched: false });
  const p = decode(row);
  const ts = ev.date || now();
  const alreadySent = p.status === 'sent' || p.status === 'opened' || p.sent_at;
  const patch = {};
  if (ev.leadId && !p.close_lead_id) patch.close_lead_id = ev.leadId;
  if (!alreadySent) {
    patch.status = p.status === 'opened' ? 'opened' : 'sent';
    patch.sent_at = ts;
    patch.sent_via = p.sent_via || 'Close';
    patch.followup_count = 0;
  } else {
    patch.followup_count = Number(p.followup_count || 0) + 1;
    patch.last_followup_at = ts;
  }
  await updateProspect(env, p.id, patch);
  await env.DB.prepare('INSERT INTO events (prospect_id, type, ts, data) VALUES (?,?,?,?)')
    .bind(p.id, alreadySent ? 'close_followup' : 'close_sent', now(), JSON.stringify({ id: ev.activityId, emails: ev.emails, lead_id: ev.leadId || p.close_lead_id })).run();
  return json({ ok: true, matched: p.slug, status: alreadySent ? 'followup' : 'sent', followup_count: patch.followup_count });
}


// ---------------- dashboard ----------------
async function app(req, env, ctx, url) {
  const path = url.pathname, method = req.method;
  if (path === '/api/webhooks/close') return closeWebhook(req, env, ctx);
  if (path === '/api/health') return json({ ok: true, service: 'd100-gifts', time: now() });
  if (path.startsWith('/design/') || path === '/free-design' || path === '/free-design/' || path.startsWith('/api/free-design')) { const fd = await freeDesignRoute(req, env, ctx, url); if (fd) return fd; } // t57 fd1: public page + API-key routes (checks auth itself)
  if (path.startsWith('/api/design/library')) return libraryRoute(req, env, ctx); // owner-only (checks the session itself); preview-only design library, KV-only writes
  if (path === '/login') {
    if (method === 'POST') {
      const form = await req.formData();
      if (await checkPassword(env, form.get('password'))) {
        ctx.waitUntil(markOwnerIp(env, req));
        const headers = new Headers({ location: '/' });
        headers.append('set-cookie', cookieHeader(env, await makeSession(env), 30 * 86400, url.hostname));
        headers.append('set-cookie', ownerCookieHeader(env, await ownerToken(env), url.hostname));
        return new Response(null, { status: 303, headers });
      }
      return html(LOGIN_HTML.replace('<!--ERR-->', '<p class="err" role="alert">That password didn\'t match.</p>'), 401);
    }
    return html(LOGIN_HTML);
  }
  if (path === '/logout') {
    const headers = new Headers({ location: '/login' });
    headers.append('set-cookie', cookieHeader(env, '', 0, url.hostname));
    headers.append('set-cookie', ownerCookieHeader(env, '', url.hostname).replace(/Max-Age=\d+/, 'Max-Age=0'));
    return new Response(null, { status: 303, headers });
  }
  if (!(await isAuthed(env, req))) return path.startsWith('/api/') ? json({ error: 'auth' }, 401) : new Response(null, { status: 303, headers: { location: '/login' } });
  // every signed-in request keeps this network marked as the owner's (t382u), so his own devices never count as prospects
  ctx.waitUntil(touchOwnerIp(env, req).catch(() => { }));

  if (path === '/' || path === '/index.html') ctx.waitUntil(markOwnerIp(env, req)); // keep his current network excluded while he uses the dashboard
  if (path === '/' || path === '/index.html') return html(APP_HTML.replace('/*CSS*/', () => APP_CSS).replace('/*JS*/', () => APP_JS.replace('__GIFT_DOMAIN__', env.GIFT_DOMAIN || 'yourdomain.com')));
  let m;
  if ((m = path.match(/^\/p\/([a-z0-9]+)$/))) { const p = await getProspect(env, m[1]); if (!p) return notFound(); return html(renderPage(p, { preview: true })); }

  if (path === '/api/stats' && method === 'GET') return json({ ...(await spendStats(env)), integrations: integrationsStatus(env) });
  if (path === '/api/integrations' && method === 'GET') return json(integrationsStatus(env));
  if (path === '/api/prospects' && method === 'GET') return json({ prospects: await (async () => { await ensureGenCols(env); return (await listProspects(env)).filter((x) => x.package_type !== 'free_design'); /* t57 fd1: free-design rows are not gifts */ })(), domain: env.GIFT_DOMAIN || 'yourdomain.com' });
  if (path === '/api/prospects' && method === 'POST') {
    const d = await req.json();
    if (!d.brand_name || !d.first_name) return json({ error: 'First name and brand name are required' }, 400);
    // t444u: what the gift includes. Lives in the existing gen_opts JSON column (no migration); absent = 'full'.
    if (d.package_type !== undefined && d.package_type !== null && !PACKAGE_TYPES.includes(d.package_type)) return json({ error: 'package_type must be one of ' + PACKAGE_TYPES.join(', ') }, 400);
    { const pt = normalizePackageType(d.package_type); delete d.package_type; await ensureGenCols(env); d.gen_opts = { ...(d.gen_opts && typeof d.gen_opts === 'object' ? d.gen_opts : {}), package_type: pt }; }
    if (d.website_url) d.website_url = normalizeUrl(d.website_url);
    if (!d.calendar_month) { const n = new Date(); n.setUTCMonth(n.getUTCMonth() + 1); d.calendar_month = n.toISOString().slice(0, 7); }
    if (!Array.isArray(d.bullets)) d.bullets = DEFAULT_BULLETS;
    if (d.prospect_email && !d.email) d.email = d.prospect_email;
    if (d.email && !d.prospect_email) d.prospect_email = d.email;
    d.status = d.status || 'draft';
    d.designs = { popup: [null, null, null, null], welcome: Array(8).fill(null) }; d.samples = {};
    d.campaigns = seedCalendar(d, []); // brief-driven from the start; Generate refines it with the scraped brand + ICP
    const lead_id = d.lead_id; delete d.lead_id;
    const created = await createProspect(env, d);
    if (lead_id) { await ensureLeads(env); await linkLeadToProspect(env, lead_id, created.id); }
    return json({ prospect: created });
  }
  if (path.startsWith('/api/leads')) { await ensureLeads(env); const r = await leadsApi(req, env, url, path, method); if (r) return r; }
  if ((m = path.match(/^\/api\/prospects\/([a-z0-9]+)(\/[a-z-]+)?$/))) {
    const id = m[1], action = m[2] || '';
    const p = await getProspect(env, id);
    if (!p) return json({ error: 'not found' }, 404);
    const origin = url.origin;
    if (!action && method === 'GET') return json({ prospect: withNoteDefault(clean(p)), job: jobSummary(await getJob(env, id), p), events: await eventsFor(env, id), live: !!(await env.KV.get(pageKey(p.slug))), domain: env.GIFT_DOMAIN || 'yourdomain.com' });
    if (!action && method === 'PATCH') {
      const d = await req.json();
      if (d.website_url) d.website_url = normalizeUrl(d.website_url);
      if (d.prospect_email && !d.email) d.email = d.prospect_email;
      if (d.email && d.prospect_email === undefined) d.prospect_email = d.email;
      const oldSlug = p.slug;
      await updateProspect(env, id, d);
      const q = await getProspect(env, id);
      if (q.slug !== oldSlug) { const live = await env.KV.get(pageKey(oldSlug)); if (live) { await env.KV.delete(pageKey(oldSlug)); await env.KV.put(pageKey(q.slug), renderPage(q)); } }
      return json({ prospect: q });
    }
    if (!action && method === 'DELETE') {
      await env.KV.delete(pageKey(p.slug));
      await env.DB.batch([env.DB.prepare('DELETE FROM events WHERE prospect_id=?').bind(id), env.DB.prepare('DELETE FROM prospects WHERE id=?').bind(id)]);
      await ensureLeads(env); await env.DB.prepare("UPDATE lead_backlog SET prospect_id=NULL, status='queued', updated_at=? WHERE prospect_id=?").bind(now(), id).run();
      return json({ ok: true });
    }
    if (action === '/scrape' && method === 'POST') {
      if (!p.website_url) return json({ error: 'Add the website URL first' }, 400);
      await applyScrape(env, p);
      return json({ prospect: await getProspect(env, id) });
    }
    // ---- Generate: explicit button -> step-by-step run with per-stage status ----
    if (action === '/gen' && method === 'GET') { const job = await getJob(env, id); return json({ job: jobSummary(job, p), prospect: clean(p) }); }
    if (action === '/gen-start' && method === 'POST') {
      if (!p.website_url) return json({ error: 'Add their website first' }, 400);
      if (!p.prospect_photo) return json({ error: 'Add their photo first' }, 400);
      const body = await req.json().catch(() => ({}));
      // v258 (the owner t594u): Generate / Regenerate is always a top-down rebuild (rescrape + every saved cache cleared); the client no longer chooses
      const pt = packageTypeOf(p);
      try { const job = await startJob(env, id, { fresh: pt !== 'free_design', rescrape: true, package_type: pt }); return json({ job: jobSummary(job, await getProspect(env, id)) }); }
      catch (e) { return json({ error: String(e && e.message || e) }, 500); }
    }
    if (action === '/gen-retry' && method === 'POST') { const job = await retryJob(env, id); return json({ job: jobSummary(job, p) }); }
    if (action === '/gen-stop' && method === 'POST') { const job = await stopJob(env, id); return json({ job: jobSummary(job, p) }); }
    if (action === '/gen-step' && method === 'POST') {
      const out = await runNext(env, id, { origin });
      const q = await getProspect(env, id);
      return json({ job: jobSummary(out.job, q), ran: !!out.ran, locked: !!out.locked, prospect: clean(q) });
    }
    if (action === '/note' && method === 'POST') {
      const body = await req.json().catch(() => ({}));
      const c = ctxOf(p);
      const note = body.ai ? await generateNote(env, p, c) : defaultNote(p, c); // templated by default; AI line only on explicit request
      await updateProspect(env, id, { note });
      return json({ note });
    }
    if (action === '/campaigns' && method === 'POST') {
      const body = await req.json().catch(() => ({}));
      const month = body.month || p.calendar_month;
      const [y, mo] = month.split('-').map(Number);
      const fresh = seedCalendar({ ...p, calendar_month: month }, (p.theme?.products || []).filter(x => !x.hidden).map(x => shortName(x.title)));
      await updateProspect(env, id, { calendar_month: month, campaigns: fresh });
      return json({ prospect: await getProspect(env, id) });
    }
    if (action === '/upload' && (method === 'POST' || method === 'DELETE')) {
      const slot = url.searchParams.get('slot') || '';
      let u = null; let photoInfo = null;
      if (method === 'POST') {
        let ct = (req.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
        const okType = /^image\//.test(ct) || /woff2?/.test(ct) || ct === 'font/ttf' || ct === 'font/otf' || ct === 'application/octet-stream';
        if (!okType) return json({ error: 'images or fonts only' }, 400);
        let buf = await req.arrayBuffer();
        if (buf.byteLength > 6_000_000) return json({ error: 'file too large (6 MB max)' }, 400);
        let photoInfo = null;
        if (slot === 'photo') { const c = await compressPhoto(env, buf, ct); photoInfo = c.info; buf = c.buf; ct = c.ct; }
        u = await putImage(env, buf, ct);
      }
      if (method === 'POST' && (url.searchParams.get('store') === '1' || slot === 'asset' || slot === 'font')) {
        return json({ url: u });
      }
      const patch = {};
      if (slot === 'photo') patch.prospect_photo = u;
      else if (slot === 'logo') { patch.theme = { ...(p.theme || {}), logo: u }; }
      else {
        const [kind, n] = slot.split('-'); const i = +n - 1;
        if (kind === 'popup' || kind === 'welcome' || kind === 'campaign') return json({ error: 'Design uploads are retired: every design is generated. Photo and logo uploads still work.' }, 400); // v262
        else return json({ error: 'unknown slot' }, 400);
      }
      await updateProspect(env, id, patch);
      return json({ url: u, prospect: await getProspect(env, id), ...(photoInfo ? { photo: photoInfo } : {}) });
    }
    if (action === '/push-to-close' && method === 'POST') {
      await ensureLeads(env);
      const lead = await leadForProspect(env, p);
      try {
        const out = await pushProspectToClose(env, p, lead);
        if (out.close_lead_id !== p.close_lead_id) await updateProspect(env, id, { close_lead_id: out.close_lead_id });
        if (lead && !lead.prospect_id) await linkLeadToProspect(env, lead.id, id);
        await env.DB.prepare('INSERT INTO events (prospect_id, type, ts, data) VALUES (?,?,?,?)').bind(id, 'close_push', now(), JSON.stringify({ lead_id: out.close_lead_id, created_lead: out.created_lead, created_opportunity: out.created_opportunity })).run();
        return json({ ...out, prospect: await getProspect(env, id) });
      } catch (e) { return json({ error: String(e && e.message || e) }, e && e.status === 400 ? 400 : 502); }
    }
    if (action === '/preview-link' && method === 'POST') return json({ url: `https://${p.slug}.${env.GIFT_DOMAIN || 'yourdomain.com'}/?preview=${await ownerToken(env)}` });
    if (action === '/reset-stats' && method === 'POST') { await env.DB.prepare('DELETE FROM events WHERE prospect_id=?').bind(id).run(); return json({ ok: true, prospect: await getProspect(env, id) }); }
    if (action === '/ready' && method === 'POST') {
      const body = await req.json().catch(() => ({}));
      const patch = {};
      if (body.loom_url !== undefined) patch.loom_url = body.loom_url;
      if (p.status !== 'sent' && p.status !== 'opened') patch.status = 'ready';
      await updateProspect(env, id, patch);
      const q = await getProspect(env, id);
      await env.KV.put(pageKey(q.slug), renderPage(q));
      await env.DB.prepare('UPDATE prospects SET published_at=coalesce(published_at, ?) WHERE id=?').bind(now(), id).run();
      return json({ prospect: await getProspect(env, id), url: `https://${q.slug}.${env.GIFT_DOMAIN || 'yourdomain.com'}/`, live: true });
    }
    if (action === '/publish' && method === 'POST') {
      // Keep the page live. From Draft, this is the same as Mark Ready. Never downgrade Sent/Opened.
      const nextStatus = (p.status === 'sent' || p.status === 'opened') ? p.status : 'ready';
      await updateProspect(env, id, { status: nextStatus });
      const q = await getProspect(env, id);
      await env.KV.put(pageKey(q.slug), renderPage(q));
      await env.DB.prepare('UPDATE prospects SET published_at=coalesce(published_at, ?) WHERE id=?').bind(now(), id).run();
      return json({ prospect: await getProspect(env, id), url: `https://${q.slug}.${env.GIFT_DOMAIN || 'yourdomain.com'}/` });
    }
    if (action === '/unpublish' && method === 'POST') {
      // Move back to Draft: take the public page down, keep designs/brief/Loom/Close link.
      await env.KV.delete(pageKey(p.slug));
      await updateProspect(env, id, { status: 'draft', sent_at: null, sent_via: null });
      await env.DB.prepare('UPDATE prospects SET published_at=NULL WHERE id=?').bind(id).run();
      return json({ prospect: await getProspect(env, id) });
    }
  }
  if (path === '/api/republish' && method === 'POST') {
    const { results } = await env.DB.prepare("SELECT id FROM prospects WHERE status IN ('ready','sent')").all();
    for (const r of results) { const p = await getProspect(env, r.id); await env.KV.put(pageKey(p.slug), renderPage(p)); }
    return json({ republished: results.length });
  }
  return json({ error: 'not found' }, 404);
}

// ---------------- Prospect List (lead backlog) ----------------
let leadsReady = false;
async function ensureLeads(env) {
  if (leadsReady) return;
  await env.DB.prepare(LEADS_DDL).run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS lead_backlog_prospect ON lead_backlog (prospect_id)').run();
  leadsReady = true;
}
async function leadsApi(req, env, url, path, method) {
  if (path === '/api/leads' && method === 'GET') return json({ leads: await listLeads(env) });
  if (path === '/api/leads' && method === 'POST') {
    const d = await req.json().catch(() => ({}));
    const l = cleanLead(d);
    if (!l.brand_name && !l.website_url && !l.email) return json({ error: 'Add at least a brand, website or email' }, 400);
    const r = await insertLeads(env, [l]);
    if (!r.imported) return json({ error: 'That brand is already on your Prospect List (same website or email)', skipped: 1 }, 409);
    return json({ lead: await getLead(env, r.ids[0]), imported: 1, skipped: 0 });
  }
  if (path === '/api/leads/import' && method === 'POST') {
    const ct = req.headers.get('content-type') || '';
    let input;
    if (/text\/csv|text\/plain/.test(ct)) input = { csv: await req.text() };
    else { const b = await req.json().catch(() => ({})); input = Array.isArray(b) ? { rows: b } : { csv: b.csv, rows: b.rows || b.leads }; }
    const { leads, columns } = leadsFromInput(input);
    if (!leads.length) return json({ error: 'No rows found. Include a header row with Brand, Website, Name or Email.', columns }, 400);
    if (leads.length > 5000) return json({ error: 'Import up to 5,000 rows at a time' }, 400);
    const r = await insertLeads(env, leads);
    return json({ imported: r.imported, skipped: r.skipped, total: leads.length, columns });
  }
  const m = path.match(/^\/api\/leads\/([a-z0-9]+)$/);
  if (m) {
    const lead = await getLead(env, m[1]);
    if (!lead) return json({ error: 'not found' }, 404);
    if (method === 'PATCH') { const d = await req.json().catch(() => ({})); return json({ lead: await updateLead(env, m[1], d) }); }
    if (method === 'DELETE') { await env.DB.prepare('DELETE FROM lead_backlog WHERE id=?').bind(m[1]).run(); return json({ ok: true }); }
    if (method === 'GET') return json({ lead });
  }
  return null;
}

