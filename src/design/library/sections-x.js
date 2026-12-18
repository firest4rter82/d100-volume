import { cleanReviewerName } from '../../review-filter.js';
import { productButton } from './cta-label.js';
// Extended section library (t400u): body sections rebuilt from the owner's Figma campaign template file
// (Figma "Campaign Templates", wireframe frames noted per section). Same rules as sections.js: the planner never writes
// HTML, every section uses brand tokens only (paper / ink / sand / tile tint / one button style), no shadows or glows,
// real catalogue data only. Each one keeps a data-sec that the self-QA gates and the page runtime already know.
import { button, cratio, _x, revThumb } from './sections.js';
import { esc } from '../../util.js';

const { txt, tile, stars, who, head, A, priceHtml } = _x;
// corner radius that follows the brand: rounded sites get soft cards, sharp sites (Ridge, radius 4) stay nearly square
const rad = (k, big) => (k.radius >= 999 ? big : Math.min(big, Math.max(0, (k.radius || 0) * 2)));
const best = (bg, cands) => cands.filter((c) => c && /^#[0-9a-f]{6}$/i.test(c)).sort((a, b) => cratio(b, bg) - cratio(a, bg))[0];
const spacer = (h) => `<div style="height:${h}px;line-height:${h}px;font-size:0;">&nbsp;</div>`;
const sentences = (s) => String(s || '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+(?=[A-Z0-9“"])/).filter(Boolean);

export const X_CSS = `
.x-annot{position:relative;width:520px;height:420px;margin:0 auto}
.x-annot-img{position:absolute;right:0;top:0;width:400px;height:420px}
.x-annot-lab{position:absolute;left:0;width:250px}
.x-pill-raise{margin-top:0}
@media only screen and (max-width:599px){
  .x-offset-img{left:0 !important;margin:0 auto 14px !important;width:70% !important}
  .x-annot{width:100% !important;height:auto !important}
  .x-annot-img{position:static !important;width:100% !important;height:320px !important}
  .x-annot-lab{position:static !important;width:100% !important;margin:14px 0 0 !important}
  .x-band-img{width:42% !important}
  .x-band-copy .h2{font-size:30px !important}
  .x-table td{font-size:14px !important}
  .x-pill{display:block !important;width:100% !important;margin:0 0 54px !important}
  .x-pill-raise{margin-top:0 !important}
  .x-story-tab{font-size:10px !important}
  .x-post{transform:none !important;width:100% !important}
  .x-post-photo{width:78% !important}
  table.x-table{width:100% !important}
  table.x-tip,table.x-tips{width:100% !important}
  td.x-offset-wrap{padding:0 !important}
  table.x-offset-card{width:100% !important}
  table.x-offset-outer{width:100% !important}
  .x-offset-card td.stack{display:block !important;width:100% !important;text-align:center !important}
  .x-offset-card .btn{margin:0 auto}
  table.x-mail-card{width:100% !important}
  table.x-myth{width:100% !important}
  table.x-story{width:100% !important}
  .x-mail{padding:22px 18px !important}
  .x-stage{width:100% !important;height:auto !important}
  .x-cut{position:relative !important;left:auto !important;top:auto !important;width:72% !important;margin:0 auto 18px !important}
}`;

// ---------- P-OFFSET (Figma 172:20751, Notice "Treat Dad"): thin-bordered cards; the square product photo breaks out of the
// card edge, alternating sides; name in display caps, short line, pill button.
export function productsOffset(ctx, s) {
  const k = ctx.k;
  const items = (s.items || []).slice(0, 4);
  if (!items.length) return '';
  const r = rad(k, 18);
  const O = 0; // t469u: the photo sits INSIDE the card (the 46px break-out drew a border that never lined up with the card)
  const cards = items.map((it, i) => {
    const left = i % 2 === 0;
    const img = `<td class="stack" width="216" valign="middle" style="width:216px;box-sizing:border-box;padding:20px ${left ? '0 20px 20px' : '20px 20px 0'};"><div class="x-offset-img" style="width:196px;position:relative;${left ? `left:-${O}px;margin-right:-${O}px;` : `left:${O}px;margin-left:-${O}px;`}">${tile(ctx, it, 196)}</div></td>`;
    const copy = `<td class="stack" valign="middle" align="left" style="padding:24px ${left ? 24 : 16}px 24px ${left ? 16 : 24}px;">
        ${it.eyebrow ? `<div class="caps p-eyebrow" style="font-size:11px;margin-bottom:8px;opacity:.75;">${txt(it.eyebrow)}</div>` : ''}
        <div class="pname" data-fit="pname" style="font-size:24px;margin-bottom:8px;">${txt(it.name)}</div>
        ${priceHtml(it)}
        ${it.blurb ? `<div class="small p-blurb" data-fit="blurb" style="margin-bottom:16px;">${txt(it.blurb)}</div>` : ''}
        ${button(ctx, productButton(it), it.href, { align: 'left' })}</td>`;
    // the card sits inside a 520 column; the side the photo breaks out of gets O px of empty room
    return `<table role="presentation" class="x-offset-outer" width="520" style="margin:0 auto 26px;"><tr><td class="x-offset-wrap" style="padding:0 ${left ? 0 : O}px 0 ${left ? O : 0}px;">
      <table role="presentation" class="x-offset-card" width="${520 - O}" style="table-layout:fixed;border-radius:${r}px;"><tr>${left ? img + copy : copy + img}</tr></table></td></tr></table>`;
  }).join('');
  return `<tr><td class="px" data-sec="products" data-layout="P-OFFSET" style="background:${s.bg || k.paper};padding:${s.padTop || 40}px 40px 30px;">
    ${s.heading_html || s.heading ? `<div style="text-align:center;margin-bottom:30px;">${head(s)}</div>` : ''}
    ${cards}
    ${s.cta ? `<div style="text-align:center;padding-top:6px;">${button(ctx, s.cta, s.href)}</div>` : ''}</td></tr>`;
}

// ---------- P-BANDS (Forest Ink collection bands): full-width bands, one per product family, alternating brand grounds;
// big display label + small outlined button on one side, the product photo on the other.
export function collectionBands(ctx, s) {
  const k = ctx.k;
  const items = (s.items || []).slice(0, 4);
  if (items.length < 2) return '';
  const grounds = [k.ink, k.sand, k.dominant && k.dominant !== k.sand ? k.dominant : k.paper, k.paper].filter((c) => c && /^#[0-9a-f]{6}$/i.test(c));
  const bands = items.map((it, i) => {
    const bg = grounds[i % grounds.length];
    const fg = best(bg, [k.paper, k.ink, '#FFFFFF', '#111111']);
    const imgRight = i % 2 === 0;
    const label = it.label || it.name;
    const copy = `<td class="x-band-copy" valign="middle" align="${imgRight ? 'left' : 'right'}" style="padding:0 ${imgRight ? 0 : 34}px 0 ${imgRight ? 34 : 0}px;color:${fg};">
        <h2 class="h2" data-fit="heading" style="font-size:38px;color:${fg};margin:0 0 14px;">${txt(label)}</h2>
        <a class="btn" data-cta="1" href="${esc(it.href || k.site || '#')}" style="display:inline-block;border:1.5px solid ${fg};color:${fg};border-radius:${k.radius >= 999 ? 999 : k.radius}px;font-family:${k.bodyStack};font-weight:800;font-size:12px;letter-spacing:.14em;text-transform:uppercase;padding:12px 22px;line-height:1.15;">${txt(productButton(it))}</a></td>`;
    const light = cratio(bg, '#FFFFFF') < 1.6; // light ground: the photo can blend; dark ground: it sits on its own light tile
    const img = `<td class="x-band-img" width="232" valign="middle" style="padding:${light ? 0 : 22}px ${light ? 0 : (imgRight ? 22 : 0)}px ${light ? 0 : 22}px ${light ? 0 : (imgRight ? 0 : 22)}px;">${tile(ctx, { ...it, tile_bg: light ? bg : (k.tileBg || k.sand) }, 210)}</td>`;
    return `<tr><td data-sec="products" data-layout="P-BANDS" style="background:${bg};padding:0;"><table role="presentation" width="600"><tr>${imgRight ? copy + img : img + copy}</tr></table></td></tr>`;
  }).join('');
  const intro = s.heading_html || s.heading ? `<tr><td align="center" class="px" data-sec="bridge" style="background:${s.bg || k.paper};padding:44px 56px 34px;">${head(s)}</td></tr>` : '';
  return intro + bands;
}

// ---------- P-ANNOT (Figma 122:1186, Shelter "Dot. Blend. Done."): one large product photo with feature labels on rules
// that run over its left edge (labels = the product's own description points).
export function annotatedProduct(ctx, s) {
  const k = ctx.k;
  const it = s.item; const pts = (s.points || []).slice(0, 3);
  if (!it || pts.length < 2) return '';
  const tops = [60, 170, 280];
  const labs = pts.map((p, i) => `<div class="x-annot-lab" style="top:${tops[i]}px;text-align:left;">
      <div class="caps" data-fit="callout-title" style="font-size:13px;letter-spacing:.12em;padding:0 0 8px;"><span style="background:${s.bg || k.paper};padding:2px 6px 2px 0;">${txt(p.title)}</span></div>
      <div style="height:1.5px;background:${k.ink};font-size:0;line-height:0;">&nbsp;</div>
</div>`).join('');
  return `<tr><td align="center" class="px" data-sec="callout-info" data-layout="P-ANNOT" style="background:${s.bg || k.paper};padding:44px 40px 46px;">
    ${head(s, 'margin-bottom:10px;')}
    ${it.name ? `<p class="body" style="margin:0 auto 30px;max-width:420px;">${txt(it.name)}</p>` : spacer(24)}
    <div class="x-annot"><div class="x-annot-img" style="background:${ctx.tileOn === 'sand' ? k.tileBgSand || k.sand : k.tileBg || k.sand};">${tile(ctx, { ...it, fit: 'cover' }, 400).replace('padding-top:100%', 'height:420px')}</div>${labs}</div>
    ${spacer(30)}${button(ctx, s.cta || it.cta, s.href || it.href)}</td></tr>`;
}

// ---------- E-MYTH (Figma 119:4177, Livfresh "Myth-Busting"): rounded cards, each with an ink header bar carrying the question,
// then the short answer and the longer reason separated by a rule.
export function mythFact(ctx, s) {
  const k = ctx.k;
  const turns = (s.turns || []).filter((t) => t && String(t.q || '').trim() && String(t.a || '').trim()).slice(0, 3); // t57 v248: never an empty card
  if (turns.length < 2) return '';
  const r = rad(k, 22);
  const bg = s.bg || k.sand;
  const cards = turns.map((t, i) => {
    const sn = sentences(t.a);
    const lead = sn[0] || t.a; const rest = sn.slice(1).join(' ');
    return `<table role="presentation" class="x-myth" width="480" style="margin:0 auto 22px;background:${k.cardBg || '#FFFFFF'};border-radius:${r}px;overflow:hidden;"><tr><td align="center" style="background:${k.ink};color:${k.paper};padding:16px 22px 15px;">
        <div class="caps" style="font-size:11px;opacity:.75;margin-bottom:6px;">${String(i + 1).padStart(2, '0')}</div>
        <div class="sans small" data-fit="quote" style="line-height:1.35;">&ldquo;${txt(t.q)}&rdquo;</div></td></tr>
      <tr><td align="left" style="padding:18px 24px ${rest ? 0 : 20}px;"><div class="small" data-fit="body" style="line-height:1.5;"><b>The short answer:</b> ${txt(lead)}</div></td></tr>
      ${rest ? `<tr><td style="padding:14px 24px 0;"><div style="height:1px;background:${k.ink};opacity:.35;font-size:0;line-height:0;">&nbsp;</div></td></tr><tr><td align="left" style="padding:14px 24px 20px;"><div class="small" data-fit="body" style="line-height:1.5;"><b>Why:</b> ${txt(rest)}</div></td></tr>` : ''}</table>`;
  }).join('');
  return `<tr><td align="center" class="px" data-sec="sms" data-layout="E-MYTH" style="background:${bg};padding:44px 40px 44px;">
    ${head(s, 'margin-bottom:30px;')}${cards}${spacer(12)}${button(ctx, s.cta, s.href, { on: bg })}</td></tr>`;
}

// ---------- C-TABLE (Figma 123:2083 / 123:2924, Conscious + London Brow): comparison table; the brand column is a raised ink
// pill with the logo in a circle above it, the "others" column is outlined and muted; ticks vs crosses per row.
export function compareTable(ctx, s) {
  const k = ctx.k;
  const rows = (s.rows || []).slice(0, 5);
  if (rows.length < 2) return '';
  const r = rad(k, 22);
  const tick = `<span style="display:inline-block;width:22px;height:22px;line-height:22px;border-radius:999px;background:${k.paper};color:${k.ink};font-size:12px;font-weight:800;text-align:center;">&#10003;</span>`;
  const cross = `<span style="display:inline-block;width:22px;height:22px;line-height:21px;border-radius:999px;border:1.5px solid ${k.ink};color:${k.ink};font-size:11px;font-weight:700;text-align:center;opacity:.5;box-sizing:border-box;">&#10005;</span>`;
  const label = (rw, i) => rw.label ? txt(rw.label) : String(i + 1).padStart(2, '0');
  const body = rows.map((rw, i) => `<tr>
      <td class="caps" width="96" valign="middle" align="center" style="background:${k.tileBg || k.sand};font-size:11px;letter-spacing:.1em;line-height:1.35;padding:16px 8px;${i ? `border-top:1px solid ${k.ink}22;` : ''}">${label(rw, i)}</td>
      <td class="sans vs-cell" valign="middle" align="center" style="background:${k.cardBg || '#FFFFFF'};font-size:15px;line-height:1.35;padding:14px 12px;opacity:.75;${i ? `border-top:1px solid ${k.ink}22;` : ''}"><div style="margin-bottom:6px;">${cross}</div>${txt(rw.them)}</td>
      <td class="sans vs-cell" valign="middle" align="center" style="background:${k.ink};color:${k.paper};font-size:15px;font-weight:600;line-height:1.35;padding:14px 12px;${i ? `border-top:1px solid ${k.paper}33;` : ''}"><div style="margin-bottom:6px;">${tick}</div>${txt(rw.us)}</td></tr>`).join('');
  // t57 v228 (the owner t457u: "the rhode logo in the comparison chart is too small"): the brand badge is a wide pill (176 x 70) and the
  // logo fills it (up to 140 x 44), so wide wordmarks read at a glance; the wordmark fallback is set big in the same pill.
  const bw = String(k.brand || '').length;
  const badge = 'width:176px;height:70px;box-sizing:border-box;border-radius:999px;background:' + k.ink + ';margin:0 auto -30px;position:relative;line-height:64px;text-align:center;border:3px solid ' + (s.bg || k.paper) + ';';
  const logo = k.logo ? `<div class="x-vs-badge" data-vs-badge="1" style="${badge}"><img class="x-vs-logo" src="${A(ctx, k.logo)}" alt="${txt(k.brand)}" style="display:inline-block;vertical-align:middle;width:auto;height:auto;max-width:140px;max-height:44px;min-height:26px;object-fit:contain;filter:brightness(0) invert(1);"></div>`
    // t438u: no usable logo -> the brand name as a wordmark in the display font inside the same pill (never empty, never a black box)
    : `<div class="disp logo-word x-vs-badge" data-vs-badge="1" data-logo-word="1" style="${badge}color:${k.paper};font-size:${bw > 11 ? 18 : bw > 7 ? 24 : 30}px;font-weight:700;letter-spacing:.02em;overflow:hidden;white-space:nowrap;padding:0 14px;">${txt(String(k.brand || '').slice(0, 16))}</div>`;
  return `<tr><td align="center" class="px" data-sec="versus" data-layout="C-TABLE" style="background:${s.bg || k.paper};padding:44px 32px 44px;">
    ${head(s, 'margin-bottom:26px;')}
    <table role="presentation" class="x-table" width="536" style="margin:0 auto;">
      <tr><td width="96"></td><td align="center" valign="bottom" class="caps" style="font-size:12px;padding:0 6px 12px;opacity:.8;">${txt(s.them_label || 'Others')}</td><td align="center" valign="bottom" style="padding:0;">${logo}<div style="background:${k.ink};color:${k.paper};border-radius:${r}px ${r}px 0 0;padding:${logo ? 42 : 18}px 8px 14px;" class="caps"><span style="font-size:12px;">${txt(s.us_label || k.brand)}</span></div></td></tr>
      ${body}
      <tr><td></td><td style="background:${k.cardBg || '#FFFFFF'};height:${r}px;border-radius:0 0 ${r}px ${r}px;font-size:0;line-height:0;">&nbsp;</td><td style="background:${k.ink};height:${r}px;border-radius:0 0 ${r}px ${r}px;font-size:0;line-height:0;">&nbsp;</td></tr>
    </table>${spacer(30)}${button(ctx, s.cta, s.href)}</td></tr>`;
}

// ---------- E-TIPS (Figma 121:4530, HealFast "Top Recovery Tips"): a lifted panel with an intro line, then numbered tip cards,
// each with a tall product thumbnail on the left and the numbered title + body on the right.
export function tipsList(ctx, s) {
  const k = ctx.k;
  const steps = (s.steps || []).filter((x) => x && x.title).slice(0, 3);
  if (steps.length < 2) return '';
  const r = rad(k, 16);
  const tint = k.tileBg || k.sand;
  const imgs = steps.map((st) => st.item && st.item.image).filter(Boolean);
  const thumbs = imgs.length === steps.length && new Set(imgs).size === steps.length;
  const cards = steps.map((st, i) => `<table role="presentation" class="x-tip" width="476" style="margin:0 auto ${i === steps.length - 1 ? 0 : 14}px;background:${tint};border-radius:${r}px;"><tr>
      ${thumbs ? `<td width="96" valign="top" style="padding:16px 0 16px 16px;"><div style="width:80px;height:108px;border-radius:${Math.max(4, r - 6)}px;overflow:hidden;background-color:${k.paper};background-image:url('${A(ctx, st.item.image)}');background-size:cover;background-position:center;background-blend-mode:multiply;"></div></td>` : `<td width="62" valign="top" style="padding:18px 0 0 18px;"><span class="disp" style="display:inline-block;width:40px;height:40px;line-height:40px;border-radius:999px;background:${k.ink};color:${k.paper};font-family:${k.dispStack};font-size:20px;text-align:center;">${i + 1}</span></td>`}
      <td valign="top" align="left" style="padding:18px 20px 18px 16px;">
        <div class="pname" data-fit="step-title" style="font-size:20px;margin-bottom:8px;">${thumbs ? `${i + 1}. ` : ''}${txt(st.title)}</div>
        <div class="small" data-fit="step-body" style="line-height:1.5;">${txt(st.body)}</div></td></tr></table>`).join('');
  return `<tr><td align="center" class="px" data-sec="steps" data-layout="E-TIPS" style="background:${s.bg || k.sand};padding:40px 30px 44px;">
    <table role="presentation" class="x-tips" width="520" style="margin:0 auto;background:${k.paper};border-radius:${r + 4}px;"><tr><td align="center" style="padding:34px 22px 26px;">
      ${head(s, 'margin-bottom:24px;')}${cards}${spacer(26)}${button(ctx, s.cta, s.href)}</td></tr></table></td></tr>`;
}

// ---------- E-PILLS (Figma 119:4352, Notice "Lather. Rinse. Repeat."): left-aligned headline, then tall rounded columns that
// sit at staggered heights, each crowned by a circular product photo overlapping its top, a title and the step copy.
export function pillColumns(ctx, s) {
  const k = ctx.k;
  const steps = (s.steps || []).filter((x) => x && x.title).slice(0, 3);
  if (steps.length < 2) return '';
  const n = steps.length; const w = n === 2 ? 240 : 158; const gap = n === 2 ? 20 : 13;
  const tints = [k.tileBg || k.sand, k.sand, k.tileBgSand || k.tileBg || k.sand];
  const cols = steps.map((st, i) => {
    const raise = n === 3 ? (i === 1 ? 0 : 56) : (i === 1 ? 0 : 56);
    const d = w - 24;
    const photo = st.item && st.item.image ? `<div style="width:${d}px;height:${d}px;border-radius:999px;margin:0 auto -${Math.round(d / 2.4)}px;position:relative;background-color:${k.tileBg || k.sand};background-image:url('${A(ctx, st.item.image)}');background-size:82%;background-repeat:no-repeat;background-position:center;background-blend-mode:multiply;border:3px solid ${s.bg || k.paper};"></div>` : '';
    return `${i ? `<td class="sp-s" width="${gap}" style="font-size:0;line-height:0;">&nbsp;</td>` : ''}<td class="x-pill" width="${w}" valign="top" style="padding-top:${raise}px;">
      ${photo}<div style="background:${tints[i % tints.length]};border-radius:${k.radius >= 999 ? 999 : rad(k, 28)}px ${k.radius >= 999 ? 999 : rad(k, 28)}px ${rad(k, 22)}px ${rad(k, 22)}px;padding:${photo ? Math.round(d / 2.4) + 18 : 28}px 14px 28px;text-align:center;">
        <div style="margin-bottom:10px;"><span class="caps" style="display:inline-block;width:26px;height:26px;line-height:26px;border-radius:999px;background:${k.paper};font-size:12px;">${i + 1}</span></div>
        <div class="pname" data-fit="step-title" style="font-size:${n === 3 ? 19 : 22}px;margin-bottom:10px;">${txt(st.title)}</div>
        <div class="small" data-fit="step-body" style="line-height:1.5;">${txt(n === 3 ? (sentences(st.body)[0] || st.body) : st.body)}</div></div></td>`;
  }).join('');
  return `<tr><td class="px" data-sec="steps" data-layout="E-PILLS" style="background:${s.bg || k.paper};padding:46px 40px 46px;">
    <div style="text-align:left;max-width:360px;margin:0 0 30px;">${s.kicker ? `<div class="caps kicker" style="margin-bottom:12px;">${txt(s.kicker)}</div>` : ''}<h2 class="h2" data-fit="heading" style="text-align:left;">${s.heading_html || txt(s.heading)}</h2></div>
    <table role="presentation" width="520" style="margin:0 auto;"><tr>${cols}</tr></table>
    <div style="text-align:center;padding-top:34px;">${button(ctx, s.cta, s.href)}</div></td></tr>`;
}

// ---------- R-STORY (Figma 251:4615, Routine "Crystal's Story"): each long review becomes a customer story: the reviewer's
// first name as a display heading, a bordered card with an ink folder tab carrying the product name, stars, the full quote.
export function reviewsStory(ctx, s) {
  const k = ctx.k;
  const list = (s.items || []).filter((r) => r && r.quote).sort((a, b) => String(b.quote).length - String(a.quote).length).slice(0, 2);
  if (!list.length) return '';
  const first = (n) => String(n || '').trim().split(/\s+/)[0] || '';
  const stories = list.map((r, i) => {
    const prod = String(r.product || '').split(/\s+[·\-]\s+/)[0].trim();
    const name = first(r.name);
    return `${name ? `<h2 class="h2" data-fit="heading" style="font-size:34px;margin:${i ? 34 : 0}px 0 18px;">${txt(name)}&rsquo;s story</h2>` : spacer(i ? 30 : 0)}
      <table role="presentation" class="x-story" data-rev-card="1" width="476" style="margin:0 auto;"><tr><td align="left" style="padding:0;">
        ${prod ? `<span class="caps x-story-tab" style="display:inline-block;background:${k.ink};color:${k.paper};font-size:11px;letter-spacing:.12em;padding:9px 28px 8px 16px;border-radius:${rad(k, 10)}px ${rad(k, 22)}px 0 0;">${txt(prod)}</span>` : ''}</td></tr>
      <tr><td align="left" style="background:${k.cardBg || '#FFFFFF'};padding:22px 26px 22px;${prod ? '' : `border-radius:${rad(k, 12)}px;`}">
        <div style="float:right;width:84px;margin:0 0 8px 14px;">${revThumb(ctx, r, 84)}</div>${stars(r.rating).replace('letter-spacing:4px', 'letter-spacing:3px;text-align:left')}
        <div class="small" data-fit="quote" style="line-height:1.6;margin-bottom:16px;">&ldquo;${txt(r.quote)}&rdquo;</div>
        <div class="sans" style="font-size:14px;font-weight:700;">${txt(r.name || 'Customer')}</div>
        ${r.verified ? `<div class="sans" style="font-size:12px;margin-top:4px;opacity:.75;">&#10003; Verified buyer</div>` : ''}</td></tr></table>`;
  }).join('');
  return `<tr><td align="center" class="px" data-sec="reviews" data-layout="R-STORY" style="background:${s.bg || k.sand};padding:44px 40px 46px;">
    ${s.kicker ? `<div class="caps kicker" style="margin-bottom:22px;">${txt(s.kicker)}</div>` : ''}${stories}${spacer(30)}${button(ctx, s.cta, s.href)}</td></tr>`;
}

// ---------- R-POST (Figma 123:2083 review card, Conscious / Holy Pals): one review styled as a social post (name, quote, comment /
// heart / repost icons), set at a slight angle over the product photo; then up to 2 more short quotes.
export function reviewPost(ctx, s) {
  const k = ctx.k;
  const list = (s.items || []).filter((r) => r && r.quote);
  if (!list.length) return '';
  const f = list[0];
  const item = f.item || (s.items || []).map((r) => r.item).find(Boolean) || s.item || null;
  const ic = (d, fill) => `<svg width="18" height="18" viewBox="0 0 24 24" style="display:inline-block;vertical-align:middle;margin-right:18px;"><path d="${d}" fill="${fill || 'none'}" stroke="${fill ? fill : k.ink}" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
  const heart = ic('M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z', k.pop && cratio(k.pop, '#FFFFFF') > 2 ? k.pop : '#E0457B');
  const bubble = ic('M4 5h16v11H9l-5 4z');
  const repost = ic('M7 7h11l-3-3M17 17H6l3 3M18 7v5M6 17v-5');
  // t57 v248 (the owner, Taffy C6): EVERY review in the section is the same social post card (name, quote, icons), never one card + plain text
  const card = (r, i) => `<table role="presentation" class="x-post" data-rev-card="1" data-overlap-ok="1" width="440" style="margin:${i ? 18 : 0}px auto 0;background:${k.cardBg || '#FFFFFF'};border-radius:${rad(k, 14)}px;position:relative;"><tr><td align="left" style="padding:22px 24px 18px;">
      ${i === 0 && f.photo ? '<span data-rev-img="1" data-rev-img-above="1"></span>' : `<div style="float:left;width:56px;margin:0 14px 6px 0;">${revThumb(ctx, r, 56, true)}</div>`}<div class="sans" data-fit="who" style="font-size:15px;margin-bottom:10px;"><b>${txt(cleanReviewerName(r.name) || 'Customer')}</b>${r.verified ? ' &middot; Verified buyer' : ''}</div>
      <div class="sans small" data-fit="quote" style="line-height:1.5;margin-bottom:16px;">&ldquo;${txt(r.quote)}&rdquo;</div>
      <div style="line-height:0;">${bubble}${heart}${repost}</div></td></tr></table>`;
  // t469u: only a real customer-submitted review photo sits with the review (never a product photo); straight card, no overlap
  void item;
  const photo = f.photo ? `<div class="x-post-photo" style="width:300px;margin:0 auto 18px;">${tile(ctx, { image: f.photo, product: '', name: '', fit: 'cover' }, 300)}</div>` : '';
  const post = list.slice(0, 3).map(card).join('');
  const more = '';
  return `<tr><td align="center" class="px" data-sec="reviews" data-layout="R-POST" style="background:${s.bg || k.sand};padding:44px 40px 46px;">
    ${head(s, 'margin-bottom:28px;')}${photo}${post}${more}${spacer(30)}${button(ctx, s.cta, s.href)}</td></tr>`;
}

// ---------- T-EMAIL (Figma 206:7810, Dr Brighten): the founder letter as an email card: "To:" chip, an ink envelope badge,
// "Subject:" line, the letter, a bold closing line, signature. Text-led emails (W2 / W8 / founder sends).
export function letterEmail(ctx, s) {
  const k = ctx.k;
  const paras = (s.paragraphs || []).filter(Boolean);
  if (!paras.length) return '';
  const subject = String(s.subject || s.heading_html || s.heading || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  const r = rad(k, 14);
  const env = `<div style="width:76px;height:76px;border-radius:999px;background:${k.ink};text-align:center;line-height:76px;"><svg width="34" height="26" viewBox="0 0 34 26" style="display:inline-block;vertical-align:middle;"><rect x="1.5" y="1.5" width="31" height="23" rx="2" fill="none" stroke="${k.paper}" stroke-width="2.4"/><path d="M2 3l15 11L32 3" fill="none" stroke="${k.paper}" stroke-width="2.4"/></svg></div>`;
  const line = `<div style="height:1px;background:${k.ink};opacity:.18;font-size:0;line-height:0;">&nbsp;</div>`;
  const sign = [s.sign_name, s.sign_role].filter(Boolean);
  return `<tr><td align="center" class="px" data-sec="letter" data-layout="T-EMAIL" style="background:${s.bg || k.sand};padding:40px 34px 44px;">
    ${k.logo ? `<img class="logo" src="${A(ctx, k.logo)}" alt="${txt(k.brand)}" data-logo-bg="${s.bg || k.sand}" style="height:60px;width:auto;max-width:260px;margin:0 auto 26px;">` : ''}
    <table role="presentation" class="x-mail-card" width="532" style="width:100%;max-width:532px;margin:0 auto;background:${k.cardBg || '#FFFFFF'};border-radius:${r}px;"><tr><td class="x-mail" align="left" style="padding:26px 30px 30px;">
      <table role="presentation" width="100%"><tr><td valign="bottom" align="left" style="padding-bottom:14px;"><span class="sans" style="font-size:14px;opacity:.6;margin-right:8px;">To:</span><span class="sans" style="display:inline-block;background:${k.ink};color:${k.paper};border-radius:999px;font-size:13px;padding:6px 14px;">You</span></td><td width="80" align="right" valign="top">${env}</td></tr></table>
      ${line}<div class="sans" style="font-size:15px;padding:12px 0;"><span style="opacity:.6;">Subject:</span> <b>${txt(subject || 'A note for you')}</b></div>${line}
      <div style="padding-top:20px;">
      ${s.greeting ? `<p class="letter" style="line-height:1.6;margin:0 0 14px;">${txt(s.greeting)}</p>` : ''}
      ${paras.map((p) => `<p class="letter" data-fit="body" style="line-height:1.6;margin:0 0 14px;">${txt(p)}</p>`).join('')}
      ${sign.length ? `<p class="sans" style="font-size:16px;line-height:1.5;margin:18px 0 0;"><b>With care,</b><br>${sign.map(txt).join(', ')}</p>` : ''}</div>
    </td></tr></table>${spacer(30)}${button(ctx, s.cta, s.href)}</td></tr>`;
}

// ---------- dividers (t400u): checkerboard strip and torn paper edge (Capital Farms / Forest Ink / Bronze Snake refs), and a
// repeated-text tape strip for sale moments. Flat brands get checker / block / rule; organic brands get torn / wave.
export function checkerDivider(from, to, k) {
  const a = [k.ink, k.dominant, k.deep].find((c) => c && /^#[0-9a-f]{6}$/i.test(c) && cratio(c, to) >= 1.5) || k.ink;
  const w = 15; // two rows of 15px squares; a repeating pattern so it fits any width (phones included)
  return `<tr><td data-sec="transition" data-transition="checker" style="line-height:0;font-size:0;background:${to};padding:0;"><div style="height:${w * 2}px;background-color:${to};background-image:conic-gradient(${a} 25%, transparent 0 50%, ${a} 0 75%, transparent 0);background-size:${w * 2}px ${w * 2}px;">&nbsp;</div></td></tr>`;
}
export function tornDivider(from, to) {
  const h = 34; let p = `M0,0 L600,0 L600,${h * 0.45}`; let x = 600; let seed = 7;
  const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  while (x > 0) { x -= 8 + rnd() * 18; p += ` L${Math.max(0, x).toFixed(1)},${(h * (0.25 + rnd() * 0.6)).toFixed(1)}`; }
  p += ` L0,${h * 0.5} Z`;
  return `<tr><td data-sec="transition" data-transition="torn" style="line-height:0;font-size:0;background:${to};"><svg class="fluid motif" width="600" height="${h}" viewBox="0 0 600 ${h}" preserveAspectRatio="none" style="display:block;width:600px;height:${h}px;background:${to};"><path d="${p}" fill="${from}"/></svg></td></tr>`;
}
export function tapeDivider(from, to, k, text) {
  const t = String(text || k.brand || '').replace(/<[^>]*>/g, '').trim().slice(0, 24) || 'New';
  const band = [k.dominant, k.pop, k.ink].find((c) => c && /^#[0-9a-f]{6}$/i.test(c) && cratio(c, to) >= 1.4) || k.ink;
  const fg = best(band, [k.paper, k.ink, '#FFFFFF', '#111111']);
  const run = Array.from({ length: 8 }, () => esc(t)).join(' &nbsp;&middot;&nbsp; ');
  return `<tr><td data-sec="transition" data-transition="tape" style="background:linear-gradient(180deg,${from} 50%,${to} 50%);padding:22px 0;overflow:hidden;line-height:0;font-size:0;"><div style="transform:rotate(-2.5deg);margin:0 -20px;background:${band};color:${fg};white-space:nowrap;overflow:hidden;padding:9px 0 8px;line-height:1.2;" class="caps"><span style="font-size:12px;letter-spacing:.16em;">${run}</span></div></td></tr>`;
}

// ---------- C-STAGE (t400u test, Graza tactile refs: textured brand ground with big real product cut-outs): a designed
// backdrop (photo texture or brand gradient) with up to 2 transparent product cut-outs layered at slight angles, small
// tape-label tags naming each product, heading above, one button. Cut-outs must be the real products (kit or real photos).
export function cutoutStage(ctx, s) {
  const k = ctx.k;
  const cuts = (s.cutouts || []).filter((c) => c && c.image).slice(0, 2);
  if (!cuts.length) return '';
  const fg = s.fg || k.ink;
  const bgImg = s.backdrop ? `background-image:url('${A(ctx, s.backdrop)}');background-size:cover;background-position:${s.backdrop_pos || 'center'};` : '';
  const tape = (label, rot) => `<span class="caps" style="display:inline-block;background:${s.tape || 'rgba(255,255,255,.78)'};color:${k.ink};font-size:11px;letter-spacing:.14em;padding:7px 14px;transform:rotate(${rot}deg);border-left:3px solid ${k.ink};">${txt(label)}</span>`;
  const one = cuts.length === 1;
  const place = one
    ? [{ w: 360, h: 320, l: 90, t: 0, r: -3 }]
    : [{ w: 290, h: 300, l: 30, t: 0, r: -5 }, { w: 220, h: 210, l: 300, t: 130, r: 5 }];
  const stageH = one ? 380 : 400;
  const imgs = cuts.map((c, i) => { const p = place[i]; return `<div class="x-cut" style="position:absolute;left:${p.l}px;top:${p.t}px;width:${p.w}px;transform:rotate(${p.r}deg);"><img src="${A(ctx, c.image)}" alt="${txt(c.name || '')}" style="display:block;max-width:100%;max-height:${p.h}px;width:auto;height:auto;margin:0 auto;">${c.name ? `<div style="text-align:${i ? 'right' : 'left'};margin-top:-6px;">${tape(c.name, i ? 3 : -2)}</div>` : ''}</div>`; }).join('');
  return `<tr><td align="center" class="px" data-sec="spotlight" data-layout="C-STAGE" style="background-color:${s.bg || k.sand};${bgImg}color:${fg};padding:46px 30px 48px;">
    ${s.kicker ? `<div class="caps kicker" style="margin-bottom:12px;color:${fg};">${txt(s.kicker)}</div>` : ''}<h2 class="h2" data-fit="heading" style="color:${fg};margin-bottom:${s.body ? 12 : 26}px;">${s.heading_html || txt(s.heading)}</h2>
    ${s.body ? `<p class="body" style="max-width:420px;margin:0 auto 26px;color:${fg};">${txt(s.body)}</p>` : ''}
    <div class="x-stage" style="position:relative;width:540px;height:${stageH}px;margin:0 auto;">${imgs}</div>
    ${spacer(26)}${button(ctx, s.cta, s.href, { on: s.button_on || s.bg || k.sand })}</td></tr>`;
}
