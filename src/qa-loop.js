import { filterReviewList } from './review-filter.js';
// Conditional QA loop. Each rule checks the current state; when it fails, the next fallback in its chain is
// applied and the rule is checked again on the next pass. The loop is bounded (QA_LOOP.maxIterations); a
// rule still failing after that gets its terminal fallback and is flagged for the owner. Every pass, trigger and
// fallback is written to a decision log that is stored on the Generate job and shown on the dashboard.
import { brandPalette, ctaColors, ctaPasses, enforcePalette, scanPalette, summarizeChanges } from './brand-palette.js';

export const QA_LOOP = {
  maxIterations: 3,
  realLifestyleMin: 3,         // "image-thin" below this many real lifestyle/in-use photos
  imagesPerProduct: 12,        // scrape cap (was 4)
  maxAiBackdrops: 2,           // last resort only, empty scenes, never people, never the product
  popup: { minWidthPct: 14, minHeightPct: 24, targetWidthPct: 18, targetHeightPct: 30, maxWidthPct: 32, minVisible: 0.7, minOpacity: 0.6 },
};

export class QaStop extends Error {
  constructor(message, decision) { super(message); this.name = 'QaStop'; this.code = 'QA_STOP'; this.decision = decision; }
}

// ---------- image classification ----------
export function normImg(u) {
  return String(u || '').split('?')[0].replace(/_[0-9]+x[0-9]+(_crop_center)?(?=\.\w+$)/, '').toLowerCase();
}
const fileOf = (u) => (normImg(u).split('/').pop() || '');
export const BAKED_FILE_RE = /pdp[-_]?de(?:si|is)gn|design|infographic|banner|graphic|text|chart|compar|how[-_]?to|benefit|ingredient|[-_]vs[-_]|badge|callout|size[-_]?guide|review|quote|before[-_]?after|award|press|promo|sale|offer|percent|%|bogo|free[-_]?ship/i;
const BAKED_ALT_RE = /infographic|banner|chart|comparison|before (?:and|&) after|badge|size guide|% off|sale|promo|text overlay|graphic/i;
const SCREENSHOT_RE = /screen[-_ ]?shot|screencap|screen[-_ ]?capture|capture[-_]\d|whatsapp[-_ ]image|img_\d{4}\.png/i;
const GIFTCARD_RE = /gift[-_ ]?card|e[-_]?gift|giftcard|voucher/i;
const LOGO_RE = /logo|wordmark|icon|favicon|sprite|payment|badge-|\.svg$/i;
const INUSE_ALT_RE = /\b(model|wearing|applying|apply|using|in use|in the shower|shower|hand|hands|person|people|woman|women|man|men|athlete|runner|running|gym|kitchen|cooking|bathroom|lifestyle|outdoor|beach|morning routine)\b/i;

export function imageMeta(t, url) {
  const k = normImg(url);
  const m = (t.image_meta || {})[k] || (t.image_meta || {})[url] || {};
  for (const p of t.products || []) for (const im of p.image_meta || []) if (normImg(im.src) === k) return { ...im, ...m, product: p.title };
  return m;
}

