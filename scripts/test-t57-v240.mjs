// t474u-t479u (v240): no card outlines, divider rules, refresh-slot visual clean, single-pass QA, geometry check
import fs from 'node:fs';
import { stripCardOutlines, normalizeDividers, visualClean, geoInPage } from '../src/design/library/visual-clean.js';
import { patchStoredHtml } from '../src/design/library/refresh-slot.js';
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok', m); };

const card = '<table role="presentation" class="x-offset-card" width="520" style="table-layout:fixed;background:#FFFFFF;border:1.5px solid #083F5E;border-radius:16px;"><tr><td>Baratza</td></tr></table>'
  + '<a class="btn caps" style="border:1.5px solid #083F5E;">Shop</a><span class="chip" style="border:1.5px dashed currentColor;">CODE</span>';
const s1 = stripCardOutlines(card);
ok(!/x-offset-card[^>]*border:1\.5px solid/.test(s1.html), 'card outline removed');
ok(/background:#FFFFFF/.test(s1.html) && /border-radius:16px/.test(s1.html), 'card fill and radius kept');
ok(/class="btn caps" style="border:1.5px solid/.test(s1.html), 'button outline kept');
ok(/class="chip" style="border:1.5px dashed/.test(s1.html), 'code chip outline kept');

const row = (sec, bg, inner = '') => '<tr><td data-sec="' + sec + '" style="background:' + bg + ';">' + inner + '</td></tr>';
const div = (kind, bg, fill) => '<tr><td data-sec="transition" data-transition="' + kind + '" style="background:' + bg + ';"><svg><path fill="' + fill + '"/></svg></td></tr>';
const wrap = (rows) => '<table class="email">' + rows.join('') + '</table>';
// W5: tan callout, torn (tan>pale), slant (pale>navy), navy reminder -> one slant tan>navy
const w5 = wrap([row('callout-info', '#EEE9E0'), div('torn', '#EEE9E0', '#F3F3F3'), div('slant', '#F3F3F3', '#083F5E'), row('reminder', '#083F5E')]);
const n5 = normalizeDividers(w5).html;
ok((n5.match(/data-sec="transition"/g) || []).length === 1 && /data-transition="slant"/.test(n5), 'W5 stacked torn+slant -> one slant');
ok(/data-transition="slant" style="background:#EEE9E0;/.test(n5) && /fill="#083F5E"/.test(n5), 'W5 slant runs tan to navy');
// same-colour sections: divider removed
const same = wrap([row('founder-note', '#EEE9E0'), div('scallop', '#EEE9E0', '#F3F3F3'), row('bridge', '#EEE9E0')]);
ok(!/data-sec="transition"/.test(normalizeDividers(same).html), 'divider between same-colour sections removed');
// one style per email (non-slant)
const mix = wrap([row('hero', '#EEE9E0'), div('wave', '#083F5E', '#EEE9E0'), row('products', '#083F5E'), div('scallop', '#EEE9E0', '#083F5E'), row('reviews', '#EEE9E0'), div('wave', '#F3F3F3', '#EEE9E0'), row('footer', '#F3F3F3')]);
const nm = normalizeDividers(mix).html;
ok(!/data-transition="scallop"/.test(nm) && (nm.match(/data-transition="wave"/g) || []).length === 3, 'one divider style per email');
ok(normalizeDividers(n5).html === n5, 'divider pass is idempotent');
ok(visualClean(card).html === visualClean(visualClean(card).html).html, 'visual clean is idempotent');
ok(typeof geoInPage === 'function', 'geometry check exported');
const p = patchStoredHtml('<table role="presentation" class="x-myth" style="border:1px solid #083F5E;background:#FFF;"><tr><td>x</td></tr></table>');
ok(!/border:1px solid/.test(p.html) && p.changed > 0, 'refresh-slot patch strips card outlines');

const loop = fs.readFileSync(process.cwd() + '/src/design/library/loop.js', 'utf8');
ok(/let limitRounds = Math\.min\(1,/.test(loop), 'QA loop capped at one fix render');
ok(/blockingOf\(best\)/.test(loop) && /replacePlan\(/.test(loop), 'v259: blocking gates go to the replace pass (one extra render)');
ok(/page\.evaluate\(geoInPage\)/.test(loop), 'geometry check runs in the render pass');
const asm = fs.readFileSync(process.cwd() + '/src/design/library/assemble.js', 'utf8');
ok(/visualClean\(/.test(asm), 'every assembled email gets the visual clean pass');
const skin = fs.readFileSync(process.cwd() + '/src/design/library/skin.js', 'utf8');
ok(!/bordered'\) st \+= .border:1\.5px/.test(skin), 'bordered skin draws no outline');
console.log(fails ? 'FAILED ' + fails : 'ALL OK');
process.exit(fails ? 1 : 0);
