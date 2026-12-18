import { cleanReviewerName } from '../../review-filter.js';
// Design library sections. Each function returns table rows (<tr>) for a 600px email table.
// Craft is fixed here (spacing, type scale, alignment, the one button); the planner only chooses the variant and fills IDs + copy.
// Gold references: hand-built Ridge W1 (/workspace/handbuilt-ridge-w1) and the Graza welcome flow.
import { capCta, capProductCta, productButton } from './cta-label.js';
import { noArrows } from '../../no-arrows.js';
import { customerPhoto } from './quality-lock.js';
import { esc } from '../../util.js';
import { cleanText, repairSpacing } from '../../text-clean.js';
import { socialIcons } from '../../templates/blocks/footer.js';
import { motifSvg } from './motifs.js';
import { contrast as cRatio } from '../../brand-palette.js';
import { liftLayer } from './copy-blur.js';
// LOGO RULES live in src/logo-rules.js (read the block at the top of that file): same rules for the AI hero here and the gift page
import { pickLogoTreatment, logoSubject, logoCss } from '../../logo-rules.js';

export const absUrl = (u, origin) => !u ? '' : u.startsWith('//') ? 'https:' + u : u.startsWith('/') ? (origin || '') + u : u;
const A = (ctx, u) => esc(absUrl(u, ctx.origin));
const txt = (s) => esc(repairSpacing(cleanText(s)));

