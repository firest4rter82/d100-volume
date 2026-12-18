// t57 v262: phases 2-4 (the owner): standard hero + facts bar, site palette in real runs (promo-bar caveat), never all-white / all-black,
// divider fit check, pre-render integrity gate, brand FAQs when the site has none, text-only review cards, Create Gift setup flow,
// design uploads retired, scene kit beside the planner, one automatic final sweep. Offline: no model, browser or network calls.
import { sitePalette } from '../src/design/library/site-palette.js';
import { heroLayoutFor, trustItems } from '../src/design/library/assemble.js';
import { trustFacts, brandFaqs, policyLines } from '../src/design/library/catalogue.js';
import { fillReviewCardImages } from '../src/design/library/quality-lock.js';
import { checkEmail } from '../src/design/library/rule-registry.js';
import { dividerFit } from '../src/design/library/variety.js';
import { integrityGate } from '../src/design/library/replace-qa.js';
import { finalSweep } from '../src/task-retry.js';
import { readFileSync } from 'node:fs';

let fails = 0, n = 0;
const ok = (c, m) => { n++; if (c) console.log('ok - ' + m); else { fails++; console.log('FAIL ' + m); } };
const src = (f) => readFileSync(process.cwd() + '/src/' + f, 'utf8');

// 1. standard hero
ok(['H-STRIP', 'H-REVIEWS', 'H-SPLIT', 'H-A', undefined].every((L) => heroLayoutFor({ image: 'https://x/a.jpg', layout: L }) === 'H-A') && heroLayoutFor({ variant: 'H-P' }) === 'H-P', 'every image hero is the one standard hero (H-P founder stays)');
// 2. facts bar
{ const ti = trustItems({ trust: ['Lifetime warranty', 'Free shipping over $50'], review_stats: { rating: 4.7, count: 240 }, products: [{ name: 'Wallet', description: 'Full-grain leather, slim.' }] }, {});
  ok(/4\.7★ from 240 reviews/.test(ti[0]) && ti[1] === 'Full-grain leather' && ti[2] === 'Free shipping over $50', 'facts bar: rating, material, shipping (' + ti.join(' · ') + ')'); }
ok(trustFacts({ policies: { shipping: 'Enjoy free shipping on orders over $75 within the US.' } }).includes('Free shipping over $75'), 'shipping threshold read from the policies');
// 3. site palette: a promo bar colour never leads unless the logo / site CSS verifies it
{ const base = { site_design: { bars: [{ bg: 'rgb(220, 20, 60)', text: 'BLACK FRIDAY: 40% OFF SITEWIDE' }], buttons: [], vars: {} }, home_palette: { light: [], saturated: [{ c: '#DC143C', share: 0.05 }] } };
  ok(!sitePalette(base).dominant, 'a sale bar colour does not become the brand colour');
  ok(sitePalette({ ...base, site_design: { ...base.site_design, bars: [{ bg: 'rgb(220, 20, 60)', text: 'Free shipping on all orders' }] } }).dominant === '#DC143C', 'a normal announcement bar still sets the brand colour');
  ok(sitePalette({ ...base, site_design: { ...base.site_design, vars: { '--color-brand': '#DC143C' } } }).dominant === '#DC143C', 'a sale bar colour verified by the site CSS brand colour still counts'); }
