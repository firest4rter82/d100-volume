// t57 v252b: admin-only model-compare test route (no production pipeline change)
import fs from 'node:fs';
import { imageCall, CMP_MODELS, modelCompareRoute } from '../src/design/library/model-compare.js';
import { sceneFor } from '../src/design/library/scene-map.js';
let failed = 0; const ok = (c, m) => { if (c) console.log('ok  ', m); else { failed++; console.error('FAIL', m); } };
const bodies = [];
globalThis.fetch = async (u, i) => { bodies.push(JSON.parse(i.body)); const n = bodies.length; return { ok: true, status: 200, json: async () => ({ data: [{ b64_json: 'AAAA' }], usage: n === 1 ? { cost: 0.0123 } : {} }) }; };
const a = await imageCall({ OPENROUTER_API_KEY: 'x' }, { model: CMP_MODELS[0], prompt: 'p', refDataUrl: 'data:image/jpeg;base64,AA' });
const b = await imageCall({ OPENROUTER_API_KEY: 'x' }, { model: CMP_MODELS[1], prompt: 'p', refDataUrl: 'data:image/jpeg;base64,AA' });
ok(a.cost === 0.0123 && b.cost === null, 'cost is the API usage.cost, or null when missing (never estimated)');
ok(bodies[0].resolution === '1K' && bodies[0].aspect_ratio === '2:3' && bodies[0].input_references[0].image_url.url.startsWith('data:'), 'same params as callKitImage: 1K, 2:3, input_references');
ok(CMP_MODELS.join() === 'tencent/hy-image-v3.5-preview,black-forest-labs/flux-3-1-image,meta/muse-image', 'the three models');
const ss = [0, 1, 2].map((v) => sceneFor('', v, { primary: 'Mocha Protein Oats PROTEIN OVERNIGHT OATS' }).scene);
ok(new Set(ss).size === 3, 'three different settings for the category');
const r = await modelCompareRoute(new Request('https://x/api/design/library/seedream-test/compare', { method: 'GET' }), { KV: {} }, new URL('https://x/api/design/library/seedream-test/compare'));
ok(r.status === 405, 'compare route is POST only');
const src = fs.readFileSync('src/design/library/model-compare.js', 'utf8');
ok(!/makeScenes|makeCorners/.test(src.replace(/\/\/.*$/gm, '')), 'does not touch the production scene / corner functions');
if (failed) process.exit(1); console.log('t57 v252b: all ok');
