// Port of the email-design-skill render.mjs in-page audit (auditInPage), copied function-for-function so the Worker
// runs the same checks as the skill. Runs inside the browser page via page.evaluate. Spec: docs/qa-loop.md section 3.
// Blocking lists must be empty before anything ships; review lists are advisory.
export function auditInPage({ sel, minFont }) {
  const root = document.querySelector(sel) || document.body;
  const R = root.getBoundingClientRect();
  const all = [...root.querySelectorAll('*')];
  const cs = (el) => getComputedStyle(el);
  const name = (el) => el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : '');
  const txt = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
  const hasText = (el) => txt(el).length > 0;
  const uniq = (a, n = 12) => [...new Set(a)].slice(0, n);
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map((s) => parseFloat(s)); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const L = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const cr = (a, b) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

  // blocking
  const overflow = all.filter((el) => el.scrollWidth > el.clientWidth + 1 && cs(el).overflow !== 'visible' && cs(el).overflowX !== 'visible').map(name);
  const offCanvas = all.filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.right > R.right + 1 || r.left < R.left - 1) && cs(el).position !== 'absolute'; }).map(name);
  // text clipped by an ancestor that hides overflow (the "cut-off column" defect)
  const clipped = [];
  for (const el of all) {
    if (!hasText(el)) continue; const r = el.getBoundingClientRect(); if (!r.width) continue;
    for (let a = el.parentElement; a && a !== root.parentElement; a = a.parentElement) {
      const s = cs(a); if (s.overflow === 'visible' && s.overflowX === 'visible' && s.overflowY === 'visible') continue;
      const ar = a.getBoundingClientRect();
      if (r.right > ar.right + 1.5 || r.left < ar.left - 1.5 || r.bottom > ar.bottom + 1.5 || r.top < ar.top - 1.5) { clipped.push(name(el) + ' "' + txt(el).slice(0, 28) + '" clipped by ' + name(a)); break; }
    }
  }
  const brokenImgs = [...root.querySelectorAll('img')].filter((im) => !im.complete || im.naturalWidth === 0).map((im) => im.getAttribute('src'));
  const tinyText = all.filter((el) => hasText(el) && parseFloat(cs(el).fontSize) < minFont).map(name);
  const ellipsis = all.filter((el) => /(\.\.\.|…)\s*$/.test(txt(el))).map(name);
  const clampedText = all.filter((el) => hasText(el) && (cs(el).webkitLineClamp !== 'none' || cs(el).textOverflow === 'ellipsis')).map(name);
  const placeholders = root.innerText.match(/\{\{[A-Z0-9_]+\}\}|lorem ipsum|TODO|XXXX/gi) || [];
  const badLinks = [...root.querySelectorAll('a')].map((a) => a.getAttribute('href') || '').filter((h) => !h || h === '#' || /\{\{|example\.com|REPLACE|your-?(link|url|shop)|^javascript:/i.test(h));
  const noAlt = [...root.querySelectorAll('img')].filter((im) => !im.hasAttribute('alt')).map((im) => (im.getAttribute('src') || '').slice(0, 40));
  const fontsNotLoaded = [...document.fonts].filter((f) => f.status !== 'loaded' && f.status !== 'unloaded').map((f) => f.family + ':' + f.status);
  const widows = [];
  for (const el of all) {
    const t = txt(el); if (t.split(' ').length < 4) continue;
    if (!['H1', 'H2', 'H3', 'P', 'DIV', 'TD', 'SPAN', 'LI'].includes(el.tagName)) continue;
    const kids = [...el.children].filter((c) => !['BR', 'EM', 'STRONG', 'B', 'I', 'SPAN', 'A'].includes(c.tagName)); if (kids.length) continue;
    const range = document.createRange(); const rects = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const re = /\S+/g; let m; while ((m = re.exec(n.textContent))) { range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length); const b = range.getBoundingClientRect(); if (b.width) rects.push({ w: m[0], top: Math.round(b.top) }); }
    }
    if (rects.length < 4) continue;
    const tops = [...new Set(rects.map((r) => r.top))].sort((a, b) => a - b); if (tops.length < 2) continue;
    const last = rects.filter((r) => r.top === tops[tops.length - 1]);
    if (last.length === 1 && last[0].w.length <= 14) widows.push(name(el) + ' → "' + last[0].w + '" alone on last line');
  }
  // buttons: wrapped labels + misaligned neighbours
  const btns = [...root.querySelectorAll('a')].filter((a) => /btn|button/i.test(a.className) || (cs(a).display.includes('inline-block') && cs(a).borderRadius !== '0px' && cs(a).backgroundColor !== 'rgba(0, 0, 0, 0)'));
  const btnWrap = btns.filter((b) => { const s = cs(b); return b.getBoundingClientRect().height > parseFloat(s.fontSize) * 1.6 + parseFloat(s.paddingTop) + parseFloat(s.paddingBottom) + 4; }).map((b) => txt(b) || b.textContent.trim());
  const rects = btns.map((b) => ({ t: b.textContent.trim(), r: b.getBoundingClientRect() }));
  const btnMisaligned = [];
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i].r, b = rects[j].r; const sideBySide = a.right <= b.left + 1 || b.right <= a.left + 1;
    const dy = Math.abs((a.bottom) - (b.bottom));
    if (sideBySide && dy > 2 && Math.abs(a.top - b.top) < 160 && Math.abs(a.top - b.top) < a.height * 6) btnMisaligned.push(`"${rects[i].t}" vs "${rects[j].t}" differ by ${Math.round(dy)}px`);
  }
  const btnStyles = uniq(btns.map((b) => { const s = cs(b); return [s.backgroundColor, s.borderRadius, s.fontFamily.split(',')[0], s.fontSize, s.textTransform].join(' | '); }), 6);
  // images: stretched / soft / tiny rendering
  const stretched = [], soft = [];
  for (const im of root.querySelectorAll('img')) {
    if (!im.naturalWidth) continue; const r = im.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const fit = cs(im).objectFit; const nat = im.naturalWidth / im.naturalHeight, rend = r.width / r.height;
    if ((fit === 'fill' || !fit) && Math.abs(nat - rend) / nat > 0.04) stretched.push((im.getAttribute('src') || '').slice(-40) + ` natural ${nat.toFixed(2)} vs shown ${rend.toFixed(2)}`);
    if (!/^data:image\/svg/.test(im.src) && im.naturalWidth < r.width * 1.6 && r.width > 120) soft.push((im.getAttribute('src') || '').slice(-40) + ` ${im.naturalWidth}px for ${Math.round(r.width)}px slot`);
  }
  // contrast: text vs nearest solid ancestor bg (skips subtrees whose bg is an image)
  const lowContrast = [];
  for (const el of all) {
    if (!hasText(el)) continue; const s = cs(el); const fg = parse(s.color); if (!fg) continue;
    let bg = null, skip = false;
    for (let a = el; a && a !== document.documentElement; a = a.parentElement) {
      const as = cs(a); const c = parse(as.backgroundColor);
      if (c && c.a > 0.9) { bg = c; break; }
      if (as.backgroundImage !== 'none' && !/gradient/.test(as.backgroundImage)) { skip = true; break; }
      if (a.tagName === 'IMG') { skip = true; break; }
    }
    if (skip || !bg) continue;
    const size = parseFloat(s.fontSize), bold = parseInt(s.fontWeight) >= 700; const large = size >= 24 || (size >= 18.66 && bold);
    const eff = { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a) };
    const ratio = cr(eff, bg); if (ratio < (large ? 3 : 4.5)) lowContrast.push(`${name(el)} "${txt(el).slice(0, 24)}" ${ratio.toFixed(1)}:1`);
  }
  const hasCode = /use code|code:/i.test(root.innerText);
  const hasUnsub = /unsubscribe/i.test(root.innerText);
  const socials = ['instagram', 'tiktok', 'pinterest', 'facebook', 'youtube', 'twitter', 'x.com'].filter((n) => [...root.querySelectorAll('a')].some((a) => (a.getAttribute('href') || '').includes(n) || (a.getAttribute('aria-label') || '').toLowerCase().includes(n)));
  const smallOnPhone = uniq(all.filter((el) => hasText(el) && parseFloat(cs(el).fontSize) < 13 && parseFloat(cs(el).fontSize) >= minFont).map(name), 8);
  return {
    blocking: { overflow: uniq(overflow), offCanvas: uniq(offCanvas), clipped: uniq(clipped), brokenImgs: uniq(brokenImgs), tinyText: uniq(tinyText), ellipsis: uniq(ellipsis), clampedText: uniq(clampedText), placeholders: uniq(placeholders), badLinks: uniq(badLinks), fontsNotLoaded: uniq(fontsNotLoaded), btnWrap: uniq(btnWrap) },
    review: { widows: uniq(widows), btnMisaligned: uniq(btnMisaligned), stretched: uniq(stretched), softImages: uniq(soft), lowContrast: uniq(lowContrast, 15), noAlt: uniq(noAlt), smallOnPhone },
    facts: { buttonStyles: btnStyles, buttonCount: btns.length, imageCount: root.querySelectorAll('img').length, hasUnsubscribe: hasUnsub, hasCodeText: hasCode, socialLinksFound: socials, htmlKB: Math.round(document.documentElement.outerHTML.length / 1024) },
  };
}

// Brand checks that are ours, not the skill's: pill CTAs, footer logo at 56px, no href="#" links.
export function brandAuditInPage() {
  const out = [];
  for (const el of document.querySelectorAll('.btn, .cta, a[class*="btn"]')) {
    const r = el.getBoundingClientRect(); const rad = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    if (r.height > 0 && rad < Math.min(r.height / 2, 999) - 1) out.push({ note: 'CTA is not a pill: ' + (el.textContent || '').trim().slice(0, 40), fix: 'button' });
  }
  const logo = document.querySelector('.footer .flogo, .footer .logo');
  if (logo && Math.abs(logo.getBoundingClientRect().height - 56) > 1) out.push({ note: 'footer logo is not 56px', fix: 'footer' });
  if (document.querySelector('a[href="#"]')) out.push({ note: 'link with href="#"', fix: 'footer' });
  return out;
}
