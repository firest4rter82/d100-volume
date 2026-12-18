// t57 v230 (the owner t461u: "We should never have arrows with any buttons"). No button label anywhere (emails, footers, CTAs, pop-ups,
// gift page) may carry an arrow: → ← ↗ ↘ › ‹ » « ➜ ➔ ➝ ➞ ⟶ ⇒ ▶ ► and ASCII -> => >> <- (also as HTML entities). noArrows() cleans one
// label at the source; stripButtonArrows() is the final render-time sanitizer over a whole HTML document: the text inside every
// <a> and <button> element loses its arrows (markup, attributes and non-button text are untouched).
const GLYPHS = '\u2190-\u21FF\u27F0-\u27FF\u2900-\u297F\u2794\u2799-\u27BF\u203A\u2039\u00BB\u00AB\u25B6\u25B8\u25BA\u25B9\u25B7\u2B95\u2B05-\u2B11';
const ENT = '&(?:rarr|larr|harr|uarr|darr|rArr|lArr|hArr|nearr|searr|swarr|nwarr|rsaquo|lsaquo|raquo|laquo|xrarr|xlarr|longrightarrow|LongRightArrow|rightarrow|RightArrow|srarr|rarrw|map);|&#(?:8594|8592|8599|8600|8250|8249|187|171|10140|10132|10230|8658|9654|9656|9658|11157);|&#x(?:2192|2190|2197|2198|203a|2039|bb|ab|279c|2794|27f6|21d2|25b6|25b8|25ba|2b95);';
const SRC = '\\s*(?:[' + GLYPHS + ']\\uFE0F?|' + ENT + '|-+>|=+>|>>|<<|<-+|-&gt;|=&gt;|&gt;&gt;|&lt;&lt;|&lt;-)\\s*';
export const hasArrow = (s) => new RegExp(SRC, 'i').test(String(s == null ? '' : s));
export function noArrows(label) {
  const s = String(label == null ? '' : label);
  return s.replace(new RegExp(SRC, 'gi'), ' ').replace(/\s{2,}/g, ' ').trim();
}
const BTN_RE = /(<(a|button)\b[^>]*>)([\s\S]*?)(<\/\2>)/gi;
const cleanInner = (inner) => inner.replace(/(^|>)([^<]+)(?=<|$)/g, (m, a, t) => { if (!hasArrow(t)) return m; const lead = /^\s/.test(t) ? ' ' : '', trail = /\s$/.test(t) ? ' ' : ''; const c = noArrows(t); return a + (c ? lead + c + trail : ''); });
// gift pages (stored HTML, served): only the decorative arrow icon inside a button is removed (the page's scripts are not scanned)
export const stripArrowIcons = (html) => String(html == null ? '' : html).replace(/(<(a|button)\b[^>]*>[^<]*?)\s*<svg[^>]*>\s*<use[^>]*#i-arrow[^>]*>(?:<\/use>)?\s*<\/svg>/gi, '$1');
export function stripButtonArrows(html) {
  const h = String(html == null ? '' : html);
  // decorative arrow icons inside buttons (<svg><use href="#i-arrow"/></svg>) go too
  let out = h.replace(/(<(a|button)\b[^>]*>[^<]*?)\s*<svg[^>]*>\s*<use[^>]*#i-arrow[^>]*>(?:<\/use>)?\s*<\/svg>/gi, '$1');
  out = out.replace(BTN_RE, (m, open, tag, inner, close) => open + cleanInner(inner) + close);
  return out;
}
