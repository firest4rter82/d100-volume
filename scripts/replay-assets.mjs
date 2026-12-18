// Offline replay of the new asset pipeline on saved brand data (no Worker, no gift touched). Real Haiku vision labels (cached on
// disk, so a rerun costs $0), real CDN images (cached on disk), pixel palette decoded with PIL. Budget guard: stops labelling past MAX_USD.
import { ingestTheme } from '../src/assets/ingest.js';
import { labelImages } from '../src/assets/vision-labels.js';
import { assetIndex } from '../src/assets/label-api.js';
import { paletteFromPixels, svgLogoColour, isSvg as PAL_isSvg } from '../src/assets/palette.js';
import { sitePalette } from '../src/design/library/site-palette.js';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromeExecFileSync, rmTree } from './lib/chrome-clean.mjs';
import { createHash } from 'node:crypto';

const DIR = process.env.REPLAY_DIR; const ORIGIN = 'https://app.yourdomain.com';
const MAX_USD = Number(process.env.MAX_USD || 0.02); const PER = Number(process.env.PER_PRODUCT || 4); const MAXP = Number(process.env.MAX_PRODUCTS || 12);
mkdirSync(DIR + '/cache', { recursive: true });
const abs = (u) => (String(u).startsWith('/') ? ORIGIN + u : u);
async function fetchBytes(thumb, orig) {
  for (const u of [thumb, orig].filter(Boolean)) {
    const f = DIR + '/cache/' + createHash('sha1').update(abs(u)).digest('hex') + '.bin';
    if (existsSync(f)) { const b = readFileSync(f); if (b.length) return { bytes: new Uint8Array(b), mime: null }; continue; }
    try { const r = await fetch(abs(u), { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(15000) }); if (!r.ok) { writeFileSync(f, ''); continue; } const b = new Uint8Array(await r.arrayBuffer()); writeFileSync(f, b); return { bytes: b, mime: (r.headers.get('content-type') || '').split(';')[0] || null }; } catch (e) { }
  }
  return null;
}
const LF = DIR + '/labels.json';
const saved = existsSync(LF) ? JSON.parse(readFileSync(LF, 'utf8')) : {};
const store = { async getLabels(ids, v) { const m = new Map(); for (const id of ids) if (saved[id] && saved[id].v === v) m.set(id, saved[id]); return m; }, async putLabels(rows) { for (const r of rows) saved[r.image_id] = r; writeFileSync(LF, JSON.stringify(saved)); }, async putManifest() { }, async getManifest() { return null; } };
function pixels(bytes, W = 64) {
  const f = DIR + '/cache/px-' + createHash('sha1').update(bytes).digest('hex') + (W === 64 ? '' : '-w' + W);
  writeFileSync(f + '.in', bytes);
  try { const out = execFileSync('python3', ['-c', 'import sys,json,base64\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert("RGBA")\nw=' + W + '\nh=max(1,round(im.height*w/im.width))\nim=im.resize((w,h))\nprint(json.dumps({"w":w,"h":h,"d":base64.b64encode(im.tobytes()).decode()}))', f + '.in'], { maxBuffer: 1 << 24 }).toString();
    const j = JSON.parse(out); return { w: j.w, h: j.h, data: new Uint8ClampedArray(Buffer.from(j.d, 'base64')) }; } catch (e) { return null; }
}

