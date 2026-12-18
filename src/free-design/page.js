// t57 fd1: renders the free-design reply page from the prospect row the free-design job filled (brand theme, Welcome Email 1).
// Reuses the D100 gift page data (colours, fonts, pop accent, dark-brand lift, logo lockup, ROI, About) via pageData; only the
// sections differ (templates/free-design.njk). Nothing here changes the D100 page.
import nunjucks from 'nunjucks/browser/nunjucks-slim.js';
import FD_TEMPLATES from '../templates-fd.gen.js';
import FD_CSS from '../../templates/free-design.css';
import FD_JS from '../../templates/free-design.js.txt';
import { pageData, loomEmbed } from '../render.js';
import { noteHtml } from '../note.js';
import { SENDER } from '../sender.js';
import { esc } from '../util.js';
import { FREE_DESIGN_LOOM_URL, FD_BOOK_URL, FD_OFFER, noteText, funnelData, heroHeadline, heroHeadlineRest, heroHeadlineRestNamed, heroSub, cleanFirstName } from './core.js';
import { fdPalette } from './palette.js';

const env = new nunjucks.Environment(new nunjucks.PrecompiledLoader(FD_TEMPLATES), { autoescape: true });
const S = (h) => new nunjucks.runtime.SafeString(h);

export function freeDesignData(p, { preview = false, loomUrl = FREE_DESIGN_LOOM_URL } = {}) {
  // the page offer is always 10% off WELCOME10 (the owner t521u), whatever the row says
  const q = { ...p, ...FD_OFFER, note: '', loom_url: '' };
  const d = pageData(q, { preview: false });
  const pm = /--pop:(#[0-9a-fA-F]{6});/.exec(d.pop_vars || ''), pn = /--on-pop:(#[0-9a-fA-F]{6});/.exec(d.pop_vars || '');
  const pal = fdPalette({ c: d.c, pop: pm ? pm[1] : '#e8175d', onPop: pn ? pn[1] : null });
  const brand = d.brand;
  const first = cleanFirstName(p.first_name); // fd3
  const t = p.theme || {};
  const welcome_img = ((p.designs && p.designs.welcome) || [])[0] || ((p.samples && p.samples.welcome) || [])[0] || null;
  return {
    ...d,
    roi_html: new nunjucks.runtime.SafeString(String(d.roi_html).replace(/Next 30 Days/, '<mark class="hl">Next 30 Days</mark>')), pop_vars: (d.pop_vars || '') + pal.vars, pal, lockup_plate: false, plate_bg: '', muted: pal.muted,
    preview, track_url: '',
    fd_css: S(FD_CSS), fd_js: S(FD_JS),
    fd: {
      headline_h: S(first ? esc(first) + ', ' + esc(heroHeadlineRestNamed).replace('our email retention system', '<mark class="hl">our email retention system</mark>') + ' ' + esc(brand) : '<mark class="hl">' + esc(heroHeadline) + '</mark> ' + esc(heroHeadlineRest) + ' ' + esc(brand)),
      first,
      sub: heroSub(brand),
      loom: loomEmbed(loomUrl),
      note_html: noteHtml(noteText(brand, first), SENDER, false),
      welcome_img,
      f: funnelData(brand),
      book_url: FD_BOOK_URL, cal_color: pal.pop.replace('#', ''),
    },
  };
}
export function renderFreeDesign(p, opts = {}) { return env.render('free-design.njk', freeDesignData(p, opts)); }

// shown at /design/<id> until the page is ready (or when it failed)
export function holdingPage(status) {
  const msg = status === 'failed' ? 'This page is not available.' : 'This page is still being made. Check back in a few minutes.';
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">' +
    (status === 'failed' ? '' : '<meta http-equiv="refresh" content="30">') + '<title>YOUR_AGENCY_NAME</title></head><body style="font:17px/1.5 system-ui,sans-serif;display:flex;min-height:90vh;align-items:center;justify-content:center;padding:24px;color:#222"><p>' + msg + '</p></body></html>';
}
