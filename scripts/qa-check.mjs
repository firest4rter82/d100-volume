#!/usr/bin/env node
// Lightweight pre-publish QA for gift emails and the landing page.
// Checks copy hygiene (blog/site leaks, placeholders, offer capitalization)
// and, when Chromium is available, rendering at mobile 390 and desktop 1280.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { COPY_HYGIENE_PATTERNS, isSiteLeak } from '../src/copy-guard.js';

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? (args[i + 1] || fallback) : fallback;
};
const has = (name) => args.includes(name);

const ROOT = path.resolve(flag('--root', process.cwd()));
const HTML_DIR = path.resolve(flag('--html-dir', '/tmp/graza-export/html'));
const LANDING = path.resolve(flag('--landing', path.join(HTML_DIR, 'landing.html')));
const PROSPECT = path.resolve(flag('--prospect', '/tmp/graza-export/prospect.json'));
const ORIGIN = flag('--origin', 'https://graza.yourdomain.com');
const visualOff = has('--no-visual');

const fails = [];
const warns = [];
const pass = [];
const fail = (msg, extra) => fails.push(extra ? `${msg} (${extra})` : msg);
const warn = (msg) => warns.push(msg);
const ok = (msg) => pass.push(msg);

function walkFiles(dir, re) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => re.test(f)).map((f) => path.join(dir, f)).sort();
}

