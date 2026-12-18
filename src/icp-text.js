// Formats the deep brand-read ICP (brand_intel.v6.icp and related) into a compact prompt block for copy calls.
const list = (v, n) => (Array.isArray(v) ? v : v ? [v] : []).map((x) => (typeof x === 'string' ? x : x && typeof x === 'object' ? (x.text || x.name || x.title || JSON.stringify(x)) : String(x))).map((s) => String(s).trim()).filter(Boolean).slice(0, n);
export function icpText(intel = {}, { max = 1400 } = {}) {
  const v6 = intel?.v6 || {};
  const icp = v6.icp && typeof v6.icp === 'object' ? v6.icp : {};
  const lines = [];
  const who = icp.who || icp.summary || (typeof v6.icp === 'string' ? v6.icp : '') || (typeof intel.icp === 'string' ? intel.icp : '');
  if (who) lines.push('Who buys: ' + String(who).trim());
  const add = (label, v, n) => { const l = list(v, n); if (l.length) lines.push(label + ': ' + l.join('; ')); };
  add('Moments they need it', icp.moments, 5);
  add('Pains', icp.pains, 3);
  add('Desires', icp.desires, 3);
  add('Customer language (verbatim)', icp.customer_language, 8);
  add('How they talk', icp.how_they_talk, 4);
  add('Avoid', icp.avoid, 6);
  let out = lines.join('\n');
  if (out.length > max) out = out.slice(0, max).replace(/\s+\S*$/, '');
  return out;
}
export function withIcp(msgs, text) {
  if (!text || !Array.isArray(msgs)) return msgs;
  const i = msgs.findIndex((m) => m && m.role === 'user');
  if (i < 0) return msgs;
  const block = '\nICP (deep brand read; write for this buyer, use their language, never quote this block):\n' + text + '\n';
  return msgs.map((m, k) => (k === i ? { ...m, content: String(m.content) + block } : m));
}
