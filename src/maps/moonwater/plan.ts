import * as THREE from 'three';
import type { CanyonPlan } from '../../world/canyon';
import type { Lamp } from '../../world/dress';
import { rimDist as edgeDist, fbm2, type Layout, pathDist, type P2, smooth } from '../../world/layout';
import { LOWER, SHELF, shelfHead } from './shelfplan';
import type { GlowPool, SunPool } from '../../world/light';

// The garden is drawn on its own axes, turned to match the paving: u runs right along the terraces, v runs toward the camera.
// Three terraces step down toward the camera: upper (+1.3 m), middle (0) and lower (-1 m).
export const TURN = 0.3;
const CA = Math.cos(TURN), SA = Math.sin(TURN);
export const at = (u: number, v: number): P2 => [u * CA + v * SA, -u * SA + v * CA];
export const uv = (x: number, z: number): P2 => [x * CA - z * SA, x * SA + z * CA];

export const UPPER = 1.3;
export { LOWER };
/** Water stands this far below the terrace it lies on. */
const SUNK = 0.12;

const upperEdge = (u: number) => (u > -26 ? -8 : -9.5);
const lowerEdge = (u: number) => (u > -24 ? 7 : 9);
export const level = (u: number, v: number) => (u < -2 && v < upperEdge(u) ? UPPER : u < 3 && v > lowerEdge(u) ? LOWER : 0);

/** Stairs climb toward -v. `v` is the wall line they cut through. */
export interface Stair { u: number; v: number; low: number; rise: number }
export const STAIRS: Stair[] = [{ u: -34, v: -9.5, low: 0, rise: 1.3 }, { u: -9, v: 7, low: LOWER, rise: 1 }, { u: -38, v: 9, low: LOWER, rise: 1 }];

/** Terrace walls: a run between two points, which way it faces, the ground level on top, and openings [from, to] along u or v. */
export interface Run { a: P2; b: P2; face: 'v' | '+u' | '-u'; top: number; gaps?: P2[]; spills?: number[] }
export const RUNS: Run[] = [
  { a: [-2, -18], b: [-2, -8], face: '+u', top: UPPER },
  { a: [-26, -8], b: [-2, -8], face: 'v', top: UPPER, spills: [-8.6] },
  { a: [-26, -9.5], b: [-26, -8], face: '-u', top: UPPER },
  { a: [-52, -9.5], b: [-26, -9.5], face: 'v', top: UPPER, gaps: [[-36.1, -31.9]] },
  { a: [3, 7], b: [3, 17], face: '-u', top: 0 },
  { a: [-24, 7], b: [3, 7], face: 'v', top: 0, gaps: [[-11.1, -6.9]], spills: [-20, -2.4] },
  { a: [-24, 7], b: [-24, 9], face: '+u', top: 0 },
  { a: [-52, 9], b: [-24, 9], face: 'v', top: 0, gaps: [[-40.1, -35.9]] },
];

/** Standing water: a rectangle in garden axes. Built pools have straight stone rims; the others find their own shore. */
export interface Pool { u: P2; v: P2; y: number; depth: number; built?: boolean }
export const POOLS: Pool[] = [
  { u: [-15.4, -3.2], v: [-7.3, -2.9], y: 0, depth: 0.36, built: true },
  { u: [-22, -18], v: [-7.4, 6.6], y: 0, depth: 0.4, built: true },
  { u: [-48.5, -43.4], v: [-8.4, -3.4], y: 0, depth: 0.36, built: true },
  { u: [-6.8, 3.4], v: [2.2, 6.7], y: 0, depth: 0.34 },
  { u: [-13.5, -4.2], v: [-12.2, -8.5], y: UPPER, depth: 0.32 },
  { u: [-52, 2.6], v: [7.5, 21], y: LOWER, depth: 0.5 },
];
export const waterLevel = (p: Pool) => p.y - SUNK;
/** Metres the drowned lawn (the lowest water) has sunk, 0 to about 0.35. Set it at any time: the surface, its shore, its reflection, the lilies and the falls follow. */
export const drained = { value: 0 };

