// t433u: condensed gift landing page. Removed explainer sections stay out, the flow order is fixed, no dead anchors, and the
// sticky "Want us to run all of this" bar is high-contrast (light text on the dark bar, never dark text on a dark pill).
import fs from 'node:fs';
import { renderPage } from '../src/render.js';
let n = 0, failed = 0;
const ok = (c, m) => { n++; if (!c) { failed++; console.error('FAIL', m); } else console.log('ok - ' + m); };

const fx = JSON.parse(fs.readFileSync('scripts/fixtures/curie-live.json', 'utf8'));
const p = { id: 'p-t433', slug: 'curie', first_name: 'Sam', brand_name: 'Curie', calendar_month: '2027-01', discount_percent: 20, discount_code: 'WELCOME20', theme: fx.theme, campaigns: [] };
const html = renderPage(p);
const body = html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '');

// (a) the 7 removed sections
const GONE = [
  [/A gift for you/i, '"A gift for you" jump grid'], [/class="inside"|id="inside"/, 'jump-grid markup'],
  [/Now that.s out of the way/i, 'interstitial banner'], [/class="band"/, 'band element'],
  [/repeat buyer system/i, 'repeat buyer system diagram'], [/Why these three/i, '"Why these three?" block'], [/id="system"|class="cycle"/, 'cycle markup'],
  [/What most brands do/i, 'comparison table'], [/id="versus"|class="versus"/, 'versus markup'],
  [/Most pop ups get ignored/i, 'pop-up explainer (ignored)'], [/<h3>Engagement first<\/h3>/i, 'pop-up explainer (engagement)'], [/SMS, and the code in their inbox/i, 'pop-up explainer (SMS)'], [/class="whyworks"/, 'whyworks markup'],
  [/Deeper brand education/i, 'welcome explainer (education)'], [/Designs that are easy to take in/i, 'welcome explainer (designs)'], [/personal, founder-style touch/i, 'welcome explainer (founder)'], [/class="changes"/, 'changes markup'],
  [/Most brands under-send/i, 'campaign explainer (under-send)'], [/Unsubscribes aren.t the risk/i, 'campaign explainer (unsubscribes)'], [/A quiet list is the real risk/i, 'campaign explainer (quiet list)'], [/class="cadence"/, 'cadence two-column markup'],
];
for (const [re, label] of GONE) ok(!re.test(body), `removed: ${label}`);

