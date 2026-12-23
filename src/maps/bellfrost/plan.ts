import { type Causeway, deck } from '../../world/causeway';
import type { CanyonPlan } from '../../world/canyon';
import type { Lamp } from '../../world/dress';
import { fbm2, noise2, smooth, type Layout, type P2 } from '../../world/layout';
import type { SunPool } from '../../world/light';
import { HEARTHWICK } from '../soon';
import { SPRING, SPRING_POSTS, springHead } from './warmspring';

export const BELL: P2 = [27, -4.4];
export const CABIN = { x: -15.2, z: -9.6, ry: 0.12 };
export const FALL: P2 = [1.6, -10.2];
/** Height of the lake's surface. */
export const ICE = -0.42;

/** Where the boss fights on the lake (src/boss/bellwether). Other fights and props stay off it. */
export const FIGHT_ICE = { x: 0.6, z: 0.4, r: 7.4 };

/** Metres to the shore: negative on the lake. */
export const lakeDist = (x: number, z: number) => {
  const a = Math.atan2(z / 0.78, x), r = Math.hypot(x, z / 0.78);
  return (r - 10.4 - (noise2(Math.cos(a) * 1.7 + 9, Math.sin(a) * 1.7 + 9, 17) - 0.5) * 4.2 - (noise2(x * 0.7, z * 0.7, 18) - 0.5) * 0.9) * 0.86;
};

/** Drifts piled against walls and corners: x, z, radius, height, stretch along x. */
const DRIFTS: [number, number, number, number, number][] = [
  [-20.2, -10.2, 2.0, 1.0, 1], [-10.6, -11.4, 2.2, 1.2, 1.2], [-15, -13.6, 2.6, 1.3, 1.8], [-11.2, -8.0, 1.5, 0.6, 1],
  [22.2, -9.8, 2.6, 1.1, 1.3], [32.4, -9.0, 2.4, 1.2, 1], [20.4, 4.2, 2.4, 0.9, 1.3], [-24.4, 4.4, 2.6, 1.0, 1.5], [-26.6, -7.2, 2.4, 1.0, 1.2],
  [8.8, -13.0, 3.0, 1.6, 1.3], [-6.4, -13.2, 2.6, 1.4, 1.3], [-11.6, 6.4, 2.2, 0.7, 1.6], [12.6, 6.4, 2.0, 0.8, 1.2], [-3.4, 9.7, 2.2, 0.6, 2], [4.4, 16.0, 2.4, 0.9, 1.6], [-14.6, 14.8, 2.8, 1.1, 1.4],
];

/** The bridge from the Amber Cliffs arrives on the south rim. */
export const SOUTH_ROAD: Causeway = { x: -20.8, z: 17.2, heading: -0.12 };
/** The bridge from Hearthwick, further east. It comes with the village. */
export const TOWN_ROAD: Causeway = { x: 24.2, z: 11.2, heading: 0.42 };

export const LAYOUT: Layout = {
  ledges: [SPRING, deck(SOUTH_ROAD), ...(HEARTHWICK ? [deck(TOWN_ROAD)] : [])],
  outline: [
    [-37, -7], [-30, -12.4], [-21, -16.4], [-10, -18.6], [4, -19], [17, -18], [28, -15.6], [35.4, -11], [37.6, -3.6], [34.4, 4.4],
    [27, 9.2], [21, 14], [11, 17.6], [0, 17.4], [-11, 19.2], [-22, 17.4], [-29.6, 12], [-33, 5], [-37.4, 0.6],
  ],
  teleporter: [-31.6, -2.6],
  plazas: [{ x: BELL[0], z: BELL[1], r: 6.0 }],
  paths: [
    { w: 2.0, pts: [[-31.6, -2.6], [-26, -1.2], [-20, 1.4], [-15, 1.8], [-10.2, 1.2]] },
    { w: 2.0, pts: [[10.4, 0.6], [15, -0.6], [20, -2.6], [27, -4.4]] },
    { w: 1.0, pts: [[-19, 1.6], [-17.2, -2.4], [-14.6, -6.2]] },
    { w: 1.2, pts: [[-20, 1.6], [-19.4, 7], [-13, 11.4], [-3, 13], [6, 12.4], [13, 9], [16.4, 3.6], [17, -1.2]] },
    { w: 1.7, pts: [[-19.4, 6], [-19.2, 10], [-20.2, 13.6], [-20.7, 17.8]] },
    ...(HEARTHWICK ? [{ w: 1.7, pts: [[16.8, 2.4], [20.6, 4.6], [23, 8], [24.4, 11.8]] as P2[] }] : []),
  ],
  ice: { y: ICE, over: (x, z) => lakeDist(x, z) < 3 }, // as far as the shore slopes down to it
  relief(x, z, h) {
    const wind = fbm2(x * 0.22 + 40, z * 0.5 + 40, 201);
    h += Math.min(1, Math.abs(h) * 3) * (wind - 0.45) * 0.7; // long dunes; paving sits at zero and stays flat
    for (const [dx, dz, r, up, long] of DRIFTS) {
      const q = Math.hypot((x - dx) / long, z - dz) / r;
      if (q < 1) h += up * (1 - q * q) ** 2;
    }
    const d = lakeDist(x, z);
    h = springHead(x, z, h);
    return d > 3 ? h : ICE - 0.05 + (h - ICE + 0.05) * smooth(-0.6, 3, d) - 0.25 * smooth(-0.4, -1.6, d);
  },
};