// replay only: rasterise an SVG logo with local Chrome (the Worker uses its Browser binding for the same step)
function svgPixels(bytes) {
  const svg = PAL_isSvg(bytes); if (!svg) return null;
  const f = DIR + '/cache/svg-' + createHash('sha1').update(bytes).digest('hex');
  if (!existsSync(f + '.json')) {
    const html = '<body><pre id=o></pre><script>(async()=>{try{const im=new Image();im.src="data:image/svg+xml;base64,' + Buffer.from(bytes).toString('base64') + '";await im.decode();const w=200,h=Math.max(1,Math.round((im.naturalHeight||50)*w/(im.naturalWidth||200)));const c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d");x.drawImage(im,0,0,w,h);document.getElementById("o").textContent="MARK"+JSON.stringify({w:w,h:h,d:Array.from(x.getImageData(0,0,w,h).data)})+"KRAM";}catch(e){document.getElementById("o").textContent="MARK"+JSON.stringify({err:String(e)})+"KRAM";}})();<\/script></body>';
    writeFileSync(f + '.html', html);
    try { const dom = chromeExecFileSync('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--allow-file-access-from-files', '--virtual-time-budget=5000', '--dump-dom', 'file://' + f + '.html'], { encoding: 'utf8', timeout: 60000, stdio: ['ignore', 'pipe', 'ignore'] }); const m = dom.match(/MARK(.*?)KRAM/); writeFileSync(f + '.json', m ? m[1] : '{}'); } catch (e) { writeFileSync(f + '.json', '{}'); }
  }
  try { const j = JSON.parse(readFileSync(f + '.json', 'utf8')); return j.w ? { w: j.w, h: j.h, data: new Uint8ClampedArray(j.d) } : null; } catch (e) { return null; }
}
function themeOf(name) {
  if (existsSync(DIR + '/' + name + '.raw.json')) { const j = JSON.parse(readFileSync(DIR + '/' + name + '.raw.json', 'utf8')); let t = j.prospect.theme; if (typeof t === 'string') t = JSON.parse(t); return { theme: { ...t, products: (t.products || []).slice(0, MAXP) }, pid: j.prospect.id, src: 'saved gift theme (D1, read-only GET)' }; }
  const j = JSON.parse(readFileSync(DIR + '/' + name + '.products.json', 'utf8'));
  const strip = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const products = j.products.filter((p) => p.images && p.images.length).slice(0, MAXP).map((p, i) => ({ id: p.id, ref: 'PRD-' + String(i + 1).padStart(2, '0'), title: p.title, handle: p.handle, type: p.product_type, description: strip(p.body_html).slice(0, 600), price: p.variants && p.variants[0] && p.variants[0].price, image: p.images[0].src, images: p.images.map((x) => x.src) }));
  return { theme: { url: name === 'ridge' ? 'https://ridge.com' : 'https://bitetoothpastebits.com', name, products }, pid: null, src: 'public products.json (no saved gift; no homepage screenshot)' };
}
const env = { OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY };
let spent = 0; const out = {};
for (const name of (process.env.BRANDS || 'taffy,ridge,bite,nguyen,liquidplus').split(',')) {
  const t0 = Date.now(); const { theme, src } = themeOf(name);
  const shots = []; if (theme.home) { const b = await fetchBytes(theme.home, null); if (b) shots.push({ bytes: b.bytes, mime: b.mime, page: 'home' }); }
  const th = { ...theme, home: undefined };
  const { manifest, blobs } = await ingestTheme(th, { site: theme.url, fetchBytes, screenshots: shots, maxPerProduct: PER });
  const todo = Object.keys(manifest.images).filter((id) => blobs.has(id) && !saved[id]).length;
  if (spent + todo * 0.00012 > MAX_USD) { out[name] = { skipped: 'budget', todo, spent }; continue; }
  const lab = await labelImages(env, manifest, blobs, store, {});
  spent += lab.cost;
  const ix = assetIndex(manifest, lab.labels);
  const ref = (pid) => { const p = ix.product(pid); return p ? (p.legacy_ref || '') + ' ' + p.title : null; };
  const L = ix.heroLadder({ limit: 8 });
  const firstSingle = ix.singleProducts()[0];
  const L1 = firstSingle ? ix.heroLadder({ productId: firstSingle.id, limit: 6 }) : [];
  const pal = (() => { const srcs = ix.paletteSources().slice(0, 10); const roleOf = (id) => (manifest.links.find((l) => l.image_id === id) || {}).role; const ps = srcs.map((s) => ({ pixels: blobs.has(s.image_id) ? pixels(blobs.get(s.image_id).bytes, roleOf(s.image_id) === 'screenshot' ? 320 : 64) : null, weight: s.weight, role: roleOf(s.image_id) })).filter((s) => s.pixels); const lg = manifest.links.find((l) => l.role === 'logo'); const lb = lg && blobs.has(lg.image_id) ? blobs.get(lg.image_id).bytes : null; return ps.length ? paletteFromPixels(ps, lb ? (pixels(lb) || svgPixels(lb)) : null, lb ? svgLogoColour(lb) : null) : { error: 'no pixels' }; })();
  const subj = {}; for (const lb of lab.labels.values()) subj[lb.subject] = (subj[lb.subject] || 0) + 1;
  const singles = ix.singleProducts();
  out[name] = {
    source: src, products: manifest.products.length, images: Object.keys(manifest.images).length, with_bytes: blobs.size, labelled: lab.labels.size, failed: lab.failed.length, calls: lab.calls, cost: lab.cost, subjects: subj, screenshot: shots.length > 0,
    bundles: ix.products().filter((p) => ix.isBundleProduct(p.id)).map((p) => p.title),
    hero_head: L.slice(0, 3).map((x) => ({ rung: x.rung, score: x.score, product: ref(x.product_id), url: x.url || ('prompt: ' + String(x.prompt || '').slice(0, 60)), why: x.why.join('/') })),
    hero_first_product: firstSingle ? { product: firstSingle.title, head: L1.slice(0, 2).map((x) => ({ rung: x.rung, score: x.score, url: x.url || 'prompt-only' })) } : null,
    hero_text_overlay_in_ladder: L.filter((x) => x.image_id && (lab.labels.get(x.image_id) || {}).text_overlay).length, hero_image_rungs: L.filter((x) => x.image_id).length, ladder_ends_prompt: L[L.length - 1].rung === 'R7',
    corners: ix.cornerSources(4).map((x) => ({ rung: x.rung, product: ref(x.product_id), url: x.url })),
    no_card_image: singles.filter((p) => !ix.cardImage(p.id)).map((p) => p.title),
    palette: pal.error ? pal : { dominant: pal.dominant, cta: pal.cta, accent: pal.accent, accent_from: pal.sources.cta, logo_from: pal.sources.logo || null, ground: pal.ground, ink: pal.ink, logo: pal.logo, promo_band_masked: pal.sources.promo_band_masked, from_screenshot: pal.sources.screenshot },
    old_palette: (() => { try { const o = sitePalette(theme); return { dominant: o.dominant, cta: o.cta, ground: o.ground, ink: o.ink }; } catch (e) { return { error: String(e.message).slice(0, 80) }; } })(),
    ms: Date.now() - t0,
  };
}
out._total_cost = +spent.toFixed(5);
writeFileSync(DIR + '/replay-results.json', JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 1).slice(0, 200));
