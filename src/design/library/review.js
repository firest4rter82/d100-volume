// Cheap vision review (Claude Haiku 5.5 since v252, strict JSON): one call per email per round. It compares the render with the brand's own website
// (the cleaned homepage screenshot captured at scrape time, plus up to 2 product photos as product-page references) AND checks the
// email-quality defect list, with severity. Code applies the fixes; the model never edits HTML.
import { visionJson, toBase64 } from '../../vision.js';

export const BRAND_ROWS = [
  ['BM1', 'colours', 'Do the paper, ink, section grounds and button colour read as the same colour family and accents as the website?'],
  ['BM2', 'type', 'Do the headings and body look like the website type (same feel: condensed caps, serif, rounded...), not a generic default?'],
  ['BM3', 'buttons', 'Does the button look like a button this brand would use (shape: sharp vs rounded, fill, label style in caps)?'],
  ['BM4', 'photo treatment', 'Do the photos look like the brand\'s own photography (light, grade, framing, studio ground), one real photo per slot?'],
  ['BM5', 'spacing', 'Is the spacing and density similar to the website: generous, even, nothing cramped or sparse?'],
];
// t57 v252 (the owner t561u/t568u): Haiku is the email QA. The weight is on the EMAIL itself: copy, buttons fitting through the whole body,
// alignment / centring, nothing shifted, sections real and complete, the logo clean. The hero image check stays LIGHT (fail only when
// clearly bad, wrong or badly placed; small blur or smudged pack text passes). Each defect carries a code fix applied by fixes.js.
export const DEFECTS = [
  ['Q1', 'B', 'Copy reads as real, finished copy everywhere: no stub or placeholder text, no half sentence, no odd or repeated line, no copy that belongs to another product or section'],
  ['E1', 'B', 'No single word alone on the last line of a headline, heading or paragraph (orphan)'],
  ['Q2', 'B', 'Every button in the body fits: label on ONE line, not overflowing, not squeezed or cut, consistent size and placement, centred under its content'],
  ['D2', 'B', 'Side-by-side product card buttons are aligned at the same height'],
  ['Q3', 'B', 'Everything is aligned and centred: headings, copy blocks, cards, images and buttons sit on the centre line or a clean grid; nothing shifted sideways, overlapping or hanging off the edge'],
  ['Q4', 'B', 'Product images show the whole product, not cropped, shifted, stretched, blank or the wrong product for the card'],
  ['Q5', 'B', 'The HERO logo and the FOOTER logo are each clearly visible against the colour behind them (adapted lighter or darker as needed), no box / plate behind them, no white blob, no bleed, not tiny'],
  ['Q6', 'B', 'Every section looks real and complete: no empty card, empty FAQ / review, stray code or widget text, broken image or missing section content'],
  ['E3', 'B', 'No button label wraps onto two lines'],
  ['E5', 'B', 'All text and button labels are easy to read (contrast)'],
  ['F1', 'B', 'All buttons share one colour and style'],
  ['H1', 'B', 'Hero (light check): the hero looks good at first glance, the logo / headline / button are visible, and any hero image is the right product and does not cover the copy. Small blur or smudged pack text is FINE'],
  ['D3', 'M', 'Section headings are centred above centred content'],
  ['G2', 'M', 'Does not look like a generic template'],
];

const SLOT_JOBS = {
  'welcome-1': 'W1 job: the email OPENS with the offer callout and a welcome hero that shows the offer. A promotional welcome is CORRECT for W1; do not ask for a brand story or founder letter here.',
  'welcome-2': 'W2 job: founder letter. The hero portrait should be the real founder photo when the brand has one; do not swap a founder portrait for a product photo. The letter below it is the founder speaking.',
  'welcome-3': 'W3 job: why choose us. A versus card (the brand vs ordinary alternatives, ticks and crosses) is CORRECT here. No SMS/FAQ thread in W3.',
  'welcome-4': "W4 job: how it's made / what's inside. 3 numbered ingredient or process points, each paired with its product, on an ink band is CORRECT here.",
  'welcome-5': 'W5 job: product education on one hero product. A large spotlight product with 3 points is CORRECT here; no founder content.',
  'welcome-6': 'W6 job: social proof. The content is led by what customers say: a featured review, then more reviews each tied to a product, then bestsellers. Reviews high in the email are CORRECT.',
  'welcome-7': 'W7 job: FAQ / objections. A text-message (SMS) thread of questions and answers on a dark band is CORRECT here and belongs only in W7.',
  'welcome-8': 'W8 job: last personal note from the founder; a reminder that the welcome offer is still here is CORRECT. The hero portrait should be the real founder photo when the brand has one.',
};

