// Graza reference emails (hand-built W1-W8, compressed 600px JPEGs) for the advisory visual QA.
// Stored in KV under ref:graza-w{n} (uploaded once from assets/ref/), served publicly at /ref/graza-w{n}.jpg,
// and attached to each welcome template's visual check so the model compares structure and polish (not content).
export const REF_EMAILS = { 1: 'Welcome + offer, products, reviews', 2: 'Founder note', 3: 'How we are different (us vs them, product education)', 4: 'How it works (steps)', 5: 'What real customers say (reviews)', 6: 'Can’t decide? Start here (bestsellers + reviews)', 7: 'Your questions, answered (FAQ)', 8: "Founder's last note" };
export const refKvKey = (n) => `ref:graza-w${n}`;
export const refPath = (n) => `/ref/graza-w${n}.jpg`;
// 'welcome-2' | 'W2' | 2 -> 2 ; anything else -> null
export function refFor(slot) { const m = String(slot ?? '').match(/^(?:welcome-|W)?([1-8])$/i); return m ? +m[1] : null; }

export async function serveRef(env, pathname) {
  const m = String(pathname).match(/^\/ref\/graza-w([1-8])\.jpg$/); if (!m) return new Response('Not found', { status: 404 });
  const buf = env.KV ? await env.KV.get(refKvKey(m[1]), { type: 'arrayBuffer' }) : null;
  if (!buf) return new Response('Not found', { status: 404 });
  return new Response(buf, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=86400' } });
}