// Button on a dark band (W4 steps, W7 SMS thread): when the palette CTA is the same dark ink as the band, the button
// disappears (preview v108 W4/W7). Invert: paper fill, ink label, paper outline. Still one shape and one font.
const lum = (h) => { const v = [1, 3, 5].map((i) => parseInt(String(h).replace('#', '').slice(i - 1, i + 1), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
export const cratio = (a, b) => { try { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); } catch (e) { return 21; } };
// t468u: a button whose label collided (plan.qa_cta_short_labels -> ctx.ctaShortSet) is the only one shortened
const shortKey = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 36);
export const shortCta = (ctx, label) => !!(ctx && ctx.ctaShortSet && (ctx.ctaShortSet.has(shortKey(label)) || ctx.ctaShortSet.has(shortKey(capProductCta(noArrows(label) || '')))));
export function button(ctx, label, href, { align = 'center', on = null } = {}) {
  const k = ctx.k;
  const invert = on && cratio(k.pop, on) < 2.2 && cratio(k.paper, on) >= 3;
  const fill = invert ? k.paper : k.pop, label_c = invert ? k.ink : k.popInk;
  const outline = invert ? k.paper : k.outline;
  const style = `display:inline-block;background:${fill};color:${label_c};${outline ? `border:1.5px solid ${outline};` : ''}border-radius:${k.radius >= 999 ? 999 : k.radius}px;font-family:${k.bodyStack};font-weight:800;font-size:14px;letter-spacing:.12em;text-transform:uppercase;padding:18px 30px;line-height:1.15;min-height:48px;box-sizing:border-box;max-width:300px;white-space:normal;text-align:center;text-decoration:none`;
  return `<a class="btn" data-cta="1"${on === 'runtime' ? ' data-on-band="1"' : ''} data-align="${align}" href="${esc(href || k.site || '#')}" style="${style}">${txt((ctx.ctaShort || shortCta(ctx, label)) ? capCta(noArrows(label) || 'Shop now', 12) : capProductCta(noArrows(label) || 'Shop now'))}</a>`;
}
// Offer-bar code highlight: the button colour only when it reads on the bar (>= 3:1); otherwise the bar's own text colour.
// Ridge: palette CTA is the same deep ink as the bar (#070A09), so the code was invisible (preview v106, 1.0:1).
function codeOn(k, bar) {
  const c = (a, b) => { const L = (h) => { const v = [1, 3, 5].map((i) => parseInt(String(h).replace('#', '').slice(i - 1, i + 1), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }; const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  try { return c(k.pop, bar) >= 3 ? k.pop : k.paper; } catch (e) { return k.paper; }
}

function codeChip(ctx, colour) {
  const code = ctx.k.ob.code;
  if (!code) return '';
  return `<span class="caps" style="font-size:12px;margin-right:12px;">Use code</span><span class="chip" style="display:inline-block;font-family:${ctx.k.bodyStack};font-weight:700;font-size:14px;letter-spacing:.16em;border:1.5px dashed currentColor;padding:8px 16px;color:${colour}">${txt(code)}</span>`;
}

// Logo filter: keep the logo's own stored colours when they read on the ground (>= 3:1); only fall back to a monochrome
// white/black logo when they do not. Never turn a navy logo black on a light band (the owner t327u).
export function logoFilterFor(k, bg, { forceLight = false } = {}) {
  if (forceLight) return 'filter:brightness(0) invert(1);';
  if (k.logoColor && bg) { try { if (cRatio(k.logoColor, bg) >= 3) return ''; } catch (e) { } }
  let light = false; try { light = cRatio('#FFFFFF', bg) >= cRatio('#111111', bg); } catch (e) { }
  return light ? 'filter:brightness(0) invert(1);' : 'filter:brightness(0);';
}
// Logo treatment against the band it sits on (the owner t343u: FN-SIGNED showed a black Ridge logo on the black letterhead).
// Brand's own colour when it reads (>= 3:1), else white on dark bands, black/dark on light bands. The page runtime repeats
// the check on the rendered pixels for every logo, and self-QA gates it.
export function logoBandFilter(k, bg) {
  if (!bg || !ok6(bg)) return '';
  if (k.logoColor && ok6(k.logoColor) && cratio(k.logoColor, bg) >= 3) return '';
  if (k.logoColor && ok6(k.logoColor)) return cratio('#FFFFFF', bg) >= cratio('#111111', bg) ? 'filter:brightness(0) invert(1);' : 'filter:brightness(0);';
  // unknown logo colour: only decide for clearly dark / clearly light bands
  if (cratio('#FFFFFF', bg) >= 7) return 'filter:brightness(0) invert(1);';
  return '';
}
// t414u (the owner: "the logo is too small"): every email / hero logo is at least LOGO_MIN_H tall and may run up to 240px wide
export const LOGO_MIN_H = 60; // t62 (the owner): every header logo is at least 56px visible, 60px set
export const LOGO_MAX_W = 260;
// t61 (the owner t416u): the footer logo is visibly bigger than the footer buttons (buttons <= FOOTER_BTN_MAX_H)
export const FOOTER_LOGO_H = 68, FOOTER_BTN_MAX_H = 44;
export const footerLogo = (ctx, bg, { mb = 24, filter = null } = {}) => ctx.k.logo ? `<img class="flogo" src="${A(ctx, ctx.k.logo)}" alt="${txt(ctx.k.brand)}" style="height:${FOOTER_LOGO_H}px;width:auto;max-width:280px;object-fit:contain;display:block;margin:0 auto ${mb}px;${filter == null ? logoFilterFor(ctx.k, bg) : filter}">` : `<div class="disp logo-word" data-logo-word="1" style="font-size:40px;font-weight:700;line-height:1;letter-spacing:.02em;margin-bottom:${mb}px;">${txt(ctx.k.brand)}</div>`;
const logoImg = (ctx, { h = 40, white = false, mb = 24, bg = null, treat = null } = {}) => (h = Math.max(h, LOGO_MIN_H), ctx.k.logo)
  ? `<img class="logo" src="${A(ctx, ctx.k.logo)}" alt="${txt(ctx.k.brand)}"${treat ? ` data-logo-locked="1" data-logo-treatment="${treat.mode}" data-logo-contrast="${treat.contrast}"${treat.mode === 'plate' ? ' data-logo-plate="1"' : ''}` : ''}${bg ? ` data-logo-bg="${bg}"` : ''} style="height:${h}px;width:auto;max-width:${LOGO_MAX_W}px;margin:0 auto ${mb}px;${treat ? logoCss(treat) : white ? 'filter:brightness(0) invert(1);' : (bg ? logoBandFilter(ctx.k, bg) : (ctx.k.heroLogoFilter || ''))}">`
  : `<div class="disp logo-word" data-logo-word="1" style="font-size:32px;font-weight:700;line-height:1;letter-spacing:.02em;margin:0 auto ${mb}px;">${txt(ctx.k.brand)}</div>`;   // t438u: clean brand-font wordmark, never a black box

// Long, eased fade (the owner t319u: "the gradient should be more gradual"). Short 28px fades read as a hard seam.
export const gradStops = (c, dir = '180deg') => `linear-gradient(${dir},${c} 0%,${c}f2 12%,${c}d9 25%,${c}b3 40%,${c}80 55%,${c}4d 70%,${c}26 82%,${c}0d 92%,${c}00 100%)`;
// Big display headline with the second line in an accent colour (Galvin refs). The accent is only used when it is
// a verified brand colour that reads on the ground (>= 3:1); otherwise the second line keeps the headline colour.
export function accentLine(html, accent) {
  const parts = String(html || '').split(/<br\s*\/?>/i);
  if (!accent || parts.length < 2) return html;
  parts[1] = `<span data-accent="1" style="color:${accent};">${parts[1]}</span>`;
  return parts.join('<br>');
}

// ---------- offer callout (always first) ----------
// Campaign top bar (t355u): same band as the offer bar, but its own short line about the campaign (never the welcome offer)
// t414u (the owner): the top announcement bar always has its OWN colour, clearly different from the hero band under it (never plum on
// plum). barColours picks the first brand colour that is far enough from the next band; the page runtime re-checks against the
// rendered band (photo-sampled bands are only known there) using data-alt-bg / data-alt-fg.
const hexRgb = (h) => { const m = String(h || '').match(/^#([0-9a-f]{6})$/i); return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : null; };
export const colourGap = (a, b) => { const x = hexRgb(a), y = hexRgb(b); return x && y ? Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2]) : 999; };
export const BAND_GAP_MIN = 90;
// v252 (the owner 12:02 PM): a section divider / transition renders only where the two section colours CLEARLY contrast; otherwise none
export const DIVIDER_GAP_MIN = 70, DIVIDER_RATIO_MIN = 1.4;
export const dividerContrastOk = (a, b) => !!(a && b) && /^#[0-9a-f]{6}$/i.test(a) && /^#[0-9a-f]{6}$/i.test(b) && (colourGap(a, b) >= DIVIDER_GAP_MIN || cratio(a, b) >= DIVIDER_RATIO_MIN);
// the owner (Dec 16): a planned divider NEVER drops. When the two grounds are too close for the divider to show, the divider is drawn in a
// contrasting brand tint between them (a ribbon: ground A -> tint -> ground B), so the transition always reads. The tint is the first
// brand colour (pop, sand, tint, accent, ink, or a lighter mix of one with the paper) that clearly contrasts with BOTH grounds; if none
// clears both, the one with the best worst-side contrast.
const tintMix = (a, b, t) => { const x = hexRgb(a), y = hexRgb(b); if (!x || !y) return a; return '#' + x.map((v, i) => Math.round(v * (1 - t) + y[i] * t).toString(16).padStart(2, '0')).join('').toUpperCase(); };
const divScore = (a, b) => Math.min(colourGap(a, b) / DIVIDER_GAP_MIN, cratio(a, b) / DIVIDER_RATIO_MIN) + Math.max(colourGap(a, b) / DIVIDER_GAP_MIN, cratio(a, b) / DIVIDER_RATIO_MIN);
export function dividerTint(k, a, b) {
  const isHex = (c) => /^#[0-9a-f]{6}$/i.test(String(c || ''));
  const base = [k && k.pop, k && k.sand, k && k.tint, k && k.displayAccent, k && k.dominant, k && k.ink].filter(isHex);
  const paper = (k && isHex(k.paper)) ? k.paper : '#FFFFFF';
  // lighter brand tints first (a soft band, not a heavy slab), the full colour last
  const cands = []; for (const c of base) { for (const t of [0.6, 0.35]) cands.push(tintMix(c, paper, t)); cands.push(c); }
  if (!cands.length) cands.push('#111111');
  const uniq = cands.filter((c, i) => cands.findIndex((x) => x.toLowerCase() === c.toLowerCase()) === i);
  const both = uniq.find((c) => dividerContrastOk(a, c) && dividerContrastOk(c, b));
  if (both) return both;
  return uniq.map((c) => [c, Math.min(divScore(a, c), divScore(c, b))]).sort((x, y) => y[1] - x[1])[0][0];
}
const readOn = (k, bg) => [k.ink, k.paper, '#FFFFFF', '#111111'].filter(ok6).sort((a, b) => cratio(b, bg) - cratio(a, bg))[0];
export function barColours(k, next = null) {
  const cands = [k.dominant, k.ink, k.displayAccent, k.pop, k.sand, k.tint, '#111111', k.paper].filter(ok6).filter((c, i, a) => a.indexOf(c) === i);
  const okBar = (c) => !next || (colourGap(c, next) >= BAND_GAP_MIN && cratio(c, next) >= 1.35);
  // t61: never falls back to the hero's own colour: no palette colour contrasts -> near-black on a light hero, white-ish on a dark one
  const fb = next ? (cratio('#111111', next) >= cratio('#FFFFFF', next) ? '#141414' : '#F6F4EF') : '#111111';
  const bg = cands.find((c) => okBar(c) && cratio(readOn(k, c), c) >= 4.5) || cands.find(okBar) || fb;
  const alt = cands.filter((c) => c !== bg && cratio(readOn(k, c), c) >= 4.5);
  return { bg, fg: readOn(k, bg), alts: alt.slice(0, 4).map((c) => `${c}/${readOn(k, c)}`).join(',') };
}
export function heroBandOf(k, plan) {
  const h = ((plan && plan.sections) || []).find((x) => x.type === 'hero');
  if (!h) return k.paper;
  if (h.band) return h.band;
  if (h.framed) return k.sand || k.paper;
  return h.layout && h.layout !== 'H-A' ? (k.paper) : (k.ink);
}
export function campaignBar(ctx, line, next = null) {
  const k = ctx.k;
  const bc = barColours(k, next);
  const obg = bc.bg, ofg = bc.fg;
  const t = String(line || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, 48) || 'New this week';
  return `<tr><td align="center" class="caps" data-sec="callout" data-alt-bg="${bc.alts}" style="background:${obg};color:${ofg};font-size:12px;padding:13px 24px 12px;">${txt(t)}</td></tr>`;
}
export function offerCallout(ctx, next = null) {
  const k = ctx.k, ob = k.ob;
  const bc = barColours(k, next);
  const amt = String(ob.amount || '').toLowerCase();
  // top offer bar = brand ink from the SITE logo/palette (Hiya navy, like its homepage announcement text), text readable
  // top announcement bar = brand dominant SITE colour with the brand ink (Hiya: yellow bar, navy text, t330u); brands without a
  // dominant site colour (Ridge) keep the ink bar.
  const obg = bc.bg, ofg = bc.fg;
  return `<tr><td align="center" class="caps" data-sec="callout" data-alt-bg="${bc.alts}" style="background:${obg};color:${ofg};font-size:12px;padding:13px 24px 12px;">${ob.code ? `Use code <span style="color:${codeOn(k, obg)};">${txt(ob.code)}</span> &middot; ` : ''}${txt(amt)} ${txt(String(ob.tail || '').toLowerCase())}</td></tr>`;
}

// ---------- heroes ----------
// H-A: band with centred copy above a full-width photo. The band colour is sampled from the photo's top edge in the page runtime.
// v263: the hero band WITHOUT an image: the clean copy band an email ships with when no Muse scene is left for it (orchestrate applyNoImage)
// or a non-Muse image was dropped (assemble museOnlyHero). The old image row (sampled band + fade / edge motif + cut-out / pack-shot photo)
// and the framed / white-blend card (heroFramed) only ever showed real photos, so they are gone (zero-blend rule).
export function heroBandPhoto(ctx, s) {
  const k = ctx.k;
  const band = s.band || k.ink;
  const onBand = s.onBand || k.paper;
  return '<tr><td align="center" class="px" id="band" data-sec="hero" data-hero="H-A" data-hero-noimg="1" style="background:' + band + ';color:' + onBand + ';padding:30px 44px 44px;">' +
    logoImg(ctx, { h: 41, mb: 26, bg: band }) +
    (s.kicker ? '<div class="caps kicker" style="opacity:.8;margin-bottom:12px;">' + txt(s.kicker) + '</div>' : '') +
    '<h1 class="h1" data-fit="headline">' + accentLine(s.headline_html || txt(s.headline), s.accent) + '</h1>' +
    (s.sub ? '<p class="body" data-fit="sub" style="max-width:420px;margin:18px auto 20px;">' + txt(s.sub) + '</p>' : '<div style="height:18px"></div>') +
    button(ctx, s.cta, s.href, { on: band, align: 'center' }) +
    '</td></tr>';
}

// t64 (the owner t425u): a generated Nano Banana scene IS the hero: the photo fills the whole hero canvas, a smooth dark scrim at the
// top keeps the logo, eyebrow, headline, sub and Shop Now readable (white type, >= 4.5:1 even over a white photo), and the scene's
// clean headroom (prompted for) sits behind the copy. Never a solid box above a cut-off scene.
export const isAiScene = (u) => /\/design\/library\/aihero\//.test(String(u || ''));
export const SCENE_H = 940; // canvas height: copy block (~520px) on top, the lower ~45-50% is the unobstructed focal product
const ASPECT_R = { '2:3': 1.5, '4:5': 1.25, '3:4': 1.333, '9:16': 1.778, '1:1': 1, '3:2': 0.667, '16:9': 0.5625 };
export const sceneScrim = (fillPx = 0) => `linear-gradient(180deg,rgba(0,0,0,.72) 0%,rgba(0,0,0,.62) ${Math.max(30, Math.round(fillPx + 40))}px,rgba(0,0,0,.50) 36%,rgba(0,0,0,.16) 52%,rgba(0,0,0,0) 60%)`;
// t64 (the owner t426u): a generated scene IS the hero - the photo fills the canvas bottom-anchored at full width, the canvas is taller
// than the photo when needed (the strip above is the scene's own top colour, faded into the photo), so Logo / eyebrow / headline /
// sub / Shop Now sit in the clean top ~55% and the focal product in the lower ~45% never touches the button.
// v255 (the owner 1:50 PM): data-copy-blur marks a scene whose copy zone was blurred IN THE PIXELS (email-safe); copy_lift is an optional, very light
// radial darkening layer, present only when the measured pixels behind the copy would give white text under 4.5:1 (copy-blur.js)
export function heroScene(ctx, s) {
  const k = ctx.k, fill = ok6(s.scene_fill) ? s.scene_fill : '#1C1C1C', img = A(ctx, s.image);
  // t57 v248 (the owner, Taffy C6): the photo is sized from its REAL aspect (measured h/w when known) and the soft edge sits in the fill
  // strip plus at most the photo's top 6% headroom, never 150px down over people's heads
  const r = (Number.isFinite(+s.image_ratio) && +s.image_ratio > 0.3 && +s.image_ratio < 3 ? +s.image_ratio : 0) || ASPECT_R[s.image_aspect] || 1.25, imgH = Math.round(600 * r), fillPx = Math.max(0, SCENE_H - imgH);
  const rgb = hexRgb(fill) || [28, 28, 28], clear = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`;
  const soft = Math.min(56, Math.round(imgH * 0.06));
  const fade = `linear-gradient(180deg,${fill} 0px,${fill} ${Math.max(0, fillPx - 40)}px,${clear} ${fillPx + soft}px)`;
  const sh = 'text-shadow:0 1px 14px rgba(0,0,0,.35);';
  // v256 (the owner 1:56 PM): the logo is judged against the scene's own measured pixels behind it (src/logo-rules.js); no measurement -> the old band-based path
  const zone = Array.isArray(s.logo_zone) && s.logo_zone.length ? s.logo_zone : null;
  const treat = zone && ctx.k.logo ? pickLogoTreatment({ ...logoSubject(ctx.k.logoMeta), bgs: zone }) : null;
  const lift = liftLayer(s.copy_lift); const L = lift ? lift + ',' : ''; const LS = lift ? '100% 100%,' : ''; const LP = lift ? 'center top,' : ''; const LR = lift ? 'no-repeat,' : '';
  return `<tr><td align="center" valign="top" class="px" data-sec="hero" data-hero="H-SCENE" data-scrim="${sceneScrim(fillPx)}"${s.copy_blur ? ' data-copy-blur="1"' : ''}${lift ? ` data-copy-lift="${Number(s.copy_lift).toFixed(2)}"` : ''} data-scene-h="${SCENE_H}" data-img-h="${imgH}" data-ink="${[k.ink, '#111111'].filter(ok6).sort((a, b) => cratio(b, '#FFFFFF') - cratio(a, '#FFFFFF'))[0]}" data-light-logo-filter="${logoBandFilter(k, '#FFFFFF') || (k.logoColor && ok6(k.logoColor) && cratio(k.logoColor, '#FFFFFF') >= 3 ? '' : 'filter:brightness(0);')}" background="${img}" height="${SCENE_H}" style="height:${SCENE_H}px;background-color:${fill};background-image:${sceneScrim(fillPx)},${L}${fade},url('${img}');background-size:100% 100%,${LS}100% 100%,100% auto;background-position:center top,${LP}center top,center bottom;background-repeat:no-repeat,${LR}no-repeat,no-repeat;color:#FFFFFF;padding:30px 44px 0;">
    ${logoImg(ctx, { h: LOGO_MIN_H, mb: 24, bg: '#1C1C1C', treat })}
    ${s.kicker ? `<div class="caps kicker" style="color:#FFFFFF;opacity:.92;margin-bottom:12px;${sh}">${txt(s.kicker)}</div>` : ''}
    <h1 class="h1" data-fit="headline" style="color:#FFFFFF;${sh}">${accentLine(s.headline_html || txt(s.headline), null)}</h1>
    ${s.sub ? `<p class="body" data-fit="sub" style="color:#FFFFFF;max-width:430px;margin:16px auto 22px;${sh}">${txt(s.sub)}</p>` : '<div style="height:20px"></div>'}
    <div class="scene-dark-cta">${button(ctx, s.cta, s.href, { on: '#1C1C1C' })}</div>
    <div class="scene-light-cta" style="display:none;">${button(ctx, s.cta, s.href, { on: '#FFFFFF' })}</div>
  </td></tr>`;
}

export function logoRow(ctx, bg = null) {
  const g = bg || ctx.k.paper;
  return `<tr><td align="center" data-sec="hero" data-hero-logo="1" style="background:${g};padding:24px 0 18px;">${logoImg(ctx, { h: LOGO_MIN_H, mb: 0, bg: g })}</td></tr>`;
}

export function heroPortraitBelow(ctx, s) {
  const k = ctx.k;
  return `<tr><td align="center" class="px" data-sec="hero" data-hero="H-P" style="background:${k.paper};color:${k.ink};padding:34px 44px 26px;">
    ${logoImg(ctx, { h: 44, mb: 22, bg: k.paper })}
    ${s.kicker ? `<div class="caps kicker" style="margin-bottom:12px;">${txt(s.kicker)}</div>` : ''}
    <h1 class="h1" data-fit="headline">${s.headline_html || txt(s.headline)}</h1>
    ${s.sub ? `<p class="body" data-fit="sub" style="max-width:420px;margin:16px auto 18px;">${txt(s.sub)}</p>` : ''}
    ${k.ob.code ? `<div style="margin:0 0 22px;">${codeChip(ctx, k.ink)}</div>` : ''}
    ${button(ctx, s.cta, s.href)}
  </td></tr>
  ${s.image ? `<tr><td style="line-height:0;font-size:0;background:${k.paper};"><img class="fluid" src="${A(ctx, s.image)}" width="600" alt="${txt(s.alt || '')}" style="width:600px;height:${s.image_h || 520}px;object-fit:cover;object-position:${s.focus || 'center top'};"></td></tr>` : ''}`;
}

// ---------- B-TICKER ----------
// t438u (the owner, Bite trust bar: "GLAS", "SAVED FROM"): trust-bar items are concise 2-4 word benefits cut at whole words only. A
// trailing fragment of a longer word in the brand's own text ("glas" of "glass") or a dangling connector ("from", "with") is dropped.
const TRUST_STOP = new Set(['from', 'with', 'and', 'of', 'the', 'to', 'for', 'in', 'on', 'a', 'an', 'or', 'by', 'at', 'your', 'our', '&', '+', '-', 'that', 'than', 'into']);
export function conciseTrust(f, corpus = '') {
  let s = String(f || '').replace(/[.,;:!]+$/g, '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  if (/★/.test(s)) return s; // the rating item keeps its own short form
  let w = s.split(' ');
  const low = String(corpus || '').toLowerCase();
  const fragment = (x) => { const t = x.toLowerCase().replace(/[^a-z]/g, ''); if (t.length < 2 || !low) return false; const whole = new RegExp('(^|[^a-z])' + t + '([^a-z]|$)').test(low); return !whole && new RegExp('(^|[^a-z])' + t + '[a-z]').test(low); };
  // t57 fd2 (Taffy "FAST DELIVERY, PACKED | SOFT TAFFY THAT DOESN'T"): a phrase is never sliced mid-sentence. Up to 6 words stay whole (the
  // in-page fit steps the type down / drops a whole fact if the row is too wide); a longer one becomes its first comma clause when that is a
  // whole 2-5 word phrase, otherwise it is left out entirely.
  if (w.length > 6) { const cl = s.split(/[,;:\u2013\u2014]/)[0].trim().split(' ').filter(Boolean); if (cl.length >= 2 && cl.length <= 5 && cl.length < w.length) w = cl; else return ''; }
  // t57 v229 (Nguyen "SINGLE-ORIGIN | SMALL"): a last word the brand only ever writes as a hyphenated compound ("small" of
  // "small-batch") is completed to that compound instead of being left half a phrase
  if (low && w.length) {
    const lw = w[w.length - 1], t0 = lw.toLowerCase().replace(/[^a-z]/g, '');
    if (t0.length >= 2 && !/-/.test(lw)) {
      const comp = low.match(new RegExp('(^|[^a-z])' + t0 + '-([a-z]{2,})', 'g')) || [];
      const alone = (low.match(new RegExp('(^|[^a-z-])' + t0 + '(?![a-z-])', 'g')) || []).length;
      if (comp.length && comp.length >= alone) { const tail = comp[0].replace(/^[^a-z]/, '').split('-')[1]; w[w.length - 1] = lw + '-' + (lw === lw.toUpperCase() ? tail.toUpperCase() : tail); }
    }
  }
  while (w.length > 1 && (TRUST_STOP.has(w[w.length - 1].toLowerCase()) || fragment(w[w.length - 1]))) w.pop();
  while (w.length > 1 && TRUST_STOP.has(w[0].toLowerCase())) w.shift();
  return w.join(' ');
}
const trustCorpus = (ctx) => { const t = ctx.t || {}; return [t.about_text, t.description, t.tagline, ...((t.products || []).slice(0, 30).map((x) => x && ((x.title || '') + ' ' + (x.description || ''))))].filter(Boolean).join(' ').slice(0, 60000); };
// t57 v228: one-line trust bar sizing. Bold caps run ~0.7em per character with the letter spacing; the row has ~580px.
export const TRUST_FS_MAX = 17, TRUST_FS_MIN = 12;
export function trustFit(facts, underHero = true) {
  let list = (facts || []).slice(0, 3);
  const ls = underHero ? 0.05 : 0.08, pad = 10, room = 580;
  const size = (l) => { const ch = l.reduce((a, f) => a + String(f).length, 0); const avail = room - l.length * pad * 2 - (l.length - 1); return Math.floor(avail / Math.max(1, ch * (0.66 + ls))); };
  let fs = size(list);
  // keep the rating fact; drop the last other fact while the type would be smaller than the floor
  while (fs < TRUST_FS_MIN + 1 && list.length > 2) { const j = [...list].reverse().findIndex((f) => !/★/.test(f)); list = list.filter((_, i) => i !== list.length - 1 - (j < 0 ? 0 : j)); fs = size(list); }
  fs = Math.max(TRUST_FS_MIN - 1, Math.min(underHero ? TRUST_FS_MAX : 15, fs));
  return { facts: list, fs, ls, pad };
}
export function ticker(ctx, s) {
  const k = ctx.k;
  const corp = trustCorpus(ctx);
  // t57 v229 (Nguyen regen: "AMERICA'S FIRST SPECIALTY" = a long claim cut to its first 4 words): facts that are whole short
  // phrases lead; a fact that had to be cut is only used when fewer than 2 whole facts exist
  const all = (s.facts || []).map((f) => ({ f: conciseTrust(f, corp), cut: String(f || '').replace(/[.,;:!]+$/g, '').trim().split(/\s+/).length > 4 && !/★/.test(String(f)) })).filter((x) => x.f).filter((x, i, a) => a.findIndex((y) => y.f.toLowerCase() === x.f.toLowerCase()) === i);
  const whole = all.filter((x) => !x.cut);
  const facts = (whole.length >= 2 || (whole.length >= 1 && all.length === whole.length) ? whole : all).map((x) => x.f).slice(0, 3);
  if (facts.length < 1) return '';
  // risk bar colour: the brand's dominant site colour when known (consistent brand-led palette), text = best readable
  const bg = s.bg || k.ticker || k.dominant || k.ink;
  const fg = s.fg || [k.ink, '#FFFFFF', '#111111', k.paper].filter(Boolean).sort((a, b) => cratio(b, bg) - cratio(a, bg))[0];
  // t57 v228 (the owner t457u: "4.6★ FROM / 105.2K REVIEWS" wrapped onto 2 small lines): every fact stays on ONE line (nowrap), set
  // bigger (up to 17px under the hero), each column as wide as its text needs; the size steps down only when the row would not fit in
  // 600px, and a third fact is dropped before the type gets small.
  const fit = trustFit(facts, s.under_hero);
  const shown = fit.facts;
  // t57 v229 (the owner t458u: "SINGLE-ORIGIN | SMALL" sat off-centre and cut off): the row is ONE centred auto-width table (no
  // percentage columns), each fact as wide as its own text with equal padding either side of the divider; the in-page fit
  // (page.js, data-trust-row) steps the type down and then drops a whole fact, never slicing a word, if the row is too wide.
  const cells = shown.map((f, i) => `<td align="center" class="caps rk" data-trust-fact="1"${/★/.test(f) ? ' data-trust-rating="1"' : ''} style="font-size:${fit.fs}px;line-height:1.3;white-space:nowrap;letter-spacing:${fit.ls}em;font-weight:700;padding:0 ${fit.pad + 4}px;text-align:center;${i > 0 ? 'border-left:1px solid ' + fg + ';' : ''}">${txt(f)}</td>`).join('');
  return `<tr><td data-sec="ticker"${s.under_hero ? ' data-trust="under-hero"' : ''} align="center" style="background:${bg};color:${fg};padding:${s.under_hero ? '20px 10px' : '18px 10px'};text-align:center;"><table role="presentation" align="center" data-trust-row="1" style="table-layout:auto;width:auto;margin:0 auto;border-collapse:collapse;"><tr>${cells}</tr></table></td></tr>`;
}

// ---------- B-INTRO ----------// ---------- B-INTRO ----------
export function bridge(ctx, s) {
  return `<tr><td align="center" class="px" data-sec="bridge" style="background:${s.bg || ctx.k.paper};padding:48px 56px 34px;">
    ${s.kicker ? `<div class="caps kicker" style="margin-bottom:12px;">${txt(s.kicker)}</div>` : ''}
    <h2 class="h2" data-fit="heading">${s.heading_html || txt(s.heading)}</h2>
    ${s.body ? `<p class="body" data-fit="body" style="max-width:430px;margin:16px auto 0;">${txt(s.body)}</p>` : ''}
  </td></tr>`;
}

// ---------- product pieces ----------
function priceHtml(it) {
  if (!it.price) return '';
  const money = (v) => { const n = Number(String(v).replace(/[^\d.]/g, '')); return Number.isFinite(n) ? (Number.isInteger(n) ? String(n) : n.toFixed(2)) : String(v); };
  const was = it.compare_at && Number(it.compare_at) > Number(it.price) ? `<span class="was" style="text-decoration:line-through;opacity:.62;font-weight:400;margin-left:6px;">$${txt(it.compare_at)}</span>` : '';
  return `<div class="sans p-price" style="font-size:18px;font-weight:700;margin-bottom:10px;">$${txt(money(it.price))}${was}</div>`;
}
function productCopy(it, { top = 6 } = {}) {
  return `${it.eyebrow ? `<div class="caps p-eyebrow" style="font-size:12px;margin-bottom:8px;">${txt(it.eyebrow)}</div>` : ''}
    <div class="pname p-name" data-fit="pname">${txt(it.name)}</div>
    ${it.sub ? `<div class="small p-variant" style="margin-bottom:8px;">${txt(it.sub)}</div>` : ''}
    ${priceHtml(it)}
    ${it.blurb ? `<div class="small p-blurb" data-fit="blurb">${txt(it.blurb)}</div>` : ''}`;
}
// Mobile product card (the owner t343u): on phones every product row becomes ONE centred stacked card in a fixed order:
// name -> smaller centred image (about 65%) -> variant + price -> centred description -> centred CTA. Desktop keeps the
// zigzag / 2-up. The desktop copy is emitted with classes; the mobile-only name is a copy shown only inside the mobile query.
const mName = (it) => `<td class="m-name" align="center" style="display:none;mso-hide:all;"><div class="pname">${txt(it.name)}</div></td>`;
// Tile ground: the brand tint for the section it sits on (paper or sand); steps/SMS ink bands get the paper-based tint.
const tileColour = (ctx, it) => it && it.tile_bg ? it.tile_bg : (ctx.tileOn === 'sand' ? (ctx.k.tileBgSand || ctx.k.sand) : (ctx.k.tileBg || ctx.k.sand));
// square tile via background-image: email-safe, crops evenly, never stretches
// t57 v260 (rule REV-IMG): every review card shows a picture: the reviewer's own photo, else the product front the run filled in
// (card_image / item.image). Never empty: the rule registry blocks a review card without one.
export const revPicUrl = (r, cat) => (r && (customerPhoto(r, cat) || (r.text_card ? '' : (r.card_image || (r.item && r.item.image))))) || ''; // v262: a text-only card has no picture
export const revThumb = (ctx, r, size, round = false) => { const u = revPicUrl(r, ctx.cat); if (!u) return ''; const cp = customerPhoto(r, ctx.cat); return `<div data-rev-img="1" style="width:${size}px;margin:0 auto 12px;${round ? 'border-radius:999px;overflow:hidden;' : ''}">${tile(ctx, { image: u, product: (r.item && r.item.product) || '', name: r.name || '', fit: cp ? 'cover' : 'contain', ...(cp ? { tile_bg: '#ffffff' } : {}) }, size)}</div>`; };
const tile = (ctx, it, size) => `<div class="tile" data-pid="${esc(it.product || '')}" data-tile="${A(ctx, it.image)}"${it.alts && it.alts.length ? ` data-alts="${esc(it.alts.map((u) => A(ctx, u)).join('|'))}"` : ''} style="background-color:${tileColour(ctx, it)};background-image:url('${A(ctx, it.image)}');background-blend-mode:multiply;background-size:${it.fit === 'contain' ? 'contain' : 'cover'};background-repeat:no-repeat;background-position:center;width:100%;padding-top:100%;"><a href="${esc(it.href || ctx.k.site)}" aria-label="${txt(it.alt || it.name)}" style="display:block;"></a></div>`;

// P-ALT: alternating rows (image left / copy right, then swapped). Buttons sit in a fixed bottom row.
export function productAlt(ctx, s) {
  const items = (s.items || []).slice(0, 3);
  return items.map((it, i) => {
    const imgLeft = i % 2 === 0;
    const img = `<td class="stack p-img" width="250" valign="top">${tile(ctx, it, 250)}</td>`;
    const gap = `<td class="stack sp" width="24" style="font-size:0;line-height:0;">&nbsp;</td>`;
    const copy = `<td class="stack stack-gap p-copy" valign="top"><table role="presentation" width="100%"><tr><td class="copyh" valign="top" height="176" style="height:176px;padding-top:6px;">${productCopy(it)}</td></tr><tr><td class="p-cta" align="center" valign="bottom" style="padding-top:8px;">${button(ctx, productButton(it), it.href)}</td></tr></table></td>`;
    return `<tr><td class="px" data-sec="products" data-layout="P-ALT" style="background:${s.bg || ctx.k.paper};padding:${i === 0 ? (s.padTop || 0) : 0}px 40px 36px;"><table role="presentation" class="prow" width="520"><tr>${mName(it)}${imgLeft ? img + gap + copy : copy + gap + img}</tr></table></td></tr>`;
  }).join('');
}
// P-2UP: two cards side by side in ONE table with shared rows (image / copy+button), so both buttons sit on the same
// baseline even when a name or blurb wraps (the hand-built Ridge W1 trick, done structurally instead of with fixed heights).
// Mobile (t343u): each card becomes a self-contained stacked card; the desktop grid is hidden.
export function product2up(ctx, s) {
  const items = (s.items || []).slice(0, 2);
  if (items.length < 2) return productAlt(ctx, { ...s, items });
  const gap = `<td class="stack sp" width="24" style="font-size:0;line-height:0;">&nbsp;</td>`;
  const img = (it) => `<td class="stack" width="248" valign="top">${tile(ctx, it, 248)}</td>`;
  const copy = (it) => `<td class="stack stack-gap" width="248" valign="top" style="padding-top:16px;">${productCopy(it)}</td>`;
  const btn = (it) => `<td class="stack" align="center" width="248" valign="bottom" style="padding-top:16px;">${button(ctx, productButton(it), it.href)}</td>`;
  const card = (it) => `<table role="presentation" class="prow m-card" width="520" style="display:none;mso-hide:all;"><tr>
      ${mName(it)}
      <td class="stack p-img" align="center">${tile(ctx, it, 250)}</td>
      <td class="stack p-copy" align="center"><table role="presentation" width="100%"><tr><td class="copyh" align="center">${productCopy(it)}</td></tr><tr><td class="p-cta" align="center" style="padding-top:8px;">${button(ctx, productButton(it), it.href)}</td></tr></table></td>
    </tr></table>`;
  return `<tr><td class="px" data-sec="products" data-layout="P-2UP" style="background:${s.bg || ctx.k.paper};padding:${s.padTop || 0}px 40px 52px;"><table role="presentation" class="d-2up" width="520">
    <tr>${img(items[0])}${gap}${img(items[1])}</tr>
    <tr>${copy(items[0])}${gap}${copy(items[1])}</tr>
    <tr>${btn(items[0])}${gap}${btn(items[1])}</tr>
  </table>${card(items[0])}${card(items[1])}</td></tr>`;
}

// ---------- reviews ----------
function stars(n = 5) { return `<div style="font-size:16px;letter-spacing:4px;margin-bottom:12px;">${'&#9733;'.repeat(Math.max(1, Math.min(5, n)))}</div>`; }
// Attribution is reviewer + product family only ("MAC R. · RIDGE WALLET"); scraped variant strings
// ("RIDGE PHONE CASE · IPHONE 18 PRO MAX · ATOMIC PURPLE") wrap and clutter the card.
export function who(r) {
  const prod = String(r.product || '').split(/\s+[\u00b7\-]\s+/)[0].trim();
  return [cleanReviewerName(r.name), prod].filter(Boolean).map(txt).join(' &middot; ');
}
// R-STACK: stacked quote cards on a sand ground (Ridge hand-built W1).
export function reviewsStack(ctx, s) {
  const k = ctx.k;
  const list = (s.items || []).slice(0, 3);
  if (!list.length) return '';
  const cards = list.map((r, i) => `<table role="presentation" width="520" data-rev-card="1" style="background:${k.cardBg || '#FFFFFF'};margin-bottom:${i === list.length - 1 ? 28 : 14}px;"><tr><td align="center" style="padding:26px 34px 24px;">${revThumb(ctx, r, 72, true)}${stars(r.rating)}
      <div class="sans" data-fit="quote" style="font-size:19px;font-weight:500;line-height:1.4;margin-bottom:14px;">&ldquo;${txt(r.quote)}&rdquo;</div>
      <div class="caps" data-fit="who" style="font-size:12px;">${who(r)}</div></td></tr></table>`).join('');
  return `<tr><td align="center" class="px" data-sec="reviews" data-layout="R-STACK" style="background:${s.bg || k.sand};padding:30px 40px 50px;">
    ${s.kicker ? `<div class="caps kicker" style="margin-bottom:12px;">${txt(s.kicker)}</div>` : ''}
    <h2 class="h2" data-fit="heading" style="margin-bottom:28px;">${s.heading_html || txt(s.heading)}</h2>
    ${cards}${button(ctx, s.cta, s.href)}</td></tr>`;
}

// ---------- founder letter ----------
// F-EDITORIAL: letter on paper under the portrait, serif-or-display greeting, signature, one CTA (Graza W2 / W8 gold).
export function founderLetter(ctx, s) {
  const k = ctx.k;
  const paras = (s.paragraphs || []).filter(Boolean);
  return `<tr><td class="px" data-sec="letter" data-layout="F-EDITORIAL" style="background:${k.paper};padding:40px 64px 44px;">
    <table role="presentation" width="472"><tr><td>
    ${s.greeting ? `<p class="letter hello" style="font-family:${k.dispStack};font-style:${k.dispCat === 'serif' ? 'italic' : 'normal'};font-size:26px;line-height:1.2;margin:0 0 18px;">${txt(s.greeting)}</p>` : ''}
    ${paras.map((p) => `<p class="letter" data-fit="body" style="line-height:1.65;margin:0 0 16px;">${txt(p)}</p>`).join('')}
    ${s.sign_name ? `<p class="letter" style="font-family:${k.dispStack};font-style:${k.dispCat === 'serif' ? 'italic' : 'normal'};font-size:22px;margin:14px 0 2px;">${txt(s.sign_name)}</p>` : ''}
    ${s.sign_role ? `<p class="small" style="margin:0 0 22px;opacity:.8;">${txt(s.sign_role)}</p>` : ''}
    <div style="text-align:center;">${button(ctx, s.cta, s.href)}</div>
    </td></tr></table></td></tr>`;
}
// F-NOTECARD: a paper note card with a thin ink outline (no shadow) holding the letter.
export function noteCard(ctx, s) {
  const k = ctx.k;
  const paras = (s.paragraphs || []).filter(Boolean);
  return `<tr><td class="px" data-sec="letter" data-layout="F-NOTECARD" style="background:${s.bg || k.sand};padding:40px 40px 44px;">
    <table role="presentation" width="520" style="background:${k.paper};"><tr><td style="padding:36px 40px 34px;">
    ${s.greeting ? `<p class="letter" style="font-family:${k.dispStack};font-size:26px;line-height:1.2;margin:0 0 18px;">${txt(s.greeting)}</p>` : ''}
    ${paras.map((p) => `<p class="letter" data-fit="body" style="line-height:1.65;margin:0 0 16px;">${txt(p)}</p>`).join('')}
    ${s.sign_name ? `<p class="letter" style="font-family:${k.dispStack};font-size:22px;margin:14px 0 2px;">${txt(s.sign_name)}</p>` : ''}
    ${s.sign_role ? `<p class="small" style="margin:0 0 22px;opacity:.8;">${txt(s.sign_role)}</p>` : ''}
    <div style="text-align:center;">${button(ctx, s.cta, s.href)}</div>
    </td></tr></table></td></tr>`;
}

// ---------- transitions ----------
// Flowing transitions (the owner t326u: "the little sliver of black" between Engineered to simplify and Built for life; wants
// transitions that flow like an infographic while scrolling). Replaces the slim ink strip between similar light grounds.
// Two layered shapes of the brand's motif family give depth: a back layer in a soft brand tint and a front layer in the upper
// section's colour, plus a small centred connector node on a dotted vertical line that leads the eye into the next section.
// Divider band that carries the next section's header (the owner t330u: the short black bar before the Ridge power bank was
// cut too short and the product started abruptly). A brand block of real height (ink for direct brands, dominant colour for
// playful sites) with kicker + heading in a readable colour, straight edges.
// Band colour of a divider header (also the ground of the closing feature section that follows it, t351u).
export function headerBandColor(k) {
  const style = (k.motif && k.motif.style) || (k.motif && k.motif.corners === 'rounded' ? 'playful' : 'direct');
  const cands = style === 'playful' ? [k.dominant, k.ink] : [k.ink, k.deep];
  return cands.find((c) => c && /^#[0-9a-f]{6}$/i.test(c)) || k.ink;
}
export function dividerHeader(ctx, from, to, header) {
  const k = ctx.k;
  const bg = headerBandColor(k);
  const fg = [k.paper, '#FFFFFF', k.ink, '#111111'].filter(Boolean).sort((a, b) => cratio(b, bg) - cratio(a, bg))[0];
  return `<tr><td align="center" class="px" data-sec="transition" data-transition="block-header" style="background:${bg};color:${fg};padding:54px 40px 50px;">
    ${header.kicker ? `<div class="caps kicker" style="margin-bottom:12px;opacity:.85;">${txt(header.kicker)}</div>` : ''}
    <h2 class="h2" data-fit="heading">${header.heading_html || txt(header.heading)}</h2>
  </td></tr>`;
}

export function transition(ctx, kind, from, to, header = null) {
  if (header && (header.heading_html || header.heading)) return dividerHeader(ctx, from, to, header);
  const k = ctx.k;
  let choice = kind && kind !== 'auto' ? kind : (k.motif && k.motif.motif) || 'wave';
  if (choice === 'slant') choice = 'diagonal';
  // Transition style follows the site's own design style (homepage vision, the owner t327u): direct/minimal sites (Ridge) get a
  // simple solid rectangle block divider; only sites that themselves use rounded/playful shapes (Hiya) get a curve.
  const style = (k.motif && k.motif.style) || (k.motif && k.motif.corners === 'rounded' ? 'playful' : 'direct');
  if (style !== 'playful' || ctx.solidT) return blockDivider(from, to, k, ctx);
  return flowTransition(choice, from, to, k, { connector: false, ctx });
}

const FLOW_PATHS = {
  // each returns a path of the upper colour hanging into the lower colour, within 600 x h, depth = how far it reaches
  wave: (h, d) => `M0,0 L600,0 L600,${(h * 0.45).toFixed(1)} C450,${(h * 0.45 + d).toFixed(1)} 380,${(h * 0.45 - d).toFixed(1)} 300,${(h * 0.45).toFixed(1)} C220,${(h * 0.45 + d).toFixed(1)} 150,${(h * 0.45 - d).toFixed(1)} 0,${(h * 0.45).toFixed(1)} Z`,
  scallop: (h) => { const n = 6, w = 600 / n; let p = 'M0,0 L600,0 L600,' + (h * 0.35).toFixed(1); for (let i = n; i > 0; i--) p += ` A${(w / 2).toFixed(1)},${(h * 0.62).toFixed(1)} 0 0 1 ${((i - 1) * w).toFixed(1)},${(h * 0.35).toFixed(1)}`; return p + ' Z'; },
  arch: (h) => `M0,0 L600,0 L600,${(h * 0.25).toFixed(1)} C600,${(h * 1.05).toFixed(1)} 0,${(h * 1.05).toFixed(1)} 0,${(h * 0.25).toFixed(1)} Z`,
  zigzag: (h) => { const n = 8, w = 600 / n; let p = 'M0,0 L600,0 L600,' + (h * 0.3).toFixed(1); for (let i = n; i > 0; i--) p += ` L${((i - 0.5) * w).toFixed(1)},${(h * 0.95).toFixed(1)} L${((i - 1) * w).toFixed(1)},${(h * 0.3).toFixed(1)}`; return p + ' Z'; },
  diagonal: (h) => `M0,0 L600,0 L600,${(h * 0.2).toFixed(1)} L0,${h} Z`,
};
// Solid rectangle block divider for direct/minimal brands: one clean brand-colour block of real thickness (never a thin
// sliver), full width, straight edges. Colour = the brand's dominant site colour if it differs from both neighbours, else the
// brand ink (Ridge: black block between light sections is fine as a deliberate block; it is 28px tall, not a sliver).
export function blockDivider(from, to, k, ctx = null) {
  const h = 28;
  const cands = [k.dominant, k.ink, k.deep].filter((c) => c && /^#[0-9a-f]{6}$/i.test(c));
  const block = (ctx && ctx.darkT) ? transitionFill(from, to, k, ctx) : (cands.find((c) => cratio(c, from) >= 1.35 && cratio(c, to) >= 1.35) || mixHex(k.ink, to, 0.25));
  return `<tr><td data-sec="transition" data-transition="block" style="line-height:0;font-size:0;background:${to};"><div style="height:${h}px;line-height:${h}px;font-size:0;background:${block};">&nbsp;</div></td></tr>`;
}
export const RIBBON_T = 14;
// t374u: the single solid colour of a curved transition (exported for tests)
export function transitionFill(from, to, k, ctx = null) {
  const hex6 = (c) => c && /^#[0-9a-f]{6}$/i.test(c);
  const dark = (c) => relLumOf(c) < 0.18;
  const darkTone = [k.deep, k.ink, k.brandPrimary].find((c) => hex6(c) && cratio(c, from) >= 3 && cratio(c, to) >= 3 && relLumOf(c) < 0.3) || [k.ink, k.deep].find(hex6) || '#1c1c1c';
  if (ctx && ctx.darkT) return darkTone;
  if (dark(from) || dark(to)) return from;
  const accent = [k.dominant, k.displayAccent, k.brandPrimary, k.pop, k.popAlt].find((c) => hex6(c) && relLumOf(c) > 0.08 && cratio(c, from) >= 1.3 && cratio(c, to) >= 1.3);
  return accent || darkTone;
}
export function flowTransition(kind, from, to, k, { connector = true, ctx = null } = {}) {
  const h = 64;
  // Angled cuts between sections read as a thin sliver (the owner t326u). Between-section transitions use a curved brand
  // shape: the brand's motif when it is curved, else its curved secondary, else a soft wave. Hero edges keep the motif.
  const curved = ['wave', 'scallop', 'arch'];
  const fam = curved.includes(kind) ? kind : (curved.includes(k.motif && k.motif.secondary) ? k.motif.secondary : 'wave');
  // t373u (the owner: "make it all one colour"): a transition is ONE solid fill, never a two-tone ribbon. Between two different
  // grounds the upper section's own colour flows down into the next one in the brand shape (navy FAQ -> navy scallops over the
  // cream reviews). Between two same-looking grounds the fill is one solid brand-dark tone (the deepest on-brand colour that
  // reads on both grounds), so the curve is still visible. No second accent band is layered with it.
  // Colour rule (the owner t374u/t376u): ONE solid fill that contrasts with the section it flows into. A dark outgoing section hands
  // its own colour on (navy FAQ -> solid navy scallops over cream); a dark incoming section gets the light outgoing colour;
  // two light sections get the brand's light accent (white letter -> cream favourites = solid light blue), never white on cream.
  const fill = transitionFill(from, to, k, ctx);
  const shape = FLOW_PATHS[fam](h, h * 0.35);
  const svg = `<svg class="fluid motif" data-motif="flow-${fam}" data-fill="${fill}" width="600" height="${h}" viewBox="0 0 600 ${h}" preserveAspectRatio="none" style="display:block;width:600px;height:${h}px;background:${to};">
    <path d="${shape}" fill="${fill}"/>
  </svg>`;
  return `<tr><td data-sec="transition" data-transition="flow" style="line-height:0;font-size:0;background:${to};">${svg}</td></tr>`;
}
function relLumOf(h) { try { const v = [1, 3, 5].map((i) => parseInt(String(h).slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; } catch (e) { return 0.5; } }
function mixHex(a, b, t) {
  try { const pa = [1, 3, 5].map((i) => parseInt(String(a).slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(String(b).slice(i, i + 2), 16)); return '#' + pa.map((v, i) => Math.round(v * t + pb[i] * (1 - t)).toString(16).padStart(2, '0')).join(''); } catch (e) { return b; }
}

// ---------- code reminder (always before the footer) ----------
export function codeReminder(ctx, s) {
  const k = ctx.k;
  const bg = s.bg || k.sand;
  // t64r3 (the owner t429u): the reminder sits on its own solid ground - it no longer bleeds into the footer colour underneath
  return `<tr><td class="px" data-sec="reminder" style="padding:46px 34px 44px;background:${bg};">
    <table role="presentation" width="532" style="background:${k.paper};"><tr><td align="center" style="padding:36px 30px 34px;">
      <div class="disp h2 rem-h" data-fit="heading" style="font-size:44px;line-height:.98;margin-bottom:10px;${k.caps ? 'text-transform:uppercase;' : ''}">${s.heading_html || txt(s.heading)}</div>
      ${s.body ? `<p class="body" data-fit="body" style="margin:0 0 18px;">${txt(s.body)}</p>` : ''}
      ${k.ob.code ? `<div style="margin:0 0 20px;">${codeChip(ctx, k.ink)}</div>` : ''}
      ${button(ctx, s.cta, s.href)}
    </td></tr></table></td></tr>`;
}

const NAV_SKIP = /sale|% off|\bcyber\b|black friday|gift ?card|new arrivals?|^shop all$|^all$|about|contact|blog|faq|support|help|track|rewards|refer/i;
function titleCase(x) { return String(x).replace(/\b\w/g, (c) => c.toUpperCase()); }
export function libraryFooterNav(t, cat) {
  const out = []; const seen = new Set();
  const push = (l) => { l = String(l || '').replace(/\s+/g, ' ').trim(); const key = l.toLowerCase(); if (!l || l.length > 22 || seen.has(key) || NAV_SKIP.test(l) || /^(home|cart|account|log ?in|search|sign ?in)$/i.test(l)) return; seen.add(key); out.push(l); };
  for (const n of footerNavAll(t)) push(n);
  for (const pr of (cat && cat.products) || []) { if (out.length >= 5) break; if (pr.family) { const b = String(t.name || (cat && cat.brand) || '').toLowerCase(); let f = pr.family; if (b && f.startsWith(b + ' ')) f = f.slice(b.length + 1); push(titleCase(f)); } }
  return out.slice(0, 5);
}
function footerNavAll(t) { return (t.nav || []).map((n) => (typeof n === 'string' ? n : n && n.label)); }

// ---------- footer (identical in every email; always Instagram, TikTok, Pinterest) ----------
export function footer(ctx, s = {}) {
  const k = ctx.k, t = ctx.t || {};
  // Wider product variety in the footer nav (the owner t319u): the shared footerNav stops at 3 links, so Ridge only showed
  // "Wallets · Rings". Library footer takes up to 5 site nav categories, then tops up from the catalogue's distinct product
  // families when the site nav is thin. Sale/promo labels are dropped.
  const nav = libraryFooterNav(t, ctx.cat);
  const host = (() => { try { return new URL(t.url).hostname.replace(/^www\./, ''); } catch (e) { return ''; } })();
  const year = new Date().getUTCFullYear();
  const ob = k.ob;
  // Footer colour = the brand's dominant SITE colour when the site probe found one (the owner t327u: Hiya footer yellow, not
  // product blue), with the best readable text; logo in its own colour when that reads, else light/dark monochrome.
  const fbg = k.footerBg || k.ink, ffg = k.footerBg ? k.footerFg : k.paper;
  const flogo = logoFilterFor(k, fbg, { forceLight: !k.footerBg });
  return `<tr><td align="center" class="px" data-sec="footer" style="background:${fbg};color:${ffg};padding:40px 24px 38px;">
    ${footerLogo(ctx, fbg, { mb: 22, filter: flogo })}
    ${nav.length ? `<div class="caps navl" style="font-size:12px;margin-bottom:20px;line-height:2;">${nav.map((l) => `<a href="${esc(t.url || '#')}">${txt(l)}</a>`).join(' &nbsp;&middot;&nbsp; ')}</div>` : ''}
    <div class="icons" style="margin:0 auto 18px;">${socialIcons(ffg, t.socials || {}, t.url || '#')}</div>
    ${t.tagline ? `<div class="sans" data-role="tagline" style="font-size:12px;line-height:1.5;letter-spacing:.09em;text-transform:uppercase;opacity:.8;max-width:340px;margin:0 auto 18px;">${txt(t.tagline)}</div>` : ''}
    <div class="sans" data-fit="legal" style="font-size:12px;line-height:1.7;opacity:.82;">&copy; ${year} ${txt(k.brand)}. All rights reserved.<br>${host ? `Sent because you signed up at ${esc(host)}. ` : ''}${ob.amount ? `Offer: ${esc(String(ob.amount).toLowerCase())}${ob.code ? `, code ${esc(ob.code)}` : ''}.<br>` : ''}<a href="${esc(t.url || '#')}" style="text-decoration:underline;">Unsubscribe</a> &nbsp;&middot;&nbsp; <a href="${esc(t.url || '#')}" style="text-decoration:underline;">Privacy Policy</a></div>
  </td></tr>`;
}

// ================= theme sections for W3-W7 (skill SKILL.md 9.2) =================
// Shared bits: one CTA style (button()), brand tokens only, tinted tiles (k.tileBg), no shadows or glows.
const head = (s, extra = '') => `${s.kicker ? `<div class="caps kicker" style="margin-bottom:12px;">${txt(s.kicker)}</div>` : ''}
    <h2 class="h2" data-fit="heading" style="${extra}">${s.heading_html || txt(s.heading)}</h2>`;

// V-VERSUS (W3 why choose us): two side-by-side cards instead of one ticks/crosses table (the owner t319u: the table
// "could be viewed a little differently... not QA'd very well", and its fixed-px columns overflowed on mobile, v109 D1).
// Left card = the brand: ink ground, numbered points, logo. Right card = ordinary alternatives: outlined, muted.
// Each card's rows sit at the top; cards stretch to equal height. Stacks on mobile.
export function versus(ctx, s) {
  const k = ctx.k;
  const rows = (s.rows || []).slice(0, 4);
  if (rows.length < 2) return '';
  const us = rows.map((r, i) => `<tr>
        <td width="48" valign="top" style="padding:${i ? 16 : 0}px 10px 0 0;white-space:nowrap;"><span class="disp" style="white-space:nowrap;font-family:${k.dispStack};font-size:24px;line-height:1;color:${k.paper};opacity:.55;">${String(i + 1).padStart(2, '0')}</span></td>
        <td valign="top" align="left" class="sans vs-cell small" data-fit="vs-us" style="padding:${i ? 16 : 0}px 0 0;font-weight:600;line-height:1.4;color:${k.paper};${i ? `border-top:0;` : ''}">${txt(r.us)}</td>
      </tr>`).join('');
  const them = rows.map((r, i) => `<tr>
        <td width="34" valign="top" style="padding:${i ? 16 : 0}px 10px 0 0;"><span class="sans" style="display:inline-block;width:22px;height:22px;line-height:21px;border-radius:999px;border:1.5px solid ${k.ink};color:${k.ink};font-size:11px;font-weight:700;text-align:center;opacity:.45;box-sizing:border-box;">&#10005;</span></td>
        <td valign="top" align="left" class="sans vs-cell small" data-fit="vs-them" style="padding:${i ? 16 : 0}px 0 0;line-height:1.4;color:${k.ink};opacity:.62;">${txt(r.them)}</td>
      </tr>`).join('');
  const headCell = (label, bg, fg, border) => `<td align="center" class="caps" style="background:${bg};color:${fg};font-size:13px;padding:16px 10px;${border}">${txt(label)}</td>`;
  return `<tr><td align="center" class="px" data-sec="versus" data-layout="V-CARDS" style="background:${s.bg || k.sand};padding:40px 36px 44px;">
    ${head(s, 'margin-bottom:28px;')}
    <table role="presentation" width="528"><tr>
      <td class="stack" width="258" valign="top" style="background:${k.ink};">
        <table role="presentation" width="100%"><tr>${headCell(s.us_label || k.brand, k.ink, k.paper, `border-bottom:1px solid rgba(255,255,255,.25);`)}</tr>
        <tr><td style="padding:22px 20px 26px;"><table role="presentation" width="100%">${us}</table></td></tr></table></td>
      <td class="stack" width="12" style="font-size:0;line-height:0;">&nbsp;</td>
      <td class="stack" width="258" valign="top" style="background:${k.paper};box-sizing:border-box;">
        <table role="presentation" width="100%"><tr>${headCell(s.them_label || 'Ordinary', k.paper, k.ink, `border-bottom:1px solid ${k.ink};opacity:.9;`)}</tr>
        <tr><td style="padding:22px 20px 26px;"><table role="presentation" width="100%">${them}</table></td></tr></table></td>
    </tr></table>
    <div style="height:32px;line-height:32px;font-size:0;">&nbsp;</div>
    ${button(ctx, s.cta, s.href)}</td></tr>`;
}

// S-NUMBERED (W4 how to use / routine): 3 numbered steps on an ink band, each paired with its product on a tinted tile.
export function stepsNumbered(ctx, s) {
  const k = ctx.k;
  const steps = (s.steps || []).slice(0, 3);
  if (steps.length < 2) return '';
  const rows = steps.map((st, i) => {
    const num = `<td class="stack" width="64" valign="top" align="center"><div class="disp" style="white-space:nowrap;font-family:${k.dispStack};font-size:56px;line-height:.9;color:${k.paper};">${String(i + 1).padStart(2, '0')}</div></td>`;
    const copy = `<td class="stack stack-gap" valign="top" align="left" style="padding:0 16px;">
        <div class="pname" data-fit="step-title" style="color:${k.paper};margin-bottom:6px;">${txt(st.title)}</div>
        <div class="body" data-fit="step-body" style="color:${k.paper};opacity:.85;line-height:1.5;">${txt(st.body)}</div></td>`;
    // t358u: no product image inside a step (text-only, aligned rows)
    return `<tr><td style="padding:${i === 0 ? 0 : 28}px 0 0;${i ? `border-top:0;` : ''}"><table role="presentation" width="520"><tr>${num}${copy}</tr></table></td></tr>${i < steps.length - 1 ? `<tr><td style="padding-top:28px;"><div style="height:1px;line-height:1px;font-size:0;background:${k.paper};opacity:.22;">&nbsp;</div></td></tr>` : ''}`;
  }).join('');
  return `<tr><td align="center" class="px" data-sec="steps" data-layout="S-NUMBERED" style="background:${k.ink};color:${k.paper};padding:46px 40px 48px;">
    ${s.kicker ? `<div class="caps kicker" style="color:${k.paper};opacity:.8;margin-bottom:12px;">${txt(s.kicker)}</div>` : ''}
    <h2 class="h2" data-fit="heading" style="color:${k.paper};margin-bottom:34px;">${s.heading_html || txt(s.heading)}</h2>
    <table role="presentation" width="520">${rows}</table>
    <div style="height:36px;line-height:36px;font-size:0;">&nbsp;</div>
    ${button(ctx, s.cta, s.href, { on: k.ink })}</td></tr>`;
}

// F-SPOTLIGHT (W5 product education): one hero product featured large on a tinted ground, 3 numbered points from its
// own description, one CTA.
export function spotlight(ctx, s) {
  const k = ctx.k;
  const it = s.item; if (!it) return '';
  const pts = (s.points || []).slice(0, 3);
  const list = pts.map((p, i) => `<tr>
      <td width="40" valign="top" style="padding:0 0 18px;"><span class="caps" style="display:inline-block;width:28px;height:28px;line-height:28px;border-radius:999px;background:${k.ink};color:${k.paper};font-size:12px;text-align:center;">${i + 1}</span></td>
      <td valign="top" align="left" style="padding:2px 0 18px;">
        <div class="pname" data-fit="point-title" style="font-size:19px;margin-bottom:4px;">${txt(p.title)}</div>
        ${p.body ? `<div class="body" data-fit="point-body" style="line-height:1.5;">${txt(p.body)}</div>` : ''}</td></tr>`).join('');
  return `<tr><td align="center" class="px" data-sec="spotlight" data-layout="F-SPOTLIGHT" style="background:${s.bg || k.paper};padding:40px 40px 48px;">
    ${head(s, 'margin-bottom:26px;')}
    <table role="presentation" width="520"><tr><td align="center" style="padding:0;line-height:0;font-size:0;">
      <div style="width:100%;margin:0 auto;">${tile(ctx, it, 517)}</div>
    </td></tr><tr><td align="center" style="padding:18px 26px 20px;border-top:1.5px solid ${k.ink};">
      <div class="pname">${txt(it.name)}</div>${it.sub ? `<div class="small">${txt(it.sub)}</div>` : ''}
    </td></tr></table>
    <table role="presentation" width="500" style="margin-top:28px;">${list}</table>
    ${button(ctx, s.cta, s.href)}</td></tr>`;
}

// R-FEATURED (W6 social proof): one big featured review (with the reviewer's real photo when the scrape has one), then
// smaller review cards, each tied to a different product shown on a tinted thumbnail beside it.
export function reviewsFeatured(ctx, s) {
  const k = ctx.k;
  const list = (s.items || []);
  if (!list.length) return '';
  const f = list[0];
  const fPic = revPicUrl(f, ctx.cat); const fCust = !!customerPhoto(f, ctx.cat);
  const photo = fPic && !fCust ? revThumb(ctx, f, 96, true) : fPic ? `<img src="${A(ctx, fPic)}" width="84" height="84" alt="" style="display:block;width:84px;height:84px;border-radius:999px;object-fit:cover;margin:0 auto 14px;">` : '';
  const feat = `<table role="presentation" width="520" data-rev-card="1" style="background:${k.cardBg || '#FFFFFF'};margin-bottom:16px;"><tr><td align="center" style="padding:34px 40px 30px;">
      ${photo}${stars(f.rating)}
      <div class="disp" data-fit="quote" style="font-family:${k.dispStack};font-size:27px;line-height:1.25;margin-bottom:16px;${k.caps ? '' : ''}">&ldquo;${txt(f.quote)}&rdquo;</div>
      <div class="caps" data-fit="who" style="font-size:12px;">${who(f)}</div></td></tr></table>`;
  const rest = list.slice(1, 4).map((r) => `<table role="presentation" width="520" data-rev-card="1" style="background:${k.paper};margin-bottom:12px;"><tr>
      ${revPicUrl(r, ctx.cat) ? `<td width="120" valign="middle" style="padding:14px 0 14px 14px;"><div style="width:106px;">${revThumb(ctx, r, 106)}</div></td>` : ''}
      <td valign="middle" align="left" style="padding:18px 22px;">
        ${stars(r.rating).replace('margin-bottom:12px', 'margin-bottom:8px').replace('text-align', 'text-align:left')}
        <div class="sans small" data-fit="quote" style="line-height:1.4;margin-bottom:8px;">&ldquo;${txt(r.quote)}&rdquo;</div>
        <div class="caps" data-fit="who" style="font-size:11px;">${who(r)}</div></td></tr></table>`).join('');
  return `<tr><td align="center" class="px" data-sec="reviews" data-layout="R-FEATURED" style="background:${s.bg || k.sand};padding:40px 40px 48px;">
    ${head(s, 'margin-bottom:28px;')}
    ${feat}${rest}
    <div style="height:18px;line-height:18px;font-size:0;">&nbsp;</div>
    ${button(ctx, s.cta, s.href)}</td></tr>`;
}

// Q-SMS (W7 FAQ): the only SMS-thread email. A text-message exchange on an ink band: the customer asks (left, outlined
// bubble), the brand answers (right, paper bubble). Questions and answers come from real site FAQs or grounded facts.
export function smsThread(ctx, s) {
  const k = ctx.k;
  const turns = (s.turns || []).filter((t) => t && String(t.q || '').trim() && String(t.a || '').trim()).slice(0, 4); // t57 v248: never an empty bubble
  if (turns.length < 2) return '';
  const bub = (t, side) => side === 'q'
    ? `<tr><td align="left" style="padding:0 0 14px;"><table role="presentation" align="left" width="400" style="max-width:400px;"><tr><td class="sans" data-fit="sms" align="left" style="border:1.5px solid ${k.paper};color:${k.paper};border-radius:22px;border-bottom-left-radius:6px;padding:13px 18px;font-size:16px;line-height:1.4;">${txt(t.q)}</td></tr></table></td></tr>
       <tr><td align="right" style="padding:0 0 18px;"><table role="presentation" align="right" width="420" style="max-width:420px;"><tr><td class="sans" data-fit="sms" align="left" style="background:${k.paper};color:${k.ink};border-radius:22px;border-bottom-right-radius:6px;padding:13px 18px;font-size:16px;line-height:1.45;">${txt(t.a)}</td></tr></table></td></tr>`
    : '';
  const rows = turns.map((t) => bub(t, 'q')).join('');
  return `<tr><td align="center" class="px" data-sec="sms" data-layout="Q-SMS" style="background:${k.ink};color:${k.paper};padding:46px 44px 48px;">
    ${s.kicker ? `<div class="caps kicker" style="color:${k.paper};opacity:.8;margin-bottom:12px;">${txt(s.kicker)}</div>` : ''}
    <h2 class="h2" data-fit="heading" style="color:${k.paper};margin-bottom:10px;">${s.heading_html || txt(s.heading)}</h2>
    <div class="caps" style="color:${k.paper};opacity:.7;font-size:11px;margin-bottom:26px;">${txt(k.brand)} &middot; Text Message</div>
    <table role="presentation" width="512">${rows}</table>
    <div style="height:16px;line-height:16px;font-size:0;">&nbsp;</div>
    ${button(ctx, s.cta, s.href, { on: k.ink })}</td></tr>`;
}

// ================= nuance sections (inspiration: @EcomMikeGalvin AI-made emails) =================
// N-HIGHLIGHT: a short statement with ONE key word in a highlighted box (Wild One: "The leash should [only] be
// attached to the harness"). The key word must appear verbatim in the statement and come from real product facts.
export function highlightBox(ctx, statement, key, { bg, fg, box, boxFg }) {
  const k = ctx.k;
  const text = String(statement || '');
  let html = txt(text);
  if (key) {
    const re = new RegExp(`(^|[^\\p{L}\\p{N}])(${String(key).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?=$|[^\\p{L}\\p{N}])`, 'iu');
    const m = text.match(re);
    if (m) {
      const i = m.index + m[1].length;
      html = `${txt(text.slice(0, i))}<span class="hl" style="display:inline-block;background:${box};color:${boxFg};padding:0 .18em;border-radius:${k.radius >= 999 ? 8 : Math.min(k.radius, 6)}px;">${txt(text.slice(i, i + m[2].length))}</span>${txt(text.slice(i + m[2].length))}`;
    }
  }
  return html;
}
export function highlightCallout(ctx, s) {
  const k = ctx.k;
  if (!s.statement) return '';
  const bg = s.bg || k.sand;
  const box = k.ink, boxFg = k.paper;
  return `<tr><td align="center" class="px" data-sec="highlight" data-layout="N-HIGHLIGHT" style="background:${bg};padding:36px 48px 40px;">
    ${s.kicker ? `<div class="caps kicker" style="margin-bottom:14px;">${txt(s.kicker)}</div>` : ''}
    <div class="disp" data-fit="highlight" style="font-size:34px;line-height:1.2;${k.caps ? 'text-transform:uppercase;' : ''}">${highlightBox(ctx, s.statement, s.key, { box, boxFg })}</div>
    ${s.note ? `<p class="body" data-fit="body" style="margin:16px auto 0;max-width:440px;">${txt(s.note)}</p>` : ''}
    ${s.cta ? `<div style="height:26px;line-height:26px;font-size:0;">&nbsp;</div>${button(ctx, s.cta, s.href)}` : ''}
  </td></tr>`;
}

// N-CALLOUT: numbered-callout infographic. The product photo sits centre on a tinted panel; up to 3 numbered points
// sit in two columns beside it (1 left, 2-3 right), each with a numbered badge and a short feature line.
export function calloutInfographic(ctx, s) {
  const k = ctx.k;
  const it = s.item; const pts = (s.points || []).slice(0, 3);
  if (!it || pts.length < 2) return '';
  const badge = (n) => `<span class="caps" style="display:inline-block;width:26px;height:26px;line-height:26px;border-radius:999px;background:${k.ink};color:${k.paper};font-size:12px;text-align:center;">${n}</span>`;
  const pt = (p, n, align) => `<div style="margin:0 0 26px;text-align:${align};">
      <div style="margin-bottom:8px;">${badge(n)}</div>
      <div class="pname" data-fit="callout-title" style="font-size:19px;line-height:1.1;margin-bottom:4px;">${txt(p.title)}</div>
      ${p.body ? `<div class="small" data-fit="callout-body" style="line-height:1.45;opacity:.85;">${txt(p.body)}</div>` : ''}</div>`;
  const left = pts[0] ? pt(pts[0], 1, 'right') : '';
  const right = pts.slice(1).map((p, i) => pt(p, i + 2, 'left')).join('');
  return `<tr><td align="center" class="px" data-sec="callout-info" data-layout="N-CALLOUT" style="background:${s.bg || k.paper};padding:40px 30px 44px;">
    ${head(s, 'margin-bottom:28px;')}
    <table role="presentation" width="540"><tr>
      <td class="stack" width="150" valign="middle">${left}</td>
      <td class="stack" width="240" valign="middle" align="center" style="padding:0 8px;"><div style="width:224px;margin:0 auto;background:${ctx.tileOn === 'sand' ? k.tileBgSand : k.tileBg};">${tile(ctx, it, 224)}</div></td>
      <td class="stack" width="150" valign="middle">${right}</td>
    </tr></table>
    <div style="height:22px;line-height:22px;font-size:0;">&nbsp;</div>
    ${button(ctx, s.cta, s.href)}</td></tr>`;
}

// N-PILLS (W4 routine): 3 step pills in a row (01 / 02 / 03) above 3 product tiles, one per step.
export function stepPills(ctx, s) {
  const k = ctx.k;
  const steps = (s.steps || []).slice(0, 3);
  if (steps.length < 2) return '';
  // t358u: steps are TEXT ONLY (never a product image inside a step: it pushed one step's text out of line). Each step is one
  // centred card cell, so the cards in a row are always the same height and top-aligned; on phones they stack full width.
  const w = Math.floor(520 / steps.length);
  const cardBg = s.bg && s.bg !== k.paper ? 'rgba(255,255,255,.55)' : (k.tint || k.sand || '#F3F1EA');
  const cells = steps.map((st, i) => `${i ? `<td class="sp-s" width="12" style="font-size:0;line-height:0;">&nbsp;</td>` : ''}<td class="stack step-card" data-part="step" width="${w - 8}" valign="top" align="center" style="width:${w - 8}px;background:${cardBg};border-radius:16px;padding:22px 12px 24px;text-align:center;">
      <div style="margin-bottom:14px;"><span class="caps" style="display:inline-block;border:1.5px solid ${k.ink};border-radius:999px;padding:8px 16px;font-size:12px;letter-spacing:.14em;">Step ${String(i + 1).padStart(2, '0')}</span></div>
      <div class="pname" data-fit="step-title" style="font-size:20px;margin-bottom:8px;text-align:center;">${txt(st.title)}</div>
      <div class="small" data-fit="step-body" style="line-height:1.5;opacity:.85;text-align:center;">${txt(st.body)}</div></td>`).join('');
  return `<tr><td align="center" class="px" data-sec="steps" data-layout="N-PILLS" style="background:${s.bg || k.paper};padding:44px 40px 46px;">
    ${head(s, 'margin-bottom:30px;')}
    <table role="presentation" width="520" style="margin:0 auto;"><tr>${cells}</tr></table>
    <div style="height:30px;line-height:30px;font-size:0;">&nbsp;</div>
    ${button(ctx, s.cta, s.href)}</td></tr>`;
}

// ---------- founder note-card variants (the owner t339u) ----------
// Three distinct founder layouts for W2, W8 and founder campaigns, inspired by the Yappy ("How Yappy Came To Be": headline,
// story with the founder photo inline, signature, pill CTA) and London Brow (rounded cream note card over a soft brand
// backdrop, circular founder photo overlapping the card top, serif "Our Story", 3 values icons in circles, mission line) refs.
//   FN-CARD   rounded note card on a soft brand backdrop, circular founder photo overlapping the top of the card
//   FN-INLINE headline, story with the founder photo inline beside the paragraphs, script signature, pill CTA (Yappy)
//   FN-SIGNED branded letterhead band (logo + kicker), paper letter with a small round founder photo beside the greeting,
//             big script signature
// Real founder photo only. With no founder photo: the brand logo in a circle, else a monogram circle. Never a lifestyle
// person, never an AI person.
export const SCRIPT_STACK = "'Homemade Apple','Caveat',cursive";
const bestOn = (bg, cands) => cands.filter((c) => c && /^#[0-9a-f]{6}$/i.test(c)).sort((a, b) => cratio(b, bg) - cratio(a, bg))[0];
const ok6 = (c) => /^#[0-9a-f]{6}$/i.test(String(c || ''));

// circle: founder photo | logo in a circle | monogram
export function founderCircle(ctx, s, { size = 132, ring = null } = {}) {
  const k = ctx.k;
  const border = ring ? `border:${Math.max(4, Math.round(size / 22))}px solid ${ring};` : '';
  if (s.photo) return `<img class="fcircle" src="${A(ctx, s.photo)}" width="${size}" height="${size}" alt="${txt(s.photo_alt || 'Founder')}" style="display:block;width:${size}px;height:${size}px;border-radius:50%;object-fit:cover;object-position:center 20%;${border}margin:0 auto;">`;
  const bg = ok6(k.dominant) && cratio(k.dominant, ring || k.paper) >= 1.2 ? k.dominant : k.ink;
  const fg = bestOn(bg, [k.paper, '#FFFFFF', k.ink, '#111111']);
  if (ctx.k.logo && s.use_logo !== false) {
    return `<table role="presentation" class="fcircle" width="${size}" style="width:${size}px;margin:0 auto;background:${k.paper};border-radius:50%;${border || `border:1px solid ${k.sand};`}"><tr><td align="center" valign="middle" height="${size}" style="height:${size}px;"><img src="${A(ctx, ctx.k.logo)}" alt="${txt(k.brand)}" style="display:block;max-width:${Math.round(size * 0.62)}px;max-height:${Math.round(size * 0.5)}px;width:auto;height:auto;margin:0 auto;"></td></tr></table>`;
  }
  const mono = String(k.brand || 'B').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return `<table role="presentation" class="fcircle" width="${size}" style="width:${size}px;margin:0 auto;background:${bg};border-radius:50%;${border}"><tr><td align="center" valign="middle" height="${size}" class="disp" style="height:${size}px;color:${fg};font-size:${Math.round(size * 0.38)}px;line-height:1;">${txt(mono)}</td></tr></table>`;
}

// simple inline SVG icons for values, keyed by the real site claim
function valueIcon(label, stroke) {
  const l = String(label).toLowerCase();
  const a = `fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"`;
  let body;
  if (/ship|deliver/.test(l)) body = `<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z" ${a}/><circle cx="7" cy="18" r="1.6" ${a}/><circle cx="17.5" cy="18" r="1.6" ${a}/>`;
  else if (/return|exchange/.test(l)) body = `<path d="M4 12a8 8 0 1 0 2.4-5.7" ${a}/><path d="M4 4v4h4" ${a}/>`;
  else if (/warrant|guarantee|built for life|quality/.test(l)) body = `<path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z" ${a}/><path d="M9 12l2 2 4-4" ${a}/>`;
  else if (/organic|natural|clean|plant/.test(l)) body = `<path d="M5 19c0-8 6-14 14-14 0 8-6 14-14 14z" ${a}/><path d="M5 19l7-7" ${a}/>`;
  else body = `<path d="M12 20s-7-4.3-7-9.5A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7 2.5C19 15.7 12 20 12 20z" ${a}/>`;
  return `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" style="display:block;margin:0 auto;">${body}</svg>`;
}

function valuesRow(ctx, values, { fg, circleBg }) {
  const v = (values || []).filter(Boolean).slice(0, 3);
  if (!v.length) return '';
  const stroke = bestOn(circleBg, [fg, '#FFFFFF', '#111111']);
  return `<table role="presentation" width="100%" class="fvalues" style="margin:22px auto 0;"><tr>${v.map((x, i) => `<td align="center" valign="top" width="${Math.floor(100 / v.length)}%" style="padding:0 6px;${i > 0 ? `border-left:1px solid ${fg}33;` : ''}">
      <table role="presentation" width="48" style="width:48px;margin:0 auto 8px;background:${circleBg};border-radius:50%;"><tr><td align="center" valign="middle" height="48" style="height:48px;">${valueIcon(x, stroke)}</td></tr></table>
      <div class="caps" style="font-size:11px;line-height:1.45;letter-spacing:.12em;color:${fg};">${txt(x)}</div></td>`).join('')}</tr></table>`;
}

const signBlock = (s, k, { size = 30, align = 'left' } = {}) => `${s.sign_name ? `<p class="sign-script" style="font-family:${SCRIPT_STACK};font-size:${size}px;line-height:1.5;margin:14px 0 0;text-align:${align};color:${k.ink};">${txt(s.sign_name)}</p>` : ''}
    ${s.sign_role ? `<p class="small" style="margin:4px 0 0;opacity:.8;text-align:${align};">${txt(s.sign_role)}</p>` : ''}`;

// FN-CARD: London Brow style
export function founderNoteCard(ctx, s) {
  const k = ctx.k;
  const paras = (s.paragraphs || []).filter(Boolean);
  // soft backdrop: a light brand tint (dominant softened into paper for playful sites; sand for direct sites)
    // backdrop stays an exact palette colour (self-QA off-palette gate): sand, else the dominant colour, else tint
  const palCands = [k.sand, k.dominant, k.tint].filter(ok6);
  const backdrop = s.bg || palCands.find((c) => ok6(k.paper) ? cratio(c, k.paper) >= 1.04 : true) || palCands[0] || '#EFEDE7';
  const card = ok6(k.paper) ? (cratio(k.paper, backdrop) >= 1.06 ? k.paper : '#FFFFFF') : '#FFFFFF';
  const fg = bestOn(card, [k.ink, '#111111']);
  const circleBg = [backdrop, k.dominant, k.tint, k.sand].filter(ok6).find((c) => cratio(c, card) >= 1.12) || backdrop;
  // t343u: the founder circle now sits mostly above the card, so the gap to the eyebrow shrinks; the brand logo tops every email.
  const overlap = 66; // circle straddles the card edge (half in / half out)
  return `<tr><td align="center" class="px" data-sec="founder-note" data-layout="FN-CARD" style="background:${backdrop};padding:30px 40px 48px;">
    <div class="fnlogo" style="margin:0 auto 26px;">${logoImg(ctx, { h: 38, mb: 0, bg: backdrop })}</div>
    <table role="presentation" width="500" style="width:500px;"><tr><td align="center" style="line-height:0;font-size:0;padding:0;">
      <div style="position:relative;z-index:2;line-height:0;">${founderCircle(ctx, s, { size: 132, ring: card })}</div>
      <div style="position:relative;z-index:1;height:${overlap}px;line-height:0;font-size:0;margin-top:-${overlap}px;background:${card};border-radius:28px 28px 0 0;">&nbsp;</div>
    </td></tr><tr><td align="center" style="background:${card};border-radius:0 0 28px 28px;padding:26px 44px 38px;color:${fg};">
      ${s.kicker ? `<div class="caps kicker" style="margin-bottom:10px;color:${fg};opacity:.8;">${txt(s.kicker)}</div>` : ''}
      <h2 class="h2 fhead" data-fit="heading" style="font-size:40px;color:${fg};">${s.heading_html || txt(s.heading)}</h2>
      ${paras.map((p) => `<p class="letter" data-fit="body" style="line-height:1.7;margin:16px 0 0;color:${fg};text-align:center;">${txt(p)}</p>`).join('')}
      ${valuesRow(ctx, s.values, { fg, circleBg })}
      ${s.mission ? `<p class="letter" style="font-family:${k.dispStack};font-style:${k.dispCat === 'serif' ? 'italic' : 'normal'};font-size:19px;line-height:1.4;margin:22px 0 0;color:${fg};">${txt(s.mission)}</p>` : ''}
      ${signBlock(s, { ...k, ink: fg }, { size: 28, align: 'center' })}
      <div style="margin-top:24px;">${button(ctx, s.cta, s.href)}</div>
    </td></tr></table>
  </td></tr>`;
}

// FN-INLINE: Yappy style
export function founderInline(ctx, s) {
  const k = ctx.k;
  const paras = (s.paragraphs || []).filter(Boolean);
  const bg = s.bg || k.paper;
  const fg = bestOn(bg, [k.ink, '#111111']);
  const first = paras.slice(0, Math.max(1, Math.ceil(paras.length / 2)));
  const rest = paras.slice(first.length);
  return `<tr><td align="center" class="px" data-sec="founder-note" data-layout="FN-INLINE" style="background:${bg};padding:46px 48px 46px;color:${fg};">
    ${logoImg(ctx, { h: 36, mb: 20, bg })}
    ${s.kicker ? `<div class="caps kicker" style="margin-bottom:10px;">${txt(s.kicker)}</div>` : ''}
    <h2 class="h2 fhead" data-fit="heading" style="margin-bottom:26px;">${s.heading_html || txt(s.heading)}</h2>
    <table role="presentation" width="504" style="width:504px;"><tr>
      <td class="stack" valign="top" width="300" style="width:300px;padding-right:24px;text-align:left;">
        ${s.greeting ? `<p class="letter hello" style="font-family:${k.dispStack};font-style:${k.dispCat === 'serif' ? 'italic' : 'normal'};font-size:22px;line-height:1.2;margin:0 0 14px;">${txt(s.greeting)}</p>` : ''}
        ${first.map((p) => `<p class="letter" data-fit="body" style="line-height:1.7;margin:0 0 14px;text-align:left;">${txt(p)}</p>`).join('')}
      </td>
      <td class="stack fside" valign="top" width="180" align="center" style="width:180px;">${founderCircle(ctx, s, { size: 172 })}</td>
    </tr></table>
    ${rest.length ? `<table role="presentation" width="504" style="width:504px;"><tr><td style="text-align:left;">${rest.map((p) => `<p class="letter" data-fit="body" style="line-height:1.7;margin:14px 0 0;text-align:left;">${txt(p)}</p>`).join('')}</td></tr></table>` : ''}
    <table role="presentation" width="504" style="width:504px;"><tr><td align="left">
      ${signBlock(s, k, { size: 32, align: 'center' })}
      <div style="margin-top:24px;text-align:center;">${button(ctx, s.cta, s.href)}</div>
    </td></tr></table>
  </td></tr>`;
}

// FN-SIGNED: branded letterhead band + paper letter with a small round founder photo beside the greeting
export function founderSigned(ctx, s) {
  const k = ctx.k;
  const paras = (s.paragraphs || []).filter(Boolean);
  const headBg = s.head_bg || (ok6(k.dominant) ? k.dominant : k.ink);
  const headFg = bestOn(headBg, [k.ink, '#111111', '#FFFFFF', k.paper]);
  return `<tr><td align="center" class="px" data-sec="founder-note" data-layout="FN-SIGNED" data-part="letterhead" style="background:${headBg};color:${headFg};padding:34px 40px 30px;">
    ${logoImg(ctx, { h: 34, mb: 14, bg: headBg })}
    ${s.kicker ? `<div class="caps kicker" style="margin-bottom:8px;color:${headFg};opacity:.85;">${txt(s.kicker)}</div>` : ''}
    <h2 class="h2 fhead" data-fit="heading" style="font-size:40px;color:${headFg};">${s.heading_html || txt(s.heading)}</h2>
  </td></tr>
  <tr><td class="px" data-sec="founder-note" data-layout="FN-SIGNED" data-part="letter" style="background:${k.paper};padding:34px 56px 44px;">
    <table role="presentation" width="488" style="width:488px;"><tr>
      <td valign="middle" width="92" style="width:92px;padding-right:18px;">${founderCircle(ctx, s, { size: 84 })}</td>
      <td valign="middle" style="text-align:left;">
        <p class="letter hello" style="font-family:${k.dispStack};font-style:${k.dispCat === 'serif' ? 'italic' : 'normal'};font-size:26px;line-height:1.2;margin:0;">${txt(s.greeting || 'Hi there,')}</p>
      </td></tr></table>
    <table role="presentation" width="488" style="width:488px;"><tr><td style="text-align:left;padding-top:18px;">
      ${paras.map((p) => `<p class="letter" data-fit="body" style="line-height:1.7;margin:0 0 16px;text-align:left;">${txt(p)}</p>`).join('')}
      ${signBlock(s, k, { size: 36, align: 'center' })}
      <div style="margin-top:26px;text-align:center;">${button(ctx, s.cta, s.href)}</div>
    </td></tr></table>
  </td></tr>`;
}

// shared helpers for the extended section library (sections-x.js)
export const _x = { txt, tile, stars, who, head, A, tileColour, priceHtml, logoImg, codeChip, signBlock, bestOn, valuesRow };

// t61 (the owner t419u): customer-reviews hero. Logo, eyebrow, review-led headline, sub, Shop now, then real customer review cards
// (photo, stars, quote, name) on a tint band right below, so the hero still shows images above the fold.
// t57 v225: quotes are cut at a word boundary with an ellipsis, never mid-word ("smell is ama")
export function clipWords(q, n) {
  const s = String(q || '').replace(/\s+/g, ' ').trim();
  if (s.length <= n) return s;
  const cut = s.slice(0, n + 1); const i = cut.lastIndexOf(' ');
  return (i > n * 0.55 ? cut.slice(0, i) : s.slice(0, n)).replace(/[\s,;:.!?\-–—]+$/, '') + '…';
}
export function heroReviews(ctx, s) {
  const k = ctx.k;
  const g = k.paper, tint = k.sand && cratio(k.sand, k.paper) >= 1.03 ? k.sand : (k.tint || k.paper);
  const cards = (s.review_cards || []).filter((c) => customerPhoto(c, ctx.cat)).slice(0, 3); // t64r4: customer photos only
  if (cards.length < 2) return '';
  const r = Math.min(16, Number(k.radius) || 0);
  const w = cards.length === 2 ? 240 : 168;
  const card = (c) => `<td class="rv-col" width="${w + 12}" valign="top" style="padding:0 6px;"><div class="rv-card" style="height:100%;box-sizing:border-box;background:#FFFFFF;border-radius:${r}px;overflow:hidden;box-shadow:0 6px 18px rgba(0,0,0,.08);text-align:left;">
      <img src="${A(ctx, c.photo)}" width="${w}" alt="" style="width:100%;height:${cards.length === 2 ? 200 : 150}px;object-fit:cover;display:block;">
      <div style="padding:12px 14px 16px;color:#1A1A1A;"><div style="color:${k.pop && cratio(k.pop, '#FFFFFF') >= 2 ? k.pop : '#D4A017'};font-size:14px;letter-spacing:2px;">&#9733;&#9733;&#9733;&#9733;&#9733;</div>
      <div class="sans" data-fit="review" style="font-size:14px;line-height:1.45;margin:8px 0 8px;">&ldquo;${txt(clipWords(c.quote, cards.length === 2 ? 150 : 104))}&rdquo;</div>
      <div class="caps" style="font-size:11px;opacity:.7;">${txt(c.name || 'Verified buyer')}</div></div></div></td>`;
  return `<tr><td align="center" class="px" data-sec="hero" data-hero="H-REVIEWS" style="background:${g};color:${k.ink};padding:30px 40px 26px;text-align:center;">
    ${logoImg(ctx, { h: LOGO_MIN_H, mb: 24, bg: g })}
    ${s.kicker ? `<div class="caps kicker" style="opacity:.85;margin-bottom:12px;">${txt(s.kicker)}</div>` : ''}
    <h1 class="h1" data-fit="headline">${s.headline_html || txt(s.headline)}</h1>
    ${s.sub ? `<p class="body" data-fit="sub" style="max-width:420px;margin:16px auto 20px;">${txt(s.sub)}</p>` : '<div style="height:18px"></div>'}
    ${button(ctx, s.cta, s.href, { on: g, align: 'center' })}
  </td></tr>
  <tr><td align="center" data-sec="hero" data-hero-part="reviews" style="background:${tint};padding:26px 12px 30px;"><table role="presentation" class="rv-row" cellpadding="0" cellspacing="0" align="center"><tr>${cards.map(card).join('')}</tr></table></td></tr>`;
}


// ---------- t57 v252 (the owner t560u/t561u): text-led heroes ----------
// Some heroes have no photo on purpose (Haiku picks them per email angle, across welcomes AND campaigns). Each is the same centred
// stack (logo -> eyebrow -> headline -> sub -> Shop Now) on one brand background, led by a different element. Only real data is shown:
// the offer number only on welcome emails that carry the welcome offer, the quote only from a real review, the stat only from the
// store's own review stats. No pasted product, no photo, no split. Headings stay weight 400.
export const TEXT_HERO_STYLES = ['T-HEADLINE', 'T-OFFER', 'T-QUOTE', 'T-STAT', 'T-LETTER'];
export function textHeroOk(style, { hasOffer = false, quote = null, stats = null } = {}) {
  if (style === 'T-OFFER') return !!hasOffer;
  if (style === 'T-QUOTE') return !!(quote && quote.quote);
  if (style === 'T-STAT') return !!(stats && stats.rating && stats.count);
  return TEXT_HERO_STYLES.includes(style);
}
const bestInk = (k, bg) => [k.ink, '#111111', '#FFFFFF'].filter(ok6).sort((a, b) => cratio(b, bg) - cratio(a, bg))[0];
export function heroText(ctx, s) {
  const k = ctx.k; const st = s.text_style || 'T-HEADLINE';
  const offerAmt = k.ob && /\d/.test(String(k.ob.amount || '')) ? String(k.ob.amount) : '';
  const style = (st === 'T-OFFER' && !offerAmt) || (st === 'T-QUOTE' && !(s.text_quote && s.text_quote.quote)) || (st === 'T-STAT' && !(s.text_stat && s.text_stat.rating)) ? 'T-HEADLINE' : st;
  const band = style === 'T-OFFER' && ok6(k.pop) ? k.pop : style === 'T-QUOTE' || style === 'T-LETTER' ? (k.paper || '#FFFFFF') : (k.sand || k.paper || '#FFFFFF');
  const fg = style === 'T-OFFER' && ok6(k.popInk) && cratio(k.popInk, band) >= 4.5 ? k.popInk : bestInk(k, band);
  const head = s.headline_html || txt(s.headline);
  const kicker = s.kicker ? '<div class="caps kicker" style="opacity:.85;margin-bottom:12px;">' + txt(s.kicker) + '</div>' : '';
  const sub = s.sub ? '<p class="body" data-fit="sub" style="max-width:440px;margin:16px auto 22px;">' + txt(s.sub) + '</p>' : '<div style="height:20px"></div>';
  const cta = button(ctx, s.cta, s.href, { on: band, align: 'center' });
  const logo = logoImg(ctx, { h: LOGO_MIN_H, mb: 26, bg: band });
  let lead = '';
  // v263 (Taffy W1 "$8 OFF" twice): the big amount is dropped when the headline / kicker already states the same amount
  const amtCore = (String(offerAmt).match(/[$\u00a3\u20ac]?\s?\d+(?:[.,]\d+)?\s?%?/) || [''])[0].replace(/\s/g, '');
  const said = amtCore && String((s.headline_html || s.headline || '') + ' ' + (s.kicker || '')).replace(/<[^>]+>|&nbsp;|\u00a0|\s/g, '').toLowerCase().includes(amtCore.toLowerCase());
  if (style === 'T-OFFER' && !said) lead = '<div class="disp" data-text-hero-lead="offer" style="font-size:84px;line-height:1;font-weight:400;margin:4px 0 14px;">' + txt(offerAmt) + '</div>';
  if (style === 'T-QUOTE') {
    const q = s.text_quote; const name = cleanReviewerName(q.name || '') || 'Verified Customer';
    lead = '<div data-text-hero-lead="quote" style="max-width:460px;margin:0 auto 26px;"><div aria-hidden="true" class="disp" style="font-size:72px;line-height:.6;height:34px;opacity:.35;">&ldquo;</div><p class="body" style="font-size:21px;line-height:1.45;margin:6px 0 12px;">' + txt(q.quote) + '</p><div class="caps" style="font-weight:700;font-size:12px;letter-spacing:.08em;">' + txt(name) + '</div></div><div style="width:48px;height:2px;background:currentColor;opacity:.25;margin:0 auto 22px;font-size:0;line-height:0;">&nbsp;</div>';
  }
  if (style === 'T-STAT') {
    const r = s.text_stat; const rating = (+r.rating).toFixed(1); const count = (+r.count).toLocaleString('en-US');
    lead = '<div data-text-hero-lead="stat" style="margin:0 auto 18px;"><div class="disp" style="font-size:78px;line-height:1;font-weight:400;">' + rating + '<span style="font-size:40px;vertical-align:top;">&#9733;</span></div><div class="caps" style="font-weight:700;font-size:12px;letter-spacing:.08em;margin-top:8px;">from ' + count + ' reviews</div></div>';
  }
  const inner = kicker + '<h1 class="h1" data-fit="headline">' + head + '</h1>' + sub + cta;
  const body = style === 'T-LETTER'
    ? '<div data-text-hero-lead="letter" style="position:relative;max-width:470px;margin:0 auto;"><div style="position:absolute;left:10px;top:10px;right:-10px;bottom:-10px;background:' + (k.sand || '#EEEEEE') + ';border-radius:' + Math.min(18, Number(k.radius) || 0) + 'px;"></div><div style="position:relative;background:' + (cratio('#FFFFFF', band) >= 1.06 ? '#FFFFFF' : (k.sand || '#F6F6F6')) + ';border-radius:' + Math.min(18, Number(k.radius) || 0) + 'px;padding:34px 30px 32px;color:' + bestInk(k, '#FFFFFF') + ';">' + inner + '</div></div>'
    : lead + inner;
  return '<tr><td align="center" class="px" data-sec="hero" data-hero="' + style + '" data-text-hero="1" style="background:' + band + ';color:' + fg + ';padding:34px 44px 48px;text-align:center;">' + logo + body + '</td></tr>';
}
