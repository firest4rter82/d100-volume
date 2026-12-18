// Locked pop-up template tests (Gate A). Pure: no network, no browser. The in-page library is evaluated in node here,
// the same source string the rendered page runs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { POPUP_LIB_SRC } = await import(root + '/src/templates/popup/lib-src.js');
const T = await import(root + '/src/templates/popup/index.js');
const Pal = await import(root + '/src/palette.js');
const L = new Function(POPUP_LIB_SRC + `;return { POPUP_CFG, rgbToLab, deltaE, hueDiff, contrastScore, pickCorners, cornerZone, rectsOverlap, visibleFraction, checkSafeZones, nextFit, cleanCutout };`)();
const fx = JSON.parse(fs.readFileSync(path.join(root, 'scripts/fixtures/curie-live.json'), 'utf8'));
const theme = { ...fx.theme, display_name: 'Curie' };
const offer = { pct: 30, phrase: '30% off' };
let passed = 0; const failures = [];
const pending = [];
const t = (name, fn) => { const bad = (e) => failures.push({ name, error: String(e.message).slice(0, 300) }); try { const r = fn(); if (r && r.then) pending.push(r.then(() => { passed++; }, bad)); else passed++; } catch (e) { bad(e); } };
const CARD = { w: 450, h: 720 };
const R = (x, y, w, h) => ({ x, y, w, h });

// ---------- safe zones ----------
t('zones: corner zones are fixed (top-left and bottom-right) and the hard cap fits inside them', () => {
  const C = L.POPUP_CFG; const tl = L.cornerZone('tl', CARD), br = L.cornerZone('br', CARD);
  assert.deepEqual([tl.x, tl.y], [0, 0]); assert.equal(br.x + br.w, CARD.w); assert.equal(br.y + br.h, CARD.h);
  assert.ok(C.cap.w <= 0.32 && C.cap.h <= 0.38 && C.cap.w >= 0.3, 't61: bigger corner products, at most 32% x 38% of the card');
  assert.ok(C.cap.w < C.zone.w && C.cap.h < C.zone.h);
});
t('zones: a product inside its zone with clear copy passes', () => {
  const r = L.checkSafeZones(CARD, [{ corner: 'tl', rect: R(-2, 6, 62, 120) }], [{ name: 'logo', rect: R(150, 20, 150, 50) }, { name: 'offer', rect: R(76, 110, 300, 80) }]);
  assert.equal(r.ok, true, JSON.stringify(r));
});
t('zones: overlapping the offer is a violation', () => {
  const r = L.checkSafeZones(CARD, [{ corner: 'tl', rect: R(0, 40, 80, 120) }], [{ name: 'offer', rect: R(60, 100, 300, 80) }]);
  assert.equal(r.ok, false); assert.ok(r.violations.some(v => v.type === 'overlap' && v.name === 'offer'));
});
t('zones: closer than the minimum gap counts as touching', () => {
  const near = L.checkSafeZones(CARD, [{ corner: 'br', rect: R(380, 590, 70, 130) }], [{ name: 'button', rect: R(40, 560, 336, 40) }]); // 4px away
  assert.equal(near.ok, false);
  const far = L.checkSafeZones(CARD, [{ corner: 'br', rect: R(380, 620, 70, 100) }], [{ name: 'button', rect: R(40, 560, 336, 40) }]); // 20px away
  assert.equal(far.ok, true, JSON.stringify(far));
});
t('zones: the gap scales with the card width (mobile)', () => {
  const m = { w: 225, h: 360 }; // half size: the 12px gap becomes 6px
  const r = L.checkSafeZones(m, [{ corner: 'br', rect: R(190, 310, 35, 50) }], [{ name: 'q', rect: R(20, 280, 190, 20) }]); // 10px right-gap, 10px vertical
  assert.equal(r.ok, true, JSON.stringify(r));
});
t('zones: leaving the zone, or hiding most of the product off the card, is a violation', () => {
  assert.ok(L.checkSafeZones(CARD, [{ corner: 'tl', rect: R(0, 0, 160, 200) }], []).violations.some(v => v.type === 'zone'));
  assert.ok(L.checkSafeZones(CARD, [{ corner: 'tl', rect: R(-50, 0, 62, 120) }], []).violations.some(v => v.type === 'clipped' || v.type === 'zone'));
});
t('zones: the overlap test is symmetric and exact on the boundary', () => {
  assert.equal(L.rectsOverlap(R(0, 0, 10, 10), R(10, 0, 10, 10), 0), false);
  assert.equal(L.rectsOverlap(R(0, 0, 10, 10), R(9, 0, 10, 10), 0), true);
  assert.equal(L.rectsOverlap(R(0, 0, 10, 10), R(12, 0, 10, 10), 3), true);
  assert.equal(L.rectsOverlap(R(9, 0, 10, 10), R(0, 0, 10, 10), 0), true);
});
t('fit loop: shrink first, then nudge, then hide; never loops forever', () => {
  let s = { scale: 1, nudge: 0 }; const hows = [];
  for (let i = 0; i < 40 && !s.hide; i++) { s = L.nextFit(s, {}); hows.push(s.how); }
  assert.equal(hows[0], 'shrink'); assert.equal(hows.at(-1), 'keep'); assert.ok(!hows.includes('hide'), 't61: corner products are never hidden'); assert.ok(hows.includes('nudge'));
  assert.ok(hows.indexOf('nudge') > hows.indexOf('shrink')); assert.ok(s.scale >= 0.3 - 1e-9); /* v264: shrink -> nudge -> shrink further (floor 0.3) -> keep, never hide */
});

