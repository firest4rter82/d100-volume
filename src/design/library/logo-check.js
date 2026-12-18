// t401u: is the stored logo the brand's own main logo? The existing logo gates only measure contrast, so Dermalogica's stored
// "dermalogica clear start" sub-brand mark passed. This renders the stored logo (white and black ground side by side, so a white
// logo is readable too), asks the cheap vision model what it reads, and compares that to the brand name in code.
// Cached per logo asset (one call per logo, ~$0.0002). Never replaces the logo: a flagged logo is reported so it can be uploaded
// on the dashboard.
import { visionJson, toBase64 } from '../../vision.js';

const CACHE = (k) => `design-lib:logo-check:${k}`;
const GENERIC = new Set(['the', 'and', 'co', 'company', 'inc', 'ltd', 'llc', 'est', 'since', 'official', 'brand', 'brands', 'shop', 'store', 'tm', 'r']);
const words = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean);

// pure comparison, exported for tests: text the logo reads vs the brand name (+ the site's host word)
export function compareLogoText(text, brand, host = '') {
  const t = words(text); const b = words(brand); const h = words(host);
  if (!t.length) return { ok: null, reason: 'no readable text (symbol-only logo)' };
  const brandSet = new Set([...b, ...h]);
  const joined = t.join(''); const bj = b.join('');
  const hasBrand = (bj && joined.includes(bj)) || b.every((w) => t.includes(w)) || (h[0] && t.includes(h[0]));
  if (!hasBrand) return { ok: false, reason: `logo reads "${text}", not the brand name "${brand}"` };
  const extra = t.filter((w) => !brandSet.has(w) && !GENERIC.has(w) && !bj.includes(w) && w.length > 1);
  // t57 v260 (rule LOGO-KEEP): the brand's logo is KEPT by default. Extra words (a tagline, a parent company "a g.o.a.t. foods brand",
  // a domain) never replace it; only a clear different-brand verdict does (the brand name is absent AND the model does not call it the main logo)
  if (extra.length >= 2) return { ok: true, variant: true, reason: `logo reads "${text}": the brand name plus "${extra.join(' ')}" (kept: the brand's own mark with extra words)` };
  return { ok: true, reason: extra.length ? `logo reads "${text}" (one extra word: ${extra[0]})` : `logo reads "${text}"` };
}

// t57 v260: the one verdict (fresh and cached reads): fail ONLY on a clear different brand. A sub-brand / product-line / badge read of a
// mark that still carries the brand name is kept (noted), so Taffy's "taffy.com a g.o.a.t. foods brand" logo stays the logo.
export function logoVerdict(text, kind, brand, host = '') {
  const cmp = compareLogoText(text, brand, host); const kd = String(kind || '').toLowerCase();
  if (cmp.ok === false && !/^main$/.test(kd)) return { ok: false, verdict: 'different-brand', reason: cmp.reason + (kd ? `; the model reads it as a ${kd}` : '') };
  if (cmp.ok === false) return { ok: true, verdict: 'kept', reason: `${cmp.reason} (kept: the model reads it as the main logo)` };
  return { ok: cmp.ok, verdict: cmp.ok === null ? 'symbol' : 'kept', reason: cmp.reason + (/sub-brand|product-line|partner|badge/.test(kd) ? `; model kind ${kd} (kept)` : '') };
}

export async function checkLogo(env, page, p, { origin = '' } = {}) {
  const t = p.theme || {};
  const logo = String(t.logo || '');
  const m = logo.match(/img_[a-z0-9]+/);
  if (!m) return { ok: null, reason: 'no stored logo' };
  const cached = await env.KV.get(CACHE(m[0]), { type: 'json' }).catch(() => null);
  if (cached && cached.brand === (p.brand_name || t.name || '')) return { ...cached, ...logoVerdict(cached.text, cached.kind, cached.brand, ''), cached: true };
  const got = await env.KV.getWithMetadata(m[0], { type: 'arrayBuffer' }).catch(() => null);
  if (!got || !got.value) return { ok: null, reason: 'logo asset missing' };
  const ct = (got.metadata && got.metadata.ct) || 'image/png';
  const src = `data:${ct};base64,${toBase64(new Uint8Array(got.value))}`;
  await page.setViewport({ width: 900, height: 240, deviceScaleFactor: 1 });
  await page.setContent(`<!doctype html><html><body style="margin:0;display:flex"><div style="width:450px;height:240px;background:#fff;display:flex;align-items:center;justify-content:center"><img src="${src}" style="max-width:380px;max-height:160px"></div><div style="width:450px;height:240px;background:#111;display:flex;align-items:center;justify-content:center"><img src="${src}" style="max-width:380px;max-height:160px"></div></body></html>`, { waitUntil: 'load', timeout: 15000 });
  const shot = await page.screenshot({ type: 'png' });
  const brand = p.brand_name || t.name || '';
  const host = (() => { try { return new URL(t.url || p.website_url || '').host.replace(/^www\./, '').split('.')[0]; } catch (e) { return ''; } })();
  const v = await visionJson(env, {
    label: 'logo-check', maxTokens: 300, timeoutMs: 20000,
    system: 'You read brand logos. The image shows the same logo twice, on a white and on a black ground (one may be invisible). Reply JSON only: {"text": the exact words the logo reads, lower case, "" if it is a symbol only, "kind": "main" | "sub-brand" | "product-line" | "partner" | "badge" | "unclear"}.',
    content: [{ type: 'text', text: `Brand: ${brand}. What does this logo read?` }, { type: 'image_url', image_url: { url: `data:image/png;base64,${toBase64(new Uint8Array(shot))}` } }],
    validate: (j) => j && typeof j.text === 'string',
  });
  if (!v.json) return { ok: null, reason: `vision read failed: ${v.error || 'no reply'}`, cost: v.cost };
  const kind = String(v.json.kind || '').toLowerCase();
  const { ok, reason, verdict } = logoVerdict(v.json.text, kind, brand, host);
  const out = { ok, reason, verdict, text: v.json.text, kind, brand, source: t.logo_source || null, cost: v.cost, at: new Date().toISOString() };
  await env.KV.put(CACHE(m[0]), JSON.stringify(out), { expirationTtl: 86400 * 90 }).catch(() => { });
  return out;
}
