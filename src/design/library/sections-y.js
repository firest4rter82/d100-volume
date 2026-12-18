import { productButton } from './cta-label.js';
// Section library, part Y (t402u): heroes, founder notes (W2 / W8), closing blocks, footers, more body sections and dividers,
// rebuilt from the owner's Figma "Campaign Templates" file (frame ids noted per design). Same rules as sections.js / sections-x.js:
// the planner never writes HTML, only brand tokens (paper / ink / sand / dominant / tile tint / one button style), real catalogue
// data only (products, reviews, founder letter, plan copy), every block keeps a data-sec the runtime and self-QA know.
// Every hero keeps the plan's hero copy (kicker / headline / sub / CTA) and image; only the layout changes.
import { button, cratio, _x, founderCircle, SCRIPT_STACK, libraryFooterNav, accentLine, footerLogo, revPicUrl } from './sections.js';
import { customerPhoto } from './quality-lock.js';
import { socialIcons } from '../../templates/blocks/footer.js';
import { esc } from '../../util.js';

const { txt, tile, stars, head, A, priceHtml, logoImg, codeChip, signBlock, bestOn, valuesRow } = _x;
const ok6 = (c) => /^#[0-9a-f]{6}$/i.test(String(c || ''));
const rad = (k, big) => (k.radius >= 999 ? big : Math.min(big, Math.max(0, (k.radius || 0) * 2)));
const spacer = (h) => `<div style="height:${h}px;line-height:${h}px;font-size:0;">&nbsp;</div>`;
const strip = (h) => String(h || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
const sentences = (s) => String(s || '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+(?=[A-Z0-9“"])/).filter(Boolean);
const headline = (s) => s.headline_html || txt(s.headline || s.heading || '');
// a palette colour different enough from the ground to read as its own band
const bandOn = (k, ground, min = 1.25) => [k.dominant, k.sand, k.tint, k.deep, k.ink].filter(ok6).find((c) => cratio(c, ground) >= min) || k.ink;
const textOn = (k, bg) => bestOn(bg, [k.ink, k.paper, '#111111', '#FFFFFF']);
const photo = (ctx, url, w, h, { focus = 'center', r = 0, extra = '' } = {}) => `<img class="fluid y-photo" src="${A(ctx, url)}" width="${w}" alt="" style="display:block;width:${w}px;height:${h}px;object-fit:cover;object-position:${focus};border-radius:${r}px;${extra}">`;
// a hero / grid picture: lifestyle photos fill their box (cover); packshots sit whole on the brand's tile tint (contain), so a
// product on white never gets cropped or blown up edge to edge (YMT pouches)
// t402u (the owner): a packshot is zoomed to fill its box with its own studio ground (one colour, never a darker square inside a lighter
// one) and gets a thin ink stroke so it reads as a framed photo, not a stray block
const pic = (ctx, url, w, h, { kind = 'lifestyle', focus = 'center', r = 0, extra = '' } = {}) => kind === 'packshot'
  ? photo(ctx, url, w, h, { focus: 'center', r, extra })
  : photo(ctx, url, w, h, { focus, r, extra });
// Logos only ever sit on a light ground in these layouts: the in-page logo fitter keeps "complex" logos as stored and never
// recolours them, so a dark logo on a dark band vanished (Ridge on the ink split band). On a dark band the logo gets its own
// paper strip above; footers on a dark colour set the brand name in the display face instead.
const isDark = (c) => ok6(c) && cratio('#FFFFFF', c) >= 4.5;
const logoStrip = (ctx, bg, { h = 38, top = 26, bottom = 22 } = {}) => {
  const k = ctx.k;
  const g = bg; // t414u: no white strip across a dark hero; the in-page logo fitter keeps the logo readable on the band
  return `<tr><td align="center" data-sec="hero" data-hero-logo="1" style="background:${g};padding:${top}px 0 ${bottom}px;">${logoImg(ctx, { h, mb: 0, bg: g })}</td></tr>`;
};
// a short handwritten caption: whole words only, never cut mid-word ("Organic Darjeeling Autum")
const shortName = (n, max) => { const w = String(n || '').replace(/^\s*\([^)]*\)\s*/, '').split(/\s+/); let out = ''; for (const x of w) { if ((out + ' ' + x).trim().length > max) break; out = (out + ' ' + x).trim(); } return out || w[0] || ''; };
const accentOf = (k, bg) => [k.displayAccent, k.pop, k.dominant].filter(ok6).find((c) => cratio(c, bg) >= 3) || null;

export const Y_CSS = `
.y-tilt-l{transform:rotate(-2.5deg)}.y-tilt-r{transform:rotate(2deg)}
@media only screen and (max-width:599px){
  td.y-col{display:block !important;width:100% !important;box-sizing:border-box !important}
  td.y-col-pad{padding:28px 22px 30px !important}
  .y-photo{width:100% !important;height:auto !important;max-height:420px}
  .y-split .y-photo{height:340px !important;max-height:none}
  .y-over{height:auto !important}
  .y-over-gap{height:200px !important}
  .y-strip td{padding-left:3px !important;padding-right:3px !important}
  .y-strip .y-photo{height:200px !important;width:100% !important}
  .y-strip td{width:31% !important}.y-strip td.y-mid{width:38% !important}
  .y-strip .y-raise{padding-top:24px !important}
  .y-mosaic .y-photo{height:150px !important}
  .y-arch .y-photo{width:84% !important;height:380px !important;margin:0 auto}
  table.y-card,table.y-panel,table.y-ticket,table.y-box{width:100% !important}
  .y-card-wrap{top:-70px !important;margin-bottom:-70px !important}
  .y-pola{width:86% !important}
  .y-pola .y-photo{height:300px !important}
  .y-word{font-size:64px !important}
  .y-rank td.y-col{text-align:center !important}
  .y-rank .y-rank-img{width:70% !important;margin:0 auto !important;position:static !important}
  .y-circles td.y-c2{display:block !important;width:100% !important;padding-bottom:26px !important}
  .y-polas td.y-col{padding:0 0 18px !important}
  .y-checker td.y-col{display:block !important;width:100% !important}
  .y-checker .y-photo{height:300px !important}
  .y-tabs td.y-col{text-align:center !important}
  .y-tabs .y-tab{display:block !important;margin:0 auto 14px !important}
  .y-qrow .y-photo{height:300px !important}
  .y-qrow .y-qcard{margin:-40px 16px 0 !important;position:relative}
  .y-stars td.y-col{text-align:center !important}
  .y-vs .vs-cell{font-size:13px !important}
  .y-panels td.y-col{display:block !important;width:100% !important}
  table.y-foot-grid{width:100% !important}
  .y-foot-grid td{display:block !important;width:100% !important;padding:0 0 10px !important}
  table.y-strip,table.y-mosaic,table.y-split,table.y-checker,table.y-qrow,table.y-panels,table.y-vs,table.y-fn-pola,table.y-tabs{width:100% !important}
  .y-mosaic td{padding:3px !important}
  .y-mosaic .y-photo{width:100% !important}
  .y-fn-pola td.y-col{display:block !important;width:100% !important;text-align:center !important}
  .y-fn-pola .y-pola-frame{margin:0 auto 22px !important}
  .y-quote{font-size:28px !important}
  table.y-pills{width:100% !important}
  .y-pills td.y-col{display:block !important;width:100% !important;text-align:center !important;padding-bottom:10px !important}
  .y-pills .y-pill{margin:0 4px 10px !important}
  .y-bigword{font-size:56px !important}
}`;

// ===================================================================================================================
// HEROES. Each returns rows with data-sec="hero" and data-hero="<layout>". s = the plan's hero section; s.images = the extra
// photo pool the variety pass attached (lifestyle, review and product photos, never the hero's own photo twice).
// ===================================================================================================================
const heroCopy = (ctx, s, { fg, align = 'center', size = null, code = false, onBand = null }) => { // t61: no code chip in heroes (bar carries it)
  const k = ctx.k;
  return `${s.kicker ? `<div class="caps kicker" style="opacity:.85;margin-bottom:12px;color:${fg};">${txt(s.kicker)}</div>` : ''}
    <h1 class="h1" data-fit="headline" style="color:${fg};text-align:${align};${size ? `font-size:${size}px;` : ''}">${accentLine(headline(s), s.accent && onBand && cratio(s.accent, onBand) >= 3 ? s.accent : null)}</h1>
    ${s.sub ? `<p class="body" data-fit="sub" style="max-width:440px;margin:16px ${align === 'center' ? 'auto' : '0'} 20px;color:${fg};text-align:${align};">${txt(s.sub)}</p>` : spacer(18)}
    ${code && k.ob.code ? `<div style="margin:0 0 22px;text-align:${align};color:${fg};">${codeChip(ctx, fg)}</div>` : ''}
    <div style="text-align:${align};">${button(ctx, s.cta, s.href, { align, on: onBand })}</div>`;
};

// H-OVER (Notice 253:1223, Mediclo 253:1005, Capital 253:1000): full-bleed photo, logo on top, the copy over a soft dark fade.
export function heroOverlay(ctx, s) {
  const k = ctx.k;
  const img = A(ctx, s.image);
  return `${logoStrip(ctx, k.paper)}<tr><td class="px y-over" data-sec="hero" data-hero="H-OVER" align="center" valign="top" style="background-color:${k.ink};background-image:linear-gradient(180deg,rgba(0,0,0,0) 0%,rgba(0,0,0,0) 40%,rgba(0,0,0,.7) 100%),url('${img}');background-size:cover;background-position:${s.focus || 'center'};padding:30px 44px 48px;color:#FFFFFF;">
    <div class="y-over-gap" style="height:${s.text_gap || 290}px;line-height:0;font-size:0;">&nbsp;</div>
    ${heroCopy(ctx, s, { fg: '#FFFFFF', onBand: '#1A1A1A' })}
  </td></tr>`;
}

// H-SPLIT (Conscious 253:1217, Fenty 33:16639): copy on a brand band beside the photo. t62: the copy column comes first in
// the source so phones stack logo -> copy -> CTA -> photo (never the CTA under the image); desktop keeps copy left, photo right.
export function heroSplit(ctx, s) {
  const k = ctx.k;
  const band = s.band && ok6(s.band) ? s.band : bandOn(k, k.paper, 1.15);
  const fg = textOn(k, band);
  const pic = s.img_kind === 'packshot'
    ? `<div style="background-color:${k.tileBg || k.paper};background-image:url('${A(ctx, s.image)}');background-size:86%;background-position:center;background-repeat:no-repeat;background-blend-mode:multiply;width:290px;height:470px;" class="y-photo" data-tile="${A(ctx, s.image)}"></div>`
    : photo(ctx, s.image, 290, 470, { focus: s.focus || 'center' });
  return `${logoStrip(ctx, band)}<tr><td data-sec="hero" data-hero="H-SPLIT" style="background:${band};padding:0;">
    <table role="presentation" class="y-split" width="600"><tr>
      <td class="y-col y-col-pad" width="310" valign="middle" align="left" style="padding:30px 26px 34px 36px;color:${fg};">${heroCopy(ctx, s, { fg, align: 'left', size: 40, onBand: band })}</td>
      <td class="y-col" width="290" valign="top" style="line-height:0;font-size:0;">${pic}</td>
    </tr></table></td></tr>`;
}

// H-EDIT (Made In 33:9320, Mediclo 253:1222, Boll & Branch 33:6817): editorial left-aligned headline on paper, small rule, then a
// photo set in from the left edge.
export function heroEditorial(ctx, s) {
  const k = ctx.k;
  const fg = k.ink;
  return `<tr><td class="px" data-sec="hero" data-hero="H-EDIT" align="left" style="background:${k.paper};color:${fg};padding:30px 48px 30px;">
    <div style="text-align:left;margin-bottom:34px;">${logoImg(ctx, { h: 34, mb: 0, bg: k.paper }).replace('margin:0 auto', 'margin:0')}</div>
    <div style="width:56px;height:3px;background:${k.ink};margin:0 0 18px;font-size:0;line-height:0;">&nbsp;</div>
    ${heroCopy(ctx, s, { fg, align: 'left', size: 60, onBand: k.paper })}
  </td></tr>
  <tr><td style="background:${k.paper};padding:8px 0 0;line-height:0;font-size:0;">${photo(ctx, s.image, 600, 440, { focus: s.focus || 'center' })}</td></tr>`;
}

// H-STRIP (HWLF 253:1208, Capital 253:1205): copy first, then a strip of three photos with the middle one raised.
// t64: the same photo under different sizes / query strings counts once
export const photoStem = (u) => String(u || '').split(/[?#]/)[0].replace(/^https?:\/\/[^/]+/, '').replace(/(_\d+x\d*|_\d*x\d+|-\d+x\d+|@\dx)(?=\.[a-z]+$)/i, '').toLowerCase();
export function distinctPhotos(list) { const seen = new Set(); return (list || []).filter((u) => { if (!u || /\/design\/library\/aihero\//.test(String(u))) return false; // generated scenes are full-canvas heroes, never a strip tile
 const k = photoStem(u); if (seen.has(k)) return false; seen.add(k); return true; }); }
export function heroStrip(ctx, s) {
  const k = ctx.k;
  const ims = distinctPhotos([s.images && s.images[0], s.image, s.images && s.images[1], ...((s.images || []).slice(2))]).slice(0, 3);
  if (ims.length < 3) return ''; // t64 (t425u): three DISTINCT photos or the stacked hero (never one photo three times) // t62: the stacked H-A hero takes over (never the left-aligned editorial hero)
  const kinds = (s.image_kinds || []).slice(0, 2);
  const g = k.sand && cratio(k.sand, k.paper) >= 1.04 ? k.sand : k.paper;
  const r = rad(k, 16);
  return `<tr><td class="px" data-sec="hero" data-hero="H-STRIP" align="center" style="background:${g};color:${textOn(k, g)};padding:30px 44px 34px;">
    ${logoImg(ctx, { h: 40, mb: 24, bg: g })}
    ${heroCopy(ctx, s, { fg: textOn(k, g), onBand: g })}
  </td></tr>
  <tr><td data-hero-part="visual" style="background:${g};padding:0 0 40px;"><table role="presentation" class="y-strip" width="600"><tr>
    <td width="185" valign="top" class="y-raise" style="padding:46px 6px 0 0;">${photo(ctx, ims[0], 179, 250, { r })}</td>
    <td width="230" valign="top" class="y-mid" style="padding:0 6px;">${photo(ctx, ims[1], 218, 320, { r, focus: s.focus || 'center', extra: 'max-height:none;background:transparent;' })}</td>
    <td width="185" valign="top" class="y-raise" style="padding:46px 0 0 6px;">${photo(ctx, ims[2], 179, 250, { r })}</td>
  </tr></table></td></tr>`;
}

// H-MOSAIC (Notice 253:1197, J.Crew 33:12013): a short headline over a 3 x 2 photo mosaic, line and button under it.
export function heroMosaic(ctx, s) {
  const k = ctx.k;
  // customer photos only (the variety pass passes review / UGC photos); 6 -> 3 x 2, 5 -> 3 on top and 2 centred under them
  const ims = (s.images || []).filter(Boolean).slice(0, 6);
  if (ims.length < 5) return heroEditorial(ctx, s);
  const w = 166, h = 196, r = rad(k, 10);
  const cell = (u) => `<td align="center" style="padding:5px;">${photo(ctx, u, w, h, { r })}</td>`;
  const row1 = `<table role="presentation" class="y-mosaic" width="${3 * (w + 10)}" style="margin:0 auto;"><tr>${ims.slice(0, 3).map(cell).join('')}</tr></table>`;
  const rest = ims.slice(3);
  const row2 = `<table role="presentation" class="y-mosaic" width="${rest.length * (w + 10)}" style="margin:0 auto;"><tr>${rest.map(cell).join('')}</tr></table>`;
  return `<tr><td class="px" data-sec="hero" data-hero="H-MOSAIC" align="center" style="background:${k.paper};color:${k.ink};padding:30px 34px 40px;">
    ${logoImg(ctx, { h: 38, mb: 26, bg: k.paper })}
    ${s.kicker ? `<div class="caps kicker" style="margin-bottom:12px;">${txt(s.kicker)}</div>` : ''}
    <h1 class="h1" data-fit="headline" style="font-size:44px;">${headline(s)}</h1>
    <div style="width:64px;height:3px;background:${k.ink};margin:18px auto 22px;font-size:0;line-height:0;">&nbsp;</div>
    ${row1}${row2}
    ${s.sub ? `<p class="body" data-fit="sub" style="max-width:440px;margin:22px auto 20px;">${txt(s.sub)}</p>` : spacer(22)}
    ${k.ob.code ? `<div style="margin:0 0 22px;">${codeChip(ctx, k.ink)}</div>` : ''}
    ${button(ctx, s.cta, s.href)}
  </td></tr>`;
}

// H-ARCH (Shelter 253:1020, Royal Codes 253:1039): the photo inside a tall arch on a soft band, copy under it.
export function heroArch(ctx, s) {
  const k = ctx.k;
  const g = [k.sand, k.tint, k.dominant].filter(ok6).find((c) => cratio(c, k.paper) >= 1.04 && cratio(k.ink, c) >= 4.5) || k.paper;
  return `<tr><td class="px y-arch" data-sec="hero" data-hero="H-ARCH" align="center" style="background:${g};color:${k.ink};padding:30px 44px 46px;">
    ${logoImg(ctx, { h: 38, mb: 26, bg: g })}
    ${heroCopy(ctx, s, { fg: k.ink, onBand: g })}
    ${spacer(30)}
    ${photo(ctx, s.image, 400, 460, { focus: s.focus || 'center', extra: 'border-radius:200px 200px 0 0;margin:0 auto;' })}
  </td></tr>`;
}

// H-PANEL (Forest Ink 253:1006, Routine 253:1007): a rounded ink panel carrying the headline, set into the paper, photo below.
export function heroPanel(ctx, s) {
  const k = ctx.k;
  const panel = cratio(k.ink, k.paper) >= 4 ? k.ink : bandOn(k, k.paper, 2);
  const fg = textOn(k, panel);
  const acc = accentOf(k, panel);
  const html = acc ? accentLine(headline(s), acc) : headline(s);
  return `<tr><td class="px" data-sec="hero" data-hero="H-PANEL" align="center" style="background:${k.paper};color:${k.ink};padding:28px 36px 0;">
    ${logoImg(ctx, { h: 38, mb: 24, bg: k.paper })}
    <table role="presentation" class="y-panel" width="528" style="background:${panel};border-radius:${rad(k, 22)}px;"><tr><td align="center" style="padding:34px 30px 36px;color:${fg};">
      ${s.kicker ? `<div class="caps kicker" style="opacity:.8;margin-bottom:12px;color:${fg};">${txt(s.kicker)}</div>` : ''}
      <h1 class="h1" data-fit="headline" style="font-size:54px;color:${fg};">${html}</h1>
    </td></tr></table>
    ${s.sub ? `<p class="body" data-fit="sub" style="max-width:440px;margin:22px auto 18px;">${txt(s.sub)}</p>` : spacer(22)}
    ${k.ob.code ? `<div style="margin:0 0 22px;">${codeChip(ctx, k.ink)}</div>` : ''}
    ${button(ctx, s.cta, s.href)}${spacer(30)}
  </td></tr>
  <tr><td style="background:${k.paper};line-height:0;font-size:0;">${pic(ctx, s.image, 600, 420, { kind: s.img_kind, focus: s.focus || 'center', size: 46 })}</td></tr>`;
}

// H-CARD (HealFast 253:1022, Instead of Flowers 253:1040): full-width photo with a paper card lifting over its lower edge.
export function heroCard(ctx, s) {
  const k = ctx.k;
  const card = k.paper;
  const ground = [k.sand, k.tint].filter(ok6).find((c) => cratio(c, card) >= 1.04) || k.paper;
  return `<tr><td align="center" data-sec="hero" data-hero="H-CARD" style="background:${ground};padding:28px 0 24px;">${logoImg(ctx, { h: 40, mb: 0, bg: ground })}</td></tr>
  <tr><td style="background:${ground};padding:0;line-height:0;font-size:0;">${photo(ctx, s.image, 600, 470, { focus: s.focus || 'center' })}</td></tr>
  <tr><td class="px" style="background:${ground};padding:0 40px 44px;"><div class="y-card-wrap" style="position:relative;top:-96px;margin-bottom:-96px;">
    <table role="presentation" class="y-card" width="520" style="background:${card};border-radius:${rad(k, 20)}px;margin:0 auto;"><tr><td align="center" style="padding:36px 34px 38px;color:${k.ink};">
      ${heroCopy(ctx, s, { fg: k.ink, size: 48, onBand: card })}
    </td></tr></table></div></td></tr>`;
}

// H-POLA (Bronze Snake 253:1204): headline over a taped polaroid of the photo on a warm ground, handwritten caption.
export function heroPolaroid(ctx, s) {
  const k = ctx.k;
  const g = [k.sand, k.tint].filter(ok6).find((c) => cratio(c, k.paper) >= 1.04 && cratio(k.ink, c) >= 4.5) || k.paper;
  const caption = strip(s.caption || s.alt || '');
  // t62 (the owner): Ridge W1 order: logo -> eyebrow -> headline -> sub -> Shop Now -> the taped polaroid below (never the CTA under it)
  return `<tr><td class="px" data-sec="hero" data-hero="H-POLA" align="center" style="background:${g};color:${k.ink};padding:30px 44px 52px;">
    ${logoImg(ctx, { h: 38, mb: 26, bg: g })}
    ${s.kicker ? `<div class="caps kicker" style="margin-bottom:12px;">${txt(s.kicker)}</div>` : ''}
    <h1 class="h1" data-fit="headline" style="font-size:54px;">${headline(s)}</h1>
    ${s.sub ? `<p class="body" data-fit="sub" style="max-width:440px;margin:18px auto 22px;">${txt(s.sub)}</p>` : spacer(22)}
    ${button(ctx, s.cta, s.href)}
    ${spacer(38)}
    <div class="y-pola y-tilt-l" style="width:400px;margin:0 auto;position:relative;">
      <div style="position:absolute;left:50%;top:-14px;margin-left:-58px;width:116px;height:30px;background:${k.paper};opacity:.78;transform:rotate(3deg);z-index:2;">&nbsp;</div>
      <div style="background:#FFFFFF;padding:14px 14px ${caption ? 12 : 40}px;">${pic(ctx, s.image, 372, 380, { kind: s.img_kind, focus: s.focus || 'center' })}
        ${caption ? `<div style="font-family:${SCRIPT_STACK};font-size:22px;line-height:1.6;padding-top:8px;color:${k.ink};text-align:center;">${txt(shortName(caption, 30))}</div>` : ''}</div>
    </div>
  </td></tr>`;
}

// H-WORD (Bronze Snake 253:1224, Reverb 33:9318): one giant word (the headline's key word) over the photo, then the full line.
export function heroBigWord(ctx, s) {
  const k = ctx.k;
  const words = strip(headline(s)).replace(/[^A-Za-z0-9À-ÿ' -]+/g, ' ').split(/\s+/).filter((w) => w.length >= 3 && w.length <= 9 && !/^(the|and|your|with|for|you|our|more|less|that|this|from)$/i.test(w));
  const word = String(s.big_word || words.sort((a, b) => b.length - a.length)[0] || '').replace(/[^A-Za-z0-9À-ÿ'-]/g, '').toUpperCase().slice(0, 9);
  const g = bandOn(k, k.paper, 1.2);
  const fg = textOn(k, g);
  const wc = accentOf(k, g) || fg;
  return `${isDark(g) ? logoStrip(ctx, g) : ''}<tr><td class="px" data-sec="hero" data-hero="H-WORD" align="center" style="background:${g};color:${fg};padding:${isDark(g) ? 30 : 28}px 30px 0;">
    ${isDark(g) ? '' : logoImg(ctx, { h: 38, mb: 18, bg: g })}
    <div class="disp y-word y-bigword" style="font-size:${word.length > 7 ? 84 : 110}px;line-height:.9;letter-spacing:-.01em;color:${wc};text-transform:uppercase;">${txt(word)}</div>
    ${spacer(18)}
  </td></tr>
  <tr><td style="background:${g};line-height:0;font-size:0;">${pic(ctx, s.image, 600, 380, { kind: s.img_kind, focus: s.focus || 'center', size: 44 })}</td></tr>
  <tr><td class="px" align="center" style="background:${k.paper};color:${k.ink};padding:34px 44px 40px;">${heroCopy(ctx, { ...s, kicker: s.kicker }, { fg: k.ink, size: 40, onBand: k.paper })}</td></tr>`;
}

export const HERO_LAYOUTS = {
  'H-OVER': heroOverlay, 'H-SPLIT': heroSplit, 'H-EDIT': heroEditorial, 'H-STRIP': heroStrip, 'H-MOSAIC': heroMosaic,
  'H-ARCH': heroArch, 'H-PANEL': heroPanel, 'H-CARD': heroCard, 'H-POLA': heroPolaroid, 'H-WORD': heroBigWord,
};

// ===================================================================================================================
// FOUNDER NOTES (W2 welcome from the founder, W8 last note, founder campaigns). Same data as the existing founder-note:
// photo, kicker, heading, greeting, paragraphs, values, mission, sign_name, sign_role, cta.
// ===================================================================================================================
const fnParas = (s) => (s.paragraphs || []).filter(Boolean);
const emBrand = (k, p) => {
  // bold the founder / brand names the first time (Thrivin "Renee and Ruud, co-founders of Thrivin")
  let t = txt(p);
  for (const n of [k.brand].filter(Boolean)) t = t.replace(new RegExp(`\\b(${esc(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})\\b`), '<b>$1</b>');
  return t;
};

// FN-STORY (Thrivin 253:1031 "How it all began…"): text-first story, founder circle, last line bold.
export function founderStory(ctx, s) {
  const k = ctx.k;
  const paras = fnParas(s);
  const g = [k.sand, k.tint].filter(ok6).find((c) => cratio(c, k.paper) >= 1.04 && cratio(k.ink, c) >= 4.5) || k.paper;
  const last = paras.length > 1 ? paras[paras.length - 1] : '';
  const body = last ? paras.slice(0, -1) : paras;
  return `<tr><td class="px" align="center" data-sec="founder-note" data-layout="FN-STORY" style="background:${g};color:${k.ink};padding:30px 50px 48px;">
    ${logoImg(ctx, { h: 38, mb: 26, bg: g })}
    ${founderCircle(ctx, s, { size: 112, ring: k.paper })}${spacer(22)}
    ${s.kicker ? `<div class="caps kicker" style="margin-bottom:12px;">${txt(s.kicker)}</div>` : ''}
    <h2 class="h2 fhead" data-fit="heading" style="font-size:42px;">${s.heading_html || txt(s.heading)}</h2>
    ${s.greeting ? `<p class="letter" style="line-height:1.7;margin:20px 0 0;">${txt(s.greeting)}</p>` : ''}
    ${body.map((p) => `<p class="letter" data-fit="body" style="line-height:1.7;margin:16px auto 0;max-width:470px;">${emBrand(k, p)}</p>`).join('')}
    ${last ? `<p class="letter" data-fit="body" style="line-height:1.6;margin:18px auto 0;max-width:470px;">${txt(last)}</p>` : ''}
    ${signBlock(s, k, { size: 28, align: 'center' })}
    <div style="margin-top:26px;">${button(ctx, s.cta, s.href)}</div>
  </td></tr>`;
}

// FN-POLA (Bronze Snake polaroid): the founder photo as a taped polaroid beside the handwritten-signed note.
export function founderPolaroid(ctx, s) {
  const k = ctx.k;
  if (!s.photo) return founderStory(ctx, s);
  const paras = fnParas(s);
  const g = [k.sand, k.tint].filter(ok6).find((c) => cratio(c, k.paper) >= 1.04 && cratio(k.ink, c) >= 4.5) || k.paper;
  const pola = `<div class="y-pola-frame y-tilt-l" style="width:214px;position:relative;margin:0 auto;">
      <div style="position:absolute;left:50%;top:-12px;margin-left:-44px;width:88px;height:24px;background:${k.paper};opacity:.8;transform:rotate(-4deg);z-index:2;">&nbsp;</div>
      <div style="background:#FFFFFF;padding:10px 10px 8px;">${photo(ctx, s.photo, 194, 230, { focus: 'center 25%' })}
      <div style="font-family:${SCRIPT_STACK};font-size:17px;line-height:1.6;padding-top:6px;text-align:center;color:${k.ink};">${txt(s.sign_name || '')}</div></div></div>`;
  return `<tr><td class="px" align="center" data-sec="founder-note" data-layout="FN-POLA" style="background:${g};color:${k.ink};padding:30px 40px 46px;">
    ${logoImg(ctx, { h: 38, mb: 30, bg: g })}
    ${s.kicker ? `<div class="caps kicker" style="margin-bottom:12px;">${txt(s.kicker)}</div>` : ''}
    <h2 class="h2 fhead" data-fit="heading" style="font-size:40px;margin-bottom:30px;">${s.heading_html || txt(s.heading)}</h2>
    <table role="presentation" class="y-fn-pola" width="520"><tr>
      <td class="y-col" width="230" valign="top" style="padding:8px 20px 0 0;">${pola}</td>
      <td class="y-col" valign="top" align="left" style="text-align:left;">
        ${s.greeting ? `<p class="letter" style="line-height:1.7;margin:0 0 12px;">${txt(s.greeting)}</p>` : ''}
        ${paras.map((p) => `<p class="letter" data-fit="body" style="line-height:1.7;margin:0 0 12px;">${txt(p)}</p>`).join('')}
        ${signBlock(s, k, { size: 26, align: 'left' })}
      </td></tr></table>
    <div style="margin-top:28px;">${button(ctx, s.cta, s.href)}</div>
  </td></tr>`;
}

// FN-QUOTE (Rare Beauty / Blundstone editorial): a big pull quote from the letter in display type, founder circle and name, the
// rest of the letter in two short paragraphs under a rule.
export function founderQuote(ctx, s) {
  const k = ctx.k;
  const paras = fnParas(s);
  const all = sentences(paras.join(' '));
  const quote = all.find((x) => x.length >= 40 && x.length <= 150) || all[0] || '';
  const rest = paras.map((p) => p.replace(quote, '').trim()).filter((p) => p.length > 20).slice(0, 2);
  const qc = accentOf(k, k.paper) || k.ink;
  return `<tr><td class="px" align="center" data-sec="founder-note" data-layout="FN-QUOTE" style="background:${k.paper};color:${k.ink};padding:30px 54px 46px;">
    ${logoImg(ctx, { h: 36, mb: 30, bg: k.paper })}
    ${s.kicker ? `<div class="caps kicker" style="margin-bottom:16px;">${txt(s.kicker)}</div>` : ''}
    <div class="disp" style="font-size:90px;line-height:.6;color:${qc};height:44px;">&ldquo;</div>
    <div class="disp y-quote" data-fit="heading" style="font-size:34px;line-height:1.15;${k.dispCat === 'serif' ? 'font-style:italic;' : ''}max-width:470px;margin:0 auto;">${txt(quote)}</div>
    ${spacer(26)}
    <table role="presentation" style="margin:0 auto;"><tr><td valign="middle" style="padding-right:14px;">${founderCircle(ctx, s, { size: 64 })}</td>
      <td valign="middle" align="left" style="text-align:left;"><div class="caps" style="font-size:12px;">${txt(s.sign_name || '')}</div><div class="small" style="opacity:.75;">${txt(s.sign_role || '')}</div></td></tr></table>
    <div style="height:1px;background:${k.ink};opacity:.2;margin:30px auto 24px;max-width:470px;font-size:0;line-height:0;">&nbsp;</div>
    ${s.heading_html || s.heading ? `<h2 class="h2" data-fit="heading" style="font-size:30px;margin-bottom:6px;">${s.heading_html || txt(s.heading)}</h2>` : ''}
    ${rest.map((p) => `<p class="letter" data-fit="body" style="line-height:1.7;margin:14px auto 0;max-width:470px;">${txt(p)}</p>`).join('')}
    <div style="margin-top:26px;">${button(ctx, s.cta, s.href)}</div>
  </td></tr>`;
}

// FN-ARCH (Shelter arch frame): the founder photo in an arch, letter under it, values row, signature.
export function founderArch(ctx, s) {
  const k = ctx.k;
  if (!s.photo) return founderQuote(ctx, s);
  const paras = fnParas(s);
  const g = [k.sand, k.tint, k.dominant].filter(ok6).find((c) => cratio(c, k.paper) >= 1.04 && cratio(k.ink, c) >= 4.5) || k.paper;
  return `<tr><td class="px y-arch" align="center" data-sec="founder-note" data-layout="FN-ARCH" style="background:${g};color:${k.ink};padding:30px 50px 46px;">
    ${logoImg(ctx, { h: 38, mb: 26, bg: g })}
    ${photo(ctx, s.photo, 300, 350, { focus: 'center 25%', extra: 'border-radius:150px 150px 0 0;margin:0 auto;' })}${spacer(28)}
    ${s.kicker ? `<div class="caps kicker" style="margin-bottom:12px;">${txt(s.kicker)}</div>` : ''}
    <h2 class="h2 fhead" data-fit="heading" style="font-size:40px;">${s.heading_html || txt(s.heading)}</h2>
    ${s.greeting ? `<p class="letter" style="line-height:1.7;margin:20px 0 0;">${txt(s.greeting)}</p>` : ''}
    ${paras.map((p) => `<p class="letter" data-fit="body" style="line-height:1.7;margin:14px auto 0;max-width:470px;">${txt(p)}</p>`).join('')}
    ${valuesRow(ctx, s.values, { fg: k.ink, circleBg: k.paper })}
    ${signBlock(s, k, { size: 28, align: 'center' })}
    <div style="margin-top:26px;">${button(ctx, s.cta, s.href)}</div>
  </td></tr>`;
}

// FN-MAIL (Dr Brighten 253:1203): the founder's note as an email card (To / From / Subject) with the founder photo in its header.
export function founderMail(ctx, s) {
  const k = ctx.k;
  const paras = fnParas(s);
  const g = [k.sand, k.tint].filter(ok6).find((c) => cratio(c, k.paper) >= 1.04) || k.paper;
  const card = cratio(k.paper, g) >= 1.04 ? k.paper : '#FFFFFF';
  const subject = strip(s.heading_html || s.heading) || 'A note from me';
  const line = `<div style="height:1px;background:${k.ink};opacity:.16;font-size:0;line-height:0;">&nbsp;</div>`;
  return `<tr><td class="px" align="center" data-sec="founder-note" data-layout="FN-MAIL" style="background:${g};color:${k.ink};padding:30px 34px 46px;">
    ${logoImg(ctx, { h: 36, mb: 26, bg: g })}
    ${s.kicker ? `<div class="caps kicker" style="margin-bottom:16px;">${txt(s.kicker)}</div>` : ''}
    <table role="presentation" class="y-box" width="532" style="background:${card};border-radius:${rad(k, 14)}px;"><tr><td align="left" style="padding:24px 28px 30px;text-align:left;">
      <table role="presentation" width="100%"><tr><td width="64" valign="middle">${founderCircle(ctx, s, { size: 52 })}</td>
        <td valign="middle" style="padding-left:12px;"><div class="sans" style="font-size:14px;"><b>${txt(s.sign_name || k.brand)}</b>${s.sign_role ? ` <span style="opacity:.6;">&middot; ${txt(s.sign_role)}</span>` : ''}</div>
        <div class="sans" style="font-size:13px;opacity:.6;">to: you</div></td></tr></table>
      <div style="height:14px;font-size:0;">&nbsp;</div>${line}
      <div class="sans" style="font-size:15px;padding:12px 0;"><span style="opacity:.6;">Subject:</span> <b>${txt(subject)}</b></div>${line}
      <div style="padding-top:18px;">
      ${s.greeting ? `<p class="letter" style="line-height:1.65;margin:0 0 12px;">${txt(s.greeting)}</p>` : ''}
      ${paras.map((p) => `<p class="letter" data-fit="body" style="line-height:1.65;margin:0 0 12px;">${txt(p)}</p>`).join('')}
      ${signBlock(s, k, { size: 26, align: 'left' })}</div>
    </td></tr></table>
    <div style="margin-top:28px;">${button(ctx, s.cta, s.href)}</div>
  </td></tr>`;
}

export const FOUNDER_LAYOUTS = { 'FN-STORY': founderStory, 'FN-POLA': founderPolaroid, 'FN-QUOTE': founderQuote, 'FN-ARCH': founderArch, 'FN-MAIL': founderMail };

// ===================================================================================================================
// CLOSING BLOCKS (the block before the footer). s = plan.reminder (heading_html / heading, body, cta, href) + extras the variety
// pass adds (image, items, sign_name). Welcome emails keep the code chip; campaigns never show a code (assembler blanks ob).
// ===================================================================================================================
// C-STATEMENT (Boll & Branch 33:6817, Blundstone 33:11898): a big statement between rules, a paragraph, the button.
export function closingStatement(ctx, s) {
  const k = ctx.k;
  const rule = `<div style="height:1px;background:${k.ink};opacity:.25;font-size:0;line-height:0;">&nbsp;</div>`;
  return `<tr><td class="px" align="center" data-sec="reminder" data-closing="C-STATEMENT" style="background:${k.paper};color:${k.ink};padding:46px 56px 52px;">
    ${rule}${spacer(34)}
    <div class="disp h2 rem-h" data-fit="heading" style="font-size:46px;line-height:1.02;${k.caps ? 'text-transform:uppercase;' : ''}">${s.heading_html || txt(s.heading)}</div>
    ${s.body ? `<p class="body" data-fit="body" style="max-width:430px;margin:18px auto 22px;">${txt(s.body)}</p>` : spacer(22)}
    ${k.ob.code ? `<div style="margin:0 0 22px;">${codeChip(ctx, k.ink)}</div>` : ''}
    ${button(ctx, s.cta, s.href)}${spacer(34)}${rule}
  </td></tr>`;
}

// C-TICKET (Holy Pals 253:1017, Instead of Flowers 253:1001): a dashed coupon ticket with notches and a scissors mark.
export function closingTicket(ctx, s) {
  const k = ctx.k;
  const g = bandOn(k, k.paper, 1.1);
  const fg = textOn(k, g);
  const card = k.paper;
  const notch = (side) => `<div style="position:absolute;top:50%;${side}:-16px;margin-top:-16px;width:32px;height:32px;border-radius:50%;background:${g};">&nbsp;</div>`;
  const scissors = `<svg width="22" height="22" viewBox="0 0 24 24" style="display:block;"><circle cx="6" cy="6" r="3" fill="none" stroke="${k.ink}" stroke-width="1.8"/><circle cx="6" cy="18" r="3" fill="none" stroke="${k.ink}" stroke-width="1.8"/><path d="M8.5 7.5L20 18M8.5 16.5L20 6" stroke="${k.ink}" stroke-width="1.8" fill="none"/></svg>`;
  return `<tr><td class="px" align="center" data-sec="reminder" data-closing="C-TICKET" style="background:${g};color:${fg};padding:46px 40px 50px;">
    <div style="position:relative;max-width:500px;margin:0 auto;">${notch('left')}${notch('right')}
      <table role="presentation" class="y-ticket" width="500" style="background:${card};border:2px dashed ${k.ink};border-radius:${rad(k, 14)}px;color:${k.ink};"><tr><td align="center" style="padding:34px 40px 36px;position:relative;">
        <div style="position:absolute;left:18px;top:14px;">${scissors}</div>
        <div class="disp h2 rem-h" data-fit="heading" style="font-size:42px;line-height:1;${k.caps ? 'text-transform:uppercase;' : ''}">${s.heading_html || txt(s.heading)}</div>
        ${s.body ? `<p class="body" data-fit="body" style="margin:14px auto 20px;max-width:380px;">${txt(s.body)}</p>` : spacer(20)}
        ${k.ob.code ? `<div style="margin:0 0 20px;">${codeChip(ctx, k.ink)}</div>` : ''}
        ${button(ctx, s.cta, s.href)}
      </td></tr></table></div>
  </td></tr>`;
}

// C-BAND (Hat Pros 253:1047 "Join the greats"): a slanted brand band with a big left-aligned line and the button.
export function closingBand(ctx, s) {
  const k = ctx.k;
  const g = [k.dominant, k.ink, k.deep].filter(ok6).find((c) => cratio(c, k.paper) >= 1.6) || k.ink;
  const fg = textOn(k, g);
  const above = ok6(s.from) ? s.from : k.paper; // the ground of the section above, so no paper sliver shows before the slant
  return `<tr><td data-sec="transition" data-transition="slant" style="line-height:0;font-size:0;background:${above};"><svg class="fluid motif" width="600" height="46" viewBox="0 0 600 46" preserveAspectRatio="none" style="display:block;width:600px;height:46px;background:${above};"><path d="M0,46 L600,0 L600,46 Z" fill="${g}"/></svg></td></tr>
  <tr><td class="px" align="center" data-sec="reminder" data-closing="C-BAND" style="background:${g};color:${fg};padding:22px 52px 54px;">
    <div class="disp h2 rem-h" data-fit="heading" style="font-size:54px;line-height:.98;${k.caps ? 'text-transform:uppercase;' : ''}">${s.heading_html || txt(s.heading)}</div>
    ${s.body ? `<p class="body" data-fit="body" style="margin:16px auto 22px;max-width:420px;">${txt(s.body)}</p>` : spacer(22)}
    ${k.ob.code ? `<div style="margin:0 0 22px;color:${fg};">${codeChip(ctx, fg)}</div>` : ''}
    ${button(ctx, s.cta, s.href, { on: g })}
  </td></tr>`;
}

// C-SIGNED (Willie's 253:1209 signature footer, Fenty script): a short note signed in script by the founder or the team.
export function closingSigned(ctx, s) {
  const k = ctx.k;
  const g = [k.sand, k.tint].filter(ok6).find((c) => cratio(c, k.paper) >= 1.04 && cratio(k.ink, c) >= 4.5) || k.paper;
  const who = s.sign_name || `The ${k.brand} team`;
  return `<tr><td class="px" align="center" data-sec="reminder" data-closing="C-SIGNED" style="background:${g};color:${k.ink};padding:46px 60px 50px;">
    <div class="disp h2 rem-h" data-fit="heading" style="font-size:38px;line-height:1.05;">${s.heading_html || txt(s.heading)}</div>
    ${s.body ? `<p class="letter" data-fit="body" style="line-height:1.7;margin:16px auto 0;max-width:420px;">${txt(s.body)}</p>` : ''}
    <p class="sign-script" style="font-family:${SCRIPT_STACK};font-size:30px;line-height:1.5;margin:18px 0 0;color:${k.ink};">${txt(who)}</p>
    ${k.ob.code ? `<div style="margin:18px 0 0;">${codeChip(ctx, k.ink)}</div>` : ''}
    <div style="margin-top:24px;">${button(ctx, s.cta, s.href)}</div>
  </td></tr>`;
}

// C-BLEED (Pins & Aces 253:1206 frosted card, Capital 253:1000): a full-bleed photo with the closing set on a paper card over it,
// so the line always reads whatever the photo holds.
export function closingBleed(ctx, s) {
  const k = ctx.k;
  if (!s.image) return closingStatement(ctx, s);
  const hex = String(k.paper || '#FFFFFF').replace('#', '');
  const rgb = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) || 255).join(',');
  return `<tr><td class="px" align="center" data-sec="reminder" data-closing="C-BLEED" style="background-color:${k.ink};background-image:url('${A(ctx, s.image)}');background-size:cover;background-position:${s.focus || 'center'};padding:84px 56px;">
    <table role="presentation" class="y-box" width="440" style="margin:0 auto;background:rgba(${rgb},.94);border-radius:${rad(k, 18)}px;"><tr><td align="center" style="padding:36px 34px 38px;color:${k.ink};">
      <div class="disp h2 rem-h" data-fit="heading" style="font-size:40px;line-height:1.02;${k.caps ? 'text-transform:uppercase;' : ''}">${s.heading_html || txt(s.heading)}</div>
      ${s.body ? `<p class="body" data-fit="body" style="margin:14px auto 20px;max-width:340px;">${txt(s.body)}</p>` : spacer(20)}
      ${k.ob.code ? `<div style="margin:0 0 20px;">${codeChip(ctx, k.ink)}</div>` : ''}
      ${button(ctx, s.cta, s.href)}
    </td></tr></table>
  </td></tr>`;
}

// C-PICKS (Rare Beauty 33:16640 "P.S. You might also love"): a P.S. line and a 2 x 2 grid of products this email did not show.
export function closingPicks(ctx, s) {
  const k = ctx.k;
  const items = (s.items || []).slice(0, 4);
  if (items.length < 2) return closingStatement(ctx, s);
  const two = items.length >= 4 ? items : items.slice(0, 2);
  const cells = two.map((it) => `<td class="y-c2" width="50%" valign="top" align="center" style="padding:0 10px 26px;">
      ${tile(ctx, it, 230)}
      <div class="sans" style="font-size:15px;font-weight:700;margin:12px 0 2px;">${txt(it.name)}</div>
      ${it.sub ? `<div class="sans" style="font-size:13px;opacity:.75;margin-bottom:4px;">${txt(it.sub)}</div>` : ''}
      ${priceHtml(it)}
      <div style="height:10px;line-height:10px;font-size:0;">&nbsp;</div>${button(ctx, productButton(it), it.href || k.site || '#', { align: 'center', on: k.paper })}</td>`);
  const rows = []; for (let i = 0; i < cells.length; i += 2) rows.push(`<tr>${cells.slice(i, i + 2).join('')}</tr>`);
  return `<tr><td class="px y-circles" align="center" data-sec="reminder" data-closing="C-PICKS" style="background:${k.paper};color:${k.ink};padding:46px 40px 30px;">
    <div class="disp h2 rem-h" data-fit="heading" style="font-size:36px;line-height:1.05;margin-bottom:8px;">${txt(s.ps || 'P.S. You might also love')}</div>
    ${s.body ? `<p class="body" data-fit="body" style="max-width:420px;margin:6px auto 0;">${txt(s.body)}</p>` : ''}
    ${k.ob.code ? `<div style="margin:16px 0 0;">${codeChip(ctx, k.ink)}</div>` : ''}
    ${spacer(26)}
    <table role="presentation" width="520" style="margin:0 auto;">${rows.join('')}</table>
    ${button(ctx, s.cta, s.href)}${spacer(16)}
  </td></tr>`;
}

export const CLOSING_LAYOUTS = { 'C-STATEMENT': closingStatement, 'C-TICKET': closingTicket, 'C-BAND': closingBand, 'C-SIGNED': closingSigned, 'C-BLEED': closingBleed, 'C-PICKS': closingPicks };

// ===================================================================================================================
// FOOTERS. Same content as the classic footer (logo, nav, social icons, legal + unsubscribe); different layouts.
// ===================================================================================================================
function footerLegal(ctx, fg) {
  const k = ctx.k, t = ctx.t || {};
  const host = (() => { try { return new URL(t.url).hostname.replace(/^www\./, ''); } catch (e) { return ''; } })();
  const ob = k.ob; const year = new Date().getUTCFullYear();
  return `<div class="sans" data-fit="legal" style="font-size:12px;line-height:1.7;opacity:.82;color:${fg};">&copy; ${year} ${txt(k.brand)}. All rights reserved.<br>${host ? `Sent because you signed up at ${esc(host)}. ` : ''}${ob.amount ? `Offer: ${esc(String(ob.amount).toLowerCase())}${ob.code ? `, code ${esc(ob.code)}` : ''}.<br>` : ''}<a href="${esc(t.url || '#')}" style="text-decoration:underline;">Unsubscribe</a> &nbsp;&middot;&nbsp; <a href="${esc(t.url || '#')}" style="text-decoration:underline;">Privacy Policy</a></div>`;
}
const footerColours = (k) => { const fbg = k.footerBg || k.ink; const ffg = k.footerBg ? k.footerFg : k.paper; return { fbg, ffg }; };

// F-WORD (Notice 253:1197, nightcity 253:1043): outlined pill nav buttons in a 2-column grid, icons, the brand name set huge.
export function footerWordmark(ctx) {
  const k = ctx.k, t = ctx.t || {};
  const { fbg, ffg } = footerColours(k);
  const nav = libraryFooterNav(t, ctx.cat).slice(0, 4);
  const pill = (l) => `<a href="${esc(t.url || '#')}" class="caps" style="display:block;border:1.5px solid ${ffg};border-radius:999px;padding:12px 10px;font-size:12px;line-height:1.2;max-height:44px;color:${ffg};text-align:center;">${txt(l)}</a>`;
  const rows = []; for (let i = 0; i < nav.length; i += 2) rows.push(`<tr>${nav.slice(i, i + 2).map((l) => `<td width="50%" style="padding:0 6px 12px;">${pill(l)}</td>`).join('')}</tr>`);
  const name = String(k.brand || '').trim();
  void name;
  return `<tr><td align="center" class="px" data-sec="footer" data-footer="F-WORD" style="background:${fbg};color:${ffg};padding:40px 30px 30px;">
    ${footerLogo(ctx, fbg, { mb: 26 })}
    ${nav.length ? `<table role="presentation" class="y-foot-grid" width="460" style="margin:0 auto 18px;">${rows.join('')}</table>` : ''}
    <div class="icons" style="margin:0 auto 18px;">${socialIcons(ffg, t.socials || {}, t.url || '#')}</div>
    ${''/* t57 v260 (rule FOOTER-WORDMARK): no giant brand-name wordmark in the footer; the footer logo (or its normal-size wordmark) is the brand mark */}
    ${footerLegal(ctx, ffg)}
  </td></tr>`;
}

// F-LINED (Mediclo 253:1002, Colleen Rothschild 33:16642): light footer, logo, nav as a ruled list, icons, legal.
export function footerLined(ctx) {
  const k = ctx.k, t = ctx.t || {};
  const g = k.footerForce ? k.footerBg : ([k.sand, k.tint].filter(ok6).find((c) => cratio(c, k.paper) >= 1.04 && cratio(k.ink, c) >= 4.5) || k.paper);
  const fg = k.footerForce ? k.footerFg : k.ink; // t64r3: footerForce = the closing -> footer contrast rule chose this surface
  const nav = libraryFooterNav(t, ctx.cat);
  const rule = `<div style="height:1px;background:${fg};opacity:.22;font-size:0;line-height:0;">&nbsp;</div>`;
  return `<tr><td align="center" class="px" data-sec="footer" data-footer="F-LINED" style="background:${g};color:${fg};padding:40px 60px 34px;">
    ${footerLogo(ctx, g)}
    ${nav.length ? `<div style="max-width:420px;margin:0 auto 22px;">${rule}${nav.map((l) => `<a href="${esc(t.url || '#')}" class="caps" style="display:block;font-size:12px;padding:13px 0;color:${fg};">${txt(l)}</a>${rule}`).join('')}</div>` : ''}
    <div class="icons" style="margin:0 auto 18px;">${socialIcons(fg, t.socials || {}, t.url || '#')}</div>
    ${t.tagline ? `<div class="sans" data-role="tagline" style="font-size:12px;letter-spacing:.09em;text-transform:uppercase;opacity:.8;margin:0 auto 16px;">${txt(t.tagline)}</div>` : ''}
    ${footerLegal(ctx, fg)}
  </td></tr>`;
}

// F-BOXES (Capital 253:1205, Bronze Snake 253:1204): logo then the nav as boxed buttons in a 2 x 2 grid on the footer colour.
export function footerBoxes(ctx) {
  const k = ctx.k, t = ctx.t || {};
  const { fbg, ffg } = footerColours(k);
  const nav = libraryFooterNav(t, ctx.cat).slice(0, 4);
  const box = (l) => `<a href="${esc(t.url || '#')}" class="caps" style="display:block;background:${ffg};color:${fbg};border-radius:${rad(k, 6)}px;padding:13px 8px;font-size:12px;line-height:1.2;text-align:center;font-weight:700;">${txt(l)}</a>`;
  const rows = []; for (let i = 0; i < nav.length; i += 2) rows.push(`<tr>${nav.slice(i, i + 2).map((l) => `<td width="50%" style="padding:0 6px 12px;">${box(l)}</td>`).join('')}</tr>`);
  return `<tr><td align="center" class="px" data-sec="footer" data-footer="F-BOXES" style="background:${fbg};color:${ffg};padding:40px 34px 34px;">
    ${footerLogo(ctx, fbg)}
    ${nav.length ? `<table role="presentation" class="y-foot-grid" width="440" style="margin:0 auto 16px;">${rows.join('')}</table>` : ''}
    <div class="icons" style="margin:0 auto 18px;">${socialIcons(ffg, t.socials || {}, t.url || '#')}</div>
    ${footerLegal(ctx, ffg)}
  </td></tr>`;
}

export const FOOTER_LAYOUTS = { 'F-WORD': footerWordmark, 'F-LINED': footerLined, 'F-BOXES': footerBoxes };

// ===================================================================================================================
// BODY SECTIONS
// ===================================================================================================================
const sectionHead = (s) => (s.heading_html || s.heading ? `<div style="text-align:center;margin-bottom:28px;">${head(s)}</div>` : '');

// P-RANK (Hat Pros 253:1047): ranked dark cards with a round medal badge, the product photo breaking out of the card edge.
export function productsRanked(ctx, s) {
  const k = ctx.k;
  const items = (s.items || []).slice(0, 3);
  if (items.length < 2) return '';
  const card = cratio(k.ink, k.paper) >= 4 ? k.ink : bandOn(k, k.paper, 2);
  const fg = textOn(k, card);
  const medal = [k.dominant, k.pop, k.sand].filter(ok6).find((c) => cratio(c, card) >= 1.8) || k.paper;
  const mfg = textOn(k, medal);
  const labels = s.labels || ['#1', 'Most loved', 'Fan favourite'];
  const cards = items.map((it, i) => {
    const left = i % 2 === 0;
    const img = `<td class="y-col" width="210" valign="middle" style="padding:18px 0;"><div class="y-rank-img" style="position:relative;${left ? 'left:-30px;margin-right:-30px;' : 'left:30px;margin-left:-30px;'}">${tile(ctx, { ...it, fit: 'contain' }, 210)}</div></td>`;
    const copy = `<td class="y-col" valign="middle" align="left" style="padding:26px 26px;color:${fg};">
        <div style="display:inline-block;background:${medal};color:${mfg};border-radius:999px;padding:7px 14px;margin-bottom:12px;" class="caps"><span style="font-size:11px;">${txt(labels[i] || '#' + (i + 1))}</span></div>
        <div class="pname" data-fit="pname" style="font-size:24px;color:${fg};">${txt(it.name)}</div>
        ${it.blurb ? `<div class="small p-blurb" data-fit="blurb" style="margin-bottom:16px;color:${fg};">${txt(it.blurb)}</div>` : ''}
        ${button(ctx, productButton(it), it.href, { align: 'left', on: card })}</td>`;
    return `<table role="presentation" width="500" style="margin:0 auto 30px;background:${card};border-radius:${rad(k, 18)}px;"><tr>${left ? img + copy : copy + img}</tr></table>`;
  }).join('');
  return `<tr><td class="px y-rank" data-sec="products" data-layout="P-RANK" style="background:${s.bg || k.paper};padding:${s.padTop || 44}px 50px 24px;">${sectionHead(s)}${cards}
    ${s.cta ? `<div style="text-align:center;padding:4px 0 20px;">${button(ctx, s.cta, s.href)}</div>` : ''}</td></tr>`;
}

// P-CIRCLE (Instead of Flowers 253:1001 / 253:1041): round product photos on a soft ground, 2-up, name and a small button.
export function productsCircles(ctx, s) {
  const k = ctx.k;
  const items = (s.items || []).slice(0, 4);
  if (items.length < 2) return '';
  const g = [k.sand, k.tint].filter(ok6).find((c) => cratio(c, k.paper) >= 1.04) || k.paper;
  const disc = cratio(k.paper, g) >= 1.04 ? k.paper : (k.tileBg || '#FFFFFF');
  const cells = items.map((it) => `<td class="y-c2" width="50%" valign="top" align="center" style="padding:0 12px 34px;">
      <div style="width:200px;height:200px;border-radius:50%;overflow:hidden;margin:0 auto 16px;background-color:${disc};background-image:url('${A(ctx, it.image)}');background-size:78%;background-position:center;background-repeat:no-repeat;background-blend-mode:multiply;" data-tile="${A(ctx, it.image)}"></div>
      <div class="pname" data-fit="pname" style="font-size:22px;">${txt(it.name)}</div>
      ${priceHtml(it)}
      <div style="margin-top:12px;">${button(ctx, productButton(it), it.href)}</div></td>`);
  const rows = []; for (let i = 0; i < cells.length; i += 2) rows.push(`<tr>${cells.slice(i, i + 2).join('')}</tr>`);
  return `<tr><td class="px y-circles" data-sec="products" data-layout="P-CIRCLE" style="background:${g};padding:${s.padTop || 46}px 36px 16px;">${sectionHead(s)}
    <table role="presentation" width="528" style="margin:0 auto;">${rows.join('')}</table></td></tr>`;
}

// P-POLA (Bronze Snake 253:1204): tilted polaroid product cards, alternating sides, handwritten names and a dotted connector.
export function productsPolaroid(ctx, s) {
  const k = ctx.k;
  const items = (s.items || []).slice(0, 3);
  if (items.length < 2) return '';
  const g = [k.sand, k.tint].filter(ok6).find((c) => cratio(c, k.paper) >= 1.04 && cratio(k.ink, c) >= 4.5) || k.paper;
  const rows = items.map((it, i) => {
    const left = i % 2 === 0;
    const pola = `<td class="y-col" width="250" valign="middle" align="center"><div class="${left ? 'y-tilt-l' : 'y-tilt-r'}" style="width:230px;background:#FFFFFF;padding:10px 10px 6px;">
        ${tile(ctx, { ...it, tile_bg: '#FFFFFF' }, 210)}
        <div style="font-family:${SCRIPT_STACK};font-size:19px;line-height:1.5;padding:8px 0 2px;color:${k.ink};text-align:center;">${txt(shortName(it.name, 24))}</div></div></td>`;
    const copy = `<td class="y-col" valign="middle" align="${left ? 'left' : 'right'}" style="padding:0 ${left ? 0 : 24}px 0 ${left ? 24 : 0}px;text-align:${left ? 'left' : 'right'};">
        ${it.sub ? `<div class="caps" style="font-size:11px;margin-bottom:8px;opacity:.75;">${txt(it.sub)}</div>` : ''}
        ${it.blurb ? `<div class="small p-blurb" data-fit="blurb" style="margin-bottom:16px;">${txt(it.blurb)}</div>` : ''}
        ${priceHtml(it)}
        ${button(ctx, productButton(it), it.href, { align: left ? 'left' : 'right' })}</td>`;
    const dots = i < items.length - 1 ? `<tr><td colspan="2" align="center" style="padding:4px 0 10px;"><svg class="fluid" width="300" height="46" viewBox="0 0 300 46"><path d="M${left ? 70 : 230},4 C150,${left ? 44 : 44} 150,4 ${left ? 230 : 70},42" fill="none" stroke="${k.ink}" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round"/></svg></td></tr>` : '';
    return `<tr>${left ? pola + copy : copy + pola}</tr>${dots}`;
  }).join('');
  return `<tr><td class="px y-polas" data-sec="products" data-layout="P-POLA" style="background:${g};padding:${s.padTop || 46}px 44px 40px;">${sectionHead(s)}
    <table role="presentation" width="512" style="margin:0 auto;">${rows}</table>
    ${s.cta ? `<div style="text-align:center;padding-top:18px;">${button(ctx, s.cta, s.href)}</div>` : ''}</td></tr>`;
}

// P-CHECKER (Capital 253:1215, Colleen Rothschild 33:16642): edge-to-edge checkerboard of photo tiles and text tiles; the text
// tiles alternate between the ink and the paper ground, a round price badge sits on the photo.
export function productsChecker(ctx, s) {
  const k = ctx.k;
  const items = (s.items || []).slice(0, 3);
  if (items.length < 2) return '';
  const dark = cratio(k.ink, k.paper) >= 4 ? k.ink : bandOn(k, k.paper, 2);
  const rows = items.map((it, i) => {
    const bg = i % 2 === 0 ? dark : (k.sand && cratio(k.sand, k.paper) >= 1.04 ? k.sand : k.paper);
    const fg = textOn(k, bg);
    const price = it.price ? `<div style="position:absolute;right:16px;top:16px;width:70px;height:70px;border-radius:50%;background:${k.ink};color:${k.paper};text-align:center;line-height:70px;" class="sans" data-overlay="1"><b style="font-size:15px;">${txt(String(it.price).startsWith('$') ? it.price : '$' + it.price)}</b></div>` : '';
    const img = `<td class="y-col" width="300" style="line-height:0;font-size:0;"><div style="position:relative;line-height:0;">${tile(ctx, { ...it, tile_bg: k.tileBg || k.sand }, 300)}${price}</div></td>`;
    const copy = `<td class="y-col" width="300" valign="middle" align="center" style="background:${bg};color:${fg};padding:30px 30px;">
        <div class="pname" data-fit="pname" style="font-size:26px;color:${fg};">${txt(it.name)}</div>
        ${it.blurb ? `<div class="small p-blurb" data-fit="blurb" style="margin-bottom:18px;color:${fg};">${txt(it.blurb)}</div>` : ''}
        ${button(ctx, productButton(it), it.href, { on: bg })}</td>`;
    return `<tr><td data-sec="products" data-layout="P-CHECKER" style="padding:0;background:${bg};"><table role="presentation" class="y-checker" width="600"><tr>${i % 2 === 0 ? img + copy : copy + img}</tr></table></td></tr>`;
  }).join('');
  const intro = s.heading_html || s.heading ? `<tr><td align="center" class="px" data-sec="bridge" style="background:${s.bg || k.paper};padding:${s.padTop || 44}px 56px 30px;">${head(s)}</td></tr>` : '';
  return intro + rows;
}

// P-PANELS (Amigo holiday 253:1214): two coloured panels side by side, each a product with title, line, button, photo at the foot.
export function productsPanels(ctx, s) {
  const k = ctx.k;
  const items = (s.items || []).slice(0, 2);
  if (items.length < 2) return '';
  const a = [k.dominant, k.ink, k.deep].filter(ok6).find((c) => cratio(c, k.paper) >= 1.5) || k.ink;
  const b = [k.sand, k.tint, k.paper].filter(ok6).find((c) => cratio(c, a) >= 1.5) || k.paper;
  const panel = (it, bg) => { const fg = textOn(k, bg); return `<td class="y-col" width="300" valign="top" align="center" style="background:${bg};color:${fg};padding:36px 26px 0;">
      <div class="pname" data-fit="pname" style="font-size:26px;color:${fg};">${txt(it.name)}</div>
      ${it.sub ? `<div class="caps" style="font-size:11px;margin:0 0 10px;opacity:.85;">${txt(it.sub)}</div>` : ''}
      ${it.blurb ? `<div class="small p-blurb" data-fit="blurb" style="margin:0 auto 18px;max-width:240px;color:${fg};">${txt(it.blurb)}</div>` : ''}
      ${button(ctx, productButton(it), it.href, { on: bg })}${spacer(24)}
      <div style="width:220px;margin:0 auto;">${tile(ctx, { ...it, tile_bg: bg, fit: 'contain' }, 220)}</div></td>`; };
  const intro = s.heading_html || s.heading ? `<tr><td align="center" class="px" data-sec="bridge" style="background:${s.bg || k.paper};padding:${s.padTop || 44}px 56px 30px;">${head(s)}</td></tr>` : '';
  return `${intro}<tr><td data-sec="products" data-layout="P-PANELS" style="padding:0;background:${a};"><table role="presentation" class="y-panels" width="600"><tr>${panel(items[0], a)}${panel(items[1], b)}</tr></table></td></tr>`;
}

// R-COLLAGE (HWLF 253:1208): a torn-edged photo with a review card overlapping it: initial avatar, stars, verified, quote.
export function reviewsCollage(ctx, s) {
  const k = ctx.k;
  const items = (s.items || []).slice(0, 2);
  if (!items.length) return '';
  const g = [k.sand, k.tint].filter(ok6).find((c) => cratio(c, k.paper) >= 1.04) || k.paper;
  const card = cratio(k.paper, g) >= 1.04 ? k.paper : '#FFFFFF';
  const avatarBg = [k.dominant, k.ink].filter(ok6).find((c) => cratio(c, card) >= 2.5) || k.ink;
  const blocks = items.map((r, i) => {
    const pic = customerPhoto(r, ctx.cat) || null; // t64r4: customer photo or a clean text card, never the packshot
    const init = String(r.name || '?').trim().charAt(0).toUpperCase();
    const left = i % 2 === 0;
    const torn = (y) => `<svg width="320" height="14" viewBox="0 0 320 14" preserveAspectRatio="none" style="display:block;width:100%;height:14px;position:absolute;left:0;${y}:-1px;"><path d="M0,${y === 'top' ? 0 : 14} L0,7 L18,10 L36,4 L55,9 L74,3 L96,8 L118,5 L140,10 L163,4 L188,9 L210,3 L233,8 L256,5 L280,10 L300,4 L320,8 L320,${y === 'top' ? 0 : 14} Z" fill="${g}"/></svg>`;
    const isProduct = false;
    const photoBlock = pic ? `<div style="position:relative;line-height:0;${left ? 'margin-right:60px;' : 'margin-left:60px;'}">${photo(ctx, pic, 460, 300, { focus: 'center', extra: '' })}${isProduct ? '' : torn('top') + torn('bottom')}</div>` : '';
    const cardHtml = `<table role="presentation" class="y-box" width="380" style="background:${card};border-radius:${rad(k, 18)}px;${pic ? `position:relative;margin:-70px ${left ? '0 0 auto' : 'auto 0 0'};` : 'margin:0 auto;'}"><tr><td align="left" style="padding:24px 26px 26px;text-align:left;color:${k.ink};">
        <table role="presentation"><tr><td valign="middle" style="padding-right:12px;">${!pic && revPicUrl(r, ctx.cat) ? `<div data-rev-img="1" style="width:56px;height:56px;border-radius:50%;background-color:#ffffff;background-image:url('${A(ctx, revPicUrl(r, ctx.cat))}');background-size:contain;background-repeat:no-repeat;background-position:center;border:1px solid ${avatarBg};"></div>` : `<div style="width:44px;height:44px;border-radius:50%;background:${avatarBg};color:${textOn(k, avatarBg)};text-align:center;line-height:44px;" class="disp"><span style="font-size:20px;">${txt(init)}</span></div>`}</td>
          <td valign="middle"><div class="sans" style="font-size:15px;font-weight:700;">${txt(r.name || 'Verified buyer')}</div><div style="font-size:14px;letter-spacing:2px;">${'&#9733;'.repeat(Math.max(1, Math.min(5, r.rating || 5)))}</div></td></tr></table>
        <p class="body" data-fit="body" style="line-height:1.55;margin:14px 0 0;">&ldquo;${txt(r.quote)}&rdquo;</p>
        ${r.verified ? `<div class="caps" style="font-size:10px;margin-top:12px;opacity:.7;">&#10003; Verified buyer</div>` : ''}</td></tr></table>`;
    return `<div data-rev-card="1" style="margin-bottom:${i < items.length - 1 ? 40 : 0}px;">${photoBlock}${cardHtml}</div>`;
  }).join('');
  return `<tr><td class="px" data-sec="reviews" data-layout="R-COLLAGE" style="background:${g};padding:${s.padTop || 46}px 44px 48px;">${sectionHead(s)}${blocks}
    ${s.cta ? `<div style="text-align:center;padding-top:30px;">${button(ctx, s.cta, s.href)}</div>` : ''}</td></tr>`;
}

// R-QROWS (Willie's 253:1209, Mediclo 253:1005): photo on one side, a dark quote card on the other, alternating.
export function reviewsQuoteRows(ctx, s) {
  const k = ctx.k;
  const items = (s.items || []).filter((r) => customerPhoto(r, ctx.cat)).slice(0, 3);
  if (items.length < 2) return '';
  const dark = cratio(k.ink, k.paper) >= 4 ? k.ink : bandOn(k, k.paper, 2);
  const fg = textOn(k, dark);
  const rows = items.map((r, i) => {
    const pic = customerPhoto(r, ctx.cat);
    const img = `<td class="y-col" width="300" style="line-height:0;font-size:0;">${photo(ctx, pic, 300, 340, { focus: 'center' })}</td>`;
    const q = `<td class="y-col" width="300" valign="middle" style="background:${dark};color:${fg};padding:30px 30px;"><div class="y-qcard">
        <div class="disp" style="font-size:56px;line-height:.5;height:26px;color:${accentOf(k, dark) || fg};">&ldquo;</div>
        <p class="body" data-fit="body" style="line-height:1.5;margin:6px 0 16px;color:${fg};">${txt(r.quote)}</p>
        <div class="caps" style="font-size:11px;color:${fg};">${txt(r.name || 'Verified buyer')}${r.verified ? ' &middot; Verified' : ''}</div>
        <div style="font-size:14px;letter-spacing:3px;margin-top:6px;color:${fg};">${'&#9733;'.repeat(Math.max(1, Math.min(5, r.rating || 5)))}</div></div></td>`;
    return `<tr><td data-sec="reviews" data-layout="R-QROWS" style="padding:0;background:${dark};"><table role="presentation" class="y-qrow" data-rev-card="1" width="600"><tr>${i % 2 === 0 ? img + q : q + img}</tr></table></td></tr>`;
  }).join('');
  const intro = s.heading_html || s.heading ? `<tr><td align="center" class="px" data-sec="bridge" style="background:${s.bg || k.paper};padding:${s.padTop || 44}px 56px 30px;">${head(s)}</td></tr>` : '';
  return intro + rows;
}

// R-STARS (Heatonist 33:9319): the reviewed product on the left, big stars and the quote on the right, hairline rules between.
export function reviewsStars(ctx, s) {
  const k = ctx.k;
  const items = (s.items || []).slice(0, 3);
  if (!items.length) return '';
  const rule = `<tr><td colspan="2" style="padding:0;"><div style="height:1px;background:${k.ink};opacity:.18;font-size:0;line-height:0;">&nbsp;</div></td></tr>`;
  const sc = accentOf(k, k.paper) || k.ink;
  // v257 (the owner t593u): the picture is the reviewer's own photo first, else the product shot the run filled in (r.item.image);
  // when any card still has no picture the whole block drops the picture column (never a floating quote mark)
  const picOf = (r) => { const cp = customerPhoto(r, ctx.cat); if (cp) return { image: cp, fit: 'cover', tile_bg: '#ffffff', name: r.name || '' }; const it = r.item || null; const u = revPicUrl(r, ctx.cat); return u ? { ...(it || {}), image: u, fit: 'contain' } : null; };
  const allPics = items.every((r) => picOf(r));
  const rows = items.map((r) => {
    const it = r.item || null; const pic = allPics ? picOf(r) : null;
    return `<tr data-rev-card="1">${pic ? `<td class="y-col" width="170" valign="middle" style="padding:26px 22px 26px 0;">${tile(ctx, pic, 150)}</td>` : ''}
      <td class="y-col" valign="middle" align="left"${pic ? '' : ' colspan="2"'} style="padding:26px 0;text-align:left;">
        <div style="font-size:24px;letter-spacing:5px;color:${sc};margin-bottom:8px;">${'&#9733;'.repeat(Math.max(1, Math.min(5, r.rating || 5)))}</div>
        <p class="body" data-fit="body" style="line-height:1.5;margin:0 0 10px;">&ldquo;${txt(r.quote)}&rdquo;</p>
        <div class="caps" style="font-size:11px;opacity:.8;">${txt(r.name || 'Verified buyer')}${it && it.name ? ` &middot; ${txt(it.name)}` : ''}</div></td></tr>`;
  }).join(rule);
  return `<tr><td class="px y-stars" data-sec="reviews" data-layout="R-STARS" style="background:${s.bg || k.paper};padding:${s.padTop || 46}px 48px 40px;">${sectionHead(s)}
    <table role="presentation" width="504" style="margin:0 auto;">${rows}</table>
    ${s.cta ? `<div style="text-align:center;padding-top:22px;">${button(ctx, s.cta, s.href)}</div>` : ''}</td></tr>`;
}

// E-TABS (Cocunat 33:16641 / 253:1199): each step is a tab bar ("Step 1: ...") over the product, its line, a tip, the button.
export function stepsTabs(ctx, s) {
  const k = ctx.k;
  const steps = (s.steps || []).slice(0, 3);
  if (steps.length < 2) return '';
  const tab = [k.dominant, k.pop, k.sand].filter(ok6).find((c) => cratio(c, k.paper) >= 1.25) || k.sand;
  const tfg = textOn(k, tab);
  const rows = steps.map((st, i) => {
    const it = st.item || null;
    return `<table role="presentation" class="y-tabs" width="512" style="margin:0 auto 34px;"><tr><td colspan="2" align="right" style="padding:0 0 0 120px;">
        <div class="y-tab caps" style="background:${tab};color:${tfg};padding:9px 16px;font-size:12px;text-align:left;">Step ${i + 1}: ${txt(st.title || '')}</div></td></tr>
      <tr>${it && it.image ? `<td class="y-col" width="150" valign="top" style="padding:16px 18px 0 0;">${tile(ctx, { ...it, fit: 'contain' }, 150)}</td>` : ''}
      <td class="y-col" valign="top" align="left" style="padding-top:18px;text-align:left;">
        ${it && it.name ? `<div class="pname" data-fit="pname" style="font-size:24px;">${txt(it.name)}</div>` : ''}
        ${st.body ? `<div class="small" data-fit="blurb" style="margin-bottom:12px;">${txt(st.body)}</div>` : ''}
        ${st.tip ? `<div class="small" style="margin-bottom:14px;"><b>&#10003; Tip:</b> ${txt(st.tip)}</div>` : ''}
        ${it ? button(ctx, productButton(it), it.href, { align: 'left' }) : ''}</td></tr></table>`;
  }).join('');
  return `<tr><td class="px" data-sec="steps" data-layout="E-TABS" style="background:${s.bg || k.paper};padding:${s.padTop || 46}px 44px 16px;">${sectionHead(s)}${rows}
    ${s.cta ? `<div style="text-align:center;padding-bottom:30px;">${button(ctx, s.cta, s.href)}</div>` : ''}</td></tr>`;
}

// C-COLS (Thrivin 253:1031): two columns, the brand's with a photo circle and check marks on cream, the others' greyed with crosses.
export function versusColumns(ctx, s) {
  const k = ctx.k;
  const rows = (s.rows || []).slice(0, 6);
  if (rows.length < 2) return '';
  const brandBg = [k.sand, k.tint].filter(ok6).find((c) => cratio(c, k.paper) >= 1.04) || k.paper;
  const otherBg = '#EDEDED';
  const it = s.item || null;
  const us = (r) => r.us || r.brand || r.ours || r.left || '';
  const them = (r) => r.them || r.others || r.right || '';
  const check = `<svg width="18" height="18" viewBox="0 0 20 20" style="display:block;margin:0 auto 6px;"><circle cx="10" cy="10" r="9" fill="${k.ink}"/><path d="M6 10.5l2.6 2.6L14 7.6" stroke="${k.paper}" stroke-width="2" fill="none"/></svg>`;
  const cross = `<svg width="18" height="18" viewBox="0 0 20 20" style="display:block;margin:0 auto 6px;"><circle cx="10" cy="10" r="8.5" fill="none" stroke="#8A8A8A" stroke-width="1.4"/><path d="M7 7l6 6M13 7l-6 6" stroke="#8A8A8A" stroke-width="1.4"/></svg>`;
  const circ = (img, faded) => img ? `<div style="width:120px;height:120px;border-radius:50%;margin:0 auto 14px;background-color:${faded ? '#DADADA' : (k.tileBg || '#FFFFFF')};background-image:url('${A(ctx, img)}');background-size:cover;background-position:center;background-repeat:no-repeat;${faded ? 'filter:grayscale(1);opacity:.55;' : ''}" data-tile="${A(ctx, img)}"></div>` : '';
  const cellL = (html, top, bottom) => `<td width="50%" valign="top" align="center" style="background:${brandBg};padding:${top}px 16px ${bottom}px;border-radius:${top > 20 ? `${rad(k, 14)}px ${rad(k, 14)}px 0 0` : bottom > 20 ? `0 0 ${rad(k, 14)}px ${rad(k, 14)}px` : '0'};">${html}</td>`;
  const cellR = (html, top, bottom) => `<td width="50%" valign="top" align="center" style="background:${otherBg};color:#5A5A5A;padding:${top}px 16px ${bottom}px;border-radius:${top > 20 ? `${rad(k, 14)}px ${rad(k, 14)}px 0 0` : bottom > 20 ? `0 0 ${rad(k, 14)}px ${rad(k, 14)}px` : '0'};">${html}</td>`;
  const gap = '<td width="16" style="font-size:0;">&nbsp;</td>';
  const raiseRow = `<tr><td width="50%" align="center" style="background:${brandBg};border-radius:${rad(k, 14)}px ${rad(k, 14)}px 0 0;padding:12px 10px 0;"><div class="caps" style="font-size:11px;letter-spacing:.18em;opacity:.85;">The better choice</div></td>${gap}<td width="50%" style="font-size:0;line-height:0;">&nbsp;</td></tr>`;
  const headRow = `<tr>${cellL(`${circ(it && it.image, false)}<div class="caps" style="font-size:14px;"><b>${txt(s.us_label || k.brand)}</b></div>`, 20, 14)}${gap}${cellR(`${circ(it && it.image, true)}<div class="caps" style="font-size:14px;color:#6A6A6A;">${txt(s.them_label || 'Others')}</div>`, 26, 14)}</tr>`;
  const body = rows.map((r, i) => { const last = i === rows.length - 1; return `<tr>${cellL(`${check}<div class="small vs-cell" style="">${txt(us(r))}</div>`, 10, last ? 26 : 10)}${gap}${cellR(`${cross}<div class="small vs-cell" style="color:#6A6A6A;">${txt(them(r))}</div>`, 10, last ? 26 : 10)}</tr>`; }).join('');
  return `<tr><td class="px" data-sec="versus" data-layout="C-COLS" style="background:${s.bg || k.paper};padding:${s.padTop || 46}px 40px 44px;">${sectionHead(s)}
    <table role="presentation" class="y-vs" width="520" style="margin:0 auto;">${raiseRow}${headRow}${body}</table>
    ${s.cta ? `<div style="text-align:center;padding-top:28px;">${button(ctx, s.cta, s.href)}</div>` : ''}</td></tr>`;
}

// T-BOX (Willie's 253:1209): a statement box with a patterned double border on a colour band, star bullets.
export function statementBox(ctx, s) {
  const k = ctx.k;
  const pts = (s.points || []).slice(0, 4);
  if (pts.length < 2) return '';
  const g = [k.dominant, k.sand, k.tint].filter(ok6).find((c) => cratio(c, k.paper) >= 1.15 && cratio(k.paper, c) >= 1.15) || k.sand;
  const box = k.paper;
  const star = accentOf(k, box) || k.ink;
  return `<tr><td class="px" data-sec="callout-info" data-layout="T-BOX" style="background:${g};padding:${s.padTop || 46}px 44px 48px;">
    <table role="presentation" class="y-box" width="512" style="margin:0 auto;background:${box};border-radius:${k.radius >= 999 ? 18 : Math.min(18, Math.max(0, (k.radius || 0) * 2))}px;"><tr><td align="center" style="padding:38px 40px 40px;color:${k.ink};">
      ${head(s, 'margin-bottom:20px;')}
      ${s.item && s.item.name ? `<p class="body" style="margin:-8px auto 20px;opacity:.85;">${txt(s.item.name)}</p>` : ''}
      <table role="presentation" style="margin:0 auto;text-align:left;">${pts.map((p) => `<tr><td valign="top" style="padding:0 12px 14px 0;color:${star};font-size:18px;line-height:1.4;">&#10022;</td><td valign="top" style="padding:0 0 14px;"><div class="caps" style="font-size:12px;margin-bottom:3px;">${txt(p.title || '')}</div>${p.body ? `<div class="small" style="">${txt(p.body)}</div>` : ''}</td></tr>`).join('')}</table>
      <div style="margin-top:18px;">${button(ctx, s.cta || (s.item && s.item.cta), s.href || (s.item && s.item.href))}</div>
    </td></tr></table></td></tr>`;
}

// ===================================================================================================================
// DIVIDERS
// ===================================================================================================================
// mountain ridge silhouette (Conscious 253:1217, MTN Head 255:286): organic brands
export function mountainDivider(from, to) {
  const h = 48;
  return `<tr><td data-sec="transition" data-transition="mountain" style="line-height:0;font-size:0;background:${to};"><svg class="fluid motif" width="600" height="${h}" viewBox="0 0 600 ${h}" preserveAspectRatio="none" style="display:block;width:600px;height:${h}px;background:${to};"><path d="M0,0 L600,0 L600,30 L548,18 L500,34 L452,8 L410,26 L362,14 L318,36 L270,4 L228,28 L180,16 L132,34 L84,12 L40,30 L0,20 Z" fill="${from}"/></svg></td></tr>`;
}
// scalloped edge (Instead of Flowers 253:1218): soft / playful brands
export function scallopDivider(from, to) {
  const r = 15, n = Math.ceil(600 / (r * 2));
  let p = `M0,0 L600,0 L600,${r}`;
  for (let i = n; i > 0; i--) { const x0 = i * r * 2, x1 = (i - 1) * r * 2; p += ` A${r},${r} 0 0 1 ${x1},${r}`; void x0; }
  p += ' Z';
  return `<tr><td data-sec="transition" data-transition="scallop" style="line-height:0;font-size:0;background:${to};"><svg class="fluid motif" width="600" height="${r * 2}" viewBox="0 0 600 ${r * 2}" preserveAspectRatio="none" style="display:block;width:600px;height:${r * 2}px;background:${to};"><path d="${p}" fill="${from}"/></svg></td></tr>`;
}
// hatched stripe (Reverb 33:9318): flat brands
export function stripeDivider(from, to, k) {
  const a = [k.ink, k.dominant].find((c) => ok6(c) && cratio(c, to) >= 1.5) || k.ink;
  // the strip straddles the seam: top half the section above, bottom half the one below
  return `<tr><td data-sec="transition" data-transition="stripe" style="background:linear-gradient(180deg,${from} 50%,${to} 50%);padding:18px 0;line-height:0;font-size:0;"><div style="height:14px;margin:0 auto;width:600px;max-width:100%;background-color:${to};background-image:repeating-linear-gradient(-55deg,${a} 0 2.5px,transparent 2.5px 10px);">&nbsp;</div></td></tr>`;
}

// ===================================================================================================================
// TRUST BAND variants (the "ticker" under the hero: lifetime warranty / returns / rating). The classic is an ink bar of three caps
// facts; these give it other shapes so the band under the hero is not the same strip in all 23 emails.
// ===================================================================================================================
// B-BADGES (Instead of Flowers 253:1001 values badges): three round badges with the fact set inside, one tinted.
export function trustBadges(ctx, s) {
  const k = ctx.k;
  const facts = (s.facts || []).slice(0, 3);
  if (facts.length < 2) return '';
  const g = [k.sand, k.tint].filter(ok6).find((c) => cratio(c, k.paper) >= 1.04) || k.paper;
  const fills = [k.paper, [k.dominant, k.ink].filter(ok6).find((c) => cratio(c, g) >= 1.6) || k.ink, k.paper];
  const cells = facts.map((f, i) => { const bg = fills[i % fills.length]; const fg = textOn(k, bg); return `<td align="center" valign="middle" width="${Math.floor(100 / facts.length)}%" style="padding:0 6px;">
      <div class="caps" style="width:118px;height:118px;margin:0 auto;background:${bg};border-radius:50%;border:2px solid ${k.ink};box-sizing:border-box;display:flex;align-items:center;justify-content:center;text-align:center;color:${fg};"><span style="display:block;font-size:11px;line-height:1.35;letter-spacing:.12em;padding:0 12px;">${txt(f)}</span></div></td>`; }).join('');
  return `<tr><td data-sec="ticker" data-layout="B-BADGES" style="background:${g};padding:26px 22px;"><table role="presentation" width="100%"><tr>${cells}</tr></table></td></tr>`;
}
// B-MARQUEE (Rael 33:16643 values marquee): one long strip with the facts repeated, set slightly off the horizontal.
export function trustMarquee(ctx, s) {
  const k = ctx.k;
  const facts = (s.facts || []).slice(0, 3);
  if (!facts.length) return '';
  const band = [k.dominant, k.ink].filter(ok6).find((c) => cratio(c, k.paper) >= 1.6) || k.ink;
  const fg = textOn(k, band);
  // t57 v229 (the owner t458u): a still email cannot scroll, so the strip is no longer a clipped repeat (it sliced the last fact mid-word
  // and sat off-centre). The facts are set ONCE, centred, whole, on one line; the in-page fit (data-trust-row) steps the size down
  // or drops a whole fact when the row is too wide.
  const cells = facts.map((f, i) => `<td align="center" data-trust-fact="1"${/★/.test(f) ? ' data-trust-rating="1"' : ''} style="font-size:13px;letter-spacing:.14em;white-space:nowrap;padding:0 4px;line-height:1.2;">${i > 0 ? '<span aria-hidden="true" style="padding:0 10px 0 6px;">&#10022;</span>' : ''}${esc(String(f).toUpperCase())}</td>`).join('');
  return `<tr><td data-sec="ticker" data-layout="B-MARQUEE" style="background:${k.paper};padding:18px 0;line-height:0;font-size:0;"><div style="margin:0;background:${band};color:${fg};white-space:nowrap;padding:12px 10px 11px;line-height:1.2;text-align:center;" class="caps"><table role="presentation" align="center" data-trust-row="1" style="table-layout:auto;width:auto;margin:0 auto;border-collapse:collapse;"><tr>${cells}</tr></table></div></td></tr>`;
}
// B-LINED (Capital / London Brow perks rows): the facts in a light row between thin rules, each with a small icon mark.
export function trustLined(ctx, s) {
  const k = ctx.k;
  const facts = (s.facts || []).slice(0, 3);
  if (facts.length < 2) return '';
  const rule = `<div style="height:1px;background:${k.ink};opacity:.22;font-size:0;line-height:0;">&nbsp;</div>`;
  const cells = facts.map((f, i) => `<td align="center" valign="top" width="${Math.floor(100 / facts.length)}%" class="caps" style="padding:14px 8px;font-size:11px;line-height:1.45;letter-spacing:.14em;${i > 0 ? `border-left:1px solid rgba(0,0,0,.14);` : ''}"><div style="font-size:16px;margin-bottom:6px;">&#10022;</div>${txt(f)}</td>`).join('');
  return `<tr><td class="px" data-sec="ticker" data-layout="B-LINED" style="background:${k.paper};color:${k.ink};padding:10px 30px 34px;">${rule}<table role="presentation" width="100%"><tr>${cells}</tr></table>${rule}</td></tr>`;
}
export const TICKER_LAYOUTS = { 'B-BADGES': trustBadges, 'B-MARQUEE': trustMarquee, 'B-LINED': trustLined };

// P-PILLS (Dr Brighten 253:1203): the product in the middle with its benefits as floating pills around it.
export function featurePills(ctx, s) {
  const k = ctx.k;
  const it = s.item; const pts = (s.points || []).slice(0, 4);
  if (!it || !it.image || pts.length < 2) return '';
  const g = [k.sand, k.tint].filter(ok6).find((c) => cratio(c, k.paper) >= 1.04) || k.paper;
  const pill = (p, side) => `<div class="y-pill" style="display:inline-block;background:${k.paper};border:1.5px solid ${k.ink};border-radius:999px;padding:9px 16px;margin:0 0 14px;text-align:${side};"><span class="caps" style="font-size:11px;letter-spacing:.12em;">${txt(p.title)}</span></div>`;
  const left = pts.filter((_, i) => i % 2 === 0), right = pts.filter((_, i) => i % 2 === 1);
  return `<tr><td class="px" align="center" data-sec="callout-info" data-layout="P-PILLS" style="background:${g};color:${k.ink};padding:${s.padTop || 46}px 30px 46px;">
    ${head(s, 'margin-bottom:8px;')}
    ${it.name ? `<p class="body" style="margin:0 auto 26px;opacity:.85;">${txt(it.name)}</p>` : spacer(22)}
    <table role="presentation" class="y-pills" width="540" style="margin:0 auto;"><tr>
      <td class="y-col" width="150" valign="middle" align="right" style="text-align:right;">${left.map((p) => pill(p, 'right')).join('<br>')}</td>
      <td class="y-col" width="240" valign="middle" align="center"><div style="width:240px;height:260px;margin:0 auto;background-color:${k.tileBg || k.paper};background-image:url('${A(ctx, it.image)}');background-size:84% auto;background-position:center;background-repeat:no-repeat;background-blend-mode:multiply;border-radius:${rad(k, 24)}px;" data-tile="${A(ctx, it.image)}"></div></td>
      <td class="y-col" width="150" valign="middle" align="left" style="text-align:left;">${right.map((p) => pill(p, 'left')).join('<br>')}</td>
    </tr></table>
    ${pts[0] && pts[0].body ? `<p class="small" style="max-width:430px;margin:24px auto 20px;">${txt(sentences(pts[0].body)[0] || pts[0].body)}</p>` : spacer(24)}
    ${button(ctx, s.cta || it.cta, s.href || it.href)}</td></tr>`;
}

// t402u (the owner): the "Up close / Meet the wallet" dark header block becomes the heading of the section it introduces, on that
// section's own ground, so the header and the product read as one section instead of a block and a row.
export function inlineHeader(ctx, header, bg) {
  const k = ctx.k;
  return `<tr><td align="center" class="px" data-sec="bridge" data-layout="HEAD-INLINE" style="background:${bg || k.paper};color:${textOn(k, bg || k.paper)};padding:46px 56px 28px;">
    ${header.kicker ? `<div class="caps kicker" style="margin-bottom:12px;">${txt(header.kicker)}</div>` : ''}
    <h2 class="h2" data-fit="heading">${header.heading_html || txt(header.heading)}</h2>
  </td></tr>`;
}

// shared helpers for sections-z.js (t404u)
export const _y = { ok6, rad, spacer, strip, sentences, headline, bandOn, textOn, photo, pic, isDark, logoStrip, shortName, accentOf, heroCopy, footerColours, footerLegal };
