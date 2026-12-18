// Read-only export of one prospect's scraped brand data and images from production, for local tests.
// Run on your own computer after `npx wrangler login`:
//   node scripts/export-brand.mjs --prospect rzgmi5izs7gm --slug ridge
// Writes brands/<slug>/fixture.json and brands/<slug>/images/. It only runs one SELECT on D1 and KV reads.
// Nothing is written to Cloudflare, and nothing is deployed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const id = arg('--prospect');
const slug = arg('--slug');
if (!id || !slug || !/^[a-z0-9]+$/.test(id) || !/^[a-z0-9-]+$/.test(slug)) {
  console.error('usage: node scripts/export-brand.mjs --prospect <id> --slug <slug>');
  process.exit(2);
}

// database and namespace names come from wrangler.jsonc, so this never hardcodes account IDs
const cfg = fs.readFileSync(path.resolve('wrangler.jsonc'), 'utf8');
const DB = cfg.match(/"database_name":\s*"([^"]+)"/)?.[1];
const KV = cfg.match(/"kv_namespaces":[\s\S]*?"id":\s*"([0-9a-f]{32})"/)?.[1];
if (!DB || !KV) { console.error('could not read database or namespace from wrangler.jsonc'); process.exit(2); }

// Run Wrangler through Node directly (no shell), so Windows does not mangle arguments.
const wranglerBin = path.resolve('node_modules/wrangler/bin/wrangler.js');
const wrangler = (args) => execFileSync(process.execPath, [wranglerBin, ...args], {
  encoding: 'utf8', maxBuffer: 1 << 28,
});

// 1. one SELECT on production D1 (read-only)
// --command returns the rows (--file only returns a summary). No shell is used, so the spaces reach Wrangler intact.
const sql = `SELECT brand_name, theme, copy, campaigns FROM prospects WHERE id = '${id}'`;
const raw = wrangler(['d1', 'execute', DB, '--remote', '--json', '--command', sql]);
// Wrangler prints the JSON result after any log lines; take the array that holds the query results.
// Find where the JSON starts, then the closing bracket that makes it valid (log text may follow it).
function parseWranglerJson(text) {
  const start = text.search(/\[\s*\{\s*"results"/);
  if (start < 0) return [];
  for (let end = text.lastIndexOf(']'); end > start; end = text.lastIndexOf(']', end - 1)) {
    try { return JSON.parse(text.slice(start, end + 1)); } catch { /* try an earlier bracket */ }
  }
  return [];
}
const parsed = parseWranglerJson(raw);
const row = parsed[0]?.results?.[0];
if (!row || !row.brand_name) {
  fs.mkdirSync(path.join('brands', slug), { recursive: true });
  fs.writeFileSync(path.join('brands', slug, 'd1-raw.txt'), raw);
  console.error(`no usable row for ${id}; raw Wrangler output saved to brands/${slug}/d1-raw.txt`);
  process.exit(1);
}
const theme = JSON.parse(row.theme || '{}');
const copy = JSON.parse(row.copy || '{}');
const campaigns = JSON.parse(row.campaigns || '[]');

// 2. every /a/img_ key the brand uses, from the theme, the copy and the campaigns
const blob = JSON.stringify({ theme, copy, campaigns });
const keys = [...new Set([...blob.matchAll(/\/a\/(img_[a-z0-9]+)/g)].map((m) => m[1]))];

// 3. read each image from KV into brands/<slug>/images, named by its real type
const outDir = path.join('brands', slug, 'images');
fs.mkdirSync(outDir, { recursive: true });
const extOf = (buf) => {
  const head = buf.subarray(0, 12).toString('latin1');
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'jpg';
  if (head.startsWith('\x89PNG')) return 'png';
  if (head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP') return 'webp';
  if (head.startsWith('GIF8')) return 'gif';
  if (/^\s*(<\?xml|<svg)/i.test(buf.toString('utf8', 0, 200))) return 'svg';
  return 'bin';
};
const localName = {};
const failed = [];
for (const key of keys) {
  const tmp = path.join(outDir, `${key}.tmp`);
  try {
    // Wrangler writes the raw bytes to stdout (no --path option exists); read them as a Buffer so they are not decoded.
    const bytes = execFileSync(process.execPath, [wranglerBin, 'kv', 'key', 'get', key, '--namespace-id', KV, '--remote'], { maxBuffer: 1 << 28 });
    fs.writeFileSync(tmp, bytes);
    const ext = extOf(bytes);
    const final = `${key}.${ext}`;
    fs.renameSync(tmp, path.join(outDir, final));
    localName[key] = `images/${final}`;
  } catch (e) {
    failed.push(key);
    try { fs.unlinkSync(tmp); } catch { /* not written */ }
  }
}

// 3b. bestseller product photos (Shopify CDN URLs in the theme), saved by product handle
const productFiles = {};
const failedProducts = [];
const bestsellers = (theme.products || []).filter((x) => x.bestseller && x.image && x.handle);
if (bestsellers.length) fs.mkdirSync(path.join('brands', slug, 'images', 'products'), { recursive: true });
for (const prod of bestsellers) {
  try {
    const res = await fetch(prod.image);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    const name = `${prod.handle}.${extOf(buf)}`;
    fs.writeFileSync(path.join('brands', slug, 'images', 'products', name), buf);
    productFiles[prod.handle] = `images/products/${name}`;
  } catch (e) {
    failedProducts.push(prod.handle);
  }
}

// 4. write the fixture with the image paths pointing at the local copies
const rewrite = (obj) => JSON.parse(JSON.stringify(obj).replace(/\/a\/(img_[a-z0-9]+)/g, (m, k) => localName[k] || m));
const fixture = {
  _export: { prospect: id, brand: row.brand_name, exported_at: new Date().toISOString(), source: 'read-only D1 SELECT + KV reads + bestseller product photos from the Shopify CDN', missing_images: failed, missing_product_images: failedProducts },
  product_images: productFiles,
  prospect: { id, brand_name: row.brand_name },
  theme: rewrite(theme),
  copy: rewrite(copy),
  campaigns: rewrite(campaigns),
};
fs.writeFileSync(path.join('brands', slug, 'fixture.json'), JSON.stringify(fixture, null, 2));
console.log(`brand: ${row.brand_name}`);
console.log(`images: ${Object.keys(localName).length} saved to ${outDir}`);
if (failed.length) console.log(`images not read (${failed.length}): ${failed.join(', ')}`);
console.log(`product photos: ${Object.keys(productFiles).length} saved` + (failedProducts.length ? `; not read: ${failedProducts.join(', ')}` : ''));
console.log(`fixture: brands/${slug}/fixture.json`);
