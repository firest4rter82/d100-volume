// Library pop-up render (t396u): runs before the welcome emails so the four pop-up steps land on the dashboard first.
// On a resumed run, already-rendered steps are not re-shot; they are re-attached instead.
import { stripButtonArrows } from '../../no-arrows.js';
import { libraryPopupHtml, POPUP_REMEDIES, POPUP_QA_JS, cornersOk, cornerLock, mergeLocks } from './popup.js';
import { auditInPage } from '../../qa/audit.js';
import { evaluatePopupGates } from './selfqa.js';
import { screenshotPackagePreview, cropPackagePreview } from '../../package-preview.js';
import { slotRenderDone } from './live-attach.js';

const KEY = (run, part) => `design-lib:${run}:${part}`;
const TTL = { expirationTtl: 86400 * 7 };

export async function renderLibraryPopups(env, page, { run, p, k, offer, cat, origin, body = {}, status, onSlotReady = null }) {
  const allDone = [1, 2, 3, 4].every((n) => slotRenderDone(status, 'popup-' + n));
  if (allDone) {
    if (onSlotReady) {
      for (let i = 1; i <= 4; i++) {
        const png = await env.KV.get(KEY(run, `popup-${i}:desktop`), { type: 'arrayBuffer' });
        if (png) await onSlotReady({ slot: 'popup-' + i, buf: png, packageKind: i === 1 ? 'popup' : null, packageBuf: i === 1 ? (await env.KV.get(KEY(run, 'package-popup'), { type: 'arrayBuffer' })) : null });
      }
    }
    return { resumed: true };
  }
  const abs = (u) => (!u ? '' : u.startsWith('/') ? origin + u : u);
  await page.setViewport({ width: 450, height: 720, deviceScaleFactor: 2 });
  const load = async (html) => {
    await page.setContent(stripButtonArrows(html), { waitUntil: 'load', timeout: 28000 }).catch(() => { });
    const qa = await Promise.race([page.evaluate(POPUP_QA_JS), new Promise((r) => setTimeout(() => r(null), 12000))]).catch(() => null);
    await new Promise((r) => setTimeout(r, 400));
    let audit = null; try { audit = await page.evaluate(auditInPage, { sel: '.frame', minFont: 10 }); } catch (e) { }
    return { png: await page.screenshot({ type: 'png' }), qa: typeof qa === 'string' ? JSON.parse(qa) : qa, audit };
  };
  const tries = [];
  let remedy = { lift: 0, narrow: 0 }, first = null, solved = false;
  for (const R of POPUP_REMEDIES) {
    first = await load(libraryPopupHtml(p, k, abs, 1, offer, R.lift, R.narrow, R.shift));
    tries.push({ ...R, ok: cornersOk(first.qa), fixes: first.qa?.fixes || [], diag: first.qa?.diag || null });
    remedy = R;
    if (cornersOk(first.qa)) { solved = true; break; }
  }
  // v263: the old retry here (cornerRetryPool) swapped in the real-photo ladder when the page rejected a render's cut-out; that is how a
  // real mixed-candy stack photo reached both Taffy corners (pjkfm3jk0gf). The corner pool is now the ONE AI render (route.js), and the
  // page's aspect filter accepts wide products (lib-src.js maxAspect), so there is nothing to swap in: a rejection fails the corner gate.
  if (!solved) { remedy = { lift: 0, narrow: 0 }; first = await load(libraryPopupHtml(p, k, abs, 1, offer, 0, 0)); }
  // v265: no background measurement or lock: all four steps share the template's code-made brand gradient.
  await env.KV.put(KEY(run, 'popup-1:desktop'), first.png, TTL);
  status.popup_logo = (first.qa && first.qa.logos) || null;
  let packBuf = null;
  try {
    let pack = await screenshotPackagePreview(page, 'popup', 450, 720, 2);
    if (!pack.qa.pass && first.png) { const c = await cropPackagePreview(first.png, 'popup'); if (c.qa.pass || (c.qa.width || 0) >= (pack.qa.width || 0)) pack = { png: c.png, qa: c.qa, dsf: 2, clip: null, cropped_from_full: true }; }
    await env.KV.put(KEY(run, 'package-popup'), pack.png, TTL);
    status.package_preview = { ...(status.package_preview || {}), popup: { ...pack.qa, dsf: pack.dsf } };
    packBuf = pack.png;
    await page.setViewport({ width: 450, height: 720, deviceScaleFactor: 2 });
  } catch (e) {
    try {
      const c = await cropPackagePreview(first.png, 'popup');
      await env.KV.put(KEY(run, 'package-popup'), c.png, TTL);
      status.package_preview = { ...(status.package_preview || {}), popup: { ...c.qa, cropped_from_full: true } };
      packBuf = c.png;
    } catch (e2) { status.package_preview = { ...(status.package_preview || {}), popup: { pass: false, reason: String(e2 && e2.message || e2).slice(0, 160) } }; }
  }
  const stepCorners = [{ step: 1, ok: cornersOk(first.qa) }];
  const popupQa = { 'popup-1': evaluatePopupGates({ qa: first.qa, audit: first.audit, catalogueProducts: (cat.products || []).length }) };
  if (onSlotReady) await onSlotReady({ slot: 'popup-1', buf: first.png, packageKind: 'popup', packageBuf: packBuf });
  // t57 v228 (the owner t457u: the Step 1 corner product was smaller than on Steps 2-4): Steps 2-4 are rendered LOCKED to Step 1's fitted
  // corner geometry (same scale, same anchor). If a locked step would touch its own copy, that step's own fit is measured and all four
  // steps are re-rendered with the merged (smallest) geometry, so the corner products are identical on every step.
  let lock = cornerLock(first.qa);
  const html = (n, L) => libraryPopupHtml(p, k, abs, n, offer, remedy.lift, remedy.narrow, remedy.shift, L);
  let rest = [];
  for (let i = 1; i < 4; i++) rest.push(await load(html(i + 1, lock)));
  let relocked = false;
  const bad = rest.map((r, i) => (r.qa && r.qa.violations > 0 ? i : -1)).filter((i) => i >= 0);
  if (lock.length && bad.length) {
    const fits = [];
    for (const i of bad) { const f = await load(html(i + 2, null)); fits.push(cornerLock(f.qa)); }
    const merged = mergeLocks(lock, ...fits);
    if (JSON.stringify(merged) !== JSON.stringify(lock)) {
      lock = merged; relocked = true;
      first = await load(html(1, lock));
      await env.KV.put(KEY(run, 'popup-1:desktop'), first.png, TTL);
      stepCorners[0] = { step: 1, ok: cornersOk(first.qa) };
      popupQa['popup-1'] = evaluatePopupGates({ qa: first.qa, audit: first.audit, catalogueProducts: (cat.products || []).length });
      if (onSlotReady) await onSlotReady({ slot: 'popup-1', buf: first.png });
      rest = [];
      for (let i = 1; i < 4; i++) rest.push(await load(html(i + 1, lock)));
    }
  }
  for (let i = 1; i < 4; i++) {
    const r = rest[i - 1];
    await env.KV.put(KEY(run, 'popup-' + (i + 1) + ':desktop'), r.png, TTL);
    stepCorners.push({ step: i + 1, ok: cornersOk(r.qa) });
    popupQa['popup-' + (i + 1)] = evaluatePopupGates({ qa: r.qa, audit: r.audit, catalogueProducts: (cat.products || []).length });
    if (onSlotReady) await onSlotReady({ slot: 'popup-' + (i + 1), buf: r.png });
  }
  status.popup_corner_lock = { lock, relocked, steps: [first, ...rest].map((r, i) => ({ step: i + 1, slots: ((r.qa && r.qa.slots) || []).map((x) => ({ corner: x.corner, rect: x.rect, scale: x.scale })) })) };
  const steps = [first, ...rest];
  // v263/v265 (test-asserted): the four steps share the code-made brand gradient and ONE corner render in BOTH corners (same image,
  // same rects); only copy and buttons differ. Measured from each step's own runtime report, a mismatch fails every step's gate.
  const cornerSig = steps.map((r) => JSON.stringify(((r.qa && r.qa.slots) || []).filter((x) => !x.hidden).map((x) => [x.corner, x.id, x.rect])));
  const shared = [];
  if (new Set(cornerSig).size > 1) shared.push('corner product or position differs between steps');
  // v264: both corners (top-left and bottom-right) show the same single render on every step
  steps.forEach((r, i) => { const live = ((r.qa && r.qa.slots) || []).filter((x) => !x.hidden); const ids = new Set(live.map((x) => x.id)); if (!['tl', 'br'].every((c) => live.some((x) => x.corner === c))) shared.push('step ' + (i + 1) + ' is missing a corner (needs top-left and bottom-right)'); else if (ids.size !== 1) shared.push('step ' + (i + 1) + ' corners show different images'); });
  for (const key of Object.keys(popupQa)) {
    const g = popupQa[key]; g.checks.popup_shared_art = { pass: !shared.length, reasons: shared.slice(0, 3), fix: null };
    if (shared.length) { g.pass = false; if (!g.failed.includes('popup_shared_art')) g.failed.push('popup_shared_art'); }
  }
  // Dec 17 2026 (Rise Bar: the page rejected the corner render's cut-out, 0 of 2 corners were placed, and the empty-corner pop-ups
  // were saved with the run still reading ready). Every step must place BOTH corners. A step missing a corner fails that step's
  // self-QA on its own gate (popup_corners_placed) and is recorded in status.popup_corner_gate, which the gift status reads, so a
  // missing corner surfaces as a real QA failure instead of passing silently. (The corner ladder itself now checks each render
  // against the page cut-out before accepting it: scene-kit cornerCutoutCheck.)
  const missing = steps.map((r, i) => { const live = ((r.qa && r.qa.slots) || []).filter((x) => !x.hidden); return ['tl', 'br'].every((c) => live.some((x) => x.corner === c)) ? null : i + 1; }).filter(Boolean);
  const cornerGate = { pass: missing.length === 0, missing_steps: missing, corners_ok: cornersOk(first.qa), placed: steps.map((r) => ((r.qa && r.qa.slots) || []).filter((x) => !x.hidden).length), rejected: ((first.qa && first.qa.rejected) || []).slice(0, 6) };
  if (!cornerGate.pass) {
    for (const key of Object.keys(popupQa)) {
      const g = popupQa[key];
      g.checks.popup_corners_placed = { pass: false, reasons: ['pop-up step ' + missing.join(', ') + ' is missing a corner product (both top-left and bottom-right are required)'], fix: null };
      g.pass = false; if (!g.failed.includes('popup_corners_placed')) g.failed.push('popup_corners_placed');
    }
    status.notes = status.notes || []; status.notes.push('Pop-up corners missing on step ' + missing.join(', ') + ': no corner render survived the pop-up cut-out.');
  }
  status.popup_corner_gate = cornerGate;
  status.slots.popup = { library: { remedy, corners_ok: cornersOk(first.qa), step_corners: stepCorners, tries: tries.length, pop: k.pop,
    // v265 shared-art record per step (test-asserted): the corner image + its rect in both corners
    corner: steps.map((r) => ((r.qa && r.qa.slots) || []).filter((x) => !x.hidden).map((x) => ({ corner: x.corner, id: x.id, rect: x.rect }))) }, self_qa: popupQa };
  await env.KV.put(KEY(run, 'status'), JSON.stringify(status), TTL);
  return { resumed: false };
}
