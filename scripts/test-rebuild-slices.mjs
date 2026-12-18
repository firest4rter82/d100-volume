// Rebuild slices tests (offline): pixel palette, shadow adapter, hero ladder wiring, single-label consumers, old system removed,
// plus the two v262 fixes (T-OFFER duplicate amount, category pill overlap).
import { paletteFromPixels, promoBandRows, kmeans, rgbToLab } from '../src/assets/palette.js';
import { heroText } from '../src/design/library/sections.js';
import { offerCategoryTiles } from '../src/design/library/sections-z.js';
import { readFileSync } from 'node:fs';

let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (c) console.log('ok - ' + msg); else { fails++; console.log('FAIL ' + msg); } };
globalThis.__rebuildOk = ok;
const img = (w, h, fill) => { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fill(x, y); const i = (y * w + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = c[3] == null ? 255 : c[3]; } return { w, h, data: d }; };

// ---- pixel palette ----
const RED = [214, 30, 50], PURPLE = [129, 125, 183], CREAM = [250, 244, 232], NAVY = [53, 51, 75], BLUE = [30, 120, 220];
// homepage: a red sale band on top (6 rows), a purple header, a cream page, navy text blocks, a purple button
const shot = img(64, 100, (x, y) => (y < 6 ? RED : y < 22 ? PURPLE : (y > 60 && y < 66 && x > 10 && x < 50) ? NAVY : (y > 80 && y < 86 && x > 20 && x < 44) ? PURPLE : CREAM));
const pack = img(40, 40, (x, y) => (x > 10 && x < 30 ? BLUE : [255, 255, 255]));
ok(promoBandRows(shot) === 6, 'a uniform sale band at the top of the screenshot is detected by pixels (' + promoBandRows(shot) + ' rows)');
const P = paletteFromPixels([{ pixels: shot, weight: 3, role: 'screenshot' }, { pixels: pack, weight: 1, role: 'product' }], img(20, 20, (x) => (x < 10 ? PURPLE : [255, 255, 255, 0])));
ok(P.from === 'pixels' && P.sources.promo_band_masked, 'palette is computed from pixels with the promo band masked');
const near = (hex, c) => { const h = hex.replace('#', ''); return Math.abs(parseInt(h.slice(0, 2), 16) - c[0]) + Math.abs(parseInt(h.slice(2, 4), 16) - c[1]) + Math.abs(parseInt(h.slice(4, 6), 16) - c[2]) < 30; };
ok(near(P.dominant, PURPLE), 'dominant = the site purple, not the sale red or the blue product (' + P.dominant + ')');
ok(near(P.ground, CREAM), 'ground = the cream page (' + P.ground + ')');
ok(P.ink && (near(P.ink, NAVY) || near(P.ink, PURPLE) || P.ink === '#111111'), 'ink is a dark readable colour (' + P.ink + ')');
ok(P.logo && near(P.logo, PURPLE), 'logo colour read from the logo pixels (transparent pixels ignored) (' + P.logo + ')');
ok(!P.button_colours.some((c) => near(c, RED)), 'the sale red never reaches the button colours');
{ const a = kmeans([{ lab: rgbToLab(0, 0, 0), rgb: [0, 0, 0], w: 1 }, { lab: rgbToLab(255, 255, 255), rgb: [255, 255, 255], w: 1 }], 8); const b = kmeans([{ lab: rgbToLab(0, 0, 0), rgb: [0, 0, 0], w: 1 }, { lab: rgbToLab(255, 255, 255), rgb: [255, 255, 255], w: 1 }], 8); ok(JSON.stringify(a) === JSON.stringify(b) && a.length === 2, 'k-means is deterministic'); }
const noShot = paletteFromPixels([{ pixels: pack, weight: 1, role: 'product' }]);
ok(noShot.sources.screenshot === false && noShot.ground, 'no screenshot: palette still comes from the product pixels');
{ const ORANGE = [210, 120, 50]; // a homepage whose big textured hero photo is orange; the site UI (header, buttons) is purple
  const tex = img(64, 100, (x, y) => (y < 8 ? PURPLE : y < 70 ? [ORANGE[0] + ((x * 7 + y * 13) % 40) - 20, ORANGE[1] + ((x * 11 + y * 5) % 40) - 20, ORANGE[2] + ((x * 3 + y * 17) % 30) - 15] : (y > 80 && y < 86 && x > 20 && x < 44) ? PURPLE : CREAM));
  const P2 = paletteFromPixels([{ pixels: tex, weight: 3, role: 'screenshot' }]);
  ok(near(P2.dominant, PURPLE), 'a big textured photo on the homepage does not outweigh the flat UI colour (' + P2.dominant + ')'); }
