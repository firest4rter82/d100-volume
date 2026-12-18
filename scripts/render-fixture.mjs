// Dev helper (t444u): render a gift page for a fixture in a given package_type, with synthetic designs from /tmp/designs when present.
// usage: PKG=campaigns_only OUT=/tmp/x.html node scripts/bundle-run.mjs scripts/render-fixture.mjs
import fs from 'node:fs';
import { renderPage } from '../src/render.js';
const fx = JSON.parse(fs.readFileSync(process.env.FX || 'scripts/fixtures/curie-live.json', 'utf8'));
const D = process.env.DESIGNS || '/tmp/designs';
const has = fs.existsSync(D + '/email-1.png');
const f = (n) => has ? 'file://' + D + '/' + n : null;
const camps = (fx.campaigns || []).slice(0, 15).map((c, i) => ({ ...c, image: f('email-' + ((i % 8) + 1) + '.png'), sample: null }));
const theme = { ...fx.theme };
if (process.env.LOGO === 'none') { theme.logo = null; theme.logo_meta = null; }
if (process.env.LOGO === 'wide') { theme.logo = f('logo-wide.png'); theme.logo_meta = { kind: 'alpha', ink: [20, 20, 20] }; }
if (process.env.LOGO === 'square') { theme.logo = f('logo-square.png'); theme.logo_meta = { kind: 'alpha', ink: [20, 20, 20] }; }
const p = { id: 'p-fx', slug: 'curie', first_name: process.env.FIRST || 'Tyler', brand_name: process.env.BRAND || 'Curie', calendar_month: String((fx.campaigns && fx.campaigns[0] && fx.campaigns[0].date) || '2027-01').slice(0, 7), discount_percent: 20, discount_code: 'WELCOME20', theme, campaigns: camps,
  designs: { popup: [1, 2, 3, 4].map((i) => f('popup-' + i + '.png')), welcome: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => f('email-' + i + '.png')) },
  samples: { package: has ? { welcome: f('pk-1.png'), popup: f('pk-popup.png'), campaign1: f('pk-1.png'), campaign2: f('pk-2.png') } : {} },
  bullets: ['Your new 4 step pop up sequence', 'Your new 8 email welcome series', 'Your next 15 campaigns for {month}'], gen_opts: process.env.PKG ? { package_type: process.env.PKG } : null };
fs.writeFileSync(process.env.OUT || '/tmp/fx.html', renderPage(p, { preview: false }));
console.log('rendered', process.env.OUT || '/tmp/fx.html');
