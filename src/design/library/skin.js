// t62 (the owner: "not flat uniform boxes"): the brand's visual system from the upfront art plan (art-director.js visual tokens)
// is applied to every card-like element of an assembled email: product tiles, body cards, step cards, review cards, framed
// hero cards. A sharp editorial brand (bordered, 0-4px) and a warm organic brand (soft shadow, 16-20px, tonal ground) get
// genuinely different corners, edges and surface depth. No art plan -> the email is left exactly as the templates built it.
export const SKIN_CARD_RE = /(?:^|\s)(tile|z-card|y-card|y-qcard|y-card-wrap|x-offset-card|x-mail-card|step-card|hero-frame|rv-card|y-box)(?:\s|$)/;
const HEX = /^#[0-9a-f]{6}$/i;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => (HEX.test(a) && HEX.test(b) ? hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t)) : a);
const lum = (h) => { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

export const BUTTON_RADIUS = { pill: 999, rounded: 10, sharp: 0 };
export const buttonRadius = (k) => (k && BUTTON_RADIUS[k.buttonShape] !== undefined ? BUTTON_RADIUS[k.buttonShape] : null);
export function skinFor(k) {
  if (!k || !k.cardStyle) return null;
  const card = ['flat', 'bordered', 'soft-shadow'].includes(k.cardStyle) ? k.cardStyle : 'soft-shadow';
  const radius = Number.isFinite(+k.cardRadius) ? Math.max(0, Math.min(24, Math.round(+k.cardRadius))) : 12;
  const surface = ['solid', 'tonal', 'gradient'].includes(k.cardSurface) ? k.cardSurface : 'tonal';
  const ink = HEX.test(k.ink || '') ? k.ink : '#1A1A1A';
  const accent = [k.displayAccent, k.pop, k.dominant, ink].find((c) => c && HEX.test(c));
  return { card, radius, surface, ink, accent };
}

// the inline style a card gets: radius + edge (border or layered shadow) + surface (tonal top accent or soft gradient ground)
export function skinStyle(sk, { tile = false, bg = null, edged = false } = {}) {
  let st = `border-radius:${sk.radius}px;`;
  if (tile) st += 'overflow:hidden;';
  if (sk.card === 'bordered') st += 'box-shadow:none;'; // t474u: bordered card style never draws an outline
  else if (sk.card === 'soft-shadow') st += `box-shadow:0 14px 30px rgba(0,0,0,.09),0 2px 6px rgba(0,0,0,.06);`;
  else st += 'box-shadow:none;';
  if (!tile && !edged && sk.surface === 'tonal') st = st.replace(/box-shadow:([^;]*);/, (m, v) => `box-shadow:inset 0 4px 0 ${sk.accent}${v === 'none' ? '' : ',' + v};`);
  if (!tile && sk.surface === 'gradient' && bg && HEX.test(bg)) st += `background-image:linear-gradient(165deg,${bg} 0%,${mix(bg, lum(bg) > 0.5 ? sk.accent : '#FFFFFF', 0.08)} 100%);`;
  return st;
}

// t64r3: every CTA button (class btn) takes the brand's button shape: pill 999px, rounded 10px, sharp 0px
export function applyButtonShape(html, k) {
  const br = buttonRadius(k);
  if (br === null) return html;
  return html.replace(/<a\b([^>]*\bclass="[^"]*\bbtn\b[^"]*"[^>]*)>/g, (m, attrs) => {
    const sm = attrs.match(/\bstyle="([^"]*)"/);
    if (!sm) return m;
    const st = sm[1].replace(/border-radius:[^;"]*;?/g, '').replace(/;?\s*$/, ';') + `border-radius:${br}px;`;
    return `<a${attrs.replace(sm[0], `style="${st}"`)} data-btn="${k.buttonShape}">`;
  });
}
export function applySkin(html, k) {
  html = applyButtonShape(html, k);
  const sk = skinFor(k);
  if (!sk) return html;
  let n = 0;
  const out = html.replace(/<(div|td|table)\b([^>]*)>/g, (m, tag, attrs) => {
    const cm = attrs.match(/\bclass="([^"]*)"/);
    if (!cm || !SKIN_CARD_RE.test(cm[1]) || /data-skin=/.test(attrs)) return m;
    const tile = /(?:^|\s)tile(?:\s|$)/.test(cm[1]);
    const sm = attrs.match(/\bstyle="([^"]*)"/);
    let st = sm ? sm[1] : '';
    const bgm = st.match(/background(?:-color)?:\s*(#[0-9a-fA-F]{6})/);
    st = st.replace(/border-radius:[^;"]*;?/g, '').replace(/box-shadow:[^;"]*;?/g, '');
    if (sk.card === 'bordered') st = st.replace(/(^|;)\s*border:[^;"]*;?/g, '$1');
    const edged = !tile && sk.card !== 'bordered' && /(?:^|;)\s*border:/.test(st); // t471u: a card that draws its own border takes no inset top accent (its curve never lined up with the border)
    st = st.replace(/;?\s*$/, st.trim() ? ';' : '') + skinStyle(sk, { tile, bg: bgm ? bgm[1] : null, edged });
    n++;
    const na = sm ? attrs.replace(sm[0], `style="${st}"`) : `${attrs} style="${st}"`;
    return `<${tag}${na} data-skin="${sk.card}-${sk.radius}-${sk.surface}">`;
  });
  return n ? out.replace('<table role="presentation" class="email"', `<table role="presentation" data-skin-cards="${n}" class="email"`) : out;
}
