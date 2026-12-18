// Theme-specific monthly campaign emails. Same locked visual system as welcome-v5
// (600px @ 2x, immersive heroes, seam-safe waves, edge-to-edge cards, type floors)
// but every send is designed around its own theme, with real products woven in.
import { esc } from './util.js';
import { palOf, productsOf, reviewsOf, uniqueLifestyle, lifestyle, productHero, founderPhoto, titleCase, headlineHtml, h2, clipText, wave, css, announcement, logoImg, secCta, portrait, bridge, productRows, reviewBlock, vocab, reviewBridgeTitle, offerClose, foot, safeHeroFor, FOOT_EDGES, isCutoutAsset, typeHero, heroAllowsPhoto, withSignature, stars } from './welcome-v5.js';
import { signatureModuleHtml } from './variation.js';
import { letterParagraphs } from './copy-guard.js';

export const LAYOUTS = [
  'product-spotlight', 'recipe-howto', 'reviews', 'gift-guide', 'comparison',
  'myth-faq', 'refill', 'seasonal', 'founder-pick', 'bestseller',
  'pairing', 'sale-hero', 'urgency', 'edu-infographic', 'community',
];

export function suggestLayout(camp = {}) {
  const s = `${camp.theme || ''} ${camp.angle || ''} ${camp.tag || ''} ${camp.layout || ''}`.toLowerCase();
  const hit = (re, layout) => (re.test(s) ? layout : null);
  return (
    hit(/\bgift card\b|instant gift/, 'sale-hero') ||
    hit(/gift guide|stocking|who you're buying|for everyone on the list|gifts sorted/, 'gift-guide') ||
    hit(/hanukkah|latke|holiday host|hosting|recipe|how to cook|how it's used|solstice|routine|winter/, 'recipe-howto') ||
    hit(/in their words|review|social proof|customer love|what people/, 'reviews') ||
    hit(/vs\.|versus|compar|how we're different|usual option/, 'comparison') ||
    hit(/myth|faq|your questions|buster|people get wrong/, 'myth-faq') ||
    hit(/refill|restock|replenish|running low|stock up|subscribe/, 'refill') ||
    hit(/founder|why we started|behind the brand|behind the scenes|thank you|love letter|meet the team/, 'founder-pick') ||
    hit(/best seller|bestseller|spotlight|why people reorder/, 'bestseller') ||
    hit(/pair|bundle and save|build your routine/, 'pairing') ||
    hit(/last chance|cutoff|last day|ends|final|super saturday|last-minute|ship/, 'urgency') ||
    hit(/sale|cyber|green monday|flash|presidents|weekend offer|giving tuesday/, 'sale-hero') ||
    hit(/how it's made|how its made|process|ingredient|made of|label/, 'edu-infographic') ||
    hit(/giving tuesday|give-back|values|why we exist|community/, 'community') ||
    hit(/holiday|christmas|new year|season|thanksgiving|boxing|valentine|spring|summer/, 'seasonal') ||
    (LAYOUTS.includes(camp.layout) ? camp.layout : 'product-spotlight')
  );
}

export function rotateLayouts(campaigns) {
  let prev = null;
  return (campaigns || []).map((c, i) => {
    let layout = suggestLayout(c);
    if (layout === prev) layout = LAYOUTS[(LAYOUTS.indexOf(layout) + 1 + i) % LAYOUTS.length];
    prev = layout;
    return { ...c, layout };
  });
}

const extraCss = `
  .v5 .camp-kicker{text-align:center}
  .v5 .tiers{display:grid;gap:18px;margin:8px 0 8px}
  .v5 .tier{background:rgba(255,255,255,.55);border:1px solid rgba(0,0,0,.08);border-radius:22px;padding:22px 22px 20px;text-align:left}
  .v5 .tier h3{font-size:28px;line-height:1.1;margin:0 0 8px;font-weight:400}
  .v5 .tier p{font-size:18px;line-height:1.45;margin:0}
  .v5 .myth{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:0 0 12px;text-align:left}
  .v5 .myth>div{border-radius:18px;padding:18px 16px}
  .v5 .myth .wrong{background:rgba(255,255,255,.08);opacity:.9}
  .v5 .myth .right{background:rgba(255,255,255,.16)}
  .v5 .myth .lbl{font-size:13px;letter-spacing:.12em;text-transform:uppercase;font-weight:700;margin:0 0 8px;opacity:.8}
  .v5 .myth p{font-size:18px;line-height:1.4;margin:0}
  .v5 .ship-bar{text-align:center;padding:14px 28px;font-size:14px;letter-spacing:.12em;text-transform:uppercase;font-weight:700}
  .v5 .pairs{display:grid;gap:14px;margin:4px 0 8px}
  .v5 .pair{display:flex;align-items:flex-start;gap:16px;text-align:left;padding:16px 0;border-top:1px solid rgba(0,0,0,.12)}
  .v5 .pair:first-child{border-top:0;padding-top:0}
  .v5 .pair .mark{flex:0 0 46px;font-size:32px;line-height:1;font-style:italic}
  .v5 .pair h3{font-size:26px;line-height:1.1;margin:0 0 6px;font-weight:400}
  .v5 .pair p{font-size:18px;line-height:1.45;margin:0}
`;

function isPromo(camp) {
  if (camp.promo === true) return true;
  if (camp.promo === false) return false;
  return /sale-hero|urgency|sale-banner/.test(camp.layout || '');
}

function campHero(t, pal, offer, { src, alt, kicker, headline, sub, cta, position, promo }) {
  if (!heroAllowsPhoto(t, src)) return typeHero(t, pal, offer, { kicker, headline, sub, cta, promo, seed: String(alt || kicker || '').length });
  const offerBlock = promo
    ? `<div class="hero-offer"><div class="code-row"><span class="code-label">Use code</span><span class="code-pill">${esc(offer.code)}</span></div><a class="cta" href="${esc(t.url || '#')}">${esc(cta)}</a></div>`
    : `<div class="hero-offer"><a class="cta" href="${esc(t.url || '#')}">${esc(cta)}</a></div>`;
  const safe = src && String(src) ? src : '';
  return `<div class="photo-hero${safe ? '' : ' mood-only'}">
    ${safe ? `<img class="photo-hero-img" src="${esc(safe)}" alt="${esc(alt || '')}" style="object-position:${position || '50% 28%'}">` : '<div class="photo-hero-mood" aria-hidden="true"></div>'}
    <div class="photo-hero-scrim-top"></div>
    <div class="photo-hero-scrim-bottom"></div>
    <div class="photo-hero-content">
      ${promo ? announcement(offer) : ''}
      ${logoImg(t, pal, 'forest')}
      ${kicker ? `<div class="kicker">${esc(kicker)}</div>` : ''}
      <h1 class="display">${headline}</h1>
      ${sub ? `<p class="subhead">${esc(sub)}</p>` : ''}
      ${offerBlock}
    </div>
  </div>`;
}

function campHead(t, pal, offer, { onDark, kicker, headline, sub, cta, promo }) {
  const wrap = onDark ? 'dark-head' : 'light-head';
  const offerBlock = promo
    ? `<div class="hero-offer"><div class="code-row"><span class="code-label">Use code</span><span class="code-pill">${esc(offer.code)}</span></div><a class="cta" href="${esc(t.url || '#')}">${esc(cta)}</a></div>`
    : `<div class="hero-offer"><a class="cta" href="${esc(t.url || '#')}">${esc(cta)}</a></div>`;
  return `<div class="${wrap}">
    ${promo ? announcement(offer) : ''}
    ${logoImg(t, pal, onDark ? 'cream' : 'forest')}
    ${kicker ? `<div class="kicker">${esc(kicker)}</div>` : ''}
    <h1 class="display">${headline}</h1>
    ${sub ? `<p class="subhead">${esc(sub)}</p>` : ''}
    ${offerBlock}
  </div>`;
}

function heroSrc(t, index, preferred) {
  const pool = uniqueLifestyle(t);
  // Prefer a unique lifestyle scene; only use a product still when the layout asked for one and no lifestyle remains.
  if (pool.length) return pool[(index || 0) % pool.length];
  if (preferred && !isCutoutAsset(t, preferred)) return preferred;
  return safeHeroFor(t, 'lifestyle');
}

function normTitle(s) {
  return String(s || '').toLowerCase().replace(/[“”"']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}
function productScore(title, name) {
  const t = normTitle(title), n = normTitle(name);
  if (!t || !n) return 0;
  if (t === n) return 200;
  if (t.includes(n)) return 120 + n.length;
  if (n.includes(t) && t.length >= 8) return 90 + t.length;
  const tw = t.split(' ').filter(w => w.length > 2);
  const nw = n.split(' ').filter(w => w.length > 2);
  if (!nw.length) return 0;
  const hits = nw.filter(w => tw.includes(w));
  if (!hits.length) return 0;
  const ratio = hits.length / nw.length;
  if (ratio < 0.5) return 15 + hits.length * 5; // weak single-token hit, e.g. "Drizzle" vs a Glass duo name
  return 40 + hits.length * 20 + ratio * 20 + Math.min(t.length, n.length);
}
function pickProducts(t, names, limit = 3) {
  const all = productsOf(t);
  const found = [];
  for (const name of names || []) {
    if (!name) continue;
    let best = null, bestScore = 0;
    for (const p of all) {
      if (found.includes(p)) continue;
      const s = productScore(p.title, name);
      if (s > bestScore) { bestScore = s; best = p; }
    }
    if (best && bestScore >= 40 && !found.includes(best)) found.push(best);
  }
  for (const p of all) if (found.length < limit && !found.includes(p)) found.push(p);
  return found.slice(0, limit);
}

function rowsFor(t, pal, camp, limit = 3) {
  const picked = pickProducts(t, camp.products, limit);
  if (!picked.length) return productRows(t, pal, limit);
  return picked.map((p, i) => {
    const gift = (camp.gifts || []).filter(g => g && (g.product || g.title)).sort((a, b) => productScore(p.title, b.product || b.title) - productScore(p.title, a.product || a.title))[0];
    const giftOk = gift && productScore(p.title, gift.product || gift.title) >= 40 ? gift : null;
    const blurb = giftOk?.body || p.description;
    return `<div class="use${i % 2 ? ' reverse' : ''}">
      <div class="shot"><img src="${esc(p.image)}" alt="${esc(p.title)}"></div>
      <div>
        <div class="eyebrow">${esc(titleCase(giftOk?.for || p.type || 'Featured'))}</div>
        <h3>${esc(p.title)}</h3>
        <p>${esc(clipText(blurb, 240) || p.title)}</p>
        <a class="cta" href="${esc(p.url || t.url || '#')}">Shop now</a>
      </div>
    </div>`;
  }).join('');
}

function stepsCard(steps, heading, kicker) {
  const items = (steps || []).filter(s => s && (s.title || s.body)).slice(0, 5);
  if (!items.length) return '';
  return `<div class="kicker">${esc(kicker || 'The Steps')}</div><h2>${heading}</h2>
    <div class="steps">${items.map((s, i) => `<div class="step"><div class="num">${String(i + 1).padStart(2, '0')}</div><div><h3>${esc(titleCase(s.title || 'Step'))}</h3><p>${esc(s.body || '')}</p></div></div>`).join('')}</div>`;
}

function giftTiers(camp) {
  const gifts = (camp.gifts || []).filter(g => g && (g.title || g.for || g.body)).slice(0, 4);
  if (!gifts.length) return '';
  return `<div class="tiers">${gifts.map(g => `<div class="tier">
    ${g.for ? `<div class="eyebrow">${esc(titleCase(g.for))}</div>` : ''}
    <h3>${esc(titleCase(g.title || g.product || 'A Thoughtful Pick'))}</h3>
    ${g.body ? `<p>${esc(g.body)}</p>` : ''}
  </div>`).join('')}</div>`;
}

function compareTable(t, rows) {
  const list = (rows || []).filter(r => r && (r.them || r.us)).slice(0, 5);
  if (!list.length) return '';
  return `<div class="compare">
    <div class="cmp-head"><div>The Usual Option</div><div>${esc(t.name)}</div></div>
    ${list.map(r => `<div class="cmp-row"><div>${esc(r.them || 'The usual option')}</div><div>${esc(r.us || '')}</div></div>`).join('')}
  </div>`;
}

function mythCards(myths) {
  const list = (myths || []).filter(m => m && (m.myth || m.fact)).slice(0, 4);
  if (!list.length) return '';
  return list.map(m => `<div class="myth">
    <div class="wrong"><div class="lbl">The Myth</div><p>${esc(m.myth || '')}</p></div>
    <div class="right"><div class="lbl">The Fact</div><p>${esc(m.fact || '')}</p></div>
  </div>`).join('');
}

function smsThread(t, faqs) {
  const list = (faqs || []).filter(f => f && (f.q || f.a)).slice(0, 4);
  if (!list.length) return '';
  return `<div class="thread"><div class="thread-top">Texts with ${esc(t.name)}</div>${list.map(f => `<div class="bubble in">${esc(f.q)}</div><div class="bubble out">${esc(f.a)}</div>`).join('')}</div>`;
}

function pairCards(items) {
  const list = (items || []).filter(x => x && (x.title || x.body)).slice(0, 4);
  if (!list.length) return '';
  return `<div class="pairs">${list.map((s, i) => `<div class="pair"><div class="mark">${String(i + 1).padStart(2, '0')}</div><div><h3>${esc(titleCase(s.title || s.for || 'Pairing'))}</h3><p>${esc(s.body || '')}</p></div></div>`).join('')}</div>`;
}

function closeOrShop(t, pal, offer, cta, promo, heading) {
  if (promo) return offerClose(t, pal, offer, cta, heading);
  return `<div class="close-wrap"><div class="offer">
    <h2>${h2(heading || 'Ready When You Are.')}</h2>
    <a class="cta" href="${esc(t.url || '#')}">${esc(cta || 'Shop now')}</a>
  </div></div>`;
}

function themeBits(camp, offer, t) {
  const promo = isPromo(camp);
  const cta = camp.cta || (promo ? `Shop ${offer.phrase}` : 'Shop now');
  const headline = headlineHtml(camp.headline, camp.theme || t.name);
  const sub = camp.sub || camp.angle || '';
  const kicker = camp.kicker || camp.theme || 'This Month';
  const story = camp.story || (typeof camp.body === 'string' ? camp.body : '');
  return { promo, cta, headline, sub, kicker, story };
}

const layouts = {
  'product-spotlight'(t, pal, offer, camp, i) {
    const b = themeBits(camp, offer, t);
    const src = heroSrc(t, i, pickProducts(t, camp.products, 1)[0]?.image);
    return campHero(t, pal, offer, { src, alt: camp.theme, kicker: b.kicker, headline: b.headline, sub: b.sub, cta: b.cta, promo: b.promo, position: '50% 30%' }) +
      bridge(headlineHtml(null, camp.theme || 'A Closer Look.'), b.story) +
      wave(pal.tint, 'down', pal.cream) +
      `<div class="sec on-tint"><div class="kicker">The Product</div><h2>${h2(camp.section_title || 'Why This One Earns A Spot')}</h2>${rowsFor(t, pal, camp, 2)}${secCta(t, b.cta)}</div>` +
      wave(pal.cream, 'down', pal.tint) +
      `<div class="halftone">${reviewBlock(t, pal, i, 2, 'What People Notice', 'From Customers')}${secCta(t, b.cta)}</div>` +
      closeOrShop(t, pal, offer, b.cta, b.promo) + foot(t, pal, offer, FOOT_EDGES[(i || 0) % FOOT_EDGES.length]);
  },

  'recipe-howto'(t, pal, offer, camp, i) {
    const b = themeBits(camp, offer, t);
    const steps = camp.steps || camp.bullets?.map(x => typeof x === 'string' ? { title: x, body: '' } : x);
    return campHero(t, pal, offer, { src: heroSrc(t, i), alt: camp.theme, kicker: b.kicker, headline: b.headline, sub: b.sub, cta: b.cta, promo: b.promo, position: '50% 55%' }) +
      bridge(headlineHtml(null, camp.bridge_title || vocab(t).firstStep), b.story) +
      (stepsCard(steps) ? (wave(pal.dark, 'down', pal.cream) +
      `<div class="sec on-dark" style="text-align:center">${stepsCard(steps, headlineHtml(null, camp.section_title || 'How To Make It.'), 'The Method')}${secCta(t, b.cta)}</div>` +
      wave(pal.tint, 'down', pal.dark)) : (wave(pal.tint, 'down', pal.cream))) +
      `<div class="sec on-tint"><div class="kicker">What To Reach For</div><h2>${h2(vocab(t).reachHead)}</h2>${rowsFor(t, pal, camp, 2)}</div>` +
      wave(pal.cream, 'down', pal.tint) +
      `<div class="halftone">${reviewBlock(t, pal, i, 2, vocab(t).proofHead, vocab(t).proofKicker)}${secCta(t, b.cta)}</div>` +
      closeOrShop(t, pal, offer, b.cta, b.promo) + foot(t, pal, offer, FOOT_EDGES[(i || 0) % FOOT_EDGES.length]);
  },

  reviews(t, pal, offer, camp, i) {
    const b = themeBits(camp, offer, t);
    const stats = t.review_stats || {};
    const avg = stats.average ? Number(stats.average).toFixed(1) : '';
    const count = stats.count ? Number(stats.count).toLocaleString('en-US') : '';
    const stat = (avg && count) ? `<div class="stat">${esc(avg)} average · ${esc(count)} reviews</div>` : '';
    return campHero(t, pal, offer, { src: heroSrc(t, i), alt: 'Customer love', kicker: b.kicker, headline: b.headline, sub: b.sub, cta: b.cta, promo: b.promo, position: '50% 40%' }) +
      `<div class="bridge">${stat}<h2>${h2(camp.bridge_title || reviewBridgeTitle(t))}</h2>${b.story ? `<p>${esc(b.story)}</p>` : ''}</div>` +
      wave(pal.tint, 'down', pal.cream) +
      `<div class="halftone">${reviewBlock(t, pal, i, 4, camp.section_title || "In Their Words", 'Community Love')}${secCta(t, b.cta)}</div>` +
      wave(pal.cream, 'down', pal.tint) +
      `<div class="sec on-cream"><div class="kicker">Shop What They Bought</div><h2>${h2('The Products Behind The Notes')}</h2>${rowsFor(t, pal, camp, 2)}</div>` +
      closeOrShop(t, pal, offer, b.cta, b.promo) + foot(t, pal, offer, FOOT_EDGES[(i || 0) % FOOT_EDGES.length]);
  },

  'gift-guide'(t, pal, offer, camp, i) {
    const b = themeBits(camp, offer, t);
    const tiers = giftTiers(camp);
    return campHero(t, pal, offer, { src: heroSrc(t, i), alt: camp.theme, kicker: b.kicker, headline: b.headline, sub: b.sub, cta: b.cta, promo: b.promo, position: '50% 35%' }) +
      bridge(headlineHtml(null, camp.bridge_title || 'Sorted By Who You Are Buying For.'), b.story) +
      wave(pal.tint, 'down', pal.cream) +
      `<div class="sec on-tint"><div class="kicker">The Guide</div><h2>${h2(camp.section_title || 'Picks For Every Person On The List')}</h2>${tiers || ''}${rowsFor(t, pal, camp, 3)}${secCta(t, b.cta)}</div>` +
      wave(pal.cream, 'down', pal.tint) +
      `<div class="halftone">${reviewBlock(t, pal, i, 2, 'Gifts They Actually Used', 'From Customers')}${secCta(t, b.cta)}</div>` +
      closeOrShop(t, pal, offer, b.cta, b.promo) + foot(t, pal, offer, FOOT_EDGES[(i || 0) % FOOT_EDGES.length]);
  },

  comparison(t, pal, offer, camp, i) {
    const b = themeBits(camp, offer, t);
    const rows = camp.compare || camp.points?.map(p => ({ them: p.them, us: p.us || p.body || p.title }));
    return campHero(t, pal, offer, { src: heroSrc(t, i, productHero(t)), alt: camp.theme, kicker: b.kicker, headline: b.headline, sub: b.sub, cta: b.cta, promo: b.promo, position: '50% 40%' }) +
      bridge(headlineHtml(null, camp.bridge_title || 'A Short Story About The Difference.'), b.story) +
      wave(pal.dark, 'down', pal.cream) +
      `<div class="sec on-dark" style="text-align:center"><div class="kicker">Side By Side</div><h2>${h2(camp.section_title || 'The Usual Option, Then Ours')}</h2>${compareTable(t, rows)}${secCta(t, b.cta)}</div>` +
      wave(pal.tint, 'down', pal.dark) +
      `<div class="sec on-tint"><div class="kicker">Start Here</div><h2>${h2(vocab(t).insteadHead)}</h2>${rowsFor(t, pal, camp, 2)}</div>` +
      closeOrShop(t, pal, offer, b.cta, b.promo) + foot(t, pal, offer, FOOT_EDGES[(i || 0) % FOOT_EDGES.length]);
  },

  'myth-faq'(t, pal, offer, camp, i) {
    const b = themeBits(camp, offer, t);
    const myths = mythCards(camp.myths);
    const thread = smsThread(t, camp.faqs);
    const mid = myths || thread || stepsCard(camp.steps, headlineHtml(null, 'A Few Straight Answers.'), 'The Questions');
    return campHero(t, pal, offer, { src: heroSrc(t, i), alt: camp.theme, kicker: b.kicker, headline: b.headline, sub: b.sub, cta: b.cta, promo: b.promo, position: '50% 25%' }) +
      bridge(headlineHtml(null, camp.bridge_title || "Let's Clear This Up."), b.story) +
      wave(pal.dark, 'down', pal.cream) +
      `<div class="sec on-dark" style="text-align:center"><div class="kicker">${esc(myths ? 'Myth Vs Fact' : 'The Questions People Ask')}</div><h2>${headlineHtml(null, camp.section_title || 'A Few Straight Answers.')}</h2>${mid}${secCta(t, b.cta)}</div>` +
      wave(pal.tint, 'down', pal.dark) +
      `<div class="sec on-tint"><div class="kicker">Worth Reaching For</div><h2>${h2('Products This Settles')}</h2>${rowsFor(t, pal, camp, 2)}</div>` +
      closeOrShop(t, pal, offer, b.cta, b.promo) + foot(t, pal, offer, FOOT_EDGES[(i || 0) % FOOT_EDGES.length]);
  },

  refill(t, pal, offer, camp, i) {
    const b = themeBits(camp, offer, t);
    return campHero(t, pal, offer, { src: heroSrc(t, i, pickProducts(t, camp.products, 1)[0]?.image), alt: camp.theme, kicker: b.kicker, headline: b.headline, sub: b.sub, cta: b.cta, promo: b.promo, position: '50% 45%' }) +
      bridge(headlineHtml(null, camp.bridge_title || 'Before You Run Out.'), b.story) +
      wave(pal.tint, 'down', pal.cream) +
      `<div class="sec on-tint"><div class="kicker">Refill Time</div><h2>${h2(camp.section_title || 'Keep The Good Stuff Close')}</h2>${rowsFor(t, pal, camp, 3)}${secCta(t, b.cta)}</div>` +
      wave(pal.cream, 'down', pal.tint) +
      `<div class="halftone">${reviewBlock(t, pal, i, 2, 'Why People Reorder', 'From Customers')}${secCta(t, b.cta)}</div>` +
      closeOrShop(t, pal, offer, b.cta, b.promo) + foot(t, pal, offer, FOOT_EDGES[(i || 0) % FOOT_EDGES.length]);
  },

  seasonal(t, pal, offer, camp, i) {
    const b = themeBits(camp, offer, t);
    const mid = stepsCard(camp.steps, headlineHtml(null, camp.section_title || vocab(t).hostHead), vocab(t).hostKicker) || giftTiers(camp)
      || `<div class="kicker">${esc(b.kicker)}</div><h2>${h2(camp.section_title || vocab(t).partOf)}</h2>`;
    return campHero(t, pal, offer, { src: heroSrc(t, i), alt: camp.theme, kicker: b.kicker, headline: b.headline, sub: b.sub, cta: b.cta, promo: b.promo, position: '50% 50%' }) +
      bridge(headlineHtml(null, camp.bridge_title || 'A Season With A Point Of View.'), b.story) +
      wave(pal.dark, 'down', pal.cream) +
      `<div class="sec on-dark" style="text-align:center">${mid}${secCta(t, b.cta)}</div>` +
      wave(pal.tint, 'down', pal.dark) +
      `<div class="sec on-tint"><div class="kicker">The Lineup</div><h2>${h2('What Belongs In This Moment')}</h2>${rowsFor(t, pal, camp, 3)}</div>` +
      closeOrShop(t, pal, offer, b.cta, b.promo) + foot(t, pal, offer, FOOT_EDGES[(i || 0) % FOOT_EDGES.length]);
  },

  'founder-pick'(t, pal, offer, camp, i) {
    const b = themeBits(camp, offer, t);
    const founder = t.founder || {};
    const name = camp.founder_name || founder.name || t.name;
    const title = camp.founder_title || founder.title || 'Founder';
    const paras = letterParagraphs(t, { ...camp, story: b.story, body: (Array.isArray(camp.body) && camp.body.length ? camp.body : [b.story, founder.story].filter(Boolean)) }, 'founder-pick');
    return campHead(t, pal, offer, { onDark: false, kicker: b.kicker, headline: b.headline, sub: b.sub, cta: b.cta, promo: b.promo }) +
      portrait(founderPhoto(t), name) +
      `<div class="letter"><p class="hello">Hey,</p>${paras.map(p => `<p>${esc(p)}</p>`).join('')}
        <p class="who" style="margin-top:8px">${esc(name)}</p><p class="role">${esc(title)}, ${esc(t.name)}</p>${secCta(t, b.cta)}</div>` +
      wave(pal.tint, 'down', pal.cream) +
      `<div class="sec on-tint"><div class="kicker">Founder Picks</div><h2>${h2(camp.section_title || 'What I Would Send')}</h2>${rowsFor(t, pal, camp, 2)}</div>` +
      closeOrShop(t, pal, offer, b.cta, b.promo) + foot(t, pal, offer, FOOT_EDGES[(i || 0) % FOOT_EDGES.length]);
  },

  bestseller(t, pal, offer, camp, i) {
    const b = themeBits(camp, offer, t);
    return campHero(t, pal, offer, { src: heroSrc(t, i, productHero(t)), alt: camp.theme, kicker: b.kicker, headline: b.headline, sub: b.sub, cta: b.cta, promo: b.promo, position: '50% 40%' }) +
      bridge(headlineHtml(null, camp.bridge_title || 'Start With What People Already Love.'), b.story) +
      wave(pal.tint, 'down', pal.cream) +
      `<div class="sec on-tint"><div class="kicker">The Favorites</div><h2>${h2(camp.section_title || 'Why These Get Reordered')}</h2>${rowsFor(t, pal, camp, 3)}${secCta(t, b.cta)}</div>` +
      wave(pal.cream, 'down', pal.tint) +
      `<div class="halftone">${reviewBlock(t, pal, i, 3, 'The Word On The Favorites', 'From Customers')}${secCta(t, b.cta)}</div>` +
      closeOrShop(t, pal, offer, b.cta, b.promo) + foot(t, pal, offer, FOOT_EDGES[(i || 0) % FOOT_EDGES.length]);
  },

  pairing(t, pal, offer, camp, i) {
    const b = themeBits(camp, offer, t);
    const pairs = pairCards(camp.steps || camp.gifts || camp.bullets?.map(x => typeof x === 'string' ? { title: x, body: '' } : x));
    return campHero(t, pal, offer, { src: heroSrc(t, i), alt: camp.theme, kicker: b.kicker, headline: b.headline, sub: b.sub, cta: b.cta, promo: b.promo, position: '50% 42%' }) +
      bridge(headlineHtml(null, camp.bridge_title || 'A Simple Way To Pair It.'), b.story) +
      wave(pal.tint, 'down', pal.cream) +
      `<div class="sec on-tint"><div class="kicker">The Pairings</div><h2>${h2(camp.section_title || 'What Goes With What')}</h2>${pairs}${rowsFor(t, pal, camp, 2)}${secCta(t, b.cta)}</div>` +
      closeOrShop(t, pal, offer, b.cta, b.promo) + foot(t, pal, offer, FOOT_EDGES[(i || 0) % FOOT_EDGES.length]);
  },

  'sale-hero'(t, pal, offer, camp, i) {
    const b = themeBits({ ...camp, promo: camp.promo !== false }, offer, t);
    return campHero(t, pal, offer, { src: heroSrc(t, i), alt: camp.theme, kicker: b.kicker, headline: b.headline, sub: b.sub, cta: b.cta, promo: true, position: '50% 28%' }) +
      bridge(headlineHtml(null, camp.bridge_title || 'A Reason To Shop This Week.'), b.story) +
      wave(pal.tint, 'down', pal.cream) +
      `<div class="sec on-tint"><div class="kicker">Shop The Moment</div><h2>${h2(camp.section_title || 'What To Put In The Cart')}</h2>${rowsFor(t, pal, camp, 3)}${secCta(t, b.cta)}</div>` +
      closeOrShop(t, pal, offer, b.cta, true) + foot(t, pal, offer, FOOT_EDGES[(i || 0) % FOOT_EDGES.length]);
  },

  urgency(t, pal, offer, camp, i) {
    const b = themeBits({ ...camp, promo: camp.promo !== false }, offer, t);
    const bar = camp.deadline || camp.angle
      ? `<div class="ship-bar" style="background:${pal.dark};color:${pal.onDark}">${esc(camp.deadline || camp.angle)}</div>`
      : '';
    return bar + campHero(t, pal, offer, { src: heroSrc(t, i), alt: camp.theme, kicker: b.kicker, headline: b.headline, sub: b.sub, cta: b.cta, promo: true, position: '50% 32%' }) +
      bridge(headlineHtml(null, camp.bridge_title || 'If You Need It There In Time.'), b.story) +
      wave(pal.tint, 'down', pal.cream) +
      `<div class="sec on-tint"><div class="kicker">Worth Sending</div><h2>${h2(camp.section_title || 'Order These With Time To Spare')}</h2>${rowsFor(t, pal, camp, 3)}${secCta(t, b.cta)}</div>` +
      closeOrShop(t, pal, offer, b.cta, true, camp.close_title || 'This Window Will Close.') + foot(t, pal, offer, FOOT_EDGES[(i || 0) % FOOT_EDGES.length]);
  },

  'edu-infographic'(t, pal, offer, camp, i) {
    const b = themeBits(camp, offer, t);
    const steps = camp.steps || camp.bullets?.map(x => typeof x === 'string' ? { title: x, body: '' } : x);
    return campHero(t, pal, offer, { src: heroSrc(t, i), alt: camp.theme, kicker: b.kicker, headline: b.headline, sub: b.sub, cta: b.cta, promo: b.promo, position: '50% 48%' }) +
      bridge(headlineHtml(null, camp.bridge_title || 'A Little More About How It Gets Here.'), b.story) +
      wave(pal.dark, 'down', pal.cream) +
      `<div class="sec on-dark" style="text-align:center">${stepsCard(steps, headlineHtml(null, camp.section_title || 'How It Comes Together.'), 'The Process')}${secCta(t, b.cta)}</div>` +
      wave(pal.tint, 'down', pal.dark) +
      `<div class="sec on-tint"><div class="kicker">Taste The Difference</div><h2>${h2('The Products This Explains')}</h2>${rowsFor(t, pal, camp, 2)}</div>` +
      closeOrShop(t, pal, offer, b.cta, b.promo) + foot(t, pal, offer, FOOT_EDGES[(i || 0) % FOOT_EDGES.length]);
  },

  community(t, pal, offer, camp, i) {
    const b = themeBits(camp, offer, t);
    const founder = t.founder || {};
    const hasPhoto = !!(founderPhoto(t));
    const head = hasPhoto
      ? campHead(t, pal, offer, { onDark: false, kicker: b.kicker, headline: b.headline, sub: b.sub, cta: b.cta, promo: b.promo }) + portrait(founderPhoto(t), founder.name || t.name)
      : campHero(t, pal, offer, { src: heroSrc(t, i), alt: camp.theme, kicker: b.kicker, headline: b.headline, sub: b.sub, cta: b.cta, promo: b.promo, position: '50% 35%' });
    return head +
      `<div class="letter">${b.story ? `<p>${esc(b.story)}</p>` : ''}${(Array.isArray(camp.body) ? camp.body : []).slice(0, 3).map(p => `<p>${esc(p)}</p>`).join('')}${secCta(t, b.cta)}</div>` +
      wave(pal.tint, 'down', pal.cream) +
      `<div class="sec on-tint"><div class="kicker">A Place To Start</div><h2>${h2(camp.section_title || 'Products That Carry This')}</h2>${rowsFor(t, pal, camp, 2)}</div>` +
      closeOrShop(t, pal, offer, b.cta, b.promo) + foot(t, pal, offer, FOOT_EDGES[(i || 0) % FOOT_EDGES.length]);
  },
};

export function campaignV2Html(t, offer, camp, index = 0) {
  const pal = palOf(t);
  const c = { ...(camp || {}) };
  c.layout = LAYOUTS.includes(c.layout) ? c.layout : suggestLayout(c);
  const render = layouts[c.layout] || layouts['product-spotlight'];
  const inner = render(t, pal, offer, c, index);
  const mod = (t._modules && t._modules.campaign && t._modules.campaign[index]) || null;
  const sig = mod ? signatureModuleHtml(mod, t, pal, offer, { flow: 'campaign', index, copy: c, esc, h2, stars, productsOf, usableReviews: () => reviewsOf(t) }) : '';
  return `<div class="v5 v5-camp v5-camp-${c.layout}${mod ? ' sig-' + mod.module : ''}">${css(t, pal)}<style>${extraCss}</style>${withSignature(inner, sig)}</div>`;
}
