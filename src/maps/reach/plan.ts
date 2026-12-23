import type { Lamp } from '../../world/dress';
import type { CanyonPlan } from '../../world/canyon';
import { edgeDist, fbm2, noise2, pathDist, smooth, type Layout } from '../../world/layout';
import type { SunPool } from '../../world/light';

/** Travellers' camp in the shelter of the ship. */
export const CAMP = { x: -24, z: 4.4, r: 5.6 };
/** Spring-fed pool: centre and half sizes. */
export const POOL = { x: -45.4, z: 12.6, rx: 6.4, rz: 4.3, level: -0.42 };
/** Eye of the Wind: a round basin of firm, level sand at the far west end, kept clear for the boss. */
export const ARENA = { x: -68, z: -1, r: 9.5 };
/** Middle of the ship before it broke, and its heading. The road north runs through the break. */
export const SHIP = { x: -20.4, z: -9.0, ry: 0.13 };

/** 1 in the middle of the pool, 0 at the shore, negative outside. */
export const poolDepth = (x: number, z: number) => 1 - Math.hypot((x - POOL.x) / POOL.rx, (z - POOL.z) / POOL.rz) - (noise2(x * 0.5, z * 0.5, 66) - 0.5) * 0.3;

/** Dunes: long gentle windward slopes that break at a crest and fall steeply on the lee side. */
export function dune(x: number, z: number): number {
  const wob = (fbm2(x * 0.055, z * 0.055, 401) - 0.5) * 2.6;
  const u = (x * 0.86 + z * 0.5) / 11.5 + wob, f = u - Math.floor(u);
  const rise = smooth(0, 0.74, f), fall = 1 - smooth(0.74, 1, f);
  return rise * (f < 0.74 ? 1 : fall) * (0.35 + 0.9 * smooth(0.3, 0.7, fbm2(x * 0.045, z * 0.045, 411)));
}

const bank = (x: number, z: number, cx: number, cz: number, rx: number, rz: number) => Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2);

/** Ring of heaped sand just outside the basin. */
const bank2 = (q: number) => smooth(ARENA.r + 0.1, ARENA.r + 1.6, q) * smooth(ARENA.r + 5, ARENA.r + 2, q);

export const LAYOUT: Layout = {
  outline: [
    [-57, -19], [-46, -23], [-34, -24], [-22, -25.5], [-12, -22.5], [-5, -18], [1, -14.5], [7, -13], [12.5, -11.4], [14.2, -7], [13, -2.4],
    [10.6, 2], [11, 8], [8.5, 14], [1, 18], [-9, 19.5], [-20, 20], [-31, 21.5], [-43, 23], [-53, 20.5], [-59, 14.5], [-65, 11.2], [-73, 9.6], [-78.6, 4.6], [-80, -2.6], [-77, -9], [-70, -13], [-62.5, -13.4], [-59, -16],
  ],
  teleporter: [8.6, -7],
  plazas: [CAMP],
  paths: [
    { w: 2.0, pts: [[8.6, -7], [5, -4.4], [1.4, -0.6], [-2.6, 3.2], [-8, 6.2], [-15, 6], [-24, 4.4], [-32, 4.8], [-39, 3.6], [-47, 3.4], [-54, 0], [-55.5, -7], [-50, -13.6], [-42, -16]] },
    { w: 1.5, pts: [[-54, 0], [-56.6, -0.4], [-59.4, -0.8]] },
    { w: 1.35, pts: [[-24, 4.4], [-24.4, -2], [-24.2, -9], [-24.6, -15.5], [-20, -20.4], [-12, -19]] },
  ],
  relief(x, z, h) {
    const off = smooth(0.2, 4, pathDist(x, z)), e = edgeDist(x, z), high = smooth(1.5, 7, e);
    h += (dune(x, z) - 0.35) * 3.3 * off * (1 - 0.9 * Math.min(1, bank(x, z, -13.5, -3.4, 8, 3.8) * 1.5)) * (0.35 + 0.65 * high);
    // the ship ploughed in: sand is heaped along its far side and under the bow
    h += off * (bank(x, z, -16, -15.5, 11, 3.4) * 1.5 + bank(x, z, -7.4, -13, 4.4, 3) * 1.0 + bank(x, z, -33, -14, 5, 4) * 1.4);
    // the basin floor is level, with sand banked up round it on every side but the camera's
    const q = Math.hypot(x - ARENA.x, z - ARENA.z), open = smooth(0.2, 0.75, (z - ARENA.z) / Math.max(q, 1)) + smooth(0.55, 0.9, (x - ARENA.x) / Math.max(q, 1));
    h = h * smooth(ARENA.r - 0.5, ARENA.r + 3, q) + bank2(q) * (1 - Math.min(1, open)) * 0.8;
    const p = poolDepth(x, z);
    const flat = smooth(-0.75, -0.1, p);
    if (p > -1.1 && p < -0.1) h = Math.max(h, POOL.level + 0.22);
    return h * (1 - flat) - flat * 0.25 - smooth(-0.05, 0.6, p) * 1.3;
  },
};

