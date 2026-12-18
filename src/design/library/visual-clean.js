// t474u-t479u (the owner, Joe Coffee): ONE deterministic visual clean-up of an assembled email (no model, < 5 ms).
// A. no thin outline / border rectangle around any card (product, review, feature, letter, ticket, statement box, polaroid frame).
//    The light background fill, padding, radius and the light offset / accent card behind stay.
// B. section dividers: a divider renders only on a real colour change between the section above and the one below; its top colour is the
//    section above and its bottom colour the section below; stacked dividers collapse to one; no off-colour strip; one divider style per email.
//    A PLANNED divider (assemble.js tags its rows data-div="n") is never removed, collapsed or recoloured here (the owner, Dec 16: planned
//    dividers never drop; too-close grounds already got a contrasting brand-tint ribbon); only unplanned rows stacked with it go, and the
//    one-style rule redraws it in the main style on its own colours.
import * as X from './sections-x.js';
import * as Y from './sections-y.js';
import * as Z from './sections-z.js';

const CARD_CLASS = /(?:^|\s)(x-offset-card|x-myth|x-tips|x-post|x-mail-card|y-box|y-ticket|y-card|y-qcard|y-card-wrap|y-pola|y-tilt-l|y-tilt-r|z-card|z-photo|rv-card|step-card|hero-frame)(?:\s|$)/;
const KEEP_CLASS = /(?:^|\s)(btn|chip|caps|pill|y-pill|z-pill|z-cat-pill|x-vs-badge|rk|fcircle)(?:\s|$)/;

export function stripCardOutlines(html) {
  let n = 0;
  const out = String(html || '').replace(/<(table|div|td)\b([^>]*)>/g, (m, tag, attrs) => {
    const sm = attrs.match(/\bstyle="([^"]*)"/);
    if (!sm) return m;
    const st = sm[1];
    if (!/(?:^|;)\s*(?:border|outline)\s*:\s*[^;]*(solid|dashed)/.test(st)) return m;
    const cls = (attrs.match(/\bclass="([^"]*)"/) || [])[1] || '';
    if (KEEP_CLASS.test(cls) || /\bbtn\b/.test(cls)) return m;
    const radius = (st.match(/border-radius:\s*([^;]+)/) || [])[1] || '';
    if (/50%|999/.test(radius)) return m;
    const wm = attrs.match(/\bwidth="(\d+)"/) || st.match(/(?:^|;)\s*width:\s*(\d+)px/);
    const w = wm ? +wm[1] : null;
    const isCard = CARD_CLASS.test(cls) || /\bdata-skin=/.test(attrs) || (tag === 'table' && w !== null && w >= 380) || (tag === 'div' && /background:\s*#FFFFFF/i.test(st) && /padding/.test(st));
    if (!isCard) return m;
    if (w !== null && w < 120) return m;
    const st2 = st.replace(/(?:^|;)\s*(?:border|outline)\s*:\s*[^;]*(?:solid|dashed)[^;]*/g, '').replace(/^;+/, '');
    if (st2 === st) return m;
    n++;
    return '<' + tag + attrs.replace(sm[0], 'style="' + st2 + '"') + '>';
  });
  return { html: out, removed: n };
}

function tableRows(html, openIdx) {
  const re = /<(\/?)(table|tr)\b[^>]*>/g;
  re.lastIndex = openIdx;
  let depth = 0, start = -1, m;
  const rows = [];
  while ((m = re.exec(html))) {
    const close = m[1] === '/', tag = m[2];
    if (tag === 'table') { depth += close ? -1 : 1; if (depth === 0) break; }
    else if (tag === 'tr') {
      if (!close && depth === 1) start = m.index;
      else if (close && depth === 1 && start >= 0) { rows.push({ start, end: m.index + m[0].length }); start = -1; }
    }
  }
  return rows;
}
const attr = (s, name) => { const m = s.match(new RegExp(name + '="([^"]*)"')); return m ? m[1] : ''; };
function rowInfo(html, r) {
  const h = html.slice(r.start, r.end);
  const tds = [...h.matchAll(/<td\b([^>]*)>/g)].map((x) => x[1]);
  const a = tds.find((t) => /data-sec=/.test(t)) || tds[0] || '';
  const st = (a.match(/style="([^"]*)"/) || [])[1] || '';
  const bgm = st.match(/(?:^|;)\s*background(?:-color)?:\s*(#[0-9a-fA-F]{6})\b/);
  return { ...r, html: h, sec: attr(a, 'data-sec'), kind: attr(a, 'data-transition'), bridge: attr(a, 'data-bridge'), div: attr(a, 'data-div'), bg: bgm ? bgm[1].toUpperCase() : '', mode: /data-layout="M-CARD"/.test(a) };
}
const near = (a, b) => { if (!a || !b) return false; let d = 0; for (let i = 1; i < 6; i += 2) d += Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)); return d <= 12; };

