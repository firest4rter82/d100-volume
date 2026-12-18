// The handwritten note. the owner's template is fixed; only slots change:
//   {first} {brand}, ONE grounded observation (Workers AI, steered by the brief), and the deliverables sentence
//   (built from what the gift actually contains). Markup the page turns into pen marks:
//   ((word)) circled   ~~word~~ crossed out   __phrase__ underlined
// A final paragraph starting with "PS" is rendered under the signature.
import { esc } from './util.js';
import { serviceOfferOf } from './brief-offer.js';
import { packageOf } from './package-type.js';
export const NOTE_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

// ---------- house rules: no dashes, no quote marks around names, no trademark symbols ----------
export function sanitize(text) {
  let t = String(text || '');
  t = t.replace(/[\u2014\u2013\u2012\u2015]/g, ' - ');                 // em/en dashes -> treat like a spaced dash
  t = t.replace(/\s+-{1,3}\s+/g, ', ').replace(/,\s*,/g, ',');         // spaced dash used as punctuation -> comma
  t = t.replace(/(^|\n)\s*-\s*/g, '$1');                               // leading dash on a line (e.g. "-the owner")
  t = t.replace(/([A-Za-z])-(?=[A-Za-z])/g, '$1 ');                    // pop-up -> pop up, 8-email stays below
  t = t.replace(/(\d)-(?=[A-Za-z])/g, '$1 ');                          // 8-email -> 8 email
  t = t.replace(/["\u201C\u201D\u201E\u00AB\u00BB]/g, '');             // double quotes of any kind
  t = t.replace(/(^|[\s(])['\u2018\u2019]([^'\u2018\u2019\n]{1,60}?)['\u2019](?=[\s.,!?;:)]|$)/g, '$1$2'); // 'Name' -> Name (keeps you've)
  t = t.replace(/[\u2122\u00AE\u00A9]/g, '');
  t = t.replace(/ ,/g, ',').replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+\n/g, '\n');
  return t.trim();
}

const join = (xs) => xs.length <= 1 ? (xs[0] || '') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1];
// what this gift contains -> "a new pop up, an 8 email welcome series and your next 15 campaigns for December"
export function deliverables(p, ctx) {
  const d = p.designs || {}, out = [];
  const pkg = packageOf(p);   // t444u: only what this gift's package includes
  const nPop = pkg.popup ? Math.max((d.popup || []).length, 4) : 0, nWel = pkg.welcome ? Math.max((d.welcome || []).length, 8) : 0, nCamp = pkg.campaigns ? (p.campaigns || []).length : 0;
  if (nPop) out.push('a new pop up');
  if (nWel) out.push(`an ${nWel} email welcome series`.replace(/^an (?=[^8aeiou1])/, 'a '));
  if (nCamp) out.push(`your next ${nCamp} campaigns for ${ctx.month}`);
  for (const x of (p.extra_deliverables || [])) out.push(x);              // later: abandonment flow, etc.
  return join(out);
}

export function noteFrom(p, ctx, observation) {
  // fully templated (the owner, t18u). observation is unused by default; he adds any personal line by hand in the editor.
  const obs = observation ? '\n\n' + observation.trim().replace(/([^.!?])$/, '$1.') : '';
  const offerLine = (ctx.service_offer || serviceOfferOf(p) || "I will run your email marketing for free for the next 30 days").replace(/[.]+$/, '');
  return sanitize(`Hey ${ctx.first},

I spent some time on ${ctx.brand} this week. ${packageOf(p).popup ? 'I went through your site, your pop up and the whole journey after someone lands on it' : 'I went through your site, your emails and the whole journey after someone lands on it'}, so I could see it the way your customers do.${obs}

~~Your emails are good.~~
Your emails could be making you a lot more money.

Instead of pitching you like everyone else in your inbox, I just went ahead and built it for you: ${deliverables(p, ctx)}.

If you like it, ${offerLine}.

PS. I'd love to be part of something big, and I think ${ctx.brand} is headed there.`);
}
export function defaultNote(p, ctx) { return noteFrom(p, ctx, ''); }

// ---------- the one AI slot ----------
const RISKY = ['favorite', 'favourite', 'best sell', 'bestsell', 'best-sell', 'award', '#1', 'number one', 'loved by', 'viral', 'review', 'rated', 'million', 'thousand', 'fastest', 'leading', 'top selling', 'cult'];
function grounded(sentence, facts) {
  const f = facts.toLowerCase(), s = sentence.toLowerCase();
  for (const n of s.match(/\d[\d,.]*/g) || []) if (!f.includes(n)) return false;      // no numbers that aren't in the facts
  for (const w of RISKY) if (s.includes(w) && !f.includes(w)) return false;           // no proof-style claims we can't back
  return true;
}
export async function generateNote(env, p, ctx) {
  const facts = [
    p.personal_notes && `the owner's notes about ${ctx.first} / the brand (verified): ${p.personal_notes}`,
    p.theme?.description && `The brand's own site description: ${p.theme.description}`,
    p.theme?.about_text && `Text from the brand's About page: ${p.theme.about_text.slice(0, 1400)}`,
    (p.theme?.products || []).length && `Product names on their store: ${p.theme.products.filter(x => !x.hidden).slice(0, 5).map(x => sanitize(x.title)).join('; ')}`,
  ].filter(Boolean).join('\n\n');
  const system = `You write ONE or TWO short sentences (max 38 words total) that slot into a handwritten note from the owner, who runs an email and SMS agency, to ${ctx.first} at ${ctx.brand}.
The sentence comes right after: "I spent some time on your brand this week..." and right before: "Your emails are good. Your emails could be making you a lot more money."
Goal: show the owner really looked at their business. Say one specific, true thing about ${ctx.brand}, or, if the owner's direction names an opportunity (for example lifting first order subscriptions), name that opportunity in plain words as something he noticed and wants to help with.
Tone: warm, respectful, plain words, like a person who wants the best for their brand. Contractions are good. Not salesy.
Hard rules:
- Use ONLY the facts and direction given. Never invent numbers, reviews, awards, rankings, customer counts, people or events. If unsure, stay general.
- No dashes or hyphens of any kind, no em dashes, no en dashes. Write "pop up", "first order".
- No quotation marks at all, including around product names. No trademark symbols.
- No exclamation marks, no emojis, no hype words (game changer, elevate, unlock, skyrocket, seamless, journey, next level, impressive, unique).
- Do not greet, do not sign, do not mention the gift, the pop up or emails.
Return only the sentence(s).`;
  const user = `${p.brief ? `the owner's direction (private, steer by it, don't quote it): ${p.brief}\n\n` : ''}Facts you may use:\n\n${facts || '(none: keep it general and warm about the brand)'}`;
  let obs = '';
  for (let attempt = 0; attempt < 2 && !obs; attempt++) {
    try {
      const r = await env.AI.run(NOTE_MODEL, { messages: [{ role: 'system', content: system }, { role: 'user', content: user }], max_tokens: 120, temperature: attempt ? 0.5 : 0.8 });
      let s = sanitize(String(r.response || '').trim().replace(/^(here.*?:)\s*/i, '')).split('\n').filter(Boolean)[0] || '';
      s = s.replace(/!/g, '.');
      if (s && s.split(/\s+/).length <= 48 && grounded(s, facts + ' ' + (p.brief || ''))) obs = s;
    } catch (e) { }
  }
  return noteFrom(p, ctx, obs);
}

