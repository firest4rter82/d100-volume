import { productButton } from './cta-label.js';
// Section library, part Z (t404u): the remaining section types from the Figma "Applicable To All Niches" page
// (docs/figma/SECTION-LIBRARY.md has the frame ids, geometry and data needs for every id used here).
// Same rules as sections.js / -x / -y: brand tokens only, real catalogue / plan data only, every block carries data-sec plus
// data-hero / data-layout / data-closing / data-footer with its library id. A section whose data is missing returns '' (or the
// nearest built layout for heroes), so the variety pass can offer it safely; the pass also checks the data before picking it.
// Decorative shapes (rays, rings, waves, ribbons, patterns, stickers) are inline SVG, like the existing dividers.
import { button, cratio, _x, SCRIPT_STACK, libraryFooterNav, accentLine, footerLogo } from './sections.js';
import { noArrows } from '../../no-arrows.js';
import { customerPhoto, podiumOk } from './quality-lock.js';
import { _y, heroEditorial, heroOverlay } from './sections-y.js';
import { socialIcons } from '../../templates/blocks/footer.js';
import { esc } from '../../util.js';

const { txt, tile, stars, head, A, priceHtml, logoImg, codeChip, bestOn } = _x;
const { ok6, rad, spacer, strip, sentences, headline, bandOn, textOn, photo, pic, isDark, logoStrip, shortName, accentOf, heroCopy, footerColours, footerLegal } = _y;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const money = (v) => { const n = Number(String(v).replace(/[^\d.]/g, '')); return Number.isFinite(n) && n > 0 ? (Number.isInteger(n) ? String(n) : n.toFixed(2)) : ''; };
const soft = (k, ground) => [k.sand, k.tint].filter(ok6).find((c) => cratio(c, ground || k.paper) >= 1.04 && cratio(k.ink, c) >= 4.5) || k.paper;
const accentOn = (k, bg) => accentOf(k, bg) || textOn(k, bg);
// "49% OFF" -> { num: '49%', word: 'OFF' }; "A FREE GIFT" -> { num: 'A FREE GIFT', word: '' }
export function offerParts(k) {
  const a = String((k && k.ob && k.ob.amount) || '').trim();
  const m = a.match(/^([$£€]?\d+(?:\.\d+)?%?)\s*(.*)$/);
  return m ? { num: m[1], word: m[2].toUpperCase(), all: a } : { num: a, word: '', all: a };
}
const purl = (x) => (typeof x === 'string' ? x : x && x.url) || '';
const pkind = (x) => (typeof x === 'string' ? '' : (x && x.kind) || '');
const fmtN = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
// a caption that tells same-named products apart (Ridge: five products are all "Ridge Wallet"): add the variant when the
// name repeats in the set
const labelOf = (it, set, max = 30) => { const dup = (set || []).filter((x) => x && x.name === it.name).length > 1; return dup && it.sub ? `${shortName(it.name, 16)} · ${shortName(it.sub, max - 12)}` : shortName(it.name, max); };
const hasOffer = (k) => !!(k && k.ob && k.ob.amount && /\d/.test(k.ob.amount));
const svgWrap = (w, h, body, extra = '') => `<svg class="fluid motif" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" style="display:block;width:${w}px;height:${h}px;${extra}">${body}</svg>`;
const bgImg = (ctx, url, focus = 'center') => `background-image:url('${A(ctx, url)}');background-size:cover;background-position:${focus};`;
const ruleLine = (c, op = 0.25) => `<div style="height:1px;background:${c};opacity:${op};font-size:0;line-height:0;">&nbsp;</div>`;
const codeLine = (ctx, fg) => ctx.k.ob.code ? `<div style="margin:0 0 22px;">${codeChip(ctx, fg)}</div>` : '';
const words = (h) => strip(h).replace(/[^A-Za-z0-9À-ÿ' -]+/g, ' ').split(/\s+/).filter(Boolean);
const bigWordOf = (s) => {
  const w = words(s.headline_html || s.headline).filter((x) => x.length >= 4 && x.length <= 9 && !/^(the|and|your|with|for|you|our|more|less|that|this|from|here|just)$/i.test(x));
  return String(s.big_word || w.sort((a, b) => b.length - a.length)[0] || '').replace(/[^A-Za-z0-9À-ÿ'-]/g, '');
};

export const Z_CSS = `
/* v257 (Taffy C15 "slanted" letter card): a fixed-width table inside the 564px M-CARD never runs past the card edge */
table.z-cardmode table[width]{max-width:100% !important}
@media only screen and (max-width:599px){
  td.z-col{display:block !important;width:100% !important;box-sizing:border-box !important}
  td.z-col-pad{padding:22px 20px !important}
  div.z-full{width:100% !important;max-width:100% !important;box-sizing:border-box !important}
  td[data-layout="M-CARD"]{padding:12px 8px !important}
  table.z-cardmode{width:100% !important;table-layout:fixed !important}
  table.z-cardmode>tbody>tr>td{max-width:100%;overflow:hidden}
  div.z-full table{width:100% !important}
  div.z-full .z-photo,div.z-full .y-photo{width:100% !important}
  .z-edge td{width:33% !important}.z-edge td:nth-child(2){width:31% !important}
  .z-circles td{width:33% !important}
  .z-story{height:auto !important}.z-story>div{position:static !important;border:0 !important;margin:0 0 10px !important}
  .z-story .y-photo{width:100% !important;height:260px !important}
  table.z-full,table.z-card,table.z-grid3,table.z-grid2,table.z-tiers,table.z-ticket,table.z-guide,table.z-edge,table.z-gal,table.z-coll,table.z-split,table.z-sale,table.z-vs{width:100% !important}
  .z-photo{width:100% !important;height:auto !important;max-height:440px}
  .z-num{font-size:84px !important;line-height:.92 !important}
  .z-mega{font-size:120px !important}
  .z-script{font-size:72px !important}
  .z-repeat{font-size:38px !important}
  .z-ring{width:300px !important;height:300px !important}
  .z-ring .z-num{font-size:70px !important}
  .z-grid3 td.z-g{width:50% !important;display:inline-block !important;box-sizing:border-box !important;vertical-align:top}
  .z-grid3 .z-photo{height:190px !important}
  .z-edge td{padding:0 2px !important}
  .z-edge .z-photo{height:200px !important}
  .z-tiers td.z-tier{display:block !important;width:100% !important;border-left:0 !important;border-top:1px solid currentColor !important;padding:16px 0 !important}
  .z-tiers td.z-tier:first-child{border-top:0 !important}
  .z-timer td.z-box{width:30% !important}
  .z-timer .z-digit{font-size:46px !important}
  .z-guide td.z-col{display:block !important;width:100% !important}
  .z-guide .z-photo{height:320px !important}
  .z-circles td{padding:0 2px !important}
  .z-circles .z-circ{width:110px !important;height:110px !important}
  .z-circles .z-circ-c{width:140px !important;height:140px !important}
  .z-sticker{width:104px !important;height:104px !important;right:6px !important;top:6px !important}
  .z-badge{width:70px !important;height:70px !important}
  .z-mason .z-photo{height:auto !important}
  .z-ticks td.z-col{text-align:center !important}
  .z-ticks .z-tick-list{display:inline-block !important;text-align:left !important}
  .z-stagger td.z-col{display:block !important;width:100% !important;padding:0 0 12px !important}
  .z-pills .z-pill{margin:5px 3px !important;white-space:normal !important}
  .z-water{font-size:72px !important}
  .z-cats td.z-cat{display:inline-block !important;width:48% !important;box-sizing:border-box !important}
}`;

// ===================================================================================================================
// HEROES
// ===================================================================================================================
// the hero photo below a copy band (shared by several layouts): packshots get the stroked frame, scenes fill the width
const photoBelow = (ctx, s, h = 400, bg = null) => `<tr><td style="background:${bg || ctx.k.paper};line-height:0;font-size:0;">${pic(ctx, s.image, 600, h, { kind: s.img_kind, focus: s.focus || 'center' })}</td></tr>`;
const ctaBlock = (ctx, s, fg, onBand, align = 'center') => `${codeLine(ctx, fg)}<div style="text-align:${align};">${button(ctx, s.cta, s.href, { align, on: onBand })}</div>`;

// H-BIGOFFER (Capital 253:1000, Airback 253:1210): small line, HUGE offer number, small line, stacked; photo behind with a fade.
export function heroBigOffer(ctx, s) {
  const k = ctx.k;
  const o = offerParts(k);
  if (!hasOffer(k)) return heroOverlay(ctx, s);
  const img = s.image && s.img_kind !== 'packshot';
  const bg = img ? k.ink : bandOn(k, k.paper, 1.2);
  const fg = img ? '#FFFFFF' : textOn(k, bg);
  const acc = img ? fg : accentOn(k, bg);
  const top = s.kicker || strip(headline(s)).split(/\s+/).slice(0, 4).join(' ');
  const shade = img ? 'text-shadow:0 4px 20px rgba(0,0,0,.55);' : '';
  return `${logoStrip(ctx, img ? k.paper : bg)}<tr><td class="px" data-sec="hero" data-hero="H-BIGOFFER" align="center" style="background-color:${bg};${img ? `background-image:linear-gradient(180deg,rgba(0,0,0,.25) 0%,rgba(0,0,0,.55) 100%),url('${A(ctx, s.image)}');background-size:cover;background-position:${s.focus || 'center'};` : ''}color:${fg};padding:70px 36px 64px;">
    <div class="disp" style="font-size:44px;line-height:1.05;${shade}color:${fg};">${txt(top)}</div>
    ${(o.num + ' ' + o.word).trim().length <= 8
      ? `<div class="disp z-num z-mega" style="font-size:${(o.num + o.word).length > 6 ? 104 : 122}px;line-height:.95;margin:10px 0 4px;${shade}color:${acc};white-space:nowrap;">${txt((o.num + ' ' + o.word).trim())}</div>`
      : `<div class="disp z-num z-mega" style="font-size:${o.num.length > 4 ? 104 : 132}px;line-height:.92;margin:8px 0 4px;${shade}color:${acc};">${txt(o.num)}${o.word ? `<br><span style="font-size:.5em;">${txt(o.word)}</span>` : ''}</div>`}
    ${s.sub ? `<p class="body" data-fit="sub" style="max-width:440px;margin:18px auto 22px;color:${fg};${shade}">${txt(s.sub)}</p>` : spacer(22)}
    ${ctaBlock(ctx, s, fg, img ? '#1A1A1A' : bg)}
  </td></tr>`;
}

// H-CONTINUE (Airback 253:1210): the headline starts over the photo and finishes BELOW it in the accent colour.
export function heroContinue(ctx, s) {
  const k = ctx.k;
  const w = strip(headline(s)).split(/\s+/);
  if (w.length < 4 || !s.image) return heroOverlay(ctx, s);
  const cut = Math.ceil(w.length / 2);
  const acc = accentOn(k, k.paper);
  return `${logoStrip(ctx, k.paper)}<tr><td class="px" data-sec="hero" data-hero="H-CONTINUE" align="center" valign="bottom" style="background-color:${k.ink};background-image:linear-gradient(180deg,rgba(0,0,0,0) 30%,rgba(0,0,0,.6) 100%),url('${A(ctx, s.image)}');background-size:cover;background-position:${s.focus || 'center'};height:430px;padding:0 36px 26px;">
    <div class="h1" data-fit="headline" style="color:#FFFFFF;font-size:62px;line-height:.98;">${txt(w.slice(0, cut).join(' '))}</div>
  </td></tr>
  <tr><td class="px" align="center" style="background:${k.paper};color:${k.ink};padding:22px 40px 44px;">
    <div class="h1" style="color:${acc};font-size:52px;line-height:1;">${txt(w.slice(cut).join(' '))}</div>
    ${s.sub ? `<p class="body" data-fit="sub" style="max-width:440px;margin:18px auto 22px;">${txt(s.sub)}</p>` : spacer(22)}
    ${ctaBlock(ctx, s, k.ink, k.paper)}
  </td></tr>`;
}

// H-REPEAT (Holy Pals 253:1013): one short word stacked five times (fading) beside the big offer, sparkles around.
export function heroRepeat(ctx, s) {
  const k = ctx.k;
  const o = offerParts(k);
  const word = (s.repeat_word || bigWordOf(s) || 'EXTRA').toUpperCase().slice(0, 8);
  const bg = bandOn(k, k.paper, 1.3);
  const fg = textOn(k, bg);
  const acc = accentOn(k, bg);
  const stack = [1, 0.7, 0.45, 0.25, 0.12].map((op, i) => `<div class="disp z-repeat"${i ? ' aria-hidden="true"' : ''} style="font-size:${word.length > 6 ? 40 : 52}px;line-height:1;opacity:${op};color:${fg};">${txt(word)}</div>`).join('');
  const spark = (x, y, r) => `<path d="M${x},${y - r} L${x + r * 0.28},${y - r * 0.28} L${x + r},${y} L${x + r * 0.28},${y + r * 0.28} L${x},${y + r} L${x - r * 0.28},${y + r * 0.28} L${x - r},${y} L${x - r * 0.28},${y - r * 0.28} Z" fill="${acc}"/>`;
  const big = hasOffer(k) ? `<div class="disp z-num" style="font-size:${o.num.length > 3 ? 92 : 112}px;line-height:.9;white-space:nowrap;color:${acc};">${txt(o.num)}</div><div class="disp" style="font-size:52px;line-height:1;color:${fg};">${txt(o.word || 'OFF')}</div>` : `<h1 class="h1" data-fit="headline" style="font-size:52px;color:${fg};">${headline(s)}</h1>`;
  return `${isDark(bg) ? logoStrip(ctx, bg) : ''}<tr><td class="px" data-sec="hero" data-hero="H-REPEAT" align="center" style="background:${bg};color:${fg};padding:${isDark(bg) ? 20 : 30}px 30px 48px;">
    ${isDark(bg) ? '' : logoImg(ctx, { h: 38, mb: 18, bg })}
    ${svgWrap(540, 40, `${spark(40, 20, 16)}${spark(500, 22, 12)}`, 'margin:0 auto;')}
    <table role="presentation" class="z-full" width="540" style="margin:6px auto 0;"><tr>
      <td class="z-col" width="270" align="center" valign="middle">${stack}</td>
      <td class="z-col" width="270" align="center" valign="middle" style="padding-top:10px;">${s.kicker ? `<div class="caps kicker" style="margin-bottom:8px;color:${fg};">${txt(s.kicker)}</div>` : ''}${big}</td>
    </tr></table>
    ${s.sub ? `<p class="body" data-fit="sub" style="max-width:440px;margin:24px auto 22px;color:${fg};">${txt(s.sub)}</p>` : spacer(26)}
    ${ctaBlock(ctx, s, fg, bg)}
  </td></tr>${s.image ? photoBelow(ctx, s, 380, bg) : ''}`;
}

// H-RAYS (Fat Buddha 253:1015): thin rays converging on the centre of a dark band, headline + offer, photo framed below.
export function heroRays(ctx, s) {
  const k = ctx.k;
  const bg = isDark(k.ink) ? k.ink : bandOn(k, k.paper, 3);
  const fg = textOn(k, bg);
  const acc = accentOn(k, bg);
  const rays = []; for (let i = 0; i < 13; i++) { const y = 10 + i * 30; rays.push(`<line x1="0" y1="${y}" x2="300" y2="200" stroke="${acc}" stroke-width="1" opacity=".55"/><line x1="600" y1="${y}" x2="300" y2="200" stroke="${acc}" stroke-width="1" opacity=".55"/>`); }
  return `${logoStrip(ctx, bg)}<tr><td data-sec="hero" data-hero="H-RAYS" align="center" style="background:${bg};color:${fg};padding:0;">
    <div style="position:relative;">${svgWrap(600, 400, rays.join(''), `background:${bg};`)}
      <div class="px" style="position:absolute;left:0;right:0;top:70px;padding:0 50px;text-align:center;">
        ${s.kicker ? `<div class="caps kicker" style="margin-bottom:12px;color:${acc};">${txt(s.kicker)}</div>` : ''}
        <h1 class="h1" data-fit="headline" style="font-size:64px;color:${fg};">${headline(s)}</h1>
        ${hasOffer(k) && !strip(headline(s)).includes(offerParts(k).num) ? `<div class="disp" style="font-size:46px;line-height:1;margin-top:14px;color:${acc};">${txt(offerParts(k).all)}</div>` : ''}
      </div></div>
  </td></tr>
  <tr><td class="px" align="center" style="background:${bg};color:${fg};padding:6px 60px 44px;">
    ${s.image ? `<div style="margin:0 auto 26px;width:440px;" class="z-photo">${pic(ctx, s.image, 440, 330, { kind: s.img_kind, focus: s.focus || 'center', r: rad(k, 16) })}</div>` : ''}
    ${s.sub ? `<p class="body" data-fit="sub" style="max-width:440px;margin:0 auto 22px;color:${fg};">${txt(s.sub)}</p>` : ''}
    ${ctaBlock(ctx, s, fg, bg)}
  </td></tr>`;
}

// H-STICKER (Conscious 253:1014): full photo with the copy over a fade and a round sticker badge in the top corner.
export function heroSticker(ctx, s) {
  const k = ctx.k;
  const label = strip(s.sticker || (hasOffer(k) ? offerParts(k).all : s.kicker || '')).toUpperCase().slice(0, 22);
  if (!label || !s.image) return heroOverlay(ctx, s);
  const sb = accentOf(k, '#FFFFFF') || k.pop || k.ink;
  const sf = textOn(k, sb);
  const sticker = `<div class="z-sticker" style="position:absolute;right:30px;top:26px;width:132px;height:132px;border-radius:50%;background:${sb};color:${sf};transform:rotate(-10deg);display:table;text-align:center;box-shadow:0 0 0 4px rgba(255,255,255,.9);"><div class="caps" style="display:table-cell;vertical-align:middle;font-size:15px;line-height:1.25;letter-spacing:.08em;padding:0 14px;">${txt(label)}</div></div>`;
  return `${logoStrip(ctx, k.paper)}<tr><td class="px" data-sec="hero" data-hero="H-STICKER" align="center" valign="bottom" style="position:relative;background-color:${k.ink};background-image:linear-gradient(180deg,rgba(0,0,0,0) 30%,rgba(0,0,0,.7) 100%),url('${A(ctx, s.image)}');background-size:cover;background-position:${s.focus || 'center'};padding:0 44px 46px;color:#FFFFFF;">
    <div style="position:relative;height:300px;" class="y-over-gap">${sticker}</div>
    ${heroCopy(ctx, s, { fg: '#FFFFFF', onBand: '#1A1A1A' })}
  </td></tr>`;
}

// H-SCRIPT (Fenty 33:16638, Royal Codes 253:1039, Manscaped 33:9321): spaced caps line + one huge handwritten word.
export function heroScript(ctx, s) {
  const k = ctx.k;
  const word = s.script_word || bigWordOf(s);
  if (!word) return heroEditorial(ctx, s);
  const g = soft(k);
  const acc = accentOn(k, g);
  const rest = strip(headline(s)).replace(new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'), '').replace(/\s+/g, ' ').trim();
  return `<tr><td class="px" data-sec="hero" data-hero="H-SCRIPT" align="center" style="background:${g};color:${k.ink};padding:30px 40px 34px;">
    ${logoImg(ctx, { h: 38, mb: 26, bg: g })}
    ${s.kicker ? `<div class="caps" style="font-size:16px;letter-spacing:.32em;margin-bottom:4px;">${txt(s.kicker)}</div>` : ''}
    <div class="z-script" style="font-family:${SCRIPT_STACK};font-size:${word.length > 7 ? 82 : 104}px;line-height:1.3;color:${acc};margin:0 0 22px;padding-bottom:10px;">${txt(word)}</div>
    ${rest ? `<h1 class="h1" data-fit="headline" style="font-size:40px;">${txt(rest)}</h1>` : ''}
    ${s.sub ? `<p class="body" data-fit="sub" style="max-width:440px;margin:16px auto 20px;">${txt(s.sub)}</p>` : spacer(20)}
    ${ctaBlock(ctx, s, k.ink, g)}
  </td></tr>${s.image ? photoBelow(ctx, s, 400, g) : ''}`;
}

// H-GRADIENT (Mediclo 253:1219): a soft two-colour mesh band, caps headline with an offset accent shadow, bar button, photo below.
export function heroGradient(ctx, s) {
  const k = ctx.k;
  const c1 = [k.dominant, k.tint, k.sand].filter(ok6).find((c) => cratio(c, k.paper) >= 1.1) || k.sand || k.paper;
  const c2 = [k.tint, k.sand, k.paper, k.dominant, k.displayAccent].filter(ok6).find((c) => c !== c1 && cratio(c, c1) >= 1.05 && cratio(c, c1) <= 2.4) || k.paper;
  const fg = textOn(k, c1);
  const sh = accentOf(k, c1) || c2;
  return `<tr><td class="px" data-sec="hero" data-hero="H-GRADIENT" align="center" style="background-color:${c1};background-image:radial-gradient(circle at 15% 20%,${c2} 0%,rgba(255,255,255,0) 55%),radial-gradient(circle at 85% 85%,${k.paper} 0%,rgba(255,255,255,0) 50%);color:${fg};padding:34px 40px 48px;">
    ${logoImg(ctx, { h: 38, mb: 30, bg: c1 })}
    ${s.kicker ? `<div class="caps kicker" style="margin-bottom:14px;color:${fg};">${txt(s.kicker)}</div>` : ''}
    <h1 class="h1" data-fit="headline" style="font-size:56px;text-transform:uppercase;color:${fg};text-shadow:3px 3px 0 ${sh};">${headline(s)}</h1>
    ${s.sub ? `<p class="body" data-fit="sub" style="max-width:440px;margin:18px auto 24px;color:${fg};">${txt(s.sub)}</p>` : spacer(24)}
    ${ctaBlock(ctx, s, fg, c1)}
  </td></tr>${s.image ? photoBelow(ctx, s, 420, c1) : ''}`;
}

// H-MASONRY (Notice 253:1197): small caps title, three columns of photos with different heights, dot clusters, button.
export function heroMasonry(ctx, s) {
  const k = ctx.k;
  const ims = [s.image, ...(s.images || [])].filter(Boolean).slice(0, 6);
  if (ims.length < 5) return heroEditorial(ctx, s);
  const r = rad(k, 8);
  const hs = [[200, 150], [160, 190], [200, 150]];
  const col = (i) => `<td class="z-col-m" width="33%" valign="top" style="padding:${i === 1 ? 26 : 0}px 5px 0;">${photo(ctx, ims[i], 174, hs[i][0], { r })}${spacer(10)}${ims[i + 3] ? photo(ctx, ims[i + 3], 174, hs[i][1], { r }) : ''}</td>`;
  const dots = `<div style="font-size:0;line-height:0;margin:14px 0 0;">${svgWrap(60, 6, [0, 1, 2].map((i) => `<circle cx="${10 + i * 20}" cy="3" r="3" fill="${k.ink}"/>`).join(''), 'margin:0 auto;')}</div>`;
  return `<tr><td class="px" data-sec="hero" data-hero="H-MASONRY" align="center" style="background:${k.paper};color:${k.ink};padding:28px 34px 40px;">
    ${logoImg(ctx, { h: 38, mb: 20, bg: k.paper })}
    ${s.kicker ? `<div class="caps kicker" style="margin-bottom:10px;">${txt(s.kicker)}</div>` : ''}
    <h1 class="h1" data-fit="headline" style="font-size:40px;">${headline(s)}</h1>${spacer(18)}
    <table role="presentation" class="z-full z-mason" width="540" style="margin:0 auto;"><tr>${col(0)}${col(1)}${col(2)}</tr></table>
    ${s.sub ? `<p class="body" data-fit="sub" style="max-width:440px;margin:18px auto 20px;">${txt(s.sub)}</p>` : spacer(20)}
    ${ctaBlock(ctx, s, k.ink, k.paper)}
  </td></tr>`;
}

// H-FLY (MaryJae 253:1044, SmoothieBox 253:1201): two-tone caps headline, then the product with cut-out pieces flying around
// it on the brand ground. Needs real cut-outs (image kit); without them it falls back to the editorial hero.
export function heroFly(ctx, s) {
  const k = ctx.k;
  const cuts = (s.cutouts || []).filter(Boolean);
  if (cuts.length < 3) return heroEditorial(ctx, s);
  const bg = bandOn(k, k.paper, 1.25);
  const fg = textOn(k, bg);
  const acc = accentOn(k, bg);
  const [l1, ...rest] = strip(headline(s)).split(/\s+/);
  const pos = [[-30, 40, 150, -14], [440, 20, 170, 12], [-20, 300, 130, 18], [460, 290, 150, -8], [220, 360, 110, 24]];
  const pieces = cuts.slice(1, 6).map((u, i) => `<img src="${A(ctx, u)}" width="${pos[i][2]}" alt="" style="position:absolute;left:${pos[i][0]}px;top:${pos[i][1]}px;width:${pos[i][2]}px;height:auto;transform:rotate(${pos[i][3]}deg);">`).join('');
  return `${logoStrip(ctx, bg)}<tr><td class="px" data-sec="hero" data-hero="H-FLY" align="center" style="background:${bg};color:${fg};padding:20px 40px 0;">
    ${s.kicker ? `<div class="caps kicker" style="margin-bottom:10px;color:${acc};">${txt(s.kicker)}</div>` : ''}
    <h1 class="h1" data-fit="headline" style="font-size:56px;text-transform:uppercase;"><span style="color:${acc};">${txt(l1)}</span> ${txt(rest.join(' '))}</h1>
    ${spacer(22)}${ctaBlock(ctx, s, fg, bg)}
  </td></tr>
  <tr><td style="background:${bg};padding:10px 0 0;"><div style="position:relative;height:460px;overflow:hidden;">${pieces}
    <img src="${A(ctx, cuts[0])}" width="340" alt="" class="z-photo" style="position:absolute;left:130px;top:40px;width:340px;height:auto;transform:rotate(-6deg);"></div></td></tr>`;
}

// H-CIRCLES (Amigo 253:1214 / 253:1042, Instead of Flowers 253:1040): three round photos bleeding off the top edge, copy under.
export function heroCircles(ctx, s) {
  const k = ctx.k;
  const ims = [s.images && s.images[0], s.image, s.images && s.images[1]].filter(Boolean);
  if (ims.length < 3) return heroEditorial(ctx, s);
  const g = soft(k);
  const circ = (u, d, cls, top) => `<div class="${cls}" style="width:${d}px;height:${d}px;border-radius:50%;margin:${top}px auto 0;${bgImg(ctx, u)}border:4px solid ${k.paper};"></div>`;
  // t62: logo -> copy -> CTA first; the circles sit below and bleed off the bottom edge (never above the logo / CTA)
  return `<tr><td class="px" data-sec="hero" data-hero="H-CIRCLES" align="center" style="background:${g};color:${k.ink};padding:30px 44px 30px;">
    ${logoImg(ctx, { h: 36, mb: 22, bg: g })}
    ${heroCopy(ctx, s, { fg: k.ink, size: 54, onBand: g })}
  </td></tr>
  <tr><td align="center" style="background:${g};padding:0;"><div style="overflow:hidden;height:190px;">
    <table role="presentation" class="z-full z-circles" width="600"><tr>
      <td width="190" valign="top" align="center">${circ(ims[0], 180, 'z-circ', 30)}</td>
      <td width="220" valign="top" align="center">${circ(ims[1], 220, 'z-circ z-circ-c', 0)}</td>
      <td width="190" valign="top" align="center">${circ(ims[2], 180, 'z-circ', 30)}</td>
    </tr></table></div></td></tr>`;
}

// H-LETTER (Dr Brighten 253:1203): a mock email card ("To: you / Subject: ...") on a soft gradient, headline under it.
export function heroLetter(ctx, s) {
  const k = ctx.k;
  const g = soft(k);
  const subj = strip(s.subject || headline(s));
  const acc = accentOn(k, k.paper);
  return `<tr><td class="px" data-sec="hero" data-hero="H-LETTER" align="center" style="background-color:${g};background-image:linear-gradient(160deg,${g} 0%,${k.paper} 100%);color:${k.ink};padding:30px 44px 46px;">
    ${logoImg(ctx, { h: 38, mb: 26, bg: g })}
    <table role="presentation" class="z-card" width="500" style="margin:0 auto;background:${k.cardBg || '#FFFFFF'};border-radius:${rad(k, 14)}px;"><tr><td align="left" style="padding:18px 24px 22px;">
      <table role="presentation" width="100%"><tr><td class="caps" style="font-size:11px;opacity:.55;">New message</td><td align="right" style="font-size:0;">${svgWrap(26, 18, `<rect x="1" y="1" width="24" height="16" rx="2" fill="none" stroke="${k.ink}" stroke-width="1.5"/><path d="M1 2l12 8 12-8" fill="none" stroke="${k.ink}" stroke-width="1.5"/>`)}</td></tr></table>
      ${ruleLine(k.ink, 0.18)}<div class="sans" style="font-size:15px;padding:10px 0;"><span style="opacity:.55;">To:</span> you</div>${ruleLine(k.ink, 0.18)}
      <div class="sans" style="font-size:15px;padding:10px 0 0;"><span style="opacity:.55;">Subject:</span> <b style="color:${acc};">${txt(subj)}</b></div>
    </td></tr></table>${spacer(30)}
    ${heroCopy(ctx, { ...s, kicker: s.kicker }, { fg: k.ink, size: 48, onBand: g })}
  </td></tr>${s.image ? photoBelow(ctx, s, 380, g) : ''}`;
}

// countdown boxes (TB-TIMER / H-COUNTDOWN): a static snapshot "48 : 00 : 00" built from the hours left
export function timerBoxes(ctx, hours, { bg, fg, box } = {}) {
  const k = ctx.k;
  const h = clamp(Math.round(Number(hours) || 0), 1, 99);
  const d = Math.floor(h / 24), hh = h % 24;
  const parts = d >= 1 ? [[String(d).padStart(2, '0'), d === 1 ? 'day' : 'days'], [String(hh).padStart(2, '0'), 'hours'], ['00', 'minutes']] : [[String(hh).padStart(2, '0'), 'hours'], ['00', 'minutes'], ['00', 'seconds']];
  const b = box || (isDark(bg || k.paper) ? k.paper : k.ink);
  const bf = textOn(k, b);
  return `<table role="presentation" class="z-timer" width="540" style="margin:0 auto;"><tr>${parts.map(([n, l]) => `<td class="z-box" width="33%" align="center" style="padding:0 8px;"><div style="background:${b};color:${bf};border-radius:${rad(k, 12)}px;padding:16px 0 12px;"><div class="disp z-digit" style="font-size:72px;line-height:1;">${n}</div><div class="caps" style="font-size:12px;margin-top:6px;">${l}</div></div></td>`).join('')}</tr></table>`;
}
// H-COUNTDOWN (Routine 253:1207 / 253:1007): countdown boxes across the top, then a white card hero over the brand colour.
export function heroCountdown(ctx, s) {
  const k = ctx.k;
  if (!(Number(s.hours_left) > 0)) return heroOverlay(ctx, s);
  const bg = bandOn(k, k.paper, 1.3);
  const fg = textOn(k, bg);
  return `<tr><td class="px" data-sec="hero" data-hero="H-COUNTDOWN" align="center" style="background:${bg};color:${fg};padding:28px 30px 34px;">
    ${s.timer_label ? `<div class="caps kicker" style="margin-bottom:14px;color:${fg};">${txt(s.timer_label)}</div>` : ''}${timerBoxes(ctx, s.hours_left, { bg })}${spacer(28)}
    <table role="presentation" class="z-card" width="520" style="margin:0 auto;background:${k.paper};border-radius:${rad(k, 20)}px;"><tr><td align="center" style="padding:30px 30px 34px;color:${k.ink};">
      ${logoImg(ctx, { h: 36, mb: 22, bg: k.paper })}${heroCopy(ctx, s, { fg: k.ink, size: 46, onBand: k.paper })}
    </td></tr></table>
  </td></tr>${s.image ? photoBelow(ctx, s, 380, bg) : ''}`;
}

// H-RING (Fat Buddha 255:285, Grow & Behold 255:283): the offer inside a thin ring with a ribbon label across it.
export function heroRing(ctx, s) {
  const k = ctx.k;
  if (!hasOffer(k)) return heroOverlay(ctx, s);
  const o = offerParts(k);
  const bg = bandOn(k, k.paper, 1.25);
  const fg = textOn(k, bg);
  const acc = accentOn(k, bg);
  const grid = []; for (let x = 0; x <= 600; x += 40) grid.push(`<line x1="${x}" y1="0" x2="${x}" y2="420" stroke="${fg}" stroke-opacity=".07"/>`); for (let y = 0; y <= 420; y += 40) grid.push(`<line x1="0" y1="${y}" x2="600" y2="${y}" stroke="${fg}" stroke-opacity=".07"/>`);
  return `${logoStrip(ctx, bg)}<tr><td data-sec="hero" data-hero="H-RING" align="center" style="background:${bg};color:${fg};padding:0;">
    <div style="position:relative;">${svgWrap(600, 420, `${grid.join('')}<circle cx="300" cy="210" r="186" fill="none" stroke="${acc}" stroke-width="2"/>`, `background:${bg};`)}
      <div style="position:absolute;left:0;right:0;top:92px;text-align:center;">
        ${s.kicker ? `<div class="caps kicker" style="margin-bottom:6px;color:${fg};">${txt(s.kicker)}</div>` : ''}
        <div class="disp z-num" style="font-size:${o.num.length > 3 ? 120 : 150}px;line-height:.9;color:${acc};">${txt(o.num)}</div>
        <div style="display:inline-block;background:${acc};color:${textOn(k, acc)};padding:10px 34px;margin-top:10px;transform:rotate(-3deg);" class="caps">${txt(o.word || k.ob.tail || 'OFF')}</div>
      </div></div></td></tr>
  <tr><td class="px" align="center" style="background:${bg};color:${fg};padding:0 50px 46px;">
    <h1 class="h1" data-fit="headline" style="font-size:40px;color:${fg};">${headline(s)}</h1>
    ${s.sub ? `<p class="body" data-fit="sub" style="max-width:440px;margin:14px auto 22px;color:${fg};">${txt(s.sub)}</p>` : spacer(22)}
    ${ctaBlock(ctx, s, fg, bg)}
  </td></tr>${s.image ? photoBelow(ctx, s, 360, bg) : ''}`;
}

// H-TEAR (Forest Ink 255:281): a dark paper band, a torn strip reveals the offer on a gradient.
export function heroTear(ctx, s) {
  const k = ctx.k;
  if (!hasOffer(k)) return heroOverlay(ctx, s);
  const o = offerParts(k);
  const dark = isDark(k.ink) ? k.ink : '#1E1E1E';
  const c1 = [k.pop, k.dominant, k.displayAccent].filter(ok6).find((c) => cratio(c, dark) >= 2) || '#E9E0D0';
  const c2 = [k.tint, k.sand, k.paper].filter(ok6).find((c) => c !== c1) || '#FFFFFF';
  let seed = 11; const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  const edge = (y0) => { let p = `M0,${y0}`; for (let x = 0; x <= 600; x += 14) p += ` L${x},${(y0 + (rnd() - 0.5) * 14).toFixed(1)}`; return p; };
  const top = `${edge(24)} L600,0 L0,0 Z`, bot = `${edge(26)} L600,52 L0,52 Z`;
  const tf = textOn(k, c1);
  return `${logoStrip(ctx, dark)}<tr><td class="px" data-sec="hero" data-hero="H-TEAR" align="center" style="background:${dark};color:#FFFFFF;padding:26px 44px 18px;">
    ${s.kicker ? `<div class="caps kicker" style="margin-bottom:10px;">${txt(s.kicker)}</div>` : ''}
    <h1 class="h1" data-fit="headline" style="font-size:46px;color:#FFFFFF;">${headline(s)}</h1>
  </td></tr>
  <tr><td style="background:${dark};line-height:0;font-size:0;">${svgWrap(600, 30, `<path d="${top}" fill="${dark}"/>`, `background:${c1};`)}</td></tr>
  <tr><td align="center" style="background-color:${c1};background-image:linear-gradient(120deg,${c1} 0%,${c2} 100%);color:${tf};padding:22px 20px 18px;">
    <div class="disp z-num" style="font-size:132px;line-height:.92;color:${tf};">${txt(o.num)}</div><div class="disp" style="font-size:46px;line-height:1;color:${tf};">${txt(o.word)}</div>
  </td></tr>
  <tr><td style="background:${dark};line-height:0;font-size:0;">${svgWrap(600, 52, `<path d="${bot}" fill="${dark}"/>`, `background:${c2};`)}</td></tr>
  <tr><td class="px" align="center" style="background:${dark};color:#FFFFFF;padding:8px 44px 44px;">
    ${s.sub ? `<p class="body" data-fit="sub" style="max-width:440px;margin:0 auto 22px;color:#FFFFFF;">${txt(s.sub)}</p>` : ''}
    ${ctaBlock(ctx, s, '#FFFFFF', dark)}
  </td></tr>`;
}

// H-TIERS (Airback 253:1212, Colleen Rothschild 33:16642, Holy Pals 255:282): 2-3 offer tiers in columns split by thin rules.
// s.tiers = [{ label: 'Orders $50+', amount: '15% off', note: 'code SAVE15' }]
export function offerTiers(ctx, tiers, { fg }) {
  const t = (tiers || []).filter((x) => x && x.amount).slice(0, 3);
  return `<table role="presentation" class="z-tiers" width="540" style="margin:0 auto;color:${fg};"><tr>${t.map((x, i) => `<td class="z-tier" width="${Math.floor(100 / t.length)}%" align="center" valign="top" style="padding:6px 10px;${i ? `border-left:1px solid ${fg};` : ''}">
      ${x.label ? `<div class="caps" style="font-size:13px;margin-bottom:6px;">${txt(x.label)}</div>` : ''}
      <div class="disp" style="font-size:${t.length > 2 ? 46 : 62}px;line-height:1;">${txt(x.amount)}</div>
      ${x.note ? `<div class="small" style="margin-top:6px;opacity:.85;">${txt(x.note)}</div>` : ''}</td>`).join('')}</tr></table>`;
}
export function heroTiers(ctx, s) {
  const k = ctx.k;
  if ((s.tiers || []).filter((x) => x && x.amount).length < 2) return heroOverlay(ctx, s);
  const bg = isDark(k.ink) ? k.ink : bandOn(k, k.paper, 3);
  const fg = textOn(k, bg);
  const acc = accentOn(k, bg);
  return `${logoStrip(ctx, bg)}<tr><td class="px" data-sec="hero" data-hero="H-TIERS" align="center" style="background:${bg};color:${fg};padding:22px 30px 44px;">
    ${s.kicker ? `<div class="caps kicker" style="margin-bottom:10px;color:${acc};">${txt(s.kicker)}</div>` : ''}
    <h1 class="h1" data-fit="headline" style="font-size:52px;color:${fg};">${accentLine(headline(s), acc !== fg ? acc : null)}</h1>${spacer(28)}
    ${offerTiers(ctx, s.tiers, { fg })}${spacer(28)}
    ${s.sub ? `<p class="body" data-fit="sub" style="max-width:440px;margin:0 auto 22px;color:${fg};">${txt(s.sub)}</p>` : ''}
    ${ctaBlock(ctx, s, fg, bg)}
  </td></tr>${s.image ? photoBelow(ctx, s, 380, bg) : ''}`;
}

// H-PODIUM (Days 33:11196, Rael 33:16643, Manscaped 33:9321): the product cut-out standing on a podium, headline under it.
// Needs a real cut-out (image kit); otherwise the editorial hero.
export function heroPodium(ctx, s) {
  const k = ctx.k;
  const cut = (s.cutouts || [])[0];
  if (!cut) return heroEditorial(ctx, s);
  const bg = soft(k);
  const pod = bandOn(k, bg, 1.2);
  return `<tr><td class="px" data-sec="hero" data-hero="H-PODIUM" align="center" style="background:${bg};color:${k.ink};padding:28px 40px 0;">
    ${logoImg(ctx, { h: 38, mb: 20, bg })}
    <img src="${A(ctx, cut)}" width="300" alt="" class="z-photo" style="display:block;width:300px;height:auto;margin:0 auto -18px;position:relative;z-index:2;">
    ${svgWrap(420, 70, `<ellipse cx="210" cy="16" rx="200" ry="14" fill="${pod}"/><rect x="10" y="16" width="400" height="54" fill="${pod}"/>`, 'margin:0 auto;')}
  </td></tr>
  <tr><td class="px" align="center" style="background:${bg};color:${k.ink};padding:30px 44px 46px;">${heroCopy(ctx, s, { fg: k.ink, size: 48, onBand: bg })}</td></tr>`;
}

// H-FRAME (Instead of Flowers 253:1040): the photo as a blurred backdrop, the hero copy in a white card floating over it.
export function heroFrame(ctx, s) {
  const k = ctx.k;
  if (!s.image) return heroEditorial(ctx, s);
  return `<tr><td data-sec="hero" data-hero="H-FRAME" align="center" style="background-color:${k.ink};${bgImg(ctx, s.image, s.focus || 'center')}padding:60px 30px;">
    <table role="presentation" class="z-card" width="520" style="margin:0 auto;background:${k.paper};border-radius:${rad(k, 22)}px;"><tr><td align="center" style="padding:34px 34px 38px;color:${k.ink};">
      ${logoImg(ctx, { h: 36, mb: 18, bg: k.paper })}
      ${svgWrap(120, 14, `<path d="M0 7 H48 M72 7 H120" stroke="${k.ink}" stroke-width="1"/><circle cx="60" cy="7" r="4" fill="none" stroke="${k.ink}"/>`, 'margin:0 auto 18px;')}
      ${heroCopy(ctx, s, { fg: k.ink, size: 46, onBand: k.paper })}
    </td></tr></table></td></tr>`;
}

// wave edge between two colours (H-WAVE, D-WAVE)
export const wavePath = (h, flip = false) => { let p = `M0,${flip ? 0 : h}`; for (let x = 0; x <= 600; x += 10) p += ` L${x},${(h / 2 + Math.sin(x / 600 * Math.PI * 3) * h / 2.6).toFixed(1)}`; return p + ` L600,${flip ? 0 : h} Z`; };
// H-WAVE (Instead of Flowers 253:1041, Amigo 253:1042): photo on top, a wave edge into a colour band carrying the copy.
export function heroWave(ctx, s) {
  const k = ctx.k;
  if (!s.image) return heroEditorial(ctx, s);
  const bg = bandOn(k, k.paper, 1.3);
  const fg = textOn(k, bg);
  return `${logoStrip(ctx, k.paper)}<tr><td style="line-height:0;font-size:0;background:${bg};" data-sec="hero" data-hero="H-WAVE"><div style="position:relative;">${pic(ctx, s.image, 600, 400, { kind: s.img_kind, focus: s.focus || 'center' })}
    <div style="position:absolute;left:0;right:0;bottom:-1px;">${svgWrap(600, 46, `<path d="${wavePath(46)}" fill="${bg}"/>`)}</div></div></td></tr>
  <tr><td class="px" align="center" style="background:${bg};color:${fg};padding:20px 44px 46px;">${heroCopy(ctx, s, { fg, size: 50, onBand: bg })}</td></tr>`;
}

// H-VS (Conscious 253:1028, Capital 253:1029): "Them: x ..." over "Us: check ...", pill button, photo. s.vs = { them, us }
export function heroVs(ctx, s) {
  const k = ctx.k;
  const vs = s.vs || {};
  if (!vs.them || !vs.us) return heroEditorial(ctx, s);
  const g = soft(k);
  const acc = accentOn(k, g);
  const x = svgWrap(26, 26, `<circle cx="13" cy="13" r="12" fill="none" stroke="#8A8A8A" stroke-width="1.5"/><path d="M8 8l10 10M18 8L8 18" stroke="#8A8A8A" stroke-width="2"/>`, 'display:inline-block;vertical-align:middle;margin-right:10px;');
  const ok = svgWrap(30, 30, `<circle cx="15" cy="15" r="14" fill="${acc}"/><path d="M8.5 15.5l4.5 4.5 8.5-9" fill="none" stroke="${textOn(k, acc)}" stroke-width="2.4"/>`, 'display:inline-block;vertical-align:middle;margin-right:10px;');
  return `<tr><td class="px" data-sec="hero" data-hero="H-VS" align="center" style="background:${g};color:${k.ink};padding:30px 40px 40px;">
    ${logoImg(ctx, { h: 38, mb: 28, bg: g })}
    <div class="disp" style="font-size:30px;line-height:1.1;opacity:.55;text-decoration:line-through;text-decoration-thickness:2px;">${x}<span style="text-decoration:none;font-size:.62em;" class="caps">Them:</span> ${txt(vs.them)}</div>
    <div class="h1" data-fit="headline" style="font-size:50px;margin-top:10px;">${ok}<span class="caps" style="font-size:.4em;vertical-align:middle;">Us:</span> <span style="color:${acc};">${txt(vs.us)}</span></div>
    ${s.sub ? `<p class="body" data-fit="sub" style="max-width:440px;margin:18px auto 22px;">${txt(s.sub)}</p>` : spacer(22)}
    ${ctaBlock(ctx, s, k.ink, g)}
  </td></tr>${s.image ? photoBelow(ctx, s, 380, g) : ''}`;
}

// shipping deadline card (H-SHIP / O-SHIPCARD). ship = { day: 'Thursday', date: '12th', label: 'Standard shipping' }
export function shipCard(ctx, ship) {
  const k = ctx.k;
  const bg = isDark(k.ink) ? k.ink : bandOn(k, k.paper, 3);
  const fg = textOn(k, bg);
  const gift = svgWrap(34, 34, `<rect x="4" y="13" width="26" height="18" fill="none" stroke="${fg}" stroke-width="2"/><rect x="2" y="8" width="30" height="7" fill="none" stroke="${fg}" stroke-width="2"/><path d="M17 8v23M17 8c-3-7-11-6-8 0M17 8c3-7 11-6 8 0" fill="none" stroke="${fg}" stroke-width="2"/>`, 'margin:0 auto 12px;');
  return `<table role="presentation" class="z-card" width="500" style="margin:0 auto;background:${bg};color:${fg};border-radius:${rad(k, 16)}px;"><tr>
    <td class="z-col" align="center" valign="middle" style="padding:26px 20px;">${gift}<div class="caps" style="font-size:15px;letter-spacing:.14em;">${txt(ship.title || 'Order in time')}</div>${ship.line ? `<div class="small" style="margin-top:8px;opacity:.85;">${txt(ship.line)}</div>` : ''}</td>
    <td class="z-col" width="170" align="center" valign="middle" style="padding:20px;"><div style="background:${k.paper};color:${k.ink};border-radius:${rad(k, 10)}px;overflow:hidden;width:140px;margin:0 auto;">
      <div class="caps" style="background:${accentOn(k, k.paper)};color:${textOn(k, accentOn(k, k.paper))};font-size:12px;padding:6px 0;">${txt(ship.day || '')}</div>
      <div class="disp" style="font-size:46px;line-height:1.1;padding:8px 0 2px;">${txt(ship.date || '')}</div>
      <div class="caps" style="font-size:10px;padding:0 6px 10px;">${txt(ship.label || 'Last day')}</div></div></td>
  </tr></table>`;
}
// H-SHIP (Holy Pals 253:1221): headline, then the shipping deadline card, photo below.
export function heroShip(ctx, s) {
  const k = ctx.k;
  if (!(s.ship && s.ship.date)) return heroOverlay(ctx, s);
  const g = soft(k);
  return `<tr><td class="px" data-sec="hero" data-hero="H-SHIP" align="center" style="background:${g};color:${k.ink};padding:30px 44px 40px;">
    ${logoImg(ctx, { h: 38, mb: 24, bg: g })}
    ${s.kicker ? `<div class="caps kicker" style="margin-bottom:10px;">${txt(s.kicker)}</div>` : ''}
    <h1 class="h1" data-fit="headline" style="font-size:48px;">${headline(s)}</h1>${spacer(26)}
    ${shipCard(ctx, s.ship)}
    ${s.sub ? `<p class="body" data-fit="sub" style="max-width:440px;margin:24px auto 22px;">${txt(s.sub)}</p>` : spacer(24)}
    ${ctaBlock(ctx, s, k.ink, g)}
  </td></tr>${s.image ? photoBelow(ctx, s, 380, g) : ''}`;
}

// H-TAPE (Forest Ink 253:1006, Holy Pals 253:1017): photo with two diagonal tape strips crossing its lower part.
export function heroTape(ctx, s) {
  const k = ctx.k;
  const word = strip(s.tape_text || s.kicker || (hasOffer(k) ? offerParts(k).all : '')).toUpperCase().slice(0, 22);
  if (!word || !s.image) return heroOverlay(ctx, s);
  const t1 = isDark(k.ink) ? k.ink : '#111111';
  const t2 = accentOf(k, '#FFFFFF') || k.paper;
  const strip1 = (bg, rot, top) => `<div aria-hidden="true" style="position:absolute;left:-60px;right:-60px;top:${top}px;background:${bg};color:${textOn(k, bg)};transform:rotate(${rot}deg);padding:10px 0;white-space:nowrap;overflow:hidden;" class="caps"><span style="font-size:20px;letter-spacing:.16em;">${Array(8).fill(txt(word)).join(' &nbsp;&middot;&nbsp; ')}</span></div>`;
  return `${logoStrip(ctx, k.paper)}<tr><td class="px" data-sec="hero" data-hero="H-TAPE" align="center" style="background:${k.paper};color:${k.ink};padding:10px 44px 30px;">
    ${heroCopy(ctx, s, { fg: k.ink, size: 52, onBand: k.paper })}
  </td></tr>
  <tr><td style="background:${k.paper};line-height:0;font-size:0;"><div style="position:relative;overflow:hidden;">${pic(ctx, s.image, 600, 440, { kind: s.img_kind, focus: s.focus || 'center' })}${strip1(t1, -7, 300)}${strip1(t2, 5, 340)}</div></td></tr>`;
}

export const HERO_LAYOUTS_Z = {
  'H-BIGOFFER': heroBigOffer, 'H-CONTINUE': heroContinue, 'H-REPEAT': heroRepeat, 'H-RAYS': heroRays, 'H-STICKER': heroSticker,
  'H-SCRIPT': heroScript, 'H-GRADIENT': heroGradient, 'H-MASONRY': heroMasonry, 'H-FLY': heroFly, 'H-CIRCLES': heroCircles,
  'H-LETTER': heroLetter, 'H-COUNTDOWN': heroCountdown, 'H-RING': heroRing, 'H-TEAR': heroTear, 'H-TIERS': heroTiers,
  'H-PODIUM': heroPodium, 'H-FRAME': heroFrame, 'H-WAVE': heroWave, 'H-VS': heroVs, 'H-SHIP': heroShip, 'H-TAPE': heroTape,
};

// ===================================================================================================================
// TOP BARS (rendered right under the hero)
// ===================================================================================================================
// TB-STARS (Capital 253:1205, Made In 33:9320, Heatonist 33:9319): five stars + "4.8 from 17,000+ reviews". Real stats only.
export function topStars(ctx, s = {}) {
  const k = ctx.k;
  const st = s.stats || (ctx.cat && ctx.cat.review_stats);
  if (!st || !(st.rating > 0) || !(st.count > 0)) return '';
  const bg = s.bg || bandOn(k, k.paper, 1.08);
  const fg = textOn(k, bg);
  const acc = accentOn(k, bg);
  const n = Number(st.count); const count = n >= 1000 ? `${(Math.floor(n / 100) / 10).toString().replace(/\.0$/, '')}k+` : `${n}`;
  return `<tr><td align="center" data-sec="ticker" data-layout="TB-STARS" style="background:${bg};color:${fg};padding:20px 20px 18px;">
    <div style="font-size:24px;letter-spacing:6px;color:${acc};line-height:1;">${'&#9733;'.repeat(5)}</div>
    <div class="caps" data-trust-fact="1" style="font-size:17px;font-weight:700;letter-spacing:.06em;white-space:nowrap;margin-top:10px;">${txt(Number(st.rating).toFixed(1))} from ${txt(count)} reviews</div></td></tr>`;
}
// TB-NAV (Reverb 33:9318, Fenty 33:16639): the site's collection links in one row (two rows on phones).
export function topNav(ctx) {
  const k = ctx.k, t = ctx.t || {};
  const nav = (t.nav || []).map((n) => (typeof n === 'string' ? { label: n } : n)).filter((n) => n && n.label && n.label.length <= 18 && !/^(home|cart|account|log ?in|search|sign ?in|sale)$/i.test(n.label)).slice(0, 5);
  if (true || nav.length < 3) return ''; // t57 v249: TB-NAV removed
  return `<tr><td align="center" data-sec="ticker" data-layout="TB-NAV" style="background:${k.paper};color:${k.ink};padding:4px 20px 0;">
    <table role="presentation" class="z-full z-cats" width="560" style="margin:0 auto;border-top:1px solid ${k.ink};border-bottom:1px solid ${k.ink};"><tr>${nav.map((n) => `<td class="z-cat" align="center" style="padding:12px 4px;"><a class="caps" href="${esc(n.href || t.url || '#')}" style="font-size:12px;color:${k.ink};text-decoration:none;">${txt(n.label)}</a></td>`).join('')}</tr></table></td></tr>`;
}
// TB-TIMER (Routine 253:1007, Colleen Rothschild 33:16641): the countdown band.
export function topTimer(ctx, s = {}) {
  const k = ctx.k;
  if (!(Number(s.hours_left) > 0)) return '';
  const bg = bandOn(k, k.paper, 1.25);
  return `<tr><td align="center" data-sec="ticker" data-layout="TB-TIMER" style="background:${bg};color:${textOn(k, bg)};padding:22px 20px 24px;">${s.label ? `<div class="caps kicker" style="margin-bottom:12px;">${txt(s.label)}</div>` : ''}${timerBoxes(ctx, s.hours_left, { bg })}</td></tr>`;
}
export const TOP_LAYOUTS = { 'TB-STARS': topStars, 'TB-NAV': topNav, 'TB-TIMER': topTimer };

// ===================================================================================================================
// DIVIDERS (same signature as the existing ones: from colour, to colour, tokens)
// ===================================================================================================================
export function waveDivider(from, to) {
  return `<tr><td data-sec="transition" data-transition="wave" style="line-height:0;font-size:0;background:${to};">${svgWrap(600, 40, `<path d="${wavePath(40, true)}" fill="${from}"/>`, `background:${to};`)}</td></tr>`;
}
// ribbon with a bow across the seam (Holy Pals 253:1013)
export function ribbonDivider(from, to, k) {
  const c = [k.pop, k.displayAccent, k.dominant].filter(ok6).find((x) => cratio(x, from) >= 1.5 && cratio(x, to) >= 1.5) || k.ink;
  return `<tr><td data-sec="transition" data-transition="ribbon" style="line-height:0;font-size:0;background:${to};">${svgWrap(600, 64, `<rect x="0" y="0" width="600" height="32" fill="${from}"/><rect x="0" y="24" width="600" height="16" fill="${c}"/><path d="M300 32 C270 4 238 8 244 30 C250 50 284 42 300 32 C316 42 350 50 356 30 C362 8 330 4 300 32 Z" fill="${c}"/><path d="M296 36 L278 64 L290 60 L298 64 Z M304 36 L322 64 L310 60 L302 64 Z" fill="${c}"/><circle cx="300" cy="32" r="7" fill="${c}"/>`, `background:${to};`)}</td></tr>`;
}
// small dot clusters (Notice 253:1197)
export function dotsDivider(from, to, k) {
  const c = cratio(k.ink, to) >= 3 ? k.ink : textOn(k, to);
  return `<tr><td data-sec="transition" data-transition="dots" align="center" style="background:${to};padding:${from === to ? 18 : 22}px 0;line-height:0;font-size:0;">${svgWrap(120, 8, [0, 1, 2].map((i) => `<circle cx="${40 + i * 20}" cy="4" r="3.5" fill="${c}"/>`).join(''), 'margin:0 auto;')}</td></tr>`;
}
// line-drawn skyline into the next colour (Willie's 253:1209)
export function skylineDivider(from, to) {
  let x = 0, p = 'M0,70'; let seed = 5; const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  while (x < 600) { const w = 24 + rnd() * 40, h = 18 + rnd() * 46; p += ` L${x.toFixed(0)},${(70 - h).toFixed(0)} L${(x + w).toFixed(0)},${(70 - h).toFixed(0)}`; x += w; }
  p += ' L600,70 Z';
  return `<tr><td data-sec="transition" data-transition="skyline" style="line-height:0;font-size:0;background:${from};">${svgWrap(600, 70, `<path d="${p}" fill="${to}"/>`, `background:${from};`)}</td></tr>`;
}
// D-PATTERN: a band of small occasion icons (stars / hearts / snowflakes / leaves / dots), picked from the campaign theme
export function patternKind(theme) {
  const t = String(theme || '').toLowerCase();
  if (/valentin|love|galentin|mother/.test(t)) return 'hearts';
  if (/july|independ|memorial|labor|veteran|fourth/.test(t)) return 'stars';
  if (/christmas|holiday|winter|snow|hanukkah|new year|noel/.test(t)) return 'snow';
  if (/spring|earth|summer|garden|easter/.test(t)) return 'leaves';
  return 'dots';
}
export function patternDivider(from, to, k, kind = 'dots') {
  const c = [k.pop, k.displayAccent, k.dominant, k.ink].filter(ok6).find((x) => cratio(x, to) >= 1.6) || k.ink;
  const icon = (x, y, i) => kind === 'hearts' ? `<path transform="translate(${x - 9},${y - 8}) scale(.75)" d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z" fill="${c}"/>`
    : kind === 'stars' ? `<path transform="translate(${x},${y})" d="M0,-9 L2.6,-3 L9,-2.8 L4,1.4 L5.6,8 L0,4.4 L-5.6,8 L-4,1.4 L-9,-2.8 L-2.6,-3 Z" fill="${c}"/>`
      : kind === 'snow' ? `<g transform="translate(${x},${y})" stroke="${c}" stroke-width="1.6"><path d="M0 -9V9M-8 -4.5L8 4.5M-8 4.5L8 -4.5"/></g>`
        : kind === 'leaves' ? `<path transform="translate(${x},${y}) rotate(${i % 2 ? 30 : -30})" d="M0,-9 C7,-4 7,4 0,9 C-7,4 -7,-4 0,-9 Z" fill="${c}"/>`
          : `<circle cx="${x}" cy="${y}" r="3" fill="${c}"/>`;
  const items = []; for (let i = 0; i < 12; i++) items.push(icon(25 + i * 50, i % 2 ? 30 : 18, i));
  return `<tr><td data-sec="transition" data-transition="pattern" style="line-height:0;font-size:0;background:${to};">${svgWrap(600, 48, items.join(''), `background:${to};`)}</td></tr>`;
}

// ===================================================================================================================
// SECTION HEADERS (alternatives to HEAD-INLINE; same signature: ctx, header, ground)
// ===================================================================================================================
// HEAD-PILL (nightcity 253:1200): the heading inside a pill badge
export function headerPill(ctx, header, bg) { return headerRule(ctx, header, bg); } // t62: headings never look like buttons
// HEAD-RULE (Shelter 253:1020): "WORD ———— WORD" with a long rule between the words
export function headerRule(ctx, header, bg) {
  const k = ctx.k; const g = bg || k.paper; const fg = textOn(k, g);
  const h = strip(header.heading_html || header.heading);
  if (!h) return '';
  // t64 (the owner t425u): one clean centred heading with a short accent rule under it - never words split around a long dash
  return `<tr><td align="center" class="px" data-sec="bridge" data-layout="HEAD-RULE" style="background:${g};color:${fg};padding:46px 40px 26px;">
    ${header.kicker ? `<div class="caps kicker" style="margin-bottom:12px;">${txt(header.kicker)}</div>` : ''}
    <h2 class="h2" style="margin:0 auto;max-width:500px;text-align:center;">${txt(h)}</h2>
    <div style="width:56px;height:3px;background:${cratio(k.pop, g) >= 2 ? k.pop : fg};margin:16px auto 0;line-height:0;font-size:0;">&nbsp;</div>
  </td></tr>`;
  const w = h.split(/\s+/); const cut = Math.ceil(w.length / 2);
  return `<tr><td align="center" class="px" data-sec="bridge" data-layout="HEAD-RULE" style="background:${g};color:${fg};padding:46px 40px 28px;">
    ${header.kicker ? `<div class="caps kicker" style="margin-bottom:14px;">${txt(header.kicker)}</div>` : ''}
    <table role="presentation" class="z-full" width="520" style="margin:0 auto;"><tr>
      <td class="h2" align="right" style="font-size:32px;white-space:nowrap;padding-right:14px;">${txt(w.slice(0, cut).join(' '))}</td>
      <td width="30%" valign="middle"><div style="height:2px;background:${fg};font-size:0;line-height:0;">&nbsp;</div></td>
      <td class="h2" align="left" style="font-size:32px;white-space:nowrap;padding-left:14px;">${txt(w.slice(cut).join(' '))}</td></tr></table></td></tr>`;
}
// HEAD-MIX (J.Crew 33:12013, MTN Head 255:286): small caps words around one large italic serif phrase
export function headerMix(ctx, header, bg) {
  const k = ctx.k; const g = bg || k.paper; const fg = textOn(k, g);
  const w = strip(header.heading_html || header.heading).split(/\s+/);
  if (w.length < 2) return '';
  const i = w.reduce((b, x, j) => (x.length > w[b].length ? j : b), 0);
  const serif = `Georgia,'Times New Roman',serif`;
  const pre = w.slice(0, i).join(' '), mid = w[i], post = w.slice(i + 1).join(' ');
  return `<tr><td align="center" class="px" data-sec="bridge" data-layout="HEAD-MIX" style="background:${g};color:${fg};padding:46px 40px 28px;">
    ${header.kicker ? `<div class="caps kicker" style="margin-bottom:12px;">${txt(header.kicker)}</div>` : ''}
    <div data-fit="heading" style="line-height:1.15;">${pre ? `<span class="caps" style="font-size:16px;letter-spacing:.2em;vertical-align:middle;">${txt(pre)}</span> ` : ''}<span style="font-family:${k.dispCat === 'serif' ? k.dispStack : serif};font-style:italic;font-size:40px;vertical-align:middle;">${txt(mid)}</span>${post ? ` <span class="caps" style="font-size:16px;letter-spacing:.2em;vertical-align:middle;">${txt(post)}</span>` : ''}</div></td></tr>`;
}
export const HEADER_LAYOUTS = { 'HEAD-PILL': headerPill, 'HEAD-RULE': headerRule, 'HEAD-MIX': headerMix };

// ===================================================================================================================
// PRODUCT SECTIONS. s.items = [{ product, image, name, sub, price, compare_at, href, blurb, eyebrow, photos?, sizes?, points? }]
// ===================================================================================================================
const sec = (ctx, s, id, type, inner, { pad = '46px 30px 46px', bg = null } = {}) => {
  const k = ctx.k; const g = bg || s.bg || k.paper;
  return `<tr><td class="px" align="center" data-sec="${type}" data-layout="${id}" style="background:${g};color:${textOn(k, g)};padding:${s.padTop ? `${s.padTop}px` : pad.split(' ')[0]} ${pad.split(' ').slice(1).join(' ')};">${s.heading || s.heading_html ? `<div style="margin-bottom:28px;">${head(s)}</div>` : ''}${inner}</td></tr>`;
};
const nameP = (it, size = 22) => `<div class="pname" data-fit="pname" style="font-size:${size}px;margin-bottom:6px;">${txt(it.name)}</div>${it.sub ? `<div class="small p-variant" style="margin:-2px 0 8px;opacity:.8;">${txt(it.sub)}</div>` : ''}`;
// the owner (Dec 16): card buttons use the same filled primary treatment as the main CTA (k.pop fill, k.popInk label, the brand
// outline), at the card's smaller size. On a coloured band where the fill would vanish, the same invert as button() applies.
const smallBtn = (ctx, it, label0 = '', { fg = null, w = null, on = null } = {}) => {
  const label = productButton(it); // t57 v248: product cards always "Shop Now"
  const k = ctx.k;
  const invert = on && cratio(k.pop, on) < 2.2 && cratio(k.paper, on) >= 3;
  const fill = invert ? k.paper : k.pop, label_c = invert ? k.ink : k.popInk, outline = invert ? k.paper : k.outline;
  return `<a class="btn caps" data-cta="1" href="${esc(it.href || k.site || '#')}" style="display:inline-block;background:${fill};color:${label_c};${outline ? `border:1.5px solid ${outline};` : ''}border-radius:${k.radius >= 999 ? 999 : (k.radius || 0)}px;padding:11px 16px;font-size:12px;text-decoration:none;white-space:nowrap;${w ? `width:${w}px;box-sizing:border-box;text-align:center;` : ''}">${txt(label)}</a>`;
};
const imgBox = (ctx, it, w, h, r = 0, bg = null) => it && it.image ? (it.fit === 'contain'
  ? `<div class="z-photo" style="width:${w}px;height:${h}px;border-radius:${r}px;background-color:${bg || ctx.k.tileBg || ctx.k.sand};background-image:url('${A(ctx, it.image)}');background-size:contain;background-repeat:no-repeat;background-position:center;background-blend-mode:multiply;margin:0 auto;"></div>`
  : photo(ctx, it.image, w, h, { r, extra: 'margin:0 auto;' }).replace('class="fluid y-photo"', 'class="fluid y-photo z-photo"')) : '';

// P-GRID3 (Routine 253:1007 / 253:1202 / 253:1207 "top picks"): 3-up mini tiles, caps name, small outline button
export function productsGrid3(ctx, s) {
  const k = ctx.k; const items = (s.items || []).filter((it) => it && it.image).slice(0, 9);
  if (items.length < 3) return '';
  const rows = []; for (let i = 0; i + 3 <= items.length; i += 3) rows.push(items.slice(i, i + 3));
  const cell = (it) => `<td class="z-g" width="33%" align="center" valign="top" style="padding:0 8px 30px;">${imgBox(ctx, it, 160, 182, rad(k, 8))}<div class="caps" style="font-size:12px;margin:12px 0 4px;line-height:1.35;">${txt(labelOf(it, items, 30))}</div>${it.price ? `<div class="small" style="margin-bottom:10px;">$${txt(money(it.price))}</div>` : spacer(8)}${smallBtn(ctx, it)}</td>`;
  return sec(ctx, s, 'P-GRID3', 'products', `<table role="presentation" class="z-grid3" width="540" style="margin:0 auto;">${rows.map((r) => `<tr>${r.map(cell).join('')}</tr>`).join('')}</table>${s.cta ? button(ctx, s.cta, s.href) : ''}`);
}
// P-EDGE3 (Mediclo 253:1222): three photos edge to edge (middle narrower), caps names under
export function productsEdge3(ctx, s) {
  const items = (s.items || []).filter((it) => it && it.image).slice(0, 3);
  if (items.length < 3) return '';
  const w = [195, 180, 195];
  return `<tr><td data-sec="products" data-layout="P-EDGE3" align="center" style="background:${s.bg || ctx.k.paper};color:${textOn(ctx.k, s.bg || ctx.k.paper)};padding:${s.padTop || 40}px 0 40px;">${s.heading || s.heading_html ? `<div class="px" style="padding:0 40px 26px;">${head(s)}</div>` : ''}
    <table role="presentation" class="z-full z-edge" width="600"><tr>${items.map((it, i) => `<td width="${w[i]}" valign="top" align="center" style="padding:0 ${i === 1 ? 7 : 0}px;"><a href="${esc(it.href || '#')}">${photo(ctx, it.image, w[i], 300, {})}</a><div class="caps" style="font-size:12px;margin-top:12px;padding:0 6px;">${txt(labelOf(it, items, 28))}</div></td>`).join('')}</tr></table>
    ${s.cta ? `<div style="margin-top:26px;">${button(ctx, s.cta, s.href)}</div>` : ''}</td></tr>`;
}
// P-GALLERY (Mediclo 253:1002): one product, big photo + a column of three more of its photos, copy and a bar button
export function productsGallery(ctx, s) {
  const k = ctx.k;
  const it = (s.items || []).find((x) => x && (x.photos || []).length >= 4) || (s.item && (s.item.photos || []).length >= 4 ? s.item : null);
  if (!it) return '';
  const all = it.photos.map((x) => ({ url: purl(x), kind: pkind(x) })).filter((x) => x.url);
  const ph = [...all.filter((x) => x.kind === 'lifestyle'), ...all.filter((x) => x.kind !== 'lifestyle')].slice(0, 4);
  const box = (x, w, h, extra = '') => x.kind === 'lifestyle' ? photo(ctx, x.url, w, h, { r: rad(k, 8), extra }) : `<div class="z-photo" style="width:${w}px;height:${h}px;box-sizing:border-box;border-radius:${rad(k, 8)}px;background-color:${k.tileBg || k.sand};background-image:url('${A(ctx, x.url)}');background-size:contain;background-repeat:no-repeat;background-position:center;background-blend-mode:multiply;${extra}"></div>`;
  return sec(ctx, s, 'P-GALLERY', 'products', `<table role="presentation" class="z-gal" width="540" style="margin:0 auto;"><tr>
      <td class="z-col" width="330" valign="top">${box(ph[0], 330, 540)}</td>
      <td class="z-col" width="190" valign="top" style="padding-left:20px;">${ph.slice(1).map((x) => box(x, 170, 170, 'margin-bottom:15px;')).join('')}</td></tr></table>
    <div style="max-width:460px;margin:24px auto 0;">${it.eyebrow ? `<div class="caps kicker" style="margin-bottom:8px;">${txt(it.eyebrow)}</div>` : ''}${nameP(it, 28)}${priceHtml(it)}${it.blurb ? `<div class="small p-blurb" data-fit="blurb" style="margin-bottom:20px;">${txt(it.blurb)}</div>` : ''}${button(ctx, productButton(it), it.href)}</div>`);
}
// P-COLLECTION (J.Crew 33:12013): per collection: mixed caps/italic title, big photo, copy, three thumbnails, button.
// s.collections = [{ title, image, blurb, href, items: [3 products] }]
export function productsCollection(ctx, s) {
  const k = ctx.k;
  const cols = (s.collections || []).filter((c) => c && c.image && (c.items || []).length >= 3).slice(0, 3);
  if (!cols.length) return '';
  const block = (c, i) => `${i ? spacer(54) : ''}${headerMix(ctx, { heading: c.title }, s.bg || k.paper).replace(/^<tr><td[^>]*>/, '<div>').replace(/<\/td><\/tr>$/, '</div>')}${spacer(20)}
    ${photo(ctx, c.image, 508, 560, { extra: 'margin:0 auto;' })}
    ${c.blurb ? `<p class="body" style="max-width:440px;margin:18px auto 18px;font-style:italic;">${txt(c.blurb)}</p>` : spacer(18)}
    <table role="presentation" class="z-full" width="508" style="margin:0 auto 20px;"><tr>${c.items.slice(0, 3).map((it) => `<td width="33%" align="center" valign="top" style="padding:0 5px;">${imgBox(ctx, it, 160, 220)}<div class="caps" style="font-size:11px;margin-top:8px;">${txt(labelOf(it, c.items, 26))}</div></td>`).join('')}</tr></table>
    ${button(ctx, c.cta || 'Shop the collection', c.href)}`;
  return sec(ctx, s, 'P-COLLECTION', 'products', cols.map(block).join(''));
}
// P-TICKS (Colleen Rothschild 33:16641): product left, name, three "+" points, price with a round % sticker on the photo
export function productsTicks(ctx, s) {
  const k = ctx.k;
  const items = (s.items || []).filter((it) => it && it.image && (it.points || []).length >= 2).slice(0, 3);
  if (!items.length) return '';
  const acc = accentOn(k, k.paper);
  const row = (it, i) => {
    const pct = it.compare_at && Number(it.compare_at) > Number(it.price) ? Math.round((1 - Number(it.price) / Number(it.compare_at)) * 100) : 0;
    const img = `<div style="position:relative;width:240px;margin:0 auto;">${imgBox(ctx, it, 240, 300, rad(k, 10))}${pct >= 5 ? `<div class="z-badge" style="position:absolute;right:-10px;top:-10px;width:84px;height:84px;border-radius:50%;background:${acc};color:${textOn(k, acc)};display:table;"><div class="disp" style="display:table-cell;vertical-align:middle;text-align:center;font-size:24px;line-height:1;">${pct}%<br><span class="caps" style="font-size:10px;">off</span></div></div>` : ''}</div>`;
    const copy = `${nameP(it, 26)}${priceHtml(it)}<table role="presentation" class="z-tick-list" style="margin:6px 0 16px;">${it.points.slice(0, 3).map((p) => `<tr><td valign="top" style="color:${acc};font-size:20px;line-height:1.3;padding-right:10px;">+</td><td class="small" style="padding-bottom:6px;">${txt(p)}</td></tr>`).join('')}</table>${smallBtn(ctx, it)}`;
    const L = `<td class="z-col" width="260" valign="middle">${img}</td>`, R = `<td class="z-col z-col-pad" valign="middle" align="left" style="padding:0 0 0 26px;">${copy}</td>`;
    return `<table role="presentation" class="z-full z-ticks" width="540" style="margin:0 auto ${i < items.length - 1 ? 40 : 0}px;"${i % 2 ? ' dir="rtl"' : ''}><tr>${i % 2 ? R.replace('<td ', '<td dir="ltr" ').replace('padding:0 0 0 26px', 'padding:0 26px 0 0') + L.replace('<td ', '<td dir="ltr" ') : L + R}</tr></table>`;
  };
  return sec(ctx, s, 'P-TICKS', 'products', items.map(row).join(''));
}
// P-STACK (Instead of Flowers 253:1041 / 253:1019): stacked tinted option cards, each with a full-width button
export function productsStack(ctx, s) {
  const k = ctx.k;
  const items = (s.items || []).filter((it) => it && it.image).slice(0, 3);
  if (items.length < 2) return '';
  const card = soft(k, s.bg || k.paper) === (s.bg || k.paper) ? (k.cardBg || '#FFFFFF') : soft(k, s.bg || k.paper);
  return sec(ctx, s, 'P-STACK', 'products', items.map((it, i) => `<table role="presentation" class="z-card" width="460" style="margin:0 auto ${i < items.length - 1 ? 26 : 0}px;background:${card};border-radius:${rad(k, 16)}px;"><tr><td align="center" style="padding:20px 20px 22px;color:${textOn(k, card)};">
      ${imgBox(ctx, it, 420, 260, rad(k, 10), card)}${spacer(16)}<div class="caps" style="font-size:14px;letter-spacing:.14em;margin-bottom:6px;">${txt(it.name)}</div>${it.blurb ? `<div class="small" data-fit="blurb" style="margin-bottom:16px;">${txt(it.blurb)}</div>` : spacer(12)}
      <a class="btn caps" data-cta="1" href="${esc(it.href || k.site || '#')}" style="display:block;background:${k.ink};color:${k.paper};padding:16px 0;font-size:13px;text-decoration:none;border-radius:${k.radius >= 999 ? 999 : (k.radius || 0)}px;">${txt(productButton(it))}</a></td></tr></table>`).join(''));
}
// P-GUIDE (Bronze Snake gift guide 253:1213): rows of a narrow column (thumb, caps name, button) beside a tall photo
export function productsGuide(ctx, s) {
  const k = ctx.k;
  const items = (s.items || []).filter((it) => it && it.image).slice(0, 3);
  if (items.length < 2) return '';
  const tall = (it) => { const ph = (it.photos || []); const l = ph.find((x) => pkind(x) === 'lifestyle' && purl(x) !== it.image) || ph.find((x) => purl(x) !== it.image); return l ? purl(l) : it.image; };
  return `<tr><td data-sec="products" data-layout="P-GUIDE" style="background:${s.bg || k.paper};color:${textOn(k, s.bg || k.paper)};padding:${s.padTop || 40}px 0 40px;">${s.heading || s.heading_html ? `<div class="px" align="center" style="padding:0 40px 26px;text-align:center;">${head(s)}</div>` : ''}
    ${items.map((it, i) => `<table role="presentation" class="z-full z-guide" width="600" style="border-top:1px solid ${k.ink};${i === items.length - 1 ? `border-bottom:1px solid ${k.ink};` : ''}"><tr>
      <td class="z-col" width="220" align="center" valign="middle" style="padding:22px 16px;">${it.recipient ? `<div class="caps kicker" style="margin-bottom:8px;">${txt(it.recipient)}</div>` : ''}${imgBox(ctx, it, 150, 170, rad(k, 6))}<div class="caps" style="font-size:14px;margin:12px 0 4px;">${txt(labelOf(it, items, 32))}</div>${it.price ? `<div class="small" style="margin-bottom:12px;">$${txt(money(it.price))}</div>` : spacer(10)}${smallBtn(ctx, it)}</td>
      <td class="z-col" width="380" style="line-height:0;font-size:0;">${photo(ctx, tall(it), 380, 380, {})}</td></tr></table>`).join('')}
    ${s.cta ? `<div align="center" style="margin-top:26px;text-align:center;">${button(ctx, s.cta, s.href)}</div>` : ''}</td></tr>`;
}
// P-SPLIT (Amigo holiday 253:1214): two colour panels side by side, each a product with title, copy, button, image at the bottom
export function productsSplit(ctx, s) {
  const k = ctx.k;
  const items = (s.items || []).filter((it) => it && it.image).slice(0, 2);
  if (items.length < 2) return '';
  const c1 = bandOn(k, k.paper, 1.15), c2 = [k.sand, k.tint, k.deep, k.pop].filter(ok6).find((c) => c !== c1 && cratio(c, c1) >= 1.1) || k.paper;
  const col = (it, bg) => `<td class="z-col" width="300" valign="top" align="center" style="background:${bg};color:${textOn(k, bg)};padding:30px 22px 0;"><div class="pname" style="font-size:24px;">${txt(it.name)}</div>${it.blurb ? `<div class="small" data-fit="blurb" style="margin:10px 0 16px;">${txt(it.blurb)}</div>` : spacer(14)}${smallBtn(ctx, it, 'Shop now', { fg: textOn(k, bg), on: bg })}${spacer(22)}${imgBox(ctx, it, 240, 220, rad(k, 10))}${spacer(22)}</td>`;
  return `<tr><td data-sec="products" data-layout="P-SPLIT" style="background:${s.bg || k.paper};padding:${s.padTop || 0}px 0 0;">${s.heading || s.heading_html ? `<div class="px" style="padding:40px 40px 26px;text-align:center;">${head(s)}</div>` : ''}<table role="presentation" class="z-split" width="600"><tr>${col(items[0], c1)}${col(items[1], c2)}</tr></table></td></tr>`;
}
// P-SALECARD (Airback 253:1210 / 253:1212): 2-up cards with a round "-40%" badge, stars, name, strike + now price
export function productsSaleCards(ctx, s) {
  const k = ctx.k;
  const items = (s.items || []).filter((it) => it && it.image && it.price && it.compare_at && Number(it.compare_at) > Number(it.price)).slice(0, 6);
  if (items.length < 2) return '';
  const acc = accentOn(k, '#FFFFFF');
  const card = (it) => { const pct = Math.round((1 - Number(it.price) / Number(it.compare_at)) * 100); return `<td class="z-col" width="50%" valign="top" style="padding:0 8px 18px;"><div style="background:${k.cardBg || '#FFFFFF'};border-radius:${rad(k, 12)}px;padding:14px 14px 18px;position:relative;color:${k.ink};">
      <div class="z-badge" style="position:absolute;left:8px;top:8px;width:62px;height:62px;border-radius:50%;background:${acc};color:${textOn(k, acc)};display:table;z-index:2;"><div class="disp" style="display:table-cell;vertical-align:middle;text-align:center;font-size:20px;">-${pct}%</div></div>
      ${imgBox(ctx, it, 222, 210, rad(k, 8))}${it.rating ? `<div style="font-size:14px;letter-spacing:3px;margin-top:12px;color:${acc};">${'&#9733;'.repeat(clamp(Math.round(it.rating), 1, 5))}</div>` : spacer(12)}
      <div class="caps" style="font-size:13px;margin:6px 0;line-height:1.35;">${txt(labelOf(it, items, 34))}</div>
      <div class="sans" style="font-size:16px;"><span style="text-decoration:line-through;opacity:.55;">$${txt(money(it.compare_at))}</span> <b>$${txt(money(it.price))}</b></div></div></td>`; };
  const rows = []; for (let i = 0; i + 2 <= items.length; i += 2) rows.push(`<tr>${card(items[i])}${card(items[i + 1])}</tr>`);
  return sec(ctx, s, 'P-SALECARD', 'products', `<table role="presentation" class="z-sale" width="540" style="margin:0 auto;">${rows.join('')}</table>${s.cta ? `<div style="margin-top:12px;">${button(ctx, s.cta, s.href)}</div>` : ''}`, { bg: s.bg || soft(k) });
}
// P-OR (Fat Buddha 253:1015): two offers stacked with a round OR badge between. s.offers = ['50% off ...', 'Free gift ...']
export function productsOr(ctx, s) {
  const k = ctx.k; const o = (s.offers || []).filter(Boolean).slice(0, 2);
  if (o.length < 2) return '';
  const b = accentOn(k, s.bg || k.paper);
  return sec(ctx, s, 'P-OR', 'products', `<div class="disp" style="font-size:36px;line-height:1.1;max-width:460px;margin:0 auto;">${txt(o[0])}</div>
    <div style="width:64px;height:64px;border-radius:50%;background:${b};color:${textOn(k, b)};margin:20px auto;display:table;"><div class="caps" style="display:table-cell;vertical-align:middle;text-align:center;font-size:16px;">or</div></div>
    <div class="disp" style="font-size:36px;line-height:1.1;max-width:460px;margin:0 auto 26px;">${txt(o[1])}</div>${button(ctx, s.cta, s.href)}`);
}
// P-CORNER (Fat Buddha 253:1015): 2 x 2 products with one round "% OFF" badge on the shared corner
export function productsCorner(ctx, s) {
  const k = ctx.k;
  const items = (s.items || []).filter((it) => it && it.image).slice(0, 4);
  const label = s.badge || (hasOffer(k) ? offerParts(k).all : '');
  if (items.length < 4 || !label) return '';
  const b = accentOn(k, s.bg || k.paper);
  const cell = (it, side) => `<td width="50%" align="center" valign="top" style="padding:6px;">${imgBox(ctx, it, 250, 300, rad(k, 6))}<div class="caps" style="font-size:12px;margin-top:10px;text-align:${side};padding-${side === 'left' ? 'right' : 'left'}:58px;">${txt(labelOf(it, items, 30))}</div></td>`;
  return sec(ctx, s, 'P-CORNER', 'products', `<div style="position:relative;width:524px;margin:0 auto;" class="z-full">
    <table role="presentation" width="524"><tr>${cell(items[0], 'left')}${cell(items[1], 'right')}</tr><tr>${cell(items[2], 'left')}${cell(items[3], 'right')}</tr></table>
    <div class="z-badge" style="position:absolute;left:50%;top:50%;margin:-74px 0 0 -54px;width:108px;height:108px;border-radius:50%;background:${b};color:${textOn(k, b)};display:table;box-shadow:0 0 0 5px ${s.bg || k.paper};"><div class="disp" style="display:table-cell;vertical-align:middle;text-align:center;font-size:24px;line-height:1.05;padding:0 10px;">${txt(label)}</div></div></div>${spacer(22)}${button(ctx, s.cta, s.href)}`);
}
// P-SIZES (Forest Ink 253:1004): product cards with the size chips under the name. it.sizes = [{ label, in_stock }]
export function productsSizes(ctx, s) {
  const k = ctx.k;
  const items = (s.items || []).filter((it) => it && it.image && (it.sizes || []).length >= 2).slice(0, 4);
  if (!items.length) return '';
  const chip = (z) => `<span style="display:inline-block;min-width:34px;padding:6px 6px;margin:0 6px 6px 0;border:1px solid ${k.ink};font-size:12px;text-align:center;${z.in_stock === false ? 'opacity:.35;text-decoration:line-through;' : ''}" class="caps">${txt(z.label)}</span>`;
  const row = (it, i) => `<table role="presentation" class="z-full" width="520" style="margin:0 auto 34px;"${i % 2 ? ' dir="rtl"' : ''}><tr>
      <td class="z-col" dir="ltr" width="220" style="line-height:0;font-size:0;">${imgBox(ctx, it, 220, 300)}</td>
      <td class="z-col z-col-pad" dir="ltr" valign="middle" align="left" style="padding:20px 22px;">${nameP(it, 24)}${priceHtml(it)}<div class="caps" style="font-size:11px;margin:4px 0 8px;opacity:.7;">Sizes</div><div>${it.sizes.slice(0, 8).map(chip).join('')}</div>${spacer(12)}${smallBtn(ctx, it, 'Shop now', { w: 220 })}</td></tr></table>`;
  return sec(ctx, s, 'P-SIZES', 'products', items.map(row).join('') + (s.cta ? button(ctx, s.cta, s.href) : ''));
}
// P-BUNDLE (SmoothieBox 253:1201): a bundle card with "what's inside" and a round P.S. sticker. s.bundle = { name, image,
// price, compare_at, href, contents: [{ qty, name }], ps }
export function productsBundle(ctx, s) {
  const k = ctx.k; const b = s.bundle;
  if (!b || !b.image || (b.contents || []).length < 2) return '';
  const acc = accentOn(k, '#FFFFFF');
  return sec(ctx, s, 'P-BUNDLE', 'products', `<div style="position:relative;width:420px;margin:0 auto;" class="z-full"><table role="presentation" class="z-card" width="420" style="margin:0 auto;background:${k.cardBg || '#FFFFFF'};border-radius:${rad(k, 16)}px;color:${k.ink};"><tr><td align="center" style="padding:24px 24px 26px;">
      ${imgBox(ctx, { image: b.image, fit: 'contain' }, 300, 300)}${spacer(14)}${nameP(b, 26)}${priceHtml(b)}
      <table role="presentation" style="margin:8px auto 18px;">${b.contents.slice(0, 6).map((c) => `<tr><td class="disp" style="font-size:20px;padding:3px 10px 3px 0;color:${acc};">${txt(c.qty || '1')}x</td><td class="small" align="left">${txt(c.name)}</td></tr>`).join('')}</table>
      ${button(ctx, s.cta || 'Shop the bundle', b.href)}</td></tr></table>
    ${b.ps ? `<div class="z-sticker" style="position:absolute;right:-30px;top:-26px;width:120px;height:120px;border-radius:50%;background:${acc};color:${textOn(k, acc)};display:table;transform:rotate(8deg);"><div style="display:table-cell;vertical-align:middle;text-align:center;font-family:${SCRIPT_STACK};font-size:17px;line-height:1.2;padding:0 12px;">P.S. ${txt(b.ps)}</div></div>` : ''}</div>`);
}
// P-FRAMED (Holy Pals 253:1225 / 253:1221): title, a thin-framed photo, copy, button; repeated
export function productsFramed(ctx, s) {
  const k = ctx.k;
  const items = (s.items || []).filter((it) => it && it.image).slice(0, 3);
  if (items.length < 2) return '';
  return sec(ctx, s, 'P-FRAMED', 'products', items.map((it, i) => `${i ? spacer(44) : ''}<div class="caps" style="font-size:16px;letter-spacing:.18em;margin-bottom:16px;">${txt(labelOf(it, items, 40))}</div>
    <div style="padding:12px;width:440px;margin:0 auto;" class="z-full">${imgBox(ctx, it, 440, 440)}</div>
    ${it.blurb ? `<p class="body" data-fit="blurb" style="max-width:440px;margin:18px auto 18px;">${txt(it.blurb)}</p>` : spacer(18)}${button(ctx, productButton(it), it.href)}`).join(''));
}

// ===================================================================================================================
// SOCIAL PROOF. s.items = [{ quote, name, rating, product, photo, item }]
// ===================================================================================================================
const rPic = (r, cat) => customerPhoto(r, cat); // t64r4: customer-submitted photos only
const starsC = (n, c) => `<div style="font-size:16px;letter-spacing:4px;line-height:1;color:${c};margin-bottom:10px;">${'&#9733;'.repeat(clamp(Math.round(n || 5), 1, 5))}</div>`;
// R-DARKQUOTE (Willie's 253:1209): photo beside a dark quote card, alternating
export function reviewsDarkQuote(ctx, s) {
  const k = ctx.k;
  const items = (s.items || []).filter((r) => r && r.quote && rPic(r, ctx.cat)).slice(0, 3);
  if (items.length < 2) return '';
  const card = isDark(k.ink) ? k.ink : '#1E1E1E', cf = textOn(k, card), acc = accentOn(k, card);
  const row = (r, i) => { const P = `<td class="z-col" dir="ltr" width="260" style="line-height:0;font-size:0;">${photo(ctx, rPic(r, ctx.cat), 260, 320, {})}</td>`, Q = `<td class="z-col" dir="ltr" valign="middle" align="left" style="background:${card};color:${cf};padding:26px 26px;">${starsC(r.rating, acc)}<div class="small" data-fit="quote" style="color:${cf};">&ldquo;${txt(r.quote)}&rdquo;</div><div class="caps" style="font-size:11px;margin-top:14px;opacity:.8;">${txt(r.name || 'Verified buyer')}</div></td>`;
    return `<table role="presentation" class="z-full" data-rev-card="1" width="540" style="margin:0 auto ${i < items.length - 1 ? 22 : 0}px;"${i % 2 ? ' dir="rtl"' : ''}><tr>${P}${Q}</tr></table>`; };
  return sec(ctx, s, 'R-DARKQUOTE', 'reviews', items.map(row).join('') + (s.cta ? `${spacer(28)}${button(ctx, s.cta, s.href)}` : ''));
}
// R-PILLS (Dr Brighten 253:1203): the product with three benefit pills overlapping it and the review count. s.item, s.points
export function reviewsPills(ctx, s) {
  const k = ctx.k;
  const it = s.item; const pts = (s.points || []).map((p) => (typeof p === 'string' ? p : p && (p.title || p.body))).filter(Boolean).slice(0, 3);
  if (!it || !it.image || pts.length < 2) return '';
  const st = ctx.cat && ctx.cat.review_stats;
  // t57 v230 (the owner t461u, HexClad 'Flawless Stovetop Rice'): the pills used to be staggered with negative margins (-40/-16px) and 60px
  // side offsets so they sat over the product and on top of each other. They now sit in one clean centred row under the image
  // (wrapping to centred rows), equal gaps, never over the photo or each other. Duplicate pills (same words) are dropped.
  const seen = new Set(); const uniq = pts.filter((p) => { const key = String(p).toLowerCase().replace(/[^a-z0-9 ]/g, '').trim(); if (!key || seen.has(key)) return false; seen.add(key); return true; });
  if (uniq.length < 2) return '';
  const pill = (p) => `<span class="z-pill" data-pill="1" style="display:inline-block;vertical-align:middle;background:${k.cardBg || '#FFFFFF'};border:1.5px solid ${k.ink};border-radius:999px;padding:10px 18px;margin:6px 4px;color:${k.ink};white-space:nowrap;"><span class="small">${txt(p)}</span></span>`;
  return sec(ctx, s, 'R-PILLS', 'reviews', `${imgBox(ctx, it, 420, 380, rad(k, 16))}<div class="z-pills" style="text-align:center;margin:16px auto 0;max-width:520px;line-height:1;">${uniq.map(pill).join('')}</div>
    ${st ? `<div class="caps" style="display:inline-block;margin:12px 0 22px;padding:8px 16px;border-radius:999px;background:${accentOn(k, s.bg || k.paper)};color:${textOn(k, accentOn(k, s.bg || k.paper))};font-size:12px;">${txt(fmtN(st.count))}+ verified reviews</div>` : spacer(18)}
    <div>${button(ctx, s.cta || productButton(it), it.href)}</div>`);
}
// R-DEF (Capital Farms 253:1205): a dictionary-definition card for the brand's own word. s.term = { word, say, meaning }
export function reviewsDefinition(ctx, s) {
  const k = ctx.k; const t = s.term;
  if (!t || !t.word || !t.meaning) return '';
  const bg = s.bg || bandOn(k, k.paper, 1.4);
  return sec(ctx, s, 'R-DEF', 'reviews', `<table role="presentation" class="z-card" width="500" style="margin:0 auto;background:${k.cardBg || '#FFFFFF'};border-radius:${rad(k, 6)}px;color:${k.ink};"><tr><td align="left" style="padding:30px 34px;">
      <div class="disp" style="font-size:40px;line-height:1.05;">${txt(t.word)} <span style="font-family:Georgia,serif;font-style:italic;font-size:22px;opacity:.7;">(n.)</span></div>
      ${t.say ? `<div style="font-family:Georgia,serif;font-style:italic;font-size:18px;opacity:.7;margin:6px 0 14px;">(${txt(t.say)})</div>` : spacer(12)}
      ${ruleLine(k.ink, 0.25)}<p class="body" style="margin:14px 0 0;">${txt(t.meaning)}</p></td></tr></table>${s.cta ? `${spacer(26)}${button(ctx, s.cta, s.href)}` : ''}`, { bg });
}
// R-UGCTAG (Holy Pals 253:1225): dark band "tag us @brand" with up to four customer photos
export function reviewsUgcTag(ctx, s) {
  const k = ctx.k; const t = ctx.t || {};
  const ig = (t.socials || {}).instagram || '';
  const handle = s.handle || (ig.match(/instagram\.com\/([A-Za-z0-9_.]+)/) || [])[1] || '';
  if (!handle) return '';
  const ims = (s.photos || []).filter(Boolean).slice(0, 4);
  const bg = isDark(k.ink) ? k.ink : '#1E1E1E', fg = textOn(k, bg);
  return `<tr><td class="px" align="center" data-sec="reviews" data-layout="R-UGCTAG" style="background:${bg};color:${fg};padding:${s.padTop || 46}px 30px 46px;">
    ${s.kicker ? `<div class="caps kicker" style="margin-bottom:12px;">${txt(s.kicker)}</div>` : ''}<h2 class="h2" style="color:${fg};">${s.heading_html || txt(s.heading || 'Show us yours')}</h2>
    <div class="disp" style="font-size:30px;margin:10px 0 22px;color:${accentOn(k, bg)};">@${txt(handle)}</div>
    ${ims.length >= 4 ? `<table role="presentation" class="z-full" width="540" style="margin:0 auto 24px;"><tr>${ims.map((u) => `<td width="25%" style="padding:3px;">${photo(ctx, u, 129, 129, { r: rad(k, 6) })}</td>`).join('')}</tr></table>` : ''}
    <a class="btn caps" data-cta="1" href="${esc(ig)}" style="display:inline-block;border:1.5px solid ${fg};color:${fg};padding:14px 26px;font-size:13px;text-decoration:none;border-radius:${k.radius >= 999 ? 999 : (k.radius || 0)}px;">Follow along</a></td></tr>`;
}

// ===================================================================================================================
// OFFER BLOCKS
// ===================================================================================================================
// O-TIERCODES (Holy Pals 253:1017): dashed coupon tickets with a scissors mark, one per tier. s.tiers = [{ amount, label, code }]
export function offerTierCodes(ctx, s) {
  const k = ctx.k; const tiers = (s.tiers || []).filter((x) => x && x.amount && x.code).slice(0, 3);
  if (tiers.length < 2) return '';
  const sc = svgWrap(34, 20, `<circle cx="6" cy="5" r="4" fill="none" stroke="${k.ink}" stroke-width="1.5"/><circle cx="6" cy="15" r="4" fill="none" stroke="${k.ink}" stroke-width="1.5"/><path d="M10 7l22 10M10 13l22-10" stroke="${k.ink}" stroke-width="1.5"/>`, 'display:inline-block;vertical-align:middle;');
  return sec(ctx, s, 'O-TIERCODES', 'highlight', tiers.map((t) => `<table role="presentation" class="z-ticket" width="480" style="margin:0 auto 18px;border:2px dashed ${k.ink};border-radius:${rad(k, 10)}px;color:${k.ink};"><tr>
      <td width="56" align="center" valign="middle">${sc}</td><td align="left" style="padding:20px 16px 20px 0;"><div class="disp" style="font-size:30px;line-height:1;">${txt(t.amount)}</div>${t.label ? `<div class="small" style="margin-top:4px;">${txt(t.label)}</div>` : ''}</td>
      <td align="right" style="padding:0 20px;"><span class="caps" style="font-size:11px;opacity:.7;">Code</span><br><span class="caps" style="font-size:18px;letter-spacing:.14em;">${txt(t.code)}</span></td></tr></table>`).join('') + (s.cta ? `${spacer(8)}${button(ctx, s.cta, s.href)}` : ''));
}
// O-REFER (Routine 253:1007 / 253:1202, Days 33:11196): refer-a-friend card on a colour band. s.refer = { give, get, href }
export function offerRefer(ctx, s) {
  const k = ctx.k; const r = s.refer;
  if (!r || !(r.give || r.get)) return '';
  const bg = bandOn(k, k.paper, 1.25);
  return `<tr><td class="px" align="center" data-sec="highlight" data-layout="O-REFER" style="background:${bg};padding:${s.padTop || 36}px 30px 36px;">
    <table role="presentation" class="z-card" width="520" style="margin:0 auto;background:${k.paper};border-radius:${rad(k, 18)}px;color:${k.ink};"><tr><td align="center" style="padding:30px 30px 32px;">
      <div class="caps" style="font-size:20px;letter-spacing:.16em;">Refer a friend</div>
      <p class="body" style="margin:12px auto 20px;max-width:400px;">${txt([r.give ? `Give ${r.give}` : '', r.get ? `get ${r.get}` : ''].filter(Boolean).join(', '))}.</p>
      ${button(ctx, s.cta || 'Share now', r.href)}</td></tr></table></td></tr>`;
}
// O-BEFOREAFTER (Routine 253:1202): ONE real before/after photo from the brand with "Before" / "After" labels. Never generated.
export function offerBeforeAfter(ctx, s) {
  const k = ctx.k;
  if (!s.image || s.image_source !== 'brand') return '';
  const lab = (t, al) => `<td width="50%" align="${al}" style="padding:0 0 10px;"><span class="caps" style="display:inline-block;background:${k.ink};color:${k.paper};border-radius:999px;padding:8px 18px;font-size:12px;">${t}</span></td>`;
  return sec(ctx, s, 'O-BEFOREAFTER', 'highlight', `<table role="presentation" class="z-full" width="480" style="margin:0 auto;"><tr>${lab('Before', 'left')}${lab('After', 'right')}</tr><tr><td colspan="2">${photo(ctx, s.image, 480, 460, { r: rad(k, 12) })}</td></tr></table>${s.body ? `<p class="body" style="max-width:440px;margin:20px auto 0;">${txt(s.body)}</p>` : ''}${s.cta ? `${spacer(22)}${button(ctx, s.cta, s.href)}` : ''}`);
}
// O-BENEFITROWS (Routine 253:1202): circle photo in an outline ring + the benefit in an outlined pill, three rows
export function offerBenefitRows(ctx, s) {
  const k = ctx.k;
  const pts = (s.points || []).map((p) => (typeof p === 'string' ? { body: p } : p)).filter((p) => p && (p.title || p.body));
  const ims = (s.photos || []).filter(Boolean);
  if (pts.length < 3 || ims.length < 3) return '';
  return sec(ctx, s, 'O-BENEFITROWS', 'callout-info', pts.slice(0, 3).map((p, i) => `<table role="presentation" class="z-full" width="520" style="margin:0 auto 18px;"><tr>
      <td width="150" align="center" valign="middle"><div style="width:132px;height:132px;border-radius:50%;border:1.5px solid ${k.ink};padding:5px;box-sizing:border-box;"><div style="width:120px;height:120px;border-radius:50%;${bgImg(ctx, ims[i])}"></div></div></td>
      <td valign="middle" style="padding-left:14px;"><div style="padding:18px 26px;" align="left">${p.title ? `<div class="pname" style="font-size:20px;margin-bottom:4px;">${txt(p.title)}</div>` : ''}${p.body ? `<div class="small">${txt(p.body)}</div>` : ''}</div></td></tr></table>`).join('') + (s.cta ? `${spacer(10)}${button(ctx, s.cta, s.href)}` : ''));
}
// O-FREEGIFT (Airback 253:1210, Rare Beauty 31:6285): free-gift tiers. s.gifts = [{ image, gift, threshold }]
export function offerFreeGift(ctx, s) {
  const k = ctx.k; const g = (s.gifts || []).filter((x) => x && x.gift && x.threshold).slice(0, 3);
  if (!g.length) return '';
  const acc = accentOn(k, k.paper);
  return sec(ctx, s, 'O-FREEGIFT', 'highlight', g.map((x) => `<table role="presentation" class="z-full" width="500" style="margin:0 auto 16px;background:${k.cardBg || '#FFFFFF'};border-radius:${rad(k, 16)}px;color:${k.ink};"><tr>
      <td width="120" align="center" style="padding:14px;">${x.image ? `<div style="width:92px;height:92px;border-radius:50%;${bgImg(ctx, x.image)}"></div>` : ''}</td>
      <td align="left" style="padding:16px 18px 16px 0;"><div class="caps" style="font-size:14px;letter-spacing:.12em;color:${acc};">Free ${txt(x.gift)}</div><div class="small" style="margin-top:4px;">with orders over ${txt(x.threshold)}</div>${x.code ? `<div class="caps" style="font-size:11px;margin-top:6px;opacity:.7;">Code ${txt(x.code)}</div>` : ''}</td></tr></table>`).join('') + (s.cta ? `${spacer(10)}${button(ctx, s.cta, s.href)}` : ''));
}
// O-SHIPCARD: the shipping deadline card inside the body
export function offerShipCard(ctx, s) { return s.ship && s.ship.date ? sec(ctx, s, 'O-SHIPCARD', 'highlight', shipCard(ctx, s.ship) + (s.cta ? `${spacer(24)}${button(ctx, s.cta, s.href)}` : '')) : ''; }
// O-CATTILES (Reverb 33:9318, Manscaped 33:9321): the site's collections as a grid of outline buttons
export function offerCategoryTiles(ctx, s = {}) {
  const k = ctx.k, t = ctx.t || {};
  const nav = (t.nav || []).map((n) => (typeof n === 'string' ? { label: n } : n)).filter((n) => n && n.label && n.label.length <= 20 && !/^(home|cart|account|log ?in|search|sign ?in)$/i.test(n.label)).slice(0, 6);
  if (nav.length < 4) return '';
  const g = s.bg || k.paper;
  // t438u (the owner, Bite "The Last Plastic Tube": "shop by category is pushed right"): pills flow as centred inline-blocks in one
  // centred cell, so every row (full, partial, desktop 3-up or mobile 2-up) sits on the email's centre line
  const fg = textOn(k, g);
  // v263 (Taffy campaigns: two-line pill labels overlapped): the flow sets line-height:0 to close inline-block gaps, so every pill sets its own
  const pill = (n) => `<a class="caps z-cat-pill" href="${esc(n.href || t.url || '#')}" style="display:inline-block;vertical-align:top;width:160px;max-width:44%;box-sizing:border-box;margin:6px;border:1.5px solid ${fg};color:${fg};padding:14px 6px;font-size:12px;line-height:16px;text-align:center;text-decoration:none;border-radius:${rad(k, 8)}px;">${txt(noArrows(n.label))}</a>`; // t57 v230: never an arrow in a button label
  return `<tr><td class="px" align="center" data-sec="highlight" data-layout="O-CATTILES" style="background:${g};color:${fg};padding:40px 30px 40px;text-align:center;">${s.kicker || s.heading ? `<div style="margin-bottom:22px;">${head({ kicker: s.kicker, heading: s.heading || 'Shop by category' })}</div>` : `<div class="caps" style="font-size:14px;letter-spacing:.2em;margin-bottom:18px;">Shop by category</div>`}<div class="z-cats-flow" data-cats-centred="1" style="width:540px;max-width:100%;margin:0 auto;text-align:center;font-size:0;line-height:0;">${nav.map(pill).join('')}</div></td></tr>`;
}
// O-PRESS (Livfresh 253:1023, Dr Brighten 253:1203): "As seen in" row from the scraped press mentions (names, no logos invented)
export function offerPress(ctx, s = {}) {
  const k = ctx.k;
  const names = [...new Set(((ctx.t && ctx.t.press) || []).map((p) => String((p && (p.outlet || p.source_name || p.name)) || '').trim()).filter((n) => n && n.length <= 24 && !/^press$/i.test(n)))].slice(0, 5);
  if (names.length < 3) return '';
  const g = s.bg || k.paper;
  return `<tr><td class="px" align="center" data-sec="ticker" data-layout="O-PRESS" style="background:${g};color:${textOn(k, g)};padding:30px 30px 30px;"><div class="caps" style="font-size:11px;letter-spacing:.24em;opacity:.65;margin-bottom:14px;">As seen in</div><div class="disp" style="font-size:22px;line-height:1.6;opacity:.85;">${names.map(txt).join(' &nbsp;&middot;&nbsp; ')}</div></td></tr>`;
}

// ===================================================================================================================
// EDUCATION / CONTENT
// ===================================================================================================================
// E-STAGGER (Shelter 253:1020): four short facts in a 2 x 2 of cards, right column dropped, one card dark.
// s.points = [{ title, body }] (or FAQ turns mapped to { title: q, body: a })
export function eduStagger(ctx, s) {
  const k = ctx.k;
  const pts = (s.points || []).map((p) => (typeof p === 'string' ? { body: p } : p)).filter((p) => p && (p.title || p.body)).slice(0, 4);
  if (pts.length < 4) return '';
  const dark = isDark(k.ink) ? k.ink : '#1E1E1E';
  const card = (p, d) => `<div style="background:${d ? dark : (k.cardBg || '#FFFFFF')};color:${d ? textOn(k, dark) : k.ink};border-radius:${rad(k, 14)}px;padding:22px 20px;margin-bottom:16px;text-align:left;">${p.title ? `<div class="pname" style="font-size:20px;margin-bottom:6px;color:inherit;">${txt(p.title)}</div>` : ''}${p.body ? `<div class="small" style="color:inherit;">${txt(p.body)}</div>` : ''}</div>`;
  return sec(ctx, s, 'E-STAGGER', 'callout-info', `<table role="presentation" class="z-full z-stagger" width="520" style="margin:0 auto;"><tr>
      <td class="z-col" width="50%" valign="top" style="padding-right:8px;">${card(pts[0], false)}${card(pts[2], true)}</td>
      <td class="z-col" width="50%" valign="top" style="padding:44px 0 0 8px;">${card(pts[1], false)}${card(pts[3], false)}</td></tr></table>${s.cta ? `${spacer(10)}${button(ctx, s.cta, s.href)}` : ''}`);
}
// E-CHECKS (Capital blog 253:1024): product photo beside a list of checked features. s.item, s.points
export function eduChecks(ctx, s) {
  const k = ctx.k; const it = s.item;
  const pts = (s.points || []).map((p) => (typeof p === 'string' ? p : p && (p.title || p.body))).filter(Boolean).slice(0, 4);
  if (!it || !it.image || pts.length < 2) return '';
  const acc = accentOn(k, s.bg || k.paper);
  const ck = svgWrap(24, 24, `<circle cx="12" cy="12" r="11" fill="${acc}"/><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="${textOn(k, acc)}" stroke-width="2.2"/>`, 'display:block;');
  return sec(ctx, s, 'E-CHECKS', 'callout-info', `<table role="presentation" class="z-full" width="520" style="margin:0 auto;"><tr>
      <td class="z-col" width="230" valign="middle">${imgBox(ctx, it, 220, 300, rad(k, 10))}</td>
      <td class="z-col z-col-pad" valign="middle" align="left" style="padding-left:24px;"><table role="presentation">${pts.map((p) => `<tr><td valign="top" style="padding:2px 12px 14px 0;">${ck}</td><td class="small" valign="top" style="padding-bottom:14px;">${txt(p)}</td></tr>`).join('')}</table>${smallBtn(ctx, it)}</td></tr></table>`);
}
// E-STORY (Blundstone 33:11898): underlined name heading, intro, long paragraph, two overlapping photos. s.stories = [{ name, intro, body, photos }]
export function eduStory(ctx, s) {
  const k = ctx.k;
  const st = (s.stories || []).filter((x) => x && x.name && x.body).slice(0, 2);
  if (!st.length) return '';
  return sec(ctx, s, 'E-STORY', 'letter', st.map((x, i) => `${i ? spacer(48) : ''}<div class="h2" style="font-size:30px;text-decoration:underline;text-underline-offset:6px;">${txt(x.name)}</div>
    ${x.intro ? `<p class="body" style="max-width:460px;margin:16px auto 0;">${txt(x.intro)}</p>` : ''}<p class="body" data-fit="body" style="max-width:460px;margin:14px auto 22px;">${txt(x.body)}</p>
    ${(x.photos || []).length >= 2 ? `<div style="position:relative;width:520px;height:360px;margin:0 auto;" class="z-full z-story"><div style="position:absolute;right:0;top:0;">${photo(ctx, x.photos[0], 330, 300, { r: rad(k, 8) })}</div><div style="position:absolute;left:0;top:90px;border:6px solid ${s.bg || k.paper};">${photo(ctx, x.photos[1], 220, 250, { r: rad(k, 8) })}</div></div>` : (x.photos || [])[0] ? photo(ctx, x.photos[0], 480, 340, { r: rad(k, 8), extra: 'margin:0 auto;' }) : ''}`).join('') + (s.cta ? `${spacer(26)}${button(ctx, s.cta, s.href)}` : ''));
}
// E-ARTICLE (Capital blog 253:1024): a short article: heading, paragraphs set at a reading width, one pull line, button
export function eduArticle(ctx, s) {
  const k = ctx.k;
  const paras = (s.paragraphs || []).filter(Boolean);
  if (paras.length < 2) return '';
  const acc = accentOn(k, s.bg || k.paper);
  const pull = s.pull || '';
  const mid = Math.ceil(paras.length / 2);
  const P = (p) => `<p class="body" data-fit="body" style="max-width:450px;margin:0 auto 18px;text-align:left;">${txt(p)}</p>`;
  return sec(ctx, s, 'E-ARTICLE', 'letter', `${paras.slice(0, mid).map(P).join('')}${pull ? `<div class="disp" style="font-size:28px;line-height:1.25;max-width:440px;margin:10px auto 28px;color:${acc};border-left:3px solid ${acc};padding-left:18px;text-align:left;">${txt(pull)}</div>` : ''}${paras.slice(mid).map(P).join('')}${s.cta ? `${spacer(8)}${button(ctx, s.cta, s.href)}` : ''}`);
}
// v264: E-TIPBAND (eduTipBand, a full product photo with one tip line over it) is retired (the owner pt683u); no plan can reach it.

// E-OPTIONS (Capital BBQ 253:1018): option rows: a photo beside a white card with an accent "For ...:" title, copy and a button,
// alternating sides. s.items = products (eyebrow / blurb used as the card copy)
export function eduOptions(ctx, s) {
  const k = ctx.k;
  const items = (s.items || []).filter((it) => it && it.image && (it.blurb || it.eyebrow)).slice(0, 3);
  if (items.length < 2) return '';
  const acc = accentOn(k, '#FFFFFF');
  const g = s.bg || soft(k);
  const row = (it, i) => { const P = `<td class="z-col" dir="ltr" width="250" style="line-height:0;font-size:0;">${imgBox(ctx, it, 250, 300, rad(k, 10))}</td>`, C = `<td class="z-col" dir="ltr" valign="middle" style="padding:0 0 0 ${i % 2 ? 0 : 16}px;"><div style="background:${k.cardBg || '#FFFFFF'};color:${k.ink};border-radius:${rad(k, 12)}px;padding:26px 24px;margin-${i % 2 ? 'right' : 'left'}:0;" align="left"><div class="pname" style="font-size:22px;color:${acc};margin-bottom:8px;">${txt(it.eyebrow || labelOf(it, items, 30))}:</div><div class="small" data-fit="blurb" style="margin-bottom:16px;">${txt(it.blurb || it.name)}</div>${smallBtn(ctx, it)}</div></td>`;
    return `<table role="presentation" class="z-full" width="540" style="margin:0 auto ${i < items.length - 1 ? 22 : 0}px;"${i % 2 ? ' dir="rtl"' : ''}><tr>${P}${i % 2 ? '<td width="16" style="font-size:0;">&nbsp;</td>' : ''}${C}</tr></table>`; };
  return sec(ctx, s, 'E-OPTIONS', 'products', items.map(row).join('') + (s.cta ? `${spacer(26)}${button(ctx, s.cta, s.href)}` : ''), { bg: g });
}

// ===================================================================================================================
// CLOSINGS (signature: ctx, { ...reminder, ...closing_data, from })
// ===================================================================================================================
// C-CATS: "Shop by category" tiles as the closing (O-CATTILES)
export function closingCats(ctx, s) { return offerCategoryTiles(ctx, { bg: ctx.k.paper }).replace('data-sec="highlight"', 'data-sec="reminder" data-closing="C-CATS"'); }
// C-PODIUM (Cocunat 253:1199, Notice 253:1226): the product on a podium as the last picture. Needs a cut-out (image kit).
export function closingPodium(ctx, s) {
  const k = ctx.k; if (!podiumOk(s, null)) return ''; // t64r4: only a verified transparent cut-out stands on the pedestal
  const g = soft(k); const pod = bandOn(k, g, 1.2);
  return `<tr><td class="px" align="center" data-sec="reminder" data-closing="C-PODIUM" style="background:${g};color:${k.ink};padding:46px 40px 0;">
    ${s.heading || s.heading_html ? `<div class="disp h2 rem-h" style="font-size:40px;line-height:1.05;margin-bottom:16px;">${s.heading_html || txt(s.heading)}</div>` : ''}${codeLine(ctx, k.ink)}${button(ctx, s.cta, s.href)}${spacer(26)}
    <img src="${A(ctx, s.cutout)}" width="280" alt="" class="z-photo" style="display:block;width:280px;height:auto;margin:0 auto -14px;position:relative;">
    ${svgWrap(380, 60, `<ellipse cx="190" cy="14" rx="180" ry="12" fill="${pod}"/><rect x="10" y="14" width="360" height="46" fill="${pod}"/>`, 'margin:0 auto;')}</td></tr>`;
}
// C-EBOOK (HealFast 253:1022): a free guide offer: circle image, italic title, button. s.resource = { title, image, href }
export function closingEbook(ctx, s) {
  const k = ctx.k; const r = s.resource;
  if (!r || !r.title || !r.href) return '';
  const g = soft(k);
  return `<tr><td class="px" data-sec="reminder" data-closing="C-EBOOK" style="background:${g};color:${k.ink};padding:40px 40px;"><table role="presentation" class="z-full" width="520" style="margin:0 auto;"><tr>
    ${r.image ? `<td class="z-col" width="170" align="center"><div style="width:150px;height:150px;border-radius:50%;${bgImg(ctx, r.image)}"></div></td>` : ''}
    <td class="z-col z-col-pad" align="left" valign="middle" style="padding-left:20px;"><div style="font-family:Georgia,serif;font-style:italic;font-size:30px;line-height:1.15;margin-bottom:16px;">${txt(r.title)}</div>${button(ctx, s.cta || 'Get it free', r.href, { align: 'left' })}</td></tr></table></td></tr>`;
}
// C-REFER: the refer-a-friend card as the closing
export function closingRefer(ctx, s) { return offerRefer(ctx, { ...s, padTop: 46 }).replace('data-sec="highlight" data-layout="O-REFER"', 'data-sec="reminder" data-closing="C-REFER"'); }
// C-PHOTO (Capital 253:1000, Rael 33:16643, Blundstone 33:11898): full-bleed closing photo with the heading and button.
// Needs a calm backdrop from the image kit (s.image + s.kit === true).
export function closingPhoto(ctx, s) {
  const k = ctx.k; if (!s.image || s.kit !== true) return '';
  return `<tr><td class="px" align="center" valign="bottom" data-sec="reminder" data-closing="C-PHOTO" style="background-color:${k.ink};background-image:linear-gradient(180deg,rgba(0,0,0,0) 30%,rgba(0,0,0,.6) 100%),url('${A(ctx, s.image)}');background-size:cover;background-position:center;height:460px;padding:0 44px 46px;color:#FFFFFF;">
    <div class="disp h2 rem-h" style="font-size:44px;line-height:1.02;color:#FFFFFF;">${s.heading_html || txt(s.heading || '')}</div>${s.body ? `<p class="body" style="max-width:430px;margin:14px auto 20px;color:#FFFFFF;">${txt(s.body)}</p>` : spacer(20)}${codeLine(ctx, '#FFFFFF')}${button(ctx, s.cta, s.href, { on: '#1A1A1A' })}</td></tr>`;
}
export const CLOSING_LAYOUTS_Z = { 'C-CATS': closingCats, 'C-PODIUM': closingPodium, 'C-EBOOK': closingEbook, 'C-REFER': closingRefer, 'C-PHOTO': closingPhoto };

// ===================================================================================================================
// FOOTERS
// ===================================================================================================================
const navLinks = (ctx, n = 4) => libraryFooterNav(ctx.t || {}, ctx.cat).slice(0, n);
// F-WATERMARK (Fenty 33:16639 / 33:16638): a giant faded wordmark behind the links
export function footerWatermark(ctx) {
  const k = ctx.k, t = ctx.t || {}; const { fbg, ffg } = footerColours(k);
  return `<tr><td align="center" class="px" data-sec="footer" data-footer="F-WATERMARK" style="background:${fbg};color:${ffg};padding:0 24px 30px;overflow:hidden;">
    <div style="height:34px"></div>${footerLogo(ctx, fbg, { mb: 6 })}<div style="position:relative;"><!-- t57 v260 (rule FOOTER-WORDMARK): the giant faded wordmark is retired -->
      <div style="padding-top:14px;"><div class="caps" style="font-size:12px;line-height:2.2;">${navLinks(ctx, 5).map((l) => `<a href="${esc(t.url || '#')}" style="color:${ffg};">${txt(l)}</a>`).join(' &nbsp;&middot;&nbsp; ')}</div></div></div>
    <div class="icons" style="margin:16px auto 18px;">${socialIcons(ffg, t.socials || {}, t.url || '#')}</div>${footerLegal(ctx, ffg)}</td></tr>`;
}
// F-SCRIPT (Willie's 253:1209): the founder's script signature, 2 x 2 outline buttons, icons, legal. s.sign_name
export function footerScript(ctx, s = {}) {
  const k = ctx.k, t = ctx.t || {}; const { fbg, ffg } = footerColours(k);
  if (!s.sign_name) return ''; // kept as the layout's data gate; the signature itself is no longer rendered
  // t57 v228 (the owner t457u): footers are brand logo -> buttons -> socials -> legal only; no founder signature, no second brand name
  const nav = navLinks(ctx, 4);
  const pill = (l) => `<a href="${esc(t.url || '#')}" class="caps" style="display:block;border:1.5px solid ${ffg};padding:12px 8px;font-size:12px;color:${ffg};text-align:center;border-radius:${rad(k, 8)}px;">${txt(l)}</a>`;
  const rows = []; for (let i = 0; i < nav.length; i += 2) rows.push(`<tr>${nav.slice(i, i + 2).map((l) => `<td width="50%" style="padding:0 6px 12px;">${pill(l)}</td>`).join('')}</tr>`);
  return `<tr><td align="center" class="px" data-sec="footer" data-footer="F-SCRIPT" style="background:${fbg};color:${ffg};padding:34px 30px 30px;">
    ${footerLogo(ctx, fbg, { mb: 24 })}
    ${nav.length ? `<table role="presentation" class="y-foot-grid" width="420" style="margin:0 auto 16px;">${rows.join('')}</table>` : ''}
    <div class="icons" style="margin:0 auto 18px;">${socialIcons(ffg, t.socials || {}, t.url || '#')}</div>${footerLegal(ctx, ffg)}</td></tr>`;
}
// F-PRESS (Livfresh 253:1023): press names row, category pills, icons, legal
export function footerPress(ctx) {
  const k = ctx.k, t = ctx.t || {}; const { fbg, ffg } = footerColours(k);
  const press = offerPress(ctx, { bg: fbg });
  if (!press) return '';
  const nav = navLinks(ctx, 2);
  return `${press.replace('data-sec="ticker" data-layout="O-PRESS"', 'data-sec="footer" data-footer="F-PRESS"')}<tr><td align="center" class="px" data-sec="footer" style="background:${fbg};color:${ffg};padding:4px 30px 30px;">
    ${footerLogo(ctx, fbg, { mb: 18 })}${ruleLine(ffg, 0.3)}${spacer(22)}${nav.map((l) => `<a href="${esc(t.url || '#')}" class="caps" style="display:inline-block;border:1.5px solid ${ffg};border-radius:999px;padding:11px 24px;margin:0 6px 14px;font-size:12px;color:${ffg};">${txt(l)}</a>`).join('')}
    <div class="icons" style="margin:8px auto 18px;">${socialIcons(ffg, t.socials || {}, t.url || '#')}</div>${footerLegal(ctx, ffg)}</td></tr>`;
}
export const FOOTER_LAYOUTS_Z = { 'F-WATERMARK': footerWatermark, 'F-SCRIPT': footerScript, 'F-PRESS': footerPress };

// ===================================================================================================================
// LAYOUT MODE M-CARD (Instead of Flowers 253:1040, Routine 253:1007): the body rows sit in a rounded card over a ground.
// rows = the assembled rows between the top bar and the footer.
// ===================================================================================================================
export function cardMode(ctx, rows, { ground = null } = {}) {
  const k = ctx.k; const g = ground || bandOn(k, k.paper, 1.15);
  return `<tr><td data-sec="mode" data-layout="M-CARD" style="background:${g};padding:26px 18px;"><table role="presentation" class="z-card z-cardmode" width="564" style="margin:0 auto;background:${k.paper};border-radius:${rad(k, 22)}px;overflow:hidden;table-layout:fixed;max-width:100%;">${rows.join('\n')}</table></td></tr>`;
}

// ===================================================================================================================
// BODY TYPES (assemble.js dispatches these by s.type)
// ===================================================================================================================
export const BODY_Z = {
  'products-grid3': productsGrid3, 'products-edge3': productsEdge3, 'products-gallery': productsGallery, 'products-collection': productsCollection,
  'products-ticks': productsTicks, 'products-stack': productsStack, 'products-guide': productsGuide, 'products-split': productsSplit,
  'products-salecard': productsSaleCards, 'products-or': productsOr, 'products-corner': productsCorner, 'products-sizes': productsSizes,
  'products-bundle': productsBundle, 'products-framed': productsFramed,
  'reviews-darkquote': reviewsDarkQuote, 'reviews-pills': reviewsPills, 'reviews-definition': reviewsDefinition, 'reviews-ugctag': reviewsUgcTag,
  'offer-tiercodes': offerTierCodes, 'offer-refer': offerRefer, 'offer-beforeafter': offerBeforeAfter, 'offer-benefitrows': offerBenefitRows,
  'offer-freegift': offerFreeGift, 'offer-shipcard': offerShipCard, 'offer-cattiles': offerCategoryTiles, 'offer-press': offerPress,
  'edu-stagger': eduStagger, 'edu-checks': eduChecks, 'edu-story': eduStory, 'edu-article': eduArticle, 'edu-options': eduOptions,
};

// t406u: image-kit pieces. An AI occasion pattern strip as the divider (repeats across the width), and a small corner accent.
export function patternImageDivider(url, to, ctx) {
  return `<tr><td data-sec="transition" data-transition="pattern" style="background-color:${to};background-image:url('${A(ctx, url)}');background-repeat:repeat-x;background-size:auto 56px;background-position:center;height:56px;line-height:56px;font-size:0;">&nbsp;</td></tr>`;
}
export function cornerAccent(ctx, url) {
  return `<div aria-hidden="true" class="z-accent" style="position:relative;height:0;line-height:0;font-size:0;"><img src="${A(ctx, url)}" width="64" alt="" style="position:absolute;right:18px;top:14px;width:64px;height:auto;z-index:3;"></div>`;
}
