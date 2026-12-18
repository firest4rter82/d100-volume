// t386u: every brand's logo becomes a clean, transparent-ground asset ONCE (scrape time / first library run), so every consumer
// (email header + footer, pop-up, W1-W8 templates, campaign sends, the gift page) gets a logo that can be recoloured by a plain
// CSS filter. Root cause of the "solid black rectangle" (Kaia, t386u): the logo was an opaque white-background JPG and every
// consumer recolours with `filter: brightness(0)` (black) / `brightness(0) invert(1)` (white) - which assumes transparency, so
// the whole white box became a black (or white) rectangle.
//
// Rules: keep a logo that already has alpha, keep a real colour-badge lockup (flat saturated ground) and complex images, SVGs
// are vector and untouched; key out a flat light / dark / grey ground (colour-to-alpha, ink colour preserved), upscale small
// raster marks with a crisp edge so a 100px-wide JPG is not blurry at 2x, and never draw a box.
import { putImage } from './images.js';
import { logoTool } from './logo-tool.js';
import { hiResLogoUrl } from './image-url.js';

export const LOGO_CLEAN_VERSION = 1;
const CK = (id) => `design-lib:logo-clean:v${LOGO_CLEAN_VERSION}:${id}`;

const b64 = (buf) => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };

// Runs in the browser page: decode, analyse, key, upscale. Returns { meta, png } (png = data URL or null).
export function inPageLogoJob() {
  return `async (arg) => {
    const logoTool = ${logoTool.toString()};
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('logo did not decode')); img.src = arg.url; });
    const w = img.naturalWidth, h = img.naturalHeight;
    if (!w || !h) throw new Error('logo has no size');
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
    const id = x.getImageData(0, 0, w, h);
    const r = logoTool(id.data, w, h, { key: true });
    if (!r.out) return { meta: r.meta, png: null };
    const kd = new ImageData(new Uint8ClampedArray(r.out), w, h);
    const k = document.createElement('canvas'); k.width = w; k.height = h; k.getContext('2d').putImageData(kd, 0, 0);
    // small raster marks are upscaled so they stay sharp at 2x (a 100px wordmark shown 40px tall on a retina screen)
    const s = h < 150 ? Math.min(4, Math.ceil(160 / h)) : 1;
    const W = Math.round(w * s), H = Math.round(h * s);
    const o = document.createElement('canvas'); o.width = W; o.height = H;
    const ox = o.getContext('2d', { willReadFrequently: true }); ox.imageSmoothingEnabled = true; ox.imageSmoothingQuality = 'high'; ox.drawImage(k, 0, 0, W, H);
    if (s > 1) {
      const od = ox.getImageData(0, 0, W, H), d = od.data;
      for (let i = 3; i < d.length; i += 4) { const a = d[i] / 255; const t = Math.max(0, Math.min(1, (a - 0.15) / 0.5)); d[i] = Math.round(t * t * (3 - 2 * t) * 255); }
      ox.putImageData(od, 0, 0);
    }
    r.meta.out_w = W; r.meta.out_h = H; r.meta.scale = s;
    return { meta: r.meta, png: o.toDataURL('image/png') };
  }`;
}

async function readLogoBytes(env, logo) {
  const m = String(logo || '').match(/\/a\/(img_[a-z0-9]+)$/);
  if (m) {
    const { value, metadata } = await env.KV.getWithMetadata(m[1], { type: 'arrayBuffer' });
    if (!value) throw new Error('logo asset missing');
    return { buf: value, ct: (metadata && metadata.ct) || 'image/png', id: m[1] };
  }
  const H = { headers: { 'user-agent': 'Mozilla/5.0 YOUR_AGENCY_NAMEGifts/1.0', accept: 'image/*,*/*' } };
  const hi = hiResLogoUrl(logo);
  let r = null; if (hi && hi !== logo) { try { r = await fetch(hi, H); if (!r.ok) r = null; } catch (e) { r = null; } }
  if (!r) r = await fetch(logo, H);
  if (!r.ok) throw new Error('logo ' + r.status);
  return { buf: await r.arrayBuffer(), ct: (r.headers.get('content-type') || '').split(';')[0] || 'image/png', id: null };
}

const dataUrlBytes = (u) => { const s = atob(String(u).split(',')[1] || ''); const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; };

// Returns { logo, meta, changed, cached }. `runner(bytes, ct)` is injectable (tests); the default uses Browser Rendering.
export async function cleanLogoAsset(env, logo, { runner = null } = {}) {
  if (!logo) return { logo: logo || '', meta: { v: LOGO_CLEAN_VERSION, kind: 'none' }, changed: false };
  const src = await readLogoBytes(env, logo);
  const ck = src.id ? CK(src.id) : null;
  if (ck) { const hit = await env.KV.get(ck, { type: 'json' }).catch(() => null); if (hit && hit.meta) return { ...hit, cached: true }; }
  let res;
  if (/svg/i.test(src.ct) || /\.svg(\?|$)/i.test(logo)) res = { logo, meta: { v: LOGO_CLEAN_VERSION, kind: 'svg' }, changed: false };
  else {
    const run = runner || (async (buf, ct) => {
      const { withBrowser } = await import('./browser.js');
      return withBrowser(env, async (browser) => {
        const page = await browser.newPage();
        try {
          await page.setContent('<!doctype html><meta charset="utf-8"><body></body>', { waitUntil: 'domcontentloaded', timeout: 15000 });
          return await page.evaluate(`(${inPageLogoJob()})(${JSON.stringify({ url: `data:${ct};base64,${b64(buf)}` })})`);
        } finally { try { await page.close(); } catch (e) { } }
      });
    });
    const out = await run(src.buf, src.ct && src.ct.startsWith('image/') ? src.ct : 'image/png');
    const meta = { ...(out && out.meta || {}), v: LOGO_CLEAN_VERSION };
    if (out && out.png) {
      const url = await putImage(env, dataUrlBytes(out.png), 'image/png');
      res = { logo: url, meta: { ...meta, original: logo }, changed: true };
    } else res = { logo, meta, changed: false };
  }
  if (ck) await env.KV.put(ck, JSON.stringify(res), { expirationTtl: 86400 * 90 }).catch(() => { });
  return res;
}

// Clean a prospect's logo (mutates p.theme in memory). Production prospects are also written back with a json_set on just the
// logo keys, so the gift page and every later run use the clean asset. persist:false (preview jobs) never writes D1.
export async function ensureCleanLogo(env, p, { persist = true, runner = null } = {}) {
  const t = p && p.theme;
  if (!t || !t.logo) return { skipped: 'no logo' };
  if (t.logo_meta && t.logo_meta.v >= LOGO_CLEAN_VERSION) return { skipped: 'already clean', meta: t.logo_meta };
  try {
    const r = await cleanLogoAsset(env, t.logo, { runner });
    if (r.changed) t.logo_original = t.logo_original || t.logo;
    t.logo = r.logo; t.logo_meta = r.meta;
    if (persist && p.id && !p._preview_brand && env.DB) {
      await env.DB.prepare("UPDATE prospects SET theme=json_set(theme,'$.logo',?,'$.logo_original',?,'$.logo_meta',json(?)) WHERE id=?").bind(r.logo, t.logo_original || null, JSON.stringify(r.meta), p.id).run().catch(() => { });
    }
    return { changed: r.changed, meta: r.meta, cached: !!r.cached };
  } catch (e) {
    return { error: String(e && e.message || e).slice(0, 160) };
  }
}
