// Brand scrape on Cloudflare: Browser Rendering runs the same page script as scripts/brand_scrape.py;
// if the browser is unavailable (daily limit), a fetch-only pass reads the HTML + theme CSS variables instead.
import { withBrowser } from './browser.js';
import { dismissOverlays, visualOverlayCheck, bytesToB64 } from './overlays.js';
import { expandReviews, REVIEW_PATHS } from './review-expand.js';
import { collectProviderReviews, attachReviewPhotos, PROVIDER_CAP, detectProviders } from './review-providers.js';
import { buildCatalogue, collectionsToFetch, categoriesOf, reviewTargets, CATALOG } from './catalog.js';
import { PAGE_JS } from './scrape-page.js';
import { collectFaces, resolveFont } from './font-detect.js';
import { pickPalette, fontRole } from './palette.js';
import { withProductRefs, withReviewRefs } from './ids.js';
import { putImage, fetchImage } from './images.js';
import { assignRefs } from './asset-refs.js';
import { imageDimensions, reviewPhotoAllowed } from './review-media.js';
import { fullResImageUrl, largestImageUrlFromTag, MIN_PHOTO_WIDTH, FETCH_WIDTH, hiResLogoUrl } from './image-url.js';
import { UA, normalizeQuote, quoteKey } from './util.js';
import { QA_LOOP } from './qa-loop.js';
import { cleanTheme } from './text-clean.js';
import { ensureCleanLogo } from './logo-clean.js';
import { isProductishLogo, svgLooksLikeLogo, logoPixelVerdict, inPageLogoMetaJob, applyLogoGuard } from './logo-guard.js';
import { logoTool } from './logo-tool.js';
import { cleanReviewQuote, cleanReviewerName } from './review-filter.js';
import { footerInfoPages } from './info-pages.js';
import { ownerVendorOf, sameBrandVendor, STORE_TYPE } from './assets/vendor.js';
const IMAGES_PER_PRODUCT = QA_LOOP.imagesPerProduct; // was 4: thin sites hide their few in-use shots deep in the gallery

export function normalizeUrl(u) {
  u = String(u || '').trim(); if (!u) throw new Error('Website URL is empty');
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  const x = new URL(u); return x.origin;
}

// t438u: copies a CSS-painted logo (sprite / mask on ::before) into a fixed, 6x scaled div at the top of the page for a clean
// element screenshot (Bite: <i class="icon--bite-logo-black">::before with a sprite-icon svg background).
export const PSEUDO_CLONE_JS = (e, pe) => {
  const cs = pe === 'self' ? getComputedStyle(e) : getComputedStyle(e, pe);
  const px = (v) => parseFloat(v) || 0, K = 6;
  const w = px(cs.width) || e.getBoundingClientRect().width, h = px(cs.height) || e.getBoundingClientRect().height;
  if (!w || !h) return false;
  const scale = (v) => String(v || '').replace(/(-?[\d.]+)px/g, (m, n) => (parseFloat(n) * K) + 'px');
  const d = document.createElement('div'); d.id = 'bs-logo-clone';
  d.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;margin:0;padding:0;border:0;background-color:transparent;';
  d.style.width = (w * K) + 'px'; d.style.height = (h * K) + 'px';
  d.style.backgroundImage = cs.backgroundImage; d.style.backgroundRepeat = cs.backgroundRepeat;
  d.style.backgroundSize = scale(cs.backgroundSize); d.style.backgroundPosition = scale(cs.backgroundPosition);
  const mi = cs.maskImage || cs.webkitMaskImage;
  if (mi && mi !== 'none') { d.style.backgroundColor = cs.backgroundColor; d.style.webkitMaskImage = mi; d.style.maskImage = mi; d.style.webkitMaskSize = scale(cs.webkitMaskSize || cs.maskSize); d.style.maskSize = scale(cs.maskSize || cs.webkitMaskSize); d.style.webkitMaskPosition = scale(cs.webkitMaskPosition || cs.maskPosition); d.style.maskPosition = scale(cs.maskPosition || cs.webkitMaskPosition); d.style.webkitMaskRepeat = cs.webkitMaskRepeat || 'no-repeat'; }
  document.body.appendChild(d); return true;
};

export async function viaBrowser(env, url) {
  return withBrowser(env, async (browser) => {
    const page = await browser.newPage();
    try {
      await page.setViewport({ width: 1440, height: 900 });
      await page.setUserAgent(UA);
      const tB = Date.now();
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
      try { await page.waitForNetworkIdle({ idleTime: 800, timeout: 10000 }); } catch (e) { }
      // consent banners and pop-ups are dismissed and checked before the screenshot is kept (src/overlays.js)
      const dom = await dismissOverlays(page);
      const home = await page.screenshot({ type: 'jpeg', quality: 80 });
      const vis = await visualOverlayCheck(env, bytesToB64(home)).catch((e) => ({ ok: false, overlay: null, what: String(e && e.message || e).slice(0, 120) }));
      const d = await page.evaluate('(' + PAGE_JS + ')()');
      d._home_check = { clean: dom.remaining.length === 0 && vis.ok === true && vis.overlay === false, dom, visual: vis, at: new Date().toISOString() };
      // logo: real asset first (img src / inline svg with computed colours), element screenshot as fallback
      let logo = null;
      // t401u: the scored logo pick (homepage link in the header, never a menu / sub-brand mark)
      const logoSel = '[data-bs-logo="1"]';
      const info = d.logo || {};
      // t438u: validated pick. Each candidate (the scored pick, then header / footer / JSON-LD / og alternates) must not be a
      // product or nav-tout image, an svg must carry real artwork (not one solid rect), and a raster must not be a solid colour
      // block or a photo. The first one that passes is stored; when none does the gift shows the brand-font wordmark instead.
      const tryList = [{ ...info, sel: logoSel, from: 'pick' }, ...((d.logo_alts || []).map((a) => ({ ...a, sel: a.tag === 'url' ? null : '[data-bs-logo-alt="' + a.k + '"]' })))].slice(0, 7);
      const tried = [];
      let picked = null;
      const pixelOk = async (buf, ct) => {
        if (/svg/i.test(ct || '')) { const v = svgLooksLikeLogo(new TextDecoder().decode(buf)); return v.ok ? { ok: true } : v; }
        try {
          const meta = await page.evaluate('(' + inPageLogoMetaJob(logoTool.toString()) + ')(' + JSON.stringify({ url: 'data:' + (ct || 'image/png') + ';base64,' + bytesToB64(buf) }) + ')');
          if (!meta) return { ok: true, reason: 'undecoded' };
          return logoPixelVerdict(meta);
        } catch (e) { return { ok: true, reason: 'check-failed' }; } // CSP etc.: the finishScrape guard re-checks the cleaned asset
      };
      for (const c of tryList) {
        if (!c || (!c.sel && !c.src)) continue;
        const merch = isProductishLogo(c.src || '', c.from === 'pick' && c.home_link ? '' : (c.alt || ''));
        if (merch) { tried.push({ from: c.from, src: String(c.src || '').slice(-80), reason: merch }); continue; }
        const el = c.sel ? await page.$(c.sel) : null;
        if (c.sel && !el && c.tag !== 'url') { tried.push({ from: c.from, reason: 'element-gone' }); continue; }
        let buf = null, ct = '';
        try {
          if ((c.tag === 'img' || c.tag === 'url') && c.src) { const hi = hiResLogoUrl(c.src); let f = null; if (hi && hi !== c.src) { try { f = await fetchImage(env, hi); if (!f || !f.buf || f.buf.byteLength < 60) f = null; } catch (e) { f = null; } } if (!f) f = await fetchImage(env, c.src); buf = f.buf; ct = /\.svg(\?|$)/i.test(c.src) || (f.ct || '').includes('svg') ? 'image/svg+xml' : (f.ct || 'image/png'); }
          else if (c.tag === 'svg' && el) {
            const svg = await el.evaluate(e => {
              const cl = e.cloneNode(true); const src = [e, ...e.querySelectorAll('*')], dst = [cl, ...cl.querySelectorAll('*')];
              src.forEach((n, i) => { const cs = getComputedStyle(n), t = dst[i]; if (!t.setAttribute) return; if (cs.fill && cs.fill !== 'none') t.setAttribute('fill', cs.fill); else if (cs.fill === 'none') t.setAttribute('fill', 'none'); if (cs.stroke && cs.stroke !== 'none') t.setAttribute('stroke', cs.stroke); t.removeAttribute('class'); });
              const r = e.getBoundingClientRect();
              // t57 v225: size the saved SVG to its ARTWORK, not the on-page header box (rhode: a 437x35 box around a 100x26 wordmark left
              // ~150px of empty space each side, so the collab pill shrank the wordmark). Tight bbox of the drawn paths first, then the viewBox.
              let bb = null; try { const g = e.getBBox && e.getBBox(); if (g && g.width > 2 && g.height > 2) bb = g; } catch (er) { }
              const vb0 = (cl.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
              if (bb) { const pad = Math.max(bb.width, bb.height) * 0.01; cl.setAttribute('viewBox', [bb.x - pad, bb.y - pad, bb.width + 2 * pad, bb.height + 2 * pad].map((v) => +v.toFixed(2)).join(' ')); }
              else if (!(vb0.length === 4 && vb0[2] > 0 && vb0[3] > 0)) cl.setAttribute('viewBox', '0 0 ' + r.width + ' ' + r.height);
              const vb = cl.getAttribute('viewBox').trim().split(/[\s,]+/).map(Number);
              const ar = vb[2] > 0 && vb[3] > 0 ? vb[2] / vb[3] : (r.width / Math.max(1, r.height));
              const hh = Math.max(16, Math.round(Math.min(r.height || vb[3], 120)));
              cl.setAttribute('width', Math.round(hh * ar)); cl.setAttribute('height', hh); cl.removeAttribute('preserveAspectRatio'); if (cl.style) { cl.style.width = ''; cl.style.height = ''; } cl.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); return cl.outerHTML;
            });
            buf = new TextEncoder().encode(svg); ct = 'image/svg+xml';
          } else if (c.tag === 'pseudo' && el) {
            // CSS sprite / mask logo: copy the painted pseudo-element into a fixed, 6x scaled clone and screenshot only that
            const ok = await el.evaluate(PSEUDO_CLONE_JS, c.pseudo || '::before');
            const clone = ok ? await page.$('#bs-logo-clone') : null;
            if (clone) { buf = await clone.screenshot({ omitBackground: true, type: 'png' }); ct = 'image/png'; await clone.evaluate((n) => n.remove()).catch(() => { }); }
          }
        } catch (e) { buf = null; }
        if (!buf && el && c.tag !== 'pseudo') {
          try { await el.evaluate((n) => n.setAttribute('data-bs-logo-shot', '1')); await page.addStyleTag({ content: '[data-bs-logo-shot],[data-bs-logo-shot] *{background:transparent!important;box-shadow:none!important}' }); buf = await el.screenshot({ omitBackground: true, type: 'png' }); ct = 'image/png'; } catch (e) { buf = null; }
        }
        if (!buf || buf.byteLength < 60) { tried.push({ from: c.from, reason: 'no-bytes' }); continue; }
        const v = await pixelOk(buf, ct);
        if (!v.ok) { tried.push({ from: c.from, src: String(c.src || '').slice(-80), reason: v.reason }); continue; }
        logo = await putImage(env, buf, ct);
        picked = { from: c.from, tag: c.tag, src: c.src || null, alt: c.alt || '', label: c.label || '', home_link: !!c.home_link, score: c.score ?? null };
        break;
      }
      d._logo_pick = { picked, tried: tried.slice(0, 8), merch_skipped: d.logo_rejected_merch || [] };
      if (picked && picked.from !== 'pick') d.logo = { ...picked, candidates: (info.candidates ?? null) };
      d._home = home; d._logo = logo; d._method = 'browser'; d._page = page; d._browser_ms = Date.now() - tB;
      return await finish(env, url, d);
    } finally { try { await page.close(); } catch (e) { } }
  });
}

