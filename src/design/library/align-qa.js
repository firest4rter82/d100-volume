// t57 v253 (the owner 1:09 PM, "code measures, Haiku judges taste"): deterministic email ALIGNMENT / BUTTON-FIT measurement on the rendered
// email, in the render step that already runs (loop.js renderFrame), at desktop (600) and mobile (390). Before v253 nothing in code
// measured section centring: auditInPage only listed elements past the container edges (offCanvas), hidden-overflow boxes and wrapped
// buttons (btnWrap, which codeDefects never acted on); centring and button fit were left to Haiku's visual review (Q2 / Q3).
// Measured here, per [data-sec] section (document order index):
//   - shift: the section box's left vs right gap inside the .email container (asymmetric beyond ALIGN.tol)
//   - content_shift: in a CENTRED section, the union of its content boxes (headings, copy, images, buttons, tables) off the section centre
//   - buttons: label overflow (scrollWidth > clientWidth), label wrapped onto 2+ lines, button wider than / outside its cell, button off-centre
//     in a centred cell
//   - blocks: images / tables wider than the container or running past it, images off-centre in a centred cell
// Fixes (deterministic, one re-render, shared with the Haiku visual-QA re-render): button overflow / wrap -> plan.qa_cta_short (short labels);
// off-centre section / block / button -> plan.qa_centre (email-safe align="center" + margin auto on that section's subtree). What is still
// measured wrong on the best render is flagged on the dashboard (L codes). No model call, no cost.
export const ALIGN = { tol: 6, btnPad: 1, minW: 24 };
// layouts that are offset ON PURPOSE (staggered / alternating cards, letters, chat threads): only the section box shift is checked
export const INTENTIONAL_OFFSET = /offset|alt|checker|annotated|collage|letter|founder|sms|polaroid|ranked|qrows|story|post/i;

