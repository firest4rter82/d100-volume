import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import puppeteer from '/tmp/v5-render/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import { welcomeV5Html, WELCOME_NAMES } from '../src/welcome-v5.js';

const ASSET = 'http://127.0.0.1:8765';
const OUT = '/workspace/d100-template/shots/v6-preview';
const REVIEW_DIR = '/workspace/d100-template/shots/welcome1-assets/v6-reviews';
mkdirSync(OUT, { recursive: true });
mkdirSync(REVIEW_DIR, { recursive: true });
mkdirSync(join(OUT, 'html'), { recursive: true });

const slim = JSON.parse(readFileSync('/tmp/okendo-reviews-slim.json', 'utf8'));
const media = JSON.parse(readFileSync('/tmp/okendo-media.json', 'utf8'));
const byId = Object.fromEntries(slim.map(r => [r.reviewId, r]));
const mediaBy = {};
for (const m of media) {
  const url = m.imageUrls?.largeUrl || m.imageUrls?.fullSizeUrl;
  if (!url || !m.reviewId) continue;
  (mediaBy[m.reviewId] ||= []).push({ url, alt: m.imageAlt || '' });
}

const LOCAL_FALLBACK = {
  'Joshua D.': 'review-joshua-focaccia.jpg',
  'Jeremy H.': 'review-jeremy-pizza.jpg',
  'Bren C.': 'review-bren-crew.jpg',
  'Kate F.': 'review-kate-sizzle.jpg',
  'Daniele F.': 'review-daniele-granola.jpg',
  'Will M.': 'review-will-refills.jpg',
};

function trimQuote(s, n = 280) {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  if (t.length <= n) return t;
  const cut = t.slice(0, n);
  const i = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  if (i >= 40) return cut.slice(0, i + 1).trim();
  const j = cut.lastIndexOf(' ');
  return (j > 80 ? cut.slice(0, j) : cut).replace(/[ ,;:]+$/, '') + '…';
}

const PICK_NAMES = [
  'Penelope F.', 'Jeremy H.', 'Joshua D.', 'Melissa L.',
  'Daniele F.', 'Nancy T.', 'Lindsay O.', 'Michelle B.',
  'Elizabeth D.', 'Anthony S.', 'Kylie S.', 'Bren C.',
  'Awni A.', 'Debra M.', 'Kate F.', 'Dina S.',
];

async function download(url, dest) {
  if (existsSync(dest) && readFileSync(dest).length > 2000) return dest;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`GET ${url} ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(dest, buf);
  return dest;
}

const reviews = [];
for (const name of PICK_NAMES) {
  const r = slim.find(x => x.name === name && (x.rating || 0) >= 5);
  if (!r) { console.warn('missing review', name); continue; }
  const m = (mediaBy[r.reviewId] || [])[0];
  const file = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`;
  const dest = join(REVIEW_DIR, file);
  let photo = `${ASSET}/v6-reviews/${file}`;
  try {
    if (m?.url) await download(m.url, dest);
    else if (LOCAL_FALLBACK[name]) {
      photo = `${ASSET}/${LOCAL_FALLBACK[name]}`;
    } else {
      console.warn('no photo', name);
      photo = '';
    }
  } catch (e) {
    console.warn('download fail', name, e.message);
    if (LOCAL_FALLBACK[name]) photo = `${ASSET}/${LOCAL_FALLBACK[name]}`;
    else if (existsSync(dest)) photo = `${ASSET}/v6-reviews/${file}`;
    else photo = '';
  }
  if (!existsSync(dest) && LOCAL_FALLBACK[name]) photo = `${ASSET}/${LOCAL_FALLBACK[name]}`;
  reviews.push({
    name,
    quote: trimQuote(r.body, 280),
    rating: 5,
    product: (r.productName || '').replace(/[“”]/g, ''),
    photo,
  });
}
console.log('reviews', reviews.map(r => `${r.name} photo=${!!r.photo} q=${r.quote.length}`).join('\n'));

