// t56 (the owner t405u): every email in the series must look genuinely different, across ALL 15 campaigns, not only inside a batch of 4.
// Campaigns render in 4 batches (camp_render_1..4), so each batch sees the picks of the earlier ones through the per-prospect
// picks record (design-lib:variety-picks:<prospect>), which is written after every batch.
//   seriesHistory   earlier emails' picks (slots before this batch), in series order
//   enforceSeries   code, after the layout director (or without it): the hero is the least-used option the email has data for
//                   (the director's ranked choice wins among the least-used), closing / footer / header are never the same as the
//                   email before and never used more than once above the least-used option; top bar and divider never repeat the
//                   email before. Deterministic, so a model that repeats itself is corrected, and with no model the series still varies.
//   seriesSameness  QA after the picks: repeated heroes, identical body sequences, the same footer / closing back to back.
const slotNo = (s) => { const m = String(s).match(/^(welcome|campaign)-(\d+)$/); return m ? (m[1] === 'welcome' ? 0 : 100) + +m[2] : 999; };
export const SERIES_STRICT = ['hero'];
export const SERIES_SOFT = ['closing', 'footer', 'header'];
export const SERIES_NEXT = ['topbar', 'divider', 'mode'];
const NON_BODY = new Set(['hero', 'closing', 'footer', 'header', 'topbar', 'divider', 'mode', 'why']);

// earlier picks only: for a campaign batch every welcome email and every campaign numbered below the batch's first one
export function seriesHistory(stored, batchSlots) {
  const first = Math.min(...(batchSlots || []).map(slotNo));
  return Object.entries(stored || {}).filter(([s, v]) => v && typeof v === 'object' && /^(welcome|campaign)-\d+$/.test(s) && slotNo(s) < first)
    .sort((a, b) => slotNo(a[0]) - slotNo(b[0]));
}

// picks: { slot: { part: id } } (force from the director, may be empty); ranked: { slot: { part: [ids best first] } }
// options: { slot: { part: [allowed ids] } }; history: [[slot, picks]] in order. Returns { force, adjusted }
export function enforceSeries({ force = {}, ranked = {}, options = {}, history = [] } = {}) {
  const out = JSON.parse(JSON.stringify(force || {}));
  const adjusted = [];
  const count = {}; const last = {};
  const campaignsOnly = (slot) => slotNo(slot) >= 100;
  const bump = (part, id, slot) => { (count[part] = count[part] || {}); count[part][id] = (count[part][id] || 0) + 1; last[part] = id; };
  // a campaign batch counts the earlier campaigns fully and the welcome heroes too (a campaign should not look like a welcome email)
  for (const [slot, p] of history) for (const part of [...SERIES_STRICT, ...SERIES_SOFT, ...SERIES_NEXT]) if (p[part] !== undefined) bump(part, p[part], slot);
  const slots = Object.keys(options || {}).sort((a, b) => slotNo(a) - slotNo(b));
  for (const slot of slots) {
    if (slot === 'welcome-1') continue; // the proven opener keeps its layout
    for (const part of [...SERIES_STRICT, ...SERIES_SOFT, ...SERIES_NEXT]) {
      const allowed = (options[slot] || {})[part];
      if (!Array.isArray(allowed) || !allowed.length) continue;
      const c = count[part] || {}; const n = (id) => c[id] || 0;
      const want = (out[slot] || {})[part];
      const pref = [...((ranked[slot] || {})[part] || []), ...(want !== undefined ? [want === '' && part === 'mode' ? 'as-is' : want] : [])].filter((id) => allowed.includes(id));
      let pick;
      if (allowed.length === 1) pick = allowed[0];
      else {
        const notLast = allowed.filter((id) => id !== last[part]);
        const pool = notLast.length ? notLast : allowed;
        const min = Math.min(...pool.map(n));
        if (SERIES_STRICT.includes(part)) pick = pref.find((id) => pool.includes(id) && n(id) === min) || pool.find((id) => n(id) === min);
        else if (SERIES_SOFT.includes(part)) pick = pref.find((id) => pool.includes(id) && n(id) <= min + 1) || pool.find((id) => n(id) === min);
        else {
          // top bar / divider / card mode: the rotation (occasion patterns, timers) keeps its pick unless it repeats the email before
          if (want === undefined && !pref.length) { last[part] = undefined; continue; }
          pick = pref.find((id) => pool.includes(id)) || pool[slotNo(slot) % pool.length];
        }
      }
      const before = want === '' && part === 'mode' ? 'as-is' : want;
      if (pick !== before) adjusted.push(`${slot}.${part}: ${before === undefined ? '(rotation)' : before} -> ${pick}${before !== undefined && n(before) ? ` (already used ${n(before)}x in the series)` : before === last[part] && before !== undefined ? ' (same as the email before)' : ''}`);
      (out[slot] = out[slot] || {})[part] = part === 'mode' && pick === 'as-is' ? '' : pick;
      bump(part, pick, slot);
    }
  }
  return { force: out, adjusted };
}

// QA over the whole series (history + this batch's applied picks)
export function seriesSameness(entries) {
  const rows = (entries || []).filter(([s, p]) => p && /^(welcome|campaign)-\d+$/.test(s)).sort((a, b) => slotNo(a[0]) - slotNo(b[0]));
  const camps = rows.filter(([s]) => slotNo(s) >= 100);
  const issues = [];
  const heroBy = {};
  for (const [s, p] of camps) if (p.hero && p.hero !== 'as-is') (heroBy[p.hero] = heroBy[p.hero] || []).push(s);
  // a hero may come back once when a brand has few hero options with data; three times is a repeat the director must avoid
  const repeated = Object.entries(heroBy).filter(([, ss]) => ss.length > 1).map(([h, ss]) => `${h} x${ss.length}`);
  for (const [h, ss] of Object.entries(heroBy)) if (ss.length > 2) issues.push(`hero ${h} used ${ss.length}x (${ss.join(', ')})`);
  const body = (p) => Object.entries(p).filter(([k]) => !NON_BODY.has(k)).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join('|');
  const sig = {};
  for (const [s, p] of camps) { const b = body(p); if (b) (sig[b + '#' + (p.footer || '') + '#' + (p.closing || '')] = sig[b + '#' + (p.footer || '') + '#' + (p.closing || '')] || []).push(s); }
  for (const ss of Object.values(sig)) if (ss.length > 1) issues.push(`same body sections, closing and footer: ${ss.join(', ')}`);
  for (let i = 1; i < rows.length; i++) {
    const [s0, a] = rows[i - 1], [s1, b] = rows[i];
    if (s1 === 'welcome-1' || s0 === 'welcome-1') continue;
    for (const part of ['hero', 'closing', 'footer']) if (a[part] && a[part] === b[part] && a[part] !== 'as-is') issues.push(`${s0} and ${s1} share the ${part} ${a[part]}`);
  }
  const heroes = new Set(rows.map(([, p]) => p.hero).filter(Boolean));
  return { pass: !issues.length, issues: issues.slice(0, 12), repeated_heroes: repeated, emails: rows.length, campaigns: camps.length, distinct_heroes: heroes.size, distinct_footers: new Set(rows.map(([, p]) => p.footer).filter(Boolean)).size, distinct_closings: new Set(rows.map(([, p]) => p.closing).filter(Boolean)).size };
}
