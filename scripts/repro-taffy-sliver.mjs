// t57 v248: offline reproduction of the Taffy C11 footer sliver (M-CARD body, closing->footer slant)
import fs from 'node:fs';
import { visualClean } from '../src/design/library/visual-clean.js';
const f = process.argv[2] || '/workspace/t57-logs/taffy/kv/pjv3sa41ykc3__campaign-11__html.txt';
let h = fs.readFileSync(f, 'utf8');
const BR = /<tr><td data-sec="transition" data-bridge="closing-footer"[^]*?<\/tr>/;
const row = h.match(BR)[0];
console.log('stored bridge:', row.match(/background:(#[0-9A-Fa-f]{6})/)[1], 'fill', row.match(/fill="(#[0-9A-Fa-f]{6})"/)[1]);
// what assemble built before the clean-up: from = the last section colour (navy reminder), to = footer
const pre = row.replace(/#FFFBF5/g, '#35334B');
const out = visualClean(h.replace(row, pre)).html;
const r2 = out.match(BR)[0];
console.log('after visualClean:', r2.match(/background:(#[0-9A-Fa-f]{6})/)[1], 'fill', r2.match(/fill="(#[0-9A-Fa-f]{6})"/)[1]);
