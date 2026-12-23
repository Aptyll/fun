import * as THREE from 'three';
import type { CanyonPlan } from '../../world/canyon';
import type { Lamp } from '../../world/dress';
import { edgeDist, noise2, smooth, type Layout } from '../../world/layout';
import type { GlowPool, SunPool } from '../../world/light';

/** The oldest tree stands in a spring at the heart of the cave. */
export const ELDER = { x: -8.5, z: -4.5, pool: 4.6 };
/** Open ground in the honey grotto for the last fight (src/boss/snuffer). Nothing solid stands inside it. The crown of crystal behind it is in crown.ts. */
export const ARENA = { x: -49.5, z: -1, r: 9 };
/** Lamps on its edge that the fight puts out and the hero lights again. */
export const FIGHT_LAMPS: [number, number][] = [[-42.9, -4.6], [-49.0, 6.6], [-56.3, -4.6]];
/** Water level of the spring. */
export const WATER = -0.62;

const ring = (r: number): [number, number][] => Array.from({ length: 17 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2 + 0.5;
  return [ELDER.x + Math.cos(a) * r, ELDER.z + Math.sin(a) * r];
});

/** Two chambers joined by a neck of rock, with a glowing gulf cutting in from the north between them. */
export const LAYOUT: Layout = {
  outline: [
    [-57, -14], [-47, -19], [-38, -16], [-34.5, -7], [-30, 0.2], [-25.5, -5], [-23, -14], [-14, -20.5], [-3, -21], [6, -17.5], [11.5, -10], [14.6, -3],
    [15, 3], [13.6, 8.2], [9.6, 11.2], [4, 15.5], [-6, 19], [-17, 17], [-24, 11.5], [-29, 8], [-35, 8.6], [-39, 14], [-46, 19], [-55, 17], [-61, 9], [-62, -3],
  ],
  teleporter: [9.4, 5.4],
  plazas: [{ x: ARENA.x, z: ARENA.z, r: 7.4 }],
  paths: [
    { w: 1.7, pts: ring(7.6) },
    { w: 2.3, pts: [[9.4, 5.4], [4.5, 4.4], [0.5, 1.6], [-2.2, -0.6]] },
    { w: 2.0, pts: [[-14.6, 0.2], [-19.5, 3.6], [-26, 4.2], [-32, 4.3], [-38, 3.4], [-44, 1.0], [-49, 0.2]] },
    { w: 1.5, pts: [[-44, 1], [-47, 6.5], [-50.5, 10.5]] },
    { w: 1.5, pts: [[-6.6, 2.9], [-7, 8], [-10, 12.6]] },
  ],
  relief(x, z, off) {
    const d = Math.hypot(x - ELDER.x, z - ELDER.z);
    // a bowl for the spring, and banks that climb toward the walls
    const shore = ELDER.pool + 0.7 * Math.sin(Math.atan2(z - ELDER.z, x - ELDER.x) * 3 + 1) * 0.5 + (noise2(x * 0.7, z * 0.7, 23) - 0.5) * 1.1;
    return -1.05 * smooth(shore + 0.6, shore - 1.3, d) + off * 0.75 * smooth(6, 0.5, edgeDist(x, z)) * smooth(-4, -12, z);
  },
};

/** Somebody hung lamps to mark the safe way through. */
export const LAMPS: Lamp[] = [[1.6, 5.2, 0.9], [-20.6, 1.0, 2.2], [-35.8, 1.7, 5.6], [-40.6, 5.2, 2.6]];

/** Pale daylight falls through a few cracks overhead. */
export const SUN_POOLS: SunPool[] = [
  [-8.5, -4.5, 5.6, 1], [6.8, 3.2, 3.0, 0.8], [-1.0, 1.0, 2.0, 0.6], [2.4, -12.0, 2.8, 0.75], [-18.4, 4.0, 2.4, 0.75], [-30.0, 4.4, 3.2, 0.95], [-24.6, 4.2, 2.4, 0.8], [-36.0, 4.0, 2.4, 0.8],
  [-9.0, 12.6, 3.2, 0.9], [-41.5, 2.6, 2.6, 0.7], [ARENA.x, ARENA.z, 7.6, 0.38], [-49.5, -13.5, 6.0, 0.8], [-50.6, 10.6, 2.8, 0.75], [-18, -13, 2.6, 0.7],
  [-4.4, 1.8, 2.6, 0.8], [-13.0, 2.0, 2.8, 0.8], [2.0, 4.6, 2.2, 0.75], [-1.2, -5.4, 2.6, 0.7], [-16.2, -5.4, 2.4, 0.7], [-7.4, 7.6, 2.0, 0.7],
  // ledges on the walls behind
  [-6.0, -21.4, 3.6, 0.8], [5.4, -18.2, 3.0, 0.75], [-20.4, -16.6, 3.0, 0.75], [12.4, -11.0, 2.8, 0.75], [-41.0, -17.6, 3.0, 0.7], [-27.4, -11.5, 4.4, 0.85],
];

