// Rebuild: read helpers over image "ranks" DERIVED FROM THE VISION LABELS (the one label store). This replaces image-rank.js, whose
// separate second-model ranking pass (a second label set) and filename banner / collage rules are deleted. Every consumer that
// used ranks (templates, composer, brand read) now gets ranks computed from the label index: no file names, tags or second labeller.
import { normImg } from '../qa-loop.js';
import { runAssets } from './run.js';

export const RANK = { thumbW: 400, heroMaxAspect: 2.0, version: 4 };
export const KINDS = ['packshot', 'lifestyle', 'detail', 'review-photo', 'junk'];

// Shopify CDN: ask for a 400px-wide copy (aspect kept). Anything else is fetched as is.
export function thumbUrl(u, w = RANK.thumbW) {
  if (!u) return u;
  if (!/cdn\.shopify\.com|\/cdn\/shop\//.test(u)) return u;
  const noSuffix = u.replace(/_(?:pico|icon|thumb|small|compact|medium|large|grande|\d+x\d*)(?=\.(?:jpe?g|png|webp|gif)\b)/i, '');
  return /([?&])width=\d+/.test(noSuffix) ? noSuffix.replace(/([?&])width=\d+/, '$1width=' + w) : noSuffix + (noSuffix.includes('?') ? '&' : '?') + 'width=' + w;
}

// vision label -> the rank record the old consumers read ({ url, q, kind, hero, cut, people, collage, text, banner })
export function rankOfLabel(lb, { url = '', role = 'product' } = {}) {
  if (!lb) return null;
  const junk = lb.subject === 'text-graphic' || lb.subject === 'logo' || lb.subject === 'screenshot';
  const scene = lb.subject === 'scene' || lb.subject === 'people' || lb.framing === 'lifestyle' || lb.framing === 'flatlay';
  const kind = role === 'review' ? 'review-photo' : junk ? 'junk' : (lb.framing === 'closeup' || lb.view === 'detail') ? 'detail' : scene ? 'lifestyle' : 'packshot';
  const q = Math.max(0, (lb.quality === 'blurry' ? 3 : lb.quality === 'soft' ? 6 : 9) - (lb.text_overlay ? 2 : 0));
  const hero = junk ? 0 : Math.max(0, (scene ? 8 : lb.view === 'front' ? 6 : 4) - (lb.text_overlay ? 4 : 0) - (lb.quality === 'blurry' ? 4 : 0));
  const cut = lb.background === 'plain' ? 8 : lb.background === 'surface' ? 5 : 2;
  return { url, q, kind, hero, cut, people: !!lb.people, collage: false, text: !!lb.text_overlay, banner: lb.subject === 'screenshot' };
}
export function ranksFromIndex(index) {
  const out = {}; if (!index) return out;
  const roleOf = new Map(); for (const l of index.manifest.links || []) if (!roleOf.has(l.image_id)) roleOf.set(l.image_id, l.role);
  for (const [id, im] of Object.entries(index.manifest.images || {})) {
    const r = rankOfLabel(index.label(id), { url: im.url, role: roleOf.get(id) }); if (!r) continue;
    for (const u of [im.url, ...(im.urls || [])].filter(Boolean)) out[normImg(u)] = { ...r, url: u };
  }
  return out;
}
// brand-level ranks for the composer / templates: the label pipeline (cached by image hash), converted
export async function labelRanks(env, p, { origin = '', withBrowser = null } = {}) {
  const t0 = Date.now(); const info = { ok: false, cached: false, n: 0, scored: 0, model: 'vision labels (Haiku)', ms: 0, cost: 0, reason: '' };
  try {
    const a = await runAssets(env, p, { origin, withBrowser });
    const ranks = ranksFromIndex(a.index);
    Object.assign(info, { ok: Object.keys(ranks).length > 0, cached: !!(a.report && a.report.calls === 0), n: (a.report && a.report.images) || 0, scored: (a.report && a.report.labelled) || 0, cost: (a.report && a.report.cost) || 0, ms: Date.now() - t0 });
    if (!info.ok) info.reason = 'no labelled image';
    return { ranks: info.ok ? ranks : null, info, assets: a };
  } catch (e) { info.reason = String(e && e.message || e).slice(0, 120); info.ms = Date.now() - t0; return { ranks: null, info }; }
}

// ---------- scoring helpers used by the templates (pure) ----------
const rk = (ranks, u) => (ranks && u ? ranks[normImg(u)] : null) || null;
export function cutScore(ranks, u) {
  const r = rk(ranks, u); if (!r) return null;
  if (r.kind === 'junk' || r.kind === 'review-photo' || r.collage === true) return -10;
  const base = r.cut * 0.6 + r.q * 0.4;
  return base - (r.kind === 'lifestyle' ? 3 : r.kind === 'detail' ? 2 : 0) - (r.people ? 2 : 0);
}
export function heroScore(ranks, u) {
  const r = rk(ranks, u); if (!r) return null;
  if (r.kind === 'junk' || r.kind === 'review-photo') return -10;
  return r.hero * 0.65 + r.q * 0.35;
}
export function packScore(ranks, u) { const r = rk(ranks, u); if (!r) return null; return r.kind === 'junk' || r.kind === 'review-photo' ? -10 : r.q * 0.6 + r.cut * 0.4; }
export function bestProductImage(p, ranks, { margin = 1.5 } = {}) {
  const main = p.image; if (!ranks || !main) return { url: main, changed: false };
  const ms = cutScore(ranks, main);
  if (ms == null) return { url: main, changed: false, mainScore: null };
  let best = main, bs = ms;
  for (const u of [...new Set((p.images || []).filter(Boolean))]) {
    if (normImg(u) === normImg(main)) continue;
    const s = cutScore(ranks, u);
    if (s != null && s >= ms + margin && s > bs) { best = u; bs = s; }
  }
  return { url: best, changed: normImg(best) !== normImg(main), from: main, score: bs, mainScore: ms };
}
export function orderByScore(list, scoreOf, seed = 0, { dropBelow = -5 } = {}) {
  const sc = list.map((x, i) => ({ x, i, s: scoreOf(x) }));
  const ranked = sc.filter((r) => r.s != null && r.s > dropBelow).sort((a, b) => b.s - a.s || a.i - b.i);
  const rest = sc.filter((r) => r.s == null);
  if (!ranked.length) return list.slice();
  const k = Math.max(3, Math.ceil(ranked.length / 2)); const top = ranked.slice(0, k); const r0 = seed % top.length;
  return [...top.slice(r0), ...top.slice(0, r0), ...ranked.slice(k), ...rest].map((r) => r.x);
}
// HERO HARD RULE: never a site screenshot / banner and never an image with added text (vision labels; no file-name guesses)
export function heroEligible(r) {
  if (!r || !r.url) return false;
  if (r.text === true || r.banner === true || r.collage === true) return false;
  if (r.ar && r.ar > RANK.heroMaxAspect) return false;
  return true;
}
export function pickHeroPhotos(ranks, n = 3, exclude = []) {
  if (!ranks) return [];
  const ex = new Set((exclude || []).filter(Boolean).map(normImg));
  return Object.values(ranks).filter((r) => r && r.url && !ex.has(normImg(r.url))).map((r) => ({ u: r.url, s: heroScore(ranks, r.url), r })).filter((x) => x.s != null && x.s >= 5.5 && !x.r.people && heroEligible(x.r) && ['lifestyle', 'packshot'].includes(x.r.kind)).sort((a, b) => b.s - a.s).slice(0, n).map((x) => x.u);
}
export function compactRanks(ranks) { return Object.fromEntries(Object.entries(ranks || {}).map(([k, r]) => [k, { q: r.q, k: r.kind, h: r.hero, c: r.cut, p: r.people ? 1 : 0, x: r.collage === true ? 1 : r.collage === false ? 0 : -1, t: r.text === true ? 1 : r.text === false ? 0 : -1, a: r.ar || 0 }])); }
export function expandRanks(c) { return c ? Object.fromEntries(Object.entries(c).map(([k, r]) => [k, { q: r.q, kind: r.k, hero: r.h, cut: r.c, people: !!r.p, collage: r.x === 1 ? true : r.x === 0 ? false : null, text: r.t === 1 ? true : r.t === 0 ? false : null, ar: r.a || 0, url: k, name: '' }])) : null; }
export function rankDecision(info, scope = 'brand') {
  const at = new Date().toISOString();
  if (info.ok) return { rule: 'IR-rank', label: 'Image labels', scope, status: 'pass', iteration: 0, at, detail: info.scored + '/' + (info.n || info.scored) + ' images labelled by vision (Haiku)' + (info.cached ? ' (cached)' : '') };
  return { rule: 'IR-rank', label: 'Image labels', scope, status: 'fallback', fallback: 'scrape-order', iteration: 0, at, detail: 'vision labels unavailable (' + (info.reason || 'unknown') + '): scrape order used' };
}
export function rankChecks(info, slot = '') {
  return info.ok
    ? [{ id: 'ir-rank', pass: true, slot, message: 'Image picks: ' + info.scored + ' images labelled by vision (Haiku)' + (info.cached ? ' (cached)' : '') }]
    : [{ id: 'ir-rank-fallback', pass: true, slot, fallback: true, message: 'Fallback: vision labels unavailable (' + (info.reason || 'unknown') + '), photos picked in scrape order' }];
}
export function summaryOfRank(info) { return { ok: !!info.ok, cached: !!info.cached, n: info.n || 0, scored: info.scored || 0, model: info.model || null, ms: info.ms || 0, cost: info.cost || 0, reason: info.reason || '' }; }
export function applyRanksToInventory(inv, ranks) {
  inv.ranks = compactRanks(ranks);
  const before = (inv.lifestyle || []).length;
  const keep = (inv.lifestyle || []).filter((u) => { const r = ranks[normImg(u)]; return !r || (r.kind !== 'junk' && r.kind !== 'review-photo' && r.text !== true && r.banner !== true && r.collage !== true); });
  inv.lifestyle = keep.map((u, i) => ({ u, i, s: heroScore(ranks, u) })).sort((a, b) => (b.s ?? -1) - (a.s ?? -1) || a.i - b.i).map((x) => x.u);
  if (inv.counts) inv.counts.lifestyle = inv.lifestyle.length;
  inv.ranked = { scored: Object.keys(ranks).length, lifestyle_dropped: before - inv.lifestyle.length };
  return inv;
}
