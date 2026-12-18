// Email variation: every welcome email and campaign gets its own signature body module, chosen from
// layout and real content only (no AI images). Assignment is deterministic, filtered by what the brand's
// data can actually support, never repeats a neighbour in the same flow, balances use across the whole
// deliverable (8 welcome + 15 campaigns) and is stored in D1 (email_modules) so re-renders keep it.

export const MODULES = {
  'quote': { n: 1, label: 'Quote-forward (large real review)' },
  'spotlight': { n: 2, label: 'Single-product spotlight (oversized real photo)' },
  'founder-split': { n: 3, label: 'Split: product photo + founder line' },
  'value-strip': { n: 4, label: 'Icon / value strip in brand colours' },
  'editorial': { n: 5, label: 'Text-led editorial block (serif, no image)' },
  'use-case': { n: 6, label: 'Use-case framing from real photos at different angles' },
  'urgency': { n: 7, label: 'Offer-urgency / countdown' },
  'grid': { n: 8, label: 'Multi-product grid (detail-zoom when only one product)' },
};

// What fits each saved welcome theme (order = preference). W1 offer->products->reviews (no brand story),
// W2/W8 founder letters, W3 Why Choose Us (no SMS thread), W7 FAQ (SMS Q&A thread already in the body).
export const WELCOME_FIT = [
  ['grid', 'spotlight', 'value-strip', 'use-case'],          // W1 welcome + offer
  ['founder-split', 'editorial', 'spotlight'],               // W2 founder story
  ['value-strip', 'use-case', 'editorial', 'spotlight'],     // W3 why choose us
  ['use-case', 'spotlight', 'grid', 'value-strip'],          // W4 how it works
  ['quote', 'value-strip', 'editorial'],                     // W5 social proof
  ['grid', 'spotlight', 'use-case'],                         // W6 bestsellers
  ['urgency', 'editorial', 'value-strip'],                   // W7 FAQ / check-in
  ['urgency', 'founder-split', 'editorial'],                 // W8 founder last call
];
const ALL = Object.keys(MODULES);
export function campaignFit(camp = {}) {
  const promo = camp.promo === true || /sale-hero|urgency/.test(camp.layout || '');
  const by = {
    'reviews': ['quote', 'value-strip', 'editorial'],
    'founder-pick': ['founder-split', 'editorial', 'spotlight'],
    'gift-guide': ['grid', 'spotlight', 'use-case'],
    'bestseller': ['grid', 'spotlight', 'quote'],
    'product-spotlight': ['spotlight', 'use-case', 'quote', 'value-strip'],
    'edu-infographic': ['value-strip', 'use-case', 'editorial'],
    'comparison': ['value-strip', 'use-case', 'quote'],
    'myth-faq': ['editorial', 'value-strip', 'quote'],
    'recipe-howto': ['use-case', 'spotlight', 'editorial'],
    'seasonal': ['editorial', 'spotlight', 'grid', 'quote'],
    'community': ['quote', 'editorial', 'founder-split'],
    'pairing': ['grid', 'use-case', 'spotlight'],
    'refill': ['spotlight', 'urgency', 'value-strip'],
    'sale-hero': ['urgency', 'grid', 'spotlight'],
    'urgency': ['urgency', 'spotlight', 'quote'],
  }[camp.layout] || ['spotlight', 'editorial', 'grid', 'quote', 'value-strip', 'use-case'];
  const list = [...by, ...ALL.filter(m => !by.includes(m))];
  return promo ? list : list.filter(m => m !== 'urgency');
}

