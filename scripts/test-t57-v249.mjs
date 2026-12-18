// t57 v249 (the owner t543u): D100 AI heroes: welcome-1 always + campaigns only, max 3, one retry per gift, full-bleed, no baked text, no TB-NAV.
import fs from 'node:fs';
import { generateKit, FD_COMPOSITION, FD_CHECK_EXTRA, KIT_MODEL } from '../src/design/library/image-kit.js';
let failed = 0;
const ok = (c, m) => { if (c) console.log('ok  ', m); else { failed++; console.error('FAIL', m); } };
const src = (f) => fs.readFileSync(f, 'utf8');
const kit = src('src/design/library/image-kit.js'), route = src('src/design/library/route.js');
ok(/NO text of any kind/.test(FD_COMPOSITION) && /LOWER 45%/.test(FD_COMPOSITION) && /ONE continuous full-bleed/.test(FD_COMPOSITION), 'scene prompt: no text anywhere, subject low, full-bleed');
ok(/has_banner_text/.test(FD_CHECK_EXTRA), 'vision check rejects baked headline / button / banner text');
ok(/\$\{FD_COMPOSITION\}/.test(kit) && /fd: true, \.\.\.\(force\.has\(x\.sl\) && fdFree/.test(kit), 'every D100 scene uses the new prompt + checks; Nano Banana 3 only for free-design');
ok(!/welcome-\[2-8\]\$\/\.test\(sl\)\)/.test(kit) && /\(\/\^campaign-\/\.test\(sl\) && p\.campaign\)\)/.test(kit), 'AI heroes: welcome-1 (forced) + campaigns only');
ok(/forceSlots: \['welcome-1'\], fdFree: fdKit/.test(route) && /sceneMax: fdKit \? 2 : 3/.test(route), 'welcome-1 always forced; D100 cap is 3 scenes');
ok(/analyze: \(true\)/.test(route) && /retryBudget: fdKit \? 1/.test(route), 'pixel flat-band check on every scene; one retry per gift');
ok(/false && scenes\.length/.test(kit), 'no hero is reused as another email image');
ok(/if \(false && tl > 0\.6\)/.test(src('src/design/library/page.js')), 'light-top scene is never stacked under a band');
ok(/id: 'TB-NAV', ok: \(\) => false/.test(src('src/design/library/variety.js')) && /true \|\| nav\.length < 3/.test(src('src/design/library/sections-z.js')), 'TB-NAV menu strip removed');
// retry budget: 0 = no retry, 1 = one retry (stubbed model / checks)
const mk = (rows) => { let n = 0, calls = 0; return { calls: () => calls, fetchImpl: async () => { calls++; return { ok: true, status: 200, json: async () => ({ data: [{ b64_json: 'AAAA', media_type: 'image/png' }], usage: { cost: 0.034 } }) }; }, analyze: async () => ({ rows: rows[Math.min(n++, rows.length - 1)] }), vision: async () => ({ json: { same_product: true, added_text: false, looks_real: true, head_cropped: false, continuous_photo: true, subject_top_pct: 60, has_banner_text: false }, cost: 0 }) }; };
const flat = Array.from({ length: 120 }, (_, i) => (i < 40 ? [232, 220, 200, 0.5] : [90 + (i % 7) * 6, 100, 110, 15 + (i % 4) * 3]));
const good = Array.from({ length: 120 }, (_, i) => [90 + (i % 7) * 6, 100 + (i % 5) * 5, 110, 14 + (i % 4) * 3]);
const item = { id: 's1', kind: 'scene', fd: true, prompt: 'p', aspect: '2:3', slot: 'welcome-1' };
const run = async (m, rb) => (await generateKit({ OPENROUTER_API_KEY: 'x' }, [{ ...item }], { putImage: async () => 'u', loadRef: async () => null, fetchImpl: m.fetchImpl, analyze: m.analyze, vision: m.vision, retryBudget: rb })).assets[0];
let m = mk([flat, good]); let a = await run(m, 1); ok(m.calls() === 2 && a.ok === true, 'flat band: one retry, the retry is used');
m = mk([flat, good]); a = await run(m, 0); ok(m.calls() === 1 && !a.ok, 'retry budget spent: no second image is paid for');
m = mk([good]); a = await run(m, 1); ok(m.calls() === 1 && a.ok === true && a.model === KIT_MODEL, 'clean first image: one call, on the existing flash-lite model');
if (failed) { console.error(failed + ' failed'); process.exit(1); }
console.log('v249: all passed');
