// Dec 17 (Bella All Natural): geo-blocked browser homepage -> recover colours, logo and favicon from the fetched storefront HTML.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { themeBitsFromHtml, browserSawBlockPage, iconsFromHtml, GEO_BLOCK_RE } from '../src/scrape.js';
import { pickPalette } from '../src/palette.js';
import { brandPalette } from '../src/brand-palette.js';
import { giftPageTint } from '../src/design/library/rule-registry.js';
import { popAccent } from '../src/pop-accent.js';
import { renderPage } from '../src/render.js';
let fails = 0;
const t = (name, fn) => { try { fn(); console.log('ok -', name); } catch (e) { fails++; console.log('FAIL -', name, '::', e.message.split('\n')[0]); } };
const src = fs.readFileSync('scripts/fixtures/bella-storefront.html', 'utf8');
const url = 'https://www.bellaallnatural.com/';
const bellaCheck = { visual: { ok: true, overlay: false, what: "Page shows a 'Restricted Access' geo-block message, not a cookie banner, pop-up, or modal overlay" } };

t('Bella stored home_check (geo-block) is detected', () => assert.equal(browserSawBlockPage({ _home_check: bellaCheck }), true));
t('a normal homepage check is not a block page', () => assert.equal(browserSawBlockPage({ _home_check: { visual: { what: 'no overlay' } }, meta: { title: 'Taffy' } }), false));
t('block page body text is detected', () => assert.equal(browserSawBlockPage({ _page_text: 'Restricted Access Sorry, you cannot visit our store from your current location.' }), true));
t('storefront HTML yields Bella icon links and the pink logo file', () => {
  const h = themeBitsFromHtml(src, url);
  assert.equal(h.icons.length, 7);
  assert.match(h.icons[0].href, /FAV-ICON-BELLA-ALL-NATURAL/);
  assert.match(h.logo, /BellaAllNatural_logo/);
  assert.equal(h.blocked, false);
});
const h = themeBitsFromHtml(src, url);
const recovered = pickPalette({ vars: h.vars, bgs: h.bgs, buttons: h.buttons, links: [], meta: { themeColor: h.themeColor }, textColor: h.textColor });
t('recovered palette accent is Bella pink #fd46b0', () => assert.equal(recovered.accent.toLowerCase(), '#fd46b0'));
const bp = brandPalette({ colors: recovered });
t('gift page ground becomes a light pink, not white', () => {
  const tint = giftPageTint(recovered, bp);
  assert.ok(tint, 'tint expected');
  assert.notEqual(tint.background.toLowerCase(), '#ffffff');
  const [r, g, b] = [1, 3, 5].map(i => parseInt(tint.background.slice(i, i + 2), 16));
  assert.ok(r > g && b > g, 'pink tint ' + tint.background);
});
t('gift page pop colour is Bella pink, not the default blue', () => assert.equal(popAccent(recovered, bp, { theme: { colors: recovered, brand_palette: bp } }).pop.toLowerCase(), '#fd46b0'));

// the stored Bella scrape (geo-blocked): black/grey palette
const blockedColors = { background: '#ffffff', surface: '#f3f3f3', text: '#000000', primary: '#000000', on_primary: '#ffffff', accent: '#737373', accent_on_button: false, on_accent: '#ffffff', button_radius: '0px' };
const blockedBp = { paper: '#F3F3F3', tint: '#D6D6D6', tint2: '#B3B3B3', primary: '#000000', cta: '#000000', deep: '#000000', text: '#111111' };
t('documents the failure: blocked palette gives default blue pop and no tint', () => {
  assert.equal(popAccent(blockedColors, blockedBp, { theme: { colors: blockedColors, brand_palette: blockedBp } }).pop, '#0b6bff');
  assert.equal(giftPageTint(blockedColors, blockedBp), null);
});
const prospect = (theme) => ({ id: 'x', slug: 'bellaallnatural', brand_name: 'Bella All Natural', first_name: 'Daisy', website_url: url, theme, designs: {}, samples: {}, campaigns: [], status: 'ready' });
t('gift page favicon uses the stored brand favicon when the scrape saved one', () => {
  const html = renderPage(prospect({ url, colors: recovered, brand_palette: bp, favicon: '/a/img_bellafav' }));
  assert.match(html, /<link rel="icon" href="\/a\/img_bellafav">/);
});
t('gift page favicon falls back to the YOUR_AGENCY_NAME icon only when no brand favicon exists', () => {
  const html = renderPage(prospect({ url, colors: blockedColors, brand_palette: blockedBp, favicon: null }));
  assert.match(html, /<link rel="icon" href="\/static\/agency-icon\.png">/);
});
t('scrape wires the recovery before colours are picked and the favicon HTML fallback', () => {
  const s = fs.readFileSync('src/scrape.js', 'utf8');
  const fin = s.slice(s.indexOf('async function finish(env, url, d) {'));
  assert.ok(fin.indexOf('recoverBlockedHomepage(env, url, d)') < fin.indexOf('const colors = pickPalette(d)'));
  assert.match(fin, /if \(!favicon && d\._method === 'browser'\)/);
});
if (fails) { console.log('BELLA GEO-BLOCK TESTS FAIL:', fails); process.exit(1); }
console.log('BELLA GEO-BLOCK TESTS PASS');