function stripTags(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function checkText(label, text) {
  const raw = String(text || '');
  const visible = stripTags(raw);
  for (const p of COPY_HYGIENE_PATTERNS) {
    if (p.re.test(visible) || (p.id === 'unreplaced-mustache' && p.re.test(raw))) {
      fail(`${label}: ${p.message}`, (visible.match(p.re) || raw.match(p.re) || [''])[0]);
    }
  }
  if (isSiteLeak(visible)) fail(`${label}: site/blog leak detected`);
  // lowercase offer starting a heading/sentence in visible landing copy
  if (/label|landing|page/i.test(label) && /(^|[.!?]\s|<h[12][^>]*>|<b[^>]*>)\s*we will run/m.test(raw)) {
    fail(`${label}: service offer starts a sentence in lowercase`);
  }
}

function staticChecks() {
  const emails = walkFiles(HTML_DIR, /^(welcome|campaign)-.+\.html$/);
  if (!emails.length) fail(`no email HTML in ${HTML_DIR}`);
  for (const file of emails) checkText(path.basename(file), fs.readFileSync(file, 'utf8'));
  if (emails.length) ok(`scanned ${emails.length} email HTML files`);
  if (fs.existsSync(LANDING)) {
    const html = fs.readFileSync(LANDING, 'utf8');
    checkText('landing.html', html);
    if (/class="dontskip"|class="video-slot"|loom\.com/i.test(html) && !/loom\.com\/embed|loom\.com\/share/i.test(html)) {
      // CSS class names in the stylesheet are fine; visible markup is not
      const noStyle = html.replace(/<style[\s\S]*?<\/style>/gi, '');
      if (/class="dontskip"|class="video-slot"|loom\.com/i.test(noStyle)) fail('landing.html: Loom placeholder visible without a Loom URL');
    }
    ok('scanned landing HTML');
  }
  if (fs.existsSync(PROSPECT)) {
    const p = JSON.parse(fs.readFileSync(PROSPECT, 'utf8'));
    const copy = p.copy || {};
    (copy.welcome || []).forEach((w, i) => checkText(`prospect copy welcome-${i + 1}`, JSON.stringify(w)));
    (copy.campaigns || p.campaigns || []).forEach((c, i) => checkText(`prospect copy campaign-${i + 1}`, JSON.stringify({ body: c.body, story: c.story, headline: c.headline, sub: c.sub })));
    ok('scanned prospect copy JSON');
  }
}

async function loadPuppeteer() {
  const candidates = [
    '/tmp/pptr/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js',
    path.join(ROOT, 'node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return import(pathToFileURL(c).href);
  }
  try { return await import('puppeteer-core'); } catch { return null; }
}

const CHROME = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => fs.existsSync(p));

async function visualFile(page, file, viewport) {
  const label = `${path.basename(file)} @ ${viewport.width}`;
  await page.setViewport({ width: viewport.width, height: viewport.height || 844, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(file).href, { waitUntil: 'networkidle2', timeout: 45000 }).catch(() => {});
  await page.evaluate((origin) => {
    if (origin) {
      if (!document.querySelector('base')) {
        const b = document.createElement('base');
        b.href = origin.endsWith('/') ? origin : origin + '/';
        document.head.prepend(b);
      }
      for (const img of document.images) {
        const s = img.getAttribute('src') || '';
        if (s.startsWith('/')) img.src = origin.replace(/\/$/, '') + s;
        img.loading = 'eager';
      }
    }
  }, ORIGIN);
  try {
    await page.evaluate(() => {
      window.scrollTo(0, document.body.scrollHeight);
    });
    await page.evaluate(() => Promise.race([
      Promise.all([
        document.fonts ? document.fonts.ready : Promise.resolve(),
        ...[...document.images].map((i) => i.complete && i.naturalWidth ? 1 : new Promise((r) => { i.onload = i.onerror = r; })),
      ]),
      new Promise((r) => setTimeout(r, 8000)),
    ]));
    await page.evaluate(() => window.scrollTo(0, 0));
  } catch {}
  if (path.basename(file).includes('landing')) {
    await page.evaluate(() => {
      const bar = document.getElementById('bar');
      if (bar) { bar.classList.add('on'); bar.style.transform = 'none'; bar.style.transition = 'none'; }
    });
  }
  const report = await page.evaluate((isLanding, vw) => {
    const issues = [];
    const canvas = document.querySelector('.v5') || document.body;
    const canvasRight = (canvas.getBoundingClientRect?.().right) || document.documentElement.clientWidth;
    const limit = isLanding ? vw + 2 : Math.max(canvasRight, 600) + 2;
    // broken images
    for (const img of document.images) {
      const src = img.getAttribute('src') || '';
      if (!src || src.startsWith('data:')) continue;
      if (!(img.naturalWidth > 0)) issues.push(`broken image: ${src.slice(0, 80)}`);
    }
    // overflow
    const overflowing = [...document.querySelectorAll('body *')].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 2 && r.right > limit + 8;
    }).slice(0, 5);
    if (document.documentElement.scrollWidth > limit + 8) issues.push(`horizontal overflow (scrollWidth ${document.documentElement.scrollWidth} > ${limit})`);
    for (const el of overflowing) {
      issues.push(`overflow ${el.className || el.tagName}: right=${Math.round(el.getBoundingClientRect().right)}`);
    }
    // centered section headings above media
    const heads = [...document.querySelectorAll('.sec-head h2, .sec > h2, .halftone > h2, .bridge > h2, .sec-head')];
    for (const h of heads) {
      if (h.matches('.sec-head') && h.querySelector('h2')) continue; // check the h2 itself
      const cs = getComputedStyle(h);
      if (cs.display === 'none' || !h.offsetHeight) continue;
      if (cs.textAlign !== 'center') {
        issues.push(`heading not centered: "${(h.innerText || '').slice(0, 48)}" (text-align:${cs.textAlign})`);
      }
    }
    // footer / CTA overlap
    const edge = document.querySelector('.foot-edge, .footer');
    const ctas = [...document.querySelectorAll('.close-wrap .cta, .slip .cta, .offer .cta')];
    if (edge && ctas.length) {
      const ev = edge.getBoundingClientRect();
      for (const cta of ctas) {
        const r = cta.getBoundingClientRect();
        if (r.bottom > ev.top + 2) issues.push(`CTA overlaps footer/edge by ${Math.round(r.bottom - ev.top)}px`);
        else if (ev.top - r.bottom < 36) issues.push(`CTA only ${Math.round(ev.top - r.bottom)}px above footer edge (need >= 36)`);
      }
    }
    // sticky bar
    if (isLanding) {
      const bar = document.getElementById('bar');
      if (bar) {
        const mark = bar.querySelector('mark.hl');
        if (mark) {
          const mcs = getComputedStyle(mark);
          const bg = mcs.backgroundColor || '';
          const color = mcs.color || '';
          if (bg === 'rgba(0, 0, 0, 0)' && /linear-gradient|transparent/.test(mcs.backgroundImage || '')) {
            issues.push('sticky bar highlight looks like a cut-off underline');
          }
          const r = mark.getBoundingClientRect();
          const br = bar.getBoundingClientRect();
          if (r.bottom > br.bottom + 2 || r.top < br.top - 2) issues.push('sticky bar highlight clipped by the bar');
        }
      }
    }
    return issues;
  }, path.basename(file).includes('landing'), viewport.width);

  for (const issue of report) fail(`${label}: ${issue}`);
  if (!report.length) ok(`${label}: render checks passed`);
}