// kind: lifestyle | packshot | baked | banner | screenshot | giftcard | logo | ai | founder
export function classifyImage(t, url) {
  if (!url || typeof url !== 'string') return { kind: 'none', reason: 'empty' };
  const k = normImg(url), f = fileOf(url);
  const meta = imageMeta(t, url);
  const name = `${fileOf(meta.src || '')} ${f}`;
  const alt = String(meta.alt || '');
  if ((t.ai_lifestyle || []).some(u => normImg(u) === k)) return { kind: 'ai', reason: 'AI-generated backdrop' };
  // a copy stored in our KV before image_meta existed: we can't see the original file, so it never counts as
  // proof of real lifestyle photography (old scrapes counted these and mislabeled packshots as lifestyle)
  if (/(^|\/)a\/img_/.test(k) && !meta.src && !meta.alt) return { kind: 'unverified', reason: 'stored copy without source info (re-scrape to classify)' };
  if ([t.heroes?.founder, t.founder?.photo].some(u => u && normImg(u) === k)) return { kind: 'founder', reason: 'founder portrait' };
  if (LOGO_RE.test(name) || (t.logo && normImg(t.logo) === k)) return { kind: 'logo', reason: 'logo or icon' };
  if (GIFTCARD_RE.test(name) || GIFTCARD_RE.test(alt) || (t.products || []).some(p => GIFTCARD_RE.test(p.title || '') && [p.image, ...(p.images || [])].some(u => normImg(u) === k))) return { kind: 'giftcard', reason: 'gift-card graphic' };
  if (SCREENSHOT_RE.test(name) || SCREENSHOT_RE.test(alt)) return { kind: 'screenshot', reason: 'screenshot' };
  if (BAKED_FILE_RE.test(name) || BAKED_ALT_RE.test(alt) || meta.text === true) return { kind: 'baked', reason: 'text printed on the image' };
  const w = Number(meta.w || meta.width), h = Number(meta.h || meta.height);
  if (w && h && w / h >= 2.4) return { kind: 'banner', reason: `wide banner ${w}x${h}` };
  // anything from a product gallery is a packshot unless its alt text says it shows the product in use
  const fromProduct = (t.products || []).find(p => [p.image, p.image_src, typeof p.cutout === 'string' ? p.cutout : null, ...(p.images || [])].some(u => u && normImg(u) === k));
  if (fromProduct) {
    if (INUSE_ALT_RE.test(alt) && normImg(fromProduct.image) !== k) return { kind: 'lifestyle', reason: `in-use gallery shot (${alt.slice(0, 40)})` };
    return { kind: 'packshot', reason: `${fromProduct.title} product shot` };
  }
  if (/\.png$/i.test(k)) return { kind: 'packshot', reason: 'transparent PNG cut-out' };
  // product handles or titles in the file name are studio shots too (e.g. Curie_CherryWoods_DeodorantStick.jpg)
  const slug = f.replace(/[^a-z0-9]+/g, '');
  for (const p of t.products || []) {
    const words = String(p.title || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 4);
    const hits = words.filter(w => slug.includes(w)).length;
    if ((p.handle && slug.includes(String(p.handle).replace(/[^a-z0-9]+/g, ''))) || (words.length && hits >= Math.min(2, words.length))) return { kind: 'packshot', reason: `named after ${p.title}` };
  }
  if (meta.packshot === true || /packshot|studio|white[-_]?bg|on[-_]?white|silo|cutout|_pdp|pdp_/i.test(name)) return { kind: 'packshot', reason: 'studio product shot' };
  if (meta.lifestyle === false) return { kind: 'packshot', reason: 'marked as not lifestyle at scrape' };
  return { kind: 'lifestyle', reason: INUSE_ALT_RE.test(alt) ? `in-use photo (${alt.slice(0, 40)})` : 'site photo' };
}

export function heroCandidates(t) {
  const out = [];
  const seen = new Set();
  const add = (u, from) => { const k = normImg(u); if (!u || typeof u !== 'string' || seen.has(k)) return; seen.add(k); out.push({ url: u, from }); };
  for (const [k, v] of Object.entries(t.heroes || {})) if (!/founder/.test(k)) add(v, 'heroes.' + k);
  for (const k of Object.keys(t.image_meta || {})) add(t.image_meta[k].stored || k, 'site');
  for (const p of t.products || []) for (const u of (p.images || []).slice(1)) add(u, 'gallery:' + p.title);
  add(t.home, 'home');
  return out;
}

export function auditImages(t) {
  const excluded = new Set((t.excluded_images || []).map(normImg));
  const rows = heroCandidates(t).map(c => ({ ...c, ...classifyImage(t, c.url), excluded: excluded.has(normImg(c.url)) }));
  const count = (k) => rows.filter(r => r.kind === k).length;
  const real = rows.filter(r => r.kind === 'lifestyle' && !r.excluded && r.from !== 'home');
  const packshots = [];
  for (const p of (t.products || []).filter(p => !p.hidden && p.image)) {
    const c = classifyImage(t, p.image);
    if (!['baked', 'banner', 'screenshot', 'giftcard', 'logo'].includes(c.kind) && !excluded.has(normImg(p.image))) packshots.push(p.image);
  }
  return { rows, real: real.map(r => r.url), packshots, counts: { lifestyle: real.length, packshot: count('packshot'), baked: count('baked'), banner: count('banner'), screenshot: count('screenshot'), giftcard: count('giftcard'), ai: count('ai') } };
}
export function realLifestyle(t) { return auditImages(t).real; }

