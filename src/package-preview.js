// Gift-package preview cards (t368u).
// The hero box shows only the TOP of the first welcome email and the first pop-up, in cards about
// 220px and 200px wide (41% / 37% of a 540px stage), rotated a few degrees. Until now the page
// fed those <img>s the full email screenshot (e.g. 1200×6508). Browsers and GPUs often cap a
// texture at 4096px and phones downsample huge bitmaps, so the visible top is reduced well below
// 2× the display size and looks soft / upscaled. We always store a short, high-DPI 3:4 crop of
// the top instead, and a QA check re-renders if the crop is narrower than 2× the displayed width.

import { imageDimensions } from './review-media.js';

export const PK = {
  stageMax: 540,
  emailFrac: 0.45, // t435u: desktop cards grew from 41% / 37% of the stage
  popupFrac: 0.41,
  // CSS aspect-ratio: 3/4 → height = width * 4/3
  ratioH: 4 / 3,
  // 3× for these small cards (retina-crisp on 2× and 3× screens)
  scale: 3,
  qaScale: 2,
};

export function pkDisplayWidth(kind) {
  return Math.ceil(PK.stageMax * (kind === 'popup' ? PK.popupFrac : PK.emailFrac));
}

export function pkTargetSize(kind) {
  const css = pkDisplayWidth(kind);
  const w = Math.round(css * PK.scale);
  const h = Math.round(w * PK.ratioH);
  return { w, h, css, minW: css * PK.qaScale };
}

// Clip in CSS pixels of the render viewport (device pixels = this × deviceScaleFactor).
export function pkClipRect(viewW, viewH) {
  const height = Math.min(viewH, Math.round(viewW * PK.ratioH));
  return { x: 0, y: 0, width: viewW, height };
}

export function packagePreviewPasses(bufOrW, kind) {
  const w = typeof bufOrW === 'number' ? bufOrW : (imageDimensions(bufOrW) || {}).w;
  if (!w) return { pass: false, width: 0, minW: pkTargetSize(kind).minW, reason: 'no image' };
  const minW = pkTargetSize(kind).minW;
  return { pass: w >= minW, width: w, minW, reason: w >= minW ? '' : `package ${kind} preview is ${w}px wide, need at least ${minW}px (2× the ${pkDisplayWidth(kind)}px card)` };
}

// Screenshot clip of the top of a page already loaded at (viewW × viewH, dsf). If the resulting
// bitmap is under 2× the card, the viewport is bumped and the clip is taken again.
export async function screenshotPackagePreview(page, kind, viewW, viewH, dsf) {
  const target = pkTargetSize(kind);
  let factor = dsf;
  if (viewW * factor < target.minW) factor = Math.max(factor, Math.ceil(target.minW / viewW));
  const clip = pkClipRect(viewW, viewH);
  const shoot = async (f) => {
    await page.setViewport({ width: viewW, height: Math.max(viewH, clip.height), deviceScaleFactor: f });
    return page.screenshot({ type: 'png', clip, captureBeyondViewport: true });
  };
  let png = await shoot(factor);
  const qa = packagePreviewPasses(png, kind);
  if (!qa.pass) {
    const bumped = Math.max(factor + 1, Math.ceil(target.minW / viewW));
    if (bumped !== factor) {
      png = await shoot(bumped);
      factor = bumped;
    }
  }
  return { png, qa: packagePreviewPasses(png, kind), dsf: factor, clip };
}

// Crop the top 3:4 of an already-rendered PNG (8-bit RGB/RGBA, non-interlaced — the format
// Browser Rendering writes). Used when attaching from a stored full-page screenshot, and in tests.
export async function cropPackagePreview(buf, kind = 'welcome') {
  const src = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const dim = imageDimensions(src);
  if (!dim) throw new Error('package preview: not a PNG/JPEG/WebP');
  const targetH = Math.round(dim.w * PK.ratioH);
  const qa0 = packagePreviewPasses(dim.w, kind);
  if (dim.h <= targetH + 1) return { png: src, qa: qa0, cropped: false, width: dim.w, height: dim.h };
  if (src[0] !== 0x89 || src[1] !== 0x50) {
    // JPEG/WebP: can't crop here; the caller should prefer a screenshot clip. Return as-is so QA can flag it.
    return { png: src, qa: qa0, cropped: false, width: dim.w, height: dim.h, reason: 'not a PNG, left uncropped' };
  }
  const png = await cropPngRows(src, targetH);
  return { png, qa: packagePreviewPasses(png, kind), cropped: true, width: dim.w, height: targetH };
}

