// Writes scripts/mcp/deploy.gen.js: a Cloudflare-MCP `execute` script that uploads dist/worker.js with all bindings.
// Usage: node scripts/build.mjs && node scripts/make-mcp-deploy.mjs [--secrets]
// --secrets also (re)sets SESSION_SECRET from .secrets/ (gitignored). Without it, existing secrets are kept.
// The dashboard password is set separately with scripts/set-password.py (stores only a salted PBKDF2 hash).
import fs from 'node:fs';
const A = 'YOUR_CLOUDFLARE_ACCOUNT_ID';
const D1 = 'YOUR_D1_DATABASE_ID', KV = 'YOUR_KV_NAMESPACE_ID';
const withSecrets = process.argv.includes('--secrets');
const code = fs.readFileSync('dist/worker.js', 'utf8');
const bindings = [
  { type: 'd1', name: 'DB', id: D1 },
  { type: 'kv_namespace', name: 'KV', namespace_id: KV },
  { type: 'ai', name: 'AI' },
  { type: 'browser', name: 'BROWSER' },
  { type: 'plain_text', name: 'GIFT_DOMAIN', text: 'yourdomain.com' },
  { type: 'plain_text', name: 'APP_HOST', text: 'app.yourdomain.com' },
  { type: 'plain_text', name: 'COOKIE_DOMAIN', text: '.yourdomain.com' },
  // Close Sales pipeline → "Dream 100" opportunity stage (not a secret)
  { type: 'plain_text', name: 'CLOSE_DREAM100_STATUS_ID', text: 'YOUR_CLOSE_DREAM100_STATUS_ID' },
];
if (withSecrets) {
  bindings.push({ type: 'secret_text', name: 'SESSION_SECRET', text: fs.readFileSync('.secrets/session-secret.txt', 'utf8').trim() });
}
const metadata = { main_module: 'worker.js', compatibility_date: '2026-11-01', compatibility_flags: ['nodejs_compat'], bindings, keep_bindings: ['secret_text'], observability: { enabled: true }, limits: { cpu_ms: 300000 } };
const js = `async () => {
  const metadata = ${JSON.stringify(metadata)};
  const code = ${JSON.stringify(code)};
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('worker.js', new Blob([code], { type: 'application/javascript+module' }), 'worker.js');
  const r = await cloudflare.request({ method: 'PUT', path: '/accounts/${A}/workers/scripts/d100-gifts', body: form });
  // every minute: keeps a Generate run moving if the dashboard tab was closed
  const cron = await cloudflare.request({ method: 'PUT', path: '/accounts/${A}/workers/scripts/d100-gifts/schedules', body: [{ cron: '* * * * *' }] }).catch(e => String(e));
  const sub = await cloudflare.request({ method: 'POST', path: '/accounts/${A}/workers/scripts/d100-gifts/subdomain', body: { enabled: true, previews_enabled: false } }).catch(e => String(e));
  return { ok: r.success, id: r.result && r.result.id, etag: r.result && r.result.etag, size: code.length, subdomain: sub && sub.success, cron: cron && cron.success };
}`;
fs.mkdirSync('scripts/mcp', { recursive: true });
fs.writeFileSync('scripts/mcp/deploy.gen.js', js);
console.log('scripts/mcp/deploy.gen.js', js.length, 'bytes', withSecrets ? '(with secrets)' : '');