// ---------- reviews ----------
const PLACEHOLDER_REVIEW_RE = /lorem|write a review|be the first|no reviews yet|review this product|add to cart|shop now|\{\{|\bnull\b/i;
export function usableReviews(t) {
  // t438u: merchant replies / widget metadata are dropped at read time too (themes scraped before the scrape-time filter)
  return filterReviewList(t.reviews || []).kept.filter(r => r && typeof r.quote === 'string' && r.quote.trim().length >= 20 && !PLACEHOLDER_REVIEW_RE.test(r.quote) && (r.rating == null || Number(r.rating) >= 4));
}
export function quoteForHero(t) {
  const r = usableReviews(t).map(r => ({ ...r, quote: r.quote.trim() })).sort((a, b) => Math.abs(a.quote.length - 120) - Math.abs(b.quote.length - 120))[0];
  if (!r) return null;
  let q = r.quote;
  if (q.length > 170) { const cut = q.slice(0, 170); const i = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! ')); q = (i > 60 ? cut.slice(0, i + 1) : cut.slice(0, cut.lastIndexOf(' ')) + '…'); }
  return { quote: q, name: r.name || 'Verified buyer', rating: r.rating || 5 };
}

// ---------- cross-brand leftovers ----------
// Reference brands we built examples from. Their names, product names and signature lines must never
// appear in another brand's emails. Generic category words (e.g. "olive oil") only count when the brand
// is not in that category.
export const REFERENCE_LEAKS = [
  { brand: 'Graza', terms: ['Graza', 'Sizzle', 'Drizzle', 'Frizzle', 'Sizzle For The Pan', 'Drizzle For The Plate', 'squeeze bottle'], category: ['olive oil', 'extra virgin', 'EVOO', 'tastes different', 'Why It Tastes Different', 'From Real Kitchens', 'The Bottles For This', 'kitchen'] },
  { brand: 'Tower 28', terms: ['Tower 28', 'SOS Daily Rescue', 'ShineOn', 'BeachPlease', 'MakeWaves'] },
];
const COMMON_WORDS = new Set(['the', 'and', 'glow', 'bloom', 'fresh', 'clean', 'pure', 'daily', 'basic', 'simple', 'good', 'true', 'little', 'home', 'body', 'skin', 'hello', 'oak', 'olive', 'honey', 'salt', 'sweet', 'nature', 'natural', 'golden', 'brand', 'shop', 'store', 'co', 'company', 'kitchen', 'curie']);
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function ownCorpus(t, copyCtx = {}) {
  return [t.name, t.display_name, t.description, t.tagline, t.about_text, t.founder?.story,
    ...(t.products || []).map(p => `${p.title} ${p.type || ''} ${p.description || ''}`),
    ...(t.reviews || []).map(r => r.quote), copyCtx.brief || ''].filter(Boolean).join(' \n ').toLowerCase();
}
export function foreignTerms(t, { otherBrands = [], brief = '' } = {}) {
  const own = ownCorpus(t, { brief });
  const mine = String(t.display_name || t.name || '').toLowerCase();
  const out = [];
  for (const ref of REFERENCE_LEAKS) {
    if (mine && ref.brand.toLowerCase() === mine) continue;
    for (const term of ref.terms) if (!own.includes(term.toLowerCase())) out.push({ term, from: ref.brand, caseSensitive: false });
    for (const term of ref.category || []) if (!own.includes(term.toLowerCase())) out.push({ term, from: ref.brand + ' (category)', caseSensitive: false });
  }
  for (const b of otherBrands) {
    const n = String(b || '').trim();
    if (n.length < 4 || COMMON_WORDS.has(n.toLowerCase()) || n.toLowerCase() === mine || own.includes(n.toLowerCase())) continue;
    out.push({ term: n, from: 'another prospect', caseSensitive: true });
  }
  return out;
}
export function findLeaks(text, terms) {
  const s = String(text || '');
  const hits = [];
  for (const x of terms) {
    const re = new RegExp(`(^|[^A-Za-z0-9])${esc(x.term)}(?=$|[^A-Za-z0-9])`, x.caseSensitive ? '' : 'i');
    if (re.test(s)) hits.push(x);
  }
  return hits;
}
// Walk every string in a copy object; returns [{path, term, from}]
export function scanCopy(copy, terms, base = '') {
  const out = [];
  const walk = (v, path) => {
    if (typeof v === 'string') { for (const h of findLeaks(v, terms)) out.push({ path, term: h.term, from: h.from }); return; }
    if (Array.isArray(v)) { v.forEach((x, i) => walk(x, `${path}[${i}]`)); return; }
    if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k === 'intel' || k === 'calendar_angles') continue; walk(x, path ? `${path}.${k}` : k); }
  };
  walk(copy, base);
  return out;
}
function getPath(obj, path) { return path.split(/\.|\[(\d+)\]/).filter(Boolean).reduce((o, k) => (o == null ? o : o[k]), obj); }
function setPath(obj, path, val) {
  const keys = path.split(/\.|\[(\d+)\]/).filter(Boolean);
  let o = obj; for (let i = 0; i < keys.length - 1; i++) { if (o[keys[i]] == null) return; o = o[keys[i]]; }
  const last = keys[keys.length - 1];
  if (val === undefined) { if (Array.isArray(o)) o.splice(+last, 1); else delete o[last]; } else o[last] = val;
}
export function stripSentences(text, terms) {
  const parts = String(text || '').split(/(?<=[.!?])\s+/);
  const keep = parts.filter(s => !findLeaks(s, terms).length);
  return keep.join(' ').trim();
}

// ---------- the engine ----------
function decision(rule, iteration, status, extra = {}) {
  return { rule: rule.id, label: rule.label, iteration, status, ...extra, at: new Date().toISOString() };
}

// rules: [{ id, label, check(state) -> {pass, trigger, detail}, chain: [{ id, when?(state, check), apply(state, check) -> detail }], terminal?: { id, apply } }]
export async function runQaLoop(rules, state, { maxIterations = QA_LOOP.maxIterations, scope = '' } = {}) {
  const log = [];
  const st = new Map(rules.map(r => [r.id, { done: false, step: 0, fired: null }]));
  for (let it = 1; it <= maxIterations; it++) {
    const open = rules.filter(r => !st.get(r.id).done);
    if (!open.length) break;
    for (const rule of open) {
      const s = st.get(rule.id);
      const res = await rule.check(state);
      if (res.pass) {
        s.done = true;
        log.push(decision(rule, it, s.fired ? 'resolved' : 'pass', { scope, detail: res.detail || null, fallback: s.fired }));
        continue;
      }
      const options = rule.chain.slice(s.step);
      const k = options.findIndex(f => !f.when || f.when(state, res));
      if (k < 0) { // nothing left in the chain
        const term = rule.terminal;
        if (term && term.stop) {
          const d = decision(rule, it, 'stop', { scope, trigger: res.trigger, fallback: term.id, detail: term.message ? term.message(state, res) : res.trigger });
          log.push(d);
          throw Object.assign(new QaStop(d.detail, d), { log });
        }
        if (term) { const detail = await term.apply(state, res); s.fired = term.id; log.push(decision(rule, it, 'flagged', { scope, trigger: res.trigger, fallback: term.id, detail, flagged: true })); }
        else log.push(decision(rule, it, 'flagged', { scope, trigger: res.trigger, fallback: null, flagged: true }));
        s.done = true;
        continue;
      }
      const fb = options[k];
      s.step += k + 1;
      const detail = await fb.apply(state, res);
      s.fired = fb.id;
      log.push(decision(rule, it, 'fallback', { scope, trigger: res.trigger, fallback: fb.id, detail: detail || null }));
      if (fb.final) { s.done = true; }
    }
  }
  // bounded: anything still open gets its terminal fallback and a flag
  for (const rule of rules) {
    const s = st.get(rule.id);
    if (s.done) continue;
    const res = await rule.check(state);
    if (res.pass) { log.push(decision(rule, maxIterations, 'resolved', { scope, fallback: s.fired })); continue; }
    const term = rule.terminal;
    if (term && term.stop) {
      const d = decision(rule, maxIterations, 'stop', { scope, trigger: res.trigger, fallback: term.id, detail: term.message ? term.message(state, res) : res.trigger });
      log.push(d); throw Object.assign(new QaStop(d.detail, d), { log });
    }
    const detail = term ? await term.apply(state, res) : null;
    log.push(decision(rule, maxIterations, 'flagged', { scope, trigger: res.trigger, fallback: term ? term.id : null, detail, flagged: true, note: `still failing after ${maxIterations} passes` }));
  }
  return log;
}

// ---------- rule set: data phase (after scrape, before any copy or design) ----------
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return String(u || 'their site'); } };

