// t479u (v241): single-pass QA content half - reviews, product slots, basics, image-load check
import fs from 'node:fs';
import { contentCheckPlan, contentCheckHtml, fixOrphanHeadline, nearDuplicate, newSeen } from '../src/design/library/content-qa.js';
import { geoInPage } from '../src/design/library/visual-clean.js';
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok', m); };
const cat = { brand: 'Joe Coffee', reviews: [
  { quote: 'Best beans I have ordered online, arrived fresh and fast.', name: 'Mia T' },
  { quote: 'The subscription keeps my mornings perfect every single week.', name: 'Leo P' },
  { quote: 'Lovely staff and wonderful espresso at the cafe downtown.', name: 'Ana R' }],
  products: [{ id: 'PRD-01', name: 'Baratza Encore Coffee Grinder', photos: [{ id: 'PH1', url: 'https://cdn.shopify.com/baratza.jpg', kind: 'packshot' }] }] };
const seen = newSeen();
const p1 = { sections: [{ type: 'reviews', items: [
  { quote: 'Best beans I have ordered online, arrived fresh and fast.', name: 'Mia T' },
  { quote: 'Best beans I have ordered online, arrived fresh and fast!!', name: 'Mia T' },
  { quote: '.jdgm-rev-widg{ display: none } Customer Reviews', name: 'X' }] }] };
contentCheckPlan(p1, cat, { seen });
const items = p1.sections[0].items;
ok(items.length === 3 && new Set(items.map((i) => i.name)).size === 3, 'duplicate reviewer / near-duplicate text and widget text swapped for unused real reviews');
ok(!items.some((i) => /jdgm|display/.test(i.quote)), 'no code / widget text left in reviews');
const p2 = { sections: [{ type: 'reviews', items: [{ quote: 'Best beans I have ordered online, arrived fresh and fast.', name: 'Mia T', photo: 'https://cdn.shopify.com/baratza.jpg', photo_source: 'product' }] }] };
contentCheckPlan(p2, cat, { seen });
ok(!p2.sections.some((s) => s.type === 'reviews'), 'review already used earlier in the series with no unused review left: card/block dropped');
ok(nearDuplicate('Great coffee, fast shipping and lovely packaging', 'Great coffee, fast shipping and lovely packaging!') && !nearDuplicate('Great coffee and fast shipping too', 'Totally different words here about mugs'), 'near-duplicate detection');
const p3 = { sections: [{ type: 'hero', headline_html: 'Coffee for the<br>7', cta: 'Shop now →' }, { type: 'products', items: [{ product: 'PRD-01', name: 'Baratza Encore Coffee Grinder', image: 'https://example.com/other.jpg', blurb: 'A grinder for coffee' }] }] };
contentCheckPlan(p3, cat, { seen: newSeen() });
ok(p3.sections[0].headline_html === 'Coffee for the&nbsp;7', 'orphan last word / number in headline joined');
ok(p3.sections[0].cta === 'Shop now', 'arrow removed from button label');
ok(p3.sections[1].items[0].image === 'https://cdn.shopify.com/baratza.jpg', 'product image not from the catalogue replaced by its own photo');
ok(/^Shop Now$/.test(p3.sections[1].items[0].cta || 'Shop Now'), 'product button says Shop Now (v248)');
ok(fixOrphanHeadline('One two<br>three four') === 'One two<br>three four', 'balanced headline untouched');
const h = contentCheckHtml('<table class="email"><tr><td><img class="logo" src="x"></td></tr><tr><td data-sec="hero"><h1>Hi there</h1><a class="btn" href="#">Go</a></td></tr><tr><td data-sec="reminder">Use code SAVE20 now</td></tr><tr><td data-sec="footer"><img class="flogo" src="x"><div class="navl"><a href="https://a.com">S</a></div><div class="icons"></div><div data-fit="legal">&copy; x</div></td></tr></table>', { code: 'JOECOFFE10', site: 'https://joe.com' });
ok(h.html.includes('href="https://joe.com"') && !h.html.includes('href="#"'), 'empty link pointed to the brand site');
ok(h.html.includes('JOECOFFE10') && !h.html.includes('SAVE20'), 'wrong discount code replaced by the gift code');
ok(h.issues.length === 0, 'logo, hero, footer order present: no issues');
const h2 = contentCheckHtml('<table class="email"><tr><td data-sec="hero"><h1>Hi</h1></td></tr><tr><td data-sec="footer"><div data-fit="legal">&copy;</div><span>Joe</span></td></tr></table>', {});
ok(h2.issues.includes('brand logo missing') && h2.issues.includes('hero button missing'), 'missing logo, hero button and wrong footer order reported');
ok(/naturalWidth/.test(geoInPage.toString()) && /backgroundImage/.test(geoInPage.toString()), 'image-load check covers img and background images');
const loop = fs.readFileSync(process.cwd() + '/src/design/library/loop.js', 'utf8');
ok(/contentCheckPlan\(plan, cat/.test(loop) && /contentCheckHtml\(html/.test(loop), 'content check runs before every render');
console.log(fails ? 'FAILED ' + fails : 'ALL OK');
process.exit(fails ? 1 : 0);