// ---------- real-data helpers ----------
const prods = (t) => (t.products || []).filter(p => p && !p.hidden && p.image && p.hero_ok !== false);
function cleanShots(t) {
  const ex = new Set((t.excluded_images || []).map(u => String(u).split('?')[0].toLowerCase()));
  return (u) => u && !ex.has(String(u).split('?')[0].toLowerCase()) && !/pdp[-_]?design|infographic|banner|badge|compar|size[-_]?guide|gift[-_]?card/i.test(String(u));
}
export function anglesFor(t) {
  // the same product photographed at different angles/variants (real gallery photos)
  const ok = cleanShots(t);
  for (const p of prods(t)) {
    const imgs = [...new Set([p.image, ...(p.images || [])])].filter(ok);
    if (imgs.length >= 2) return { product: p, images: imgs.slice(0, 3) };
  }
  return null;
}
export function variantLabel(url, product, brand) {
  const f = decodeURIComponent(String(url).split('?')[0].split('/').pop() || '').replace(/\.\w+$/, '').replace(/[_-][0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i, '').replace(/_\d+x\d+$/, '');
  const drop = new Set(`${brand || ''} ${product?.title || ''} ${product?.handle || ''} deodorant stick spray jar bar 2000x2000 box`.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));
  const words = f.replace(/([a-z])([A-Z])/g, '$1 $2').split(/[^A-Za-z0-9]+/).filter(w => w && !drop.has(w.toLowerCase()) && !/^\d+$/.test(w) && w.length > 1);
  return words.slice(0, 3).map(w => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ');
}
// brand claims straight from their own site text, e.g. "Aluminum Free, Paraben Free, Cruelty Free. Made in the U.S.A."
export function valuePoints(t) {
  const src = [t.description, t.tagline, ...(prods(t).slice(0, 4).map(p => p.description))].filter(Boolean).join('. ').replace(/U\.S\.A\.?/g, 'USA').replace(/U\.S\./g, 'US');
  const pts = [];
  const add = (x) => { const s = String(x).replace(/\s+/g, ' ').trim().replace(/^(and|with|is|are)\s+/i, ''); if (s.length < 5 || s.length > 32) return; const k = s.toLowerCase(); if (!pts.some(p => p.toLowerCase() === k)) pts.push(s.replace(/\b\w/g, c => c.toUpperCase())); };
  for (const m of src.matchAll(/\b((?:baking )?[A-Za-z]+)[- ]free\b(?!\s+(?:shipping|returns?|gifts?|trial|samples?|delivery))/gi)) if (!/^(the|a|our|us|ship|shipping|risk|stress|worry|hassle)$/i.test(m[1]) && !/^[A-Z]{2,}$/.test(m[1])) add(m[1] + ' Free');
  for (const m of src.matchAll(/\b(made in (?:the )?[A-Z]{2,3}|sweat[- ]tested(?: by athletes)?|dermatologist[- ]tested|vegan|plastic[- ]neutral|refillable|recyclable|backed by science|clinically (?:tested|proven))\b/gi)) add(m[1]);
  return pts.slice(0, 4);
}
// a first-person founder line that already exists on their site (never written for them)
export function founderLine(t, copy = {}) {
  if (copy.founder_line) return String(copy.founder_line);
  const pool = [t.about_text, t.founder?.story].filter(Boolean).join(' ');
  const quoted = pool.match(/[“"]([^”"]{30,160})[”"]/);
  if (quoted && /\bI\b|\bmy\b|\bme\b/.test(quoted[1])) return quoted[1].trim();
  for (const s of pool.split(/(?<=[.!?])\s+/)) {
    const x = s.trim();
    if (x.length >= 30 && x.length <= 150 && /^(I|I'm|I’m|My|When I|After)\b/.test(x)) return x;
  }
  return '';
}
export function editorialText(t) {
  const about = String(t.about_text || '').replace(/\s+/g, ' ').trim();
  const sentences = about.split(/(?<=[.!?])\s+/).filter((s, i, a) => a.indexOf(s) === i).filter(s => { const w = s.split(/\s+/); return w.filter(x => /^[A-Z0-9]/.test(x)).length / w.length < 0.45; }).filter(s => s.length > 25 && s.length < 220 && !/\$|cookie|newsletter|shop now|subscribe/i.test(s) && !/^(I|I'm|I’m|Hi|My|When I)\b/.test(s.trim()) && !/\bI\b|\bmy\b/.test(s) && !/\bceo\b|founder|^-|\s-[A-Z]/i.test(s));
  const head = t.tagline && t.tagline.length < 70 ? t.tagline : (sentences[0] && sentences[0].length < 70 ? sentences[0] : '');
  const body = sentences.filter(s => s !== head).slice(0, 2).join(' ') || (t.description && t.description !== head ? t.description : '');
  return head && body ? { head, body } : null;
}

export function eligibility(t, { offer, reviews } = {}) {
  const ps = prods(t);
  const revs = reviews || [];
  const mode = t.review_plan?.mode;
  return {
    'quote': mode !== 'skip' && revs.length > 0,
    'spotlight': ps.length > 0,
    'founder-split': ps.length > 0 && !!founderLine(t) && !!(t.founder?.name),
    'value-strip': valuePoints(t).length >= 3,
    'editorial': !!editorialText(t),
    'use-case': !!anglesFor(t),
    'urgency': !!(offer && offer.code),
    'grid': ps.length > 0, // >1 product = grid, 1 product = detail-zoom
  };
}

// ---------- deterministic assignment ----------
// rows: existing [{flow, position, module, locked}] from D1. Returns [{flow, position, module, variant, reason}]
export function planModules(t, { campaigns = [], offer, reviews, existing = [], welcomeCount = 8 } = {}) {
  const elig = eligibility(t, { offer, reviews });
  const counts = Object.fromEntries(ALL.map(m => [m, 0]));
  const out = [];
  const flows = [['welcome', Array.from({ length: welcomeCount }, (_, i) => WELCOME_FIT[i] || ALL)], ['campaign', campaigns.map(c => campaignFit(c))]];
  for (const [flow, fits] of flows) {
    let prev = null;
    fits.forEach((fit, pos) => {
      const locked = existing.find(r => r.flow === flow && r.position === pos && r.locked);
      const okList = fit.filter(m => elig[m]);
      const fallback = ALL.filter(m => elig[m]);
      let pool = okList.length ? okList : fallback;
      let why = okList.length ? 'theme fit + data' : 'no theme-fit module has data; any eligible module';
      if (locked && elig[locked.module] && locked.module !== prev) {
        prev = locked.module; counts[locked.module]++;
        out.push({ flow, position: pos, module: locked.module, variant: variantOf(locked.module, t), reason: 'kept (locked in DB)', eligible: pool });
        return;
      }
      const noRepeat = pool.filter(m => m !== prev);
      if (noRepeat.length) pool = noRepeat; else why += '; only option repeats neighbour';
      // least-used across the full deliverable first, then the theme's own preference order
      const pick = pool.slice().sort((a, b) => (counts[a] - counts[b]) || (fit.indexOf(a) < 0 ? 99 : fit.indexOf(a)) - (fit.indexOf(b) < 0 ? 99 : fit.indexOf(b)))[0] || 'editorial';
      counts[pick]++; prev = pick;
      const skipped = fit.filter(m => !elig[m]);
      out.push({ flow, position: pos, module: pick, variant: variantOf(pick, t), reason: why + (skipped.length ? ` (ineligible: ${skipped.join(', ')})` : ''), eligible: pool });
    });
  }
  return out;
}
function variantOf(m, t) { return m === 'grid' ? (prods(t).length > 1 ? 'grid' : 'detail-zoom') : m; }

export function noAdjacentRepeats(rows) {
  const by = {};
  for (const r of rows) (by[r.flow] = by[r.flow] || [])[r.position] = r.module;
  return Object.values(by).every(list => list.every((m, i) => i === 0 || m !== list[i - 1]));
}

// ---------- D1 ----------
export const MODULES_SQL = `CREATE TABLE IF NOT EXISTS email_modules (
  prospect_id TEXT NOT NULL,
  flow TEXT NOT NULL,
  position INTEGER NOT NULL,
  module TEXT NOT NULL,
  variant TEXT,
  reason TEXT,
  locked INTEGER NOT NULL DEFAULT 0,
  assigned_at TEXT NOT NULL,
  PRIMARY KEY (prospect_id, flow, position)
)`;
let tableReady = false;
export async function ensureModulesTable(env) {
  if (tableReady && !env.__test) return;
  await env.DB.prepare(MODULES_SQL).run();
  tableReady = true;
}
export async function readModules(env, prospectId) {
  await ensureModulesTable(env);
  const r = await env.DB.prepare('SELECT flow, position, module, variant, reason, locked FROM email_modules WHERE prospect_id=? ORDER BY flow, position').bind(prospectId).all();
  return (r.results || []).map(x => ({ ...x, position: Number(x.position), locked: !!Number(x.locked) }));
}
export async function assignModules(env, p, { offer, reviews } = {}) {
  const existing = await readModules(env, p.id);
  const rows = planModules(p.theme || {}, { campaigns: p.campaigns || [], offer, reviews, existing });
  const at = new Date().toISOString();
  const stmts = rows.map(r => env.DB.prepare('INSERT INTO email_modules (prospect_id, flow, position, module, variant, reason, locked, assigned_at) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(prospect_id, flow, position) DO UPDATE SET module=excluded.module, variant=excluded.variant, reason=excluded.reason, assigned_at=excluded.assigned_at')
    .bind(p.id, r.flow, r.position, r.module, r.variant, r.reason, existing.find(e => e.flow === r.flow && e.position === r.position && e.locked) ? 1 : 0, at));
  // drop campaign rows beyond the current calendar length
  stmts.push(env.DB.prepare('DELETE FROM email_modules WHERE prospect_id=? AND flow=? AND position>=?').bind(p.id, 'campaign', (p.campaigns || []).length));
  if (env.DB.batch) await env.DB.batch(stmts); else for (const s of stmts) await s.run();
  return rows;
}
export function modulesForTheme(rows) {
  const out = { welcome: [], campaign: [] };
  for (const r of rows || []) (out[r.flow] = out[r.flow] || [])[r.position] = { module: r.module, variant: r.variant };
  return out;
}

// ---------- HTML ----------
const SVG = {
  check: (c) => `<svg width="34" height="34" viewBox="0 0 34 34"><circle cx="17" cy="17" r="16" fill="none" stroke="${c}" stroke-width="2"/><path d="M10 17.5l4.6 4.5L24 12.5" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  leaf: (c) => `<svg width="34" height="34" viewBox="0 0 34 34"><path d="M8 26C8 14 15 8 27 7c0 12-6 19-19 19z" fill="none" stroke="${c}" stroke-width="2"/><path d="M9 25L21 13" stroke="${c}" stroke-width="2"/></svg>`,
  drop: (c) => `<svg width="34" height="34" viewBox="0 0 34 34"><path d="M17 5c5 7 9 11 9 16a9 9 0 0 1-18 0c0-5 4-9 9-16z" fill="none" stroke="${c}" stroke-width="2"/></svg>`,
  star: (c) => `<svg width="34" height="34" viewBox="0 0 34 34"><path d="M17 5l3.6 7.6 8.3 1.1-6 5.8 1.5 8.2L17 23.8l-7.4 3.9 1.5-8.2-6-5.8 8.3-1.1z" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/></svg>`,
};
export function moduleCss(pal, f = {}) {
  const d = f.display || 'Georgia, serif', ui = f.ui || 'sans-serif';
  return `<style>
    .v5 .type-hero{position:relative;text-align:center;padding:10px 28px 0;background:linear-gradient(180deg,${pal.cream} 0%,${pal.cream} 55%,${pal.tint} 100%);color:${pal.dark};overflow:hidden}
    .v5 .type-hero .announcement{color:${pal.dark}}
    .v5 .type-hero .kicker{color:${pal.dark}}
    .v5 .type-hero .display{color:${pal.dark};font-size:56px;margin:6px 8px 14px}
    .v5 .type-hero .display.th-small{font-size:34px;margin:18px 8px 16px}
    .v5 .type-hero .subhead{color:${pal.ink}}
    .v5 .type-hero .stars{display:flex;justify-content:center;gap:4px;margin:6px 0 14px}
    .v5 .th-q{font-family:${d};font-size:31px;line-height:1.22;margin:0 8px 14px;color:${pal.dark};font-weight:400}
    .v5 .th-who{font-family:${ui};font-weight:700;font-size:14px;letter-spacing:.14em;text-transform:uppercase;color:${pal.dark}}
    .v5 .th-stage{position:relative;height:300px;margin:8px -28px 0;display:flex;align-items:flex-end;justify-content:center;gap:0}
    .v5 .th-shot{height:290px;width:auto;max-width:46%;object-fit:contain;mix-blend-mode:multiply}
    .v5 .th-n3 .th-shot-1,.v5 .th-n3 .th-shot-3{height:240px;margin:0 -18px}
    .v5 .th-n1 .th-shot{height:300px;max-width:70%}
    .v5 .sig{position:relative;padding:52px 32px 56px;text-align:center}
    .v5 .sig h2{color:${pal.dark}}
    .v5 .sig .kicker{color:${pal.dark}}
    .v5 .sig-quote-wrap blockquote{font-family:${d};font-size:36px;line-height:1.18;color:${pal.dark};margin:6px 0 18px;font-weight:400}
    .v5 .sig-quote-wrap .stars{display:flex;justify-content:center;gap:4px;margin-bottom:12px}
    .v5 .sig-spot{background:${pal.tint}}
    .v5 .sig-spot .big{width:100%;height:520px;object-fit:contain;mix-blend-mode:multiply;margin:0 auto 18px}
    .v5 .sig-spot h3{font-family:${d};font-size:38px;font-weight:400;line-height:1.05;margin:0 0 10px;color:${pal.dark}}
    .v5 .sig-spot p{margin:0 auto 22px;max-width:420px}
    .v5 .sig-split{display:flex;gap:0;padding:0;background:${pal.tint};text-align:left;align-items:stretch}
    .v5 .sig-split .ph{flex:0 0 280px;height:380px;background:${pal.cream}}
    .v5 .sig-split .ph img{width:100%;height:100%;object-fit:contain;mix-blend-mode:multiply}
    .v5 .sig-split .line{flex:1;padding:44px 28px;display:flex;flex-direction:column;justify-content:center}
    .v5 .sig-split q{font-family:${d};font-size:27px;line-height:1.22;color:${pal.dark}}
    .v5 .sig-split .who{margin-top:16px;font-family:${ui};font-weight:700;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:${pal.dark}}
    .v5 .sig-values{background:${pal.dark};color:${pal.cream}}
    .v5 .sig-values h2,.v5 .sig-values .kicker{color:${pal.cream}}
    .v5 .sig-values .row{display:grid;grid-template-columns:repeat(2,1fr);gap:22px 16px;margin:6px 0 26px}
    .v5 .sig-values .v{display:flex;flex-direction:column;align-items:center;gap:10px;font-family:${ui};font-weight:700;font-size:15px;letter-spacing:.1em;text-transform:uppercase}
    .v5 .sig-edit{background:${pal.cream};text-align:left;padding:60px 44px}
    .v5 .sig-edit .rule{width:56px;height:3px;background:${pal.primary};margin:0 0 22px}
    .v5 .sig-edit h2{text-align:left;font-size:46px;line-height:1.02;margin:0 0 20px}
    .v5 .sig-edit p{font-size:20px;line-height:1.55;margin:0 0 24px}
    .v5 .sig-angles{background:${pal.cream}}
    .v5 .sig-angles .row{display:flex;gap:12px;justify-content:center;margin:8px 0 24px}
    .v5 .sig-angles figure{margin:0;flex:1;background:${pal.tint};border-radius:20px;overflow:hidden;padding:0 0 12px}
    .v5 .sig-angles figure img{width:100%;height:230px;object-fit:cover;object-position:50% 50%}
    .v5 .sig-angles figcaption{font-family:${ui};font-weight:700;font-size:13px;letter-spacing:.12em;text-transform:uppercase;margin-top:10px;color:${pal.dark}}
    .v5 .sig-urgency{background:${pal.primary};color:${pal.dark}}
    .v5 .sig-urgency .tiles{display:flex;gap:10px;justify-content:center;margin:8px 0 26px}
    .v5 .sig-urgency .tile{background:${pal.cream};border-radius:16px;padding:16px 14px;min-width:140px}
    .v5 .sig-urgency .tile b{display:block;font-family:${d};font-weight:400;font-size:38px;line-height:1;color:${pal.dark}}
    .v5 .sig-urgency .tile span{font-family:${ui};font-weight:700;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:${pal.dark}}
    .v5 .sig-grid{background:${pal.tint}}
    .v5 .sig-grid .g{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:6px 0 24px}
    .v5 .sig-grid .c{background:${pal.cream};border-radius:20px;overflow:hidden;padding:0 0 14px}
    .v5 .sig-grid .c img{width:100%;height:220px;object-fit:contain;mix-blend-mode:multiply}
    .v5 .sig-grid .c h3{font-family:${d};font-weight:400;font-size:21px;line-height:1.1;margin:8px 10px 0;color:${pal.dark}}
    .v5 .sig-zoom .zoom{display:grid;grid-template-columns:2fr 1fr;gap:12px;margin:6px 0 24px}
    .v5 .sig-zoom .zoom div{border-radius:20px;overflow:hidden;background:${pal.cream}}
    .v5 .sig-zoom .zoom img{width:100%;height:100%;object-fit:cover}
    .v5 .sig-zoom .zoom .z{height:200px}
    .v5 .sig-zoom .zoom .main{grid-row:span 2;height:412px}
  </style>`;
}

export function signatureModuleHtml(assign, t, pal, offer, h) {
  const m = assign.module || assign;
  const esc = h.esc, H = h.h2;
  const name = t.display_name || t.name || 'us';
  const url = esc(t.url || '#');
  const cta = (label) => `<div class="sec-cta"><a class="cta" href="${url}">${esc(label)}</a></div>`;
  const ps = prods(t);
  if (m === 'quote') {
    const r = (h.usableReviews() || [])[(h.index * 2 + 1) % Math.max(1, (h.usableReviews() || []).length)];
    if (!r) return '';
    return `<div class="sig halftone sig-quote-wrap"><div class="kicker">In Their Words</div>${h.stars(pal.dark, 5, 22)}<blockquote>\u201C${esc(r.quote)}\u201D</blockquote><div class="who">${esc(r.name || 'Verified buyer')}</div>${cta('Shop now')}</div>`;
  }
  if (m === 'spotlight') {
    const p = ps[h.index % Math.max(1, ps.length)]; if (!p) return '';
    const line = String(p.description || '').split(/(?<=[.!?])\s+/)[0] || '';
    return `<div class="sig sig-spot"><div class="kicker">The One To Start With</div><img class="big" src="${esc(p.image)}" alt="${esc(p.title)}"><h3>${esc(p.title)}</h3>${line && line.length < 150 ? `<p>${esc(line)}</p>` : ''}${cta('Shop ' + p.title)}</div>`;
  }
  if (m === 'founder-split') {
    const line = founderLine(t, h.copy || {}); const p = ps[(h.index + 1) % Math.max(1, ps.length)];
    if (!line || !p) return '';
    return `<div class="sig sig-split"><div class="ph"><img src="${esc(p.image)}" alt="${esc(p.title)}"></div><div class="line"><q>\u201C${esc(line)}\u201D</q><div class="who">${esc(t.founder?.name || '')}, ${esc(t.founder?.title || 'Founder')}</div></div></div>`;
  }
  if (m === 'value-strip') {
    const pts = valuePoints(t); if (pts.length < 3) return '';
    const icons = [SVG.check, SVG.leaf, SVG.drop, SVG.star];
    return `<div class="sig sig-values"><div class="kicker">What's In It, And What Isn't</div><h2>${H('Made To Keep Up')}</h2><div class="row">${pts.map((s, i) => `<div class="v">${icons[i % icons.length](pal.accent)}<span>${esc(s)}</span></div>`).join('')}</div>${cta('Shop ' + name)}</div>`;
  }
  if (m === 'editorial') {
    const e = editorialText(t); if (!e) return '';
    return `<div class="sig sig-edit"><div class="rule"></div><h2>${esc(e.head)}</h2><p>${esc(e.body)}</p><a class="cta" href="${url}">Read more at ${esc(name)}</a></div>`;
  }
  if (m === 'use-case') {
    const a = anglesFor(t); if (!a) return '';
    return `<div class="sig sig-angles"><div class="kicker">${esc(a.product.title)}</div><h2>${H('Pick Yours')}</h2><div class="row">${a.images.slice(0, 3).map(u => `<figure><img src="${esc(u)}" alt="${esc(a.product.title)}"><figcaption>${esc(variantLabel(u, a.product, name) || a.product.title)}</figcaption></figure>`).join('')}</div>${cta('Shop ' + a.product.title)}</div>`;
  }
  if (m === 'urgency') {
    if (!offer || !offer.code) return '';
    const deadline = h.copy && h.copy.deadline ? `<div class="tile"><b>${esc(h.copy.deadline)}</b><span>Ends</span></div>` : '';
    return `<div class="sig sig-urgency"><div class="kicker">Your Welcome Offer</div><h2>${H('Still Yours. Not For Long.')}</h2><div class="tiles"><div class="tile"><b>${esc(offer.phrase.replace(/\s*off$/i, ''))}</b><span>Off</span></div><div class="tile"><b>${esc(offer.code)}</b><span>Code</span></div>${deadline || '<div class="tile"><b>1st</b><span>Order</span></div>'}</div>${cta('Use ' + offer.code)}</div>`;
  }
  if (m === 'grid') {
    if (ps.length > 1) {
      const pick = ps.slice(0, 4);
      return `<div class="sig sig-grid"><div class="kicker">The Lineup</div><h2>${H('Find Your Favorite')}</h2><div class="g">${pick.map(p => `<div class="c"><img src="${esc(p.image)}" alt="${esc(p.title)}"><h3>${esc(p.title)}</h3></div>`).join('')}</div>${cta('Shop all')}</div>`;
    }
    const p = ps[0]; if (!p) return '';
    const imgs = [...new Set([p.image, ...(p.images || [])])];
    return `<div class="sig sig-grid sig-zoom"><div class="kicker">Up Close</div><h2>${esc(p.title)}</h2><div class="zoom"><div class="main"><img src="${esc(imgs[0])}" alt="${esc(p.title)}"></div><div class="z"><img src="${esc(imgs[1] || imgs[0])}" alt="" style="object-position:30% 35%;transform:scale(1.8)"></div><div class="z"><img src="${esc(imgs[2] || imgs[0])}" alt="" style="object-position:70% 70%;transform:scale(1.8)"></div></div>${cta('Shop ' + p.title)}</div>`;
  }
  return '';
}
