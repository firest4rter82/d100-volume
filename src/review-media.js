// $0 heuristics for customer review photos: skip phone screenshots,
// tiny thumbs, and off-topic images when metadata gives us a signal.
// Prefer square / landscape / 4:5 product-and-kitchen photos.

export function imageDimensions(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (b.length < 24) return null;
  // PNG
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    return { w: dv.getUint32(16), h: dv.getUint32(20) };
  }
  // GIF
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) {
    return { w: b[6] + (b[7] << 8), h: b[8] + (b[9] << 8) };
  }
  // JPEG
  if (b[0] === 0xFF && b[1] === 0xD8) {
    let i = 2;
    while (i < b.length - 8) {
      if (b[i] !== 0xFF) { i++; continue; }
      const marker = b[i + 1];
      if (marker === 0xD8 || marker === 0xD9 || (marker >= 0xD0 && marker <= 0xD7)) { i += 2; continue; }
      if (marker === 0xC0 || marker === 0xC1 || marker === 0xC2 || marker === 0xC3) {
        return { h: (b[i + 5] << 8) + b[i + 6], w: (b[i + 7] << 8) + b[i + 8] };
      }
      const len = (b[i + 2] << 8) + b[i + 3];
      if (len < 2) break;
      i += 2 + len;
    }
  }
  // WebP (RIFF .... WEBP)
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const tag = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (tag === 'VP8X' && b.length >= 30) {
      return {
        w: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)),
        h: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)),
      };
    }
    if (tag === 'VP8 ' && b.length >= 30) {
      // lossy VP8 payload starts at 20; frame tag + start code 0x9d 0x01 0x2a then 16-bit w/h
      for (let i = 20; i < Math.min(b.length - 10, 40); i++) {
        if (b[i] === 0x9D && b[i + 1] === 0x01 && b[i + 2] === 0x2A) {
          return { w: dv.getUint16(i + 3, true) & 0x3FFF, h: dv.getUint16(i + 5, true) & 0x3FFF };
        }
      }
    }
    if (tag === 'VP8L' && b.length >= 25) {
      const bits = dv.getUint32(21, true);
      return { w: (bits & 0x3FFF) + 1, h: ((bits >> 14) & 0x3FFF) + 1 };
    }
  }
  return null;
}

export function reviewPhotoAllowed({ w, h, alt, url } = {}) {
  if (w && h) {
    if (w < 200 || h < 200) return false;
    if (h / w > 1.65) return false; // iPhone 9:19.5 / 9:16 screenshots
    if (w / h > 2) return false;    // ultra-wide banners or cropped UI
  }
  const text = `${alt || ''} ${url || ''}`;
  if (/\b(screenshot|screen[- ]?shot|screen[- ]?cap|screen[- ]?grab)\b/i.test(text)) return false;
  if (/\b(cats?|dogs?|pupp(?:y|ies)|kittens?|pets?)\b/i.test(text)) return false;
  return true;
}

const PRODUCT_TALK = /\b(love|loved|bought|quality|taste|tasting|smell|texture|wear|wore|used|using|recommend|repurchase|reorder|everyday|every day|daily|kitchen|cook|flavor|flavour|formula|skin|hair|fit|size|comfort|gift|bottle|pack|kit|cream|soap|serum|oil|refill|fresh|recipe|food|pan|roast|grill)\b/i;

export function reviewPhotoScore(r) {
  if (!r) return 0;
  const photo = r.photo || r.image;
  const allowed = photo && reviewPhotoAllowed({ w: r.photo_w, h: r.photo_h, alt: r.photo_alt, url: photo });
  let s = allowed ? 8 : 0;
  if (PRODUCT_TALK.test(r.quote || '')) s += 3;
  if ((r.quote || '').length > 80) s += 1;
  if (r.product) s += 1;
  const w = r.photo_w, h = r.photo_h;
  if (allowed && w && h) {
    const ratio = w / h;
    if (ratio >= 0.75 && ratio <= 1.6) s += 2; // square, landscape, 4:5 / 3:4
  }
  return s;
}

export function withUsableReviewPhoto(r) {
  if (!r) return r;
  const photo = r.photo || r.image;
  if (!photo) return r;
  if (reviewPhotoAllowed({ w: r.photo_w, h: r.photo_h, alt: r.photo_alt, url: photo })) return r;
  return { ...r, photo: '', image: '' };
}
