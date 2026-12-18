// =====================================================================================================================
// RULE REGISTRY (t57 v260, the owner t604u-t606u: "these issues should never arise, ever").
// Every hard rule of a YOUR_AGENCY_NAME D100 gift lives here ONCE, with a code check (and a code fix where one exists). The registry is the
// final BLOCKING gate: it runs on the FINAL HTML (+ the measured render) of every email, on the pop-up corners and on the gift page
// colours. Every fallback / fix path (Haiku fixes, the replace pass, the hero ladder, photo preflight, corners) asks the SAME
// validator (heroChangeAllowed / textHeroAllowed) before it changes a hero, so a fix can never break a series rule.
// Haiku's QA codes map onto these rules (HAIKU_MAP): Haiku judges taste, code measures and decides.
// =====================================================================================================================

export const TEXT_STYLE_MAX = 2;
export const RULES = [
  { id: 'HERO-IMAGE', scope: 'email', blocking: true, what: 'Every welcome email except the founder letters (W2 / W8) opens with its Muse scene hero, or with the clean no-image hero band when its scene failed 2 Muse attempts + 1 description-only attempt (the absence is documented in the image ledger). Never a text hero.' },
  { id: 'HERO-MUSE-ONLY', scope: 'email', blocking: true, what: 'A hero image is only ever a Muse scene: no real photo, studio shot, framed card, cut-out, pack shot, white blend or blend mode in any hero (v263 zero-blend rule).' },
  { id: 'BUTTON-STYLE', scope: 'email', blocking: true, what: 'Every primary button in an email has the same shape and type (corner radius, font, weight, case); only the fill may invert on a dark band.' },
  { id: 'TEXT-HERO-CAP', scope: 'series', blocking: true, what: 'Text heroes only in campaigns: each text style at most twice per series and never two text heroes back to back.' },
  { id: 'LOGO-ONCE', scope: 'email', blocking: true, what: 'The brand mark appears once at the top of an email (never a logo / wordmark row over a hero that already carries it).' },
  { id: 'LOGO-KEEP', scope: 'gift', blocking: false, what: "The brand's logo is kept unless the logo check returns a clear different-brand verdict." },
  { id: 'FOOTER-WORDMARK', scope: 'email', blocking: true, what: 'No giant brand-name wordmark in any footer.' },
  { id: 'HEADLINE-COMPLETE', scope: 'email', blocking: true, what: 'Every headline / heading / copy line is complete: never ends on a dangling word ("for", "and", "with", "the" ...).' },
  { id: 'REV-IMG', scope: 'email', blocking: true, what: "Review cards are consistent: every card shows the reviewer's own photo, or (no reviewer photos) the whole block is the text-only card design (quote, stars, name). Never a product photo in a review image slot (v262)." },
  { id: 'EMAIL-TONE', scope: 'email', blocking: false, what: 'An email is never all white or all black: at least one body section sits on a visible brand tint or colour (v262).' },
  { id: 'REV-IMG-MATCH', scope: 'email', blocking: true, what: "A review card's picture matches the reviewed product: a bundle review shows the bundle or a product inside it, never an unrelated product." },
  { id: 'OPENER-BAR', scope: 'email', blocking: true, what: 'A callout / trust bar (a contrast band) sits right after the opening section, whatever it is (hero, founder note, letter).' },
  { id: 'BG-RUN', scope: 'email', blocking: true, what: 'Never more than 2 body sections in a row on the same background colour.' },
  { id: 'CARD-PACK', scope: 'email', blocking: true, what: 'Product cards show the product pack front only, never a lifestyle / AI scene photo.' },
  { id: 'STRUCTURE', scope: 'email', blocking: true, what: 'Every section is real and complete (a logo-only header row is part of the hero, not an empty hero).' },
  { id: 'CORNER-AI', scope: 'popup', blocking: false, what: 'Pop-up corners are an AI (Muse) render of the real pack front, verified in code (pack present, front-facing, clean ground); 1 retry; the same pair on every step; a fallback only after a true double failure, and flagged.' },
  { id: 'CORNER-SOURCE', scope: 'popup', blocking: true, what: 'Corner fallbacks are a code-verified pack front shot, then a cut-out on a brand-colour tile, then a decorative shape; never a lifestyle scene.' },
  { id: 'PAGE-COLOUR', scope: 'page', blocking: true, what: 'The gift page is never bland or all white: a light brand-tinted ground, contrasting light bands, white cards, a vivid pop accent, readable text.' },
  { id: 'BUDGET-REQUIRED', scope: 'gift', blocking: false, what: 'Required AI work (welcome image heroes, both corners) is reserved first and never skipped for budget; $0 failures are refunded; every passing paid scene is used.' },
];
export const RULE_IDS = new Set(RULES.map((r) => r.id));

