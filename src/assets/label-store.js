// Rebuild slice 1: the durable label store. D1 is the system of record (tables created lazily, like gift_budget); the memory
// store has the same API for tests and previews. Labels are keyed by image ID (content hash) + label version, so they are shared
// by every gift and every run that meets the same picture. The manifest (products, descriptions, reviews, images, links) is kept
// per gift so any step of a run - or a later run - reads the same IDs.
export const DDL = [
  'CREATE TABLE IF NOT EXISTS asset_images (id TEXT PRIMARY KEY, url TEXT, mime TEXT, bytes INTEGER, created_at TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS asset_products (id TEXT PRIMARY KEY, brand TEXT NOT NULL, native_id TEXT, title TEXT, data TEXT NOT NULL, updated_at TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS asset_links (image_id TEXT NOT NULL, owner_id TEXT NOT NULL, owner_kind TEXT NOT NULL, role TEXT NOT NULL, position INTEGER, brand TEXT NOT NULL, PRIMARY KEY (image_id, owner_id, role))',
  'CREATE TABLE IF NOT EXISTS asset_labels (image_id TEXT NOT NULL, v INTEGER NOT NULL, label TEXT NOT NULL, model TEXT, created_at TEXT NOT NULL, PRIMARY KEY (image_id, v))',
  'CREATE TABLE IF NOT EXISTS asset_manifests (prospect_id TEXT PRIMARY KEY, brand TEXT NOT NULL, manifest TEXT NOT NULL, updated_at TEXT NOT NULL)',
  // which gift labelled which image: lets a Regenerate clear that gift's vision labels (within-run reuse only)
  'CREATE TABLE IF NOT EXISTS asset_label_owners (prospect_id TEXT NOT NULL, image_id TEXT NOT NULL, PRIMARY KEY (prospect_id, image_id))',
  'CREATE INDEX IF NOT EXISTS asset_links_owner ON asset_links (owner_id)',
];

export function memoryStore() {
  const labels = new Map(); const manifests = new Map(); const owners = new Set();
  return {
    kind: 'memory',
    async getLabels(ids, v) { const out = new Map(); for (const id of ids) { const l = labels.get(id + '|' + v); if (l) out.set(id, l); } return out; },
    async putLabels(rows) { for (const r of rows) labels.set(r.image_id + '|' + r.v, r); },
    async putManifest(pid, m) { manifests.set(pid, JSON.parse(JSON.stringify(m))); },
    async addOwners(pid, ids) { for (const id of ids) owners.add(pid + '|' + id); },
    async clearProspect(pid) {
      const mine = [...owners].filter((k) => k.startsWith(pid + '|')).map((k) => k.slice(pid.length + 1));
      let n = 0;
      for (const id of mine) { owners.delete(pid + '|' + id); const shared = [...owners].some((k) => k.endsWith('|' + id)); if (!shared) for (const k of [...labels.keys()]) if (k.startsWith(id + '|')) { labels.delete(k); n++; } }
      manifests.delete(pid); return n;
    },
    async getManifest(pid) { const m = manifests.get(pid); return m ? JSON.parse(JSON.stringify(m)) : null; },
    _labels: labels,
  };
}

let ready = null;
async function ensure(db) { if (!ready) ready = db.batch(DDL.map((s) => db.prepare(s))).catch((e) => { ready = null; throw e; }); return ready; }
export function _resetDdl() { ready = null; }

