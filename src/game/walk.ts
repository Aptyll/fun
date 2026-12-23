import { DIFFICULTY, fierceness, toughness } from './difficulty';
import { read, write } from './save';

// The Lamp Road can be walked again. Each walk goes through every map with tougher enemies, better finds and packs in new places; bosses and
// chests are back. The next one opens when the last boss is freed on the one before. No map is ever locked. Numbers: docs/LEVELS.md.

export const WALKS = 20;
/** Levels: `step` between two walks, and `rise` from one map to the next on every walk after the first. */
const LATER = { from: 9, step: 1.5, rise: 0.35 };

/** Levels a map adds to its enemies and finds on a walk. `place` counts the maps with fights from 0: `depth` in src/maps/index.ts. */
export const levels = (walk: number, place: number) => (walk < 2 ? place * DIFFICULTY.climb : Math.floor(LATER.from + (walk - 2) * LATER.step + place * LATER.rise));

const saved = read('walk') as { now?: unknown } | null, whole = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= WALKS;
let now = whole(saved?.now) ? saved.now : 1, storing = false;

export const walk = {
  get now() { return now; },
  /** Starts another walk. The map has to be entered again for it to show. */
  start(n: number) { if (!whole(n)) return; now = n; if (storing) write('walk', { version: 0, now }); },
  /** Practice and tests begin on the first walk and store nothing; the game calls this. */
  keep() { storing = true; },
  reset() { now = 1; },
  /** How much more health, and how much harder blows, than at the same place on the first walk. For bosses, whose own numbers are for that one. */
  times(place: number) {
    const a = levels(1, place), b = levels(now, place);
    if (now < 2) return { health: 1, harm: 1, levels: 0 };
    const met = 3 + a * 0.5; // a boss's own numbers are for a hero with what its map gave, about as strong as enemies of this level
    return { health: toughness(1 + b) / toughness(met), harm: fierceness(1 + b) / fierceness(met), levels: b - a };
  },
};
