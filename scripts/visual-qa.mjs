// Visual QA for one email. Runs the skill's render (full 600px @2x, slices, automated audit) and adds the checks
// the skill does not cover: broken or missing images, pill-shaped CTAs, footer logo size, the postal-address
// placeholder, and section colours against the brand's saved palette. Writes visual-qa.json for the gate.
//   node scripts/visual-qa.mjs brands/ridge/email.html --fixture brands/ridge/fixture.json [--chrome "<path to chrome>"] [--out dir]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const opt = (k, d = null) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
const html = argv[0];
if (!html || !fs.existsSync(html)) {
  console.error('usage: node scripts/visual-qa.mjs <email.html> [--fixture <fixture.json>] [--chrome <path>] [--out <dir>]');
  process.exit(2);
}
const out = opt('out', path.join(path.dirname(html), 'qa', 'visual'));
fs.mkdirSync(out, { recursive: true });
const chrome = opt('chrome', process.env.CHROME_PATH);
const fixture = opt('fixture', null);
const theme = fixture && fs.existsSync(fixture) ? (JSON.parse(fs.readFileSync(fixture, 'utf8')).theme || {}) : {};

// 1. the skill's render and automated audit (clipped text, contrast, overflow, widows, bad links, etc.)
const renderArgs = [path.resolve('docs/email-design-skill/tools/render.mjs'), html, '--tag', 'vqa', '--out', out, '--mobile', 'reflow'];
if (chrome) renderArgs.push('--chrome', chrome);
const run = spawnSync(process.execPath, renderArgs, { encoding: 'utf8', maxBuffer: 1 << 26 });
const skill = run.stdout && run.stdout.trim().startsWith('{') ? JSON.parse(run.stdout) : { error: (run.stderr || 'render produced no report').slice(0, 400) };
const skillBlocking = skill.error ? 1 : Object.values(skill.blocking || {}).reduce((n, a) => n + a.length, 0);

// 2. browser checks on the same HTML
let pp;
try { pp = (await import('puppeteer-core')).default; } catch { pp = (await import('puppeteer')).default; }
const browser = await pp.launch({ executablePath: chrome || undefined, headless: true, args: ['--no-sandbox'] });
const checks = {};
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 600, height: 900, deviceScaleFactor: 1 });
  await page.goto('file://' + path.resolve(html), { waitUntil: 'load', timeout: 60000 });
  const palette = [theme.brand_palette, theme.colors].filter(Boolean).flatMap(p => Object.values(p)).filter(v => /^#[0-9a-f]{6}$/i.test(String(v)));
  checks.raw = await page.evaluate((palette) => {
    const hex = (c) => { const m = String(c).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/); if (!m || (m[4] !== undefined && +m[4] === 0)) return null; return '#' + [m[1], m[2], m[3]].map(v => (+v).toString(16).padStart(2, '0')).join(''); };
    const dist = (a, b) => { const x = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)); const y = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16)); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
    const images = [...document.images].map(i => ({ src: (i.getAttribute('src') || '').slice(0, 90), ok: i.complete && i.naturalWidth > 0, alt: i.alt || '' }));
    const ctas = [...document.querySelectorAll('.btn, .cta, a[class*="btn"]')].map(el => {
      const r = el.getBoundingClientRect(); const rad = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
      return { text: (el.textContent || '').trim().slice(0, 40), height: Math.round(r.height), radius: rad, pill: r.height > 0 && rad >= Math.min(r.height / 2, 999) - 1 };
    });
    const logo = document.querySelector('.footer .flogo, .footer .logo, .footer img');
    const footerLogoHeight = logo ? Math.round(logo.getBoundingClientRect().height) : null;
    const addressPlaceholder = /\[Postal address goes here\]/.test(document.body.innerText);
    const hashHrefs = document.querySelectorAll('a[href="#"]').length;
    const seen = new Set(); const off = [];
    for (const el of document.querySelectorAll('.email *')) {
      const h = hex(getComputedStyle(el).backgroundColor); if (!h || seen.has(h)) continue; seen.add(h);
      if (palette.length && !palette.some(p => dist(p.toLowerCase(), h) < 14) && !/^#(ff|fe|fd|fc|fb|fa|f9|f8)/i.test(h)) off.push(h);
    }
    return { images, ctas, footerLogoHeight, addressPlaceholder, hashHrefs, offPalette: off };
  }, palette);
} finally {
  await browser.close();
}

// 3. verdict
const failures = [];
const bad = checks.raw.images.filter(i => !i.ok);
if (bad.length) failures.push(`${bad.length} image(s) did not load`);
const noAlt = checks.raw.images.filter(i => !i.alt);
if (noAlt.length) failures.push(`${noAlt.length} image(s) without alt text`);
const squareCtas = checks.raw.ctas.filter(c => !c.pill);
if (squareCtas.length) failures.push(`${squareCtas.length} CTA(s) not pill-shaped: ${squareCtas.map(c => c.text).join(' | ')}`);
if (checks.raw.hashHrefs) failures.push(`${checks.raw.hashHrefs} link(s) with href="#"`);
if (checks.raw.footerLogoHeight !== null && Math.abs(checks.raw.footerLogoHeight - 56) > 1) failures.push(`footer logo is ${checks.raw.footerLogoHeight}px, expected 56px`);
if (checks.raw.offPalette.length) failures.push(`section colours outside the saved palette: ${checks.raw.offPalette.join(', ')}`);
if (skillBlocking) failures.push(skill.error ? `render failed: ${skill.error}` : `${skillBlocking} blocking item(s) from the render audit`);
const placeholders = checks.raw.addressPlaceholder ? ['postal address placeholder (allowed: mock-up only)'] : [];

const report = { html, checks: checks.raw, render: skill.error ? { error: skill.error } : { blocking: skill.blocking, verdict: skill.verdict }, placeholders, failures, pass: failures.length === 0, at: new Date().toISOString() };
fs.writeFileSync(path.join(out, 'visual-qa.json'), JSON.stringify(report, null, 2));
console.log(`visual QA: ${report.pass ? 'PASS' : 'FAIL'} (${failures.length} failure(s))`);
for (const f of failures) console.log(' - ' + f);
for (const p of placeholders) console.log(' note: ' + p);
console.log('report: ' + path.join(out, 'visual-qa.json'));
process.exit(report.pass ? 0 : 1);
