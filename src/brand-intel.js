// Deep brand read: turns the scraped theme into a brand-intelligence object the art director and copywriter
// read on every run: cleaned about-page story + facts, ICP and voice (DeepSeek), proof (reviews/press/ratings),
// product catalogue, and the image inventory with its tier (rich / thin / worst). Pure helpers + one model call.
import { auditImages, usableReviews, classifyImage, normImg } from './qa-loop.js';
import { brandPalette } from './brand-palette.js';

export const TIER_RULES = { richLifestyle: 3, thinPackshots: 2, minWidth: 400 };

// ---- about page: drop marquee / nav repetition, keep each sentence once ----
export function cleanAbout(text = '') {
  const raw = String(text || '').replace(/[◉•●▪︎|]+/g, '. ').replace(/\b(MILE|STEP|CHAPTER)\s*0?\d+\b/gi, ' ').replace(/\b(WATCH THE EPISODE|READ MORE|LEARN MORE|SHOP NOW)\s*>?/g, ' ').replace(/\s+/g, ' ');
  const parts = raw.split(/(?<=[.!?])\s+|\s{2,}/).map(s => s.trim()).filter(Boolean);
  const seen = new Set(), out = [];
  for (let s of parts) {
    s = s.replace(/^(MILE|STEP|CHAPTER)\s*\d+\s*/i, '').trim();
    const k = s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (k.length < 12 || seen.has(k)) continue;
    // all-caps fragments and nav-like crumbs are not story
    if (s === s.toUpperCase() && s.length < 40) continue;
    if (/subscribe & save|add to cart|free shipping on|sign up|log in|cookie/i.test(s)) continue;
    seen.add(k); out.push(s);
  }
  return out.join(' ').slice(0, 5000);
}

// numbers, money, retailers, awards: the facts a copywriter may cite (used for grounding checks too)
export function factsFrom(text = '') {
  const t = String(text || '');
  const facts = new Set();
  for (const m of t.matchAll(/[^.!?]*(\$\s?\d[\d,.]*\s?[KkMm]?|\b\d{2,}[\d,]*\b|\b(?:Shark Tank|Equinox|SoulCycle|Credo|Whole Foods|Target|Sephora|Ulta|award|certified|patent|founded|launched)\b)[^.!?]*[.!?]/gi)) {
    const s = m[0].trim(); if (s.length >= 20 && s.length <= 260) facts.add(s);
  }
  return [...facts].slice(0, 14);
}

// ---- image inventory + tier ----
// probes: optional { [normImg(url)]: { ground: 'plain-light'|'plain'|'scene', w, h } } measured in the browser
export function imageInventory(t, { probes = {}, withhold = false } = {}) {
  if (withhold) return { tier: 'worst', reason: 'images withheld (worst-case test)', lifestyle: [], packshots: [], founder: null, excluded: [], counts: { lifestyle: 0, packshot: 0, founder: 0, excluded: 0 } };
  const a = auditImages(t);
  const probe = (u) => probes[normImg(u)] || {};
  const tooSmall = (u) => { const p = probe(u); return p.w && p.w < TIER_RULES.minWidth; };
  const lifestyle = a.real.filter(u => !tooSmall(u) && probe(u).text !== true);
  const packshots = [];
  const seen = new Set();
  for (const p of (t.products || []).filter(p => p && !p.hidden)) {
    if (packshots.length >= 160) break; // big catalogues: keep the stored inventory bounded (D1 row size)
    for (const u of [p.image, ...(p.images || [])].filter(Boolean).slice(0, 6)) {
      const k = normImg(u); if (seen.has(k)) continue; seen.add(k);
      const c = classifyImage(t, u);
      if (c.kind !== 'packshot' || tooSmall(u)) continue;
      const pr = probe(u);
      packshots.push({ url: u, ref: (p.photo_refs || {})[normImg(u)] || null, product: p.title, product_ref: p.ref || null, handle: p.handle, price: p.price, ground: pr.ground || (p.cutout === true ? 'transparent' : 'unknown'), primary: u === p.image });
    }
  }
  const founderUrl = t.heroes?.founder || t.founder?.photo || null;
  const excluded = a.rows.filter(r => ['baked', 'banner', 'screenshot', 'giftcard'].includes(r.kind)).map(r => ({ url: r.url, kind: r.kind, reason: r.reason }));
  // blendable = plain light ground or transparent: these sit on paper with mix-blend-mode: multiply
  const blendable = packshots.filter(x => x.ground === 'plain-light' || x.ground === 'transparent' || x.ground === 'unknown');
  let tier = 'worst', reason;
  if (lifestyle.length >= TIER_RULES.richLifestyle) { tier = 'rich'; reason = `${lifestyle.length} real lifestyle photos`; }
  else if (packshots.length >= TIER_RULES.thinPackshots) { tier = 'thin'; reason = `${lifestyle.length} lifestyle, ${packshots.length} usable packshots`; }
  else reason = `${lifestyle.length} lifestyle, ${packshots.length} usable packshots`;
  return { tier, reason, lifestyle, packshots, blendable: blendable.map(x => x.url), founder: founderUrl, excluded, counts: { lifestyle: lifestyle.length, packshot: packshots.length, blendable: blendable.length, founder: founderUrl ? 1 : 0, excluded: excluded.length } };
}

