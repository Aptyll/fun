/** Which breakables stand in a group, as words: 'crate', 'stack' (one crate on another), 'barrel', 'jar', 'bowl'. */
export type Clutter = 'crate' | 'stack' | 'barrel' | 'jar' | 'bowl';

export interface ChestSpot {
  /** Remembered once opened, together with the map's id. */
  id: string;
  x: number; z: number; ry: number;
  /** `chest` is a traveller's chest; `coffer` is the bigger strongbox kept for hidden and earned finds. */
  kind: 'chest' | 'coffer';
  /** Stays shut until a puzzle, a boss or anything else calls `unseal(id)`. */
  sealed?: boolean;
  /** How many items come out, and the least rarity of the best one. */
  items?: number; best?: 'magic' | 'rare' | 'legendary';
}

export type Puzzle =
  /** Bells struck in the order of the dots on their posts, one to three. A wrong one starts it over. */
  | { kind: 'bells'; opens: string; at: [x: number, z: number, ry: number][] }
  /** Lanterns that burn for some seconds once struck. All must burn at the same time. */
  | { kind: 'lanterns'; opens: string; at: [x: number, z: number][]; seconds: number };

/** Things to break, open and solve on one map. Positions that land on paving, props or the cliff edge are moved or left out. */
export interface PropPlan {
  /** Groups of breakables: centre, spread in metres, what stands there. */
  clutter: [x: number, z: number, spread: number, what: string][];
  /** Loose rubble that takes a few blows. Good for closing a gap to a hidden corner. */
  rubble: [x: number, z: number, ry: number, size: number][];
  chests: ChestSpot[];
  puzzles: Puzzle[];
}
