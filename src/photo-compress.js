// Uploaded prospect photo: resize + compress in the Worker on upload (the owner t339u). Cloudflare Workers cannot run native
// "sharp", so this uses the Browser Rendering binding (headless Chrome canvas), which the Worker already uses for scraping
// and rendering. Rules: never upscale (a small source keeps its own size; compression cannot add detail to a low-res photo),
// max width 1200px (the gift page shows the photo at a few hundred px, so 1200 covers 2x/3x screens), WebP quality 0.84
// (JPEG 0.86 if WebP is unavailable). PNG/WebP with transparency stay WebP. If the result is not smaller, keep the original.
import { withBrowser } from './browser.js';

export const PHOTO = { maxWidth: 1200, webpQ: 0.84, jpegQ: 0.86, skipUnderBytes: 180_000 };

const b64 = (buf) => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };

export async function compressPhoto(env, buf, ct) {
  const before = buf.byteLength;
  if (!/^image\/(jpeg|jpg|png|webp)$/i.test(ct || '')) return { buf, ct, info: { skipped: 'not a raster photo' } };
  if (!env.BROWSER) return { buf, ct, info: { skipped: 'no browser binding' } };
  try {
    const src = `data:${ct};base64,${b64(buf)}`;
    const r = await withBrowser(env, async (browser) => {
      const page = await browser.newPage();
      try {
        await page.setContent('<html><body></body></html>');
        return await page.evaluate(async (src, maxW, wq, jq) => {
          const im = new Image();
          await new Promise((res, rej) => { im.onload = res; im.onerror = () => rej(new Error('decode failed')); im.src = src; });
          const w0 = im.naturalWidth, h0 = im.naturalHeight;
          const scale = w0 > maxW ? maxW / w0 : 1; // never upscale
          const w = Math.round(w0 * scale), h = Math.round(h0 * scale);
          const c = document.createElement('canvas'); c.width = w; c.height = h;
          const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
          x.drawImage(im, 0, 0, w, h);
          let out = c.toDataURL('image/webp', wq);
          if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', jq);
          return { out, w0, h0, w, h };
        }, src, PHOTO.maxWidth, PHOTO.webpQ, PHOTO.jpegQ);
      } finally { try { await page.close(); } catch (e) { } }
    });
    const m = String(r.out || '').match(/^data:(image\/\w+);base64,(.*)$/);
    if (!m) return { buf, ct, info: { skipped: 'encode failed' } };
    const bin = Uint8Array.from(atob(m[2]), (ch) => ch.charCodeAt(0));
    const resized = r.w < r.w0;
    if (!resized && (bin.byteLength >= before || before < PHOTO.skipUnderBytes)) return { buf, ct, info: { skipped: 'already small', width: r.w0, height: r.h0, bytes_before: before } };
    return { buf: bin, ct: m[1], info: { width_before: r.w0, height_before: r.h0, width: r.w, height: r.h, bytes_before: before, bytes_after: bin.byteLength, format: m[1] } };
  } catch (e) {
    return { buf, ct, info: { skipped: 'compress error: ' + String(e && e.message || e).slice(0, 80) } };
  }
}
