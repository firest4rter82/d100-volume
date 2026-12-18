// Writes scripts/mcp/upload-refs.gen.js: a Cloudflare-MCP `execute` script that stores the 8 Graza reference JPEGs (assets/ref/) in KV
// under ref:graza-w{n} (KV bulk write, base64). The Worker serves them at /ref/graza-w{n}.jpg and the visual QA attaches them.
import fs from 'node:fs';
const A = 'YOUR_CLOUDFLARE_ACCOUNT_ID', KV = 'YOUR_KV_NAMESPACE_ID';
const items = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ key: `ref:graza-w${n}`, value: fs.readFileSync(`assets/ref/graza-w${n}.jpg`).toString('base64'), base64: true }));
const js = `async () => {
  const items = ${JSON.stringify(items)};
  const r = await cloudflare.request({ method: 'PUT', path: '/accounts/${A}/storage/kv/namespaces/${KV}/bulk', body: items });
  return { ok: r.success, keys: items.map((i) => i.key), bytes: items.map((i) => Math.round(i.value.length * 3 / 4)), errors: r.errors };
}
`;
fs.writeFileSync('scripts/mcp/upload-refs.gen.js', js);
console.log('scripts/mcp/upload-refs.gen.js', js.length, 'chars');
