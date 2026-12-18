// CTA colour: the site's button accent is used only when no logo colours exist and the scrape does not mark it as a non-button colour.
import assert from 'node:assert/strict';
import { brandPalette, isNeutral } from '../src/brand-palette.js';
let fails = 0;
const t = (name, fn) => { try { fn(); console.log('ok -', name); } catch (e) { fails++; console.log('FAIL -', name, '::', e.message.split('\n')[0]); } };
const curie = { colors: { background: '#ffffff', surface: '#fff9f0', text: '#000000', primary: '#55acfa', accent: '#ffdd6e', accent_on_button: true } };
t('no logo colours + accent is a button colour -> yellow CTA (Curie)', () => assert.equal(brandPalette(curie).cta.toLowerCase(), '#ffdd6e'));
t('no logo colours + accent not a button colour -> accent never the CTA', () => {
  const th = { colors: { ...curie.colors, accent_on_button: false } };
  assert.notEqual(brandPalette(th).cta.toLowerCase(), '#ffdd6e');
});
t('logo colours present -> site accent ignored unless the logo uses it (Ridge red promo)', () => {
  const th = { logo_colors: ['#070a09', '#f2f2f2'], colors: { background: '#ffffff', surface: '#fbf7f0', text: '#070a09', primary: '#070a09', accent: '#ff5e5e', accent_on_button: true } };
  const cta = brandPalette(th).cta.toLowerCase();
  assert.notEqual(cta, '#ff5e5e', 'Ridge red must not become the CTA');
});
t('scrapes without the flag (older data) with no logo colours still allow the readable accent', () => {
  const th = { colors: { background: '#ffffff', surface: '#fff9f0', text: '#000000', primary: '#55acfa', accent: '#ffdd6e' } };
  assert.equal(brandPalette(th).cta.toLowerCase(), '#ffdd6e');
});
t('neutral: near-black and grey are neutral, a saturated blue is not', () => { assert.equal(isNeutral('#070a09'), true); assert.equal(isNeutral('#888888'), true); assert.equal(isNeutral('#55acfa'), false); });
t('Ridge with black ink logo: the ink stays the primary, the red promo accent is not the CTA', () => {
  const th = { logo_colors: ['#070a09', '#ffffff'], colors: { background: '#ffffff', surface: '#fbf7f0', text: '#070a09', primary: '#070a09', accent: '#ff5e5e', accent_on_button: true } };
  const pal = brandPalette(th);
  assert.equal(pal.primary.toLowerCase(), '#070a09');
  assert.notEqual(pal.cta.toLowerCase(), '#ff5e5e');
});
if (fails) { console.log('PALETTE CTA TESTS FAIL:', fails); process.exit(1); }
console.log('PALETTE CTA TESTS PASS');
