// t386u: one sanitiser for every piece of scraped text. Scraped descriptions carry Word / Google-Docs / Shopify markup
// (`<p class="Paragraph SCXW10762496 BCX4" data-ccp-border-...`, often CUT OFF mid-tag by a length limit), entities
// (&nbsp;, &amp;nbsp;), Liquid ({{ }}, {% %}) and JSON fragments. It is applied at scrape time AND at render time, and a render
// gate (`markup_text`) fails on anything markup-like that still shows in the copy.
// Self-contained (no outer references): the same source is serialised into the render page for the markup_text gate.
export function cleanText(input, opts) {
  var keepBreaks = !!(opts && opts.keepBreaks);
  if (input === null || input === undefined) return '';
  var s = String(input);
  if (!s) return '';
  // fast path: nothing markup-like in it
  if (!/[<>&{\\\u200b-\u200d\u2060\ufeff\u00a0\u2007\u202f]|data-|\b[A-Z]{2,6}\d{6,}\b/.test(s)) return keepBreaks ? s.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim() : s.replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trim();
  var NAMED = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", rsquo: '\u2019', lsquo: '\u2018', ldquo: '\u201c', rdquo: '\u201d', ndash: '\u2013', mdash: '\u2014', hellip: '\u2026', copy: '\u00a9', reg: '\u00ae', trade: '\u2122', deg: '\u00b0', middot: '\u00b7', bull: '\u2022', times: '\u00d7', eacute: '\u00e9', egrave: '\u00e8', agrave: '\u00e0', ccedil: '\u00e7', ntilde: '\u00f1', ouml: '\u00f6', uuml: '\u00fc', auml: '\u00e4', laquo: '\u00ab', raquo: '\u00bb', euro: '\u20ac', pound: '\u00a3', frac12: '\u00bd' };
  var decodeEntities = function (t) {
    return t.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]{1,8});/gi, function (m, e) {
      if (e.charAt(0) === '#') { var n = e.charAt(1) === 'x' || e.charAt(1) === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ' '; }
      var v = NAMED[e.toLowerCase()]; return v === undefined ? m : v;
    });
  };
  var ATTR = '(?:class|style|id|dir|lang|role|href|src|alt|title|target|rel|width|height|align|valign|data-[\\w-]+|aria-[\\w-]+|xml:[\\w-]+|mso-[\\w-]+)';
  // JSON-escaped markup (\u003cp class=...\u003e) and literal \n
  s = s.replace(/\\u003c/gi, '<').replace(/\\u003e/gi, '>').replace(/\\u0026/gi, '&').replace(/\\r?\\n|\\t/g, ' ');
  for (var pass = 0; pass < 3; pass++) {
    var before = s;
    s = s.replace(/<!-{2}[\s\S]*?(-{2}>|$)/g, ' ');
    s = s.replace(/<(script|style|noscript|svg|iframe|template|head)\b[\s\S]*?(<\/\1\s*>|$)/gi, ' ');
    // inline tags vanish (a split word like n<span>iacinamide</span> stays one word); block tags become a space
    s = s.replace(/<\/?(?:span|strong|b|em|i|u|a|font|sup|sub|mark|small|big|abbr|code|s)\b[^>]*(>|$)/gi, '');
    s = s.replace(keepBreaks ? /<\/?(?!br\b)[a-z!?][^>]*(>|$)/gi : /<\/?[a-z!?][^>]*(>|$)/gi, ' ');
    s = decodeEntities(s);
    if (s === before) break;
  }
  // markup fragments left after a cut-off or a stripped "<": attr="value" runs, Liquid, JSON objects
  s = s.replace(new RegExp('\\b' + ATTR + '\\s*=\\s*(?:\\x22[^\\x22]*\\x22?|\\x27[^\\x27]*\\x27?|[^\\s>]+)', 'gi'), ' ');
  s = s.replace(/\{\{[\s\S]*?(\}\}|$)/g, ' ').replace(/\{%[\s\S]*?(%\}|$)/g, ' ');
  for (var i = 0; i < 4; i++) s = s.replace(/\{\s*"[\w-]+"\s*:[^{}]*\}/g, ' ');
  s = s.replace(/\[\s*(?:\{\s*"[\w-]+"\s*:[^\]]*)\]/g, ' ');
  s = s.replace(/<\/?[a-z][\w:-]*(?=\s|$)[^>]*$/i, ' ').replace(/\b[A-Z]{2,6}[A-Z]*\d{6,}\b(?:\s+[A-Z]{2,4}\d)?/g, ' ');
  s = s.replace(/[\u200b-\u200d\u2060\ufeff]/g, '').replace(/[\u00a0\u2007\u202f]/g, ' ');
  if (keepBreaks) return s.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim();
  return s.replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trim();
}