// which hero recipes this brand can support (the planner may only choose from these)
export function supportedHeroes(inv, t) {
  const reviews = usableReviews(t).length;
  const h = ['typographic', 'faq-poster', 'receipt'];
  if (t.logo) h.push('wordmark');
  if (reviews) h.push('quote-poster');
  if (inv.packshots.length) h.push('detail-zoom');
  if (inv.packshots.length >= 1 && inv.tier !== 'worst') h.push('cream-packshot');
  if (inv.founder) h.push('founder-split');
  if (inv.lifestyle.length) h.push('lifestyle-scrim');
  return h;
}

// deterministic part of the brand read (no model): everything the planner needs that comes straight from data
export function baseIntel(p, { probes = {}, withhold = false } = {}) {
  const t = p.theme || {};
  const about = cleanAbout(t.about_text || t.founder?.story || '');
  const inv = imageInventory(t, { probes, withhold });
  const reviews = withhold ? usableReviews(t) : usableReviews(t);
  const products = (t.products || []).filter(x => x && !x.hidden).slice(0, 150).map((x, i) => ({ title: x.title, ref: x.ref || null, price: x.price, type: x.type, category: x.category || x.type || 'Other', bestseller: !!x.bestseller, url: x.url, description: i < 16 ? String(x.description || '').slice(0, 280) : '' }));
  return {
    brand: p.brand_name || t.name, url: t.url, tagline: t.tagline || null, description: t.description || null,
    about, facts: factsFrom(about), founder: { name: t.founder?.name || p.first_name || null, title: t.founder?.title || 'Founder', has_photo: !!inv.founder && !withhold },
    products, reviews: reviews.map((r, i) => ({ i, ref: r.ref || null, product_ref: r.product_ref || null, product: r.product || null, name: r.name || 'Verified buyer', rating: r.rating || 5, quote: r.quote, photo: r.photo || null, photo_ref: r.photo_ref || null })), review_stats: t.review_stats || null,
    press: (t.press || []).slice(0, 6), faqs: (t.faqs || []).slice(0, 8), policies: t.policies ? Object.keys(t.policies) : [],
    palette: brandPalette(t), logo: !!t.logo,
    images: { tier: inv.tier, reason: inv.reason, counts: inv.counts },
    heroes_supported: supportedHeroes(withhold ? { ...inv, founder: null } : inv, withhold ? { ...t, logo: t.logo } : t),
    _inv: inv,
  };
}

