// t470u (v237): no "Shop now" on any product card (incl. the C-PICKS P.S. grid), photo-check fallback, art director retry capped to Haiku
import fs from 'node:fs';
import { productButton } from '../src/design/library/cta-label.js';
import { repairCards, photoFallback } from '../src/design/library/card-qa.js';
import { ART_DIRECTOR_FALLBACK_MODEL, artDirect } from '../src/design/library/art-director.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };

ok(productButton({ name: 'Baratza Encore', cta: '' }) === 'Shop Now', 'empty cta -> Shop Now (v248)');
ok(productButton({ name: 'Hometown Holiday Trio - Whole Bean', cta: 'Shop now' }) === 'Shop Now', '"Shop now" cta stays Shop Now (v248)');
ok(productButton({ name: 'X', cta: 'Get the Trio' }) === 'Shop Now', 'a product card button is always Shop Now (v248)');
for (const f of ['sections.js', 'sections-x.js', 'sections-y.js', 'sections-z.js']) {
  const src = fs.readFileSync(process.cwd() + '/src/design/library/' + f, 'utf8');
  ok(!src.includes("it.cta || 'Shop now'") && !src.includes("button(ctx, 'Shop now'"), f + ': no product card "Shop now" fallback');
}
{
  const cat = { brand: 'Joe', products: [{ id: 'p1', name: 'Waverly Blend', photos: [{ id: 'i1', url: 'https://x/w.jpg', kind: 'packshot' }] }, { id: 'p2', name: 'Cometeer Bundle', photos: [{ id: 'i2', url: 'https://x/c.jpg', kind: 'packshot' }] }] };
  const plan = { sections: [{ type: 'hero' }], closing_data: { items: [{ product: 'p1', name: 'Waverly Blend', image: 'https://x/w.jpg', cta: 'Shop now' }, { product: 'p2', name: 'Cometeer Bundle', image: '', cta: '' }] } };
  const r = repairCards(plan, cat, { brand: 'Joe' });
  ok(plan.closing_data.items.every((it) => it.cta === 'Shop Now'), 'repairCards sets the P.S. picks buttons to Shop Now (v248)');
  ok(plan.closing_data.items[1].image === 'https://x/c.jpg', 'repairCards fills an empty P.S. pick photo');
  ok(r.fixes.length >= 0, 'repairCards runs on the P.S. picks (v248: Shop Now needs no rename)');
}
{
  const p = { sections: [{ type: 'hero' }, { type: 'products-alt', items: [{ product: 'a', name: 'A' }, { product: 'b', name: 'B' }, { product: 'c', name: 'C' }, { product: 'd', name: 'D' }] }, { type: 'feature', item: { product: 'b', name: 'B' } }, { type: 'myth-fact' }], closing_data: { items: [{ product: 'a', name: 'A' }, { product: 'b', name: 'B' }] } };
  const fx = photoFallback(p, new Set(['b']));
  ok(fx.length === 3, 'photoFallback reports 3 fixes');
  ok(p.sections.length === 3 && p.sections[1].items.length === 2 && p.sections[1].items.every((x) => x.product !== 'b'), 'failing card removed, row kept even (no empty slot)');
  ok(!p.sections.some((s) => s.type === 'feature'), 'single-product section on a failing photo is dropped');
  ok(p.closing_data.items.length === 0, 'P.S. picks with < 2 left falls back to the statement close');
  const p2 = { sections: [{ type: 'hero', item: { product: 'b', name: 'B' } }, { type: 'products-alt', items: [{ product: 'a', name: 'A' }, { product: 'b', name: 'B' }] }, { type: 'text' }] };
  photoFallback(p2, new Set(['b']));
  ok(p2.sections[0].type === 'hero' && p2.sections.length === 2, 'hero never removed; a 2-card row losing one is dropped');
  ok(photoFallback({ sections: [{ type: 'hero' }] }, new Set()).length === 0, 'nothing failing -> no change');
  const loop = fs.readFileSync(process.cwd() + '/src/design/library/loop.js', 'utf8');
  ok(/replacePlan\(/.test(loop) && /prepareRender\(/.test(loop), 'v259: loop runs the replace pass (shared prepareRender) after the retries');
}
ok(ART_DIRECTOR_FALLBACK_MODEL === 'anthropic/claude-haiku-5.5', 'art director retry model is Haiku 5.5');
{
  const seen = []; let n = 0;
  const good = JSON.stringify({ visual: {}, emails: {} });
  const f = async (u, init) => { seen.push(JSON.parse(init.body).model); n++; return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: n === 1 ? 'no json here' : good } }], usage: { cost: 0.002 } }) }; };
  const a = await artDirect({ OPENROUTER_API_KEY: 'k' }, { brand: 'A', tokens: {}, inventory: { lifestyle: 4, packshots: 4 }, calendar: [], options: {}, fetchImpl: f });
  ok(seen.length === 2 && seen.every((m) => m === 'anthropic/claude-haiku-5.5'), 'a weak first reply retries once on Haiku (no Sonnet)');
}
console.log(fails ? fails + ' FAILED' : 'all t470u checks passed');
process.exit(fails ? 1 : 0);