function divColours(row) {
  const h = row.html, k = row.kind;
  const fills = [...h.matchAll(/fill="(#[0-9a-fA-F]{6})"/g)].map((x) => x[1].toUpperCase());
  const grad = h.match(/linear-gradient\(180deg,\s*(#[0-9a-fA-F]{6})\s*50%,\s*(#[0-9a-fA-F]{6})\s*50%\)/);
  if (grad) return { top: grad[1].toUpperCase(), bottom: grad[2].toUpperCase() };
  if (k === 'slant' || k === 'skyline') return { top: row.bg, bottom: fills[0] || '' };
  return { top: fills[0] || '', bottom: row.bg };
}

const SHAPE = new Set(['torn', 'scallop', 'wave', 'mountain', 'slant', 'stripe', 'ribbon', 'skyline', 'flow']);
const REBUILD = new Set(['torn', 'scallop', 'mountain', 'wave', 'slant']);
function makeDivider(kind, from, to) {
  switch (kind) {
    case 'torn': return X.tornDivider(from, to);
    case 'scallop': return Y.scallopDivider(from, to);
    case 'mountain': return Y.mountainDivider(from, to);
    case 'wave': return Z.waveDivider(from, to);
    case 'slant': return '<tr><td data-sec="transition" data-transition="slant" style="line-height:0;font-size:0;background:' + from + ';"><svg class="fluid motif" width="600" height="46" viewBox="0 0 600 46" preserveAspectRatio="none" style="display:block;width:600px;height:46px;background:' + from + ';"><path d="M0,46 L600,0 L600,46 Z" fill="' + to + '"/></svg></td></tr>';
    default: return null;
  }
}
function recolour(rowHtml, kind, from, to) {
  let h = rowHtml;
  const setBg = (s, c) => s.replace(/(<td\b[^>]*style="[^"]*?(?<![-\w])background(?:-color)?:\s*)#[0-9a-fA-F]{6}/, '$1' + c).replace(/(<svg\b[^>]*style="[^"]*?background:\s*)#[0-9a-fA-F]{6}/, '$1' + c);
  if (kind === 'stripe' || kind === 'tape') return h.replace(/linear-gradient\(180deg,\s*#[0-9a-fA-F]{6}\s*50%,\s*#[0-9a-fA-F]{6}\s*50%\)/, 'linear-gradient(180deg,' + from + ' 50%,' + to + ' 50%)');
  const firstFill = (s, c) => { let first = true; return s.replace(/fill="#[0-9a-fA-F]{6}"/, (m) => { if (first) { first = false; return 'fill="' + c + '"'; } return m; }); };
  if (kind === 'slant' || kind === 'skyline') { h = setBg(h, from); return firstFill(h, to); }
  h = setBg(h, to);
  return firstFill(h, from);
}

function sectionBg(rows, i, dir) {
  for (let j = i + dir; j >= 0 && j < rows.length; j += dir) {
    const r = rows[j];
    if (r.sec === 'transition') continue;
    // t57 v248 (the owner, Taffy C11 sliver): an M-CARD body row meets its outer neighbours with its GROUND (the 26px padding
    // around the card), never the card's inner paper; the inner colour painted a paper wedge under the lilac ground
    if (r.bg) return r.bg;
  }
  return '';
}

function cleanTable(html, tableOpen, notes, styleCount) {
  const rows = tableRows(html, tableOpen).map((r) => rowInfo(html, r));
  const edits = [];
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].sec !== 'transition') continue;
    let j = i; while (j + 1 < rows.length && rows[j + 1].sec === 'transition') j++;
    const group = rows.slice(i, j + 1);
    const above = sectionBg(rows, i, -1), below = sectionBg(rows, j, +1);
    const junk = (g) => ['dots', 'checker', 'spacer', 'accent-band'].includes(g.kind);
    const shapes = group.filter((g) => SHAPE.has(g.kind));
    if (group.some((g) => g.div)) {
      for (const g of group.filter((x) => !x.div)) { edits.push({ start: g.start, end: g.end, text: '' }); notes.push('unplanned ' + (g.kind || 'divider') + ' stacked with a planned divider removed'); }
      // a planned divider's bottom always meets the rendered ground of the section below it, so the curve flows straight into
      // that section with no off-colour band under it (the owner, Dec 16). Only the bottom colour changes: the divider fill (its
      // shape colour) and, for a ribbon, the tint in the middle stay. Rows are never removed.
      // a one-row planned divider between two different grounds is still re-matched to them, as before
      const pl = group.filter((x) => x.div);
      const setBottom = (rowHtml, c) => rowHtml.replace(/(<td\b[^>]*style="[^"]*?(?<![-\w])background(?:-color)?:\s*)#[0-9a-fA-F]{6}/, '$1' + c).replace(/(<svg\b[^>]*style="[^"]*?background:\s*)#[0-9a-fA-F]{6}/, '$1' + c);
      if (pl.length === 1 && SHAPE.has(pl[0].kind) && above && below && !near(above, below)) {
        const c = divColours(pl[0]);
        if (!near(c.top, above) || !near(c.bottom, below)) { edits.push({ start: pl[0].start, end: pl[0].end, text: recolour(pl[0].html, pl[0].kind, above, below) }); notes.push(pl[0].kind + ' divider recoloured to ' + above + ' / ' + below); }
      } else if (pl.length && below) {
        const l = pl[pl.length - 1];
        if ((SHAPE.has(l.kind) || l.kind === 'block') && !near(divColours(l).bottom, below)) { edits.push({ start: l.start, end: l.end, text: setBottom(l.html, below) }); notes.push('planned divider bottom matched to the section below (' + below + ')'); }
      }
      i = j; continue;
    }
    if (above && below) {
      if (near(above, below)) {
        if (shapes.length || group.some(junk)) {
          edits.push({ start: group[0].start, end: group[group.length - 1].end, text: '' });
          notes.push('divider removed between same-colour sections (' + above + ')');
        }
      } else if (shapes.length) {
        const keep = shapes[shapes.length - 1];
        if (group.length > 1) notes.push('stacked dividers (' + group.map((g) => g.kind).join(' + ') + ') -> one ' + keep.kind);
        styleCount[keep.kind] = (styleCount[keep.kind] || 0) + 1;
        const c = divColours(keep);
        let text = keep.html;
        if (!near(c.top, above) || !near(c.bottom, below)) { text = recolour(text, keep.kind, above, below); notes.push(keep.kind + ' divider recoloured to ' + above + ' / ' + below); }
        if (group.length > 1 || text !== keep.html) edits.push({ start: group[0].start, end: group[group.length - 1].end, text });
      } else if (group.some(junk)) {
        edits.push({ start: group[0].start, end: group[group.length - 1].end, text: '' });
        notes.push('dots / spacer strip between sections removed');
      }
    }
    i = j;
  }
  return edits;
}

function unifyStyles(html, main, notes) {
  let out = html;
  const opens = [...out.matchAll(/<table\b[^>]*>/g)].map((m) => m.index);
  const edits = [];
  for (const o of opens) {
    const rows = tableRows(out, o).map((r) => rowInfo(out, r));
    rows.forEach((r, i) => {
      if (r.sec !== 'transition' || !SHAPE.has(r.kind) || r.kind === main || r.kind === 'slant') return; // the slant is the closing band's own edge: kept
      if (r.div) { // planned divider: same colours (a ribbon keeps its tint), main style
        const c = divColours(r); const made = c.top && c.bottom ? makeDivider(main, c.top, c.bottom) : null; if (!made) return;
        edits.push({ start: r.start, end: r.end, text: made.replace('data-sec="transition"', 'data-div="' + r.div + '" data-sec="transition"') }); notes.push(r.kind + ' divider -> ' + main + ' (one divider style per email)'); return;
      }
      const above = sectionBg(rows, i, -1), below = sectionBg(rows, i, +1);
      if (!above || !below || near(above, below)) return;
      const made = makeDivider(main, above, below);
      if (!made) return;
      edits.push({ start: r.start, end: r.end, text: r.bridge ? made.replace('data-sec="transition"', 'data-sec="transition" data-bridge="' + r.bridge + '"') : made });
      notes.push(r.kind + ' divider -> ' + main + ' (one divider style per email)');
    });
  }
  applyEdits(edits).forEach(() => {});
  const seen = new Set();
  edits.filter((e) => { const k = e.start + ':' + e.end; if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => b.start - a.start).forEach((e) => { out = out.slice(0, e.start) + e.text + out.slice(e.end); });
  return out;
}
const applyEdits = (x) => x;

export function normalizeDividers(html) {
  const notes = [];
  let out = String(html || '');
  const styleCount = {};
  const opens = [...out.matchAll(/<table\b[^>]*>/g)].map((m) => m.index);
  const jobs = [];
  for (const o of opens) jobs.push(...cleanTable(out, o, notes, styleCount));
  const seen = new Set();
  jobs.filter((e) => { const k = e.start + ':' + e.end; if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => b.start - a.start).forEach((e) => { out = out.slice(0, e.start) + e.text + out.slice(e.end); });
  // recount styles after edits
  const counts = {};
  for (const m of out.matchAll(/<td\b[^>]*data-sec="transition"[^>]*>/g)) { const k = attr(m[0], 'data-transition'); if (SHAPE.has(k)) counts[k] = (counts[k] || 0) + 1; }
  const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  if (ranked.length > 1) {
    let main = ranked[0][0];
    if (!REBUILD.has(main)) { const alt = ranked.find(([k]) => REBUILD.has(k)); main = alt ? alt[0] : null; }
    if (main) out = unifyStyles(out, main, notes);
  }
  return { html: out, notes };
}

export function visualClean(html) {
  const t0 = Date.now();
  const a = stripCardOutlines(html);
  const b = normalizeDividers(a.html);
  return { html: b.html, outlines_removed: a.removed, divider_notes: b.notes, ms: Date.now() - t0 };
}

// t479u step 2: geometry check inside the render pass already taken. Returns { slivers, outlines, clipped, ms }.
export async function geoInPage() {
  const t0 = performance.now();
  const out = { slivers: [], outlines: [], clipped: [], ms: 0 };
  const rgb = (c) => { const m = String(c || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/); if (!m) return null; if (m[4] !== undefined && Number(m[4]) === 0) return null; return [Number(m[1]), Number(m[2]), Number(m[3])]; };
  const bgOf = (el) => { for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c) return c; } return [255, 255, 255]; };
  const dist = (a, b) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
  const email = document.querySelector('.email') || document.body;
  // M-CARD: the outer mode row wraps inner sections; the seam colour is the inner section next to the divider
  const edgeBg = (tr, last) => {
    const td = tr.querySelector('td') || tr;
    if (td.getAttribute('data-sec') === 'mode') return bgOf(td); // t57 v248: outer seam = the mode ground
    if (td.querySelector('td[data-sec]')) {
      const inner = [...td.querySelectorAll('td[data-sec]')].filter((x) => x.getAttribute('data-sec') !== 'transition');
      if (inner.length) return bgOf(last ? inner[inner.length - 1] : inner[0]);
    }
    return bgOf(td);
  };
  // divider colours come from its markup (td background + svg background + first fill), so the check works below the fold too
  const hx = (c) => { const m = String(c || '').match(/#([0-9a-f]{6})/i); if (m) return [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16)); return rgb(c); };
  for (const td of email.querySelectorAll('td[data-sec="transition"]')) {
    const tr = td.closest('tr');
    // rows of one planned divider (a brand-tint ribbon is 2 rows, data-div="n") are measured as one divider against the sections around it
    const div = td.getAttribute('data-div'); const sameDiv = (t) => { const x = t && t.querySelector('td'); return !!(div && x && x.getAttribute('data-div') === div); };
    const prevSame = sameDiv(tr && tr.previousElementSibling), nextSame = sameDiv(tr && tr.nextElementSibling);
    let above = tr && tr.previousElementSibling; while (sameDiv(above)) above = above.previousElementSibling;
    let below = tr && tr.nextElementSibling; while (sameDiv(below)) below = below.nextElementSibling;
    if (!above || !below) continue;
    const kind = td.getAttribute('data-transition') || 'divider';
    const a = edgeBg(above, true), b = edgeBg(below, false);
    const st = td.getAttribute('style') || '';
    const svg = td.querySelector('svg');
    const bgm = st.match(/background(?:-color)?:\s*(#[0-9a-f]{6})/i);
    const svgm = svg ? (svg.getAttribute('style') || '').match(/background:\s*(#[0-9a-f]{6})/i) : null;
    const bg = hx(bgm ? bgm[1] : (svgm ? svgm[1] : null));
    const fillEl = td.querySelector('[fill^="#"]');
    const fill = fillEl ? hx(fillEl.getAttribute('fill')) : null;
    const grad = /gradient/.test(st) ? [...st.matchAll(/#[0-9a-f]{6}/gi)].map((m) => hx(m[0])) : [];
    let top = bg, bot = bg;
    if (grad.length >= 2) { top = grad[0]; bot = grad[grad.length - 1]; }
    else if (fill) { if (['slant', 'skyline'].includes(kind)) { top = bg; bot = fill; } else { top = fill; bot = bg; } }
    if (!top || !bot) continue;
    if (dist(a, b) <= 12) { if (!div) out.slivers.push(kind + ' between same-colour sections'); continue; } // a planned ribbon between same grounds is intended
    if (!prevSame && dist(top, a) > 40 && dist(top, b) > 40) out.slivers.push(kind + ' top');
    else if (!nextSame && dist(bot, b) > 40 && dist(bot, a) > 40) out.slivers.push(kind + ' bottom');
  }
  for (const el of email.querySelectorAll('table, div')) {
    const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    if (r.width < 120 || r.height < 40) continue;
    if (/^(50%|999)/.test(cs.borderTopLeftRadius)) continue;
    const sides = ['Top', 'Right', 'Bottom', 'Left'].filter((s) => parseFloat(cs['border' + s + 'Width']) >= 1 && cs['border' + s + 'Style'] !== 'none' && rgb(cs['border' + s + 'Color']));
    if (sides.length < 4) continue;
    const cls = String(el.className || '');
    if (/btn|chip|pill|badge|fcircle|caps/i.test(cls)) continue;
    if (/card|box|ticket|myth|tips|pola|tilt|mail|post|qcard|step/i.test(cls) || el.hasAttribute('data-skin')) out.outlines.push(cls.slice(0, 30) || el.tagName);
  }
  for (const el of email.querySelectorAll('td, p, span, a, h1, h2, h3')) {
    if (!el.firstChild || el.children.length || !el.textContent.trim()) continue;
    const range = document.createRange(); range.selectNodeContents(el);
    const r = range.getBoundingClientRect(); if (!r.width) continue;
    for (let p = el; p && p !== email; p = p.parentElement) {
      const cs = getComputedStyle(p); if (cs.overflowX === 'visible' && cs.overflow === 'visible') continue;
      const pr = p.getBoundingClientRect();
      if (r.left < pr.left - 2 || r.right > pr.right + 2) out.clipped.push(el.textContent.trim().slice(0, 30));
      break;
    }
    if (out.clipped.length > 8) break;
  }
  // t479u image-load check: every <img> and CSS background image loaded (naturalWidth > 0)
  out.images = [];
  const root = document.querySelector('.email') || document.body;
  for (const im of root.querySelectorAll('img')) {
    if (!im.getAttribute('src')) { out.images.push('img without src'); continue; }
    if (!im.complete) { try { await Promise.race([im.decode(), new Promise((r) => setTimeout(r, 4000))]); } catch (e) { } }
    if (!im.naturalWidth) out.images.push('image did not load: ' + String(im.getAttribute('src')).slice(-50));
  }
  const bgUrls = new Set();
  for (const el of root.querySelectorAll('*')) {
    const bg = getComputedStyle(el).backgroundImage || '';
    for (const m of bg.matchAll(/url\((["']?)(.*?)\1\)/g)) if (m[2] && !/^data:/.test(m[2])) bgUrls.add(m[2]);
  }
  await Promise.all([...bgUrls].slice(0, 40).map((u) => new Promise((res) => {
    const im = new Image(); const done = (ok) => { if (!ok) out.images.push('background image did not load: ' + u.slice(-50)); res(); };
    const t = setTimeout(() => done(im.naturalWidth > 0), 4000);
    im.onload = () => { clearTimeout(t); done(im.naturalWidth > 0); }; im.onerror = () => { clearTimeout(t); done(false); }; im.src = u;
    if (im.complete) { clearTimeout(t); done(im.naturalWidth > 0); }
  })));
  out.ms = Math.round((performance.now() - t0) * 10) / 10;
  return out;
}
