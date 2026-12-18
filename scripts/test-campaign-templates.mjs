// Review scrape checks (kept from the old locked-campaign template suite after those templates were deleted). Pure: no network, no browser.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const RX = await import(root + '/src/review-expand.js');
let passed = 0; const failures = []; let chain = Promise.resolve();
const t = (name, fn) => { chain = chain.then(async () => { try { await fn(); passed++; } catch (e) { failures.push({ name, error: String(e.message).slice(0, 400) }); } }); };

t('review scrape: next-page arrows are clicked inside review widgets only, pages accumulate', () => {
  for (const x of ['Next', 'Next page', '›', '»', 'Go to next page']) assert.ok(RX.NEXT_LABEL_RE.test(x), x);
  for (const x of ['Add to cart', 'Shop now', 'Previous']) assert.ok(!RX.NEXT_LABEL_RE.test(x), x);
  new Function('return ' + RX.NEXT_JS); assert.ok(/inWidget\(el\)/.test(RX.NEXT_JS) && /pagination|paginate/.test(RX.NEXT_JS));
  const src = rd('src/review-expand.js'); assert.ok(/NEXT_JS/.test(src.slice(src.indexOf('export async function expandPage'))) && /acc\.set/.test(src));
});
t('accumulating expandPage keeps every page of a paginated widget', async () => {
  let pageN = 0; const pagesOf = [[1, 2, 3], [4, 5, 6], [7, 8]];
  const mk = (n) => ({ quote: `Review ${n}: this really works for me and I would buy it again without a second thought.`, name: 'A', rating: 5 });
  const page = { evaluate: async (x) => { const s = String(x); if (s.includes('const NEXT =')) { if (pageN < 2) { pageN++; return 'Next'; } return null; } if (s.includes('const MORE =')) return null; if (s.includes('REV =') && s.includes('photo')) return pagesOf[pageN].map(mk); return null; } };
  const r = await RX.expandPage(page, { maxClicks: 8, deadline: Date.now() + 60000 });
  assert.equal(r.reviews.length, 8); assert.equal(r.pages, 2);
});

await chain;
console.log(`Review scrape tests: ${passed} passed, ${failures.length} failed`);
if (failures.length) { console.log(JSON.stringify(failures, null, 2)); process.exit(1); }
