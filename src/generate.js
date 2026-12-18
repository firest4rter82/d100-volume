// Standalone OpenRouter + DeepSeek V4.1 Flash (1017) copy generator. Runs only inside the Worker.
// Never invents reviews, discounts, stats, or claims. Output is JSON only; HTML is deterministic.
import { offerOf } from './render.js';
import { serviceOfferOf, parseLabeledBrief, briefSchemaHint } from './brief-offer.js';

// t468u: V4.1 Flash (1017) on Cloudflare, then DeepInfra only. Measured on Joe's prompts: ~6x faster than V3.2 on the SiliconFlow pin, ~1/4 the cost, copy at least as good.
// The second entry retries the same model once (a transient 5xx / timeout); v259: no Workers AI fallback, no other model is ever tried.
export const MODEL = 'deepseek/deepseek-v4.1-flash-1017';
const FALLBACK_MODELS = [MODEL];
export const DEEPSEEK_PROVIDERS_DEFAULT = 'Cloudflare,DeepInfra';
// $/M tokens (in, out) listed on OpenRouter for the providers above; used only when the response carries no cost
export const MODEL_PRICE = { in: 0.075, out: 0.30 };
const OPENROUTER_TIMEOUT_MS = 150000; // one slow model must not hang a generation step
export const RULES = `You write DTC email and pop-up copy for an agency gift. Output a single JSON object only, no markdown.
These emails must never look or sound AI-generated. They should read like a sharp human wrote them after actually reading the brand's site.
Hard rules:
- Facts (reviews, prices, product names, awards, stats, founder details, ingredients, policies) come only from the scraped brand context and the owner's brief. Never invent reviews, discounts, prices, ingredients, press logos, awards, stats, or founder biography (names, dates, origin story, quotes). Where the scrape has no About or story page, write a conservative mission-level brand story from the homepage, product pages and reviews, and mark it as a draft. Founder-voice notes for a campaign may be written from the campaign angle, with no invented biography, and marked as drafts.
- The brief may include labeled fields: OFFER (the owner's prospect-facing agency offer and terms), FOUNDER, ICP, BRAND RESEARCH, and CUSTOMER DISCOUNT / TERMS.
- OFFER / service_offer is the owner's offer to the brand (gift page, note, closing). Do not paste that agency offer into customer-facing pop-up, welcome, or campaign emails.
- Customer-facing emails and pop-ups must use the brief-driven customer discount exactly: offer.phrase, offer.code, offer.type, and any CUSTOMER DISCOUNT / TERMS in the brief. Never invent or change the discount, code, or terms.
- If a fact is missing, omit it or write a cautious line that does not invent a detail.
- Ground every welcome and campaign email in those scraped details: name real products, echo the brand's own words where they exist, and keep the founder's voice consistent with the About story.
- Never paste raw website or blog chrome into emails. Ban phrases such as "thanks for finding this blog post", "our website user experience", "click here", "click here on our about page", "leave a comment", or any aside that only makes sense on a webpage. Extract founder and brand facts from the scrape, then rewrite them as a genuine email to a new subscriber.
- No AI cliches (elevate your journey, unlock your best self, in today's fast-paced world, delve, tapestry, game-changer, supercharge, unlock, elevate, journey).
- No em dashes. Use commas, periods, or hyphens.
- Keep supporting pop-up lines under 10 words. Offer is the hero. The Step 1 question must be a single line, contextual to why this brand's ICP actually buys.
- One core takeaway per email. Short sentences, skimmable. Title Case headlines, never bland generic titles.
- Reuse the exact offer phrase and code you are given. Do not change the discount.
- Do not invent promotions, free shipping, deadlines, or discounts that are not in the brand context, live promo, or policies.
- Reviews in copy must be verbatim from the provided reviews list, or left out. Never reuse the same review quote in two emails; the renderer also rotates photos, so do not lean on one customer as the only voice.`;

