// t472u (the owner, Joe Coffee original gift): re-render ONE stored email with the current templates, without re-planning it.
// The stored email HTML (design-lib:<run>:<slot>:html) is the exact plan already assembled; the v238 template fixes that are pure markup
// (Email 2 founder-picks card layout, no inset accent on a bordered card, price-badge overlay marker) are applied to it as string
// edits, the page is rendered at desktop + mobile width like the pipeline does, the KV renders are replaced and the slot is re-published.
// No model call. Everything else in the gift stays as it was.
import { withBrowser } from '../../browser.js';
import { renderEmailFrame } from './loop.js';
import { evaluateEmailGates } from './selfqa.js';
import { publishLibrarySlot } from './pipeline-lib.js';
import { packageKindForSlot } from '../../package-preview.js';
import { packageTypeOf } from '../../package-type.js';
import { visualClean } from './visual-clean.js';
import { contentCheckHtml } from './content-qa.js';

const TTL = { expirationTtl: 86400 * 7 };

export function patchStoredHtml(html, contentOpts = {}) {
  let n = 0;
  let out = String(html || '');
  out = out.replace(/<table role="presentation" class="x-offset-card"([^>]*)>/g, (m, a) => {
    let b = a;
    if (!/table-layout/.test(b)) b = b.replace('style="', 'style="table-layout:fixed;');
    b = b.replace(/box-shadow:inset 0 4px 0 #[0-9a-fA-F]{6};?/, '');
    if (b !== a) n++;
    return '<table role="presentation" class="x-offset-card"' + b + '>';
  });
  if (/class="x-offset-card"/.test(out)) out = out.replace(/<td class="stack" width="196" valign="middle" style="padding:/g, () => { n++; return '<td class="stack" width="216" valign="middle" style="width:216px;box-sizing:border-box;padding:'; });
  out = out.replace(/(line-height:70px;" class="sans")>/g, (m, a) => { n++; return a + ' data-overlay="1">'; });
  // t474u-t479u: card outlines off and divider rules, the same deterministic pass every new email gets
  const vc = visualClean(out);
  if (vc.html !== out) n += 1 + vc.divider_notes.length;
  out = vc.html;
  // t479u content half: link / discount-code fixes on the stored HTML (same deterministic check new emails get)
  const cq = contentCheckHtml(out, contentOpts);
  if (cq.html !== out) n += cq.fixes.length;
  out = cq.html;
  return { html: out, changed: n, notes: [...vc.divider_notes, ...cq.fixes], issues: cq.issues };
}

export async function refreshStoredSlot(env, p, run, slot, { dry = false } = {}) {
  const k = (part) => 'design-lib:' + run + ':' + slot + ':' + part;
  const html0 = await env.KV.get(k('html'));
  if (!html0) throw new Error('stored email not found for ' + slot);
  const { html, changed, notes } = patchStoredHtml(html0);
  if (!changed) return { changed: 0, slot };
  const pkgType = packageTypeOf(p);
  const pk = packageKindForSlot(slot, pkgType);
  const r = await withBrowser(env, async (browser) => {
    const page = await browser.newPage();
    try {
      const d = await renderEmailFrame(page, html, 600, 2, { packKind: pk });
      const m = await renderEmailFrame(page, html, 390, 1);
      return { d, m };
    } finally { try { await page.close(); } catch (e) { } }
  });
  let gates = null;
  try {
    const g = evaluateEmailGates({ slot, plan: { sections: [] }, cat: { products: [], lifestyle: [], reviews: [] }, dAudit: r.d.audit, mAudit: r.m.audit, dLib: r.d.libQa, mLib: r.m.libQa, heroBand: null, html, offer: null });
    gates = { text_collision: (g.checks.text_collision || {}).reasons || [], mobile_overflow: (g.checks.mobile_overflow || {}).reasons || [] };
  } catch (e) { gates = { error: String(e && e.message || e).slice(0, 120) }; }
  if (dry) return { changed, slot, gates };
  await env.KV.put(k('desktop'), r.d.png, TTL);
  await env.KV.put(k('mobile'), r.m.png, TTL);
  await env.KV.put(k('html'), html, TTL);
  if (pk && r.d.pack && r.d.pack.png) await env.KV.put('design-lib:' + run + ':package-' + pk, r.d.pack.png, TTL);
  const pub = await publishLibrarySlot(env, run, slot, pkgType);
  return { changed, slot, notes, gates, geometry: (r.d.libQa && r.d.libQa.geometry) || null, url: pub.url, package: pub.packageUrl ? { [pub.pk]: pub.packageUrl } : null };
}