ok(/t\.pixel_palette/.test(readFileSync(process.cwd() + '/src/design/library/tokens.js', 'utf8')), 'tokens.js reads the pixel palette when present (same output shape)');

// ---- v262 fixes ----
{ const ctx = { k: { ob: { amount: '$8' }, pop: '#817DB7', popInk: '#111111', ink: '#111111', paper: '#FFFFFF', sand: '#F5F5F5' }, t: {} };
  let h = ''; try { h = heroText(ctx, { text_style: 'T-OFFER', headline: "The World's Best Taffy. Take $8 off.", cta: 'Shop', href: '#' }); } catch (e) { h = 'ERR ' + e.message; }
  ok(!/data-text-hero-lead="offer"/.test(h) && !/^ERR/.test(h), 'T-OFFER: no big "$8 OFF" when the headline already says $8 off');
  let h2 = ''; try { h2 = heroText(ctx, { text_style: 'T-OFFER', headline: 'Welcome to Taffy', cta: 'Shop', href: '#' }); } catch (e) { h2 = 'ERR ' + e.message; }
  ok(/data-text-hero-lead="offer"/.test(h2), 'T-OFFER keeps the big amount when the headline does not state it'); }
{ const ctx = { k: { paper: '#FFFFFF', ink: '#111111' }, t: { url: 'https://x.com', nav: ['Flavors', 'Holiday', 'Gifts', 'Gift Boxes', 'Create Your Own Gift', 'Combos'] } };
  const h = offerCategoryTiles(ctx, {}); const pills = h.match(/class="caps z-cat-pill"[^>]*style="[^"]*"/g) || [];
  ok(pills.length === 6 && pills.every((p) => /line-height:16px/.test(p)) && /line-height:0/.test(h), 'category pills set their own line-height inside the line-height:0 flow (two-line labels never overlap)'); }