export const ruleZeroProducts = {
  id: 'R6-products', label: 'Products found',
  check: ({ theme }) => {
    const real = (theme.products || []).filter(p => p && p.image && p.source !== 'og' && !p.hidden);
    return real.length ? { pass: true, detail: `${real.length} real products` } : { pass: false, trigger: `scrape found 0 products on ${host(theme.url)}` };
  },
  chain: [],
  terminal: { id: 'stop-generation', stop: true, message: ({ theme }) => `No products found on ${host(theme.url)}. We checked /products.json, the homepage product links and the browser fallback. Generation stopped so no empty emails were made. Check the website URL or add products, then retry.` },
};

export const ruleBakedText = {
  id: 'R3-baked-text', label: 'No text-covered photos in heroes',
  check: ({ theme }) => {
    const ex = new Set((theme.excluded_images || []).map(normImg));
    const bad = heroCandidates(theme).map(c => ({ ...c, ...classifyImage(theme, c.url) }))
      .filter(c => ['baked', 'banner', 'screenshot', 'giftcard'].includes(c.kind) && !ex.has(normImg(c.url)));
    return bad.length ? { pass: false, trigger: `${bad.length} hero candidate(s) have printed text: ${bad.slice(0, 4).map(b => `${fileOf(b.url) || b.from} (${b.reason})`).join('; ')}`, bad }
      : { pass: true, detail: 'no banner, screenshot, gift-card or text-covered images among hero candidates' };
  },
  chain: [{
    id: 'exclude-from-heroes',
    apply: (state, res) => {
      const t = state.theme;
      t.excluded_images = [...new Set([...(t.excluded_images || []), ...res.bad.map(b => b.url)])];
      const ex = new Set(t.excluded_images.map(normImg));
      for (const [k, v] of Object.entries(t.heroes || {})) if (!/founder/.test(k) && ex.has(normImg(v))) delete t.heroes[k];
      // a product whose main photo is a text graphic gets its first clean gallery photo instead
      for (const p of t.products || []) {
        if (p.image && ex.has(normImg(p.image))) {
          const clean = (p.images || []).find(u => !ex.has(normImg(u)) && !['baked', 'banner', 'screenshot', 'giftcard'].includes(classifyImage(t, u).kind));
          if (clean) { p.image_original = p.image; p.image = clean; } else p.hero_ok = false;
        }
      }
      return `excluded ${res.bad.length}: ${res.bad.slice(0, 6).map(b => fileOf(b.url) || b.from).join(', ')}`;
    },
  }],
  terminal: { id: 'flag', apply: () => 'could not exclude all text images' },
};

