// Who counts as a real gift-page open (t369u, rebuilt in t382u as a layered human-only rule).
//
// An alert (Slack, Close note) fires only when EVERY layer says "a real person is looking at this page right now":
//   1. hard bot signals   UA / crawler names, Cloudflare verified-bot or bot score, headless flags from the page,
//                         the page-fetch token (the HTML was first fetched by a bot or from a data-centre network)
//   2. network            every hosting / data-centre / cloud / platform ASN or organisation (Meta, Microsoft, Google, Amazon,
//                         Apple, LinkedIn, X, Slack, Telegram, ...) is non-human, always. Relay networks (Cloudflare WARP,
//                         iCloud Private Relay egress via Akamai / Fastly / Cloudflare) are candidates that need stricter proof.
//   3. owner              session, device cookie, recent owner IPs
//   4. human proof        >= 10s visible dwell AND trusted pointer / touch / wheel / key / click input spread over time,
//                         sane screen + viewport values, dwell consistent with the server-seen page-fetch time
//   5. timing             hits within 60s of the link being generated / shared from a network that is not a consumer ISP
// Anything that fails is stored as 'bot', 'owner' or 'suspect' (with the reason) and never counted or alerted.
// Instagram / Facebook / TikTok in-app browsers are real people's browsers, so their UA alone is not a bot signal;
// they have to pass the network and proof layers like everyone else. Meta's crawlers (facebookexternalhit, meta-externalagent ...)
// and Meta's data-centre ASNs (32934, 63293 ...) are hard bots.

export const BOT_UA = /bot\b|bot\/|crawl|spider|slurp|preview|facebookexternalhit|facebookcatalog|facebot|meta-external|meta-webindexer|twitterbot|linkedinbot|whatsapp|slack|embedly|quora|pinterest|vkshare|w3c_validator|googleimageproxy|google-read-aloud|google-pagerenderer|google-inspectiontool|google-safety|storebot|feedfetcher|apis-google|mediapartners|adsbot|bingpreview|duckduck|baidu|yandex|petal|applebot|apple-pub|iabot|skypeuripreview|snap url|discordbot|telegrambot|teams-?bot|microsoft office|microsoft.?outlook|microsoftoutlook|outlook-ios|outlook-android|\boutlook\b|ms-office|barracuda|proofpoint|mimecast|messagelabs|symantec|forcepoint|fireeye|mandiant|trendmicro|trend micro|sophos|zscaler|safelinks|defender|scanner|ironport|palo ?alto|bitdefender|kaspersky|avast|mcafee|norton|checkpoint|cyrenguard|forti|websense|bluecoat|cloudmark|abnormal|darktrace|knowbe4|cofense|sublime|tessian|ironscales|agari|urlscan|virustotal|netcraft|uptime|pingdom|statuscake|site24x7|newrelic|datadog|check_http|bytespider|bytedance spider|tumblr|flipboard|nuzzel|hootsuite|sprinklr|ahrefs|semrush|mj12|dotbot|rogerbot|ia_archiver|archive\.org|headless|phantom|puppeteer|playwright|selenium|webdriver|lighthouse|pagespeed|gtmetrix|curl|wget|python|httpclient|okhttp|go-http|java\/|node-fetch|axios|undici|libwww|postman|insomnia|scrapy|httpie|chrome-lighthouse|mailgun|sendgrid/i;

// In-app browsers of real people (Instagram, Facebook, Messenger, TikTok, LinkedIn, Snapchat, Pinterest, X): a marker only.
export const IAB_UA = /FBAN|FBAV|FB_IAB|FBIOS|Instagram|Messenger|musical_ly|BytedanceWebview|TikTok|LinkedInApp|Snapchat|Pinterest\/|Twitter for|TwitterAndroid/i;

