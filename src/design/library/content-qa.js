// t479u (the owner 9:43 PM, single-pass QA, content half): deterministic pre-render CONTENT check on every email plan, in the same pass as the
// v240 visual clean-up. No model call. Auto-fixes where code can; whatever cannot be fixed is reported as a short note.
//  Reviews: one reviewer and one review text per email and across the welcome series + campaigns (swap in an unused real review, else drop the
//           card); no code / CSS / HTML / widget / form text (isWidgetJunk); a photo on a review card only when it is a real customer photo.
//  Products: every product slot has a valid catalogue image, copy about its own product and a named button (extends repairCards: an image that is
//           not one of the catalogue photos is replaced by the product's own photo); empty / broken slots dropped, grids kept even.
//  Basics:  headline with no orphan single word / number (joined with a no-break space), the gift's own discount code, button arrows stripped,
//           three-dot dividers removed (visual-clean), hrefs valid (HTML check after assembly).
import { cardPhotoOf } from '../../assets/catalogue-adapter.js';
import { isWidgetJunk, cleanReviewQuote } from '../../review-filter.js';
import { authorKey, quoteKey, customerPhoto } from './quality-lock.js';
import { repairCards } from './card-qa.js';
import { isBadUrl } from './selfqa.js';
import { structCheckPlan, htmlStructCheck } from './struct-qa.js';
import { visualClean } from './visual-clean.js';

const isRev = (x) => x && typeof x === 'object' && typeof x.quote === 'string' && x.quote.length > 0;
const toks = (q) => new Set(quoteKey(q).split(' ').filter((w) => w.length >= 3));
export function nearDuplicate(a, b) {
  const ka = quoteKey(a), kb = quoteKey(b);
  if (!ka || !kb) return false;
  if (ka === kb) return true;
  if (ka.length >= 25 && kb.length >= 25 && (ka.includes(kb) || kb.includes(ka))) return true;
  const A = toks(a), B = toks(b);
  if (A.size < 4 || B.size < 4) return false;
  let inter = 0; for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter) >= 0.7;
}
// shared across the emails of one run: ctx.contentSeen = { authors:Set, quotes:[] }
export function newSeen() { return { authors: new Set(), quotes: [] }; }

function reviewLists(plan) {
  const out = [];
  for (const s of (plan && plan.sections) || []) {
    if (!s) continue;
    if (s.type === 'hero' && Array.isArray(s.review_cards)) out.push({ s, key: 'review_cards', hero: true });
    if (Array.isArray(s.items) && s.items.some(isRev)) out.push({ s, key: 'items' });
    if (isRev(s.featured)) out.push({ s, key: 'featured', single: true });
    if (isRev(s.review)) out.push({ s, key: 'review', single: true });
  }
  return out;
}

export function checkReviews(plan, cat, seen = newSeen()) {
  const fixes = [], notes = [];
  const pool = ((cat && cat.reviews) || []).filter((r) => isRev(r) && cleanReviewQuote(r.quote));
  const usedHere = { authors: new Set(), quotes: [] };
  const clash = (r) => {
    const a = authorKey(r.name);
    if (a && (seen.authors.has(a) || usedHere.authors.has(a))) return 'same reviewer again';
    if ([...seen.quotes, ...usedHere.quotes].some((q) => nearDuplicate(q, r.quote))) return 'same review text again';
    return '';
  };
  const mark = (r) => { const a = authorKey(r.name); if (a) { seen.authors.add(a); usedHere.authors.add(a); } seen.quotes.push(r.quote); usedHere.quotes.push(r.quote); };
  const take = (like) => {
    const cand = pool.filter((r) => !clash(r));
    const pick = (like && like.product && cand.find((r) => r.product === like.product)) || cand[0] || null;
    if (!pick) return null;
    const c = { ...pick }; delete c.item;
    if (!customerPhoto(c, cat)) { delete c.photo; delete c.customerPhotoUrl; delete c.photoUrl; }
    return like && like.item ? { ...c, item: like.item } : c;
  };
  const drop = new Set();
  for (const L of reviewLists(plan)) {
    const list = L.single ? [L.s[L.key]] : L.s[L.key];
    const out = [];
    for (const r of list) {
      if (!isRev(r)) { out.push(r); continue; }
      let cur = r;
      const cleaned = cleanReviewQuote(cur.quote);
      if (!cleaned || isWidgetJunk(cur.quote)) {
        const alt = take(cur);
        if (alt) { fixes.push('review with code / widget text replaced by a real review'); cur = alt; }
        else { fixes.push('review with code / widget text removed'); continue; }
      } else if (cleaned !== cur.quote) { cur = { ...cur, quote: cleaned }; fixes.push('widget metadata trimmed from a review'); }
      const why = clash(cur);
      if (why) {
        const alt = take(cur);
        if (alt) { fixes.push('review (' + why + ') swapped for an unused real review'); cur = alt; }
        else { fixes.push('review (' + why + ') removed, no unused review left'); continue; }
      }
      const ph = cur.photo || cur.customerPhotoUrl || cur.photoUrl;
      if (ph && !customerPhoto(cur, cat)) { cur = { ...cur }; delete cur.photo; delete cur.customerPhotoUrl; delete cur.photoUrl; fixes.push('non-customer photo removed from a review card'); }
      mark(cur);
      out.push(cur);
    }
    if (L.single) { if (out.length) L.s[L.key] = out[0]; else { drop.add(L.s); } }
    else {
      const before = list.filter(isRev).length, after = out.filter(isRev).length;
      L.s[L.key] = out;
      if (!L.hero && /^reviews/.test(String(L.s.type || '')) && (after === 0 || (before >= 2 && after < 2))) drop.add(L.s);
      if (L.hero && after < 2) L.s[L.key] = [];
    }
  }
  if (drop.size) { plan.sections = plan.sections.filter((s) => !drop.has(s)); fixes.push(drop.size + ' review block(s) left too small removed'); }
  return { fixes, notes };
}