// ---- slice 4: hero ladder wired into the scene kit (never an empty candidate list; ends at prompt-only Muse) ----
{ const { ladderCands, scenePromptOnly, makeScenes } = await import('../src/design/library/scene-kit.js');
  const { assetIndex } = await import('../src/assets/label-api.js');
  const { applyAssetsToCatalogue } = await import('../src/assets/catalogue-adapter.js');
  const man = { products: [{ id: 'prd_a', title: 'Orange Dreamsicle', type: 'Individual', legacy_ref: 'PRD-01', description_id: 'dsc_a' }, { id: 'prd_b', title: 'Island Gift Box', type: 'Gift Box', legacy_ref: 'PRD-02' }],
    descriptions: [{ id: 'dsc_a', product_id: 'prd_a', text: 'Citrus and vanilla salt water taffy in a tube.' }], reviews: [],
    images: { img_1: { id: 'img_1', url: 'https://cdn/x/orange-front.jpg' }, img_2: { id: 'img_2', url: 'https://cdn/x/box.jpg' } },
    links: [{ image_id: 'img_1', owner_id: 'prd_a', owner_kind: 'product', role: 'product', position: 0 }, { image_id: 'img_2', owner_id: 'prd_b', owner_kind: 'product', role: 'product', position: 0 }] };
  const lb = (id, o) => [id, { image_id: id, products: [], view: 'front', subject: 'single-product', framing: 'packshot', background: 'plain', quality: 'sharp', text_overlay: false, people: false, pack_visible: true, ...o }];
  const ix = assetIndex(man, new Map([lb('img_1', { products: ['prd_a'] }), lb('img_2', { products: ['prd_b'], subject: 'bundle' })]));
  const cat = { brand: 'Taffy', products: [{ id: 'PRD-01', title: 'Orange Dreamsicle', name: 'Orange Dreamsicle' }, { id: 'PRD-02', title: 'Island Gift Box', name: 'Island Gift Box' }] };
  applyAssetsToCatalogue(cat, ix);
  globalThis.__rebuildMan = man; globalThis.__rebuildLabels = new Map([lb('img_1', { products: ['prd_a'] }), lb('img_2', { products: ['prd_b'], subject: 'bundle' })]);
  globalThis.__rebuildCat = () => ({ brand: 'Taffy', products: [{ id: 'PRD-01', title: 'Orange Dreamsicle', name: 'Orange Dreamsicle' }, { id: 'PRD-02', title: 'Island Gift Box', name: 'Island Gift Box' }] });
  const c = ladderCands(cat, ix.heroLadder({ limit: 24 }));
  __rebuildOk(c.length === 1 && c[0].id === 'PRD-01' && c[0].rung === 'R1' && !c.some((x) => /box\.jpg/.test(x.url)), 'scene kit candidates come from the ladder (clean front first, never the bundle)');
  const p0 = scenePromptOnly({ scene: { scene: 'On a sunny kitchen windowsill.', bg: 'soft window light' }, product: 'Orange Dreamsicle: Citrus and vanilla salt water taffy' });
  __rebuildOk(/Orange Dreamsicle/.test(p0) && !/reference|LAYOUT GUIDE/i.test(p0) && /NO people/.test(p0), 'prompt-only Muse prompt names the product, asks for no people / no text, and needs no reference');
  // a brand whose every picture is a text panel: no image rung, the ladder ends at R7 and the scene kit still makes heroes (prompt-only Muse)
  const ix2 = assetIndex(man, new Map([lb('img_1', { products: ['prd_a'], subject: 'text-graphic' }), lb('img_2', { products: ['prd_b'], subject: 'text-graphic' })]));
  const cat2 = { brand: 'Taffy', products: [{ id: 'PRD-01', title: 'Orange Dreamsicle', name: 'Orange Dreamsicle', description: 'Citrus taffy' }, { id: 'PRD-02', title: 'Island Gift Box', name: 'Island Gift Box' }] };
  applyAssetsToCatalogue(cat2, ix2);
  const calls = []; const realFetch = globalThis.fetch;
  globalThis.fetch = async (u, init) => { const b = JSON.parse((init && init.body) || '{}'); calls.push({ model: b.model, ref: !!b.input_references, gateParts: (b.messages && b.messages[1] && Array.isArray(b.messages[1].content)) ? b.messages[1].content.filter((x) => x.type === 'image_url').length : null });
    if (/muse/i.test(b.model || '')) return new Response(JSON.stringify({ data: [{ b64_json: '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCABgAEADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDt6KKK886wooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKAP/2Q==', media_type: 'image/jpeg' }], usage: { cost: 0.01 } }), { status: 200 });
    if (/haiku/i.test(b.model || '')) return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ looks_good: true, product_recognisable: true, name_badly_wrong: false, people: false, added_text: false, score: 8 }) }, finish_reason: 'stop' }], usage: { prompt_tokens: 100, completion_tokens: 20 } }), { status: 200 });
    return new Response(JSON.stringify({ error: { message: 'offline' } }), { status: 500 }); };
  const kv = new Map(); const env = { OPENROUTER_API_KEY: 'test', KV: { get: async () => null, put: async (k, v) => { kv.set(k, v); }, getWithMetadata: async () => ({ value: null }) } };
  const fakeBrowser = (env_, fn) => fn({ newPage: async () => ({ setContent: async () => { }, evaluate: async () => ({}), close: async () => { } }) });
  let sk = null, err = null;
  try { sk = await makeScenes(env, { p: { id: 'pz', brand_name: 'Taffy', theme: { colors: {} } }, cat: cat2, k: { paper: '#FFFFFF' }, origin: '', putImage: async () => '/a/img_test', withBrowser: fakeBrowser, force: true }); } catch (e) { err = e; }
  globalThis.fetch = realFetch;
  const muse = calls.filter((x) => /muse/i.test(x.model || ''));
  __rebuildOk(!err && sk && sk.ladder && sk.ladder.prompt_only === true && sk.prompt_only === true, 'no usable photo: the ladder hands the scene kit a prompt-only source (no early return) ' + (err ? err.message : JSON.stringify(sk && sk.errors)));
  __rebuildOk(muse.length >= 1 && muse.every((x) => !x.ref), 'prompt-only scenes call Muse with no reference image (' + muse.length + ' calls)');
  __rebuildOk(sk && sk.scenes && sk.scenes.some((x) => x.pass), 'a prompt-only scene passes the gate and becomes a hero (' + (sk && sk.scenes ? sk.scenes.map((x) => x.pass + ':' + (x.reasons || []).join('/')).join(' | ') : '') + ')');
  __rebuildOk(calls.every((x) => !/gemini|sonnet|flash-lite|llama/i.test(x.model || '')), 'only Muse / Haiku / DeepSeek are called (' + [...new Set(calls.map((x) => x.model))].join(', ') + ')');
}

