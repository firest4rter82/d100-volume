// Runs a test file through esbuild first, so tests can import Worker modules that load .css/.html as text.
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const entry = process.argv[2];
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bundle-run-'));
const out = path.join(dir, 'test.bundle.mjs');
// the bundle dir is removed when the test ends, fails, or exits (tests often call process.exit)
const cleanup = () => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { } };
process.on('exit', cleanup);
try {
  await esbuild.build({ entryPoints: [entry], outfile: out, bundle: true, format: 'esm', platform: 'node', loader: { '.css': 'text', '.txt': 'text', '.html': 'text', '.png': 'binary', '.jpg': 'binary', '.webp': 'binary', '.svg': 'text', '.md': 'text' }, logLevel: 'error', banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" } });
  await import(out);
} finally { cleanup(); }
