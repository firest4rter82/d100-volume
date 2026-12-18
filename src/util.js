// Small shared helpers: colour maths (ported from brand_scrape.py / build.py), escaping, responses.
export const parseColor = (s) => {
  s = String(s || '').trim();
  let m = s.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)/);
  if (m) { let a = m[4]; a = a == null ? 1 : (a.endsWith('%') ? parseFloat(a) / 100 : parseFloat(a)); return [Math.round(+m[1]), Math.round(+m[2]), Math.round(+m[3]), a]; }
  m = s.match(/^#([0-9a-f]{3,8})$/i);
  if (m) { let h = m[1]; if (h.length === 3 || h.length === 4) h = [...h].map(c => c + c).join(''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1]; }
  m = s.match(/^(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})$/);
  if (m) return [+m[1], +m[2], +m[3], 1];
  return null;
};
export const hex = (c) => '#' + c.slice(0, 3).map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const lum = (c) => { const ch = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2]); };
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const rgbToHls = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return [0, l, 0]; const d = mx - mn; const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); let h; if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h /= 6; if (h < 0) h += 1; return [h, l, s]; };
export const hlsToRgb = (h, l, s) => { if (!s) return [l, l, l]; const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; const f = t => { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; }; return [f(h + 1 / 3), f(h), f(h - 1 / 3)]; };
export const sat = (c) => { const [, l, s] = rgbToHls(c[0] / 255, c[1] / 255, c[2] / 255); return s * (1 - Math.abs(2 * l - 1)); };
export const mix = (a, b, t) => [0, 1, 2].map(k => Math.round(a[k] * (1 - t) + b[k] * t));

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
export const html = (body, status = 200, headers = {}) => new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', ...headers } });
export const now = () => new Date().toISOString();
export const uid = (n = 10) => { const a = 'abcdefghijkmnpqrstuvwxyz23456789'; const b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map(x => a[x % a.length]).join(''); };
export const slugify = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '').slice(0, 40);
export const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';
export const shortName = (t) => String(t || '').replace(/[®™]/g, '').replace(/\s*[-–|:].*$/, '').trim();

// typographic quotes / wrapping marks stripped so the same review scraped twice (homepage vs rendered widget) is recognised as one
export function normalizeQuote(s) {
  return String(s || '')
    .replace(/[\u201C\u201D\u201E\u201F\u00AB\u00BB]/g, '"')
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/^[\s"'“”‘’]+/, '')
    .replace(/[\s"'“”‘’]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}
export const quoteKey = (s, n = 40) => normalizeQuote(s).toLowerCase().slice(0, n);


// Short, tidy pill for the mobile call bar: "Free for 30 days" when the offer says so, else the offer phrase.
export function barPill(free, offer = '') {
  const s = String(free || '').trim();
  const both = s + ' ' + String(offer || '');
  const days = both.match(/(\d+)\s*days?/i);
  if (days && /free/i.test(both)) return `Free for ${days[1]} days`;
  const t = s.replace(/[.?!,]+$/, '');
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : 'Done for you';
}
