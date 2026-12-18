import { heroPhotoOk } from './photo-rules.js';
import { cardPhotoOf, cardsLookAlike } from '../../assets/catalogue-adapter.js';
import { featuredFor, tiersFor } from './hero-match.js';
import { capProductCta } from './cta-label.js';
import { blurbFor } from './product-copy.js';
import { campaignJobText, isCampaignSlot } from './campaigns.js';
// Planner: ONE DeepSeek call per flow. It chooses the section variants for each email and fills copy + IDs from the
// catalogue. It never writes HTML. Code validates every ID, repairs what it can, and falls back to a deterministic plan.
import { chat } from '../../generate.js';
import { icpText } from '../../icp-text.js';
import { ICP_HEADING_RULE } from './headings.js';
import { catalogueForPrompt, productById, reviewById } from './catalogue.js';

export const JOBS = {
  'welcome-1': { name: 'W1 Welcome + offer', job: 'Offer first, then a hero that shows the brand, a short bridge into the products, 3-4 products from different product families, social proof (reviews), code reminder, footer. NO brand story and NO founder section.', heroes: ['H-A'], letters: [] },
  'welcome-2': { name: 'W2 Founder letter', job: 'A warm editorial letter from the founder: welcome the reader, introduce the founder and the real brand history from the scraped facts, invite them to shop. Then optional Founder Picks (2 products). Code reminder, footer.', letters: ['FN-CARD', 'FN-INLINE', 'FN-SIGNED'] },
  'welcome-3': { name: 'W3 Why choose us', job: 'Why choose us: a hero with a different photo, then a versus card (the brand vs ordinary alternatives: 3-4 rows of real differentiators from GROUNDED FACTS / TRUST FACTS, ticks on the brand side, crosses on the ordinary side; never invent competitor claims), then one lead product. NO SMS/FAQ thread. Code reminder, footer.', heroes: ['H-A'] },
  'welcome-4': { name: "W4 How it's made", job: "How it's made / what's inside (the owner t438u): a hero with a brand-specific title about what goes into the product (never \"How X Works\"), then 3 numbered points about real ingredients or how it is made, taken from INGREDIENTS / HOW IT'S MADE facts (fall back to GROUNDED FACTS about materials or ingredients), each paired with the product it describes, on an ink band. Never a daily-ritual / how-to-use routine here (that belongs in W5). Code reminder, footer.", heroes: ['H-A'] },
  'welcome-5': { name: 'W5 Product education', job: 'Product education on ONE hero product: a hero, then a large spotlight of that product with 3 points from its own description and HOW TO USE / DAILY RITUAL facts when present (what it does, how to use it day to day, why it works), then 1-2 real reviews. NO founder content, never "Welcome". Code reminder, footer.', heroes: ['H-A'] },
  'welcome-6': { name: 'W6 Social proof', job: 'Social proof: led by what customers say. A hero headed about what people say, then one featured review (large) and 2-3 more reviews each tied to a different product, then a bestsellers 2-up. Use reviews not used in earlier emails where possible. No FAQ. Code reminder, footer.', heroes: ['H-A'] },
  'welcome-7': { name: 'W7 FAQ / objections', job: 'FAQ / objections: a hero "Your questions, answered", then a text-message (SMS) thread of 3-4 question/answer turns from real SITE FAQS (or grounded facts when the site has no FAQs; answers must stay true to the fact), then 1-2 reviews and 1 product. This is the ONLY SMS-thread email. Code reminder, footer.', heroes: ['H-A'] },
  'spotlight': { name: 'Product spotlight', job: 'ONE product spotlight: a hero showing THAT product (real website photo), a risk-reversal bar of real site claims, a spotlight / how-to infographic with 3 numbered points from that product\'s own description, 1-2 real reviews that mention that product, offer reminder, footer. Never "Welcome".', heroes: ['H-A'] },
  'welcome-8': { name: 'W8 Last note from the founder', job: 'A short personal "swing in" from the founder: the welcome offer is still here, reply if you have questions. Never a receipt or catalogue. Optional Founder Picks. Code reminder, footer.', letters: ['FN-CARD', 'FN-INLINE', 'FN-SIGNED'] },
};

const SYSTEM = `You are the senior email designer and copywriter at YOUR_AGENCY_NAME, an email + SMS agency for DTC brands. You plan welcome emails that look hand-designed and on-brand, built from THIS brand's own colours, photos, products and voice (no other brand is a template): an image hero with the logo, a short headline and subheading over the image, one CTA and a facts bar, then product rows, real reviews and a closing; and founder letters like the Graza W2/W8 founder letters (paper head with logo, kicker, headline; full-width real founder portrait; letter with greeting and signature; founder picks).

You return JSON only. You do not write HTML. Code builds the email from approved sections, so you only choose variants and fill copy and IDs.

Copy rules:
- Write for the ICP in its own language. Confident, specific, human. No em dashes. No exclamation marks. No invented facts, prices, deadlines, reviews or founder names.
- Headlines are short and punchy, 2-3 lines, broken on meaning with "<br>". Never leave one short word alone on the last line.
- Reviews are chosen by REV id and used verbatim. Pick well-written, specific ones about different products.
- Products are chosen by PRD id, images by PRD-nn-PHk or LIFE-nn. Hero photo: a real lifestyle scene with no baked-in text, no collage. Product cards: clean packshots.
- Every section has one CTA label (2-4 plain words, never an arrow or symbol such as →, ›, », ->). BUTTON LABELS ARE SPECIFIC TO THE EMAIL (t468u): each label names what that button leads to (the product, the ritual, the founder note, the code) and differs from the other buttons in the same email. Never default every button to "Shop now"; use "Shop now" at most once in a whole plan.
- Point titles are 2-3 words, each a different concrete benefit; no two titles share a noun.
- ${ICP_HEADING_RULE}`;

const THEME_HERO = (kick) => `"hero": {"variant":"H-A","image":"LIFE-nn or PRD-nn-PHk (lifestyle scene, no baked text; a photo not used in the other emails)","kicker":"${kick}","headline":"2 lines with <br>","sub":"one sentence","cta":"2-4 word button label specific to THIS email and product (e.g. Build Your Bag, Meet The Founder), never plain Shop now"}`;
const THEME_SPECS = {
  'welcome-3': `"welcome-3": {
  ${THEME_HERO("How we're different")},
  "versus": {"kicker":"Why choose us","heading":"2 lines with <br>","us_label":"the brand name","them_label":"e.g. Ordinary + the category word / The rest (category word only)","rows":[{"us":"short brand advantage from a GROUNDED FACT or TRUST FACT (3-7 words)","them":"the ordinary alternative's shortcoming, generic and not a named competitor (3-7 words)"}, {...}, {...}],"cta":"2-4 word button label specific to THIS email and product (e.g. Build Your Bag, Meet The Founder), never plain Shop now"},
  "lead": {"product":"PRD-nn","eyebrow":"e.g. The original","blurb":"one short benefit","cta":"2-4 word button label specific to THIS email and product (e.g. Build Your Bag, Meet The Founder), never plain Shop now"},
  "highlight": {"statement":"one short punchy statement (5-12 words) built only from a GROUNDED FACT or TRUST FACT","key":"ONE word copied verbatim from the statement that carries the point (e.g. only, lifetime, never), or empty"},
  "reminder": {"heading":"e.g. Your 15% off<br>is waiting.","body":"one short line","cta":"Shop with 15% off"}
}`,
  'welcome-4': `"welcome-4": {
  ${THEME_HERO("a brand-specific what's-inside kicker, e.g. What's inside, Made with")},
  "steps": {"kicker":"short","heading":"2 lines with <br>, brand-specific, never 'How X Works'","steps":[{"title":"ingredient or process name 2-4 words","body":"one sentence of 8-18 words from INGREDIENTS / HOW IT'S MADE facts","product":"PRD-nn it is in"}, {...}, {...}],"cta":"2-4 word button label specific to THIS email and product (e.g. Build Your Bag, Meet The Founder), never plain Shop now"},
  "reminder": {"heading":"...","body":"one short line","cta":"..."}
}`,
  'welcome-5': `"welcome-5": {
  ${THEME_HERO('Get to know')},
  "spotlight": {"product":"PRD-nn the hero/bestseller product","kicker":"short","heading":"2 lines with <br>","points":[{"title":"feature 2-4 words","body":"one sentence from that product's own description"}, {...}, {...}],"cta":"2-4 word button label specific to THIS email and product (e.g. Build Your Bag, Meet The Founder), never plain Shop now"},
  "reviews": {"kicker":"...","heading":"2 lines with <br>","items":["REV-nn","REV-nn"],"cta":"Shop best sellers"},
  "reminder": {"heading":"...","body":"one short line","cta":"..."}
}`,
  'welcome-6': `"welcome-6": {
  ${THEME_HERO('What people say')},
  "reviews": {"kicker":"e.g. 4.8 average · 100,000 reviews (only if REVIEW STATS given)","heading":"2 lines with <br> about what customers say","featured":"REV-nn (the best specific quote)","items":["REV-nn","REV-nn","REV-nn"],"cta":"Shop best sellers"},
  "bestsellers": [{"product":"PRD-nn","eyebrow":"...","blurb":"...","cta":"2-4 word button label specific to THIS email and product (e.g. Build Your Bag, Meet The Founder), never plain Shop now"}, {...second}],
  "reminder": {"heading":"...","body":"one short line","cta":"..."}
}`,
  'welcome-7': `"welcome-7": {
  ${THEME_HERO('Your questions, answered')},
  "sms": {"kicker":"FAQ","heading":"2 lines with <br>","turns":[{"q":"customer question (from a SITE FAQ when listed; with no site FAQs, a question / objection this brand's ideal customer would most likely ask: value, taste / fit / how to use, shipping, ingredients / materials, returns; never about a discount, code or offer)","a":"answer true to that FAQ / the POLICIES / a GROUNDED FACT, else general (no invented numbers or guarantees), 1-2 sentences"}, {...}, {...}],"cta":"2-4 word button label specific to THIS email and product (e.g. Build Your Bag, Meet The Founder), never plain Shop now"},
  "reviews": {"items":["REV-nn"],"cta":"..."},
  "feature": {"product":"PRD-nn","eyebrow":"...","blurb":"...","cta":"2-4 word button label specific to THIS email and product (e.g. Build Your Bag, Meet The Founder), never plain Shop now"},
  "reminder": {"heading":"...","body":"one short line","cta":"..."}
}`,
};

