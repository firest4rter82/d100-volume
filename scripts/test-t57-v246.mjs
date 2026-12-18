
// t57 v246 (the owner t506u): Al Dente memory crash (hero-band full-size photos), Close webhook LIKE pattern, preventive sweep.
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { toBase64 } from '../src/vision.js';
import { kvImage } from '../src/design/library/review.js';

import { fetchImage } from '../src/images.js';
import { findProspectForEmails } from '../src/integrations.js';
import { hashReviewPhotos } from '../src/design/library/route.js';
let failed = 0;
const ok = (c, m) => { if (c) console.log('ok  ', m); else { failed++; console.error('FAIL', m); } };

// ---- toBase64 keeps its output (chunked now) ----
for (const n of [0, 1, 2, 3, 4, 100, 0x5fff, 0x6000, 0x6001, 0xbfff, 0x12345, 200001]) {
  const u8 = new Uint8Array(n); for (let i = 0; i < n; i++) u8[i] = (i * 31 + 7) & 255;
  if (toBase64(u8) !== Buffer.from(u8).toString('base64')) { ok(false, 'toBase64 matches Buffer for ' + n + ' bytes'); }
}
ok(true, 'toBase64 output is identical to Buffer base64 for 12 sizes (0..200001 bytes)');

// ---- fake network ----
const realFetch = globalThis.fetch;
const calls = [];
let inflight = 0, maxInflight = 0;
const png = (n) => { const b = new Uint8Array(n); b[0] = 0x89; return b; };
globalThis.fetch = async (url, opts) => {
  const u = String(url); calls.push(u);
  inflight++; maxInflight = Math.max(maxInflight, inflight);
  await new Promise((r) => setTimeout(r, 5));
  inflight--;
  const big = /bigphoto|width=1800/.test(u); // a 1800px Shopify photo is 3 MB, a 700px one is 90 KB
  const size = /width=700/.test(u) ? 90_000 : big ? 3_000_000 : 60_000;
  let cancelled = false;
  return { ok: true, status: 200, headers: { get: (k) => ({ 'content-type': 'image/jpeg', 'content-length': String(size) })[String(k).toLowerCase()] || null }, body: { cancel: async () => { cancelled = true; } }, arrayBuffer: async () => { if (cancelled) throw new Error('read after cancel'); return png(size).buffer; } };
};

// ---- kvImage size cap ----
{
  const a = await kvImage({}, 'https://cdn.shopify.com/s/files/x/a.jpg?v=1&width=1800', '', { maxBytes: 1_000_000 });
  ok(a === null, 'kvImage refuses a 3 MB image above maxBytes from its Content-Length (body never read)');
  const b = await kvImage({}, 'https://cdn.shopify.com/s/files/x/a.jpg?v=1&width=700', '', { maxBytes: 1_000_000 });
  ok(b && b.mime === 'image/jpeg' && b.b64.length > 1000, 'kvImage still returns a small image');
  const c = await kvImage({}, 'https://cdn.shopify.com/s/files/x/a.jpg?v=1&width=1800');
  ok(c && c.b64.length > 1_000_000, 'kvImage without maxBytes behaves as before (full image)');
  const kv = { getWithMetadata: async () => ({ value: png(2_000_000).buffer, metadata: { ct: 'image/png' } }) };
  ok((await kvImage({ KV: kv }, '/a/img_abc', '', { maxBytes: 1_000_000 })) === null, 'a stored /a/ image above maxBytes is skipped');
  ok((await kvImage({ KV: kv }, '/a/img_abc', '')).mime === 'image/png', 'a stored /a/ image still loads without a cap');
}


// ---- fetchImage refuses an oversize image before reading the body ----
{
  let read = false;
  globalThis.fetch = async () => ({ ok: true, headers: { get: (k) => ({ 'content-type': 'image/png', 'content-length': '9000000' })[String(k).toLowerCase()] || null }, body: { cancel: async () => { } }, arrayBuffer: async () => { read = true; return new ArrayBuffer(9_000_000); } });
  let err = null; try { await fetchImage({}, 'https://x/y.png'); } catch (e) { err = e; }
  ok(err && /too large/.test(err.message) && !read, 'fetchImage throws "image too large" from Content-Length without reading the body');
}

// ---- hashReviewPhotos: at most 4 at a time, same hash ----
{
  const reviews = []; for (let i = 0; i < 20; i++) reviews.push({ id: 'r' + i, photo: 'https://cdn.example.com/r' + i + '.jpg' });
  inflight = 0; maxInflight = 0;
  globalThis.fetch = async (url) => { inflight++; maxInflight = Math.max(maxInflight, inflight); await new Promise((r) => setTimeout(r, 5)); inflight--; const b = new Uint8Array(1000).fill(String(url).length); return { ok: true, headers: { get: () => null }, body: { cancel: async () => { } }, arrayBuffer: async () => b.buffer }; };
  const n = await hashReviewPhotos({}, { reviews }, '');
  ok(n === 20 && reviews.every((r) => /^[0-9a-f]{24}$/.test(r.photo_hash)), 'hashReviewPhotos still hashes all 20 photos');
  ok(maxInflight <= 4, 'hashReviewPhotos has at most 4 downloads in flight (saw ' + maxInflight + ', was all 60 at once)');
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(1000).fill('https://cdn.example.com/r0.jpg'.length)));
  ok(reviews[0].photo_hash === Array.from(d.slice(0, 12)).map((b) => b.toString(16).padStart(2, '0')).join(''), 'the hash value is the same SHA-256 prefix as before');
}
globalThis.fetch = realFetch;