/** Where water leaves a terrace over the cliff edge. */
export const BRINKS: { u: number; v: number; w: number }[] = [{ u: -19.4, v: 20.2, w: 3.8 }, { u: -5.4, v: 18.6, w: 3.0 }];
/** The stone channel along the top of the aqueduct. */
export const CHANNEL = { u: -20, half: 0.42, v: [-52, -9.75] as P2, y: UPPER + 5.8 };

export const BRIDGE = { u: -20, v: 0 };
/** The great wheel in the canal, under the aqueduct's fall. `turning` runs from 0, still, to 1, full speed. */
export const WHEEL = { u: -20, v: -5.2, axle: 2.6 }, turning = { value: 0 };
/** The round gate at the head of the upper stairs. */
export const GATE = { u: -34, v: -11.1 };
export const URNS: P2[] = [[-40.4, -5.2], [-27.6, -5.2], [-40.4, 5.4], [2.6, -6.4], [-16.7, 2.9]];

/** The mill court in the far west, where the Thirsty Heron stands. Its fight is in src/boss/heron: nothing solid stands inside it but the pool. */
export const COURT = { u: -48.5, v: 0.4, r: 6.7 };
/** Old millstones lie in it. `h` is how far the top stands above the court: the low pair goes under when the flood is at its highest. */
export const MILLSTONES: { u: number; v: number; h: number }[] = [
  { u: -51.9, v: -2.3, h: 0.54 }, { u: -44.7, v: -1.5, h: 0.35 }, { u: -45.7, v: 4.2, h: 0.54 }, { u: -51.7, v: 3.9, h: 0.35 },
];
export const MILLSTONE = 1.3; // radius
/** In the open part of the court, where flowers and fallen stone would be in the way. */
export const inCourt = (u: number, v: number, spare = 0) => Math.hypot(u - COURT.u, v - COURT.v) < COURT.r + spare && v > -3.6;
const bridgeRise = (du: number) => 0.8 * (1 - Math.min(1, Math.abs(du) / 3.3) ** 2);

/** True on stairs and the bridge, where nothing should grow. */
export const built = (u: number, v: number) =>
  (Math.abs(u - BRIDGE.u) < 3.7 && Math.abs(v - BRIDGE.v) < 2) || (Math.abs(u - GATE.u) < 4.6 && Math.abs(v - GATE.v) < 0.8) || (Math.abs(Math.abs(u - WHEEL.u) - 2.7) < 1 && Math.abs(v - WHEEL.v) < 1.8) || STAIRS.some((s) => Math.abs(u - s.u) < 2.5 && v > s.v - 0.9 && v < s.v + 2.7);

/** 0 on dry land, 1 at the full depth of a pool. */
function dip(p: Pool, x: number, z: number, u: number, v: number, off: number): number {
  const inside = Math.min(u - p.u[0], p.u[1] - u, v - p.v[0], p.v[1] - v);
  if (inside <= 0) return 0;
  if (p.built) return smooth(0, 0.4, inside);
  if (p.y === LOWER) {
    // a drowned lawn: islands and shallows, with the walk just awash where it crosses
    const isle = fbm2(x * 0.17, z * 0.17, 311), e = edgeDist(x, z);
    let shore = Math.min(inside * 0.8, (0.70 - isle) * 9);
    let rim = smooth(0.7, 2.6, e);
    for (const b of BRINKS) {
      const k = smooth(b.w * 0.5 + 0.9, b.w * 0.5 - 0.3, Math.abs(u - b.u)) * smooth(b.v - 6, b.v - 3, v);
      rim = Math.max(rim, k); shore = Math.max(shore, k * 1.4);
    }
    const walk = 0.29 + 0.71 * smooth(0, 0.8, off * 4);
    return smooth(0, 1.0, shore) * rim * walk;
  }
  const n = (fbm2(x * 0.5, z * 0.5, 320) - 0.5) * 1.6;
  return smooth(0.1, 1.2, inside + n) * smooth(0, 0.3, off);
}