// ---------- contrast pick ----------
const cream = [255, 249, 240];
const sw = (id, rgb, aspect = 0.5, key = id) => ({ id, key, aspect, mean: rgb, edge: rgb });
t('pick: a strong colour beats a pale one on a cream pop-up, and two DIFFERENT products are chosen', () => {
  const p = L.pickCorners([sw('pale', [236, 232, 205]), sw('red', [200, 40, 60]), sw('blue', [60, 120, 200]), sw('cream', [250, 244, 232])], cream);
  assert.ok(['red', 'blue'].includes(p.first.id) && ['red', 'blue'].includes(p.second.id) && p.first.id !== p.second.id, JSON.stringify([p.first?.id, p.second?.id]));
  assert.ok(!p.ranked.find(x => x.id === 'cream').qualified, 'a cream product on a cream card does not qualify');
});
t('pick: hue contrast breaks a luminance tie on a coloured background', () => {
  const dark = [40, 70, 50];
  const p = L.pickCorners([sw('green', [60, 100, 70]), sw('orange', [230, 130, 40])], dark);
  assert.equal(p.first.id, 'orange');
});
t('pick: the same product in two colours is not shown twice when a different product is nearly as good', () => {
  const p = L.pickCorners([sw('stick-red', [200, 40, 60], 0.5, 'stick'), sw('stick-blue', [60, 120, 200], 0.5, 'stick'), sw('spray', [190, 60, 90], 0.3, 'spray')], cream);
  assert.notEqual(p.first.key, p.second.key);
});
t('pick: only one product when only one qualifies, never the same one twice', () => {
  const p = L.pickCorners([sw('red', [200, 40, 60])], cream);
  assert.equal(p.first.id, 'red'); assert.equal(p.second, null);
});
t('pick: squat or extreme aspect ratios are rejected, taller silhouettes score higher', () => {
  const p = L.pickCorners([sw('wide', [200, 40, 60], 1.4), sw('sliver', [200, 40, 60], 0.05), sw('tall', [200, 40, 60], 0.5), sw('squat', [200, 40, 60], 0.84)], cream);
  assert.deepEqual(p.rejected.map(r => r.id).sort(), ['sliver']); /* v263: maxAspect 1.8, a wide product (Taffy candy, 1.37-1.39) is a valid corner */ assert.equal(p.first.id, 'tall');
});
t('pick: deterministic and flags a low-contrast pool', () => {
  const c = [sw('a', [250, 244, 232]), sw('b', [248, 240, 228])];
  assert.equal(L.pickCorners(c, cream).low, true);
  assert.deepEqual(L.pickCorners(c, cream).ranked.map(x => x.id), L.pickCorners(c.slice().reverse(), cream).ranked.map(x => x.id));
});

