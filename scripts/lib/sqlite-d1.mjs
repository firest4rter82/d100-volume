// Minimal D1 stand-in on node:sqlite (in-memory or a file) for tests and local harness runs.
import { DatabaseSync } from 'node:sqlite';
export function sqliteD1(file = ':memory:') {
  const db = new DatabaseSync(file);
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    first: async () => db.prepare(sql).get(...args) || null,
    run: async () => { const r = /^\s*(create|alter|drop)/i.test(sql) && !args.length ? (db.exec(sql), {}) : db.prepare(sql).run(...args); return { success: true, meta: { changes: r.changes || 0 } }; },
  });
  return { prepare: (sql) => stmt(sql), batch: async (list) => { const out = []; for (const s of list) out.push(await s.run()); return out; }, _db: db };
}
