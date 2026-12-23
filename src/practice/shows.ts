import type { Move } from '../hero/moves';
import type { Role } from '../hero/forms';

// What the hero does on the ability screen to show each ability. Distances are metres from the mark, `ahead` along the way he faces and `side` to his left.

export interface Show {
  /** What he does and when: `far` is where it is aimed, metres ahead. */
  acts: { at: number; move: Move | 'attack'; far?: number }[];
  /** Where the straw targets stand: [ahead, side]. */
  targets: [number, number][];
  /** Seconds until he walks back to the mark and starts over. */
  length: number;
  /** When a target strikes at him. */
  struck?: number[];
  /** From when to when he walks on, and how fast (1 is a run). */
  walk?: [number, number, number];
  /** How much more room the camera leaves: 1 is close up. */
  wide?: number;
}

const RING: Show['targets'] = [[1.9, 0.3], [0.5, 1.9], [-0.2, -1.95], [-1.8, 0.7]];

/** For each role, whatever the class. */
export const SHOWS: Record<Role, Show> = {
  around: { acts: [{ at: 0.5, move: 'whirl' }], targets: RING, length: 2.4 },
  arrive: { acts: [{ at: 0.5, move: 'leap', far: 3.4 }], targets: [[3.9, 0.5], [4.4, -0.9], [2.9, -1.3]], length: 2.4, wide: 1.1 },
  ahead: { acts: [{ at: 0.5, move: 'wave', far: 5 }], targets: [[2.6, 0.1], [4.4, -0.3], [6.0, 0.35]], length: 2.5, wide: 1.2 },
  guard: { acts: [{ at: 0.5, move: 'guard' }], targets: [[1.7, 0.2], [0.3, 1.8], [-0.4, -1.8]], length: 2.8, struck: [0.95] },
  call: { acts: [{ at: 0.4, move: 'star', far: 4.2 }], targets: [[4.2, 0.2], [5.1, -1.2], [3.4, -1.4], [5.0, 1.4]], length: 3.4, wide: 1.25 },
  dodge: { acts: [{ at: 0.5, move: 'roll' }], targets: [[2.0, -1.5]], length: 1.9, wide: 1.1 },
};

/** Where one choice needs something else to be understood, by its id. Only what differs. */
export const SPECIAL: Record<string, Partial<Show>> = {
  sweep: { targets: [[1.9, 0.3], [0.6, 3.6], [-0.2, -1.95], [-3.4, 0.9], [3.6, -1.6]], wide: 1.2 },
  unbroken: { length: 3.6 },
  hearth: { length: 5 },
  twice: { acts: [{ at: 0.5, move: 'leap', far: 2.8 }, { at: 1.55, move: 'leap', far: 2.8 }], targets: [[3.2, 0.7], [2.9, -1.0], [6.3, 0.3], [6.0, -1.3]], length: 3.4, wide: 1.25 },
  fan: { targets: [[4.6, 0.1], [4.4, 1.9], [4.4, -1.9], [2.6, 0]] },
  homing: { length: 3.2 },
  mend: { struck: [0.85, 1.05] },
  carry: { length: 3.6, walk: [0.7, 1.7, 0.9], struck: [1.5], targets: [[2.6, 1.2], [3.2, -1.1], [0.3, 1.8]], wide: 1.1 },
  shower: { length: 4, targets: [[4.2, 0.2], [6.2, -1.4], [3.0, -1.9], [5.0, 2.2], [2.6, 1.6]], wide: 1.35 },
  draw: { targets: [[4.2, 2.6], [6.4, -1.0], [2.6, -1.8], [6.0, 1.6]], wide: 1.3 },
  charge: { targets: [[1.4, 0.15], [2.3, -0.2]] },
  escape: { struck: [0.62], targets: [[1.2, 1.0]] },
};

export const showOf = (role: Role, choice?: string): Show => ({ ...SHOWS[role], ...(choice ? SPECIAL[choice] : undefined) });
