// Phase 0 checks: pop-up copy is Step 1 only; the deep v6 ICP reaches W1-W8 copy prompts.
import assert from 'node:assert/strict';
import { cleanPopupSteps } from '../src/popup-copy.js';
import { icpText, withIcp } from '../src/icp-text.js';

assert.deepEqual(cleanPopupSteps([{ question: 'Which wallet?', answers: ['Slim', 'Travel', 'Gift'] }]), [{ question: 'Which wallet?', answers: ['Slim', 'Travel', 'Gift'] }]);
assert.deepEqual(cleanPopupSteps([{ question: 'Q', answers: ['a', 'b', 'c'] }, { sub: '' }]), [{ question: 'Q', answers: ['a', 'b', 'c'] }], 'later steps are ignored');
assert.deepEqual(cleanPopupSteps({ question: 'Q', answers: ['a', 'b', 'c'] }), [{ question: 'Q', answers: ['a', 'b', 'c'] }]);
assert.throws(() => cleanPopupSteps([{ question: '', answers: ['a', 'b', 'c'] }]), /no question/);
assert.throws(() => cleanPopupSteps([{ question: 'Q', answers: ['a'] }]), /3 answers/);
console.log('ok - pop-up copy: only Step 1 is validated');

const intel = { v6: { icp: { who: 'Men 25-45 who travel', moments: ['airport security'], pains: ['bulky wallets'], desires: ['slim carry'], customer_language: ['fits in my front pocket'] } } };
const txt = icpText(intel);
assert.match(txt, /Men 25-45/); assert.match(txt, /airport security/); assert.match(txt, /front pocket/);
const msgs = withIcp([{ role: 'system', content: 's' }, { role: 'user', content: 'u' }], txt);
assert.match(msgs[1].content, /ICP \(deep brand read/); assert.equal(msgs[0].content, 's');
assert.equal(icpText({}), '');
console.log('ok - deep ICP block built and appended to the user message');

console.log('PHASE 0 TESTS PASS');