// t57 v247 (the owner t509u): a site that will not load must fail fast, not hold the 3-minute lease (Al Dente's gift pointed at a host whose TLS
// handshake never finished and viaFetch / fetchPage had no limit). Every plain site fetch gets a 15 s limit; on an https failure or timeout it
// tries http once, remembers which scheme worked (or that the host is dead) for the rest of this scrape, and says so in a clear note.
export const SITE_FETCH_MS = 15000;
const hostState = new Map(); // host -> { mode: 'http' | 'dead', at }
const hostMode = (host) => { const x = hostState.get(host); if (x && Date.now() - x.at < 60000) return x.mode; hostState.delete(host); return null; };
async function fetchTextTimed(url, init = {}, ms = SITE_FETCH_MS) {
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, { ...init, signal: ctl.signal }); const text = await r.text(); return { ok: r.ok, status: r.status, text }; }
  catch (e) { throw new Error(ctl.signal.aborted ? 'timed out after ' + (ms >= 1000 ? Math.round(ms / 1000) + 's' : ms + 'ms') : String((e && e.message) || e).slice(0, 120)); }
  finally { clearTimeout(tm); }
}
export async function fetchSiteText(url, init = {}, ms = SITE_FETCH_MS) {
  const u = new URL(url), mode = hostMode(u.host);
  if (mode === 'dead') throw new Error('Could not read ' + u.host + ': it did not respond earlier in this run');
  const alt = u.protocol === 'https:' ? 'http://' + u.host + u.pathname + u.search : null;
  const tries = alt ? (mode === 'http' ? [alt] : [url, alt]) : [url];
  const errs = [];
  for (const t of tries) {
    try {
      const r = await fetchTextTimed(t, init, ms);
      if (t !== url) hostState.set(u.host, { mode: 'http', at: Date.now() });
      return { ...r, url: t, note: errs.length ? u.host + ': https failed (' + errs.join('; ') + '), read over http instead' : '' };
    } catch (e) { errs.push(t.split(':')[0] + ': ' + e.message); }
  }
  hostState.set(u.host, { mode: 'dead', at: Date.now() });
  throw new Error('Could not read ' + u.host + ' (' + errs.join('; ') + '). Check that the website address is right.');
}