export function d1Store(env, { now = () => new Date().toISOString() } = {}) {
  const db = env && env.DB; if (!db) throw new Error('asset store: no D1 binding');
  return {
    kind: 'd1',
    async getLabels(ids, v) {
      await ensure(db); const out = new Map();
      for (let i = 0; i < ids.length; i += 90) {
        const part = ids.slice(i, i + 90); if (!part.length) continue;
        const q = 'SELECT image_id, label FROM asset_labels WHERE v = ? AND image_id IN (' + part.map(() => '?').join(',') + ')';
        const r = await db.prepare(q).bind(v, ...part).all();
        for (const row of (r && r.results) || []) { try { out.set(row.image_id, JSON.parse(row.label)); } catch (e) { } }
      }
      return out;
    },
    async putLabels(rows) {
      await ensure(db); const t = now();
      const st = rows.map((r) => db.prepare('INSERT OR REPLACE INTO asset_labels (image_id, v, label, model, created_at) VALUES (?,?,?,?,?)').bind(r.image_id, r.v, JSON.stringify(r), r.model || null, t));
      for (let i = 0; i < st.length; i += 50) await db.batch(st.slice(i, i + 50));
    },
    async putManifest(pid, m) {
      await ensure(db); const t = now(); const st = [];
      st.push(db.prepare('INSERT OR REPLACE INTO asset_manifests (prospect_id, brand, manifest, updated_at) VALUES (?,?,?,?)').bind(pid, m.brand, JSON.stringify(m), t));
      for (const p of m.products || []) st.push(db.prepare('INSERT OR REPLACE INTO asset_products (id, brand, native_id, title, data, updated_at) VALUES (?,?,?,?,?,?)').bind(p.id, m.brand, p.native_id, p.title, JSON.stringify(p), t));
      for (const im of Object.values(m.images || {})) st.push(db.prepare('INSERT OR IGNORE INTO asset_images (id, url, mime, bytes, created_at) VALUES (?,?,?,?,?)').bind(im.id, im.url || null, im.mime || null, im.bytes_len || 0, t));
      for (const l of m.links || []) st.push(db.prepare('INSERT OR REPLACE INTO asset_links (image_id, owner_id, owner_kind, role, position, brand) VALUES (?,?,?,?,?,?)').bind(l.image_id, l.owner_id, l.owner_kind, l.role, l.position, m.brand));
      for (let i = 0; i < st.length; i += 50) await db.batch(st.slice(i, i + 50));
    },
    async addOwners(pid, ids) {
      await ensure(db);
      const st = ids.map((id) => db.prepare('INSERT OR IGNORE INTO asset_label_owners (prospect_id, image_id) VALUES (?,?)').bind(pid, id));
      for (let i = 0; i < st.length; i += 50) await db.batch(st.slice(i, i + 50));
    },
    // Regenerate: drop this gift's vision labels (labels still owned by another gift stay), its label ownership and its manifest
    async clearProspect(pid) {
      // tables created one statement at a time (no extra batch), so a Regenerate stays one atomic D1 reset batch
      for (const s of DDL) await db.prepare(s).run();
      let n = 0;
      for (const q of clearProspectStatements(db, pid)) { const r = await q.run(); if (/asset_labels/.test(q.sql || '')) n = (r && r.meta && r.meta.changes) || 0; }
      return n;
    },
    async getManifest(pid) {
      await ensure(db);
      const r = await db.prepare('SELECT manifest FROM asset_manifests WHERE prospect_id = ?').bind(pid).first();
      try { return r ? JSON.parse(r.manifest) : null; } catch (e) { return null; }
    },
  };
}

// the statements that clear one gift's vision labels (run one by one; never an extra batch)
export function clearProspectStatements(db, pid) {
  const st = [
    db.prepare('DELETE FROM asset_labels WHERE image_id IN (SELECT image_id FROM asset_label_owners WHERE prospect_id = ?) AND image_id NOT IN (SELECT image_id FROM asset_label_owners WHERE prospect_id <> ?)').bind(pid, pid),
    db.prepare('DELETE FROM asset_label_owners WHERE prospect_id = ?').bind(pid),
    db.prepare('DELETE FROM asset_manifests WHERE prospect_id = ?').bind(pid),
  ];
  return st.map((q, i) => Object.assign(q, { sql: ['DELETE FROM asset_labels', 'DELETE FROM asset_label_owners', 'DELETE FROM asset_manifests'][i] }));
}
