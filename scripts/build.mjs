// Build: precompile nunjucks templates, then bundle the Worker with esbuild -> dist/worker.js
import nunjucks from 'nunjucks';
import * as esbuild from 'esbuild';
import fs from 'node:fs';
const tpl = nunjucks.precompile('templates/page.njk', { name: 'page.njk', wrapper: (templates) => 'export default {' + templates.map(t => JSON.stringify(t.name) + ': (function(){' + t.template + '})()').join(',') + '};' });
fs.writeFileSync('src/templates.gen.js', tpl);
// t57 fd1: the free-design reply page template, its own module so templates.gen.js (the D100 page) is unchanged
const tplFd = nunjucks.precompile('templates/free-design.njk', { name: 'free-design.njk', wrapper: (templates) => 'export default {' + templates.map(t => JSON.stringify(t.name) + ': (function(){' + t.template + '})()').join(',') + '};' });
fs.writeFileSync('src/templates-fd.gen.js', tplFd);
const common = { bundle: true, format: 'esm', loader: { '.css': 'text', '.txt': 'text', '.html': 'text', '.png': 'binary', '.jpg': 'binary', '.webp': 'binary', '.svg': 'text', '.woff2': 'binary', '.md': 'text' }, logLevel: 'warning' };
const target = process.argv[2] || 'worker';
if (target === 'node') {
  await esbuild.build({ ...common, entryPoints: ['src/render.js'], outfile: 'dist/render.node.mjs', platform: 'node' });
} else {
  await esbuild.build({ ...common, entryPoints: ['src/index.js'], outfile: 'dist/worker.js', platform: 'browser', conditions: ['workerd', 'worker', 'browser'], mainFields: ['browser', 'module', 'main'], external: ['node:*', 'cloudflare:*'], minify: true, sourcemap: false, define: { 'process.env.NODE_ENV': '"production"' } });
  console.log('dist/worker.js', fs.statSync('dist/worker.js').size, 'bytes');
}
