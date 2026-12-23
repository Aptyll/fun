import { read, whenLeaving, write } from './save';

/** How long this hero has been played, in seconds, and when each level came. Waiting screens do not count. It shows how fast levels really come. */
export const clock = { seconds: 0, levels: {} as Record<string, number> };

let store = () => {}; // visits that keep nothing never store it

/** Takes up where the last visit ended, and saves from now on. */
export function rememberClock() {
  const s = read('clock') as { seconds?: unknown; levels?: unknown } | null, good = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  if (good(s?.seconds)) clock.seconds = s.seconds;
  if (s?.levels && typeof s.levels === 'object') clock.levels = Object.fromEntries(Object.entries(s.levels).filter(([, n]) => good(n)));
  store = () => write('clock', { version: 0, seconds: Math.round(clock.seconds), levels: clock.levels });
  whenLeaving(store);
  setInterval(store, 60000);
}

/** The hero reached a level just now. */
export const reached = (level: number) => { clock.levels[level] ??= Math.round(clock.seconds); store(); };

/** "3 hours 20 minutes", or '' in the first minute. */
export function played() {
  const m = Math.floor(clock.seconds / 60), h = Math.floor(m / 60), n = (k: number, word: string) => (k ? `${k} ${word}${k > 1 ? 's' : ''}` : '');
  return [n(h, 'hour'), n(m % 60, 'minute')].filter(Boolean).join(' ');
}
