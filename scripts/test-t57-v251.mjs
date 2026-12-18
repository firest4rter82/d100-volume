// t57 v251 (the owner t561u): Seedream 5.0 Flash hero test route (admin-only, test: KV keys only).
import fs from 'node:fs';
import { verdictOf, sniffMime, scenePrompt, candidatePhotos, GUIDE, GUIDE_JS, SEEDREAM_MODEL, HAIKU_MODEL, MAX_REGEN, MIN_TOP } from '../src/design/library/hero-seedream.js';
import { sceneFor } from '../src/design/library/scene-map.js';
let failed = 0;
const ok = (c, m) => { if (c) console.log('ok  ', m); else { failed++; console.error('FAIL', m); } };
const src = (f) => fs.readFileSync(f, 'utf8');
const mod = src('src/design/library/hero-seedream.js'), route = src('src/design/library/route.js');
ok(SEEDREAM_MODEL === 'bytedance-seed/seedream-5-0-flash' && HAIKU_MODEL === 'anthropic/claude-haiku-5.5' && MAX_REGEN === 1, 'Seedream 5.0 Flash + Haiku only, at most one regeneration');
ok(!/sonnet|gemini|flash-lite|nano-banana/i.test(mod.replace(/seedream-5-0-flash/g, '')), 'no other model named anywhere in the module (no fallback)');
ok(/models: \[HAIKU_MODEL\]/.test(mod) && !/VISION_FALLBACK/.test(mod), 'every Haiku call is pinned to the single Haiku model');
ok(/TEST_PREFIX = 'test:seedream:'/.test(mod) && !/DB\.prepare|UPDATE |INSERT /.test(mod), 'writes only test: KV keys, never D1');
ok(/seedream-test/.test(route) && route.indexOf('seedream-test') > route.indexOf('const authed') && route.indexOf('seedream-test') < route.indexOf("if (req.method === 'POST' && url.pathname === '/api/design/library')"), 'route sits behind the admin auth');
ok(GUIDE.maxHFrac <= 0.31 && GUIDE.bottomFrac - GUIDE.maxHFrac >= 0.62, 'guide: pack top is at 62% or lower');
ok(/'use strict'|async \(src, W, H/.test(GUIDE_JS), 'guide canvas script present');
// verdict
const good = { front_of_pack: true, same_product: true, label_changed: false, added_or_garbled_text: false, people: false, product_fully_visible: true, scene_natural: true, flat_band_or_collage: false, product_box: [640, 250, 960, 760] };
ok(verdictOf(good).pass === true, 'clean image passes');
const bad = (o) => verdictOf({ ...good, ...o });
ok(!bad({ added_or_garbled_text: true, text_seen: ['SALE'] }).pass && /SALE/.test(bad({ added_or_garbled_text: true, text_seen: ['SALE'] }).reasons.join()), 'invented text never ships');
ok(!bad({ product_box: [400, 250, 960, 760] }).pass, 'product above the CTA line fails');
ok(!bad({ product_box: null }).pass && !verdictOf(null).pass && !bad({ front_of_pack: undefined }).pass, 'an unreadable or missing answer counts as a fail');
ok(!bad({ people: true }).pass && !bad({ label_changed: true }).pass && !bad({ scene_natural: false }).pass && !bad({ product_box: [640, 250, 995, 760] }).pass, 'people, changed label, odd scene and a pack off the edge all fail');
ok(MIN_TOP >= 550, 'CTA clearance threshold');
// mime sniff
ok(sniffMime(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])) === 'image/jpeg' && sniffMime(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0])) === 'image/png', 'mime sniffed from bytes');
// scenes + prompt
ok(sceneFor('overnight oats').id === 'breakfast' && sceneFor('beef jerky').id === 'snack' && sceneFor('coffee beans').id === 'hot-drink' && sceneFor('face serum').id === 'skincare' && sceneFor('zzz').id === 'default', 'scene map by product category');
const pr = scenePrompt({ scene: sceneFor('oats'), palette: '#aabbcc', feedback: 'text in image' });
ok(/NO people/.test(pr) && /NO text of any kind/.test(pr) && /UPPER 55%/.test(pr) && /text in image/.test(pr), 'prompt: product only, no text, calm top, retry carries the reason');
// candidates: no merch, no bundles, no backs
const cat = { products: [
  { id: 'a', title: 'Oats Chocolate', price: '5', photos: [{ url: 'https://x/a-front.png', kind: 'product', view: 'front' }, { url: 'https://x/a-back.png', kind: 'product', view: 'back' }] },
  { id: 'b', title: 'Gift Box Bundle', price: '99', tags: ['bundle'], photos: [{ url: 'https://x/b.png', kind: 'product', view: 'front' }] },
  { id: 'c', title: 'Logo Tote Bag', price: '20', photos: [{ url: 'https://x/c.png', kind: 'product', view: 'front' }] },
  { id: 'd', title: 'Oats Berry', price: '5', photos: [{ url: 'https://x/d-lifestyle.png', kind: 'lifestyle', view: 'plain' }, { url: 'https://x/d.png', kind: 'product', view: 'plain' }] } ] };
const cands = candidatePhotos(cat).map((c) => c.url);
/* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */
if (failed) { console.error(failed + ' failed'); process.exit(1); }
console.log('v251: all passed');
