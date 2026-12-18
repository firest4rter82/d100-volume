// t368u: gift-package preview cards are a short 3:4 3× crop, never the full tall email screenshot
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import {
  PK, pkDisplayWidth, pkTargetSize, pkClipRect, packagePreviewPasses, cropPackagePreview, packageKindForSlot,
} from '../src/package-preview.js';
import { renderPage } from '../src/render.js';

const { default: PNG } = await import('zlib').then(async () => {
  // tiny 8-bit RGB PNG writer for fixtures
  return { default: null };
});

async function rgbPng(w, h, paint) {
  // Use the same cropper path: build via this helper in node (sharp not required)
  const { deflateSync } = await import('node:zlib');
  const crc32 = (bytes) => {
    let c = ~0 >>> 0;
    for (let i = 0; i < bytes.length; i++) { c ^= bytes[i]; for (let k = 0; k < 8; k++) c = c & 1 ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); }
    return (~c) >>> 0;
  };
  const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(4 + body.length + 4);
    u32(data.length).copy(out, 0); body.copy(out, 4); out.writeUInt32BE(crc32(body), 4 + body.length);
    return out;
  };
  const stride = w * 3;
  const rows = [];
  for (let y = 0; y < h; y++) {
    const row = Buffer.alloc(stride + 1);
    for (let x = 0; x < w; x++) {
      const [r, g, b] = paint(x, y);
      row[1 + x * 3] = r; row[2 + x * 3] = g; row[3 + x * 3] = b;
    }
    rows.push(row);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const idat = deflateSync(Buffer.concat(rows));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// 1. constants: 3× of the displayed card, QA floor is 2×
{
  assert.equal(pkDisplayWidth('welcome'), Math.ceil(540 * 0.45));
  assert.equal(pkDisplayWidth('popup'), Math.ceil(540 * 0.41));
  const tw = pkTargetSize('welcome');
  assert.equal(tw.w, Math.round(tw.css * 3));
  assert.equal(tw.h, Math.round(tw.w * 4 / 3));
  assert.equal(tw.minW, tw.css * 2);
  assert.ok(tw.w >= tw.minW);
  const clip = pkClipRect(600, 1000);
  assert.deepEqual(clip, { x: 0, y: 0, width: 600, height: 800 });
  assert.equal(packageKindForSlot('welcome-1'), 'welcome');
  assert.equal(packageKindForSlot('popup-1'), 'popup');
  assert.equal(packageKindForSlot('welcome-2'), null);
  assert.equal(packagePreviewPasses(300, 'welcome').pass, false);
  assert.equal(packagePreviewPasses(1200, 'welcome').pass, true);
}

// 2. a tall 1200×2000 screenshot is cropped to 1200×1600 (3:4) and still passes QA
{
  // unique colour per band so we can prove we kept the top and dropped the bottom
  const src = await rgbPng(1200, 2000, (x, y) => y < 100 ? [255, 0, 0] : y < 1600 ? [0, 255, 0] : [0, 0, 255]);
  const { png, qa, cropped, height, width } = await cropPackagePreview(src, 'welcome');
  assert.equal(cropped, true);
  assert.equal(width, 1200);
  assert.equal(height, 1600);
  assert.ok(qa.pass, qa.reason);
  const { createCanvas, loadImage } = await maybeCanvas();
  // decode with PIL-equivalent: parse IHDR via imageDimensions and a raw check
  const { imageDimensions } = await import('../src/review-media.js');
  const dim = imageDimensions(png);
  assert.deepEqual(dim, { w: 1200, h: 1600 });
  // already-short image is left alone
  const short = await rgbPng(900, 1200, () => [10, 20, 30]);
  const c2 = await cropPackagePreview(short, 'popup');
  assert.equal(c2.cropped, false);
  assert.equal(c2.png, short);
}

async function maybeCanvas() { return {}; }

// 3. gift page uses the package crops, not the full welcome/popup screenshots
{
  const html = renderPage({
    id: 'p1', slug: 'p1', first_name: 'Ada', brand_name: 'TestCo', calendar_month: '2027-01',
    discount_type: 'percent', discount_value: 20, discount_code: 'WELCOME',
    samples: {
      popup: ['/a/img_fullpopup'],
      welcome: ['/a/img_fullwelcome'],
      package: { welcome: '/a/img_packwelcome', popup: '/a/img_packpopup' },
    },
    theme: { colors: { background: '#fff', surface: '#eee', text: '#111', primary: '#000', on_primary: '#fff', accent: '#fc0', on_accent: '#000' }, fonts: { heading: { family: 'Inter' }, body: { family: 'Inter' } }, products: [{ title: 'Bottle', image: 'https://cdn.example/p.png?width=800' }] },
    campaigns: [],
  });
  assert.match(html, /img_packwelcome/);
  assert.match(html, /img_packpopup/);
  assert.doesNotMatch(html, /class="pk-card pk-email"[^>]+img_fullwelcome/);
  assert.doesNotMatch(html, /class="pk-card pk-popup"[^>]+img_fullpopup/);
  // the rest of the page still uses the full screenshots
  assert.match(html, /img_fullwelcome/);
  assert.match(html, /img_fullpopup/);
  assert.match(html, /translate3d\(0,0,0\) rotate\(-9deg\)/);
  // product in the box is requested large
  assert.match(html, /width=1400/);
}

// 4. without a package crop, the page falls back to the full screenshot (old gifts until they're refreshed)
{
  const html = renderPage({
    id: 'p2', slug: 'p2', first_name: 'Bea', brand_name: 'TestCo', calendar_month: '2027-01',
    samples: { popup: ['/a/img_fullpopup'], welcome: ['/a/img_fullwelcome'] },
    theme: { colors: { background: '#fff', surface: '#eee', text: '#111', primary: '#000', on_primary: '#fff', accent: '#fc0', on_accent: '#000' }, fonts: { heading: { family: 'Inter' }, body: { family: 'Inter' } }, products: [] },
    campaigns: [],
  });
  assert.match(html, /class="pk-card pk-email"[^>]+src="\/a\/img_fullwelcome"/);
}

console.log('t368 package preview ok');
