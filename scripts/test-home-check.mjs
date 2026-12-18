// Offline tests: the homepage reference is only used when the scrape verified it clean; the visual overlay check reads its reply safely.
import assert from 'node:assert/strict';
import { homeRefFor } from '../src/design/site.js';
import { visualOverlayCheck, bytesToB64, OVERLAY_JS } from '../src/overlays.js';

const bytes = new Uint8Array([255, 216, 255, 1, 2, 3]);
const kv = { get: async (k, o) => (k === 'img_abc' ? bytes.buffer : null) };
const clean = { home: '/a/img_abc', home_check: { clean: true, at: '2026-12-04T00:00:00Z' }, url: 'https://x.test' };

// A missing or unclean verdict is a warning, not a stop. Only a missing screenshot means there is no reference.
const none = await homeRefFor({ KV: kv }, { theme: {} });
assert.equal(none.b64, null); assert.match(none.warnings[0], /no homepage screenshot/);
const noVerdict = await homeRefFor({ KV: kv }, { theme: { home: '/a/img_abc' } });
assert.equal(noVerdict.b64, Buffer.from(bytes).toString('base64')); assert.match(noVerdict.warnings[0], /not recorded/);
const unclean = await homeRefFor({ KV: kv }, { theme: { home: '/a/img_abc', home_check: { clean: false } } });
assert.ok(unclean.b64); assert.match(unclean.warnings[0], /may still show/);
const gone = await homeRefFor({ KV: { get: async () => null } }, { theme: clean });
assert.equal(gone.b64, null); assert.match(gone.warnings[0], /missing from storage/);
const ref = await homeRefFor({ KV: kv }, { theme: clean });
assert.equal(ref.mime, 'image/jpeg'); assert.equal(ref.b64, Buffer.from(bytes).toString('base64'));
assert.equal(ref.at, '2026-12-04T00:00:00Z'); assert.deepEqual(ref.warnings, []);

// visual check: reads overlay true/false, treats a bad reply as unverified (ok: false), never as clean
const reply = (content) => async () => ({ ok: true, json: async () => ({ choices: [{ message: { content } }] }) });
const yes = await visualOverlayCheck({ OPENROUTER_API_KEY: 'x' }, 'AA', { fetchImpl: reply('{"overlay": true, "what": "cookie banner"}') });
assert.equal(yes.overlay, true); assert.equal(yes.ok, true);
const no = await visualOverlayCheck({ OPENROUTER_API_KEY: 'x' }, 'AA', { fetchImpl: reply('```json\n{"overlay": false, "what": ""}\n```') });
assert.equal(no.overlay, false); assert.equal(no.ok, true);
const junk = await visualOverlayCheck({ OPENROUTER_API_KEY: 'x' }, 'AA', { fetchImpl: reply('the page looks fine') });
assert.equal(junk.ok, false); assert.equal(junk.overlay, null);
const down = await visualOverlayCheck({ OPENROUTER_API_KEY: 'x' }, 'AA', { fetchImpl: async () => ({ ok: false, status: 503, json: async () => ({}) }) });
assert.equal(down.ok, false);

assert.equal(bytesToB64(bytes), Buffer.from(bytes).toString('base64'));
// the page script must be self-contained so it can be stringified into page.evaluate
assert.equal(typeof OVERLAY_JS, 'function'); assert.match(OVERLAY_JS.toString(), /getComputedStyle/);
console.log('test-home-check: ok');
