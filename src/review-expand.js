import { normalizeQuote, quoteKey } from './util.js';
// Review expansion (Browser Rendering): open the pages where reviews live, click "Load more / Show more reviews /
// next page" (bounded), read every rendered review (including shadow-DOM widgets), dedupe. Real quotes only.
export const EXPAND = { maxClicks: 8, maxPages: 11, deadlineMs: 50000, settleMs: 1100, concurrency: 3, htmlKeep: 6 };
export const MORE_RE = /^(?:load|show|see|view|read)\s+(?:more|all)(?:\s+(?:reviews?|testimonials?|stories|comments))?\s*(?:\(\d+\))?$|^more\s+reviews?$|^next(?:\s+page)?\s*[›»>→]?$|^[›»>→]$|^load more reviews$/i;
export const REVIEW_PATHS = ['/pages/reviews', '/pages/customer-reviews', '/pages/testimonials', '/pages/reviews-1'];

// runs in the page: every review-like block, shadow roots included
export const READ_JS = `(() => {
  const all = []; const walk = (root) => { for (const el of root.querySelectorAll('*')) { all.push(el); if (el.shadowRoot) walk(el.shadowRoot); } }; walk(document);
  const cls = (e) => String((e.getAttribute && e.getAttribute('class')) || '') + ' ' + String((e.getAttribute && e.getAttribute('itemprop')) || '');
  const REV = /review|testimonial|jdgm|junip|loox|yotpo|okendo|stamped|oke-/i;
  const BAD = /write (a )?review|add to cart|shop now|sort by|most recent|helpful\\?|verified buyer$|^(was this|report|share)|this review was (written|posted|submitted|left|published) (on|in|at)|^(written|posted|submitted|reviewed) on /i;
  const hasRev = (e) => { for (let n = e, i = 0; n && i < 8; n = n.parentElement || (n.getRootNode && n.getRootNode().host), i++) if (REV.test(cls(n))) return n; return null; };
  const out = []; const seen = new Set();
  for (const el of all) {
    if (['SCRIPT','STYLE','NOSCRIPT','BUTTON','A','SVG','FORM','INPUT','TEXTAREA','SELECT','LABEL','H1','H2','H3'].includes(el.tagName)) continue;
    const own = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').replace(/\\s+/g, ' ').trim();
    const full = (el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim();
    const text = own.length >= 40 ? own : (el.children.length === 0 || (el.children.length <= 3 && full.length === own.length + 0) ? full : own);
    if (text.length < 40 || text.length > 700 || BAD.test(text)) continue;
    if ([...el.children].some(c => (c.innerText || c.textContent || '').replace(/\\s+/g, ' ').trim().length >= 40 && (c.innerText || '').trim().length >= text.length * 0.9)) continue;
    const card = hasRev(el); if (!card) continue;
    const key = text.replace(/[\u201C\u201D\u201E\u201F\u00AB\u00BB]/g,'').replace(/^[\s"']+/,'').slice(0,80).toLowerCase(); if (seen.has(key)) continue;
    let box = el; for (let i = 0; i < 6 && box.parentElement; i++) { const p = box.parentElement; if ((p.innerText || '').length > 1400) break; box = p; }
    const q = (sel) => { try { const x = box.querySelector(sel); return x ? (x.innerText || x.textContent || '').replace(/\\s+/g, ' ').trim() : ''; } catch (e) { return ''; } };
    let name = q('[class*="author" i],[class*="reviewer" i],[class*="customer" i],[class*="name" i],[itemprop="author"]');
    if (!name || name.length > 40 || name === text) name = '';
    const aria = (box.querySelector('[aria-label*="star" i],[aria-label*="rating" i],[title*="star" i]') || {}).getAttribute;
    let rating = null; const lab = box.querySelector('[aria-label*="star" i],[aria-label*="rating" i]'); if (lab) { const m = String(lab.getAttribute('aria-label')).match(/([0-9.]+)\\s*(?:out of|\\/|star)/i); if (m) rating = Math.min(5, Number(m[1])); }
    if (!rating) { const filled = box.querySelectorAll('[class*="star" i][class*="full" i],[class*="star" i][class*="filled" i],[class*="star" i][class*="on" i]').length; if (filled >= 3 && filled <= 5) rating = filled; }
    // a real customer photo only: big enough, not an avatar/icon/star/logo, not a collage or banner shape
    let photo = null, photoW = 0;
    for (const im of box.querySelectorAll('img')) {
      const src = String(im.currentSrc || im.src || im.getAttribute('data-src') || ''); if (!/^https?:/.test(src)) continue;
      if (/avatar|gravatar|icon|star|logo|sprite|placeholder|badge|\\.svg|emoji|flag|seal|award|cert|emblem|echoing|b-?corp|percent|planet|press|as-seen|trust|medal|sticker|stamp/i.test(src) || /avatar|icon|star|logo|badge|seal|award|cert|emblem|press|trust|product|thumb/i.test(cls(im) + ' ' + (im.alt || ''))) continue;
      // t64r4 (the owner t431u): the reviewed-product thumbnail inside a review card is not a customer photo
      if (im.closest && im.closest('[class*="product" i],[class*="item-image" i],[class*="reviewed" i]') && !im.closest('[class*="media" i],[class*="picture" i],[class*="photo" i],[class*="ugc" i]')) continue;
      const w = im.naturalWidth || im.width || 0, h = im.naturalHeight || im.height || 0; if (w < 200 || h < 200 || w / h > 2 || h / w > 2) continue;
      photo = src.replace(/^http:/, 'https:'); photoW = w; break;
    }
    seen.add(key); out.push({ quote: text, name, rating, photo, photo_w: photoW || null });
  }
  return out.slice(0, 120);
})()`;