export const ruleHeroImagery = {
  id: 'R1-hero-imagery', label: 'Hero photography',
  check: ({ theme }) => {
    const a = auditImages(theme);
    const plan = theme.hero_plan;
    if (!plan || plan.mode === 'photo') {
      if (a.real.length >= QA_LOOP.realLifestyleMin) {
        theme.hero_plan = { mode: 'photo', real: a.real, packshots: a.packshots, people_ai: false, ai_backdrops: 0, counts: a.counts };
        return { pass: true, detail: `${a.real.length} real lifestyle photos (packshots ${a.counts.packshot}, text images ${a.counts.baked + a.counts.banner + a.counts.screenshot}, gift cards ${a.counts.giftcard} excluded)` };
      }
      return { pass: false, trigger: `image-thin: ${a.real.length} real lifestyle photo(s), need ${QA_LOOP.realLifestyleMin} (excluded ${a.counts.packshot} packshots, ${a.counts.baked + a.counts.banner + a.counts.screenshot} text images, ${a.counts.giftcard} gift cards)`, audit: a };
    }
    if (plan.mode === 'quote-forward') return plan.quote ? { pass: true, detail: `quote hero from ${plan.quote.name}` } : { pass: false, trigger: 'no usable review quote for a quote hero', audit: a };
    if (plan.mode === 'typography') return plan.packshots.length ? { pass: true, detail: `typography hero with ${plan.packshots.length} real packshots composited` } : { pass: false, trigger: 'no clean packshot to composite', audit: a };
    if (plan.mode === 'ai-backdrop') return { pass: true, detail: `max ${QA_LOOP.maxAiBackdrops} empty AI backdrops, no people, product never redrawn` };
    if (plan.mode === 'type-only') return { pass: true, detail: 'pure brand-colour typography' };
    return { pass: false, trigger: 'unknown hero mode' };
  },
  chain: [
    {
      id: 'quote-forward', when: ({ theme }) => !!quoteForHero(theme),
      apply: ({ theme }, res) => { const a = res.audit; theme.hero_plan = { mode: 'quote-forward', real: a.real, packshots: a.packshots, quote: quoteForHero(theme), people_ai: false, ai_backdrops: 0, counts: a.counts }; return `quote-forward + typography heroes in brand colours, ${a.packshots.length} real packshots composited, 0 AI` },
    },
    {
      id: 'typography-led',
      apply: ({ theme }, res) => { const a = res.audit; theme.hero_plan = { mode: 'typography', real: a.real, packshots: a.packshots, quote: null, people_ai: false, ai_backdrops: 0, counts: a.counts }; return `typography-led brand-colour heroes, ${a.packshots.length} real packshots composited, 0 AI` },
    },
    {
      id: 'ai-backdrop', when: (state) => !!state.allowAiBackdrops,
      apply: ({ theme }, res) => { const a = res.audit; theme.hero_plan = { mode: 'ai-backdrop', real: a.real, packshots: a.packshots, quote: null, people_ai: false, ai_backdrops: QA_LOOP.maxAiBackdrops, counts: a.counts }; return `last resort: up to ${QA_LOOP.maxAiBackdrops} empty AI backdrops (no people, no product)` },
    },
  ],
  terminal: { id: 'type-only', apply: ({ theme }) => { theme.hero_plan = { mode: 'type-only', real: [], packshots: [], quote: null, people_ai: false, ai_backdrops: 0 }; return 'pure brand-colour typography, no images'; } },
};