// t389u: stray-space repair. Scraped text carries split words ("n iacinamide", "Ve rsatile": an old tag-stripper replaced inline tags with a
// space), missing spaces after punctuation ("life,long") and spaces before punctuation. Self-contained (serialised into the render page
// for the split_words gate). `vocab` (optional, lowercase word -> count, built from the brand's own intact text) lets a split be joined when
// the joined word is attested in the brand's text. Idempotent. Never touches digits, URLs, e-mail addresses or uppercase acronyms.
export function repairSpacing(input, vocab) {
  if (input === null || input === undefined) return '';
  var s = String(input);
  if (!s) return s;
  var V = vocab || null;
  var lead = (s.match(/^\s+/) || [''])[0], trail = (s.match(/\s+$/) || [''])[0];
  var core = s.slice(lead.length, s.length - trail.length);
  if (!core) return s;
  var protect = [];
  core = core.replace(/(?:https?:\/\/|www\.)\S+|\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, function (m) { protect.push(m); return '\u0001' + (protect.length - 1) + '\u0002'; });
  // spaces: runs collapse, none before closing punctuation, one after a comma / semicolon / colon / sentence end that runs into a letter
  core = core.replace(/(\S)[ \t\u00a0]{2,}(?=\S)/g, '$1 ').replace(/\s+([,.;:!?%)\]])/g, function (m, c) { return /\n/.test(m) ? m : c; });
  core = core.replace(/([A-Za-z\u00c0-\u024f]),([A-Za-z\u00c0-\u024f0-9])/g, '$1, $2').replace(/([A-Za-z\u00c0-\u024f]);([A-Za-z\u00c0-\u024f])/g, '$1; $2');
  core = core.replace(/([a-z\u00df-\u024f]{2,})\.([A-Z][a-z]{2,})/g, '$1. $2').replace(/([A-Za-z\u00df-\u024f]{2})([!?])([A-Z][a-z])/g, '$1$2 $3');
  // split words
  var COMMON2 = { is: 1, in: 1, it: 1, of: 1, to: 1, on: 1, or: 1, as: 1, at: 1, be: 1, by: 1, do: 1, go: 1, he: 1, if: 1, me: 1, my: 1, no: 1, so: 1, up: 1, us: 1, we: 1, am: 1, an: 1, ok: 1, hi: 1, oh: 1, vs: 1, mg: 1, ml: 1, oz: 1, kg: 1, lb: 1, ph: 1, tv: 1, uv: 1, pm: 1, id: 1 };
  var PREV_LETTER = /^(vitamins?|type|size|class|grade|group|plan|part|option|item|exhibit|hepatitis|zone|level|tier|model|series|volume|vol|letter|figure|fig|step|phase|stage|plus|and|or|pro|omega|spf|vit|sku|no|number|variant|style|color|colour|shade|product|gen|version|v|room|aisle|row|column|table|chapter|page|unit|rank|team|section|appendix|schedule|form|rule|law|channel|lane|gate|exit|platform|track|bay|dose)$/i;
  var BAD_ONSET = /^(?:r[bcdfgklmnpqstvwxz]|n[bcdfgklmnpqstvwxz]|l[bcdfgkmnpqstvwxz]|m[bcdfgklmpqstvwxz]|d[bcdfgklmnpqstvz]|b[cdfgkmnpstvwxz]|c[bcdfgmnpqstvwxz]|f[bcdfgkmnpqstvwxz]|g[bcdfgkmpqstvwxz]|k[bcdfgklmpqstvwxz]|p[bcdfgkmpqvwxz]|t[bcdfgklmnpqstvxz]|h[bcdfghjklmnpqstvwxz]|s[bdfgjqvxz]|w[bcdfgjklmnpqstvwxz]|z[bcdfgjklmnpqstvwxz]|v[bcdfgjklmnpqrstvwxz]|j[bcdfghjklmnpqrstvwxz])/i;
  var n = function (w) { return V ? (V[w.toLowerCase()] || 0) : 0; };
  for (var pass = 0; pass < 3; pass++) {
    var before = core;
    core = core.replace(/(^|[\s(\[\x22\u201c\u2018])([A-Za-z]{1,3}) ([a-z]{2,}[a-z]*)(?=[^A-Za-z\u00c0-\u024f0-9'\u2019]|$)/g, function (m, pre, a, b, off, str) {
      var al = a.toLowerCase(), joined = (a + b).toLowerCase();
      var prevWord = (str.slice(0, off + pre.length).match(/([A-Za-z]+)\s*$/) || [0, ''])[1];
      if (a.length === 1) {
        if (al === 'a' || al === 'i') { if (b.length >= 5 && BAD_ONSET.test(b) && !/^(html|https|xhtml|nthly)/i.test(b)) return pre + a + b; return V && n(joined) > n(b) && n(joined) > 0 && b.length >= 4 && !COMMON2[b] ? pre + a + b : m; }
        // a lone lowercase letter (not a / i) glued off the front of a word
        if (a !== al) return V && n(joined) > n(b) ? pre + a + b : m;
        if (PREV_LETTER.test(prevWord) && !(V && n(joined) > n(b))) return m;
        if (V && n(joined) > n(b)) return pre + a + b;
        return b.length >= 4 ? pre + a + b : m;
      }
      if (COMMON2[al] && a.length === 2 && !(V && n(joined) > n(b) && n(b) === 0)) { /* a real two-letter word: only join when the rest is not a word and the joined word is attested */ if (!(V && n(joined) > 0 && n(b) === 0 && BAD_ONSET.test(b))) return m; }
      if (b.length >= 4 && a.length <= 2 && !COMMON2[al] && BAD_ONSET.test(b)) return pre + a + b;
      if (V && n(joined) > 0 && n(joined) > n(b) * 2 && n(b) <= 1 && b.length >= 3) return pre + a + b;
      return m;
    });
    if (core === before) break;
  }
  core = core.replace(/\u0001(\d+)\u0002/g, function (m, i) { return protect[+i]; });
  return lead + core + trail;
}
// a scan for the split_words gate: the repaired text differs from the input
export function spacingIssue(text, vocab) {
  var t = String(text || '');
  if (!t.trim()) return '';
  var r = repairSpacing(t, vocab);
  return r !== t ? r : '';
}
// word-frequency vocabulary of a brand's own text (lowercase words, 3+ letters): the evidence for joining a split word
export function spacingVocab(texts) {
  var V = {};
  for (var i = 0; i < texts.length; i++) {
    var ws = String(texts[i] || '').toLowerCase().match(/[a-z\u00df-\u024f]{3,}/g) || [];
    for (var j = 0; j < ws.length; j++) V[ws[j]] = (V[ws[j]] || 0) + 1;
  }
  return V;
}
// repair every copy string of a plan / object tree in place (markup strings keep their tags: text between tags is repaired piece by piece)
const SKIP_KEY = /^(image|images|src|url|href|link|id|ids|product|products|image_id|photo|photos|logo|cta_href|sku|handle|layout|type|variant|kind|date|slot|motif|focus|color|colour|bg|background|fill|alts|alt_images|image_ids)$/i;
export function repairTree(root, vocab) {
  var changed = 0;
  var fixStr = function (v) {
    if (/<[a-z!\/]/i.test(v)) return v.split(/(<[^>]+>)/).map(function (seg) { return seg.charAt(0) === '<' ? seg : repairSpacing(seg, vocab); }).join('');
    return repairSpacing(v, vocab);
  };
  var walk = function (o, depth) {
    if (!o || typeof o !== 'object' || depth > 12) return;
    var keys = Array.isArray(o) ? o.map(function (_, i) { return i; }) : Object.keys(o);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i], v = o[k];
      if (typeof v === 'string') {
        if (!v || (typeof k === 'string' && SKIP_KEY.test(k)) || /^(https?:)?\/\//.test(v) || /^\/a\/img_/.test(v) || /^#[0-9a-f]{3,8}$/i.test(v)) continue;
        var c = fixStr(v);
        if (c !== v) { o[k] = c; changed++; }
      } else if (v && typeof v === 'object') walk(v, depth + 1);
    }
  };
  walk(root, 0);
  return changed;
}

// finished email HTML: the text between tags is repaired, tags / <style> / <script> / comments are never touched
export function repairHtmlSpacing(html, vocab) {
  var parts = String(html || '').split(/(<!--[\s\S]*?-->|<(?:style|script|title)\b[\s\S]*?<\/(?:style|script|title)>|<[^>]+>)/i);
  var changed = 0;
  for (var i = 0; i < parts.length; i += 2) {
    var t = parts[i];
    if (!t || !/\S/.test(t)) continue;
    var r = repairSpacing(t, vocab);
    if (r !== t) { parts[i] = r; changed++; }
  }
  return { html: parts.join(''), changed: changed };
}

// markup-like text that must never be visible in an email / pop-up / gift page
export function markupIn(text) {
  var MARKUP_RES = [/<\/?[a-z!][^>]*>?/i, /&(nbsp|amp|lt|gt|quot|#\d+|#x[0-9a-f]+);/i, /\{\{|\}\}|\{%|%\}/, /\bdata-[\w-]+/i, /\b(class|style)\s*=\s*["']/i, /\b[A-Z]{2,6}\d{7,}\b/, /\\u00[0-9a-f]{2}/i, /\{\s*"[\w-]+"\s*:/];
  var s = String(text || '');
  for (var i = 0; i < MARKUP_RES.length; i++) { var m = s.match(MARKUP_RES[i]); if (m) return m[0].slice(0, 40); }
  return '';
}

// text-bearing fields of a scraped theme (never URLs, ids or colours)
const TEXT_KEYS = new Set(['title', 'name', 'description', 'body', 'body_html', 'text', 'quote', 'content', 'answer', 'question', 'q', 'a', 'tagline', 'about_text', 'headline', 'summary', 'label', 'type', 'product_type', 'category', 'vendor', 'bio', 'story', 'subtitle', 'sub', 'caption', 'author', 'reviewer', 'value_prop', 'offer', 'promo']);
export function themeVocab(theme) {
  const texts = [];
  const collect = (o, depth) => { if (!o || typeof o !== 'object' || depth > 6) return; if (Array.isArray(o)) { for (const v of o) collect(v, depth + 1); return; } for (const [k, v] of Object.entries(o)) { if (typeof v === 'string') { if (TEXT_KEYS.has(k) && v) texts.push(v); } else if (v && typeof v === 'object') collect(v, depth + 1); } };
  collect(theme, 0);
  return spacingVocab(texts);
}
export function cleanTheme(theme) {
  let changed = 0;
  const walk = (o, depth) => {
    if (!o || typeof o !== 'object' || depth > 6) return;
    if (Array.isArray(o)) { for (const v of o) walk(v, depth + 1); return; }
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === 'string') {
        if (!TEXT_KEYS.has(k) || !v) continue;
        if (/^(https?:)?\/\//.test(v) || /^\/a\/img_/.test(v) || /^#[0-9a-f]{3,8}$/i.test(v)) continue;
        if (!/[<>&{\\]|data-/.test(v) && !/\s{2,}/.test(v) && !/[\u200b-\u200d\u00a0]/.test(v)) continue;
        const c = cleanText(v);
        if (c !== v) { o[k] = c; changed++; }
      } else if (v && typeof v === 'object') walk(v, depth + 1);
    }
  };
  walk(theme, 0);
  // t389u: split words / stray spaces baked into stored text (old tag-stripping): repaired with the brand's own words as evidence
  try {
    const texts = [];
    const collect = (o, depth) => { if (!o || typeof o !== 'object' || depth > 6) return; if (Array.isArray(o)) { for (const v of o) collect(v, depth + 1); return; } for (const [k, v] of Object.entries(o)) { if (typeof v === 'string') { if (TEXT_KEYS.has(k) && v) texts.push(v); } else if (v && typeof v === 'object') collect(v, depth + 1); } };
    collect(theme, 0);
    const vocab = spacingVocab(texts);
    const fix = (o, depth) => {
      if (!o || typeof o !== 'object' || depth > 6) return;
      if (Array.isArray(o)) { for (const v of o) fix(v, depth + 1); return; }
      for (const [k, v] of Object.entries(o)) {
        if (typeof v === 'string') {
          if (!TEXT_KEYS.has(k) || !v || /^(https?:)?\/\//.test(v) || /^\/a\/img_/.test(v) || /^#[0-9a-f]{3,8}$/i.test(v)) continue;
          const c = repairSpacing(v, vocab);
          if (c !== v) { o[k] = c; changed++; }
        } else if (v && typeof v === 'object') fix(v, depth + 1);
      }
    };
    fix(theme, 0);
  } catch (e) { }
  return changed;
}
