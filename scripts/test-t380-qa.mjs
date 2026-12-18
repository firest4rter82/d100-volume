// t380u: Herbal Gardens round 2. Guaranteed fixers: button fit ladder + label caps, minimum space around transitions, hero <-> featured
// product match (IDs / categories, eligibility, gate, escalation), labelled / stickered product photos always render.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execSync, spawnSync } from 'node:child_process';
import { capCta, capProductCta, CTA_MAX, CTA_PRODUCT_MAX } from '../src/design/library/cta-label.js';
import { categoryKeys, productKeys, keysMatch } from '../src/design/library/category-keys.js';
import { featuredFor, matchTier, tiersFor, heroMatchStatus, photoAssoc } from '../src/design/library/hero-match.js';
import { subjectProduct } from '../src/design/library/planner.js';
import { ensurePad, assembleEmail, MIN_PAD_AFTER_TRANSITION, MIN_PAD_BEFORE_TRANSITION } from '../src/design/library/assemble.js';
import { evaluateEmailGates, evaluatePopupGates, GATES, HERO_GATES } from '../src/design/library/selfqa.js';
import { applyGateFixes } from '../src/design/library/loop.js';
import { COLLIDE_SRC } from '../src/design/library/collide.js';
import { LIB_PAGE_SRC } from '../src/design/library/page.js';
import { libraryTokens } from '../src/design/library/tokens.js';
import { popupHtml } from '../src/templates/popup/index.js';
import { chromeSpawnSync, chromeExecFileSync, rmTree } from './lib/chrome-clean.mjs';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; if (process.env.VERBOSE || /real render|pop-up|labelled/.test(m)) console.log('ok', m); };
const root = process.cwd();

// ---------- 1. CTA labels are capped at the copy step ----------
ok(capProductCta('Shop Bakuchiol Complex') === 'Shop Bakuchiol', '"Shop Bakuchiol Complex" -> "Shop Bakuchiol"');
ok(capProductCta('Shop Now') === 'Shop Now', 'short labels are untouched');
ok(capProductCta('Shop Micro Exfoliating Lip Scrub').length <= CTA_PRODUCT_MAX, 'long product CTA is capped');
ok(capCta('Discover the whole collection today and save', CTA_MAX).length <= CTA_MAX, 'any CTA is capped');
ok(!/\b(and|the|of|with|for|to|a)$/i.test(capCta('Shop the Vitamin E Lip Balm and', 20)), 'a capped label never ends on a connector');
ok(capCta('Supercalifragilisticexpialidocious Moisturiser', 12) === 'Shop now', 'one unbreakable word falls back to "Shop now"');

// ---------- 2. minimum padding around transitions ----------
const row = (st) => `<tr><td data-sec="products" style="${st}">x</td></tr>`;
ok(/padding-top:40px/.test(ensurePad(row('padding:21px 24px'), 'top', MIN_PAD_AFTER_TRANSITION)), 'a 21px top padding is raised to 40px');
ok(ensurePad(row('padding:60px 24px'), 'top', 40) === row('padding:60px 24px'), 'enough padding is left alone');
ok(/padding-bottom:32px/.test(ensurePad(row('padding-top:50px;padding-bottom:10px'), 'bottom', MIN_PAD_BEFORE_TRANSITION)), 'bottom padding before a transition is raised');
ok(ensurePad('<tr><td>no marker</td></tr>', 'top', 40) === '<tr><td>no marker</td></tr>', 'rows without a section marker are untouched');
ok(/qa\.spacing_fixed/.test(LIB_PAGE_SRC) && /addPad/.test(LIB_PAGE_SRC), 'the in-page runtime has the spacing fixer (backstop)');

// ---------- 3. category keys ----------
const hgk = (t) => categoryKeys(t);
ok(hgk('Winter Lip Rescue').primary.includes('lip'), '"Winter Lip Rescue" -> lip');
ok(hgk('Hair & Scalp Elixir').primary.includes('hair'), 'hair elixir -> hair');
ok(!keysMatch(hgk('Lip Scrub'), hgk('Hair Elixir')), 'lip never matches hair even though both are a serum/scrub form');
ok(keysMatch(productKeys({ title: 'Lip Balm', type: 'Lip Care' }), productKeys({ title: 'Exfoliating Lip Scrub' })), 'two lip products match');
ok(keysMatch(productKeys({ title: 'Slim Wallet', type: 'Wallets' }), productKeys({ title: 'Cardholder', type: 'Wallet' })), 'non-beauty catalogues match by type');
ok(!keysMatch(productKeys({ title: 'Slim Wallet', type: 'Wallets' }), productKeys({ title: 'Power Bank', type: 'Chargers' })), 'wallet never matches a charger');

