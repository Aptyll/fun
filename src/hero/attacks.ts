import type { Move } from './moves';

export interface Attack {
  /** Times the hero's damage. */
  damage: number;
  /** Covered area: `reach` metres around a point `ahead` metres in front, `arc` radians to each side of straight ahead. */
  reach: number; ahead: number; arc: number;
  /** Speed given to what it hits, in m/s, and how heavy it lands (1.5 and up is heavy). */
  push: number; power: number;
  /** Which way the edge sweeps past the target: 1 or -1. Left out for blows from above. */
  across?: 1 | -1;
}

/** What each attacking move does to whatever it reaches. When it lands is in moves.ts. */
export const ATTACKS: Partial<Record<Move, Attack>> = {
  slash: { damage: 1, reach: 2.4, ahead: 0, arc: 1.25, push: 3, power: 1, across: 1 },
  backslash: { damage: 1.1, reach: 2.4, ahead: 0, arc: 1.25, push: 3.5, power: 1.1, across: -1 },
  slam: { damage: 2, reach: 1.7, ahead: 1.6, arc: Math.PI, push: 7, power: 1.7 },
  whirl: { damage: 1.1, reach: 2.7, ahead: 0, arc: Math.PI, push: 4, power: 1.25, across: 1 },
};