function slotSpec(slot) {
  const j = JOBS[slot];
  if (slot === 'welcome-1') return `"welcome-1": {
  "hero": {"variant":"H-A","image":"LIFE-nn or PRD-nn-PHk (lifestyle scene with ONE clear hero product, ideally held or worn by a real person; no baked text; no clutter of many items; prefer the earliest best-ranked lifestyle photo)","kicker":"e.g. Welcome to {brand}","headline":"2 lines with <br>, e.g. Made for slow mornings.<br>Save 15%.","sub":"one sentence, max 22 words, mentions the offer","cta":"2-4 words"},
  "ticker": ["3 short real trust facts from TRUST FACTS, or []"],
  "bridge": {"kicker":"Start here","heading":"2 lines with <br>","body":"one sentence"},
  "products_alt": [{"product":"PRD-nn","image":"PRD-nn-PHk packshot","eyebrow":"e.g. The bestseller (category word from THIS brand)","blurb":"one short benefit from its description","cta":"2-4 word button label specific to THIS email and product (e.g. Build Your Bag, Meet The Founder), never plain Shop now"}, {...second}],
  "products_2up": [{...third}, {...fourth}],
  "reviews": {"kicker":"e.g. 4.8 average · 100,000 reviews (only if REVIEW STATS given)","heading":"2 lines with <br>","items":["REV-nn","REV-nn","REV-nn"],"cta":"Shop best sellers"},
  "reminder": {"heading":"e.g. Your 15% off<br>is waiting.","body":"one short line","cta":"Shop with 15% off"}
}`;
  if (slot in THEME_SPECS) return THEME_SPECS[slot];
  return `"${slot}": {
  "hero": {"variant":"H-P","kicker":"${slot === 'welcome-2' ? 'A Note From Our Founder' : 'Last Call From The Founder'}","headline":"2 lines with <br>","sub":"one sentence","cta":"2-4 word button label specific to THIS email and product (e.g. Build Your Bag, Meet The Founder), never plain Shop now"},
  "letter": {"variant":"FN-CARD (rounded note card, circular founder photo overlapping the card top, values icons) or FN-INLINE (headline, story with the founder photo inline beside it, script signature) or FN-SIGNED (branded letterhead band, paper letter with small round founder photo by the greeting, script signature); pick a different one for each founder email","greeting":"Hi there,","paragraphs":["2-4 short paragraphs; ${slot === 'welcome-2' ? 'welcome + real brand history from FOUNDER / ABOUT STORY, rewritten in the founder first-person voice (see FOUNDER VOICE), never pasted, no invented facts' : 'short personal swing-in, the offer is still here, invite a reply'}"],"sign_name":"founder name only if known, else the brand team","sign_role":"e.g. Founder, {brand}","cta":"2-4 word button label specific to THIS email and product (e.g. Build Your Bag, Meet The Founder), never plain Shop now"},
  "picks": {"kicker":"Founder Picks","heading":"${slot === 'welcome-2' ? 'A Place To Start' : 'A Last Look At The Favorites'}","items":[{"product":"PRD-nn","image":"PRD-nn-PHk","eyebrow":"","blurb":"","cta":"2-4 word button label specific to THIS email and product (e.g. Build Your Bag, Meet The Founder), never plain Shop now"}, {...}]},
  "reminder": {"heading":"","body":"","cta":""}
}`;
}

export function plannerMessages(p, offer, cat, slots, campaigns = [], instructions = null) {
  const others = instructions && Array.isArray(instructions.__others) ? instructions.__others : [];
  const instrList = instructions ? Object.fromEntries(Object.entries(instructions).filter(([k]) => k !== '__others')) : null;
  const intel = p.brand_intel || {};
  const founder = cat.founder;
  const user = [
    `BRAND: ${cat.brand} (${cat.url})`,
    `OFFER: ${offer?.type || 'percent'} ${offer?.value ?? ''} code ${offer?.code || ''}`,
    p.theme?.tagline ? `TAGLINE: ${p.theme.tagline}` : '',
    icpText(intel) ? 'ICP:\n' + icpText(intel) : '',
    intel.voice ? 'VOICE: ' + JSON.stringify(intel.voice).slice(0, 500) : '',
    founder && founder.story ? 'FOUNDER / ABOUT STORY (scraped, rewrite warmly, never paste): ' + founder.story.slice(0, 900) : 'FOUNDER / ABOUT STORY: none scraped; keep the letter general and true to the brand.',
    founder && founder.name
      ? `FOUNDER VOICE (the owner t341u): W2, W8 and founder campaign letters are written in the FOUNDER'S first-person voice ("I started ${cat.brand} because..."), turning the scraped About/origin story into a personal note. The founder is ${founder.name}; the signature is added by code, so do not write a signature line. Stay true to the scraped facts: never invent milestones, dates, numbers or claims.`
      : 'FOUNDER VOICE: no founder name was entered for this gift, so write W2, W8 and founder campaign letters in the brand voice "we". Stay true to the scraped facts: never invent milestones, dates, numbers or claims.',
    '',
    catalogueForPrompt(cat),
    '',
    others.length ? `OTHER EMAILS OF THIS SERIES ARE PLANNED IN PARALLEL BY A TEAMMATE (${others.join(', ')}): plan only the emails below, give each a distinct job, hero photo, products and reviews so the series does not repeat itself.` : '',
    instrList && Object.keys(instrList).length ? 'OWNER REGENERATION INSTRUCTIONS (apply to that email only; keep every design rule and use only real brand facts/images):\n' + Object.entries(instrList).map(([k, v]) => `${k}: ${String(v).slice(0, 400)}`).join('\n') : '',
    'Plan these emails:',
    ...slots.map((s) => isCampaignSlot(s) ? `${s}: ${campaignJobText(campaigns.find((c) => c.slot === s) || { slot: s, base: 'welcome-5' })}` : `${JOBS[s]?.name || s}: ${JOBS[s]?.job || ''}`),
    '',
    'Return JSON: {' + slots.map((s) => { const c = isCampaignSlot(s) && campaigns.find((x) => x.slot === s); return c ? slotSpec(c.base).replace(`"${c.base}"`, `"${s}"`) : slotSpec(s); }).join(', ') + '}',
  ].filter((x) => x !== '').join('\n');
  return [{ role: 'system', content: SYSTEM }, { role: 'user', content: user }];
}

// Planner latency is output-token bound (one 8-email call = ~125s, a 15-email fallback ~8 min), so a big batch is split into
// groups planned in PARALLEL and merged by slot key (t362u). The two founder letters stay together so the "pick a different
// founder layout" rule still holds; hero photo / review variety is enforced afterwards by code (diversifyHeroes, buildPlans).
export const PLAN_CHUNK = 2;
export function chunkPlanSlots(slots, size = PLAN_CHUNK) {
  const list = [...slots];
  if (list.length <= size + 1) return [list];
  const founder = list.filter((s) => s === 'welcome-2' || s === 'welcome-8');
  const rest = list.filter((s) => !founder.includes(s));
  const ordered = [...founder, ...rest];
  const out = [];
  for (let i = 0; i < ordered.length; i += size) out.push(ordered.slice(i, i + size));
  // never leave a lone slot in the last group: it would cost a whole extra call for one email
  if (out.length > 1 && out[out.length - 1].length === 1) { const lone = out.pop()[0]; out[out.length - 1].push(lone); }
  return out;
}

export async function planFlow(env, p, offer, cat, slots, { chatImpl = chat, campaigns = [], instructions = null, chunk = PLAN_CHUNK } = {}) {
  const groups = chunkPlanSlots(slots, chunk);
  const one = async (group) => {
    const usage = { prompt: 0, completion: 0, cost: 0 };
    let raw = null, error = null;
    const others = slots.filter((s) => !group.includes(s));
    const ins = groups.length > 1 && others.length ? { ...(instructions || {}), __others: others } : instructions;
    for (let attempt = 0; attempt < 2 && !(raw && typeof raw === 'object'); attempt++) {
      try { raw = await chatImpl(env, plannerMessages(p, offer, cat, group, campaigns, ins), usage); error = null; } catch (e) { error = String(e && e.message || e); }
    }
    return { raw: raw && typeof raw === 'object' ? raw : null, usage, error };
  };
  const t0 = Date.now();
  const parts = await Promise.all(groups.map(one));
  // t57 v259 (audit #10): a group whose DeepSeek call failed both attempts is retried ONCE more on its own before its emails fall back
  // to the deterministic copy (those emails are then flagged "fallback copy" by buildPlans, never shipped quietly)
  for (let i = 0; i < parts.length; i++) {
    if (parts[i].raw) continue;
    const again = await one(groups[i]);
    again.usage.prompt += parts[i].usage.prompt || 0; again.usage.completion += parts[i].usage.completion || 0; again.usage.cost += parts[i].usage.cost || 0;
    again.retried = true; parts[i] = again;
  }
  const usage = { prompt: 0, completion: 0, cost: 0 };
  let raw = null; const errors = [];
  for (const r of parts) {
    usage.prompt += r.usage.prompt || 0; usage.completion += r.usage.completion || 0; usage.cost += r.usage.cost || 0;
    if (r.usage.log) usage.log = [...(usage.log || []), ...r.usage.log];
    if (r.raw) raw = { ...(raw || {}), ...r.raw }; if (r.error) errors.push(r.error);
  }
  return { raw, usage, error: raw ? (errors[0] || null) : (errors[0] || 'no plan'), chunks: groups.map((g) => g.length), ms: Date.now() - t0 };
}

