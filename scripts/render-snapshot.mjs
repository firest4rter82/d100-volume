// Render snapshot for before/after diffs: renders the gift page, the 4 library pop-up steps and every welcome email (plus campaign
// sends when the saved gift has a calendar) from saved brand data, fully offline. Usage:
//   REPLAY_DIR=... SNAP_DIR=... node scripts/bundle-run.mjs scripts/render-snapshot.mjs
import { ingestTheme } from '../src/assets/ingest.js';
import { assetIndex } from '../src/assets/label-api.js';
import { applyAssetsToCatalogue, giftProductsFor } from '../src/assets/catalogue-adapter.js';
import { cornerPoolFor } from '../src/design/library/route.js';
import * as RR from '../src/design/library/rule-registry.js';
import { buildCatalogue } from '../src/design/library/catalogue.js';
import { buildPlans, fixProductCardImages } from '../src/design/library/planner.js';
import { enforcePlanPhotos } from '../src/design/library/photo-rules.js';
import { applySectionVariety } from '../src/design/library/variety.js';
import { assembleEmail } from '../src/design/library/assemble.js';
import { libraryTokens } from '../src/design/library/tokens.js';
import { libraryPopupHtml } from '../src/design/library/popup.js';
import { renderPage } from '../src/render.js';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const DIR = process.env.REPLAY_DIR; const SNAP = process.env.SNAP_DIR; const ORIGIN = 'https://app.yourdomain.com';
mkdirSync(SNAP, { recursive: true });
const abs = (u) => (String(u).startsWith('/') ? ORIGIN + u : u);
async function fetchBytes(thumb, orig) { for (const u of [thumb, orig].filter(Boolean)) { const f = DIR + '/cache/' + createHash('sha1').update(abs(u)).digest('hex') + '.bin'; if (existsSync(f)) { const b = readFileSync(f); return { bytes: new Uint8Array(b), contentType: 'image/jpeg' }; } } return null; }
const labels = JSON.parse(readFileSync(DIR + '/labels.json', 'utf8'));
const J = (v) => { if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch (e) { return v; } };
function prospectOf(name) {
  if (existsSync(DIR + '/' + name + '.raw.json')) {
    const j = JSON.parse(readFileSync(DIR + '/' + name + '.raw.json', 'utf8'));
    const p = Object.fromEntries(Object.entries(j.prospect).map(([k, v]) => [k, J(v)]));
    const V = existsSync(DIR + '/' + name + '-vendors.json') ? JSON.parse(readFileSync(DIR + '/' + name + '-vendors.json', 'utf8')) : {};
    p.theme = { ...p.theme, products: (p.theme.products || []).slice(0, 12).map((x) => ({ ...x, vendor: x.vendor || V[x.handle] || null })) };
    return p;
  }
  const j = JSON.parse(readFileSync(DIR + '/' + name + '.products.json', 'utf8'));
  const products = j.products.filter((x) => x.images && x.images.length).slice(0, 12).map((x, i) => ({ id: x.id, ref: 'PRD-' + String(i + 1).padStart(2, '0'), title: x.title, handle: x.handle, type: x.product_type, vendor: x.vendor, image: x.images[0].src, images: x.images.slice(0, 6).map((m) => m.src), price: x.variants && x.variants[0] && x.variants[0].price }));
  return { id: 'snap' + name, slug: 'snap-' + name, brand_name: name === 'ridge' ? 'Ridge' : 'Bite', first_name: 'Sam', package_type: 'popup_welcome', calendar_month: '2027-01', theme: { url: name === 'ridge' ? 'https://ridge.com' : 'https://bitetoothpastebits.com', name, products, colors: {}, reviews: [] } };
}
const hash = (s) => createHash('sha1').update(s).digest('hex').slice(0, 12);
const index = {};
const dropped = []; // planned dividers missing from an email: the snapshot fails
for (const name of (process.env.BRANDS || 'taffy,ridge,bite,nguyen,liquidplus').split(',')) {
  const p = prospectOf(name); const theme = p.theme;
  const { manifest } = await ingestTheme({ ...theme, home: undefined }, { site: theme.url, fetchBytes, maxPerProduct: 4, now: () => 'T' });
  const lab = new Map(Object.keys(manifest.images).filter((id) => labels[id]).map((id) => [id, labels[id]]));
  const ix = assetIndex(manifest, lab);
  const lp = { ...p, id: null, package_type: 'full' };
  const cat = buildCatalogue(lp, {}); applyAssetsToCatalogue(cat, ix);
  // as the Worker does (route.js): the gift page's product box and the pop-up corner pool come from the label API, never the raw scrape
  const gp = giftProductsFor(cat); if (gp.length) p.theme = lp.theme = { ...p.theme, gift_products: gp };
  const offer = { type: 'percent', value: 15, code: 'WELCOME15' };
  const k = libraryTokens(lp, offer);
  k.cornerPool = cornerPoolFor(cat); k.cornerOnly = !!(cat.assets && k.cornerPool.length);
  const slots = ['welcome-1', 'welcome-2', 'welcome-3', 'welcome-4', 'welcome-5', 'welcome-6', 'welcome-7', 'welcome-8'];
  const camps = Array.isArray(lp.campaigns) ? lp.campaigns.slice(0, 15).map((_, i) => 'campaign-' + (i + 1)) : [];
  const { plans } = buildPlans(lp, offer, cat, [...slots, ...camps], {}, {});
  enforcePlanPhotos(plans, cat); fixProductCardImages(plans, cat);
  applySectionVariety(plans, { k, cat, brand: lp.brand_name, theme });
  const files = {};
  for (const s of Object.keys(plans)) { const html = assembleEmail({ k, t: theme, origin: ORIGIN, cat }, plans[s]); if (RR.dividerDrops) dropped.push(...RR.dividerDrops(html).map((x) => name + ' ' + s + ': ' + x)); writeFileSync(SNAP + '/' + name + '-' + s + '.html', html); files[s] = hash(html); }
  for (const step of [1, 2, 3, 4]) { const html = libraryPopupHtml(lp, k, abs, step, offer); writeFileSync(SNAP + '/' + name + '-popup-' + step + '.html', html); files['popup-' + step] = hash(html); }
  { const html = renderPage({ ...p, slug: p.slug || 'snap-' + name }, { preview: true }); writeFileSync(SNAP + '/' + name + '-gift-page.html', html); files['gift-page'] = hash(html); }
  index[name] = files;
}
writeFileSync(SNAP + '/index.json', JSON.stringify(index, null, 1));
console.log(Object.entries(index).map(([b, f]) => b + ': ' + Object.keys(f).length + ' renders').join('\n'));
if (dropped.length) { console.log('DROPPED DIVIDERS:\n' + dropped.join('\n')); process.exit(1); }
