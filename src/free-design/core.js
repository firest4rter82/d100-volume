// t57 fd1: YOUR_AGENCY_NAME free-design reply page (the owner t517u-t521u). Pure helpers: website from email, free-mail check, API keys,
// job -> public status, the fixed page copy (note, funnel). No I/O here except crypto hashing.
// This feature is separate from the D100 gifts: D100 never derives a website from an email (it always uses the site the owner types).
import { normalizeUrl } from '../scrape.js';

// One Loom for every page (the owner t518u/t521u). Paste the loom.com/share/... link here and redeploy; blank = placeholder panel.
export const FREE_DESIGN_LOOM_URL = ''; // set your own Loom share link (loom share URL) here and redeploy; blank = placeholder panel
export const FD_BOOK_URL = 'https://cal.com/your-handle/audit';
export const FD_OFFER = { discount_type: 'percent', discount_value: 10, discount_percent: 10, discount_code: 'WELCOME10', discount_source: 'manual' };

export const FREE_MAIL = new Set(['gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'hotmail.co.uk', 'live.com', 'msn.com', 'yahoo.com', 'yahoo.co.uk', 'ymail.com', 'rocketmail.com', 'icloud.com', 'me.com', 'mac.com', 'aol.com', 'proton.me', 'protonmail.com', 'pm.me', 'gmx.com', 'gmx.net', 'mail.com', 'zoho.com', 'yandex.com', 'yandex.ru', 'hey.com', 'fastmail.com', 'tutanota.com', 'qq.com', '163.com', 'comcast.net', 'verizon.net', 'att.net', 'sbcglobal.net']);
export const isFreeMailDomain = (d) => { const x = String(d || '').toLowerCase().trim(); return FREE_MAIL.has(x) || /^(yahoo|hotmail|outlook|live|gmx|aol)\.[a-z.]+$/.test(x); };
export const emailDomain = (email) => { const m = /^[^@\s]+@([a-z0-9.-]+\.[a-z]{2,})$/i.exec(String(email || '').trim()); return m ? m[1].toLowerCase() : null; };

// -> { website, source: 'given' | 'email', host } | { error, reason }
export function resolveWebsite({ email, website }) {
  if (website && String(website).trim()) {
    try { const w = normalizeUrl(website); return { website: w, source: 'given', host: new URL(w).hostname.replace(/^www\./, '') }; }
    catch (e) { return { error: 'bad_website', reason: 'The website is not a valid URL.' }; }
  }
  const d = emailDomain(email);
  if (!d) return { error: 'bad_email', reason: 'No website given and the email has no usable domain.' };
  if (isFreeMailDomain(d)) return { error: 'free_mail', reason: 'No website given and ' + d + ' is a free email provider, so there is no brand site to build from.' };
  return { website: 'https://' + d, source: 'email', host: d };
}
// "taffy.com" -> "Taffy", "the-good-co.co.uk" -> "The Good Co"
export function brandFromHost(host) {
  const parts = String(host || '').replace(/^www\./, '').split('.');
  let label = parts[0] || '';
  if (parts.length > 2 && /^(co|com|org|net)$/.test(parts[parts.length - 2])) label = parts[parts.length - 3] || label;
  return label.split(/[-_]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
}

// ---- API keys: only the SHA-256 hash is stored (KV fd:key:<hash>) ----
const hexOf = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export async function hashKey(key) { return hexOf(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(key || '')))); }
export function newApiKey() { const b = crypto.getRandomValues(new Uint8Array(24)); return 'lm_' + [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); }
export function keyFromRequest(req) {
  const a = req.headers.get('authorization') || '';
  const m = /^Bearer\s+(\S+)$/i.exec(a);
  return (m && m[1]) || req.headers.get('x-api-key') || '';
}

// ---- public status from the record + the prospect's generate job ----
// queued: job made, nothing run yet | running | ready: welcome email 1 rendered | failed (+ reason)
export function statusOf(rec, p) {
  if (rec && rec.status === 'failed') return { status: 'failed', reason: rec.reason || 'Failed' };
  if (!p) return { status: 'failed', reason: 'Record has no generation job' };
  let job = p.gen_job; if (typeof job === 'string') { try { job = JSON.parse(job); } catch (e) { job = null; } }
  const img = ((p.samples && p.samples.welcome) || [])[0] || ((p.designs && p.designs.welcome) || [])[0] || null;
  if (!job) return { status: 'queued' };
  const tasks = job.tasks || [];
  if (job.status === 'running') return { status: tasks.some((t) => t.status !== 'pending') ? 'running' : 'queued', step: (tasks.find((t) => t.status === 'running') || tasks.find((t) => t.status === 'pending') || {}).label || null };
  if (job.status === 'done') return img ? { status: 'ready' } : { status: 'failed', reason: 'The welcome email did not render' };
  const bad = tasks.filter((t) => t.status === 'error' || t.status === 'failed').map((t) => t.label + (t.error ? ': ' + String(t.error).slice(0, 160) : ''));
  return { status: 'failed', reason: job.error || bad.join('; ') || ('Generation ' + (job.status || 'stopped')) };
}

// ---- fixed page copy (5th-grade reading level) ----
// t57 fd3 (the owner t535u): address the prospect by first name when the API got one. Trim, first word only, title case;
// junk (empty, email, digits, symbols, over 20 chars, placeholders) is ignored and the page stays as it is without a name.
export function cleanFirstName(v) {
  let s = String(v || '').trim().split(/[\s,]+/)[0] || '';
  if (!s || s.length > 20 || /[@\d]/.test(s) || !/^[\p{L}][\p{L}'’.-]*$/u.test(s)) return '';
  if (/^(there|friend|null|undefined|none|n\/a|na|test|user|customer|sir|madam)$/i.test(s)) return '';
  s = s.toLowerCase().replace(/(^|[-'’.])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
  return s;
}
export function noteText(brand, first = '') {
  return 'Hey ' + (first || 'guys') + ',\n\nI spent some time on ' + brand + ' this week. I went through your site, your pop up, your ads and the whole journey after someone lands on it, so I could see it the way your customers do.\n\n' +
    '~~Your emails are good.~~\nYour emails could be making you a lot more money.\n\n' +
    'Instead of pitching you like everyone else in your inbox, I went ahead and made one mock-up of what an email in this system could look like.\n\n' +
    'If you like it, I\'d love to build this whole system out for ' + brand + '.\n\n' +
    'PS. I\'d love to be part of something big, and I think ' + brand + ' is headed there.';
}
export const heroHeadline = 'Our email retention system';
export const heroHeadlineRest = 'we want to build for';
export const heroHeadlineRestNamed = "here's our email retention system we'll build for";
export const heroSub = (brand) => 'We want to build ' + brand + ' an email marketing system that keeps your customers coming back to buy again, so you can scale profitably.';
// who buys, as a short plain phrase from the brand read ("busy moms who want healthy snacks"), else "your customers"
export function icpPhrase(intel) {
  const raw = String((intel && ((intel.v6 && intel.v6.icp) || intel.icp)) || '').replace(/\s+/g, ' ').trim();
  if (!raw) return 'your customers';
  let s = raw.split(/[.;:(\u2014]|,\s(?:aged?|age|who are)\b/i)[0].trim();
  s = s.replace(/^(the\s+)?(ideal\s+)?(customer|icp|buyer)s?\s+(is|are)\s+/i, '').replace(/\b\d{2}\s*[-\u2013to ]+\s*\d{2}\b/g, '').replace(/\s{2,}/g, ' ').trim();
  const words = s.split(' ').filter(Boolean);
  if (!s || words.length > 9 || words.length < 2 || /\d/.test(s)) return 'your customers';
  return s[0].toLowerCase() + s.slice(1);
}
// The funnel walkthrough (the owner's flowchart, t522u). Identical on every brand except the brand name, logo and colours:
// fixed copy, no model call. Email counts: 6 + 7 = 13 flows, 30 + 17 = 47 emails (custom-length upsell / replenishment
// sequences are not counted, as on the flowchart).
export const FUNNEL = {
  optins: ['Mobile & desktop pop up', 'Checkout page opt-in', 'Footer opt-in'],
  traffic: ['Ads', 'Social', 'Search'],
  pre: [{ name: 'Welcome', emails: 8 }, { name: 'Site abandonment', emails: 2 }, { name: 'Browse abandonment', emails: 6 }, { name: 'Potential purchase', emails: 2 }, { name: 'Cart abandonment', emails: 6 }, { name: 'Checkout abandonment', emails: 6 }],
  post: [{ name: 'First-time buyer', emails: 4 }, { name: 'Repeat buyer', emails: 2 }, { name: 'VIP', emails: 3 }, { name: 'Upsell / cross-sell', emails: 2, plus: true }, { name: 'Replenishment reminder', emails: 2, plus: true }, { name: 'Winback', emails: 2 }, { name: 'Sunset unengaged', emails: 2 }],
  campaignTypes: ['Promotional', 'Re-engagement', 'Seasonal', 'Product', 'Engagement', 'Authority', 'Trust', 'Brand building', 'Humor'],
  campaignStats: ['About 50% of email revenue', '3 value emails for every 1 sales email', 'Consistent calendar'],
  segments: ['Preference-based', 'Zero-party data', 'Engaged', 'Inactive', 'VIP', 'Past purchasers', 'Exclusion', 'Window shoppers', 'Non-buyers'],
  chain: ['Traffic', 'Pop up', 'Before-purchase flows', 'After-purchase flows', 'Campaigns'],
  chainEnd: '30–40% of Shopify revenue from email',
  benefits: [
    { icon: 'roas', text: 'Lower breakeven ROAS' },
    { icon: 'cpa', text: 'Lower cost per customer (CPA)' },
    { icon: 'ltv', text: 'Higher lifetime value and more repeat buyers' },
    { icon: 'cash', text: 'More cash for inventory and ads' },
    { icon: 'profit', text: 'Higher profit, since email costs almost nothing to send' },
    { icon: 'shield', text: 'A reliable backend marketing strategy' },
  ],
};
const sum = (xs) => xs.reduce((a, x) => a + x.emails, 0);
export function funnelData(brand) {
  const F = FUNNEL;
  const preEmails = sum(F.pre), postEmails = sum(F.post);
  return { ...F, brand, preFlows: F.pre.length, postFlows: F.post.length, preEmails, postEmails, flows: F.pre.length + F.post.length, emails: preEmails + postEmails };
}