export const ruleReviews = {
  id: 'R2-reviews', label: 'Reviews',
  check: ({ theme }) => {
    const mode = theme.review_plan?.mode || 'reviews';
    const n = usableReviews(theme).length;
    if (mode === 'reviews') return n ? { pass: true, detail: `${n} real reviews` } : { pass: false, trigger: (theme.reviews || []).length ? `${(theme.reviews || []).length} reviews found but none usable (placeholder, too short or under 4 stars)` : 'no reviews found (missing or blocked)' };
    if (mode === 'stats') { const s = theme.review_stats || {}; return (s.average || s.rating) && (s.count || s.reviews) ? { pass: true, detail: `star rating ${s.average || s.rating} from ${s.count || s.reviews}` } : { pass: false, trigger: 'no real star rating' }; }
    if (mode === 'press') return (theme.press || []).some(x => x && x.quote) ? { pass: true, detail: 'press quotes' } : { pass: false, trigger: 'no press quotes' };
    if (mode === 'guarantee') { const g = theme.policies?.guarantee || theme.policies?.returns; return g && String(g).length > 40 ? { pass: true, detail: 'brand guarantee text from their policy page' } : { pass: false, trigger: 'no guarantee/returns text' }; }
    if (mode === 'skip') return { pass: true, detail: 'review modules skipped' };
    return { pass: false, trigger: 'unknown review mode' };
  },
  chain: [
    { id: 'star-rating', when: ({ theme }) => { const s = theme.review_stats || {}; return !!((s.average || s.rating) && (s.count || s.reviews)); }, apply: ({ theme }) => { theme.review_plan = { mode: 'stats' }; return 'show the real star rating instead of quotes'; } },
    { id: 'press-quotes', when: ({ theme }) => (theme.press || []).some(x => x && x.quote), apply: ({ theme }) => { theme.review_plan = { mode: 'press' }; return 'show real press quotes'; } },
    { id: 'guarantee', when: ({ theme }) => { const g = theme.policies?.guarantee || theme.policies?.returns; return !!(g && String(g).length > 40); }, apply: ({ theme }) => { theme.review_plan = { mode: 'guarantee' }; return 'show the brand guarantee from their policy page'; } },
    { id: 'skip-review-modules', final: true, apply: ({ theme }) => { theme.review_plan = { mode: 'skip' }; return 'review sections removed (never empty, never invented)'; } },
  ],
};

