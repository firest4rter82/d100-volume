// Shared helper: run the real in-page logo fitter (LOGO_FIT_SRC) in local Chrome (headless, --dump-dom). Used by the t386u tests and by
// manual preview checks. Returns null when Chrome is not installed (the caller skips).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { LOGO_FIT_SRC } from '../../src/design/library/logo-fit.js';
import { chromeSpawnSync, chromeExecFileSync, rmTree } from './chrome-clean.mjs';

export const CHROME = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => fs.existsSync(p)) || null;

// cases: [{ name, src (data URL), bg '#rrggbb', h }] -> [{ name, rec, shot }]
export function fitLogosInChrome(cases, { screenshot = null, width = 600 } = {}) {
  if (!CHROME) return null;
  const rows = cases.map((c, i) => `<div class="band" id="b${i}" style="background:${c.bg};padding:24px;text-align:center;width:${width - 48}px"><img class="logo" id="l${i}" src="${c.src}" style="height:${c.h || 40}px;width:auto"></div>`).join('');
  const html = `<!doctype html><meta charset="utf-8"><body style="margin:0">${rows}<pre id="out"></pre><script>${LOGO_FIT_SRC}
(async function(){ var out=[]; var cases=${JSON.stringify(cases.map((c) => ({ bg: c.bg })))};
 for (var i=0;i<cases.length;i++){ var el=document.getElementById('l'+i); var h=cases[i].bg; var rgb=[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
  try { out.push(await window.__fitLogo(el, rgb)); } catch(e){ out.push({error:String(e&&e.message||e)}); } }
 document.getElementById('out').textContent='@@'+JSON.stringify(out)+'@@'; document.title='done'; })();
</script>`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'logo-'));
  const f = path.join(dir, 'p.html'); fs.writeFileSync(f, html);
  const base = ['--headless=new', '--no-sandbox', '--disable-gpu', '--allow-file-access-from-files', '--hide-scrollbars', `--window-size=${width},${Math.max(200, cases.length * 120)}`, '--virtual-time-budget=8000'];
  const r = chromeSpawnSync(CHROME, [...base, '--dump-dom', 'file://' + f], { encoding: 'utf8', timeout: 60000, maxBuffer: 1 << 26 });
  const m = String(r.stdout || '').match(/@@([\s\S]*?)@@/);
  if (screenshot) chromeSpawnSync(CHROME, [...base, '--screenshot=' + screenshot, 'file://' + f], { encoding: 'utf8', timeout: 60000 });
  rmTree(dir); // temp page dir removed after Chrome ran
  if (!m) throw new Error('logo page produced no result: ' + String(r.stderr || '').slice(0, 300));
  return JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
}
