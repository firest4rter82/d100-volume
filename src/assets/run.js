// Rebuild: the Worker side of the asset pipeline. runAssets ingests the brand (theme + homepage screenshot bytes), labels every image
// once (Haiku vision, cached by image hash in D1), builds the label index and the pixel palette. Since the old label system was deleted
// this is the only image-label path (the ASSETS_V2 off/shadow/on flag lived in commits 411f2e3..509da24 for side-by-side runs).
import { buildAssets } from './index.js';
import { d1Store, memoryStore } from './label-store.js';
import { computePalette, isSvg } from './palette.js';
import { kvImage } from '../design/library/review.js';
import { sitePalette } from '../design/library/site-palette.js';
import { ingestTheme } from './ingest.js';
import { assetIndex } from './label-api.js';

const absUrl = (u, origin) => (String(u).startsWith('/') ? origin + u : u);
const fromB64 = (s) => { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
export function workerFetchBytes(env, origin) {
  return async (thumb, orig) => {
    const a = (thumb ? await kvImage(env, thumb, origin, { maxBytes: 4e6 }) : null) || (orig && orig !== thumb ? await kvImage(env, orig, origin, { maxBytes: 8e6 }) : null);
    if (a) return { bytes: fromB64(a.b64), mime: a.mime };
    // kvImage only returns jpeg/png/webp; SVG logos are fetched here so the palette can read the logo colour (rasterised in the browser)
    for (const u of [orig, thumb].filter(Boolean)) {
      try {
        const m = String(u).match(/^\/a\/(img_[a-z0-9]+)$/);
        let buf = null;
        if (m && env && env.KV) { const got = await env.KV.getWithMetadata(m[1], { type: 'arrayBuffer' }); if (got && got.value) buf = got.value; }
        if (!buf && /^https?:/.test(absUrl(u, origin))) { const r = await fetch(absUrl(u, origin), { signal: AbortSignal.timeout(8000) }); if (r.ok) buf = await r.arrayBuffer(); }
        if (buf && buf.byteLength && buf.byteLength < 2e6) { const bytes = new Uint8Array(buf); if (isSvg(bytes)) return { bytes, mime: 'image/svg+xml' }; }
      } catch (e) { }
    }
    return null;
  };
}
export function screenshotSources(p) { const t = (p && p.theme) || {}; const u = (t.site_design && t.site_design.home_full) || t.home || ''; return u ? [{ url: u, page: 'home' }] : []; }

export async function runAssets(env, p, { origin = '', withBrowser = null, store = null } = {}) {
  const t0 = Date.now();
  const st = store || (env && env.DB ? d1Store(env) : memoryStore());
  const shots = [];
  for (const s of screenshotSources(p)) { const a = await kvImage(env, s.url, origin).catch(() => null); if (a) shots.push({ bytes: fromB64(a.b64), mime: a.mime, page: s.page, url: /^https?:/.test(s.url) ? s.url : '' }); }
  const theme = (p && p.theme) || {};
  const built = await buildAssets(env, { pid: (p && p.id) || null, theme, site: theme.url || (p && p.url) || '', screenshots: shots, fetchBytes: workerFetchBytes(env, origin), store: st });
  let palette = null;
  try { palette = await computePalette(env, built.index, built.blobs, { withBrowser }); } catch (e) { palette = { from: 'pixels', error: String(e && e.message || e).slice(0, 160) }; }
  return { ...built, palette, screenshots: shots.length, ms: Date.now() - t0 };
}

// shadow summary: what the new pipeline WOULD pick, next to what the old one picked (no output change)
export function shadowSummary(v2, { cat = null, theme = {}, oldCorners = [] } = {}) {
  if (!v2 || v2.error || !v2.index) return { ok: false, error: (v2 && v2.error) || 'no index' };
  const ix = v2.index;
  const ladder = ix.heroLadder({ limit: 6 });
  const corners = ix.cornerSources(4);
  const singles = ix.singleProducts();
  const noCard = singles.filter((p) => !ix.cardImage(p.id)).map((p) => p.legacy_ref || p.id);
  let oldPal = null; try { oldPal = sitePalette(theme); } catch (e) { }
  const pal = v2.palette || {};
  const oldBundles = cat ? (cat.products || []).filter((p) => p.bundle).map((p) => p.id) : [];
  const newBundles = ix.products().filter((p) => ix.isBundleProduct(p.id)).map((p) => p.legacy_ref || p.id);
  return {
    ok: true, ms: v2.ms, cost: (v2.report && v2.report.cost) || 0, report: v2.report, screenshots: v2.screenshots,
    hero_head: ladder.slice(0, 3).map((x) => ({ rung: x.rung, score: x.score, url: x.url, product: x.product_id ? ((ix.product(x.product_id) || {}).legacy_ref || x.product_id) : null })),
    hero_image_rungs: ladder.filter((x) => x.image_id).length,
    corners: corners.map((x) => ({ rung: x.rung, url: x.url })), old_corners: (oldCorners || []).slice(0, 4),
    no_card: noCard, bundles: { new: newBundles, old: oldBundles },
    palette: { new: pal.error ? { error: pal.error } : { dominant: pal.dominant, cta: pal.cta, ground: pal.ground, ink: pal.ink, logo: pal.logo, promo_band_masked: !!(pal.sources && pal.sources.promo_band_masked) }, old: oldPal ? { dominant: oldPal.dominant, cta: oldPal.cta, ground: oldPal.ground, ink: oldPal.ink, logo: oldPal.logo } : null },
  };
}

// the label pipeline failed outright: an UNLABELLED index from the scraped theme (no network, no model) so every slot stays fillable
export async function unlabelledAssets(p) {
  const theme = (p && p.theme) || {};
  const { manifest } = await ingestTheme(theme, { site: theme.url || (p && p.url) || '' });
  return { index: assetIndex(manifest, new Map()), manifest, blobs: new Map(), report: { cost: 0, labelled: 0, images: Object.keys(manifest.images || {}).length, calls: 0 }, palette: null, screenshots: 0, ms: 0 };
}
