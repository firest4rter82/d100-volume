// The ONE footer every email uses (W1-W8 and campaigns): logo (or wordmark), up to 3 nav links, Instagram + TikTok + Pinterest icons
// (always all three; a missing profile links to the brand site), tagline, legal + the offer line. Identical markup on every email.
import { esc } from '../../util.js';

const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; const c = s.slice(0, n + 1); const sp = c.lastIndexOf(' '); return (sp > n * 0.6 ? c.slice(0, sp) : s.slice(0, n)).replace(/[,;:\s]+$/, ''); };

export function socialIcons(c, so = {}, site = '#') {
  const safe = (u) => (/^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '');
  const a = (href, label, svg) => `<a href="${esc(safe(href) || site || '#')}" aria-label="${label}">${svg}</a>`;
  const ig = `<svg width="16" height="16" viewBox="0 0 14 14" fill="none"><rect x="1" y="1" width="12" height="12" rx="3" stroke="${c}" stroke-width="1.2"/><circle cx="7" cy="7" r="2.7" stroke="${c}" stroke-width="1.2"/><circle cx="10.4" cy="3.6" r="0.7" fill="${c}"/></svg>`;
  const tk = `<svg width="16" height="16" viewBox="0 0 14 14" fill="none"><path d="M8.2 2v6.05a2.35 2.35 0 1 1-2-2.32" stroke="${c}" stroke-width="1.2" stroke-linecap="round"/><path d="M8.2 4.2c.7.9 1.8 1.55 3.1 1.7V7.4c-1.35-.1-2.5-.6-3.1-1.25" stroke="${c}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const pin = `<svg width="16" height="16" viewBox="0 0 14 14" fill="none"><circle cx="7" cy="7" r="5.9" stroke="${c}" stroke-width="1.2"/><path d="M6.1 10.9 7.3 6.1" stroke="${c}" stroke-width="1.2" stroke-linecap="round"/><path d="M5.2 7.4C4.6 6 5.3 4.4 6.9 4.2c1.5-.2 2.5.8 2.4 2-.1 1.2-.8 2.1-1.7 2.1-.6 0-1-.4-.9-1" stroke="${c}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  return a(so.instagram, 'Instagram', ig) + a(so.tiktok, 'TikTok', tk) + a(so.pinterest, 'Pinterest', pin);
}

export function footerNav(t) {
  const nav = []; const seen = new Set();
  for (const n of (t.nav || [])) { const l = String(n.label || '').trim(); const key = l.toLowerCase(); if (!l || l.length > 22 || seen.has(key) || /^(home|cart|account|log ?in|search|sign ?in)$/i.test(l)) continue; seen.add(key); nav.push(l); if (nav.length >= 3) break; }
  return nav;
}

// { t, brand, logoUrl, paper, ob }  ob = offerBits(offer)
export function footerHtml({ t = {}, brand = 'Brand', logoUrl = '', paper = '#FFFFFF', ob = { amount: '', code: '' } }) {
  const host = (() => { try { return new URL(t.url).hostname.replace(/^www\./, ''); } catch (e) { return ''; } })();
  const nav = footerNav(t);
  const year = new Date().getUTCFullYear();
  return `<div class="footer">${logoUrl ? `<img class="flogo" id="flogo" src="${esc(logoUrl)}" alt="${esc(brand)}">` : `<div class="wordmark d">${esc(brand)}</div>`}
${nav.length ? `<div class="nav">${nav.map(esc).join('<i>·</i>')}</div>` : ''}<div class="icons">${socialIcons(paper, t.socials || {}, t.url || '#')}</div>
${t.tagline ? `<div class="tagline">${esc(clip(t.tagline, 90))}</div>` : ''}
<div class="legal">© ${year} ${esc(brand)}. All rights reserved.<br>${host ? `Sent because you signed up at ${esc(host)}. ` : ''}${ob.amount ? `Offer: ${esc(String(ob.amount || '').toLowerCase())}${ob.code ? `, code ${esc(ob.code)}` : ''}.<br>` : ''}Unsubscribe · Privacy Policy</div></div>`;
}

// shared footer CSS (same values W1 has always used); topPad leaves room for the code-reminder card that overlaps it
export const footerCss = (ink, paper, topPad = 92) => `.footer{position:relative;background:${ink};color:${paper};border-radius:40px 40px 0 0;padding:${topPad}px 36px 32px;text-align:center}
.footer .flogo{height:56px;width:auto;max-width:200px;margin:0 auto 22px;filter:brightness(0) invert(1)}
.footer .wordmark{color:${paper};margin-bottom:22px;font-size:30px;line-height:1.1}.icons{display:flex;justify-content:center;gap:14px;margin-bottom:20px}
.nav{font-size:13px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;margin-bottom:20px}.nav i{font-style:normal;opacity:.45;margin:0 9px}
.tagline{font-size:14px;margin-bottom:14px}
.legal{font-size:13px;line-height:1.55;opacity:.75}`;
