// t61 (the owner t421u): look at the brand's website, not only its scraped text. When the scrape stored no homepage screenshot, capture
// one with the Worker's Cloudflare Browser Rendering binding (env.BROWSER): 1200x900 viewport, JPEG, 20 s budget. Any failure (no
// binding, a site that blocks headless Chromium, a timeout) returns null and the art director runs on the scraped tokens alone.
import { withBrowser } from '../../browser.js';

export const SHOT_TIMEOUT_MS = 20000;
export async function siteScreenshot(env, url, { timeoutMs = SHOT_TIMEOUT_MS, browserImpl = withBrowser } = {}) {
  if (!env || !env.BROWSER || !/^https?:\/\//i.test(String(url || ''))) return null;
  const work = browserImpl(env, async (browser) => {
    const page = await browser.newPage();
    try {
      await page.setViewport({ width: 1200, height: 900, deviceScaleFactor: 1 });
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: timeoutMs - 4000 });
      await new Promise((r) => setTimeout(r, 1500));
      const buf = await page.screenshot({ type: 'jpeg', quality: 70 });
      const u8 = new Uint8Array(buf); let s = '';
      for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
      return { b64: btoa(s), mime: 'image/jpeg', source: 'browser-capture', url };
    } finally { try { await page.close(); } catch (e) { } }
  });
  const timer = new Promise((r) => setTimeout(() => r(null), timeoutMs));
  try { return await Promise.race([work, timer]); } catch (e) { return null; }
}
