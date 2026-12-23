// Gera vendor/three.bundle.js (Three.js num arquivo só, para rodar sem build e offline).
import { copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
await build({
  root,
  configFile: false,
  publicDir: false,
  logLevel: 'warn',
  build: { outDir: 'vendor', emptyOutDir: false, minify: true, lib: { entry: 'scripts/three-entry.js', formats: ['es'], fileName: () => 'three.bundle.js' } },
});
await copyFile(new URL('../node_modules/three/LICENSE', import.meta.url), new URL('../vendor/THREE-LICENSE', import.meta.url));
