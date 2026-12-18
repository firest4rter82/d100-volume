import { emailStructure } from './replace-qa.js';
import { checkEmail as registryCheck, giftPageTint, checkGiftPage } from './rule-registry.js';
import { vividBrandColour } from './accent-read.js';
import { badBlurbs } from './product-copy.js';
import { heroMatchStatus } from './hero-match.js';
import { heroSeamReasons, HERO_SEAM_SAFE_MAX, HERO_SEAM_SAFE_MEAN } from './hero-safe.js';
import { offerPatterns, angleAudit } from './campaign-copy.js';
// Worker self-QA (the owner t335u/t336u): the Worker checks every email and pop-up step itself and gates the output. Code checks
// only (no model cost); the cheap vision review stays advisory. Six gates:
//   mobile_overflow   copy cut off / running past the email edges on mobile (after the runtime's own font shrink)
//   off_palette       solid section colours that are not brand SITE colours
//   contrast          buttons, code chips, footer social icons (after the runtime's own contrast fallback)
//   copy_on_product   hero copy / chip / CTA overlapping the product in the hero photo
//   broken_images     images that did not load (img tags and CSS background tiles)
//   baked_text_image  hero photo that is a banner / collage / has baked-in text (catalogue flags + filename rules)
// Each gate names a code fix (smaller type, swap the photo, contrast fallback). The loop applies the fix and re-renders that
// one email, at most MAX_QA_RETRIES extra rounds. Only gates still failing after the retries are surfaced as unresolved.
import { identityIssues } from './qa-identity.js';
import { isBanned } from '../../assets/catalogue-adapter.js';
import { giftLockupTreatment, giftHeaderLogoRec, GIFT_LOGO_MIN } from '../../logo-contrast.js';
import { priceSane, catalogMedian, priceOf, NOT_FEATURABLE, isAiImageUrl } from '../../catalog-guard.js';

const stemQ = (u) => decodeURIComponent(String(u || '').split('?')[0].split('/').pop() || '').toLowerCase();
export function isBadUrl(cat, u) {
  if (!u) return false;
  const f = stemQ(u);
  if (isBanned(cat, u)) return true; // vision labels (adapter), no file names
  return !!(cat && cat.bad_images && cat.bad_images.has(f));
}
function sectionImages(plan) {
  const out = [];
  const walk = (o, path) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) { o.forEach((x, i) => walk(x, path)); return; }
    for (const [k, v] of Object.entries(o)) {
      if ((k === 'image' || k === 'photo') && typeof v === 'string' && v) out.push({ url: v, where: path || o.type || 'section' });
      else if (typeof v === 'object') walk(v, o.type || path);
    }
  };
  walk((plan && plan.sections) || [], '');
  return out;
}

