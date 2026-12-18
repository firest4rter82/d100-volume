
// t57 v247 (the owner t509u): gift-page highlight colour fallback chain, pop-up front-of-pack corner pool, website never from the email, scrape time limits.
import fs from 'node:fs';
import { popAccent, isVibrant, vibrancy, brandColourPool } from '../src/pop-accent.js';
import { renderPage } from '../src/render.js';
import { liftDarkTheme } from '../src/dark-lift.js';
import { parseColor, contrast } from '../src/util.js';
import { cornerPoolFor } from '../src/design/library/route.js';
import { cornerCandidates, NOT_A_SINGLE } from '../src/templates/popup/index.js';
import { cleanLead } from '../src/leads.js';
import { fetchSiteText } from '../src/scrape.js';
let failed = 0;
const ok = (c, m) => { if (c) console.log('ok  ', m); else { failed++; console.error('FAIL', m); } };
const C = (h) => parseColor(h);
const chroma = (h) => { const p = C(h); return Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]); };
const good = (pa, grounds, label) => {
  const v = vibrancy(pa.pop);
  ok(isVibrant(pa.pop), label + ': ' + pa.pop + ' is vibrant (s ' + v.s.toFixed(2) + ', chroma ' + Math.round(v.chroma) + ', l ' + v.l.toFixed(2) + ') via ' + pa.source);
  ok(grounds.every((g) => contrast(C(pa.pop), C(g)) >= 3), label + ': >= 3:1 against every ground (' + pa.fill_ratio + ':1)');
  ok(contrast(C(pa.onPop), C(pa.pop)) >= 4.5, label + ': text on it ' + pa.onPop + ' reads >= 4.5:1 (' + pa.ratio + ':1)');
  ok(chroma(pa.pop) >= 60, label + ': never grey / near-black / near-white (chroma ' + chroma(pa.pop) + ')');
};

