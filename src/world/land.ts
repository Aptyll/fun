/**
 * Everything a map keeps in shared places: its ground, what blocks the way, where sounds come from, the light values all materials read. The rest of
 * the game asks for these by name and always gets those of the land the hero stands in. A second land can be built meanwhile: `within()` puts
 * its own copies in place for a moment, and since nothing else runs in that moment, nobody notices.
 */

interface Keeper<T> { read(): T; write(v: T): void; fresh(): T }
const keepers: Keeper<unknown>[] = [];
/** Declares something that every land has its own copy of. Call it where the variable lives, once, while the game's files load. */
export const perLand = <T>(read: () => T, write: (v: T) => void, fresh: () => T) => { keepers.push({ read, write, fresh } as Keeper<unknown>); };

export class Land {
  private static here: Land | null = null;
  private kept: unknown[] = keepers.map((k) => k.fresh());

  /** The land in place right now. */
  static get now() { return Land.here; }

  /** Makes this the land everything asks about. */
  enter() {
    const from = Land.here;
    if (from === this) return;
    if (from) from.kept = keepers.map((k) => k.read());
    keepers.forEach((k, i) => k.write(this.kept[i]));
    Land.here = this;
  }

  /** Runs `job`, which must not wait for anything, as if this were the land the hero stands in. */
  within<T>(job: () => T): T {
    const from = Land.here;
    this.enter();
    try { return job(); } finally { from?.enter(); }
  }
}

/** Ties `job` to the land in place right now, for listeners that a land leaves behind: they may be called while the hero is in another. */
export function inThisLand<A extends unknown[]>(job: (...a: A) => void): (...a: A) => void {
  const land = Land.now;
  return land ? (...a) => land.within(() => job(...a)) : job;
}

/** What a piece of work yields when it cannot go on before the browser has done something, such as reading a picture back. Only work given to `build()` may. */
export const REST = 'rest';
/** Work that stops for a moment at every `yield`, so that long work never holds up a frame. */
export type Pieces<T> = Generator<void | typeof REST, T, void>;

/** Lets the game go on, and answers how many milliseconds of work it can bear next. */
export type Pace = () => Promise<number>;

/** While a loading screen covers the game: long pieces, with just enough room between them for it to move. In a tab nobody looks at, timers come once a second, so there it all goes at once. */
export const behindVeil: Pace = () => new Promise((go) => { setTimeout(() => go(document.hidden ? Infinity : 30)); });
/** While the game is played: only what is left over of each frame, or a sliver when nothing is. */
export const inPassing: Pace = () => new Promise((go) => {
  if (typeof requestIdleCallback === 'function') requestIdleCallback((idle) => go(Math.min(8, Math.max(2, idle.timeRemaining() - 2))), { timeout: 60 });
  else setTimeout(() => go(3), 16); // Safari
});

/** Does `work` in `land`, a few pieces at a time. `stop` calls it off: the promise then fails with its reason. */
export async function build<T>(land: Land, work: Pieces<T>, pace: Pace, stop?: AbortSignal): Promise<T> {
  for (;;) {
    const ms = await pace();
    if (stop?.aborted) { land.within(() => work.return(undefined as T)); throw stop.reason; } // lets it tidy up what it had open
    const step = land.within(() => {
      const end = performance.now() + ms;
      let s = work.next();
      while (!s.done && s.value !== REST && performance.now() < end) s = work.next();
      return s;
    });
    if (step.done) return step.value;
  }
}

/** One short job as a piece of its own. */
export function* piece<T>(job: () => T): Pieces<T> { yield; return job(); }

/** All of it at once, for things made during play that are small enough. */
export function finish<T>(work: Pieces<T>): T {
  for (;;) { const s = work.next(); if (s.done) return s.value; }
}
