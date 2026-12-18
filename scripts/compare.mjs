// Side-by-side check (skill section 11.1 step 6): our render beside the reference, at the same width.
// Writes brands/<slug>/qa/pass-<N>/vs-ref.jpg. Needs a Chrome path, same as render.mjs.
//   node scripts/compare.mjs brands/ridge --pass 1 --ref assets/ref/graza-w1.jpg --chrome "C:\\...\\chrome.exe"
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : null; };
const dir = argv[0], pass = Number(opt('pass')), ref = opt('ref'), chrome = opt('chrome');
if (!dir || !pass || !ref || !chrome) {
  console.error('usage: node scripts/compare.mjs brands/<slug> --pass <N> --ref <reference.jpg> --chrome <path>');
  process.exit(2);
}
const passDir = path.join(dir, 'qa', `pass-${pass}`);
const full = path.join(passDir, `p${pass}-full.png`);
if (!fs.existsSync(full)) { console.error(`no render at ${full}; run scripts/audit.mjs first`); process.exit(2); }

const req = createRequire(import.meta.url);
const puppeteer = req('puppeteer-core');
const data = (p) => `data:image/${path.extname(p).slice(1).replace('jpg', 'jpeg')};base64,${fs.readFileSync(p).toString('base64')}`;
const html = `<!doctype html><body style="margin:0;background:#888;display:flex;gap:16px;align-items:flex-start;padding:16px">
<figure style="margin:0;width:600px;background:#fff"><figcaption style="font:bold 20px sans-serif;padding:8px">Ours (pass ${pass})</figcaption><img src="${data(full)}" style="width:600px;display:block"></figure>
<figure style="margin:0;width:600px;background:#fff"><figcaption style="font:bold 20px sans-serif;padding:8px">Reference</figcaption><img src="${data(ref)}" style="width:600px;display:block"></figure>
</body>`;
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setContent(html, { waitUntil: 'load' });
const h = await page.evaluate(() => document.body.scrollHeight);
await page.setViewport({ width: 1240, height: h });
const out = path.join(passDir, 'vs-ref.jpg');
await page.screenshot({ path: out, type: 'jpeg', quality: 90, fullPage: true });
await browser.close();
console.log(`wrote ${out}`);