export function dataRules() { return [ruleZeroProducts, ruleBakedText, ruleReviews, ruleHeroImagery]; }

// ---------- copy phase: cross-brand leftovers ----------
export function crossBrandRule(terms, label = 'copy') {
  return {
    id: 'R4-cross-brand', label: 'No other-brand leftovers',
    check: (state) => {
      const hits = scanCopy(state.copy, terms);
      return hits.length ? { pass: false, trigger: `${label}: ${hits.slice(0, 5).map(h => `"${h.term}" (${h.from}) in ${h.path}`).join('; ')}`, hits }
        : { pass: true, detail: `${label}: no other-brand names or phrases` };
    },
    chain: [
      {
        id: 'strip-sentences',
        apply: (state, res) => {
          const fixed = [];
          for (const h of res.hits) {
            const cur = getPath(state.copy, h.path);
            if (typeof cur !== 'string') continue;
            const next = stripSentences(cur, terms);
            setPath(state.copy, h.path, next || undefined);
            fixed.push(`${h.path}${next ? '' : ' (cleared: template default from this brand\'s data)'}`);
          }
          return `stripped ${fixed.length}: ${fixed.slice(0, 5).join(', ')}`;
        },
      },
      {
        id: 'reset-field',
        apply: (state, res) => { for (const h of res.hits) setPath(state.copy, h.path, undefined); return `reset ${res.hits.length} field(s) to this brand's own defaults`; },
      },
    ],
    terminal: { id: 'flag', apply: () => 'leftover could not be removed automatically' },
  };
}

// ---------- render phase: rendered email HTML (palette, CTA contrast, leftovers, hero) ----------
export function emailRules(slotLabel, { theme, terms, pal }) {
  return [
    {
      id: 'R7-palette', label: 'Brand palette only',
      check: (state) => {
        const hits = scanPalette(state.html, pal);
        if (!hits.length) return { pass: true, detail: `${slotLabel}: every colour is from the brand palette` };
        const bgs = hits.filter(h => h.context === 'bg' && h.alpha >= 0.5).map(h => h.raw);
        return { pass: false, trigger: `${slotLabel}: ${hits.length} off-palette colour(s)${bgs.length ? `, backgrounds ${[...new Set(bgs)].slice(0, 6).join(', ')}` : ''}` };
      },
      chain: [{ id: 'recolor-to-palette', apply: (state) => { const r = enforcePalette(state.html, pal); state.html = r.html; state.recolors = summarizeChanges(r.changes); return state.recolors.slice(0, 8).map(c => `${c.from}→${c.to}${c.count > 1 ? ` x${c.count}` : ''}`).join(', '); } }],
    },
    {
      id: 'R8-cta-contrast', label: 'CTA contrast',
      check: () => {
        const c = ctaColors(pal);
        return ctaPasses(c, pal) ? { pass: true, detail: `CTA ${c.bg} with ${c.fg} text, contrast ${c.text_contrast.toFixed(1)}:1` }
          : { pass: false, trigger: `CTA ${c.bg}/${c.fg} contrast ${c.text_contrast.toFixed(1)}:1 or too close to the page colour` };
      },
      chain: [{ id: 'cta-deep', apply: () => { pal.cta = pal.deep; return `CTA switched to ${pal.deep}`; } }],
    },
    {
      id: 'R4-cross-brand-html', label: 'No other-brand leftovers (rendered)',
      check: (state) => {
        const text = state.html.replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');
        const hits = findLeaks(text, terms);
        return hits.length ? { pass: false, trigger: `${slotLabel}: rendered text contains ${hits.map(h => `"${h.term}"`).join(', ')}`, hits } : { pass: true, detail: `${slotLabel}: header and body free of other-brand leftovers` };
      },
      chain: [{ id: 'strip-and-rebuild', apply: (state, res) => { if (state.rebuild) state.html = state.rebuild(res.hits.map(h => h.term)); return 'stripped from copy and rebuilt from this brand\'s data'; } }],
      terminal: { id: 'flag', apply: () => 'leftover is in a template string, needs a code fix' },
    },
    {
      id: 'R1-hero-html', label: 'Hero image allowed',
      check: (state) => {
        const m = state.html.match(/class="photo-hero-img"[^>]*src="([^"]+)"/);
        if (!m) return { pass: true, detail: `${slotLabel}: typographic or portrait hero` };
        const c = classifyImage(theme, m[1].replace(/^https?:\/\/[^/]+(?=\/a\/)/, ''));
        const ex = (theme.excluded_images || []).map(normImg).includes(normImg(m[1]));
        if (ex || ['baked', 'banner', 'screenshot', 'giftcard', 'logo'].includes(c.kind)) return { pass: false, trigger: `${slotLabel}: hero ${fileOf(m[1])} is ${c.reason}` };
        return { pass: true, detail: `${slotLabel}: hero is ${c.kind} (${c.reason})` };
      },
      chain: [{ id: 'typographic-hero', apply: (state) => { if (state.rebuild) { theme.hero_plan = { ...(theme.hero_plan || {}), mode: theme.hero_plan?.quote ? 'quote-forward' : 'typography' }; state.html = state.rebuild([]); } return 'rebuilt with a typographic hero'; } }],
      terminal: { id: 'flag', apply: () => 'hero still uses a blocked image' },
    },
  ];
}

