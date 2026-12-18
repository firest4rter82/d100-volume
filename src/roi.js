// t57 v230 (the owner t461u): the ROI calculator is the SAME on every gift, whatever the package (full / pop-up + welcome / campaigns only):
// same inputs, same math (welcome series from the pop-up + 15 campaigns a month, 1 month = 30 days (t57 v231, the owner t462u: 30-day projection to match the 'free for the next 30 days' offer)), same copy. It never mentions a "system"
// (the gift page no longer explains one). Rendered into new pages by render.js and swapped into KV-stored pages at serve time (patchRoi).
import { esc } from './util.js';

export const ROI_HEADER = "Here's What the Next 30 Days Could Look Like for {brand}";
export const ROI_LEDE = "What could this look like with your own numbers? This is built on data from dozens of Klaviyo accounts we've worked on. We'll go through everything on a call.";
export const ROI_RESULT_LABEL = 'Extra revenue we could drive in the next 30 days';

export function aovOf(theme) {
  const priced = ((theme && theme.products) || []).slice(0, 6).filter((x) => x.price);
  return priced.length ? Math.round(priced.reduce((a, x) => a + parseFloat(x.price), 0) / priced.length * 1.3) : 60;
}
export function roiSectionHtml({ brand, aov }) {
  const bn = '<strong class="bn">' + esc(String(brand || '').trim() || 'your brand') + '</strong>';
  // "for" stays glued to the brand so the brand name is never alone on the last line
  const h = esc(ROI_HEADER.split('{brand}')[0]).replace(/ for $/, '') + ' <span class="nw">for&nbsp;' + bn + '</span>';
  const a = Number.isFinite(+aov) && +aov > 0 ? Math.round(+aov) : 60;
  return '<section id="numbers" data-mode="all" data-roi="v231">\n  <div class="wrap">\n    <h2 class="measure">' + h + '</h2>\n    <p class="lede">' + esc(ROI_LEDE) + '</p>\n    <div class="calc">\n      <div>\n        <div class="inputs">\n' +
    '          <div><label for="c-visits">Monthly site visitors</label><div class="field"><input id="c-visits" type="number" inputmode="numeric" min="0" value="60000"></div></div>\n' +
    '          <div><label for="c-aov">Average order value</label><div class="field"><span>$</span><input id="c-aov" type="number" inputmode="decimal" min="0" value="' + a + '"></div></div>\n' +
    '          <div><label for="c-list">Email list size today</label><div class="field"><input id="c-list" type="number" inputmode="numeric" min="0" value="25000"></div></div>\n' +
    '        </div>\n        <details>\n          <summary>Adjust the example rates</summary>\n          <div class="inputs">\n' +
    '            <div><label for="c-cap">Pop up sign up rate<small>The pop up is built to capture 12 to 15%.</small></label><div class="field"><input id="c-cap" type="number" step="0.5" min="0" value="12"><span>%</span></div></div>\n' +
    '            <div><label for="c-conv">New subscribers who buy during the welcome series</label><div class="field"><input id="c-conv" type="number" step="0.5" min="0" value="5"><span>%</span></div></div>\n' +
    '            <div><label for="c-rpr">Revenue per campaign recipient</label><div class="field"><span>$</span><input id="c-rpr" type="number" step="0.01" min="0" value="0.08"></div></div>\n' +
    '          </div>\n        </details>\n      </div>\n      <div class="result" aria-live="polite">\n        <div class="label">' + esc(ROI_RESULT_LABEL) + '</div>\n        <div class="total" id="c-total">$0</div>\n        <dl>\n' +
    '          <div><dt>New subscribers a month</dt><dd id="c-subs">0</dd></div>\n          <div><dt>First orders from the welcome series a month</dt><dd id="c-orders">0</dd></div>\n          <div><dt>Welcome series revenue a month</dt><dd id="c-wrev">$0</dd></div>\n          <div><dt>Campaign revenue a month (15 sends)</dt><dd id="c-crev">$0</dd></div>\n' +
    '        </dl>\n        <p class="fine">Illustration only. Your results depend on your traffic, offer and products.</p>\n      </div>\n    </div>\n  </div>\n</section>';
}
const ROI_RE = /<section id="numbers"[^>]*>[\s\S]*?<\/section>/;
// stored (KV) gift pages: swap the old package-dependent "How much this system can make ..." calculator for the v230 one
export function patchRoi(html, p) {
  const h = String(html || '');
  if (h.indexOf('data-roi="v231"') >= 0) return patchRoiMath(h);
  if (!ROI_RE.test(h)) return patchRoiMath(h);
  let theme = p && p.theme; if (typeof theme === 'string') { try { theme = JSON.parse(theme); } catch (e) { theme = null; } }
  const m = /id="c-aov"[^>]*value="(\d+(?:\.\d+)?)"/.exec(h);
  const aov = m ? +m[1] : aovOf(theme);
  return patchRoiMath(h.replace(ROI_RE, () => roiSectionHtml({ brand: (p && p.brand_name) || '', aov })));
}
// stored pages carry the calculator script inline: it totalled 2 months ((wrev+crev)*2 = 60 days). 30 days = 1 month, so the doubling goes.
// Only the total line is touched; monthly inputs and rows are already monthly and are left alone.
export const patchRoiMath = (html) => String(html || '').replace(/put\('c-total',money\(\(wrev\+crev\)\*2\)\)/g, "put('c-total',money(wrev+crev))");