export const MAX_QA_RETRIES = 2;
// t381u: a hero that fails the seam / whole-product gates may take up to 4 more rounds, one ladder rung each
export const HERO_SEAM_MAX = HERO_SEAM_SAFE_MAX;
export const HERO_SEAM_MEAN = HERO_SEAM_SAFE_MEAN;
// t56 (Graza Dec 10): gates a re-render cannot change (the catalogue has no packshot for that product, a name or price the catalogue
// does not have, a section colour the brand kit does not have) get at most FUTILE_RETRY_CAP retries; after that the loop stops and the
// email is surfaced on the dashboard as "needs a look" instead of re-rendering 6-7 times and shipping quietly.
export const RERENDER_FUTILE = ['product_image_match', 'product_identity', 'product_price', 'off_palette', 'campaign_offer', 'hero_gap']; // t57 v225: hero_gap capped at 2 retries
export const FUTILE_RETRY_CAP = 2;
// track = { gate: { n, sig } } (mutated). Returns { stuck, live }: stuck = futile gates that already failed on the first render and
// FUTILE_RETRY_CAP retries; live = the failed gates code may still fix.
export function trackStuck(track, gates) {
  const failed = (gates && gates.failed) || [];
  for (const g of Object.keys(track)) if (!failed.includes(g)) delete track[g];
  for (const g of failed) {
    const sig = gateSig(gates, g);
    const t = track[g] || (track[g] = { n: 0, same: 0, sig: null });
    t.same = t.sig === sig ? t.same + 1 : 1; t.sig = sig; t.n++;
  }
  // t468u (the owner t466u): a gate that fails the SAME way twice in a row (identical reasons after a fix was applied) made no progress: stop
  // retrying it and ship the best render so far (welcome-8 for Joe Coffee re-rendered 4 times on one price collision and the last resort
  // shortened every button to "Shop now"). Hero gates walk their own photo ladder (capped by HERO_MAX_STEPS); mobile overflow has a
  // second, stronger step, so it stops on the third identical failure.
  const noProgress = failed.filter((g) => !HERO_GATES.includes(g) && track[g].same >= (SAME_FAIL_LIMIT[g] || SAME_FAIL_STOP));
  const stuck = failed.filter((g) => (RERENDER_FUTILE.includes(g) && track[g].n > FUTILE_RETRY_CAP) || noProgress.includes(g));
  return { stuck, live: failed.filter((g) => !stuck.includes(g)), no_progress: noProgress };
}
export const SAME_FAIL_STOP = 2;
export const SAME_FAIL_LIMIT = { mobile_overflow: 3 };
// the failure signature of a gate: its reasons with measured pixel amounts removed ("by 4px" / "(2px apart)"), so a fix that only nudges
// a collision by a pixel still counts as "failed the same way"
export function gateSig(gates, g) {
  const rs = (((gates && gates.checks) || {})[g] || {}).reasons || [];
  return JSON.stringify(rs.map((r) => String(r).replace(/\s*by -?\d+(?:\.\d+)?px/g, '').replace(/\s*\(\d+(?:\.\d+)?px apart\)/g, '').replace(/-?\d+(?:\.\d+)?px/g, 'Npx').trim()).sort());
}
export const HERO_GATES = ['hero_seam', 'hero_product_visible', 'hero_product_match'];
export const GATES = ['mobile_overflow', 'off_palette', 'contrast', 'logo_contrast', 'markup_text', 'split_words', 'blurb_quality', 'copy_on_product', 'broken_images', 'baked_text_image', 'low_res_image', 'campaign_offer', 'step_image', 'campaign_body_on_angle', 'product_names', 'hero_product_visible', 'hero_gap', 'product_image_match', 'product_price', 'section_spacing', 'footer_caption', 'text_collision', 'transition_solid', 'card_alignment', 'hero_seam', 'hero_product_match', 'product_identity', 'image_ground', 'button_wrap', 'email_structure', 'hero_image', 'hero_muse_only', 'button_style', 'logo_once', 'footer_wordmark', 'headline_complete', 'review_image', 'review_image_match', 'opener_bar', 'bg_run', 'card_pack', 'divider_drop'];
// t57 v260: the rule-registry rules, run on the FINAL HTML of every round as blocking gates (rule-registry.js)
export const REGISTRY_GATES = { 'HERO-IMAGE': 'hero_image', 'HERO-MUSE-ONLY': 'hero_muse_only', 'BUTTON-STYLE': 'button_style', 'LOGO-ONCE': 'logo_once', 'FOOTER-WORDMARK': 'footer_wordmark', 'HEADLINE-COMPLETE': 'headline_complete', 'REV-IMG': 'review_image', 'REV-IMG-MATCH': 'review_image_match', 'OPENER-BAR': 'opener_bar', 'BG-RUN': 'bg_run', 'CARD-PACK': 'card_pack', 'DIVIDER-DROP': 'divider_drop' };

const fileName = (u) => String(u || '').split('?')[0].split('/').pop() || '';

function catalogueImage(cat, id, url) {
  const all = [
    ...(cat.lifestyle || []),
    ...(cat.products || []).flatMap((p) => (p.photos || []).map((ph) => ({ ...ph, product: p.id }))),
    ...(cat.founder ? [cat.founder] : []),
  ];
  const stem = (u) => String(u || '').split('?')[0];
  return all.find((x) => id && x.id === id) || all.find((x) => url && stem(x.url) === stem(url)) || null;
}

