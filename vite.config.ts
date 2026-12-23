import { readdirSync, statSync } from 'node:fs';
import { defineConfig } from 'vite';

// Model sizes, so the loading bar can count bytes instead of files. Measured here so they never go stale.
const models = new URL('./public/models/', import.meta.url);
const sizes = Object.fromEntries(readdirSync(models, { recursive: true, encoding: 'utf8' }).map((f) => f.replaceAll('\\', '/')).filter((f) => f.endsWith('.glb')).map((f) => [f.slice(0, -4), statSync(new URL(f, models)).size]));

// Relative base so the build also works from a sub-folder or a static host.
export default defineConfig({ base: './', define: { __MODEL_BYTES__: JSON.stringify(sizes) }, build: { target: 'es2022', chunkSizeWarningLimit: 1200, rolldownOptions: { input: ['index.html', 'sounds.html'] } } });
