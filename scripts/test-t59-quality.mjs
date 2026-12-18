// t59 (the owner t414u) hero / contrast / CTA / logo / pop-up rules. Offline only.
import assert from 'node:assert';
import fs from 'node:fs';
import { HERO_OPTIONS, HERO_DROPPED } from '../src/design/library/variety.js';
import { heroLayoutFor, HERO_RENDER_DROPPED } from '../src/design/library/assemble.js';
import { barColours, colourGap, BAND_GAP_MIN, LOGO_MIN_H } from '../src/design/library/sections.js';

import { fixHeroTrio, overlapRatio, cleanAngle } from '../src/design/library/campaign-copy.js';
import { candidateSwatches, pagesFor } from '../src/design/library/accent-read.js';
import { safeLayoutSwap, SAFE_SWAP_GATES } from '../src/design/library/loop.js';
import { KIT_SCENES, sceneBudget } from '../src/design/library/image-kit.js';
import { POPUP_LOGO_U, POPUP_MIN_LIFT } from '../src/design/library/popup.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const L = 'src/design/library/';
// 1. curated centred hero pool
for (const id of ['H-REPEAT', 'H-FLY', 'H-BIGOFFER', 'H-A-LEFT', 'H-EDIT', 'H-PODIUM', 'H-LETTER']) ok(!HERO_OPTIONS.some((o) => o.id === id) && HERO_DROPPED.includes(id), `${id} out of the hero pool`);
ok(heroLayoutFor({ layout: 'H-REPEAT', image: 'x' }) === 'H-A', 'old plan naming a dropped layout renders the centred band hero');
ok(heroLayoutFor({ layout: 'H-ARCH', image: null, text_only: true }) === 'H-A', 'no-photo hero never uses a photo layout');
ok(heroLayoutFor({ layout: 'H-FRAME', image: 'x', ai_scene: true }) === 'H-A', 't61: paid scene renders in the stacked hero (no full-bleed)');
ok(heroLayoutFor({ layout: 'H-A-LEFT', image: 'x' }) === 'H-A' && HERO_RENDER_DROPPED.has('H-A-LEFT'), 'no left-aligned hero');
// 2. no forced corner sticker
const asm = fs.readFileSync(L + 'assemble.js', 'utf8');
ok(!/cornerAccent\(/.test(asm), 'no corner accent injected into heroes');
const kit = fs.readFileSync(L + 'image-kit.js', 'utf8');
ok(!/accent: accs\[/.test(kit) && sceneBudget({ realLifestyle: 0, packshots: 0 }) <= 8 && sceneBudget({ realLifestyle: 12, packshots: 9 }) <= 3, 'kit makes no corner accents; t61 adaptive scene budget (2-3 rich, at most 8 sparse)');
// 4. top bar contrast vs the hero band below (YMT plum on plum)
const k = { dominant: '#632241', ink: '#632241', paper: '#ffffff', sand: '#f4eee8', displayAccent: '#72093a' };
const bc = barColours(k, '#632241');
ok(colourGap(bc.bg, '#632241') >= BAND_GAP_MIN, `bar ${bc.bg} differs from the plum hero band`);
ok(fs.readFileSync(L + 'page.js', 'utf8').includes("data-divider', 'footer-contrast'"), 'runtime adds a contrasting divider when the footer matches the section above');
// 5. CTAs are buttons, never underlined links
for (const f of ['sections.js', 'sections-x.js', 'sections-y.js', 'sections-z.js']) {
  const src = fs.readFileSync(L + f, 'utf8');
  ok(!/<a [^>]*text-decoration:underline[^>]*>\s*Shop/i.test(src), `${f}: no underlined Shop now link`);
}
// 6. logo sizes
ok(LOGO_MIN_H >= 48 && POPUP_LOGO_U >= 48 && POPUP_MIN_LIFT > 0, 'logos at least 48px; pop-up exit line lifted for the bottom-right product');
ok(!/isDark\(bg\) \? k\.paper : bg/.test(fs.readFileSync(L + 'sections-y.js', 'utf8')), 'no white strip behind a logo on a dark hero');
// 7. eyebrow never repeats the headline; sub never empty; no Lead product label
const h2 = { type: 'hero', kicker: 'Simplify your brew', headline_html: 'SIMPLIFY<br>YOUR BREW.', sub: '' };
fixHeroTrio(h2, { layout: 'product-spotlight', angle: 'A great cup of Darjeeling in a minute. Lead product: Organic Darjeeling.' });
ok(overlapRatio(h2.kicker, h2.headline_html) < 0.6 && h2.sub && !/Lead product/i.test(h2.sub), 'eyebrow differs, sub written, no internal label');
ok(cleanAngle('Fresh start. Lead product: Kumaon White.') === 'Fresh start.', 'cleanAngle strips Lead product');
ok(!/Lead product:/.test(fs.readFileSync('src/calendar.js', 'utf8')), 'calendar never writes Lead product:');
// 8. accent-read crash
ok(Array.isArray(candidateSwatches({ colours: [] }, null)) && Array.isArray(pagesFor({ products: {} })), 'accent reader tolerates non-array input');
// 9. retry cap -> safe layouts
const pl = { sections: [{ type: 'hero', layout: 'H-POLA' }], header_style: 'HEAD-MIX', mode: 'M-CARD' };
ok(safeLayoutSwap(pl).length === 3 && !pl.sections[0].layout && SAFE_SWAP_GATES.includes('mobile_overflow'), 'safe layout swap');
// 10. pre-flight never reports zero packshots when the catalogue has them
ok(/&& !catPack;/.test(fs.readFileSync(L + 'photo-preflight.js', 'utf8')), 'pre-flight packshot verdict respects catalogue packshots');
console.log(`t59 quality: ${n} checks passed`);