// ---- Close webhook duplicate check: real SQLite, the exact SQL from src/index.js ----
{
  const src = fs.readFileSync('src/index.js', 'utf8');
  const m = src.match(/const dup = await env\.DB\.prepare\("([^"]+)"\)\.bind\(([^)]*\))/);
  ok(!!m, 'found the duplicate-check statement in src/index.js');
  const sql = m[1];
  ok(!/LIKE|GLOB/i.test(sql), 'the duplicate check no longer uses LIKE / GLOB');
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE events (id INTEGER PRIMARY KEY, prospect_id TEXT, type TEXT, data TEXT)');
  const id48 = 'acti_w6MnzjwaYKj57KhlTF6IEIG8MSbfmdg2PRYKV02VCca';
  ok(id48.length === 48 && ('%"id":"' + id48 + '"%').length > 50, 'a real Close activity id (48 chars) made the old pattern 57 characters, over D1\'s limit of 50');
  const ins = db.prepare('INSERT INTO events (prospect_id, type, data) VALUES (?, ?, ?)');
  ins.run('p1', 'close_sent', JSON.stringify({ id: id48, emails: ['a@b.com'], lead_id: 'lead_x' }));
  ins.run('p2', 'close_followup', 'not json at all');
  ins.run('p3', 'open', JSON.stringify({ id: 'acti_other' }));
  const q = db.prepare(sql);
  ok(q.get(id48) !== undefined, 'a stored activity id is found (duplicate)');
  ok(q.get('acti_w6MnzjwaYKj57KhlTF6IEIG8MSbfmdg2PRYKV02VCcX') === undefined, 'a different id is not a duplicate');
  ok(q.get('acti_other') === undefined, 'an id on an event of another type is not a duplicate');
  let threw = false; try { q.get(id48); } catch (e) { threw = true; }
  ok(!threw, 'a row with invalid JSON in data does not break the query');
  ok(q.get(id48.slice(0, 20)) === undefined, 'a prefix of an id is not a duplicate (exact match, as the quoted LIKE was)');
}

// ---- prospect lookup by domain: no LIKE, same matches, long domains work ----
{
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('CREATE TABLE prospects (id TEXT, email TEXT, prospect_email TEXT, website_url TEXT, close_lead_id TEXT)');
  const add = sqlite.prepare('INSERT INTO prospects VALUES (?,?,?,?,?)');
  add.run('k1', 'maryf@KaiaNaturals.com', null, 'https://www.kaianaturals.com', null);
  add.run('k2', null, 'founder@a-very-long-subdomain-name-for-testing-limits.example-company-domain.com', 'http://example-company-domain.com', null);
  add.run('k3', 'x@other.co', null, 'https://shop.brandy.io/pages', null);
  const env = { DB: { prepare: (s) => ({ bind: (...a) => { ok(!/LIKE|GLOB/i.test(s), 'lookup SQL has no LIKE / GLOB'); return { first: async () => { const r = sqlite.prepare(s.replace(/\?/g, '?')).get(...a); return r || null; } }; } }) } };
  ok((await findProspectForEmails(env, ['someone@kaianaturals.com'], null))?.id === 'k1', 'a teammate at the same domain finds the prospect by email domain');
  ok((await findProspectForEmails(env, ['hi@brandy.io'], null))?.id === 'k3', 'a domain found only in the website url matches');
  ok((await findProspectForEmails(env, ['ceo@a-very-long-subdomain-name-for-testing-limits.example-company-domain.com'], null))?.id === 'k2', 'a 73-character domain works (the LIKE pattern would have been refused by D1)');
  ok((await findProspectForEmails(env, ['x@nomatch.org'], null)) === null, 'an unknown domain returns null');
}

// ---- preventive scan: no LIKE / GLOB built from a bound value anywhere in the Worker source ----
{
  const bad = [];
  const walk = (dir) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = dir + '/' + e.name; if (e.isDirectory()) { if (!/dashboard|knowledge|node_modules/.test(e.name)) walk(p); } else if (/\.js$/.test(e.name)) { fs.readFileSync(p, 'utf8').split('\n').forEach((l, i) => { if (/\b(LIKE|GLOB)\s+\?/i.test(l)) bad.push(p.replace(/.*\/src\//, 'src/') + ':' + (i + 1)); }); } } };
  walk('src');
  ok(bad.length === 0, 'no SQL LIKE / GLOB with a bound pattern in src ' + bad.join(', '));
  const sd = fs.readFileSync('src/design/library/site-design.js', 'utf8');
  ok(!/JSON\.stringify\(items\)/.test(sd) && /items\.slice\(i, i \+ 6\)/.test(sd), 'topEdgeColours sends the photos to the browser 6 at a time, not as one giant string');
}
if (failed) { console.error(failed + ' check(s) failed'); process.exit(1); }
console.log('t57 v246: all checks passed');