// ---------- note text -> HTML for the notepad ----------
export function noteHtml(text, sender, hasLoom) {
  const marks = (s) => esc(s)
    .replace(/\(\((.+?)\)\)/g, '<span class="mark circle">$1<svg viewBox="0 0 120 40" preserveAspectRatio="none"><path stroke-width="1.6" d="M14 9 C34 1 96 0 113 12 C124 21 106 35 66 37 C30 39 4 33 5 21 C6 12 22 6 44 5"/></svg></span>')
    .replace(/~~(.+?)~~/g, '<span class="mark strike">$1<svg viewBox="0 0 200 12" preserveAspectRatio="none"><path vector-effect="non-scaling-stroke" d="M1 7.5 C30 6 52 8.4 84 6.6 C118 4.8 150 7.2 199 4.4"/><path class="s2" vector-effect="non-scaling-stroke" d="M150 6.4 C168 5.6 184 6.2 196 5"/></svg></span>')
    .replace(/__(.+?)__/g, '<span class="mark under">$1<svg viewBox="0 0 200 12" preserveAspectRatio="none"><path stroke-width="1.8" d="M2 6 C40 3 90 4 130 5 C160 6 185 4 198 2"/><path stroke-width="1.3" d="M30 10 C70 8 120 9 170 7"/></svg></span>');
  let parts = sanitize(text).split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
  // drop a typed signature line ("the owner") – the signature is drawn separately
  parts = parts.filter(x => !new RegExp('^' + sender.first_name + '\\.?$', 'i').test(x));
  let ps = parts.findIndex(x => /^P\.?\s?S\b/i.test(x));
  const psText = ps >= 0 ? parts.splice(ps, 1)[0].replace(/^P\.?\s?S\.?\s*/i, '') : null;
  let out = '';
  parts.forEach((para, i) => {
    const lines = para.split('\n');
    if (i === 0 && /^(hey|hi|hello)\b/i.test(lines[0])) {
      out += `<p style="margin:0"><span class="hello">${marks(lines[0])}</span></p>`;
      if (lines.length > 1) out += `<p>${lines.slice(1).map(marks).join('<br>')}</p>`;
    } else out += `<p>${lines.map(marks).join('<br>')}</p>`;
  });
  out += `<span class="sign">${esc(sender.first_name)}<svg viewBox="0 0 150 22"><path stroke-width="1.5" d="M2 14 C30 20 70 18 104 9 C120 5 134 3 147 6"/></svg></span>`;
  if (psText) out += `<span class="ps">PS. ${marks(psText)}</span>`;
  else if (hasLoom) out += `<span class="ps">PS. Watch the video first, it's short.</span>`;
  return out;
}
