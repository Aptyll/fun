// Everything about the Bellwether that someone may want to change without reading the fight itself.
import { FIGHT_ICE } from '../../maps/bellfrost/plan';

export const NAME = 'The Bellwether';

/** It has no words. These are for the player, and tell what to listen and look for. */
export const LINES = {
  start: 'Its bell is choked with ice. It cannot find the way.',
  phase2: 'It walks in circles, and the snow walks with it.',
  phase3: 'So long lost. Let it hear its bell.',
  calm: 'There. It knows that sound.',
};

export const HEALTH = 7000;
/** Shares of health at which part 2 and part 3 begin. */
export const PARTS = [0.67, 0.34];
/** Damage it takes is multiplied by 100 / (100 + armour). `wool` softens blows, `open` counts while it listens to its own bell. */
export const ARMOUR = { wool: 15, open: -37 };
/** Health handed back to the hero as each part ends, and when its bell rings. */
export const MERCY = { part: 20, bell: 4 };
/** Share of its full health it loses for good each time the hero falls to it, and the most that adds up to. */
export const WORN = { each: 0.1, most: 0.3 };

/** Item level of what it drops. */
export const REWARD = 4;

export const DAMAGE = { butt: 34, pounce: 38, kick: 27, run: 38, snowball: 20, crack: 24 };
/** Seconds at least between kicks at someone behind it. */
export const KICK = 5;
export type MoveName = 'butt' | 'pounce' | 'kick' | 'run' | 'flock' | 'storm';

/** What it may do in each part, how often (weights), how fast it plays, and the rest between moves in seconds. */
export const PLAN: { moves: Partial<Record<MoveName, number>>; speed: number; rest: number; /** Runs over the lake, one after another. */ runs: number; /** Rows of snowballs. */ rows: number;
  /** Places where the ice gives way after a leap. */ cracks: number; /** Seconds between snowstorms. */ storm: number }[] = [
  { moves: { butt: 3, pounce: 2, run: 2, flock: 1 }, speed: 1, rest: 0.8, runs: 1, rows: 1, cracks: 2, storm: Infinity },
  { moves: { butt: 3, pounce: 2, run: 2, flock: 2 }, speed: 1.1, rest: 0.55, runs: 2, rows: 2, cracks: 3, storm: 26 },
  { moves: { butt: 3, pounce: 2, run: 2, flock: 2 }, speed: 1.2, rest: 0.35, runs: 3, rows: 3, cracks: 4, storm: 22 },
];

/** Metres a second: circling the hero, and on a run. The hero runs at 5.6. */
export const PACE = { trot: 3.3, run: 14 };
export const SNOWBALL = { radius: 0.72, apart: 1.55, /** Balls to each side of the middle. */ side: 6, speed: 5.6, /** Seconds they rumble in place first. */ wait: 0.95, /** Seconds between rows. */ every: 1.75 };
/** Ice that breaks: seconds it creaks first, its size, and how long the water stays open. */
export const HOLE = { creak: 1.15, radius: 1.35, open: 8, most: 6 };
/** Runs out of one snowstorm, and how far one can see in it. */
export const STORM = { runs: 3, sight: 4.4 };
/** Blows on the bell until its ice is off, metres from the bell that count, and how long it listens then. */
export const BELL = { crust: 3, reach: 2.5, listen: 5 };

export const PLACE = {
  arena: FIGHT_ICE,
  home: { x: 1.4, z: -4.9, heading: 0.35 },
  /** Metres from `home` at which it wakes, and from the arena's middle at which it gives up. The road over the lake passes further off than `wake`. */
  wake: 4.9, leash: 14.5,
};
