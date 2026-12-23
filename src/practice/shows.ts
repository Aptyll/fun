import type { AbilityInfo, Role } from '../hero/forms';
import type { Place } from '../hero/paths';

// What the hero does on the ability screen to show each ability. Distances are metres from the mark, `ahead` along the way he faces and `side` to his left.

export interface Show {
  /** What he does and when: the ability being shown, unless `move` says a plain attack or `role` the ability on another key. `far` is where it is aimed, metres ahead. */
  acts: { at: number; move?: 'attack'; role?: Role; far?: number }[];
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

/** For each key, whatever the class, and for the passives of the Heart. */
export const SHOWS: Record<Place, Show> = {
  around: { acts: [{ at: 0.5 }], targets: RING, length: 2.4 },
  arrive: { acts: [{ at: 0.5, far: 3.4 }], targets: [[3.9, 0.5], [4.4, -0.9], [2.9, -1.3]], length: 2.4, wide: 1.1 },
  ahead: { acts: [{ at: 0.5, far: 5 }], targets: [[2.6, 0.1], [4.4, -0.3], [6.0, 0.35]], length: 2.5, wide: 1.2 },
  guard: { acts: [{ at: 0.5 }], targets: [[1.7, 0.2], [0.3, 1.8], [-0.4, -1.8]], length: 2.8, struck: [0.95] },
  call: { acts: [{ at: 0.4, far: 4.2 }], targets: [[4.2, 0.2], [5.1, -1.2], [3.4, -1.4], [5.0, 1.4]], length: 3.4, wide: 1.25 },
  dodge: { acts: [{ at: 0.5 }], targets: [[2.0, -1.5]], length: 1.9, wide: 1.1 },
  heart: { acts: [{ at: 0.5, move: 'attack' }, { at: 0.95, move: 'attack' }, { at: 1.4, move: 'attack' }], targets: [[1.7, 0.2], [1.2, 1.5]], length: 3.2, struck: [2.3] },
};

/** Where a choice, or an ability that is the second for its key, needs something else to be understood, by its id or move. Only what differs. */
export const SPECIAL: Record<string, Partial<Show>> = {
  sweep: { targets: [[1.9, 0.3], [0.6, 3.6], [-0.2, -1.95], [-3.4, 0.9], [3.6, -1.6]], wide: 1.2 },
  unbroken: { length: 3.6 },
  watchfire: { acts: [{ at: 0.5 }, { at: 1.3, move: 'attack' }, { at: 1.7, move: 'attack' }, { at: 2.1, move: 'attack' }], targets: [[1.9, -0.4], [2.7, 1.5], [-0.4, 2.2], [0.4, -2.1]], length: 3.8, wide: 1.15 },
  twin: { targets: [[1.6, 0.3], [0.9, 3.4], [0.9, -3.4], [-0.9, 1.6]], wide: 1.3 },
  homefire: { acts: [{ at: 0.5 }, { at: 1.3, move: 'attack' }, { at: 2.7 }], walk: [1.9, 2.6, -0.9], targets: [[2.0, -0.4], [-0.7, 0.95], [-0.2, -1.1]], length: 4, wide: 1.35 },
  hearth: { length: 5 },
  twice: { acts: [{ at: 0.5, far: 2.8 }, { at: 1.55, far: 2.8 }], targets: [[3.2, 0.7], [2.9, -1.0], [6.3, 0.3], [6.0, -1.3]], length: 3.4, wide: 1.25 },
  fan: { targets: [[4.6, 0.1], [4.4, 1.9], [4.4, -1.9], [2.6, 0]] },
  homing: { length: 3.2 },
  mend: { struck: [0.85, 1.05] },
  carry: { length: 3.6, walk: [0.7, 1.7, 0.9], struck: [1.5], targets: [[2.6, 1.2], [3.2, -1.1], [0.3, 1.8]], wide: 1.1 },
  shower: { length: 4, targets: [[4.2, 0.2], [6.2, -1.4], [3.0, -1.9], [5.0, 2.2], [2.6, 1.6]], wide: 1.35 },
  draw: { targets: [[4.2, 2.6], [6.4, -1.0], [2.6, -1.8], [6.0, 1.6]], wide: 1.3 },
  charge: { targets: [[1.4, 0.15], [2.3, -0.2]] },
  'touch.marked': { acts: [{ at: 0.5 }, { at: 1.5, move: 'attack' }, { at: 1.95, move: 'attack' }, { at: 2.4, move: 'attack' }], length: 3.6 },
  // the Heart
  'heart.rhythm': { acts: [{ at: 0.4, move: 'attack' }, { at: 0.85, move: 'attack' }, { at: 1.3, move: 'attack' }, { at: 2.1, role: 'around' }], length: 3.6, struck: [] },
  'heart.closecall': { acts: [{ at: 0.5, role: 'dodge' }, { at: 1.4, role: 'around' }], targets: [[1.2, 1.0], [3.6, -1.2]], length: 2.9, struck: [0.62] },
  'heart.overflow': { acts: [{ at: 0.5, role: 'around' }], targets: RING, length: 2.8, struck: [] },
  'heart.rooted': { acts: [{ at: 1.2, move: 'attack' }, { at: 1.65, move: 'attack' }], struck: [1.3], length: 3 },
  'heart.momentum': { acts: [{ at: 1.7, move: 'attack' }], targets: [[5.9, 0.1]], walk: [0.2, 1.7, 0.6], struck: [], length: 3.1, wide: 1.3 },
  'heart.thick': { acts: [{ at: 0.5, role: 'around' }, { at: 1.7, move: 'attack' }], targets: RING, struck: [], length: 3 },
  escape: { struck: [0.62], targets: [[1.2, 1.0]] },
};

const AGAIN = 1.4; // seconds between two uses in a row

/** The scene for an ability with this shape, looking at `choice` if there is one. */
export function showOf(place: Place, a?: AbilityInfo, shape?: string, choice?: string): Show {
  const ids = [a?.move, ...(choice === 'mastery.both' ? a!.forms.map((f) => f.id) : [shape]), choice], parts = ids.flatMap((id) => (id && SPECIAL[id]) || []), show: Show = Object.assign({}, SHOWS[place], ...parts);
  show.length = Math.max(show.length, ...parts.map((p) => p.length ?? 0));
  if (choice === 'mastery.twice') { show.acts = [...show.acts, ...show.acts.map((o) => ({ ...o, at: o.at + AGAIN }))]; show.length += AGAIN; }
  return show;
}
