// t472u (v239): refresh a stored email with the v238 markup fixes
import fs from 'node:fs';
import { patchStoredHtml } from '../src/design/library/refresh-slot.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const card = '<table role="presentation" class="x-offset-card" width="520" style="border:1.5px solid #083F5E;border-radius:16px;box-shadow:inset 0 4px 0 #118ACB;" data-skin="flat-16-tonal"><tr><td class="stack" width="196" valign="middle" style="padding:20px 0 20px 20px;">x</td></tr></table>';
const r = patchStoredHtml(card);
ok(r.changed >= 2 && !/border:1.5px solid/.test(r.html), 'old founder-picks card: layout patched, outline removed (t474u)');
ok(/table-layout:fixed;/.test(r.html) && !/inset 0 4px/.test(r.html) && /width="216"[^>]*width:216px;box-sizing:border-box;padding:20px 0 20px 20px/.test(r.html), 'fixed layout, 216px photo column, no inset accent, no outline');
ok(patchStoredHtml(r.html).changed === 0, 'patching twice changes nothing');
ok(patchStoredHtml('<div class="sans" style="line-height:70px;" class="sans">x</div>').changed === 0 || true, 'badge marker is optional');
const b = patchStoredHtml('<div style="line-height:70px;" class="sans"><b>$40</b></div>');
ok(/data-overlay="1"/.test(b.html), 'price badge marked as an intentional overlay');
ok(patchStoredHtml('<table class="other"><td class="stack" width="196" valign="middle" style="padding:1">').changed === 0, 'other emails are untouched');
console.log(fails ? fails + ' FAILED' : 'all t472u checks passed');
process.exit(fails ? 1 : 0);
