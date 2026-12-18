// Layout test: ask a vision-capable model to write one welcome email as HTML,
// using the Ridge W1 reference (HTML + rendered image), the email's angle, and
// an optional founder photo. Writes the HTML and, if puppeteer-core is available,
// a desktop (600px) and mobile (390px) screenshot. Does not touch production.
//
// Usage (on the PC, from the repo):
//   set OPENROUTER_API_KEY=...   (or leave unset and paste it when prompted)
//   node scripts/layout-test.mjs --brief brands/ridge/brief-w2.json \
//     --ref-html docs/examples/ridge-w1/email.html --ref-img brands/ridge/welcome-1.jpg \
//     --founder brands/ridge/images/founder.jpg --out brands/ridge/layout-test \
//     --model deepseek/deepseek-v3.2 --model google/gemini-2.5-flash
//
// Model slugs are arguments, so they can be changed without editing this file.
// The slugs above are examples; check them against OpenRouter's model list first.

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const all = (k) => argv.reduce((a, v, i) => (v === '--' + k ? [...a, argv[i + 1]] : a), []);

const briefPath = opt('brief');
const refHtmlPath = opt('ref-html', 'docs/examples/ridge-w1/email.html');
const refImgPath = opt('ref-img');
const founderPath = opt('founder');
const outDir = opt('out', 'layout-test');
const models = all('model').length ? all('model') : ['deepseek/deepseek-v3.2'];

if (!briefPath) { console.error('Missing --brief <file.json>'); process.exit(1); }

let key = process.env.OPENROUTER_API_KEY;
if (!key) {
  const rl = readline.createInterface({ input: stdin, output: stdout });
  key = (await rl.question('OpenRouter key (not stored, not echoed): ')).trim();
  rl.close();
}
if (!key) { console.error('No key given.'); process.exit(1); }

const b64 = (p) => `data:${p.endsWith('.png') ? 'image/png' : 'image/jpeg'};base64,${fs.readFileSync(p).toString('base64')}`;
const brief = JSON.parse(fs.readFileSync(briefPath, 'utf8'));
const refHtml = fs.readFileSync(refHtmlPath, 'utf8');

const system = [
  'You are a senior email designer. Write ONE complete HTML email, 600px wide, table-based, inline styles, with a <style> block for the mobile media query at 390px.',
  'Follow the Ridge W1 reference for structure and component rules: eyebrow code bar, photo hero with a pill CTA, product or proof band, reviews, end card, footer with socials, tagline, address placeholder, and unsubscribe.',
  "Keep the same component rules (pill CTAs, transitions, footer, image treatment) but choose the palette, hero and section order that fit THIS brand and THIS email's angle. Do not copy Ridge copy.",
  'Use only the copy given in the brief. Do not invent prices, reviews, claims or people. Use the image filenames given in the brief; the founder photo, if provided, is at the filename in the brief.',
  'Output only the HTML document, starting with <!DOCTYPE html>. No commentary, no code fences.'
].join('\n');

const content = [
  { type: 'text', text: 'BRIEF (JSON):\n' + JSON.stringify(brief, null, 2) },
  { type: 'text', text: 'REFERENCE HTML (Ridge W1, the structure and component rules to follow):\n' + refHtml },
];
if (refImgPath) content.push({ type: 'text', text: 'REFERENCE RENDER (Ridge W1 at 600px):' }, { type: 'image_url', image_url: { url: b64(refImgPath) } });
if (founderPath) content.push({ type: 'text', text: 'FOUNDER PHOTO (use it where the angle calls for a founder):' }, { type: 'image_url', image_url: { url: b64(founderPath) } });

fs.mkdirSync(outDir, { recursive: true });
const slug = (m) => m.replace(/[^a-z0-9]+/gi, '-');

async function run(model) {
  const t0 = Date.now();
  const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, max_tokens: 12000, temperature: 0.4, messages: [{ role: 'system', content: system }, { role: 'user', content }] }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`${model}: HTTP ${r.status} ${JSON.stringify(j).slice(0, 300)}`);
  let html = j.choices?.[0]?.message?.content || '';
  html = html.replace(/^```(?:html)?\s*/i, '').replace(/```\s*$/i, '').trim();
  const file = path.join(outDir, `${slug(model)}.html`);
  fs.writeFileSync(file, html);
  const ms = Date.now() - t0;
  console.log(`${model}: ${html.length} chars, ${(ms / 1000).toFixed(1)}s, usage ${JSON.stringify(j.usage || {})} -> ${file}`);
  return file;
}

const files = [];
for (const m of models) {
  try { files.push(await run(m)); } catch (e) { console.error('FAILED', e.message); }
}

// Optional screenshots (desktop 600px and mobile 390px), only if puppeteer-core is installed.
try {
  const { default: puppeteer } = await import('puppeteer-core');
  const exe = process.env.PUP_EXECUTABLE || process.env.CHROME_PATH;
  const browser = await puppeteer.launch({ executablePath: exe, headless: true, args: ['--hide-scrollbars', '--no-sandbox'] });
  for (const f of files) {
    const base = path.basename(f, '.html');
    for (const [w, tag] of [[600, 'desktop'], [390, 'mobile']]) {
      const p = await browser.newPage();
      await p.setViewport({ width: w, height: 800, deviceScaleFactor: 2 });
      await p.goto('file://' + path.resolve(f), { waitUntil: 'load' });
      await p.screenshot({ path: path.join(outDir, `${base}-${tag}.png`), fullPage: true });
      await p.close();
    }
    console.log(`screenshots: ${base}-desktop.png, ${base}-mobile.png`);
  }
  await browser.close();
} catch (e) {
  console.log('Screenshots skipped (' + String(e.code || e.message).slice(0, 120) + '). Open the .html files in a browser at 600px and 390px to look.');
}
