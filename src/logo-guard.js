// LOGO RULES (contrast, treatment order, plate last resort, the wordmark exception): src/logo-rules.js - read the rules block at the top of that file.
// t438u (the owner, Bite review): a brand logo is never a product photo, a nav "tout" image or a solid colour block.
// Bite's header logo is a CSS sprite on an <i class="icon--bite-logo-black">::before, so the old picker took the mega-menu tout
// photo (desktop-nav-tout-deo.jpg). Every consumer recolours logos with brightness(0) / invert(1), so an opaque photo became a
// solid black square in the pop-up and email headers/footers, and the gift-page collab pill showed the product photo.
// This module decides whether a stored logo is usable; when it is not, theme.logo is cleared and every renderer falls back to the
// brand's name set as a clean typographic wordmark in the brand's display font (gift pill, pop-ups, email header/footer, table).

// URL / label fragments that mean "this is a product or merchandising image, not the brand mark"
export const PRODUCTISH_LOGO = /\/products?\/|nav-?tout|[-_]tout[-_.]|\/collections?\/|[-_/](banner|hero|slide|slideshow|lifestyle|promo|campaign|bundle)[-_.]/i;
export const SHOP_LABEL = /^\s*(shop|buy|discover|explore|new|best ?sellers?)\b/i;
const norm = (u) => String(u || '').split('?')[0].split('#')[0].replace(/^https?:/, '').replace(/^\/\//, '').toLowerCase();

// The catalogue's own photos (any product image URL) can never be the logo.
export function productImageSet(t) {
  const out = new Set();
  for (const p of (t && t.products) || []) {
    for (const u of [p.image, ...(p.images || [])]) { const s = typeof u === 'string' ? u : (u && (u.src || u.url)); if (s) out.add(norm(s)); }
  }
  return out;
}

export function isProductishLogo(src, label = '', productSet = null) {
  const s = String(src || '');
  if (s && PRODUCTISH_LOGO.test(decodeURIComponent(s))) return 'product-url';
  if (/cdn\.shopify\.com\/s\/files\/[^?]*\/products\//i.test(s)) return 'shopify-product-media';
  if (productSet && s && productSet.has(norm(s))) return 'matches-product-photo';
  const lab = String(label || '');
  if (lab && (SHOP_LABEL.test(lab) || PRODUCTISH_LOGO.test(lab))) return 'merch-label';
  return '';
}

// A rendered header <svg> is a logo only when it has real vector artwork: at least one non-trivial path / shape / text, never a
// single solid <rect> (or nothing at all).
export function svgLooksLikeLogo(svg) {
  const s = String(svg || '');
  if (!/<svg[\s>]/i.test(s)) return { ok: false, reason: 'not-svg' };
  const paths = [...s.matchAll(/<path\b[^>]*\sd="([^"]*)"/gi)].map((m) => m[1]);
  const pathLen = paths.reduce((a, d) => a + d.length, 0);
  const shapes = (s.match(/<(polygon|polyline|circle|ellipse|line)\b/gi) || []).length;
  const text = /<text\b[^>]*>[^<]{1,}/i.test(s);
  const uses = (s.match(/<use\b/gi) || []).length;
  const rects = (s.match(/<rect\b/gi) || []).length;
  if (text) return { ok: true, reason: 'text' };
  if (pathLen >= 40 || (paths.length >= 2 && pathLen >= 24) || shapes >= 2 || (paths.length && shapes)) return { ok: true, reason: 'vector-paths' };
  if (uses && !rects) return { ok: true, reason: 'symbol-use' };
  return { ok: false, reason: rects ? 'solid-rect-only' : 'no-artwork' };
}

// Pixel verdict from logoTool meta (src/logo-tool.js): dominant = share of opaque pixels in the most common colour bucket,
// opaque = share of the frame that is opaque.
export const SOLID_SHARE = 0.85;
export function logoPixelVerdict(meta) {
  const m = meta || {};
  if (!m.kind || m.kind === 'svg' || m.kind === 'none') return { ok: true, reason: m.kind || 'unknown' };
  const cov = Number(m.coverage) || 0, dom = Number(m.dominant), opq = m.opaque == null ? (m.hasAlpha ? null : 1) : Number(m.opaque);
  // (a) solid / near-uniform: one colour fills the frame (Bite's black square), or an alpha mark that fills the whole frame
  if (Number.isFinite(dom) && dom >= SOLID_SHARE && (opq == null || opq >= 0.6)) return { ok: false, reason: 'solid-colour' };
  if (m.kind === 'alpha' && cov >= SOLID_SHARE) return { ok: false, reason: 'solid-colour' };
  if (Number(m.solidShare) >= SOLID_SHARE) return { ok: false, reason: 'solid-colour' };
  // (b) an opaque photo-like raster (no flat ground, photo proportions) is a product / lifestyle shot, not a mark
  const w = Number(m.w) || 0, h = Number(m.h) || 0;
  if (m.kind === 'complex' && !m.hasAlpha && w >= 160 && h >= 120 && w / h < 2.2 && cov >= 0.2) return { ok: false, reason: 'photo-not-logo' };
  return { ok: true, reason: m.kind };
}

// Whole-theme verdict: URL / label checks on the stored logo, its original and the scraped source, then the pixel verdict.
export function logoVerdict(t) {
  if (!t || !t.logo) return { ok: false, reason: 'none' };
  const ps = productImageSet(t);
  const src = (t.logo_source && (t.logo_source.src || '')) || '';
  const label = (t.logo_source && [t.logo_source.alt, t.logo_source.label].filter(Boolean).join(' ')) || '';
  for (const u of [t.logo_original, src, /^\/a\//.test(String(t.logo)) ? '' : t.logo].filter(Boolean)) {
    const r = isProductishLogo(u, '', ps); if (r) return { ok: false, reason: r };
  }
  // the label is only trusted to reject when it names merchandising ("shop deodorant"), never to accept
  const homeLink = !!(t.logo_source && t.logo_source.home_link);
  const labR = label ? (PRODUCTISH_LOGO.test(label) ? 'merch-label' : (!homeLink && SHOP_LABEL.test(String(t.logo_source.alt || '').trim()) ? 'merch-label' : '')) : '';
  if (labR) return { ok: false, reason: labR };
  const pv = logoPixelVerdict(t.logo_meta);
  if (!pv.ok) {
    // a photo-like raster is still trusted when its own label says logo / the brand name AND it sits on the home link
    const brandWord = String(t.name || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ')[0] || '';
    const labelled = /logo/i.test(label) || (brandWord.length >= 3 && label.toLowerCase().includes(brandWord));
    if (pv.reason === 'photo-not-logo' && labelled && homeLink) return { ok: true, reason: 'labelled-logo' };
    return pv;
  }
  return { ok: true, reason: pv.reason };
}

// Clears an unusable logo in place (idempotent). Renderers then show the typographic wordmark.
export function applyLogoGuard(t) {
  if (!t || !t.logo) return { ok: !!(t && t.logo), reason: 'none' };
  const v = logoVerdict(t);
  if (!v.ok) {
    t.logo_rejected = { url: t.logo, original: t.logo_original || null, reason: v.reason, at: new Date().toISOString() };
    t.logo = '';
    t.fallbacks = { ...(t.fallbacks || {}), logo: 'wordmark' };
  }
  return v;
}
export const usableLogo = (t) => (t && t.logo && logoVerdict(t).ok ? t.logo : '');

// Runs in the browser page (serialised): decode a data URL and return logoTool meta for the pixel verdict.
export function inPageLogoMetaJob(logoToolSrc) {
  return 'async (arg) => { const logoTool = ' + logoToolSrc + ';' +
    'const img = new Image(); await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error("decode")); img.src = arg.url; });' +
    'const w = img.naturalWidth, h = img.naturalHeight; if (!w || !h) return null; const s = Math.min(1, 400 / Math.max(w, h));' +
    'const W = Math.max(1, Math.round(w * s)), H = Math.max(1, Math.round(h * s)); const c = document.createElement("canvas"); c.width = W; c.height = H;' +
    'const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0, W, H); const r = logoTool(x.getImageData(0, 0, W, H).data, W, H, {});' +
    'r.meta.w = w; r.meta.h = h; return r.meta; }';
}
