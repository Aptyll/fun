// Everything about the Harbourmaster that someone may want to change without reading the fight itself.
import { ARENA } from '../../maps/reach/plan';

export const NAME = 'The Harbourmaster';

/** It lost one ship to the sky and swore that no other would ever leave. */
export const LINES = {
  start: 'No ship leaves this harbour!',
  phase2: 'The wind took one. It will not take another!',
  phase3: 'Stay moored. Stay safe!',
  calm: 'All this time, I was the one holding her down.',
  end: 'Cast off, little ember. Go safely.',
};

/** About a minute and a half in the gear and levels the road here gives. */
export const HEALTH = 9500;
/** Shares of health at which part 2 and part 3 begin. */
export const PARTS = [0.68, 0.34];
/** Damage it takes is multiplied by 100 / (100 + armour). `caught` counts while its chain is stuck on a mooring post. */
export const ARMOUR = { usual: 15, caught: -35 };
/** Health handed back to the hero as each part ends. */
export const MERCY = 30;
/** Item level of what it drops. */
export const REWARD = 9;

export const DAMAGE = { cast: 41, haul: 47, whirl: 41, reel: 37, pinch: 36, stamp: 32, gale: 50, devil: 14 };
export type MoveName = 'cast' | 'whirl' | 'pinch' | 'stamp' | 'gale' | 'devils';

/** What it may do in each part, how often (weights), how fast it plays, and the rest between moves in seconds. */
export const PLAN: { moves: Partial<Record<MoveName, number>>; speed: number; rest: number; /** Seconds between gales. */ gale: number;
  /** Anchor throws in a row. */ casts: number; /** Turns of the anchor: out, in, out. */ turns: number; devils: number }[] = [
  { moves: { cast: 4, whirl: 2, pinch: 3 }, speed: 1, rest: 0.8, gale: Infinity, casts: 1, turns: 1, devils: 0 },
  { moves: { cast: 4, whirl: 2, pinch: 2, devils: 1 }, speed: 1.08, rest: 0.7, gale: 15, casts: 1, turns: 2, devils: 4 },
  { moves: { cast: 4, whirl: 3, pinch: 2, devils: 2 }, speed: 1.18, rest: 0.5, gale: 14, casts: 2, turns: 3, devils: 6 },
];
/** Seconds its chain stays caught on a post. The post is torn out afterwards, but the last one always holds. */
export const CAUGHT = 4.6;

export const PLACE = {
  arena: { x: ARENA.x, z: ARENA.z, r: ARENA.r - 0.5 },
  home: { x: ARENA.x - 4.6, z: ARENA.z - 0.4, heading: 1.2 },
  /** Where it settles once it is freed: under the north rim, facing the camera, clear of the old pier in the west. */
  rested: { x: ARENA.x, z: ARENA.z - 6.6, heading: 0.15 },
  /** Mooring posts, on the diagonals. */
  posts: [0, 1, 2, 3].map((k) => ({ x: ARENA.x + Math.SQRT1_2 * 5.6 * (k % 2 ? -1 : 1), z: ARENA.z + Math.SQRT1_2 * 5.6 * (k < 2 ? -1 : 1) })),
  /** Metres from `home` at which it wakes, and from the arena's middle at which it gives up. */
  wake: 9, leash: 16,
};
