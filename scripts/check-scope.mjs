// Fails if this branch changes anything outside the design and test-tool allow-list, compared with main.
//   node scripts/check-scope.mjs            (compares test with origin/main)
import { execFileSync } from 'node:child_process';

const base = process.argv[2] || 'origin/main';
const allowed = [
  /^src\/knowledge\//,          // design guidance the AI reads
  /^src\/templates\//,          // email layouts
  /^src\/brand-palette\.js$/,   // colour rules
  /^docs\/email-design-skill\//,
  /^scripts\/(audit|compare|gate|export-brand|check-scope)\.mjs$/,
  /^\.gitignore$/,
];
const changed = execFileSync('git', ['diff', '--name-only', `${base}...HEAD`], { encoding: 'utf8' })
  .split('\n').filter(Boolean);
const outside = changed.filter((f) => !allowed.some((r) => r.test(f)));
if (outside.length) {
  console.log('OUT OF SCOPE (design-only branch):');
  for (const f of outside) console.log('  ' + f);
  process.exit(1);
}
console.log(`scope ok: ${changed.length} file(s), all design or test tooling`);
