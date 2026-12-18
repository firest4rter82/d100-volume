// Local check: render the Tower 28 sample prospect to /tmp/gp/index.html with the v2 scraped theme.
import fs from 'node:fs';
import { renderPage } from '../dist/render.node.mjs';
import { campaignsFor } from '../src/presets.js';
const t = JSON.parse(fs.readFileSync('/tmp/gp/brand/theme.json', 'utf8'));
const theme = { ...t, logo: '/brand/' + t.logo, favicon: '/brand/' + t.favicon, home: '/brand/home.png', products: t.products.map(p => ({ ...p, image: '/brand/' + p.image })) };
const withSamples = process.argv[2] !== 'empty';
const camps = campaignsFor(2026, 12, t.products.map(p => p.title.replace(/[®™]/g, ''))).map((c, i) => ({ ...c, sample: withSamples ? `/designs/campaign-${String(i + 1).padStart(2, '0')}.jpg` : null }));
const p = { id: 'local', slug: 'tower28', first_name: 'Sarah', brand_name: 'Tower 28', discount_percent: 15, discount_code: 'WELCOME15', calendar_month: '2026-12',
  loom_url: 'https://loom.com/share/abcdef0123456789abcdef0123456789', theme, campaigns: camps,
  bullets: ['A 4-step pop-up built to capture 10–12% of visitors', 'An 8-part welcome series, designed and written for {brand}', '15 campaigns for {month}, ready to schedule'],
  samples: withSamples ? { popup: [1, 2, 3, 4].map(i => `/designs/popup-${i}.jpg`), welcome: [1, 2, 3, 4, 5, 6, 7, 8].map(i => `/designs/welcome-${i}.jpg`) } : {},
  prospect_photo: process.argv[3] || null };
fs.writeFileSync('/tmp/gp/index.html', renderPage(p));
fs.writeFileSync('/tmp/gp/preview.html', renderPage(p, { preview: true }));
console.log('ok');
