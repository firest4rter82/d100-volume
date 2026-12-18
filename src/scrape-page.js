// Runs inside the headless browser on the brand homepage (verbatim from scripts/brand_scrape.py).
export const PAGE_JS = String.raw`
() => {
  const out = {vars:{}, bgs:[], buttons:[], links:[], meta:{}, fonts:{}, logo:null, icons:[], products:[]};
  // 1. CSS custom properties on :root / body
  for (const el of [document.documentElement, document.body]) {
    const cs = getComputedStyle(el);
    for (let i=0;i<cs.length;i++){const p=cs[i]; if(p.startsWith('--')){const v=cs.getPropertyValue(p).trim(); if(v.length<60) out.vars[p]=v;}}
  }
  // 2. area-weighted backgrounds of visible elements in the first ~3 screens
  const vh = innerHeight*3;
  for (const el of document.querySelectorAll('body, body *')) {
    const r = el.getBoundingClientRect(); if (r.width<30||r.height<20||r.top>vh||r.bottom<0) continue;
    const cs = getComputedStyle(el); if (cs.visibility==='hidden'||cs.opacity==='0') continue;
    const bg = cs.backgroundColor; if (bg && !/rgba\(0, 0, 0, 0\)|transparent/.test(bg)) out.bgs.push([bg, Math.min(r.width,innerWidth)*Math.min(r.height,innerHeight), el.tagName.toLowerCase()+'.'+(el.className&&el.className.baseVal===undefined?String(el.className).slice(0,40):'')]);
  }
  // 3. buttons / CTAs
  for (const el of document.querySelectorAll('button, .button, .btn, a[class*="button" i], a[class*="btn" i], input[type=submit], [class*="cta" i]')) {
    const r = el.getBoundingClientRect(); if (r.width<40||r.height<24) continue;
    const cs = getComputedStyle(el);
    out.buttons.push({bg:cs.backgroundColor, color:cs.color, border:cs.borderTopColor, bw:cs.borderTopWidth, radius:cs.borderTopLeftRadius, font:cs.fontFamily, tt:cs.textTransform, text:(el.innerText||'').trim().slice(0,30), area:r.width*r.height});
  }
  for (const el of [...document.querySelectorAll('main a, a')].slice(0,200)) out.links.push(getComputedStyle(el).color);
  // 4. meta
  const q = s => document.querySelector(s);
  out.meta.themeColor = q('meta[name="theme-color"]')?.content || null;
  out.meta.siteName = q('meta[property="og:site_name"]')?.content || null;
  out.meta.title = document.title;
  out.meta.description = q('meta[name="description"]')?.content || q('meta[property="og:description"]')?.content || null;
  out.meta.ogImage = q('meta[property="og:image"]')?.content || null;
  out.meta.shopify = !!(window.Shopify || document.querySelector('script[src*="cdn.shopify.com"], link[href*="cdn.shopify.com"]'));
  for (const l of document.querySelectorAll('link[rel*="icon" i]')) out.icons.push({href:l.href, sizes:l.sizes?.value||'', rel:l.rel});
  // 5. fonts
  const ff = s => { const el=q(s); return el? getComputedStyle(el).fontFamily : null };
  out.fonts.h1 = ff('h1'); out.fonts.h2 = ff('h2'); out.fonts.body = getComputedStyle(document.body).fontFamily; out.fonts.p = ff('main p') || ff('p');
  out.fonts.btn = out.buttons[0]?.font || null;
  out.fonts.h2Transform = q('h2') ? getComputedStyle(q('h2')).textTransform : null;
  out.fonts.h2Weight = q('h2') ? getComputedStyle(q('h2')).fontWeight : null;
  out.fonts.h2Spacing = q('h2') ? getComputedStyle(q('h2')).letterSpacing : null;
  out.fonts.faces = []; try { document.fonts.forEach(f => out.fonts.faces.push(f.family.replace(/"/g,''))) } catch(e){}
  // 5b. what the real headings and body text are set in (computed), plus every @font-face the page declares
  const vis = el => { const r = el.getBoundingClientRect(), c = getComputedStyle(el); return r.width > 20 && r.height > 10 && c.visibility !== 'hidden' && c.display !== 'none' && c.opacity !== '0'; };
  const ownText = el => { const t = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' ').trim(); return t || (el.children.length === 0 ? (el.textContent || '').trim() : ''); };
  const tally = (els, minPx) => { const m = {}; for (const el of [...els].slice(0, 500)) { const t = ownText(el); if (!t || t.length < 3 || !vis(el)) continue; const cs = getComputedStyle(el), fs = parseFloat(cs.fontSize); if (!(fs >= minPx)) continue; const k = cs.fontFamily; if (!m[k]) m[k] = { stack: k, score: 0, weight: cs.fontWeight, size: fs, style: cs.fontStyle, transform: cs.textTransform, spacing: cs.letterSpacing, sample: t.slice(0, 40) }; m[k].score += fs * Math.min(t.length, 40); } return Object.values(m).sort((a, b) => b.score - a.score); };
  out.fonts.headCands = tally(document.querySelectorAll('h1,h2,h3,[class*="hero" i] *,[class*="banner" i] *,[class*="heading" i],[class*="title" i]'), 26).slice(0, 5);
  out.fonts.bodyCands = tally(document.querySelectorAll('main p, p, li'), 12).slice(0, 3);
  out.sheets = [...document.querySelectorAll('link[rel="stylesheet"]')].map(l => l.href).filter(Boolean).slice(0, 30);
  const rules = []; try { for (const sh of document.styleSheets) { try { for (const r of sh.cssRules) if (r.type === 5 || (r.cssText || '').startsWith('@font-face')) rules.push('/*@base ' + String(sh.href || location.href).replace(/\*/g, '') + '*/' + r.cssText); } catch (e) { } } } catch (e) { }
  out.fontCss = (rules.join('\n') + '\n' + [...document.querySelectorAll('style')].map(x => x.textContent).filter(x => x.includes('@font-face')).join('\n')).slice(0, 400000);
  out.textColor = getComputedStyle(document.body).color;
  out.h2Color = q('h2') ? getComputedStyle(q('h2')).color : null;
  // 6. logo candidate
  // t438u: merchandising images (Shopify /products/ media, mega-menu "tout" photos, "Shop deodorant" alts) are never the logo.
  // Bite's real mark is a CSS sprite on <i class="icon--bite-logo-black">::before, so the old picker took the nav tout photo.
  const MERCH = /\/products?\/|nav-?tout|[-_]tout[-_.]|\/collections?\/|[-_\/](banner|hero|slide|slideshow|lifestyle|promo|campaign|bundle)[-_.]/i;
  const SHOPALT = /^\s*(shop|buy|discover|explore|new|best ?sellers?)\b/i;
  const merchy = (e) => { const s = String(e.currentSrc || e.src || (e.getAttribute && e.getAttribute('href')) || ''); let dec = s; try { dec = decodeURIComponent(s); } catch (x) { } return MERCH.test(dec) || SHOPALT.test(String(e.getAttribute && (e.getAttribute('alt') || '') || '')) || !!(e.closest && e.closest('[class*="tout" i], [class*="mega" i] [class*="promo" i], [class*="product-card" i], [class*="product-item" i]')); };
  const svgOk = (e) => { if (e.tagName.toLowerCase() !== 'svg') return true; const ps = [...e.querySelectorAll('path')].map(x => (x.getAttribute('d') || '').length); const len = ps.reduce((a2, b2) => a2 + b2, 0); const shapes = e.querySelectorAll('polygon, polyline, circle, ellipse, text, use').length; return len >= 40 || (ps.length >= 2 && len >= 24) || shapes >= 1; };
  const cands = [...document.querySelectorAll('header a[href="/"] img, header a[href="/"] svg, a[class*="logo" i] img, a[class*="logo" i] svg, [class*="logo" i] img, [class*="logo" i] svg, header h1 img, header svg, header img, a[href="/"] svg, a[href="/"] img')]
     .filter(e => {const r=e.getBoundingClientRect(); return r.width>30 && r.height>8 && r.top<220 && r.width<600})
     .filter(e => !merchy(e) && svgOk(e));
  // CSS-drawn logos: an element named *logo* with no img/svg inside whose ::before / ::after paints a background or mask image
  const pseudoOf = (e) => { for (const pe of ['::before', '::after']) { const cs = getComputedStyle(e, pe); if (!cs || cs.content === 'none' || cs.content === 'normal') continue; const bi = cs.backgroundImage, mi = cs.maskImage || cs.webkitMaskImage; if ((bi && bi !== 'none' && /url\(/.test(bi)) || (mi && mi !== 'none' && /url\(/.test(mi))) return pe; } const own = getComputedStyle(e); if (own.backgroundImage && /url\(/.test(own.backgroundImage) && /logo/i.test(String(e.className || ''))) return 'self'; return ''; };
  const pseudoCands = [...document.querySelectorAll('header [class*="logo" i], [role="banner"] [class*="logo" i], a[href="/"] [class*="logo" i], [class*="header" i] [class*="logo" i], header a[href="/"] i, header a[href="/"] span')]
     .filter(e => !e.querySelector('img, svg') && !['IMG', 'SVG'].includes(e.tagName.toUpperCase()))
     .filter(e => { const r = e.getBoundingClientRect(); return r.width > 24 && r.height > 8 && r.top < 220 && r.width < 600 && pseudoOf(e); });
  // t401u: score the candidates instead of taking the first match. Dermalogica's first "[class*=logo] svg" was the "clear start"
  // sub-brand mark, while the real logo sits in the header link to the homepage (absolute href, so header a[href="/"] missed it).
  const homeLink = (e) => { const a = e.closest('a[href]'); if (!a) return false; try { const u = new URL(a.getAttribute('href'), location.href); return u.host.replace(/^www\./, '') === location.host.replace(/^www\./, '') && /^\/([a-z]{2}([-_][a-z]{2})?\/?)?$/i.test(u.pathname) && !u.search; } catch (x) { return false; } };
  const hostWord = location.host.replace(/^www\./, '').split('.')[0].toLowerCase();
  const siteName = ((document.querySelector('meta[property="og:site_name"]') || {}).content || '').toLowerCase();
  const siteWord = (siteName.replace(/[^a-z0-9 ]+/g, ' ').trim().split(/\s+/)[0] || '');
  const labelOf = (e) => { const a = e.closest('a[href]'); const t = e.querySelector ? e.querySelector('title') : null; const sr = e.querySelector ? e.querySelector('.screenreader, .sr-only, .visually-hidden, [class*="screen-reader" i]') : null; return [e.getAttribute('alt'), e.getAttribute('aria-label'), a ? a.getAttribute('aria-label') : '', t ? t.textContent : '', sr ? sr.textContent : '', e.tagName.toLowerCase() === 'i' || e.tagName.toLowerCase() === 'span' || e.tagName.toLowerCase() === 'div' ? String(e.className || '').replace(/[-_]+/g, ' ') : '', e.currentSrc || e.src || ''].filter((x) => typeof x === 'string' && x).join(' ').toLowerCase(); };
  const uniq = [...new Set([...cands, ...pseudoCands])];
  const scored = uniq.map((e, i) => {
    const r = e.getBoundingClientRect(); const lab = labelOf(e); let sc = 0;
    if (homeLink(e)) sc += 6;
    if (e.closest('header, [role="banner"], #header, .header, [class*="header" i]')) sc += 3;
    if (e.closest('nav, [class*="menu" i], [class*="drawer" i], [class*="mega" i], footer')) sc -= 4;
    if (/logo/.test(lab) || e.closest('[class*="logo" i]')) sc += 1;
    if ((hostWord && lab.includes(hostWord)) || (siteWord.length >= 3 && lab.includes(siteWord))) sc += 2;
    if (r.top < 140) sc += 1;
    // a label that names the brand plus extra words ("dermalogica clear start", "because its the earth logo") reads as a sub-brand / tagline lockup
    const extra = lab.replace(/https?:\/\/\S+|[^a-z ]+/g, ' ').split(/\s+/).filter((w) => w.length > 2 && ![hostWord, siteWord, 'logo', 'home', 'homepage', 'link', 'the', 'and', 'img', 'svg', 'png', 'jpg', 'webp', 'cdn', 'files', 'shop', 'store', 'official', 'site', 'brand', 'go', 'to', 'main', 'icon', 'black', 'white', 'dark', 'light', 'short', 'full', 'item', 'header', 'wrapper', 'mark', ...siteName.split(/\s+/)].includes(w));
    if (((hostWord && lab.includes(hostWord)) || (siteWord.length >= 3 && lab.includes(siteWord))) && extra.length >= 2) sc -= 3;
    const kind = pseudoCands.includes(e) && !cands.includes(e) ? 'pseudo' : e.tagName.toLowerCase();
    return { e, sc: sc - i * 0.01, home: homeLink(e), label: lab.slice(0, 120), kind };
  }).sort((a, b) => b.sc - a.sc);
  const descr = (x, extraFields) => { const e = x.e; const r = e.getBoundingClientRect(); return Object.assign({ tag: x.kind === 'pseudo' ? 'pseudo' : e.tagName.toLowerCase(), src: e.currentSrc || e.src || null, w: r.width, h: r.height, alt: e.alt || e.getAttribute('aria-label') || '', home_link: x.home, score: +x.sc.toFixed(2), label: x.label, pseudo: x.kind === 'pseudo' ? pseudoOf(e) : '' }, extraFields || {}); };
  if (cands.length) { const o = cands[0]; o.setAttribute('data-bs-logo-old','1'); const r0 = o.getBoundingClientRect(); out.logo_old = {tag:o.tagName.toLowerCase(), src:o.currentSrc||o.src||null, w:r0.width, h:r0.height, alt:o.alt||o.getAttribute('aria-label')||''}; }
  if (scored.length) { scored[0].e.setAttribute('data-bs-logo','1'); out.logo = descr(scored[0], { candidates: scored.length }); }
  // alternates, tried in order when the pick fails validation: the next scored header marks, footer logo img/svg, JSON-LD
  // Organization.logo, then og:logo / og:image (only when it is neither a product photo nor solid; checked in the Worker)
  out.logo_alts = [];
  scored.slice(1, 4).forEach((x, k) => { x.e.setAttribute('data-bs-logo-alt', 'h' + k); out.logo_alts.push(descr(x, { k: 'h' + k, from: 'header' })); });
  [...document.querySelectorAll('footer img, footer svg')].filter(e => { const l = labelOf(e) + ' ' + String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className || '') + ' ' + String((e.closest('[class*="logo" i]') || {}).className || ''); return /logo/i.test(l) && !merchy(e) && svgOk(e); }).slice(0, 2)
    .forEach((e, k) => { e.setAttribute('data-bs-logo-alt', 'f' + k); const r = e.getBoundingClientRect(); out.logo_alts.push({ k: 'f' + k, from: 'footer', tag: e.tagName.toLowerCase(), src: e.currentSrc || e.src || null, w: r.width, h: r.height, alt: e.getAttribute('alt') || '', label: labelOf(e).slice(0, 120) }); });
  try {
    for (const sc of document.querySelectorAll('script[type="application/ld+json"]')) {
      let j; try { j = JSON.parse(sc.textContent || ''); } catch (x) { continue; }
      const stack = [j];
      while (stack.length) { const n = stack.pop(); if (!n || typeof n !== 'object') continue; if (Array.isArray(n)) { stack.push(...n); continue; } if (n['@graph']) stack.push(n['@graph']); const typ = String(n['@type'] || ''); if (/Organization|Brand|Store|Corporation/i.test(typ) && n.logo) { const u = typeof n.logo === 'string' ? n.logo : (n.logo.url || n.logo.contentUrl || ''); if (u && !out.logo_alts.some(a => a.src === u)) out.logo_alts.push({ k: 'j', from: 'jsonld', tag: 'url', src: new URL(u, location.href).href, alt: '', label: 'jsonld organization logo' }); } }
    }
  } catch (x) { }
  const ogLogo = (document.querySelector('meta[property="og:logo"], meta[itemprop="logo"]') || {}).content;
  if (ogLogo) out.logo_alts.push({ k: 'm', from: 'og:logo', tag: 'url', src: new URL(ogLogo, location.href).href, alt: '', label: 'og logo' });
  if (out.meta.ogImage && !MERCH.test(out.meta.ogImage)) out.logo_alts.push({ k: 'o', from: 'og:image', tag: 'url', src: out.meta.ogImage, alt: '', label: 'og image' });
  out.logo_rejected_merch = [...document.querySelectorAll('header img, [class*="logo" i] img')].filter(merchy).slice(0, 4).map(e => (e.currentSrc || e.src || '').split('?')[0].slice(-80));
  // t439u: footer links (informational pages: ingredients, about, sustainability, learn, faq, how-to-use)
  out.footer_links = [];
  for (const a of document.querySelectorAll('footer a[href]')) {
    const label = (a.innerText || a.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim(); const href = a.href || '';
    if (!label || label.length > 40 || !/^https?:/.test(href)) continue;
    if (out.footer_links.some(x => x.href === href)) continue;
    out.footer_links.push({ label, href }); if (out.footer_links.length >= 60) break;
  }
  // 7. product links in DOM order (homepage best-sellers usually first)
  const seen = new Set();
  for (const a of document.querySelectorAll('a[href*="/products/"]')) {
    const m = a.href.match(/\/products\/([^/?#]+)/); if (!m || seen.has(m[1])) continue; seen.add(m[1]); out.products.push(m[1]);
  }
  // 8. socials, header nav, and large lifestyle photos so every brand gets a real footer and real heroes
  out.socials = {};
  out.nav = [];
  out.lifestyle = [];
  out.tagline = null;
  const socialMap = [['instagram','instagram.com'],['tiktok','tiktok.com'],['facebook','facebook.com'],['twitter','twitter.com'],['twitter','x.com'],['youtube','youtube.com'],['pinterest','pinterest.com']];
  for (const a of document.querySelectorAll('a[href]')) {
    const href = a.href || '';
    for (const [k, host] of socialMap) {
      if (!out.socials[k] && href.includes(host) && !/sharer|intent|share|login/i.test(href)) out.socials[k] = href;
    }
  }
  const skipNav = /cart|account|login|sign in|search|wishlist|bag|instagram|tiktok|facebook|privacy|terms|cookie/i;
  for (const a of document.querySelectorAll('header a[href], nav a[href]')) {
    const label = (a.innerText || '').replace(/\s+/g, ' ').trim();
    const href = a.href || '';
    if (!label || label.length > 24 || skipNav.test(label) || skipNav.test(href) || /#|javascript:/i.test(href)) continue;
    if (out.nav.some(x => x.label === label)) continue;
    out.nav.push({ label, href });
    if (out.nav.length >= 6) break;
  }
  const tagEl = document.querySelector('[class*="tagline" i], [class*="slogan" i], .hero p, .hero__subheading, [class*="hero"] p');
  if (tagEl) {
    const tt = (tagEl.innerText || '').replace(/\s+/g, ' ').trim();
    if (tt.length >= 8 && tt.length <= 90) out.tagline = tt;
  }
  if (out.meta.ogImage) out.lifestyle.push(out.meta.ogImage);
  for (const img of document.querySelectorAll('main img, [class*="hero" i] img, [class*="slideshow" i] img, [class*="banner" i] img')) {
    const src = img.currentSrc || img.src;
    const alt = ((img.alt || '') + ' ' + (img.className || '') + ' ' + src).toLowerCase();
    if (!src || /logo|icon|sprite|payment|badge|pixel|favicon|svg|spacer|cart|star/i.test(alt)) continue;
    if (Math.max(img.naturalWidth || 0, img.width || 0, img.getBoundingClientRect().width || 0) < 320) continue;
    if (!out.lifestyle.includes(src)) out.lifestyle.push(src);
    if (out.lifestyle.length >= 8) break;
  }
  return out;
}
`;