export function facts(p) {
  const t = p.theme || {};
  // full catalogue can be 100s of products: send the featured ones with descriptions + every other title by category
  const all = (t.products || []).filter(x => !x.hidden);
  const products = all.slice(0, 12).map(x => ({
    title: x.title, price: x.price, type: x.type || x.category || null, description: (x.description || '').slice(0, 400),
  })).concat(all.slice(12, 80).map(x => ({ title: x.title, price: x.price, type: x.category || x.type || null })));
  const reviews = (t.reviews || []).slice(0, 16).map(r => ({ quote: r.quote, name: r.name, rating: r.rating, product: r.product || null, has_photo: !!(r.photo || r.image) }));
  return {
    brand: p.brand_name || t.name,
    url: t.url || p.website_url,
    description: t.description || '',
    tagline: t.tagline || '',
    about: (t.about_text || '').slice(0, 1800),
    founder: t.founder ? { name: t.founder.name || null, title: t.founder.title || null, story: (t.founder.story || '').slice(0, 1400) || null, has_photo: !!t.founder.photo } : null,
    review_stats: t.review_stats || null,
    socials: t.socials || {},
    nav: (t.nav || []).map(x => x.label || x).slice(0, 8),
    products,
    reviews,
    faqs: (t.faqs || []).slice(0, 6),
    policies: t.policies || {},
    promo: t.promo || null,
    aov_estimate: t.aov_estimate ?? p.aov_estimate ?? null,
    brief: p.brief || '',
    brief_fields: parseLabeledBrief(p.brief || ''),
    service_offer: serviceOfferOf(p),
    offer_schema: briefSchemaHint(),
    personal_notes: p.personal_notes || '',
    contact: { first_name: p.first_name || null, last_name: p.last_name || null },
    month: p.calendar_month || '',
    offer: offerOf(p),
  };
}

function parseJson(text) {
  let s = String(text || '').trim();
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a >= 0 && b > a) s = s.slice(a, b + 1);
  return JSON.parse(s);
}

export function noDash(s) {
  if (s == null) return s;
  if (Array.isArray(s)) return s.map(noDash);
  if (typeof s === 'object') return Object.fromEntries(Object.entries(s).map(([k, v]) => [k, noDash(v)]));
  if (typeof s !== 'string') return s;
  return s.replace(/[\u2014\u2013\u2012\u2015]/g, ', ').replace(/\s+,\s+/g, ', ').replace(/[ \t]{2,}/g, ' ').trim();
}

// Provider pin (t468u): Cloudflare first, DeepInfra second, nothing else (only + allow_fallbacks moves between those two). Reasoning is off.
export const PROVIDER_PREF = (env) => { const order = String(env.DEEPSEEK_PROVIDERS || DEEPSEEK_PROVIDERS_DEFAULT).split(',').map(x => x.trim()).filter(Boolean); return { order, only: order, allow_fallbacks: true }; };
async function chatOpenRouter(env, messages, usage, models = [MODEL, ...FALLBACK_MODELS]) {
  const key = env.OPENROUTER_API_KEY;
  if (!key) return null;
  let last = null;
  for (const model of models) {
    try {
      const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + key,
          'content-type': 'application/json',
          'HTTP-Referer': 'https://app.yourdomain.com',
          'X-Title': 'YOUR_AGENCY_NAME Gift Platform',
        },
        body: JSON.stringify({ model, messages, temperature: 0.35, response_format: { type: 'json_object' }, usage: { include: true }, reasoning: { enabled: false }, provider: PROVIDER_PREF(env) }),
        signal: AbortSignal.timeout(OPENROUTER_TIMEOUT_MS),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { last = (j.error && (j.error.message || j.error)) || ('OpenRouter ' + r.status); continue; }
      const text = j.choices?.[0]?.message?.content;
      const u = j.usage || {};
      usage.prompt += u.prompt_tokens || 0;
      usage.completion += u.completion_tokens || 0;
      usage.cost = (usage.cost || 0) + (Number(u.cost) || Number(u.total_cost) || Number(u.cost_details?.upstream_inference_cost) || 0);
      usage.model = model;
      usage.via = 'openrouter';
      usage.cached = (usage.cached || 0) + (u.prompt_tokens_details?.cached_tokens || 0);
      (usage.log ||= []).push({ ask: String(messages[messages.length - 1]?.content || '').slice(0, 24).replace(/\s+/g, ' '), prompt: u.prompt_tokens || 0, cached: u.prompt_tokens_details?.cached_tokens || 0, completion: u.completion_tokens || 0, cost: +(Number(u.cost) || 0).toFixed(5), provider: j.provider || null });
      if (text) return parseJson(text);
    } catch (e) { last = String(e && e.message || e); }
  }
  usage.error = last;
  return null;
}

