// t389u: product <-> copy rules shared by the calendar (angle -> product), the planner (blurbs) and the QA gates.
//  1. Descriptive blurbs: a product blurb is a real descriptive sentence about THAT product (what it is, what it does, its benefits),
//     never a bare question, a headline or an all-caps marketing line ("STRUGGLING WITH NATURAL DEODORANT?" was Kaia W2's blurb).
//  2. Product matching: a campaign's theme + angle is tied to ONE catalogue product by reading each product's title, category and
//     description (what it is, what it does, the benefits), so the email's theme, hero, product cards and copy all describe the same product.
import { repairSpacing } from '../../text-clean.js';

const plainText = (s) => String(s || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

// cut at the last sentence end within max (else the last word boundary): never mid-word
export function cutSentences(text, max = 600) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const head = t.slice(0, max);
  const m = head.match(/^[\s\S]*[.!?](?=\s|$)/);
  if (m && m[0].length >= Math.min(120, max / 3)) return m[0].trim();
  const sp = head.lastIndexOf(' ');
  return (sp > 0 ? head.slice(0, sp) : head).replace(/[,;:\s]+$/, '');
}
export const sentencesOf = (text) => String(text || '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean);

const upperRatio = (t) => { const l = String(t).replace(/[^A-Za-z]/g, ''); return l.length ? l.replace(/[^A-Z]/g, '').length / l.length : 0; };
const OPENERS = /^(why|how|what|who|when|where|which|is|are|do|does|did|can|could|should|would|will|struggling|tired of|sick of|looking for|ready (to|for)|say goodbye|say hello|introducing|meet|discover|shop|buy|try|get|experience|treat yourself|your (new|favou?rite)|no more|new\b|best\b|the best|finally|welcome)\b/i;
// '' when `text` is a real descriptive sentence, else the reason it is not
export function blurbQuality(text, name = '') {
  const t = plainText(text);
  if (!t) return 'empty';
  if (/\?/.test(t)) return 'a question';
  const words = t.split(/\s+/);
  if (words.length < 5 || t.length < 28) return 'too short to describe the product';
  if (upperRatio(t) > 0.5) return 'an all-caps marketing line';
  const capWords = words.filter((w) => /^[A-Z][A-Za-z'-]*$/.test(w)).length;
  if (words.length <= 9 && capWords / words.length >= 0.75 && !/[.!]$/.test(t)) return 'a headline';
  if (OPENERS.test(t) && words.length <= 9) return 'a headline / call to action';
  if (name) {
    const rest = t.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((w) => w && !String(name).toLowerCase().includes(w) && !/^(the|a|an|and|for|of|by|from|with|in|to|your|our)$/.test(w));
    if (rest.length < 2) return 'only repeats the product name';
  }
  // cut off mid-thought: "keep you feeling." / "for this delicate." (scraped description trimmed at a length limit)
  if (/\b(feeling|looking|getting|making|using|leaving|keeping|this|that|these|those|your|our|their|its|a|an|the|and|or|of|for|to|with|by|from|as|at|on|in)\.?$/i.test(t) && !/\b(day|skin|odor|sweat|hair|body|face|night)\.?$/i.test(t)) return 'cut off mid-sentence';
  // "The Underarm Bar is a body wash from Kaia Naturals." is a placeholder, not a real benefit
  if (/^.{0,60}\bis a [a-z][a-z /-]{2,30} from \w+/i.test(t) && t.length < 90) return 'a generic type line, not a benefit';
  return '';
}
const FEATURE_WORDS = /\b(helps?|removes?|neutrali[sz]es?|absorbs?|keeps?|made|contains?|formulated|gentle|lasts?|protects?|hydrat\w+|clean\w*|brighten\w*|reduces?|prevents?|works?|provides?|delivers?|designed|infused|features?|soothes?|nourish\w*|smooth\w*|fights?|supports?|reduc\w+|deodori[sz]\w+|moistur\w+|exfoliat\w+|ingredients?|free of|free from|alcohol-free|aluminum-free|safe)\b/i;
function sentenceScore(s) { return (FEATURE_WORDS.test(s) ? 2 : 0) + (s.length >= 45 && s.length <= 125 ? 1 : 0) - (upperRatio(s) > 0.3 ? 3 : 0); }
const toTitle = (t) => String(t || '').toLowerCase().replace(/(^|[\s(-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
export function productName(pr) { return String((pr && (pr.name || pr.title)) || '').replace(/\s+/g, ' ').trim(); }
// a deterministic descriptive sentence from the product's own description (what it is / does / benefits); never a question or headline
export function descriptiveBlurb(pr, { max = 120, brand = '' } = {}) {
  const name = productName(pr);
  const desc = repairSpacing(plainText(pr && pr.description));
  const ss = sentencesOf(desc).map((x) => x.replace(/^[\s\-–—•*·|:;,]+/, '').trim()).filter((x) => !blurbQuality(x, name));
  if (ss.length) {
    // best descriptive sentence first; a short one is joined with the next so the blurb says what it is AND what it does
    const ranked = ss.map((s, i) => ({ s, i, sc: sentenceScore(s) - i * 0.25 })).sort((a, b) => b.sc - a.sc);
    let out = ranked[0].s;
    const nxt = ss[ranked[0].i + 1];
    if (out.length < 55 && nxt && (out + ' ' + nxt).length <= max) out = out + ' ' + nxt;
    return out;
  }
  // nothing descriptive survived (the description is all headings / questions): compose from what the product is
  const kind = String((pr && (pr.type || pr.category)) || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const sub = String((pr && pr.sub) || '').replace(/^[-–—|\s]+/, '').trim();
  const b = brand || '';
  if (sub && sub.length >= 20 && !blurbQuality(sub, name)) return sub.endsWith('.') ? sub : sub + '.';
  return `${toTitle(name)}${kind ? ', a ' + kind : ''}${b ? ' from ' + b : ''}, made to keep you fresh every day.`;
}
// the blurb a card shows: the planner's wording when it is descriptive, else a rewrite from the product description
export function blurbFor(pr, specBlurb, { brand = '' } = {}) {
  const name = productName(pr);
  const spec = repairSpacing(plainText(specBlurb));
  if (spec && !blurbQuality(spec, name)) return { text: spec, fixed: false };
  return { text: descriptiveBlurb(pr, { brand }), fixed: true, why: spec ? blurbQuality(spec, name) : 'empty' };
}

// ---------------- campaign angle -> product ----------------
const STOP = new Set(('the a an and or of for to in on at by with from your you our we it its is are this that these those new more most best all any every each very just now one two get got make made makes use using used how why what when where who which will can could should would about into over under out up down off than then so as be been being do does did not no yes if but also back day days week weeks month year years time times before after again once only own same such too own natural simple easy love loved lovely fresh daily everyday routine send email campaign shop shopping brand product products guide story tips tip feel feeling look looks looking right real true real first last next ready start started starting begin beginning let lets pick picks pairing pair set kit').split(/\s+/));
const stemW = (w) => String(w).replace(/(ing|ers|er|es|s)$/i, '');
const normPhrase = (t) => ' ' + String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
const toks = (t) => normPhrase(t).split(' ').filter((w) => w.length >= 3 && !STOP.has(w)).map(stemW);
function nameForms(pr, brand = '') {
  const raw = String(pr.title || pr.name || '');
  const b = String(brand || '').trim().toLowerCase();
  const forms = new Set();
  for (const part of raw.split(/\s+[-|\u2013\u2014]\s+/).slice(0, 2)) {
    let n = String(part).replace(/\(.*?\)/g, ' ').replace(/\b\d+(?:\.\d+)?\s?(?:ml|oz|g|gr|fl\.?\s?oz|l)\b/gi, ' ');
    n = normPhrase(n).trim();
    if (b && n.startsWith(b + ' ')) n = n.slice(b.length + 1);
    n = n.replace(/^the /, '');
    if (n) forms.add(n);
    // the name before a "+ add-on" / "&" tail ("body refresh + purse size")
    const head = n.split(/ (?:plus|and) /)[0]; if (head && head !== n) forms.add(head);
  }
  if (pr.name) { const n = normPhrase(pr.name).trim().replace(/^the /, ''); if (n) forms.add(n); }
  return [...forms].filter((f) => f && f.split(' ').some((w) => w.length >= 4 && !STOP.has(w)));
}
// products named (as a phrase) in the text, earliest first; of overlapping hits the longest name wins ("body refresh scent trio" over "body refresh")
export function productsNamed(products, text, brand = '') {
  const t = normPhrase(plainText(text));
  const hits = [];
  for (const pr of products) for (const f of nameForms(pr, brand)) {
    for (const cand of [f, f.endsWith('s') ? f.slice(0, -1) : f + 's']) {
      const i = t.indexOf(' ' + cand + ' ');
      if (i >= 0) { hits.push({ pr, idx: i, len: cand.length }); break; }
    }
  }
  hits.sort((a, b) => a.idx - b.idx || b.len - a.len);
  const out = [];
  for (const h of hits) {
    if (out.some((o) => o.pr === h.pr)) continue;
    if (out.some((o) => h.idx >= o.idx && h.idx < o.idx + o.len)) continue; // inside a longer / earlier hit
    out.push(h);
  }
  return out.map((h) => h.pr);
}
// resolve a reference (id, title, short name) to one of the products
export function findProduct(products, ref, brand = '') {
  const r = String(ref || '').trim(); if (!r) return null;
  const byId = products.find((p) => p.id && String(p.id).toLowerCase() === r.toLowerCase()); if (byId) return byId;
  const rn = normPhrase(r).trim().replace(/^the /, '');
  const exact = products.find((p) => nameForms(p, brand).includes(rn)); if (exact) return exact;
  const hit = productsNamed(products, r, brand); if (hit.length) return hit[0];
  const rt = new Set(toks(r)); if (!rt.size) return null;
  let best = null, bs = 0;
  for (const p of products) { const pt = new Set(toks(p.title || p.name)); let ov = 0; for (const w of rt) if (pt.has(w)) ov++; const sc = ov / Math.max(rt.size, pt.size); if (sc > bs) { bs = sc; best = p; } }
  return bs >= 0.6 ? best : null;
}
// score every product's title / category / tags / description against the text (IDF weighted): what the product is, does and its benefits
export function scoreProducts(products, text, brand = '') {
  const rowT = toks(text); if (!rowT.length) return [];
  const bt = new Set(toks(brand));
  const docs = products.map((p) => ({ p, title: new Set(toks(p.title || p.name).filter((w) => !bt.has(w))), kind: new Set(toks([p.type, p.category, ...(p.tags || [])].filter(Boolean).join(' '))), desc: new Set(toks(p.description)) }));
  const df = new Map();
  for (const d of docs) for (const w of new Set([...d.title, ...d.kind, ...d.desc])) df.set(w, (df.get(w) || 0) + 1);
  const idf = (w) => Math.log(1 + docs.length / (df.get(w) || 1));
  return docs.map((d) => {
    let sc = 0; const why = [];
    for (const w of new Set(rowT)) {
      const wt = d.title.has(w) ? 3 : d.kind.has(w) ? 2 : d.desc.has(w) ? 1 : 0;
      if (wt) { sc += wt * idf(w); if (why.length < 4) why.push(w); }
    }
    return { p: d.p, score: sc, why };
  }).sort((a, b) => b.score - a.score);
}
// the one-line reason: what the product is / does, from its own description
export function productReason(pr, source, brand = '') {
  const ss = sentencesOf(repairSpacing(plainText(pr && pr.description))).filter((x) => !blurbQuality(x, productName(pr)));
  const best = ss.map((s) => ({ s, sc: sentenceScore(s) })).sort((a, b) => b.sc - a.sc)[0];
  const what = best ? cutSentences(best.s, 110) : (pr && (pr.type || pr.category)) || '';
  return `${source}${what ? ': ' + what : ''}`.replace(/\s+/g, ' ').trim();
}
// theme + angle (+ the calendar's own product pick) -> one product. Order: the product the angle / theme names, then the product the
// calendar chose (when it exists in the catalogue), then the best description match. `products` items: { id?, title|name, description, type, category, tags }
// t401u: used = Map(product id -> times already featured in this series). When several products fit the send about equally (Ridge:
// every wallet colourway matches "the slim wallet"), the least-featured one leads, so 15 campaigns do not all feature Rodeo Red.
const leastUsed = (cands, used) => (used ? [...cands].sort((a, b) => (used.get(a.id) || 0) - (used.get(b.id) || 0) || cands.indexOf(a) - cands.indexOf(b))[0] : cands[0]);
export function resolveCampaignProduct(row, products, { brand = '', used = null } = {}) {
  const list = (products || []).filter((p) => p && (p.title || p.name));
  if (!list.length) return null;
  const text = `${row.angle || ''} ${row.theme || ''}`;
  const named = productsNamed(list, row.angle || '', brand);
  const namedT = named.length ? named : productsNamed(list, row.theme || '', brand);
  if (namedT.length) {
    // "the Ridge Wallet" names the family, not a colourway: every colourway of that family is a candidate unless the send names one
    let cands = namedT;
    const lead = namedT[0];
    const low = ` ${String(text).toLowerCase()} `;
    const subIn = (p) => { const v = String(p.sub || '').toLowerCase().split(' · ').pop().trim(); return v.length >= 3 && low.includes(v); };
    if (used && lead.family) {
      const sibs = list.filter((p) => p.family === lead.family && !p.series && !p.no_clean_photo);
      const namedSub = sibs.find(subIn); // the send names the colourway ("... in Forged Carbon"): that one, however often it was featured
      if (namedSub) cands = [namedSub];
      else if (sibs.length > 1) cands = [...sibs, ...namedT.filter((x) => !sibs.includes(x))];
    }
    const pick = leastUsed(cands.slice(0, Math.max(1, cands.length)), used); return { product: pick, source: 'angle names it', why: productReason(pick, 'angle names it', brand), also: namedT.filter((x) => x !== pick).slice(0, 2) };
  }
  const asked = row.product ? findProduct(list, row.product, brand) : null;
  if (asked) return { product: asked, source: 'calendar pick', why: row.product_why ? String(row.product_why).slice(0, 160) : productReason(asked, 'calendar pick', brand), also: [] };
  const sc = scoreProducts(list, text, brand);
  let top = sc[0];
  if (top && top.score > 0 && used) {
    const close = sc.filter((x) => x.score > 0 && x.score >= top.score * 0.7);
    const p = leastUsed(close.map((x) => x.p), used);
    top = close.find((x) => x.p === p) || top;
    const second = sc.find((x) => x !== top);
    return { product: top.p, source: 'description match', why: productReason(top.p, `matches ${top.why.slice(0, 3).join(', ')}`, brand), also: second && second.score >= top.score * 0.85 ? [second.p] : [] };
  }
  if (top && top.score > 0) {
    const second = sc[1];
    // a clear description match: the top product's score is not tied with the next (ties go to the earlier, higher-ranked product)
    return { product: top.p, source: 'description match', why: productReason(top.p, `matches ${top.why.slice(0, 3).join(', ')}`, brand), also: second && second.score >= top.score * 0.85 ? [second.p] : [] };
  }
  return null;
}

// every product card object of a plan (items of products-alt / spotlight / steps ...)
export function planItems(plan) {
  const out = [];
  const walk = (o) => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) { o.forEach(walk); return; } if (o.product && o.name && 'image' in o) out.push(o); for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v); };
  walk(plan && plan.sections);
  return out;
}
// blurbs that are not descriptive sentences: [{ item, why }]
export function badBlurbs(plan) {
  const out = [];
  for (const it of planItems(plan)) { if (!it.blurb) continue; const why = blurbQuality(it.blurb, it.name); if (why) out.push({ item: it, why }); }
  return out;
}
