// Images live in KV (R2 isn't enabled on this account). Keys are random, served at /a/<key>.
import { uid } from './util.js';
export async function putImage(env, bytes, contentType) {
  const key = 'img_' + uid(18);
  await env.KV.put(key, bytes, { metadata: { ct: contentType || 'application/octet-stream' } });
  return '/a/' + key;
}
export async function serveImage(env, key) {
  if (!/^img_[a-z0-9]+$/.test(key)) return new Response('Not found', { status: 404 });
  const { value, metadata } = await env.KV.getWithMetadata(key, { type: 'stream', cacheTtl: 86400 });
  if (!value) return new Response('Not found', { status: 404 });
  return new Response(value, { headers: { 'content-type': metadata?.ct || 'application/octet-stream', 'cache-control': 'public, max-age=31536000, immutable', 'access-control-allow-origin': '*' } });
}
export async function fetchImage(env, url) {
  const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 YOUR_AGENCY_NAMEGifts/1.0', accept: 'image/*,*/*' } });
  if (!r.ok) throw new Error('image ' + r.status);
  const ct = (r.headers.get('content-type') || '').split(';')[0];
  if (Number(r.headers.get('content-length')) > 5_000_000) { try { await r.body.cancel(); } catch (e) { } throw new Error('image too large'); } // t57 v246: refused before the body is read
  const buf = await r.arrayBuffer();
  if (buf.byteLength > 5_000_000) throw new Error('image too large');
  return { buf, ct };
}