export interface TreeSpot { k: 'glassA' | 'glassB' | 'glassC'; x: number; z: number; s: number; ry: number }
export const TREES: TreeSpot[] = [
  { k: 'glassA', x: 0.4, z: -9.2, s: 1.0, ry: 0.6 }, { k: 'glassB', x: 4.6, z: -5.2, s: 1.05, ry: 2.1 }, { k: 'glassC', x: 9.8, z: -4.4, s: 1.1, ry: 0.4 },
  { k: 'glassA', x: -17.0, z: -9.6, s: 1.05, ry: 3.4 }, { k: 'glassB', x: -9.6, z: -16.0, s: 1.1, ry: 4.4 }, { k: 'glassC', x: -20.2, z: -4.2, s: 1.0, ry: 5.0 },
  { k: 'glassB', x: -1.4, z: 9.4, s: 1.0, ry: 1.2 }, { k: 'glassA', x: -15.6, z: 10.4, s: 0.95, ry: 2.6 }, { k: 'glassC', x: 3.6, z: 10.6, s: 1.05, ry: 3.0 }, { k: 'glassC', x: -4.0, z: 15.4, s: 1.1, ry: 0.2 },
  { k: 'glassA', x: -42.0, z: -8.4, s: 1.1, ry: 1.5 }, { k: 'glassA', x: -58.2, z: 5.4, s: 1.0, ry: 0.2 }, { k: 'glassB', x: -43.4, z: 12.6, s: 1.0, ry: 4.0 },
  { k: 'glassC', x: -38.2, z: -1.4, s: 1.0, ry: 2.4 }, { k: 'glassC', x: -53.6, z: 13.2, s: 1.1, ry: 1.0 },
];

export interface CapSpot { k: 'giant0' | 'giant1' | 'giant2' | 'giant3'; x: number; z: number; s: number; ry: number }
export const CAPS: CapSpot[] = [
  { k: 'giant0', x: 3.0, z: -1.8, s: 0.9, ry: 0.4 }, { k: 'giant3', x: 4.8, z: -0.4, s: 0.8, ry: 2.4 },
  { k: 'giant1', x: -3.2, z: -14.2, s: 1.1, ry: 1.2 }, { k: 'giant1', x: -5.2, z: -15.6, s: 0.8, ry: 3.2 }, { k: 'giant2', x: 7.2, z: -10.6, s: 1.1, ry: 0.4 },
  { k: 'giant2', x: -19.4, z: 8.4, s: 1.05, ry: 1.8 }, { k: 'giant3', x: -13.6, z: 6.6, s: 1.0, ry: 0.9 }, { k: 'giant0', x: -10.6, z: 16.0, s: 1.0, ry: 5.2 },
  { k: 'giant1', x: 1.6, z: 13.0, s: 0.9, ry: 0.5 }, { k: 'giant2', x: -21.0, z: -12.6, s: 0.95, ry: 2.6 },
  // the far grotto is honey-lit
  { k: 'giant0', x: -57.6, z: 10.2, s: 1.15, ry: 0.9 }, { k: 'giant0', x: -59.8, z: -2.4, s: 1.0, ry: 2.2 }, { k: 'giant3', x: -46.4, z: 9.8, s: 1.05, ry: 4.2 },
  { k: 'giant1', x: -40.4, z: 9.4, s: 0.95, ry: 1.4 }, { k: 'giant1', x: -37.4, z: -10.2, s: 1.0, ry: 0.4 },
];

export interface Gem { x: number; z: number; s: number; ry: number; v: number }
/** Crystal clusters on the ground. */
export const GEMS: Gem[] = [
  { x: -12.4, z: -8.6, s: 0.8, ry: 0.5, v: 0 }, { x: -5.2, z: -8.8, s: 0.95, ry: 2.5, v: 1 }, { x: -12.0, z: -0.6, s: 0.6, ry: 4.0, v: 2 }, { x: 5.6, z: 8.8, s: 1.0, ry: 1.0, v: 1 }, { x: 12.6, z: -0.4, s: 1.3, ry: 5.2, v: 0 },
  { x: -24.2, z: 0.8, s: 1.1, ry: 2.8, v: 0 }, { x: -25.4, z: 8.0, s: 0.95, ry: 0.4, v: 2 }, { x: -35.2, z: 0.4, s: 1.15, ry: 1.4, v: 1 }, { x: -1.0, z: -17.6, s: 1.5, ry: 0, v: 0 }, { x: -14.2, z: -17.6, s: 1.3, ry: 1.7, v: 1 },
  { x: 9.6, z: -8.6, s: 1.1, ry: 3.3, v: 2 }, { x: -20.8, z: 13.2, s: 1.2, ry: 0.7, v: 1 }, { x: -59.8, z: 1.4, s: 1.3, ry: 0.9, v: 0 }, { x: -48.4, z: 15.4, s: 1.2, ry: 3.8, v: 1 },
];

