// t57 v226 QA harness: Rhode's real Jan 23 / Jan 27 hero photos + real headlines through assembleEmail + page.js in headless Chrome
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { libraryTokens } from '../src/design/library/tokens.js';
import { buildCatalogue } from '../src/design/library/catalogue.js';
import { assembleEmail } from '../src/design/library/assemble.js';
import { offerOf } from '../src/render.js';
import { cleanTheme } from '../src/text-clean.js';
const OUT = process.env.OUT || '/tmp/v226-qa';
const CHROME = '/usr/bin/google-chrome';
const p = JSON.parse(fs.readFileSync(process.env.PJSON || '/tmp/v226-qa/rhode.json', 'utf8'));
for (const k of ['theme', 'campaigns', 'samples', 'designs', 'copy', 'brand_intel', 'bullets']) if (typeof p[k] === 'string') { try { p[k] = JSON.parse(p[k]); } catch (e) { } }
try { cleanTheme(p.theme || {}); } catch (e) { }
const offer = offerOf(p); const cat = buildCatalogue(p, {}); const k = libraryTokens(p, offer);
k.motif = { motif: 'diagonal', secondary: 'wave', style: 'direct' };
const ST9 = 'https://cdn.shopify.com/s/files/1/0606/5451/8510/files/salty-tan-hero_9.jpg?v=1755974338&width=1800';
const NAVY = 'https://cdn.shopify.com/s/files/1/0606/5451/8510/files/0926-3_Q3Product_Bag_Navy_HBBday_00251.png?v=1794374861&width=1800';
const cases = [
  { name: 'jan23', headline: 'IN THEIR WORDS', kicker: 'REAL REVIEWS', image: ST9, theme: 'What Our Users Say', sub: 'See why this nourishing tint is the daily lip treatment people keep reaching for.' },
  { name: 'jan27', headline: 'YOUR ON-THE-GO KIT, RESTOCKED', kicker: 'LIMITED EDITION', image: NAVY, theme: 'Last Call for the Set', sub: 'The fan-favorite travel set is almost gone.' },
  { name: 'jan11', headline: 'THE PRE-DATE RITUAL. 7 MINUTES FLAT', kicker: 'DATE NIGHT', image: ST9, theme: 'The Pre-Date Ritual', sub: 'Lips, cheeks, glow.' },
  { name: 'w6', headline: 'GLAZED SKIN, GLOWING REVIEWS.', kicker: 'REVIEWS', image: NAVY, theme: 'Reviews', sub: 'Real words.' },
  { name: 'jan23long', headline: 'THE SALTY TAN LIP TINT IN THEIR WORDS', kicker: 'REAL REVIEWS', image: ST9, theme: 'What Our Users Say', sub: 'See why.' },
];
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
const res = {};
for (const c of cases) {
  if (only && !only.includes(c.name)) continue;
  const plan = { campaign: { theme: c.theme, callout: c.theme.toUpperCase() }, no_offer: true, sections: [
    { type: 'hero', variant: 'H-A', framed: true, img_kind: 'packshot', image: c.image, image_id: 'PH', kicker: c.kicker, headline: c.headline, sub: c.sub, cta: 'Shop now', href: 'https://www.rhodeskin.com' },
  ] };
  const html = assembleEmail({ k, t: { ...(p.theme || {}) }, origin: 'https://app.yourdomain.com', cat }, plan);
  for (const W of [600, 390]) {
    const probe = '<pre id="v226out"></pre><script>window.__libReady.then(function(q){var h=document.querySelector("h1.h1, .h1");var lines=[];if(h){var r=document.createRange();var tw=document.createTreeWalker(h,NodeFilter.SHOW_TEXT);var tops={};var n;while(n=tw.nextNode()){for(var i=0;i<n.length;i++){if(/\\s/.test(n.data[i]))continue;r.setStart(n,i);r.setEnd(n,i+1);var b=r.getBoundingClientRect();var t=Math.round(b.top);var key=Object.keys(tops).find(function(x){return Math.abs(x-t)<6});key=key||t;tops[key]=(tops[key]||"")+n.data[i]}}lines=Object.keys(tops).sort(function(a,b){return a-b}).map(function(x){return tops[x]})}var td=document.querySelector("td[data-sec=hero]");var im=td&&td.querySelector(".hero-blend img");var ib=im&&im.getBoundingClientRect();var tb=td&&td.getBoundingClientRect();document.getElementById("v226out").textContent="@@"+JSON.stringify({ground:q.hero_ground,lines:lines,fs:h&&getComputedStyle(h).fontSize,heroBg:td&&getComputedStyle(td).backgroundColor,img:ib&&{x:Math.round(ib.left-tb.left),w:Math.round(ib.width),h:Math.round(ib.height),tdw:Math.round(tb.width),rightGap:Math.round(tb.right-ib.right)}})+"@@";document.title="done"});<\/script>';
    const f = OUT + '/' + c.name + '-' + W + '.html';
    fs.writeFileSync(f, html.replace('</body>', probe + '</body>'));
    const args = ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--window-size=' + W + ',1500', '--virtual-time-budget=25000'];
    const d = spawnSync(CHROME, [...args, '--dump-dom', 'file://' + f], { encoding: 'utf8', timeout: 120000, maxBuffer: 1 << 28 });
    const m = String(d.stdout || '').match(/@@([\s\S]*?)@@/);
    res[c.name + '-' + W] = m ? JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : { error: String(d.stderr || '').slice(-300) };
    spawnSync(CHROME, [...args, '--screenshot=' + OUT + '/' + c.name + '-' + W + '.png', 'file://' + f], { encoding: 'utf8', timeout: 120000 });
  }
}
fs.writeFileSync(OUT + '/results.json', JSON.stringify(res, null, 1));
console.log(JSON.stringify(res, null, 1));
