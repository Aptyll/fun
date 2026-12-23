import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { packModels } from './tools/pack.ts';

export default defineConfig({
  base: './', // relative, so the build also works from a sub-folder or a static host
  plugins: [packModels()],
  // the plain JavaScript decoder: as fast as we need, and it runs where a strict host forbids WebAssembly. The package does not list it.
  resolve: { alias: { 'meshopt-decoder': fileURLToPath(new URL('./node_modules/meshoptimizer/meshopt_decoder_reference.js', import.meta.url)) } },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200, rolldownOptions: { input: ['index.html', 'sounds.html'] } },
});
