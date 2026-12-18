// t382u: layered human-only rule. Link previews, data-centre renderers (Meta Gallatin, Microsoft Boydton, ...), scanners, relays
// without proof and anything that merely loads the page must never count or alert. A real phone / desktop person does.
import assert from 'node:assert/strict';
import { classifyNetwork, decideOpen, checkProof, previewOpenDecision, BOT_UA, IAB_UA, DC_ASNS, suppressedType } from '../src/open-filter.js';
import { TRACKER_JS, TRACKER_MARK, upgradeTracker, OLD_TRACKER_START } from '../src/tracker.js';
import { issueViewToken, readViewToken } from '../src/auth.js';
import { notifySlackOpen } from '../src/integrations.js';

const CHROME_WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36';
const SAFARI_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const CHROME_AND = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';
const IG = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.0.20.114 (iPhone14,2; iOS 17_5; en_US; en-US; scale=3.00; 1170x2532; 123456)';
const vid = '5l2v40274c5z094i3k51';
const NOW = Date.UTC(2026, 11, 6, 17, 18, 5);
const view = (age_ms = 40000, flag = 'h') => ({ valid: true, ts: NOW - age_ms, flag });
const desktopProof = { dwell: 13000, vs: 'visible', ix: { move: 12, touch: 0, wheel: 5, key: 0, click: 1 }, span: 9000, sw: 1920, sh: 1080, iw: 1440, ih: 900, dpr: 1, tp: 0 };
const phoneProof = { dwell: 11000, vs: 'visible', ix: { move: 0, touch: 14, wheel: 0, key: 0, click: 2 }, span: 7000, sw: 390, sh: 844, iw: 390, ih: 664, dpr: 3, tp: 5 };
const gallatin = { asn: 32934, asOrganization: 'Meta Platforms Ireland Limited', city: 'Gallatin', country: 'US', colo: 'ORD' };
const boydton = { asn: 8075, asOrganization: 'Microsoft Corporation', city: 'Boydton', country: 'US' };
const verizon = { asn: 701, asOrganization: 'Verizon Business', city: 'Arcola', country: 'US' };
const comcast = { asn: 7922, asOrganization: 'Comcast Cable Communications, LLC', city: 'Boston', country: 'US' };
const tmobile = { asn: 21928, asOrganization: 'T-Mobile USA, Inc.', city: 'Dallas', country: 'US' };
const dec = (o) => decideOpen({ nowMs: NOW, view: view(), ...o, body: { event: 'open', vid, w: 1440, proof: desktopProof, ...(o.body || {}) } });

let n = 0;
const t = async (name, fn) => { n++; await fn(); console.log('  ok', name); };