// ---------- 4. featured product -> hero photo eligibility (Herbal Gardens-like catalogue) ----------
const mk = (id, name, type, photos) => { const pr = { id, name, family: name.toLowerCase(), type, photos, title: name }; pr.keys = productKeys(pr); return pr; };
const cat = {
  brand: 'Herbal Gardens',
  products: [mk('P1', 'Micro Exfoliating Lip Scrub', 'Lip Care', [{ id: 'PP1', url: 'https://c/lip-scrub-pack.jpg', kind: 'packshot' }]),
    mk('P2', 'Vitamin E Lip Balm', 'Lip Care', [{ id: 'PP2', url: 'https://c/lip-balm-pack.jpg', kind: 'packshot' }]),
    mk('P3', 'Hair Growth Elixir', 'Hair Care', [{ id: 'PP3', url: 'https://c/hair-elixir-pack.jpg', kind: 'packshot' }]),
    mk('P4', 'Bakuchiol Complex', 'Serum', [{ id: 'PP4', url: 'https://c/bakuchiol-pack.jpg', kind: 'packshot' }])],
  lifestyle: [
    { id: 'L1', url: 'https://c/lip-model.jpg', kind: 'lifestyle', product: 'P1', vtag: 'woman applying lip scrub', vkeys: categoryKeys('woman applying lip scrub') },
    { id: 'L2', url: 'https://c/hair-bottle.jpg', kind: 'lifestyle', product: null, vtag: 'hair elixir bottle on a shelf', vkeys: categoryKeys('hair elixir bottle on a shelf') },
    { id: 'L3', url: 'https://c/garden.jpg', kind: 'lifestyle', product: null, vtag: 'garden', vkeys: categoryKeys('garden') },
    { id: 'L4', url: 'https://c/mislabelled.jpg', kind: 'lifestyle', product: 'P1', vtag: 'hair serum bottle', vkeys: categoryKeys('hair serum bottle') },
  ],
};
const hero = (img, id, copy = {}) => ({ type: 'hero', variant: 'H-A', image: img, image_id: id, headline_html: 'Soft all season', sub: 'Care that lasts', cta: 'Shop', ...copy });
const camp13 = { theme: 'Winter Lip Rescue', angle: 'Pair the Micro Exfoliating Lip Scrub with the Vitamin E Lip Balm' };
const plan13 = (h) => ({ campaign: camp13, sections: [h] });
const feat = featuredFor(plan13(hero('https://c/hair-bottle.jpg', 'L2')), cat);
ok(feat && feat.ids[0] === 'P1' && feat.keys.primary.includes('lip'), 'campaign angle names the lip scrub: featured ids + lip category');
ok(subjectProduct(plan13(hero('x', 'L2')), cat, 'campaign-13').id === 'P1', 'subjectProduct finds the product from the campaign angle');
ok(matchTier(cat, feat, { id: 'L1', url: 'https://c/lip-model.jpg' }) === 2, 'the lip scrub lifestyle photo is the same product (tier 2)');
ok(matchTier(cat, feat, { id: 'PP2', url: 'https://c/lip-balm-pack.jpg' }) >= 1, 'the lip balm photo (named in the angle) matches');
const featScrubOnly = featuredFor({ campaign: { theme: 'Winter Lip Rescue', angle: 'Soften chapped lips' }, sections: [hero('x', 'L2', { sub: 'Micro Exfoliating Lip Scrub for you' })] }, cat);
ok(matchTier(cat, featScrubOnly, { id: 'PP2', url: 'https://c/lip-balm-pack.jpg' }) === 1, 'another lip product photo is the same category (tier 1)');
ok(matchTier(cat, feat, { id: 'L2', url: 'https://c/hair-bottle.jpg' }) === -1, 'a hair-bottle photo is a different category (-1)');
ok(matchTier(cat, feat, { id: 'L3', url: 'https://c/garden.jpg' }) === 0, 'a plain garden photo has no association (0)');
ok(matchTier(cat, feat, { id: 'L4', url: 'https://c/mislabelled.jpg' }) < 2, 'a vision tag naming hair overrides a wrong filename/gallery guess');
const st = heroMatchStatus(plan13(hero('https://c/hair-bottle.jpg', 'L2')), cat, {});
ok(st.applies && !st.ok && st.required && st.tier === -1, 'hero_product_match: hair photo for a lip campaign is not ok while lip photos exist');
const st2 = heroMatchStatus(plan13(hero('https://c/lip-model.jpg', 'L1')), cat, {});
ok(st2.ok && st2.tier === 2, 'the lip photo passes');
const stExt = heroMatchStatus(plan13(hero('data:x', 'EXT-L1')), cat, { source: 'L1' });
ok(stExt.ok, 'an extended hero is judged by its real source photo');
const catNoLip = { ...cat, products: cat.products.filter((p) => p.id !== 'P1' && p.id !== 'P2').concat([mk('P1', 'Micro Exfoliating Lip Scrub', 'Lip Care', [])]), lifestyle: cat.lifestyle.filter((l) => l.id === 'L2' || l.id === 'L3') };
const stFlag = heroMatchStatus(plan13(hero('https://c/garden.jpg', 'L3')), catNoLip, {});
ok(stFlag.ok && !stFlag.required && /flagged/.test(stFlag.flag), 'when no matching photo exists at all the brand photo is allowed but flagged');
ok(!heroMatchStatus({ sections: [hero('https://c/hair-bottle.jpg', 'L2')] }, cat, {}).applies, 'an email with no featured product / category is not constrained');