async function viaFetch(env, url) {
  const got = await fetchSiteText(url, { headers: { 'user-agent': UA, accept: 'text/html' } });
  const src = got.text; url = got.url;
  const pick = (re) => { const m = src.match(re); return m ? m[1] : null; };
  const vars = {};
  for (const m of src.matchAll(/(--[\w-]+)\s*:\s*([^;}{]{1,60})[;}]/g)) vars[m[1]] = m[2].trim();
  const bgs = [], buttons = [];
  for (const [k, v] of Object.entries(vars)) {
    if (/background/i.test(k) && !/button|btn/i.test(k)) bgs.push([v.includes(',') && !v.startsWith('rgb') ? `rgb(${v})` : v, /1$|base|body|page/.test(k) ? 1e6 : 1e5, 'var']);
    if (/button|btn/i.test(k) && /background|bg|color-button$|button-color/i.test(k)) buttons.push({ bg: v.includes(',') && !v.startsWith('rgb') ? `rgb(${v})` : v, color: '', border: '', bw: '0px', radius: vars['--buttons-radius'] || vars['--button-border-radius'] || '', area: 8000 });
  }
  const icons = [...src.matchAll(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]*>/gi)].map(m => ({ href: new URL((m[0].match(/href=["']([^"']+)/) || [])[1] || '/favicon.ico', url).href, sizes: (m[0].match(/sizes=["']([^"']+)/) || [])[1] || '', rel: (m[0].match(/rel=["']([^"']+)/) || [])[1] || '' }));
  const logoTag = (src.match(/<header[\s\S]{0,20000}?<img[^>]*(?:logo)[^>]*>/i) || src.match(/<img[^>]*class=["'][^"']*logo[^"']*["'][^>]*>/i) || [])[0] || '';
  let logoSrc = ((logoTag.match(/<img[^>]*>/gi) || []).pop() || '').match(/\ssrc=["']([^"']+)/i);
  // t438u: never a product / tout image; JSON-LD Organization.logo is the next source
  if (logoSrc && isProductishLogo(logoSrc[1], ((logoTag.match(/\salt=["']([^"']*)/i) || [])[1]) || '')) logoSrc = null;
  if (!logoSrc) { const lj = src.match(/"@type"\s*:\s*"(?:Organization|Brand|Store|Corporation)"[\s\S]{0,1500}?"logo"\s*:\s*(?:\{[^}]*?"url"\s*:\s*)?"([^"]+)"/i); if (lj && !isProductishLogo(lj[1])) logoSrc = [lj[0], lj[1].replace(/\\\//g, '/')]; }
  const fontVar = (re) => { for (const [k, v] of Object.entries(vars)) if (re.test(k)) return v; return null; };
  const d = {
    vars, bgs, buttons, links: [], icons, products: [...new Set([...src.matchAll(/\/products\/([a-z0-9][a-z0-9-]*)/gi)].map(m => m[1]))],
    meta: { themeColor: pick(/<meta[^>]+name=["']theme-color["'][^>]+content=["']([^"']+)/i), siteName: pick(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)/i), title: pick(/<title[^>]*>([^<]+)/i) || '', description: pick(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)/i), shopify: /cdn\.shopify\.com/.test(src) },
    fonts: { h1: fontVar(/font-heading-family|heading-font|font-heading/i), h2: fontVar(/font-heading-family|heading-font|font-heading/i), body: fontVar(/font-body-family|body-font|font-body/i), p: null, h2Weight: fontVar(/font-heading-weight/i), h2Transform: null, faces: [] },
    textColor: vars['--color-foreground'] ? (vars['--color-foreground'].includes(',') ? `rgb(${vars['--color-foreground']})` : vars['--color-foreground']) : null,
    logo: null, _method: 'fetch', _src: src
  };
  if (logoSrc) { try { let s = logoSrc[1]; if (s.startsWith('//')) s = 'https:' + s; s = new URL(s, url).href; let fi = null; const hs = hiResLogoUrl(s); if (hs !== s) { try { fi = await fetchImage(env, hs); } catch (e) { fi = null; } } if (!fi || !fi.buf || fi.buf.byteLength < 60) fi = await fetchImage(env, s); const { buf, ct } = fi; const isSvg = /\.svg/i.test(s) || /svg/i.test(ct || ''); if (!isSvg || svgLooksLikeLogo(new TextDecoder().decode(buf)).ok) { d._logo = await putImage(env, buf, isSvg ? 'image/svg+xml' : ct); d._logo_pick = { picked: { from: 'fetch', src: s } }; } } catch (e) { } }
  const out = await finish(env, url, d);
  if (got.note) out.fetch_note = got.note;
  return out;
}


// Dec 17 (Bella All Natural): a store can geo-block the headless browser ("Restricted Access - Sorry, you cannot visit our
// store from your current location") while plain fetches from the Worker still get the real storefront. The browser then
// reads a bare block page: no icon links (and /favicon.ico is 404 on many Shopify stores), no theme CSS variables, no logo.
// Bella's pink #FD46B0 lives in its theme CSS variables, so the palette came out black/grey and the gift page fell back to
// white with the default blue pop. When the browser saw a block page, read the storefront HTML with a plain fetch instead.
export const GEO_BLOCK_RE = /restricted access|can(?:no|')?t visit (?:our|the|this) store from your current location|not available in your (?:country|region|location)|unavailable in your (?:country|region)/i;
export function browserSawBlockPage(d = {}) {
  const what = String((d._home_check && d._home_check.visual && d._home_check.visual.what) || '');
  const text = String(d._page_text || '');
  const title = String((d.meta && d.meta.title) || '');
  return GEO_BLOCK_RE.test(what) || GEO_BLOCK_RE.test(title) || (GEO_BLOCK_RE.test(text) && text.length < 1500);
}
export function iconsFromHtml(src, url) {
  return [...String(src || '').matchAll(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]*>/gi)].map(m => { try { return { href: new URL((m[0].match(/href=["']([^"']+)/) || [])[1] || '/favicon.ico', url).href, sizes: (m[0].match(/sizes=["']([^"']+)/) || [])[1] || '', rel: (m[0].match(/rel=["']([^"']+)/) || [])[1] || '' }; } catch (e) { return null; } }).filter(Boolean);
}
// same CSS-variable read as the fetch-only scrape (viaFetch)
export function themeBitsFromHtml(src, url) {
  src = String(src || '');
  const pick = (re) => { const m = src.match(re); return m ? m[1] : null; };
  const vars = {};
  for (const m of src.matchAll(/(--[\w-]+)\s*:\s*([^;}{]{1,60})[;}]/g)) vars[m[1]] = m[2].trim();
  const bgs = [], buttons = [];
  for (const [k, v] of Object.entries(vars)) {
    if (/background/i.test(k) && !/button|btn/i.test(k)) bgs.push([v.includes(',') && !v.startsWith('rgb') ? `rgb(${v})` : v, /1$|base|body|page/.test(k) ? 1e6 : 1e5, 'var']);
    if (/button|btn/i.test(k) && /background|bg|color-button$|button-color/i.test(k)) buttons.push({ bg: v.includes(',') && !v.startsWith('rgb') ? `rgb(${v})` : v, color: '', border: '', bw: '0px', radius: vars['--buttons-radius'] || vars['--button-border-radius'] || '', area: 8000 });
  }
  const logoTag = (src.match(/<header[\s\S]{0,20000}?<img[^>]*(?:logo)[^>]*>/i) || src.match(/<img[^>]*class=["'][^"']*logo[^"']*["'][^>]*>/i) || [])[0] || '';
  let logoSrc = ((logoTag.match(/<img[^>]*>/gi) || []).pop() || '').match(/\ssrc=["']([^"']+)/i);
  if (logoSrc && isProductishLogo(logoSrc[1], ((logoTag.match(/\salt=["']([^"']*)/i) || [])[1]) || '')) logoSrc = null;
  if (!logoSrc) { const lj = src.match(/"@type"\s*:\s*"(?:Organization|Brand|Store|Corporation)"[\s\S]{0,1500}?"logo"\s*:\s*(?:\{[^}]*?"url"\s*:\s*)?"([^"]+)"/i); if (lj && !isProductishLogo(lj[1])) logoSrc = [lj[0], lj[1].replace(/\\\//g, '/')]; }
  let logo = null;
  if (logoSrc) { try { let s = logoSrc[1].replace(/&amp;/g, '&'); if (s.startsWith('//')) s = 'https:' + s; logo = new URL(s, url).href; } catch (e) { logo = null; } }
  return { vars, bgs, buttons, icons: iconsFromHtml(src, url), logo,
    themeColor: pick(/<meta[^>]+name=["']theme-color["'][^>]+content=["']([^"']+)/i),
    textColor: vars['--color-foreground'] ? (vars['--color-foreground'].includes(',') ? `rgb(${vars['--color-foreground']})` : vars['--color-foreground']) : null,
    blocked: GEO_BLOCK_RE.test(src.slice(0, 200000)) && !/<header/i.test(src) };
}
async function recoverBlockedHomepage(env, url, d) {
  if (d._method !== 'browser' || !browserSawBlockPage(d)) return;
  let src = null;
  try { const got = await fetchSiteText(url, { headers: { 'user-agent': UA, accept: 'text/html' } }); if (got.ok) src = got.text; } catch (e) { }
  const note = { detected: true, recovered: false };
  d.geo_block = note;
  if (!src) { note.reason = 'storefront HTML not readable by fetch'; return; }
  const h = themeBitsFromHtml(src, url);
  if (h.blocked) { note.reason = 'fetch also got the block page'; return; }
  if (h.icons.length) d.icons = h.icons;
  if (Object.keys(h.vars).length) {
    d.vars = h.vars; d.bgs = h.bgs; d.buttons = h.buttons; d.links = [];
    d.meta = { ...(d.meta || {}), themeColor: h.themeColor || null };
    if (h.textColor) d.textColor = h.textColor;
    note.colors = 'theme CSS variables from fetched storefront HTML';
  }
  if (!d._logo && h.logo) {
    try {
      let fi = null; const hs = hiResLogoUrl(h.logo); if (hs !== h.logo) { try { fi = await fetchImage(env, hs); } catch (e) { fi = null; } }
      if (!fi || !fi.buf || fi.buf.byteLength < 60) fi = await fetchImage(env, h.logo);
      const isSvg = /\.svg/i.test(h.logo) || /svg/i.test(fi.ct || '');
      if (fi.buf.byteLength >= 60 && (!isSvg || svgLooksLikeLogo(new TextDecoder().decode(fi.buf)).ok)) { d._logo = await putImage(env, fi.buf, isSvg ? 'image/svg+xml' : fi.ct); d._logo_pick = { picked: { from: 'fetch-geo-recovery', src: h.logo } }; note.logo = h.logo; }
    } catch (e) { }
  }
  note.recovered = true; note.icons = h.icons.length;
}
async function finish(env, url, d) {
  const tF = Date.now(); const scrape_timing = { homepage_browser: d._browser_ms || null };
  try { await recoverBlockedHomepage(env, url, d); } catch (e) { d.geo_block = { detected: true, recovered: false, reason: String(e && e.message || e).slice(0, 120) }; }
  // favicon: biggest declared icon, else /favicon.ico
  let favicon = null;
  const icons = (d.icons || []).sort((a, b) => (Math.max(0, ...(b.sizes.match(/\d+/g) || [0]).map(Number)) + (b.rel.includes('apple') ? 200 : 0)) - (Math.max(0, ...(a.sizes.match(/\d+/g) || [0]).map(Number)) + (a.rel.includes('apple') ? 200 : 0)));
  for (const cand of [...icons.map(i => i.href), new URL('/favicon.ico', url).href]) {
    try { const { buf, ct } = await fetchImage(env, cand); if (buf.byteLength < 50) continue; favicon = await putImage(env, buf, ct || 'image/x-icon'); break; } catch (e) { }
  }
  // Dec 17: the browser page declared no usable icon (block page, JS-only head): read the icon links from the storefront HTML
  if (!favicon && d._method === 'browser') {
    try {
      const got = await fetchSiteText(url, { headers: { 'user-agent': UA, accept: 'text/html' } });
      for (const ic of got.ok ? iconsFromHtml(got.text, url) : []) {
        try { const { buf, ct } = await fetchImage(env, ic.href); if (buf.byteLength < 50) continue; favicon = await putImage(env, buf, ct || 'image/x-icon'); break; } catch (e) { }
      }
    } catch (e) { }
  }
  const colors = pickPalette(d);
  // Fonts: the real display text (largest heading copy) and body copy, with the font files the site serves.
  const head = (d.fonts.headCands || [])[0] || null, bodyC = (d.fonts.bodyCands || [])[0] || null;
  const headStack = head?.stack || d.fonts.h1 || d.fonts.h2 || d.fonts.body, bodyStack = bodyC?.stack || d.fonts.p || d.fonts.body;
  let faces = []; try { faces = await collectFaces(d, url); } catch (e) { }
  const dispFont = resolveFont(headStack, faces, { weight: head?.weight }), bodyFont = resolveFont(bodyStack, faces, { weight: bodyC?.weight });
  const fonts = {
    heading: { ...(await fontRole(headStack, 'heading', dispFont?.faces)), ...(dispFont ? { category: dispFont.category, faces: dispFont.faces, detected: dispFont.source_family } : {}) },
    body: { ...(await fontRole(bodyStack, 'body', bodyFont?.faces)), ...(bodyFont ? { category: bodyFont.category, faces: bodyFont.faces, detected: bodyFont.source_family } : {}) },
    heading_transform: head?.transform || d.fonts.h2Transform || null, heading_weight: head?.weight || d.fonts.h2Weight || null, heading_spacing: head?.spacing || null,
    heading_sample: head?.sample || null, heading_stack: headStack || null, body_stack: bodyStack || null,
  };
  // products: the FULL store catalogue (paginated /products.json, deduped, gift cards etc. skipped), homepage
  // order first, with category + collections + bestseller flags. Image URLs only (no fetch), so this stays cheap.
  const getJson = async (path) => {
    try { const r = await fetch(new URL(path, url).href, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(SITE_FETCH_MS) }); if (r.ok) return await r.json(); } catch (e) { }
    // Worker egress gets 403'd by some stores; the browser tab is same-origin and usually allowed
    if (d._page) { try { return await d._page.evaluate(async (u) => { try { const r = await fetch(u, { credentials: 'omit' }); return r.ok ? await r.json() : null; } catch (e) { return null; } }, path); } catch (e) { } }
    return null;
  };
  const lean = leanScrape(env);
  const catalogue = await fetchStoreCatalogue(getJson);
  const collMap = {};
  let collections = [];
  // collections only add category / bestseller flags: in lean mode skip the crawl once page 1 already gives enough products
  if (catalogue.length && !(lean && catalogue.length >= LEAN.products)) {
    const cj = await getJson('/collections.json?limit=250');
    collections = collectionsToFetch((cj && cj.collections) || []);
    for (const c of collections) {
      const pj = await getJson(`/collections/${c.handle}/products.json?limit=250`);
      for (const p of (pj && pj.products) || []) (collMap[p.handle] = collMap[p.handle] || []).push({ handle: c.handle, title: c.title });
    }
  }
  scrape_timing.logo_fonts_catalogue = Date.now() - tF;
  const cat = buildCatalogue(catalogue, d.products || [], collMap, { base: url, imagesPer: IMAGES_PER_PRODUCT, fullRes: (u) => fullResImageUrl(u, FETCH_WIDTH) });
  const products = pickSpread(cat.products, PRODUCT_CAP, { brand: (d.meta && d.meta.siteName) || '', site: url });
  const catalog_meta = { raw: cat.raw, kept: products.length, skipped: cat.skipped.slice(0, 40), price_fixes: ((cat.hygiene && cat.hygiene.fixed) || []).slice(0, 10), median_price: cat.hygiene ? cat.hygiene.median : null, collections: collections.map(c => c.title), categories: Object.fromEntries(Object.entries(categoriesOf(products)).map(([k, v]) => [k, v.length])) };
  // transparent cut-out check in the browser (canvas alpha), when we have one
  if (d._page && products.length) {
    try {
      const flags = await d._page.evaluate(async (urls) => Promise.all(urls.map(u => new Promise(res => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => { try { const c = document.createElement('canvas'); c.width = 48; c.height = 48; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 48, 48); const a = [x.getImageData(0, 0, 1, 1), x.getImageData(47, 0, 1, 1), x.getImageData(0, 47, 1, 1), x.getImageData(47, 47, 1, 1)].map(p => p.data[3]); res(a.some(v => v < 200)); } catch (e) { res(null); } }; i.onerror = () => res(null); i.src = u; setTimeout(() => res(null), 6000); }))), products.slice(0, CATALOG.richImagesFor).map(p => p.image));
      flags.forEach((f, i) => { if (f !== null) products[i].cutout = f; });
    } catch (e) { }
    // trim the empty transparent margin around cut-outs so they sit properly in the gift box
    try {
      const cut = products.slice(0, CATALOG.featured).map((p, i) => p.cutout ? i : -1).filter(i => i >= 0); // trim only the featured few (each is a KV write)
      const trimmed = await d._page.evaluate(`(${TRIM_JS})(${JSON.stringify(cut.map(i => products[i].image))})`);
      for (let k = 0; k < cut.length; k++) {
        const t = trimmed[k]; if (!t) continue;
        const bin = Uint8Array.from(atob(t.split(',')[1]), c => c.charCodeAt(0));
        const p = products[cut[k]]; p.image_src = p.image; p.image = await putImage(env, bin, t.slice(5, t.indexOf(';')));
      }
    } catch (e) { }
  }
  // about page text, used only as facts the note may reference
  let about_text = '';
  let about_html = '';
  // candidate About URLs are fetched side by side; the first one (in this order) with real text wins, as before
  const aboutPages = await Promise.all(['/pages/about', '/pages/about-us', '/pages/our-story', '/pages/story', '/pages/our-mission', '/pages/who-we-are', '/about', '/about-us'].map(async (path) => {
    try { const r = await fetch(new URL(path, url).href, { headers: { 'user-agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(SITE_FETCH_MS) }); return r.ok ? await r.text() : null; } catch (e) { return null; }
  }));
  for (const t of aboutPages) {
    if (!t) continue;
    if (!about_html) about_html = t;
    const main = (t.match(/<main[\s\S]*?<\/main>/i) || [t])[0];
    about_text = main.replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, ' ').trim().slice(0, 6000);
    if (about_text.length > 200) break;
  }
  const prices = products.filter(p => p.category !== 'Merch').map(p => parseFloat(p.price)).filter(n => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  const core = prices.filter(n => n >= 15);
  const use = core.length >= 3 ? core : prices;
  const aov_estimate = use.length ? Math.round(use[Math.floor((use.length - 1) / 2)] * 100) / 100 : null;
  // the rendered homepage HTML: many Shopify stores 403 a plain Worker fetch, but the browser already loaded it
  if (!d._src && d._page) { try { d._src = await d._page.content(); } catch (e) { } }
  const tE = Date.now();
  const extra = await enrichBrand(env, url, products, about_text, d, { lean, about_html });
  scrape_timing.about_founder_reviews_policies = Date.now() - tE;
  // t439u: footer informational pages (ingredients, how it's made, how to use, sustainability, faq, learn), bounded deadline
  const tI = Date.now();
  let info_pages = null;
  try {
    const hh = d._src || '';
    info_pages = await footerInfoPages((u) => fetchSiteText(u, { headers: { 'user-agent': UA, accept: 'text/html' }, redirect: 'follow' }).then((r) => (r.ok ? r.text : '')), url, { links: d.footer_links || [], homeHtml: hh, have: { about: (about_text || '').length > 200, faq: ((extra.faqs || []).length >= 3) }, max: 5 });
    if (info_pages && info_pages.faqs.length && !(extra.faqs || []).length) extra.faqs = info_pages.faqs.slice(0, 8);
  } catch (e) { info_pages = { error: String(e && e.message || e).slice(0, 120) }; }
  scrape_timing.footer_info_pages = Date.now() - tI;
  const home = d._home ? await putImage(env, d._home, 'image/jpeg') : null;
  const name = d.meta.siteName || String(d.meta.title || '').split('|')[0].split('–')[0].split(' - ')[0].trim();
  const homeHtml = d._src || await fetchPage(url, '/');
  const socials = { ...(socialsFromHtml(homeHtml, url)), ...(d.socials || {}) };
  socials.website = socials.website || url;
  const nav = (Array.isArray(d.nav) && d.nav.length ? d.nav : navFromHtml(homeHtml, url)).slice(0, 6);
  const tagline = d.tagline || taglineFrom(homeHtml, d.meta.description, name);
  // t386u: a brand mark is never a hero / lifestyle photo (Kaia's og:image is icon_blk-logo.png, which became a full-bleed wordmark hero)
  const BRAND_MARK_FILE = /(^|[-_\s])(logo|logomark|wordmark|icon|favicon|monogram)([-_.\s\d]|$)/i;
  const heroSrcs = [...(d.lifestyle || []), ...lifestyleFromHtml(homeHtml, url)].filter((u) => !BRAND_MARK_FILE.test(decodeURIComponent(String(u || '').split('?')[0].split('/').pop() || '')));
  const storedHeroes = [];
  const image_meta = {};
  const alts = altsFromHtml(homeHtml, url);
  // hero / lifestyle photos: downloaded in waves of 5 (same order and the same cap of 10 as the old one-by-one loop)
  for (let i = 0; i < heroSrcs.length && storedHeroes.length < 10; i += 5) {
    const wave = heroSrcs.slice(i, i + 5);
    const saved = await Promise.all(wave.map((src) => storeScrapedImage(env, src).catch(() => null)));
    for (let w = 0; w < wave.length; w++) {
      if (storedHeroes.length >= 10) break;
      const src = wave[w];
      const u = saved[w] || src;
      if (u && !storedHeroes.includes(u)) {
        storedHeroes.push(u);
        // stored copies lose the original file name; keep it so packshots/banners can still be recognised
        image_meta[String(u).split('?')[0].toLowerCase()] = { src, stored: u, alt: alts[String(src).split('?')[0]] || null };
      }
    }
  }
  const heroes = {};
  if (storedHeroes[0]) { heroes.lifestyle = storedHeroes[0]; heroes.welcome = storedHeroes[0]; }
  if (storedHeroes[1]) heroes.product = storedHeroes[1];
  if (storedHeroes[2]) heroes.kitchen = storedHeroes[2];
  if (storedHeroes[3]) heroes.social = storedHeroes[3];
  if (storedHeroes[4]) heroes.bundle = storedHeroes[4];
  if (storedHeroes[5]) heroes.faq = storedHeroes[5];
  if (extra.founder && extra.founder.photo) heroes.founder = extra.founder.photo;
  const og_image = ogImage(homeHtml, url) || null;
  const fallbacks = {};
  if (!(extra.reviews || []).length) fallbacks.reviews = extra.review_stats ? 'stats' : ((extra.press || []).length ? 'press' : 'benefits');
  if (!d._logo) fallbacks.logo = 'wordmark';
  if (!(extra.founder && extra.founder.photo)) fallbacks.founder_photo = 'editorial';
  // zero products is a hard stop in the QA loop (rule 6); never fake a product from the og:image
  if (!products.length) fallbacks.products = 'none';
  return { url, name, description: d.meta.description || null, tagline, shopify: !!d.meta.shopify, logo: d._logo || null, logo_source: d.logo ? { home_link: !!d.logo.home_link, alt: String(d.logo.alt || '').slice(0, 80), label: String(d.logo.label || '').slice(0, 120), score: d.logo.score ?? null, candidates: d.logo.candidates ?? null, src: d.logo.src ? String(d.logo.src).slice(0, 300) : null, tag: d.logo.tag || null, from: (d._logo_pick && d._logo_pick.picked && d._logo_pick.picked.from) || null } : null, logo_pick: d._logo_pick || null, info_pages, footer_links: (d.footer_links || []).slice(0, 40), favicon, home, colors, fonts, products: withProductRefs(products), catalog_meta, about_text: extra.about_text || about_text, founder: extra.founder, reviews: withReviewRefs(extra.reviews, withProductRefs(products)), review_stats: extra.review_stats || null, review_scrape: extra.review_scrape || null, press: extra.press || [], faqs: extra.faqs, policies: extra.policies, promo: extra.promo, socials, nav, heroes, image_meta, og_image, fallbacks, aov_estimate, method: d._method, home_check: d._home_check || null, ...(d.geo_block ? { geo_block: d.geo_block } : {}), scraped_at: new Date().toISOString(), scrape_lean: leanScrape(env), scrape_timing: { ...scrape_timing, finish_total: Date.now() - tF } };
}

// Lean scrape (the owner t334u/t339u): collect only what the emails use and stop early. Default ON; env.SCRAPE_LEAN = "off"
// restores the old full crawl. Budgets: the owner's full /products.json catalogue (no collection crawl once there are 12+ products, as that is
// enough), the About page once (reused for the founder), at most 2 extra founder pages, review "Load more" on the homepage
// + 1 PDP with a short deadline, and policies stop once warranty / returns / shipping claims are found.
export const LEAN = { products: 12, founderPages: 2, reviewPdps: 2, reviewDeadlineMs: 24000, reviewEnough: 30 }; // t64r4 (t431u): a W1-W8 + campaign series needs ~30 unique quotes, so the bounded Load-more pass runs unless the pool is already that deep
export const leanScrape = (env) => String(env && env.SCRAPE_LEAN || '').toLowerCase() !== 'off';
// per-request override used only by the preview scrape timing test (body.lean true/false)
export async function scrapeBrandMode(env, rawUrl, lean) {
  if (lean === undefined || lean === null) return scrapeBrand(env, rawUrl);
  return scrapeBrand({ ...env, SCRAPE_LEAN: lean ? 'on' : 'off' }, rawUrl);
}
// t386u: every scrape ends with (1) all text fields sanitised (Word / Docs / Shopify markup, entities, Liquid, JSON fragments) and
// (2) the logo turned into a clean transparent-ground asset (a white-background JPG would otherwise render as a solid box once
// recoloured). Both are also re-applied at render time for themes scraped before this existed.
async function finishScrape(env, t) {
  try { t.text_cleaned = cleanTheme(t) || 0; } catch (e) { }
  try { const r = await Promise.race([ensureCleanLogo(env, { theme: t }, { persist: false }), new Promise((res) => setTimeout(() => res({ skipped: 'timeout' }), 20000))]); if (r && r.error) t.logo_clean_error = r.error; } catch (e) { }
  // t438u: never keep a product photo / solid block as the logo (the wordmark fallback renders instead)
  try { applyLogoGuard(t); } catch (e) { }
  try { t.scrape_audit = scrapeAudit(t); } catch (e) { }
  return t;
}
// t439u: compact audit of what the scrape found, saved on the brand record (theme.scrape_audit)
export function scrapeAudit(t) {
  const rs = t.review_scrape || {};
  const reviews = t.reviews || [];
  const info = t.info_pages || {};
  const pages = 1 + (Number(rs.pdps_opened) || 0) + ((t.about_text || '').length > 200 ? 1 : 0) + ((info.pages || []).filter((p) => p.ok).length);
  return {
    v: 1, at: new Date().toISOString(),
    pages_scraped: pages,
    products: (t.products || []).length,
    products_with_description: (t.products || []).filter((p) => String(p.description || '').length > 60).length,
    reviews_found: rs.total_found ?? null,
    reviews_real: reviews.length,
    reviews_filtered_replies: rs.filtered_replies ?? 0,
    customer_photos: reviews.filter((r) => r.photo).length,
    faqs: (t.faqs || []).length,
    footer_pages_fetched: (info.pages || []).filter((p) => p.ok).map((p) => p.kind),
    footer_pages_missed: (info.pages || []).filter((p) => !p.ok).map((p) => p.kind),
    ingredients: (info.ingredients || []).length, how_to_use_steps: (info.how_to_use || []).length,
    logo: t.logo ? ((t.logo_source && t.logo_source.from) || 'pick') : 'wordmark', logo_rejected: t.logo_rejected ? t.logo_rejected.reason : null,
  };
}
export async function scrapeBrand(env, rawUrl) {
  const url = normalizeUrl(rawUrl);
  hostState.delete(new URL(url).host); // each scrape starts with a clean slate for its host
  try { return await finishScrape(env, assignRefs(await viaBrowser(env, url))); }
  catch (e) {
    const berr = String(e && e.message || e).slice(0, 200);
    let t; try { t = await viaFetch(env, url); } catch (e2) { throw new Error(String(e2 && e2.message || e2) + ' [browser: ' + berr + ']'); }
    t.browser_error = berr; return await finishScrape(env, assignRefs(t));
  }
}



function stripHtml(html, max = 4000) {
  return String(html || '').replace(/<(script|style|noscript|svg|iframe)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;|&lsquo;/g, "'").replace(/&quot;|&ldquo;|&rdquo;/g, '"').replace(/\s+/g, ' ').trim().slice(0, max);
}

async function fetchPage(url, path) {
  try {
    const r = await fetchSiteText(new URL(path, url).href, { headers: { 'user-agent': UA, accept: 'text/html' }, redirect: 'follow' });
    if (!r.ok) return '';
    return r.text;
  } catch (e) { return ''; }
}

function reviewsFromHtml(html) {
  const out = [];
  const seen = new Set();
  const push = (quote, name, rating) => {
    quote = String(quote || '').replace(/\s+/g, ' ').trim();
    name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (quote.length < 24 || quote.length > 600) return;
    const key = quoteKey(quote, 80);
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ quote, name: name || 'Verified buyer', rating: rating ? Number(rating) : null });
  };
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(m[1]);
      const stack = Array.isArray(data) ? data : [data];
      while (stack.length) {
        const n = stack.pop();
        if (!n || typeof n !== 'object') continue;
        if (Array.isArray(n)) { stack.push(...n); continue; }
        if (n['@graph']) stack.push(n['@graph']);
        const typ = String(n['@type'] || '');
        if (/Review/i.test(typ) && (n.reviewBody || n.description)) push(n.reviewBody || n.description, n.author?.name || n.author, n.reviewRating?.ratingValue);
        if (n.review) stack.push(n.review);
        if (n.reviews) stack.push(n.reviews);
      }
    } catch (e) { }
  }
  for (const re of [
    /"reviewBody"\s*:\s*"((?:\\.|[^"\\]){24,600})"/g,
    /"body"\s*:\s*"((?:\\.|[^"\\]){24,600})"[^}]{0,200}"author(?:_name|Name)?"\s*:\s*"([^"]{0,80})"/g,
  ]) {
    for (const m of html.matchAll(re)) {
      try { push(JSON.parse('"' + m[1] + '"'), m[2] || ''); } catch (e) { }
    }
  }
  return out.slice(0, 12);
}

// Theme-built testimonial cards (no review app JSON): "review-card" / "testimonial" blocks
// holding a quote, a "- Name" line and sometimes a photo. Real customer words only.
export function reviewsFromCards(html) {
  const out = [];
  const src = String(html || '');
  const starts = [...src.matchAll(/<(?:div|li|article|figure|blockquote)[^>]*class=["'](?:[^"']*\s)?(?:review|testimonial|quote)s?[-_](?:card|item|slide|block|box)(?=[\s"'])[^"']*["'][^>]*>/gi)].map(m => m.index);
  const strip = (h) => h.replace(/<svg[\s\S]*?<\/svg>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, '’').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
  for (let k = 0; k < starts.length; k++) {
    const raw = src.slice(starts[k], Math.min(starts[k] + 20000, starts[k + 1] ?? Infinity, src.length));
    const stars = (raw.match(/<svg/gi) || []).length >= 4 || /star/i.test(raw);
    const chunk = raw.replace(/<svg[\s\S]*?<\/svg>/gi, '<i></i>').slice(0, 5000);
    const tm = chunk.match(/class=["'][^"']*(?:review|testimonial|quote)[-_]?(?:text|body|content-text|quote|copy|description)[^"']*["'][^>]*>([\s\S]{20,1600}?)<\/(?:div|p|blockquote)>/i)
      || chunk.match(/<blockquote[^>]*>([\s\S]{20,1600}?)<\/blockquote>/i);
    if (!tm) continue;
    let quote = strip(tm[1]).replace(/^[“"']+|[”"']+$/g, '').trim();
    if (quote.length < 30 || quote.length > 600 || /\b(shop now|add to cart)\b/i.test(quote)) continue;
    const nm = chunk.match(/class=["'][^"']*(?:review|testimonial|quote)?[-_]?(?:name|author|customer|reviewer)[^"']*["'][^>]*>([\s\S]{1,200}?)<\/(?:div|p|span|cite|h\d)>/i);
    let name = nm ? strip(nm[1]).replace(/^[-–—\s]+/, '').slice(0, 60) : '';
    if (name && name === name.toUpperCase()) name = name.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
    const im = chunk.match(/<img[^>]+(?:data-src|src)=["']([^"']+\.(?:jpe?g|png|webp)[^"']*)["']/i);
    if (out.some(x => quoteKey(x.quote, 60) === quoteKey(quote, 60))) continue;
    out.push({ quote, name: name || 'Verified buyer', rating: stars ? 5 : null, source: 'site', ...(im ? { card_image: im[1].startsWith('//') ? 'https:' + im[1] : im[1] } : {}) });
  }
  return out.slice(0, 12);
}

function faqsFromHtml(html) {
  const faqs = [];
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(m[1]);
      const stack = Array.isArray(data) ? data : [data];
      while (stack.length) {
        const n = stack.pop();
        if (!n || typeof n !== 'object') continue;
        if (Array.isArray(n)) { stack.push(...n); continue; }
        if (n['@graph']) stack.push(n['@graph']);
        if (String(n['@type'] || '').includes('Question') && n.name && (n.acceptedAnswer?.text || n.acceptedAnswer?.name)) {
          faqs.push({ q: stripHtml(n.name, 200), a: stripHtml(n.acceptedAnswer.text || n.acceptedAnswer.name, 400) });
        }
        if (n.mainEntity) stack.push(n.mainEntity);
      }
    } catch (e) { }
  }
  return faqs.slice(0, 8);
}

function firstPortrait(html, base) {
  const tags = [...html.matchAll(/<img[^>]+>/gi)].map(m => m[0]);
  for (const tag of tags) {
    const blob = tag.toLowerCase();
    if (/logo|icon|sprite|payment|badge|svg|spacer|pixel|favicon|cart|star/i.test(blob)) continue;
    if (!/founder|owner|ceo|team|portrait|headshot|about-us|our-story|staff|people/i.test(blob)) continue;
    const src = largestImageUrlFromTag(tag, base);
    if (src) return src;
  }
  return null;
}

function isPersonName(s) {
  if (!s) return false;
  const parts = String(s).trim().split(/\s+/);
  if (parts.length < 1 || parts.length > 3) return false;
  const stop = /^(Hello|Hi|Hey|Thanks|Thank|Welcome|The|Our|We|I|And|This|With|From|Meet|About|Team|Love|Dear|Casual|Chats)$/i;
  return parts.every(p => /^[A-Z][a-z]+$/.test(p) && !stop.test(p));
}
function betterName(current, candidate) {
  if (!isPersonName(candidate)) return current || null;
  if (!isPersonName(current)) return candidate;
  if (candidate.split(' ').length > String(current).split(' ').length) return candidate;
  return current;
}
function founderFromAbout(text) {
  const patterns = [
    /\b(?:I(?:'m| am))\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/,
    /\bby\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)\b/,
    /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?),\s+(?:founder|co-?founder|CEO)/i,
    /(?:Founder|Co-Founder|CEO)[:\s,]+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/,
    /\b(?:we(?:'re| are)?(?: the)? (?:founder|co-?founder)|(?:founder|co-?founder)(?:,| is| of)?)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/,
  ];
  let name = null;
  for (const re of patterns) {
    const m = String(text || '').match(re);
    if (m) name = betterName(name, m[1].trim());
  }
  return name;
}

function promoFromHtml(html) {
  const bars = [];
  for (const re of [
    /announcement[^\n<]{0,40}>([^<]{8,90})</i,
    /class=["'][^"']*(?:announcement|promo-bar|utility-bar|banner__text)[^"']*["'][^>]*>([^<]{8,90})</i,
  ]) {
    const m = html.match(re);
    if (m) bars.push(stripHtml(m[1], 90));
  }
  return bars.find(s => /%|off|free|ship|sale|code/i.test(s)) || bars[0] || null;
}



async function storeScrapedImage(env, src, opts = {}) {
  if (!src || !env) return null;
  const minW = opts.minWidth ?? MIN_PHOTO_WIDTH;
  const original = String(src).startsWith('//') ? 'https:' + src : String(src);
  const upgraded = fullResImageUrl(original);
  const tries = [];
  if (upgraded) tries.push(upgraded);
  if (original && original !== upgraded) tries.push(original);
  let fallback = null;
  for (const u of tries) {
    try {
      const { buf, ct } = await fetchImage(env, u);
      if (!buf || buf.byteLength < 2000) continue;
      const dim = imageDimensions(buf) || {};
      if (dim.w && dim.w < minW) {
        if (!fallback) fallback = { buf, ct };
        continue; // skip tiny thumbs when a higher-res version may exist
      }
      return await putImage(env, buf, ct || 'image/jpeg');
    } catch (e) { }
  }
  // No >= minW source existed. Keep a small photo only when explicitly allowed
  // (e.g. a founder slot with no other candidate), otherwise skip it.
  if (fallback && opts.allowSmall) return await putImage(env, fallback.buf, fallback.ct || 'image/jpeg');
  return null;
}

function ogImage(html, base) {
  const m = String(html || '').match(/<meta[^>]+property=["']og:image(?::secure_url|:url)?["'][^>]+content=["']([^"']+)["']/i)
    || String(html || '').match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image(?::secure_url|:url)?["']/i);
  if (!m) return null;
  try { return fullResImageUrl(new URL(m[1].startsWith('//') ? 'https:' + m[1] : m[1], base).href); } catch (e) { return null; }
}

function nameFromTitle(title) {
  const s = String(title || '').trim();
  const m = s.match(/\bwith\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)\b/)
    || s.match(/\bmeet\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)\b/i)
    || s.match(/^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)\s*[,:\-–—]/);
  return m ? m[1].trim() : null;
}

function titleFromText(text, name) {
  const window = name ? (String(text).match(new RegExp('.{0,80}' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '.{0,80}', 'i')) || [text])[0] : text;
  const m = String(window || '').match(/\b(Co-?Founder(?:\s*[&+]+\s*CEO)?|Founder(?:\s*[&+]+\s*CEO)?|CEO)\b/i);
  if (!m) return null;
  const raw = m[1].replace(/co-?founder/i, 'Co-Founder').replace(/^founder/i, 'Founder').replace(/^ceo$/i, 'CEO');
  return raw;
}

function storyFromArticle(text) {
  const parts = String(text || '').split(/(?<=\.)\s+/).map(s => s.trim()).filter(s => s.length > 80 && !/cookie|newsletter|subscribe|add to cart|privacy policy/i.test(s));
  const out = [];
  let n = 0;
  for (const p of parts) {
    out.push(p);
    n += p.length;
    if (n > 1200 || out.length >= 6) break;
  }
  return out.join(' ').slice(0, 1400) || null;
}

function articleLinksFromHtml(html, base) {
  const links = [];
  for (const m of String(html || '').matchAll(/href=["']([^"'#]+)["']/gi)) {
    const href = m[1];
    if (/\/blogs\/[^/]+\/[A-Za-z0-9\-_%]+/i.test(href) || /\/(journal|stories|culture)\/[A-Za-z0-9\-_%]+/i.test(href)) {
      try { links.push(new URL(href, base).href); } catch (e) { }
    }
  }
  return [...new Set(links)];
}

async function discoverFounderPages(url) {
  const pages = [];
  const push = (item) => {
    if (!item || !item.url) return;
    try { item.url = new URL(item.url, url).href; } catch (e) { return; }
    if (!pages.some(x => x.url === item.url)) pages.push(item);
  };
  for (const q of ['founder', 'co-founder', 'cofounder']) {
    try {
      const href = new URL('/search/suggest.json?q=' + encodeURIComponent(q) + '&resources[type]=article,page&resources[limit]=8', url).href;
      const r = await fetch(href, { headers: { 'user-agent': UA, accept: 'application/json' } });
      if (!r.ok) continue;
      const j = await r.json();
      const res = (j.resources && j.resources.results) || {};
      for (const a of [].concat(res.article || [], res.articles || [], res.page || [], res.pages || [])) {
        push({ url: a.url, title: a.title || '', excerpt: stripHtml(a.body || a.excerpt || a.summary || '', 400), image: a.image || a.featured_image || null });
      }
    } catch (e) { }
    const html = await fetchPage(url, '/search?q=' + encodeURIComponent(q));
    for (const link of articleLinksFromHtml(html, url).slice(0, 8)) push({ url: link, title: '', excerpt: '' });
  }
  try {
    const r = await fetch(new URL('/blogs.json', url).href, { headers: { 'user-agent': UA, accept: 'application/json' } });
    if (r.ok) {
      const blogs = (await r.json()).blogs || [];
      for (const b of blogs.slice(0, 5)) {
        try {
          const ar = await fetch(new URL('/blogs/' + b.handle + '/articles.json?limit=50', url).href, { headers: { 'user-agent': UA, accept: 'application/json' } });
          if (!ar.ok) continue;
          for (const a of ((await ar.json()).articles || [])) {
            const blob = `${a.title || ''} ${a.tags || ''} ${a.excerpt || ''} ${a.author || ''}`.toLowerCase();
            if (!/founder|co-founder|cofounder|\bceo\b|interview|casual chats|meet the|our story/.test(blob)) continue;
            push({
              url: a.url || new URL('/blogs/' + b.handle + '/' + a.handle, url).href,
              title: a.title || '',
              excerpt: stripHtml(a.excerpt || a.body_html || '', 500),
              author: a.author,
              image: (a.image && (a.image.src || a.image)) || null,
            });
          }
        } catch (e) { }
      }
    }
  } catch (e) { }
  return pages.slice(0, 10);
}

async function hydrateFounder(env, url, about, aboutHtml, { lean = false } = {}) {
  let name = betterName(null, founderFromAbout(about));
  let title = name ? 'Founder' : null;
  let story = about ? about.slice(0, 1400) : null;
  let photo = null;
  if (aboutHtml) {
    const src = firstPortrait(aboutHtml, url) || ogImage(aboutHtml, url);
    photo = await storeScrapedImage(env, src);
  }
  const discovered = await discoverFounderPages(url);
  let fetched = 0;
  for (const item of discovered) {
    if (fetched >= (lean ? LEAN.founderPages : 6)) break;
    if (lean && photo && name) break; // lean: a real founder photo + name is all the founder emails use
    const html = await fetchPage(item.url, '');
    fetched++;
    if (!html || html.length < 400) continue;
    const main = (html.match(/<main[\s\S]*?<\/main>/i) || [html])[0];
    const text = stripHtml(main, 5000);
    const foundName = betterName(null, founderFromAbout(text)) || betterName(null, nameFromTitle(item.title)) || betterName(null, nameFromTitle(item.excerpt)) || betterName(null, nameFromTitle((html.match(/<title[^>]*>([^<]+)<\/title>/i) || [])[1] || ''));
    const mentionsName = name && isPersonName(name) && text.toLowerCase().includes(String(name).split(' ')[0].toLowerCase());
    const looksFounder = /founder|co-founder|cofounder|\bCEO\b|I (?:started|founded|launched|packed|drove|wanted)/i.test(text) || !!foundName || mentionsName;
    if (!looksFounder) continue;
    name = betterName(name, foundName);
    const t = titleFromText(text, name || foundName);
    if (t) title = t;
    const better = storyFromArticle(text);
    if (better && (!story || better.length > Math.min(story.length, 400))) story = better;
    if (!photo) {
      const src = ogImage(html, item.url) || item.image || firstPortrait(html, item.url);
      photo = await storeScrapedImage(env, src);
    }
    if (name && photo && story && story.length > 280) break;
  }
  if (!photo && aboutHtml) {
    const src = firstPortrait(aboutHtml, url) || ogImage(aboutHtml, url);
    photo = await storeScrapedImage(env, src, { allowSmall: true });
  }
  return { name: name || null, title: title || (name ? 'Founder' : null), photo, story: story || null };
}

function parseReviewStats(j) {
  if (!j || typeof j !== 'object') return null;
  const agg = j.reviewAggregate || j.aggregate || j.aggregates || j.stats || j.summary || j;
  const count = Number(agg.ratingAndReviewCount ?? agg.reviewCount ?? agg.count ?? agg.totalCount ?? agg.total ?? j.reviewCount ?? (j.pagination && (j.pagination.totalCount || j.pagination.total)));
  let average = Number(agg.averageRating ?? agg.average ?? agg.ratingAverage ?? agg.rating ?? j.averageRating);
  if ((!Number.isFinite(average) || average <= 0) && Number.isFinite(count) && count > 0 && Number.isFinite(Number(agg.ratingAndReviewValuesTotal))) {
    average = Number(agg.ratingAndReviewValuesTotal) / count;
  }
  const out = {};
  if (Number.isFinite(count) && count > 0) out.count = count;
  if (Number.isFinite(average) && average > 0 && average <= 5) out.average = Math.round(average * 100) / 100;
  return (out.count || out.average) ? out : null;
}

function mediaSrc(m, sid) {
  if (!m) return null;
  if (typeof m === 'string' && /^https?:/i.test(m)) return m;
  const urls = m.imageUrls || {};
  const u = urls.largeUrl || urls.fullSizeUrl || m.url || m.src || m.fullUrl || m.imageUrl || urls.thumbnailUrl;
  if (u && /^https?:/i.test(u)) return u;
  const stream = m.streamId || m.stream_id || (m.dynamicImageKey && String(m.dynamicImageKey).split('/')[1]) || m.id;
  if (sid && stream && String(stream).length > 8) return `https://media-dynamic.okendo.io/images/${sid}/${stream}.jpg?d=1600x1600`;
  return null;
}
function reviewMediaUrl(rev, sid) {
  const media = [].concat(rev.media || [], rev.mediaList || [], rev.images || [], rev.reviewMedia || [], rev.photos || []);
  for (const m of media) {
    const u = mediaSrc(m, sid);
    if (u) return u;
  }
  return null;
}
function unpackMedia(v) {
  if (!v) return { src: null, alt: '' };
  if (typeof v === 'string') return { src: v, alt: '' };
  return { src: v.src || null, alt: v.alt || '' };
}

async function reviewsFromOkendo(env, htmls, products) {
  const blob = htmls.join('\n');
  const sub = blob.match(/okendo\.io\/v1\/stores\/([0-9a-f-]{36})/i) || blob.match(/subscriberId=([0-9a-f-]{36})/i) || blob.match(/okendoReviews?\s*[:=]\s*\{[^}]{0,200}subscriberId["']?\s*:\s*["']([0-9a-f-]{36})/i);
  if (!sub) return { reviews: [], stats: null };
  const sid = sub[1];
  const out = [];
  const mediaByReview = new Map();
  const mediaByName = new Map();
  let stats = null;

  const urlTitle = new Map();
  const urls = [
    `https://api.okendo.io/v1/stores/${sid}/review_aggregate`,
    `https://api.okendo.io/v1/stores/${sid}/review_media?limit=20`,
    `https://api.okendo.io/v1/stores/${sid}/reviews?limit=25&orderBy=rating%20desc`,
  ];
  for (const p of reviewTargets(products, PROVIDER_CAP.products)) {
    if (p.id) {
      urls.push(`https://api.okendo.io/v1/stores/${sid}/products/shopify-${p.id}/reviews?limit=25&orderBy=rating%20desc`);
      urlTitle.set(urls[urls.length - 1], p.title || p.name || null);
      urls.push(`https://api.okendo.io/v1/stores/${sid}/products/shopify-${p.id}/review_media?limit=20`);
    }
  }

  let pagesFollowed = 0;
  for (const url of urls) {
    try {
      const r = await fetch(url, { headers: { accept: 'application/json', 'user-agent': UA } });
      if (!r.ok) continue;
      const j = await r.json();
      if (!stats) stats = parseReviewStats(j);
      // follow Okendo's own next-page link (the widget's "Load more") a few times, bounded
      if (j.nextUrl && /\/reviews/.test(url) && !/review_media/.test(url) && pagesFollowed < 8 && out.length < PROVIDER_CAP.perProvider) { pagesFollowed++; urls.push(String(j.nextUrl).startsWith('http') ? j.nextUrl : 'https://api.okendo.io/v1' + j.nextUrl); }
      const mediaItems = j.media || j.reviewMedia || j.items || (url.includes('review_media') ? (j.results || j.data || []) : []);
      for (const m of mediaItems) {
        if (!m || typeof m !== 'object') continue;
        const rid = String(m.reviewId || m.review_id || m.reviewID || '');
        const stream = m.streamId || m.stream_id || m.id;
        const src = mediaSrc(m, sid);
        if (!src) continue;
        const alt = m.imageAlt || m.altText || m.alt || m.caption || '';
        const packed = alt ? { src, alt } : src;
        if (rid) mediaByReview.set(rid, packed);
        const nm = (m.reviewerName || m.reviewer?.displayName || m.reviewer?.name || '').trim().toLowerCase();
        if (nm && !mediaByName.has(nm)) mediaByName.set(nm, packed);
      }
      for (const rev of (j.reviews || [])) {
        const quote = String(rev.body || rev.title || '').replace(/\s+/g, ' ').trim();
        const name = rev.reviewer?.displayName || rev.reviewer?.name || rev.reviewerName || '';
        if (quote.length < 24) continue;
        const id = String(rev.id || rev.reviewId || '');
        const product = rev.productName || rev.product?.name || '';
        out.push({
          id,
          quote,
          source: 'okendo',
          name: String(name).trim().slice(0, 80) || 'Verified buyer',
          rating: rev.rating != null ? Number(rev.rating) : null,
          product: (product || urlTitle.get(url)) ? String(product || urlTitle.get(url)).slice(0, 80) : null,
          _media: reviewMediaUrl(rev, sid) || (id && mediaByReview.get(id)) || mediaByName.get(String(name).trim().toLowerCase()) || null,
        });
      }
    } catch (e) { }
  }

  // backfill media collected after a review was first seen
  for (const r of out) {
    if (r._media) continue;
    r._media = (r.id && mediaByReview.get(r.id)) || mediaByName.get(String(r.name || '').trim().toLowerCase()) || null;
  }
  // fetch the reviews behind UGC photos we have not already captured
  const needed = [...mediaByReview.keys()].filter(id => id && !out.some(r => r.id === id)).slice(0, 16);
  for (const id of needed) {
    try {
      const r = await fetch(`https://api.okendo.io/v1/stores/${sid}/reviews/${id}`, { headers: { accept: 'application/json', 'user-agent': UA } });
      if (!r.ok) continue;
      const j = await r.json();
      const rev = j.review || j;
      const quote = String(rev.body || rev.title || '').replace(/\s+/g, ' ').trim();
      const name = rev.reviewer?.displayName || rev.reviewer?.name || rev.reviewerName || '';
      if (quote.length < 24) continue;
      out.push({
        id,
        quote,
        name: String(name).trim().slice(0, 80) || 'Verified buyer',
        rating: rev.rating != null ? Number(rev.rating) : null,
        product: rev.productName || rev.product?.name || null,
        _media: mediaByReview.get(id) || reviewMediaUrl(rev, sid) || null,
      });
    } catch (e) { }
  }
  // attach photos (cap 16 downloads); skip screenshots, tiny thumbs, and off-topic media
  let stored = 0;
  for (const r of out) {
    const { src, alt } = unpackMedia(r._media);
    delete r._media;
    if (!src || stored >= 24) continue;
    try {
      let u = fullResImageUrl(String(src).startsWith('//') ? 'https:' + src : String(src));
      const { buf, ct } = await fetchImage(env, u);
      if (!buf || buf.byteLength < 2000) continue;
      const dim = imageDimensions(buf) || {};
      if (!reviewPhotoAllowed({ w: dim.w, h: dim.h, alt, url: u })) continue;
      const photo = await putImage(env, buf, ct || 'image/jpeg');
      if (!photo) continue;
      r.photo = photo;
      if (dim.w && dim.h) { r.photo_w = dim.w; r.photo_h = dim.h; }
      if (alt) r.photo_alt = String(alt).slice(0, 160);
      stored++;
    } catch (e) { }
  }
  return { reviews: out, stats };
}


function socialsFromHtml(html, base) {
  const socials = {};
  const rules = [
    ['instagram', /instagram\.com\/(?!p\/|reel\/|stories\/)/i],
    ['tiktok', /tiktok\.com\/@/i],
    ['facebook', /(?:facebook|fb)\.com\/(?!sharer|share|dialog)/i],
    ['twitter', /(?:twitter|x)\.com\/(?!intent|share|i\/)/i],
    ['youtube', /(?:youtube\.com\/(?:@|channel\/|c\/)|youtu\.be\/)/i],
    ['pinterest', /pinterest\.com\//i],
  ];
  for (const m of String(html || '').matchAll(/href=["']([^"']+)["']/gi)) {
    const href = m[1].replace(/&amp;/g, '&');
    if (/share|sharer|intent|login/i.test(href)) continue;
    for (const [key, re] of rules) {
      if (socials[key] || !re.test(href)) continue;
      try { socials[key] = new URL(href, base).href; } catch (e) { }
    }
  }
  return socials;
}

function navFromHtml(html, base) {
  const header = (String(html || '').match(/<header[\s\S]{0,40000}<\/header>/i) || String(html || '').match(/<nav[\s\S]{0,20000}<\/nav>/i) || [''])[0];
  const skip = /cart|account|login|sign[- ]?in|search|wishlist|bag|checkout|facebook|instagram|tiktok|twitter|pinterest|youtube|privacy|terms|refund|cookie/i;
  const out = [];
  const seen = new Set();
  for (const m of header.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const label = stripHtml(m[2], 40).replace(/\s+/g, ' ').trim();
    if (!label || label.length > 24 || skip.test(label) || skip.test(m[1]) || /^#|^javascript:/i.test(m[1])) continue;
    let href;
    try { href = new URL(m[1], base).href; } catch (e) { continue; }
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ label, href });
    if (out.length >= 6) break;
  }
  return out;
}

function taglineFrom(html, description, name) {
  const candidates = [];
  for (const re of [
    /class=["'][^"']*tagline[^"']*["'][^>]*>([^<]{8,80})</i,
    /class=["'][^"']*(?:brand-slogan|site-slogan|hero__subheading|hero-sub)[^"']*["'][^>]*>([^<]{8,90})</i,
  ]) {
    const m = String(html || '').match(re);
    if (m) candidates.push(stripHtml(m[1], 80));
  }
  if (description && description.length <= 80) candidates.push(description.trim());
  if (description) {
    const first = description.split(/(?<=[.!?])\s+/)[0];
    if (first && first.length >= 12 && first.length <= 80) candidates.push(first);
  }
  const brand = String(name || '').toLowerCase();
  return candidates.find(s => s && !/cookie|newsletter|subscribe/i.test(s) && (!brand || !s.toLowerCase().startsWith(brand + ' |'))) || null;
}

function altsFromHtml(html, base) {
  const out = {};
  for (const tag of String(html || '').matchAll(/<img[^>]+>/gi)) {
    const alt = (tag[0].match(/\balt=["']([^"']*)/i) || [])[1];
    if (!alt) continue;
    const src = largestImageUrlFromTag(tag[0], base);
    if (src) out[String(src).split('?')[0]] = alt.slice(0, 120);
  }
  return out;
}
function lifestyleFromHtml(html, base) {
  const urls = [];
  const og = ogImage(html, base);
  if (og) urls.push(og);
  for (const tag of String(html || '').matchAll(/<img[^>]+>/gi)) {
    const srcM = tag[0].match(/(?:src|data-src)=["']([^"']+)/i);
    if (!srcM) continue;
    const blob = (tag[0]).toLowerCase();
    if (/logo|icon|sprite|payment|badge|svg|spacer|pixel|favicon|cart|star|flag|arrow/i.test(blob)) continue;
    const src = largestImageUrlFromTag(tag[0], base);
    if (!src || /logo|icon|sprite|payment|badge|svg|spacer|pixel|favicon|cart|star|flag|arrow/i.test(src)) continue;
    if (!urls.includes(src)) urls.push(src);
    if (urls.length >= 16) break;
  }
  return [...new Set(urls)];
}


function reviewsFromApps(html) {
  const out = [];
  const blob = String(html || '');
  // Judge.me, Yotpo, Trustpilot, Stamped, Loox — only quotes already on the page, never invented.
  const blocks = blob.matchAll(/<(?:div|li|article|blockquote)[^>]*(?:jdgm-rev|yotpo-review|trustpilot-widget|stamped-review|loox-review|spr-review)[^>]*>[\s\S]{40,4000}?<\/(?:div|li|article|blockquote)>/gi);
  for (const m of blocks) {
    const chunk = m[0].replace(/<svg[\s\S]*?<\/svg>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const qm = chunk.match(/[“"'](.{30,600})[”"']/ ) || chunk.match(/(.{40,400})/);
    const quote = qm ? String(qm[1] || qm[0]).trim() : '';
    if (quote.length < 30) continue;
    if (/shop now|add to cart|write a review/i.test(quote)) continue;
    const nm = m[0].match(/class=["'][^"']*(?:name|author|reviewer)[^"']*["'][^>]*>\s*([^<]{2,60})/i);
    const name = nm ? nm[1].replace(/^[-–—\s]+/, '').trim() : 'Verified buyer';
    out.push({ quote: quote.slice(0, 600), name: name || 'Verified buyer', rating: /star/i.test(m[0]) ? 5 : null, source: 'widget' });
  }
  return out;
}
function pressQuotesFromHtml(html) {
  const out = [];
  const blob = String(html || '');
  if (!/as[- ]seen|press|featured in|in the (?:times|vogue|forbes|nyt)/i.test(blob)) return out;
  for (const m of blob.matchAll(/<(?:blockquote|q|p)[^>]*>([\s\S]{40,400})<\/\1>/gi)) {
    const quote = stripHtml(m[1], 400).replace(/^[“"']|[”"']$/g, '').trim();
    if (quote.length >= 40 && quote.length <= 400 && !/shop now|cookie|privacy/i.test(quote)) {
      out.push({ quote, name: 'Press', source: 'press' });
    }
  }
  return out.slice(0, 4);
}

function sourceCounts(list) { const o = {}; for (const r of list) { const k = r.source || 'on-page'; o[k] = (o[k] || 0) + 1; } return o; }

// Shipping / returns / FAQ / guarantee pages: the four kinds are fetched side by side (paths inside a kind stay in order,
// first usable page wins), so this costs one round trip instead of up to fifteen in a row.
async function readPolicies(url) {
  const policyMap = {
    shipping: ['/policies/shipping-policy', '/pages/shipping', '/pages/shipping-policy'],
    returns: ['/policies/refund-policy', '/pages/returns', '/pages/refunds', '/pages/return-policy'],
    faq: ['/pages/faq', '/pages/faqs', '/pages/help'],
    guarantee: ['/pages/guarantee', '/pages/our-guarantee', '/pages/warranty'],
  };
  const policies = {}; const faqs = [];
  const found = await Promise.all(Object.entries(policyMap).map(async ([key, paths]) => {
    for (const path of paths) {
      const html = await fetchPage(url, path).catch(() => '');
      if (!html || html.length < 400) continue;
      const main = (html.match(/<main[\s\S]*?<\/main>/i) || [html])[0];
      const text = stripHtml(main, 1800);
      if (text.length < 80) continue;
      return { key, text, html };
    }
    return null;
  }));
  for (const f of found) { if (!f) continue; policies[f.key] = f.text; if (f.key === 'faq') faqs.push(...faqsFromHtml(f.html)); }
  return { policies, faqs };
}

async function enrichBrand(env, url, products, about_text, d, { lean = false, about_html = '' } = {}) {
  let about = about_text || '';
  let aboutHtml = lean ? about_html : '';
  for (const path of (lean && about_html ? [] : ['/pages/about', '/pages/about-us', '/pages/our-story', '/pages/story', '/pages/our-mission', '/pages/who-we-are', '/about', '/about-us'])) {
    aboutHtml = await fetchPage(url, path);
    if (aboutHtml && aboutHtml.length > 800) {
      const main = (aboutHtml.match(/<main[\s\S]*?<\/main>/i) || [aboutHtml])[0];
      const text = stripHtml(main, 5000);
      if (text.length > (about || '').length) about = text;
      if (text.length > 200) break;
    }
  }
  // founder pages and the policy pages do not depend on the reviews: they run beside the review work (t362u)
  const founderP = hydrateFounder(env, url, about, aboutHtml, { lean });
  const policiesP = readPolicies(url);
  const reviews = [];
  let filteredReplies = 0;
  const addReview = (r, source) => {
    if (!r || !r.quote) return;
    // t438u: merchant replies ("Thanks for sharing your feedback") and widget metadata ("Review left on:") are never reviews
    const cq = cleanReviewQuote(r.quote); if (!cq) { filteredReplies++; return; } if (cq !== r.quote) r = { ...r, quote: cq };
    const k = quoteKey(r.quote, 60);
    const have = reviews.find(x => quoteKey(x.quote, 60) === k);
    if (have) {
      for (const f of ['photo', 'photo_w', 'photo_h', 'photo_alt', 'product', 'rating']) if (r[f] && !have[f]) have[f] = r[f];
      return;
    }
    reviews.push({ ...r, quote: normalizeQuote(r.quote), name: cleanReviewerName(String(r.name || '').replace(/^[\s\-–—]+/, '')) || 'Verified buyer', source: r.source || source });
  };
  const pages = [(await fetchPage(url, '/')) || d?._src || ''];
  // product pages for on-page reviews: the top bestsellers (one per category first), fetched in parallel
  const pdps = reviewTargets(products, lean ? 3 : PROVIDER_CAP.products).filter(p => p.url);
  const pdpHtml = await Promise.all(pdps.map(p => fetchPage(p.url, '').catch(() => '')));
  for (const h of pdpHtml) pages.push(h || '');
  for (const html of pages) {
    if (!html) continue;
    for (const r of [...reviewsFromHtml(html), ...reviewsFromCards(html), ...reviewsFromApps(html)]) addReview(r, 'on-page');
  }
  const providerLog = [];
  const providerDeps = { fetchImage, putImage, imageDimensions, reviewPhotoAllowed, fullResImageUrl };
  const runProviders = async (htmls, skip) => {
    try {
      const pr = await collectProviderReviews({ htmls, products, siteUrl: url, skip });
      try { await attachReviewPhotos(env, pr.reviews, 20, providerDeps); } catch (e) { }
      for (const r of pr.reviews) addReview(r, r.source);
      providerLog.push(...pr.log);
      return pr;
    } catch (e) { providerLog.push({ provider: 'providers', found: 0, error: String(e && e.message || e).slice(0, 80) }); return null; }
  };
  // rendered pass (Browser Rendering): click "Load more" on the homepage, a reviews page and the top PDPs, several tabs at once.
  // The review-provider readers run at the same time on the page sources we already have.
  let expandLog = [];
  let renderedHtmls = [];
  let detectedBefore = [];
  const providerP = (async () => { detectedBefore = Object.keys(detectProviders(pages)).filter(k => !k.startsWith('_')); return runProviders(pages, []); })();
  if (d?._page) {
    try {
      const targets = lean
        ? [{ url: null, product: null }, ...pdps.slice(0, LEAN.reviewPdps).map(p => ({ url: p.url, product: p.title }))]
        : [{ url: null, product: null }, ...REVIEW_PATHS.slice(0, 2).map(pth => ({ url: new URL(pth, url).href, product: null })), ...pdps.map(p => ({ url: p.url, product: p.title }))];
      // lean: skip the rendered "Load more" pass when the on-page + provider reviews already give enough variety
      const ex = lean && reviews.length >= LEAN.reviewEnough ? { log: [{ skipped: 'lean: enough reviews already' }], reviews: [], htmls: [] } : await expandReviews(d._page, targets, { origin: url, ...(lean ? { deadlineMs: LEAN.reviewDeadlineMs } : {}) });
      expandLog = ex.log;
      renderedHtmls = ex.htmls || [];
      for (const r of ex.reviews) addReview(r, 'rendered');
    } catch (e) { expandLog = [{ error: String(e && e.message || e).slice(0, 100) }]; }
  }
  await providerP;
  // a widget that only shows up once the page has rendered: read it too
  if (renderedHtmls.length) {
    const later = Object.keys(detectProviders(renderedHtmls)).filter(k => !k.startsWith('_') && !detectedBefore.includes(k));
    if (later.length) await runProviders(renderedHtmls, Object.keys(detectProviders(renderedHtmls)).filter(k => !later.includes(k)));
  }
  const okendo = await reviewsFromOkendo(env, [...pages, ...renderedHtmls], products);
  for (const r of okendo.reviews) addReview(r, 'okendo');
  // customer photos found by the rendered pass are still remote URLs: keep our own copy (same guards as the other readers)
  const remote = reviews.filter(r => /^https?:/i.test(String(r.photo || '')));
  if (remote.length) { for (const r of remote) { r.photo_src = r.photo; delete r.photo; } try { await attachReviewPhotos(env, remote, 12, providerDeps); } catch (e) { } for (const r of remote) delete r.photo_src; }
  if (okendo.reviews.length || /okendo/i.test(pages.join(' ').slice(0, 600000))) providerLog.push({ provider: 'okendo', found: okendo.reviews.length, photos: okendo.reviews.filter(r => r.photo).length });
  let review_stats = okendo.stats;
  if (!review_stats) {
    for (const html of pages) {
      const m = String(html || '').match(/"reviewCount"\s*:\s*(\d{2,})[\s\S]{0,200}"averageRating"\s*:\s*([0-9.]+)/)
        || String(html || '').match(/"averageRating"\s*:\s*([0-9.]+)[\s\S]{0,200}"reviewCount"\s*:\s*(\d{2,})/);
      if (m) {
        const a = Number(m[1]), b = Number(m[2]);
        const count = a >= 10 ? a : b;
        const average = (a > 0 && a <= 5) ? a : b;
        if (Number.isFinite(count) && count >= 10 && Number.isFinite(average) && average > 0 && average <= 5) { review_stats = { count, average: Math.round(average * 100) / 100 }; break; }
      }
    }
  }
  const { policies, faqs } = await policiesP;
  const founder = await founderP;
  const tEnrich = Date.now();
  const homeHtml = pages[0] || '';
  const promo = promoFromHtml(homeHtml) || promoFromHtml(d._src || '');
  const press = pressQuotesFromHtml(homeHtml).concat(pressQuotesFromHtml(aboutHtml || ''));
  const cleaned0 = reviews.filter(r => !r.rating || Number(r.rating) >= 4)
    .sort((a, b) => ((b.photo || b.image) ? 1 : 0) - ((a.photo || a.image) ? 1 : 0) || (Number(b.rating) || 0) - (Number(a.rating) || 0));
  // round-robin across products so the kept reviews cover the range, not just the hero product
  const byProd = new Map(); for (const r of cleaned0) { const k = String(r.product || '').toLowerCase(); if (!byProd.has(k)) byProd.set(k, []); byProd.get(k).push(r); }
  const cleaned = [];
  const KEEP = PROVIDER_CAP.total;
  for (let round = 0; cleaned.length < KEEP && round < KEEP; round++) for (const list of byProd.values()) if (list[round] && cleaned.length < KEEP) cleaned.push(list[round]);
  for (let i = 0; i < cleaned.length; i++) { const { id, ...rest } = cleaned[i]; cleaned[i] = rest; }
  return {
    about_text: about,
    founder,
    reviews: cleaned,
    review_scrape: {
      expand: expandLog,
      total_found: reviews.length,
      kept: cleaned.length,
      providers: providerLog,
      sources: sourceCounts(reviews),
      kept_sources: sourceCounts(cleaned),
      kept_photos: cleaned.filter(r => r.photo).length,
      pdps_opened: pdps.length,
      filtered_replies: filteredReplies,
    },
    review_stats: review_stats || null,
    faqs: faqs.slice(0, 8),
    policies,
    promo,
    press: press.slice(0, 4),
  };
}

export function suggestedDiscount(theme) {
  const aov = Number(theme && theme.aov_estimate);
  if (Number.isFinite(aov) && aov >= 100) return { type: 'dollar', value: 20, source: 'auto' };
  return { type: 'percent', value: 15, source: 'auto' };
}

// runs in the page: crop each image to its non-transparent box; returns a data URL, or null when there's nothing to trim
const TRIM_JS = `async (urls) => Promise.all(urls.map(u => new Promise(res => {
  const i = new Image(); i.crossOrigin = 'anonymous';
  i.onload = () => { try {
    const k = Math.min(1, 900 / Math.max(i.naturalWidth, i.naturalHeight)), w = Math.round(i.naturalWidth * k), h = Math.round(i.naturalHeight * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(i, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data; let t = h, l = w, r = -1, b = -1;
    for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) if (d[(y * w + xx) * 4 + 3] > 14) { if (y < t) t = y; if (y > b) b = y; if (xx < l) l = xx; if (xx > r) r = xx; }
    if (r < 0) return res(null);
    const pad = Math.round(Math.max(r - l, b - t) * 0.02); l = Math.max(0, l - pad); t = Math.max(0, t - pad); r = Math.min(w - 1, r + pad); b = Math.min(h - 1, b + pad);
    const cw = r - l + 1, ch = b - t + 1; if (cw * ch > w * h * 0.9) return res(null);
    const o = document.createElement('canvas'); o.width = cw; o.height = ch; o.getContext('2d').drawImage(c, l, t, cw, ch, 0, 0, cw, ch);
    res(o.toDataURL('image/webp', 0.9));
  } catch (e) { res(null); } };
  i.onerror = () => res(null); i.src = u; setTimeout(() => res(null), 8000);
})))`;

// the store's product catalogue: every page of /products.json (250 a page, lean too): a 60-row first page left most of a portfolio store's owner catalogue unseen
export async function fetchStoreCatalogue(getJson) {
  const catalogue = [];
  for (let pg = 1; pg <= CATALOG.maxPages; pg++) {
    const j = await getJson(`/products.json?limit=250&page=${pg}`);
    const rows = (j && j.products) || [];
    catalogue.push(...rows.map(p => ({ id: p.id, title: p.title, handle: p.handle, product_type: p.product_type, vendor: p.vendor || null, tags: p.tags, body_html: String(p.body_html || '').slice(0, 1200), variants: (p.variants || []).slice(0, 1).map(v => ({ price: v.price })), images: (p.images || []).slice(0, IMAGES_PER_PRODUCT).map(i => ({ src: i.src, alt: i.alt || null, width: i.width || null, height: i.height || null })) })));
    if (rows.length < 250) break;
  }
  return catalogue;
}
// Products kept per brand: the site owner's whole catalogue (up to 120). Labelling cost stays bounded by the ingest image budget
// (assets/ingest.js IMAGE_BUDGET), not by dropping products.
export const PRODUCT_CAP = 120;
// Round-robin across product types so the kept order is not all one category.
// Portfolio stores (taffy.com also sells Licorice.com / Pretzels.com): ONLY the site owner's own products are kept, never sister-brand
// vendors or store-merchandising types (Cross Sell / Cart Upsell), even when the owner has few products (the owner, Dec 16 2026).
export function pickSpread(list, n, { brand = '', site = '' } = {}) {
  const owner = ownerVendorOf(list, { brand, site });
  const own = list.filter((p) => !STORE_TYPE.test(p.product_type || p.type || '') && (!owner || !p.vendor || sameBrandVendor(p.vendor, owner, { brand, site })));
  const groups = new Map();
  for (const p of own) { const k = p.category || p.product_type || 'other'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
  const out = [];
  while (out.length < n && [...groups.values()].some((g) => g.length)) {
    for (const g of groups.values()) { if (g.length && out.length < n) out.push(g.shift()); }
  }
  return out;
}