export const ALIGN_JS = `(tol, intentional) => {
  const root = document.querySelector('.email') || document.body; const R = root.getBoundingClientRect();
  const rx = new RegExp(intentional, 'i');
  const vis = (el) => { const b = el.getBoundingClientRect(); const s = getComputedStyle(el); return b.width > 1 && b.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity !== 0 ? b : null; };
  const lbl = (el) => (el.textContent || el.getAttribute('alt') || el.tagName).replace(/\s+/g, ' ').trim().slice(0, 40);
  const centred = (el) => { const s = getComputedStyle(el); return /center/.test(s.textAlign) || el.getAttribute('align') === 'center'; }; // align="center" computes to -webkit-center
  const secs = [...document.querySelectorAll('[data-sec]')];
  const out = { w: Math.round(R.width), n: secs.length, sections: [], buttons: [], blocks: [] };
  secs.forEach((s, i) => {
    const r = vis(s); if (!r) return;
    const type = s.getAttribute('data-sec') || '', lay = s.getAttribute('data-layout') || s.getAttribute('data-hero') || '';
    const shift = Math.round((r.left - R.left) - (R.right - r.right));
    let cs = null;
    if (type !== 'hero' && type !== 'transition' && !rx.test(type + ' ' + lay) && centred(s)) {
      let l = 1e9, rt = -1e9, n = 0;
      for (const el of s.querySelectorAll('h1,h2,h3,p,img,a,table,.caps')) {
        if (el.tagName === 'TABLE' && el.getBoundingClientRect().width >= r.width - 2) continue;
        if (el.tagName === 'P' || /^H/.test(el.tagName)) { const rg = document.createRange(); rg.selectNodeContents(el); const rr = rg.getBoundingClientRect(); if (rr.width < 2) continue; l = Math.min(l, rr.left); rt = Math.max(rt, rr.right); n++; continue; }
        const b = vis(el); if (!b) continue; l = Math.min(l, b.left); rt = Math.max(rt, b.right); n++;
      }
      if (n) { const ps = getComputedStyle(s); const il = r.left + (parseFloat(ps.paddingLeft) || 0), ir = r.right - (parseFloat(ps.paddingRight) || 0); cs = Math.round((l - il) - (ir - rt)); }
    }
    if (Math.abs(shift) > tol || (cs != null && Math.abs(cs) > tol)) out.sections.push({ i, type, layout: lay || null, shift, content_shift: cs });
  });
  const secIdx = (el) => { const s = el.closest('[data-sec]'); return s ? secs.indexOf(s) : -1; };
  const btns = [...root.querySelectorAll('a')].filter((a) => /btn|button/i.test(a.className) || (getComputedStyle(a).display.includes('inline-block') && getComputedStyle(a).borderRadius !== '0px' && getComputedStyle(a).backgroundColor !== 'rgba(0, 0, 0, 0)'));
  for (const a of btns) {
    const b = vis(a); if (!b) continue; const s = getComputedStyle(a);
    const issues = [];
    if (a.scrollWidth > a.clientWidth + 1) issues.push('label overflows the button');
    const rg = document.createRange(); rg.selectNodeContents(a); const tops = new Set([...rg.getClientRects()].filter((q) => q.width > 1).map((q) => Math.round(q.top / 4)));
    if (tops.size > 1) issues.push('label wraps onto ' + tops.size + ' lines');
    const cell = a.closest('td') || a.parentElement; const cb = cell && vis(cell);
    if (cb) {
      const cst = getComputedStyle(cell); const il = cb.left + (parseFloat(cst.paddingLeft) || 0) - 1, ir = cb.right - (parseFloat(cst.paddingRight) || 0) + 1;
      if (b.left < il - 1 || b.right > ir + 1) issues.push('button wider than its cell');
      else if (centred(cell) && Math.abs((b.left - il) - (ir - b.right)) > tol) issues.push('button off-centre by ' + Math.round(((b.left - il) - (ir - b.right)) / 2) + 'px');
    }
    if (b.left < R.left - 1 || b.right > R.right + 1) issues.push('button runs past the email edge');
    if (issues.length) out.buttons.push({ i: secIdx(a), label: lbl(a), issues });
  }
  for (const el of root.querySelectorAll('img,table')) {
    const b = vis(el); if (!b) continue;
    if (b.left < R.left - 1 || b.right > R.right + 1) { out.blocks.push({ i: secIdx(el), what: el.tagName.toLowerCase() + ' ' + lbl(el), issue: 'runs past the email edge (' + Math.round(b.width) + 'px in ' + Math.round(R.width) + 'px)' }); continue; }
    if (el.tagName !== 'IMG' || el.closest('a.btn,.tile')) continue;
    const cell = el.parentElement && el.parentElement.closest('td'); const cb = cell && vis(cell);
    if (!cb || !centred(cell) || b.width >= cb.width - 4 || b.width < 24) continue;
    const sec = el.closest('[data-sec]'); if (sec && rx.test((sec.getAttribute('data-sec') || '') + ' ' + (sec.getAttribute('data-layout') || ''))) continue;
    const cst = getComputedStyle(cell); const il = cb.left + (parseFloat(cst.paddingLeft) || 0), ir = cb.right - (parseFloat(cst.paddingRight) || 0);
    const off = Math.round((b.left - il) - (ir - b.right));
    if (Math.abs(off) > tol && b.width < ir - il - 2) out.blocks.push({ i: secIdx(el), what: 'img ' + lbl(el), issue: 'off-centre by ' + Math.round(off / 2) + 'px' });
  }
  out.sections = out.sections.slice(0, 20); out.buttons = out.buttons.slice(0, 20); out.blocks = out.blocks.slice(0, 20);
  return out;
}`;
export const alignCall = (tol = ALIGN.tol) => '(' + ALIGN_JS + ')(' + tol + ',' + JSON.stringify(INTENTIONAL_OFFSET.source) + ')';