// t57 v259 (audit #9, the owner t596u): DeepSeek only. The Workers AI Llama fallback is gone; a failed OpenRouter round (the model + one
// same-model retry) gets ONE more DeepSeek round after a short pause. Still nothing -> null, and the caller's flagged fallback runs.
export const CHAT_RETRY_PAUSE_MS = 1500;
export async function chat(env, messages, usage, { pauseMs = CHAT_RETRY_PAUSE_MS } = {}) {
  const a = await chatOpenRouter(env, messages, usage);
  if (a) return a;
  if (!env.OPENROUTER_API_KEY) return null;
  if (pauseMs > 0) await new Promise((r) => setTimeout(r, pauseMs));
  usage.retried = (usage.retried || 0) + 1;
  return chatOpenRouter(env, messages, usage, [MODEL]);
}

// ---- prompt specs, split so each AI call stays small (fast, no Worker timeouts) ----
const POPUP_SPEC = `"popup": [
    {"question":"ONE short single-line quiz question (max 32 characters) a new visitor would actually answer, contextual to this brand and why its ICP buys. Never wrap onto two lines.","answers":["exactly 3 short, brand-specific answer choices, each 30 characters or fewer so it fits one button line","second choice (max 30 chars)","third choice (max 30 chars)"]}
  ]`;
const WELCOME_SPEC = `"welcome": [
    {"headline":"Welcome to {brand}","sub":"short subhead under the headline","cta":"Claim my offer","story":"one short bridge paragraph after the hero"},
    {"headline":"Founder story title in Title Case","sub":"a short welcome from the founder","cta":"Shop now","story":"one-line bridge, not a webpage aside","quote":"verbatim founder or press quote only if it appears in the brand context AND it is not a blog/website aside, else omit","body":["Paragraph 1: warmly welcome the new subscriber and introduce the founder by name.","Paragraph 2: retell the real origin / brand history in the founder's voice, using only scraped facts (never invent biography; never paste a blog greeting or website UX joke).","Paragraph 3: why that story matters for the reader, then thank them for joining and softly point them to founder picks / Shop now."],"founder_name":"use only a name present in context, else empty","founder_title":"use only a title present in context, else Founder"},
    {"headline":"Why We're Different, in Title Case, unique not generic","sub":"short subhead","cta":"Shop now","story":"short bridge about what makes the product different vs typical alternatives","compare":[{"them":"the usual option, factual","us":"how this brand actually differs, factual"},{"them":"","us":""},{"them":"","us":""}],"points":[{"title":"","body":""}]},
    {"headline":"A unique product-education headline in Title Case, never just How It Works","sub":"short subhead","cta":"Shop now","story":"short bridge","steps":[{"title":"step title","body":"one or two factual sentences"},{"title":"","body":""},{"title":"","body":""}]},
    {"headline":"Social proof title in Title Case. Mention review_stats only if provided, never invent counts or star ratings. This email is about what real customers are saying.","sub":"short subhead about real customer love","cta":"Shop now","story":"short bridge that points to real reviews and photos, and does not invent reviews"},
    {"headline":"Can't Decide? Start Here, or a sharper bestsellers headline in Title Case","sub":"short subhead about bestsellers or the hero bundle, plus more from customers","cta":"Shop bestsellers","story":"why the bestsellers or bundle win, using only real product facts, and a nod to more customer reviews below"},
    {"headline":"A unique FAQ / still-deciding headline in Title Case","sub":"A reminder that the welcome offer is still available. Do not invent a hard expiration date unless one is in the brand context.","cta":"Redeem now","story":"short bridge","faqs":[{"q":"customer question 1 as a short text","a":"short factual answer"},{"q":"customer question 2","a":"answer"},{"q":"customer question 3","a":"answer"},{"q":"customer question 4","a":"answer that can remind the offer code"}]},
    {"headline":"A warm last-call headline in Title Case, not generic","sub":"short last-call subhead that the welcome offer is still here, still no invented deadline","cta":"Shop now","story":"optional short bridge","body":["Just wanted to quickly swing in. A warm, slightly longer personal check-in in the founder's voice (the letter already opens with Hey, so do not repeat the greeting). Do not invent biography.","Just so you know, you still have the welcome offer and exact code left. Invite them kindly, no hard deadline unless one is in context.","If you have any questions at all, just reply to this email. A real person will see it. Then a warm personal sign-off."],"note":"optional closing line","founder_name":"only if present in context","founder_title":"only if present in context"}
  ]`;