// Hosting / data-centre / cloud / platform ASNs. A person on a home, office or mobile ISP is never one of these.
export const DC_ASNS = new Set([
  32934, 63293, 54115, 149642, // Meta / Facebook / Instagram / WhatsApp
  8075, 8068, 8069, 8070, 8071, 12076, 3598, 6584, 59067, 8074, // Microsoft / Azure / Office 365
  40793, 14413, 132825, // LinkedIn
  15169, 396982, 36040, 19527, 36492, 43515, 139070, 139190, 395973, // Google / Google Cloud / YouTube
  16509, 14618, 8987, 7224, 9059, 62785, 38895, 17493, // Amazon / AWS
  714, 6185, // Apple (link-preview and prefetch infrastructure)
  13414, 35995, 63179, // Twitter / X
  62041, 62014, 59930, 44907, 211157, // Telegram
  14061, 393406, 393280, 394362, 135340, // DigitalOcean
  16276, // OVH
  20473, 46407, // Vultr / Choopa
  63949, // Linode
  31898, 792, 7160, // Oracle
  45102, 37963, 45090, 132203, 134963, // Alibaba, Tencent
  24940, 213230, // Hetzner
  51167, // Contabo
  54825, 399629, // Packet / Equinix Metal
  60068, // Datacamp / CDN77
  200019, // G-Core
  9009, // M247
  60781, 28753, 30633, // Leaseweb
  12876, // Scaleway
  36351, // IBM Cloud / SoftLayer
  27357, 19994, // Rackspace
  26496, 398101, // GoDaddy
  22612, // Namecheap
  46606, // HostGator / Endurance
  36352, 8100, 40676, // ColoCrossing, QuadraNet, Psychz
  22616, 53813, 62044, // Zscaler
  22843, 26211, // Proofpoint
  30031, // Mimecast
  15324, // Barracuda
  13238, // Yandex
  55256, // Netskope
]);

// Relay / privacy networks: a real person can be behind these (Cloudflare WARP, iCloud Private Relay egress), so they are
// candidates, but they need stricter human proof than a residential ISP.
export const RELAY_ASNS = new Set([13335, 36183, 20940, 16625, 54113]);
export const RELAY_ORG = /cloudflare|akamai|fastly|private relay|icloud/i;

export const DC_ORG = /meta platforms|facebook|instagram|whatsapp|microsoft|azure|amazon\.com|amazon technologies|amazon data services|\baws\b|google llc|google cloud|google inc|google lc|youtube|apple inc|apple distribution|apple services|linkedin|twitter|x corp|slack|salesforce|telegram|digitalocean|ovh|linode|oracle|alibaba|tencent|hetzner|vultr|choopa|leaseweb|m247|datacamp|cdn77|psychz|colocrossing|quadranet|scaleway|softlayer|ibm cloud|rackspace|godaddy|namecheap|hostgator|endurance international|contabo|equinix|packet host|zscaler|proofpoint|mimecast|barracuda|symantec|broadcom|forcepoint|trend micro|sophos|palo alto|netskope|fireeye|mandiant|yandex|\b(hosting|datacenter|data cent(?:er|re)|colocation|colo|vps|dedicated server|servers?|cloud)\b/i;

// Consumer / mobile ISPs: the only networks where a hit seconds after a link is shared can still be a person.
export const CONSUMER_ORG = /comcast|xfinity|verizon|at&t|\batt\b|t-mobile|tmobile|sprint|charter|spectrum|cox comm|centurylink|frontier comm|optimum|altice|suddenlink|windstream|mediacom|rcn|wide ?open ?west|astound|google fiber|starlink|rogers|bell canada|telus|shaw|videotron|cogeco|virgin|vodafone|british telecom|\bbt\b|sky broadband|talktalk|\bee limited|\bthree\b|\bo2\b|telefonica|orange|bouygues|\bsfr\b|free sas|deutsche telekom|telekom|swisscom|telstra|optus|tpg|jio|airtel|bsnl|vodacom|mtn|safaricom|etisalat|\bstc\b|globe telecom|pldt|telcel|claro|movistar|vivo|tim s\.?a|liberty|ziggo|kpn|proximus|telia|telenor|tele2|elisa|a1 telekom|turkcell|ttnet/i;