// ---------- cutout cleanup on synthetic pixels ----------
function synth() { // 120x160 cream ground, red product 40x100, grey floor shadow wedge under it, plus a stray speck
  const w = 120, h = 160, px = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { px[i * 4] = 244; px[i * 4 + 1] = 240; px[i * 4 + 2] = 232; px[i * 4 + 3] = 255; }
  const set = (x, y, c) => { const i = (y * w + x) * 4; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255; };
  for (let y = 20; y < 120; y++) for (let x = 40; x < 80; x++) set(x, y, [190 + (x % 3), 40, 55]);
  for (let y = 120; y < 132; y++) for (let x = 30; x < 100; x++) if ((x - 30) < 70 - (y - 120) * 3) set(x, y, [208, 202, 194]); // soft studio shadow
  set(8, 8, [90, 90, 90]); set(9, 8, [90, 90, 90]);
  return { w, h, px };
}
t('cutout: removes the ground, the floor shadow and loose specks, keeping the product silhouette', () => {
  const { w, h, px } = synth(); const r = L.cleanCutout(px, w, h);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.ok(r.box.y1 <= 124, 'shadow wedge trimmed off the bottom (box ends ' + r.box.y1 + ')');
  assert.ok(r.box.x0 >= 36 && r.box.x1 <= 84, 'no side fragments');
  assert.ok(r.aspect > 0.35 && r.aspect < 0.5, 'aspect ' + r.aspect);
  const a = (x, y) => px[(y * w + x) * 4 + 3];
  assert.equal(a(0, 0), 0); assert.equal(a(8, 8), 0); assert.equal(a(60, 70), 255);
});
t('cutout: a frame with no separable ground is refused instead of guessed', () => {
  const w = 60, h = 60, px = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { px[i * 4] = (i * 37) % 256; px[i * 4 + 1] = (i * 91) % 256; px[i * 4 + 2] = (i * 53) % 256; px[i * 4 + 3] = 255; }
  assert.equal(L.cleanCutout(px, w, h).ok, false);
});

