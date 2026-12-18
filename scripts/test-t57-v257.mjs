// t57 v257 (the owner t593u, Taffy QA): scene kind from DeepSeek, corners one attempt on plain sources, always a real hero, founder rotation,
// review card pictures, complete quotes, M-CARD fit, honest costs
import fs from 'node:fs';
import { resolveScene, detectKind } from '../src/design/library/scene-setting.js';
import { sceneCountFor, cornerSourceVerdict, CORNER_ATTEMPTS } from '../src/design/library/scene-kit.js';
import { rotateFounders, heroSeriesCheck, TEXT_STYLE_MAX } from '../src/design/library/orchestrate.js';
import { reviewCardImage, fillReviewCardImages, dedupeReviewsAcrossPlans } from '../src/design/library/quality-lock.js';
import { completeQuote } from '../src/review-filter.js';
import { structCheckPlan, htmlStructCheck } from '../src/design/library/struct-qa.js';
import { reviewsStars } from '../src/design/library/sections-y.js';
import { Z_CSS } from '../src/design/library/sections-z.js';
import { letterEmail } from '../src/design/library/sections-x.js';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } };

// 1. scene kind: DeepSeek's category decides; keywords are only the fallback (word-bounded, candy = food)
const taffy = { name: 'Orange Dreamsicle Taffy', description: 'Creamy orange creamsicle salt water taffy, hand-pulled.', identity: 'nostalgic candy shop', storeType: 'candy' };
ok(detectKind({ name: 'Orange Creamsicle Taffy' }).kind === 'food', 'Creamsicle taffy detects as food, not beauty (no bare "cream")');
ok(detectKind(taffy).kind === 'food', 'taffy with "salt water" in the copy is food, not a drink');
ok(detectKind({ name: 'Hydrating Face Cream' }).kind === 'beauty', 'a face cream is still beauty');
const tk = resolveScene({ info: taffy, ds: { category: 'food', setting: 'on a sunlit kitchen counter beside a glass candy jar, in warm light.', placement: 'normal' } });
ok(tk.kind === 'food' && tk.source === 'deepseek', 'DeepSeek food + kitchen kept for taffy (' + tk.kind + '/' + tk.source + ')');
const tb = resolveScene({ info: taffy, ds: { category: 'food', setting: 'on a marble bathroom vanity beside a folded towel, in soft light.', placement: 'normal' } });
ok(tb.kind === 'food' && !/bathroom|vanity|sink/i.test(tb.scene || ''), 'taffy never lands in a bathroom (' + tb.scene + ')');
const tn = resolveScene({ info: taffy, ds: null });
ok(tn.kind === 'food' && !/bathroom|vanity/i.test(tn.scene || ''), 'no DeepSeek answer: fallback food scene');
const joe = { name: 'Joe Coffee Signature Blend', description: 'whole bean coffee' };
const jb = resolveScene({ info: joe, ds: { category: 'beauty', setting: 'on a marble bathroom vanity beside a folded towel, in soft light.', placement: 'normal' } });
ok(jb.source === 'rule' && jb.kind === 'coffee', 'Joe: coffee DeepSeek called beauty at a vanity is hard-blocked to a coffee scene');

// 2. corners: one attempt, plain light packshot sources only
ok(CORNER_ATTEMPTS === 2, 'v260 (CORNER-AI): one Muse render + one retry per corner (superseded v257: one attempt)');
const ring = (n, onFrac) => Array.from({ length: n }, (_, i) => (i < n * onFrac ? 3 : 90));
ok(cornerSourceVerdict({ trans: 0, ds: ring(100, 0.95), bg: '#fafafa' }).pass, 'plain white packshot passes');
ok(!cornerSourceVerdict({ trans: 0, ds: ring(100, 0.5), bg: '#fafafa' }).pass, 'busy ground (candies spilling / scene) fails');
ok(!cornerSourceVerdict({ trans: 0, ds: ring(100, 0.95), bg: '#3a2a20' }).pass, 'dark striped backdrop close-up fails');
ok(!cornerSourceVerdict(null).pass, 'unloaded photo fails');
const kit = fs.readFileSync('src/design/library/scene-kit.js', 'utf8');
ok(/n < CORNER_ATTEMPTS/.test(kit) && !/not rendered: /.test(kit) && /cornerPrompt\(feedback, !sv.pass\)/.test(kit), 'v260: corner loop is bounded by CORNER_ATTEMPTS and a non-plain source is rendered with the isolate prompt (superseded v257 skip)');

