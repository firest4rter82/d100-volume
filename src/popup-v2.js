import { usableLogo } from './logo-guard.js';
// Full-card 4-step mobile pop-up. The card IS the pop-up: no website chrome, no modal, no ×.
// Works for any brand from its scraped palette, fonts, logo, products, and offer.
import { esc, lum, parseColor, contrast } from './util.js';
import { normColors } from './palette.js';
import { brandPalette, ctaColors as paletteCta } from './brand-palette.js';

// Step 1 question stays on one line: long AI questions shrink to fit (mono ~0.6em/char), very long ones wrap.
function qFit(q) {
  const n = String(q || '').length;
  if (n <= 36) return '';
  const px = Math.floor(400 / (n * 0.6));
  return px >= 13 ? ` style="font-size:${px}px"` : ' style="font-size:15px;white-space:normal;max-width:92%;margin-left:auto;margin-right:auto"';
}
export const POPUP_W = 450;
export const POPUP_H = 720;

function fontStack(family) { return "'" + String(family || 'Georgia').replace(/'/g, '') + "'"; }
function rgba(hex, a) {
  const c = parseColor(hex);
  if (!c) return `color-mix(in srgb, ${hex || '#000'} ${Math.round((a || 0) * 100)}%, transparent)`;
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}
function fontFamilyOf(f) { return !f ? '' : (typeof f === 'string' ? f : (f.family || f.source_family || '')); }

// t57 v242 (the owner t483u): ONE shared offer wording for the pop-up and every email (tokens.js offerBits -> w1.js -> these).
// A truly absent value reads "Unlock your welcome offer" / "Claim My Offer" / "your welcome code" - never "an offer", "My My Offer",
// "MY AN OFFER".
// legacy offer objects ({ amount: '15% off' } / headline / phrase) carry the value only as text: read it from there
function offerNorm(offer = {}) {
  if (!offer || offer.absent === true || offer.pct || (offer.type === 'dollar' && offer.value !== '' && offer.value != null)) return offer || {};
  const txt = [offer.amount, offer.reveal, offer.headline, offer.phrase].filter(Boolean).join(' ');
  let m = txt.match(/(\d{1,2})\s*%/);
  if (m) return { ...offer, pct: m[1] };
  m = txt.match(/\$\s*(\d+(?:\.\d+)?)/);
  if (m) return { ...offer, type: 'dollar', value: m[1] };
  return offer;
}
export function offerAbsent(offer0 = {}) {
  const offer = offerNorm(offer0);
  if (offer.absent === true) return true;
  if (offer.pct) return false;
  if (offer.type === 'dollar') return offer.value === '' || offer.value == null;
  if (offer.type === 'gift' || offer.type === 'mystery') return false;
  return true;
}
export function offerWords(offer0 = {}) {
  const offer = offerNorm(offer0);
  const absent = offerAbsent(offer);
  let amount;
  if (absent) amount = 'YOUR WELCOME OFFER';
  else if (offer.type === 'dollar') amount = `$${offer.value} OFF`;
  else if (offer.pct) amount = `${offer.pct}% OFF`;
  else if (offer.type === 'gift') amount = String(offer.gift_label || offer.phrase || 'A FREE GIFT').toUpperCase();
  else amount = 'A MYSTERY DISCOUNT';
  const ctaOff = absent ? 'Offer' : offer.pct ? `${offer.pct}% Off` : offer.type === 'dollar' ? `$${offer.value} Off` : offer.type === 'gift' ? 'Gift' : 'Discount';
  return {
    absent, amount, ctaOff,
    kicker0: absent ? 'Unlock' : "You've Got",
    kicker1: absent ? 'Claim' : 'Take My',
    takeCta: absent ? 'Claim My Offer' : `Take My ${ctaOff}`,
    activateSub: absent ? 'with texts to unlock your welcome offer' : `with texts to activate your ${amount}`,
    activateCta: absent ? 'Claim My Offer' : `Activate My ${ctaOff}`,
    codeLine: absent ? 'Then check your email for your welcome code' : `Then check your email for your ${amount} code`,
    shopCta: absent ? 'Claim My Offer' : `Shop ${ctaOff}`,
  };
}
export function offerAmount(offer = {}) { return offerWords(offer).amount; }
export function offerCta(offer0 = {}) {
  const offer = offerNorm(offer0);
  const w = offerWords(offer);
  if (w.absent) return 'My Offer'; // legacy callers prefix "Take My" / "Shop": use offerWords().takeCta / shopCta instead
  if (offer.type === 'gift') return 'My Gift';
  return w.ctaOff;
}

function isSerif(name) {
  return /garamond|serif|georgia|times|baskerville|caslon|didot|bodoni|freight|recoleta|canela|playfair|cormorant|newsreader|fraunces|editorial|saol|austin|minion|palatino|sabon|kepler|albra|sectra|ivy|gt super|itc /i.test(String(name || ''));
}
function ctaColors(colors) {
  const ink = colors.fg;
  const inkC = parseColor(ink) || [60, 66, 46];
  const candidates = [colors.accent, colors.primary, colors.pop].filter(Boolean);
  for (const hex of candidates) {
    const c = parseColor(hex);
    if (c && lum(c) > 0.35 && contrast(c, inkC) >= 4.5) return { bg: hex, fg: ink };
  }
  const primary = colors.primary || '#1a1a1a';
  const p = parseColor(primary) || [26, 26, 26];
  const onP = parseColor(colors.on_primary);
  if (onP && contrast(p, onP) >= 4.5) return { bg: primary, fg: colors.on_primary };
  return { bg: primary, fg: lum(p) > 0.45 ? '#1a1a1a' : '#ffffff' };
}

function googleHref(families) {
  const uniq = [...new Set(families.filter(Boolean))];
  if (!uniq.length) return '';
  const q = uniq.map(f => 'family=' + encodeURIComponent(f).replace(/%20/g, '+') + ':ital,wght@0,400;0,500;0,600;0,700;1,400').join('&');
  return `https://fonts.googleapis.com/css2?${q}&display=swap`;
}

function faces(t) {
  const custom = t.popup_fonts || {};
  const named = [fontFamilyOf(t.fonts?.display), fontFamilyOf(t.fonts?.heading), fontFamilyOf(t.fonts?.body)].filter(Boolean);
  const display = named.find(isSerif) || 'Cormorant Garamond';
  const ui = named.find(n => !isSerif(n)) || fontFamilyOf(t.fonts?.ui) || 'Hanken Grotesk';
  const mono = 'IBM Plex Mono';
  const abs = (u) => !u ? '' : u;
  const face = (name, url, weight = 400) => url
    ? `@font-face{font-family:${JSON.stringify(name)};font-weight:${weight};font-style:normal;src:url(${JSON.stringify(abs(url))}) format("woff2");font-display:swap}`
    : '';
  const customCss = [
    face('Popup Display', custom.display, 400),
    face('Popup Display', custom.display_bold || custom.display, 700),
    face('Popup Mono', custom.mono, 400),
    face('Popup Mono', custom.mono_medium || custom.mono, 500),
    face('Popup UI', custom.ui, 700),
  ].join('');
  return {
    display: custom.display ? 'Popup Display' : display,
    mono: custom.mono ? 'Popup Mono' : mono,
    ui: custom.ui ? 'Popup UI' : ui,
    href: custom.display && custom.mono ? '' : googleHref([display, ui, mono]),
    customCss,
  };
}

function safeAbs(abs, u) {
  if (typeof u !== 'string' || !u) return '';
  return abs ? abs(u) : u;
}
function productSrc(p, abs) {
  if (!p) return '';
  if (typeof p.cutout === 'string' && p.cutout) return safeAbs(abs, p.cutout);
  return safeAbs(abs, p.image);
}
const PACK_RE = /\b(set|duo|trio|bundle|pack|kit|collection|3[- ]?pack|value[- ]?pack|full[- ]?size)\b/i;
function isPackProduct(p) {
  return !!(p && PACK_RE.test(`${p.title || ''} ${p.handle || ''} ${p.type || ''} ${p.image || ''}`));
}
function cornerProducts(t, abs) {
  const preset = (t.popup_cutouts || []).filter(u => typeof u === 'string' && u).map(u => safeAbs(abs, u));
  // Preset cutouts (Graza-style) keep the 17% CSS and are not resized.
  if (preset.length) return { left: { src: preset[0], ready: true, preset: true }, right: { src: preset[1] || preset[0], ready: true, preset: true } };
  const prods = (t.products || []).filter(p => !p.hidden && (p.image || typeof p.cutout === 'string'));
  const cut = prods.filter(p => p.cutout === true || typeof p.cutout === 'string');
  const singles = (cut.length ? cut : prods).filter(p => !isPackProduct(p));
  const pool = singles.length ? singles : (cut.length ? cut : prods);
  const pick = (p) => p && productSrc(p, abs) ? { src: productSrc(p, abs), ready: typeof p.cutout === 'string' } : null;
  // two different singles, never the same pack photo in both corners
  const left = pick(pool[0]);
  const right = pick(pool.find((p, i) => i > 0 && productSrc(p, abs) !== (left && left.src)) || pool[1] || null);
  return { left, right };
}

function copyOf(t, step, offer) {
  const amt = offerAmount(offer);
  const ow = offerWords(offer);
  const brand = t.name || 'us';
  const slots = Array.isArray(t._copy?.popup) ? t._copy.popup : [];
  const c = slots[step] || {};
  const defaults = [
    {
      kicker: ow.kicker0,
      question: c.question || `What brings you to ${brand}?`,
      answers: (c.answers && c.answers.length ? c.answers : ['Just browsing', "I'm looking for a gift", "I'm ready to buy"]).slice(0, 3),
      optout: "No thanks, I'd rather pay full price",
    },
    {
      kicker: ow.kicker1,
      sub: c.sub || 'Tell us where to send your discount',
      field: c.field || 'Your email address',
      cta: c.cta || ow.takeCta,
      optout: "No thanks, I'd rather pay full price",
    },
    {
      headline: c.headline || 'Finish Signing Up',
      sub: c.sub || ow.activateSub,
      cta: c.cta || ow.activateCta,
      legal: c.legal || `By tapping Activate, you agree to receive recurring automated marketing texts from ${brand} at the number provided. Msg & data rates may apply. Reply STOP to cancel, HELP for help. Consent is not a condition of purchase.`,
      optout: "No thanks, I'd rather pay full price",
    },
    {
      kicker: "You're In",
      headline: c.headline || 'Reply “Y”',
      sub: c.sub || 'To our text to activate your discount',
      sub2: c.sub2 || ow.codeLine,
      cta: c.cta || 'Shop Now',
      optout: 'Close form',
    },
  ];
  return { ...defaults[step], ...Object.fromEntries(Object.entries(c).filter(([, v]) => v != null && v !== '')) };
}

function stepInner(t, step, offer, f) {
  const c = copyOf(t, step, offer);
  const amt = offerAmount(offer);
  const logo = t.logo
    ? `<img class="logo" src="${esc(t.logo)}" alt="${esc(t.name)}">`
    : `<div class="logo-word">${esc(t.name)}</div>`;
  const opt = `<button class="optout" type="button">${esc(c.optout)}</button>`;
  if (step === 0) {
    const answers = (c.answers || []).slice(0, 3).map(a => `<button type="button">${esc(a)}</button>`).join('');
    return `${logo}<div class="kicker">${esc(c.kicker)}</div><h1 class="offer${amt.length>12?" offer-xs":amt.length>8?" offer-sm":""}">${esc(amt)}</h1><p class="q"${qFit(c.question)}>${esc(c.question)}</p><div class="answers">${answers}</div>${opt}`;
  }
  if (step === 1) {
    return `${logo}<div class="kicker">${esc(c.kicker)}</div><h1 class="offer${amt.length>12?" offer-xs":amt.length>8?" offer-sm":""}">${esc(amt)}</h1><p class="sub">${esc(c.sub)}</p><div class="field"><span class="ph">${esc(c.field)}</span></div><button class="cta" type="button">${esc(c.cta)}</button>${opt}`;
  }
  if (step === 2) {
    return `${logo}<h1 class="display">${esc(c.headline)}</h1><p class="sub">${esc(c.sub)}</p><div class="field"><span class="flag" aria-hidden="true">🇺🇸</span><span class="prefix">+1</span><span class="ph">Phone number</span></div><button class="cta" type="button">${esc(c.cta)}</button><p class="legal">${esc(c.legal)}</p>${opt}`;
  }
  return `${logo}<div class="kicker">${esc(c.kicker)}</div><h1 class="offer">${esc(c.headline)}</h1><p class="sub-wrap"><span>${esc(c.sub)}</span><span>${esc(c.sub2)}</span></p><button class="cta" type="button">${esc(c.cta)}</button>${opt}`;
}

function css(t, f, cta) {
  const ink = t.colors.fg;
  const cream = t.colors.canvas || t.colors.bg || '#F7F3EA';
  const paper = t.colors.bg || '#FFFbf3';
  const pop = t.colors.accent || t.colors.primary;
  const muted = t.colors.muted;
  return `
*{box-sizing:border-box;margin:0;padding:0}
html,body{margin:0;padding:0;background:${cream};color:${ink}}
body{width:${POPUP_W}px;height:${POPUP_H}px;overflow:hidden}
.shell{
  position:relative;width:${POPUP_W}px;height:${POPUP_H}px;overflow:hidden;color:${ink};
  background:
    radial-gradient(circle 280px at 8% 8%, ${rgba(pop, .14)} 0%, ${rgba(ink, .05)} 45%, transparent 100%),
    radial-gradient(circle 260px at 95% 12%, ${rgba(pop, .10)} 0%, transparent 100%),
    radial-gradient(circle 280px at 92% 92%, ${rgba(pop, .11)} 0%, ${rgba(ink, .05)} 45%, transparent 100%),
    radial-gradient(ellipse 120% 80% at 50% 38%, ${paper} 0%, ${cream} 70%, color-mix(in srgb, ${ink} 4%, ${cream}) 100%);
}
.prod{position:absolute;z-index:2;pointer-events:none;height:auto;object-fit:contain;mix-blend-mode:multiply;filter:drop-shadow(0 12px 20px ${rgba(ink, .18)})}
.prod[data-cutout="1"]{mix-blend-mode:normal}
.prod-drizzle{left:-6%;top:8px;width:17%;transform:rotate(-14deg)}
.prod-sizzle{right:-8%;bottom:-6%;width:17%;transform:rotate(11deg)}
.step{position:relative;z-index:4;height:100%;padding:112px 40px 84px;display:flex;flex-direction:column;align-items:center;text-align:center}
.step-3{padding:104px 40px 80px}
.logo{height:28px;width:auto;display:block;margin:0 auto 20px}
.logo-word{font-family:${fontStack(f.display)},serif;font-size:28px;letter-spacing:.04em;margin:0 auto 24px;line-height:1}
.kicker{font-family:${fontStack(f.mono)},ui-monospace,monospace;font-weight:500;font-size:19px;letter-spacing:.16em;text-transform:uppercase;color:${ink};margin:0 0 8px;white-space:nowrap}
.offer,.display{font-family:${fontStack(f.display)},Georgia,serif;font-weight:700;font-synthesis:weight;-webkit-text-stroke:.7px currentColor;paint-order:stroke fill;line-height:.9;letter-spacing:-.03em;color:${ink};margin:0 0 20px;position:relative;display:inline-block;white-space:nowrap}
.offer{font-size:88px;z-index:0}
.offer-sm{font-size:72px}
.offer-xs{font-size:58px}
.display{font-size:52px;margin:0 0 14px}
.offer::after{content:"";position:absolute;left:12%;right:12%;top:64%;height:22%;background:${rgba(pop, .22)};border-radius:3px;z-index:-1}
.q,.sub{font-family:${fontStack(f.mono)},ui-monospace,monospace;font-weight:400;font-size:18px;line-height:1.35;color:${ink};margin:0 0 26px;max-width:none;white-space:nowrap}
.step-3 .sub{margin-bottom:18px;font-size:17px}
.sub-wrap{font-family:${fontStack(f.mono)},ui-monospace,monospace;font-weight:400;font-size:15.5px;line-height:1.45;color:${ink};margin:0 0 26px;display:flex;flex-direction:column;align-items:center;gap:5px}
.sub-wrap span{white-space:nowrap;display:block}
.answers{width:100%;display:flex;flex-direction:column;gap:12px}
.answers button{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;appearance:none;-webkit-appearance:none;width:100%;min-height:52px;padding:13px 20px;border:0;border-radius:100px;background:${cta.bg};color:${cta.fg};font-family:${fontStack(f.ui)},${fontStack(f.mono)},system-ui,sans-serif;font-weight:700;font-size:17px;line-height:1.25;letter-spacing:.01em;text-align:center;cursor:default;box-shadow:0 2px 0 ${rgba(ink, .14)}}
.field{width:100%;min-height:54px;padding:0 16px;border:1.5px solid ${ink};border-radius:100px;background:${rgba(paper, .96)};display:flex;align-items:center;gap:10px;text-align:left;color:${muted};font-family:${fontStack(f.mono)},ui-monospace,monospace;font-weight:400;font-size:16px}
.field .flag{font-size:18px;line-height:1;flex:none}
.field .prefix{color:${ink};flex:none;padding-right:10px;border-right:1px solid ${rgba(ink, .28)}}
.field .ph{color:${muted}}
.cta{appearance:none;-webkit-appearance:none;width:100%;min-height:56px;margin-top:12px;padding:16px 18px;border:0;border-radius:100px;background:${cta.bg};color:${cta.fg};font-family:${fontStack(f.ui)},${fontStack(f.mono)},system-ui,sans-serif;font-weight:700;font-size:18px;letter-spacing:.02em;cursor:default;box-shadow:0 1px 0 ${rgba(ink, .06)}}
.legal{margin:12px 0 0;font-family:${fontStack(f.mono)},ui-monospace,monospace;font-weight:400;font-size:11px;line-height:1.45;color:${muted};max-width:36em;text-wrap:pretty}
.optout{appearance:none;border:0;background:transparent;margin-top:auto;padding:16px 8px 0;font-family:${fontStack(f.mono)},ui-monospace,monospace;font-weight:400;font-size:13.5px;line-height:1.4;color:${muted};text-decoration:underline;text-underline-offset:3px;cursor:default;white-space:nowrap}
`;
}

const CUTOUT_JS = `window.__popupReady=(async function(){
  try{if(document.fonts&&document.fonts.ready)await document.fonts.ready}catch(e){}
  await Promise.all([...document.images].map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r})));
  const SHELL=document.querySelector('.shell')||document.body;
  const SCALE=Math.max(1,Math.min(1.6,parseFloat(SHELL.dataset.scale||'1')||1)),PULL=SHELL.dataset.pull==='1';
  const CARD_W=450,CARD_H=720,TARGET_H=0.30*SCALE,MIN_H=0.24,MIN_W=0.14,MAX_W=32;
  function placeLive(img){
    // Pull the product body onto the card. Preset Graza cutouts never reach here.
    if(img.classList.contains('prod-drizzle')){img.style.left=PULL?'1%':'-2%';img.style.top=PULL?'6px':'0px'}
    if(img.classList.contains('prod-sizzle')){img.style.right=PULL?'1%':'-3%';img.style.bottom=PULL?'6px':'0'}
    if(PULL)img.style.opacity='1';
    img.style.mixBlendMode='normal';
  }
  function sizeToGraza(img,a){
    // Match Graza's on-canvas height (~30% of the card). width% = 30% * cardH * aspect / cardW.
    var wp=TARGET_H*CARD_H*(a||0.4)/CARD_W*100;
    wp=Math.max(17,Math.min(Math.min(MAX_W,28*SCALE),wp));
    img.style.width=wp.toFixed(1)+'%';
    placeLive(img);
  }
  async function punch(img){
    if(!img||!img.naturalWidth)return;
    if(img.dataset.preset==='1')return;
    if(img.dataset.cutout==='1'){sizeToGraza(img,img.naturalWidth/img.naturalHeight);return}
    const w=img.naturalWidth,h=img.naturalHeight;
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    try{ctx.drawImage(img,0,0);var pix=ctx.getImageData(0,0,w,h)}catch(e){sizeToGraza(img,w/h);return}
    const d=pix.data;
    const at=(x,y)=>((Math.max(0,Math.min(h-1,y))*w+Math.max(0,Math.min(w-1,x)))*4);
    const corners=[[2,2],[w-3,2],[2,h-3],[w-3,h-3]].map(([x,y])=>{const i=at(x,y);return[d[i],d[i+1],d[i+2],d[i+3]]});
    if(corners.every(p=>p[3]<8)){sizeToGraza(img,w/h);img.dataset.cutout='1';return}
    const bg=corners.reduce((a,p)=>[a[0]+p[0]/4,a[1]+p[1]/4,a[2]+p[2]/4],[0,0,0]);
    const lum=(p)=>0.2126*p[0]+0.7152*p[1]+0.0722*p[2];
    if(lum(bg)<160){sizeToGraza(img,w/h);img.dataset.cutout='1';return}
    const dist=(i)=>Math.hypot(d[i]-bg[0],d[i+1]-bg[1],d[i+2]-bg[2]);
    const chroma=(i)=>Math.max(d[i],d[i+1],d[i+2])-Math.min(d[i],d[i+1],d[i+2]);
    const seen=new Uint8Array(w*h);const q=[];
    // gradient-aware flood: studio floors and soft shadows drift slowly, product edges jump
    const L=(i)=>0.2126*d[i]+0.7152*d[i+1]+0.0722*d[i+2];
    const ok=(i)=>chroma(i)<44&&L(i)>130;
    const seed=(x,y)=>{const k=y*w+x;const i=k*4;if(!seen[k]&&ok(i)&&dist(i)<70){seen[k]=1;q.push(k)}};
    for(let x=0;x<w;x++){seed(x,0);seed(x,h-1)}for(let y=0;y<h;y++){seed(0,y);seed(w-1,y)}
    const step=(k,x,y)=>{if(x<0||y<0||x>=w||y>=h)return;const n=y*w+x;if(seen[n])return;const i=n*4,j=k*4;
      if(ok(i)&&Math.hypot(d[i]-d[j],d[i+1]-d[j+1],d[i+2]-d[j+2])<9){seen[n]=1;q.push(n)}};
    for(let n=0;n<q.length;n++){const k=q[n],x=k%w,y=(k-x)/w;step(k,x-1,y);step(k,x+1,y);step(k,x,y-1);step(k,x,y+1)}
    for(let k=0;k<seen.length;k++)if(seen[k])d[k*4+3]=0;
    ctx.putImageData(pix,0,0);
    // trim the transparent padding so the corner width is the product itself, not its studio margin
    let x0=w,y0=h,x1=-1,y1=-1;
    for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){if(d[(y*w+x)*4+3]>16){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}
    let out=c,a=w/h;
    if(x1>x0&&y1>y0&&((x1-x0)*(y1-y0))<w*h*0.85){const tw=x1-x0+2,th=y1-y0+2;out=document.createElement('canvas');out.width=tw;out.height=th;out.getContext('2d').drawImage(c,x0,y0,tw,th,0,0,tw,th);a=tw/th}
    sizeToGraza(img,a);
    img.src=out.toDataURL('image/png');
    img.dataset.cutout='1';
    await new Promise(r=>{img.onload=img.onerror=r});
  }
  for(const img of document.querySelectorAll('img.prod')){try{await punch(img)}catch(e){}}
  // Auto-fix: if a live (non-preset) corner is still shorter than Graza's 24% floor, bump width once.
  function measure(img){
    const shell=document.querySelector('.shell');if(!shell||!img)return null;
    const cr=shell.getBoundingClientRect(),r=img.getBoundingClientRect();
    const x0=Math.max(r.left,cr.left),y0=Math.max(r.top,cr.top),x1=Math.min(r.right,cr.right),y1=Math.min(r.bottom,cr.bottom);
    const w=Math.max(0,x1-x0),h=Math.max(0,y1-y0);
    const area=Math.max(1,r.width*r.height),cs=getComputedStyle(img);
    return{w_pct:w/cr.width,h_pct:h/cr.height,w,h,missing:false,visible:+(w*h/area).toFixed(3),opacity:+parseFloat(cs.opacity||'1').toFixed(2),loaded:!!img.naturalWidth&&cs.display!=='none'&&cs.visibility!=='hidden'};
  }
  function bump(){
    const qa={};
    for(const [cls,key] of [['prod-drizzle','tl'],['prod-sizzle','br']]){
      const img=document.querySelector('img.'+cls);
      if(!img){qa[key]=SHELL.dataset.corners==='hide'?{hidden:true}:{missing:true};continue}
      if(img.getAttribute('data-preset')==='1'){qa[key]=Object.assign(measure(img)||{missing:true},{preset:true});continue}
      let m=measure(img);
      if(m&&(m.h_pct<MIN_H||m.w_pct<MIN_W)){
        const cur=parseFloat(img.style.width)||17;
        const need=m.h_pct>0?(MIN_H/m.h_pct)*cur:24;
        img.style.width=Math.min(MAX_W,Math.max(cur,need)).toFixed(1)+'%';
        placeLive(img);
        m=measure(img)||m;m.bumped=true;
      }
      qa[key]=m||{missing:true};
    }
    window.__popupQa=qa;
  }
  bump();
})();`;

export function popupHtml(t, abs, step, offer) {
  const idx = step > 0 ? step - 1 : step;
  const theme = {
    ...t,
    name: t.display_name || t.name || 'Brand',
    logo: usableLogo(t) ? abs(t.logo) : '',   // t438u
    products: (t.products || []).map(p => ({ ...p, image: safeAbs(abs, p.image), cutout: typeof p.cutout === 'string' ? safeAbs(abs, p.cutout) : p.cutout })),
    popup_cutouts: (t.popup_cutouts || []).filter(u => typeof u === 'string').map(u => safeAbs(abs, u)),
    popup_fonts: t.popup_fonts ? Object.fromEntries(Object.entries(t.popup_fonts).map(([k, v]) => [k, abs(v)])) : t.popup_fonts,
    colors: (() => {
      const c = normColors(t.colors || {});
      // brand palette lock: pop-ups use the same roles as the emails (paper, deep ink, one pop CTA colour)
      if (t.brand_palette && t.brand_palette.paper && t.brand_palette.deep && !(t.popup_cutouts || []).length) {
        const pal = brandPalette(t); const pc = paletteCta(pal);
        return { primary: pal.primary, on_primary: pc.fg, bg: pal.paper, canvas: pal.paper, fg: pal.deep, muted: c.muted || pal.deep, accent: pc.bg, _ctaFg: pc.fg };
      }
      return {
        primary: c.primary || '#1a1a1a',
        on_primary: c.on_primary || '#ffffff',
        bg: c.bg || '#ffffff',
        canvas: c.canvas || '#f3f1ec',
        fg: c.fg || '#1a1a1a',
        muted: c.muted || c.fg,
        accent: c.accent || c.primary || '#e9d8b4',
      };
    })(),
    fonts: t.fonts || {},
    _copy: t._copy || null,
  };
  // muted: if we only have hex text, mix in CSS
  if (theme.colors.muted === theme.colors.fg || !t.colors?.muted) {
    theme.colors.muted = `color-mix(in srgb, ${theme.colors.fg} 58%, ${theme.colors.canvas})`;
  }
  const f = faces({ ...theme, fonts: t.fonts || {} });
  const cta = theme.colors._ctaFg ? { bg: theme.colors.accent, fg: theme.colors._ctaFg } : ctaColors(theme.colors);
  const plan = t.popup_plan || {};
  const corners = plan.corners === 'hide' ? { left: null, right: null } : cornerProducts(theme, (u) => u);
  const left = corners.left, right = corners.right;
  const img = (cls, p) => p && p.src
    ? `<img class="prod ${cls}" src="${esc(p.src)}" alt="" ${p.ready ? 'data-cutout="1"' : 'crossorigin="anonymous"'}${p.preset ? ' data-preset="1"' : ''}>`
    : '';
  const link = f.href ? `<link rel="stylesheet" href="${esc(f.href)}">` : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=${POPUP_W}">
${link}<style>${f.customCss}${css(theme, f, cta)}</style></head>
<body><div class="shell"${plan.scale ? ` data-scale="${Number(plan.scale)}"` : ''}${plan.pull_in ? ' data-pull="1"' : ''}${plan.corners === 'hide' ? ' data-corners="hide"' : ''}>
  ${img('prod-drizzle', left)}${img('prod-sizzle', right)}
  <main class="step step-${idx + 1}">${stepInner(theme, idx, offer, f)}</main>
</div><script>${CUTOUT_JS}</script></body></html>`;
}
