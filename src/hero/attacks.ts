import { CLASS_ATTACKS, CLASS_TEMPO, CLASS_WAIT } from '../classes/moves';
import type { Move } from './moves';
import { STYLE_ATTACKS } from './styles';

export interface Attack {
  /** Times the hero's damage. */
  damage: number;
  /** Covered area: `reach` metres around a point `ahead` metres in front, `arc` radians to each side of straight ahead. */
  reach: number; ahead: number; arc: number;
  /** Speed given to what it hits, in m/s, and how heavy it lands (1.5 and up is heavy). */
  push: number; power: number;
  /** Which way the edge sweeps past the target: 1 or -1. Left out for blows from above. */
  across?: 1 | -1;
  /** Furthest enemy it turns toward (4 unless given), or false to keep facing the same way. */
  range?: number; turns?: false;
  /** It comes down exactly where the player points, so no enemy near that line draws it away. */
  placed?: true;
  /** Shot from afar: with a given aim it only turns toward whoever is almost on that line. */
  aimed?: true;
  /** Metres it may step in to reach that enemy. */
  step?: number;
  /** Share of his walking speed he keeps meanwhile, when his legs are free to walk (0.85 unless given). A move that plants his feet keeps it until it lands (nothing unless given). */
  pace?: number;
  /** Heavy blows do not break it before it has landed. They still hurt. */
  firm?: true;
  /** No flash on each target, because the attack lights up the whole place by itself. */
  quiet?: true;
  /** It ends a chain, so powers that wait for the last blow answer to it. */
  closes?: true;
  /** Size of the crack in the ground, where the clip has an impact (1 unless given). */
  crack?: number;
}

/** What each attacking move does to whatever it reaches. When it lands is in moves.ts. */
export const ATTACKS: Partial<Record<Move, Attack>> = {
  slash: { damage: 1, reach: 2.4, ahead: 0, arc: 1.25, push: 3, power: 1, across: 1, step: 1.3 },
  backslash: { damage: 1.1, reach: 2.4, ahead: 0, arc: 1.25, push: 3.5, power: 1.1, across: -1, step: 1.3 },
  slam: { damage: 2, reach: 1.7, ahead: 1.6, arc: Math.PI, push: 7, power: 1.7, step: 0.8, pace: 0.6, closes: true },
  whirl: { damage: 1.3, reach: 2.8, ahead: 0, arc: Math.PI, push: 4, power: 1.25, across: 1, turns: false },
  leap: { damage: 2.6, reach: 2.4, ahead: 1.2, arc: Math.PI, push: 9, power: 1.9, range: 7 },
  wave: { damage: 1.6, reach: 1.1, ahead: 0, arc: Math.PI, push: 5, power: 1.3, range: 9 },
  star: { damage: 4.2, reach: 3.2, ahead: 0, arc: Math.PI, push: 8, power: 2.2, range: 11, placed: true }, // the ember guard deals its own, in emberguard.ts
  watchfire: { damage: 1.1, reach: 3.4, ahead: 0, arc: Math.PI, push: 3, power: 1.2, turns: false }, // as it is set down; what it does later is in watchfire.ts
  ...STYLE_ATTACKS,
  ...CLASS_ATTACKS,
};
/** Whether a move, as fight events name it, is the last blow of a chain. */
export const closes = (move: string) => !!ATTACKS[move as Move]?.closes;

/** Seconds before an ability can be used again. The dodge has its own number in the stats. */
export const WAIT: Partial<Record<Move, number>> = { whirl: 4, wave: 5, leap: 7, guard: 9, star: 14, watchfire: 8, ...CLASS_WAIT };

/** How fast each move plays compared with its keyframes. Quick wind-ups make a press feel answered. */
export const TEMPO: Partial<Record<Move, number>> = { slash: 1.35, backslash: 1.35, slam: 1.6, reap: 1.2, fell: 1.2, whirl: 1.2, wave: 1.2, leap: 1.1, roll: 1.1, ...CLASS_TEMPO };

/** Part of the leap spent off the ground, in clip seconds, and the shortest and longest leap in metres. `own` is what the keyframes travel. */
export const AIRBORNE: [number, number] = [0.15, 0.52];
export const LEAP = { min: 1.6, max: 6.5, own: 1.12 };
