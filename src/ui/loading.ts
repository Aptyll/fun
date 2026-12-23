declare const __MODEL_BYTES__: Record<string, number>; // filled in by vite.config.ts

const veil = document.querySelector<HTMLElement>('#veil')!;
const words = veil.querySelector<HTMLElement>('p')!, bar = veil.querySelector<HTMLElement>('i')!;
const got: Record<string, number> = {};

/** Call once when a model starts loading; the returned function takes the bytes received so far. */
export function track(model: string) {
  got[model] = 0;
  return (bytes: number) => {
    got[model] = bytes;
    const names = Object.keys(got), sum = (of: Record<string, number>) => names.reduce((n, k) => n + (of[k] ?? 0), 0);
    bar.style.transform = `scaleX(${Math.min(1, sum(got) / Math.max(1, sum(__MODEL_BYTES__)))})`;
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

export const lift = () => veil.classList.add('gone');
export const remove = () => veil.remove();

export function fail(why: string) {
  words.textContent = why;
  bar.parentElement!.remove();
}