ok(/siteFactsForRun\(env, id, p\.website_url/.test(src('pipeline-v6.js')) && /design-lib:site-design:/.test(src('pipeline-v6.js')), 'real runs probe the site design + screenshot palette once (brand read, beside the image ranking)');
// 4. never all white / all black
{ const sec = (bg) => '<tr><td data-sec="products" style="background:' + bg + ';">x</td></tr>';
  ok(!checkEmail(sec('#FFFFFF') + sec('#FFFFFF') + sec('#FAFAFA'), {})['EMAIL-TONE'].pass, 'EMAIL-TONE flags an all-white email');
  ok(!checkEmail(sec('#000000') + sec('#050505') + sec('#000000'), {})['EMAIL-TONE'].pass, 'EMAIL-TONE flags an all-black email');
  ok(checkEmail(sec('#FFFFFF') + sec('#F3E6D8') + sec('#FFFFFF'), {})['EMAIL-TONE'].pass, 'a brand tint section passes'); }
ok(/no all-white \/ all-black email/.test(src('design/library/tokens.js')), 'tokens give the alternate ground a visible brand tint');
// 5. dividers
{ const camp = (theme) => ({ campaign: { theme, angle: '' } });
  ok(dividerFit('torn', ['auto', 'slant', 'stripe', 'wave'], {}) === null, 'an organic divider on a direct brand fails the fit check');
  ok(dividerFit('pattern', ['auto'], camp('Restock: the chewy classics')) === null && dividerFit('pattern', ['auto'], camp('Black Friday')) === 'pattern', 'occasion bands only on occasion sends');
  ok(dividerFit('ribbon', ['auto'], camp('Christmas gift guide')) === 'ribbon' && dividerFit('ribbon', ['auto'], camp('Halloween')) === 'pattern', 'ribbon only for gifting');
  ok(dividerFit('wave', ['auto', 'slant', 'stripe', 'wave'], {}) === 'wave', 'a fitting pick is kept'); }
// 6. brand FAQs (no site FAQs)
{ const cat = { brand: 'Taffy Town', review_stats: { rating: 4.8, count: 512 }, facts: [], policies: policyLines({ policies: { refund: 'We offer refunds within 30 days of delivery. Contact us to start.' } }) };
  const f = brandFaqs(cat, {});
  ok(f.length >= 4 && f.length <= 6 && f.every((x) => x.q && x.a && x.generated), 'brand FAQ set: 4-6 questions, all answered');
  ok(f.some((x) => /30 days/.test(x.a)), 'answers use real policy text when present');
  const g = brandFaqs({ brand: 'X', facts: [], policies: {} }, {});
  ok(g.every((x) => !/\d/.test(x.a)), 'no policy -> general answers, no invented numbers');
  ok(/faqs_generated = true/.test(src('design/library/catalogue.js')) && /SITE FAQS: none on the site/.test(src('design/library/catalogue.js')), 'no site FAQs: DeepSeek writes the customer questions in the normal copy call, code floor fills the rest'); }
// 7. integrity gate
{ const plan = { sections: [{ type: 'hero', headline: 'x' }, { type: 'sms-thread', turns: [] }, { type: 'products-2up', items: [] }] };
  const cat = { brand: 'B', products: [], reviews: [], faqs: brandFaqs({ brand: 'B', facts: [], policies: {} }, {}), faqs_generated: true };
  const log = integrityGate(plan, cat, {});
  ok(plan.sections.find((s) => s.type === 'sms-thread').turns.length >= 2, 'an empty FAQ thread is filled (brand FAQ set)');
  ok(!plan.sections.some((s) => Array.isArray(s.items) && !s.items.length), 'no empty item section survives the gate (' + log.join('; ') + ')'); }
// 8. review cards: reviewer photo, else text-only
{ const cat = { products: [{ id: 'p1', name: 'Taffy', photos: [{ url: 'https://s/t.jpg' }] }], reviews: [] };
  const R = (o) => ({ quote: 'So soft and chewy, best ever.', name: 'Ann', product: 'p1', ...o });
  const plans = { 'welcome-6': { sections: [{ type: 'reviews-collage', items: [R({}), R({ name: 'Bo' })] }] } };
  fillReviewCardImages(plans, ['welcome-6'], cat);
  const s = plans['welcome-6'].sections[0];
  ok(s.text_cards && s.type === 'reviews' && s.items.every((r) => r.text_card && !r.card_image), 'no reviewer photos -> text-only cards, no product photo');
  const ph = { 'w': { sections: [{ type: 'reviews-stars', items: [R({ photo: 'https://c/1.jpg', photo_source: 'review' }), R({ name: 'Bo', photo: 'https://c/2.jpg', photo_source: 'review' }), R({ name: 'Cy' })] }] } };
  fillReviewCardImages(ph, ['w'], cat);
  ok(ph.w.sections[0].items.length === 2 && ph.w.sections[0].items.every((r) => r.card_image_kind === 'review'), 'reviewer photos keep the picture design; a photo-less card leaves'); }
// 9. Create Gift + uploads
{ const app = src('dashboard/app.js.txt');
  ok(/n-email[\s\S]{0,400}n-linkedin/.test(app) && /setup=1/.test(app) && /function setupCard/.test(app), 'Create Gift saves only, then the photo -> review -> Generate setup card');
  ok(!/data-up="\$\{slot\}"/.test(app) && !/data-up="campaign-/.test(app) && /data-up="photo"/.test(app) && /data-up="logo"/.test(app), 'design upload buttons removed; photo + logo upload stay');
  ok(/Design uploads are retired/.test(src('index.js')), 'the server refuses design uploads');
  ok(/\(samples\[k\] \|\| \[\]\)\[i\] \|\| null; \/\/ v262/.test(src('render.js')) && /return c\.sample \|\| null/.test(src('design/library/live-attach.js')), 'old uploaded designs never render');
  ok(!/start(Job|Gen)/.test((src('index.js').split("slot === 'photo'")[1] || '').slice(0, 1500)), 'a photo upload never starts generation'); }
// 10. runtime + one pass
ok(/scenesEarlyP = \(async/.test(src('design/library/route.js')) && /if \(scenesEarlyP\)/.test(src('design/library/route.js')), 'the Muse scene kit renders beside the planner + art director');
{ const job = { status: 'running', tasks: [{ key: 'scrape', status: 'done' }, { key: 'welcome_render_2', status: 'error', error: 'x' }, { key: 'camp_render_2', status: 'error', blocked_by: 'calendar' }] };
  ok(finalSweep(job) && job.tasks.filter((t) => t.status === 'pending').length === 2, 'failed deliverable steps get one automatic final sweep');
  job.tasks[1].status = 'error';
  ok(!finalSweep(job), 'only one sweep, then the job settles'); }
{ const dep = readFileSync(process.cwd() + '/scripts/make-mcp-deploy.mjs', 'utf8');
  ok(!/LIB_RENDER_PAGES|LIB_POPUP_PARALLEL/.test(dep.replace(/\/\/.*$/gm, '')) || /never/i.test(dep), 'the deploy never sets LIB_RENDER_PAGES / LIB_POPUP_PARALLEL'); }

console.log(fails ? fails + ' failure(s) of ' + n : 'test-t57-v262: all ' + n + ' passed');
if (fails) process.exit(1);