const t = {
  name: 'Graza',
  url: 'https://www.graza.co',
  tagline: 'Always fresh. Never blended.',
  description: 'Always fresh. Never blended.',
  logo: `${ASSET}/logo-forest.png`,
  logo_on_dark: `${ASSET}/logo-cream.png`,
  fonts: {
    display: 'ITC Garamond Condensed',
    body: 'GT Alpina Typewriter',
    ui: 'Apercu',
  },
  colors: {
    fg: '#3C422E',
    bg: '#FFF4EC',
    canvas: '#FFF4EC',
    primary: '#3C422E',
    on_primary: '#FFF4EC',
    accent: '#D1E030',
    on_accent: '#3C422E',
    muted: '#6B7260',
  },
  nav: [
    { label: 'Shop', href: 'https://www.graza.co/collections/shop' },
    { label: 'Get Refills', href: 'https://www.graza.co/collections/refills' },
    { label: 'About', href: 'https://www.graza.co/pages/about' },
    { label: 'Blog', href: 'https://www.graza.co/blogs/recipes' },
  ],
  socials: {
    instagram: 'https://www.instagram.com/graza/',
    tiktok: 'https://www.tiktok.com/@graza',
    website: 'https://www.graza.co',
  },
  products: [
    {
      title: 'Drizzle',
      type: 'Finishing oil',
      description: 'Bright, peppery Picual finishing oil, made to squeeze over whatever just came off the pan.',
      image: `${ASSET}/drizzle.jpg`,
      url: 'https://www.graza.co/products/drizzle',
    },
    {
      title: 'Sizzle',
      type: 'Everyday cooking oil',
      description: 'High-heat Picual for the pan, the sheet tray, and the weeknight routine. Built to be used, not displayed.',
      image: `${ASSET}/sizzle.jpg`,
      url: 'https://www.graza.co/products/sizzle',
    },
    {
      title: 'The Trio',
      type: 'The set',
      description: 'Drizzle, Sizzle, and a refill, so you can cook and finish without running out mid-recipe.',
      image: `${ASSET}/trio.jpg`,
      url: 'https://www.graza.co/products/the-trio',
    },
  ],
  reviews,
  review_stats: { average: 4.93, count: 8489 },
  founder: {
    name: 'Andrew Benin',
    title: 'Co-Founder',
    photo: `${ASSET}/andrew-benin.jpg`,
    story: 'A few years ago I was living in Cádiz, at my wife’s family’s house. After a few stick-shift lessons from my mother-in-law, I borrowed her Opel Corsa and drove through Andalusia, tasting olive oil at every farm that would let me in.',
  },
  heroes: {
    welcome: `${ASSET}/duo-2.jpg`,
    founder: `${ASSET}/andrew-benin.jpg`,
    product: `${ASSET}/duo-0.jpg`,
    kitchen: `${ASSET}/hero-sandwich.jpg`,
    social: `${ASSET}/hero-sheetpan.jpg`,
    bundle: `${ASSET}/trio.jpg`,
    faq: `${ASSET}/hero-pancakes.jpg`,
    lifestyle: `${ASSET}/hero-sheetpan.jpg`,
  },
};

const offer = { code: 'HELLO20', phrase: '20% off', headline: "Here's 20% off your first order." };