// ---- slices 5 + 6: consumers read the single label store; the old label system is gone ----
{
  const { existsSync } = await import('node:fs');
  const root = process.cwd();
  const gone = ['src/image-rank.js', 'src/design/library/image-class.js', 'src/design/library/photo-audit.js', 'src/design/library/asset-decision.js', 'src/design/library/asset-apply.js', 'src/design/library/packshot-ai.js', 'src/design/library/hero-ai.js', 'src/design/library/hero-pick.js'];
  ok(gone.every((f) => !existsSync(root + '/' + f)), 'old label system deleted (image-rank, image-class, photo-audit, asset-decision, asset-apply, packshot-ai, hero-ai, hero-pick)');
  const { execSync } = await import('node:child_process');
  const refs = execSync("grep -rlE \"(from|import\\() *['\\\"][^'\\\"]*(image-rank|image-class|photo-audit|asset-decision|asset-apply|packshot-ai|hero-ai|hero-pick)\\.js\" src || true", { cwd: root, encoding: 'utf8' }).trim();
  ok(refs === '', 'no source file imports a deleted module' + (refs ? ' (' + refs.replace(/\n/g, ', ') + ')' : ''));
  const pr = readFileSync(root + '/src/design/library/photo-rules.js', 'utf8');
  ok(!/photoView|BACK_FILE|FRONT_FILE|NOT_A_SINGLE/.test(pr.replace(/\/\/.*$/gm, '')), 'photo-rules has no filename view rules (views come from vision labels)');
  const cg = readFileSync(root + '/src/design/library/catalogue.js', 'utf8');
  ok(!/LIFE_FILE|JUNK_FILE|TEXT_FILE|classifyAsset/.test(cg), 'catalogue has no filename kind rules');
  const all = execSync('cat src/assets/*.js src/design/library/route.js src/design/library/scene-kit.js', { cwd: root, encoding: 'utf8' });
  ok(!/gemini|sonnet|flash-lite|llama/i.test(all.replace(/\/\/.*$/gm, '')), 'asset pipeline code names no banned model');
  const { applyAssetsToCatalogue, cornerPoolFromIndex, heroCandidates } = await import('../src/assets/catalogue-adapter.js');
  const { cornerPoolFor } = await import('../src/design/library/route.js');
  const { assetIndex } = await import('../src/assets/label-api.js');
  if (typeof assetIndex === 'function' && globalThis.__rebuildMan) {
    const ix = assetIndex(globalThis.__rebuildMan, globalThis.__rebuildLabels);
    const cat = globalThis.__rebuildCat(); applyAssetsToCatalogue(cat, ix);
    const pool = cornerPoolFor(cat);
    ok(pool.length >= 1 && pool.every((u) => !/box\.jpg/.test(u)) && JSON.stringify(pool) === JSON.stringify(cornerPoolFromIndex(cat)), 'corners read only the label store (no bundle, same as cornerPoolFromIndex)');
    ok(heroCandidates(cat, 6).every((h) => !/box\.jpg/.test(h.url || '')), 'hero candidates never use a bundle photo');
    ok(cat.products.find((p) => p.id === 'PRD-02').bundle === true && !cat.products.find((p) => p.id === 'PRD-01').bundle, 'bundles come from vision labels + product type and are marked on the catalogue');
  }
}


