// t57 v232 (the owner t466u, Joe Coffee run 72ixqvh2p84z: 7m48s): steps side by side (intel beside brand read, pop-up beside the planner,
// welcome emails on 3 pages) and QA retries that make no progress stop (no global "Shop now" last resort).
import fs from 'node:fs';
import { renderPageCount, runSlotQueue, RENDER_PAGES } from '../src/design/library/render-pool.js';
import { trackStuck, gateSig, SAME_FAIL_STOP } from '../src/design/library/selfqa.js';
import { collidingCtas, ctaLabelsOf, copyDegraded, applyGateFixes } from '../src/design/library/loop.js';
import { button, shortCta } from '../src/design/library/sections.js';
import { COMPANIONS } from '../src/pipeline.js';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok - ' + m); } else { fail++; console.log('FAIL ' + m); } };

// ---- 1. side by side ----
ok(JSON.stringify(COMPANIONS.intel) === JSON.stringify(['brand_read']), 'intel runs beside brand_read (COMPANIONS.intel = [brand_read])');
ok(JSON.stringify(COMPANIONS.popup_render) === JSON.stringify(['calendar']), 'calendar still rides beside the flow step');
const v6 = fs.readFileSync('src/pipeline-v6.js', 'utf8');
const brSrc = v6.slice(v6.indexOf("if (task.key === 'brand_read')"), v6.indexOf("if (task.key === 'plan_welcome')"));
ok(brSrc.length > 500 && !/brand_intel\??\.(icp|voice|hero_sku|objections|founder_angle)|p\.copy\??\.intel/.test(brSrc), 'brand_read never reads the intel step output (brand_intel.icp/voice/..., copy.intel)');
ok(/withProspectLock\(id/.test(brSrc), 'brand_read writes brand_intel.v6 under the per-prospect lock');
const pipe = fs.readFileSync('src/pipeline.js', 'utf8');
const intelSrc = pipe.slice(pipe.indexOf("if (task.key === 'intel')"), pipe.indexOf('const pack = { ...ctx, intel'));
ok(/withProspectLock\(id[\s\S]*keepV6/.test(intelSrc), 'intel keeps a brand_intel.v6 the companion already wrote (fresh read under the lock)');
const route = fs.readFileSync('src/design/library/route.js', 'utf8');
const iPop = route.indexOf('popupP = (async () =>'), iPlan = route.indexOf('planned = emailSlots.length ? await planFlow('), iWait = route.indexOf('if (popupP) { const tw');
ok(iPop > 0 && iPlan > iPop && iWait > iPlan, 'pop-up render starts before the planner and is awaited right after it');
ok(/runSlotQueue\(queue, pages, renderOne\)/.test(route) && /renderPageCount\(env, queue, \{ campaignBatch: !!batchSlots \}\)/.test(route), 'emails render through the page pool');
ok(RENDER_PAGES === 1 && renderPageCount({}, Array(8).fill(0)) === 1 && renderPageCount({ LIB_RENDER_PAGES: '3' }, Array(8).fill(0)) === 3, 'v234: one page by default, LIB_RENDER_PAGES opts in');
ok(renderPageCount({}, Array(4).fill(0), { campaignBatch: true }) === 1, 'campaign batch keeps one page (4 batches already in parallel)');
ok(renderPageCount({ LIB_RENDER_PAGES: '9' }, Array(8).fill(0)) === 4 && renderPageCount({}, ['a']) === 1 && renderPageCount({}, []) === 1, 'page count capped at 4 and at the number of emails');
{
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let live = 0, peak = 0; const done = [];
  const t0 = Date.now();
  await runSlotQueue(['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8'], ['p1', 'p2', 'p3'], async (pg, s) => { live++; peak = Math.max(peak, live); await sleep(40); done.push(s); live--; });
  const ms = Date.now() - t0;
  ok(peak === 3 && done.length === 8, '8 emails on 3 pages: 3 at once, all rendered (peak ' + peak + ')');
  ok(ms < 8 * 40 * 0.6, 'wall time ~3 rounds instead of 8 (' + ms + 'ms vs ~' + 8 * 40 + 'ms one by one)');
  let started = 0, err = null;
  try { await runSlotQueue(['a', 'b', 'c', 'd', 'e', 'f'], ['p1', 'p2'], async (pg, s) => { started++; await sleep(10); if (s === 'b') throw new Error('boom'); }); } catch (e) { err = e; }
  ok(err && err.message === 'boom' && started <= 4, 'an error stops new slots and is thrown after the running ones finish (started ' + started + ')');
}

// ---- 2. no-progress QA retries ----
// Joe Coffee welcome-8 (Dec 13): text_collision failed with the same 4 reasons in rounds 0-3, the 3rd fix made every button "Shop now"
const W8 = ['desktop: products: "$58.00" runs over an image:', 'desktop: products: "$149.95" runs over an image:', 'mobile: products: "$58.00" runs over an image:', 'mobile: products: "$149.95" runs over an image:'];
const gates = (reasons, g = 'text_collision') => ({ pass: false, failed: [g], checks: { [g]: { reasons } } });
{
  const track = {};
  const r0 = trackStuck(track, gates(W8));
  ok(r0.live.includes('text_collision') && !r0.stuck.length, 'round 0: collision is live (a fix is tried)');
  const r1 = trackStuck(track, gates(W8));
  ok(r1.stuck.includes('text_collision') && !r1.live.length && r1.no_progress.includes('text_collision'), 'round 1: same gate failed the same way twice -> stopped (no 2nd/3rd/4th re-render)');
  ok(SAME_FAIL_STOP === 2, 'same-way limit is 2');
  const t2 = {};
  trackStuck(t2, gates(['desktop: hero: "BREW" overlaps "CUP" by 4px']));
  const m = trackStuck(t2, gates(['desktop: hero: "BREW" overlaps "CUP" by 2px']));
  ok(m.stuck.includes('text_collision'), 'a fix that only moves a collision by a pixel still counts as the same failure');
  ok(gateSig(gates(['x by 4px']), 'text_collision') === gateSig(gates(['x by 9px']), 'text_collision'), 'gate signature ignores px amounts');
  const t3 = {};
  trackStuck(t3, gates(['desktop: a overlaps b']));
  const ch = trackStuck(t3, gates(['desktop: c overlaps d']));
  ok(ch.live.includes('text_collision'), 'a collision that changed is still live (progress)');
  const t4 = {};
  trackStuck(t4, gates(['h1 overflows'], 'mobile_overflow'));
  const mo = trackStuck(t4, gates(['h1 overflows'], 'mobile_overflow'));
  const mo2 = trackStuck(t4, gates(['h1 overflows'], 'mobile_overflow'));
  ok(mo.live.includes('mobile_overflow') && mo2.stuck.includes('mobile_overflow'), 'mobile overflow keeps its 2nd (stronger) step, stops on the 3rd identical failure');
  const t5 = {};
  trackStuck(t5, gates(['seam 60'], 'hero_seam'));
  ok(trackStuck(t5, gates(['seam 60'], 'hero_seam')).live.includes('hero_seam'), 'hero gates keep walking their photo ladder');
}
{
  // level 3 is targeted: a price collision never shortens the buttons
  const plan = { sections: [{ type: 'hero', cta: 'See what fans say' }, { type: 'products', items: [{ name: 'Hat', price: '$58.00', cta: 'Shop the hat' }] }, { type: 'closing', cta: 'Shop all coffee' }] };
  ok(ctaLabelsOf(plan).length === 3, 'CTA labels read from the plan');
  ok(collidingCtas(plan, W8).length === 0, 'Joe W8 price collisions name no button');
  const state = { 'gate:text_collision': 2 };
  const fx = applyGateFixes(plan, gates(W8), { products: [], lifestyle: [] }, state, 'welcome-8');
  ok(!plan.qa_cta_short && !(plan.qa_cta_short_labels || []).length, 'no button is shortened for a price collision (welcome-8 went to "Shop now" on every button)');
  ok(fx.some((x) => /product copy tightened/.test(x)) && state['gate:text_collision'] === 4, 'level 3 with no colliding button goes straight to level 4');
  const plan2 = { sections: [{ type: 'hero', cta: 'See what fans say' }, { type: 'closing', cta: 'Discover every single-origin roast' }] };
  const st2 = { 'gate:text_collision': 2 };
  const fx2 = applyGateFixes(plan2, gates(['mobile: closing: "Discover every single-origin roast" runs outside its card / cell:']), { products: [], lifestyle: [] }, st2, 'welcome-3');
  ok(JSON.stringify(plan2.qa_cta_short_labels) === JSON.stringify(['Discover every single-origin roast']) && !plan2.qa_cta_short, 'only the colliding button label is shortened');
  ok(fx2.some((x) => /colliding button label/.test(x) && /other buttons keep their copy/.test(x)), 'fix note names the button (' + fx2.join('; ') + ')');
  ok(copyDegraded(plan2) && copyDegraded({ qa_blurb_short: true }) && !copyDegraded({ qa_textgap: 2 }), 'degraded-copy rounds are marked (a tie on failed gates ships the earlier written copy)');
  const k = { pop: '#118ACB', popInk: '#FFFFFF', paper: '#FFFFFF', ink: '#111111', outline: null, radius: 999, bodyStack: 'Inter', site: 'https://x' };
  const ctx = { k, ctaShortSet: new Set(['discover every single-origin roast']) };
  const a = button(ctx, 'Discover every single-origin roast', '#'), b = button(ctx, 'See what fans say', '#');
  ok(shortCta(ctx, 'Discover every single-origin roast') && !shortCta(ctx, 'See what fans say'), 'button(): only the listed label is shortened');
  ok(/See what fans say/i.test(b) && !/Discover every single-origin roast/.test(a), 'the other button keeps its written label');
}
const loopSrc = fs.readFileSync('src/design/library/loop.js', 'utf8');
ok(/for \(const r of rounds\) if \(r !== best\) \{ r\.desktop = null/.test(loopSrc), 'non-best rounds drop their images (3 emails render at once without holding every round in memory)');
ok(/e\.degraded \? 5000/.test(loopSrc), 'best-round score penalises cut copy below one failed gate');

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