await t('the 12:18 PM Gallatin hit (Meta ASN 32934, plain Chrome UA, 1 visit, JS ran) is excluded as a data-centre network', () => {
  const d = dec({ ua: CHROME_WIN, cf: gallatin, body: { proof: { ...desktopProof, dwell: 6000 }, ref: 'https://www.facebook.com/' } });
  assert.equal(d.excluded, true); assert.equal(d.reason, 'datacenter_asn'); assert.equal(d.verdict, 'bot'); assert.equal(d.would_alert, false);
});
await t('Gallatin is excluded even if the bot fakes perfect proof', () => {
  assert.equal(dec({ ua: CHROME_WIN, cf: gallatin }).would_alert, false);
});
await t('Meta ASNs 32934 / 63293, Microsoft 8075, LinkedIn 40793, Google, AWS, Apple, X, Telegram, Cloudflare-hosted scanners are data-centre classes', () => {
  for (const a of [32934, 63293, 8075, 40793, 15169, 16509, 714, 13414, 62041, 14061, 16276, 24940, 63949]) assert.ok(DC_ASNS.has(a), String(a));
  assert.equal(classifyNetwork({ asn: 99999, asOrganization: 'Acme Hosting GmbH' }).cls, 'datacenter');
  assert.equal(classifyNetwork({ asn: 99999, asOrganization: 'Meta Platforms, Inc.' }).cls, 'datacenter');
  assert.equal(classifyNetwork({ asn: 13335, asOrganization: 'Cloudflare, Inc.' }).cls, 'relay');
  assert.equal(classifyNetwork({ asn: 7922, asOrganization: 'Comcast Cable Communications, LLC' }).cls, 'consumer');
  assert.equal(classifyNetwork({}).cls, 'unknown');
});
await t('the earlier Boydton / LinkedIn hit is excluded', () => {
  const d = dec({ ua: CHROME_WIN, cf: boydton });
  assert.equal(d.reason, 'datacenter_asn'); assert.equal(d.would_alert, false);
  assert.equal(dec({ ua: CHROME_WIN, cf: { asn: 40793, asOrganization: 'LinkedIn Corporation' } }).would_alert, false);
});
await t('typical preview and scanner UAs never alert', () => {
  const uas = ['facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)', 'meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)', 'meta-externalfetcher/1.1', 'WhatsApp/2.23.20.0 A', 'Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)', 'Slack-ImgProxy', 'Twitterbot/1.0', 'LinkedInBot/1.0', 'Mozilla/5.0 (compatible; Discordbot/2.0)', 'TelegramBot (like TwitterBot)', 'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 (KHTML, like Gecko) Applebot/0.1', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/118 Safari/537.36 (compatible; Google-InspectionTool/1.0)', 'Mozilla/5.0 AppleWebKit/537.36 HeadlessChrome/139.0.0.0 Safari/537.36', 'Mozilla/5.0 (Windows NT 10.0) Chrome/120 Lighthouse', 'Mozilla/5.0 (compatible; MSIE 9.0) Microsoft Office Word 2013', 'Mozilla/5.0 Outlook-iOS/4.2', 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) (compatible; Google-Read-Aloud)', 'Mozilla/5.0 (compatible; Proofpoint URL Defense)', 'Mozilla/5.0 (compatible; Mimecast)', 'python-requests/2.31', 'curl/8.4.0', 'Mozilla/5.0 (compatible; SkypeUriPreview Preview/0.5)', 'Mozilla/5.0 (Windows NT 10.0) Safari/537.36 Edg/120 SafeLinks'];
  for (const ua of uas) { const d = dec({ ua, cf: verizon }); assert.equal(d.would_alert, false, ua); assert.equal(d.verdict, 'bot', ua); }
});
await t('a Chrome UA from a residential network that only loaded the page (no beacon proof) does not alert', () => {
  const d = decideOpen({ nowMs: NOW, ua: CHROME_WIN, cf: comcast, view: view(), body: { event: 'open', vid } });
  assert.equal(d.would_alert, false); assert.equal(d.reason, 'proof:no_proof'); assert.equal(d.verdict, 'suspect');
});
await t('proof: too short dwell, hidden tab, no interaction, interaction squeezed into one instant all fail', () => {
  const net = { cls: 'consumer' };
  assert.equal(checkProof({ ...desktopProof, dwell: 4000 }, { net, view: view(), nowMs: NOW }), 'dwell_too_short');
  assert.equal(checkProof({ ...desktopProof, vs: 'hidden' }, { net, view: view(), nowMs: NOW }), 'not_visible');
  assert.equal(checkProof({ ...desktopProof, ix: { move: 0, touch: 0, wheel: 0, key: 0, click: 0 } }, { net, view: view(), nowMs: NOW }), 'no_interaction');
  assert.equal(checkProof({ ...desktopProof, span: 100 }, { net, view: view(), nowMs: NOW }), 'interaction_not_spread');
  assert.equal(checkProof({ ...desktopProof, sw: 0, sh: 0 }, { net, view: view(), nowMs: NOW }), 'screen_insane');
  assert.equal(checkProof({ ...desktopProof, iw: 5, ih: 5 }, { net, view: view(), nowMs: NOW }), 'viewport_insane');
  assert.equal(checkProof({ ...desktopProof, dpr: 0 }, { net, view: view(), nowMs: NOW }), 'dpr_insane');
});
await t('proof: a page-fetch token is required, and dwell cannot exceed the server-seen page age', () => {
  const net = { cls: 'consumer' };
  assert.equal(checkProof(desktopProof, { net, view: null, nowMs: NOW }), 'no_view_token');
  assert.equal(checkProof(desktopProof, { net, view: { valid: false }, nowMs: NOW }), 'no_view_token');
  assert.equal(checkProof(desktopProof, { net, view: view(3000), nowMs: NOW }), 'view_too_fresh');
  assert.equal(checkProof({ ...desktopProof, dwell: 60000 }, { net, view: view(20000), nowMs: NOW }), 'dwell_exceeds_page_age');
  assert.equal(checkProof(desktopProof, { net, view: view(), nowMs: NOW }), '');
});
await t('a page first fetched by a bot (token flag d) can never later pass as a human, even from a home ISP', () => {
  const d = dec({ ua: CHROME_WIN, cf: comcast, view: view(40000, 'd') });
  assert.equal(d.reason, 'page_fetched_by_bot'); assert.equal(d.would_alert, false);
});
await t('headless flags from the page (webdriver, software GPU, no languages) exclude the hit', () => {
  assert.equal(dec({ ua: CHROME_WIN, cf: comcast, body: { wd: true } }).reason, 'headless');
  assert.equal(dec({ ua: CHROME_WIN, cf: comcast, body: { hf: ['softgpu'] } }).reason, 'headless');
});
await t('Cloudflare verified-bot category or a low bot score excludes the hit', () => {
  assert.equal(dec({ ua: CHROME_WIN, cf: { ...comcast, verifiedBotCategory: 'Page Preview' } }).reason, 'verified_bot');
  assert.equal(dec({ ua: CHROME_WIN, cf: { ...comcast, botManagement: { score: 5 } } }).reason, 'bot_score');
});
await t('owner session, owner cookie and owner network are stored as owner and never alert', () => {
  for (const [k, r] of [['authed', 'owner_session'], ['cookie', 'owner_device'], ['network', 'owner_network']]) {
    const d = dec({ ua: CHROME_WIN, cf: comcast, owner: { [k]: true } });
    assert.equal(d.reason, r); assert.equal(d.verdict, 'owner'); assert.equal(d.would_alert, false);
  }
});
await t('a relay network (Cloudflare WARP / iCloud Private Relay egress) needs stricter proof', () => {
  const cf = { asn: 13335, asOrganization: 'Cloudflare, Inc.' };
  const light = { ...desktopProof, dwell: 10000, ix: { move: 3, touch: 0, wheel: 0, key: 0, click: 0 } };
  assert.equal(dec({ ua: SAFARI_IOS, cf, body: { proof: light } }).would_alert, false);
  assert.equal(dec({ ua: SAFARI_IOS, cf, body: { proof: phoneProof, event: 'open' } }).would_alert, false); // 11s < 15s
  assert.equal(dec({ ua: SAFARI_IOS, cf, body: { proof: { ...phoneProof, dwell: 20000 } } }).would_alert, true);
});
await t('a hit within 60s of the link being shared from a non-residential network is ignored; a home ISP is not', () => {
  const d = dec({ ua: CHROME_WIN, cf: { asn: 99999, asOrganization: 'Some Regional Telecom' }, sinceShareMs: 20000 });
  assert.equal(d.reason, 'timing:too_soon_after_share'); assert.equal(d.verdict, 'suspect');
  assert.equal(dec({ ua: CHROME_WIN, cf: comcast, sinceShareMs: 20000 }).would_alert, true);
  assert.equal(dec({ ua: CHROME_WIN, cf: { asn: 99999, asOrganization: 'Some Regional Telecom' }, sinceShareMs: 90000 }).would_alert, true);
});
await t('no network info at all is never trusted', () => {
  const d = dec({ ua: CHROME_WIN, cf: {} });
  assert.equal(d.reason, 'no_network_info'); assert.equal(d.would_alert, false);
});
await t('a real mobile Safari person on Verizon / T-Mobile alerts', () => {
  for (const cf of [verizon, tmobile]) {
    const d = dec({ ua: SAFARI_IOS, cf, body: { proof: phoneProof } });
    assert.equal(d.excluded, false); assert.equal(d.verdict, 'human'); assert.equal(d.would_count, true); assert.equal(d.would_alert, true); assert.equal(d.stored_as, 'open');
  }
});
await t('a real Android Chrome person and a real desktop Chrome person on a home ISP alert', () => {
  assert.equal(dec({ ua: CHROME_AND, cf: tmobile, body: { proof: phoneProof } }).would_alert, true);
  assert.equal(dec({ ua: CHROME_WIN, cf: comcast }).would_alert, true);
});
await t('a real person inside the Instagram app on a mobile network alerts, but the same UA from Meta data-centre IPs does not', () => {
  assert.ok(IAB_UA.test(IG)); assert.equal(BOT_UA.test(IG), false);
  assert.equal(dec({ ua: IG, cf: verizon, body: { proof: phoneProof } }).would_alert, true);
  assert.equal(dec({ ua: IG, cf: gallatin, body: { proof: phoneProof } }).would_alert, false);
});
await t('only open / visit events count; a human scroll event is stored as itself and does not alert', () => {
  const d = dec({ ua: CHROME_WIN, cf: comcast, body: { event: 'scroll_75' } });
  assert.equal(d.excluded, false); assert.equal(d.would_alert, false); assert.equal(d.stored_as, 'scroll_75');
});
await t('suppressed types: owner / bot / suspect', () => {
  assert.equal(suppressedType('owner_device'), 'owner'); assert.equal(suppressedType('datacenter_asn'), 'bot');
  assert.equal(suppressedType('proof:dwell_too_short'), 'suspect'); assert.equal(suppressedType('timing:too_soon_after_share'), 'suspect');
});
await t('preview-open route logic: dry-run decides without any Slack call and reads view / since_share / proof from the body', () => {
  const req = { headers: new Headers({ 'user-agent': CHROME_WIN }), cf: {} };
  const bad = previewOpenDecision(req, { event: 'open', vid, cf: gallatin, proof: desktopProof, view: { age_ms: 40000 } });
  assert.equal(bad.would_alert, false); assert.equal(bad.reason, 'datacenter_asn'); assert.equal(bad.slack, 'never on this route');
  const good = previewOpenDecision(req, { event: 'open', vid, cf: comcast, proof: desktopProof, view: { age_ms: 40000 } });
  assert.equal(good.would_alert, true); assert.ok(good.layers.length >= 3);
  const nop = previewOpenDecision(req, { event: 'open', vid, cf: comcast });
  assert.equal(nop.reason, 'proof:no_proof');
});
await t('central guard: Slack is only reachable with a human verdict', async () => {
  let calls = 0; globalThis.fetch = async () => { calls++; return new Response('ok'); };
  const env = { SLACK_WEBHOOK_URL: 'https://hooks.slack.test/x' }; const P = { first_name: 'A', brand_name: 'B' };
  for (const verdict of [undefined, 'bot', 'suspect', 'owner', 'open']) assert.deepEqual(await notifySlackOpen(env, P, { first: true, verdict }), { skipped: 'not_human' });
  assert.equal(calls, 0);
  assert.equal((await notifySlackOpen(env, P, { first: true, verdict: 'human' })).ok, true); assert.equal(calls, 1);
});
await t('page-fetch token: signed, bound to the slug, tamper-proof', async () => {
  const env = { SESSION_SECRET: 'unit-test-secret' };
  const tok = await issueViewToken(env, 'liquidplus', 'h', NOW);
  const mk = (c) => new Request('https://liquidplus.example/', { headers: { cookie: c } });
  const ok = await readViewToken(env, mk('a=b; d100_t=' + tok), 'liquidplus');
  assert.equal(ok.valid, true); assert.equal(ok.ts, NOW); assert.equal(ok.flag, 'h');
  assert.equal((await readViewToken(env, mk('d100_t=' + tok), 'other')).valid, false);
  assert.equal((await readViewToken(env, mk('d100_t=' + tok.replace('.h.', '.d.')), 'liquidplus')).valid, false);
  assert.equal((await readViewToken(env, mk('x=1'), 'liquidplus')).valid, false);
});
await t('tracker v2: needs visible dwell + trusted input, never qualifies on a bare click handler, and old pages are upgraded', () => {
  assert.ok(TRACKER_JS.includes(TRACKER_MARK));
  assert.match(TRACKER_JS, /isTrusted/); assert.match(TRACKER_JS, /dwell\(\)>=10000/); assert.match(TRACKER_JS, /visibilityState==='visible'/);
  assert.match(TRACKER_JS, /webdriver/); assert.match(TRACKER_JS, /proof:snap\(\)/);
  assert.equal(/setTimeout\([^)]*qualify/.test(TRACKER_JS), false);
  const old = `<script>(function(){\n  ${OLD_TRACKER_START}\n  const off=1; function qualify(){} setTimeout(qualify,5000);\n  $$('[data-track]').forEach(a=>1);\n})()</script>`;
  const up = upgradeTracker(old);
  assert.ok(up.includes(TRACKER_MARK)); assert.ok(up.includes("$$('[data-track]')")); assert.equal(up.includes('setTimeout(qualify,5000)'), false);
  assert.equal(upgradeTracker(up), up);
  assert.equal(upgradeTracker('<p>no tracker</p>'), '<p>no tracker</p>');
});
await t('tracker v2 behaviour in a simulated DOM: bots that only load never send; a person with 12s of visible time and trusted input sends once', async () => {
  const run = async ({ trustedInput, secs, webdriver }) => {
    const sent = []; const L = {}; let clock = 1_000_000;
    const g = { document: { visibilityState: 'visible', cookie: '', referrer: '', createElement: () => ({ getContext: () => null }), querySelector: () => null, querySelectorAll: () => [], addEventListener: (e, f) => { L['d' + e] = f; } },
      navigator: { webdriver, languages: ['en-US'], userAgent: SAFARI_IOS, maxTouchPoints: 5, language: 'en-US', sendBeacon: (u, b) => { sent.push(b); return true; } }, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 664, devicePixelRatio: 3,
      location: { search: '', pathname: '/', hash: '' }, history: { replaceState() { } }, localStorage: { getItem: () => '', setItem() { } }, sessionStorage: { _: {}, getItem(k) { return this._[k] || null; }, setItem(k, v) { this._[k] = v; } },
      crypto: { getRandomValues: (a) => a.fill(7) }, Intl, Blob: class { constructor(p) { this.text = p.join(''); } }, Date: class extends Date { static now() { return clock; } constructor(...a) { super(...(a.length ? a : [clock])); } },
      addEventListener: (e, f) => { L[e] = f; }, setInterval: (f) => { L.iv = f; return 1; }, clearInterval() { }, scrollY: 0, scrollX: 0, self: null, top: null, Math, JSON, URLSearchParams, Uint8Array, Number, String, Array, Object, RegExp, Error };
    g.window = g; g.self = g; g.top = g; g.D100 = { track: '/api/track', page: 'p', preview: false };
    const src = TRACKER_JS + '\n;return {track,qualify};';
    const api = new Function(...Object.keys(g), 'D100', 'window', src)(...Object.values(g), g.D100, g);
    const ev = (ts) => ({ isTrusted: trustedInput, clientX: ts % 500, clientY: ts % 300, pointerType: 'mouse' });
    for (let s = 0; s < secs; s++) { clock += 1000; if (trustedInput && s >= 1) { L.touchstart && L.touchstart(ev(s)); L.wheel && L.wheel(ev(s)); L.pointerdown && L.pointerdown(ev(s)); L.touchmove && L.touchmove(ev(s * 7)); } L.iv && L.iv(); }
    api.qualify();
    return sent.map(b => JSON.parse(b.text));
  };
  assert.deepEqual(await run({ trustedInput: false, secs: 40, webdriver: false }), []); // a renderer that only loads and waits
  assert.deepEqual(await run({ trustedInput: true, secs: 40, webdriver: true }), []);   // automation flag
  assert.deepEqual(await run({ trustedInput: true, secs: 4, webdriver: false }), []);   // too short
  const ok = await run({ trustedInput: true, secs: 13, webdriver: false });
  assert.equal(ok.length, 1); assert.equal(ok[0].event, 'open'); assert.ok(ok[0].proof.dwell >= 10000); assert.equal(ok[0].proof.vs, 'visible');
});

console.log(`t382 open-filter: ${n} tests passed`);
