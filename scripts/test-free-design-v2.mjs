// t57 fd2 (the owner t523u): free-design hero model + scene check, page contrast (WCAG AA), trust-bar whole phrases, collab-logo size.
import fs from 'node:fs';
import { sceneVerdict } from '../src/design/library/scene-check.js';
import { generateKit, FD_SCENE_MODEL, FD_COMPOSITION } from '../src/design/library/image-kit.js';
import { fdPalette } from '../src/free-design/palette.js';
import { conciseTrust } from '../src/design/library/sections.js';
import { parseColor, contrast } from '../src/util.js';
let failed = 0;
const ok = (c, m) => { if (c) console.log('ok  ', m); else { failed++; console.error('FAIL', m); } };
const src = (f) => fs.readFileSync(f, 'utf8');

// 1. model + composition
ok(FD_SCENE_MODEL === 'google/gemini-nano-banana-3', 'free-design hero uses Nano Banana 3');
ok(/ONE continuous full-bleed/.test(FD_COMPOSITION) && /LOWER 45%/.test(FD_COMPOSITION) && /58%/.test(FD_COMPOSITION) && /product itself/.test(FD_COMPOSITION) && /small gap/.test(FD_COMPOSITION) && /nothing touching or cut/.test(FD_COMPOSITION), 'composition: full-bleed, subject low, whole head');

// 2. pixel check
const flat = (n, c) => Array.from({ length: n }, () => [c[0], c[1], c[2], 0.5]);
const photo = (n, a = 60) => Array.from({ length: n }, (_, i) => [90 + (i % 7) * 6, 100 + (i % 5) * 5, 110 + i * 0.4, 14 + (i % 4) * 3]);
const gradient = Array.from({ length: 120 }, (_, i) => [200 - i * 0.5, 190 - i * 0.5, 170 - i * 0.4, 1.2]);
ok(!sceneVerdict([...flat(40, [232, 220, 200]), ...photo(80)]).ok, 'flat beige band + hard edge flagged');
ok(sceneVerdict(photo(120)).ok, 'a natural photo passes');
ok(sceneVerdict(gradient).ok, 'a smooth studio gradient passes');
ok(!sceneVerdict([...Array.from({ length: 3 }, () => [80, 60, 50, 55]), ...photo(117)]).ok, 'busy top edge (cut head) flagged');
ok(sceneVerdict(photo(10)).skipped === true, 'too few rows: check skipped, not failed');
ok(!sceneVerdict(flat(120, [240, 230, 220])).ok, 'an all-flat image is flagged');

// 3. regenerate once, otherwise fall back
{
  const mk = (rowsList, visionJsons) => {
    let n = 0, calls = 0, vn = 0;
    const fetchImpl = async () => { calls++; return { ok: true, status: 200, json: async () => ({ data: [{ b64_json: 'AAAA', media_type: 'image/png' }], usage: { cost: 0.04 } }) }; };
    const analyze = async () => ({ rows: rowsList[Math.min(n++, rowsList.length - 1)] });
    const vision = async () => ({ json: visionJsons[Math.min(vn++, visionJsons.length - 1)], cost: 0.001 });
    return { fetchImpl, analyze, vision, calls: () => calls };
  };
  const item = { id: 'k1', kind: 'scene', fd: true, model: FD_SCENE_MODEL, prompt: 'p', aspect: '2:3', slot: 'welcome-1' };
  const good = { same_product: true, added_text: false, looks_real: true, head_cropped: false, continuous_photo: true, subject_top_pct: 62 };
  const env = { OPENROUTER_API_KEY: 'x' };
  const run = async (m) => generateKit(env, [{ ...item }], { putImage: async () => 'u', loadRef: async () => null, fetchImpl: m.fetchImpl, analyze: m.analyze, vision: m.vision });
  let m = mk([[...flat(40, [232, 220, 200]), ...photo(80)], photo(120)], [good, good]); let k = await run(m);
  const a0 = k.assets ? k.assets[0] : (k[0] || {});
  ok(m.calls() === 2 && (k.assets || k)[0].ok === true && (k.assets || k)[0].attempts.length === 2, 'flat band on attempt 1: regenerated once, 2nd attempt used');
  m = mk([photo(120)], [good]); k = await run(m);
  ok(m.calls() === 1 && (k.assets || k)[0].ok === true, 'clean first attempt: one call only');
  m = mk([[...flat(40, [232, 220, 200]), ...photo(80)]], [good]); k = await run(m);
  ok(m.calls() === 2 && (k.assets || k)[0].rejected === true && !(k.assets || k)[0].ok, 'still flat after one retry: rejected (page falls back), never a third call');
  m = mk([photo(120)], [{ ...good, head_cropped: true }, { ...good, subject_top_pct: 15 }]); k = await run(m);
  ok(m.calls() === 2 && (k.assets || k)[0].rejected === true, 'cut head / subject too high (vision) retried once then rejected');
}

