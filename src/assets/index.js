// Rebuild slice 1 entry point (not wired into the live pipeline yet; cutover needs the owner's yes).
// buildAssets: ingest -> durable IDs -> manifest saved -> one batched vision pass (cached by image hash) -> the label index.
import { ingestTheme } from './ingest.js';
import { labelImages } from './vision-labels.js';
import { assetIndex } from './label-api.js';

export async function buildAssets(env, { pid, theme, site, screenshots = [], fetchBytes, store, fetchImpl = null } = {}) {
  const t0 = Date.now();
  const { manifest, blobs } = await ingestTheme(theme, { site, fetchBytes, screenshots });
  if (pid && store) await store.putManifest(pid, manifest);
  const t1 = Date.now();
  const lab = await labelImages(env, manifest, blobs, store, { fetchImpl, pid });
  const index = assetIndex(manifest, lab.labels);
  return { index, manifest, blobs, report: { products: manifest.products.length, images: Object.keys(manifest.images).length, links: manifest.links.length, labelled: lab.labels.size, cached: lab.cached, failed: lab.failed.length, calls: lab.calls, cost: lab.cost, ingest_ms: t1 - t0, label_ms: Date.now() - t1, errors: [...manifest.errors, ...lab.errors].slice(0, 6) } };
}
export { assetIndex } from './label-api.js';
