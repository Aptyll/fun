import type { ChestSpot } from '../../props/plan';
import { fbm2, type Ledge, noise2, type P2, rimDist, smooth } from '../../world/layout';
import type { SunPool } from '../../world/light';
import type { Hidden } from '../map';

/**
 * The Gate Behind the Water: a wet shelf six metres below the drowned lawn, between its two falls. The stepping stones on the lawn lead to
 * the stair. One chest stands in the open for whoever turns back; the better one waits inside a round gate behind the falling water.
 */
export const LOWER = -1, FLOOR = LOWER - 6, HEAD = { x: -5.4, z: 21.3 }, RUN = 9.25;
/** The round gate, and the way it and the cliff behind it face. */
export const GATE = { x: 1.1, z: 21.8, turn: 0.38, s: 0.9 }, NX = Math.sin(GATE.turn), NZ = Math.cos(GATE.turn);
/** Metres to the side of the gate's middle, and metres in front of it, to a place in the world. */
export const by = (side: number, front: number): P2 => [GATE.x + NZ * side + NX * front, GATE.z - NX * side + NZ * front];
/** Where the water leaves the lawn, and how far out it lands. */
export const FALL = { x: 0.04, z: 18.4, heading: 0.3, w: 3.0, out: 6.3 };
export const BASIN = { x: 2.2, z: 25.1 }, STREAM: P2[] = [[2.0, 24.4], [3.0, 27.2], [4.4, 30.6]], LEVEL = FLOOR - 0.12, BRINK = { x: 4.4, z: 30.3 };

export const down = (z: number) => Math.min(1, Math.max(0, (z - HEAD.z) / RUN));
/** 0 on dry ground to 1 at the full depth of the basin and its stream. */
export function bed(x: number, z: number) {
  const n = noise2(x * 0.8, z * 0.8, 601) - 0.5;
  let d = Infinity;
  for (let i = 1; i < STREAM.length; i++) {
    const [ax, az] = STREAM[i - 1], ux = STREAM[i][0] - ax, uz = STREAM[i][1] - az, t = Math.min(1, Math.max(0, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)));
    d = Math.min(d, Math.hypot(x - ax - ux * t, z - az - uz * t));
  }
  return Math.max(smooth(1.5, 0.5, d + n * 0.6), smooth(1.25, 0.7, Math.hypot((x - BASIN.x) / 3.3, (z - BASIN.z) / 2.0) + n * 0.25));
}

export const SHELF: Ledge = {
  outline: [
    [-7.7, 19.4], [-5.4, 19.0], [-3.1, 19.4], [-3.1, 21.6], [-1.6, 20.6], [0.4, 19.7], [3.2, 18.6], [6.0, 17.6], [9.0, 18.0], [11.0, 20.8], [10.8, 25.0], [8.8, 28.4],
    [6.2, 30.2], [4.4, 30.8], [2.4, 30.6], [-0.6, 31.6], [-4.2, 33.6], [-7.8, 33.2], [-8.6, 30.6], [-7.7, 26.4], [-7.7, 22],
  ],
  floor(x, z, h) {
    if (x < -2.9 && z < HEAD.z) return h;
    if (x < -2.9 && z < HEAD.z + RUN) return LOWER - 6 * down(z) - 0.12 * smooth(0, 0.05, down(z)) * smooth(1, 0.97, down(z));
    return FLOOR + (fbm2(x * 0.3, z * 0.3, 602) - 0.5) * 0.2 - bed(x, z) * 0.46;
  },
  under: (x, z) => (x < -2.8 && x > -8.4 && z > HEAD.z - 0.2 && z < HEAD.z + RUN + 0.3 ? 0.4 + 1.6 * smooth(1.5, 2.0, Math.abs(x - HEAD.x)) : 0),
};
/** 1 at the head of the stair, where the lawn must be level and clear, 0 from a few metres away. */
export const shelfHead = (x: number, z: number) => smooth(3.6, 1.9, Math.hypot(x - HEAD.x, (z - HEAD.z) * 0.8));
/** On the shelf, the stair left out. */
export const onShelf = (x: number, z: number) => z > 18 && x > -9 && x < 12 && rimDist(x, z) < -0.4 && !(x < -2.9 && z < HEAD.z + RUN + 0.2);

const [cx, cz] = by(0, -1.35);
export const SHELF_CHESTS: ChestSpot[] = [
  { id: 'shelf', kind: 'chest', x: 8.6, z: 22.4, ry: -0.5 },
  { id: 'moongate', kind: 'coffer', x: cx, z: cz, ry: GATE.turn, items: 3, best: 'rare' },
];
export const SHELF_FOUND: Hidden = { id: 'moonwater/gate', at: by(0, 0.2), r: 1.6 };
/** The moonlight map is read where the light would meet height 0, so pools for low ground sit to the side. */
const moon = (x: number, z: number, r: number, k: number): SunPool => [x + FLOOR * 0.632, z + FLOOR * 0.232, r, k];
export const SHELF_MOON: SunPool[] = [[HEAD.x, 19, 2.4, 0.85], moon(-5.4, 26, 3, 0.8), moon(-3.4, 30, 3.2, 0.95), moon(2.4, 26, 4.2, 1), moon(8.4, 23.4, 3.2, 0.9), moon(6.8, 27.6, 2.8, 0.8)];
