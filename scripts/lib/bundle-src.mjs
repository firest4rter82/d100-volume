// Bundle a list of src exports with esbuild so node can run Worker code (src imports .css/.txt as text).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';

const LOADERS = { '.css': 'text', '.txt': 'text', '.html': 'text', '.png': 'binary', '.jpg': 'binary', '.webp': 'binary', '.svg': 'text', '.md': 'text' };
export async function bundleSrc(root, exportsSrc, tag = 'bundle') {
  const entry = path.join(root, 'src', `__${tag}_${process.pid}.js`);
  fs.writeFileSync(entry, exportsSrc);
  fs.mkdirSync(path.join(root, 'node_modules', '.bundle'), { recursive: true });
  const outfile = path.join(root, 'node_modules', '.bundle', `${tag}-${process.pid}-${Date.now()}.mjs`); // inside the repo so bare imports resolve
  try {
    await esbuild.build({ entryPoints: [entry], outfile, bundle: true, format: 'esm', platform: 'node', loader: LOADERS, logLevel: 'error', external: ['@cloudflare/puppeteer', 'cloudflare:*'] });
  } finally { fs.unlinkSync(entry); }
  return import(pathToFileURL(outfile).href);
}
