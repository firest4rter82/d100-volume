// Brand font detection: what the real headings and body copy are set in (computed in the browser), plus the font
// files the site actually serves (@font-face src from inline / same-origin rules and the linked stylesheets: Shopify CDN,
// Typekit, Google). Generic: nothing here knows any brand.
const GENERIC = new Set(['serif', 'sans-serif', 'system-ui', 'ui-sans-serif', 'ui-serif', '-apple-system', 'blinkmacsystemfont', 'monospace', 'cursive', 'fantasy', 'inherit', 'initial', 'ui-monospace', 'helvetica', 'helvetica neue', 'arial', 'segoe ui', 'roboto', 'times new roman', 'times', 'georgia', 'courier new', 'verdana', 'tahoma']);
const SERIF_NAMES = /serif|caslon|garamond|times|baskerville|didot|bodoni|recoleta|canela|tiempos|playfair|lora|freight|ogg|editorial|chronicle|cooper|cormorant|domaine|gt super|reckless|lyon|signifier|portrait|span|georgia|merriweather|fraunces|newsreader|crimson|bembo|minion|palatino|sabon|plantin|caladea|spectral|ivar|noe |roman/i;
const cleanName = (f) => String(f || '').trim().replace(/^['"]|['"]$/g, '').trim();
export function stackFamilies(stack) { return String(stack || '').split(/,(?![^(]*\))/).map(cleanName).filter(Boolean); }
export function firstCustom(stack) { return stackFamilies(stack).find(f => !GENERIC.has(f.toLowerCase())) || null; }
// 'serif' | 'sans' from the tail generic in the stack, else from the family name
export function fontCategory(stack, family) {
  const fams = stackFamilies(stack).map(f => f.toLowerCase());
  const tail = fams.filter(f => /^(serif|sans-serif|ui-serif|ui-sans-serif|system-ui|georgia|times new roman|times)$/.test(f)).pop();
  if (/sans/i.test(family || '')) return 'sans';
  if (SERIF_NAMES.test(family || '')) return 'serif';
  if (tail === 'serif' || tail === 'ui-serif' || tail === 'georgia' || tail === 'times new roman' || tail === 'times') return 'serif';
  return 'sans';
}
export function parseFontFaces(css, base) {
  const out = [];
  for (const m of String(css || '').matchAll(/@font-face\s*\{([^}]*)\}/gi)) {
    const body = m[1];
    const fam = cleanName((body.match(/font-family\s*:\s*([^;]+)/i) || [])[1]);
    if (!fam) continue;
    const weight = (body.match(/font-weight\s*:\s*([^;]+)/i) || [])[1]?.trim() || '400';
    const style = (body.match(/font-style\s*:\s*([^;]+)/i) || [])[1]?.trim() || 'normal';
    const src = (body.match(/src\s*:\s*([^;]+)/i) || [])[1] || '';
    const urls = [];
    for (const u of src.matchAll(/url\(\s*(['"]?)([^)'"]+)\1\s*\)(?:\s*format\(\s*['"]?([^)'"]+)['"]?\s*\))?/gi)) {
      let url = u[2].trim(); if (url.startsWith('data:')) continue;
      try { url = new URL(url, base).href; } catch (e) { continue; }
      urls.push({ url, format: (u[3] || (url.match(/\.(woff2|woff|ttf|otf)(\?|$)/i) || [])[1] || '').toLowerCase() });
    }
    if (urls.length) out.push({ family: fam, weight, style, urls });
  }
  return out;
}
const rank = (f) => ['woff2', 'woff', 'opentype', 'truetype', 'ttf', 'otf'].indexOf(f.format) >= 0 ? ['woff2', 'woff', 'opentype', 'truetype', 'ttf', 'otf'].indexOf(f.format) : 9;
// Collect every declared face: in-page rules first, then the linked stylesheets (fetched here, one @import level deep).
export async function collectFaces(d, pageUrl, fetcher = fetch) {
  // in-page rules carry their own sheet's base (/*@base URL*/ markers from scrape-page) so relative font files resolve correctly
  let faces = [];
  const parts = String(d.fontCss || '').split(/\/\*@base ([^*]*)\*\//);
  for (let i = 0; i < parts.length; i += 2) faces = faces.concat(parseFontFaces(parts[i], i === 0 ? pageUrl : (parts[i - 1] || pageUrl)));
  const seen = new Set(); const queue = (d.sheets || []).slice(0, 20).map(u => [u, 0]);
  let fetched = 0;
  while (queue.length && fetched < 24) {
    const [u, depth] = queue.shift(); if (seen.has(u)) continue; seen.add(u); fetched++;
    try {
      const r = await fetcher(u, { headers: { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'text/css,*/*' } });
      if (!r.ok) continue; const css = (await r.text()).slice(0, 600000);
      faces = faces.concat(parseFontFaces(css, u));
      if (depth < 1) for (const im of css.matchAll(/@import\s+(?:url\()?['"]?([^'")\s;]+)/gi)) { try { queue.push([new URL(im[1], u).href, depth + 1]); } catch (e) { } }
    } catch (e) { }
  }
  return faces;
}
const wnum = (w) => { const n = parseInt(String(w), 10); return isNaN(n) ? (/bold/i.test(w) ? 700 : 400) : n; };
// Resolve one role (display or body) from the computed stack + the declared faces.
export function resolveFont(stack, faces, want = {}) {
  const family = firstCustom(stack);
  if (!family) return null;
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const mine = faces.filter(f => norm(f.family) === norm(family));
  const category = fontCategory(stack, family);
  if (!mine.length) return { source_family: family, category, stack: String(stack || ''), faces: [] };
  const w = wnum(want.weight || 400);
  const byKey = new Map();
  for (const f of mine) { const k = f.weight + '|' + f.style; if (!byKey.has(k)) byKey.set(k, f); }
  const chosen = [...byKey.values()].sort((a, b) => Math.abs(wnum(a.weight) - w) - Math.abs(wnum(b.weight) - w)).slice(0, 3);
  return {
    source_family: family, category, stack: String(stack || ''),
    // v83: keep every candidate file (best format first, absolute CDN files before root-relative guesses) so a dead URL falls through
    faces: chosen.map(f => { const all = f.urls.slice().sort((a, b) => rank(a) - rank(b)); return { weight: f.weight, style: f.style, url: all[0].url, format: all[0].format, urls: all.slice(0, 5) }; }),
  };
}