const HEADLINE_RULE = `Headlines and section titles must be Title Case (capitalize every major word, e.g. "How We're Different", "A Place To Start"). Never use bland titles like "How It Works" or "What People Are Saying" if you can write a sharper, brand-native line (write it from THIS brand's own products and words; never reuse another brand's product names or lines). Do not invent facts.`;
const WELCOME_THEMES = `Themes in order: 1 Welcome + offer and brand intro, 2 Founder story (a genuine welcome letter: welcome the subscriber, introduce the founder and the real brand history from scraped facts, explain why it matters, thank them, and softly nudge toward founder picks / shop now — never a pasted blog post or website aside), 3 How we're different (Us vs Them comparison + product story only, no SMS or FAQ thread), 4 Product education / how to use (3 steps, unique headline), 5 Social proof / community love (the whole point is real reviews and what people are saying; use review_stats only if provided), 6 Bestsellers and more social proof (spotlight real bestsellers or the bundle, then more customer reviews; no FAQ thread, that belongs in email 7), 7 FAQ / objection handling (3-4 back-and-forth customer questions in faqs[] as short texts), 8 Last call from the founder (same warm editorial letter style as email 2: open in a casual voice like "Hey, just wanted to quickly swing in", remind them the welcome offer and exact code are still available, explicitly invite them to reply to this email with any questions, then a warm personal sign-off. Not a hard-sell catalog).`;
// The human brief outranks everything scraped: say so explicitly, with the labeled fields pulled out.
export function briefPriority(ctx) {
  const f = ctx.brief_fields || {};
  const lines = [];
  if (ctx.brief) lines.push(`BRIEF (highest priority, shape every angle and headline around it): ${JSON.stringify(String(ctx.brief).slice(0, 6000))}`);
  if (f.ICP) lines.push(`ICP from brief (write to this person): ${JSON.stringify(f.ICP)}`);
  if (f.FOUNDER) lines.push(`FOUNDER from brief (use for founder voice and letters, never contradict): ${JSON.stringify(f.FOUNDER)}`);
  const research = f['BRAND RESEARCH'] || f.RESEARCH;
  if (research) lines.push(`BRAND RESEARCH from brief (weave these observations in): ${JSON.stringify(research)}`);
  if (ctx.personal_notes) lines.push(`PROSPECT NOTES (Prospect List / CSV fields; context only, never quote revenue): ${JSON.stringify(String(ctx.personal_notes).slice(0, 600))}`);
  if (ctx.contact && (ctx.contact.first_name || ctx.contact.last_name)) lines.push(`Prospect contact: ${[ctx.contact.first_name, ctx.contact.last_name].filter(Boolean).join(' ')} (if the brief says they are the founder, founder letters are signed with their first name).`);
  return lines.join('\n');
}

export function flowPrompt(ctx, pack, parts) {
  const want = parts || ['popup', 'welcome'];
  const what = want.length === 2 ? 'the pop-up Step 1 quiz (question and 3 answers; steps 2-4 are fixed template copy) and the 8-email welcome flow' : want[0] === 'popup' ? 'the pop-up Step 1 quiz only (one question and 3 answers). Pop-up steps 2-4 (email, SMS, reply-Y confirmation) are fixed template copy: do not write them' : 'the 8-email welcome flow';
  return `Write ${what}.
OFFER (the owner's agency offer to the prospect, gift-page only, do not put this wording in customer emails): "${ctx.service_offer}".
CUSTOMER DISCOUNT / TERMS (use exactly in pop-up, welcome, and any offer reminder): phrase="${ctx.offer.phrase}", code=${ctx.offer.code}, headline="${ctx.offer.headline}", type=${ctx.offer.type || 'percent'}.
Offer headline must be: "${ctx.offer.headline}". Offer phrase: "${ctx.offer.phrase}". Code: ${ctx.offer.code}.
Return JSON:
{
${want.map(k => k === 'popup' ? POPUP_SPEC : WELCOME_SPEC).join(',\n')}
}
${HEADLINE_RULE}
${want.includes('welcome') ? WELCOME_THEMES : ''}
${briefPriority(ctx)}
Brand context:\n${JSON.stringify(pack)}`;
}