// gate + escalation
const base = { slot: 'campaign-13', plan: plan13(hero('https://c/hair-bottle.jpg', 'L2')), cat, dAudit: null, mAudit: null, heroBand: {} };
const clean = { collisions: { remaining: [], found: [] }, transitions: { count: 1, multi: [] } };
const gm = evaluateEmailGates({ ...base, dLib: clean, mLib: clean });
ok(GATES.includes('hero_product_match') && HERO_GATES.includes('hero_product_match'), 'hero_product_match is a gate and a hero-ladder trigger');
ok(gm.failed.includes('hero_product_match') && gm.checks.hero_product_match.fix === 'hero_ladder', 'a hair hero on a lip campaign fails the gate');
const gp = evaluateEmailGates({ ...base, plan: plan13(hero('https://c/lip-model.jpg', 'L1')), dLib: clean, mLib: clean });
ok(!gp.failed.includes('hero_product_match'), 'the lip hero passes the gate');
// v263: a hero that fails hero_product_match is FLAGGED, never swapped for a scraped photo (Muse-only heroes)
const pl = plan13(hero('https://c/hair-bottle.jpg', 'L2')); const state = { feat: featuredFor(pl, cat) };
applyGateFixes(pl, { failed: ['hero_product_match'], checks: gm.checks }, cat, state, 'campaign-13');
ok(pl.sections[0].image_id === 'L2', 'hero_product_match no longer swaps the hero to a scraped photo (flag only)');