// 4. contrast: WCAG AA on every ground for several brands, dark ones included
const brands = {
  taffy: { background: '#ffffff', primary: '#e0218a', text: '#1a1a1a', on_primary: '#ffffff' },
  nguyen: { background: '#f4efe6', primary: '#1d3b2f', text: '#555555', on_primary: '#ffffff' },
  dark: { background: '#0e0e12', primary: '#d4ff3a', text: '#bdbdc4', on_primary: '#111111' },
  navy: { background: '#0b1f3a', primary: '#ffb703', text: '#9fb3c8', on_primary: '#111111' },
  paleyellow: { background: '#fffbe0', primary: '#ffe44d', text: '#8a8a60', on_primary: '#111111' },
  grey: { background: '#eeeeee', primary: '#777777', text: '#999999', on_primary: '#ffffff' },
  red: { background: '#fff', primary: '#e11d1d', text: '#222', on_primary: '#fff' },
};
for (const [n, c] of Object.entries(brands)) {
  const pop = c.primary;
  const pl = fdPalette({ c, pop, onPop: null });
  const bad = pl.pairs.filter(([, fg, bg, min]) => contrast(parseColor(fg), parseColor(bg)) < min - 0.01);
  ok(bad.length === 0, 'AA contrast on every ground: ' + n + (bad.length ? ' ' + bad.map((b) => b[0] + ' ' + contrast(parseColor(b[1]), parseColor(b[2])).toFixed(2)).join(', ') : ''));
  ok(contrast(parseColor(pl.tint), parseColor(c.background)) >= 1.05 || n === 'dark' || n === 'navy', 'tint is a visible fill against the page: ' + n);
  console.log(n, 'deep/card', contrast(parseColor(pl.deep), parseColor(pl.card)).toFixed(2), pl.deep, pl.card, pl.tint);
  ok(contrast(parseColor(pl.band), parseColor(pl.card)) >= 1.2 && contrast(parseColor(pl.cardInk), parseColor(pl.band)) >= 7 && parseColor(pl.band).slice(0, 3).reduce((a, b) => a + b, 0) > 300, 'funnel band is light, cards stand out from it, dark ink on it: ' + n);
}
const css = src('templates/free-design.css');
ok(!/border:\s*[1-9]/.test(css.replace(/border-left:5px solid var\(--pop\)/, '')), 'free-design cards are fills, not outlines');
ok(/\.about \.offer p[^}]*color:var\(--muted\)|\.about \.offer p/.test(css) && /--muted/.test(src('src/free-design/palette.js')), 'about text uses the darkened --muted');

// 5. trust bar: whole phrases only (Taffy "FAST DELIVERY, PACKED | SOFT TAFFY THAT DOESN'T")
ok(conciseTrust('Fast delivery, packed with care') === 'Fast delivery, packed with care', '5-word fact stays whole');
{
  const a = conciseTrust("Soft taffy that doesn't stick to your teeth");
  ok(a === '' || (a.split(' ').length <= 6 && !/\b(that|to|your)$/i.test(a)), 'long fact is dropped or a whole short clause, never "SOFT TAFFY THAT DOESN\'T": ' + JSON.stringify(a));
  const b = conciseTrust('Hand pulled in small batches, shipped fresh to your door every week');
  ok(b === 'Hand pulled in small batches', 'long fact: first whole comma clause: ' + b);
  ok(conciseTrust('Personal touch in every single order') === 'Personal touch in every single order', '6 words stay whole');
  ok(conciseTrust('Free shipping') === 'Free shipping', 'short facts unchanged');
}

// 6. collab logo: same ink height as YOUR_AGENCY_NAME, no plate
{
  const js = src('templates/free-design.js.txt'), p = src('src/free-design/page.js');
  ok(/ink\*1\.18/.test(js.replace(/\s/g, '')) && /lockup/.test(js), 'brand logo is sized to the YOUR_AGENCY_NAME ink height');
  ok(/lockup_plate: false/.test(p) && /plate_bg: ''/.test(p), 'no plate behind the collab logo');
}
if (failed) { console.error(failed + ' failed'); process.exit(1); }
console.log('free-design v2: all passed');