/** Terraces, stairs, pool beds and the hump under the bridge. Replaces the rolling ground of the wild maps. */
export function land(x: number, z: number): number {
  const [u, v] = uv(x, z), base = level(u, v), off = smooth(0.2, 4, pathDist(x, z)); // 0 on paving, 1 away from it
  let h = base + off * (0.02 + 0.10 * fbm2(x * 0.3, z * 0.3, 302));
  for (const p of POOLS) if (p.y === base) h -= dip(p, x, z, u, v, off) * p.depth;
  for (const s of STAIRS) if (Math.abs(u - s.u) < 2.1 && v > s.v - 0.5 && v < s.v + 2.5) h = s.low + s.rise * Math.min(1, Math.max(0, (s.v + 2.35 - v) / 2.7));
  for (const s of MILLSTONES) { const d = Math.hypot(u - s.u, v - s.v); if (d < MILLSTONE) h += (s.h - 0.05 - h) * smooth(MILLSTONE, MILLSTONE - 0.3, d); }
  if (Math.abs(v - BRIDGE.v) < 1.45 && Math.abs(u - BRIDGE.u) < 3.4) h = bridgeRise(u - BRIDGE.u) - 0.06;
  return h;
}
/** The garden's own ground, made level where the stair to the hidden shelf begins. */
const relief = (x: number, z: number) => { const h = land(x, z); return h + (LOWER + 0.02 - h) * shelfHead(x, z); };

const path = (w: number, ...pts: P2[]) => ({ w, pts: pts.map(([u, v]) => at(u, v)) });
const TELE = at(8.7, -0.6), PLAZA = at(-34, 0);
export const FOUNTAIN = PLAZA;

export const LAYOUT: Layout = {
  outline: ([
    [-53, -14], [-44, -19.5], [-30, -20.5], [-16, -20], [-8, -18.6], [-3, -16], [-0.5, -11.5], [3.5, -7.6], [8.5, -6.4], [12.6, -4.6], [14, -1],
    [12.6, 3], [9.4, 5.8], [8, 10], [6.8, 15], [1, 18], [-10, 19.2], [-20, 20.6], [-32, 19.8], [-44, 19.4], [-52, 16], [-56, 6], [-56, -6],
  ] as P2[]).map(([u, v]) => at(u, v)),
  teleporter: TELE,
  plazas: [{ x: PLAZA[0], z: PLAZA[1], r: 7.2 }],
  paths: [
    path(2.3, [-14.6, 0], [-8, 0.2], [0, -0.3], [8.5, -0.6]),
    path(2.3, [-50, 0.6], [-42, 0.2], [-34, 0], [-25.4, 0]),
    path(1.7, [-34, -11.8], [-32, -14], [-20, -14], [-11, -15.2], [-6, -14.6]),
    path(1.6, [-9, 11.2], [-12, 13.4], [-22, 14.2], [-32, 14.2], [-38, 13.2]),
    path(1.6, [-9, 1.5], [-9, 4.9]), path(1.6, [-38, 5], [-38, 7]),
  ],
  relief, ledges: [SHELF],
};

const lamp = (u: number, v: number, turn: number): Lamp => { const [x, z] = at(u, v); return [x, z, turn]; };
export const LAMPS: Lamp[] = [lamp(-12.6, 2.9, 1.2), lamp(-25.6, -3.2, 4.2), lamp(-28.2, 6.6, 0.8), lamp(-6.6, 10.6, 3.6)];

