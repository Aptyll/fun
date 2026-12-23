import { size } from '../world/files';

const veil = document.querySelector<HTMLElement>('#veil')!;
const words = veil.querySelector<HTMLElement>('p')!, bar = veil.querySelector<HTMLElement>('i')!;
const got: Record<string, number> = {};

/** Call once when a model or texture starts loading; the returned function takes the bytes received so far. */
export function track(file: string) {
  got[file] = 0;
  return (bytes: number) => {
    got[file] = bytes;
    const names = Object.keys(got), have = names.reduce((n, k) => n + got[k], 0), all = names.reduce((n, k) => n + size(k), 0);
    bar.style.transform = `scaleX(${Math.min(1, have / Math.max(1, all))})`;
  };
}

/** Everything has arrived. Resolves once the message is on screen, because building the scene then blocks the page for a moment. */
export function arrived() {
  bar.style.transform = 'scaleX(1)';
  words.textContent = 'Lighting the lamps';
  return new Promise((done) => setTimeout(done, 60));
}

/** Covers the screen again while the hero travels. The bar only counts models not downloaded before. */
export function lower(message: string) {
  for (const k of Object.keys(got)) delete got[k];
  bar.style.transform = 'scaleX(0)';
  words.textContent = message;
  veil.classList.remove('gone');
}

export const lift = () => { veil.classList.add('gone'); performance.mark('play'); }; // tools/check.mjs counts what is downloaded before the first of these marks
export const remove = () => veil.remove();

export function fail(why: string) {
  words.textContent = why;
  bar.parentElement!.remove();
}
