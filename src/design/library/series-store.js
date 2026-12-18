// t57 v259 (audit #7, Taffy C8/C9 shared a closing, Joe H-STRIP 3x): the series records that every campaign batch reads (layout picks,
// image ledger, used review quotes) live in D1, which is strongly consistent. KV reads can be up to 60s stale, so a batch that ran right
// after another (chain gate passed) could read the record from before that batch wrote it and repeat its picks. KV is still written
// (older readers, dashboards) but D1 is read first. Table gift_series(prospect_id, name, value, at); cleared by a gift-level Regenerate.
export const SERIES_TABLE = 'gift_series';
let ready = false;
export async function ensureSeriesTable(env) {
  if (ready || !env || !env.DB) return;
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS gift_series (prospect_id TEXT NOT NULL, name TEXT NOT NULL, value TEXT, at TEXT, PRIMARY KEY (prospect_id, name))').run();
  ready = true;
}
// name: 'variety-picks' | 'image-ledger' | 'rev-used'. kvKey: the matching legacy KV key (read only when D1 has no row)
export async function seriesGet(env, pid, name, kvKey = null) {
  if (pid && env && env.DB) {
    try {
      await ensureSeriesTable(env);
      const r = await env.DB.prepare('SELECT value FROM gift_series WHERE prospect_id=? AND name=?').bind(pid, name).first();
      if (r && r.value) return JSON.parse(r.value);
    } catch (e) { }
  }
  if (kvKey && env && env.KV) return (await env.KV.get(kvKey, { type: 'json' }).catch(() => null)) || null;
  return null;
}
export async function seriesPut(env, pid, name, value, kvKey = null, ttl = 86400 * 60) {
  const txt = JSON.stringify(value);
  if (pid && env && env.DB) {
    try {
      await ensureSeriesTable(env);
      await env.DB.prepare('INSERT INTO gift_series (prospect_id, name, value, at) VALUES (?, ?, ?, ?) ON CONFLICT(prospect_id, name) DO UPDATE SET value=excluded.value, at=excluded.at').bind(pid, name, txt, new Date().toISOString()).run();
    } catch (e) { }
  }
  if (kvKey && env && env.KV) await env.KV.put(kvKey, txt, { expirationTtl: ttl }).catch(() => { });
}