// ---------- templates ----------
t('layouts: four locked pop-ups share P1\'s two corners (tl=first, br=second)', () => {
  assert.deepEqual(T.POPUP_LAYOUTS.map(l => l.id), ['P1', 'P2', 'P3', 'P4']);
  assert.deepEqual(T.POPUP_LAYOUTS.map(l => l.corners.length), [2, 2, 2, 2]); /* v264: the ONE shared render, top-left and bottom-right */
  for (const l of T.POPUP_LAYOUTS) {
    assert.deepEqual(l.corners, [{ corner: 'tl', use: 'first' }, { corner: 'br', use: 'first' }]);
  }
});
const html = [0, 1, 2, 3].map(s => T.popupHtml(theme, (u) => u.startsWith('/') ? 'https://app.yourdomain.com' + u : u, s, offer));
t('templates: each step renders a 450x720 container-query card with brand tokens', () => {
  for (const h of html) { assert.ok(h.includes('container-type:size')); assert.ok(h.includes('100cqw/450')); assert.ok(/width:450px;height:720px/.test(h)); }
  const tk = T.popupTokens(theme);
  assert.equal(tk.paper.toLowerCase(), '#fff9f0'); assert.ok(html[0].toLowerCase().includes(tk.paper.toLowerCase()) && html[0].toLowerCase().includes(String(tk.pop).toLowerCase()));
  assert.ok(html[0].includes(tk.display));
});
t('offer: plain text, no highlight, marker, underline swash or background behind it', () => {
  for (const h of html) {
    assert.ok(!/<mark|highlight|marker|swash/i.test(h), 'no highlight vocabulary');
    const rules = [...h.matchAll(/\.offer[^{}]*\{[^}]*\}/g)].map(m => m[0]).join('\n');
    assert.ok(rules.length > 0); assert.ok(!/::?(after|before)/.test(rules), 'no pseudo element on the offer');
    assert.ok(!/background|linear-gradient|text-decoration|box-shadow/.test(rules), 'no background on the offer: ' + rules);
  }
  assert.ok(html[0].includes('30% OFF') || /30%\s*OFF/i.test(html[0]));
});
t('quiz buttons: rounded, solid, in the brand pop colour, with room between them', () => {
  const tk = T.popupTokens(theme); const h = html[0];
  const css = [...h.matchAll(/\.answers[^{}]*\{[^}]*\}/g)].map(m => m[0]).join('\n');
  assert.ok(/border-radius/.test(css) && css.toLowerCase().includes(String(tk.pop).toLowerCase()), css);
  assert.ok(/gap:/.test(css) || /margin/.test(css));
  assert.ok(tk.radius === 999 || tk.radius === 14);
});
t('quiz answers are solid by default; outlined only behind the flag', () => {
  assert.ok(!/class="answers outlined"/.test(html[0]));
  assert.ok(/class="answers outlined"/.test(T.popupHtml({ ...theme, popup_outlined_quiz: true }, (u) => u, 0, offer)));
});
t('palette: a different brand produces different tokens (adapts, nothing hard-coded to Curie)', () => {
  const g = { ...theme, display_name: 'Graza', brand_palette: { paper: '#FFF4EC', primary: '#3C422E', cta: '#D1E030', deep: '#3C422E', text: '#111111' }, colors: { background: '#f6e6d9', surface: '#fff4ec', text: '#3c422e', primary: '#3c422e', accent: '#d1e030', on_accent: '#111111', button_radius: '0px' } };
  const a = T.popupTokens(theme), b = T.popupTokens(g);
  assert.notEqual(a.pop, b.pop); assert.notEqual(a.paper, b.paper); assert.ok(b.radius >= 14, 'square-cornered brands still get rounded buttons, never sharp');
});
t('mobile: popup_size renders the same card at 375x667 and the layout scales with container units', () => {
  const m = T.popupHtml({ ...theme, popup_size: { w: 375, h: 667 } }, (u) => u, 0, offer);
  assert.ok(/width:375px;height:667px/.test(m)); assert.ok(m.includes('100cqw/450'));
});
/* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */
t('corner products can be forced off: popup_plan.corners = hide renders none', () => {
  const h = T.popupHtml({ ...theme, popup_plan: { corners: 'hide' } }, (u) => u, 0, offer);
  assert.ok(!/class="corner/.test(h.split('<script')[0]));
});
t('rule: passes a clean report, falls back to hiding the corners on a violation', async () => {
  const rule = T.popupSafeZoneRule('P1');
  const good = { ok: true, violations: [], slots: [{ corner: 'tl' }], picks: [{ id: 'a', title: 'A' }], fixes: [] };
  const st = { plan: {}, measure: async () => good };
  assert.equal((await rule.check(st)).pass, true);
  const bad = { ok: false, violations: [{ corner: 'br', detail: 'within 12px of offer' }], slots: [], picks: [] };
  const r = await rule.check({ plan: {}, measure: async () => bad }); assert.equal(r.pass, false);
  const s2 = { plan: {} }; rule.chain[0].apply(s2); assert.notEqual(s2.plan.corners, 'hide'); assert.equal(rule.chain[0].final, true);
  assert.equal((await rule.check({ plan: { corners: 'hide' } })).pass, true);
});
t('dashboard checks: one row per corner, failing rows name the violation', () => {
  const ok = T.popupChecks({ slots: [{ corner: 'tl', w_pct: .14, h_pct: .18, scale: 1 }], violations: [] }, 'P2');
  assert.equal(ok.length, 1); assert.equal(ok[0].pass, true);
  const bad = T.popupChecks({ slots: [{ corner: 'br', w_pct: .14, h_pct: .18, scale: 1 }], violations: [{ corner: 'br', detail: 'within 12px of offer' }] }, 'P2');
  assert.equal(bad[0].pass, false); assert.ok(/offer/.test(bad[0].message));
  assert.equal(T.popupChecks(null, 'P2')[0].pass, false);
});
t('P2–P4 copy is locked (Graza wording); only the offer and brand name are filled in', () => {
  const p2 = html[2], p3 = html[3], p4 = T.popupHtml(theme, (u) => u, 4, offer);
  assert.ok(/Take My/.test(p2) && /Tell us where to send your discount/.test(p2) && /Your email address/.test(p2));
  assert.ok(/Take My 30% Off/.test(p2) && /No thanks, I(?:'|&#39;)d rather pay full price/.test(p2));
  assert.ok(/Finish Signing Up/.test(p3) && /with texts to activate your 30% OFF/.test(p3));
  assert.ok(/Activate My 30% Off/.test(p3) && /Phone number/.test(p3) && /\+1/.test(p3));
  assert.ok(/By tapping Activate, you agree to receive recurring automated marketing texts from Curie/.test(p3));
  assert.ok(/Reply STOP to cancel, HELP for help/.test(p3) && /No thanks, I(?:'|&#39;)d rather pay full price/.test(p3));
  assert.ok(/You(?:'|&#39;)re In/.test(p4) && /Reply .Y./.test(p4) && /To our text to activate your discount/.test(p4));
  assert.ok(/Then check your email for your 30% OFF code/.test(p4) && /Shop Now/.test(p4) && /Close form/.test(p4));
});
t('P2–P4 ignore AI copy overrides; P1 still uses the quiz question and answers', () => {
  const ai = { popup: [
    { kicker: 'Nope', question: 'What are you training for?', answers: ['A marathon', 'Daily miles', 'Just browsing'] },
    { kicker: 'X', sub: 'Where should we send it?', field: 'Email', cta: 'Send it' },
    { headline: 'Sign up', sub: 'texts please', cta: 'Go', legal: 'legal' },
    { kicker: 'In', headline: 'Done', sub: 'a', sub2: 'b', cta: 'Buy' },
  ] };
  const h = [1, 2, 3, 4].map(s => T.popupHtml({ ...theme, _copy: ai }, (u) => u, s, offer));
  assert.ok(/What are you training for\?/.test(h[0]) && /A marathon/.test(h[0]));
  assert.ok(/Take My/.test(h[1]) && /Tell us where to send your discount/.test(h[1]) && !/Where should we send it/.test(h[1]));
  assert.ok(/Finish Signing Up/.test(h[2]) && !/>Sign up</.test(h[2]));
  assert.ok(/You(?:'|&#39;)re In/.test(h[3]) && /Shop Now/.test(h[3]) && !/>Done</.test(h[3]) && !/>Buy</.test(h[3]));
});
t('P2–P4 CTAs use the same solid brand pop colour and pill size as the P1 quiz buttons', () => {
  const tk = T.popupTokens(theme);
  for (const h of html) {
    const rule = [...h.matchAll(/\.answers button,\.cta\{[^}]*\}/g)].map(m => m[0]).join('\n') || [...h.matchAll(/\.cta\{[^}]*\}/g)].map(m => m[0]).join('\n');
    assert.ok(rule.length > 0, 'missing cta rule');
    assert.ok(rule.toLowerCase().includes(String(tk.pop).toLowerCase()), rule);
    assert.ok(/border-radius/.test(rule) && /min-height/.test(html[0].match(/\.answers button,\.cta\{[^}]*\}/)[0]));
  }
  assert.ok(/class="cta"/.test(html[2]) && /class="cta"/.test(html[3]) && /class="cta"/.test(T.popupHtml(theme, (u) => u, 4, offer)));
});
t('DeepSeek popup prompt asks for the Step 1 quiz only (steps 2-4 are fixed template copy)', () => {
  const g = fs.readFileSync(path.join(root, 'src/generate.js'), 'utf8');
  assert.ok(/pop-up Step 1 quiz only/.test(g));
  assert.ok(!/four pop-up steps/.test(g), 'prompt no longer asks for all four steps');
  assert.ok(!/legal/.test(g.slice(g.indexOf('const POPUP_SPEC'), g.indexOf('const WELCOME_SPEC'))), 'legal text stays in the template');
});
t('each step ships P1 corner mapping in the page payload', () => {
  for (const h of html) {
    const m = h.match(/id="popup-data">([^<]+)<\/script>/);
    assert.ok(m, 'missing popup-data');
    const data = JSON.parse(m[1].replace(/\\u003c/g, '<'));
    assert.deepEqual(data.corners, [{ corner: 'tl', use: 'first' }, { corner: 'br', use: 'first' }]);
  }
});

// ---------- font detection ----------
const FD = await import(root + '/src/font-detect.js');
t('fonts: @font-face src URLs are parsed and resolved against the stylesheet URL', () => {
  const faces = FD.parseFontFaces("@font-face{font-family:'Reckless Neue';font-weight:400;src:url(//cdn.example.com/f/reckless.woff2) format('woff2'),url(/f/reckless.woff) format('woff')}@font-face{font-family:Body;src:url(\"b.ttf\")}", 'https://shop.example.com/cdn/x.css');
  assert.equal(faces.length, 2); assert.equal(faces[0].urls[0].url, 'https://cdn.example.com/f/reckless.woff2'); assert.equal(faces[1].urls[0].url, 'https://shop.example.com/cdn/b.ttf');
});
t('fonts: the display font comes from the computed heading stack, with its served file and a category', () => {
  const faces = FD.parseFontFaces("@font-face{font-family:'Reckless Neue';font-weight:400;src:url(https://c.example.com/r.woff2) format('woff2')}", 'https://x.example.com/');
  const f = FD.resolveFont("\"Reckless Neue\", Georgia, serif", faces, { weight: '400' });
  assert.equal(f.source_family, 'Reckless Neue'); assert.equal(f.category, 'serif'); assert.equal(f.faces[0].url, 'https://c.example.com/r.woff2');
  const g = FD.resolveFont("Inter, system-ui, sans-serif", faces, {}); assert.equal(g.category, 'sans'); assert.deepEqual(g.faces, []);
});
t('fonts: the template loads the detected face and falls back by category', () => {
  const th = { ...theme, fonts: { ...theme.fonts, heading: { source_family: 'Reckless Neue', family: 'Libre Caslon Text', google: true, match: 'file', category: 'serif', faces: [{ weight: '400', style: 'normal', url: 'https://c.example.com/r.woff2', format: 'woff2' }] } } };
  const h = T.popupHtml(th, (u) => u, 0, offer);
  assert.ok(h.includes("@font-face{font-family:'BrandDisplay'") && h.includes('https://c.example.com/r.woff2') && h.includes('font-display:block'));
  assert.ok(/\.offer,\.display\{font-family:'BrandDisplay','Reckless Neue',Georgia/.test(h), 'real name + serif fallback: ' + (h.match(/\.offer,\.display\{[^}]+\}/)||[])[0]);
  assert.ok(!/fonts.googleapis.com\/css2\?family=Libre\+Caslon/.test(h), 'do not Google-load the stand-in when a file exists');
});
t('fonts: fontRole uses a Google-exact family when the font is on Google Fonts', async () => {
  const r = await Pal.fontRole('Inter, system-ui, sans-serif', 'heading', [], { googleHas: async (n) => n === 'Inter' });
  assert.equal(r.match, 'exact'); assert.equal(r.family, 'Inter'); assert.equal(r.google, true);
});
t('fonts: fontRole prefers the brand file over a stand-in when the font is not on Google', async () => {
  const faces = [{ weight: 400, style: 'normal', url: 'https://cdn.example.com/exposure.woff2', format: 'woff2' }];
  const r = await Pal.fontRole('Exposure, Georgia, serif', 'heading', faces, { googleHas: async () => false });
  assert.equal(r.match, 'file'); assert.equal(r.family, 'Exposure'); assert.equal(r.google, false);
  assert.equal(r.faces.length, 1); assert.equal(Pal.fontFamilyName(r), 'Exposure');
  assert.ok(Pal.fontFaceCss('BrandDisplay', r).includes('exposure.woff2'));
});
t('fonts: fontRole falls back to Hanken / Libre Caslon only when there is no file URL', async () => {
  const sans = await Pal.fontRole('TWK Lausanne, Helvetica, sans-serif', 'body', [], { googleHas: async () => false });
  assert.equal(sans.match, 'substitute'); assert.equal(sans.family, 'Hanken Grotesk'); assert.equal(sans.google, true);
  const serif = await Pal.fontRole('Exposure, Georgia, serif', 'heading', [], { googleHas: async () => false });
  assert.equal(serif.match, 'substitute'); assert.equal(serif.family, 'Libre Caslon Text');
});
t('fonts: the Brand panel shows the real name when a file is used, and labels a stand-in otherwise', () => {
  const dash = fs.readFileSync(path.join(root, 'src/dashboard/app.js.txt'), 'utf8');
  assert.ok(/function fontShown/.test(dash) && /function fontNote/.test(dash));
  assert.ok(/Loaded from their site/.test(dash) && /Stand-in; site uses/.test(dash));
  assert.ok(/fontShown\(t.fonts.heading\)/.test(dash));
});

t('spacing: the offer, question and answers form one compact group (fixed gap, leftover below)', () => {
  assert.ok(/\.s1\{flex:0 0 calc\(var\(--u\)\*30\)\}/.test(html[0]) && /\.s2\{flex:1 1 0\}/.test(html[0]));
});

const P = [1, 2, 3, 4].map(s => T.popupHtml(theme, (u) => u.startsWith('/') ? 'https://app.yourdomain.com' + u : u, s, offer)); // popupHtml steps are 1-based
// t64r5 (the owner t432u): larger top eyebrow + bold subcopy on every step; v218 pop-up fixes kept
const rule = (h, sel) => { const m = new RegExp('(?:^|\\n|\\})' + sel.replace(/[.]/g, '\\.') + '\\{([^}]*)\\}').exec(h); return m ? m[1] : ''; };
const px = (css, prop) => { const m = new RegExp(prop + ':calc\\(var\\(--u\\)\\*([0-9.]+)\\)').exec(css); return m ? Number(m[1]) : null; };
const wt = (css) => { const m = /font-weight:(\d+)/.exec(css); return m ? Number(m[1]) : null; };
t('t432u: top eyebrow (You\'ve Got / Take My / You\'re In) is clearly larger (15 -> 20) and still secondary to the offer', () => {
  for (const i of [0, 1, 3]) {
    const k = rule(P[i], '.kicker');
    assert.ok(px(k, 'font-size') >= 20, `step ${i} kicker >= 20`);
    assert.equal(wt(k), 700);
    assert.ok(/letter-spacing:\.24em/.test(k));
    assert.ok(/class="kicker"/.test(P[i]));
  }
  assert.ok(/You(&#39;|')ve Got/.test(P[0]) && /Take My/.test(P[1]) && /You(&#39;|')re In/.test(P[3]));
});
t('t432u: subcopy is bold (700) on every step (quiz question, email step, SMS step, Reply Y confirmation lines)', () => {
  assert.equal(wt(rule(P[0], '.q')), 700, 'step 1 question bold');
  for (let i = 0; i < 4; i++) assert.equal(wt(rule(P[i], '.sub')), 700, `step ${i} .sub bold`);
  assert.ok(/class="sub">Tell us where to send your discount/.test(P[1]));
  assert.ok(/class="sub">with texts to activate your/.test(P[2]));
  assert.equal(wt(rule(P[3], '.sub-wrap')), 700, 'confirmation sub-wrap bold');
  assert.ok(/To our text to activate your discount/.test(P[3]) && /Then check your email for your/.test(P[3]));
});
t('t432u: v218 pop-up fixes intact (60u logo, brand font never Courier, products in top-left and bottom-right on every step)', () => {
  for (let i = 0; i < 4; i++) {
    assert.equal(px(rule(P[i], '.logo'), 'height'), 60, `step ${i} logo 60u`);
    assert.ok(!/courier/i.test(rule(P[i], '.kicker') + rule(P[i], '.q,.sub') + rule(P[i], '.sub-wrap')), 'no Courier');
    // corner products are placed by the page script from the layout's corner list: every step keeps top-left + bottom-right
    assert.deepEqual(T.POPUP_LAYOUTS[i].corners.map((c) => c.corner), ['tl', 'br'], `step ${i} the one shared render in both corners`);
    assert.ok(/img\.className = 'corner corner-' \+ s\.corner/.test(P[i]) && !/"corners":\[\]/.test(P[i]), `step ${i} corner placement on`);
  }
});


await Promise.all(pending);
console.log(JSON.stringify({ suite: 'popup-templates', passed, failed: failures.length, failures }, null, 2));
if (failures.length) process.exit(1);
console.log('POPUP TEMPLATE TESTS PASS: ' + passed);