// (b) the condensed flow, in order
const ids = [...body.matchAll(/<(?:section|div)[^>]*\bid="(top|gift|popup|welcome|campaigns|numbers|about|claim)"/g)].map((m) => m[1]);
ok(JSON.stringify(ids) === JSON.stringify(['top', 'gift', 'popup', 'welcome', 'campaigns', 'numbers', 'about', 'claim']), `flow order hero > 7 steps > pop-up > welcome > campaigns > ROI > about > call (${ids.join(' > ')})`);
ok((body.match(/<ol class="steps">[\s\S]*?<\/ol>/) || [''])[0].split('<li>').length - 1 === 7, 'the 7-step process is intact');
ok(/Hop on a call/i.test(body) && /Test and optimize/i.test(body), '7-step process starts with the call and ends with Test and optimize');
ok(/id="popup"[\s\S]*?Your new 4-step pop up[\s\S]*?Capitalize on your ad spend[\s\S]*?<div class="popups">/.test(body), 'pop-up heading (t438u: "Your new 4-step pop up" + ad-spend pill) goes straight into the four pop-up designs');
ok((body.match(/<figure>/g) || []).length >= 4 && /Pop-up step 4/.test(body), 'all four pop-up steps render');
const wel = (body.match(/<section id="welcome">[\s\S]*?<\/section>/) || [''])[0];
ok(/Your 8 part welcome series/.test(wel) && /Starts right after sign up/.test(wel) && /One email a day for 8 days\. That's the window where a new subscriber is most likely to buy\./.test(wel), 'welcome: heading + short intro kept');
ok(/<p class="lede lede-stack">[\s\S]*?<\/p>\s*<\/div>\s*<div class="wrap" style="margin-top:var\(--s5\)">\s*<article class="email" id="email-1">/.test(wel), 'welcome: intro goes straight into Email 1');
ok((wel.match(/<article class="email"/g) || []).length === 8 && /id="email-8"/.test(wel), 'welcome: Emails 1-8 present');
const camp = (body.match(/<section id="campaigns"[\s\S]*?<\/section>/) || [''])[0];
ok(/15 free<\/mark> campaigns for January/.test(camp), 'campaigns: heading "15 free campaigns for January" kept');
ok(/Three campaigns a week, not once a month, not whenever you get to it\. A real, consistent cadence that keeps [\s\S]{0,40}top of mind so your list actually makes you money\./.test(camp), 'campaigns: short cadence intro kept');
ok(/cadence-intro[\s\S]*?<div class="planner">/.test(camp), 'campaigns: intro goes straight into the calendar');
ok(/id="numbers"[\s\S]*id="about"[\s\S]*id="claim"/.test(body), 'ROI calculator, About me and the call section follow');

// no dead anchors / nav references to removed sections
const have = new Set([...body.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
const dead = [...new Set([...body.matchAll(/href="#([A-Za-z][\w-]*)"/g)].map((m) => m[1]))].filter((a) => !have.has(a) && a !== 'top');
ok(dead.length === 0, `no dead in-page anchors (${dead.join(',') || 'none'})`);
ok(!/href="#(inside|system|versus)"/.test(body), 'no links to removed sections');

// (c) sticky bar: high-contrast, cohesive, compact
const njk = fs.readFileSync('templates/page.njk', 'utf8');
const css = fs.readFileSync('templates/page.css', 'utf8');
ok(/<div class="bar" id="bar"[^>]*>[\s\S]*?class="bar-q">Want us to run all of this for[\s\S]*?class="bar-pill">\{\{ bar_pill \}\}<\/span>[\s\S]*?class="btn"[^>]*>Book a call<\/a><\/div>/.test(njk), 'bar markup: headline + pill + Book a call');
ok(!/<mark class="bar-pill"/.test(njk), 'bar pill is no longer a <mark> (no default highlight colours)');
const pill = (css.match(/\.bar-pill\{[^}]*\}/) || [''])[0], btn = (css.match(/\.bar \.btn\{[^}]*\}/) || [''])[0], q = (css.match(/\.bar-q\{[^}]*\}/) || [''])[0], bar = (css.match(/\.bar\{[^}]*\}/) || [''])[0];
ok(/background:var\(--ink\)/.test(bar), 'bar surface is the dark ink colour');
ok(/color:var\(--bg\)/.test(pill) && !/color:var\(--ink\)/.test(pill) && !/background:var\(--accent\)/.test(pill), 'pill text is the light page colour, never dark text on the dark pill');
ok(/background:color-mix\(in srgb,var\(--bg\) 18%,transparent\)/.test(pill) && /box-shadow:inset 0 0 0 1px/.test(pill), 'pill is a soft translucent light chip with a hairline ring');
ok(/background:var\(--bg\)/.test(btn) && /color:var\(--ink\)/.test(btn), 'Book a call is the solid light version of the same family (ink text on light)');
ok(/color:var\(--bg\)/.test(q) && /font-weight:700/.test(q) && /font-size:15px/.test(q), 'bar headline is light, bold, 15px');
ok(/font:700 13px/.test(pill), 'pill text is 13px bold');
ok(/@media \(max-width:360px\)\{\.bar\{/.test(css) && /\.bar\{left:auto;right:24px;bottom:24px;max-width:420px\}/.test(css), 'compact on small phones, floating card on desktop');
ok(/class="bar-pill">Free for 30 days<\/span>|class="bar-pill">[^<]{3,40}<\/span>/.test(body), 'rendered bar carries the short pill text');
// WCAG contrast of the actual token pair used for the bar (bg on ink)
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const vars = Object.fromEntries([...html.matchAll(/--(text|bg):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
ok(vars.text && vars.bg && cr(vars.text, vars.bg) >= 7, `bar text/background token pair (--ink = --text on --bg) contrast ${vars.text && vars.bg ? cr(vars.text, vars.bg).toFixed(1) : '?'}:1 >= 7:1`);


// t435u: desktop-only larger hero copy, sharper/lifted gift-box preview cards, Reply-to-the owner mailto links, collab pill contrast
{
  const desk = (css.match(/@media \(min-width:768px\)\{\n(?:(?!\n\})[\s\S])*t435u|\/\* t435u[\s\S]*?\n\}\n/) || [''])[0];
  ok(/@media \(min-width:768px\)/.test(desk), 't435: desktop hero rules live in @media (min-width:768px)');
  ok(/\.ticks li\{font-size:1\.4rem/.test(desk), 't435: desktop hero bullet checklist is larger (1.4rem)');
  ok(/\.hero \.for\{font-size:1\.5rem/.test(desk), 't435: desktop hero subcopy "Take a look at what we made" is larger (1.5rem)');
  ok(/\.pk-inside li\{font-size:20px/.test(desk), 't435: desktop "What\'s inside?" checklist is larger (20px)');
  ok(/\.ticks li\{[^}]*font-size:clamp\(1\.02rem,1\.4vw,1\.15rem\)/.test(css) && /\.hero \.for\{[^}]*font-size:clamp\(1\.05rem,1\.5vw,1\.25rem\)/.test(css) && /\.pk-inside li\{[^}]*font-size:16px/.test(css), 't435: base (mobile) sizes of the hero checklist, subcopy and What\'s inside list are unchanged');
  const mob = [...css.matchAll(/@media \(max-width:(?:520|599|899)px\)\{[^\n]*\}/g)].map((m) => m[0]).join('\n');
  ok(!/\.ticks|\.hero \.for|\.pk-inside li|\.pk-email|\.pk-popup/.test(mob), 't435: no mobile media query overrides the hero copy or gift-box cards');
  const em = (desk.match(/\.package \.pk-email\{([^}]*)\}/) || [])[1] || '', po = (desk.match(/\.package \.pk-popup\{([^}]*)\}/) || [])[1] || '';
  const num = (t, k) => parseFloat(((t.match(new RegExp(k + ':([\\d.]+)%')) || [])[1]) || 'NaN');
  ok(num(em, 'bottom') > 21 && num(po, 'bottom') > 23, `t435: desktop preview cards sit higher out of the box (email bottom ${num(em, 'bottom')}% > 21%, pop-up ${num(po, 'bottom')}% > 23%)`);
  ok(num(em, 'width') > 41 && num(po, 'width') > 37, `t435: desktop preview cards are slightly larger (email ${num(em, 'width')}% > 41%, pop-up ${num(po, 'width')}% > 37%)`);
  ok(!/scale\(/.test(desk) && /\.package \.pk-email\{left:4%;bottom:21%;width:41%/.test(css) && /\.package \.pk-popup\{right:4%;bottom:23%;width:37%/.test(css), 't435: cards are resized by layout width, never transform-scaled (no blurry scaling); mobile card geometry unchanged');
  const { PK } = await import('../src/package-preview.js');
  ok(PK.emailFrac >= num(em, 'width') / 100 && PK.popupFrac >= num(po, 'width') / 100 && PK.scale >= 3, 't435: high-DPI package crops are sized for the larger desktop cards (3x, 2x QA floor)');
  const replies = [...body.matchAll(/<a [^>]*data-track="cta_reply"[^>]*>([^<]*)<\/a>|<a [^>]*>([^<]*)<\/a>/g)].map((m) => m[0]).filter((a) => /reply/i.test(a));
  ok(replies.length === 2 && replies.some((a) => /Or just reply to my email/.test(a)) && replies.some((a) => /Reply to YOUR_FOUNDER_FIRST_NAME/.test(a)), `t435: both reply links present (hero "Or just reply to my email" and bottom "Reply to the owner"), found ${replies.length}`);
  ok(replies.every((a) => /href="mailto:founder@yourdomain\.com\?subject=Re%3A%20Curie%20Special%20Package"/.test(a)), 't435: every reply link opens mailto:founder@yourdomain.com with the brand in the subject');
  ok(/<a class="btn" href="#claim" data-track="cta_book">Book a call/.test(body) && /<a class="btn" href="#claim" data-track="cta_bar">Book a call/.test(body) && /<section class="close" id="claim">/.test(body), 't435: "Book a call" (hero + sticky bar) scrolls to the booking / calendar section');
  const { giftLockupTreatment } = await import('../src/logo-contrast.js');
  const dark = giftLockupTreatment({ kind: 'alpha', ink: [0, 0, 0] }, { surface: '#ddebd8', background: '#ffffff', text: '#000000', primary: '#92325f' });
  const light = giftLockupTreatment({ kind: 'alpha', ink: [20, 20, 20] }, { surface: '#1b1b22', background: '#111116', text: '#f4f4f4', primary: '#92325f' });
  ok(dark.mode !== 'dark-pill' && !dark.plate && !light.plate && (light.mode === 'lightened' || light.mode === 'as-stored'), `t435: dark brand logos get a light/clean pill, never a dark block or plate (${dark.mode}; on dark surface ${light.mode})`);
  ok(/\.lockup \.lg\.has-plate\{[^}]*border-radius:8px/.test(css) && /\.lockup\{[^}]*border-radius:999px/.test(css), 't435: collab pill stays a rounded pill; any plate is a tight rounded backing');
}

if (failed) { console.error(`t433 gift condense FAILED ${failed}/${n}`); process.exit(1); }
console.log(`t433 gift condense ok (${n} checks)`);