// ---- 1. gift-page highlight ----
const NG = { colors: { background: '#c1eaf8', surface: '#ffffff', text: '#000000', primary: '#ff5787', on_primary: '#111111', accent: '#000000' }, bp: { paper: '#FFFFFF', tint: '#FFE4EC', tint2: '#FFCDDB', primary: '#FF5787', cta: '#FF5787', deep: '#682437', text: '#111111' } };
const ng = popAccent(NG.colors, NG.bp, { theme: { colors: NG.colors, brand_palette: NG.bp }, grounds: [NG.colors.background, NG.colors.surface] });
ok(ng.pop === '#ff5787' && ng.source === 'colors.primary', 'Nguyen keeps its pink #ff5787 (' + ng.source + ')');
const JOE = { colors: { background: '#ffffff', surface: '#f3f3f3', text: '#24282a', primary: '#118acb', on_primary: '#111111', accent: '#24282a' }, bp: { paper: '#F3F3F3', tint: '#D9ECF7', tint2: '#B8DCEF', primary: '#118ACB', cta: '#118ACB', deep: '#083F5E', text: '#111111' } };
const joe = popAccent(JOE.colors, JOE.bp, { theme: { colors: JOE.colors, brand_palette: JOE.bp }, grounds: [JOE.colors.background, JOE.colors.surface] });
ok(joe.pop === '#118acb', 'Joe Coffee keeps its blue #118acb');
// Al Dente: near-black primary, the orange only survives in the accent read / palette
const AD = { colors: { background: '#f6efe4', surface: '#ffffff', text: '#221f1f', primary: '#221f1f', on_primary: '#ffffff', accent: '#221f1f' }, bp: { paper: '#F0EADF', tint: '#EDE3D2', tint2: '#E5D8C2', primary: '#221F1F', cta: '#221F1F', deep: '#221F1F', text: '#111111' } };
const adTheme = { colors: AD.colors, brand_palette: AD.bp, accent_read: { accent: '#221f1f', previous: '#e37913', why: 'monochrome site: stale scraped accent cleared' } };
const ad = popAccent(AD.colors, AD.bp, { theme: adTheme, grounds: [AD.colors.background, AD.colors.surface] });
good(ad, [AD.colors.background, AD.colors.surface], 'Al Dente-like (orange only in the accent read)');
const adHue = (h) => { const p = C(h); const mx = Math.max(...p.slice(0, 3)), mn = Math.min(...p.slice(0, 3)); return p[0] === mx ? 60 * (((p[1] - p[2]) / (mx - mn)) % 6) : 0; };
ok(adHue(ad.pop) > 15 && adHue(ad.pop) < 45, 'Al Dente-like keeps the orange hue (' + ad.pop + ')');
const adPal = popAccent(AD.colors, { ...AD.bp, tint2: '#e37913' }, { theme: { colors: AD.colors, brand_palette: { ...AD.bp, tint2: '#e37913' } }, grounds: [AD.colors.background, AD.colors.surface] });
ok(adPal.pop === '#e37913', 'orange sitting in the brand palette is still picked as-is by the vibrant step (' + adPal.pop + ')');
// pure monochrome: nothing with any hue anywhere
const MONO = { colors: { background: '#ffffff', surface: '#f2f2f2', text: '#111111', primary: '#111111', on_primary: '#ffffff', accent: '#111111' }, bp: { paper: '#FFFFFF', primary: '#111111', cta: '#111111', tint2: '#888888' } };
const mono = popAccent(MONO.colors, MONO.bp, { theme: { colors: MONO.colors, brand_palette: MONO.bp }, grounds: [MONO.colors.background, MONO.colors.surface] });
good(mono, [MONO.colors.background, MONO.colors.surface], 'pure monochrome brand');
ok(mono.source === 'vivid default', 'pure monochrome brand gets the vivid default (' + mono.source + ')');
// a faint hue only (muted brown) is pushed to a vivid version of that hue
const MUTED = { colors: { background: '#ffffff', surface: '#f4f1ec', text: '#111111', primary: '#7a6a55', on_primary: '#ffffff', accent: '#7a6a55' }, bp: {} };
const mut = popAccent(MUTED.colors, MUTED.bp, { theme: { colors: MUTED.colors }, grounds: [MUTED.colors.background, MUTED.colors.surface] });
good(mut, [MUTED.colors.background, MUTED.colors.surface], 'muted-brown-only brand');
ok(mut.source === 'brand hue, made vivid', 'muted brand colour is pushed to a vivid version of its own hue (' + mut.pop + ')');
// dark brand rendered end to end: the highlight must contrast with the light paper AND the dark band
const DK = { name: 'Night Roast', url: 'https://nightroast.example', colors: { background: '#0e0e0e', surface: '#1a1a1a', text: '#f5f5f5', primary: '#f5f5f5', on_primary: '#111111', accent: '#f5f5f5', on_accent: '#111111' }, brand_palette: { paper: '#FAF8F5', primary: '#F5F5F5', cta: '#F5F5F5', deep: '#0E0E0E', text: '#111111' }, accent_read: { previous: '#2f6f9f' }, products: [] };
const html = renderPage({ id: 'd', slug: 'night', first_name: 'Sam', brand_name: 'Night Roast', discount_code: 'WELCOME-10', discount_value: 10, discount_type: 'percent', theme: DK, gen_opts: '{"package_type":"full"}' }, { preview: true });
const m = html.match(/--pop:(#[0-9a-f]{6});--pill:(#[0-9a-f]{6});--on-pop:(#[0-9a-f]{6});/);
ok(!!m, 'dark brand page carries a hex --pop (not the 55% mix)');
const lift = liftDarkTheme({ ...DK.colors }, DK.brand_palette);
ok(!!lift, 'dark brand is lifted onto light paper with a dark band');
if (m && lift) {
  ok(contrast(C(m[1]), C(lift.page.background)) >= 3 && contrast(C(m[1]), C(lift.page.surface)) >= 3 && contrast(C(m[1]), C(lift.band.background)) >= 3, 'dark brand: highlight ' + m[1] + ' is >= 3:1 on the paper, the surface and the dark band');
  ok(contrast(C(m[3]), C(m[1])) >= 4.5 && chroma(m[1]) >= 60, 'dark brand: text on the highlight reads >= 4.5:1 and the colour is chromatic');
}
for (const [n, t] of [['Al Dente-like', adTheme], ['monochrome', { colors: MONO.colors, brand_palette: MONO.bp }]]) {
  const h = renderPage({ id: 'x', slug: 'x', first_name: 'A', brand_name: n, theme: { name: n, url: 'https://x.example', products: [], ...t }, gen_opts: '{"package_type":"full"}' }, { preview: true });
  ok(/--pop:#[0-9a-f]{6};--pill:#[0-9a-f]{6};/.test(h) && !/--pop:color-mix/.test(h), n + ' page: pop is a real colour, never the muddy 55% mix');
}
const pool = brandColourPool(adTheme, AD.colors, AD.bp);
ok(pool.includes('#e37913'), 'the colour pool includes colours the monochrome rule cleared (' + pool.length + ' colours)');
ok(!/popAccent\(/.test(fs.readFileSync('src/design/library/tokens.js', 'utf8')) && !/popAccent/.test(fs.readFileSync('src/design/library/sections.js', 'utf8')), 'email / pop-up colour code (tokens.js, sections.js) is untouched by the gift-page picker');

// ---- 2. pop-up front-of-pack corner pool ----
const ph = (id, f, kind = 'packshot') => ({ id, url: 'https://cdn.example/' + f, kind });
const prod = (id, title, photos, extra = {}) => ({ id, title, handle: title.toLowerCase().replace(/[^a-z]+/g, '-'), photos, ...extra });
const cat = { products: [
  prod('A', 'Spaghetti', [ph('A1', 'spaghetti-side.png'), ph('A2', 'spaghetti-front.png')]),
  prod('B', 'Penne', [ph('B1', 'penne-open.jpg')]),
  prod('C', 'Pasta Variety Bundle', [ph('C1', 'variety-front.png')], { bundle: true }),
  prod('D', 'Canvas Tote', [ph('D1', 'tote-front.png')], { merch: true }),
  prod('E', 'Gift Box Set', [ph('E1', 'giftbox-front.png')]),
  prod('F', 'Rigatoni', [ph('F1', 'rigatoni.png'), ph('F2', 'rigatoni-angle.png')]),
  prod('G', 'Fusilli', [ph('G1', 'fusilli-main.png'), ph('G2', 'fusilli-top.png')]),
  prod('H', 'Linguine', [ph('H1', 'linguine.png')]),
], lifestyle: [] };
const pl = cornerPoolFor(cat);
const names = pl.map((u) => u.split('/').pop());
/* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */
/* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */
ok(!names.includes('variety-front.png') && !names.includes('tote-front.png') && !names.includes('giftbox-front.png'), 'bundle-flagged, merch and "Gift Box Set" products are dropped from the pool');
ok(!names.includes('rigatoni-angle.png') && !names.includes('fusilli-top.png'), 'angle / top views are not added behind the fronts');
ok(names.indexOf('spaghetti-front.png') < 8 && names.slice(0, 3).every((n) => !/side|angle|top|open/.test(n)), 'fronts lead the list (' + names.slice(0, 4).join(', ') + ')');
const allMerch = { products: [prod('D', 'Canvas Tote', [ph('D1', 'tote-front.png')], { merch: true }), prod('C', 'Bundle', [ph('C1', 'b-front.png')], { bundle: true })], lifestyle: [] };
/* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */
const few = { products: [prod('A', 'Spaghetti', [ph('A1', 'spaghetti-front.png')]), prod('C', 'Variety Bundle', [ph('C1', 'v-front.png'), ph('C2', 'v-2.png'), ph('C3', 'v-3.png'), ph('C4', 'v-4.png')], { bundle: true })], lifestyle: [] };
const fw = cornerPoolFor(few).map((u) => u.split('/').pop());
/* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */
// the template's own candidate add
const t = { _lib_corner_pool: ['https://cdn.example/a-side.png', 'https://cdn.example/b-front.png', 'https://cdn.example/pasta-bundle.png', 'https://cdn.example/c.png'],
  products: [
    { handle: 'p1', title: 'Spaghetti', image: 'https://cdn.example/spag-side.png', images: ['https://cdn.example/spag-side.png', 'https://cdn.example/spag-front.png', 'https://cdn.example/spag-angle.png'] },
    { handle: 'p2', title: 'Tote Bag', merch: true, image: 'https://cdn.example/tote.png', images: ['https://cdn.example/tote.png'] },
    { handle: 'p3', title: 'Pasta Variety Pack', image: 'https://cdn.example/variety.png', images: [] },
    { handle: 'p4', title: 'Penne', image: 'https://cdn.example/penne.png', images: ['https://cdn.example/penne.png', 'https://cdn.example/penne-top.png'] },
  ] };
const cc = cornerCandidates(t).map((x) => x.src.split('/').pop());
/* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */
/* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */
/* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */
const only = cornerCandidates({ _lib_corner_pool: ['https://cdn.example/x-side.png', 'https://cdn.example/y-open.png'], products: [] }).map((x) => x.src.split('/').pop());
ok(only.length === 2, 'template: a pool with only side views keeps them (side allowed when no front exists)');
const boxy = cornerCandidates({ _lib_corner_pool: ['https://cdn.example/spaghetti-box-front.png', 'https://cdn.example/penne-pack.png', 'https://cdn.example/variety-bundle.png'], products: [] }).map((x) => x.src.split('/').pop());
/* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */
/* rebuild: removed (old filename / title / audit rule deleted; the vision labels decide) */
const p0 = cornerCandidates({ popup_cutouts: ['https://cdn.example/cut.png'], products: t.products }).map((x) => x.src.split('/').pop());
ok(p0[0] === 'cut.png' && p0.length === 1, 'preset cut-outs still win exactly as before');

// ---- 3. the website is never taken from the email ----
const lead = cleanLead({ brand_name: 'Al Dente', email: 'Dennis@clubwhit.com', first_name: 'Dennis' });
ok(lead.website_url === null && lead.email === 'dennis@clubwhit.com', 'a lead with an email and no website stays blank (website_url ' + lead.website_url + ')');
ok(cleanLead({ website_url: 'aldentepasta.com', email: 'dennis@clubwhit.com' }).website_url === 'https://aldentepasta.com', 'a lead with a website keeps exactly the website it was given');
const app = fs.readFileSync('src/dashboard/app.js.txt', 'utf8');
const fnSrc = app.slice(app.indexOf('function siteEmailNote'), app.indexOf('function nextMonth'));
const note = new Function(fnSrc + '; return siteEmailNote;')();
ok(/clubwhit\.com/.test(note('https://aldentepasta.com', 'dennis@clubwhit.com')) && /aldentepasta\.com/.test(note('https://aldentepasta.com', 'dennis@clubwhit.com')), 'dashboard note appears when email domain and website differ');
ok(note('https://www.aldentepasta.com/', 'dennis@aldentepasta.com') === '' && note('aldentepasta.com', 'd@shop.aldentepasta.com') === '' && note('https://aldentepasta.com', 'dennis@gmail.com') === '' && note('', 'a@b.com') === '' && note('x.com', '') === '', 'no note for a matching domain, a subdomain, a public mailbox or an empty field');
ok(/id="n-email"[^>]*name="prospect_email"/.test(app) && /id="n-web-note"/.test(app) && /id="web-note"/.test(app), 'new-gift form has an optional email field and a note; the editor has a note');
ok(!/n-web['"]\)\.value\s*=/.test(app) && !/f-website_url['"]\)\.value\s*=/.test(app), 'dashboard never writes the website field from the email');
const idx = fs.readFileSync('src/index.js', 'utf8');
ok(!/website_url\s*=\s*['"]https?:\/\/['"]\s*\+/.test(idx) && !/website_url\s*=[^;]*split\(['"]@['"]\)/.test(idx), 'create / edit API never builds website_url from an email');

// ---- 4. scrape time limits + http fallback ----
const realFetch = globalThis.fetch; const seen = [];
const hang = (signal) => new Promise((_, rej) => signal.addEventListener('abort', () => rej(new Error('aborted'))));
globalThis.fetch = async (u, o) => { seen.push(String(u)); if (String(u).startsWith('https://')) return hang(o.signal); return { ok: true, status: 200, text: async () => '<html>hi</html>' }; };
let t0 = Date.now(); const r1 = await fetchSiteText('https://deadtls.example/', {}, 80);
ok(r1.url === 'http://deadtls.example/' && r1.text.includes('hi') && /https failed \(https: timed out after 80ms/.test(r1.note) && /read over http/.test(r1.note), 'https timeout then http works: used http and left a clear note (' + r1.note + ')');
ok(Date.now() - t0 < 1500, 'it returned in ' + (Date.now() - t0) + ' ms, not minutes');
seen.length = 0; const r2 = await fetchSiteText('https://deadtls.example/products.json', {}, 80);
ok(seen.length === 1 && seen[0].startsWith('http://'), 'the host is remembered as http-only: the next page skips the https wait');
globalThis.fetch = async (u, o) => hang(o.signal);
t0 = Date.now(); let err = null; try { await fetchSiteText('https://nothing.example/', {}, 80); } catch (e) { err = e; }
ok(err && /Could not read nothing\.example/.test(err.message) && /https: timed out/.test(err.message) && /http: timed out/.test(err.message) && /website address/.test(err.message), 'both schemes dead: a clear error (' + (err && err.message) + ')');
ok(Date.now() - t0 < 1500, 'a dead site fails in ' + (Date.now() - t0) + ' ms');
let err2 = null; const s2 = Date.now(); try { await fetchSiteText('https://nothing.example/about', {}, 80); } catch (e) { err2 = e; } ok(err2 && /earlier in this run/.test(err2.message) && Date.now() - s2 < 50, 'later pages of a dead host fail instantly instead of waiting again');
globalThis.fetch = async () => ({ ok: false, status: 404, text: async () => 'nope' });
const r404 = await fetchSiteText('https://fine.example/missing', {}, 80); ok(r404.status === 404 && !r404.note, 'a 404 is a reachable site: no http retry');
globalThis.fetch = realFetch;
const sc = fs.readFileSync('src/scrape.js', 'utf8');
ok(/async function viaFetch[\s\S]{0,200}fetchSiteText/.test(sc) && /async function fetchPage[\s\S]{0,300}fetchSiteText/.test(sc), 'viaFetch and fetchPage both go through the timed fetch');
ok(/SITE_FETCH_MS = 15000/.test(sc), 'the limit is 15 s');
ok(/try \{ return await finishScrape\(env, assignRefs\(await viaBrowser/.test(sc), 'the browser attempt still comes first');
console.log(failed ? '\n' + failed + ' FAILED' : '\nall v247 checks passed');
process.exit(failed ? 1 : 0);
