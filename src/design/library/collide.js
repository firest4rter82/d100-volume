// t373u: shared in-page audits (String.raw: no backticks or dollar-brace inside).
//   window.__collide(opts)  text collision + container overflow audit, with an in-page fix. Used by the email runtime (page.js)
//                           and the pop-up QA (popup.js, opts.textOnly).
//   window.__cards(opts)    equal-size / aligned card groups (steps, callout points): one title size fitted to the longest title,
//                           reserved title height, equal card width and height.
export const COLLIDE_SRC = String.raw`
window.__collide = function (opts) {
  opts = opts || {};
  var cz = { narrow: false, checked: 0, found: [], fixed: [], remaining: [], passes: 0 };
  var emEl = document.querySelector('.email') || document.querySelector('.frame');
  cz.narrow = (emEl ? emEl.getBoundingClientRect().width : document.documentElement.clientWidth) < 480;
  var blockOf = function (el) { var e = el; while (e && e.parentElement && !(e.classList && e.classList.contains('btn')) && /^inline/.test(getComputedStyle(e).display)) e = e.parentElement; return e; };
  var clip = function (s) { return String(s || '').replace(/\s+/g, ' ').trim().slice(0, 36); };
  var secOf = function (el) { var s = el.closest('[data-sec]'); return s ? (s.getAttribute('data-sec') || '') : ''; };
  var gather = function () {
    var out = [], tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), nd, rg = document.createRange();
    while ((nd = tw.nextNode())) {
      if (!/\S/.test(nd.nodeValue)) continue;
      var pe = nd.parentElement; if (!pe || pe.closest('script,style,noscript,svg,title,head,[aria-hidden="true"]')) continue;
      var cs0 = getComputedStyle(pe); if (cs0.display === 'none' || cs0.visibility === 'hidden') continue;
      rg.selectNodeContents(nd);
      var rs = rg.getClientRects(), fs = parseFloat(cs0.fontSize) || 14, blk = blockOf(pe);
      for (var ri = 0; ri < rs.length; ri++) {
        var r = rs[ri]; if (r.width < 3 || r.height < 3) continue;
        var mid = (r.top + r.bottom) / 2, ih = fs * 0.7;
        out.push({ l: r.left, r: r.right, t: r.top, b: r.bottom, it: mid - ih / 2, ib: mid + ih / 2, fs: fs, el: pe, blk: blk, text: clip(nd.nodeValue), sec: secOf(pe) });
      }
    }
    return out;
  };
  var imgBoxes = function () {
    var out = [];
    Array.prototype.forEach.call(document.querySelectorAll('img, .tile'), function (im) {
      if (im.classList && im.classList.contains('logo')) return;
      if (im.closest('[data-sec="hero"]')) return;
      if (im.closest('[data-overlap-ok]')) return; // t57 v225: R-POST card set over its photo on purpose
      var r = im.getBoundingClientRect(); if (r.width < 60 || r.height < 60) return;
      out.push({ el: im, l: r.left, r: r.right, t: r.top, b: r.bottom });
    });
    return out;
  };
  var isCard = function (td) { var cs = getComputedStyle(td); return !!(td.getAttribute('data-part') || td.classList.contains('step-card') || (parseFloat(cs.borderTopLeftRadius) > 4 && cs.backgroundColor !== 'rgba(0, 0, 0, 0)')); };
  // t57 v230 (the owner t461u, HexClad "Flawless Rice / Crispy-Bottom Rice / Beyond Rice" pills stacked on each other and over the product):
  // the text audit only compared text line boxes, and the pills' TEXT never touched (they were staggered sideways) while their BOXES
  // (border + fill) overlapped each other and a background-image product box that imgBoxes() never saw. Pills / chips / tags are now
  // checked as boxes against each other and against every visual (img, .tile, background-image boxes); the fix un-stacks them into a
  // clean centred row (no negative margins, no offsets) and anything still overlapping stays in "remaining" (rejected by QA).
  var chipSel = '.z-pill, .z-cat-pill, [data-pill], .pill, .chip, .tag';
  var chips = function () {
    var out = [];
    Array.prototype.forEach.call(document.querySelectorAll('body *'), function (e) {
      if (e.closest('[data-overlap-ok]') || e.closest('script,style,svg')) return;
      if (e.matches('.z-badge, .z-sticker') || e.closest('.z-badge, .z-sticker')) return; // round badges / stickers sit on photos by design
      var cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return;
      var r = e.getBoundingClientRect(); if (r.width < 24 || r.height < 14 || r.height > 90) return;
      var tag = e.matches(chipSel);
      if (!tag) {
        if (!/inline-block|inline-flex/.test(cs.display) || e.matches('a.btn, .btn, [data-cta]')) return;
        if (cs.position === 'absolute') return;
        var rad = parseFloat(cs.borderTopLeftRadius) || 0, edged = (parseFloat(cs.borderTopWidth) || 0) > 0 || cs.backgroundColor !== 'rgba(0, 0, 0, 0)';
        if (!(edged && rad >= r.height / 2 - 1)) return;
        var t = (e.textContent || '').trim(); if (!t || t.length > 40) return;
      }
      if (out.some(function (o) { return o.el.contains(e); })) return;
      out.push({ el: e, l: r.left, r: r.right, t: r.top, b: r.bottom, text: clip(e.textContent), sec: secOf(e) });
    });
    return out;
  };
  var visuals = function () {
    var out = [];
    Array.prototype.forEach.call(document.querySelectorAll('img, .tile, [style*="background-image"], [style*="background:url"], [style*="background: url"]'), function (im) {
      if (im.classList && im.classList.contains('logo')) return;
      if (im.closest('[data-sec="hero"]') || im.closest('[data-overlap-ok]')) return;
      if (/^(TD|TABLE|TR|BODY|HTML)$/.test(im.tagName)) return; // a section ground, not a picture
      var r = im.getBoundingClientRect(); if (r.width < 60 || r.height < 60) return;
      out.push({ el: im, l: r.left, r: r.right, t: r.top, b: r.bottom });
    });
    return out;
  };
  var hit = function (a, b, m) { return Math.min(a.r, b.r) - Math.max(a.l, b.l) > m && Math.min(a.b, b.b) - Math.max(a.t, b.t) > m; };
  var chipIssues = function () {
    var cs = chips(), vs = visuals(), out = [];
    for (var i = 0; i < cs.length; i++) {
      for (var j = i + 1; j < cs.length; j++) if (hit(cs[i], cs[j], 1)) out.push({ kind: 'pill', a: cs[i], b: cs[j], gap: -1 });
      for (var k = 0; k < vs.length; k++) { if (vs[k].el.contains(cs[i].el) || cs[i].el.contains(vs[k].el)) continue; if (hit(cs[i], vs[k], 2)) out.push({ kind: 'pill-image', a: cs[i], gap: -1 }); }
    }
    return out;
  };
  var unstack = function (el) {
    ['margin', 'position', 'top', 'left', 'right', 'bottom', 'transform'].forEach(function (p) { el.style.removeProperty(p); });
    el.style.setProperty('margin', '6px 4px', 'important'); el.style.setProperty('position', 'static', 'important'); el.style.setProperty('transform', 'none', 'important');
    el.style.setProperty('display', 'inline-block', 'important');
    var p = el.parentElement;
    if (p && p.children.length === 1 && /^(DIV|SPAN)$/.test(p.tagName) && !p.matches('[data-sec]')) { p.style.setProperty('display', 'inline', 'important'); p.style.setProperty('margin', '0', 'important'); }
    var row = el.closest('.z-pills') || (p && p.parentElement);
    if (row) { row.style.setProperty('text-align', 'center', 'important'); row.style.setProperty('margin-top', '14px', 'important'); row.style.setProperty('position', 'relative', 'important'); }
  };
  var detect = function () {
    var items = gather(), found = [], imgs = opts.textOnly ? [] : imgBoxes(); cz.checked = items.length;
    for (var i = 0; i < items.length; i++) {
      var a = items[i];
      for (var j = i + 1; j < items.length; j++) {
        var b = items[j];
        if (a.blk === b.blk) {
          var lv = Math.min(a.ib, b.ib) - Math.max(a.it, b.it);
          if (lv > 1 && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2 && Math.abs((a.it + a.ib) / 2 - (b.it + b.ib) / 2) > Math.min(a.fs, b.fs) * 0.5) found.push({ kind: 'lines', a: a, b: b, gap: -lv });
          continue;
        }
        var ov = Math.min(a.r, b.r) - Math.max(a.l, b.l); if (ov <= 2) continue;
        var vo = Math.min(a.ib, b.ib) - Math.max(a.it, b.it);
        if (vo > 1) found.push({ kind: 'overlap', a: a, b: b, gap: -vo });
        else if (vo > -3) found.push({ kind: 'tight', a: a, b: b, gap: -vo });
      }
      if (opts.textOnly) continue;
      // container overflow: a line must stay inside the table cell / card it belongs to (steps: "UNDERARMS" ran out of its card)
      var cell = a.el.closest('td');
      if (cell && a.sec !== 'hero') {
        var cb = cell.getBoundingClientRect(), inset = isCard(cell) ? 2 : 0;
        if (cb.width > 20 && (a.l < cb.left + inset - 1 || a.r > cb.right - inset + 1)) found.push({ kind: 'container', a: a, gap: -1 });
      }
      if (a.sec !== 'hero') {
        for (var k2 = 0; k2 < imgs.length; k2++) {
          var im = imgs[k2]; if (im.el.contains(a.el) || a.el.contains(im.el)) continue; if (a.el.closest('[data-overlay]')) continue; /* t471u: a price badge placed on a photo on purpose */
          if (Math.min(a.r, im.r) - Math.max(a.l, im.l) > 3 && Math.min(a.ib, im.b) - Math.max(a.it, im.t) > 2) found.push({ kind: 'image', a: a, im: im, gap: -1 });
        }
        var sc = a.el.closest('td[data-sec]');
        if (sc) { var sb = sc.getBoundingClientRect(); if (a.l < sb.left - 1 || a.r > sb.right + 1 || a.it < sb.top - 1 || a.ib > sb.bottom + 1) found.push({ kind: 'section', a: a, gap: -1 }); }
      }
    }
    if (!opts.textOnly) chipIssues().forEach(function (x) { found.push(x); });
    return found;
  };
  var describe = function (f) {
    var w = f.kind === 'lines' ? 'has lines running into each other:' : f.kind === 'overlap' ? 'overlaps' : f.kind === 'tight' ? 'sits almost on top of' : f.kind === 'pill' ? 'pill overlaps pill' : f.kind === 'pill-image' ? 'pill overlaps an image' : f.kind === 'image' ? 'runs over an image:' : f.kind === 'container' ? 'runs outside its card / cell:' : 'crosses its section edge:';
    var amt = f.kind === 'overlap' ? ' by ' + Math.round(-f.gap) + 'px' : f.kind === 'tight' ? ' (' + Math.max(0, Math.round(f.gap)) + 'px apart)' : '';
    return (f.a.sec || 'popup') + ': "' + f.a.text + '" ' + w + (f.b ? ' "' + f.b.text + '"' : '') + amt;
  };
  var bump = function (blk, px) {
    var cs1 = getComputedStyle(blk), isCell = /^table/.test(cs1.display);
    var p = isCell ? 'padding-bottom' : 'margin-bottom', cur = parseFloat(cs1[isCell ? 'paddingBottom' : 'marginBottom']) || 0;
    blk.style.setProperty(p, (cur + px) + 'px', 'important');
  };
  var shrink = function (blk) {
    var cs2 = getComputedStyle(blk), fs2 = parseFloat(cs2.fontSize) || 14; if (fs2 <= 11) return false;
    blk.style.setProperty('font-size', Math.max(11, Math.round(fs2 * 0.94 * 2) / 2) + 'px', 'important'); return true;
  };
  // t380u: guaranteed button fit (Herbal Gardens "Shop Bakuchiol Complex" ran out of its card after 3 rounds: the old fix shrank the
  // enclosing cell, but the button's own inline font-size and nowrap were untouched). Ladder per button, in order, until it sits inside
  // its cell: 1 wrap onto two centred lines, 2 shrink the type within bounds, 3 widen to the cell's inner width, 4 shorten the label.
  var fitButtons = function () {
    var log = [];
    Array.prototype.forEach.call(document.querySelectorAll('a.btn, .btn'), function (b) {
      if (getComputedStyle(b).display === 'none') return;
      var cell = b.closest('td'); if (!cell) return;
      var inner = function () { var cb = cell.getBoundingClientRect(), c2 = getComputedStyle(cell); return { l: cb.left + (parseFloat(c2.paddingLeft) || 0), r: cb.right - (parseFloat(c2.paddingRight) || 0) }; };
      var fits = function () {
        var r = b.getBoundingClientRect(), ib = inner(); if (r.width < 2) return true;
        if (r.left < ib.l - 1 || r.right > ib.r + 1) return false;
        if (b.scrollWidth > b.clientWidth + 1) return false;
        var rg = document.createRange(); rg.selectNodeContents(b);
        return Array.prototype.every.call(rg.getClientRects(), function (x) { return x.width < 2 || (x.left >= r.left - 0.5 && x.right <= r.right + 0.5); });
      };
      if (fits()) return;
      var label = (b.textContent || '').trim(), steps = [];
      b.style.setProperty('white-space', 'normal', 'important'); b.style.setProperty('text-align', 'center', 'important'); b.style.setProperty('line-height', '1.2', 'important'); steps.push('wrapped onto two centred lines');
      if (!fits()) { var fs = parseFloat(getComputedStyle(b).fontSize) || 14; while (!fits() && fs > 11) { fs -= 0.5; b.style.setProperty('font-size', fs + 'px', 'important'); } steps.push('type shrunk to ' + fs + 'px'); }
      if (!fits()) { var iw = inner(), w = Math.floor(iw.r - iw.l); b.style.setProperty('display', 'block', 'important'); b.style.setProperty('width', w + 'px', 'important'); b.style.setProperty('max-width', w + 'px', 'important'); b.style.setProperty('padding-left', '12px', 'important'); b.style.setProperty('padding-right', '12px', 'important'); b.style.setProperty('margin', '0 auto', 'important'); steps.push('widened to the card (' + w + 'px)'); }
      if (!fits()) { var words = label.split(/\s+/); while (words.length > 2 && !fits()) { words.pop(); b.textContent = words.join(' '); } if (!fits() || words.length < 2) b.textContent = 'Shop now'; steps.push('label shortened to "' + b.textContent + '"'); }
      log.push('"' + label + '": ' + steps.join(', ') + (fits() ? '' : ' (STILL OUTSIDE)'));
    });
    return log;
  };
  cz.buttons = opts.fix !== false && !opts.textOnly ? fitButtons() : [];
  var fnd = detect();
  cz.found = fnd.map(describe).slice(0, 20);
  var pass = 0;
  while (fnd.length && pass < 5 && opts.fix !== false) {
    pass++;
    fnd.forEach(function (f) {
      if (f.kind === 'overlap' || f.kind === 'tight') {
        var up = f.a.it <= f.b.it ? f.a : f.b, dn = up === f.a ? f.b : f.a;
        var sameLine = Math.abs((up.it + up.ib) / 2 - (dn.it + dn.ib) / 2) < Math.min(up.fs, dn.fs) * 0.3;
        if (sameLine) { shrink(up.blk); shrink(dn.blk); }
        else bump(up.blk, Math.max(4, 5 - f.gap));
      } else if (f.kind === 'pill' || f.kind === 'pill-image') { unstack(f.a.el); if (f.b) unstack(f.b.el);
      } else if (f.kind === 'lines') { f.a.blk.style.setProperty('line-height', '1.15', 'important'); }
      else if (f.kind === 'image' || f.kind === 'section' || f.kind === 'container') {
        var tw3 = document.createTreeWalker(f.a.blk, NodeFilter.SHOW_TEXT), n3, had = false;
        while ((n3 = tw3.nextNode())) if (/\u00a0/.test(n3.nodeValue)) { n3.nodeValue = n3.nodeValue.replace(/\u00a0/g, ' '); had = true; }
        if (!had || pass > 1) shrink(f.a.blk);
        // last resort (pass 4+): the block may break anywhere, so its text can never leave its container
        if (pass >= 4) { f.a.blk.style.setProperty('overflow-wrap', 'anywhere', 'important'); f.a.blk.style.setProperty('word-break', 'break-word', 'important'); f.a.blk.style.setProperty('max-width', '100%', 'important'); }
      }
    });
    fnd = detect();
  }
  cz.passes = pass;
  cz.remaining = fnd.map(describe).slice(0, 12);
  if (cz.found.length) cz.fixed = cz.found.filter(function (x) { return cz.remaining.indexOf(x) < 0; }).slice(0, 12);
  (cz.buttons || []).forEach(function (x) { cz.fixed.push('button ' + x); });
  return cz;
};

window.__cards = function () {
  var out = { groups: [], issues: [], fixed: [] };
  var fsOf = function (e) { return parseFloat(getComputedStyle(e).fontSize); };
  var widest = function (e) {
    var rng = document.createRange(), mx = 0, tw = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), nd, mm;
    while ((nd = tw.nextNode())) { var re = /\S+/g; while ((mm = re.exec(nd.nodeValue))) { rng.setStart(nd, mm.index); rng.setEnd(nd, mm.index + mm[0].length); mx = Math.max(mx, rng.getBoundingClientRect().width); } }
    return mx;
  };
  var availW = function (e) { var td = e.closest('td'); var cs = getComputedStyle(td || e); var w = (td || e).getBoundingClientRect().width - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0); return w; };
  Array.prototype.forEach.call(document.querySelectorAll('td[data-sec="steps"], td[data-sec="callout-info"], td[data-sec="step-pills"]'), function (sec) {
    var titles = Array.prototype.slice.call(sec.querySelectorAll('[data-fit="step-title"], [data-fit="callout-title"]')).filter(function (e) { return e.getBoundingClientRect().width > 0 && getComputedStyle(e).display !== 'none'; });
    if (titles.length < 2) return;
    var cards = Array.prototype.slice.call(sec.querySelectorAll('.step-card')).filter(function (e) { return e.getBoundingClientRect().width > 0; });
    var g = { sec: sec.getAttribute('data-sec'), titles: titles.length, cards: cards.length };
    // 1. ONE title size, stepped down together until every title line sits inside its card / column content box
    var inside = function (e) {
      var td = e.closest('td') || e, cb = td.getBoundingClientRect(), cs = getComputedStyle(td);
      var l = cb.left + (parseFloat(cs.paddingLeft) || 0) - 0.5, r = cb.right - (parseFloat(cs.paddingRight) || 0) + 0.5;
      var rg = document.createRange(); rg.selectNodeContents(e);
      return Array.prototype.every.call(rg.getClientRects(), function (x) { return x.width < 2 || (x.left >= l && x.right <= r); });
    };
    // the widow fixer joins the last two words with a non-breaking space; in a narrow card that pair can be wider than the card
    // (steps: "YOUR UNDERARMS"), so a title that does not fit gets its normal spaces back before any size change
    titles.forEach(function (e) { if (!inside(e)) { var w2 = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), n2; while ((n2 = w2.nextNode())) n2.nodeValue = n2.nodeValue.replace(/\u00a0/g, ' '); } });
    var want = Math.min.apply(null, titles.map(fsOf)), start = want;
    var setAllT = function (v) { titles.forEach(function (e) { e.style.setProperty('font-size', v + 'px', 'important'); }); };
    setAllT(want);
    var gd = 0; while (gd++ < 24 && want > 12 && !titles.every(inside)) { want = Math.max(12, want - 0.5); setAllT(want); }
    g.title_px = want; if (want < start - 0.4) out.fixed.push(g.sec + ': step titles set to one size (' + want + 'px) so the longest fits its card');
    // 2. reserved title height: every title in a visual row takes the tallest title's height, so the descriptions start on one line
    var rows = {};
    titles.forEach(function (e) { var k = Math.round(e.getBoundingClientRect().top / 6); (rows[k] = rows[k] || []).push(e); });
    var rowKeys = Object.keys(rows), sideBySide = cards.length >= 2 && Math.abs(cards[0].getBoundingClientRect().top - cards[1].getBoundingClientRect().top) < 6;
    var groupsOfTitles = sideBySide ? [titles] : [titles];
    groupsOfTitles.forEach(function (arr) {
      var mh = 0; arr.forEach(function (e) { e.style.removeProperty('min-height'); mh = Math.max(mh, e.getBoundingClientRect().height); });
      if (sideBySide) arr.forEach(function (e) { e.style.setProperty('min-height', Math.ceil(mh) + 'px', 'important'); });
    });
    // 3. equal card size (width always; height equalised when cards are stacked, table rows already equalise side by side)
    if (cards.length >= 2) {
      var ws = cards.map(function (c) { return c.getBoundingClientRect().width; });
      if (!sideBySide) { var hs0 = cards.map(function (c) { return c.getBoundingClientRect().height; }), mx = Math.max.apply(null, hs0); cards.forEach(function (c) { c.style.setProperty('min-height', Math.ceil(mx) + 'px', 'important'); }); }
      var hs = cards.map(function (c) { return c.getBoundingClientRect().height; });
      g.widths = ws.map(Math.round); g.heights = hs.map(Math.round); g.side_by_side = sideBySide;
      if (Math.max.apply(null, ws) - Math.min.apply(null, ws) > 1.5) out.issues.push(g.sec + ': step cards are not the same width (' + g.widths.join(' / ') + 'px)');
      if (Math.max.apply(null, hs) - Math.min.apply(null, hs) > 1.5) out.issues.push(g.sec + ': step cards are not the same height (' + g.heights.join(' / ') + 'px)');
      var tt = titles.map(function (e) { return e.getBoundingClientRect().top; }), bt = Array.prototype.slice.call(sec.querySelectorAll('[data-fit="step-body"]')).map(function (e) { return e.getBoundingClientRect().top; });
      if (sideBySide) {
        if (Math.max.apply(null, tt) - Math.min.apply(null, tt) > 1.5) out.issues.push(g.sec + ': step titles do not start on the same line');
        if (bt.length > 1 && Math.max.apply(null, bt) - Math.min.apply(null, bt) > 1.5) out.issues.push(g.sec + ': step descriptions do not start on the same line');
      }
    }
    out.groups.push(g);
  });
  return out;
};
`;
