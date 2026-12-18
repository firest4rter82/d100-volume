#!/usr/bin/env node
// prepare-for-esp.mjs: turn a QA'd preview email.html into something safe to paste/upload into an ESP.
//   node prepare-for-esp.mjs email.html [--out email.esp.html] [--base https://cdn.example.com/emails/brand/w1/]
// What it does:
//   1. Resolves CSS variables (var(--x) -> literal values from :root): Gmail/Outlook ignore custom properties.
//   2. Rewrites every <a class="btn" data-align="left|center" href>Label</a> into a bulletproof button
//      (table + td bgcolor + padding on the td, text link inside), using the .btn rule's own colours/type/radius.
//   3. Inlines CSS with `juice` if installed (npm i juice), keeping the <style> block for @media + @import.
//   4. Prefixes relative image paths with --base (so icons/ and images resolve once uploaded).
//   5. Strips HTML comments (keeps MSO conditionals), data-align, and prints a ship report:
//      size vs Gmail's ~102KB clip, data: URI images (blocked by Gmail), inline <svg> (stripped), leftover {{PLACEHOLDERS}},
//      relative image paths, links to "#".
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const file = argv.find((a) => !a.startsWith('--') && a !== opt('out') && a !== opt('base'));
if (!file) { console.error('usage: node prepare-for-esp.mjs email.html [--out file] [--base https://cdn/...]'); process.exit(1); }
const outFile = opt('out', file.replace(/\.html?$/, '') + '.esp.html');
let html = fs.readFileSync(file, 'utf8');

// 0. drop HTML comments first (keeps MSO conditionals) so example markup inside comments is never rewritten
html = html.replace(/<!--(?!\[if|<!\[endif)[\s\S]*?-->/g, '');

// 1. variables
const root = (html.match(/:root\s*{([^}]*)}/) || [])[1] || '';
const vars = {};
for (const m of root.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) vars[m[1]] = m[2].replace(/\/\*.*?\*\//g, '').trim();
const resolve = (s) => { let prev; let n = 0; do { prev = s; s = s.replace(/var\((--[\w-]+)(?:\s*,\s*([^)]*))?\)/g, (_, k, fb) => vars[k] ?? (fb ? fb.trim() : `var(${k})`)); } while (s !== prev && n++ < 5); return s; };
html = resolve(html);

// 2. bulletproof buttons from the .btn rule
const btnRule = (html.match(/\.btn\s*{([^}]*)}/) || [])[1] || '';
const prop = (p) => (btnRule.match(new RegExp('(?:^|;)\\s*' + p + '\\s*:\\s*([^;]+)')) || [])[1]?.trim();
const border = prop('border') || '0';
const pad = (prop('padding') || '15px 32px').split(/\s+/);
const padV = pad[0], padH = pad[1] || pad[0];
const textStyle = `font-family:${(prop('font-family') || 'Arial,sans-serif').replace(/"/g, "'")};font-size:${prop('font-size') || '14px'};font-weight:${prop('font-weight') || '700'};letter-spacing:${prop('letter-spacing') || '0'};text-transform:${prop('text-transform') || 'none'};line-height:1;color:${prop('color') || '#000'};text-decoration:none;display:inline-block;`;
let nBtn = 0;
html = html.replace(/<a\b([^>]*\bclass="[^"]*\bbtn\b[^"]*"[^>]*)>([\s\S]*?)<\/a>/g, (all, attrs, label) => {
  const href = (attrs.match(/href="([^"]*)"/) || [])[1] || '#';
  const align = (attrs.match(/data-align="(\w+)"/) || [])[1] || 'center';
  nBtn++;
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="${align}" style="border-collapse:separate;${align === 'center' ? 'margin:0 auto;' : ''}"><tr><td align="center" bgcolor="${prop('background') || '#000'}" style="background:${prop('background') || '#000'};border:${border};border-radius:${prop('border-radius') || '0'};padding:${padV} ${padH};mso-padding-alt:${padV} ${padH};"><a href="${href}" target="_blank" style="${textStyle}">${label.trim()}</a></td></tr></table>`;
});

// 4. base URL for relative images
const base = opt('base');
const relative = [];
html = html.replace(/(<img\b[^>]*\bsrc=")([^"]+)(")/g, (all, a, src, c) => {
  if (/^(https?:|data:|cid:|\{\{)/.test(src)) return all;
  relative.push(src);
  return base ? a + base.replace(/\/?$/, '/') + src + c : all;
});

// 3. inline CSS (optional dependency)
let inlined = false;
try {
  const juice = (await import('juice')).default;
  html = juice(html, { preserveMediaQueries: true, preserveFontFaces: true, preserveImportant: true, removeStyleTags: false, applyWidthAttributes: false, insertPreservedExtraCss: false });
  inlined = true;
} catch { /* juice not installed */ }

// 5. cleanup
html = html.replace(/\/\*[\s\S]*?\*\//g, (m, off) => (html.lastIndexOf('<style', off) > html.lastIndexOf('</style', off) ? '' : m))
  .replace(/\sdata-align="\w+"/g, '').replace(/\n\s*\n+/g, '\n');
fs.writeFileSync(outFile, html);

const kb = Buffer.byteLength(html) / 1024;
const warn = [];
if (!inlined) warn.push('CSS NOT inlined: run `npm i juice` next to this script and re-run (classes alone are fragile in Gmail/Outlook).');
if (kb > 100) warn.push(`size ${kb.toFixed(0)}KB: Gmail clips messages near 102KB (hides the footer/unsubscribe). Trim whitespace, repeated inline styles, or split content.`);
const dataImgs = (html.match(/<img[^>]+src="data:/g) || []).length;
if (dataImgs) warn.push(`${dataImgs} <img> use data: URIs (Gmail blocks them). Upload real files and use https URLs.`);
if (/<svg[\s>]/i.test(html)) warn.push('inline <svg> present (Gmail strips it). Use hosted PNG/JPG.');
if (relative.length) warn.push(`${relative.length} relative image path(s)${base ? ' (prefixed with --base)' : ' (pass --base or upload and replace)'}: ${[...new Set(relative)].slice(0, 6).join(', ')}`);
const ph = html.match(/\{\{[A-Z0-9_]+\}\}/g); if (ph) warn.push('leftover placeholders: ' + [...new Set(ph)].slice(0, 8).join(', '));
if ((html.match(/href="#?"/g) || []).length) warn.push('links with empty or "#" href');
if (/var\(--/.test(html)) warn.push('unresolved var(--...) remains (variable not defined in :root)');
if (!/unsubscribe/i.test(html)) warn.push('no unsubscribe link found');
console.log(JSON.stringify({ out: outFile, sizeKB: +kb.toFixed(1), buttonsRewritten: nBtn, cssInlined: inlined, warnings: warn }, null, 2));
