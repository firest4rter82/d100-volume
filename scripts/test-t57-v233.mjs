// v233 (t468u): production text LLM = deepseek-v4.1-flash-1017 on Cloudflare then DeepInfra, reasoning off; specific button labels
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chat, MODEL, PROVIDER_PREF, estimateCost, MODEL_PRICE } from '../src/generate.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('ok - ' + m); };
ok(MODEL === 'deepseek/deepseek-v4.1-flash-1017', 'text model is deepseek-v4.1-flash-1017');
const pref = PROVIDER_PREF({});
ok(JSON.stringify(pref.order) === '["Cloudflare","DeepInfra"]' && JSON.stringify(pref.only) === '["Cloudflare","DeepInfra"]' && pref.allow_fallbacks === true, 'providers: Cloudflare then DeepInfra, restricted to those two');
const calls = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => { const b = JSON.parse(init.body); calls.push(b); return new Response(JSON.stringify({ choices: [{ message: { content: '{"a":1}' } }], usage: { prompt_tokens: 1000, completion_tokens: 200, cost: 0.000135 } }), { status: 200 }); };
const usage = { prompt: 0, completion: 0, cost: 0 };
const r = await chat({ OPENROUTER_API_KEY: 'x' }, [{ role: 'user', content: 'hi' }], usage);
globalThis.fetch = realFetch;
ok(r && r.a === 1 && calls.length === 1, 'one call on success');
ok(calls[0].model === MODEL && calls[0].reasoning && calls[0].reasoning.enabled === false, 'request sends the new model with reasoning off');
ok(calls[0].provider.only.join() === 'Cloudflare,DeepInfra' && calls[0].provider.order[0] === 'Cloudflare', 'request pins the providers');
ok(Math.abs(usage.cost - 0.000135) < 1e-9 && usage.model === MODEL, 'cost comes from the OpenRouter usage cost and the model is recorded');
// a failure retries the same model once and never another model
const seen = [];
globalThis.fetch = async (url, init) => { seen.push(JSON.parse(init.body).model); return new Response('{"error":{"message":"boom"}}', { status: 502 }); };
await chat({ OPENROUTER_API_KEY: 'x' }, [{ role: 'user', content: 'hi' }], { prompt: 0, completion: 0, cost: 0 });
globalThis.fetch = realFetch;
ok(seen.length === 3 && seen.every((m) => m === MODEL), 'a failed call retries the same model (v259: plus one paused DeepSeek retry instead of Workers AI); no other model is tried');
ok(estimateCost({ prompt: 1e6, completion: 1e6 }) === Math.round((MODEL_PRICE.in + MODEL_PRICE.out) * 10000) / 10000 && MODEL_PRICE.in === 0.075 && MODEL_PRICE.out === 0.3, 'fallback cost estimate uses the V4.1 Flash price ($0.075 / $0.30 per M)');
ok(estimateCost({ cost: 0.0123, prompt: 5, completion: 5 }) === 0.0123, 'a real OpenRouter cost wins over the estimate');
const src = fs.readFileSync('src/design/library/planner.js', 'utf8');
ok(!src.includes('"cta":"Shop now"'), 'planner JSON spec no longer shows "Shop now" as the example button label');
ok(/BUTTON LABELS ARE SPECIFIC/.test(src) && /at most once/.test(src), 'planner system prompt demands email-specific button labels');
const cc = fs.readFileSync('src/design/library/campaign-copy.js', 'utf8');
ok(!/Shop now" style/.test(cc) && /specific to the angle/.test(cc), 'campaign copy prompt asks for angle-specific close buttons');
for (const f of ['src/design/library/art-director.js', 'src/vision.js']) { const t = fs.readFileSync(f, 'utf8'); ok(!/deepseek-v4.1/.test(t), f + ' is untouched (no DeepSeek swap)'); }
console.log('T468 TESTS PASS: ' + n);
