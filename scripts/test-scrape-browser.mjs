// Offline test: the browser-scrape path (viaBrowser) runs to the end with a stubbed browser and stubbed network.
// Guards the v94 regression where `d._home_check` was assigned before `const d = await page.evaluate(...)`
// (ReferenceError: Cannot access 'd' before initialization), which silently pushed every scrape to the fetch-only fallback.
import assert from 'node:assert/strict';

const kv = new Map();
const env = {
  KV: {
    put: async (k, v, o) => { kv.set(k, { v, ct: o?.metadata?.ct }); },
    get: async (k) => kv.get(k)?.v ?? null,
    getWithMetadata: async (k) => ({ value: kv.get(k)?.v ?? null, metadata: { ct: kv.get(k)?.ct } }),
  },
};
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60]);
globalThis.fetch = async (url, opts = {}) => {
  const u = String(url);
  if (u.includes('openrouter.ai')) {
    return new Response(JSON.stringify({ choices: [{ message: { content: '{"overlay": false, "what": ""}' } }], usage: { prompt_tokens: 10, completion_tokens: 5 } }), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  if (/\.(png|jpe?g|webp|ico|svg)(\?|$)/i.test(u) || u.endsWith('/favicon.ico')) return new Response(png, { status: 200, headers: { 'content-type': 'image/png' } });
  return new Response('<html><head><title>Stub Brand</title></head><body><h1>Stub Brand</h1></body></html>', { status: 200, headers: { 'content-type': 'text/html' } });
};

const pageData = {
  meta: { title: 'Stub Brand', description: 'Stub', siteName: 'Stub Brand', shopify: true },
  icons: [], fonts: {}, colors: [], products: [], images: [], nav: [], socials: {}, logo: {}, lifestyle: [],
};
const page = {
  setViewport: async () => {}, setUserAgent: async () => {}, goto: async () => {}, waitForNetworkIdle: async () => {},
  keyboard: { press: async () => {} },
  evaluate: async (src) => {
    const s = String(src);
    if (s.includes('CONSENT_HOST')) return { clicked: 0, hidden: 0, unlocked: false, remaining: [] };
    return JSON.parse(JSON.stringify(pageData));
  },
  screenshot: async () => png,
  $: async () => null,
  content: async () => '<html><head><title>Stub Brand</title></head><body></body></html>',
  addStyleTag: async () => {},
  close: async () => {},
};
const puppeteer = (await import('@cloudflare/puppeteer')).default;
puppeteer.sessions = async () => [];
puppeteer.launch = async () => ({ newPage: async () => page, disconnect: async () => {} });
puppeteer.connect = async () => ({ newPage: async () => page, disconnect: async () => {} });
env.BROWSER = {};

const { viaBrowser } = await import('../src/scrape.js');
const theme = await viaBrowser(env, 'https://stub-brand.test');
assert.equal(theme.method, 'browser', 'browser path completed');
assert.ok(theme.home, 'homepage screenshot stored');
assert.ok(theme.home_check, 'home_check recorded');
assert.equal(theme.home_check.clean, true, 'clean homepage recorded as clean');
console.log('test-scrape-browser: ok (browser scrape completes, home + home_check stored)');
