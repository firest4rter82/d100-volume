// The knowledge pack, bundled into the Worker as text (esbuild '.md' loader). See src/knowledge/README.md.
import README from './README.md';
import PRINCIPLES from './principles.md';
import STYLE from './style-guide.md';
import TIERS from './image-tiers.md';
import COLOR from './color-and-cta.md';
import HEROES from './hero-recipes.md';
import POPUP from './roles/popup.md';
import WELCOME from './roles/welcome.md';
import CAMPAIGNS from './roles/campaigns.md';
import VOICE from './copy-voice.md';
import ANTI from './anti-patterns.md';
import REF_W1 from './references/curie-w1-v7.md';
import REF_W2 from './references/curie-w2-v7.md';
import REF_GRAZA from './references/graza-live.md';

export const KNOWLEDGE_VERSION = (README.match(/\(v([\d.]+),/) || [])[1] || '0';
export const PACK = { principles: PRINCIPLES, style: STYLE, tiers: TIERS, color: COLOR, heroes: HEROES, popup: POPUP, welcome: WELCOME, campaigns: CAMPAIGNS, voice: VOICE, anti: ANTI, refs: [REF_W1, REF_W2, REF_GRAZA] };

// What each model call reads. Planner sees the whole design system; the copywriter sees voice + roles + refs;
// the critic sees the non-negotiables + anti-patterns (short, so vision calls stay cheap).
export function packFor(who, scope) {
  const J = (a) => a.join('\n\n---\n\n');
  // each step reads only its slice (measured: the full pack is ~5.3k tokens per call, and most calls need about half)
  if (who === 'planner') return scope === 'campaigns' ? J([PRINCIPLES, STYLE, TIERS, HEROES, CAMPAIGNS, REF_GRAZA]) : J([PRINCIPLES, STYLE, TIERS, HEROES, WELCOME, REF_W1, REF_W2]);
  if (who === 'copy') return scope === 'campaigns' ? J([PRINCIPLES, VOICE, CAMPAIGNS]) : J([PRINCIPLES, VOICE, WELCOME, REF_W2]);
  if (who === 'popup') return J([PRINCIPLES, VOICE, POPUP]);
  if (who === 'critic') return J([STYLE, COLOR, ANTI]);
  return Object.values(PACK).flat().join('\n\n---\n\n');
}

// texts the originality check compares against (reference copy + the approved reference email HTML)
import REF_W1_HTML from './references/curie-w1-v7.html';
import REF_W2_HTML from './references/curie-w2-v7.html';
const strip = (h) => String(h).replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ');
export const REFERENCE_TEXTS = [
  { brand: 'Graza', text: [REF_GRAZA, (VOICE.split('Graza W2')[1] || '')].join('\n') },
  { brand: 'Curie', text: [REF_W1, REF_W2, VOICE.split('Graza W2')[0], strip(REF_W1_HTML), strip(REF_W2_HTML)].join('\n') },
];
// reference layouts (hero + section stack) of the approved emails
export const REFERENCE_LAYOUTS = [
  { ref: 'Curie W1 v7', hero: 'cream-packshot', sections: ['bridge', 'product-rows', 'duo', 'reviews-wash'] },
  { ref: 'Curie W2 v7', hero: 'founder-split', sections: ['founder-letter', 'founder-picks'] },
];