function dashboardFixture() {
  const css = fs.readFileSync(path.join(ROOT, 'src/dashboard/app.css'), 'utf8');
  const logo = pathToFileURL(path.join(ROOT, 'static/agency-logo.webp')).href;
  const pill = (st, loom, test) => `<span class="pill ${st}"><span class="dot"></span>${st}</span>${loom === 'yes' ? '<span class="loom-tag">Loom embedded</span>' : (st !== 'draft' ? '<span class="loom-tag pending">Loom pending</span>' : '')}${test ? ' <span class="pill test">test</span>' : ''}`;
  const rows = [
    ['draft', 'Andrew', 'Graza', 'graza', '–', '–', 'Not yet', '0', '–', true, 'no'],
    ['ready', 'Maya', 'Nécessaire', 'necessaire', '–', '–', 'Not yet', '0', '–', false, 'yes'],
    ['sent', 'James', 'Rhode', 'rhode', 'Nov 26 · Close', '–', 'Not yet', '0', '–', false, 'yes'],
    ['opened', 'Priya', 'Tower 28', 'tower28', 'Nov 21 · Close', '2 · Nov 24', 'Nov 25, 10:14 AM', '3', '2h ago', false, 'yes'],
  ];
  const table = rows.map(([st, name, brand, slug, sent, fu, opened, opens, last, test, loom]) => `
    <tr><td><div class="who"><span class="fav"></span><div><b>${name}</b><small>${brand}</small></div></div></td>
    <td><a class="slug">${slug}.agency…</a></td>
    <td>${pill(st, loom, test)}</td>
    <td>${sent.includes('–') ? '<span class="muted">–</span>' : sent}</td>
    <td>${fu.includes('–') ? '<span class="muted">–</span>' : fu}</td>
    <td>${opened === 'Not yet' ? '<span class="muted">Not yet</span>' : opened}</td>
    <td>${opens}</td>
    <td>${last.includes('–') ? '<span class="muted">–</span>' : last}</td>
    <td><span class="muted">–</span></td>
    <td>0</td></tr>`).join('');
  const shell = (modalOpen) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>YOUR_AGENCY_NAME Gifts</title>
<link href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>${css}</style></head>
<body>
<header class="top"><a class="brand" href="#/"><img src="${logo}" alt="YOUR_AGENCY_NAME"><span>Gifts</span></a>
<nav><button type="button" class="btn ghost sm" id="spend-btn">Spend / Stats</button><a href="#/" data-nav="list" aria-current="page">Prospects</a><a class="btn sm" href="#/new">New gift</a><a class="quiet" href="/logout">Sign out</a></nav></header>
<main id="view">
  <div class="head"><div><h1>Prospects</h1><p>Every gift page you've built, who it went to and whether they opened it.</p></div><a class="btn" href="#/new">New gift</a></div>
  <div id="list-body">
  <div class="stats">
    <div class="stat"><b>3</b><span>Gift pages</span></div>
    <div class="stat"><b>2</b><span>Sent</span></div>
    <div class="stat"><b>1</b><span>Opened</span></div>
    <div class="stat"><b>50%</b><span>Open rate (sent)</span></div>
  </div>
  <div class="bar"><div class="tabs" role="group" aria-label="Filter">
    <button type="button" aria-pressed="true">All</button>
    <button type="button" aria-pressed="false">Draft</button>
    <button type="button" aria-pressed="false">Ready</button>
    <button type="button" aria-pressed="false">Sent</button>
    <button type="button" aria-pressed="false">Opened</button>
  </div>
  <input class="search" type="search" placeholder="Search name or brand" value=""></div>
  <div class="table"><table><thead><tr><th>Prospect</th><th>Page</th><th>Status</th><th>Sent</th><th>Follow-ups</th><th>Opened</th><th>Opens</th><th>Last seen</th><th>Scroll</th><th>Clicks</th></tr></thead><tbody>${table}</tbody></table></div>
  </div>
</main>
<div id="modal" ${modalOpen ? '' : 'hidden'}>
  <div class="modal-card" role="dialog">
    <header><div><h2>Spend / Stats</h2><p>OpenRouter and AI cost per gift. Scraped-only runs show as $0.00.</p></div>
    <button type="button" class="modal-x" aria-label="Close">×</button></header>
    <p class="zero-spend">Total spend is $0.00 so far — nothing to worry about. Costs appear here the next time a gift is generated with AI.</p>
    <div class="spend-grid">
      <div class="stat"><b>$0.00</b><span>Total spend</span></div>
      <div class="stat"><b>1</b><span>Gifts generated</span></div>
      <div class="stat"><b>$0.00</b><span>Avg. cost per gift</span></div>
    </div>
    <h3>Per brand</h3>
    <div class="table"><table class="spend-table"><thead><tr><th>Brand</th><th>Status</th><th>Calls</th><th>Cost</th></tr></thead>
    <tbody><tr><td><b>Graza</b></td><td>${pill('draft','no',true)}</td><td>0</td><td>$0.00</td></tr></tbody></table></div>
    <div class="integrations">
      <h3>Integrations</h3>
      <div class="int-row"><div><span class="int-dot"></span>Slack open alerts <span class="muted">(SLACK_WEBHOOK_URL)</span></div><span class="muted">Not configured yet</span></div>
      <div class="int-row"><div><span class="int-dot"></span>Close CRM API <span class="muted">(CLOSE_API_KEY)</span></div><span class="muted">Not configured yet</span></div>
      <div class="int-row"><div><span class="int-dot"></span>Close webhook signature <span class="muted">(CLOSE_WEBHOOK_SECRET)</span></div><span class="muted">Optional — accepts events without a secret</span></div>
      <div class="int-row"><div>Close webhook URL</div><div class="webhook"><code>https://app.yourdomain.com/api/webhooks/close</code><button type="button" class="btn ghost sm">Copy</button></div></div>
    </div>
  </div>
</div>
</body></html>`;
  return { css, shell };
}

async function dashboardShots(browser) {
  const outDir = path.join(ROOT, 'qa');
  fs.mkdirSync(outDir, { recursive: true });
  const { shell } = dashboardFixture();
  const tmp = path.join(outDir, '_dashboard-fixture.html');
  const shots = [
    ['dashboard-pipeline.jpg', false],
    ['dashboard-stats.jpg', true],
  ];
  const page = await browser.newPage();
  page.setDefaultTimeout(20000);
  for (const [name, modal] of shots) {
    fs.writeFileSync(tmp, shell(modal));
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
    await page.goto(pathToFileURL(tmp).href, { waitUntil: 'networkidle2', timeout: 45000 });
    await page.evaluate(() => document.fonts ? document.fonts.ready : null);
    await new Promise((r) => setTimeout(r, 400));
    const dest = path.join(outDir, name);
    await page.screenshot({ path: dest, type: 'jpeg', quality: 90, fullPage: false });
    ok(`wrote ${path.relative(ROOT, dest)}`);
  }
  await page.close();
  try { fs.unlinkSync(tmp); } catch {}
}


async function visualChecks() {
  if (visualOff) { warn('visual checks skipped (--no-visual)'); return; }
  const puppeteer = await loadPuppeteer();
  if (!puppeteer || !CHROME) {
    warn('visual checks skipped (no Chromium / puppeteer-core)');
    return;
  }
  const browser = await puppeteer.default.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--hide-scrollbars'],
  });
  const page = await browser.newPage();
  const emails = walkFiles(HTML_DIR, /^(welcome|campaign)-.+\.html$/);
  for (const file of emails) {
    await visualFile(page, file, { width: 600, height: 900 });
  }
  if (fs.existsSync(LANDING)) {
    await visualFile(page, LANDING, { width: 390, height: 844 });
    await visualFile(page, LANDING, { width: 1280, height: 800 });
  }
  await dashboardShots(browser);
  await browser.close();
}

staticChecks();
await visualChecks();

const summary = { passed: pass.length, warnings: warns.length, failed: fails.length, pass, warns, fails };
console.log(JSON.stringify(summary, null, 2));
if (fails.length) {
  console.error(`\nQA FAIL: ${fails.length} issue(s)`);
  process.exit(1);
}
console.log(`\nQA PASS: ${pass.length} checks, ${warns.length} warning(s)`);