// product images must be a catalogue photo (or one of our own stored uploads); otherwise the product's own photo
export function checkProductImages(plan, cat) {
  const fixes = [];
  const prods = (cat && cat.products) || [];
  const known = new Set();
  for (const p of prods) { for (const ph of p.photos || []) if (ph && ph.url) known.add(String(ph.url).split('?')[0]); if (p.image) known.add(String(p.image).split('?')[0]); }
  for (const l of (cat && cat.lifestyle) || []) if (l && l.url) known.add(String(l.url).split('?')[0]);
  if (!known.size) return fixes;
  const okUrl = (u) => /\/a\/img_/.test(u) || /^(data:|\/)/.test(u) || known.has(String(u).split('?')[0]) || [...known].some((k) => k.split('/').pop() === String(u).split('?')[0].split('/').pop());
  const visit = (it, where) => {
    if (!it || !it.product || !it.image) return;
    if (/^https?:\/\//.test(it.image) === false && !/^(\/|data:)/.test(it.image)) { delete it.image; fixes.push(where + ': invalid image URL removed'); return; }
    if (okUrl(it.image)) return;
    const pr = prods.find((p) => p.id === it.product);
    const ph = pr && cardPhotoOf({ photos: (pr.photos || []).filter((x) => x && x.url && !isBadUrl(cat, x.url)) }, cat);
    if (ph) { it.image = ph.url; it.image_id = ph.id; fixes.push(where + ': image not from the catalogue -> its own photo'); }
    else { delete it.image; fixes.push(where + ': image not from the catalogue removed'); }
  };
  for (const s of (plan && plan.sections) || []) {
    if (/^review/.test(s.type || '')) continue;
    for (const key of ['items', 'picks', 'products']) if (Array.isArray(s[key])) for (const it of s[key]) visit(it, s.type || 'section');
    if (s.item) visit(s.item, s.type || 'section');
  }
  const cd = plan && plan.closing_data;
  if (cd && Array.isArray(cd.items)) for (const it of cd.items) visit(it, 'closing picks');
  return fixes;
}

const ORPHAN_FIELDS = ['headline_html', 'heading_html', 'title_html'];
// "…YOUR<br>7" -> "…YOUR&nbsp;7": the last line never holds a single word or number alone
export function fixOrphanHeadline(html) {
  const s = String(html || '');
  const parts = s.split(/<br\s*\/?>/i);
  if (parts.length < 2) return s;
  const last = parts[parts.length - 1].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
  if (!last || /\s/.test(last)) return s;
  const prev = parts[parts.length - 2];
  const m = prev.match(/(\S+)((?:<[^>]+>|\s)*)$/);
  if (!m) return s;
  parts[parts.length - 2] = prev.slice(0, m.index) + m[1] + '&nbsp;' + parts[parts.length - 1].replace(/^\s+/, '');
  parts.pop();
  return parts.join('<br>');
}

export function contentCheckPlan(plan, cat, { seen = null, brand = '', code = '' } = {}) {
  const t0 = Date.now();
  const fixes = [], notes = [];
  if (!plan || !Array.isArray(plan.sections)) return { fixes, notes, ms: 0 };
  try { fixes.push(...checkProductImages(plan, cat)); } catch (e) { notes.push('product image check error'); }
  try { const cq = repairCards(plan, cat, { brand }); fixes.push(...cq.fixes); } catch (e) { notes.push('card check error'); }
  try { const rv = checkReviews(plan, cat, seen || newSeen()); fixes.push(...rv.fixes); notes.push(...rv.notes); } catch (e) { notes.push('review check error'); }
  for (const s of plan.sections) {
    if (!s) continue;
    for (const f of ORPHAN_FIELDS) if (typeof s[f] === 'string') { const n = fixOrphanHeadline(s[f]); if (n !== s[f]) { s[f] = n; fixes.push((s.type || 'section') + ': orphan last word in headline joined'); } }
    for (const f of ['cta', 'button', 'cta_label']) if (typeof s[f] === 'string' && /[→›»]|->/.test(s[f])) { s[f] = s[f].replace(/\s*([→›»]|->)\s*/g, ' ').trim(); fixes.push('arrow removed from a button label'); }
  }
  if (code) {
    const want = String(code).trim();
    const scan = (o) => { if (!o || typeof o !== 'object') return; for (const [k, v] of Object.entries(o)) { if (typeof v === 'string' && /code/i.test(k) && /^(code|discount_code|promo_code)$/i.test(k) && v.trim() && v.trim().toUpperCase() !== want.toUpperCase()) { o[k] = want; fixes.push('discount code ' + v + ' -> ' + want); } else if (v && typeof v === 'object') scan(v); } };
    scan(plan);
  }
  // t57 v248 (the owner t512u / t514u): the whole-email structural validator runs LAST, after every other content mutation
  try { const st = structCheckPlan(plan, cat); fixes.push(...st.fixes); notes.push(...st.notes); } catch (e) { notes.push('structure check error'); }
  return { fixes, notes, ms: Date.now() - t0 };
}

// HTML-level basics (after assembly, or on a stored email). Returns { issues, fixes, html }.
export function contentCheckHtml(html, { code = '', site = '' } = {}) {
  const t0 = Date.now();
  let out = String(html || '');
  const issues = [], fixes = [];
  const body = out.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '');
  if (!/class="[^"]*\b(logo|flogo)\b/.test(body) && !/wordmark/.test(body)) issues.push('brand logo missing');
  const hero = body.match(/<td(?![^>]*data-hero-logo=)[^>]*data-sec="(hero|founder-note|letter)"[\s\S]*?(?=<td(?![^>]*data-hero-logo=)[^>]*data-sec="(?!mode|hero)[a-z-]+"|$)/); // v260: the logo-only header row is not the hero
  if (!hero) issues.push('hero missing');
  else {
    const h = hero[0];
    if (!/<(h1|h2)\b|data-fit="(headline|heading|title)"/.test(h) && !(/data-sec="(letter|founder-note)"/.test(h) && h.replace(/<[^>]+>/g, ' ').trim().length > 40)) issues.push('hero headline missing');
    if (!/class="[^"]*\bbtn\b/.test(h)) issues.push('hero button missing');
  }
  // hrefs
  let badHref = 0;
  out = out.replace(/href="([^"]*)"/g, (m, u) => {
    const v = u.trim();
    if (!v || v === '#' || /undefined|null|\{\{|\s/.test(v) || !/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(v)) { badHref++; return site ? 'href="' + site + '"' : m; }
    return m;
  });
  if (badHref) { if (site) fixes.push(badHref + ' empty / invalid link(s) pointed to the brand site'); else issues.push(badHref + ' empty / invalid link(s)'); }
  // arrows in button labels
  const arrows = [...body.matchAll(/<a\b[^>]*class="[^"]*\b(btn|caps)\b[^"]*"[^>]*>([\s\S]*?)<\/a>/g)].filter((m) => /[→›»]|-&gt;|&rarr;/.test(m[2].replace(/<[^>]+>/g, '')));
  if (arrows.length) issues.push(arrows.length + ' button label(s) with an arrow');
  if (/data-transition="dots"/.test(body)) issues.push('three-dot divider');
  // discount code
  if (code) {
    const text = body.replace(/<[^>]+>/g, ' ');
    const found = [...text.matchAll(/\bcode\s*:?\s*([A-Z0-9]{4,})\b/gi)].map((m) => m[1]).filter((c) => /\d/.test(c));
    const wrong = [...new Set(found.filter((c) => c.toUpperCase() !== String(code).toUpperCase()))];
    if (wrong.length) {
      for (const w of wrong) out = out.split(w).join(code);
      fixes.push('discount code ' + wrong.join(', ') + ' -> ' + code);
    }
  }
  // footer order: logo, buttons / links, socials, legal
  const fi = body.indexOf('data-sec="footer"');
  if (fi < 0) issues.push('footer missing');
  else {
    const f = body.slice(fi);
    const pos = [['logo', f.search(/class="[^"]*flogo/)], ['links', f.search(/class="[^"]*(navl|z-cat-pill|btn)/)], ['socials', f.search(/class="[^"]*icons/)], ['legal', f.search(/data-fit="legal"|&copy;/)]].filter(([, p]) => p >= 0);
    for (let i = 1; i < pos.length; i++) if (pos[i][1] < pos[i - 1][1]) { issues.push('footer order: ' + pos[i][0] + ' before ' + pos[i - 1][0]); break; }
  }
  // t57 v248: structural HTML checks last (divider seams re-matched, product buttons, empty FAQ bubbles, review text / names)
  try { const hs = htmlStructCheck(out, { visualClean }); out = hs.html; issues.push(...hs.issues); fixes.push(...hs.fixes); } catch (e) { issues.push('structure HTML check error'); }
  return { html: out, issues, fixes, ms: Date.now() - t0 };
}