// ---------- pop-up corners (render phase; measure() re-renders the pop-up with the current plan) ----------
export function popupCornerRule(slotLabel) {
  const P = QA_LOOP.popup;
  return {
    id: 'R5-popup-corners', label: 'Pop-up corner products visible',
    check: async (state) => {
      if (state.plan.corners === 'hide') return { pass: true, detail: `${slotLabel}: corners hidden` };
      const m = state.metrics = await state.measure(state.plan);
      const bad = [];
      for (const key of ['tl', 'br']) {
        const x = (m || {})[key];
        const label = key === 'tl' ? 'top-left' : 'bottom-right';
        if (!x || x.missing) { bad.push(`${label} missing`); continue; }
        if (x.preset) continue;
        const w = Number(x.w_pct) * 100, h = Number(x.h_pct) * 100;
        if (w < P.minWidthPct || h < P.minHeightPct) bad.push(`${label} too small (${w.toFixed(0)}%×${h.toFixed(0)}%, floor ${P.minWidthPct}%×${P.minHeightPct}%)`);
        if (x.visible != null && x.visible < P.minVisible) bad.push(`${label} ${Math.round((1 - x.visible) * 100)}% off-canvas`);
        if (x.opacity != null && x.opacity < P.minOpacity) bad.push(`${label} nearly invisible (opacity ${x.opacity})`);
        if (x.loaded === false) bad.push(`${label} image did not load`);
      }
      return bad.length ? { pass: false, trigger: `${slotLabel}: ${bad.join('; ')}` } : { pass: true, detail: `${slotLabel}: both corners at or above Graza size` };
    },
    chain: [
      { id: 'enlarge-to-target', apply: (state) => { state.plan = { ...state.plan, scale: 1.25, pull_in: true }; return `scale 1.25, pulled inside the card (target ${P.targetWidthPct}%×${P.targetHeightPct}%)`; } },
      { id: 'enlarge-max', apply: (state) => { state.plan = { ...state.plan, scale: 1.5, pull_in: true }; return `scale 1.5 (max ${P.maxWidthPct}% width)`; } },
      { id: 'hide-corners', final: true, apply: (state) => { state.plan = { ...state.plan, corners: 'hide' }; return 'corners hidden: better none than a tiny or invisible product'; } },
    ],
  };
}

export { brandPalette };

// Remove sentences that carry another brand's names/lines from every string in a copy object (returns a clone).
export function scrubCopy(copy, terms) {
  const walk = (v) => {
    if (typeof v === 'string') return findLeaks(v, terms).length ? stripSentences(v, terms) : v;
    if (Array.isArray(v)) return v.map(walk).filter(x => x !== '');
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]).filter(([, x]) => x !== ''));
    return v;
  };
  return walk(copy);
}