export function reviewSystem(slot = '') {
  return `You are the creative director at an email agency doing the final QA of one rendered marketing email (Claude Haiku, single pass). Spend your attention on the email body: copy, buttons, alignment, centring and complete sections. Treat the hero image lightly.
Images: 1 = the brand's own website homepage (brand reference). Optional next images = product photos from the brand's product pages. Then the email at desktop width (600px) and at mobile width (390px).
${SLOT_JOBS[slot] ? 'SLOT: ' + SLOT_JOBS[slot] + '\n' : ''}Score two things together, from what you see only:
A) BRAND MATCH rows (pass true/false):
${BRAND_ROWS.map(([id, n, q]) => `- ${id} ${n}: ${q}`).join('\n')}
B) EMAIL-QUALITY defects. Check each; report only real defects a designer would circle:
${DEFECTS.map(([id, sev, q]) => `- ${id} (${sev === 'B' ? 'blocking' : 'minor'}): ${q}`).join('\n')}
For every failed brand-match row or defect give: where (section), evidence (one sentence), and a code fix from this list only:
- button_fit (a button label overflows, wraps or is squeezed: shorten button labels)
- copy_short (card or section copy overflows / crowds: tighten product copy)
- headline_break (add or move a <br> so no word is alone on a line)
- logo_dark / logo_light (the logo is hard to see: make it dark or light; never add a plate)
- text_hero (the hero image is clearly bad, wrong or covers the copy: switch to a text-led hero)
- product_swap (a product image is unfit): give the photo id
- transition_swap (slant vs wave)
- spacing (large empty gap or cramped)
- none
The images after the website are the desktop email in order from top to bottom (slices of one long email), then the mobile email.
Reply JSON only: {"brand_match":[{"id":"BM1","pass":true,"evidence":""}],"defects":[{"id":"B1","severity":"blocking|minor","view":"desktop|mobile|both","where":"","evidence":"","fix":"hero_swap","fix_detail":""}],"keep":[""]}`;
}

export async function reviewEmail(env, { desktopB64, desktopSlices = null, mobileB64, siteRef, productRefs = [], slot, candidates = '', fetchLabel = 'library-review' }) {
  const content = [];
  if (siteRef && siteRef.b64) content.push({ type: 'text', text: 'BRAND WEBSITE (homepage):' }, { type: 'image_url', image_url: { url: `data:${siteRef.mime || 'image/jpeg'};base64,${siteRef.b64}` } });
  productRefs.forEach((r, i) => content.push({ type: 'text', text: `PRODUCT PHOTO ${i + 1}:` }, { type: 'image_url', image_url: { url: `data:${r.mime};base64,${r.b64}` } }));
  const slices = Array.isArray(desktopSlices) && desktopSlices.length ? desktopSlices : [desktopB64];
  slices.forEach((b, i) => content.push({ type: 'text', text: `EMAIL DESKTOP (${slot}) part ${i + 1} of ${slices.length}:` }, { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + b } }));
  content.push({ type: 'text', text: 'EMAIL MOBILE:' }, { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + mobileB64 } });
  if (candidates) content.push({ type: 'text', text: 'CANDIDATES:\n' + candidates });
  const v = await visionJson(env, { system: reviewSystem(slot), content, maxTokens: 1800, timeoutMs: 40000, label: fetchLabel });
  const j = v.json || {};
  const bm = BRAND_ROWS.map(([id, name]) => { const hit = (Array.isArray(j.brand_match) ? j.brand_match : []).find((x) => x && String(x.id).toUpperCase() === id); return { id, name, pass: hit ? hit.pass === true : null, evidence: hit ? String(hit.evidence || '') : (v.json ? 'row missing' : 'no review') }; });
  const defects = (Array.isArray(j.defects) ? j.defects : []).map((d) => ({ id: String(d.id || 'Z1').toUpperCase(), severity: d.severity === 'minor' ? 'minor' : 'blocking', view: d.view || 'desktop', where: String(d.where || ''), evidence: String(d.evidence || ''), fix: String(d.fix || 'none'), fix_detail: String(d.fix_detail || '') }));
  return { ok: !!v.json, model: v.model, cost: v.cost, error: v.error, brand_match: bm, defects, keep: Array.isArray(j.keep) ? j.keep.slice(0, 5) : [], site_used: !!(siteRef && siteRef.b64), product_refs: productRefs.length };
}

// t57 v246: opts.maxBytes skips an image bigger than that (a remote one is refused from its Content-Length before the body is read)
export async function kvImage(env, url, origin = '', opts = {}) {
  const maxBytes = Number(opts && opts.maxBytes) || 0;
  try {
    const abs = url.startsWith('/') ? origin + url : url;
    let buf = null, mime = 'image/jpeg';
    const m = String(url).match(/^\/a\/(img_[a-z0-9]+)$/);
    if (m && env.KV) { const got = await env.KV.getWithMetadata(m[1], { type: 'arrayBuffer' }); if (got && got.value) { if (maxBytes && got.value.byteLength > maxBytes) return null; buf = got.value; mime = got.metadata?.ct || mime; } }
    if (!buf) { const r = await fetch(abs, { signal: AbortSignal.timeout(8000) }); if (!r.ok) return null; mime = (r.headers.get('content-type') || mime).split(';')[0]; if (maxBytes && Number(r.headers.get('content-length')) > maxBytes) { try { await r.body.cancel(); } catch (e) { } return null; } buf = await r.arrayBuffer(); if (maxBytes && buf.byteLength > maxBytes) return null; }
    if (!/^image\/(jpeg|png|webp)$/.test(mime)) return null;
    return { b64: toBase64(new Uint8Array(buf)), mime };
  } catch (e) { return null; }
}
