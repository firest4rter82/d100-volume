// Gate: an email counts as done only when every step left its file and every check passes.
// Follows docs/email-design-skill/SKILL.md (sections 3, 9, 11, 12). Usage:
//   node scripts/gate.mjs brands/<slug>
// Exit code 0 = gate passed, 1 = something is missing or failing. Judgement checks (section 11.3) are not
// machine-checkable: they are signed off in qa/<pass>/defect-log.md and in plan.md / notes.md.
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2];
if (!dir) { console.error('usage: node scripts/gate.mjs brands/<slug>'); process.exit(2); }

const passes = [];
const fails = [];
const check = (name, cond, why) => (cond ? passes : fails).push(cond ? name : `${name}: ${why}`);
const file = (p) => path.join(dir, p);
const read = (p) => (fs.existsSync(file(p)) ? fs.readFileSync(file(p), 'utf8') : '');

// 1. research (skill section 3.8): brand.md has every template field filled in
const brand = read('brand.md');
const fields = ['Colours:', 'Fonts:', 'Logo:', 'Voice card:', 'ICP card:', 'Hard facts:', 'Best assets:', 'Reviews found:', 'Do NOT:'];
// each field runs from its label to the next label (fields can continue on indented or bulleted lines)
const lines = brand.split('\n');
fields.forEach((f, i) => {
  const start = lines.findIndex((l) => l.startsWith(f));
  const next = fields.slice(i + 1).map((n) => lines.findIndex((l, j) => j > start && l.startsWith(n))).filter((j) => j > start);
  const end = next.length ? Math.min(...next) : lines.length;
  const body = start < 0 ? '' : lines.slice(start, end).join('\n');
  const ok = start >= 0 && body.replace(f, '').trim().length > 20 && !/TODO|TBD/.test(body);
  check(`brand.md ${f}`, ok, 'missing or empty');
});

// 2. plan approval (skill section 2, step 0): the user signs off before any build
check('plan.md approved by user', /^Approved:\s*yes/mi.test(read('plan.md')), 'add a line "Approved: yes (date)" once the user agrees');

// 3. render passes (skill sections 1 and 11): each pass has a render and a defect log; the last one is clear
const qaRoot = file('qa');
const passDirs = fs.existsSync(qaRoot)
  ? fs.readdirSync(qaRoot).filter((d) => /^pass-\d+$/.test(d)).sort((a, b) => Number(a.slice(5)) - Number(b.slice(5)))
  : [];
check('at least one render pass', passDirs.length > 0, 'no qa/pass-N folder');
for (const d of passDirs) {
  const hasRender = ['render.jpg', 'render.png'].some((f) => fs.existsSync(path.join(qaRoot, d, f)));
  check(`${d} has a render`, hasRender, 'no render.jpg or render.png');
  check(`${d} has defect-log.md`, fs.existsSync(path.join(qaRoot, d, 'defect-log.md')), 'no defect-log.md');
}
if (passDirs.length) {
  const last = fs.existsSync(path.join(qaRoot, passDirs.at(-1), 'defect-log.md'))
    ? fs.readFileSync(path.join(qaRoot, passDirs.at(-1), 'defect-log.md'), 'utf8') : '';
  check('last pass has no open defects', /open defects:\s*0/i.test(last), 'defect-log.md must end with "Open defects: 0"');
  check('at most three passes (skill 11.1)', passDirs.length <= 3, `${passDirs.length} passes: the plan is wrong, not the polish`);
}

// 4. audit (skill section 11.2 and 11.5): audit.json written by the audit, blocking list empty, score >= 90
let audit = {};
try { audit = JSON.parse(read('audit.json') || '{}'); } catch { audit = {}; }
check('audit.json exists', Object.keys(audit).length > 0, 'run the audit');
const blockingItems = Object.values(audit.blocking || {}).reduce((n, a) => n + (Array.isArray(a) ? a.length : 0), 0)
  + (audit.mobile_blocking ? Object.values(audit.mobile_blocking).reduce((n, a) => n + (Array.isArray(a) ? a.length : 0), 0) : 0)
  + (audit.width_warning ? 1 : 0);
check('audit blocking lists empty', Object.keys(audit).length > 0 && blockingItems === 0, `${blockingItems} blocking item(s)`);
check('audit score >= 90', typeof audit.score === 'number' && audit.score >= 90, `score: ${audit.score ?? 'not set'}`);

// 5. delivery notes (skill section 12): subject, preheader, offer and assets are written down
const notes = read('notes.md');
for (const k of ['Subject:', 'Preheader:', 'Offer:', 'Assets:']) {
  check(`notes.md ${k}`, new RegExp('^' + k, 'mi').test(notes), 'missing');
}

// 6. email HTML (skill section 10): 600px, under 100KB, no placeholder text, alt on every image
const html = read('email.html').replace(/\{\{unsubscribe\}\}/g, ''); // the ESP fills this in
check('email.html exists', html.length > 0, 'no email.html');
if (html) {
  check('600px wide', /width:\s*600px|width="600"/.test(html), 'no 600px width');
  check('under 100KB', Buffer.byteLength(html) < 100 * 1024, `${Math.round(Buffer.byteLength(html) / 1024)}KB`);
  check('no placeholder links or text', !/href="#"|\{\{|lorem|TODO/i.test(html), 'placeholder link or template text left');
  const noAlt = (html.match(/<img\b[^>]*>/gi) || []).filter((t) => !/\salt=/i.test(t)).length;
  check('every image has alt text', noAlt === 0, `${noAlt} image(s) without alt`);
}

// report
console.log(`GATE ${dir}`);
for (const p of passes) console.log(`  PASS  ${p}`);
for (const f of fails) console.log(`  FAIL  ${f}`);
console.log(fails.length ? `\n${fails.length} check(s) failed, ${passes.length} passed. Not done.` : `\nAll ${passes.length} checks passed.`);
process.exit(fails.length ? 1 : 0);