export const LAMPS: Lamp[] = [[-19.2, -0.9, 2.4], [-26.6, -3.0, 0.4], [-3.4, 6.9, 0.9], [-37.6, 7.2, 3.6]];

/** Open desert: nearly everything is sunlit, and drifting cloud shade comes from the gaps. */
export const SUN_POOLS: SunPool[] = [
  // teleporter, the great arch and the road under it
  [6.6, -5, 6, 1], [-2.6, 2.6, 6, 0.95], [5, 8.4, 4.4, 0.7], [-6.2, -9, 5.4, 0.85], [-10.6, 12.6, 5, 0.75],
  // the ship: bright decks and flank, bright camp
  [-13, 5, 4.6, 0.8], [-14, -6.4, 7.6, 1], [-24.6, 3.6, 6.4, 1], [-29, -8, 5.6, 0.9], [-22.6, -17.4, 5.4, 0.9], [-11.4, -18.6, 4.4, 0.8], [-23, 14, 4.6, 0.7],
  // west: road, pool, window rock, hoodoos
  [-35.6, 4, 5, 0.85], [-37, -9.4, 5, 0.8], [-46, 11.4, 8, 1], [-34.6, 15.6, 4.4, 0.75], [-49, -1.6, 6.4, 0.95], [-47.4, -14.6, 6, 0.95], [-57.4, 4.6, 4.6, 0.8], [-68, -1, 11, 1], [-73, -11, 4.6, 1], [-81, -4.4, 6, 1], [-88.6, -6.2, 6, 1], [-98, -9, 6, 1], [-37.4, -18.4, 4.6, 0.75],
];

export const CRAGS: CanyonPlan['crags'] = [
  { k: 'crag1', x: -2, y: -17, z: -50, ry: 0.15 }, { k: 'crag2', x: 28.6, y: -4.5, z: -15.6, ry: 0.5 }, { k: 'crag1', x: -39, y: -12, z: -52, ry: 2.7 }, { k: 'crag0', x: -93, y: -9, z: -27, ry: 0.5 },
  { k: 'crag0', x: 23, y: -30, z: -36, ry: -0.35, s: 0.8, trees: 3 }, { k: 'crag1', x: 60, y: -24, z: -54, ry: -0.4, trees: 5 }, { k: 'needle', x: 13, y: -26, z: -58, ry: 1.0, s: 0.9 },
  { k: 'crag0', x: -20, y: -34, z: -70, ry: 0.2, s: 0.9, trees: 4 }, { k: 'crag2', x: -62, y: -30, z: -60, ry: 0.3, s: 0.9, trees: 3 }, { k: 'needle', x: 34, y: -30, z: 4, ry: 0.3, s: 0.8 },
  { k: 'crag0', x: 25, y: -46, z: -90, ry: 0.4, s: 0.9, trees: 5 }, { k: 'crag2', x: 40, y: -46, z: -60, ry: -0.2, s: 0.8, trees: 3 }, { k: 'crag1', x: 50, y: -46, z: -94, ry: 0.3, trees: 6 },
  { k: 'crag2', x: -46, y: -47, z: -94, ry: -0.3, s: 0.9 }, { k: 'crag1', x: -84, y: -42, z: -96, ry: 0.2, trees: 6 }, { k: 'needle', x: -5, y: -42, z: -98, ry: 0.2 }, { k: 'crag0', x: 5, y: -58, z: -78, ry: 1.2, s: 0.9 },
];

/** Where sand runs over an edge. `rim`: x, z, heading, width. `crags`: number in CRAGS, metres from its middle, width. */
export const SPILLS: { rim: [number, number, number, number][]; crags: [number, number, number][] } = {
  rim: [[12.2, 0.2, 1.4, 1.5], [9.4, 12.2, 0.9, 1.3], [-4.6, 18.9, 0.1, 1.9], [-38.4, 22.3, -0.1, 1.6], [-56.2, 17.6, -0.6, 1.4], [-69.2, 10.4, 0.1, 2.0]],
  crags: [[0, 3, 2.2], [0, -5, 1.4], [1, -2.5, 1.6], [2, 2, 2.0], [3, 2, 2.2], [4, 0, 1.6], [5, 3, 2.2], [6, 0, 1.2], [8, 2, 1.8]],
};
