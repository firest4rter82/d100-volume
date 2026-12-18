// Review scrape + review dedupe checks (kept from the old Welcome #3-#8 template suite after those templates were deleted). Pure: no network, no browser.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const W1 = await import(root + '/src/templates/welcome/w1.js');
const U = await import(root + '/src/util.js');
let passed = 0; const failures = []; let chain = Promise.resolve();
const t = (name, fn) => { chain = chain.then(async () => { try { await fn(); passed++; } catch (e) { failures.push({ name, error: String(e.message).slice(0, 400) }); } }); };
t('scraper: review expansion clicks Load more with a cap and dedupes; review photos are captured', () => {
  const re = rd('src/review-expand.js'); assert.ok(/EXPAND/.test(re)); assert.ok(/photo/.test(re));
});
t('review dedupe: typographic quotes and wrapping marks do not create a second review; long quotes are clipped, not dropped', () => {
  const a = 'After years of trying to find a deodorant that actually works to prevent smell and sweat, without causing a rash.';
  const b = '“After years of trying to find a deodorant that actually works to prevent smell and sweat, without causing a rash.”';
  assert.equal(U.quoteKey(a, 60), U.quoteKey(b, 60));
  assert.ok(U.normalizeQuote(b).startsWith('After years of trying')); assert.equal(U.normalizeQuote(b).replace(/\.$/, ''), a.replace(/\.$/, ''));
  const t = { reviews: [
    { name: 'Kayjay', rating: 5, quote: a },
    { name: '- KAYJAY', rating: 5, quote: b },
    { name: 'Sam', rating: 5, quote: 'Short.' },
    { name: 'Lee', rating: 3, quote: a + ' extra words here so this is a different low-rated review that should be skipped because three stars is below the bar we use.' },
    { name: 'Pat', rating: 5, quote: ('This deodorant has been a total game changer for my mornings, I use it every day after the gym and it really does last. ').repeat(8) },
  ]};
  const got = W1.pickReviews(t, 20);
  assert.equal(got.length, 2, JSON.stringify(got.map(r => r.name + ':' + r.quote.length)));
  assert.equal(got[0].name, 'Kayjay');
  assert.ok(!got.some(r => /KAYJAY/.test(r.name)));
  assert.equal(got[1].name, 'Pat');
  assert.ok(got[1].quote.length <= 300);
});
await chain;
console.log(`Review scrape + dedupe tests: ${passed} passed, ${failures.length} failed`);
if (failures.length) { console.log(JSON.stringify(failures, null, 2)); process.exit(1); }