// One batch (about 5) of campaign emails. The calendar plan is locked: date, theme, angle, tag and layout come
// from the brief-driven plan; the AI writes and shapes each email around its own theme.
export function campaignBatchPrompt(ctx, pack, slice, all) {
  return `Write ${slice.length} campaign emails for ${ctx.month}. The calendar is already planned from the brief, the ICP and dates that matter to this brand. Keep each send's date, theme, angle and layout exactly as given.
OFFER (the owner's agency offer, not for customer emails): "${ctx.service_offer}".
CUSTOMER DISCOUNT (t355u): the welcome discount (${ctx.offer.phrase}, code ${ctx.offer.code}) belongs to the welcome flow ONLY. Campaigns never mention it, never build a theme around it ("last call for X% off" is not a campaign), and never invent another discount, deadline or code. Campaigns are regular sends about their theme and topic.

Hard theme rule: every email is designed AND written around its own exact theme and angle. Do not paste generic brand copy into a template. Weave the brand's real product names into that theme and speak to the brand's ICP (from intel.icp and the brief). Headlines, subheads, steps, gift tiers, comparison rows, myths, and CTAs must all speak to that send.
Layout guide: gift-guide -> gifts[], recipe-howto / edu-infographic -> steps[], comparison -> compare[], myth-faq -> myths[] and faqs[], founder-pick / community -> body[] letter paragraphs, reviews -> only real reviews from context.

${briefPriority(ctx)}

Sends to write (locked plan): ${JSON.stringify(slice.map(({ date, theme, angle, tag, layout, products }) => ({ date, theme, angle, tag, layout, products: products || undefined })))}
Products: when a send lists "products", feature exactly those (the art director spread them so the whole range is marketed, not the same 2-3 items).
Whole month for context (avoid repeating headlines used elsewhere): ${JSON.stringify(all.map(c => c.theme))}

Return JSON: { "campaigns": [ {
  "date":"YYYY-MM-DD (same as the plan)",
  "kicker":"short eyebrow, Title Case",
  "headline":"Title Case, unique to this theme, never generic",
  "sub":"one or two sentences locked to the theme",
  "story":"short bridge paragraph that names the occasion and how a real product fits",
  "cta":"theme-specific CTA",
  "subject":"email subject line",
  "preheader":"preview text",
  "promo":false,
  "deadline":"optional shipping or sale deadline line, only if true and in context",
  "products":["real product titles to feature, 1-3"],
  "steps":[{"title":"","body":"one or two factual sentences"}],
  "gifts":[{"for":"recipient or occasion","title":"pick name","body":"why this product fits","product":"real product title"}],
  "compare":[{"them":"the usual option","us":"how this brand differs, factual"}],
  "myths":[{"myth":"a real misconception","fact":"the factual correction"}],
  "faqs":[{"q":"short customer question","a":"short factual answer"}],
  "body":["optional founder-letter paragraphs, only for founder-pick or community"]
} ] }
Set promo=true only on sale, cutoff, or last-chance sends. Omit empty arrays. Do not invent reviews, discounts, deadlines, or product claims.
Brand context:\n${JSON.stringify(pack)}`;
}

export function estimateCost(usage) {
  if (Number(usage?.cost) > 0) return Math.round(Number(usage.cost) * 10000) / 10000;
  // V4.1 Flash 1017 list on Cloudflare: $0.075 / $0.30 per 1M tokens (fallback only; OpenRouter normally returns the real cost)
  const p = (usage?.prompt || 0) / 1e6 * MODEL_PRICE.in;
  const c = (usage?.completion || 0) / 1e6 * MODEL_PRICE.out;
  return Math.round((p + c) * 10000) / 10000;
}
