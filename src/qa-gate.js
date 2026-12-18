// Quality gate run after each render (and on copy). Failure modes are logged on the job
// so the dashboard can show pass/fail, and safe auto-fixes are applied where we can.
// Never invents reviews. Graza-sized pop-up corners are the target.

export const POPUP_CORNER = {
  // Measured on Graza's reference pop-ups (900×1440 / 2× of a 450×720 card):
  // top-left bottle ~18% of card width and ~30% of card height; bottom-right similar.
  targetWidthPct: 18,
  targetHeightPct: 30,
  minWidthPct: 14,
  minHeightPct: 24,
  maxWidthPct: 32,
};

const PACK_RE = /\b(set|duo|trio|bundle|pack|kit|collection|3[- ]?pack|value[- ]?pack|full[- ]?size)\b/i;
const BAKED_RE = /pdp[-_]?de(?:si|is)gn|design|infographic|banner|graphic|text|chart|compar|how[-_]?to|benefit|ingredient|[-_]vs[-_]|badge|callout|size[-_]?guide|review|quote|before[-_]?after|award|press/i;
const GENERIC_RE = /\b(don't miss out|act now|shop today|limited time only|unlock your|elevate your routine|self[- ]care essentials|game[- ]changer)\b/i;

export function isPackProduct(p) {
  if (!p) return false;
  return PACK_RE.test(`${p.title || ''} ${p.handle || ''} ${p.type || ''} ${p.image || ''}`);
}

export function normImg(u) {
  return String(u || '').split('?')[0].replace(/_[0-9]+x[0-9]+(_crop_center)?(?=\.\w+$)/, '').toLowerCase();
}

export function productStillUrls(t) {
  const out = new Set();
  for (const p of t?.products || []) {
    for (const u of [p.image, p.cutout, ...(p.images || [])]) {
      if (typeof u === 'string' && u) out.add(normImg(u));
    }
  }
  return out;
}

export function isProductStill(t, url) {
  return productStillUrls(t).has(normImg(url));
}

export function realLifestyle(t) {
  const skip = productStillUrls(t);
  const out = [];
  const add = (u) => {
    if (typeof u !== 'string' || !u) return;
    const k = normImg(u);
    if (!k || skip.has(k) || out.some(x => normImg(x) === k)) return;
    const file = k.split('/').pop() || '';
    if (BAKED_RE.test(file) || /\.png$/i.test(file)) return;
    out.push(u);
  };
  for (const u of t?.ai_lifestyle || []) add(u);
  const h = t?.heroes || {};
  for (const k of ['lifestyle', 'welcome', 'kitchen', 'social', 'bundle', 'faq']) add(h[k]);
  return out;
}

export function qaPopupMetrics(metrics = {}) {
  const checks = [];
  for (const key of ['tl', 'br']) {
    const m = metrics[key];
    const label = key === 'tl' ? 'top-left' : 'bottom-right';
    if (!m || m.missing) {
      checks.push({ id: `popup-corner-${key}`, pass: false, message: `Pop-up ${label} corner product is missing` });
      continue;
    }
    const w = Number(m.w_pct) * 100, h = Number(m.h_pct) * 100;
    const ok = w >= POPUP_CORNER.minWidthPct && h >= POPUP_CORNER.minHeightPct;
    checks.push({
      id: `popup-corner-${key}`,
      pass: ok,
      message: ok
        ? `Pop-up ${label} corner is ${w.toFixed(0)}% × ${h.toFixed(0)}% (Graza target ${POPUP_CORNER.targetWidthPct}% × ${POPUP_CORNER.targetHeightPct}%)`
        : `Pop-up ${label} corner is too small (${w.toFixed(0)}% × ${h.toFixed(0)}%; Graza target ${POPUP_CORNER.targetWidthPct}% × ${POPUP_CORNER.targetHeightPct}%, minimum ${POPUP_CORNER.minWidthPct}% × ${POPUP_CORNER.minHeightPct}%)`,
      w_pct: w, h_pct: h, bumped: !!m.bumped,
    });
  }
  return checks;
}

export function qaEmailHtml(html, { kind, index, camp, theme, brief, offer, usedHeroes } = {}) {
  const checks = [];
  const h = String(html || '');
  const slot = kind === 'campaign' ? `C${String((index || 0) + 1).padStart(2, '0')}` : kind === 'welcome' ? `W${(index || 0) + 1}` : (kind || 'email');
  const hasLogo = /class="logo-img"|class="logo-type"|class="logo-word"|class="logo"/.test(h);
  checks.push({ id: `${slot}-logo`, pass: hasLogo, message: hasLogo ? `${slot} has a logo or wordmark` : `${slot} is missing a logo or wordmark` });

  const hasCta = /class="cta"|class="btn"|class="hero-offer"/.test(h);
  const isPromo = !!(camp && (camp.promo || /sale-hero|urgency|sale-banner/.test(camp.layout || '')));
  const hasPill = /class="code-pill"|class="code-row"/.test(h);
  // Welcome always needs the pill; campaigns need it on promo/urgency only (Graza rule)
  if (kind === 'welcome' || isPromo) {
    const ok = hasCta && hasPill;
    checks.push({ id: `${slot}-offer-fold`, pass: ok, message: ok ? `${slot} has the code pill and CTA` : `${slot} is missing the discount pill or CTA above the fold` });
  } else {
    checks.push({ id: `${slot}-cta`, pass: hasCta, message: hasCta ? `${slot} has a CTA` : `${slot} is missing a CTA` });
  }

  const hero = h.match(/class="photo-hero-img"[^>]*src="([^"]+)"/) || h.match(/class="portrait"[^>]*>\s*<img[^>]*src="([^"]+)"/);
  const heroSrc = hero ? hero[1] : '';
  if (heroSrc && BAKED_RE.test(heroSrc.split('/').pop() || '')) {
    checks.push({ id: `${slot}-baked-hero`, pass: false, message: `${slot} hero looks like a text-covered design image` });
  }
  if (kind === 'campaign' && heroSrc && usedHeroes) {
    const k = normImg(heroSrc);
    const prev = usedHeroes.find(u => normImg(u) === k);
    if (prev) checks.push({ id: `${slot}-repeat-hero`, pass: false, message: `${slot} reuses the same hero as another campaign` });
    else usedHeroes.push(heroSrc);
  }

  const text = h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const grounding = qaCopyGrounding(text, brief, theme?.intel || theme?.brand_intel, camp);
  if (grounding) checks.push({ ...grounding, id: `${slot}-copy` });
  if (GENERIC_RE.test(text)) checks.push({ id: `${slot}-generic`, pass: false, message: `${slot} copy uses generic filler phrasing` });
  return checks;
}

export function qaCopyGrounding(text, brief, intel, camp) {
  const corpus = [brief, intel && (intel.icp || intel.notes_for_copy), camp && (camp.theme || camp.angle || camp.headline)]
    .filter(Boolean).join(' ').toLowerCase();
  const body = String(text || '').toLowerCase();
  if (!corpus.trim() || !body.trim()) return null;
  const toks = [...new Set(corpus.split(/[^a-z0-9]+/).filter(w => w.length >= 5 && !/^(about|their|there|which|these|those|after|before|would|could|should|other|first)$/.test(w)))];
  if (toks.length < 3) return null;
  const hits = toks.filter(w => body.includes(w));
  const ok = hits.length >= Math.min(2, toks.length);
  return {
    pass: ok,
    message: ok
      ? `Copy references the brief or ICP (${hits.slice(0, 4).join(', ')})`
      : 'Copy does not clearly reference the brief, ICP, or this send’s theme',
  };
}

export function mergeQa(job, checks, fallbacks, decisions) {
  job.qa = job.qa || { checks: [], fallbacks: [], passed: true };
  // structured decision log from the QA loop (what triggered, which fallback fired); capped per job
  if (decisions && decisions.length) {
    job.qa.decisions = [...(job.qa.decisions || []), ...decisions].slice(-400);
    for (const d of decisions) if (d.status === 'fallback' && d.fallback && !(job.qa.fallbacks || []).includes(`${d.rule}:${d.fallback}`)) { job.qa.fallbacks = job.qa.fallbacks || []; job.qa.fallbacks.push(`${d.rule}:${d.fallback}`); }
    const flagged = decisions.filter(d => d.flagged || d.status === 'stop').map(d => ({ id: `${d.rule}-${d.scope || ''}`, pass: false, message: `${d.label}: ${d.trigger || d.detail || 'flagged'}` }));
    if (flagged.length) job.qa.checks = [...(job.qa.checks || []), ...flagged];
  }
  if (checks && checks.length) job.qa.checks = [...(job.qa.checks || []), ...checks];
  if (fallbacks && fallbacks.length) {
    const have = new Set(job.qa.fallbacks || []);
    for (const f of fallbacks) if (f && !have.has(f)) { job.qa.fallbacks.push(f); have.add(f); }
  }
  const failed = (job.qa.checks || []).filter(c => c && c.pass === false);
  job.qa.failed = failed.map(c => c.message || c.id);
  job.qa.passed = failed.length === 0;
  job.qa.checked_at = new Date().toISOString();
  return job.qa;
}

export function qaThemeFallbacks(theme) {
  const checks = [];
  const fb = theme?.fallbacks || {};
  if (fb.reviews) checks.push({ id: 'fallback-reviews', pass: true, message: 'Reviews fallback: ' + fb.reviews });
  if (fb.products) checks.push({ id: 'fallback-products', pass: true, message: 'Products fallback: ' + fb.products });
  if (fb.logo) checks.push({ id: 'fallback-logo', pass: true, message: 'Logo fallback: ' + fb.logo });
  if (fb.founder_photo) checks.push({ id: 'fallback-founder', pass: true, message: 'Founder photo fallback: ' + fb.founder_photo });
  if (fb.lifestyle) checks.push({ id: 'fallback-lifestyle', pass: true, message: 'Lifestyle images: ' + fb.lifestyle });
  return { checks, fallbacks: Object.entries(fb).map(([k, v]) => `${k}:${v}`) };
}