// Haiku visual-QA codes -> registry rules (Haiku judges taste; these rules then decide in code)
export const HAIKU_MAP = { 'DUP-LOGO': 'LOGO-ONCE', 'Q1': 'HEADLINE-COMPLETE', 'E1': 'HEADLINE-COMPLETE', 'Q4': 'CARD-PACK', 'Q6': 'STRUCTURE', 'Q5': 'LOGO-ONCE', 'H1': 'HERO-IMAGE' };
export function haikuRule(d) {
  if (!d) return null; const id = String(d.id || '').toUpperCase();
  const ev = String((d.where || '') + ' ' + (d.evidence || '')).toLowerCase();
  if (/(double|duplicate|twice|repeated|two)\s+(brand\s+)?(logo|wordmark|brand name)/.test(ev)) return 'LOGO-ONCE';
  if (/review/.test(ev) && /(no|missing|without)\s+(image|photo|picture)/.test(ev)) return 'REV-IMG';
  if (/(lifestyle|scene)\s+(photo|image)/.test(ev) && /card/.test(ev)) return 'CARD-PACK';
  if (/(ends?|ending|trailing|unfinished|incomplete)\b/.test(ev) && /(headline|heading|title)/.test(ev)) return 'HEADLINE-COMPLETE';
  return HAIKU_MAP[id] || null;
}