const copy = [
  {
    headline: "Here's 20% Off Your First Order.",
    sub: "Fresh Spanish olive oil, a squeeze bottle made to be used, and 20% off to get you started.",
    cta: 'Shop 20% Off',
    story: "Graza is single-origin Picual from Spain, never blended, pressed in the same season. Here's a simple place to start, with your welcome offer ready to use.",
  },
  {
    headline: "Hi, I'm Andrew. Here's Why I Started Graza.",
    sub: 'A short story about Spain, a suitcase full of olive oil, and a chef who set me straight.',
    cta: 'Shop 20% Off',
    founder_name: 'Andrew Benin',
    founder_title: 'Co-Founder',
    body: [
      "A few years ago I was living in Cádiz, at my wife's family's house. After a few stick-shift lessons from my mother-in-law, I borrowed her Opel Corsa and drove through Andalusia, tasting olive oil at every farm that would let me in.",
      "On the road from Córdoba to Jaén, I finally felt like I was tasting olive oil for the first time. We packed cases of it into our checked bags back to Brooklyn, and I brought them to my friend Chef Michael Anthony at Gramercy Tavern. I thought we should make a fancy, expensive oil. Mike put me in my place.",
      "That's Graza. Single-origin Picual from Spain, never blended, pressed in the same season, in a squeeze bottle made to be used, not displayed. Olive oil the way it's supposed to be.",
      "Glad you're here. If you want to cook with it, your welcome offer is still waiting.",
    ],
    quote: 'This oil is amazing. Now your job is to make it available for as many people as you can.',
    quote_attr: 'Chef Michael Anthony, Gramercy Tavern',
  },
  {
    headline: "This Isn't Grocery-Store Oil.",
    sub: 'Single-origin Picual from Spain, never blended, and made to be squeezed, not displayed.',
    cta: 'Shop 20% Off',
    story: 'Most supermarket olive oil is a blend designed to sit on a shelf. Graza is one harvest, one origin, and a bottle you actually cook with.',
    compare: [
      { them: 'Often blended from several countries', us: 'Single-origin Picual from Spain, never blended' },
      { them: 'Made to sit on a shelf', us: 'Pressed in the same season, always fresh' },
      { them: 'A stiff bottle you have to drizzle carefully', us: 'A squeeze bottle made to be used, not displayed' },
      { them: 'One oil asked to do every job', us: 'Sizzle for the pan, Drizzle for the plate' },
    ],
  },
  {
    headline: 'Sizzle For The Pan. Drizzle For The Plate.',
    sub: 'Two bottles, two jobs, zero guesswork. Here is how to actually cook with Graza.',
    cta: 'Shop 20% Off',
    story: 'Sizzle takes the heat. Drizzle finishes the plate. Use them that way and the oil tastes the way it did on the road from Córdoba to Jaén.',
    steps: [
      { title: 'Sizzle In The Pan', body: 'Reach for Sizzle when you cook. It is high-heat Picual for the skillet, the sheet tray, and the weeknight routine.' },
      { title: 'Cook The Way You Already Do', body: 'Sear, roast, or sauté. You do not need a new ritual, just an oil that can keep up with the pan.' },
      { title: 'Drizzle At The Table', body: 'Finish with Drizzle: bright, peppery Picual, squeezed over whatever just came off the heat.' },
    ],
  },
  {
    headline: '4.9 Stars, From Real Kitchens.',
    sub: '8,489 reviews from people who already cook with Graza. Here is what they notice first.',
    cta: 'Shop 20% Off',
    story: 'These are verbatim notes, and the photos came with them. Different kitchens, same oil.',
  },
  {
    headline: "Can't Decide? Start With The Trio.",
    sub: 'Drizzle, Sizzle, and a refill, so you can cook and finish without running out mid-recipe.',
    cta: 'Shop The Trio',
    story: 'If you want one decision, make it The Trio. You get both oils and a refill, and your HELLO20 code still applies.',
    faqs: [
      { q: 'What is actually in The Trio?', a: 'Drizzle, Sizzle, and a refill, so you have a finishing oil, a cooking oil, and a backup.' },
      { q: 'Can I use HELLO20 on the set?', a: 'Yes. 20% off applies to your first order, including The Trio and refills.' },
      { q: 'Do I need both oils?', a: 'Sizzle is for heat. Drizzle is for finishing. Most people want both once they cook with them.' },
    ],
  },
  {
    headline: "Still Deciding? Let's Talk It Through.",
    sub: 'A little reminder: 20% off with code HELLO20. Here are the questions people ask first.',
    cta: 'Shop 20% Off',
    story: 'This is a friendly nudge that your welcome offer is still good, and a simple way to get the usual questions answered.',
    faqs: [
      { q: 'Is HELLO20 still good?', a: 'Yes. Use HELLO20 at checkout for 20% off your first order.' },
      { q: "What's the difference between Sizzle and Drizzle?", a: 'Sizzle is for the pan. Drizzle is for the plate. Same Spanish Picual, two different jobs.' },
      { q: 'Can I use the code on The Trio or a refill?', a: 'Yes. 20% off applies to your first order, including sets and refills.' },
      { q: "What if I don't love it?", a: 'Reply to this email. A real person at Graza will help you make it right.' },
    ],
  },
  {
    headline: 'One Last Note. Your Offer Is Still Here.',
    sub: 'This is the last note in the series. Use code HELLO20 for 20% off while it is still open.',
    cta: 'Shop 20% Off',
    founder_name: 'Andrew Benin',
    founder_title: 'Co-Founder',
    body: [
      "I started Graza because I wanted everyday cooks to have the oil I tasted on the road from Córdoba to Jaén, in a bottle you actually use, not one you save for company.",
      "This is the last note I'll send about your welcome offer. Use code HELLO20 for 20% off your first order, whether you start with Drizzle, Sizzle, or The Trio.",
      "If you have been waiting for a sign, this is it. I would love to have you in the kitchen with us.",
    ],
  },
];

