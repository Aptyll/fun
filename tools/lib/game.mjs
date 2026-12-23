// What every script here needs that looks at the running game: what was typed, a browser that can draw without a graphics card, and the game opened in it.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import { serve } from '../serve.mjs';

const typed = process.argv.slice(2), option = (a) => { const at = a.indexOf('='); return at < 0 ? [a.slice(2)] : [a.slice(2, at), a.slice(at + 1)]; };
/** Options after the script's name: `--zoom=0.5` is `flags.zoom`, and a bare `--film` is there without a value (`'film' in flags`). */
export const flags = Object.fromEntries(typed.filter((a) => a.startsWith('--')).map(option));
/** Everything typed that is not an option. */
export const names = typed.filter((a) => !a.startsWith('--'));
/** Width and height from `--size=1600x900`, or the script's own. */
export const size = (usual) => { const [width, height] = (flags.size ?? usual).split('x').map(Number); return { width, height }; };

function playwright() {
  const require = createRequire(import.meta.url);
  for (const name of ['playwright', 'playwright-core']) try { return require(name); } catch { /* the next one */ }
  throw new Error('This script needs Playwright: npm install --no-save playwright && npx playwright install chromium');
}
/** Chrome that draws in software where there is no graphics card. `more` are further switches for it. */
export const openBrowser = (...more) => playwright().chromium.launch({ channel: process.env.CHECK_BROWSER, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...more] });

/** Serves the built game (`npm run build` first) on a free port. `close()` it at the end. */
export async function builtGame() {
  if (!existsSync(new URL('../../dist/index.html', import.meta.url))) throw new Error('There is no built game yet. Run "npm run build" first.');
  const server = await serve(0);
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

/** An empty page of `width` by `height` that prints what goes wrong in it. `scale` is the pixel density. */
export async function openPage(browser, { width, height, scale = 1, onError }) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|KHR_parallel_shader_compile/.test(m.text()) && !m.location().url.endsWith('/favicon.ico')) console.log(`[${m.type()}]`, m.text().slice(0, 1500), /Failed to load/.test(m.text()) ? m.location().url : ''); });
  page.on('pageerror', (e) => { console.log('[pageerror]', e.stack); onError?.(e); });
  return page;
}
/** Waits until the game has loaded, after a page was opened or loaded again. */
export const ready = (page) => page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 180000 });
/** Loads the game on a page. `query` is the address after the question mark: with `still` it starts in the world and its clock stands, so a script can move it. */
export async function visit(page, query, url = flags.url ?? 'http://localhost:5173/') {
  await page.goto(`${url}?${query}`, { waitUntil: 'commit', timeout: 60000 }).catch((e) => {
    throw /ERR_CONNECTION_REFUSED/.test(e.message) ? new Error(`Nothing answers at ${url}. Run "npm run dev" in another window first.`) : e;
  });
  await ready(page);
}
/** Both at once: a page with the game loaded in it. `before` gets the page while it is still empty. */
export async function openGame(browser, query, { url, before, ...view }) {
  const page = await openPage(browser, view);
  await before?.(page);
  await visit(page, query, url);
  return page;
}

/** Writes a picture that a page returned with `toDataURL`, and the folders it needs. */
export function savePicture(file, dataUrl) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64'));
}
