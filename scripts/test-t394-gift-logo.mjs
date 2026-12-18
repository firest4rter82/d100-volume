// t394u: gift-page header logo always contrasts with the Brand × YOUR_AGENCY_NAME pill
import fs from 'node:fs';
import { giftLockupTreatment, giftHeaderLogoRec, GIFT_LOGO_TARGET, GIFT_LOGO_MIN } from '../src/logo-contrast.js';
import { evaluateGiftPageGates, evaluateEmailGates, GATES } from '../src/design/library/selfqa.js';
import { renderPage } from '../src/render.js';

let n = 0, failed = 0;
const ok = (c, m) => { n++; if (!c) { failed++; console.error('FAIL', m); } };
const eq = (a, b, m) => ok(a === b, m + ` (got ${JSON.stringify(a)})`);

const OUTIN = {
  logo: '/a/img_zryym79u2jdvs59zha',
  logo_meta: { kind: 'alpha', ink: [255, 255, 255], inkLum: 1, hasAlpha: true, v: 1 },
  colors: { background: '#eae5d6', surface: '#ffffff', text: '#001207', primary: '#1863dc', on_primary: '#ffffff', accent: '#6aa1ff', on_accent: '#111111' },
};

{
  const t = giftLockupTreatment(OUTIN.logo_meta, OUTIN.colors);
  eq(t.mode, 'darkened', 'v256: a white OutIn-style logo on a white pill is DARKENED (logo rules), the pill is not recoloured');
  eq(t.className, '', 'the pill gets no lockup-dark class');
  eq(t.invertYOUR_AGENCY_NAME, false, 'YOUR_AGENCY_NAME stays as is (the pill stays light)');
  eq(t.plate, false, 'no plate: darkening reads');
  eq(t.filter, 'brightness(0)', 'the darkened logo is flat black, opaque');
  ok(t.bg === '#ffffff', `the pill keeps its own surface colour (#ffffff), got ${t.bg}`);
  ok(t.contrast >= GIFT_LOGO_TARGET, `treated contrast is at least 4.5:1 (got ${t.contrast})`);
}

{
  const t = giftLockupTreatment({ kind: 'alpha', ink: [10, 20, 30] }, { surface: '#ffffff', text: '#111111' });
  eq(t.mode, 'as-stored', 'a dark wordmark on a white pill stays as stored');
  ok(t.contrast >= GIFT_LOGO_TARGET, 'dark-on-light already reads');
}

{
  const t = giftLockupTreatment({ kind: 'alpha', ink: [17, 17, 17] }, { surface: '#111111', text: '#111111', background: '#fafafa' });
  eq(t.mode, 'lightened', 'v256: a dark wordmark on a dark pill is LIGHTENED');
  eq(t.filter, 'brightness(0) invert(1)', 'the lightened logo is flat white, opaque');
  ok(t.contrast >= GIFT_LOGO_TARGET, 'lightened contrast meets the target');
}

{
  const t = giftLockupTreatment({ kind: 'lockup', ink: [40, 40, 200] }, { surface: '#ffffff', text: '#111111' });
  eq(t.mode, 'as-stored', 'a colour badge that already reads is kept as stored (not recolored, not boxed)');
}

{
  const g = evaluateGiftPageGates({ theme: OUTIN });
  ok(!g.failed.includes('logo_contrast'), 'OutIn passes logo_contrast after the darkened treatment');
  eq(g.treatment.mode, 'darkened', 'gift gate records the darkened treatment');
  ok(g.logos[0].where === 'gift header' && g.logos[0].contrast >= GIFT_LOGO_MIN, 'gift header logo rec is on the treated background');
}

{
  ok(GATES.includes('logo_contrast'), 'logo_contrast is a self-QA gate');
  const base = { slot: 'welcome-1', plan: { sections: [] }, cat: { products: [] }, dAudit: null, mAudit: null, heroBand: {}, dLib: { logos: [], markup: { found: [], remaining: [] } }, mLib: { logos: [], markup: { found: [], remaining: [] } } };
  const wash = { where: 'gift header', bg: '#ffffff', decision: 'as stored (1.0:1 on pill)', contrast: 1, solid: false };
  const g1 = evaluateEmailGates({ ...base, gift: { logos: [wash] } });
  ok(g1.failed.includes('logo_contrast') && /gift: logo in gift header/.test((g1.checks.logo_contrast.reasons || []).join(' ')), 'an unresolved wash-out on the gift header fails logo_contrast');
  const fixed = giftHeaderLogoRec(giftLockupTreatment(OUTIN.logo_meta, OUTIN.colors));
  const g2 = evaluateEmailGates({ ...base, gift: { logos: [fixed] } });
  ok(!g2.failed.includes('logo_contrast'), 'the treated gift header passes logo_contrast on the email gate too');
}

{
  const html = renderPage({
    id: '2q72q4fncgys', slug: 'outin', first_name: 'Reiko', brand_name: 'OutIn', calendar_month: '2027-01',
    theme: { ...OUTIN, fonts: { heading: { family: 'Inter' }, body: { family: 'Inter' } }, products: [] },
    campaigns: [],
  });
  ok(/class="lockup"/.test(html) && !/class="lockup lockup-dark"/.test(html), 'v256: the header pill is never recoloured for a logo');
  ok(/<img class="lg"[^>]*style="filter:brightness\(0\);"/.test(html), 'v256: the brand logo carries the darkened (opaque black) filter');
  ok(/data-lockup="darkened"/.test(html), 'rendered pill is marked darkened');
  ok(/img class="lg(?! has-plate)/.test(html) && /agency-logo/.test(html), 'brand logo is not a plate/black box; YOUR_AGENCY_NAME mark is still in the lockup');
  ok(/window\.__pickLogo=/.test(html), 'the page runs the shared logo picker (src/logo-rules.js)');
  ok(/__giftLogoQa/.test(html), 'client safety net measures contrast if meta is missing');
}

{
  const html = renderPage({
    id: 'p-dark', slug: 'kaia', first_name: 'A', brand_name: 'Kaia', calendar_month: '2027-01',
    theme: { logo: '/a/img_x', logo_meta: { kind: 'alpha', ink: [17, 17, 17], inkLum: 0.01 }, colors: OUTIN.colors, fonts: { heading: { family: 'Inter' }, body: { family: 'Inter' } }, products: [] },
    campaigns: [],
  });
  ok(/class="lockup"/.test(html) && !/class="lockup lockup-dark"/.test(html) && /data-lockup="as-stored"/.test(html), 'a dark logo on a white pill is left as stored');
}

{
  const njk = fs.readFileSync('templates/page.njk', 'utf8');
  const css = fs.readFileSync('templates/page.css', 'utf8');
  const js = fs.readFileSync('templates/page.js.txt', 'utf8');
  ok(/data-lockup/.test(njk) && /lockup_class/.test(njk), 'the gift template wires lockup treatment onto the header pill');
  ok(/\.lg\.has-plate/.test(css), 'CSS covers a tight plate (last resort), not a black box');
  ok(/t394u/.test(js) && /__pickLogo/.test(js) && !/dark-pill/.test(js), 'page JS auto-fits a low-contrast header logo with the shared picker');
}

if (failed) { console.error(`t394 gift logo FAILED ${failed}/${n}`); process.exit(1); }
console.log(`t394 gift logo ok (${n} checks)`);