// 3. always a real hero: up to 6 scenes when few brand photos, no quote hero, text caps
ok(sceneCountFor(0) === 6 && sceneCountFor(2) === 6 && sceneCountFor(12) === 6, 'v263: always 6 Muse scenes (superseded the v261 photo-count sizing)');
ok(/extra scene skipped: gift AI budget/.test(kit), 'scenes past the base are budget-gated');
const orch = fs.readFileSync('src/design/library/orchestrate.js', 'utf8');
ok(TEXT_STYLE_MAX === 2 && /st !== 'T-QUOTE'/.test(orch), 'T-QUOTE filtered out of hero styles; text style cap 2');

// 4. founder rotation + series hero check from the ledger
const fn = (photo) => ({ sections: [{ type: 'topbar' }, { type: 'founder-note', variant: 'FN-CARD', photo, sign_name: 'Pat', paragraphs: ['Hi, I started this in my kitchen.', 'Thanks for being here.'], heading_html: 'A note' }] });
const plans = { 'welcome-2': fn('https://x/p.jpg'), 'welcome-8': fn('https://x/p.jpg'), 'campaign-4': fn('https://x/p.jpg'), 'campaign-15': fn('https://x/p.jpg') };
const led = { slots: {} };
const rep = rotateFounders(plans, led, {});
const looks = Object.values(rep).map((r) => r.look), styles = Object.values(rep).map((r) => r.style);
ok(Object.keys(rep).length === 4 && new Set(looks).size === 4 && new Set(styles).size === 4, 'four founder emails, four different templates (' + styles.join(',') + ')');
ok(Object.values(rep).every((r) => r.photo), 'v264: every founder email uses the uploaded founder photo (the 2x cap is gone)');
ok(plans['welcome-8'].sections[1].type === 'letter-email' || plans['welcome-8'].sections[1].variant !== plans['welcome-2'].sections[1].variant, 'W2 and W8 differ');
ok(Object.values(plans).every((p) => !(p.sections[1].photo_hidden && p.sections[1].photo)), 'photo stripped where the look has none');
const rep2 = rotateFounders(plans, led, { regen: true });
ok(JSON.stringify(Object.values(rep2).map((r) => r.style)) === JSON.stringify(styles), 'regenerate keeps each email\'s founder template');
ok(heroSeriesCheck(led).pass, 'rotated founders pass the series hero check');
const badL = { slots: { 'welcome-1': { type: 'scene', asset: 'a' }, 'welcome-3': { type: 'text', style: 'T-HEADLINE' }, 'welcome-4': { type: 'text', style: 'T-HEADLINE' }, 'welcome-6': { type: 'text', style: 'T-HEADLINE' }, 'campaign-1': { type: 'text', style: 'T-QUOTE' }, 'campaign-2': { type: 'founder', look: 'circle', photo: true }, 'campaign-3': { type: 'founder', look: 'circle', photo: true }, 'campaign-5': { type: 'founder', look: 'arch', photo: true } } };
const hb = heroSeriesCheck(badL);
ok(!hb.pass && hb.issues.some((x) => /text:T-HEADLINE used 3x/.test(x)) && hb.issues.some((x) => /founder:circle/.test(x)) && !hb.issues.some((x) => /founder photo used/.test(x)) && hb.issues.some((x) => /customer quote/.test(x)) && hb.issues.some((x) => /two text heroes in a row/.test(x)), 'series check flags caps, quote hero, back-to-back text: ' + hb.issues.join(' | '));
const route = fs.readFileSync('src/design/library/route.js', 'utf8');
ok(/rotateFounders\(/.test(route) && /heroSeriesCheck\(imgLedger\)/.test(route) && /distinct_heroes: hs.distinct_heroes/.test(route), 'route wires the founder rotation + ledger hero check into status.uniqueness');

// 5. review card pictures
const cat = { products: [
  { id: 'p1', title: 'Orange Dreamsicle Taffy', name: 'Orange Dreamsicle', photos: [{ url: 'https://s/od.jpg', front: true }], bestseller: false },
  { id: 'p2', title: 'Sea Salt Caramel Taffy', name: 'Sea Salt Caramel', photos: [{ url: 'https://s/ssc.jpg', front: true }], bestseller: true },
  { id: 'b1', title: 'Beach Party Bundle', name: 'Beach Party Bundle', description: 'Includes Orange Dreamsicle and more.', photos: [] },
], reviews: [] };
const R = (o) => ({ quote: 'Best taffy I have ever had, so soft.', name: 'Ann', ...o });
ok(reviewCardImage(R({ photo: 'https://cdn/rev-selfie.jpg', photo_source: 'review' }), cat).kind === 'review', 'reviewer photo first');
ok(reviewCardImage(R({ product: 'p1' }), cat).url === 'https://s/od.jpg', 'else the reviewed product front shot');
const bi = reviewCardImage(R({ product: 'b1' }), cat);
ok(bi.kind === 'contained' && bi.url === 'https://s/od.jpg', 'bundle without a photo -> a single product it contains (' + JSON.stringify(bi) + ')');
{ const u = reviewCardImage(R({ product: 'zzz' }), cat); ok(!u || (!u.url && u.no_photo), 'unknown product -> no borrowed photo (v261, superseded v257 bestseller fallback)'); }
const rp = { 'welcome-6': { sections: [{ type: 'reviews-stars', items: [R({ product: 'b1' }), R({ product: 'p2', name: 'Bo', quote: 'Chewy and fresh, the whole family loved them.' })] }] } };
const fr = fillReviewCardImages(rp, ['welcome-6'], cat);
ok(rp['welcome-6'].sections[0].text_cards && rp['welcome-6'].sections[0].items.every((r) => r.text_card && !r.card_image && !(r.item && r.item.image)) && fr.text === 2, 'v262: no reviewer photos -> text-only cards, never a product photo (superseded v257 product fill)');
// renderer: no floating quote mark ever
const ctx = { k: { ink: '#111111', paper: '#ffffff', sand: '#eeeeee', site: 'https://x.com' }, cat, origin: '' };
const noPic = reviewsStars(ctx, { items: [R({}), R({ name: 'Bo', item: { image: 'https://s/od.jpg', name: 'OD' } })] });
ok(!/&ldquo;<\/div>/.test(noPic) && !/width="170"/.test(noPic) && /colspan="2"/.test(noPic), 'a card without a picture -> the whole block drops the picture column');
const withPic = reviewsStars(ctx, rp['welcome-6'].sections[0]);
ok((withPic.match(/width="170"/g) || []).length === 0 && /colspan="2"/.test(withPic), 'v262: text-only cards render without a picture column');
ok(htmlStructCheck('<tr><td data-sec="reviews" data-layout="R-STARS"><td class="y-col" width="170" valign="middle" style="x"><div class="disp" style="font-size:64px;">&ldquo;</div></td></td></tr>').issues.some((x) => /floating quote mark/.test(x)), 'HTML check flags a floating mark');
ok(htmlStructCheck('<tr><td data-sec="reviews"><h2>What people say</h2></td></tr>').issues.some((x) => /no review cards/.test(x)), 'HTML check flags a review heading with no cards');

// 6. complete quotes, never twice in the series
ok(completeQuote('and it tastes amazing every single time') === '', 'mid-sentence lowercase start rejected');
ok(completeQuote('...the best taffy I have tried') === '', 'leading ellipsis rejected');
ok(completeQuote('Best taffy I have ever had. The flavours are so...') === 'Best taffy I have ever had.', 'trailing ellipsis trimmed to the last full sentence');
ok(completeQuote('i love these so much, perfect gift.') !== '', '"i love" is a real opener');
const q1 = 'Best taffy I have ever had, so soft and fresh.';
const dp = { 'welcome-3': { sections: [{ type: 'reviews-grid', items: [R({ quote: q1, name: 'Ann' }), R({ quote: 'Chewy and fresh, the kids loved every flavour.', name: 'Bo' })] }] },
  'campaign-2': { sections: [{ type: 'reviews-grid', items: [R({ quote: q1 + ' Will buy again.', name: 'Cy' }), R({ quote: 'and then it melted', name: 'Di' })] }] } };
const dcat = { reviews: [{ quote: 'Perfect stocking stuffer, everyone asked where it was from.', name: 'Ed' }, { quote: 'Soft, fresh and the flavours are spot on.', name: 'Fay' }] };
const dd = dedupeReviewsAcrossPlans(dp, ['welcome-3', 'campaign-2'], dcat);
const c2 = dd.plans['campaign-2'].sections[0].items.map((r) => r.quote);
ok(!c2.some((q) => q.startsWith(q1)) && !c2.some((q) => /^and then/.test(q)) && c2.length === 2, 'extended repeat and mid-sentence quote swapped for unused complete ones: ' + JSON.stringify(c2));
// orphan "Bestsellers" heading removed
const op = { sections: [{ type: 'hero' }, { type: 'transition' }, { type: 'bridge', kicker: 'Bestsellers', heading_html: 'The ones everyone loves.' }] };
structCheckPlan(op, { products: [], reviews: [] });
ok(!op.sections.some((s) => s.type === 'bridge'), 'heading-only "Bestsellers" with nothing under it removed');

// 7. M-CARD fit (Taffy C15 slanted letter)
ok(/^\s*\/\*[^*]*\*\/\s*table\.z-cardmode table\[width\]\{max-width:100% !important\}\s*@media/.test(Z_CSS), 'desktop rule keeps fixed-width tables inside the card');
const le = letterEmail({ k: { ink: '#111111', paper: '#ffffff', sand: '#eeeeee', site: 'https://x.com' }, origin: '' }, { paragraphs: ['Hello there friend.'], subject: 'Hi', cta: 'Shop Now', href: 'https://x.com' });
ok(/class="x-mail-card" width="532" style="width:100%;max-width:532px;/.test(le), 'letter card is fluid up to 532px');

// 8. costs: no double-counted vision, every cost in a stage, D1 seeded spend, job total = cost_events
ok(!/cost\[stageOf\(slot\) \+ '_vision'\]/.test(route) && /stageVision\[stageOf\(slot\)\]/.test(route), 'per-stage vision kept outside the summed cost');
ok(/every measured cost lands in a stage/.test(route) && /status\.stage_costs\.total = /.test(route), 'stage costs cover every cost key');
ok(/export async function jobSpendSoFar/.test(route) && /spendRec\.usd = Math\.max\(/.test(route), 'gift spend seeded from D1 cost_events for this job');
const pl = fs.readFileSync('src/design/library/pipeline-lib.js', 'utf8');
ok(/const recorded = cached \? 0 : \+Math\.max\(0, partCost - irDup\)/.test(pl) && /const cost = cached \? 0 : \+partCost\.toFixed\(5\)/.test(pl), 'job cost includes image-rank (its own row), recorded part excludes it');
ok(/Math\.max\(spend, gift, Number\(job\.cost\) \|\| 0\)/.test(fs.readFileSync('src/gen-state.js', 'utf8')), 'dashboard ai_spend agrees with the job total');

if (fails) { console.error(fails + ' failure(s)'); process.exit(1); }
console.log('test-t57-v257: all passed');
