// Render one pass of brands/<slug>/email.html with the skill's render.mjs and write brands/<slug>/audit.json.
// The automated lists come from render.mjs. The score is a person's judgement from looking at the slices, so it is
// passed in with --score (0-100). Gate needs blocking lists empty and score >= 90.
//   node scripts/audit.mjs brands/ridge --pass 1 [--score 92] [--chrome "C:\\...\\chrome.exe"]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : null; };
const dir = argv[0];
const pass = Number(opt('pass'));
if (!dir || !Number.isInteger(pass) || pass < 1) {
  console.error('usage: node scripts/audit.mjs brands/<slug> --pass <N> [--score <0-100>] [--chrome <path>]');
  process.exit(2);
}
const html = path.join(dir, 'email.html');
if (!fs.existsSync(html)) { console.error(`missing ${html}`); process.exit(2); }

const outDir = path.join(dir, 'qa', `pass-${pass}`);
fs.mkdirSync(outDir, { recursive: true });
const args = [path.resolve('docs/email-design-skill/tools/render.mjs'), html, '--tag', `p${pass}`,
  '--out', outDir, '--mobile', 'reflow'];
if (opt('chrome')) args.push('--chrome', opt('chrome'));
const run = spawnSync(process.execPath, args, { encoding: 'utf8', maxBuffer: 1 << 26 });
if (run.status === null || !run.stdout.trim().startsWith('{')) {
  console.error(run.stderr || 'render failed with no report');
  process.exit(1);
}
const report = JSON.parse(run.stdout);
const blockingCount = Object.values(report.blocking || {}).reduce((n, a) => n + a.length, 0)
  + (report.mobile?.audit ? Object.values(report.mobile.audit).reduce((n, a) => n + a.length, 0) : 0)
  + (report.widthWarning ? 1 : 0);
const score = opt('score') === null ? null : Number(opt('score'));

const audit = {
  pass,
  rendered_at: new Date().toISOString(),
  blocking: report.blocking,
  mobile_blocking: report.mobile?.audit ?? null,
  width_warning: report.widthWarning,
  review: report.review,
  facts: report.facts,
  verdict: report.verdict,
  blocking_count: blockingCount,
  score,
};
fs.writeFileSync(path.join(dir, 'audit.json'), JSON.stringify(audit, null, 2));
// the gate looks for render.png in each pass folder
const full = path.join(outDir, `p${pass}-full.png`);
if (fs.existsSync(full)) fs.copyFileSync(full, path.join(outDir, 'render.png'));
console.log(`pass ${pass}: ${blockingCount} blocking item(s); score ${score ?? 'not set (add --score after looking at the slices)'}`);
console.log(`renders: ${outDir}`);
process.exit(blockingCount ? 1 : 0);
