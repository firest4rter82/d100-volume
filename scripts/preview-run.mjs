// Drives the PREVIEW Worker (scripts/preview-start.sh) through its own dashboard API, exactly like the Generate
// button: create prospect -> /gen-start -> /gen-step until done -> download the Worker's rendered samples.
// Nothing here builds HTML or images: every file saved is a byte-for-byte download of what the Worker rendered.
//   node scripts/preview-run.mjs --brand Curie --first Sarah --url https://curiebod.com --code CURIE30 --pct 30 --out /workspace/system-run/curie [--opts '{"image_tier":"none"}']
import fs from 'node:fs';
import path from 'node:path';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = arg('--base', 'http://localhost:8799');
const OUT = arg('--out', '/workspace/system-run/' + String(arg('--brand', 'brand')).toLowerCase());
const reuse = arg('--id', '');
fs.mkdirSync(OUT, { recursive: true });
const pw = (fs.readFileSync('.dev.vars', 'utf8').match(/^ADMIN_PASSWORD=(.*)$/m) || [])[1]?.replace(/^"|"$/g, '');
const lr = await fetch(BASE + '/login', { method: 'POST', body: new URLSearchParams({ password: pw }), redirect: 'manual' });
const cookie = (lr.headers.get('set-cookie') || '').split(';')[0];
if (!cookie) throw new Error('login failed ' + lr.status);
const api = async (p, method = 'GET', body) => {
  const r = await fetch(BASE + p, { method, headers: { cookie, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(p + ' ' + r.status + ' ' + JSON.stringify(j).slice(0, 300)); return j;
};
let id = reuse;
if (!id) {
  const d = { brand_name: arg('--brand'), first_name: arg('--first', 'there'), website_url: arg('--url'), discount_type: 'percent', discount_value: +arg('--pct', 20), discount_percent: +arg('--pct', 20), discount_code: arg('--code', 'WELCOME'), brief: arg('--brief', ''), gen_opts: JSON.parse(arg('--opts', '{}')) };
  id = (await api('/api/prospects', 'POST', d)).prospect.id;
}
console.log('prospect', id);
const t0 = Date.now();
let s = await api(`/api/prospects/${id}/gen-start`, 'POST', { rescrape: process.argv.includes('--rescrape') });
for (let k = 0; k < 400; k++) {
  s = await api(`/api/prospects/${id}/gen-step`, 'POST', {});
  const j = s.job || {};
  const cur = { label: j.current || '', status: '' };
  process.stdout.write(`\r[${Math.round((Date.now() - t0) / 1000)}s] ${j.status || ''} ${j.done ?? ''}/${j.total ?? ''} ${cur ? cur.label + ' ' + cur.status : ''}            `);
  if (j.status === 'done' || j.status === 'error' || j.status === 'failed') break;
  if (!s.ran && !s.locked) await new Promise(r => setTimeout(r, 1500));
}
console.log();
const full = await api(`/api/prospects/${id}`);
const p = full.prospect;
fs.writeFileSync(path.join(OUT, 'job.json'), JSON.stringify({ job: full.job, id, elapsed_s: Math.round((Date.now() - t0) / 1000) }, null, 2));
fs.writeFileSync(path.join(OUT, 'prospect.json'), JSON.stringify(p, null, 2));
const dl = async (u, name) => { if (!u) return; const r = await fetch(u.startsWith('/') ? BASE + u : u, { headers: { cookie } }); if (!r.ok) return; fs.writeFileSync(path.join(OUT, name), Buffer.from(await r.arrayBuffer())); };
const S = p.samples || {};
for (const [i, u] of (S.popup || []).entries()) await dl(u, `popup-${i + 1}.webp`);
for (const [i, u] of (S.welcome || []).entries()) await dl(u, `welcome-${i + 1}.webp`);
for (const [i, c] of (p.campaigns || []).entries()) await dl(c.sample, `campaign-${String(i + 1).padStart(2, '0')}.webp`);
console.log('saved to', OUT, 'status', full.job?.status, full.job?.error || '');
