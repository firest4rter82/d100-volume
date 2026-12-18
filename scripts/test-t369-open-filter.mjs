// t369u: link-preview bots and data-centre ASNs must never count as gift opens or fire Slack.
import assert from 'node:assert/strict';
import { classifyOpen, suppressedType, previewOpenDecision, DC_ASNS } from '../src/open-filter.js';

const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36';
const LINKEDINBOT = 'LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)';
const vid = '593z691wabcd';
const human = { event: 'open', vid, w: 1440 };

let n = 0;
const t = (name, fn) => { n++; fn(); console.log('  ok', name); };

t('LinkedInBot UA is excluded', () => {
  assert.equal(classifyOpen({ ua: LINKEDINBOT, body: human }), 'bot_ua');
});
t('Slackbot, Facebook, Twitter, WhatsApp, Telegram, Discord, Googlebot, Gmail proxy, Teams/Office, Applebot are excluded', () => {
  const uas = [
    'Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)',
    'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
    'Twitterbot/1.0',
    'WhatsApp/10.0.0',
    'TelegramBot (like TwitterBot)',
    'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)',
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'Mozilla/5.0 (Windows NT 5.1; rv:11.0) Gecko Firefox/11.0 (via ggpht.com GoogleImageProxy)',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Microsoft Outlook 16.0',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Applebot/0.1',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 HeadlessChrome/152.0.0.0 Safari/537.36',
    'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
  ];
  for (const ua of uas) {
    assert.equal(classifyOpen({ ua, body: human }), 'bot_ua', ua);
  }
});
t('empty UA is excluded', () => {
  assert.equal(classifyOpen({ ua: '', body: human }), 'bot_ua');
});
t('Boydton false open: Chrome UA from Microsoft ASN 8075 is excluded', () => {
  assert.equal(classifyOpen({
    ua: CHROME,
    cf: { asn: 8075, asOrganization: 'Microsoft Limited', city: 'Boydton', country: 'US', colo: 'IAD' },
    body: { event: 'open', vid, w: 1920 },
  }), 'datacenter_asn');
});
t('LinkedIn ASN 40793 is in the data-centre list and is excluded even with a Chrome UA', () => {
  assert.ok(DC_ASNS.has(40793));
  assert.equal(classifyOpen({ ua: CHROME, cf: { asn: 40793, asOrganization: 'LinkedIn Corporation' }, body: human }), 'datacenter_asn');
});
t('AWS, Google Cloud, and Microsoft org names are excluded', () => {
  assert.equal(classifyOpen({ ua: CHROME, cf: { asn: 16509, asOrganization: 'Amazon.com, Inc.' }, body: human }), 'datacenter_asn');
  assert.equal(classifyOpen({ ua: CHROME, cf: { asn: 15169, asOrganization: 'Google Cloud' }, body: human }), 'datacenter_asn');
  assert.equal(classifyOpen({ ua: CHROME, cf: { asn: 0, asOrganization: 'Microsoft Limited' }, body: human }), 'datacenter_asn');
});
t('Cloudflare verified Page Preview category is excluded', () => {
  assert.equal(classifyOpen({
    ua: CHROME,
    cf: { verifiedBotCategory: 'Page Preview', botManagement: { verifiedBot: true } },
    body: human,
  }), 'verified_bot');
});
t('owner session, device cookie, and owner network are excluded and stored as owner', () => {
  assert.equal(classifyOpen({ ua: CHROME, body: human, authed: true }), 'owner_session');
  assert.equal(classifyOpen({ ua: CHROME, body: human, ownerCookie: true }), 'owner_device');
  assert.equal(classifyOpen({ ua: CHROME, body: human, ownerNetwork: true }), 'owner_network');
  assert.equal(suppressedType('owner_session'), 'owner');
  assert.equal(suppressedType('owner_device'), 'owner');
  assert.equal(suppressedType('bot_ua'), 'bot');
  assert.equal(suppressedType('datacenter_asn'), 'bot');
});
t('headless / webdriver flag from the page is excluded', () => {
  assert.equal(classifyOpen({ ua: CHROME, body: { ...human, wd: true } }), 'headless');
});
t('missing visitor id is excluded', () => {
  assert.equal(classifyOpen({ ua: CHROME, body: { event: 'open', w: 1440 } }), 'no_visitor');
});
t('a real Chrome visitor on a residential ISP is counted', () => {
  assert.equal(classifyOpen({
    ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36',
    cf: { asn: 701, asOrganization: 'Verizon Business', city: 'Arcola', country: 'US' },
    body: human,
  }), '');
});
t('preview-open never slacks: LinkedInBot would not alert', () => {
  const d = previewOpenDecision({ headers: new Headers({ 'user-agent': LINKEDINBOT }), cf: {} }, human);
  assert.equal(d.excluded, true);
  assert.equal(d.reason, 'bot_ua');
  assert.equal(d.would_count, false);
  assert.equal(d.would_alert, false);
  assert.equal(d.slack, 'never on this route');
  assert.equal(d.stored_as, 'bot');
});
t('preview-open never slacks: a raw GET-shaped body without a JS beacon (no vid) would not alert', () => {
  const d = previewOpenDecision({ headers: new Headers({ 'user-agent': CHROME }), cf: { asn: 701 } }, { event: 'open' });
  assert.equal(d.would_alert, false);
  assert.equal(d.reason, 'no_visitor');
});
t('preview-open: a simulated real-browser beacon would count, but this route never posts to Slack', () => {
  const d = previewOpenDecision(
    { headers: new Headers({ 'user-agent': CHROME }), cf: { asn: 701, asOrganization: 'Verizon Business' } },
    { ...human, view: { valid: true, age_ms: 30000, flag: 'h' }, proof: { dwell: 14000, vs: 'visible', ix: { move: 9, touch: 0, wheel: 4, key: 0, click: 1 }, span: 9000, sw: 1920, sh: 1080, iw: 1440, ih: 900, dpr: 1, tp: 0 } },
  );
  assert.equal(d.excluded, false);
  assert.equal(d.would_count, true);
  assert.equal(d.would_alert, true);
  assert.equal(d.slack, 'never on this route');
  assert.equal(d.stored_as, 'open');
});
t('Boydton Chrome renderer would not alert on the preview route', () => {
  const d = previewOpenDecision(
    { headers: new Headers({ 'user-agent': CHROME }), cf: {} },
    { ...human, w: 1920, ua: CHROME, cf: { asn: 8075, asOrganization: 'Microsoft Limited', city: 'Boydton' } },
  );
  assert.equal(d.reason, 'datacenter_asn');
  assert.equal(d.would_alert, false);
});

console.log(`t369 open-filter: ${n} tests passed`);
