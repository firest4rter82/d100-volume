// t439u (the owner, Bite QA): the footer's informational pages carry the facts the welcome series needs. Bite's footer links
// /pages/ingredients, /pages/sustainability, /pages/frequently-asked-questions and a blog, none of which were fetched, so
// "How It's Made" had no ingredient facts and W7 had no site FAQs. This module classifies footer links, fetches up to 5 key info
// pages side by side inside a short deadline, and extracts structured ingredients, how-to-use steps, FAQ pairs and brand-story /
// sustainability snippets for the planners.

export const INFO_KINDS = [
  ['ingredients', /ingredient|what.?s inside|formula/i],
  ['how_its_made', /how.?it.?s.?made|how.?we.?make|our.?process|made.?with|craft/i],
  ['how_to_use', /how.?to.?use|directions|instructions|how.?it.?works|ritual/i],
  ['sustainability', /sustainab|planet|impact|eco\b|zero.?waste|recycl/i],
  ['faq', /faq|frequently|questions|help.?center/i],
  ['learn', /^learn|\/learn|education|science/i],
  ['about', /about|our.?story|mission|who.?we.?are/i],
];
const GUESS = { ingredients: ['/pages/ingredients'], how_its_made: ['/pages/how-its-made'], how_to_use: ['/pages/how-to-use'], sustainability: ['/pages/sustainability'], faq: ['/pages/faq', '/pages/faqs', '/pages/frequently-asked-questions'], learn: ['/pages/learn'], about: ['/pages/about-us', '/pages/about'] };
const PRIORITY = ['ingredients', 'how_its_made', 'how_to_use', 'faq', 'sustainability', 'learn', 'about'];
export const INFO_MAX_PAGES = 5;
export const INFO_DEADLINE_MS = 9000;

export function classifyInfoLink(label, href) {
  let path = '';
  try { path = new URL(href).pathname; } catch (e) { path = String(href || ''); }
  if (/\/(products|collections|cart|account|policies|search)\b/i.test(path) || /^mailto:|^tel:/i.test(String(href || ''))) return '';
  const hay = (String(label || '') + ' ' + path.replace(/[-_]/g, ' ')).toLowerCase();
  for (const [k, re] of INFO_KINDS) if (re.test(hay)) return k;
  return '';
}

export function footerLinksFromHtml(html, base) {
  const foot = (String(html || '').match(/<footer[\s\S]*?<\/footer>/i) || [''])[0];
  const out = [];
  for (const m of foot.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let href; try { href = new URL(m[1], base).href; } catch (e) { continue; }
    const label = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (!label || out.some((x) => x.href === href)) continue;
    out.push({ label: label.slice(0, 40), href });
  }
  return out;
}

// which pages to fetch: footer links first (same host only), then common guesses for missing kinds, in PRIORITY order
export function planInfoPages(links, base, { have = {}, max = INFO_MAX_PAGES } = {}) {
  let host = ''; try { host = new URL(base).host.replace(/^www\./, ''); } catch (e) { }
  const byKind = {};
  for (const l of links || []) {
    let u; try { u = new URL(l.href, base); } catch (e) { continue; }
    if (u.host.replace(/^www\./, '') !== host) continue;
    const k = classifyInfoLink(l.label, u.href); if (!k || byKind[k]) continue;
    byKind[k] = { kind: k, url: u.origin + u.pathname, label: l.label, from: 'footer' };
  }
  const plan = [];
  for (const k of PRIORITY) {
    if (plan.length >= max) break;
    if (k === 'about' && have.about) continue;
    if (k === 'faq' && have.faq) continue;
    if (byKind[k]) plan.push(byKind[k]);
    else if (['ingredients', 'how_to_use', 'faq'].includes(k) && plan.length < max - 1 && GUESS[k]) plan.push({ kind: k, url: new URL(GUESS[k][0], base).href, label: k, from: 'guess', alts: GUESS[k].slice(1).map((p) => new URL(p, base).href) });
  }
  return { plan: plan.slice(0, max), footer_kinds: Object.keys(byKind), footer_found: Object.values(byKind).map((x) => ({ kind: x.kind, url: x.url, label: x.label })) };
}

