import { build } from 'esbuild';
import { execSync } from 'node:child_process';

await build({
  entryPoints: ['src/index.ts'],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: ['es2022'],
  outfile: 'dist/priomgl-engine.mjs',
  sourcemap: true,
  minify: false,
});
await build({
  entryPoints: ['src/global.ts'],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2022'],
  outfile: 'dist/priomgl-engine.global.js',
  sourcemap: true,
  minify: false,
});
execSync('npx tsc --emitDeclarationOnly --declaration --outDir dist --rootDir src src/index.ts src/renderer/webgpu-types.d.ts --module esnext --moduleResolution bundler --target es2022 --lib es2022,dom,dom.iterable --skipLibCheck --strict false', { stdio: 'inherit' });
console.log('build ok');
