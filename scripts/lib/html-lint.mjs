// Tiny static HTML linter for the generated emails (no DOM): balanced tags, alt text, links, empty sections, copy rules.
const VOID = new Set(['img', 'br', 'hr', 'meta', 'link', 'input', 'source']);
export function lintHtml(html, { label = '' } = {}) {
  const issues = []; const add = (id, msg) => issues.push({ id, msg: `${label}: ${msg}` });
  const body = html.replace(/<script[\s\S]*?<\/script>/gi, '<script></script>').replace(/<style[\s\S]*?<\/style>/gi, '<style></style>').replace(/<!--[\s\S]*?-->/g, '');
  const stack = [];
  for (const m of body.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g)) {
    const [, close, tagRaw, attrs] = m; const tag = tagRaw.toLowerCase();
    if (VOID.has(tag) || /\/\s*$/.test(attrs)) continue;
    if (!close) stack.push(tag);
    else { const i = stack.lastIndexOf(tag); if (i < 0) add('stray-close', `</${tag}> without opener`); else { if (i !== stack.length - 1) add('mis-nested', `</${tag}> closes over <${stack.slice(i + 1).join('>,<')}>`); stack.length = i; } }
  }
  for (const t of stack) if (!['html', 'body', 'head'].includes(t)) add('unclosed', `<${t}> never closed`);
  for (const m of body.matchAll(/<img\b([^>]*)>/gi)) if (!/\balt=/.test(m[1])) add('img-alt', 'img without alt attribute: ' + m[0].slice(0, 80));
  for (const m of body.matchAll(/<img\b([^>]*)>/gi)) { const a = (m[1].match(/\balt="([^"]*)"/) || [])[1]; const role = /data-pid|class="portrait|data-mode|id="portrait-img"|data-photo/.test(m[1] + body.slice(Math.max(0, m.index - 140), m.index)); if (a === '' && /data-pid|frame|hf/.test(body.slice(Math.max(0, m.index - 120), m.index)) && !/data-photo/.test(m[1])) add('img-alt-empty', 'product image with empty alt'); }
  for (const m of body.matchAll(/<a\b([^>]*)>/gi)) { const h = (m[1].match(/\bhref="([^"]*)"/) || [])[1]; if (h == null) add('a-href', 'link without href: ' + m[0].slice(0, 80)); else if (h === '' || h === '#') add('a-href-empty', 'link to "' + h + '": ' + m[0].slice(0, 80)); else if (/undefined|null|\[object/.test(h)) add('a-href-bad', 'link ' + h.slice(0, 80)); }
  for (const m of body.matchAll(/<section\b[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)) { const txt = m[2].replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim(); if (txt.length < 8) add('empty-section', `section #${m[1]} has no text`); if (/\bundefined\b|\bnull\b|\[object Object\]|NaN/.test(txt)) add('bad-text', `section #${m[1]} contains "${(txt.match(/undefined|null|\[object Object\]|NaN/) || [''])[0]}"`); }
  const text = body.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ');
  if (/\bundefined\b|\[object Object\]|\bNaN\b/.test(text)) add('bad-text', 'literal undefined / NaN / [object Object] in the visible text');
  return issues;
}
export function copyRules(html, { label = '' } = {}) {
  const issues = []; const add = (id, msg) => issues.push({ id, msg: `${label}: ${msg}` });
  const vis = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ');
  if (/[\u2014\u2013]/.test(vis)) add('dash', 'em/en dash in visible copy');
  if (/\p{Extended_Pictographic}/u.test(vis.replace(/[\u2605\u2606\u2713\u2192\u00a9\u00ae\u2122]/g, ''))) add('emoji', 'emoji in visible copy');
  if (/!/.test(vis)) add('bang', 'exclamation mark in visible copy: ' + (vis.match(/.{0,30}!.{0,10}/) || [''])[0].replace(/\s+/g, ' '));
  return issues;
}

// the owner's structural rules, statically: offer callout first (promo/welcome), a CTA per section, one button style, code reminder + footer
export function structureRules(html, { label = '', promo = true, skipCta = false } = {}) {
  const issues = []; const add = (id, msg) => issues.push({ id, msg: `${label}: ${msg}` });
  const body = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
  const ids = [...body.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]); const dup = ids.filter((x, i) => ids.indexOf(x) !== i); if (dup.length) add('dup-id', 'duplicate id: ' + [...new Set(dup)].join(', '));
  const i0 = body.indexOf('<div class="email"'); const first = body.slice(i0, i0 + 220);
  if (promo && !/class="announce"/.test(first)) add('offer-first', 'promo email does not open with the offer callout');
  if (!promo && /class="announce"/.test(body)) add('offer-nonpromo', 'non-promo send carries an offer callout');
  const secs = [...body.matchAll(/<section\b[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)];
  for (const [, id, inner] of secs) { if (id === 'offer' || skipCta) continue; if (!/<a\b[^>]*class="btn/.test(inner)) add('section-cta', `section #${id} has no CTA button`); }
  const btns = [...body.matchAll(/<a\b([^>]*class="btn[^"]*"[^>]*)>/g)].map((m) => m[1]);
  const styled = btns.filter((b) => /style=/.test(b)); if (styled.length) add('btn-inline-style', `${styled.length} button(s) with inline style`);
  const classes = new Set(btns.map((b) => (b.match(/class="([^"]+)"/) || [])[1].replace(/\bblock\b/, '').trim())); if (classes.size > 1) add('btn-classes', 'button classes differ: ' + [...classes].join(' | '));
  const ending = body.indexOf('id="offer"'); const foot = body.indexOf('class="footer"');
  if (ending < 0) add('close', 'no code reminder / soft close section'); else if (foot < ending) add('close-order', 'footer comes before the code reminder');
  if (promo && !/class="code-pill"/.test(body)) add('code', 'promo email without the code pill'); if (!promo && /class="code-pill"/.test(body)) add('code-nonpromo', 'code on a non-promo send');
  for (const net of ['instagram', 'tiktok', 'pinterest']) if (!new RegExp(net, 'i').test(body.slice(foot))) add('footer-' + net, 'footer missing ' + net);
  return issues;
}
export const footerOf = (h) => { const i = h.indexOf('<div class="footer">'); if (i < 0) return ''; const f = h.slice(i, h.indexOf('</body>', i)).replace(/<script[\s\S]*?<\/script>/g, ''); const ic = (f.match(/<div class="icons">[\s\S]*?<\/div>/) || [''])[0]; return ic; };
