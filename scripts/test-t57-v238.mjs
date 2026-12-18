// t471u (v238): founder-picks card layout, skin accent on bordered cards, price-badge overlay, baked-text photo guard
import fs from 'node:fs';
import { skinStyle } from '../src/design/library/skin.js';
import { repairCards } from '../src/design/library/card-qa.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const rd = (f) => fs.readFileSync(process.cwd() + '/src/design/library/' + f, 'utf8');
const sk = { card: 'flat', radius: 16, surface: 'tonal', ink: '#083F5E', accent: '#118ACB' };
ok(/inset 0 4px 0/.test(skinStyle(sk, {})), 'a plain tonal card keeps its top accent');
ok(!/inset/.test(skinStyle(sk, { edged: true })), 'a card with its own border takes no inset accent');
const sx = rd('sections-x.js');
ok(/class="x-offset-card"[^>]*style="table-layout:fixed;/.test(sx) && /width="216" valign="middle" style="width:216px;box-sizing:border-box;/.test(sx), 'offset card: fixed layout, 216px photo column');
ok(/data-overlay="1"/.test(rd('sections-y.js')) && /closest\('\[data-overlay\]'\)/.test(rd('collide.js')), 'price badge on a photo is an intentional overlay, not a collision');
ok(/\\\/a\\\/img_/.test(rd('selfqa.js')), 'own uploaded portrait is never a label panel');
{
  const cat = { brand: 'Joe', bad_images: new Set(['create-your-joe.gif']), products: [{ id: 'p1', name: 'Create Your Joe', photos: [{ id: 'g', url: 'https://x/create-your-joe.gif', kind: 'packshot' }, { id: 'ok', url: 'https://x/bag-front.jpg', kind: 'packshot' }] }, { id: 'p2', name: 'Hat', photos: [{ id: 'g2', url: 'https://x/create-your-joe.gif', kind: 'packshot' }] }] };
  const plan = { sections: [{ type: 'products-ticks', items: [{ product: 'p1', name: 'Create Your Joe', image: 'https://x/create-your-joe.gif', cta: 'Shop Create Your Joe' }, { product: 'p2', name: 'Hat', image: 'https://x/create-your-joe.gif', cta: 'Shop Hat' }] }] };
  const r = repairCards(plan, cat, {});
  const items = (plan.sections[0] || { items: [{}] }).items;
  const p3 = { sections: [{ type: 'products-ticks', items: [{ product: 'p1', name: 'Create Your Joe', image: 'https://x/create-your-joe.gif', cta: 'Shop Create Your Joe' }, { product: 'p1', name: 'Create Your Joe B', image: 'https://x/other.jpg', cta: 'Shop B' }] }] };
  repairCards(p3, cat, {});
  ok(p3.sections[0].items[0].image === 'https://x/bag-front.jpg', 'baked-text photo swapped for the product\'s own clean photo before render');
  const p4 = { sections: [{ type: 'hero' }, { type: 'feature', item: { product: 'p2', name: 'Hat', image: '' } }] };
  repairCards(p4, cat, {});
  ok(p4.sections.length === 1, 'a single-product section with no clean photo is dropped');
  ok(!plan.sections.length, 'a row left with one card (no clean photo for the other) is dropped, never refilled with the flagged photo or shown as an empty tile');
  ok(r.fixes.length >= 2, 'fixes are reported');
}
console.log(fails ? fails + ' FAILED' : 'all t471u checks passed');
process.exit(fails ? 1 : 0);