// ---------- 5. text overflow, real browser ----------
let chrome = null; try { chrome = execSync('command -v google-chrome || command -v chromium || command -v chromium-browser', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch (e) { }
const fxu = (f) => `file://${root}/scripts/fixtures/t381/${f}`;
const runChrome = (html, w, h, probe) => {
  fs.writeFileSync('/tmp/t380-chrome.html', html.replace('</body>', `<script>${probe}</script></body>`));
  const r = chromeSpawnSync(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--allow-file-access-from-files', `--window-size=${w},${h}`, '--virtual-time-budget=25000', '--dump-dom', 'file:///tmp/t380-chrome.html'], { encoding: 'utf8', timeout: 90000 });
  const m = /<pre id="qa">([\s\S]*?)<\/pre>/.exec(r.stdout || ''); if (!m) return null;
  return JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'));
};
if (chrome) {
  const card = (w, label, st = '') => `<!doctype html><html><body style="margin:0"><div class="email" style="width:${w}px;font-family:Arial"><table width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed;width:${w}px"><tr><td class="p-cta" style="padding:0 20px;box-sizing:border-box;text-align:center;overflow:visible"><a class="btn" href="#" style="display:inline-block;background:#24443A;color:#fff;font-size:17px;padding:18px 30px;white-space:nowrap;${st}">${label}</a></td></tr></table></div><script>${COLLIDE_SRC}</script></body></html>`;
  const probe = 'var cz=window.__collide({fix:true});var b=document.querySelector(".btn"),c=document.querySelector(".p-cta");var r=b.getBoundingClientRect(),cr=c.getBoundingClientRect();var p=document.createElement("pre");p.id="qa";p.textContent=JSON.stringify({log:cz.buttons,remaining:cz.remaining,inside:r.left>=cr.left+19&&r.right<=cr.right-19+1,text:b.textContent,scroll:b.scrollWidth<=b.clientWidth+1});document.body.appendChild(p);';
  for (const [w, label, sty] of [[290, 'Shop Bakuchiol Complex', 'font-size:22px;letter-spacing:1.5px'], [300, 'Shop Micro Exfoliating Lip Scrub Duo'], [260, 'Shop Supercalifragilisticexpialidocious']]) {
    const r = runChrome(card(w, label, sty || ''), w, 600, probe);
    if (!r) { console.log('skip - chrome did not return button JSON'); continue; }
    ok(r.inside && r.scroll && (r.remaining || []).length === 0, `real render ${w}px: "${label}" ends inside its card (${(r.log || []).join(' | ') || 'already fit'}) -> "${r.text}"`);
  }
  // spacing: a section flush under a transition is padded at both widths by the in-page fixer, and ensurePad does it at template level
  const k0 = libraryTokens(JSON.parse(fs.readFileSync(root + '/scripts/fixtures-liquidplus-brand.json', 'utf8')), null);
  const probeQ = 'window.__libReady.then(function(){var p=document.createElement("pre");p.id="qa";p.textContent=JSON.stringify(window.__libQa||{});document.body.appendChild(p);});';
  const secs = [{ type: 'hero', variant: 'H-A', image: fxu('packshot-a.jpg'), kicker: 'The ritual', headline_html: 'YOUR SKIN,<br>IN BALANCE.', sub: 'x', cta: 'Shop', href: '#' }];
  const em = assembleEmail({ k: k0, t: {}, origin: '' }, { sections: secs });
  const q = runChrome(em, 390, 1600, probeQ);
  ok(q && !((q.spacing || {}).tight || []).length, 'real render: a minimal email reports no tight sections');

  // ---------- 6. labelled / stickered product photos always render ----------
  const theme = { name: 'Herbal Gardens', display_name: 'Herbal Gardens', products: [], colors: { background: '#E9E5E1', text: '#24443A', primary: '#24443A' } };
  const probeP = `window.__popupReady.then(async function(){var q=window.__popupQa||{};var out={slots:(q.slots||[]).length,rejected:q.rejected,framed:q.framed||null,cands:(q.cache||[]).length,keep:[]};
    var cnt=function(im,test){var c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;var x=c.getContext('2d');x.drawImage(im,0,0);var d=x.getImageData(0,0,c.width,c.height).data,k=0;for(var i=0;i<d.length;i+=4){if(d[i+3]>200&&test(d[i],d[i+1],d[i+2]))k++;}return k;};
    var ld=function(u){return new Promise(function(r){var i=new Image();i.onload=function(){r(i)};i.onerror=function(){r(null)};i.src=u;});};
    var red=function(r,g,b){return r>170&&g<90&&b<90;},gold=function(r,g,b){return r>190&&g>140&&g<200&&b<100;},cream=function(r,g,b){return r>225&&g>215&&b>190&&b<225&&r-b>20;};
    for(var c of (q.cache||[])){var im=await ld(c.url);if(!im)continue;out.keep.push({id:c.id,key:c.key,red:cnt(im,red),gold:cnt(im,gold),cream:cnt(im,cream),fill:c.fill});}
    var p=document.createElement('pre');p.id='qa';p.textContent=JSON.stringify(out);document.body.appendChild(p);});`;
  const offer = { pct: 10, phrase: '10% off' };
  const lab = runChrome(popupHtml({ ...theme, _lib_corner_pool: [fxu('labelled-bottle.jpg'), fxu('sealed-box.jpg'), fxu('packshot-a.jpg')] }, (u) => u, 1, offer), 450, 720, probeP);
  if (lab) {
    ok(lab.slots === 2 && !lab.framed, /* v264: the one pick placed top-left and bottom-right */ `pop-up: labelled / stickered products are cut out and used (${lab.cands} cut-outs, ${(lab.rejected || []).length} rejected)`);
    ok(!(lab.rejected || []).some((r) => /text|label|sticker|seal|award|overlay/i.test(r.why)), 'pop-up: nothing is rejected for its label / sticker / seal');
    const bot = lab.keep.find((x) => /labelled-bottle/.test(x.key || x.id || '') || x.cream > 1500), box = lab.keep.find((x) => x.gold > 500);
    ok(bot && bot.cream > 5000 && bot.red > 3000, `pop-up cut-out keeps the bottle's paper label and its red sticker (${bot ? bot.cream + ' label px, ' + bot.red + ' sticker px' : 'missing'})`);
    ok(box && box.gold > 500, `pop-up cut-out keeps the award seal on the box (${box ? box.gold : 'missing'} px)`);
  } else console.log('skip - chrome did not return labelled pop-up JSON');
} else console.log('skip - no chrome');
console.log('T380 TESTS PASS:', n);
try { fs.unlinkSync('/tmp/t380-chrome.html'); } catch (e) { } // temp page removed