export function classifyNetwork(cf = {}) {
  const asn = Number(cf.asn || cf.ASNum || 0);
  const org = String(cf.asOrganization || cf.asOrganisation || '');
  if (!asn && !org) return { cls: 'unknown', asn: 0, org: '', why: 'no network info' };
  // an ISP-looking org name wins over a loose keyword (e.g. "Telekom Server GmbH" stays data-centre; "Google Fiber" stays consumer)
  if (asn && DC_ASNS.has(asn)) return { cls: 'datacenter', asn, org, why: 'asn ' + asn };
  if (asn && RELAY_ASNS.has(asn)) return { cls: 'relay', asn, org, why: 'relay asn ' + asn };
  if (org && /google fiber/i.test(org)) return { cls: 'consumer', asn, org, why: 'google fiber' };
  if (org && DC_ORG.test(org)) return { cls: 'datacenter', asn, org, why: 'org ' + org };
  if (org && RELAY_ORG.test(org)) return { cls: 'relay', asn, org, why: 'relay org ' + org };
  if (org && CONSUMER_ORG.test(org)) return { cls: 'consumer', asn, org, why: 'consumer isp' };
  return { cls: 'other', asn, org, why: 'unclassified isp' };
}

// Hard (pre-proof) exclusion. Returns '' when nothing in the request itself shows a bot or the owner.
export function classifyOpen({ ua, cf = {}, body = {}, authed = false, ownerCookie = false, ownerNetwork = false, view = null } = {}) {
  ua = String(ua || '');
  if (!ua || BOT_UA.test(ua)) return 'bot_ua';
  const bm = cf.botManagement || {};
  if (bm.verifiedBot || cf.verifiedBotCategory) return 'verified_bot';
  if (typeof bm.score === 'number' && bm.score > 0 && bm.score < 30) return 'bot_score';
  const net = classifyNetwork(cf);
  if (net.cls === 'datacenter') return 'datacenter_asn';
  if (view && view.valid && view.flag === 'd') return 'page_fetched_by_bot';
  const hf = Array.isArray(body.hf) ? body.hf : [];
  if (body.wd || body.headless || hf.length) return 'headless';
  if (authed) return 'owner_session';
  if (ownerCookie) return 'owner_device';
  if (ownerNetwork) return 'owner_network';
  if (!/^[a-z0-9]{12,40}$/i.test(String(body.vid || ''))) return 'no_visitor';
  return '';
}

export function suppressedType(reason) {
  if (!reason) return '';
  if (reason.startsWith('owner_')) return 'owner';
  if (reason.startsWith('proof:') || reason.startsWith('timing:') || reason === 'no_network_info') return 'suspect';
  return 'bot';
}

// ---- human proof ----
export const PROOF = { dwellMs: 8000, relayDwellMs: 15000, minScore: 2, relayMinScore: 3, minSpanMs: 1200, viewMinAgeMs: 9000, viewMaxAgeMs: 7 * 864e5, shareQuietMs: 60000 };
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);
export function proofScore(ix = {}) {
  const c = (k, m) => Math.min(Math.max(0, num(ix[k]) || 0), m);
  return c('click', 2) * 2 + c('touch', 3) + c('wheel', 3) + c('key', 2) + (c('move', 99) >= 3 ? 2 : 0);
}
// Returns '' when the proof is good, else the first failing check.
export function checkProof(proof, { net = { cls: 'other' }, view = null, nowMs = Date.now() } = {}) {
  if (!proof || typeof proof !== 'object') return 'no_proof';
  const strict = net.cls === 'relay';
  const dwell = num(proof.dwell);
  if (!(dwell >= (strict ? PROOF.relayDwellMs : PROOF.dwellMs))) return 'dwell_too_short';
  if (dwell > 12 * 3600e3) return 'dwell_implausible';
  if (proof.vs !== 'visible') return 'not_visible';
  const sc = proofScore(proof.ix);
  if (sc < (strict ? PROOF.relayMinScore : PROOF.minScore)) return 'no_interaction';
  if (!(num(proof.span) >= PROOF.minSpanMs)) return 'interaction_not_spread';
  const sw = num(proof.sw), sh = num(proof.sh), iw = num(proof.iw), ih = num(proof.ih), dpr = num(proof.dpr);
  if (!(sw >= 200 && sw <= 10000 && sh >= 200 && sh <= 10000)) return 'screen_insane';
  if (!(iw >= 200 && iw <= 6000 && ih >= 100 && ih <= 6000)) return 'viewport_insane';
  if (iw > sw + 120 && ih > sh + 120) return 'viewport_exceeds_screen';
  if (!(dpr >= 0.5 && dpr <= 6)) return 'dpr_insane';
  // server-seen time since the HTML was handed out: the page cannot have been watched for longer than that
  if (!view || !view.valid) return 'no_view_token';
  const age = nowMs - view.ts;
  if (age < PROOF.viewMinAgeMs) return 'view_too_fresh';
  if (age > PROOF.viewMaxAgeMs) return 'view_token_stale';
  if (dwell > age + 5000) return 'dwell_exceeds_page_age';
  return '';
}