// ---------- small helpers (self-contained: no imports, so every module can use the registry) ----------
const hexRgb = (c) => { const m = String(c || '').trim().match(/^#?([0-9a-f]{6})$/i); if (!m) return null; const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const lum = (c) => { const v = hexRgb(c); if (!v) return 1; const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(v[0]) + 0.7152 * f(v[1]) + 0.0722 * f(v[2]); };
export const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export const sat = (c) => { const v = hexRgb(c); if (!v) return 0; const mx = Math.max(...v) / 255, mn = Math.min(...v) / 255; const l = (mx + mn) / 2; return mx === mn ? 0 : (l > 0.5 ? (mx - mn) / (2 - mx - mn) : (mx - mn) / (mx + mn)); };
const vis = (x) => String(x == null ? '' : x).replace(/<[^>]+>/g, ' ').replace(/&nbsp;|\u00a0/gi, ' ').replace(/&[a-z]+;|&#\d+;/gi, ' ').replace(/\s+/g, ' ').trim();
const stem = (u) => String(u || '').split('?')[0].replace(/\/cdn-cgi\/image\/[^/]+\//, '/').replace(/_(\d+x\d*|\d*x\d+)(?=\.[a-z]+$)/i, '').split('/').pop().toLowerCase();

// ---------- HEADLINE-COMPLETE ----------
export const DANGLING_WORDS = ['a', 'an', 'the', 'and', 'or', 'of', 'with', 'for', 'to', 'in', 'on', 'at', 'by', 'from', 'that', 'which', 'is', 'are', 'as', 'your', 'our', 'my', 'their', 'but', 'so', '&'];
const DANGLE_RE = new RegExp('(?:^|[\\s,;:\\u2013\\u2014-])(' + DANGLING_WORDS.map((w) => w.replace(/[&]/g, '\\&')).join('|') + ')[\\s,;:\\u2013\\u2014-]*$', 'i');
export function danglingEnd(text) {
  const t = vis(text);
  if (!t || /[.!?…"'”’)\]]$/.test(t)) return null;
  const words = t.split(' ');
  if (words.length < 2) return null;
  const m = t.match(DANGLE_RE); return m ? m[1] : null;
}
// drops the trailing dangling word(s): "Keep Coming Back for" -> "Keep Coming Back"; never leaves fewer than 2 words
export function trimDangling(text) {
  let t = String(text == null ? '' : text); let n = 0;
  while (danglingEnd(t) && n < 4) {
    const nt = t.replace(/(?:[\s\u00a0,;:\u2013\u2014-]|&nbsp;|<br\s*\/?>)+(?:a|an|the|and|or|of|with|for|to|in|on|at|by|from|that|which|is|are|as|your|our|my|their|but|so|&amp;|&)(?:[\s\u00a0,;:\u2013\u2014-]|&nbsp;)*$/i, '');
    if (nt === t || vis(nt).split(' ').length < 2) break; t = nt; n++;
  }
  return t;
}
const COPY_KEY = /^(headline|headline_html|heading|heading_html|title|title_html|sub|subhead|subheadline|tagline|cta_heading)$/; // kickers / eyebrows ("As seen in") are lead-ins, not checked
// plan-level: every short copy field (headlines, headings, kickers, subs) is completed before it renders; returns the fixes made
export function completePlanCopy(plan) {
  const fixes = [];
  const walk = (o, path, depth) => {
    if (!o || typeof o !== 'object' || depth > 6) return;
    if (Array.isArray(o)) { o.forEach((x, i) => walk(x, path + '[' + i + ']', depth + 1)); return; }
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === 'string' && COPY_KEY.test(k) && v.length <= 160 && danglingEnd(v)) { const nv = trimDangling(v); if (nv !== v) { o[k] = nv; fixes.push(path + '.' + k + ': "' + vis(v).slice(-40) + '" -> "' + vis(nv).slice(-40) + '"'); } }
      else if (v && typeof v === 'object' && k !== '__ctx' && k !== 'items_pool') walk(v, path + '.' + k, depth + 1);
    }
  };
  walk(plan, 'plan', 0);
  return fixes;
}

// ---------- HTML section model ----------
const SEC_TAG = /<(td|tr|table|div)\b([^>]*)\bdata-sec="([a-z0-9-]+)"([^>]*)>/gi;
export function sectionsOf(html) {
  const s = String(html || ''); const out = []; let m; SEC_TAG.lastIndex = 0;
  while ((m = SEC_TAG.exec(s))) {
    const attrs = m[2] + ' ' + m[4];
    const bg = (attrs.match(/background(?:-color)?:\s*(#[0-9a-f]{6})\b/i) || [])[1] || null;
    out.push({ at: m.index, sec: m[3], logoRow: /data-hero-logo=/.test(attrs), layout: (attrs.match(/data-layout="([^"]+)"/) || [])[1] || null, bg: bg && bg.toLowerCase() });
  }
  out.forEach((x, i) => { x.html = s.slice(x.at, i + 1 < out.length ? out[i + 1].at : s.length); });
  return out;
}
const IMG_RE = /<img\b(?![^>]*class="[^"]*\b(logo|flogo|icon)\b)[^>]*src="[^"]+"|background-image:\s*url\(['"]?(?!data:image\/svg)[^'")\s]+|id="heroimgcell"|data-hero="H-SCENE"|data-tile="/i;
export const hasImage = (h) => IMG_RE.test(String(h || ''));
export const BLEND_RE = /data-white-blend|hero-blend|data-framed|data-cutout|data-studio|H-FRAMED|mix-blend-mode|background-blend-mode|data-scene-alt|data-packshot/i;
export function heroOfHtml(html) {
  const secs = sectionsOf(html);
  const i = secs.findIndex((x) => /^(hero|founder-note|letter|letter-email)$/.test(x.sec) && !x.logoRow);
  if (i < 0) return { kind: 'none', sec: null };
  const h = secs[i]; let j = i + 1; let body = h.html;
  while (secs[j] && secs[j].sec === 'hero' && !secs[j].logoRow) { body += secs[j].html; j++; }
  const style = (body.match(/data-hero="([A-Z]-[A-Z0-9-]+)"/) || [])[1] || null;
  if (h.sec !== 'hero') return { kind: 'founder', sec: h.sec, style, idx: i, next: j };
  return { kind: hasImage(body) ? 'image' : /data-hero-noimg="1"/.test(body) ? 'noimg' : 'text', sec: 'hero', style, idx: i, next: j, html: body };
}

// ---------- the hero validator (every fix / fallback path asks this before it changes a hero) ----------
export const isWelcome = (slot) => /^welcome-\d+$/.test(String(slot || ''));
export function isFounderEmail(plan) {
  const secs = (plan && plan.sections) || [];
  const hero = secs.find((x) => x && x.type === 'hero');
  if (hero && hero.variant === 'H-P') return true;
  const first = secs.find((x) => x && x.type !== 'topbar' && x.type !== 'ticker');
  return !!(first && /^(founder-note|letter|letter-email)$/.test(String(first.type || '')));
}
// may this email's hero become a text hero? Welcome: never (founder emails keep their founder template, they are not "text").
// Campaigns: within the series caps (each style <= TEXT_STYLE_MAX, never the same style as the email right before).
export function textHeroAllowed(slot, { ledger = null, style = 'T-HEADLINE', plan = null } = {}) {
  if (!/^campaign-\d+$/.test(String(slot || ''))) return false;
  // v261 (the owner): a text hero only in a founder-update / idea campaign (a founder-letter base); every other campaign keeps an image hero
  if (!plan || !isFounderEmail(plan)) return false;
  const recs = Object.entries((ledger && ledger.slots) || {});
  const n = recs.filter(([sl, r]) => sl !== slot && r && r.type === 'text' && (r.style || 'T-HEADLINE') === style).length;
  const num = (x) => { const m2 = String(x).match(/^(welcome|campaign)-(\d+)$/); return m2 ? (m2[1] === 'welcome' ? 0 : 100) + +m2[2] : -1; };
  const prev = recs.filter(([sl]) => num(sl) >= 0 && num(sl) < num(slot)).sort((a, b) => num(b[0]) - num(a[0]))[0];
  return n < TEXT_STYLE_MAX && !(prev && prev[1] && prev[1].type === 'text');
}
export function heroChangeAllowed(slot, toType, opts = {}) { return toType !== 'text' ? true : textHeroAllowed(slot, opts); }

// ---------- per-email checks on the FINAL HTML ----------
// info: { slot, plan, scenes: Set<stem> (lifestyle / AI scene photos), brand, bundleRev: [{ name, kind }] }
export function checkEmail(html, info = {}) {
  const s = String(html || ''); const out = {}; const set = (id, issues) => { out[id] = { pass: !issues.length, issues: issues.slice(0, 6) }; };
  const secs = sectionsOf(s);
  const slot = String(info.slot || '');
  const founder = info.plan ? isFounderEmail(info.plan) : false;
  const hero = heroOfHtml(s);
  // HERO-IMAGE
  set('HERO-IMAGE', isWelcome(slot) && !founder && hero.kind !== 'image' && hero.kind !== 'noimg' ? ['welcome email without an image hero (' + (hero.style || hero.kind) + ')'] : []);
  // HERO-MUSE-ONLY (v263): measured on the hero's own HTML
  { const h = hero.html || ''; const bad = [];
    const m = h.match(BLEND_RE); if (m) bad.push('blend / frame / cut-out markup in the hero (' + m[0].slice(0, 30) + ')');
    if (hero.kind === 'image' && hero.style !== 'H-SCENE') bad.push('a non-Muse image in the hero (' + (hero.style || 'unknown layout') + ')');
    set('HERO-MUSE-ONLY', bad); }
  // BUTTON-STYLE (v263): one button shape / type per email
  { const sig = new Set(); const re = /<a[^>]*class="btn"[^>]*style="([^"]*)"/g; let m;
    while ((m = re.exec(s))) { const st = m[1]; const g = (pp) => ((st.match(new RegExp('(?:^|;) *' + pp + ' *: *([^;]+)')) || [])[1] || '').trim(); sig.add([g('border-radius'), g('font-family'), g('font-weight'), g('text-transform')].join(' | ')); }
    set('BUTTON-STYLE', sig.size > 1 ? ['buttons differ: ' + [...sig].join(' // ').slice(0, 160)] : []); }
  // LOGO-ONCE: brand marks above the first body section
  { const topEnd = hero.next != null && secs[hero.next] ? secs[hero.next].at : s.length;
    const top = s.slice(0, topEnd);
    const marks = (top.match(/<img\b[^>]*class="[^"]*\blogo\b[^"]*"|data-logo-word="1"/g) || []).length;
    set('LOGO-ONCE', marks > 1 ? [marks + ' brand marks at the top of the email'] : []); }
  // FOOTER-WORDMARK
  { const foot = secs.filter((x) => x.sec === 'footer').map((x) => x.html).join('');
    const brand = String(info.brand || '').trim().toLowerCase(); const big = [];
    const re = /<div\b[^>]*font-size:\s*(\d+)px[^>]*>([\s\S]*?)<\/div>/gi; let m;
    while ((m = re.exec(foot))) if (+m[1] >= 44 && (!brand || vis(m[2]).toLowerCase().includes(brand) || /y-bigword|z-water/.test(m[0]))) big.push(m[1] + 'px "' + vis(m[2]).slice(0, 30) + '"');
    set('FOOTER-WORDMARK', big); }
  // HEADLINE-COMPLETE
  { const bad = []; const re = /<(h1|h2|h3)\b[^>]*>([\s\S]*?)<\/\1>|<(div|p|span)\b[^>]*data-fit="(headline|heading|title|sub)"[^>]*>([\s\S]*?)<\/\3>/gi; let m;
    while ((m = re.exec(s))) { const t = m[2] != null ? m[2] : m[5]; const d = danglingEnd(t); if (d) bad.push('"…' + vis(t).slice(-36) + '" ends on "' + d + '"'); }
    set('HEADLINE-COMPLETE', bad); }
  // REV-IMG
  { const bad = [];
    for (const x of secs.filter((y) => y.sec === 'reviews')) {
      const cards = x.html.split(/(?=<[a-z]+\b[^>]*data-rev-card="1")/i).slice(1);
      // v262: an all-text block (no reviewer photos) is the text-only card design and passes; a MIX of picture / no-picture cards fails
      const has = cards.map((c) => /data-rev-img="1"|<img\b|data-tile="|background-image:\s*url\(/i.test(c));
      if (has.some(Boolean)) has.forEach((h, i) => { if (!h) bad.push((x.layout || 'reviews') + ' card ' + (i + 1) + ' has no picture while others do'); });
    }
    set('REV-IMG', bad); }
  // REV-IMG-MATCH (plan data: a bundle review never shows an unrelated bestseller)
  { const bad = [];
    const walk = (o) => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) { o.forEach(walk); return; } if (typeof o.quote === 'string' && o.card_image_kind === 'bestseller' && o.bundle_review) bad.push('bundle review "' + String(o.product || '').slice(0, 30) + '" shows an unrelated product'); for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v); };
    if (info.plan) walk(info.plan.sections || []);
    set('REV-IMG-MATCH', bad); }
  // EMAIL-TONE (v262)
  { const rgbOf = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '').trim()); return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : null; };
    const lum = (h) => { const v0 = rgbOf(h); if (!v0) return null; const v = v0.map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const chroma = (h) => { const v = rgbOf(h); return v ? Math.max(...v) - Math.min(...v) : 0; };
    const bgs = secs.filter((x) => x.bg && !/^(transition|mode)$/.test(x.sec)).map((x) => x.bg);
    const L2 = bgs.map(lum).filter((v) => v != null);
    const white = L2.length >= 3 && L2.every((v) => v > 0.9) && bgs.every((b) => chroma(b) < 12);
    const black = L2.length >= 3 && L2.every((v) => v < 0.02);
    set('EMAIL-TONE', white ? ['every section is white / near-white'] : black ? ['every section is black / near-black'] : []); }
  // OPENER-BAR
  { const bad = [];
    if (hero.idx != null && hero.kind !== 'none') {
      const nx = secs.slice(hero.next != null ? hero.next : hero.idx + 1).find((x) => x.sec !== 'transition' || /data-transition="(?!spacer)/.test(x.html.slice(0, 300)));
      const openerBg = secs[hero.idx].bg;
      const isBand = nx && /^(ticker|callout|highlight|topbar)$/.test(nx.sec);
      const contrast = nx && nx.bg && openerBg && ratio(nx.bg, openerBg) >= 1.25;
      if (nx && !isBand && !contrast && !/^campaign-/.test(slot)) bad.push('no callout / contrast band after the opening ' + secs[hero.idx].sec + ' (next: ' + nx.sec + ')');
    }
    set('OPENER-BAR', bad); }
  // BG-RUN
  { const bad = []; let run = [];
    const flush = () => { if (run.length >= 3) bad.push(run.length + ' sections in a row on ' + run[0].bg + ' (' + run.map((x) => x.sec).join(', ') + ')'); run = []; };
    const body = secs.filter((x) => !x.logoRow);
    for (const x of body) {
      if (x.sec === 'transition') { if (!/data-transition="spacer"/.test(x.html.slice(0, 300)) && x.bg && run.length && x.bg !== run[run.length - 1].bg) flush(); continue; }
      if (/^(hero|ticker|footer|mode|topbar)$/.test(x.sec) || !x.bg) { flush(); continue; }
      if (run.length && x.bg === run[run.length - 1].bg && !(x.sec === run[run.length - 1].sec && x.layout && x.layout === run[run.length - 1].layout)) run.push(x);
      else if (run.length && x.sec === run[run.length - 1].sec && x.layout && x.layout === run[run.length - 1].layout && x.bg === run[run.length - 1].bg) { /* one multi-row layout (R-QROWS) */ }
      else { flush(); run = [x]; }
    }
    flush(); set('BG-RUN', bad); }
  // CARD-PACK
  { const bad = []; const scenes = new Set([...(info.scenes instanceof Set ? info.scenes : (info.scenes || []))].map(stem)); // hero_ready holds photo-audit stems (full URL); compare file names
    if (scenes.size) for (const x of secs.filter((y) => /^products/.test(y.sec))) {
      const urls = [...x.html.matchAll(/data-tile="([^"]+)"|<img\b[^>]*src="([^"]+)"/gi)].map((m) => m[1] || m[2]).filter(Boolean);
      for (const u of urls) if (scenes.has(stem(u))) bad.push((x.layout || x.sec) + ': scene photo ' + stem(u).slice(0, 40) + ' in a product card');
    }
    set('CARD-PACK', bad); }
  // STRUCTURE (logo-only header rows belong to the hero)
  { const bad = [];
    secs.forEach((x) => { if (x.logoRow || x.sec === 'transition' || x.sec === 'mode') return; const t = vis(x.html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<svg[\s\S]*?<\/svg>/gi, ' ')); if (t.split(' ').filter((w) => /[a-z0-9]/i.test(w)).length < 2 && !hasImage(x.html)) bad.push('empty section: ' + x.sec); });
    if (!secs.some((x) => x.sec === 'footer')) bad.push('footer missing');
    set('STRUCTURE', bad); }
  // DIVIDER-DROP: every divider the plan asked for rendered (assemble.js tags each one data-div="n" and records the planned count)
  set('DIVIDER-DROP', dividerDrops(s));
  return out;
}
// planned vs rendered dividers of an assembled email: a list of the planned dividers that did not render (empty = none dropped)
export function dividerDrops(html) {
  const s = String(html || ''); const m = s.match(/<script type="application\/json" id="lib-data">([\s\S]*?)<\/script>/);
  let n = 0; try { n = m ? +(JSON.parse(m[1]).planned_dividers || 0) : 0; } catch (e) { n = 0; }
  const got = new Set([...s.matchAll(/data-div="(\d+)"/g)].map((x) => +x[1]));
  const out = []; for (let i = 1; i <= n; i++) if (!got.has(i)) out.push('planned divider ' + i + ' of ' + n + ' did not render');
  return out;
}
export const failedRules = (res) => Object.entries(res || {}).filter(([, v]) => v && v.pass === false).map(([k]) => k);

// ---------- code fixes on the assembled HTML (run in prepareRender, BEFORE the render, so screenshots match) ----------
export function fixEmailHtml(html, info = {}) {
  let s = String(html || ''); const fixed = [];
  // LOGO-ONCE: a logo-only header row over a hero that carries its own mark is removed
  const secs = sectionsOf(s); const hero = heroOfHtml(s);
  if (hero.idx != null) {
    const topEnd = secs[hero.next] ? secs[hero.next].at : s.length;
    const marks = (s.slice(0, topEnd).match(/<img\b[^>]*class="[^"]*\blogo\b[^"]*"|data-logo-word="1"/g) || []).length;
    const row = secs.find((x) => x.logoRow && x.at < topEnd);
    if (marks > 1 && row) {
      const trStart = s.lastIndexOf('<tr', row.at); const trEnd = s.indexOf('</tr>', row.at);
      if (trStart >= 0 && trEnd > row.at) { s = s.slice(0, trStart) + s.slice(trEnd + 5); fixed.push('LOGO-ONCE: removed the extra logo row above the hero'); }
    }
  }
  // FOOTER-WORDMARK: strip a giant wordmark div left in a footer
  s = s.replace(/<div class="disp (?:y-bigword|z-water)"[^>]*>[\s\S]*?<\/div>/g, () => { fixed.push('FOOTER-WORDMARK: giant footer wordmark removed'); return ''; });
  // HEADLINE-COMPLETE: trim a dangling last word inside headings (the plan copy is completed first; this is the HTML safety net)
  s = s.replace(/(<(h1|h2|h3)\b[^>]*>)([\s\S]*?)(<\/\2>)/gi, (m, a, _t, inner, b) => { if (!danglingEnd(inner)) return m; const n = trimDangling(inner); if (n === inner) return m; fixed.push('HEADLINE-COMPLETE: "…' + vis(inner).slice(-30) + '" completed'); return a + n + b; });
  return { html: s, fixed };
}

// ---------- series (final HTML of every email in the series, in order) ----------
// recs: [{ slot, kind: 'image'|'text'|'founder'|'none', style }]
export function checkSeries(recs) {
  const issues = []; const n = (x) => { const m = String(x).match(/^(welcome|campaign)-(\d+)$/); return m ? (m[1] === 'welcome' ? 0 : 100) + +m[2] : 999; };
  const list = (recs || []).slice().sort((a, b) => n(a.slot) - n(b.slot));
  const per = {};
  list.forEach((r, i) => {
    if (r.kind === 'text') {
      if (isWelcome(r.slot) && !r.founder) issues.push({ rule: 'HERO-IMAGE', slot: r.slot, why: 'welcome email shipped with a text hero' });
      const st = r.style || 'T-HEADLINE'; per[st] = (per[st] || 0) + 1;
      if (per[st] > TEXT_STYLE_MAX) issues.push({ rule: 'TEXT-HERO-CAP', slot: r.slot, why: st + ' used ' + per[st] + ' times' });
      const p = list[i - 1]; if (p && p.kind === 'text' && n(p.slot) === n(r.slot) - 1) issues.push({ rule: 'TEXT-HERO-CAP', slot: r.slot, why: 'text hero right after ' + p.slot });
    }
  });
  return { pass: !issues.length, issues };
}

// ---------- pop-up ----------
// corners: the scene-kit corners record { pass, mode: 'ai'|'front'|'tile'|'shape', images: [...], attempts }
export function checkPopup(corners) {
  const c = corners || {}; const out = {};
  // v263 corner ladder (the owner 11:06 AM): the product's AI render -> the next product's AI render -> a prompt-only Muse render. Exactly ONE
  // render, shared by all four pop-ups. 'none' (every rung failed) fails. The v261 real-front and shape rungs are gone (route.js).
  const imgs = (c.images || []).filter(Boolean);
  out['CORNER-AI'] = { pass: (c.mode === 'ai' || c.mode === 'prompt') && imgs.length === 1, issues: (c.mode === 'ai' || c.mode === 'prompt') ? (imgs.length === 1 ? [] : [imgs.length + ' corner images (one shared render expected)']) : ['corner is ' + (c.mode || 'missing') + (c.why ? ': ' + c.why : '')] };
  out['CORNER-SOURCE'] = { pass: imgs.every((x) => x.kind === 'render'), issues: imgs.filter((x) => x.kind !== 'render').map((x) => (x.kind || 'unknown') + ' image used as a corner: ' + stem(x.url)) };
  return out;
}

// ---------- gift page ----------
// colours: { bg, surface, band, card, text, accent } (the page's FINAL resolved colours)
export function checkGiftPage(col = {}) {
  const issues = [];
  const bg = String(col.bg || '').toLowerCase();
  const white = (c) => { const v = hexRgb(c); return !!v && Math.min(...v) >= 246 && sat(c) < 0.25; };
  if (!bg || white(bg)) issues.push('page ground is white / near-white (' + (bg || 'none') + ')');
  if (col.band && bg && ratio(col.band, bg) < 1.04 && String(col.band).toLowerCase() === bg) issues.push('bands do not contrast the ground');
  if (col.text && bg && ratio(col.text, bg) < 4.5) issues.push('text does not read on the ground');
  if (col.accent && (sat(col.accent) < 0.25 || lum(col.accent) < 0.03)) issues.push('accent ' + col.accent + ' is not a vivid pop colour');
  return { 'PAGE-COLOUR': { pass: !issues.length, issues } };
}

// t57 v260 (rule PAGE-COLOUR, the owner t604u/t606u: "very light purple in the background with contrast like light blue, white"): a white /
// near-white gift page takes a very light brand tint as its ground, a contrasting light tone for its bands / panels, white cards, the vivid
// pop accent; text stays readable. Returns null when the page already has a coloured ground or the brand has no colour at all.
export function giftPageTint(c0 = {}, bp = {}) {
  const ok = (c) => /^#[0-9a-f]{6}$/i.test(String(c || ''));
  const bgNow = String(c0.background || '#ffffff');
  const v0 = hexRgb(bgNow); if (v0 && !(Math.min(...v0) >= 240 && sat(bgNow) < 0.35)) return null; // already a coloured ground
  const vivid = (c) => ok(c) && sat(c) >= 0.15 && lum(c) > 0.03 && lum(c) < 0.8;
  const base = [bp.primary, bp.cta, c0.primary, bp.accent, c0.accent].find(vivid);
  if (!base) return null;
  const text = ok(c0.text) ? c0.text : '#111111';
  const goodTint = (c) => ok(c) && lum(c) >= 0.72 && sat(c) >= 0.08 && ratio(text, c) >= 7;
  const bg = goodTint(bp.tint) ? String(bp.tint).toUpperCase() : lightTint(base, 0.12).toUpperCase();
  let surface = contrastTint(base, 0.16).toUpperCase();
  if (ratio(text, surface) < 7 || surface === bg) surface = goodTint(bp.tint2) && String(bp.tint2).toUpperCase() !== bg ? String(bp.tint2).toUpperCase() : lightTint(base, 0.2).toUpperCase();
  return { background: bg, surface, card: '#FFFFFF', base };
}
// a very light brand tint for a light gift page: the brand primary mixed into white (L ~ 0.94-0.97), never pure white
export function lightTint(hex, mix = 0.1) {
  const v = hexRgb(hex); if (!v) return null;
  const c = v.map((x) => Math.round(255 - (255 - x) * mix));
  return '#' + c.map((x) => x.toString(16).padStart(2, '0')).join('');
}
// the contrasting light tone (light blue against a purple tint, etc): the hue rotated ~150 degrees, as light as the tint
export function contrastTint(hex, mix = 0.12) {
  const v = hexRgb(hex); if (!v) return null;
  const [r, g, b] = v.map((x) => x / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0;
  if (mx !== mn) { const d = mx - mn; h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  const h2 = (h + 320) % 360; // a neighbour hue 40 degrees cooler (purple -> light blue), harmonious, clearly different
  const f = (n) => { const k2 = (n + h2 / 60) % 6; return 1 - Math.max(0, Math.min(k2, 4 - k2, 1)); };
  const rgb = [f(5), f(3), f(1)].map((x) => Math.round(255 - (255 - x * 255) * mix));
  return '#' + rgb.map((x) => Math.max(0, Math.min(255, x)).toString(16).padStart(2, '0')).join('');
}