// ---------- validation + deterministic fallback ----------
const str = (v, n = 200) => String(v ?? '').replace(/[—–]/g, ',').replace(/!/g, '.').replace(/\s+/g, ' ').trim().slice(0, n);
const lines = (v, n = 80) => String(v ?? '').replace(/[—–]/g, ',').replace(/!/g, '.').split(/<br\s*\/?>/i).map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean).join('<br>').slice(0, n);
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const safeLines = (v, n) => lines(v, n).split('<br>').map(escHtml).join('<br>');

function pickProduct(cat, id, used) {
  let pr = productById(cat, id);
  // t57 v245: a spare slot is never filled with a bundle / gift box (unless nothing else is left; enforcePlanPhotos then drops the card)
  // t57 v259 (audit #5): a fallback never pulls a bundle / gift box back in (a requested bundle id is still honoured above)
  // rebuild: a requested product with no card photo of its own, or a spare slot, takes the next product by the label API's photo order:
  // a front shot first, then a pack shot, then a detail; products with no usable photo last (the catalogue already leads with the owner brand)
  const cardRank = (x) => { const c = cardPhotoOf(x, cat); return !c ? 9 : c.tier != null ? c.tier : c.kind === 'packshot' ? 1 : c.kind === 'lifestyle' ? 3 : 2; };
  if (pr && !used.has(pr.id) && cardRank(pr) >= 3 && cat.products.some((x) => !used.has(x.id) && !x.bundle && x.id !== pr.id && cardRank(x) < 3)) pr = null;
  if (!pr || used.has(pr.id)) pr = cat.products.filter((x) => !used.has(x.id) && !x.bundle).map((x, i) => [x, i]).sort((a, b) => cardRank(a[0]) - cardRank(b[0]) || a[1] - b[1]).map((x) => x[0])[0] || null;
  if (pr) used.add(pr.id);
  return pr;
}
// rebuild: product card images come from the label API's ordered photo list (cardPhotoOf: front, then pack shot, then detail);
// no file-name scoring.
// "The wallet" style eyebrow; drops the brand name ("The ridge power bank" -> "The power bank")
// scraped founder/about text often repeats the same block under repeated headings; keep each sentence once
// Product blurbs (t343u): never cut mid-word. Prefer whole sentences within ~120 chars; else cut at a word boundary.
// t386u: a scraped description cut off by a length limit ("...with natural brightening ingredients niacinamide & a") never ends on a
// dangling joiner: drop the trailing a / the / and / & / with... and end the sentence there
const DANGLING_END = /(?:[\s,;:&\u2013\u2014-]+(?:a|an|the|and|or|of|with|for|to|in|on|at|by|from|that|which|is|are|as|&))+[\s,;:.]*$/i;
export function dropDangling(text) {
  const t = String(text || '').trim();
  if (!t || /[.!?]["')\]]?$/.test(t)) return t;
  const c = t.replace(DANGLING_END, '').replace(/[\s,;:]+$/, '');
  return c.length >= 20 ? c + '.' : t;
}
export function shortBlurb(text, max = 120) {
  const t = dropDangling(String(text || '').replace(/\s+/g, ' ').trim());
  if (t.length <= max) return t;
  const ws = wholeSentences(t, max);
  if (ws && ws.length >= 30) return ws;
  const cut = t.slice(0, max);
  const out = dropDangling(cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:\s]+$/, ''));
  // never show a blurb cut mid-sentence (Honey Glow campaigns 8, 12: "...is your all-"): no blurb beats a broken one
  return /[.!?]["')\]]?$/.test(out) ? out : '';
}
export function wholeSentences(text, max) {
  const parts = String(text || '').split(/(?<=[.!?])\s+/);
  let out = '';
  for (const x of parts) { if ((out + ' ' + x).trim().length > max) break; out = (out + ' ' + x).trim(); }
  // scraped text can end mid-sentence ("...were designed to"): drop a trailing fragment with no sentence end
  if (out && !/[.!?]["')\]]?$/.test(out)) { const m = out.match(/^([\s\S]*[.!?])[\s\S]*$/); out = m ? m[1] : out; }
  return out;
}
export function dedupeStory(story) {
  const text = String(story || '').replace(/\b(OUR APPROACH|OUR STORY|ABOUT US)\b\s*/g, '').replace(/\s*[—–]\s*/g, ', ');
  const parts = text.split(/(?<=[.!?])\s+/);
  const seen = []; const out = [];
  const norm = (x) => x.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const sim = (a, b) => { const A = new Set(a.split(' ')), B = new Set(b.split(' ')); let n = 0; for (const w of A) if (B.has(w)) n++; return n / Math.max(1, Math.min(A.size, B.size)); };
  for (const x of parts) {
    const k = norm(x); if (!k) continue;
    if (seen.some((y) => sim(k, y) >= 0.7)) continue;
    seen.push(k); out.push(x.trim());
  }
  return out.join(' ');
}
function eyebrowFor(pr, brand = '') {
  let f = pr.family || '';
  const b = String(brand || '').toLowerCase();
  if (b && f.startsWith(b + ' ')) f = f.slice(b.length + 1);
  return `The ${f}`.slice(0, 28);
}
export function itemFor(cat, pr, spec0 = {}) {
  // t371u: copy the planner wrote for a DIFFERENT product (the wanted one was already used / dropped by the catalogue guard) must not
  // sit on the substitute (Curie W7: a "Pit Kit" blurb under the Strider Logo Hat).
  const wantedId = spec0 && spec0.product ? String(spec0.product).toUpperCase() : '';
  const spec = wantedId && wantedId !== String(pr.id).toUpperCase() ? {} : spec0;
  const want = String(spec.image || '').toUpperCase();
  const ok = pr.photos.find((x) => x.id === want);
  // Product cards show clean packshots (hand-built Ridge W1 product rows). A lifestyle shot chosen by the planner is
  // only kept when the product has no packshot at all.
  // Product cards always use the label API's card photo (front, then pack shot, then detail); a planner-picked id is only a fallback
  const ph = cardPhotoOf(pr, cat) || ok;
  return { product: pr.id, image: ph ? ph.url : '', image_id: ph ? ph.id : '', alts: (pr.photos || []).filter((x) => ph && x.url !== ph.url && x.kind !== 'lifestyle' && x.kind !== 'text-image' && x.kind !== 'junk' && !cardsLookAlike(cat, x.url, ph.url)).slice(0, 4).map((x) => x.url), name: pr.name, sub: pr.sub, price: pr.price, compare_at: pr.compare_at, href: pr.url, eyebrow: str(spec.eyebrow, 24) || eyebrowFor(pr, cat.brand), blurb: shortBlurb(blurbFor(pr, str(spec.blurb, 400), { brand: cat.brand }).text), cta: productCta(cat, pr, str(spec.cta, 22), 'Shop now') };
}
// Hero photos (H-A): a single lifestyle/product scene (the owner t322u: no cut-out on a flat band), never a studio packshot
// (preview v109 W5 hero was a packshot on white), never baked text, and a different photo AND a different product family
// from the other emails' heroes where the pool allows (t319u: W3/W4 repeated the red wallet hero).
const sceneKey = (u) => decodeURIComponent(String(u || '').split('?')[0].split('/').pop() || '').toLowerCase().replace(/_[0-9a-f]{8}-[0-9a-f-]{27}(?=\.)/, '');
function heroFamily(cat, url) {
  const f = sceneKey(url).replace(/[^a-z0-9]+/g, ' ');
  const fc = f.replace(/ /g, '');
  let best = '', bestScore = 0;
  for (const pr of cat.products) {
    const words = String(pr.family || pr.name || '').toLowerCase().split(/\s+/).filter((w) => w.length >= 4 && w !== String(cat.brand || '').toLowerCase());
    // whole-word match ("wallet" must not count as "wall" of "wall charger", preview v110: red wallet hero read as wall charger)
    const toks = f.split(' ');
    const sc = words.filter((w) => { const b = w.replace(/s$/, ''); return toks.some((t) => t.replace(/s$/, '') === b) || (b.length >= 6 && fc.includes(b)); }).length;
    if (sc > bestScore) { bestScore = sc; best = pr.family || pr.name; }
  }
  return best;
}
// Product fallback when no lifestyle photo qualifies: the first clean packshot of the first product that has one.
// Never the first product's first photo blindly (it can be a banner or a text image).
function packshotFallback(cat) {
  for (const p of cat.products || []) { const ph = (p.photos || []).find((x) => x.kind === 'packshot' || x.kind === 'cutout'); if (ph) return ph.url; }
  return '';
}
// Same hero-eligibility rule as pickHeroPhoto (hero-pick.js): only photos classified as lifestyle can be a lifestyle hero.
// Any other kind (unknown, banner, logo, packshot) is not a lifestyle photo, so it cannot become one by being picked as a fallback.
export function heroImageFor(cat, id, used, usedFam = null) {
  const want = String(id || '').toUpperCase();
  const pool = cat.lifestyle.filter((x) => x.kind === 'lifestyle');
  const life = pool.find((x) => x.id === want);
  const taken = (x) => used.has(x.id) || used.has(sceneKey(x.url));
  const famTaken = (x) => usedFam && usedFam.has(heroFamily(cat, x.url)) && heroFamily(cat, x.url);
  let pick = null;
  if (life && !taken(life) && !famTaken(life)) pick = life;
  if (!pick) pick = pool.find((x) => !taken(x) && !famTaken(x));
  if (!pick) pick = pool.find((x) => !taken(x));
  if (pick) { used.add(pick.id); used.add(sceneKey(pick.url)); if (usedFam) usedFam.add(heroFamily(cat, pick.url)); return { id: pick.id, url: pick.url }; }
  return null;
}
function reviewsFor(cat, ids, n = 3) {
  const out = []; const seen = new Set();
  for (const id of Array.isArray(ids) ? ids : []) { const r = reviewById(cat, id); if (r && !seen.has(r.id)) { out.push(r); seen.add(r.id); } }
  // Review cards in the hand-built Ridge/Graza W1 are short and scannable (2-3 lines). Planner picks over ~170 chars are
  // swapped for a shorter tidy review; fills also prefer short quotes (the old tie-break preferred the LONGEST quote).
  const lenOk = (r) => r.quote.length >= 50 && r.quote.length <= 170;
  for (let i = 0; i < out.length; i++) {
    if (out[i].quote.length <= 170) continue;
    const alt = [...cat.reviews].filter((r) => !seen.has(r.id) && lenOk(r)).sort((a, b) => (b.tidy - a.tidy) || (b.rating - a.rating) || (a.quote.length - b.quote.length))[0];
    if (alt) { seen.delete(out[i].id); out[i] = alt; seen.add(alt.id); }
  }
  const pool = [...cat.reviews].sort((a, b) => (b.tidy - a.tidy) || (b.rating - a.rating) || (a.quote.length - b.quote.length));
  for (const r of pool) { if (out.length >= n) break; if (!seen.has(r.id) && lenOk(r)) { out.push(r); seen.add(r.id); } }
  for (const r of cat.reviews) { if (out.length >= n) break; if (!seen.has(r.id) && r.quote.length >= 50 && r.quote.length <= 230) { out.push(r); seen.add(r.id); } }
  return out.slice(0, n);
}

// The product rows open with the product featured in the hero photo (hand-built Ridge W1: red wallet hero, wallet row first).
// The hero photo's filename (e.g. Rodeo-Red-Wallet-Lifestyle2.jpg) is matched against each product family name.
export function leadWithHeroProduct(plan, cat) {
  const hero = (plan.sections || []).find((x) => x.type === 'hero');
  const alt = (plan.sections || []).find((x) => x.type === 'products-alt');
  if (!hero || !alt || !Array.isArray(alt.items) || alt.items.length < 2) return null;
  const fn = decodeURIComponent(String(hero.image || '').split('?')[0].split('/').pop() || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ');
  if (!fn) return null;
  const brand = String(cat.brand || '').toLowerCase();
  let best = -1, bestScore = 0;
  alt.items.forEach((it, i) => {
    const pr = cat.products.find((x) => x.id === it.product); if (!pr) return;
    const words = String(pr.family || pr.name || '').split(/\s+/).filter((w) => w.length >= 4 && w !== brand);
    // Product words can carry punctuation (e.g. "(Classic & Scents)"): escape them before building the pattern, and
    // treat a pattern that still fails as no match, so one odd product name cannot fail the whole pop-up step.
    const score = words.filter((w) => {
      const esc = w.replace(/s$/, '').split(/([.*+?^${}()|[\]\\])/).map((p) => (/^[.*+?^${}()|[\]\\]$/.test(p) ? '\\' + p : p)).join('');
      try { return new RegExp('\\b' + esc + 's?\\b').test(fn); } catch (e) { return false; }
    }).length;
    if (score > bestScore) { bestScore = score; best = i; }
  });
  if (best <= 0) return null;
  const [it] = alt.items.splice(best, 1); alt.items.unshift(it);
  return it.product;
}
const statsKicker = (cat) => cat.review_stats ? `${cat.review_stats.rating.toFixed(2).replace(/0$/, '')} average · ${Math.round(cat.review_stats.count).toLocaleString('en-US')} reviews` : '';



const familyWord = (pr, brand = '') => { let x = String(pr.family || pr.name || 'product'); for (const b of [brand, pr.brand]) if (b) x = x.replace(new RegExp('^' + String(b).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s+', 'i'), ''); return x.toLowerCase(); };
// First clause that ends on a whole phrase within ~48 chars (never cut mid-phrase at the limit if a comma/period comes first).
const shortClause = (t) => { const parts = String(t || '').split(/[,.;:]\s+/); let out = ''; for (const x of parts) { const n = (out ? out + ', ' : '') + x.trim(); if (n.length > 48) break; out = n; } return out || String(t || '').split(' ').slice(0, 6).join(' '); };

// Product-family words a piece of copy names ("power bank", "phone case", "wallet"). Used to keep a section's product,
// its points and its CTA about the same product (preview v108 W5: phone-case spotlight with power-bank points; W7:
// wall charger with "Shop wallets").
export function familyWords(cat, pr) {
  const b = String(cat.brand || '').toLowerCase();
  let f = String(pr.family || pr.name || '').toLowerCase();
  if (b && f.startsWith(b + ' ')) f = f.slice(b.length + 1);
  return f.trim();
}
export function familiesIn(cat, text) {
  const t = ' ' + String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ';
  const out = new Set();
  for (const pr of cat.products) {
    const f = familyWords(cat, pr); if (!f) continue;
    const plural = f.endsWith('s') ? f : f + 's';
    if (t.includes(' ' + f + ' ') || t.includes(' ' + plural + ' ')) out.add(f);
  }
  return out;
}
// CTA for a product: the planner's label unless it names a different product family.
function productCta(cat, pr, cta, fallback = 'Shop now') {
  const c = str(cta, 24);
  if (!c) return fallback;
  const named = familiesIn(cat, c);
  if (named.size && !named.has(familyWords(cat, pr))) return capProductCta(`Shop ${familyWords(cat, pr)}s`.replace(/ss$/, 's'));
  // t391u: "Shop the mist" on a dry-shampoo card, "Shop the body" on an underarm bar — the noun is not this product
  const m = c.match(/^shop(?:\s+the)?\s+(.+)$/i);
  if (m) {
    const noun = m[1].toLowerCase().replace(/s$/, '').trim();
    const hay = `${pr.name || ''} ${pr.family || ''} ${pr.type || ''} ${pr.sub || ''}`.toLowerCase();
    if (noun && noun.length >= 3 && !hay.includes(noun) && !noun.split(/\s+/).every((w) => hay.includes(w))) return fallback;
  }
  return capProductCta(c);
}

// After the W1 hero picker runs, re-check the other emails' heroes: no email reuses a hero photo, and neighbouring
// emails should not show the same product family in the hero when the lifestyle pool allows otherwise.
// Hero edges (the owner t319u/t321u: colour-into-photo blends look unnatural). Hero copy always sits in the band above the
// photo. W1 keeps the long eased fade. The other emails get a brand-derived shaped edge (motif kit) cut from the band
// colour into the photo, so every hero has a designed edge instead of a blend, and heroes differ across the flow.
export function assignHeroEdges(plans, motif) {
  const SOLID = ['zigzag', 'scallop', 'wave', 'diagonal', 'slant', 'arch'];
  // slant and diagonal are the same visual family (preview v110: vision picked diagonal + slant, so all heroes got the
  // same angled cut). Collapse them, and make the second edge come from a different shape family.
  const FAM = { diagonal: 'angle', slant: 'angle', zigzag: 'peaks', scallop: 'curve', wave: 'curve', arch: 'curve' };
  const norm = (x) => (x === 'slant' ? 'diagonal' : x);
  const pick = (x, d) => (SOLID.includes(x) ? norm(x) : d);
  const m1 = pick(motif && motif.motif, 'diagonal'); let m2 = pick(motif && motif.secondary, 'wave');
  if (FAM[m2] === FAM[m1]) m2 = FAM[m1] === 'curve' ? 'diagonal' : 'wave';
  const order = ['welcome-3', 'welcome-4', 'welcome-5', 'welcome-6', 'welcome-7'];
  const out = {};
  let i = 0;
  for (const slot of order) {
    const hero = plans[slot] && (plans[slot].sections || []).find((x) => x.type === 'hero');
    if (!hero || hero.variant !== 'H-A') continue;
    // t330u: heroes never get a shaped cut/wave into the photo; the band blends seamlessly into the photo's top edge.
    hero.edge = null;
    out[slot] = 'seamless'; i++;
  }
  return out;
}
// ---------- W3-W7 theme builders (skill SKILL.md 9.2): each email gets its own section plan ----------
// Cross-email variety: flowPrd / flowRev remember products and reviews already used earlier in the flow, so neighbours
// don't lead with the same item. They are preferences: when the catalogue is small, repeats are allowed.
function pickFresh(cat, id, used, flowUsed) {
  const want = productById(cat, id);
  if (want && !used.has(want.id) && !flowUsed.has(want.id)) { used.add(want.id); flowUsed.add(want.id); return want; }
  const notMerch = (x) => !/^merch/i.test(String(x.category || '')) && !/\b(hat|cap|tee|t-?shirt|hoodie|sweatshirt|tote|keychain|sticker|mug|beanie|socks?)\b/i.test(String(x.name || ''));
  // t57 v245: spare slots skip bundles / gift boxes first
  // t57 v259 (audit #5): no fallback ever pulls a bundle / gift box in
  const fresh = cat.products.find((x) => notMerch(x) && !x.bundle && !used.has(x.id) && !flowUsed.has(x.id)) || cat.products.find((x) => !x.bundle && !used.has(x.id) && !flowUsed.has(x.id));
  const pr = fresh || pickProduct(cat, id, used);
  if (pr) { used.add(pr.id); flowUsed.add(pr.id); }
  return pr;
}
function reviewsFresh(cat, ids, n, flowRev) {
  const pref = (Array.isArray(ids) ? ids : []).filter((id) => !flowRev.has(String(id).toUpperCase()));
  const got = reviewsFor(cat, pref, n).filter((r) => !flowRev.has(r.id));
  for (const r of reviewsFor(cat, ids, n + flowRev.size)) { if (got.length >= n) break; if (!got.includes(r)) got.push(r); }
  got.slice(0, n).forEach((r) => flowRev.add(r.id));
  return got.slice(0, n);
}
// A review paired with the product it mentions (W6 "more reviews each paired with a different product").
function reviewProduct(cat, r) {
  const rp = String(r.product || '').toLowerCase();
  if (!rp) return null;
  return cat.products.find((p) => { const n = String(p.family || p.name || '').toLowerCase(); return n && (rp.includes(n) || n.includes(rp)); }) || null;
}
function themeHero(cat, h, usedImg, def, usedFam = null) {
  const hero = heroImageFor(cat, h.image, usedImg, usedFam);
  return { type: 'hero', variant: 'H-A', image: hero ? hero.url : (packshotFallback(cat)), image_id: hero ? hero.id : '', kicker: str(h.kicker, 40) || def.kicker, headline_html: safeLines(h.headline, 80) || def.headline, sub: str(h.sub, 140), cta: str(h.cta, 22) || 'Shop now' };
}
const reminderFor = (r, pctText) => ({ heading_html: safeLines(r.reminder?.heading, 80) || `Your ${pctText} off<br>is waiting.`, body: str(r.reminder?.body, 120) || 'Use it on your first order, on anything you just saw.', cta: str(r.reminder?.cta, 24) || `Shop with ${pctText} off` });

function buildW3({ r, cat, pctText, usedImg, usedHeroFam, flowPrd, brand }) {
  const used = new Set(); const v = r.versus || {};
  const rows = (Array.isArray(v.rows) ? v.rows : []).map((x) => ({ us: str(x?.us, 60), them: str(x?.them, 60) })).filter((x) => x.us && x.them).slice(0, 4);
  // Fallback (planner missing): real trust facts / product-description sentences on the brand side; the other side stays a
  // neutral category statement, never a claim about a named competitor.
  if (rows.length < 2) for (const f of cat.trust || []) { if (rows.length >= 3) break; if (!rows.some((x) => x.us === f)) rows.push({ us: f, them: 'Not always included' }); }
  if (rows.length < 2) for (const f of cat.facts || []) { if (rows.length >= 3) break; const t = shortClause(f.text.replace(/^[^:]+:\s*/, '')); if (t && !rows.some((x) => x.us === t)) rows.push({ us: t, them: 'Not always included' }); }
  const lead = pickFresh(cat, r.lead?.product, used, flowPrd);
  const sections = [
    themeHero(cat, r.hero || {}, usedImg, { kicker: "How we're different", headline: `Why people<br>choose ${escHtml(brand)}.` }, usedHeroFam),
    { type: 'versus', kicker: str(v.kicker, 30) || 'Why choose us', heading_html: safeLines(v.heading, 80) || 'The difference<br>is in the details.', us_label: str(v.us_label, 24) || brand, them_label: str(v.them_label, 24) || 'The rest', rows, cta: str(v.cta, 22) || 'Shop now' },
  ];
  if (lead) {
    const leadItem = itemFor(cat, lead, { ...(r.lead || {}), cta: r.lead?.cta || 'Shop now' });
    // Divider into the lead product (the owner t330u): a taller block that carries the next section's header, then the product.
    sections.push({ type: 'transition', kind: 'auto', from: '__sand__', to: '__paper__', header: { kicker: str(r.lead?.kicker, 30) || 'Up close', heading_html: safeLines(r.lead?.heading, 70) || `Meet the<br>${escHtml(cleanName(leadItem.name, brand))}.` } });
    sections.push({ type: 'products-alt', items: [leadItem] });
  }
  // t330u: the W3 highlight treatment ("Lightning, USB-C, wireless...") is dropped; it did not fit the brand.
  return { sections, reminder: reminderFor(r, pctText) };
}
function buildW4({ r, cat, pctText, usedImg, usedHeroFam, flowPrd }) {
  const used = new Set(); const st = r.steps || {};
  const steps = (Array.isArray(st.steps) ? st.steps : []).slice(0, 3).map((x) => {
    const pr = pickFresh(cat, x?.product, used, flowPrd);
    return { title: str(x?.title, 40), body: str(x?.body, 160), item: pr ? itemFor(cat, pr, {}) : null };
  }).filter((x) => x.title && x.body);
  if (steps.length < 2) {
    steps.length = 0;
    for (const f of (cat.facts || [])) {
      if (steps.length >= 3) break;
      const pr = cat.products.find((x) => x.id === f.product);
      if (!pr || steps.some((x) => x.item && x.item.product === pr.id)) continue;
      used.add(pr.id);
      steps.push({ title: `Start with the ${familyWord(pr, cat.brand)}`, body: str(f.text.replace(/^[^:]+:\s*/, ''), 160), item: itemFor(cat, pr, {}) });
    }
  }
  const sections = [
    themeHero(cat, r.hero || {}, usedImg, { kicker: 'The routine', headline: 'Three steps<br>to start.' }, usedHeroFam),
    { type: 'step-pills', kicker: str(st.kicker, 30) || 'Step by step', heading_html: safeLines(st.heading, 80) || 'Make it<br>part of your day.', steps, cta: str(st.cta, 22) || 'Shop now' },
  ];
  return { sections, reminder: { ...reminderFor(r, pctText), bg: '__ink__' } };
}
function buildW5({ r, cat, pctText, usedImg, usedHeroFam, flowPrd, flowRev, slot }) {
  const used = new Set(); const sp = r.spotlight || {};
  let pr = pickFresh(cat, sp.product, used, flowPrd) || cat.products[0];
  let points = (Array.isArray(sp.points) ? sp.points : []).slice(0, 3).map((x) => ({ title: str(x?.title, 40), body: str(x?.body, 160) })).filter((x) => x.title);
  // Spotlight consistency: the product shown, the heading and the points must be about the same product. If the points
  // name another product family and never this one, switch the spotlight to the product the points describe.
  if (pr && points.length) {
    const named = familiesIn(cat, points.map((x) => x.title + ' ' + x.body).join(' ') + ' ' + String(sp.heading || ''));
    const mine = familyWords(cat, pr);
    if (named.size && !named.has(mine)) {
      const other = cat.products.find((x) => named.has(familyWords(cat, x)));
      if (other) { used.delete(pr.id); pr = other; used.add(pr.id); flowPrd.add(pr.id); }
    }
  }
  if (points.length < 2 && pr) {
    // derive a 2-4 word title from each real description sentence (first words up to a comma / "and"), body = the sentence
    const sents = (String(pr.description || '').match(/[^.!?]+[.!?]+/g) || []);
    points = sents.slice(0, 3).map((x) => {
      const sent = str(x, 160).replace(/[.;]+$/, '');
      const clause = sent.split(/,| and | with /i)[0].trim();
      const words = clause.split(' ');
      const title = words.slice(0, 4).join(' ');
      return { title: title.charAt(0).toUpperCase() + title.slice(1), body: sent };
    });
  }
  let revs = reviewsFresh(cat, r.reviews?.items, 2, flowRev);
  if ((slot === 'spotlight' || slot === 'welcome-5') && pr) {
    // spotlight / W5 product education: prefer reviews that mention this product (verbatim), fall back to the planner's picks
    const fam = familyWords(cat, pr);
    // distinctive product words only: drop the brand and generic audience words ("kids", "daily"), which match any review
    const generic = new Set([String(cat.brand || '').toLowerCase(), 'kids', 'kid', 'daily', 'the', 'for', 'with', 'pack', 'refill']);
    const words = fam.replace(/[^a-z0-9+ ]+/g, ' ').split(/\s+/).filter((w) => w.length >= 4 && !generic.has(w));
    const core = words.join(' ');
    const norm = (x) => ' ' + String(x || '').toLowerCase().replace(/[^a-z0-9+]+/g, ' ') + ' ';
    const about = cat.reviews.filter((rv) => {
      if (rv.product && core && norm(rv.product).includes(' ' + core)) return true;
      return words.length > 0 && words.every((w) => norm(`${rv.product || ''} ${rv.quote || ''}`).includes(' ' + w.replace(/s$/, '')));
    });
    // never pad a spotlight with reviews about other products: use only matching reviews (1 is fine), else none
    revs = about.slice(0, 2);
  }
  const sections = [
    themeHero(cat, r.hero || {}, usedImg, { kicker: 'Get to know', headline: pr ? `Meet the<br>${escHtml(pr.name)}.` : 'Meet the<br>favourite.' }, usedHeroFam),
    points.filter((x) => x.title).length >= 2 && pr
      ? { type: 'callout-info', kicker: str(sp.kicker, 30) || 'Up close', heading_html: safeLines(sp.heading, 80) || 'What makes<br>it different.', item: itemFor(cat, pr, {}), points, cta: productCta(cat, pr, sp.cta) }
      : { type: 'spotlight', kicker: str(sp.kicker, 30) || 'Up close', heading_html: safeLines(sp.heading, 80) || 'What makes<br>it different.', item: pr ? itemFor(cat, pr, {}) : null, points, cta: pr ? productCta(cat, pr, sp.cta) : 'Shop now' },
  ];
  // How-to-use steps (the owner t326u/t327u): only real usage instructions from the product's own description or a site FAQ about
  // using it. Never invented; fewer than 2 real steps = no how-to section.
  const howto = pr ? howToSteps(cat, pr) : [];
  if (howto.length >= 2) {
    sections.push({ type: 'transition', kind: 'auto', from: '__paper__', to: '__paper__' });
    sections.push({ type: 'step-pills', kicker: 'How to use', heading_html: `How to use<br>${escHtml(cleanName(pr.name, cat.brand))}.`, steps: howto, cta: productCta(cat, pr, '') });
  }
  if (revs.length) {
    sections.push({ type: 'transition', kind: 'auto', from: '__paper__', to: '__sand__' });
    sections.push({ type: 'reviews', kicker: str(r.reviews?.kicker, 50) || statsKicker(cat), heading_html: safeLines(r.reviews?.heading, 80) || 'What owners<br>are saying.', items: revs, cta: str(r.reviews?.cta, 22) || 'Shop best sellers' });
  }
  return { sections, reminder: reminderFor(r, pctText) };
}
function cleanName(n, brand) { let x = String(n || '').replace(/\s*\([^)]*\)\s*/g, ' ').trim(); const b = String(brand || '').toLowerCase(); if (b && x.toLowerCase().startsWith(b + ' ')) x = x.slice(b.length + 1); return x; }
const USE_VERB = /\b(stir|mix|pour|add|scoop|shake|sip|drink|apply|rub|massage|spritz|spray|attach|clip|snap|slide|insert|place|put|open|close|twist|press|wear|charge|plug|fill|drop|blend|dissolve|serve|store|rinse|wash|take|chew|swallow|use)\b/i;
export const quoteBalanced = (x) => { const t = String(x || ''); return ((t.match(/["“”]/g) || []).length % 2 === 0) && !/^["“”'‘’]/.test(t.trim()); };
function howToSteps(cat, pr) {
  const text = [String(pr.description || ''), ...((cat.faqs || []).filter((f) => /how (do|should|can) (i|you|we)|how to use|directions|serve|dose|dosage/i.test(f.q)).map((f) => f.a))].join(' ');
  const sents = (text.match(/[^.!?]+[.!?]+/g) || []).map((x) => x.trim());
  const out = []; const seen = new Set();
  for (const sent of sents) {
    if (!USE_VERB.test(sent) || sent.split(/\s+/).length < 3 || sent.split(/\s+/).length > 30) continue;
    if (/\b(free shipping|warranty|returns?|guarantee)\b/i.test(sent)) continue;
    if (!quoteBalanced(sent)) continue; // t469u: a quoted fragment is not a step
    const key = sent.toLowerCase().slice(0, 40); if (seen.has(key)) continue; seen.add(key);
    const clean = sent.replace(/[.!]+$/, '');
    const words = clean.split(/\s+/);
    const title = words.slice(0, 3).join(' ');
    out.push({ title: title.charAt(0).toUpperCase() + title.slice(1), body: clean });
    if (out.length >= 3) break;
  }
  // one usage sentence with sequential actions ("Just stir into water and sip the difference") -> split into ordered steps
  if (out.length === 1) {
    const parts = out[0].body.split(/,\s*(?:then\s+)?|\s+then\s+|\s+and\s+/i).map((x) => x.trim()).filter((x) => x.split(/\s+/).length >= 2 && USE_VERB.test(x))
      .filter((x) => quoteBalanced(x)) // t469u (Joe: 'set-and-"forget it" brews' split into a step titled 'Forget it" brews')
      .filter((x) => !/\b(into|in|on|with|to|the|a|an|of|for)$/i.test(x)); // a fragment ending on a preposition ("Just stir into") is not a step
    const shortTitle = (x) => { const w = x.split(/\s+/).slice(0, 3); while (w.length > 1 && /^(into|in|on|with|to|the|a|an|of|for)$/i.test(w[w.length - 1])) w.pop(); return w.join(' ').replace(/^./, (c) => c.toUpperCase()); };
    if (parts.length >= 2) return parts.slice(0, 3).map((x) => ({ title: shortTitle(x), body: x.charAt(0).toUpperCase() + x.slice(1) }));
  }
  return out;
}
function buildW6({ r, cat, pctText, usedImg, usedHeroFam, flowPrd, flowRev }) {
  const used = new Set(); const rv = r.reviews || {};
  const ids = [rv.featured, ...(Array.isArray(rv.items) ? rv.items : [])].filter(Boolean);
  const revs = reviewsFresh(cat, ids, 4, flowRev).map((x) => { const pr = reviewProduct(cat, x); return { ...x, item: pr ? itemFor(cat, pr, {}) : null }; });
  const best = (Array.isArray(r.bestsellers) ? r.bestsellers : []).slice(0, 2).map((x) => { const pr = pickFresh(cat, x?.product, used, flowPrd); return pr ? itemFor(cat, pr, x) : null; }).filter(Boolean);
  while (best.length < 2) { const pr = pickFresh(cat, null, used, flowPrd); if (!pr) break; best.push(itemFor(cat, pr, {})); }
  const sections = [
    themeHero(cat, r.hero || {}, usedImg, { kicker: 'What people say', headline: "Don't take<br>our word for it." }, usedHeroFam),
    { type: 'reviews-featured', kicker: str(rv.kicker, 50) || statsKicker(cat), heading_html: safeLines(rv.heading, 80) || 'Real reviews from<br>real customers.', items: revs, cta: str(rv.cta, 22) || 'Shop best sellers' },
    { type: 'transition', kind: 'auto', from: '__sand__', to: '__paper__' },
    { type: 'bridge', kicker: 'Bestsellers', heading_html: "The ones<br>everyone loves.", body: '' },
    { type: 'products-2up', items: best },
  ];
  return { sections, reminder: reminderFor(r, pctText) };
}
function buildW7({ r, cat, pctText, usedImg, usedHeroFam, flowPrd, flowRev, notes, slot }) {
  const used = new Set(); const sm = r.sms || {};
  let turns = (Array.isArray(sm.turns) ? sm.turns : []).slice(0, 4).map((x) => ({ q: str(x?.q, 110), a: str(x?.a, 220) })).filter((x) => x.q && x.a);
  if (!(cat.faqs || []).length) notes.push(`${slot}: site scrape has no FAQs; SMS answers are written from grounded product/trust facts`);
  if (turns.length < 2) turns = (cat.faqs || []).slice(0, 4).map((f) => ({ q: f.q, a: f.a }));
  if (turns.length < 2) {
    // No FAQs: turn grounded facts into Q&A. The question names the product; the answer is the fact sentence verbatim.
    const seenP = new Set();
    for (const f of (cat.facts || [])) {
      if (turns.length >= 4) break;
      const pr = cat.products.find((x) => x.id === f.product); if (!pr || seenP.has(pr.id)) continue; seenP.add(pr.id);
      turns.push({ q: `What should I know about the ${familyWord(pr, cat.brand)}?`, a: str(f.text.replace(/^[^:]+:\s*/, ''), 220) });
    }
  }
  const revs = reviewsFresh(cat, r.reviews?.items, 2, flowRev);
  const pr = pickFresh(cat, r.feature?.product, used, flowPrd);
  const sections = [
    themeHero(cat, r.hero || {}, usedImg, { kicker: 'Your questions, answered', headline: 'Got questions?<br>We have answers.' }, usedHeroFam),
    { type: 'sms-thread', kicker: str(sm.kicker, 30) || 'FAQ', heading_html: safeLines(sm.heading, 80) || 'Your questions,<br>answered.', turns, cta: str(sm.cta, 22) || 'Shop now' },
  ];
  if (revs.length) sections.push({ type: 'reviews', kicker: statsKicker(cat), heading_html: 'Still not sure?<br>Hear from customers.', items: revs, cta: 'Shop now' });
  if (pr) sections.push({ type: 'products-alt', items: [itemFor(cat, pr, r.feature || {})] });
  return { sections, reminder: reminderFor(r, pctText) };
}
THEME_SPECS.spotlight = THEME_SPECS['welcome-5'].replace('"welcome-5"', '"spotlight"');
const THEME_BUILDERS = { spotlight: (...a) => buildW5(...a), 'welcome-3': buildW3, 'welcome-4': buildW4, 'welcome-5': buildW5, 'welcome-6': buildW6, 'welcome-7': buildW7 };

// Distinct product families only (one wallet, one power bank...), keeping planner order.
function dedupeFamilies(items, cat) {
  const seen = new Set(); const out = [];
  for (const it of items || []) {
    const pr = productById(cat, it.product);
    const key = pr ? familyWords(cat, pr) : String(it.name || it.product);
    if (seen.has(key)) continue;
    seen.add(key); out.push(it);
  }
  return out;
}

// Founder note-card variants (the owner t339u)
export const FOUNDER_VARIANTS = ['FN-CARD', 'FN-INLINE', 'FN-SIGNED'];
// Values icons come from REAL site claims only (trust facts scraped from the site + its review rating). Nothing invented.
export function founderValues(cat) {
  const out = [...(cat.trust || [])];
  const rs = cat.review_stats;
  if (rs && rs.rating) out.push(`${rs.rating} average rating`);
  return [...new Set(out)].slice(0, 3);
}
export function buildPlans(p, offer, cat, slots, raw, baseOf = {}) {
  const plans = {}; const notes = [];
  const usedImg = new Set();
  const usedHeroFam = new Set();
  const flowPrd = new Set(), flowRev = new Set();
  const usedFounder = new Set();
  const amt = String(offer?.value ?? '').replace(/[^\d.]/g, '');
  const pctText = offer?.type === 'dollar' ? `$${amt}` : `${amt}%`;
  const brand = cat.brand;
  for (const slot0 of slots) {
    const slot = baseOf[slot0] || slot0; // campaign sends reuse a welcome base plan (library campaigns)
    const r = (raw && (raw[slot0] || raw[slot0.replace('-', '_')] || raw[slot0.toUpperCase().replace('-', '')])) || {};
    const usedPrd = new Set();
    if (slot === 'welcome-1') {
      const h = r.hero || {};
      const hero = heroImageFor(cat, h.image, usedImg, usedHeroFam);
      if (!hero) notes.push('W1: no lifestyle hero found; hero falls back to a product photo');
      const alt = (Array.isArray(r.products_alt) ? r.products_alt : []).slice(0, 2).map((s) => { const pr = pickProduct(cat, s.product, usedPrd); return pr ? itemFor(cat, pr, s) : null; }).filter(Boolean);
      while (alt.length < 2) { const pr = pickProduct(cat, null, usedPrd); if (!pr) break; alt.push(itemFor(cat, pr, {})); }
      const two = (Array.isArray(r.products_2up) ? r.products_2up : []).slice(0, 2).map((s) => { const pr = pickProduct(cat, s.product, usedPrd); return pr ? itemFor(cat, pr, s) : null; }).filter(Boolean);
      while (two.length < 2) { const pr = pickProduct(cat, null, usedPrd); if (!pr) break; two.push(itemFor(cat, pr, {})); }
      const rv = r.reviews || {};
      const revs = reviewsFor(cat, rv.items, 3);
      const tickerFacts = (Array.isArray(r.ticker) ? r.ticker : []).map((x) => str(x, 28)).filter(Boolean);
      const sections = [
        { type: 'hero', variant: 'H-A', image: hero ? hero.url : (packshotFallback(cat)), image_id: hero ? hero.id : '', kicker: str(h.kicker, 40) || `Welcome to ${brand}`, headline_html: safeLines(h.headline, 80) || (pctText ? `Welcome in.<br>Save ${pctText}.` : `Welcome to<br>${escHtml(brand)}`), sub: str(h.sub, 150) || `Take ${pctText} off your first order. Slim, durable gear built to last.`, cta: str(h.cta, 22) || `Shop ${pctText} off` },
        { type: 'ticker', facts: tickerFacts.length >= 2 ? tickerFacts : cat.trust },
        { type: 'bridge', kicker: str(r.bridge?.kicker, 30) || 'Start here', heading_html: safeLines(r.bridge?.heading, 80) || `Start with<br>the essentials.`, body: str(r.bridge?.body, 160) },
        // Product presentation (the owner t330u): one alternating image-left/right list (up to 3 products), never alt rows plus a
        // 2-up grid crammed together (Ridge W1 "four ways to carry less" had 4 products incl. the vacuum packing set).
        { type: 'products-alt', items: dedupeFamilies([...alt, ...two], cat).slice(0, 3) },
        { type: 'transition', kind: 'auto', from: '__paper__', to: '__sand__' },
        { type: 'reviews', kicker: str(rv.kicker, 50) || statsKicker(cat), heading_html: safeLines(rv.heading, 80) || 'From people<br>who love it.', items: revs, cta: str(rv.cta, 22) || 'Shop best sellers' },
      ];
      plans[slot0] = { sections, reminder: { heading_html: safeLines(r.reminder?.heading, 80) || `Your ${pctText} off<br>is waiting.`, body: str(r.reminder?.body, 120) || 'Use it on your first order, on anything you just saw.', cta: str(r.reminder?.cta, 24) || `Shop with ${pctText} off` } };
    } else if (THEME_BUILDERS[slot]) {
      plans[slot0] = THEME_BUILDERS[slot]({ r, cat, brand, pctText, usedImg, usedHeroFam, flowPrd, flowRev, notes, slot });
    } else if (slot === 'welcome-2' || slot === 'welcome-8') {
      const h = r.hero || {}, L = r.letter || {}, pk = r.picks || {};
      // Founder note-card variants (the owner t339u): FN-CARD (circle photo on top of a rounded note card), FN-INLINE (headline,
      // story with the founder photo inline, script signature) and FN-SIGNED (branded letterhead + paper letter). The founder
      // photo is the PROSPECT photo the owner uploads for the gift (t340u); with none, the section shows the logo circle.
      const photo = cat.founder && cat.founder.url ? cat.founder.url : '';
      // name: the prospect's name; fallback the brand name. Never "The X Team", never a scraped founder name.
      const founderName = (cat.founder && cat.founder.name) || brand;
      const paras = (Array.isArray(L.paragraphs) ? L.paragraphs : []).map((x) => str(x, 420)).filter(Boolean).slice(0, 4);
      if (!paras.length) {
        const story = wholeSentences(dedupeStory(cat.founder?.story || ''), 420);
        paras.push(slot === 'welcome-2' ? (cat.founder?.name ? `Thanks for joining us at ${brand}. I wanted to share a little of how this started.` : `Thanks for joining us at ${brand}. We wanted to share a little of how this started.`) : `Just wanted to quickly swing in. Hope you're finding your way around.`);
        if (slot === 'welcome-2' && story) paras.push(story);
        paras.push(slot === 'welcome-2' ? `I'm glad you're here. If you want a place to start, my picks are just below.` : `Just so you know, your welcome offer is still here. If you have any questions at all, just reply to this email.`);
      }
      const picks = (Array.isArray(pk.items) ? pk.items : []).slice(0, 2).map((s) => { const pr = pickProduct(cat, s.product, usedPrd); return pr ? itemFor(cat, pr, s) : null; }).filter(Boolean);
      while (picks.length < 2) { const pr = pickProduct(cat, null, usedPrd); if (!pr) break; picks.push(itemFor(cat, pr, {})); }
      // variant: the planner's choice when valid, else W2 = FN-CARD, W8 = FN-INLINE, founder campaigns = FN-SIGNED;
      // never the same variant twice in one run (W2 and W8 always differ).
      const want = String(L.variant || '').toUpperCase();
      const fallback = isCampaignSlot(slot0) ? 'FN-SIGNED' : slot === 'welcome-2' ? 'FN-CARD' : 'FN-INLINE';
      let variant = FOUNDER_VARIANTS.includes(want) ? want : fallback;
      if (usedFounder.has(variant)) variant = FOUNDER_VARIANTS.find((v) => !usedFounder.has(v)) || variant;
      usedFounder.add(variant);
      const isW2 = slot === 'welcome-2';
      const headingFallback = isW2 ? `How ${escHtml(brand)}<br>Came To Be` : 'One Last Note<br>From Me';
      const values = founderValues(cat);
      const signName = founderName;
      const sections = [
        { type: 'founder-note', variant, photo, use_logo: true,
          kicker: str(L.kicker, 40) || str(h.kicker, 40) || (isW2 ? 'A Note From Our Founder' : 'Last Call From The Founder'),
          heading_html: safeLines(L.heading, 80) || safeLines(h.headline, 80) || headingFallback,
          greeting: str(L.greeting, 30) || (isW2 ? 'Hi there,' : 'Hey,'),
          paragraphs: paras, values: variant === 'FN-CARD' ? values : [],
          mission: variant === 'FN-CARD' ? str(L.mission, 120) : '',
          from_line: cat.founder?.name ? `${founderName}, Founder` : founderName,
          sign_name: signName, sign_role: cat.founder?.name ? 'Founder' : '',
          cta: str(L.cta, 22) || str(h.cta, 22) || 'Shop now' },
        { type: 'transition', kind: 'auto', from: '__paper__', to: '__sand__' },
        { type: 'bridge', kicker: str(pk.kicker, 30) || 'Founder Picks', heading_html: safeLines(pk.heading, 80) || (isW2 ? 'A Place<br>To Start' : 'A Last Look At<br>The Favorites'), body: '', bg: '__sand__' },
        { type: 'products-alt', items: picks, bg: '__sand__' },
      ];
      notes.push(`${slot0}: founder note ${variant}${photo ? ' (prospect photo)' : ' (no prospect photo: logo circle)'}`);
      plans[slot0] = { sections, reminder: { heading_html: safeLines(r.reminder?.heading, 80) || (slot === 'welcome-8' ? `Your last chance<br>on this offer.` : `Your ${pctText} off<br>is waiting.`), body: str(r.reminder?.body, 120), cta: str(r.reminder?.cta, 24) || 'Shop now' } };
    }
  }
  // Product CTAs must name the product they sit under (preview v108 W7: wall charger card said "Shop wallets").
  for (const slot of Object.keys(plans)) {
    for (const sec of plans[slot].sections || []) {
      const items = [...(sec.items || []), ...((sec.steps || []).map((x) => x.item).filter(Boolean)), ...(sec.item ? [sec.item] : [])];
      for (const it of items) {
        const pr = productById(cat, it.product); if (!pr || !it.cta) continue;
        const fixed = productCta(cat, pr, it.cta, it.cta);
        if (fixed !== it.cta) { notes.push(`${slot}: CTA "${it.cta}" named another product; set to "${fixed}" for ${pr.name}`); it.cta = fixed; }
      }
    }
  }
  // t57 v259 (audit #10): an email the planner returned no copy for got the deterministic fallback copy: flag it per email
  for (const slot0 of slots) {
    const r0 = raw && (raw[slot0] || raw[slot0.replace('-', '_')] || raw[slot0.toUpperCase().replace('-', '')]);
    if (plans[slot0] && !(r0 && typeof r0 === 'object' && Object.keys(r0).length)) { plans[slot0].copy_fallback = true; notes.push(slot0 + ': fallback copy (the planner returned nothing for this email)'); }
  }
  return { plans, notes };
}

// ---------- hero <-> subject product binding (the owner t326u) ----------
// A product spotlight / how-to email's hero must show the product the body is about (preview v113 W5: power-bank headline
// over a wallet image). The email's subject = the product of its spotlight / callout section, else the product named in the
// hero copy, else (steps) the product used by most steps. Real website photos only: lifestyle photos tied to that product
// first, then that product's own lifestyle photo, then its best packshot. AI hero images are never chosen here.
export function subjectProduct(plan, cat, slot) {
  const secs = plan.sections || [];
  // t389u: a campaign's featured product ID (tied to its theme / angle through the product descriptions) is the subject
  if (plan.campaign && plan.campaign.product_id && productById(cat, plan.campaign.product_id)) return { id: plan.campaign.product_id, why: 'campaign product (' + (plan.campaign.product_source || 'bound') + ')' };
  const spot = secs.find((x) => (x.type === 'spotlight' || x.type === 'callout-info') && x.item && x.item.product);
  if (spot) return { id: spot.item.product, why: spot.type };
  const hero = secs.find((x) => x.type === 'hero');
  if (hero) {
    const named = familiesIn(cat, `${hero.headline_html || hero.headline || ''} ${hero.sub || ''}`.replace(/<br\s*\/?>/gi, ' '));
    if (named.size === 1) { const pr = cat.products.find((x) => named.has(familyWords(cat, x))); if (pr) return { id: pr.id, why: 'hero copy names it' }; }
  }
  const steps = secs.find((x) => x.type === 'step-pills' || x.type === 'steps');
  if (steps && Array.isArray(steps.steps)) {
    const cnt = {};
    for (const st of steps.steps) if (st.item && st.item.product) cnt[st.item.product] = (cnt[st.item.product] || 0) + 1;
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    if (top) return { id: top[0], why: 'steps product' };
  }
  // t380u: a campaign's theme / angle names the product it pushes ("Pair the Micro Exfoliating Lip Scrub with the Vitamin E Lip Balm").
  // Winter Lip Rescue had no spotlight, steps or product in the hero copy, so it had no subject and kept an unrelated hero photo.
  const camp = plan.campaign;
  if (camp && (camp.theme || camp.angle)) {
    const txt = String(camp.angle || '') + ' ' + String(camp.theme || '');
    const t = ' ' + txt.toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ';
    const hits = cat.products.map((pr) => ({ pr, f: familyWords(cat, pr) })).filter((x) => x.f && (t.includes(' ' + x.f + ' ') || t.includes(' ' + (x.f.endsWith('s') ? x.f : x.f + 's') + ' ')))
      .sort((a, b) => t.indexOf(' ' + a.f + ' ') - t.indexOf(' ' + b.f + ' '));
    if (hits.length) return { id: hits[0].pr.id, why: 'campaign angle names it', also: hits.slice(1, 3).map((x) => x.pr.id) };
  }
  return null;
}
// A hero image that the catalogue dropped as junk (label panel / infographic / scrape-QA exclusion) is not a valid hero even
// when it belongs to the subject product (Liquid Plus: back-of-pouch Nutrition Facts panel kept because it was PRD-01).
const stemOf = (u) => decodeURIComponent(String(u || '').split('?')[0].split('/').pop() || '').toLowerCase();
export function sameFamily(cat, a, b) {
  const pa = productById(cat, a), pb = productById(cat, b);
  if (!pa || !pb) return a === b;
  return familyWords(cat, pa) === familyWords(cat, pb);
}
// Risk-reversal bar under the hero (the owner t326u): guarantee / returns / free shipping / warranty claims found on the brand's
// own site (cat.trust, never invented). Inserted right after the hero when the email has none. Skipped with fewer than 2 facts.
export function ensureRiskBar(plans, cat) {
  const out = {};
  for (const [slot, plan] of Object.entries(plans)) {
    const secs = plan.sections || [];
    const hi = secs.findIndex((x) => /^(hero|founder-note|letter|letter-email)$/.test(String(x.type || ''))); // t57 v260 (rule OPENER-BAR): any opener
    if (hi < 0) continue;
    const existing = secs.find((x) => x.type === 'ticker');
    if (existing) {
      // top an existing risk bar up to 3 real callouts with the review rating / count
      const f = [...(existing.facts || [])];
      const rs0 = cat.review_stats;
      if (rs0 && rs0.rating > 0 && rs0.count > 0) {
        if (f.length < 3 && !f.some((x) => /rating/i.test(x))) f.push(`${(+rs0.rating).toFixed(2).replace(/0$/, '')} average rating`);
        if (f.length < 3 && !f.some((x) => /reviews/i.test(x))) f.push(`${rs0.count >= 1000 ? `${(Math.floor(rs0.count / 100) / 10).toFixed(1).replace(/\.0$/, '')}K+` : rs0.count.toLocaleString('en-US')} reviews`);
      }
      existing.facts = f.slice(0, 3);
      out[slot] = existing.facts; continue;
    }
    // Risk bar = up to 3 real callouts in one format (the owner t327u): site claims (warranty / returns / shipping / guarantee) plus
    // the brand's real review rating and count from the scrape (never invented).
    const facts = [...(cat.trust || [])];
    const rs = cat.review_stats;
    if (rs && rs.rating > 0 && rs.count > 0 && facts.length < 3) {
      const n = rs.count >= 1000 ? `${(Math.floor(rs.count / 100) / 10).toFixed(1).replace(/\.0$/, '')}K+` : `${rs.count.toLocaleString('en-US')}`;
      facts.push(`${(+rs.rating).toFixed(2).replace(/0$/, '')} average rating`);
      if (facts.length < 3) facts.push(`${n} reviews`);
    }
    if (facts.length < 1) { out[slot] = 'no site trust claims (skipped)'; continue; }
    secs.splice(hi + 1, 0, { type: 'ticker', facts });
    out[slot] = facts;
  }
  return out;
}

// Hero variety (the owner t348u: "all heroes look the same"). Runs after subject binding. Pool = clean lifestyle scenes, clean
// packshots / cut-outs and the AI packshot (never label panels / infographics). Each photo hero gets a different image while
// the pool lasts; when the pool is smaller than the number of heroes, repeats are allowed but never in neighbouring emails,
// and each repeat gets a different crop/zoom (focus + scale) so the same photo does not look identical twice.
// t349u smoke: transform zoom pushed the hero image off-canvas on mobile and lifted the product into the copy (campaigns 11-15),
// so repeats only shift the horizontal crop and keep the product low (vertical focus fixed at 70%).
// Product-card images (t348u): a product card never shows a label panel / infographic when the product (or the AI packshot)
// has a clean photo. Walks every section item with an image.
export function fixProductCardImages(plans, cat) {
  const log = [];
  const bad = (u) => !!u && !!(cat.bad_images && cat.bad_images.has(stemOf(u)));
  const cleanFor = (prId) => {
    const pr = (cat.products || []).find((x) => x.id === prId) || (cat.products || [])[0];
    if (cat.ai_packshot) return { url: cat.ai_packshot, id: 'AI-PACKSHOT' };
    // a product card shows the whole product: a studio packshot first, then any other clean photo (Honey Glow Dec 8: a model shot
    // was used for the Black Exfoliating Glove card although its packshot was on the same product)
    const ph = pr && ((pr.photos || []).find((x) => (x.kind === 'packshot' || x.kind === 'cutout') && !bad(x.url))
      || (pr.photos || []).find((x) => x.kind !== 'junk' && x.kind !== 'text-image' && !bad(x.url)));
    if (ph) return ph;
    return (cat.lifestyle || []).find((x) => x.kind !== 'junk' && x.kind !== 'text-image' && !bad(x.url)) || null;
  };
  // the card's own photo is a lifestyle shot while its product has a packshot: swap it for the packshot
  const kindOfUrl = (u) => {
    const s = stemOf(u);
    for (const pr of cat.products || []) for (const ph of pr.photos || []) if (stemOf(ph.url) === s) return ph.kind;
    for (const l of cat.lifestyle || []) if (stemOf(l.url) === s) return l.kind;
    return null;
  };
  const packFor = (prId) => {
    const pr = (cat.products || []).find((x) => x.id === prId);
    return pr ? (pr.photos || []).find((x) => (x.kind === 'packshot' || x.kind === 'cutout') && !bad(x.url)) || null : null;
  };
  for (const [slot, plan] of Object.entries(plans)) {
    for (const s of plan.sections || []) {
      // product items AND section-level images (step-pills, callout-info, ...) - the hero is handled by varyHeroImages
      const items = [...(Array.isArray(s.items) ? s.items : []), ...(s.item ? [s.item] : []), ...(!/hero/.test(String(s.type)) && s.image ? [s] : [])];
      for (const it of items) {
        if (!it || typeof it !== 'object' || !it.image || typeof it.image !== 'string') continue;
        if (bad(it.image)) {
          const rep = cleanFor(it.product);
          if (rep && stemOf(rep.url) !== stemOf(it.image)) { log.push({ slot, section: s.type, from: stemOf(it.image).slice(0, 50), to: rep.id }); it.image = rep.url; it.image_id = rep.id; }
        } else if (it.product && kindOfUrl(it.image) === 'lifestyle' && !/hero/.test(String(s.type))) {
          const pk = packFor(it.product);
          if (pk && stemOf(pk.url) !== stemOf(it.image)) { log.push({ slot, section: s.type, from: stemOf(it.image).slice(0, 50), to: pk.id, why: 'lifestyle shot on a product card' }); it.image = pk.url; it.image_id = pk.id; }
        }
      }
    }
  }
  return log;
}
