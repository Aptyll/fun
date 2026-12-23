// When the stars of a storm fall and where: numbers and geometry only, so tests can play a whole storm in an instant.

export interface Spot { x: number; z: number }
/** A star on its way. `lands` is in the storm's own seconds. */
export interface Falling extends Spot { r: number; lands: number }

export const STORM = {
  /** Metres from its middle in which stars land, and over which its light fades into the usual one beyond that. */
  wide: 22, edge: 16,
  /** Metres it rolls over the land while it lasts. */
  rolls: 24,
  /** Seconds: the light turns; three swells of stars with a rest after each; the great star; the last starlight fades and the light comes back. */
  turn: 8, swells: [[9, 25], [31, 46], [52, 66]] as [number, number][], great: 71, ends: 90, home: 7,
  /** Seconds between two figures, early in a swell and late, from the first swell to the last. */
  pause: [[2.9, 2.2], [2.5, 1.8], [2.2, 1.45]] as [number, number][],
  /** Seconds a landing place is marked before the star is there. No star ever shows less. */
  warns: 1.4, warnsGreat: 2.8,
  radius: 1.75, radiusGreat: 5,
  /** Share of full health a star takes from the hero, before armour, and from an enemy. */
  harm: 0.2, harmGreat: 0.42, harmFoe: 0.3,
  /** Seconds starlight stays on the ground, and from which distance the hero gathers it. */
  stays: 9, reach: 1.25,
  /** What one piece gives: embers, and a share of full health. */
  embers: 2, mends: 0.03,
  /** Pieces that make the parting gift magic, rare, or legendary. */
  gifts: { magic: 5, rare: 14, legendary: 30 },
};

/** Ways stars come at the hero. Each gives landing places around (0, 0) and seconds after the first. */
export type Figure = (r: () => number, going: Spot) => (Spot & { after: number })[];

const turn = (x: number, z: number, a: number) => ({ x: x * Math.cos(a) + z * Math.sin(a), z: z * Math.cos(a) - x * Math.sin(a) });
export const FIGURES: Record<string, Figure> = {
  /** Steps after the hero: each one lands where they would be by then. Keep moving, and turn. */
  chase: (_r, g) => [0, 1, 2, 3].map((i) => ({ x: g.x * i * 0.45, z: g.z * i * 0.45, after: i * 0.42 })),
  /** A line with a gap in it rolls across. */
  row: (r) => {
    const a = r() * 6.283, gap = 1 + Math.floor(r() * 4);
    return [0, 1, 2, 3, 4, 5].filter((i) => i !== gap).map((i) => ({ ...turn((i - 2.5) * 3.1, (r() - 0.5) * 0.8, a), after: i * 0.13 }));
  },
  /** A ring closes with one side open, and then the middle falls. */
  ring: (r) => {
    const a = r() * 6.283;
    return [...[0, 1, 2, 3, 4].map((i) => ({ ...turn(0, 4.7, a + (i * 6.283) / 6.6), after: i * 0.1 })), { x: 0, z: 0, after: 1.0 }];
  },
  /** A handful at once, with room between them. */
  handful: (r) => {
    const a = r() * 6.283;
    return [0, 1, 2, 3, 4].map((i) => ({ ...turn(0, i ? 3.4 + 2.2 * r() : 0.6, a + i * 2.4), after: r() * 0.7 }));
  },
};

/** Something the hero must be able to do within a star's warning: step this far. Walking covers three times as much. */
const STEP = 3.6, ROOM = 0.5, TOGETHER = 0.55;
/** True if someone at `me` still has a free place to stand close by when `next` lands, with everything else that lands around that moment. */
export function leavesRoom(me: Spot, next: Falling, others: readonly Falling[], stands: (x: number, z: number) => boolean): boolean {
  const near = [next, ...others.filter((o) => Math.abs(o.lands - next.lands) < TOGETHER)].filter((o) => Math.hypot(o.x - me.x, o.z - me.z) < o.r + STEP + ROOM);
  const free = (x: number, z: number) => near.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + ROOM);
  if (free(me.x, me.z)) return true;
  for (const d of [1.2, 2.4, STEP]) for (let i = 0; i < 12; i++) {
    const x = me.x + Math.sin(i * 0.5236) * d, z = me.z + Math.cos(i * 0.5236) * d;
    if (free(x, z) && stands(x, z)) return true;
  }
  return false;
}

const { min, max } = Math;
export const ramp = (a: number, b: number, v: number) => { const k = min(1, max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
/** How much of the storm there is `t` seconds in, 0 to 1. */
export const strength = (t: number) => ramp(0, STORM.turn, t) * (1 - ramp(STORM.ends - STORM.home, STORM.ends, t));
/** The swell playing at `t` and how far it is, or null in a rest. */
export function swellAt(t: number): { n: number; k: number } | null {
  const n = STORM.swells.findIndex(([a, b]) => t >= a && t < b);
  return n < 0 ? null : { n, k: (t - STORM.swells[n][0]) / (STORM.swells[n][1] - STORM.swells[n][0]) };
}
