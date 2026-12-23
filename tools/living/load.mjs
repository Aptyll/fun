// Turns src/living/ into one file that Node can run, and loads it.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('../../', import.meta.url)), out = `${root}node_modules/.cache/living/`;
export const FILE = `${out}living.mjs`;
export async function bundle() {
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}all.ts`, ['world', 'calls', 'chronicle', 'village', 'wild', 'carts', 'cast', 'chance'].map((f) => `export * as ${f} from '${root}src/living/${f}';`).join('\n'));
  await build({ root, configFile: false, logLevel: 'warn', publicDir: false, build: { ssr: `${out}all.ts`, outDir: out, emptyOutDir: false, minify: false, rollupOptions: { output: { entryFileNames: 'living.mjs' } } } });
  return import(`${pathToFileURL(FILE)}?${Date.now()}`);
}
