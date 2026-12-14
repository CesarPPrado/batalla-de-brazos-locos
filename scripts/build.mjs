import { pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';

export const buildOptions = {
  entryPoints: ['src/main.ts'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  external: ['three', 'three/*', '@dimforge/rapier3d-compat'],
  outfile: 'dist/bundle.js',
};

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  const start = Date.now();
  await esbuild.build(buildOptions);
  console.log(`Build completado en ${Date.now() - start}ms -> dist/bundle.js`);
}
