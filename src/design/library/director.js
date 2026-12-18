// t405u: layout director. One model call per batch of emails (welcome W1-W8, or a batch of campaigns) decides which library
// layout each email uses: hero, top bar, header style, each body section family, closing, footer, divider and the card mode.
// It only chooses from the options the variety pass found data for (applySectionVariety({ collect: true }).options), and code
// checks every pick: an unknown or unavailable id is dropped and that part keeps the normal rotation. The model never writes
// HTML or copy. Output feeds applySectionVariety's existing `force` picks, so the rendering path does not change.
// Model: env.DIRECTOR_MODEL, default Claude Sonnet 5.5 via OpenRouter (test model; swap here).

// t57 v252 (the owner t566u): Sonnet removed. directLayouts is no longer called by the pipeline (orchestrate.js runs Haiku); kept for LAYOUT_NOTES.
export const DIRECTOR_MODEL = 'anthropic/claude-haiku-5.5';
const PRICE = { 'anthropic/claude-haiku-5.5': { in: 0.1, out: 0.5 } };
const strip = (h) => String(h || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

// what each layout id is for (from docs/figma/SECTION-LIBRARY.md), so the model picks by fit, not by name
export const LAYOUT_NOTES = {
  'as-is': 'the proven default for this part', 'H-A-LEFT': 'photo-sampled band hero, left aligned', 'H-OVER': 'full-bleed photo, copy over a fade', 'H-SPLIT': 'copy band beside the photo',
  'H-STRIP': 'three photos, middle raised', 'H-EDIT': 'editorial serif headline then photo', 'H-ARCH': 'arch-framed photo', 'H-PANEL': 'dark rounded headline panel', 'H-MOSAIC': 'customer photo grid (social proof only)',
  'H-CARD': 'paper card over the photo', 'H-POLA': 'taped polaroid', 'H-WORD': 'one giant word', 'H-BIGOFFER': 'huge offer number (sale)', 'H-CONTINUE': 'headline continues below the photo',
  'H-REPEAT': 'repeated word beside a big % (playful sale)', 'H-RAYS': 'rays converging on the product (big event / doorbuster)', 'H-STICKER': 'photo with a round sticker (sale / occasion)',
  'H-SCRIPT': 'huge handwritten word (birthday, holiday, launch)', 'H-GRADIENT': 'soft gradient band, caps headline (last chance / seasonal)', 'H-MASONRY': 'staggered photo grid (lifestyle, community)',
  'H-FLY': 'flying product cut-outs (launch / new drop)', 'H-CIRCLES': 'round photos bleeding off the top (food, gifting, holiday)', 'H-LETTER': 'mock email card (personal note, reminder)',
  'H-COUNTDOWN': 'countdown boxes (flash / last chance)', 'H-RING': 'offer inside a ring (urgency sale)', 'H-TEAR': 'torn-paper reveal of the offer (surprise sale)', 'H-TIERS': 'spend tiers (tiered sale)',
  'H-PODIUM': 'product on a podium (launch / hero product)', 'H-FRAME': 'card over a blurred photo (gentle, story)', 'H-WAVE': 'photo with a wave into a colour band', 'H-VS': 'them vs us headline (comparison)',
  'H-SHIP': 'shipping deadline card (holiday cut-off)', 'H-TAPE': 'tape strips across the photo (Black Friday / event)',
  'TB-STARS': 'review stars under the hero (proof)', 'TB-NAV': 'site links under the hero (browse)', 'HEAD-PILL': 'section titles in pills (bold, playful)', 'HEAD-RULE': 'titles with a long rule (editorial)', 'HEAD-MIX': 'caps + italic titles (fashion, editorial)',
  'products-offset': 'offset bordered cards', 'products-ranked': 'ranked cards with medals (best sellers)', 'products-checker': 'photo | text checkerboard', 'products-polaroid': 'tilted polaroids (playful)', 'products-circles': 'circle photos',
  'products-panels': 'colour panels (2 products)', 'collection-bands': 'full-width collection bands', 'products-grid3': '3-up mini grid (top picks)', 'products-edge3': 'edge-to-edge lifestyle row', 'products-gallery': 'one product, photo gallery (launch / spotlight)',
  'products-ticks': 'product with + benefit points and % sticker (sale)', 'products-stack': 'stacked option cards (gifting, choices)', 'products-guide': 'gift-guide rows', 'products-split': 'two colour panels (pairing)',
  'products-salecard': 'sale cards with strike prices (sale only)', 'products-corner': '2x2 with a shared % badge (welcome sale)', 'products-framed': 'framed photos (calm, premium)', 'products-sizes': 'size chips (apparel, low stock)',
  'products-collection': 'editorial collection blocks', 'edu-options': 'photo | white card options (how to choose)',
  'review-post': 'social post review', 'reviews-story': 'long story cards', 'reviews-collage': 'torn photo collage + review', 'reviews-stars': 'big stars + quote rows', 'reviews-qrows': 'half photo + quote rows', 'reviews-darkquote': 'photo + dark quote cards', 'reviews-ugctag': 'tag us on Instagram band',
  'compare-table': 'comparison table', 'versus-cols': 'raised brand column vs others', 'tips-list': 'numbered tips', 'pill-columns': 'two tall step pills', 'steps-tabs': 'routine tabs',
  'annotated': 'annotated product', 'statement-box': 'framed statement', 'feature-pills': 'feature pills', 'edu-checks': 'product + check list', 'reviews-pills': 'product with benefit pills + review count', 'edu-stagger': 'staggered fact cards',
  'offer-benefitrows': 'circle photo + benefit pill rows', 'myth-fact': 'myth vs fact cards', 'letter-email': 'letter as an email card', 'edu-article': 'short article', 'FN-STORY': 'founder story text-first',
  'FN-POLA': 'founder polaroid', 'FN-QUOTE': 'founder big quote', 'FN-ARCH': 'founder arch photo', 'FN-MAIL': 'founder email card', 'FN-CARD': 'founder note card', 'FN-INLINE': 'founder inline photo',
  'B-LINED': 'trust facts lined', 'B-BADGES': 'trust badges', 'B-MARQUEE': 'scrolling trust strip',
  'C-STATEMENT': 'statement close', 'C-TICKET': 'coupon ticket close', 'C-BAND': 'colour band close', 'C-SIGNED': 'founder-signed close', 'C-PICKS': 'P.S. you might like (4 products)', 'C-CATS': 'shop by category (campaigns)',
  'C-PHOTO': 'full photo close', 'C-BLEED': 'full-bleed photo close (retired: routes to a clean close)', 'C-PODIUM': 'product on podium close', 'C-EBOOK': 'free guide close', 'C-REFER': 'refer a friend close',
  'F-WORD': 'giant wordmark footer', 'F-LINED': 'ruled minimal footer', 'F-BOXES': 'outline button footer', 'F-WATERMARK': 'faded wordmark footer', 'F-SCRIPT': 'outline button footer (no signature)', 'F-PRESS': 'press names footer',
  auto: 'brand curve', checker: 'checker strip (flat brands)', stripe: 'stripe (flat brands)', torn: 'torn paper (organic)', scallop: 'scallop (soft)', mountain: 'ridge (outdoors)', wave: 'wave (soft)', pattern: 'occasion icon band', ribbon: 'ribbon and bow (gifting)',
  'M-CARD': 'whole body in a card over a colour (gentle, story, gifting)',
};
// which layouts suit which campaign type (docs/figma/ALL-NICHES-INVENTORY.md section 4)
export const RECIPES = `Sale: H-BIGOFFER, H-OVER, H-PANEL, H-TAPE, H-REPEAT, H-RAYS, H-STICKER; bodies products-salecard, products-ticks, products-corner, collection-bands, products-offset.
Launch / new: H-FLY, H-PODIUM, H-SCRIPT, H-EDIT, H-MASONRY, H-CIRCLES; bodies products-gallery, products-panels, products-collection, annotated, feature-pills.
Social proof: H-STRIP, H-LETTER, H-POLA, H-MOSAIC, TB-STARS; bodies reviews-story, reviews-collage, reviews-stars, reviews-darkquote, reviews-ugctag, reviews-pills.
Holiday / occasion / gift guide: H-SCRIPT, H-CIRCLES, H-SHIP, H-GRADIENT, H-STICKER, divider pattern or ribbon; bodies products-guide, products-split, products-stack, products-framed.
Urgency / last chance: H-COUNTDOWN, H-RING, H-TIERS, H-TEAR, H-GRADIENT, TB-TIMER; bodies products-sizes, products-ticks, products-salecard.
Education / blog / how-to: H-ARCH, H-CARD, H-EDIT, H-FRAME; bodies edu-article, edu-stagger, edu-checks, tips-list, steps-tabs, myth-fact, edu-options.
Comparison: H-VS, H-EDIT; bodies compare-table, versus-cols, review-post.
Story / founder: H-FRAME, H-LETTER, H-EDIT, M-CARD; bodies edu-article, FN-* founder layouts; closing C-SIGNED; footer F-BOXES.`;

const slotNo = (s) => { const m = String(s).match(/^(welcome|campaign)-(\d+)$/); return m ? (m[1] === 'welcome' ? 0 : 100) + +m[2] : 999; };

// prompt: per slot, the job of the email and the allowed ids per part
export function directorPrompt({ plans, options, brand = '', style = 'direct', siteNotes = '', history = [], hasSiteImage = false }) {
  const slots = Object.keys(options || {}).filter((s) => plans[s]).sort((a, b) => slotNo(a) - slotNo(b));
  const lines = slots.map((s) => {
    const p = plans[s] || {};
    const hero = (p.sections || []).find((x) => x.type === 'hero') || {};
    const camp = p.campaign || {};
    const job = camp.theme || camp.angle ? `campaign "${strip(camp.theme)}"${camp.angle ? ` angle: ${strip(camp.angle)}` : ''}${camp.date ? ` (${camp.date})` : ''}` : `welcome email ${s.split('-')[1]}`;
    const parts = Object.entries(options[s]).filter(([, ids]) => ids.length > 1).map(([part, ids]) => `  ${part}: ${ids.join(' | ')}`).join('\n');
    const kit = p.kit && p.kit.scene ? ' A bespoke AI scene of this campaign\'s product exists for the hero (photo-led heroes can use it).' : '';
    return `${s}: ${job}.${kit} Hero copy: "${strip(hero.kicker)} / ${strip(hero.headline_html || hero.headline)}". Body: ${(p.sections || []).filter((x) => x.type !== 'hero' && x.type !== 'transition').map((x) => x.type).join(', ')}\n${parts}`;
  });
  const used = [...new Set(Object.values(options || {}).flatMap((o) => Object.values(o).flat()))].filter((id) => LAYOUT_NOTES[id]);
  return {
    system: `You are the art director for ${brand || 'a brand'}'s email series. You choose layouts from a fixed library; you never write copy or HTML.
For every email choose, for every part listed, ONE id from that part's list. Rules:
1. Fit the email's job: a sale gets an offer-led hero, a launch a product-led one, a story a calm one (recipes below). Look at the hero copy and the campaign angle.
2. Variety across the WHOLE series (all 15 campaigns, not only this batch): never reuse a hero that is already used in the series (listed below) while an unused one fits; two emails in a row never share the same hero, closing, footer or header style; no two campaigns get the same body sections + closing + footer. Code enforces this after you, so rank alternatives honestly.
2b. For "hero" reply with a LIST of your top 3 ids, best first (["H-X","H-Y","H-Z"]); every other part is one id.
3. welcome-1 keeps "as-is" for every part (the proven opener).
4. The brand's site style is "${style}": flat/direct brands prefer straight dividers (stripe, slant, auto); organic/playful ones torn, scallop, wave, mountain. Occasion campaigns may use pattern or ribbon.
5. Prefer the new layouts over "as-is" when they fit; "as-is" is fine when nothing fits better.
6. Match the brand's WEBSITE${hasSiteImage ? ' (its homepage screenshot is attached)' : ''}: pick layouts whose look (colour blocks, type, photo treatment, corners, spacing) belongs on that site. A dark or colour-panel layout only when the site uses that colour; editorial / outline layouts for near-monochrome sites.
${siteNotes ? `Brand notes: ${siteNotes}\n` : ''}${history.length ? `Already used earlier in this series (do not repeat these heroes; vary closings, footers, headers against them):\n${history.map(([sl, pk]) => `  ${sl}: hero ${pk.hero || '?'}, closing ${pk.closing || '?'}, footer ${pk.footer || '?'}, header ${pk.header || '?'}`).join('\n')}\n` : ''}Recipes:\n${RECIPES}
Layout meanings: ${used.map((id) => `${id} = ${LAYOUT_NOTES[id]}`).join('; ')}.
Reply with JSON only: {"slots": {"<slot>": {"hero": ["<id>", "<id>", "<id>"], "<part>": "<id>", ..., "why": "one short reason"}}}.`,
    user: `Emails and the ids each part may use (parts with one option are fixed and left out):\n\n${lines.join('\n\n')}`,
  };
}

// keep only picks that are in that slot's allowed list
export function validatePicks(raw, options) {
  const force = {}; const rejected = []; const why = {}; const ranked = {};
  const slots = (raw && raw.slots) || {};
  for (const [slot, picks] of Object.entries(slots)) {
    if (!options[slot] || !picks || typeof picks !== 'object') { rejected.push(`${slot}: unknown slot`); continue; }
    for (let [part, id] of Object.entries(picks)) {
      if (part === 'why') { why[slot] = String(id).slice(0, 160); continue; }
      const allowed = options[slot][part];
      if (!allowed) { rejected.push(`${slot}.${part}: not a part`); continue; }
      if (Array.isArray(id)) {
        const ok = id.filter((x) => allowed.includes(x)); id.filter((x) => !allowed.includes(x)).forEach((x) => rejected.push(`${slot}.${part}: "${x}" not available`));
        if (!ok.length) continue;
        (ranked[slot] = ranked[slot] || {})[part] = ok; id = ok[0];
      }
      if (!allowed.includes(id)) { rejected.push(`${slot}.${part}: "${id}" not available`); continue; }
      (force[slot] = force[slot] || {})[part] = part === 'mode' && id === 'as-is' ? '' : id;
    }
  }
  if (force['welcome-1']) delete force['welcome-1']; // the opener keeps its proven layout
  delete ranked['welcome-1'];
  return { force, rejected, why, ranked };
}

// one OpenRouter call; returns { ok, force, rejected, why, model, cost, error }
export async function directLayouts(env, { plans, options, brand, style, siteNotes, history = [], siteImage = null, fetchImpl = fetch, timeoutMs = 60000 }) {
  const model = (env && env.DIRECTOR_MODEL) || DIRECTOR_MODEL;
  if (!env || !env.OPENROUTER_API_KEY) return { ok: false, error: 'no OpenRouter key', force: {}, rejected: [], why: {}, model, cost: 0 };
  const { system, user } = directorPrompt({ plans, options, brand, style, siteNotes, history, hasSiteImage: !!(siteImage && siteImage.b64) });
  // t56: the brand's homepage screenshot goes with the prompt so the picks match the real site
  const userContent = siteImage && siteImage.b64 ? [{ type: 'text', text: user }, { type: 'image_url', image_url: { url: `data:${siteImage.mime || 'image/jpeg'};base64,${siteImage.b64}` } }] : user;
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetchImpl('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST', signal: ctl.signal,
      headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, temperature: 0.4, max_tokens: 4000, response_format: { type: 'json_object' }, usage: { include: true }, messages: [{ role: 'system', content: system }, { role: 'user', content: userContent }] }),
    });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j) return { ok: false, error: `OpenRouter ${r.status}`, force: {}, ranked: {}, rejected: [], why: {}, model, cost: 0 };
    const u = j.usage || {};
    const pr = PRICE[model];
    const cost = typeof u.cost === 'number' ? u.cost : pr ? ((u.prompt_tokens || 0) * pr.in + (u.completion_tokens || 0) * pr.out) / 1e6 : 0;
    const text = String((j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '');
    let raw = null; try { raw = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, '')); } catch (e) { const m = text.match(/\{[\s\S]*\}/); if (m) { try { raw = JSON.parse(m[0]); } catch (e2) { } } }
    if (!raw) return { ok: false, error: 'reply was not JSON', force: {}, rejected: [], why: {}, model, cost };
    return { ok: true, ...validatePicks(raw, options), model, cost };
  } catch (e) {
    return { ok: false, error: String(e && e.message || e).slice(0, 120), force: {}, rejected: [], why: {}, model, cost: 0 };
  } finally { clearTimeout(tm); }
}
