import { strictCall } from './design/library/haiku.js';
// Shared OpenRouter vision call (Claude Haiku 5.5 strict JSON since v252). Used by the image ranker and the rendered-email visual QA.
// Never throws: returns { json, model, ms, prompt, completion, cost, error }. The key comes from the Worker env (OPENROUTER_API_KEY), never logged.
export const VISION_MODEL = 'anthropic/claude-haiku-5.5'; // t57 v252: Haiku only
export const VISION_FALLBACK = null; // t57 v252: no fallback model

// tolerant JSON: strips fences, takes the outermost braces, and as a last resort salvages the complete {...} objects of a cut-off array
export function parseModelJson(text) {
  let s = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { } }
  const arr = s.indexOf('[');
  if (arr >= 0) {
    const objs = []; const re = /\{[^{}]*\}/g; let m;
    while ((m = re.exec(s.slice(arr)))) { try { objs.push(JSON.parse(m[0])); } catch (e) { } }
    if (objs.length) return { images: objs, _salvaged: true };
  }
  return null;
}

// content: OpenAI-style content parts. opts: { system, content, maxTokens, timeoutMs, models (ignored), label, validate(json) -> bool }
// t57 v252 (the owner t566u): every vision call is Claude Haiku 5.5 in strict JSON mode (haiku.js strictCall: json_object, reasoning off,
// max_tokens >= 12000, finish_reason check, mime-sniffed images, one Haiku retry on an invalid reply). Gemini Flash-Lite and every
// fallback model are gone: a failed call returns json null and the caller uses its deterministic default.
export async function visionJson(env, { system, content, maxTokens = 3000, timeoutMs = 20000, models = null, label = 'vision', validate = null } = {}) {
  const r = await strictCall(env, { system, content, maxTokens, timeoutMs: Math.max(30000, timeoutMs), label, validate: validate ? (j) => (validate(j) ? true : 'failed the caller check') : null });
  return { json: r.json, model: r.model, ms: r.ms, prompt: r.prompt, completion: r.completion, cost: r.cost, error: r.error };
}

export function toBase64(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  // t57 v246: btoa per 3-byte-aligned chunk (0x6000 = 3 x 8192), so the whole image never sits in memory as a binary string next to its base64
  const parts = []; for (let q = 0; q < u8.length; q += 0x6000) parts.push(btoa(String.fromCharCode.apply(null, u8.subarray(q, q + 0x6000))));
  return parts.join('');
}