// Full decision for one tracked event. `ctx` carries what the server knows beyond the request: owner flags, the page-fetch
// token, and the time since the link was last generated / shared.
export function decideOpen({ ua, cf = {}, body = {}, owner = {}, view = null, sinceShareMs = null, nowMs = Date.now() } = {}) {
  const ev = String(body.event || 'event');
  const net = classifyNetwork(cf);
  const layers = [];
  const hard = classifyOpen({ ua, cf, body, authed: !!owner.authed, ownerCookie: !!owner.cookie, ownerNetwork: !!owner.network, view });
  let reason = hard;
  layers.push({ layer: 'hard', pass: !hard, reason: hard || null });
  layers.push({ layer: 'network', pass: net.cls !== 'datacenter', class: net.cls, why: net.why });
  if (!reason && net.cls === 'unknown') reason = 'no_network_info';
  if (!reason) {
    const pr = checkProof(body.proof, { net, view, nowMs });
    layers.push({ layer: 'proof', pass: !pr, reason: pr || null, score: body.proof ? proofScore(body.proof.ix) : 0, dwell: body.proof ? body.proof.dwell : null });
    if (pr) reason = 'proof:' + pr;
  }
  if (!reason && sinceShareMs != null && sinceShareMs >= 0 && sinceShareMs < PROOF.shareQuietMs && net.cls !== 'consumer') {
    reason = 'timing:too_soon_after_share';
    layers.push({ layer: 'timing', pass: false, reason, since_share_ms: sinceShareMs });
  }
  const human = !reason;
  const stored = reason ? suppressedType(reason) : ev;
  return {
    excluded: !human,
    reason: reason || null,
    stored_as: stored,
    verdict: human ? 'human' : stored,
    network: { class: net.cls, asn: net.asn || null, org: net.org || null },
    layers,
    would_count: human && (ev === 'open' || ev === 'visit'),
    would_alert: human && (ev === 'open' || ev === 'visit'),
  };
}

export function eventPayload({ ua, cf = {}, body = {}, reason = '', decision = null }) {
  const net = classifyNetwork(cf);
  const pr = body.proof && typeof body.proof === 'object' ? body.proof : null;
  return {
    ref: body.ref || null,
    w: body.w || null,
    ua: String(ua || '').slice(0, 160),
    reason: reason || null,
    asn: cf.asn || cf.ASNum || null,
    org: cf.asOrganization || cf.asOrganisation || null,
    net: net.cls,
    colo: cf.colo || null,
    hf: Array.isArray(body.hf) && body.hf.length ? body.hf.slice(0, 8) : undefined,
    proof: pr ? { dwell: pr.dwell, vs: pr.vs, ix: pr.ix, span: pr.span, sw: pr.sw, sh: pr.sh, iw: pr.iw, ih: pr.ih, dpr: pr.dpr, tp: pr.tp } : undefined,
    layers: decision ? decision.layers : undefined,
  };
}

// Preview-only classifier. Never writes D1, never posts to Slack. Used by /api/design/library/preview-open
// so we can curl a preview Worker without touching production alerts. The body may carry everything the real route derives
// from the request: cf overrides, proof, view {valid, ts|age_ms, flag}, since_share_ms, owner flags.
export function previewOpenDecision(req, body = {}) {
  const ua = body.ua != null && body.ua !== '' ? String(body.ua) : (req.headers.get('user-agent') || '');
  const cf = { ...(req.cf || {}), ...(body.cf || {}) };
  const nowMs = body.now_ms || Date.now();
  let view = null;
  if (body.view && typeof body.view === 'object') view = { valid: body.view.valid !== false, ts: body.view.ts != null ? Number(body.view.ts) : nowMs - Number(body.view.age_ms || 0), flag: body.view.flag || 'h' };
  const d = decideOpen({
    ua, cf, body, nowMs, view,
    owner: { authed: !!body.authed, cookie: !!body.ownerCookie, network: !!body.ownerNetwork },
    sinceShareMs: body.since_share_ms != null ? Number(body.since_share_ms) : null,
  });
  return { ...d, slack: 'never on this route' };
}
