// t57 v252 (the owner t566u): the ONE orchestration / QA model call. Every Haiku call in D100 goes through strictCall():
//   - response_format json_object, reasoning OFF, max_tokens >= 12000 (Haiku failed non-JSON twice at the old 6000 cap on reasoning tokens)
//   - finish_reason checked: a 'length' (truncated) reply is never parsed as a plan
//   - every image part is mime-sniffed from its bytes (Haiku rejects JPEG bytes labelled PNG)
//   - a code validator checks the reply; an invalid / truncated reply is retried ONCE on Haiku, then the caller uses its deterministic default
// No other model is ever called here (no Sonnet, no Gemini, no fallback models).
export const HAIKU_MODEL = 'anthropic/claude-haiku-5.5';
export const HAIKU_MIN_TOKENS = 12000;
const PRICE_IN = 0.10 / 1e6, PRICE_OUT = 0.50 / 1e6;

export function sniffMimeBytes(u8) {
  if (!u8 || u8.length < 12) return null;
  if (u8[0] === 0xff && u8[1] === 0xd8) return 'image/jpeg';
  if (u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4e && u8[3] === 0x47) return 'image/png';
  if (u8[0] === 0x52 && u8[1] === 0x49 && u8[2] === 0x46 && u8[3] === 0x46 && u8[8] === 0x57 && u8[9] === 0x45) return 'image/webp';
  if (u8[0] === 0x47 && u8[1] === 0x49 && u8[2] === 0x46) return 'image/gif';
  return null;
}
export function sniffB64(b64) {
  try { const s = atob(String(b64 || '').slice(0, 24)); const u8 = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i); return sniffMimeBytes(u8); } catch (e) { return null; }
}
// data:<label>;base64,<bytes> -> the label the bytes really have
export function fixDataUrl(url) {
  const m = String(url || '').match(/^data:([^;,]*);base64,(.*)$/s);
  if (!m) return url;
  const real = sniffB64(m[2]);
  return real && real !== m[1] ? 'data:' + real + ';base64,' + m[2] : url;
}
export function fixContentMimes(content) {
  if (!Array.isArray(content)) return content;
  return content.map((c) => (c && c.type === 'image_url' && c.image_url && typeof c.image_url.url === 'string' && c.image_url.url.startsWith('data:')) ? { ...c, image_url: { ...c.image_url, url: fixDataUrl(c.image_url.url) } } : c);
}

// tolerant JSON read (fences, outer braces); a truncated reply is rejected before this is reached
export function parseJsonReply(text) {
  const s = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try { return JSON.parse(s); } catch (e) { }
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { } }
  return null;
}

// one strict Haiku call (+ at most one retry on an invalid / truncated reply). Never throws.
// opts: { system, content, maxTokens, timeoutMs, label, validate(json) -> true | string (reason), temperature, fetchImpl }
export async function strictCall(env, { system, content, maxTokens = HAIKU_MIN_TOKENS, timeoutMs = 60000, label = 'haiku', validate = null, temperature = 0.2, retries = 1, fetchImpl = null } = {}) {
  const out = { json: null, model: null, ms: 0, prompt: 0, completion: 0, cost: 0, error: null, attempts: 0, finish: null };
  const key = env && env.OPENROUTER_API_KEY;
  if (!key) { out.error = 'no OPENROUTER_API_KEY'; return out; }
  const f = fetchImpl || fetch;
  const t0 = Date.now();
  const msgs = [{ role: 'system', content: String(system || '') + ' Reply with ONE JSON object only, no prose.' }, { role: 'user', content: fixContentMimes(content) }];
  for (let n = 0; n <= retries; n++) {
    const left = timeoutMs - (Date.now() - t0);
    if (left < 4000) { out.error = out.error || 'out of time'; break; }
    out.attempts++; out.model = HAIKU_MODEL;
    try {
      const r = await f('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + key, 'content-type': 'application/json', 'HTTP-Referer': 'https://app.yourdomain.com', 'X-Title': 'YOUR_AGENCY_NAME Gift Platform ' + label },
        body: JSON.stringify({ model: HAIKU_MODEL, temperature, max_tokens: Math.max(HAIKU_MIN_TOKENS, maxTokens | 0), response_format: { type: 'json_object' }, reasoning: { enabled: false }, usage: { include: true }, messages: msgs }),
        signal: AbortSignal.timeout(left),
      });
      const j = await r.json().catch(() => ({}));
      const u = j.usage || {};
      out.prompt += u.prompt_tokens || 0; out.completion += u.completion_tokens || 0;
      out.cost += Number(u.cost) || Number(u.total_cost) || ((u.prompt_tokens || 0) * PRICE_IN + (u.completion_tokens || 0) * PRICE_OUT);
      if (!r.ok) { out.error = 'OpenRouter ' + r.status + ': ' + String((j.error && (j.error.message || JSON.stringify(j.error))) || '').slice(0, 140); if (r.status === 400 || r.status === 401 || r.status === 402) break; continue; }
      const ch = (j.choices || [])[0] || {};
      out.finish = ch.finish_reason || ch.native_finish_reason || null;
      if (out.finish === 'length' || out.finish === 'max_tokens') { out.error = 'reply truncated (finish_reason ' + out.finish + ')'; continue; }
      const parsed = parseJsonReply(ch.message && ch.message.content);
      if (!parsed || typeof parsed !== 'object') { out.error = 'reply was not JSON'; continue; }
      const ok = validate ? validate(parsed) : true;
      if (ok !== true) { out.error = 'invalid reply: ' + (typeof ok === 'string' ? ok : 'failed validation'); continue; }
      out.json = parsed; out.error = null; break;
    } catch (e) {
      out.error = /abort|timeout/i.test(String(e && (e.name + e.message))) ? 'timed out after ' + Math.round(timeoutMs / 1000) + 's' : String(e && e.message || e).slice(0, 160);
      if (/timed out/.test(out.error)) break;
    }
  }
  out.ms = Date.now() - t0; out.cost = Math.round(out.cost * 1e6) / 1e6;
  try { console.log(JSON.stringify({ evt: label, ok: !!out.json, model: HAIKU_MODEL, ms: out.ms, attempts: out.attempts, finish: out.finish, prompt_tokens: out.prompt, completion_tokens: out.completion, cost_usd: out.cost, error: out.error })); } catch (e) { }
  return out;
}

// run async jobs with at most n in flight (Haiku batches of 4-5 emails run in parallel)
export async function pool(items, n, fn) {
  const res = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; try { res[k] = await fn(items[k], k); } catch (e) { res[k] = { error: String(e && e.message || e) }; } } }));
  return res;
}
export const chunk = (arr, n) => { const out = []; for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out; };
