// t57 v225 (the owner t452u) focused checks
import { bindOrphansHtml, titleCase } from '../src/design/library/headings.js';
import { RETIRED_DIVIDERS } from '../src/design/library/assemble.js';
import { clipWords } from '../src/design/library/sections.js';
import { shortAnswer, cleanPopupSteps } from '../src/popup-copy.js';
import { monochromeAccentFix } from '../src/design/library/accent-read.js';
import { dedupeReviewsAcrossPlans, authorKey } from '../src/design/library/quality-lock.js';
import { reviewItemSet, applyVerdicts } from '../src/design/library/photo-preflight.js';
import { calTitle } from '../src/render.js';
import { RERENDER_FUTILE } from '../src/design/library/selfqa.js';
import { heroMatchStatus } from '../src/design/library/hero-match.js';
import { qaStatus } from '../src/gen-state.js';
import fs from 'node:fs';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok - ' + m); } else { fail++; console.log('FAIL ' + m); } };
const NB = '\u00A0';
// headline orphans
const h = bindOrphansHtml('THE PRE-DATE RITUAL.<br>7 MINUTES FLAT');
ok(h.includes('7' + NB + 'MINUTES'), 'a lone number is bound to the next word');
ok(bindOrphansHtml('Get 15% off today').includes('15%' + NB + 'off'), '15% OFF stays together');
ok(!/<br>\s*7\s*<br>/.test(bindOrphansHtml('RITUAL.<br>7<br>MINUTES')), 'no <br> before a single short token');
ok(/text-wrap:balance/.test(fs.readFileSync('src/design/library/assemble.js', 'utf8')), 'headings balance');
// dots
ok(RETIRED_DIVIDERS.has('dots'), 'dots divider retired');
const art = fs.readFileSync('src/design/library/art-director.js', 'utf8');
ok(!/'dots'/.test(art.match(/const TRANS = \[[^\]]*\]/)[0]), 'Haiku divider list has no dots');
ok(!/'dots'\]/.test(fs.readFileSync('src/design/library/variety.js', 'utf8')), 'variety has no dots');
// QA quieting
ok(RERENDER_FUTILE.includes('hero_gap'), 'hero_gap capped at 2 retries');
ok(/data-overlap-ok/.test(fs.readFileSync('src/design/library/collide.js', 'utf8')) && !/margin:0 auto -60px/.test(fs.readFileSync('src/design/library/sections-x.js', 'utf8')), 'R-POST: the review photo no longer overlaps the post (t469u), so no overlap exemption is needed');
ok(/a0 === 'products' && b0 === 'products'/.test(fs.readFileSync('src/design/library/page.js', 'utf8')), 'alternating product bands exempt from section_spacing');
const qs = qaStatus({ qa: { passed: false, failed: ['a', 'b', 'c'] } });
ok(qs.label === 'QA complete' && !/\d/.test(qs.label), 'no QA note counts in the UX');
const app = fs.readFileSync('src/dashboard/app.js.txt', 'utf8');
ok(/j\.status==='running'\)return ''/.test(app), 'no QA pill while generating');
// AI scene kept
ok(heroMatchStatus({ sections: [{ type: 'hero', variant: 'H-A', image: '/a/img_x', image_id: 'AI-KIT-s1', ai_scene: true }] }, { products: [] }).applies === false, 'AI-KIT scene is never swapped by the photo-match gate');
ok(/g === 'hero_product_match'/.test(fs.readFileSync('src/design/library/loop.js', 'utf8')), 'scene hero exempt in the ladder');
// hero blend
const pg = fs.readFileSync('src/design/library/page.js', 'utf8');
ok(!/\.hero-blend img|data-scene-alt/.test(pg.replace(/\/\/.*$/gm, '')), 'v263: no framed / white-blend hero runtime and no scraped-photo swap for a Muse scene');
const secs = fs.readFileSync('src/design/library/sections.js', 'utf8');
ok(!/hero-frame'/.test(secs.slice(secs.indexOf('export function heroFramed'), secs.indexOf('export function heroFramed') + 3000)), 'framed hero never renders a padded card');
// mobile
const asm = fs.readFileSync('src/design/library/assemble.js', 'utf8');
ok(/table\[width="536"\]/.test(asm) && /\.email table\{max-width:100% !important/.test(asm), 'every fixed-width card fits and centres on mobile');
// modal
const pj = fs.readFileSync('templates/page.js.txt', 'utf8'), pc = fs.readFileSync('templates/page.css', 'utf8');
ok(/addEventListener\('touchend'/.test(pj) && /addEventListener\('click',vClose/.test(pj) && /touch-action:manipulation/.test(pc) && /width:4[48]px;height:4[48]px/.test(pc), 'modal X: 44px, touch-action, first-tap close');
ok(/getBBox/.test(pj) && /getBBox/.test(fs.readFileSync('src/scrape.js', 'utf8')), 'SVG logos trimmed to their artwork (scrape + gift page)');
// calendar
ok(calTitle('the peptide present set: Why It Works') === 'The Peptide Present Set: Why It Works', 'calendar titles capitalised');
ok(/caffeine reset/.test(fs.readFileSync('src/calendar.js', 'utf8')) && /'tea \/ drink'/.test(fs.readFileSync('src/calendar.js', 'utf8')), 'calendar grounded in product facts; tea trope flagged');
// reviews
ok(clipWords('The texture is great and the smell is amazing, I use it every day without fail', 40).endsWith('…') && !/ama…$/.test(clipWords('the smell is amazing really', 16)), 'quotes cut at a word boundary');
ok(authorKey('INÊS M.') === authorKey('Inês M'), 'author key ignores accents');
const cat = { reviews: [{ quote: 'Quote one is long enough here', name: 'Inês M.', photo: '/a/img_1', photo_hash: 'abc' }, { quote: 'Quote two is long enough here', name: 'INES M', photo: '/a/img_2', photo_hash: 'abc' }, { quote: 'Quote three is long enough here', name: 'Lucia S.' }, { quote: 'Quote four is long enough here', name: 'Ana P.' }] };
const plans = { 'welcome-6': { sections: [{ type: 'hero', review_cards: cat.reviews.slice(0, 3) }] } };
const dd = dedupeReviewsAcrossPlans(plans, ['welcome-6'], cat);
const names = dd.plans['welcome-6'].sections[0].review_cards.map((r) => authorKey(r.name));
ok(new Set(names).size === names.length && names.length >= 2, 'same reviewer / same photo never twice in one email');
const rev = { quote: 'Salty tan is great', name: 'Lucia S.', item: { product: 'p1', name: 'Salty Tan', image: '/a/x' } };
const pl = { sections: [{ type: 'reviews', items: [rev] }] };
ok(reviewItemSet(pl).has(rev.item), 'review items detected');
applyVerdicts({ a: pl }, { p1: { pass: [], fail: ['/a/x'] }, p2: { pass: ['/a/y'], fail: [] } }, { products: [{ id: 'p1', name: 'Salty Tan' }, { id: 'p2', name: 'Caffeine Reset' }] });
ok(rev.item.product === 'p1' && rev.item.name === 'Salty Tan', 'a review card is never relabelled to another product');
// pop-up
ok(shortAnswer('When I want a glow without foundation.').length <= 30 && /^Glow without foundation$/.test(shortAnswer('When I want a glow without foundation.')), 'answer trimmed to <=30 chars');
ok(cleanPopupSteps({ question: 'q', answers: ['A very very long answer choice that wraps twice', 'b', 'c'] })[0].answers.every((a) => a.length <= 30), 'cleanPopupSteps caps answers');
// accent
ok(monochromeAccentFix({ accent: null, why: 'no saturated brand colour on the pages (monochrome site)' }, { accent: '#44be70', primary: '#1a1a1a' }).accent === '#1a1a1a', 'monochrome site: stale green accent cleared');
ok(monochromeAccentFix({ accent: '#123456' }, { accent: '#44be70' }) === null, 'a real accent read is untouched');
// postal + batch cap + cta
ok(!/\[Postal address goes here\]/.test(secs) && !/\[Postal address goes here\]/.test(fs.readFileSync('src/design/library/sections-y.js', 'utf8')), 'no postal placeholder');
ok(/CAMP_PARALLEL \|\| 4/.test(fs.readFileSync('src/pipeline.js', 'utf8')), '4 parallel campaign batches');
ok(/Explore the thinking/.test(art) && /CTA rule/.test(art), 'Haiku CTA grounded per send');
const ix = fs.readFileSync('src/index.js', 'utf8');
ok(/patchV225\(bustHeadshot/.test(ix) && /v225-fix-js/.test(ix), 'stored gift pages get the v225 viewer / calendar / logo fixes at serve time (no stored data changed)');
console.log((fail ? 't57 v225 FAILED ' : 't57 v225 PASS ') + pass + '/' + (pass + fail));
if (fail) process.exit(1);
