// The homepage reference: the screenshot the scrape stored, after overlays were dismissed and checked (src/overlays.js).
// The design run reads it from storage. A missing or unclean home_check verdict is a WARNING, not a stop: the screenshot is still
// used as the brand reference and the warning is reported on the run. Only a missing screenshot means there is no reference.
export async function homeRefFor(env, p) {
  const t = p?.theme || {};
  const warnings = [];
  if (!t.home) return { b64: null, mime: 'image/jpeg', at: null, warnings: ['no homepage screenshot on the record: brand-match rows are skipped'] };
  const hc = t.home_check;
  if (!hc) warnings.push('homepage clean-check not recorded (scraped before the check existed): using the stored homepage screenshot');
  else if (hc.clean !== true) warnings.push('homepage screenshot may still show a pop-up or banner: using it as the brand reference anyway');
  const key = String(t.home).replace(/^\/a\//, '');
  const buf = await env.KV.get(key, { type: 'arrayBuffer' });
  if (!buf) return { b64: null, mime: 'image/jpeg', at: null, warnings: ['homepage screenshot missing from storage: brand-match rows are skipped'] };
  const u8 = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return { b64: btoa(s), mime: 'image/jpeg', at: hc?.at || null, clean: hc ? hc.clean === true : null, warnings };
}