// model part: ICP, voice, the strongest story beats (DeepSeek, one call). Returns parsed JSON or null.
export function icpPrompt(intel, brief = '') {
  const sys = 'You are a senior DTC brand strategist. Read the brand material and return ONLY JSON. Every claim must be supported by the material; if something is unknown, say "unknown". Never invent facts. Be specific, never generic (t56): describe the buyer through real situations from the material (where and when they use the product, what they were using before, what annoys them about it), the exact jobs each product does for them, their objections in their own words, and the words and phrases they use in the reviews. Never write demographic filler such as "health-conscious millennials", "busy professionals", "people who value quality" or "modern consumers"; if the material does not say more, write "unknown".';
  const user = `BRAND: ${intel.brand} (${intel.url})\nTAGLINE: ${intel.tagline || ''}\nDESCRIPTION: ${intel.description || ''}\nBRIEF FROM YOURAGENCY: ${brief || '(none)'}\n\nABOUT PAGE (cleaned):\n${intel.about.slice(0, 3500)}\n\nPRODUCTS:\n${intel.products.slice(0, 12).map(x => `- ${x.title} ($${x.price}): ${x.description}`).join('\n')}\n\nREVIEWS (verbatim):\n${intel.reviews.slice(0, 8).map(r => `[${r.i}] ${r.name}: ${r.quote}`).join('\n')}\n\nFAQS:\n${intel.faqs.map(f => `Q: ${f.q} A: ${f.a}`).join('\n') || '(none)'}\n\nInside icp, also return: "customer_language" (5-10 short phrases real customers use, copied word for word from the reviews or FAQs above, never invented), "how_they_talk" (3-4 specific lines on tone, sentence length and vocabulary, drawn from the reviews), and "avoid" (phrases this brand must never use, specific to its niche). Never write these from general knowledge.\n\nReturn JSON: {"icp":{"who":"1 sentence","moments":["3-5 specific moments/situations where they need the product, in their words"],"pains":["3"],"desires":["3"]},"voice":{"adjectives":["3"],"do":["3 short rules"],"dont":["3 short rules"]},"story_beats":["3-6 concrete founder/brand facts quoted or tightly paraphrased from the ABOUT PAGE, strongest first"],"proof":["claims backed by material: certifications, retailers, press, ratings"],"differentiators":["3-5 product differentiators from the material"],"hero_product":"title from PRODUCTS","quiz":{"question":"one ICP moment question for the pop-up","answers":["3 short answers in the customer's words"]}}`;
  return [{ role: 'system', content: sys }, { role: 'user', content: user }];
}

// browser probe source: border-pixel luminance/variance tells a plain studio ground from a scene
export const PROBE_JS = `async (urls) => Promise.all(urls.map(u => new Promise(res => { const i = new Image(); i.crossOrigin = 'anonymous';
  i.onload = () => { try { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 64, 64);
    const d = x.getImageData(0, 0, 64, 64).data; const px = []; for (let k = 0; k < 64; k++) for (const [a, b] of [[k, 0], [k, 63], [0, k], [63, k]]) { const o = (b * 64 + a) * 4; px.push([d[o], d[o + 1], d[o + 2], d[o + 3]]); }
    const alpha = px.filter(p => p[3] < 200).length / px.length; const L = px.map(p => 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]); const m = L.reduce((s, v) => s + v, 0) / L.length; const sd = Math.sqrt(L.reduce((s, v) => s + (v - m) * (v - m), 0) / L.length);
    res({ u, w: i.naturalWidth, h: i.naturalHeight, ground: alpha > 0.5 ? 'transparent' : sd < 10 ? (m > 215 ? 'plain-light' : 'plain') : 'scene', mean: Math.round(m), sd: Math.round(sd) }); } catch (e) { res({ u, error: 'cors' }); } };
  i.onerror = () => res({ u, error: 'load' }); i.src = u; setTimeout(() => res({ u, error: 'timeout' }), 8000); })))`;
