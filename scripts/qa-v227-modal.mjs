// t57 v227: viewer X / backdrop / Escape first-tap check on the real Rhode gift page (renderPage) and a stored KV page (outin, patchV226+patchV227 at serve time)
// at 390px phone (touch) and 1000px desktop (mouse). Exits non-zero if anything fails to close on the first tap.
import fs from 'node:fs';
import { renderPage } from '../src/render.js';
import { patchV226, patchV227 } from '../src/viewer-patch.js';
import { withChrome } from './lib/cdp.mjs';
const OUT = process.env.OUT || '/tmp/v227-qa'; fs.mkdirSync(OUT, { recursive: true });
const SRC = process.env.SRC || '/tmp/v226-qa';
const pages = {};
const p = JSON.parse(fs.readFileSync(SRC + '/rhode.json', 'utf8'));
for (const k of ['theme', 'campaigns', 'samples', 'designs', 'copy', 'brand_intel', 'bullets', 'note']) if (typeof p[k] === 'string') { try { p[k] = JSON.parse(p[k]); } catch (e) { } }
fs.writeFileSync(OUT + '/rhode-page.html', renderPage(p, { preview: true }).replace(/(src|data-img)="\/(a|static)\//g, '$1="https://app.yourdomain.com/$2/').replace(/href="\/static\//g, 'href="https://app.yourdomain.com/static/'));
pages.rhode_preview = OUT + '/rhode-page.html';
const stored = fs.readFileSync(SRC + '/outin-stored.html', 'utf8');
const old = stored.indexOf('<dialog') >= 0 ? stored : null;
if (old) {
  fs.writeFileSync(OUT + '/outin-patched.html', patchV227(patchV226(old)).replace(/(src|data-img)="\/(a|static)\//g, '$1="https://outin.yourdomain.com/$2/').replace(/href="\/static\//g, 'href="https://outin.yourdomain.com/static/'));
  pages.outin_stored = OUT + '/outin-patched.html';
} else console.log('# stored fixture has no <dialog>: skipped');
let bad = 0; const res = {};
const chk = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } };
for (const [name, f] of Object.entries(pages)) for (const vp of [{ w: 390, h: 844, mobile: true, tag: 'mobile' }, { w: 1000, h: 900, mobile: false, tag: 'desktop' }]) {
  const tag = name + '-' + vp.tag;
  res[tag] = await withChrome(async (c) => {
    await c.open('file://' + f, vp);
    const S = (e) => c.evalJs(e);
    const o = { rounds: [] };
    chk(await S('!!document.querySelector("#viewer.viewer-wrap .viewer-panel")') && await S('document.querySelector("dialog")===null'), tag + ': viewer-wrap markup, no <dialog>');
    for (let round = 0; round < 4; round++) {
      const pos = await S('(function(){var vis=[].filter.call(document.querySelectorAll(".camp"),function(e){return e.getBoundingClientRect().width>0});var b=vis[' + round + '];if(!b)return null;b.scrollIntoView({block:"center",behavior:"instant"});window.__vb=b;return {}})()');
      if (!pos) break; await c.sleep(500);
      const xy = await S('(function(){var r=window.__vb.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()');
      const y0 = await S('scrollY');
      vp.mobile ? await c.tap(xy.x, xy.y) : await c.click(xy.x, xy.y); await c.sleep(500);
      const st = await S('(function(){var d=document.getElementById("viewer"),b=document.getElementById("v-body"),x=document.getElementById("v-close"),r=x.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {open:!d.hidden,lock:document.documentElement.classList.contains("v-lock"),pos:getComputedStyle(d).position,x:[Math.round(r.width),Math.round(r.height)],hitX:!!(h&&h.closest("#v-close")),img:!!b.querySelector("#v-img"),scrollable:b.scrollHeight>b.clientHeight,active:document.activeElement===x}})()');
      chk(st.open && st.lock && st.pos === 'fixed' && st.x[0] >= 48 && st.hitX && st.img, tag + ' r' + round + ': opens (' + JSON.stringify(st) + ')');
      chk(!st.active, tag + ' r' + round + ': X not auto-focused on pointer open');
      // thumb flick inside the viewer
      const bb = await S('(function(){var r=document.getElementById("v-body").getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height*0.6}})()');
      if (vp.mobile) { try { await c.swipe(bb.x, bb.y, 600); } catch (e) { } }
      await S('document.getElementById("v-body").scrollBy(0,500)'); await c.sleep(100);
      const sc = await S('document.getElementById("v-body").scrollTop');
      const xr = await S('(function(){var r=document.getElementById("v-close").getBoundingClientRect();var h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {cx:r.left+r.width/2,cy:r.top+r.height/2,hit:!!(h&&h.closest("#v-close"))}})()');
      chk(xr.hit, tag + ' r' + round + ': X still on top after scroll');
      if (vp.mobile && round === 1) { // a swipe that starts on X must NOT close
        await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: xr.cx, y: xr.cy }] }); await c.sleep(40);
        await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: xr.cx, y: xr.cy + 60 }] }); await c.sleep(40);
        await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await c.sleep(300);
        chk(await S('!document.getElementById("viewer").hidden'), tag + ': a scroll swipe starting on X does not close');
      }
      let how = 'x';
      if (round === 2) { how = 'backdrop'; const g = await S('(function(){var r=document.querySelector(".viewer-panel").getBoundingClientRect();return {x:Math.max(3,Math.min(innerWidth-3,r.left>12?r.left/2:r.right+(innerWidth-r.right)/2)),y:innerHeight-3}})()'); vp.mobile ? await c.tap(g.x, g.y) : await c.click(g.x, g.y); }
      else if (round === 3 && !vp.mobile) { how = 'escape'; await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await c.sleep(200); }
      else if (round === 3) { how = 'x-twice-fast'; vp.mobile ? await c.tap(xr.cx, xr.cy) : await c.click(xr.cx, xr.cy); }
      else vp.mobile ? await c.tap(xr.cx, xr.cy) : await c.click(xr.cx, xr.cy);
      const af = await S('({hidden:document.getElementById("viewer").hidden,lock:document.documentElement.classList.contains("v-lock"),y:scrollY,disp:getComputedStyle(document.getElementById("viewer")).display})');
      chk(af.hidden && !af.lock && af.disp === 'none', tag + ' r' + round + ' (' + how + '): closed on the FIRST attempt, scroll lock cleared (' + JSON.stringify(af) + ')');
      chk(Math.abs(af.y - y0) < 4, tag + ' r' + round + ': page scroll position unchanged (' + y0 + ' -> ' + af.y + ')');
      o.rounds.push({ how, scrolled: sc, st, af });
      if (round === 0) await c.shot(OUT + '/modal-' + tag + '.png');
    }
    // ghost click: tapping X over a card must not re-open the campaign underneath
    await c.sleep(600);
    chk(await S('document.getElementById("viewer").hidden'), tag + ': stays closed after taps');
    return o;
  });
  console.log(tag, res[tag].rounds.map((r) => r.how + ':' + (r.af.hidden ? 'closed' : 'OPEN')).join(' '));
}
fs.writeFileSync(OUT + '/modal-results.json', JSON.stringify(res, null, 1));
console.log(bad ? bad + ' FAILURES' : 'ALL MODAL CHECKS PASSED');
if (bad) process.exit(1);
