// Cleans the homepage before its screenshot is kept: consent banners, pop-ups and full-screen overlays are dismissed, then checked.
// Runs in the scrape (scrape.js viaBrowser). The result is stored on the theme as home_check. The design run refuses a homepage that is not clean.
const ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';

// Runs inside the page. Clicks consent and close controls, hides leftover overlays, unlocks scrolling, then reports what still covers the page.
export const OVERLAY_JS = function () {
  const out = { clicked: 0, hidden: 0, unlocked: false, remaining: [] };
  const vw = window.innerWidth, vh = window.innerHeight, area = vw * vh;
  const visible = (el) => {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity || '1') > 0;
  };
  const CONSENT_HOST = '[role=dialog], dialog, [class*="cookie" i], [id*="cookie" i], [class*="consent" i], [id*="consent" i], [class*="gdpr" i], [class*="popup" i], [class*="modal" i], [class*="overlay" i], [class*="banner" i], [class*="klaviyo" i], [id*="onetrust" i], [id*="Cybot" i], [id*="shopify-pc" i], [id*="uc-" i]';
  const CONTROLS = ['#onetrust-reject-all-handler', '#onetrust-accept-btn-handler', '#CybotCookiebotDialogBodyButtonDecline', '#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll', '#shopify-pc__banner__btn-decline', '#shopify-pc__banner__btn-accept', 'button[data-testid="uc-accept-all-button"]', 'button[data-testid="uc-deny-all-button"]', '.klaviyo-close-form', '[aria-label*="close" i]', '[aria-label*="dismiss" i]'];
  for (const sel of CONTROLS) {
    for (const el of [...document.querySelectorAll(sel)].slice(0, 3)) {
      if (visible(el)) { try { el.click(); out.clicked++; } catch (e) { } }
    }
  }
  const TEXT = /^(reject all|decline|deny|no thanks|accept all|accept|allow all|i agree|agree|got it|ok|close|x|×)$/i;
  for (const b of [...document.querySelectorAll('button, [role=button], a')].slice(0, 400)) {
    const t = (b.innerText || b.textContent || '').trim();
    if (!TEXT.test(t) || !visible(b) || !b.closest(CONSENT_HOST)) continue;
    try { b.click(); out.clicked++; } catch (e) { }
  }
  // leftover overlays: fixed or absolute, on top, and either covering a quarter of the viewport or a full-width consent bar
  const isOverlay = (el, cs, r) => {
    if (cs.position !== 'fixed' && cs.position !== 'absolute') return false;
    if (!visible(el)) return false;
    const z = parseInt(cs.zIndex || '0', 10);
    const big = r.width * r.height >= 0.25 * area;
    const bar = r.width >= 0.9 * vw && z >= 10 && el.matches(CONSENT_HOST);
    return (big && (z >= 10 || el.matches('[role=dialog], dialog'))) || bar;
  };
  for (const el of [...document.querySelectorAll('body *')].slice(0, 3000)) {
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    if (isOverlay(el, cs, r)) { el.style.setProperty('display', 'none', 'important'); out.hidden++; }
  }
  for (const node of [document.documentElement, document.body]) {
    const cs = getComputedStyle(node);
    if (cs.overflow === 'hidden' || cs.overflowY === 'hidden') { node.style.setProperty('overflow', 'auto', 'important'); out.unlocked = true; }
  }
  for (const el of [...document.querySelectorAll('body *')].slice(0, 3000)) {
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    if (isOverlay(el, cs, r)) out.remaining.push(String(el.id || el.className || el.tagName).slice(0, 80));
  }
  return out;
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Three passes: pop-ups often appear a few seconds after load, so the last pass checks again.
export async function dismissOverlays(page) {
  let res = null;
  for (let i = 0; i < 3; i++) {
    await sleep(i === 0 ? 2500 : 900);
    res = await page.evaluate('(' + OVERLAY_JS + ')()').catch(() => ({ clicked: 0, hidden: 0, unlocked: false, remaining: ['evaluate failed'] }));
    if (!res.remaining.length && i > 0) break;
  }
  return res;
}

export function bytesToB64(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(s);
}

// One Haiku vision call on the stored screenshot: is anything still covering the page? Chat launchers are not overlays.
export async function visualOverlayCheck(env, b64, { fetchImpl = fetch } = {}) {
  const r = await fetchImpl(ENDPOINT, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'anthropic/claude-haiku-5.5', max_tokens: 200, temperature: 0,
      messages: [
        { role: 'system', content: 'You check a brand homepage screenshot. Reply with JSON only: {"overlay": true|false, "what": "short description, or empty"}. overlay is true if a cookie or consent banner, a newsletter or discount pop-up, or a modal covers content. Ignore small chat launcher buttons in a corner.' },
        { role: 'user', content: [{ type: 'text', text: 'HOMEPAGE SCREENSHOT:' }, { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + b64 } }] },
      ],
    }),
  });
  if (!r.ok) return { ok: false, overlay: null, what: 'http ' + r.status };
  const j = await r.json();
  const text = (j.choices?.[0]?.message?.content || '').replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  try {
    const p = JSON.parse(text);
    return { ok: true, overlay: p.overlay === true, what: String(p.what || '') };
  } catch {
    return { ok: false, overlay: null, what: 'reply was not JSON' };
  }
}