export const LAMPS: Lamp[] = [[-13.0, 4.6, 0.4], [14.2, -3.4, 2.2], [-23.2, -4.0, 0.2]];

/** More of the same posts, lit through the baked light map, which costs next to nothing. */
export const LANTERNS: Lamp[] = [[-20.9, 9.6, 0.3], [6.4, 14.5, 0.2], [-18.6, -1.2, 0.1], [19.8, 0.4, 2.9], [15.4, 8.2, 2.8], ...SPRING_POSTS];

/** Lit windows over there: x, y, z, size. */
export const HEARTHS: [number, number, number, number][] = [[48.6, -25.4, -23.6, 1.0], [51.2, -27.2, -23.4, 0.7], [41.2, -40.5, -81, 1.0], [-49.4, -31.5, -47.5, 1.0]];

export const SUN_POOLS: SunPool[] = [
  // arrival and the road to the lake
  [-28.4, -0.6, 4.2, 1], [-19.6, 2.4, 3.6, 0.9], [-12.6, 2.0, 2.8, 0.85],
  // across the ice, with the waterfall catching first light
  [-4.6, 0.2, 3.4, 0.9], [4.6, 2.8, 4.4, 1], [2.0, -8.4, 4.4, 1], [8.6, -3.0, 2.0, 0.6],
  // bell terrace, cabin clearing
  [26.8, -3.4, 6.6, 1], [18.4, -0.6, 2.8, 0.8], [-14.8, -6.4, 4.0, 1], [-22.0, -11.6, 2.4, 0.7],
  // southern loop
  [-17.6, 9.4, 3.4, 0.85], [-6.4, 13.4, 4.2, 0.95], [7.4, 12.6, 3.8, 0.9], [15.0, 6.6, 2.6, 0.75], [26.0, 5.0, 2.8, 0.7], [13.6, -13.0, 3.4, 0.75],
];

export const CRAGS: CanyonPlan['crags'] = [
  // near walls
  { k: 'crag1', x: 4, y: -9, z: -44, ry: 0.15 },
  { k: 'crag2', x: 57, y: -3, z: -16, ry: 0.5 },
  { k: 'crag1', x: -30, y: -13, z: -46, ry: 2.7, trees: 6 },
  { k: 'crag0', x: -62, y: -5, z: -20, ry: 0.5, trees: 3 },
  // middle distance
  { k: 'crag0', x: 50, y: -30, z: -26, ry: -0.35, s: 0.8, trees: 5, top: 'tower1', ts: 0.5, tr: -0.5 },
  { k: 'crag1', x: 78, y: -24, z: -56, ry: -0.4, trees: 12 },
  { k: 'needle', x: 34, y: -30, z: -52, ry: 1.0, s: 0.9, trees: 3 },
  { k: 'crag2', x: -50, y: -34, z: -52, ry: 0.3, s: 0.9, trees: 9, top: 'tower1', ts: 0.6, tr: 0.3 },
  { k: 'crag0', x: 47, y: -36, z: 12, ry: 0.9, s: 0.7, trees: 6 },
  // far
  { k: 'crag0', x: 42, y: -46, z: -84, ry: 0.4, s: 0.8, trees: 10, top: 'tower0', ts: 0.5, tr: 0.4 },
  { k: 'crag2', x: 62, y: -47, z: -48, ry: -0.2, s: 0.7, trees: 8, top: 'tower1', ts: 0.5, tr: 0.45 },
  { k: 'crag1', x: 14, y: -44, z: -92, ry: 0.3, trees: 14 },
  { k: 'crag2', x: -28, y: -46, z: -92, ry: -0.3, s: 0.8, trees: 9 },
  { k: 'crag1', x: -84, y: -39, z: -74, ry: 0.2, s: 0.8, trees: 14 },
];

export const ROADS: CanyonPlan['roads'] = [
  { a: [-46, -33, -24], b: [-52, -35, -46], gap: [0.34, 0.52] },
  { a: [-51, -35.4, -53], b: [-79, -39, -70], gap: [0.52, 0.68] },
  { a: [45, -46.6, -80], b: [60, -47.6, -52] },
  { a: [53, -31.6, -30], b: [74, -36, -50], gap: [0.42, 0.66] },
  { a: [36, -47, -86], b: [20, -45, -90], gap: [0.4, 0.6] },
];
