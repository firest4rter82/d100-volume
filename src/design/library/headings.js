// t64 (the owner t425u): headings are always capitalised - Title Case on every hero headline and section heading (or the brand's own
// uppercase display via CSS on caps brands). Never sentence case ("Steep a cup of deep comfort" -> "Steep a Cup of Deep Comfort").
const SMALL = new Set(['a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'so', 'yet', 'on', 'at', 'to', 'by', 'of', 'in', 'with', 'as', 'vs', 'via', 'per', 'from', 'into', 'off', 'up']);
const WORD = /[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ0-9'’]*/g;
function caseWord(w, first, afterBreak) {
  if (/[A-Z]/.test(w.slice(1)) || /\d/.test(w)) return w; // iPhone, RIDGE, SPF30: the brand's own casing stays
  const low = w.toLowerCase();
  if (!first && !afterBreak && SMALL.has(low)) return low;
  return low.charAt(0).toUpperCase() + low.slice(1);
}
// Title Case the text of an HTML fragment, leaving tags and entities untouched
export function titleCaseHtml(html) {
  let first = true, brk = false;
  return String(html || '').split(/(<[^>]*>|&[#a-zA-Z0-9]+;)/).map((part) => {
    if (!part || part[0] === '<' || (part[0] === '&' && part.endsWith(';'))) return part;
    let last = 0, out = '';
    part.replace(WORD, (w, i) => {
      const gap = part.slice(last, i);
      if (/[:!?.—–]\s*$/.test(gap)) brk = true;
      // the second half of a hyphenated word is capitalised like a word of its own ("Just-Picked")
      const hy = /-$/.test(gap) && !/\s-$/.test(gap);
      out += gap + caseWord(w, first, brk || hy);
      first = false; brk = false; last = i + w.length; return w;
    });
    return out + part.slice(last);
  }).join('');
}
export const titleCase = (s) => titleCaseHtml(String(s || ''));
// t57 v225 (the owner t452u): no lone number / short word on its own headline line ("RITUAL. / 7 / MINUTES FLAT"). A number or a 1-2 letter
// word is bound to the next word with a non-breaking space ("7&nbsp;MINUTES", "15%&nbsp;OFF"), the last two words of a heading are
// bound when the last one is short, and a <br> right before a single short token is dropped.
const NB = '\u00A0';
export function bindOrphansText(t) {
  let s = String(t || '');
  s = s.replace(/\b([A-Za-z]{2,5})-([A-Za-z]{2,6})\b/g, '$1\u2011$2'); // PRE-DATE never splits at its hyphen
  s = s.replace(/(^|[\s(])([$£€]?\d[\d.,:%x+]*|[A-Za-z]{1,2}|&amp;|&)[ \t]+(?=[^\s<])/g, (m, a, w) => a + w + NB);
  s = s.replace(/([^\s<>]{1,})[ \t]+([^\s<>]{1,6}[.!?]?)\s*$/, (m, a, b) => a + NB + b);
  return s;
}
export function bindOrphansHtml(html) {
  let h = String(html || '');
  h = h.replace(/<br\s*\/?>\s*([^\s<]{1,3})\s*(?=<br|$)/gi, ' $1');
  h = h.replace(/<br\s*\/?>\s*([$£€]?\d[\d.,%]*)\s+/gi, '<br>$1' + NB);
  return h.split(/(<[^>]*>)/).map((p) => (p && p[0] === '<') ? p : bindOrphansText(p)).join('');
}
const HEAD_RE = /<(h1|h2|h3|div|td|p|span)\b([^>]*?\bclass="(?:[^"]*\s)?(?:h1|h2|fhead|rem-h)(?:\s[^"]*)?"[^>]*)>([\s\S]*?)<\/\1>/g;
const HTAG_RE = /<(h1|h2|h3)\b([^>]*)>([\s\S]*?)<\/\1>/g;
export function titleCaseHeadings(html) {
  const fix = (m, tag, attrs, inner) => (/<(div|td|table|tr|p|h[1-6])\b/i.test(inner) || /data-no-tc/.test(attrs) ? m : `<${tag}${attrs}>${titleCaseHtml(inner)}</${tag}>`);
  const bind = (m, tag, attrs, inner) => (/<(div|td|table|tr|p|h[1-6])\b/i.test(inner) ? m : '<' + tag + attrs + '>' + bindOrphansHtml(inner) + '</' + tag + '>');
  return String(html || '').replace(HEAD_RE, fix).replace(HTAG_RE, fix).replace(HEAD_RE, bind).replace(HTAG_RE, bind);
}

// t64r3 (the owner t429u): section headings speak to the brand's ICP and category - never generic boilerplate.
export const ICP_HEADING_RULE = 'Section headings (including review and social-proof headings) must speak directly to this brand\'s ICP and product category, in their own words, about their moment, goal or worry ("Slow Mornings, Steeped Right", "Roasting Without the Smoke"). NEVER generic filler: "Real reviews, real people", "What customers say", "What our customers are saying", "Customer favorites", "Happy customers", "Loved by thousands", "Your questions, answered".';
export const GENERIC_HEADING_RE = /\b(real\s+reviews?|real\s+people|real\s+customers|what\s+(our\s+)?(customers|people|owners|shoppers)\s+(are\s+)?(say|saying)|customer\s+(favou?rites?|reviews?|love)|happy\s+customers|loved\s+by\s+(thousands|customers|many)|from\s+people\s+who\s+love\s+it|your\s+questions,?\s+answered|what\s+makes\s+it\s+different|why\s+choose\s+us)\b/i;
const plain = (h) => String(h || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
export const isGenericHeading = (h) => GENERIC_HEADING_RE.test(plain(h));
// deterministic ICP-leaning fallback (brand + category words from the scrape); the prompts above do the real work
export function icpHeadingFor(type, { brand = '', noun = '' } = {}) {
  const b = String(brand || '').trim(), n = String(noun || '').trim();
  if (/review|quote|proof/.test(type)) return n ? `Why ${n} People<br>Keep Reordering` : `Why ${b || 'Our'} Fans<br>Keep Reordering`;
  if (/versus|compar/.test(type)) return n ? `${n}, Without<br>the Compromise` : `The ${b || 'Better'} Difference,<br>Side by Side`;
  if (/sms|faq/.test(type)) return n ? `Asked About ${n}<br>Before Buying` : `Asked Before<br>You Buy`;
  return n ? `Made for Your<br>${n} Routine` : `Made for Your<br>Everyday`;
}
const nounOf = (cat) => { const p = cat && cat.products && cat.products[0]; const t = (cat && (cat.category || cat.category_noun)) || (p && (p.type || p.product_type)) || ''; return /^[A-Za-z][A-Za-z &-]{2,24}$/.test(String(t)) ? String(t).trim() : ''; };
export function scrubGenericHeadings(plan, cat) {
  if (!plan || !Array.isArray(plan.sections)) return plan;
  const brand = (cat && cat.brand) || ''; const noun = nounOf(cat); let n = 0;
  const fix = (o, type) => { const out = { ...o }; for (const key of ['heading_html', 'heading']) if (out[key] && isGenericHeading(out[key])) { out[key] = icpHeadingFor(type, { brand, noun }); if (key === 'heading_html') delete out.heading; n++; break; } return out; };
  const sections = plan.sections.map((s) => { if (!s || s.type === 'hero') return s; let o = fix(s, String(s.type || '')); if (o.header && typeof o.header === 'object') o = { ...o, header: fix(o.header, String(s.type || '')) }; return o; });
  return n ? { ...plan, sections, generic_headings_fixed: n } : plan;
}
