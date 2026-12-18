// Offline gallery of the t404 sections (sections-z.js): every new hero, top bar, divider, header, body section, closing and
// footer rendered with one brand's real catalogue, in a few gallery emails. No model call.
// Usage: node scripts/bundle-run.mjs scripts/preview-gallery.mjs <prospect.json> <status.json> <outDir>
// Values the Worker does not produce yet (offer tiers, countdown hours, shipping date, referral, bundle, sizes, gift tiers,
// press names, image-kit cut-outs / backdrop) are PREVIEW VALUES marked below; they only exist to show those layouts.
import fs from 'node:fs';
import path from 'node:path';
import { libraryTokens } from '../src/design/library/tokens.js';
import { buildCatalogue } from '../src/design/library/catalogue.js';
import { assembleEmail } from '../src/design/library/assemble.js';
import { offerOf } from '../src/render.js';
import { cleanTheme, themeVocab } from '../src/text-clean.js';

const [pFile, sFile, outDir] = process.argv.slice(process.argv.findIndex((a) => a.endsWith('preview-gallery.mjs')) + 1);
const p = JSON.parse(fs.readFileSync(pFile, 'utf8'));
for (const k of ['theme', 'campaigns', 'samples', 'designs', 'copy', 'brand_intel', 'bullets']) if (typeof p[k] === 'string') { try { p[k] = JSON.parse(p[k]); } catch (e) { } }
try { cleanTheme(p.theme || {}); } catch (e) { }
const st = JSON.parse(fs.readFileSync(sFile, 'utf8'));
const cat = buildCatalogue(p, { strict: true });
const k = libraryTokens(p, offerOf(p));
k.motif = st.motif || { style: 'direct' };
const theme = { ...(p.theme || {}) };
// PREVIEW VALUE: press names (the Worker uses the scraped press list; Ridge has none)
if (!(theme.press || []).length) theme.press = ['GQ', 'Forbes', 'Esquire', 'Men\'s Health'].map((n) => ({ outlet: n }));
const ctx0 = { k, t: theme, origin: 'https://app.yourdomain.com', cat, vocab: (() => { try { return themeVocab(theme); } catch (e) { return null; } })() };

