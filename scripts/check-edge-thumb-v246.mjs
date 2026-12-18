// t57 v246: manual check (needs network + google-chrome): the edge-colour sampler on 12 Al Dente photos at width=1800 vs width=700.
// Run: node scripts/check-edge-thumb-v246.mjs   (not part of npm test)

import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const src = fs.readFileSync('placeholder', 'utf8');
const m = src.match(/const TOP_JS = \x60([\s\S]*?)\x60;\n/);
if (!m) throw new Error('TOP_JS not found');
const TOP_JS = m[1];
fs.mkdirSync('/tmp/edgetest', { recursive: true }); const pj = await (await fetch('https://aldentepasta.com/products.json?limit=12')).json(); const urls = pj.products.flatMap((p) => p.images.slice(0, 3).map((i) => i.src)).slice(0, 12);
const get = async (u) => { const r = await fetch(u); const b = Buffer.from(await r.arrayBuffer()); return { b64: b.toString('base64'), mime: (r.headers.get('content-type') || 'image/jpeg').split(';')[0], n: b.length }; };
const big = [], small = []; let bigBytes = 0, smallBytes = 0;
for (let i = 0; i < urls.length; i++) {
  const [a, b] = await Promise.all([get(urls[i] + '&width=1800'), get(urls[i] + '&width=700')]);
  big.push({ id: 'i' + i, src: 'data:' + a.mime + ';base64,' + a.b64 }); small.push({ id: 'i' + i, src: 'data:' + b.mime + ';base64,' + b.b64 });
  bigBytes += a.n; smallBytes += b.n;
}
console.log('downloaded', urls.length, 'photos: width=1800 total', (bigBytes / 1e6).toFixed(1), 'MB, width=700 total', (smallBytes / 1e6).toFixed(1), 'MB');
const run = (items, tag) => {
  const html = '<html><body><pre id="o"></pre><script>(' + TOP_JS + ')(' + JSON.stringify(items) + ').then(function(r){document.getElementById("o").textContent=JSON.stringify(r);});<\/script></body></html>';
  fs.writeFileSync('/tmp/edgetest/' + tag + '.html', html);
  const out = execFileSync('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--virtual-time-budget=60000', '--dump-dom', 'file:///tmp/edgetest/' + tag + '.html'], { maxBuffer: 1 << 28, encoding: 'utf8' });
  const mm = out.match(/<pre id="o">([\s\S]*?)<\/pre>/);
  return JSON.parse(mm[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
};
const A = run(big, 'big'), B = run(small, 'small');
let worst = { edge: 0, uniform: 0, seam: 0, ground: 0 }, rows = [];
for (const k of Object.keys(A)) {
  const a = A[k], b = B[k]; if (!a || !b) { rows.push([k, 'missing', !!a, !!b]); continue; }
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const de = rgb(a.edge).reduce((s, v, i) => s + Math.abs(v - rgb(b.edge)[i]), 0);
  worst.edge = Math.max(worst.edge, de); worst.uniform = Math.max(worst.uniform, Math.abs(a.uniform - b.uniform)); worst.seam = Math.max(worst.seam, Math.abs(a.seam - b.seam)); if (a.ground !== b.ground) worst.ground++;
  rows.push([k, a.edge, b.edge, 'dRGB=' + de, 'uni ' + a.uniform + '/' + b.uniform, 'seam ' + a.seam + '/' + b.seam, 'ground ' + a.ground + '/' + b.ground]);
}
console.log(rows.map((r) => r.join(' ')).join('\n'));
console.log('WORST', JSON.stringify(worst));
