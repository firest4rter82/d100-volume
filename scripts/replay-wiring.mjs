// Offline replay of the rebuilt wiring on saved brand data: label index -> catalogue -> the real planner (deterministic fallback copy),
// photo rules, section variety and assembler, plus the real corner source / fallback code. No model, no browser, no network
// (cached image bytes + cached vision labels only). Usage: REPLAY_DIR=... node scripts/bundle-run.mjs scripts/replay-wiring.mjs
import { ingestTheme } from '../src/assets/ingest.js';
import { assetIndex } from '../src/assets/label-api.js';
import { applyAssetsToCatalogue, cornerSourcesFor } from '../src/assets/catalogue-adapter.js';
import { buildCatalogue } from '../src/design/library/catalogue.js';
import { buildPlans, fixProductCardImages } from '../src/design/library/planner.js';
import { enforcePlanPhotos } from '../src/design/library/photo-rules.js';
import { applySectionVariety } from '../src/design/library/variety.js';
import { assembleEmail } from '../src/design/library/assemble.js';
import { libraryTokens } from '../src/design/library/tokens.js';
import { cornerPicks } from '../src/design/library/scene-kit.js';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const DIR = process.env.REPLAY_DIR; const ORIGIN = 'https://app.yourdomain.com';
const PER = 4, MAXP = 12;
const abs = (u) => (String(u).startsWith('/') ? ORIGIN + u : u);
async function fetchBytes(thumb, orig) { for (const u of [thumb, orig].filter(Boolean)) { const f = DIR + '/cache/' + createHash('sha1').update(abs(u)).digest('hex') + '.bin'; if (existsSync(f)) { const b = readFileSync(f); if (b.length) return { bytes: new Uint8Array(b), mime: null }; } } return null; }
const labels = JSON.parse(readFileSync(DIR + '/labels.json', 'utf8'));
const strip = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
function themeOf(name) {
  if (existsSync(DIR + '/' + name + '.raw.json')) {
    const j = JSON.parse(readFileSync(DIR + '/' + name + '.raw.json', 'utf8')); let t = j.prospect.theme; if (typeof t === 'string') t = JSON.parse(t);
    const V = existsSync(DIR + '/' + name + '-vendors.json') ? JSON.parse(readFileSync(DIR + '/' + name + '-vendors.json', 'utf8')) : {};
    return { brand: j.prospect.brand_name || t.name, theme: { ...t, products: (t.products || []).slice(0, MAXP).map((p) => ({ ...p, vendor: p.vendor || V[p.handle] || null })) } };
  }
  const j = JSON.parse(readFileSync(DIR + '/' + name + '.products.json', 'utf8'));
  const products = j.products.filter((p) => p.images && p.images.length).slice(0, MAXP).map((p, i) => ({ id: p.id, ref: 'PRD-' + String(i + 1).padStart(2, '0'), title: p.title, handle: p.handle, type: p.product_type, vendor: p.vendor || null, description: strip(p.body_html).slice(0, 300), price: (p.variants || [])[0] && p.variants[0].price, image: p.images[0].src, images: p.images.slice(0, PER).map((x) => x.src), url: 'https://' + (name === 'ridge' ? 'ridge.com' : 'bitetoothpastebits.com') + '/products/' + p.handle, tags: p.tags }));
  return { brand: name === 'ridge' ? 'Ridge' : 'Bite', theme: { url: name === 'ridge' ? 'https://ridge.com' : 'https://bitetoothpastebits.com', name, products, colors: {}, reviews: [] } };
}
const fn = (u) => decodeURIComponent(String(u || '').split('?')[0].split('/').pop()).slice(0, 44);
const out = {};
for (const name of (process.env.BRANDS || 'taffy,ridge,bite,nguyen,liquidplus').split(',')) {
  const t0 = Date.now();
  const { brand, theme } = themeOf(name);
  const { manifest } = await ingestTheme({ ...theme, home: undefined }, { site: theme.url, fetchBytes, maxPerProduct: PER, now: () => 'T' });
  const lab = new Map(Object.keys(manifest.images).filter((id) => labels[id]).map((id) => [id, labels[id]]));
  const ix = assetIndex(manifest, lab);
  const p = { id: null, brand_name: brand, package_type: 'popup_welcome', calendar_month: '2027-01', theme };
  const cat = buildCatalogue(p, {});
  const rep = applyAssetsToCatalogue(cat, ix);
  const offer = { type: 'percent', value: 15, code: 'WELCOME15' };
  const k = libraryTokens(p, offer);
  const { plans } = buildPlans(p, offer, cat, ['welcome-1'], {}, {});
  enforcePlanPhotos(plans, cat); fixProductCardImages(plans, cat);
  applySectionVariety(plans, { k, cat, brand, theme });
  const plan = plans['welcome-1'];
  const ctx = { k, t: theme, origin: ORIGIN, cat };
  const html = assembleEmail(ctx, plan);
  const tierOf = (u) => { for (const pr of cat.products) for (const ph of pr.photos || []) if (ph.url === u) return ph.tier; return null; };
  const cards = (plan.sections || []).filter((s) => Array.isArray(s.items) && s.items.some((x) => x && x.product && !x.quote) || (s.item && s.item.product)).map((s) => ({ section: s.type, cards: [...(s.items || []), ...(s.item ? [s.item] : [])].filter((x) => x && x.product && !x.quote).map((x) => x.product + ' ' + String(x.name || '').slice(0, 26) + ' :: ' + fn(x.image) + ' (tier ' + tierOf(x.image) + ')') }));
  const sources = cornerSourcesFor(cat, 4); const picks = cornerPicks(sources);
  const planned = (plan.sections || []).map((s, i) => [s, i]).filter(([s]) => s.type === 'transition').map(([s, i]) => ({ at: (plan.sections[i - 1] || {}).type + '->' + (plan.sections[i + 1] || {}).type, kind: s.kind, header: !!(s.header && (s.header.heading || s.header.heading_html)) }));
  const seq = [...html.split('<script')[0].matchAll(/data-sec="([a-z0-9-]+)"(?:[^>]*data-transition="([a-z0-9-]+)")?/g)].map((m) => m[1] + (m[2] ? ':' + m[2] : ''));
  out[name] = {
    owner_vendor: rep.owner_vendor, sister_hidden: rep.sister_hidden, products_in_catalogue: cat.products.map((x) => x.id + (x.sister ? '(sister)' : '')).join(','),
    w1_cards: cards,
    corner_sources: picks.map((x) => x.product + ' ' + x.product_name.slice(0, 26) + ' :: ' + fn(x.url) + ' [' + x.rung + (x.front ? ' front' : x.pack ? ' pack' : ' detail') + ']'),
    dividers: { planned, ribbons: ctx.dividerRibbons || [], auto: ctx.autoTransitions || [], html_sequence: seq.filter((x) => !/^(callout|mode)/.test(x)).join(' > '), transition_rows: seq.filter((x) => /^transition/.test(x)).length, plan_divider: plan.divider || null },
    ms: Date.now() - t0,
  };
}
writeFileSync(DIR + '/replay-wiring.json', JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 1));