// desktop + mobile measurements -> findings (one per problem, with the view) and what a deterministic fix can do about each
export function alignFindings(desktop, mobile) {
  const f = [];
  for (const [view, a] of [['desktop', desktop], ['mobile', mobile]]) {
    if (!a || typeof a !== 'object') continue;
    for (const s of a.sections || []) f.push({ id: 'L1', view, i: s.i, kind: 'centre', evidence: view + ' ' + s.type + (s.layout ? ' (' + s.layout + ')' : '') + ': ' + (Math.abs(s.shift) > ALIGN.tol ? 'section shifted ' + Math.round(s.shift / 2) + 'px' : 'content off-centre ' + Math.round(s.content_shift / 2) + 'px') });
    for (const b of a.buttons || []) {
      const fit = b.issues.some((x) => /overflows|wraps|wider|past/.test(x));
      f.push({ id: fit ? 'L2' : 'L1', view, i: b.i, kind: fit ? 'button_fit' : 'centre', evidence: view + ' button "' + b.label + '": ' + b.issues.join(', ') });
    }
    for (const b of a.blocks || []) f.push({ id: /past/.test(b.issue) ? 'L3' : 'L1', view, i: b.i, kind: /past/.test(b.issue) ? 'overflow' : 'centre', evidence: view + ' ' + b.what + ': ' + b.issue });
  }
  return f;
}
// one deterministic fix per kind, once per email (state keys); overflowing blocks have no safe automatic fix: flagged
export function applyAlignFixes(plan, findings, state = {}) {
  const applied = []; const flagged = [];
  const fit = findings.filter((x) => x.kind === 'button_fit');
  if (fit.length) { if (!plan.qa_cta_short && !state['a:cta']) { plan.qa_cta_short = true; state['a:cta'] = 1; applied.push('button labels shortened (code: ' + fit[0].evidence.slice(0, 80) + ')'); } else flagged.push(...fit); }
  const cen = [...new Set(findings.filter((x) => x.kind === 'centre' && x.i >= 0).map((x) => x.i))];
  const prev = new Set(plan.qa_centre || []);
  const add = cen.filter((i) => !prev.has(i));
  if (add.length && !state['a:centre']) { plan.qa_centre = [...prev, ...add].sort((a, b) => a - b); state['a:centre'] = 1; applied.push('re-centred ' + add.length + ' section' + (add.length > 1 ? 's' : '') + ' (code: ' + findings.find((x) => x.kind === 'centre').evidence.slice(0, 80) + ')'); }
  else flagged.push(...findings.filter((x) => x.kind === 'centre'));
  flagged.push(...findings.filter((x) => x.kind === 'overflow' || (x.kind === 'centre' && x.i < 0)));
  return { applied, flagged: dedupe(flagged) };
}
const dedupe = (a) => { const seen = new Set(); return a.filter((x) => { const k = x.id + '|' + x.evidence; if (seen.has(k)) return false; seen.add(k); return true; }); };

// email-safe centring of the k-th [data-sec] element (document order, same as the DOM): align="center" + text-align:center on the
// section, align="center" on its nested tables, margin auto on its block images. A section whose tag can't be matched is left alone.
const OPEN_RE = /<(td|tr|table|div)\b[^>]*\bdata-sec="[^"]*"[^>]*>/g;
export function centreFix(html, idxs, n = null) {
  const want = new Set((idxs || []).filter((i) => Number.isInteger(i) && i >= 0)); if (!want.size) return { html, done: [] };
  const s = String(html); const tags = []; let m; OPEN_RE.lastIndex = 0;
  while ((m = OPEN_RE.exec(s))) tags.push({ at: m.index, tag: m[0], name: m[1] });
  if (Number.isInteger(n) && n !== tags.length) return { html, done: [], skipped: 'section count ' + tags.length + ' in the HTML vs ' + n + ' rendered' }; // indices would not line up
  const done = []; let outS = s;
  for (const i of [...want].sort((a, b) => b - a)) { // back to front so earlier offsets stay valid
    const t = tags[i]; if (!t) continue;
    const end = closeOf(outS, t.at, t.name); if (end < 0) continue;
    let body = outS.slice(t.at, end);
    let open = t.tag.replace(/\salign="[^"]*"/, '');
    open = open.replace(/^<(\w+)/, '<$1 align="center" data-qa-centre="1"');
    open = /style="/.test(open) ? open.replace(/style="([^"]*)"/, (q, st) => 'style="' + st.replace(/text-align:[^;"]*;?/g, '') + (st && !/;\s*$/.test(st) ? ';' : '') + 'text-align:center;"') : open.replace(/>$/, ' style="text-align:center;">');
    body = open + body.slice(t.tag.length);
    body = body.replace(/<table\b(?![^>]*\balign=)/g, '<table align="center"');
    body = body.replace(/<img\b([^>]*?)style="([^"]*display:\s*block[^"]*)"/g, (q, mid, st) => { const t = st.replace(/margin-(left|right):[^;"]*;?/g, '').replace(/;?\s*$/, ''); return '<img' + mid + 'style="' + t + ';margin-left:auto;margin-right:auto;"'; });
    outS = outS.slice(0, t.at) + body + outS.slice(end);
    done.push(i);
  }
  return { html: outS, done };
}
// index just past the matching close tag of the element opened at pos (same-name depth count)
function closeOf(s, pos, name) {
  const re = new RegExp('<(/?)' + name + '\\b[^>]*>', 'gi'); re.lastIndex = pos; let depth = 0, m;
  while ((m = re.exec(s))) { if (m[1]) { depth--; if (depth === 0) return m.index + m[0].length; } else if (!/\/>$/.test(m[0])) depth++; }
  return -1;
}