const AQUA = new THREE.Color(0.10, 0.62, 0.56), HONEY = new THREE.Color(1.25, 0.58, 0.16), DUSK = new THREE.Color(0.30, 0.36, 1.05);
const glow = (c: THREE.Color, k: number) => c.clone().multiplyScalar(k);

/** Light from everything that glows, laid on the ground, the rocks and the hero. */
export const GLOW_POOLS: GlowPool[] = [
  [ELDER.x, ELDER.z, 6.4, glow(AQUA, 2.6)], [ELDER.x, ELDER.z, 12, glow(HONEY, 1.5)],
  [ARENA.x, ARENA.z - 11, 13, glow(HONEY, 3.0)], [ARENA.x - 10, ARENA.z - 7, 9, glow(DUSK, 2.4)], [ARENA.x + 9, ARENA.z - 11, 9, glow(DUSK, 2.4)],
  ...TREES.map((t): GlowPool => [t.x, t.z, 6 * t.s, glow(t.k === 'glassB' ? DUSK : t.k === 'glassC' ? HONEY : AQUA, t.k === 'glassC' ? 1.0 : 1.6)]),
  ...CAPS.map((c): GlowPool => [c.x, c.z, 6.2 * c.s, glow(c.k === 'giant1' ? AQUA : c.k === 'giant2' ? DUSK : HONEY, c.k === 'giant2' ? 1.5 : 2.0)]),
  ...GEMS.map((g): GlowPool => [g.x, g.z, 4.6 * g.s, glow([AQUA, DUSK, HONEY][g.v], 1.8)]),
];

/** Rock in the glowing deep. The last few rise past the view like pillars holding the roof. */
export const CRAGS: CanyonPlan['crags'] = [
  { k: 'crag2', x: -30, y: -9, z: -17, ry: 0.3, s: 0.8 },
  { k: 'crag1', x: -27, y: -5, z: -33, ry: 0.2 },
  { k: 'needle', x: -36.5, y: -14, z: -9, ry: 1.2, s: 0.7 },
  { k: 'crag2', x: 32, y: -8, z: -14, ry: 0.5, s: 1 },
  { k: 'crag0', x: 26, y: -24, z: -2, ry: -0.4, s: 0.7, trees: 5 },
  { k: 'crag1', x: 46, y: -30, z: -24, ry: -0.4, trees: 9 },
  { k: 'needle', x: 24, y: -20, z: -24, ry: 0.2, s: 0.9 },
  { k: 'crag0', x: 22, y: -34, z: 14, ry: 0.8, s: 0.8, trees: 7 },
  { k: 'crag2', x: 40, y: -40, z: 4, ry: 0.2, s: 0.8, trees: 7 },
  { k: 'crag0', x: -42, y: -30, z: -34, ry: 0.6, s: 0.9, trees: 8 },
  { k: 'crag1', x: -84, y: -26, z: -30, ry: 0.2, trees: 9 },
];

/** Great crystals standing in the drop: x, y, z, scale, turn, shape. */
export const SPIRES: [number, number, number, number, number, number][] = [
  [-28.4, -8.6, -8.6, 2.9, 0.4, 0], [-33.8, -14, -20, 4.4, 2.0, 1], [-25, -17, -27, 5.4, 1.0, 0], [21, -10, -9, 3.6, 2.6, 1], [22, -17, 5, 4.2, 0.8, 0], [30, -30, 9, 7, 4.0, 1],
  [34, -34, -30, 9, 1.7, 0], [16, -17, 17, 3.6, 5.0, 2], [2, -19, 23.5, 4.4, 1.2, 1], [-27, -15, 17, 3.6, 3.0, 0], [-33, -26, 22, 5.4, 0.2, 1], [-66, -15, 8, 4, 2, 0],
  [48, -30, -40, 9, 0.6, 1], [62, -52, -30, 9, 2.2, 2], [52, -44, -4, 7, 1.1, 0], [28, -40, -18, 5, 3.0, 2],
];


/** Water that carries the glow of the deep, falling into it: x, y, z where it leaves the rock, width, turn. */
export const FALLS: [number, number, number, number, number][] = [
  [-29.6, 5.0, -12.6, 1.5, 0.1], [31.0, -1.2, -9.0, 1.6, 0.2], [25.0, -23, 2.6, 1.0, 0.1],
];
