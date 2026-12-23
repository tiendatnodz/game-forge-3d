// Bundle everything (code, fonts, styles) into one offline HTML file.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

export function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)])).sort();
}
/** Fingerprint of everything that affects the game. Test reports are only valid for the exact hash they tested. */
export function sourceHash(root = '.') {
  const h = crypto.createHash('sha256');
  for (const f of [...files(path.join(root, 'src')), path.join(root, 'forge.config.json')]) h.update(path.relative(root, f).replaceAll('\\', '/')).update(fs.readFileSync(f));
  return h.digest('hex').slice(0, 16);
}
export async function build(root = '.') {
  const req = createRequire(path.resolve(root, 'package.json')), { build: esbuild } = await import(pathToFileURL(req.resolve('esbuild')).href).then((m) => (m.build ? m : m.default));
  const cfg = JSON.parse(fs.readFileSync(path.join(root, 'forge.config.json'), 'utf8')), hash = sourceHash(root);
  const out = await esbuild({ absWorkingDir: path.resolve(root), entryPoints: [cfg.entry], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, define: { __BUILD__: JSON.stringify(hash) }, logLevel: 'error' });
  const RANGE = { latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+2000-206F,U+20AC', vietnamese: 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB', 'latin-ext': 'U+0100-02AF,U+1E00-1E9F,U+1EF2-1EFF' };
  let css = '';
  for (const [name, f] of Object.entries(cfg.fonts || {})) for (const w of f.weights) for (const [set, range] of Object.entries(RANGE)) {
    const p = path.join(root, `node_modules/@fontsource/${f.package}/files/${f.package}-${set}-${w}-normal.woff2`);
    if (fs.existsSync(p)) css += `@font-face{font-family:'${name}';font-weight:${f.weights.length > 1 ? w : '400 700'};src:url(data:font/woff2;base64,${fs.readFileSync(p).toString('base64')}) format('woff2');unicode-range:${range}}\n`;
    else if (set === 'latin') throw new Error(`Font file missing: ${p}`);
  }
  const js = out.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
  const html = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8').replace('/*TITLE*/', () => cfg.title).replace('/*FONT*/', () => css).replace('/*CSS*/', () => fs.readFileSync(path.join(root, 'src/style.css'), 'utf8')).replace('/*JS*/', () => js);
  fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(root, 'dist/index.html'), html);
  return { hash, kb: Math.round(Buffer.byteLength(html) / 1024), file: path.join(root, 'dist/index.html') };
}
