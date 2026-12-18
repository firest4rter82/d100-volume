// Pop-up copy: DeepSeek writes ONLY the Step 1 quiz (one question and 3 answers).
// Steps 2-4 (email capture, SMS ask, reply-Y confirmation), the legal text and the opt-out lines are fixed in the template.
// t57 v225 (the owner t451u): every Step 1 answer fits one button line (<= 30 characters), so all 3 buttons are the same height
export const ANSWER_MAX = 30;
const TAIL_STOP = /\s+(a|an|the|and|or|with|without|for|of|to|in|on|my|your|at|by|from)$/i;
export function shortAnswer(x) {
  let s = String(x || '').replace(/\s+/g, ' ').trim().replace(/[.!]+$/, '');
  if (s.length <= ANSWER_MAX) return s;
  s = s.replace(/^(when|whenever|if)\s+i\s+(want|need|am|'m)\s+(to\s+)?/i, '').replace(/^(i\s+want|i\s+need|i'm\s+looking\s+for|looking\s+for|i\s+am\s+looking\s+for)\s+/i, '').replace(/^(a|an|the)\s+(?=\S+\s+\S)/i, '');
  if (s.length > ANSWER_MAX) { let c = s.slice(0, ANSWER_MAX + 1); const i = c.lastIndexOf(' '); c = i > 8 ? c.slice(0, i) : c.slice(0, ANSWER_MAX); while (TAIL_STOP.test(c)) c = c.replace(TAIL_STOP, ''); s = c; }
  s = s.replace(/[\s,;:\-–—]+$/, '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export function cleanPopupSteps(val) {
  // Accept a one-item list, a four-item list (older prompts) or the step object itself. Only step 1 is validated.
  const s = Array.isArray(val) ? val[0] : val;
  if (!s || typeof s !== 'object') throw new Error('pop-up copy needs the Step 1 quiz (question and 3 answers), got ' + (Array.isArray(val) ? 'an empty list' : typeof val));
  const question = String(s.question ?? '').trim();
  if (!question) throw new Error('pop-up step 1 has no question');
  const a = Array.isArray(s.answers) ? s.answers.map((x) => String(x ?? '').trim()).filter(Boolean) : [];
  if (a.length < 3) throw new Error('pop-up step 1 needs 3 answers');
  return [{ question, answers: a.slice(0, 3).map(shortAnswer) }];
}
