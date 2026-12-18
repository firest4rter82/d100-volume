// Offline preview: re-assembles library emails from saved run plans (KV status JSON) without any model call or render.
// Usage: node scripts/bundle-run.mjs scripts/preview-assemble.mjs <prospect.json> <status.json>[,<status.json>...] <outDir> [slot,...]
// Env VARIETY=1 applies the section-variety pass before assembling; ACCURACY=1 uses the strict catalogue and spreads
// products / reviews across the selected slots (welcome first, then campaigns) like the accuracy switch does.
import fs from 'node:fs';
import path from 'node:path';
import { libraryTokens } from '../src/design/library/tokens.js';
import { buildCatalogue } from '../src/design/library/catalogue.js';
import { assembleEmail } from '../src/design/library/assemble.js';
import { applySectionVariety } from '../src/design/library/variety.js';
import { spreadUsage, fixCardPhotos } from '../src/design/library/usage.js';
import { offerOf } from '../src/render.js';
import { cleanTheme, themeVocab } from '../src/text-clean.js';

const [pFile, sFiles, outDir, only] = process.argv.slice(process.argv.findIndex((a) => a.endsWith('preview-assemble.mjs')) + 1);
const p = JSON.parse(fs.readFileSync(pFile, 'utf8'));
for (const k of ['theme', 'campaigns', 'samples', 'designs', 'copy', 'brand_intel', 'bullets']) if (typeof p[k] === 'string') { try { p[k] = JSON.parse(p[k]); } catch (e) { } }
try { cleanTheme(p.theme || {}); } catch (e) { }
const statuses = sFiles.split(',').map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
const offer = offerOf(p);
const cat = buildCatalogue(p, { strict: !!process.env.ACCURACY });
const k = libraryTokens(p, offer);
const st0 = statuses[0];
// t62: SKIN=card:radius:surface simulates the art plan's visual tokens (what the upfront director stores per brand)
if (process.env.SKIN) { const [c, r, sf] = process.env.SKIN.split(':'); k.cardStyle = c; k.cardRadius = +r; k.cardSurface = sf || 'tonal'; }
if (process.env.BTN) k.buttonShape = process.env.BTN;
k.motif = st0.motif || { motif: 'diagonal', secondary: 'wave', style: 'direct' };
const plans = {};
for (const st of statuses) for (const [slot, v] of Object.entries(st.slots || {})) if (v && v.plan) plans[slot] = v.plan;
const want = only ? only.split(',') : Object.keys(plans);
const sel = Object.fromEntries(want.filter((s) => plans[s]).map((s) => [s, plans[s]]));
const order = Object.keys(sel).sort((a, b) => (a.startsWith('welcome') ? 0 : 1) - (b.startsWith('welcome') ? 0 : 1) || (+a.split('-')[1]) - (+b.split('-')[1]));
const spread = process.env.ACCURACY ? spreadUsage(sel, order, cat, null) : null;
if (spread) spread.changes.push(...fixCardPhotos(sel, cat));
if (spread) fs.mkdirSync(outDir, { recursive: true }), fs.writeFileSync(path.join(outDir, 'usage.json'), JSON.stringify({ usage: spread.usage, changes: spread.changes }, null, 1));
const report = process.env.VARIETY ? applySectionVariety(sel, { k, cat, brand: p.brand_name, theme: p.theme || {} }) : null;
fs.mkdirSync(outDir, { recursive: true });
const origin = 'https://app.yourdomain.com';
const vocab = (() => { try { return themeVocab(p.theme || {}); } catch (e) { return null; } })();
for (const [slot, plan] of Object.entries(sel)) {
  const ctx = { k, t: { ...(p.theme || {}) }, origin, cat, vocab };
  const html = assembleEmail(ctx, plan);
  fs.writeFileSync(path.join(outDir, `${slot}.html`), html);
}
if (report) fs.writeFileSync(path.join(outDir, 'variety.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ slots: Object.keys(sel), style: k.motif && k.motif.style, variety: report && report.summary }));
