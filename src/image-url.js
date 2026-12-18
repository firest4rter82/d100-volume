// Upgrade CDN / Shopify image URLs to a full-resolution source, and
// prefer a founder photo uploaded in the brief over a scraped thumbnail.
export const MIN_PHOTO_WIDTH = 400;
export const FETCH_WIDTH = 1800;

const SIZE_SUFFIX = /_(?:pico|icon|thumb|small|compact|medium|large|grande|master|\d+x\d*)(?=\.(?:jpe?g|png|webp|gif|avif)\b)/i;
const SMALL_PARAM = /^(width|w|height|h|size|crop)$/i;

export function fullResImageUrl(src, fetchWidth = FETCH_WIDTH) {
  if (!src) return src;
  let raw = String(src).trim();
  if (!raw) return src;
  if (raw.startsWith('//')) raw = 'https:' + raw;
  raw = raw.replace(SIZE_SUFFIX, '');
  try {
    const url = new URL(raw);
    const host = url.hostname;
    const shopify = /shopify|\.myshopify\.|shopifycdn/i.test(host) || /\/cdn\/shop\//.test(url.pathname);
    const imgix = /imgix\.net$/i.test(host);
    let touched = false;
    for (const key of [...url.searchParams.keys()]) {
      if (!SMALL_PARAM.test(key) && key !== 'fit' && key !== 'auto') continue;
      const n = Number(url.searchParams.get(key));
      // Drop explicit small resize params; keep cache-busters like v=.
      if (SMALL_PARAM.test(key) && (!Number.isFinite(n) || n < fetchWidth || /^(height|h|size|crop|fit)$/i.test(key))) {
        url.searchParams.delete(key);
        touched = true;
      }
    }
    if (shopify || imgix || touched) url.searchParams.set(imgix ? 'w' : 'width', String(fetchWidth));
    return url.href;
  } catch (e) {
    return raw;
  }
}

// t57 v229: logo URLs are fetched at high resolution. A Shopify / CDN raster logo with a small size cap (?width=120, _150x.png,
// _small.png) is upgraded to width=1000 so it is never upscaled in the 2x email render. SVGs and data: URLs are returned untouched.
export const LOGO_FETCH_WIDTH = 1000;
export function hiResLogoUrl(src) {
  const s = String(src || '').trim();
  if (!s || /^data:/i.test(s) || /\.svg(\?|#|$)/i.test(s) || /\/a\/img_[a-z0-9]+$/i.test(s)) return src;
  let u; try { u = new URL(s.startsWith('//') ? 'https:' + s : s); } catch (e) { return src; }
  const cdn = /shopify|\.myshopify\.|shopifycdn|imgix\.net$|cloudinary|squarespace-cdn|wixstatic|bigcommerce/i.test(u.hostname) || /\/cdn\/shop\//.test(u.pathname);
  const capped = SIZE_SUFFIX.test(u.pathname) || [...u.searchParams.keys()].some((k) => SMALL_PARAM.test(k));
  if (!cdn && !capped) return src;
  return fullResImageUrl(s, LOGO_FETCH_WIDTH);
}

// Pick the largest candidate from an <img> tag (srcset wins when present), then upgrade it.
export function largestImageUrlFromTag(tag, base) {
  if (!tag) return null;
  let best = null, bestW = 0;
  const srcset = String(tag).match(/srcset=["']([^"']+)/i);
  if (srcset) {
    for (const part of srcset[1].split(',')) {
      const m = part.trim().match(/(\S+)(?:\s+(\d+)w)?/);
      if (!m) continue;
      const w = m[2] ? Number(m[2]) : 0;
      if (!best || w >= bestW) { best = m[1]; bestW = w; }
    }
  }
  const src = (String(tag).match(/(?:data-src|src)=["']([^"']+)/i) || [])[1];
  const picked = best || src;
  if (!picked) return null;
  try {
    const abs = new URL(picked.startsWith('//') ? 'https:' + picked : picked, base).href;
    return fullResImageUrl(abs);
  } catch (e) {
    return null;
  }
}

// Uploaded brief photo always wins over a scraped founder / hero thumbnail.
export function preferFounderPhoto(theme, prospectPhoto) {
  const photo = prospectPhoto || theme?.founder?.photo || theme?.heroes?.founder || null;
  if (!theme || !photo) return theme;
  return {
    ...theme,
    founder: { ...(theme.founder || {}), photo },
    heroes: { ...(theme.heroes || {}), founder: photo },
  };
}
