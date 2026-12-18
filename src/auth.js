// Password login -> signed session cookie (HMAC-SHA256). The cookie is set on the parent domain so gift pages
// can tell it's the owner viewing and skip open tracking.
const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function key(secret) { return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']); }
async function sign(secret, data) { return b64u(await crypto.subtle.sign('HMAC', await key(secret), enc.encode(data))); }
export const COOKIE = 'hg_session';
export async function makeSession(env, days = 30) {
  const payload = b64u(enc.encode(JSON.stringify({ exp: Date.now() + days * 864e5 })));
  return payload + '.' + await sign(env.SESSION_SECRET, payload);
}
export async function isAuthed(env, req) {
  if (!env.SESSION_SECRET) return false;
  const m = (req.headers.get('cookie') || '').match(new RegExp('(?:^|;\\s*)' + COOKIE + '=([^;]+)'));
  if (!m) return false;
  const [payload, sig] = m[1].split('.');
  if (!payload || !sig) return false;
  if (await sign(env.SESSION_SECRET, payload) !== sig) return false;
  try { const { exp } = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))); return exp > Date.now(); } catch (e) { return false; }
}
export function cookieHeader(env, value, maxAge, host = '') {
  // share the cookie with gift subdomains (so your own visits aren't tracked), but only when we're on that domain
  const cd = env.COOKIE_DOMAIN || '';
  const dom = cd && ('.' + host).endsWith(cd) ? `; Domain=${cd}` : '';
  return `${COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax${dom}`;
}
// ADMIN_PASSWORD_HASH = "pbkdf2-sha256$<iterations>$<salt b64>$<hash b64>" (preferred; see scripts/set-password.py).
// Falls back to a plaintext ADMIN_PASSWORD secret only when no hash is set.
const unb64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
function same(x, y) { if (x.length !== y.length) return false; let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]; return d === 0; }
export async function checkPassword(env, given) {
  const g = enc.encode(String(given || ''));
  if (env.ADMIN_PASSWORD_HASH) {
    const [alg, it, salt, hash] = String(env.ADMIN_PASSWORD_HASH).split('$');
    if (alg !== 'pbkdf2-sha256' || !hash) return false;
    const k = await crypto.subtle.importKey('raw', g, 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(salt), iterations: +it }, k, 256));
    return same(bits, unb64(hash));
  }
  const b = enc.encode(String(env.ADMIN_PASSWORD || ''));
  if (!b.length) return false;
  return same(new Uint8Array(await crypto.subtle.digest('SHA-256', g)), new Uint8Array(await crypto.subtle.digest('SHA-256', b)));
}

// ---- owner device + owner network: never counted as prospect views ----
export const OWNER_COOKIE = 'agency_owner';
export async function ownerToken(env) { return sign(env.SESSION_SECRET || 'x', 'agency_owner_v1'); }
export async function hasOwnerCookie(env, req) {
  const m = (req.headers.get('cookie') || '').match(new RegExp('(?:^|;\\s*)' + OWNER_COOKIE + '=([^;]+)'));
  return !!(m && env.SESSION_SECRET && m[1] === await ownerToken(env));
}
export function ownerCookieHeader(env, value, host = '') {
  const cd = env.COOKIE_DOMAIN || '';
  const dom = cd && ('.' + host).endsWith(cd) ? `; Domain=${cd}` : '';
  return `${OWNER_COOKIE}=${value}; Path=/; Max-Age=${400 * 86400}; Secure; SameSite=Lax${dom}`; // readable by page JS so it skips tracking client side too
}
// IPv6 is grouped by its /64 (one home network / one phone), IPv4 by the full address
function netOf(ip) {
  if (!ip.includes(':')) return ip;
  let [a, b = ''] = ip.split('::'); const A = a ? a.split(':') : [], B = b ? b.split(':') : [];
  const full = ip.includes('::') ? [...A, ...Array(8 - A.length - B.length).fill('0'), ...B] : A;
  return full.slice(0, 4).map(x => x.toLowerCase().replace(/^0+(?=.)/, '')).join(':') + '::/64';
}
export async function ipHash(env, ip) {
  if (!ip) return '';
  ip = netOf(ip);
  return b64u(await crypto.subtle.digest('SHA-256', enc.encode('ip:' + ip + (env.SESSION_SECRET || '')))).slice(0, 22);
}
export const OWNER_IP_TTL = 30 * 86400;
export async function markOwnerIp(env, req) {
  const h = await ipHash(env, req.headers.get('cf-connecting-ip') || '');
  if (h) await env.KV.put('owner_ip:' + h, '1', { expirationTtl: OWNER_IP_TTL });
}
export async function isOwnerIp(env, req) {
  const h = await ipHash(env, req.headers.get('cf-connecting-ip') || '');
  return !!(h && await env.KV.get('owner_ip:' + h));
}

// ---- page-fetch token (t382u): handed out with the gift HTML, checked when the beacon arrives ----
// d100_t = <ms since epoch, base36>.<flag>.<hmac>; flag 'h' = the HTML was fetched by what looked like a browser,
// 'd' = it was fetched by a bot UA / data-centre network / verified bot. The beacon must carry the cookie, so the server
// knows when the page was really handed out (the dwell the page claims cannot exceed that) and who fetched it.
export const VIEW_COOKIE = 'd100_t';
export async function issueViewToken(env, slug, flag = 'h', ts = Date.now()) {
  const t = ts.toString(36);
  return `${t}.${flag}.${await sign(env.SESSION_SECRET || 'x', `d100_view|${slug}|${t}|${flag}`)}`;
}
export function viewCookieHeader(token, host = '') {
  return `${VIEW_COOKIE}=${token}; Path=/; Max-Age=86400; Secure; HttpOnly; SameSite=Lax`;
}
export async function readViewToken(env, req, slug) {
  const m = (req.headers.get('cookie') || '').match(new RegExp('(?:^|;\\s*)' + VIEW_COOKIE + '=([^;]+)'));
  if (!m) return { valid: false, present: false };
  const [t, flag, sig] = m[1].split('.');
  if (!t || !flag || !sig || !/^[hd]$/.test(flag)) return { valid: false, present: true };
  const want = await sign(env.SESSION_SECRET || 'x', `d100_view|${slug}|${t}|${flag}`);
  if (want !== sig) return { valid: false, present: true };
  const ts = parseInt(t, 36);
  return Number.isFinite(ts) ? { valid: true, present: true, ts, flag } : { valid: false, present: true };
}
// Any authenticated dashboard use keeps that network marked as the owner's (throttled: one KV write per network per day).
export async function touchOwnerIp(env, req) {
  const h = await ipHash(env, req.headers.get('cf-connecting-ip') || '');
  if (!h) return;
  const k = 'owner_ip:' + h;
  const cur = await env.KV.getWithMetadata(k);
  const fresh = cur && cur.metadata && cur.metadata.t && Date.now() - cur.metadata.t < 864e5;
  if (!cur || !cur.value || !fresh) await env.KV.put(k, '1', { expirationTtl: OWNER_IP_TTL, metadata: { t: Date.now() } });
}