// click the first visible "load more" style control (shadow roots included); true when something was clicked
export const CLICK_JS = `(() => {
  const MORE = ${MORE_RE.toString()};
  const all = []; const walk = (root) => { for (const el of root.querySelectorAll('button,a,[role="button"],span,div')) { all.push(el); if (el.shadowRoot) walk(el.shadowRoot); } for (const el of root.querySelectorAll('*')) if (el.shadowRoot && !all.includes(el)) walk(el.shadowRoot); }; walk(document);
  for (const el of all) {
    const t = (el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim();
    if (!t || t.length > 40 || !MORE.test(t)) continue;
    if (el.children.length > 2) continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || el.disabled || el.getAttribute('aria-disabled') === 'true') continue;
    // never leave the site: skip real links to other pages
    if (el.tagName === 'A') { const h = el.getAttribute('href') || ''; if (h && !h.startsWith('#') && !/javascript:|[?&]page=/.test(h) && !/review/i.test(h)) continue; }
    try { el.scrollIntoView({ block: 'center' }); el.click(); return t; } catch (e) { }
  }
  return null;
})()`;

// paginated widgets: click the review widget's own "next page" arrow (aria-label next, .pagination next, chevron buttons). Only controls that sit
// inside a review widget are clicked (product carousels have arrows too); never a link that leaves the page.
export const NEXT_LABEL_RE = /^(?:next(?:\s+(?:page|reviews?))?|go to next page|forward|right|chevron[- ]right|arrow[- ]right|›|»|>|→)$/i;
export const NEXT_JS = `(() => {
  const NEXT = ${NEXT_LABEL_RE.toString()};
  const REV = /review|testimonial|jdgm|junip|loox|yotpo|okendo|stamped|oke-|spr-/i;
  const cls = (e) => String((e.getAttribute && e.getAttribute('class')) || '');
  const inWidget = (e) => { for (let n = e, i = 0; n && i < 10; n = n.parentElement || (n.getRootNode && n.getRootNode().host), i++) if (REV.test(cls(n)) || REV.test(String(n.id || ''))) return true; return false; };
  const all = []; const walk = (root) => { for (const el of root.querySelectorAll('button,a,[role="button"],li,span')) all.push(el); for (const el of root.querySelectorAll('*')) if (el.shadowRoot) walk(el.shadowRoot); }; walk(document);
  for (const el of all) {
    const lab = String(el.getAttribute('aria-label') || el.getAttribute('title') || '').trim();
    const t = (el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim();
    const c = cls(el);
    const isNext = NEXT.test(lab) || (t.length <= 12 && NEXT.test(t)) || /(?:pagination|paginate|pager)[\\w-]*\\s.*\\bnext|\\bnext[-_]?page|paginate__next|pager-next|icon-right-arrow|chevron-right|arrow-right/i.test(c) || (/(^|\\s)next(\\s|$)/i.test(c) && /pagina|pager/i.test(cls(el.parentElement || el)));
    if (!isNext || !inWidget(el)) continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || el.disabled || el.getAttribute('aria-disabled') === 'true' || /disabled|is-disabled/.test(c)) continue;
    if (el.tagName === 'A') { const h = el.getAttribute('href') || ''; if (h && !h.startsWith('#') && !/javascript:/.test(h) && !/[?&]page=|review/i.test(h)) continue; }
    try { el.scrollIntoView({ block: 'center' }); el.click(); return lab || t || 'next page'; } catch (e) { }
  }
  return null;
})()`;
const revKey = (r) => String(r.quote || '').replace(/[\u201C\u201D\u201E\u201F\u00AB\u00BB]/g, '').replace(/^[\s"']+/, '').slice(0, 80).toLowerCase();

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function settle(page, ms) { await sleep(ms); }
async function scrollThrough(page) { try { await page.evaluate(`(async()=>{for(let y=0;y<document.body.scrollHeight&&y<9000;y+=700){window.scrollTo(0,y);await new Promise(r=>setTimeout(r,120))}window.scrollTo(0,0)})()`); } catch (e) { } }

// clicks "Load more" (appending widgets) or the widget's "next page" arrow (paginated widgets: every page is kept) until no new reviews
// appear or the bound; returns { reviews, clicks, labels, pages }
export async function expandPage(page, { maxClicks = EXPAND.maxClicks, deadline = Date.now() + EXPAND.deadlineMs } = {}) {
  await scrollThrough(page); await settle(page, EXPAND.settleMs);
  const acc = new Map(); const merge = (list) => { let added = 0; for (const r of list || []) { const k = revKey(r); if (!k || acc.has(k)) continue; acc.set(k, r); added++; } return added; };
  merge(await page.evaluate(READ_JS).catch(() => []));
  let clicks = 0, pages = 0; const labels = []; let stale = 0;
  while (clicks < maxClicks && Date.now() < deadline) {
    let label = await page.evaluate(CLICK_JS).catch(() => null);
    if (!label) { label = await page.evaluate(NEXT_JS).catch(() => null); if (label) pages++; }
    if (!label) break;
    clicks++; labels.push(label);
    await settle(page, EXPAND.settleMs);
    const added = merge(await page.evaluate(READ_JS).catch(() => []));
    if (!added) { stale++; if (stale >= 2) break; } else stale = 0;
  }
  return { reviews: [...acc.values()].slice(0, 200), clicks, labels, pages };
}

// pages: [{ url, product? }] (the first, with url null, is the page already open: read in place, no navigation). Pages are read in parallel
// (the open tab plus up to concurrency-1 extra tabs of the same browser) inside one time budget. Returns the reviews, a per-page log, and
// the page sources (for review-provider detection).
export async function expandReviews(page, pages, { origin, deadlineMs = EXPAND.deadlineMs, concurrency = EXPAND.concurrency } = {}) {
  const deadline = Date.now() + deadlineMs;
  const out = []; const log = []; const seen = new Set(); const htmls = [];
  const add = (list, product) => { for (const r of list) { const k = quoteKey(r.quote, 60); if (seen.has(k)) continue; seen.add(k); out.push({ quote: normalizeQuote(r.quote), name: String(r.name || '').replace(/^[\s\-–—]+/, '') || 'Verified buyer', rating: r.rating || null, product: product || null, source: 'rendered', ...(r.photo ? { photo: r.photo, photo_w: r.photo_w || null } : {}) }); } };
  const queue = pages.slice(0, EXPAND.maxPages).map((pg, idx) => ({ pg, idx }));
  const tabs = [page]; const extra = [];
  const browser = typeof page.browser === 'function' ? page.browser() : null;
  if (browser) for (let i = 1; i < Math.min(concurrency, queue.length); i++) { try { const t = await browser.newPage(); await t.setViewport({ width: 1280, height: 900 }).catch(() => { }); tabs.push(t); extra.push(t); } catch (e) { break; } }
  const results = [];
  const work = async (tab) => {
    while (queue.length) {
      const { pg, idx } = queue.shift();
      if (Date.now() > deadline) { results[idx] = { skipped: true, url: pg.url }; continue; }
      const rel = (pg.url || 'current').replace(origin || '', '');
      try {
        if (pg.url) { const resp = await tab.goto(pg.url, { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => null); if (!resp || resp.status() >= 400) { results[idx] = { log: { url: rel, error: resp ? 'http ' + resp.status() : 'navigation failed' }, reviews: [], product: pg.product }; continue; } try { await tab.waitForNetworkIdle({ idleTime: 600, timeout: 5000 }); } catch (e) { } }
        const r = await expandPage(tab, { deadline });
        if (htmls.length < EXPAND.htmlKeep) { try { htmls.push(String(await tab.content()).slice(0, 400000)); } catch (e) { } }
        results[idx] = { log: { url: rel, found: r.reviews.length, clicks: r.clicks, next_pages: r.pages || 0, labels: [...new Set(r.labels)].slice(0, 3) }, reviews: r.reviews, product: pg.product };
      } catch (e) { results[idx] = { log: { url: rel, error: String(e && e.message || e).slice(0, 80) }, reviews: [], product: pg.product }; }
    }
  };
  try { await Promise.all(tabs.map(work)); } finally { for (const t of extra) { try { await t.close(); } catch (e) { } } }
  // merge in page order so the result does not depend on which tab finished first
  for (const r of results) { if (!r || r.skipped) { if (r && r.skipped) log.push({ url: (r.url || '').replace(origin || '', ''), error: 'time budget used' }); continue; } add(r.reviews, r.product); log.push(r.log); }
  return { reviews: out, log, htmls };
}