const QA_PREFIX = (s) => String(s || '').replace(/^\s*[QA]\s*[:.]\s*/i, '');
const ENT = (s) => String(s || '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;|&lsquo;|&#x27;/g, "'").replace(/&quot;|&ldquo;|&rdquo;/g, '"').replace(/&ndash;|&mdash;/g, '-');
const strip = (h) => ENT(String(h || '').replace(/<(script|style|noscript|svg|iframe)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const mainOf = (html) => { const s = String(html || ''); const m = s.match(/<main[\s\S]*?<\/main>/i); return (m ? m[0] : s).replace(/<(header|footer|nav)\b[\s\S]*?<\/\1>/gi, ' '); };
const sentences = (text) => String(text || '').split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter((x) => x.length >= 40 && x.length <= 260 && !/cookie|newsletter|subscribe|sign up|add to cart|©|all rights reserved|javascript/i.test(x));

// Ingredient facts: headings / strong labels followed by a short description, or list items "Name: what it does"
export function extractIngredients(html) {
  const m = mainOf(html), out = [], seen = new Set();
  const push = (name, note) => {
    name = strip(name).replace(/[:\-–]+$/, '').trim(); note = strip(note);
    if (!name || name.length < 3 || name.length > 48 || /^(ingredients?|our ingredients|shop|shop now|learn more|faq|read more)$/i.test(name) || note.length < 20) return;
    const k = name.toLowerCase(); if (seen.has(k)) return; seen.add(k);
    out.push({ name, note: note.slice(0, 220) });
  };
  for (const x of m.matchAll(/<(h[2-5]|strong|b)\b[^>]*>([^<]{2,80})<\/\1>\s*(?:<\/?[a-z][^>]*>\s*){0,6}([^<]{25,400})/gi)) push(x[2], x[3]);
  for (const x of m.matchAll(/<li\b[^>]*>([\s\S]{6,400}?)<\/li>/gi)) { const t = strip(x[1]); const mm = t.match(/^([A-Z][^:]{2,46}):\s*(.{12,})$/); if (mm) push(mm[1], mm[2]); }
  // full ingredient lists set as text: "Toothpaste Bits Mint: Erythritol, Xylitol, Calcium Carbonate, ..." (Bite)
  const text = strip(m);
  for (const x of text.matchAll(/([A-Z][A-Za-z0-9'&\- ]{2,44}?):\s*([^:]{20,500}?)(?=\s+[A-Z][A-Za-z0-9'&\- ]{2,44}:|$)/g)) { if ((x[2].match(/,/g) || []).length >= 2) push(x[1], x[2]); }
  // page order (the hero product's list usually comes first)
  const pos = (n) => { const i = text.indexOf(n); return i < 0 ? 1e9 : i; };
  return out.sort((a, b) => pos(a.name) - pos(b.name)).slice(0, 16);
}
export function extractSteps(html) {
  const m = mainOf(html), out = [];
  for (const x of m.matchAll(/<li\b[^>]*>([\s\S]{10,400}?)<\/li>/gi)) { const t = strip(x[1]); if (t.length >= 15 && t.length <= 240 && !/cancel|refund|business days|email us|order|shipping|subscription|account/i.test(t) && /\b(chew|brush|apply|use|rinse|mix|take|add|pour|spray|massage|wash|swish|spit|wet|pop|place)\b/i.test(t)) out.push(t); }
  const text = strip(m);
  for (const x of text.matchAll(/\bstep\s*(\d)\s*[:.\-–]?\s*([^.]{10,200}\.)/gi)) out.push(x[2].trim());
  return [...new Set(out)].slice(0, 6);
}
export function extractFaqs(html) {
  const s = String(html || ''), out = [];
  for (const x of s.matchAll(/<details\b[\s\S]*?<summary\b[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi)) { const q = QA_PREFIX(strip(x[1])), a = QA_PREFIX(strip(x[2])); if (q.length >= 8 && q.length <= 200 && a.length >= 10) out.push({ q, a: a.slice(0, 400) }); }
  if (out.length < 2) for (const x of mainOf(s).matchAll(/<(h[2-6]|button|strong|p)\b[^>]*>([^<]{8,200}\?)\s*<\/\1>\s*(?:<\/?[a-z][^>]*>\s*){0,8}([^<]{15,600})/gi)) { const q = QA_PREFIX(strip(x[2])), a = QA_PREFIX(strip(x[3])); if (!out.some((f) => f.q === q)) out.push({ q, a: a.slice(0, 400) }); }
  return out.slice(0, 10);
}

export async function footerInfoPages(fetchText, base, { links = [], homeHtml = '', have = {}, max = INFO_MAX_PAGES, deadlineMs = INFO_DEADLINE_MS } = {}) {
  const t0 = Date.now();
  const all = [...(links || []), ...footerLinksFromHtml(homeHtml, base)];
  const { plan, footer_kinds, footer_found } = planInfoPages(all, base, { have, max });
  const timeout = (ms) => new Promise((res) => setTimeout(() => res(''), ms));
  const got = await Promise.all(plan.map(async (pg) => {
    for (const u of [pg.url, ...(pg.alts || [])]) {
      const left = deadlineMs - (Date.now() - t0); if (left < 500) return { ...pg, html: '' };
      const html = await Promise.race([Promise.resolve().then(() => fetchText(u)).catch(() => ''), timeout(left)]);
      if (html && strip(mainOf(html)).length > 80) return { ...pg, url: u, html };
    }
    return { ...pg, html: '' };
  }));
  const out = { pages: [], footer_links: all.length, footer_kinds, footer_found, ingredients: [], how_to_use: [], faqs: [], story: '', sustainability: '', made: '', ms: 0 };
  for (const pg of got) {
    const ok = !!pg.html; const text = ok ? strip(mainOf(pg.html)) : '';
    out.pages.push({ kind: pg.kind, url: pg.url, from: pg.from, ok, chars: text.length });
    if (!ok) continue;
    if (pg.kind === 'ingredients' || pg.kind === 'how_its_made' || pg.kind === 'learn') { for (const i of extractIngredients(pg.html)) if (!out.ingredients.some((x) => x.name.toLowerCase() === i.name.toLowerCase())) out.ingredients.push(i); }
    if (pg.kind === 'how_its_made' || pg.kind === 'ingredients') out.made = out.made || sentences(text).slice(0, 3).join(' ').slice(0, 600);
    if (pg.kind === 'how_to_use' || pg.kind === 'learn' || pg.kind === 'faq') out.how_to_use.push(...extractSteps(pg.html));
    if (pg.kind === 'faq') { const fq = extractFaqs(pg.html); out.faqs.push(...fq); for (const f of fq) if (!/cancel|refund|order|shipping|subscription/i.test(f.q + ' ' + f.a) && (/how (do|should|can) (i|you|we)\b.*\buse|how to use|directions|how often/i.test(f.q))) out.how_to_use.push(f.a); }
    if (pg.kind === 'sustainability') out.sustainability = sentences(text).slice(0, 3).join(' ').slice(0, 600);
    if (pg.kind === 'about') out.story = sentences(text).slice(0, 3).join(' ').slice(0, 600);
  }
  out.ingredients = out.ingredients.slice(0, 16); out.how_to_use = [...new Set(out.how_to_use)].slice(0, 6); out.faqs = out.faqs.slice(0, 10);
  out.ms = Date.now() - t0;
  return out;
}

// planner lines (design library catalogue prompt)
export function infoPromptLines(info) {
  if (!info) return [];
  const lines = [];
  if ((info.ingredients || []).length) lines.push("INGREDIENTS / HOW IT'S MADE (from the brand's own info pages, use for W4 How It's Made):\n" + info.ingredients.slice(0, 10).map((i, k) => 'ING-' + String(k + 1).padStart(2, '0') + ' ' + i.name + (i.note ? ': ' + i.note : '')).join('\n'));
  if (info.made) lines.push("HOW IT'S MADE (site text): " + info.made);
  if ((info.how_to_use || []).length) lines.push('HOW TO USE / DAILY RITUAL (from the site, use for W5 Product Education): ' + info.how_to_use.slice(0, 5).join(' | '));
  if (info.sustainability) lines.push('SUSTAINABILITY (site text): ' + info.sustainability);
  return lines;
}