// hero: the plan's hero section (may be absent: W2/W8 founder portrait heroes are still heroes)
export function evaluateEmailGates({ slot, plan, cat, dAudit, mAudit, dLib, mLib, heroBand, html = '', offer = null, gift = null }) {
  const checks = {};
  const set = (gate, fails, fix) => { checks[gate] = { pass: !fails.length, reasons: fails.slice(0, 4).map(String), fix: fails.length ? fix : null }; };

  // 1. mobile overflow / cut-off
  const mob = (mLib && mLib.mobile_fit) || (dLib && dLib.mobile_fit) || null;
  const mOver = [];
  if (mob) mOver.push(...(mob.overflow || []).map((x) => `mobile overflow: ${x}`));
  const mb = (mAudit && mAudit.blocking) || {};
  for (const k of ['overflow', 'offCanvas', 'clipped']) for (const x of mb[k] || []) mOver.push(`mobile ${k}: ${x}`);
  set('mobile_overflow', [...new Set(mOver)], 'smaller_mobile_type');

  // 2. off-palette section colours
  const off = [...(((dLib && dLib.self) || {}).off_palette || []), ...(((mLib && mLib.self) || {}).off_palette || [])];
  set('off_palette', [...new Set(off)], 'none');

  // 3. contrast: buttons, code chips, footer icons (runtime reports what its own fallback could not fix)
  const con = [...(((dLib && dLib.self) || {}).contrast || []), ...(((mLib && mLib.self) || {}).contrast || [])];
  set('contrast', [...new Set(con)], 'contrast_fallback');

  // 3b. logo contrast (t343u): every logo must read on the band it sits on (>= 3:1) after the runtime's logo treatment
  const lgf = [];
  for (const [view, lq] of [['desktop', dLib], ['mobile', mLib]]) {
    for (const x of (lq && lq.logos) || []) {
      if (!x) continue;
      // t386u: measured on the rendered logo (alpha-weighted ink vs the band it sits on). A logo that renders as a filled block, or
      // that did not load, also fails (the in-page runtime already keyed out a flat ground and walked the as-stored -> white ->
      // dark -> plate ladder; what is left here is what it could not resolve).
      if (x.solid) lgf.push(`${view}: logo in ${x.where} renders as a solid block (${x.decision})`);
      else if (typeof x.contrast === 'number' && x.contrast < 3) lgf.push(`${view}: logo in ${x.where} on ${x.bg} is ${x.contrast}:1 (${x.decision})`);
    }
  }
  // t394u: gift-page header logo (Brand × YOUR_AGENCY_NAME pill) is the same gate. Render already applies a contrasting
  // pill/plate when ink vs surface is too low; findings here are what that treatment could not resolve.
  for (const x of (gift && gift.logos) || []) {
    if (!x) continue;
    if (x.solid) lgf.push(`gift: logo in ${x.where} renders as a solid block (${x.decision})`);
    else if (typeof x.contrast === 'number' && x.contrast < 3) lgf.push(`gift: logo in ${x.where} on ${x.bg} is ${x.contrast}:1 (${x.decision})`);
  }
  set('logo_contrast', [...new Set(lgf)], 'logo_contrast_fallback');

  // 3c. markup_text (t386u): no visible copy may carry markup (tags, &nbsp;, {{ }}, data-...). The page runtime cleans every text
  // node in place and reports what it found; anything still markup-like after that fails, and the loop scrubs the plan itself.
  const mkf = []; let mkFound = 0;
  for (const [view, lq] of [['desktop', dLib], ['mobile', mLib]]) {
    const m = lq && lq.markup;
    if (!m) continue;
    mkFound += (m.found || []).length;
    for (const x of m.remaining || []) mkf.push(`${view}: visible markup in copy "${String(x).slice(0, 50)}"`);
    if (m.error) mkf.push(`${view}: markup scan failed (${m.error})`);
  }
  set('markup_text', [...new Set(mkf)], 'scrub_text');
  if (checks.markup_text) checks.markup_text.cleaned = mkFound;

  // 3d. split_words (t389u): a letter detached from its word ("n iacinamide", "Ve rsatile"), a space before punctuation, a double space or a missing
  // space after a comma never shows in visible copy. The page runtime repairs every text node and reports what it found; the loop repairs the
  // plan source (the assembled HTML is repaired too, so a finding here means a source the assembler did not cover).
  const swf = []; let swFound = 0;
  for (const [view, lq] of [['desktop', dLib], ['mobile', mLib]]) {
    const sp = lq && lq.spacing; if (!sp) continue;
    swFound += (sp.found || []).length;
    for (const x of sp.found || []) swf.push(`${view}: stray spacing in "${String(x).slice(0, 50)}"`);
  }
  set('split_words', [...new Set(swf)], 'repair_spacing');
  if (checks.split_words) checks.split_words.found = swFound;

  // 3e. blurb_quality (t389u): a product description is a real descriptive sentence about that product (what it does, its benefits), never a
  // bare question, a headline or an all-caps marketing line ("STRUGGLING WITH NATURAL DEODORANT?" was Kaia W2's blurb).
  set('blurb_quality', badBlurbs(plan).map((b) => `${b.item.name}: blurb is ${b.why} ("${String(b.item.blurb).slice(0, 40)}")`), 'rewrite_blurbs');

  // 4. hero copy overlapping the product
  const ov = [];
  for (const [view, lq] of [['desktop', dLib], ['mobile', mLib]]) {
    const ho = lq && lq.hero_overlap;
    if (ho && ho.overlap) ov.push(`${view}: hero copy/CTA overlaps the product (${(ho.overlapping || []).join(', ')})`);
  }
  set('copy_on_product', ov, 'hero_show_product_lower');

  // 5. broken / missing images
  const br = [];
  for (const [view, a, lq] of [['desktop', dAudit, dLib], ['mobile', mAudit, mLib]]) {
    for (const x of ((a && a.blocking) || {}).brokenImgs || []) br.push(`${view}: broken image ${String(x).slice(-50)}`);
    for (const x of (lq && lq.images) || []) br.push(`${view}: ${x}`);
  }
  set('broken_images', [...new Set(br)], 'swap_photo');

  // 6. baked-in text / banner / collage hero
  const baked = [];
  const hero = ((plan && plan.sections) || []).find((s) => s.type === 'hero');
  if (hero && hero.image && !/^(AI|EXT)-/.test(String(hero.image_id || ''))) {
    const img = catalogueImage(cat || {}, hero.image_id, hero.image);
    const f = fileName(hero.image);
    if (isBanned(cat, hero.image)) baked.push(`hero ${hero.image_id || ''} filename indicates baked-in text / label panel (${f.slice(0, 40)})`);
    else if (img && (img.kind === 'junk' || img.kind === 'text-image' || img.banner || img.collage || img.text === true)) baked.push(`hero ${hero.image_id || ''} flagged banner/collage/baked text`);
    else if (cat && cat.bad_images && cat.bad_images.has(stemQ(hero.image))) baked.push(`hero ${hero.image_id || ''} was excluded by image classification (${f.slice(0, 40)})`);
  }
  // product cards / other image slots: label panels and infographics are not product photos (t348u)
  for (const im of sectionImages(plan)) {
    if (hero && im.url === hero.image) continue;
    if (/\/a\/img_[a-z0-9]+/.test(im.url)) continue; // t471u: our own uploaded asset (the founder / prospect portrait) is never a label panel
    if (isBadUrl(cat, im.url)) baked.push(`${im.where}: image is a label panel / infographic (${stemQ(im.url).slice(0, 40)})`);
  }
  const hb = heroBand && heroBand[slot];
  if (hb && /^ai-/.test(String(hb.path || ''))) checks.ai_hero = { pass: true, reasons: [`AI image used for hero (${hb.path}), flagged`], fix: null, flag: true };
  set('baked_text_image', baked, 'swap_photo');

  // 7. low-resolution images (t351u): natural width < 1.2x the display width on desktop or mobile
  const lr = [];
  for (const [view, lq] of [['desktop', dLib], ['mobile', mLib]]) for (const x of (lq && lq.lowres) || []) lr.push(`${view}: ${x.where} image ${x.natural}px shown at ${x.shown}px (${x.ratio}x)${x.hero ? ' [hero]' : ''}`);
  set('low_res_image', [...new Set(lr)], 'swap_photo');

  // 8. campaigns never mention the welcome offer (t355u): its percent / amount, its code, "use code", "first order"
  const co = [];
  if (/^campaign-/.test(String(slot || '')) && html && offer) {
    const text = String(html).replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
    for (const re of offerPatterns(offer)) { const m = text.match(re); if (m) co.push(`campaign mentions the welcome offer: "${text.slice(Math.max(0, m.index - 30), m.index + 40).trim()}"`); }
  }
  set('campaign_offer', [...new Set(co)], 'strip_offer');

  // 9. no product image inside a step / how-it-works section (t358u): steps are text-only, centred, equal height. Any <img>
  // between a steps section's marker and the next section marker fails the email (all emails, welcome included).
  const si = [];
  if (html) {
    const h = String(html); const re = /data-sec="steps"/g; let m;
    while ((m = re.exec(h))) {
      const nxt = h.indexOf('data-sec="', m.index + 12);
      const chunk = h.slice(m.index, nxt < 0 ? h.length : nxt);
      if (/<img\b/i.test(chunk)) si.push('an image sits inside a step section (steps must be text only)');
    }
  }
  set('step_image', [...new Set(si)], 'strip_step_images');

  // 10. campaign body on angle (t358u): every section below the hero is about the campaign's theme and angle. The writer already
  // retried the off-angle sections once; whatever is still generic is surfaced here (no model call in the gate).
  const oa = [];
  if (/^campaign-/.test(String(slot || '')) && plan && plan.campaign) {
    const au = angleAudit(plan, cat || {});
    if ((plan.campaign.copy || '') !== 'deepseek') oa.push('campaign kept the welcome copy (DeepSeek copy unavailable)');
    for (const f of au.failing) oa.push(`section ${f.type}${f.header ? ' "' + f.header + '"' : ''} is not about the angle`);
  }
  set('campaign_body_on_angle', [...new Set(oa)], 'rewrite_body');

  // 8. t371u product names: one size across the email, never overlapping the product image
  const pn = [];
  for (const [view, lq] of [['desktop', dLib], ['mobile', mLib]]) {
    const nm = lq && lq.names; if (!nm || nm.error) continue;
    for (const x of nm.overlap || []) pn.push(`${view}: product name "${x}" overlaps its image`);
    if ((nm.sizes || []).length > 1) pn.push(`${view}: product names use ${nm.sizes.length} different sizes (${nm.sizes.join(', ')}px)`);
  }
  set('product_names', [...new Set(pn)], 'smaller_product_names');

  // 9. t371u hero: the whole product visible, clear of the CTA, fade never over the product
  const hv = [];
  for (const [view, lq] of [['desktop', dLib], ['mobile', mLib]]) {
    const hf = lq && lq.hero_fit; if (!hf || !hf.after) continue;
    if (hf.after.cropped_top) hv.push(`${view}: top of the hero product is cropped`);
    if (hf.after.cropped_bottom) hv.push(`${view}: bottom of the hero product is cropped`);
    if (hf.after.gap_cta_px < 14) hv.push(`${view}: CTA sits ${hf.after.gap_cta_px}px above the hero product (needs clear space)`);
    if ((hf.fade_overlap_px || 0) > 4) hv.push(`${view}: band fade covers the top of the hero product (${hf.fade_overlap_px}px)`);
    if (hf.src_cut_bottom && (hf.span_pct || 0) >= 80) hv.push(`${view}: the photo is a tight crop and cuts off the bottom of the hero product`);
    if (hf.src_cut_top && hf.edge_sampled) hv.push(`${view}: the hero product is cut off by the photo's top edge`);
  }
  set('hero_product_visible', [...new Set(hv)], 'swap_hero_photo');

  // 9b. t381u hero seam: the band must continue the photo's top edge with no visible block. Measured in the page (12 chunks across
  // the photo's top strip vs the band colour). A real, even photo edge (studio white, soft gradient) measures under ~30; a skin close-up
  // or a flat-lay with props under a flat band measures 100+. Escalates down the hero ladder until it passes.
  const hsm = [];
  // t397u: strict limits (edge-sampled joins stricter still), judged at BOTH widths
  for (const [view, lq] of [['desktop', dLib], ['mobile', mLib]]) {
    const q = lq && lq.hero_seam && !lq.hero_seam.error ? lq.hero_seam : null;
    if (q) hsm.push(...heroSeamReasons(q).map((x) => `${view}: ${x}`));
  }
  set('hero_seam', hsm, 'hero_ladder');

  // 9b2. t397u hero empty-gap cap: ground above / below the hero product stays proportional (the page trims it; what it cannot trim fails here)
  const hg = [];
  for (const [view, lq] of [['desktop', dLib], ['mobile', mLib]]) {
    const q = lq && lq.hero_gap; if (!q || q.error || q.top == null) continue;
    if (q.top > q.cap_top + 56) hg.push(`${view}: ${q.top}px of empty ground between the CTA and the hero product (cap ${q.cap_top}px)`);
    if (q.bottom > q.cap_bottom + 56) hg.push(`${view}: ${q.bottom}px of empty ground under the hero product (cap ${q.cap_bottom}px)`);
  }
  set('hero_gap', hg, 'trim_hero_gap');

  // 9c. t380u hero <-> featured product match: the hero photo is tied (by product ID, then category) to the product the email / campaign
  // features. Winter Lip Rescue used a hair photo: the pool ignored product association. Fails when the hero is a different product's or
  // an unassociated photo while a matching photo exists; passes (flagged) only when the catalogue has no photo of that product / category.
  const hpm = [];
  const hms = heroMatchStatus(plan, cat, heroBand && heroBand[slot]);
  if (hms.applies && !hms.ok) hpm.push(`hero photo ${hms.photo} is ${hms.tier < 0 ? 'tied to a different product / category' : hms.tier === 1 && hms.strict ? "another product's photo (same category only)" : 'not tied to any product'}, but this email features ${hms.featured.join(', ') || (hms.keys.primary || []).join('/')}${hms.product ? ' (campaign product ' + hms.product + ')' : ''} and a photo of that product exists`);
  set('hero_product_match', hpm, 'hero_ladder');
  if (hms.applies) { checks.hero_product_match.tier = hms.tier; checks.hero_product_match.min = hms.min; checks.hero_product_match.featured = hms.featured; if (hms.product) checks.hero_product_match.product = hms.product; if (hms.flag) checks.hero_product_match.flag = hms.flag; }

  // 10. t371u product cards show the product's own studio image (no collage / lifestyle scene while a packshot exists)
  const pim = []; const badPids = [];
  for (const [view, lq] of [['desktop', dLib], ['mobile', mLib]]) {
    for (const t of (lq && lq.tile_checks) || []) {
      if (t.split) { pim.push(`${view}: "${t.name}" image is a split / two-in-one photo (${t.src})`); badPids.push(t.pid); }
      else if (!t.studio) { pim.push(`${view}: "${t.name}" shows a lifestyle / person / cropped scene, not a whole product packshot (${t.src})`); badPids.push(t.pid); }
      else if (t.cut) { pim.push(`${view}: "${t.name}" product is cropped in its tile (${t.src})`); badPids.push(t.pid); }
    }
  }
  // t408u: when the pre-flight found no clean packshot anywhere in the catalogue, swapping cannot help: advisory, no re-renders
  if (plan && plan.qa_packshots_none) { set('product_image_match', [], null); checks.product_image_match.advisory = [...new Set(pim)].slice(0, 4); }
  else set('product_image_match', [...new Set(pim)], 'swap_product');
  if (checks.product_image_match) checks.product_image_match.bad = [...new Set(badPids.filter(Boolean))];

  // 11. t371u prices: never show a price that is not believable for this brand (cents-as-dollars, hidden wholesale cases, $0 / custom)
  const median = catalogMedian(cat.products || []);
  const prc = []; const badPrice = [];
  const items = [];
  const walkItems = (o) => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) { o.forEach(walkItems); return; } if (o.product && o.name && 'price' in o) items.push(o); for (const v of Object.values(o)) if (typeof v === 'object') walkItems(v); };
  walkItems((plan && plan.sections) || []);
  for (const it of items) {
    const n = priceOf({ price: it.price });
    if (it.price === '' || it.price == null) continue;
    if (!priceSane(n, median) || NOT_FEATURABLE.test(String(it.name || ''))) { prc.push(`"${it.name}" price $${it.price} is not believable for this brand (median $${Math.round(median)})`); badPrice.push(it.product); }
    else if (isAiImageUrl(it.image)) { prc.push(`"${it.name}" uses an AI-generated store image`); badPrice.push(it.product); }
  }
  set('product_price', [...new Set(prc)], 'swap_product');
  if (checks.product_price) checks.product_price.bad = [...new Set(badPrice)];

  // 12. t371u section spacing: every colour change between body sections has a transition, first product row has top padding
  const sp = [];
  for (const [view, lq] of [['desktop', dLib], ['mobile', mLib]]) {
    const q = lq && lq.spacing; if (!q || q.error) continue;
    for (const x of q.flat || []) sp.push(`${view}: ${x}`);
    for (const x of q.tight || []) sp.push(`${view}: ${x}`);
  }
  set('section_spacing', [...new Set(sp)], 'spacing_pad');

  // 13. t371u footer: the logo leads, the ICP tagline is a small caption
  const fc = [];
  for (const [view, lq] of [['desktop', dLib], ['mobile', mLib]]) {
    const f = lq && lq.footer; if (!f || f.tagline_px == null) continue;
    if (f.tagline_px > 14) fc.push(`${view}: footer tagline is ${f.tagline_px}px (must be a small caption, 14px max)`);
    if (f.logo_h && f.logo_h < 28) fc.push(`${view}: footer logo only ${f.logo_h}px tall`);
  }
  set('footer_caption', [...new Set(fc)], 'none');

  // 14. t373u text collision: no text line overlaps, touches or runs under another block / an image / its section edge, on desktop
  //     (600px) and mobile. The page runtime already tried an in-page fix; only what is still colliding fails the gate.
  const tc = [];
  for (const [view, lq] of [['desktop', dLib], ['mobile', mLib]]) {
    const q = lq && lq.collisions; if (!q || q.error) continue;
    for (const x of q.remaining || []) tc.push(`${view}: ${x}`);
  }
  set('text_collision', [...new Set(tc)], 'text_gap');

  // 15. t373u transitions: every curved transition renders ONE solid colour (no layered second band / gradient)
  const ts = [];
  for (const [view, lq] of [['desktop', dLib], ['mobile', mLib]]) {
    const q = lq && lq.transitions; if (!q) continue;
    for (const x of q.multi || []) ts.push(`${view}: ${x}`);
    for (const x of q.low_contrast || []) ts.push(`${view}: ${x}`);
  }
  set('transition_solid', [...new Set(ts)], ts.some((x) => /contrast|barely|invisible|same colour/.test(x)) && !ts.some((x) => /fill colours|gradient/.test(x)) ? 'dark_transition' : 'solid_transition');

  // 16. t375u step / card groups: equal width and height, titles on one size and one line, descriptions starting on one line
  const cg = [];
  for (const [view, lq] of [['desktop', dLib], ['mobile', mLib]]) {
    const q = lq && lq.cards; if (!q) continue;
    for (const x of q.issues || []) cg.push(`${view}: ${x}`);
  }
  set('card_alignment', [...new Set(cg)], 'card_align');

  // t407u product identity: every card shows its own product's photo, name and price (exact, from catalogue ids)
  set('product_identity', identityIssues(plan, cat), 'identity_repair');
  // t407u image ground: the page blends / frames packshots whose ground differs from the section; only a runtime error fails here
  const ige = [];
  for (const [view, lq] of [['desktop', dLib], ['mobile', mLib]]) { const q = lq && lq.image_ground; if (q && q.error) ige.push(`${view}: image ground check failed (${String(q.error).slice(0, 80)})`); }
  set('image_ground', ige, null);

  // t57 v259 (audit #6): a button label that still wraps / overflows after the in-page fit pass (page.js qa.btn_fit) is a blocking gate
  const bw = [];
  for (const [view, lq] of [['desktop', dLib], ['mobile', mLib]]) for (const b of (lq && lq.btn_fit) || []) if (b && b.still_over) bw.push(view + ': button "' + String(b.to || b.from || '').slice(0, 40) + '" still wraps or overflows its box');
  set('button_wrap', [...new Set(bw)], 'cta_short');
  // t57 v259 (the owner t596u): the final structural check: hero, a real complete body, footer, no empty section (replace-qa.js)
  if (html) { const es = emailStructure(html); set('email_structure', es.issues, 'replace_section'); }
  if (html) { try { const rr = registryCheck(html, { slot, plan, scenes: (cat && cat.hero_ready) ? new Set([...cat.hero_ready].filter((x) => !(cat.card_own_ok && cat.card_own_ok.has(x)))) : null, brand: (cat && cat.brand) || '' }); for (const [rid, g] of Object.entries(REGISTRY_GATES)) if (rr[rid]) set(g, rr[rid].issues, 'registry:' + rid); } catch (e) { } }
  const failed = GATES.filter((g) => checks[g] && !checks[g].pass);
  return { pass: failed.length === 0, failed, checks };
}