const FONT_CSS = `
@font-face{font-family:"ITC Garamond Condensed";src:url("${ASSET}/itc-garamond-cond.static.woff2") format("woff2");font-weight:400;font-style:normal;font-display:block}
@font-face{font-family:"ITC Garamond Condensed";src:url("${ASSET}/itc-garamond-cond-italic.static.woff2") format("woff2");font-weight:400;font-style:italic;font-display:block}
@font-face{font-family:"GT Alpina Typewriter";src:url("${ASSET}/gt-alpina-typewriter-light.static.woff2") format("woff2");font-weight:400;font-style:normal;font-display:block}
@font-face{font-family:"GT Alpina Typewriter";src:url("${ASSET}/gt-alpina-typewriter-light-italic.static.woff2") format("woff2");font-weight:400;font-style:italic;font-display:block}
@font-face{font-family:"GT Alpina Typewriter";src:url("${ASSET}/gt-alpina-typewriter-medium.static.woff2") format("woff2");font-weight:700;font-style:normal;font-display:block}
@font-face{font-family:"Apercu";src:url("${ASSET}/apercu-bold.static.woff2") format("woff2");font-weight:700;font-style:normal;font-display:block}
html,body{margin:0;padding:0;background:#fff}
`;

function wrap(inner) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>${FONT_CSS}</style></head><body>${inner}</body></html>`;
}

const OUT_MOBILE = '/workspace/d100-template/shots/v6-e7-fixed-mobile.jpg';
const OUT_SEAMS = '/workspace/d100-template/shots/v6-e7-seams-check.jpg';
const OUT_2X = '/workspace/d100-template/shots/v6-preview/welcome-07-faq-2x.png';
mkdirSync('/workspace/d100-template/shots', { recursive: true });

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--font-render-hinting=none', '--hide-scrollbars'],
});

try {
  const html = wrap(welcomeV5Html(t, offer, copy, 6));
  writeFileSync('/workspace/d100-template/shots/v6-preview/html/welcome-7-faq.html', html);
  const page = await browser.newPage();
  await page.setViewport({ width: 600, height: 900, deviceScaleFactor: 2 });
  await page.setContent(html, { waitUntil: 'networkidle0', timeout: 60000 });
  await page.evaluate(async () => { if (document.fonts?.ready) await document.fonts.ready; });
  await new Promise(r => setTimeout(r, 300));
  await page.screenshot({ path: OUT_2X, fullPage: true, type: 'png' });

  const seams = await page.evaluate(() => {
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const y = r.top + window.scrollY;
      return { x: r.left, y, w: r.width, h: r.height, bottom: y + r.height };
    };
    const head = document.querySelector('.dark-head');
    const hero = document.querySelector('.hero-flow');
    const offer = document.querySelector('.dark-head .hero-offer, .dark-head .cta');
    const bridge = document.querySelector('.bridge');
    const waves = [...document.querySelectorAll('.wave')];
    // first standalone wave after bridge (not the one inside hero-flow)
    const heroWave = document.querySelector('.hero-flow .wave');
    const standalone = waves.filter(w => w !== heroWave);
    const sms = document.querySelector('.on-dark');
    const smsCta = document.querySelector('.on-dark .sec-cta');
    const worth = document.querySelector('.on-tint');
    return {
      v5: box(document.querySelector('.v5')),
      head: box(head),
      hero: box(hero),
      offer: box(offer),
      bridge: box(bridge),
      heroWave: box(heroWave),
      afterBridgeWave: box(standalone[0]),
      sms: box(sms),
      smsCta: box(smsCta),
      afterSmsWave: box(standalone[1]),
      worth: box(worth),
    };
  });
  console.log(JSON.stringify(seams, null, 2));
  await page.close();
} finally {
  await browser.close();
}