// --- minimal 8-bit RGB/RGBA non-interlaced PNG row crop (Worker-safe, no native deps) ---
function u32(n) { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n); return b; }
function crc32(bytes) {
  let c = ~0 >>> 0;
  for (let i = 0; i < bytes.length; i++) {
    c ^= bytes[i];
    for (let k = 0; k < 8; k++) c = c & 1 ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
  }
  return (~c) >>> 0;
}
function chunk(type, data) {
  const te = new TextEncoder().encode(type);
  const body = new Uint8Array(te.length + data.length);
  body.set(te, 0); body.set(data, te.length);
  const out = new Uint8Array(4 + body.length + 4);
  out.set(u32(data.length), 0); out.set(body, 4);
  new DataView(out.buffer).setUint32(4 + body.length, crc32(body));
  return out;
}
function concat(parts) {
  const n = parts.reduce((a, p) => a + p.length, 0);
  const out = new Uint8Array(n); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
async function inflate(bytes) {
  const ds = new DecompressionStream('deflate');
  const writer = ds.writable.getWriter();
  writer.write(bytes); writer.close();
  const parts = [];
  const r = ds.readable.getReader();
  for (;;) { const { done, value } = await r.read(); if (done) break; parts.push(value); }
  return concat(parts);
}
async function deflate(bytes) {
  const cs = new CompressionStream('deflate');
  const writer = cs.writable.getWriter();
  writer.write(bytes); writer.close();
  const parts = [];
  const r = cs.readable.getReader();
  for (;;) { const { done, value } = await r.read(); if (done) break; parts.push(value); }
  return concat(parts);
}
function paeth(a, b, c) {
  const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}
function unfilter(filter, row, prev, bpp) {
  const out = new Uint8Array(row.length);
  for (let i = 0; i < row.length; i++) {
    const x = row[i], a = i >= bpp ? out[i - bpp] : 0, b = prev ? prev[i] : 0, c = i >= bpp && prev ? prev[i - bpp] : 0;
    out[i] = (filter === 0 ? x : filter === 1 ? x + a : filter === 2 ? x + b : filter === 3 ? x + ((a + b) >> 1) : x + paeth(a, b, c)) & 255;
  }
  return out;
}
function filterNone(row) { const o = new Uint8Array(row.length + 1); o[0] = 0; o.set(row, 1); return o; }

async function cropPngRows(src, newH) {
  const dv = new DataView(src.buffer, src.byteOffset, src.byteLength);
  const w = dv.getUint32(16), h = dv.getUint32(20);
  const bitDepth = src[24], colorType = src[25], interlace = src[28];
  if (bitDepth !== 8 || interlace !== 0 || (colorType !== 2 && colorType !== 6)) {
    throw new Error(`package preview: unsupported PNG (bit ${bitDepth} type ${colorType} interlace ${interlace})`);
  }
  if (newH >= h) return src;
  const bpp = colorType === 6 ? 4 : 3;
  const idats = [];
  let off = 8, iccp = null, gama = null, phys = null;
  while (off + 8 <= src.length) {
    const len = dv.getUint32(off);
    const type = String.fromCharCode(src[off + 4], src[off + 5], src[off + 6], src[off + 7]);
    const data = src.subarray(off + 8, off + 8 + len);
    if (type === 'IDAT') idats.push(data);
    else if (type === 'IEND') break;
    else if (type === 'iCCP') iccp = data;
    else if (type === 'gAMA') gama = data;
    else if (type === 'pHYs') phys = data;
    off += 12 + len;
  }
  const raw = await inflate(concat(idats));
  const stride = w * bpp, rowLen = stride + 1;
  if (raw.length < rowLen * h) throw new Error('package preview: PNG data short');
  const rows = [];
  let prev = null;
  for (let y = 0; y < newH; y++) {
    const start = y * rowLen;
    const filt = raw[start];
    const scan = raw.subarray(start + 1, start + 1 + stride);
    const un = unfilter(filt, scan, prev, bpp);
    rows.push(filterNone(un));
    prev = un;
  }
  const idat = await deflate(concat(rows));
  const ihdr = new Uint8Array(13);
  const hd = new DataView(ihdr.buffer);
  hd.setUint32(0, w); hd.setUint32(4, newH);
  ihdr[8] = 8; ihdr[9] = colorType; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const sig = src.subarray(0, 8);
  const extras = [];
  if (iccp) extras.push(chunk('iCCP', iccp));
  if (gama) extras.push(chunk('gAMA', gama));
  if (phys) extras.push(chunk('pHYs', phys));
  return concat([sig, chunk('IHDR', ihdr), ...extras, chunk('IDAT', idat), chunk('IEND', new Uint8Array(0))]);
}

// t444u: in a campaigns-only gift the gift box shows Campaign Email 1 and 2 (kinds 'campaign1' / 'campaign2', sized like an email card)
export function packageKindForSlot(slot, packageType = 'full') {
  if (slot === 'welcome-1') return 'welcome';
  if (slot === 'popup' || slot === 'popup-1') return 'popup';
  if (packageType === 'campaigns_only') { if (slot === 'campaign-1') return 'campaign1'; if (slot === 'campaign-2') return 'campaign2'; }
  return null;
}