const w1 = (st.slots && (st.slots['welcome-1'] || Object.values(st.slots)[0]) || {}).plan || { sections: [] };
const heroBase = (w1.sections || []).find((x) => x.type === 'hero') || {};
// photo pool like the variety pass: lifestyle shots, then product lifestyle photos, then customer review photos
const life = [...new Set([...(cat.lifestyle || []).map((l) => l.url), ...(cat.products || []).flatMap((pr) => (pr.photos || []).filter((x) => x.kind === 'lifestyle').map((x) => x.url)), ...(cat.reviews || []).map((r) => r.photo).filter(Boolean)])];
const prods = (cat.products || []).filter((pr) => (pr.photos || []).length);
const item = (pr) => { const ph = (pr.photos || []).find((x) => x.kind === 'packshot') || pr.photos[0]; return { product: pr.id, image: ph.url, name: pr.name, sub: pr.sub, price: pr.price, compare_at: pr.compare_at, href: pr.url, blurb: (pr.description || '').split(/(?<=\.)\s/)[0].slice(0, 110), fit: ph.kind === 'packshot' ? 'contain' : 'cover', photos: pr.photos.map((x) => ({ url: x.url, kind: x.kind })) }; };
const items = prods.map(item);
const reviews = (cat.reviews || []).map((r) => ({ ...r, item: items.find((it) => r.product && it.name.toLowerCase().includes(String(r.product).toLowerCase().split(' ')[0])) || items[0] }));
const pts = (it) => (prods.find((x) => x.id === it.product).description || '').split(/(?<=[.!?])\s+/).filter((x) => x.length > 18 && x.length < 90).slice(0, 3);
const hero = (layout, extra = {}) => ({ ...heroBase, type: 'hero', layout, image: life[0] || heroBase.image, img_kind: 'lifestyle', images: life.slice(1, 7), ...extra });
const hdr = (heading, kicker) => ({ type: 'transition', kind: 'auto', header: { heading, kicker } });
// PREVIEW VALUES for data the planner / image kit will supply later
const PV = {
  tiers: [{ label: 'Orders $75+', amount: '15% off', note: 'code SAVE15' }, { label: 'Orders $150+', amount: '25% off', note: 'code SAVE25' }, { label: 'Orders $250+', amount: '35% off', note: 'code SAVE35' }],
  ship: { title: 'Last day for holiday delivery', line: 'Order by Thursday for standard shipping.', day: 'Thursday', date: '12th', label: 'Standard shipping' },
  refer: { give: '$20 off', get: '$20 credit', href: theme.url },
  term: { word: 'Everyday carry', say: 'ev-ree-day kar-ee', meaning: 'The few things you take everywhere, built to last and to stay out of your way.' },
  bundle: { name: 'The Starter Set', image: items[0].image, price: '129', compare_at: '165', href: theme.url, contents: [{ qty: 1, name: items[0].name }, { qty: 1, name: (items[1] || items[0]).name }, { qty: 2, name: 'Spare plates' }], ps: 'Offer ends Sunday.' },
  sizes: ['S', 'M', 'L', 'XL', '2XL'].map((l, i) => ({ label: l, in_stock: i !== 3 })),
  gifts: [{ image: items[2] && items[2].image, gift: 'Key case', threshold: '$100', code: 'GIFT100' }, { image: items[3] && items[3].image, gift: 'Travel pouch', threshold: '$200' }],
};
const G = {
  'g01-offer': { sections: [hero('H-BIGOFFER'), hdr('Pick your carry', 'Best sellers'), { type: 'products-grid3', items: items.slice(0, 6) }], topbar: 'TB-STARS', closing: 'C-CATS', footer_style: 'F-WATERMARK', header_style: 'HEAD-PILL' },
  'g02-continue': { sections: [hero('H-CONTINUE'), hdr('Made for every day'), { type: 'products-edge3', items: life.slice(1, 4).map((u, i) => ({ ...items[i], image: u })) }, { type: 'transition', kind: 'wave', from: k.paper, to: k.sand }, { type: 'products-gallery', items: [items.find((it) => it.photos.length >= 4) || items[0]], bg: k.sand }], topbar: 'TB-NAV', footer_style: 'F-PRESS', header_style: 'HEAD-RULE' },
  'g03-repeat': { sections: [hero('H-REPEAT'), hdr('The Wallet Collection'), { type: 'products-corner', items: items.slice(0, 4) }, { type: 'transition', kind: 'ribbon', from: k.paper, to: k.sand }, { type: 'offer-tiercodes', tiers: PV.tiers.map((t, i) => ({ amount: t.amount, label: t.label, code: ['SAVE15', 'SAVE25', 'SAVE35'][i] })), bg: k.sand }], header_style: 'HEAD-MIX', footer_style: 'F-SCRIPT', footer_data: { sign_name: 'Sean Frank' } },
  'g04-rays': { sections: [hero('H-RAYS'), { type: 'products-or', offers: ['49% off your first order', 'A free key case on orders over $100'], cta: 'Shop now' }, hdr('Why carry less'), { type: 'products-ticks', items: items.slice(0, 2).map((it) => ({ ...it, compare_at: String(Math.round(Number(it.price) * 1.3)), points: pts(it).length >= 2 ? pts(it) : ['Holds up to 12 cards', 'RFID blocking', 'Lifetime warranty'] })) }], closing: 'C-REFER', closing_data: { refer: PV.refer } },
  'g05-sticker': { sections: [hero('H-STICKER', { kicker: 'Holiday sale' }), hdr('Gift guide', 'For everyone on your list'), { type: 'products-guide', items: items.slice(0, 3).map((it, i) => ({ ...it, recipient: ['For dad', 'For the traveller', 'For the minimalist'][i] })) }], campaign: { theme: 'Holiday gift guide' }, divider: 'pattern' },
  'g06-script': { sections: [hero('H-SCRIPT', { kicker: 'It\'s your', headline: 'Birthday treat inside' }), { type: 'transition', kind: 'pattern', from: k.paper, to: k.sand }, { type: 'products-split', items: items.slice(0, 2), bg: k.sand }, hdr('Our favourites'), { type: 'products-stack', items: items.slice(2, 4) }], campaign: { theme: 'Birthday' } },
  'g07-gradient': { sections: [hero('H-GRADIENT'), hdr('On sale now'), { type: 'products-salecard', items: items.slice(0, 4).map((it) => ({ ...it, compare_at: String(Math.round(Number(it.price) * 1.4)), rating: 5 })) }, { type: 'offer-freegift', gifts: PV.gifts }] },
  'g08-masonry': { sections: [hero('H-MASONRY', { kicker: 'Seen in the wild' }), hdr('What people say'), { type: 'reviews-darkquote', items: reviews.slice(0, 3) }, { type: 'reviews-ugctag', heading: 'Show us your carry', photos: life.slice(2, 6) }], footer_style: 'F-WATERMARK' },
  'g09-circles': { sections: [hero('H-CIRCLES'), hdr('Built different'), { type: 'reviews-pills', item: items[0], points: pts(items[0]).length >= 2 ? pts(items[0]) : ['Slim', 'Strong', 'Guaranteed for life'] }, { type: 'reviews-definition', term: PV.term }] },
  'g10-letter': { sections: [hero('H-LETTER'), hdr('Good to know'), { type: 'edu-stagger', points: [{ title: 'Slim by design', body: 'Front-pocket thin.' }, { title: 'Built to last', body: 'Aluminum and titanium.' }, { title: 'Lifetime warranty', body: 'Every wallet, forever.' }, { title: 'Free returns', body: '45 days to decide.' }] }, { type: 'edu-checks', item: items[1] || items[0], points: ['RFID blocking', 'Holds 1-12 cards', 'Cash strap or money clip'] }], closing: 'C-EBOOK', closing_data: { resource: { title: 'The everyday carry guide', image: life[1], href: theme.url } } },
  'g11-countdown': { sections: [hero('H-COUNTDOWN', { hours_left: 48, timer_label: 'Sale ends in' }), hdr('Limited stock'), { type: 'products-sizes', items: items.slice(0, 2).map((it) => ({ ...it, sizes: PV.sizes })) }, { type: 'offer-shipcard', ship: PV.ship }], topbar: 'TB-TIMER', topbar_data: { hours_left: 48, label: 'Ends in' } },
  'g12-ring': { sections: [hero('H-RING'), hdr('Bundle and save'), { type: 'products-bundle', bundle: PV.bundle }, { type: 'transition', kind: 'dots', from: k.paper, to: k.paper }, { type: 'offer-refer', refer: PV.refer }] },
  'g13-tear': { sections: [hero('H-TEAR'), hdr('Shop the edit'), { type: 'products-framed', items: items.slice(0, 2) }, { type: 'offer-cattiles' }] },
  'g14-tiers': { sections: [hero('H-TIERS', { tiers: PV.tiers }), hdr('The collections'), { type: 'products-collection', collections: [{ title: 'The Wallet Collection', image: life[1], href: theme.url, items: items.slice(0, 3) }, { title: 'The Travel Collection', image: life[2], href: theme.url, items: items.slice(3, 6) }] }] },
  'g15-frame': { sections: [hero('H-FRAME'), hdr('A short read'), { type: 'edu-article', paragraphs: ['Most wallets get thicker every year. Receipts, old cards and loyalty punches pile up until the thing barely closes.', 'We started with one question: what do you actually carry every day? For most people it is a handful of cards and some cash.', 'So we built around that. Two plates, an elastic core and a strap. Nothing else.', 'It fits in a front pocket and it lasts.'], pull: 'Carry what you use. Leave the rest.' }, { type: 'edu-story', stories: [{ name: 'Sean, founder', intro: 'It started on Kickstarter.', body: 'The first batch shipped from a garage. Twelve years later the idea is the same: make the things you carry better.', photos: life.slice(3, 5) }] }], mode: 'M-CARD', campaign: { theme: 'Our story' } },
  'g16-wave': { sections: [hero('H-WAVE'), hdr('How to choose'), { type: 'offer-benefitrows', points: ['Slim front-pocket profile', 'Aerospace aluminum plates', 'Backed by a lifetime warranty'], photos: (items.find((it) => it.photos.length >= 3) || items[0]).photos.slice(0, 3).map((x) => x.url) }], divider: 'skyline', footer_style: 'F-SCRIPT', footer_data: { sign_name: 'Sean Frank' } },
  'g17-vs': { sections: [hero('H-VS', { vs: { them: 'Bulky leather', us: 'Slim metal' } }), { type: 'offer-press' }, { type: 'offer-beforeafter', image: life[5] || life[0], image_source: 'brand', body: 'PREVIEW: the brand\'s own before / after photo goes here.' }] },
  'g18-ship': { sections: [hero('H-SHIP', { ship: PV.ship }), hdr('Gifts that ship in time')], campaign: { theme: 'Holiday shipping' }, closing: 'C-PHOTO', closing_data: { image: life[3] || life[0], kit: true, heading: 'Still time to give' } },
  'g19-tape': { sections: [hero('H-TAPE', { kicker: 'Black Friday' })], campaign: { theme: 'Black Friday' } },
  // image-kit heroes: PREVIEW cut-outs are product photos standing in for real transparent cut-outs
  'g20-fly': { sections: [hero('H-FLY', { cutouts: items.slice(0, 5).map((it) => it.image), kicker: 'New drop' })], closing: 'C-PODIUM', closing_data: { cutout: items[1] && items[1].image, heading: 'Your new everyday carry' } },
  'g21-podium': { sections: [hero('H-PODIUM', { cutouts: [items[0].image] })] },
};
fs.mkdirSync(outDir, { recursive: true });
for (const [name, plan] of Object.entries(G)) {
  const isCamp = !!plan.campaign;
  const html = assembleEmail({ ...ctx0 }, { ...plan, header_inline: true, no_offer: isCamp || undefined, reminder: { heading: 'Your offer is waiting', body: '', cta: 'Shop now', href: theme.url } });
  fs.writeFileSync(path.join(outDir, `${name}.html`), html);
}
console.log(JSON.stringify({ emails: Object.keys(G).length, products: items.length, lifestyle: life.length, reviews: reviews.length }));
