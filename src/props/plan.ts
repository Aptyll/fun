import { smooth } from '../world/layout';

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
  | { kind: 'lanterns'; opens: string; at: [x: number, z: number][]; seconds: number }
  /** The chest stands frozen in a block of ice that takes this many blows. `at` is where to stand for them. */
  | { kind: 'ice'; opens: string; at: [x: number, z: number][]; blows: number }
  /** Shy night flowers. Each opens while the hero stands still beside it. Blows nearby shut the ones that are not fully open yet. */
  | { kind: 'moonflowers'; opens: string; at: [x: number, z: number][] }
  /** Light from a shining crystal at `from`, led on by crystals that turn a sixth of the way round when struck. `turns` is how many strikes each is away from right. */
  | { kind: 'beam'; opens: string; from: [x: number, z: number]; at: [x: number, z: number][]; turns: number[] }
  /** A small whirlwind that runs along `at` once the hero steps up to it, and gives up if left behind. Its last point should be at the chest. */
  | { kind: 'whirl'; opens: string; at: [x: number, z: number][] };

/** Things to break, open and solve on one map. Positions that land on paving, props or the cliff edge are moved or left out. */
export interface PropPlan {
  /** Groups of breakables: centre, spread in metres, what stands there. */
  clutter: [x: number, z: number, spread: number, what: string][];
  /** False where breakables must not stand, such as under water. */
  dry?(x: number, z: number): boolean;
  /** Loose rubble that takes a few blows. Good for closing a gap to a hidden corner. */
  rubble: [x: number, z: number, ry: number, size: number][];
  chests: ChestSpot[];
  puzzles: Puzzle[];
}

/** 1 on trampled ground around chests and the parts of puzzles, fading to 0. Use it to keep grass and shrubs from hiding them. */
export function around(plan: PropPlan): (x: number, z: number) => number {
  const spots = [
    ...plan.chests.map((c) => [c.x + Math.sin(c.ry) * 0.5, c.z + Math.cos(c.ry) * 0.5, 1.8]),
    ...plan.puzzles.flatMap((p) => [...p.at, ...(p.kind === 'beam' ? [p.from] : [])].map(([x, z]) => [x, z + 0.2, 1.1])),
  ];
  return (x, z) => Math.max(0, ...spots.map(([a, b, r]) => 1 - smooth(r * 0.6, r, Math.hypot(x - a, z - b))));
}