// ---- follow-up fixes (the owner, Dec 15 9:56 PM): accent from screenshot UI shapes, SVG logo colour, bundle signals, text-overlay heroes, regenerate clears labels ----
{
  const PAL = await import('../src/assets/palette.js');
  const { bundleDataSignals, assetIndex } = await import('../src/assets/label-api.js');
  // accent: a blue header bar + a small pink button -> accent is the pink button
  const BLUE = [0, 50, 199], PINK = [253, 88, 136], SKY = [192, 234, 248], GOLD = [232, 192, 110];
  const shot = img(320, 200, (x, y) => (y >= 12 && y < 19 && x >= 241 && x < 270) ? PINK : (y >= 9 && y < 21) ? BLUE : (x > 170 && y > 40 && y < 150) ? GOLD : SKY);
  const A = PAL.paletteFromPixels([{ pixels: shot, weight: 3, role: 'screenshot' }]);
  __rebuildOk(A.accent && near(A.accent, PINK) && near(A.cta, PINK), 'accent = the screenshot button whose hue differs from the site bars (pink ' + A.accent + ')');
  const shapes = PAL.uiShapes(shot);
  __rebuildOk(shapes.bars.some((b) => near(b.hex, BLUE)) && shapes.buttons.some((b) => near(b.hex, PINK)), 'UI shapes: header bar and button found by connected components');
  // no screenshot: accent is dark / neutral, never the product colour
  const redPack = img(40, 40, (x, y) => (x > 8 && x < 32 ? [181, 11, 19] : [236, 235, 232]));
  const NS = PAL.paletteFromPixels([{ pixels: redPack, weight: 1, role: 'product' }]);
  __rebuildOk(NS.accent && !near(NS.accent, [181, 11, 19]) && !NS.dominant, 'no screenshot: accent is dark / neutral and product red is not the brand colour (' + NS.accent + ', dominant ' + NS.dominant + ')');
  // SVG logo colour from markup (white logo stays white)
  const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><path fill="white" d="M0 0"/><path fill="none"/></svg>');
  __rebuildOk(PAL.isSvg(svg) && PAL.svgLogoColour(svg) === '#FFFFFF' && PAL.svgLogoColour(new TextEncoder().encode('<svg><path fill="#1E1E1D"/></svg>')) === '#1E1E1D', 'SVG logo colours are read from the markup');
  const LW = PAL.paletteFromPixels([{ pixels: shot, weight: 3, role: 'screenshot' }], img(20, 10, () => [255, 255, 255]));
  __rebuildOk(LW.logo === '#FFFFFF', 'a white (light) logo colour is read (' + LW.logo + ')');
  // bundles: product data signals
  __rebuildOk(!bundleDataSignals({ title: 'Original 4 oz Phin Filter', type: 'Brew Tools', tags: ['1 serving', 'Single items'] }).yes, '"Original 4 oz Phin Filter" is not a bundle (4 oz is a size)');
  __rebuildOk(bundleDataSignals({ title: 'Fruity Combo - 3 Tube Box', type: 'GOAT', tags: ['3 Tubes', 'Combined Boxes'] }).yes, '"Fruity Combo - 3 Tube Box" is a bundle (pack count 3)');
  __rebuildOk(!bundleDataSignals({ title: 'Ridge Wallet - Rodeo Red', type: 'EDC - Wallets - Ridge Wallet - SINGLE', tags: ['bundle-wallet'] }).yes && !bundleDataSignals({ title: 'Deodorant Kit 1-Pack', type: 'Deodorant' }).yes, 'a "bundle-wallet" tag or a 1-pack kit is not a bundle');
  if (globalThis.__rebuildMan) {
    const man = JSON.parse(JSON.stringify(globalThis.__rebuildMan));
    man.products.find((p) => p.id === 'prd_b').type = 'Gift Box';
    // text overlay image excluded from every image step
    const labels = new Map(globalThis.__rebuildLabels);
    const l1 = { ...labels.get('img_1'), text_overlay: true }; labels.set('img_1', l1);
    const ix = assetIndex(man, labels);
    __rebuildOk(!ix.heroLadder({ limit: 24 }).some((x) => x.image_id === 'img_1'), 'an image with added text never enters the hero ladder image steps');
    const ix2 = assetIndex(man, globalThis.__rebuildLabels);
    __rebuildOk(ix2.heroLadder({ limit: 24 }).some((x) => x.image_id === 'img_1'), 'the same image without added text is a hero candidate');
    // phin-style: multi-product photos do not make a bundle
    const man3 = JSON.parse(JSON.stringify(globalThis.__rebuildMan)); man3.products[0].tags = ['Single items'];
    const lab3 = new Map(globalThis.__rebuildLabels); lab3.set('img_1', { ...lab3.get('img_1'), subject: 'multi-product' });
    __rebuildOk(!assetIndex(man3, lab3).isBundleProduct('prd_a'), 'multi-product photos alone never make a single item a bundle');
  }
  // regenerate clears the gift's vision labels; within-run reuse still works
  const { memoryStore } = await import('../src/assets/label-store.js');
  const st = memoryStore();
  await st.putLabels([{ image_id: 'img_x', v: 1 }, { image_id: 'img_y', v: 1 }]);
  await st.addOwners('g1', ['img_x', 'img_y']); await st.addOwners('g2', ['img_y']);
  __rebuildOk((await st.getLabels(['img_x'], 1)).size === 1, 'labels are reused within a run (cache hit before regenerate)');
  await st.clearProspect('g1');
  __rebuildOk((await st.getLabels(['img_x'], 1)).size === 0 && (await st.getLabels(['img_y'], 1)).size === 1, 'regenerate clears this gift vision labels; a label another gift still owns stays');
  const rr = readFileSync(process.cwd() + '/src/regen-reset.js', 'utf8');
  __rebuildOk((rr.match(/await clearAssetLabels\(env, p\);/g) || []).length === 2 && /freshStart[\s\S]*clearAssetLabels/.test(rr), 'fresh start and the sweep both clear the gift vision labels');
}

{
  const { taskList } = await import('../src/gen-state.js');
  const { packageTypeOf } = await import('../src/package-type.js');
  const ts = taskList(15, 'popup_w1');
  const w = ts.filter((t) => t.stage === 'welcome' && t.slots);
  __rebuildOk(packageTypeOf({ gen_opts: { package_type: 'popup_w1' } }) === 'popup_w1' && ts.some((t) => t.key === 'popup_render') && w.length === 1 && w[0].slots.join() === 'welcome-1' && !ts.some((t) => t.stage === 'campaigns' || t.stage === 'calendar'), 'test package popup_w1 builds the 4-step pop-up and Welcome 1 only');
  const lib = readFileSync(process.cwd() + '/src/design/library/pipeline-lib.js', 'utf8');
  __rebuildOk(/slots: flowSlotsOf\(p\)/.test(lib) && /pk\.welcome_slots \|\|/.test(lib), 'the flow library run takes its slots from the package (no hard-coded 8 welcomes)');
}

export { ok };
const extra = process.env.REBUILD_EXTRA ? await import(process.env.REBUILD_EXTRA) : null;
console.log(n - fails + '/' + n + ' passed');
if (fails) process.exit(1);