const sun = (u: number, v: number, r: number, k: number): SunPool => { const [x, z] = at(u, v); return [x, z, r, k]; };
/** Moonlight on a tree standing at a spot: the light comes in at a slant, so what falls on a crown 4 m up is on its way to ground further on. */
const crown = (u: number, v: number, r: number, k: number): SunPool => { const [x, z] = at(u, v); return [x + 2.5, z + 0.9, r, k]; };
/** Moonlight between the crowns, placed so it leads along the water. */
export const MOON_POOLS: SunPool[] = [
  sun(-1.5, 0, 4.6, 0.95), sun(-9, -4.6, 5.2, 1), sun(-13, 1, 3.4, 0.7), sun(6, -4, 3, 0.7), sun(-2.4, 5, 3.4, 0.75), sun(-9, -11, 4, 0.8),
  sun(-20, -2.4, 4.6, 0.95), sun(-19.6, -6.2, 4.2, 0.95), sun(-34, -10.6, 3.6, 0.9), sun(-41.5, -14, 3.4, 0.75), sun(-20.4, -13, 4.4, 0.9), sun(-26, 1, 3, 0.7), sun(-34, 0, 7.4, 1), sun(-33.5, -13.4, 4.4, 0.85), sun(-45, -5, 5, 0.9),
  sun(-48.4, 0.6, 7.4, 1), sun(-9.6, 12, 4.6, 0.9), sun(-20, 13.4, 5.4, 1), sun(-31, 15, 4.8, 0.85), sun(-38, 11.4, 4.4, 0.85), sun(-2, 13, 4.4, 0.8), sun(-45, 14, 4.4, 0.8),
  // crowns that stand in the moon, so the blossom glows from every stretch of the walk; the great court keeps its own light.
  // Kept under 0.85, where a pool also gets a see-through shaft (world/fx.ts), which weak graphics cards would feel
  crown(7.4, 7.6, 3.6, 0.84), crown(-4.0, -12.2, 4.2, 0.84), crown(-14.6, 5.5, 3.2, 0.75), crown(-15.8, -10.2, 2.8, 0.84), crown(-26, -6.8, 2.8, 0.84), crown(-26.2, 11.4, 3.4, 0.75), crown(-28.8, 17.4, 3.8, 0.84), crown(1.4, 16.2, 3.4, 0.84),
];

export const CRAGS: CanyonPlan['crags'] = [
  { k: 'crag2', x: 30, y: -4, z: -20, ry: 0.5 }, { k: 'crag1', x: -4, y: -17, z: -46, ry: 0.15 }, { k: 'crag0', x: -76, y: -6, z: -8, ry: 0.5 },
  { k: 'crag1', x: -48, y: -12, z: -44, ry: 2.7 },
  { k: 'crag0', x: 25, y: -33, z: -30, ry: -0.35, s: 0.7, trees: 5, top: 'court', ts: 0.5, tr: -0.5 },
  { k: 'crag1', x: 58, y: -26, z: -56, ry: -0.4, trees: 10 }, { k: 'needle', x: 14, y: -36, z: -56, ry: 1, s: 0.8, trees: 3 },
  { k: 'crag0', x: -22, y: -38, z: -70, ry: 0.2, s: 0.8, trees: 8, top: 'court', ts: 0.48, tr: 0.35 },
  { k: 'crag2', x: 40, y: -46, z: -44, ry: -0.2, s: 0.7, trees: 7, top: 'tower1', ts: 0.5, tr: 0.45 },
  { k: 'crag0', x: 26, y: -50, z: -88, ry: 0.4, s: 0.8, trees: 9, top: 'tower0', ts: 0.5, tr: 0.4 },
  { k: 'crag1', x: 50, y: -48, z: -92, ry: 0.3, trees: 12 }, { k: 'crag2', x: -64, y: -34, z: -52, ry: 0.3, s: 0.9, trees: 8, top: 'tower1', ts: 0.55, tr: 0.2 },
];
/** Crags with a spring on top: which one, how far to the side of its middle, and how wide the fall is. */
export const SPRINGS: [number, number, number][] = [[0, -1.5, 2.4], [1, 2, 3], [3, 0, 2.6], [4, 1, 2]];
export const ROADS: CanyonPlan['roads'] = [
  { a: [28, -50.6, -83], b: [38.5, -48.6, -48] }, { a: [22, -51, -86], b: [-17, -40, -73], gap: [0.38, 0.58] }, { a: [28, -34.5, -33], b: [46, -38, -46], gap: [0.42, 0.7] },
];

/** Every flower that gives light. Plants add to it as they are placed; light pools and halos are made from it. */
export interface Bloom { x: number; y: number; z: number; size: number; c: THREE.Color }
// hot pink light belongs to enemies, so the lotus glow is a pale rose
export const ROSE = new THREE.Color(1.0, 0.58, 0.56), CYAN = new THREE.Color(0.22, 0.86, 1.0), VIOLET = new THREE.Color(0.62, 0.36, 1.0);
export const pool = (x: number, z: number, r: number, c: THREE.Color, k: number): GlowPool => [x, z, r, c.clone().multiplyScalar(k)];