// t394u: logo_contrast for the gift-page header, from theme.logo_meta (no screenshot). Auto-fix is apply the
// treatment at render time; this reports the contrast AFTER that treatment so a wash-out cannot ship.
export function evaluateGiftPageGates({ theme } = {}) {
  const t = theme || {};
  const treatment = giftLockupTreatment(t.logo_meta, t.colors || {});
  const logos = t.logo ? [giftHeaderLogoRec(treatment)] : [];
  const reasons = [];
  for (const x of logos) {
    if (x.solid) reasons.push(`gift: logo in ${x.where} renders as a solid block (${x.decision})`);
    else if (typeof x.contrast === 'number' && x.contrast > 0 && x.contrast < GIFT_LOGO_MIN) reasons.push(`gift: logo in ${x.where} on ${x.bg} is ${x.contrast}:1 (${x.decision})`);
  }
  // v256: a plate is the last-resort treatment (src/logo-rules.js): a NOTE on the dashboard, never a failure
  const notes = treatment && treatment.plate ? ['gift: logo plate used as a last resort (' + treatment.decision + ')'] : [];
  // t57 v260 (rule PAGE-COLOUR): the page's resolved colours (after the brand tint render.js applies) are never bland white
  let page = null;
  try { const c0 = t.colors || {}; const tint = giftPageTint(c0, t.brand_palette || {}); const pop = vividBrandColour(c0, t.brand_palette || {}) || c0.accent;
    page = checkGiftPage({ bg: tint ? tint.background : c0.background, band: tint ? tint.surface : c0.surface, text: c0.text, accent: pop })['PAGE-COLOUR']; } catch (e) { }
  const failed = [...(reasons.length ? ['logo_contrast'] : []), ...(page && !page.pass ? ['page_colour'] : [])];
  return { failed, checks: { logo_contrast: { pass: !reasons.length, reasons, notes, fix: 'logo_contrast_fallback' }, ...(page ? { page_colour: { pass: page.pass, reasons: page.issues, fix: page.pass ? null : 'brand_tint' } } : {}) }, logos, treatment, notes };
}

