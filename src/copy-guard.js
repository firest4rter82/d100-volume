// Keep founder letters and email copy free of scraped website/blog chrome.
// Extract real founder/brand facts, then write a welcome letter — never paste raw page asides.

export const SITE_LEAK_RE = /thanks for finding this(?: blog)? post|blog post|website user experience|website ux|\bour website ux\b|user experience is working|click here(?: on our about page)?|lorem ipsum|finding this (?:blog )?post|finding this page|leave a comment|subscribe to (?:our )?newsletter|check out our glog|\bglog\b|see what else we['’]re cooking|\[\s*get the|scroll down to|this article\b|as you might have guessed/i;

const DROP_SENTENCE_RE = /culture casual chats|a little background on how we got here|by [A-Z][a-z]+ [A-Z][a-z]+\s*\|/i;

export function isSiteLeak(s) {
  const t = String(s || '');
  if (!t.trim()) return false;
  if (SITE_LEAK_RE.test(t)) return true;
  if (/\{\{[^}]+\}\}/.test(t) || /\{[a-z_]{3,}\}/i.test(t)) return true;
  return false;
}

export function sentencesOf(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function factScore(s) {
  let n = 0;
  if (/\b(I was|I started|we started|founded|living in|family|years back|picked|pressed|single-origin|squeeze|Spain|Cadiz|hometown|kitchen)\b/i.test(s)) n += 4;
  if (/\b(olive|oil|brand|product|bottle)\b/i.test(s)) n += 1;
  if (/\?$/.test(s) && s.length < 140) n -= 3;
  if (/c['’]mon|does it get better|visually stunning\?|extremely healthy\?/i.test(s)) n -= 4;
  return n;
}

export function extractStoryFacts(text) {
  const seen = new Set();
  const out = [];
  for (const s of sentencesOf(text)) {
    if (s.length < 40 || s.length > 360) continue;
    if (isSiteLeak(s) || DROP_SENTENCE_RE.test(s)) continue;
    if (/^(hello|hi|hey)[!.,]/i.test(s)) continue;
    const key = s.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
  }
  return out.sort((a, b) => factScore(b) - factScore(a)).slice(0, 6);
}

export function cleanParagraphs(paras) {
  return (Array.isArray(paras) ? paras : [paras])
    .map((s) => String(s || '').trim())
    .filter((s) => s && !isSiteLeak(s));
}

export function founderWelcomeLetter(t = {}, c = {}) {
  const founder = t.founder || {};
  const name = c.founder_name || founder.name || '';
  const first = name ? String(name).trim().split(/\s+/)[0] : '';
  const brand = t.display_name || t.name || 'the brand';
  const intel = t._intel || t.brand_intel || {};
  const pool = [
    c.story,
    founder.story,
    t.about_text,
    intel.founder_angle,
  ].filter(Boolean).join(' ');
  const facts = extractStoryFacts(pool);
  const paras = [];
  paras.push(first
    ? `Thanks for joining us at ${brand}. I'm ${first}, and I wanted to share a little of how this started.`
    : `Thanks for joining us at ${brand}. I wanted to share a little of how this started.`);
  if (facts.length) {
    paras.push(facts.slice(0, 2).join(' '));
    if (facts.length > 2) paras.push(facts.slice(2, 4).join(' '));
  } else if (intel.founder_angle) {
    paras.push(String(intel.founder_angle).trim());
  } else {
    paras.push(`${brand} started with a simple idea: make the good stuff easy to reach for every day. I wanted to share a little of that story with you, now that you are here.`);
  }
  paras.push(`I'm glad you're here. If you want a place to start, my founder picks are just below. Thanks for being part of this. Shop whenever you are ready.`);
  return paras.slice(0, 4);
}

export function letterParagraphs(t = {}, c = {}, kind = 'welcome2') {
  const raw = [
    ...(Array.isArray(c.body) ? c.body : []),
    typeof c.story === 'string' ? c.story : '',
    typeof c.note === 'string' ? c.note : '',
  ].filter(Boolean);
  const cleaned = cleanParagraphs(raw);
  const leaked = raw.some(isSiteLeak);
  if (kind === 'welcome2') {
    if (leaked || cleaned.length < 2) return founderWelcomeLetter(t, c);
    return cleaned.slice(0, 4);
  }
  if (leaked) return cleaned.length ? cleaned.slice(0, 4) : founderWelcomeLetter(t, c);
  return cleaned;
}

export function sanitizeWelcomeCopy(welcome, p = {}) {
  const t = { ...(p.theme || {}), display_name: p.brand_name, _intel: p.brand_intel || p.copy?.intel };
  const list = Array.isArray(welcome) ? welcome.map((slot) => ({ ...(slot || {}) })) : [];
  if (list[1]) {
    const body = letterParagraphs(t, list[1], 'welcome2');
    list[1] = { ...list[1], body };
    if (isSiteLeak(list[1].story)) list[1].story = body[1] || body[0];
    if (isSiteLeak(list[1].headline)) list[1].headline = t.founder?.name ? `Why I Started ${t.display_name || t.name || 'This'}.` : `The Story Behind ${t.display_name || t.name || 'This'}.`;
    if (isSiteLeak(list[1].sub)) list[1].sub = `A welcome from ${list[1].founder_name || t.founder?.name || 'our founder'}, and the story behind the brand.`;
  }
  if (list[7] && Array.isArray(list[7].body)) {
    const body = cleanParagraphs(list[7].body);
    if (body.length) list[7] = { ...list[7], body };
  }
  return list;
}

export const COPY_HYGIENE_PATTERNS = [
  { id: 'blog-post', re: /blog post/i, message: 'raw "blog post" phrase' },
  { id: 'website-ux', re: /website user experience|website ux|user experience is working/i, message: 'website UX / meta aside' },
  { id: 'click-here', re: /click here/i, message: '"click here" leak' },
  { id: 'lorem', re: /lorem ipsum/i, message: 'lorem ipsum placeholder' },
  { id: 'unreplaced-mustache', re: /\{\{[^}]+\}\}/, message: 'unreplaced {{token}}' },
  { id: 'finding-this-post', re: /thanks for finding this/i, message: 'blog-greeting leftover' },
];
