// t57 v226: viewer X first-tap check on the real Rhode gift page (renderPage, the /p/:id preview the owner uses) and on a stored KV page
// (outin, served through patchV226) at 390px phone (touch) and 1000px desktop (mouse), after scrolling the viewer body.
import fs from 'node:fs';
import { renderPage } from '../src/render.js';
import { patchV226 } from '../src/viewer-patch.js';
import { withChrome } from './lib/cdp.mjs';
const OUT = process.env.OUT || '/tmp/v226-qa';
const pages = {};
if (fs.existsSync(OUT + '/rhode.json')) {
  const p = JSON.parse(fs.readFileSync(OUT + '/rhode.json', 'utf8'));
  for (const k of ['theme', 'campaigns', 'samples', 'designs', 'copy', 'brand_intel', 'bullets', 'note']) if (typeof p[k] === 'string') { try { p[k] = JSON.parse(p[k]); } catch (e) { } }
  let html = renderPage(p, { preview: true }).replace(/(src|data-img)="\/(a|static)\//g, '$1="https://app.yourdomain.com/$2/').replace(/href="\/static\//g, 'href="https://app.yourdomain.com/static/');
  fs.writeFileSync(OUT + '/rhode-page.html', html); pages.rhode_preview = OUT + '/rhode-page.html';
}
if (fs.existsSync(OUT + '/outin-stored.html')) {
  const s = patchV226(fs.readFileSync(OUT + '/outin-stored.html', 'utf8')).replace(/(src|data-img)="\/(a|static)\//g, '$1="https://outin.yourdomain.com/$2/').replace(/href="\/static\//g, 'href="https://outin.yourdomain.com/static/');
  fs.writeFileSync(OUT + '/outin-patched.html', s); pages.outin_stored = OUT + '/outin-patched.html';
}
const res = {};
for (const [name, f] of Object.entries(pages)) for (const vp of [{ w: 390, h: 844, mobile: true, tag: 'mobile' }, { w: 1000, h: 900, mobile: false, tag: 'desktop' }]) {
  res[name + '-' + vp.tag] = await withChrome(async (c) => {
    await c.open('file://' + f, vp);
    const out = { rounds: [] };
    for (let round = 0; round < 3; round++) {
      let pos = await c.evalJs('(function(){var vis=[].filter.call(document.querySelectorAll(".camp"),function(e){return e.getBoundingClientRect().width>0});var b=vis[' + (round * 2) + '];if(!b)return null;b.scrollIntoView({block:"center",behavior:"instant"});window.__vb=b;return {}})()');
      if (!pos) break; await c.sleep(600);
      Object.assign(pos, await c.evalJs('(function(){var r=window.__vb.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()'));
      vp.mobile ? await c.tap(pos.x, pos.y) : await c.click(pos.x, pos.y);
      await c.sleep(700);
      const st = await c.evalJs('(function(){var d=document.getElementById("viewer"),b=document.getElementById("v-body"),x=document.getElementById("v-close");var xr=x.getBoundingClientRect();var hit=document.elementFromPoint(xr.left+xr.width/2,xr.top+xr.height/2);return {open:d.open,hasBody:!!b,imgInBody:!!(b&&b.querySelector("#v-img")),bodyScrollable:b?b.scrollHeight>b.clientHeight:false,dlgOverflow:getComputedStyle(d).overflowY,display:getComputedStyle(d).display,headPos:getComputedStyle(d.querySelector("header")).position,x:{w:xr.width,h:xr.height,cx:xr.left+xr.width/2,cy:xr.top+xr.height/2},hitIsX:!!(hit&&hit.closest&&hit.closest("#v-close")),lock:document.documentElement.classList.contains("v-lock")}})()');
      // scroll the viewer body like a thumb flick, then tap X once while it may still be settling
      const bb = await c.evalJs('(function(){var b=document.getElementById("v-body")||document.getElementById("viewer");var r=b.getBoundingClientRect();return {x:Math.max(5,Math.min(innerWidth-5,r.left+r.width/2)),y:Math.max(5,Math.min(innerHeight-20,r.top+r.height*0.6))}})()');
      if (vp.mobile) { try { await c.swipe(bb.x, bb.y, 600); } catch (e) { out.swipe_error = String(e.message); } } else await c.evalJs('(document.getElementById("v-body")||document.getElementById("viewer")).scrollBy(0,900)');
      if (vp.mobile && !(await c.evalJs('(document.getElementById("v-body")||document.getElementById("viewer")).scrollTop'))) await c.evalJs('(document.getElementById("v-body")||document.getElementById("viewer")).scrollBy(0,900)');
      await c.sleep(150);
      const scrolled = await c.evalJs('(document.getElementById("v-body")||document.getElementById("viewer")).scrollTop');
      const xr2 = await c.evalJs('(function(){var r=document.getElementById("v-close").getBoundingClientRect();var hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {cx:r.left+r.width/2,cy:r.top+r.height/2,top:r.top,hitIsX:!!(hit&&hit.closest&&hit.closest("#v-close"))}})()');
      if (round === 0) await c.shot(OUT + '/modal-' + name + '-' + vp.tag + '.png');
      vp.mobile ? await c.tap(xr2.cx, xr2.cy) : await c.click(xr2.cx, xr2.cy);
      const after = await c.evalJs('({open:document.getElementById("viewer").open,lock:document.documentElement.classList.contains("v-lock")})');
      out.rounds.push({ st, scrolled, xAfterScroll: xr2, closedFirstTap: after.open === false, lockAfter: after.lock });
    }
    return out;
  });
}
fs.writeFileSync(OUT + '/modal-results.json', JSON.stringify(res, null, 1));
for (const [k, v] of Object.entries(res)) console.log(k, JSON.stringify(v.rounds.map((r) => ({ open: r.st.open, body: r.st.imgInBody, head: r.st.headPos, disp: r.st.display, x: [Math.round(r.st.x.w), Math.round(r.st.x.h)], hitX: r.st.hitIsX, scrolled: r.scrolled, xTop: Math.round(r.xAfterScroll.top), hitXAfter: r.xAfterScroll.hitIsX, closed1: r.closedFirstTap, lockAfter: r.lockAfter }))));