export function evaluatePopupGates({ qa, audit, catalogueProducts = null }) {
  const checks = {};
  const set = (gate, fails, fix) => { checks[gate] = { pass: !fails.length, reasons: fails.slice(0, 4).map(String), fix: fails.length ? fix : null }; };
  const slots = (qa && qa.slots) || [];
  const corner = [];
  if (!qa) corner.push('corner product check did not run (pop-up runtime did not report)');
  else if (!['tl', 'br'].every((c) => slots.some((x) => x.corner === c))) { // v264: the ONE shared AI render in BOTH corners (tl + br)
    const why = (qa.rejected || []).map((r) => `${r.id}: ${r.why}`).slice(0, 4).join('; ');
    corner.push(`corner product missing: ${slots.length} of 2 placed (top-left and bottom-right)${why ? ' (candidates rejected: ' + why + ')' : (qa.cands === 0 ? ' (no usable cut-out candidates)' : '')}`);
  }
  if (qa && +qa.violations > 0) corner.push('corner product touches copy on this step (' + qa.violations + ' overlap' + (qa.violations > 1 ? 's' : '') + ')');
  for (const s of slots) if (s.hidden) corner.push(`${s.corner} corner product hidden (overlapped copy or was clipped)`);
  set('corner_products', corner, 'popup_remedy');
  // t381u: the pop-up must show real example products whenever the catalogue has products (Herbal Gardens: none, every main photo was
  // a styled flat-lay that could not be cut out). A framed-photo fallback inside the page counts as products but is flagged.
  const nProd = catalogueProducts == null ? null : catalogueProducts;
  const noProd = [];
  if (qa && nProd && nProd > 0 && slots.filter((x) => !x.hidden).length === 0) noProd.push(`the pop-up shows no example product although the catalogue has ${nProd}`);
  set('popup_products', noProd, 'popup_fallback');
  // "No thanks, I'd rather pay full price" on ONE line (the owner Dec 15), measured: distinct line boxes of the opt-out text
  const ol = qa && qa.diag && qa.diag.optout_lines;
  set('optout_one_line', typeof ol === 'number' && ol > 1 ? ['opt-out text wraps onto ' + ol + ' lines'] : [], 'none');
  const b = (audit && audit.blocking) || {};
  const over = [];
  for (const k of ['overflow', 'offCanvas', 'clipped']) for (const x of b[k] || []) over.push(`${k}: ${x}`);
  set('overflow', [...new Set(over)], 'smaller_type');
  const br = (b.brokenImgs || []).map((x) => `broken image ${String(x).slice(-50)}`);
  set('broken_images', br, 'none');
  const con = ((audit && audit.review) || {}).lowContrast || [];
  set('contrast', con.map((x) => `low contrast: ${x}`), 'contrast_fallback');
  // t373u: no pop-up text line overlaps or crowds another (the pop-up is one fixed 450px frame shown scaled, so the same layout
  // applies at phone and desktop widths)
  const tcol = ((qa && qa.collisions && qa.collisions.remaining) || []).map((x) => `popup: ${x}`);
  set('text_collision', [...new Set(tcol)], 'none');
  // t386u: the pop-up logo is measured on the card's own ground like every email logo (keyed ground, ladder, plate last)
  const plg = [];
  for (const x of (qa && qa.logos) || []) {
    if (!x) continue;
    if (x.solid) plg.push(`popup: logo renders as a solid block (${x.decision})`);
    else if (typeof x.contrast === 'number' && x.contrast < 3) plg.push(`popup: logo on ${x.bg} is ${x.contrast}:1 (${x.decision})`);
  }
  set('logo_contrast', plg, 'logo_contrast_fallback');
  const failed = Object.keys(checks).filter((g) => !checks[g].pass);
  return { pass: failed.length === 0, failed, checks };
}
