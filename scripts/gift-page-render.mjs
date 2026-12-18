// t433u helper: render the YMT gift page (same renderPage the Worker uses) to a file. Offline.
import fs from 'node:fs';
import { renderPage } from '../src/render.js';
const p = JSON.parse(fs.readFileSync(process.env.IN || '../t61-fixtures/ymt-prospect.json', 'utf8'));
if (typeof p.campaigns === 'string') p.campaigns = JSON.parse(p.campaigns);
if (typeof p.theme === 'string') p.theme = JSON.parse(p.theme);
fs.writeFileSync(process.env.OUT || '/tmp/gift-ymt.html', renderPage(p, { preview: process.env.PREVIEW === '1' }));
console.log('rendered', process.env.OUT || '/tmp/gift-ymt.html');
