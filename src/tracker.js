// t382u: client tracker v2. A visit only becomes an 'open' once the page itself has proof of a real person:
// the tab was visible for >= 10s AND trusted (isTrusted) pointer / touch / wheel / key / click input arrived, spread over time,
// with sane screen / viewport numbers. A page that merely loads and runs JS (link previews, scanners, headless renderers)
// never sends anything. Every later event (scroll depth, CTA clicks) carries the same proof snapshot, so the server can check
// each one on its own. Shared by the template (render.js) and by gift() at serve time, which upgrades pages that were
// published with the older tracker (t369u: 5s timer / scroll / click).
export const TRACKER_MARK = 'd100-tracker-v2';
export const OLD_TRACKER_START = '/* ---- tracking: real human views only ----';
export const TRACKER_END = "$$('[data-track]')";
export const TRACKER_JS = String.raw`/* ---- tracking: ${TRACKER_MARK} real human proof only ----
     Never from preview, /demo (iframe or ?demo), a ?preview owner link, an owner-marked device, or an automated browser.
     'open' is sent once per tab after >= 10s of visible time AND trusted human input; the Worker re-checks the proof, the
     network, the page-fetch token and the timing before anything is counted or alerted. */
  const qs=new URLSearchParams(location.search);
  let inFrame=true;try{inFrame=window.self!==window.top}catch(e){}
  const owner=/(?:^|;\s*)agency_owner=/.test(document.cookie);
  const hf=(function(){const f=[];try{
    if(navigator.webdriver)f.push('wd');
    if(!navigator.languages||!navigator.languages.length)f.push('nolang');
    const ua=navigator.userAgent||'';
    if(/Chrome\//.test(ua)&&!/(CriOS|EdgiOS|FxiOS|OPR|Mobile|Android)/.test(ua)&&!window.chrome&&!(navigator.maxTouchPoints>0))f.push('nochrome');
    if(!innerWidth||!innerHeight)f.push('noviewport');
    if(/Headless/i.test(ua))f.push('headlessua');
    try{const c=document.createElement('canvas'),g=c.getContext('webgl')||c.getContext('experimental-webgl');if(g){const x=g.getExtension('WEBGL_debug_renderer_info');const r=x?String(g.getParameter(x.UNMASKED_RENDERER_WEBGL)):'';if(/swiftshader|llvmpipe|software|mesa offscreen/i.test(r))f.push('softgpu')}}catch(e){}
  }catch(e){f.push('err')}return f})();
  const off=D100.preview||!D100.track||inFrame||qs.has('demo')||qs.has('preview')||owner||hf.length>0;
  if(qs.has('preview')){try{history.replaceState(null,'',location.pathname+location.hash)}catch(e){}}
  let vid='';try{vid=localStorage.getItem('d100_vid')||'';if(!vid){vid=[...crypto.getRandomValues(new Uint8Array(12))].map(b=>b.toString(36).padStart(2,'0')).join('').slice(0,20);localStorage.setItem('d100_vid',vid)}}catch(e){vid=''}
  let live=false;const queue=[];
  const ix={move:0,touch:0,wheel:0,key:0,click:0};let lastPos=null,first=0,lastIx=0,shown=0,since=document.visibilityState==='visible'?Date.now():0;
  const mark=()=>{const t=Date.now();if(!first)first=t;lastIx=t};
  const dwell=()=>shown+(since?Date.now()-since:0);
  function snap(){return{dwell:Math.round(dwell()),vs:document.visibilityState,ix:{move:ix.move,touch:Math.min(ix.touch,50),wheel:Math.min(ix.wheel,50),key:Math.min(ix.key,50),click:Math.min(ix.click,50)},span:first?lastIx-first:0,sw:(screen&&screen.width)||0,sh:(screen&&screen.height)||0,iw:innerWidth||0,ih:innerHeight||0,dpr:window.devicePixelRatio||0,tp:navigator.maxTouchPoints||0,tz:(function(){try{return Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){return ''}})(),lang:navigator.language||''}}
  function score(){return Math.min(ix.click,2)*2+Math.min(ix.touch,3)+Math.min(ix.wheel,3)+Math.min(ix.key,2)+(ix.move>=3?2:0)}
  function send(event,extra){
    const body=JSON.stringify(Object.assign({page:D100.page,event,vid,ts:new Date().toISOString(),ref:document.referrer||null,path:location.pathname,wd:!!navigator.webdriver,hf:hf,proof:snap()},extra||{}));
    try{navigator.sendBeacon?navigator.sendBeacon(D100.track,new Blob([body],{type:'application/json'})):fetch(D100.track,{method:'POST',body,keepalive:true,headers:{'content-type':'application/json'}})}catch(e){}
  }
  function track(event,extra){if(off||!vid)return;if(!live){queue.push([event,extra]);return}send(event,extra)}
  function qualify(){
    if(live||off||!vid)return;
    if(!(dwell()>=10000&&score()>=2&&first&&lastIx-first>=1500&&document.visibilityState==='visible'))return;
    live=true;
    const key='d100_open_'+D100.page;
    if(!sessionStorage.getItem(key)){sessionStorage.setItem(key,'1');send('open',{w:innerWidth})}
    queue.splice(0).forEach(([e,x])=>send(e,x));
  }
  if(!off){
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){since=Date.now()}else if(since){shown+=Date.now()-since;since=0}});
    const trusted=(fn)=>(e)=>{if(e&&e.isTrusted)fn(e)};
    addEventListener('pointermove',trusted(e=>{if(e.pointerType==='touch')return;const p=[e.clientX,e.clientY];if(lastPos&&Math.hypot(p[0]-lastPos[0],p[1]-lastPos[1])>=4){ix.move++;mark()}lastPos=p}),{passive:true});
    addEventListener('touchstart',trusted(()=>{ix.touch++;mark()}),{passive:true});
    addEventListener('touchmove',trusted(()=>{ix.touch++;mark()}),{passive:true});
    addEventListener('wheel',trusted(()=>{ix.wheel++;mark()}),{passive:true});
    addEventListener('keydown',trusted(()=>{ix.key++;mark()}));
    addEventListener('pointerdown',trusted(()=>{ix.click++;mark()}),{passive:true});
    const iv=setInterval(()=>{if(live){clearInterval(iv);return}qualify()},500);
  }
  `;
// Replace the tracking block of an already-rendered page with the current tracker (no-op when already current).
export function upgradeTracker(html) {
  const s = String(html || '');
  if (s.includes(TRACKER_MARK)) return s;
  const a = s.indexOf(OLD_TRACKER_START);
  if (a < 0) return s;
  const b = s.indexOf(TRACKER_END, a);
  if (b < 0) return s;
  return s.slice(0, a) + TRACKER_JS + s.slice(b);
}
