// Rebuild wiring (the owner t650u, Dec 16): every product / brand image consumer reads the ONE label API; fronts first; corners never
// empty; planned dividers never drop; portfolio stores lead with the owner brand. Offline: no model, browser or network call.
import assert from 'node:assert';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { assetIndex } from '../src/assets/label-api.js';
import { applyAssetsToCatalogue, cornerSourcesFor, cardPhotoOf, giftProductsFor } from '../src/assets/catalogue-adapter.js';
import { buildCatalogue } from '../src/design/library/catalogue.js';
import { cornerPicks } from '../src/design/library/scene-kit.js';
import { enforcePlanPhotos } from '../src/design/library/photo-rules.js';
import { assembleEmail } from '../src/design/library/assemble.js';
import { dividerContrastOk, dividerTint } from '../src/design/library/sections.js';

let n = 0, fails = 0;
const ok = (c, m) => { n++; if (c) console.log('ok - ' + m); else { fails++; console.log('FAIL ' + m); } };
const ROOT = process.cwd();
const src = (p) => readFileSync(ROOT + '/' + p, 'utf8');
const walk = (d) => readdirSync(d).flatMap((f) => { const p = d + '/' + f; return statSync(p).isDirectory() ? walk(p) : [p]; });

// ---------- 1. bypass guard: no image consumer reads photos around the label API ----------
{
  const files = walk(ROOT + '/src').filter((f) => /\.js$/.test(f) && !/\/refs\.js$|templates\.gen\.js$|templates-fd\.gen\.js$/.test(f));
  const all = files.map((f) => [f.slice(ROOT.length + 1), readFileSync(f, 'utf8')]);
  const hits = (re) => all.filter(([, s]) => re.test(s)).map(([f]) => f);
  ok(!hits(/auditedFronts/).length, 'no old auditedFronts lookup anywhere in src (' + hits(/auditedFronts/).join(', ') + ')');
  ok(!hits(/function packshot\(|SCENE_FILE/).length, 'no file-name card scoring (packshot() / SCENE_FILE) left');
  // the old card idiom: first kind==='packshot' photo or photos[0], picked locally instead of through cardPhotoOf
  const idiom = /\.find\(\((\w)\) => (?:\1 && \1\.url && )?\1\.kind === 'packshot'(?: && [^)]*)?\) \|\|/;
  const lib = all.filter(([f]) => /^src\/(design\/library|assets)\//.test(f) || f === 'src/render.js');
  ok(!lib.filter(([, s]) => idiom.test(s)).length, 'no library consumer picks a card photo by itself (' + lib.filter(([, s]) => idiom.test(s)).map(([f]) => f).join(', ') + ')');
  ok(!lib.filter(([f, s]) => !/catalogue-adapter|label-api/.test(f) && /\/front\|thumb\/i\.test\(/.test(s)).length, 'no consumer ranks photos by file name');
  const consumers = ['planner', 'route', 'loop', 'photo-rules', 'struct-qa', 'quality-lock', 'variety', 'image-kit', 'card-qa', 'qa-identity', 'content-qa'];
  for (const c of consumers) ok(/from '\.\.\/\.\.\/assets\/catalogue-adapter\.js'/.test(src('src/design/library/' + c + '.js')), c + '.js reads card / corner images through the label API (catalogue-adapter)');
  const route = src('src/design/library/route.js');
  ok(/const fronts = cornerSourcesFor\(cat, 4\)/.test(route) && /makeCorners\(env, \{ p, fronts/.test(route), 'route: the corner renders redraw the label API corner sources');
  ok(!/k\.cornerFallback = cornerFallbackFor/.test(route) && /k\.cornerFallback = \[\]; k\.cornerOnly = true;/.test(route), 'v263 route: no real-photo corner fallback; the corner pool is the one AI render');
  ok(/applyAssetsToCatalogue\(cat, v2\.index\)/.test(route) && /giftProductsFor\(cat\)/.test(route), 'route: catalogue photos and the gift page products come from the label index');
  ok(/t\.gift_products/.test(src('src/render.js')), 'gift page product box reads the label API gift products');
  ok(/scene-kit/.test('scene-kit') && /cat\.assets\.heroLadder/.test(src('src/design/library/scene-kit.js')), 'heroes: the scene kit reads the label API hero ladder');
  ok(/t\._lib_corners_only = true;/.test(src('src/design/library/popup.js')) && /delete t\.popup_cutouts/.test(src('src/design/library/popup.js')), 'pop-up: a labelled catalogue never falls back to the raw store gallery for corners');
  // only the adapter writes product photo lists after the catalogue is built
  // applyPhotoRules (photo-rules.js) only runs inside buildCatalogue, and route applies the label adapter right after it
  const writers = lib.filter(([f, s]) => !/catalogue-adapter|catalogue\.js$|photo-rules\.js$/.test(f) && /\bpr\.photos\s*=[^=]/.test(s)).map(([f]) => f);
  const prCalls = all.filter(([f, s]) => /applyPhotoRules\(/.test(s) && !/photo-rules\.js$/.test(f)).map(([f]) => f);
  ok(!writers.length && prCalls.join() === 'src/design/library/catalogue.js', 'only the label adapter writes product photo lists after the catalogue is built (' + writers.concat(prCalls).join(', ') + ')');
  // rebuild clean-up (the owner pt653u): deleted old engines can never come back, and the old score readers (rank-view score functions,
  // the pre-label image ranking) are frozen to the files that still serve the legacy "Fill empty slots" / brand-read paths. A new
  // importer anywhere (above all in the library pipeline) fails the build.
  const importsOf = (s) => [...s.matchAll(/(?:^|\n)\s*import\s+(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/g), ...s.matchAll(/import\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);
  // resolved paths of the deleted modules (git rm in the clean-up commit); an import that resolves to one fails, and so does the file
  const GONE = new Set(['src/__system-run_10.js', 'src/compose/css.js', 'src/compose/email.js', 'src/compose/blocks.js', 'src/art-director.js', 'src/copywriter.js', 'src/critique.js', 'src/render-v6.js', 'src/originality.js', 'src/design/review.js', 'src/lifestyle-ai.js', 'src/design/library/flags.js', 'src/design/library/mock-promos.js', 'src/image-rank.js', ...['asset-apply', 'asset-decision', 'hero-ai', 'hero-pick', 'image-class', 'packshot-ai', 'photo-audit'].map((x) => 'src/design/library/' + x + '.js'), ...['checks', 'fix', 'judge', 'log', 'loop', 'render', 'rubric', 'run'].map((x) => 'src/qa/' + x + '.js'), 'src/copy-avoid.js', 'src/design/assets.js', 'src/design/brief.js', 'src/design/cap.js', 'src/design/compare.js', 'src/design/designer.js', 'src/design/examples.js', 'src/design/frames.js', 'src/design/logo.js', 'src/design/loop.js', 'src/design/qa.js', 'src/design/recipes.js', 'src/design/refs.js', 'src/design/render-store.js', 'src/design/render-worker.js', 'src/design/route.js', 'src/design/run-set.js', 'src/design/uniqueness.js', 'src/email-build.js', 'src/placeholders.js', 'src/samples.js', 'src/templates/blocks/checks.js', 'src/templates/blocks/copy.js', 'src/templates/blocks/index.js', 'src/templates/blocks/page-src.js', 'src/templates/blocks/picks.js', 'src/templates/blocks/subject.js', 'src/templates/blocks/tpl.js', 'src/templates/campaign/campaign.js', 'src/templates/campaign/render.js', 'src/templates/welcome/render.js', 'src/templates/welcome/w2.js', 'src/templates/welcome/w3.js', 'src/templates/welcome/w4.js', 'src/templates/welcome/w5.js', 'src/templates/welcome/w6.js', 'src/templates/welcome/w7.js', 'src/templates/welcome/w8.js', 'src/visual-qa.js']);
  const resolveFrom = (file, spec) => { if (!/^\.\.?\//.test(spec)) return null; const parts = file.split('/').slice(0, -1); for (const seg of spec.split('/')) { if (seg === '..') parts.pop(); else if (seg !== '.') parts.push(seg); } return parts.join('/'); };
  const goneIn = (list) => list.flatMap(([f, s]) => importsOf(s).map((m) => [m, resolveFrom(f, m)]).filter(([, r]) => r && GONE.has(r)).map(([m]) => f + ' -> ' + m));
  const goneHits = goneIn(all);
  ok(!goneHits.length, 'no src file imports a deleted old engine (' + goneHits.join(', ') + ')');
  ok(![...GONE].some((p) => { try { statSync(ROOT + '/' + p); return true; } catch { return false; } }), 'the deleted old engines stay deleted (none of the ' + GONE.size + ' files exists)');
  const scriptHits = goneIn(walk(ROOT + '/scripts').filter((f) => /\.m?js$/.test(f)).map((f) => [f.slice(ROOT.length + 1), readFileSync(f, 'utf8')]));
  ok(!scriptHits.length, 'no script or test imports a deleted old engine (' + scriptHits.join(', ') + ')');
  const SCORE_OK = { 'src/pipeline-v6.js': 'applyRanksToInventory,labelRanks,rankDecision,summaryOfRank', 'src/templates/welcome/w1.js': 'bestProductImage,cutScore,pickHeroPhotos', 'src/asset-profile.js': 'heroEligible,heroScore' };
  // Fill empty slots removal (the owner pt655u): Generate is the only way a gift is built. The old /samples and /generate routes,
  // the gift-host /api/design/run route and the dashboard button must stay gone.
  const idx = src('src/index.js'), dash = src('src/dashboard/app.js.txt');
  ok(!/action === '\/(samples|generate)'/.test(idx) && !/renderSamples|designRoute/.test(idx), 'routes: /samples, /generate and the gift-host /api/design/* route are gone from index.js');
  ok(!/data-act="samples"|Fill empty slots|\/samples'|\/generate'/.test(dash), 'dashboard: no "Fill empty slots" button and no call to /samples or /generate');
  ok(/data-act="gen-start"/.test(dash), 'dashboard: Generate (gen-start) is still the build button');
  const scoreReaders = {};
  for (const [f, s] of all) {
    for (const m of s.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]([^'"]*rank-view\.js)['"]/g)) {
      const names = m[1].split(',').map((x) => x.trim().split(/\s+as\s+/)[0]).filter((x) => x && !/^(thumbUrl|RANK|KINDS)$/.test(x)).sort();
      if (names.length) scoreReaders[f] = names.join(',');
    }
    if (/import\(\s*['"][^'"]*rank-view\.js['"]\s*\)/.test(s)) scoreReaders[f] = (scoreReaders[f] || '') + '+dynamic';
  }
  const extra = Object.entries(scoreReaders).filter(([f, v]) => SCORE_OK[f] !== v).map(([f, v]) => f + ' {' + v + '}');
  ok(!extra.length, 'old image-score readers frozen: no new file or name reads rank-view scores (' + extra.join('; ') + ')');
  const libScore = Object.keys(scoreReaders).filter((f) => /^src\/(design\/library|assets)\//.test(f));
  ok(!libScore.length, 'the library pipeline and asset layer read no old image score (labels only)');
  const legacyFromLib = lib.filter(([f, s]) => importsOf(s).some((m) => /(?:^|\/)(samples|asset-profile|pipeline-v6|templates\/welcome\/render|templates\/campaign\/render)\.js$/.test(m))).map(([f]) => f);
  ok(!legacyFromLib.length, 'no library module imports the legacy sample / score stack (' + legacyFromLib.join(', ') + ')');
}

// ---------- 2. Taffy saved data: corners = label picks, fronts first, no cross-product photos, owner brand only ----------
const fx = JSON.parse(readFileSync(ROOT + '/scripts/fixtures/taffy-assets.json', 'utf8'));
const ix = assetIndex(structuredClone(fx.manifest), fx.labels);
const ref = (pid) => (ix.product(pid) || {}).legacy_ref;
const fname = (u) => String(u).split('?')[0].split('/').pop();
const cat = buildCatalogue({ brand_name: 'Taffy', theme: { url: 'https://taffy.com', name: 'Taffy', products: fx.products, reviews: [], colors: {} } }, {});
const rep = applyAssetsToCatalogue(cat, ix);
{
  ok(ix.ownerVendor() === 'Taffy.com', 'portfolio: Taffy.com is the owner brand (vendor matches the site)');
  ok(['PRD-05', 'PRD-07', 'PRD-10'].every((r) => rep.sister_hidden.includes(r)) && !cat.products.some((p) => ['PRD-05', 'PRD-07', 'PRD-10'].includes(p.id)), 'portfolio: GOAT / Pretzels.com (Cross Sell) / Licorice.com (Cart Upsell) products leave the catalogue');
  const lab = ix.cornerSources(4);
  const routeSources = cornerSourcesFor(cat, 4);
  const picks = cornerPicks(routeSources);
  ok(picks.length === 2 && picks.map((x) => x.url).join('|') === lab.filter((x, i, a) => a.findIndex((y) => y.product_id === x.product_id) === i).slice(0, 2).map((x) => x.url).join('|'), 'Taffy: the two corner Muse sources equal the label list picks (' + picks.map((x) => x.product + ' ' + fname(x.url)).join(', ') + ')');
  ok(picks.every((x) => x.front && x.rung === 'R1'), 'Taffy: both corner sources are that product\'s own FRONT (close-up fronts count as fronts)');
  ok(picks.every((x) => !ix.isSisterProduct((cat.products.find((p) => p.id === x.product) || {}).asset_id)), 'Taffy: corner products are owner-brand products');
  ok(!picks.some((x) => /Tube_0000_Alt_3/.test(x.url)), 'Taffy: the generic Fruity Combo tube (labelled for another product) is never a corner source');
  const o = cat.products.find((p) => p.id === 'PRD-01');
  const c1 = cardPhotoOf(o, cat);
  ok(c1 && /Orange_Drumsicle\.jpg/.test(c1.url) && c1.kind === 'packshot' && c1.front, 'Taffy: Orange Dreamsicle\'s card is its own close-up front, classed as a front (not detail)');
  let cross = 0; for (const p of cat.products) for (const ph of p.photos || []) { const lb = ix.label(ph.image_id); if (lb && lb.products.length && !lb.products.includes(p.asset_id)) cross++; }
  ok(cross === 0, 'Taffy: no card photo list holds an image the labels assign to a different product');
  const gp = giftProductsFor(cat);
  ok(gp.length >= 2 && !gp.some((g) => /Pretzel|Licorice|Fruity/i.test(g.title)), 'gift page products: owner-brand singles with their label card photos (' + gp.map((g) => g.title).join(', ') + ')');
  ok(cat.products[0].id === 'PRD-01' || !cat.products[0].sister, 'catalogue order leads with owner-brand products');
  // look-alike: two cards on the same image -> the later one changes
  const pl = { sections: [{ type: 'products-grid3', items: ['PRD-01', 'PRD-12'].map((id) => ({ product: id, name: id, image: cardPhotoOf(cat.products.find((p) => p.id === id), cat).url })) }] };
  pl.sections[0].items.push({ product: 'PRD-12', name: 'dup', image: pl.sections[0].items[1].image });
  enforcePlanPhotos({ x: pl }, cat);
  const imgs = pl.sections[0].items.map((x) => x.image);
  ok(new Set(imgs).size === imgs.length, 'never two look-alike images in one card row (' + imgs.map(fname).join(', ') + ')');
}

// ---------- 3. v263 corners: ONE AI render (ladder: product render -> next product render -> prompt-only), never a real photo ----------
{
  const rp = src('src/design/library/render-popups.js'); const rt = src('src/design/library/route.js');
  ok(!/cornerRetryPool/.test(rp.replace(/\/\/.*$/gm, '')) && !/k\.cornerPool = cornerFallback/.test(rp), 'render-popups no longer swaps a real-photo pool in after a rejected cut-out');
  ok(/const cr = fronts\.length \? await makeCorners\(/.test(rt) && !/makePopupBg/.test(rt), 'v265: route makes the corner render only (no pop-up background)');
  ok(/makePromptCorners\(env/.test(rt) && /mode = 'prompt'/.test(rt), 'route: prompt-only Muse render is the last corner rung (never hidden, never a photo)');
}

// ---------- 4. portfolio rules (synthetic) ----------
{
  const mk = (prods, brand) => assetIndex({ brand, products: prods.map((p, i) => ({ id: 'p' + i, title: p[0], type: p[1] || '', vendor: p[2] || null, tags: [], options: [] })), images: Object.fromEntries(prods.map((p, i) => ['i' + i, { url: 'https://x/' + i + '.jpg' }])), links: prods.map((p, i) => ({ image_id: 'i' + i, owner_id: 'p' + i, owner_kind: 'product', role: 'product', position: 0 })), descriptions: [], reviews: [] }, new Map());
  const a = mk([['A1', 'Bar', 'Acme'], ['A2', 'Bar', 'Acme'], ['B1', 'Bar', 'Other Co'], ['C1', 'Cross Sell', 'Acme']], 'acme.com');
  ok(a.ownerVendor() === 'Acme' && a.sisterHidden('p2') && a.sisterHidden('p3') && !a.sisterHidden('p0'), 'owner = vendor matching the site; other vendors and Cross Sell types hidden');
  ok(a.singleProducts().map((p) => p.id).join(',') === 'p0,p1', 'single products = owner brand only');
  const b = mk([['A1', 'Bar', 'Acme'], ['B1', 'Bar', 'Other Co'], ['B2', 'Bar', 'Other Co']], 'acme.com');
  ok(b.sisterHidden('p1') && b.sisterHidden('p2') && b.singleProducts().map((p) => p.id).join(',') === 'p0', 'one own single: sister products stay hidden (no fill-in)');
  const c = mk([['A1', 'Bar', 'Big'], ['A2', 'Bar', 'Big'], ['B1', 'Bar', 'Small']], 'unrelated.com');
  ok(c.ownerVendor() === 'Big', 'no vendor matches the site: the majority vendor owns the store');
  const d = mk([['A1', 'Bar'], ['A2', 'Bar']], 'x.com');
  ok(d.ownerVendor() === null && !d.sisterHidden('p0') && d.singleProducts().length === 2, 'no vendor data: nothing is hidden');
}

// ---------- 5. planned dividers never drop ----------
{
  const k = { paper: '#F0EFEA', ink: '#070A09', sand: '#ECE6DB', tileBg: '#E2DED5', tileBgSand: '#DDD6C9', pop: '#070A09', popInk: '#F0EFEA', outline: null, radius: 4, caps: true, dispStack: 'serif', bodyStack: 'sans-serif', dispWeight: 700, dispFaces: '', bodyFaces: '', brand: 'Acme', site: 'https://acme.test', logo: '/a/img_logo', ob: { amount: '20% off', code: 'HELLO20', tail: 'your first order', bar: '', cta: 'Shop now' }, motif: { style: 'direct' }, footerBg: '#070A09', footerFg: '#F0EFEA' };
  ok(!dividerContrastOk(k.paper, k.sand), 'fixture: paper and sand are too close for a divider to show');
  const t = dividerTint(k, k.paper, k.sand);
  ok(dividerContrastOk(k.paper, t) && dividerContrastOk(t, k.sand), 'the divider tint clearly contrasts with both grounds (' + t + ')');
  const ctx = { k, t: { url: 'https://acme.test', name: 'Acme' }, origin: 'https://app.test', cat: { products: [], brand: 'Acme' } };
  const item = (i) => ({ product: 'PRD-0' + i, image: 'https://img.test/' + i + '.jpg', name: 'Product ' + i, href: 'https://acme.test/p' + i, price: '20', blurb: 'A short line about product ' + i + '.', cta: 'Shop now' });
  const rev = (i) => ({ quote: 'Great product ' + i, name: 'Sam Lee', rating: 5, product: 'Product ' + i });
  for (const kind of ['wave', 'slant', 'scallop', 'torn', 'mountain', 'stripe']) {
    const plan = { sections: [{ type: 'hero', variant: 'H-A', headline_html: 'Hi', cta: 'Shop' }, { type: 'products-2up', bg: '__paper__', items: [item(1), item(2)] }, { type: 'transition', kind, from: '__paper__', to: '__sand__' }, { type: 'reviews-stars', bg: '__sand__', items: [rev(1), rev(2), rev(3)] }] };
    const c0 = { ...ctx }; const html = assembleEmail(c0, plan);
    const seq = [...html.matchAll(/data-sec="([a-z0-9-]+)"/g)].map((m) => m[1]);
    const iP = seq.lastIndexOf(seq.find((x) => /^products/.test(x))), iR = seq.findIndex((x) => /^reviews/.test(x));
    ok(iP >= 0 && iR > iP && seq.slice(iP, iR).includes('transition'), 'planned ' + kind + ' divider between too-close grounds is in the final HTML');
    ok((c0.dividerRibbons || []).length >= 1, kind + ': drawn around a contrasting brand tint (' + (c0.dividerRibbons || []).join(' ') + ')');
  }
  // generic: every planned transition between two body sections appears in the HTML
  const plan = { sections: [{ type: 'hero', variant: 'H-A', headline_html: 'Hi', cta: 'Shop' }, { type: 'products-2up', bg: '__sand__', items: [item(1), item(2)] }, { type: 'transition', kind: 'wave', from: '__sand__', to: '__sand__' }, { type: 'reviews-stars', bg: '__sand__', items: [rev(1), rev(2), rev(3)] }, { type: 'transition', kind: 'slant', from: '__sand__', to: '__paper__' }, { type: 'products-alt', bg: '__paper__', items: [item(3)] }] };
  const html = assembleEmail({ ...ctx }, plan);
  const planned = plan.sections.filter((s) => s.type === 'transition').length;
  const shown = (html.match(/data-sec="transition"/g) || []).length;
  ok(shown >= planned, 'every planned divider is in the final HTML, even same-ground ones (' + shown + ' transition rows for ' + planned + ' planned)');
}

console.log(n - fails + '/' + n + ' passed');
if (fails) process.exit(1);
