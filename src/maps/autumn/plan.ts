import type { Lamp } from '../../world/dress';
import { type Causeway, deck } from '../../world/causeway';
import type { CanyonPlan } from '../../world/canyon';
import type { Layout } from '../../world/layout';
import type { SunPool } from '../../world/light';
import { LEDGE, levelHead } from './ledge';
import { beyond, LANE, ORCHARD_POOLS, RIM, roadsBeyond } from './orchard';

export const PLAZA = { x: -34, z: 2, r: 7.5 };
/** Where the road ends at the cliff and the Gatewarden keeps its post. Its fight is in src/boss. */
const GATE_YARD = { x: -51.4, z: 8.6, r: 7.2 };

/** The bridge to the next land leaves the north rim, behind the plaza. */
export const NORTH_ROAD: Causeway = { x: -38.4, z: -23.2, heading: Math.PI + 0.12 };

export const LAYOUT: Layout = {
  outline: [
    [-56, -20], [-44, -24], [-30, -23], [-18, -20], [-9, -17.5], [-2.5, -13.5], [2, -10], [7, -8.6], [11.6, -7.6], [13.6, -4],
    ...RIM, [0, 19.5], [-10, 21], [-22, 20], [-32, 22], [-44, 23], [-55, 20], [-61, 9], [-60, -8],
  ],
  teleporter: [8.4, -3.9],
  plazas: [PLAZA, GATE_YARD],
  paths: [
    { w: 2.7, pts: [[-62, 11], [-50, 10], [-41, 6], [-34, 2], [-26, 5.4], [-17, 5.2], [-9, 3.2], [-2.5, 0.4], [3, -2], [8, -3.9]] },
    { w: 1.9, pts: [[-34, 2], [-31, -6], [-24, -12], [-14, -13.5]] },
    { w: 1.8, pts: [[-19, 5.2], [-17, 11], [-11, 15.5], [-2, 16]] },
    ...LANE,
    { w: 2.1, pts: [[-31.6, -5], [-34.8, -9.6], [-37.4, -15.6], [-38.2, -21], [-38.5, -24]] },
  ],
  ledges: [LEDGE, deck(NORTH_ROAD)], relief: levelHead,
};

export const LAMPS: Lamp[] = [[-9.6, 6.6, 0.5], [-21.6, 2.4, 2.6], [-29.2, 9.6, 0.9], [-39.4, -3.6, 4.0]];

/** Lamps that come into their own after dark. Kept off the first view, which is tuned to the reference by day. */
export const LANTERNS: Lamp[] = [[-15.4, 7.4, 0.8], [-13.2, -11.4, 4.6], [-26.4, -10.6, 5.4], [-14.8, 13.0, 0.3], [-3.6, 14.2, 4.4], [-44.6, 11.4, 0.7], [-50.6, 0.0, 4.4], [-0.5, -3.7, -1.15]];
/** The last of them stands by the clearing. It is the lamp the hero wakes under, and everything east of this line is its light. */
export const LAST_LIGHT = -2.4;

/** Placed by hand so light leads along the road to the teleporter. */
export const SUN_POOLS: SunPool[] = [
  // clearing and the crowns that frame it
  [1.0, 0.0, 4.6, 1], [-9.4, -4.6, 3.6, 0.85], [5.0, 4.6, 3.0, 0.75], [-4.6, 10.4, 3.0, 0.8], [1.2, 13.0, 2.4, 0.7],
  // road west
  [-9.0, 3.4, 2.8, 0.7], [-17.4, 4.6, 4.2, 1], [-25.6, 5.6, 2.8, 0.75], [-22.6, -4.4, 3.2, 0.7], [-26.6, 12.2, 2.8, 0.75], [-17.2, 9.6, 1.8, 0.7],
  // plaza, side paths and the far west
  [-34.0, 2.0, 6.0, 1], [-30.4, -7.4, 2.8, 0.7], [-21.0, -12.6, 3.6, 0.85], [-14.0, 13.6, 3.2, 0.8], [-3.0, 16.0, 4.0, 0.9],
  [-51.6, 8.4, 6.6, 1], [-44.4, 7.4, 2.6, 0.8], [-44.6, -8.0, 3.4, 0.7], [-34.0, 14.4, 2.8, 0.75], [-42.6, 14.0, 2.8, 0.75],
  ...ORCHARD_POOLS,
];

export const CRAGS: CanyonPlan['crags'] = beyond([
  // near walls: sharp and sunlit, they frame the view and set the scale for what lies behind
  { k: 'crag1', x: -3, y: -15, z: -48, ry: 0.15 },
  { k: 'crag2', x: 33, y: -2, z: -11, ry: 0.5 },
  { k: 'crag1', x: -39, y: -11, z: -49, ry: 2.7 },
  { k: 'crag0', x: -78, y: -6, z: -22, ry: 0.5 },
  // middle distance
  { k: 'crag0', x: 24, y: -31, z: -19, ry: -0.35, s: 0.7, trees: 3, top: 'court', ts: 0.5, tr: -0.5 },
  { k: 'crag1', x: 60, y: -24, z: -52, ry: -0.4, trees: 9 },
  { k: 'needle', x: 12, y: -34, z: -52, ry: 1.0, s: 0.8, trees: 2 },
  { k: 'crag0', x: -20, y: -36, z: -66, ry: 0.2, s: 0.8, trees: 7, top: 'court', ts: 0.48, tr: 0.35 },
  { k: 'crag2', x: -62, y: -32, z: -58, ry: 0.3, s: 0.9, trees: 7, top: 'tower1', ts: 0.55, tr: 0.2 },
  // far: silhouettes joined by the causeway
  { k: 'crag0', x: 25, y: -48, z: -88, ry: 0.4, s: 0.8, trees: 9, top: 'tower0', ts: 0.5, tr: 0.4 },
  { k: 'crag2', x: 38.5, y: -48, z: -56, ry: -0.2, s: 0.7, trees: 6, top: 'tower1', ts: 0.5, tr: 0.45 },
  { k: 'crag1', x: 50, y: -46, z: -92, ry: 0.3, trees: 12 },
  { k: 'crag2', x: -46, y: -47, z: -92, ry: -0.3, s: 0.8, trees: 7, top: 'tower0', ts: 0.5, tr: 0.1 },
  { k: 'crag1', x: -84, y: -42, z: -94, ry: 0.2, trees: 12, top: 'court', ts: 0.5, tr: -0.2 },
  { k: 'needle', x: -4, y: -46, z: -100, ry: 0.2, trees: 3 },
  { k: 'crag0', x: 4, y: -62, z: -74, ry: 1.2, s: 0.8, trees: 6 },
]);

export const ROADS: CanyonPlan['roads'] = roadsBeyond([
  { a: [27.5, -48.6, -83], b: [37, -48.6, -60] },
  { a: [41, -49, -52.5], b: [50, -53, -36], gap: [0.45, 0.62] },
  { a: [20, -49, -86], b: [-15, -38, -70], gap: [0.38, 0.58] },
  { a: [-26, -37.5, -68], b: [-43, -47.5, -89] },
  { a: [-51, -48, -91], b: [-76, -43.5, -93], gap: [0.5, 0.6] },
  { a: [27, -32.5, -23], b: [44, -36, -36], gap: [0.42, 0.75] },
]);
