import * as THREE from 'three';
import type { ChestSpot, Puzzle } from '../../props/plan';
import type { Pipeline } from '../../render/pipeline';
import type { Assets } from '../../world/assets';
import { buildFalls } from '../../world/brook';
import { Dresser, type Lamp } from '../../world/dress';
import { Builder, col, crown, grassMaterial, leafMaterial, type Palette, shuffle, tagged, tuft } from '../../world/foliage';
import { piece, type Pieces } from '../../world/land';
import { block, edgeDist, fbm2, heightAt, type Ledge, LEDGES, noise2, rimDist, rng, smooth } from '../../world/layout';
import type { SunPool } from '../../world/light';
import { buildPoolWater, buildTerraces, nearestPool, type Pool, poolFloor } from '../../world/pools';
import { instanced, place, type Placement } from '../../world/scatter';
import type { Hidden } from '../map';
import { barkMaterial, heapMaterial, needleMaterial, pine, trunk } from './pines';

/**
 * The Warm Spring: a cove six metres below the south rim, where hot water has built cream-coloured basins one below the other, down to the brink.
 * Snow melts back from them and green things grow. Standing in the water heals. Behind the pools a strongbox is frozen into the foot of an icefall.
 */
const FLOOR = -6, HEAD = { x: -9, z: 18.3 }, RUN = 9.25;
/** From the lowest to the highest. */
export const POOLS: Pool[] = [
  { x: 0.6, z: 29.6, rx: 3.9, rz: 2.7, level: -5.66, seed: 501 }, { x: 4.9, z: 26.0, rx: 2.9, rz: 1.9, level: -5.2, seed: 511 }, { x: 1.4, z: 23.6, rx: 2.2, rz: 1.35, level: -4.72, seed: 521 },
];
const ICEFALL = { x: 11.4, z: 22.6 };

const down = (z: number) => Math.min(1, Math.max(0, (z - HEAD.z) / RUN));
const drift = (x: number, z: number, cx: number, cz: number, r: number, up: number) => { const q = Math.hypot(x - cx, z - cz) / r; return q < 1 ? up * (1 - q * q) ** 2 : 0; };

export const SPRING: Ledge = {
  outline: [
    [-11.3, 16.3], [-9, 15.9], [-6.7, 16.3], [-6.7, 19.4], [-6.6, 21.8], [-3, 20.9], [2, 20.4], [7, 20.8], [11.6, 21.0], [14.6, 23.6], [15.2, 27.4], [12.6, 31.2], [7, 32.6], [3.4, 32.5], [0.4, 32.3], [-3, 32.9], [-8, 33.6], [-12, 31.4], [-13, 28.4], [-11.3, 26], [-11.3, 21],
  ],
  floor(x, z, h) {
    if (z < HEAD.z) return h;
    if (x < -6.5 && z < HEAD.z + RUN) return FLOOR * down(z) - 0.12 * smooth(0, 0.05, down(z)) * smooth(1, 0.97, down(z));
    const snow = (fbm2(x * 0.28, z * 0.28, 502) - 0.4) * 0.5 + drift(x, z, 13.2, 29.4, 2.8, 0.8) + drift(x, z, -4.6, 23.0, 2.6, 0.7) + drift(x, z, -9.6, 32.0, 2.6, 0.6) + drift(x, z, 8, 22, 2.4, 0.7);
    return poolFloor(POOLS, x, z, FLOOR + snow * smooth(0.3, 2.2, nearestPool(POOLS, x, z)));
  },
  under: (x, z) => (x < -6.4 && x > -12 && z > HEAD.z - 0.2 && z < HEAD.z + RUN + 0.3 ? 0.4 + 1.6 * smooth(1.5, 2.0, Math.abs(x - HEAD.x)) : smooth(1.9, 1.5, nearestPool(POOLS, x, z)) * smooth(-0.1, 0.1, nearestPool(POOLS, x, z)) * 0.3),
};
/** Keeps the ground level where the stair begins. */
export const springHead = (x: number, z: number, h: number) => h * smooth(1.8, 4.2, Math.hypot(x - HEAD.x, (z - HEAD.z) * 0.8));
/** On the shelf, stair left out. */
export const inCove = (x: number, z: number) => z > 20.6 && rimDist(x, z) < -0.5 && x < 16.5 && x > -14 && !(x < -6.5 && z < HEAD.z + RUN + 0.2);
/** Clear of growth above the stair. */
export const threshold = (x: number, z: number) => smooth(2.6, 1.5, Math.abs(x - HEAD.x) + Math.max(0, 13 - z));

export const SPRING_CHEST: ChestSpot = { id: 'spring', kind: 'coffer', x: 10.6, z: 24.6, ry: -0.35, sealed: true, items: 3, best: 'rare' };
export const SPRING_ICE: Puzzle = { kind: 'ice', opens: 'spring', at: [[9.9, 26.4]], blows: 7 };
export const SPRING_FOUND: Hidden = { id: 'bellfrost/spring', at: [-5.4, 28.8], r: 5 };
export const SPRING_POSTS: Lamp[] = [[-7.2, 16.0, 2.6], [-5.6, 27.2, 0.2], [8.4, 29.4, 2.9]];
const pool = (x: number, z: number, r: number, k: number): SunPool => [x + FLOOR * 0.82, z + FLOOR * 0.45, r, k]; // the sun map is read where the light would meet height 0
export const SPRING_SUN: SunPool[] = [[-9.2, 15.6, 2.2, 0.8], pool(-9, 26, 2.6, 0.75), pool(0.6, 29.4, 4.6, 1), pool(4.6, 25.4, 3.6, 0.95), pool(10.8, 25.4, 3.2, 0.95), pool(-6.4, 30, 3.2, 0.8), pool(1.4, 22.6, 2.8, 0.8)];

/** Share of full health regained each second in the water. */
export const springBalm = (x: number, z: number) => (inCove(x, z) && nearestPool(POOLS, x, z) < -0.1 ? 0.06 : 0);

export function* buildSpring(A: Assets): Pieces<THREE.Object3D[]> {
  const root = new THREE.Group(), D = new Dresser({ ...A, cliffs: A.own.bluffs }, 6120, A.own.caps), { r } = D, C = A.own.bluffs, F = A.own.frost, I = A.own.ice, K = A.own.refuge, y = heightAt;
  const near = (x: number, z: number) => nearestPool(POOLS, x, z);
  D.skirt((x, z) => near(x, z) < 1.4, (x, z) => rimDist(x, z) > -4.4 || (near(x, z) < 2.2 && z > 30) || (x < -6 && z < HEAD.z + RUN + 1), LEDGES[0].ring);
  // under the lowest pool the rock stands lower, so its water runs clear over the brink
  for (const [i, [x, z, a]] of ([[-4.4, 32.0, -0.1], [-2.0, 31.6, 0], [0.8, 31.3, 0], [3.6, 31.3, 0.06], [6.3, 31.4, 0.1]] as const).entries()) D.put(C, `cliff${(i + 1) % 3}`, place(x, FLOOR - (i === 0 || i === 4 ? 0.5 : 0.95), z, a, [0.66, 1, 0.36]), 0.95);
  // rock closing round the stair
  for (const [i, z] of [20.4, 22.7, 25, 27.2].entries()) D.put(C, `cliff${i % 3}`, place(-11.3, FLOOR * down(z + 0.7) - 0.4, z, -Math.PI / 2 + (r() - 0.5) * 0.2, [0.62, 1, 0.42]), 0.95);
  for (const [i, z] of [20.4, 22.4].entries()) D.put(C, `cliff${(i + 1) % 3}`, place(-7.0, FLOOR * down(z + 1.2) - 0.5, z, Math.PI / 2 + (r() - 0.5) * 0.2, [0.6, 1, 0.4]), 0.95);
  D.put(K, 'stair', place(HEAD.x, 0.02, HEAD.z, 0));
  for (let z = 22; z < HEAD.z + RUN - 0.5; z += 0.35) block(-7.1, z, 0.4); // the parapet, where the shelf lies right beside the stair

  yield;
  // the wall behind, broken into steps, with the icefall in its corner
  for (const [n, x, h, z, a, sx, sz] of [['cliff2', -4.4, -0.5, 18.6, 0.1, 0.8, 0.7], ['cliff0', -0.4, -0.1, 18.0, -0.05, 0.9, 0.7], ['cliff1', 4.6, -0.35, 17.9, 0.05, 0.95, 0.7], ['cliff2', 8.4, 0.1, 18.0, -0.12, 0.85, 0.75], ['cliff0', 14.8, -0.7, 20.6, -0.6, 0.9, 0.8]] as const) D.put(C, n, place(x, h, z, a, [sx, 1, sz]));
  D.put(I, 'icefall', place(ICEFALL.x, FLOOR - 0.1, ICEFALL.z - 1.2, -0.12, [0.72, 0.68, 0.75]));
  for (const q of [-2, -0.7, 0.7, 2]) block(ICEFALL.x + q, ICEFALL.z - 0.3, 0.9);
  for (const [x, z, k, s] of [[8.2, 22.8, 2, 0.8], [13.3, 24.4, 2, 0.95], [12.4, 25.7, 0, 0.8], [9.1, 24.0, 1, 0.9], [13.6, 26.0, 1, 1]] as const) { D.put(I, `shard${k}`, place(x, y(x, z) - 0.1, z, x * 3.3, s)); block(x, z, 0.55 * s); }
  for (const [x, h, w] of [[-3.6, -2.2, 1.0], [0.4, -1.4, 1.2], [5.2, -1.7, 1.1]] as const) D.put(I, 'icicles', place(x, h, 20.35, 0, [w, 1.2, 1]));

  const own = (n: string, x: number, z: number, a: number, s = 1, rad = 0) => { D.put(F, n, place(x, y(x, z) - 0.04, z, a, s)); if (rad) block(x, z, rad); };
  for (const [x, z, a] of SPRING_POSTS) own('post', x, z, a, 1, 0.45);
  own('woodpile', -10.2, 30.0, 1.2, 0.9, 1.0);
  D.put(K, 'bench', place(-4.6, y(-4.6, 31.4), 31.4, 0.35)); for (const k of [-0.7, 0, 0.7]) block(-4.6 + k, 31.4 - k * 0.35, 0.4);
  for (const [x, z, s, a] of [[-2.9, 26.2, 0.9, 0.4], [-3.2, 27.3, 0.55, 2], [4.0, 22.2, 0.9, 1], [-1.4, 21.9, 1.2, 3], [8.2, 27.4, 0.75, 5], [6.3, 30.7, 0.55, 2.2], [-3.8, 32.0, 0.8, 4], [6.6, 23.2, 0.6, 1.4]]) { D.put(A.stone, D.pick('rock', 5), place(x, y(x, z) - 0.24 * s, z, a, s * 1.15), 0.9); block(x, z, 0.62 * s); }

  yield;
  root.add(D.build(), yield* piece(() => buildTerraces(POOLS)), ...yield* grow(A));
  return [root];
}

const BRIGHT: Palette = { gap: col('#1a2a12'), deep: col('#3c6a20'), mid: col('#74a638'), top: col('#c2d86a'), accent: col('#e8e49a') };
const EMBER: Palette = { gap: col('#30110f'), deep: col('#a42e12'), mid: col('#ec6218'), top: col('#ff9a3e'), accent: col('#ffc070') };

function* grow(A: Assets): Pieces<THREE.Object3D[]> {
  const out: THREE.Object3D[] = [], r = rng(6121), y = heightAt, near = (x: number, z: number) => nearestPool(POOLS, x, z), leaves = leafMaterial(A, { lit: 0.25 });
  // a rowan leaning over the water, and two small ones
  const rowans = [[-2.6, 23.6, 1.0, 0.6], [10.0, 31.0, 0.66, 3.4]].map(([x, z, s, a]): Placement => { block(x, z, 0.7 * s); return { m: place(x, y(x, z) - 0.1, z, a, s) }; });
  out.push(instanced(A.trees.geo.treeB, A.trees.mat, rowans), instanced(yield* crown(A.pads.treeB, EMBER, 31, 40, 0.54), leaves, rowans));
  const pines: [number, number, number, number, number][] = [[7.4, -11.6, 32.0, 0.95, 1], [5.4, 13.6, 30.0, 0.85, 2.2], [2.7, -8.6, 32.6, 1, 0.4], [2.7, 14.3, 25.4, 0.95, 4], [2.7, 11.2, 31.6, 0.8, 5]], needles = needleMaterial(A), bark = barkMaterial(), heap = heapMaterial();
  for (const H of [7.4, 5.4, 2.7]) {
    yield;
    const g = pine(H * 10, H, H * 0.36, Math.round(4 + H * 1.5), 0.08), at = pines.filter((p) => p[0] === H).map(([, x, z, s, a]): Placement => { block(x, z, 0.5 * s); return { m: place(x, y(x, z) - 0.1, z, a, s) }; });
    out.push(instanced(g.boughs, needles, at), instanced(g.heaps, heap, at, { cast: false }), instanced(trunk(H, H * 0.045), bark, at));
  }
  // green round the warm stone, straw where the snow begins
  const green: Placement[] = [], tall: Placement[] = [], straw: Placement[] = [], g1 = col('#6f9a34'), g2 = col('#a4bc4e'), g3 = col('#b09a5c'), frost = col('#c9d2df');
  for (let x = -13; x < 15.5; x += 0.2, yield) for (let z = 20.6; z < 33.4; z += 0.2) {
    const wx = x + (r() - 0.5) * 0.24, wz = z + (r() - 0.5) * 0.24, q = r(), tone = r(), turn = r() * 6.28;
    if (!inCove(wx, wz) || edgeDist(wx, wz) < 0.3) continue;
    const d = near(wx, wz), n = fbm2(wx * 0.5, wz * 0.5, 511), lush = smooth(1.15, 1.5, d) * smooth(3.4, 1.9, d + (n - 0.5) * 2.4);
    if (Math.hypot(wx - SPRING_CHEST.x, wz - SPRING_CHEST.z) < 1.9 || (wx < -4 && Math.abs(wz - 28.6) < 0.8 && q > 0.15)) continue;
    if (q < lush * 0.8) (noise2(wx * 0.6, wz * 0.6, 512) > 0.6 ? tall : green).push({ m: place(wx, y(wx, wz) - 0.03, wz, turn, 0.75 + tone * 0.55), c: g1.clone().lerp(g2, tone).lerp(g3, smooth(2, 3.4, d) * 0.8) });
    else if (d > 2.6 && q > 0.965 - smooth(0.5, 0.7, n) * 0.12) straw.push({ m: place(wx, y(wx, wz) - 0.05, wz, turn, 0.8 + tone * 0.5), c: g3.clone().lerp(frost, tone * 0.6) });
  }
  const grass = grassMaterial({ lit: 0.25 });
  for (const [g, list] of [[tuft(61, 9, 0.34, 0.045, 0.24), green], [tuft(62, 9, 0.62, 0.042, 0.2), tall], [tuft(63, 7, 0.5, 0.036, 0.16), straw]] as const) out.push(tagged(instanced(g, grass, shuffle(list, r), { cell: 12, cast: false })));
  const bush = yield* crown([[0, 0.22, 0, 0.62, 0.46], [0.5, 0.12, 0.2, 0.46, 0.34], [-0.44, 0.14, 0.2, 0.44, 0.34]], BRIGHT, 65, 40, 0.42), red = yield* crown([[0, 0.24, 0, 0.5, 0.42], [-0.4, 0.14, 0.1, 0.4, 0.3]], EMBER, 66, 30, 0.4);
  const at = (list: number[][]) => list.map(([x, z, s]): Placement => ({ m: place(x, y(x, z) - 0.06, z, x * 5, s) }));
  out.push(instanced(bush, leaves, at([[-0.9, 25.6, 0.9], [4.3, 22.6, 1], [8.7, 26.4, 0.8], [-4.4, 29.0 + 1.6, 0.7], [6.0, 29.2, 0.95], [3.2, 21.6, 0.8]])), instanced(red, leaves, at([[-4.0, 25.2, 1], [8.9, 28.4, 0.9], [-1.0, 21.7, 0.9]])));
  // rowan leaves on the snow and in the water's edge
  const b = new Builder(), fallen: Placement[] = [];
  b.i.push(b.v(new THREE.Vector3(-0.5, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Color(1, 1, 1), 0, 0), b.v(new THREE.Vector3(0, 0.1, 0.32), new THREE.Vector3(0, 1, 0), new THREE.Color(1, 1, 1), 0, 0), b.v(new THREE.Vector3(0.5, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Color(1, 1, 1), 0, 0), b.v(new THREE.Vector3(-0.5, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Color(1, 1, 1), 0, 0), b.v(new THREE.Vector3(0.5, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Color(1, 1, 1), 0, 0), b.v(new THREE.Vector3(0, 0.1, -0.32), new THREE.Vector3(0, 1, 0), new THREE.Color(1, 1, 1), 0, 0));
  for (let i = 0; i < 420; i++) { const [tx, tz] = r() < 0.6 ? [-2.4, 24.4] : [9.6, 30.4], a = r() * 6.28, q = Math.pow(r(), 0.6) * 3.4, x = tx + Math.cos(a) * q, z = tz + Math.sin(a) * q; if (inCove(x, z) && near(x, z) > 0.2) fallen.push({ m: place(x, y(x, z) + 0.06, z, r() * 6.28, 0.12 + r() * 0.08, (r() - 0.5) * 0.6, (r() - 0.5) * 0.6), c: col('#ff8a30').lerp(col('#b8341a'), r()) }); }
  out.push(instanced(b.geo(), grass, fallen, { cast: false }));
  return out;
}

export const springWater = (pipe: Pipeline): THREE.Object3D[] => [...buildPoolWater(pipe, POOLS), ...buildFalls(pipe, [{ x: 0.7, y: POOLS[0].level + 0.05, z: 32.15, heading: 0.03, w: 2.6, to: -44, out: 3.2 }, { x: 3.4, y: POOLS[0].level + 0.04, z: 31.9, heading: 0.2, w: 0.9, to: -40, out: 2.8 }], true)];

const MOSS = col('#66762f'), DAMP = col('#54483a'), CRUST = col('#a8937a'), SLATE = col('#3b3648');
/** Snow gives way to moss, then to pale mineral crust, towards the pools. */
export function springGround(x: number, z: number, snow: THREE.Color) {
  if (!inCove(x, z)) return snow;
  const d = nearestPool(POOLS, x, z) + (fbm2(x * 0.5, z * 0.5, 513) - 0.5) * 2.2, m = fbm2(x * 0.9, z * 0.9, 514);
  return snow.lerp(DAMP, smooth(3.3, 2.5, d)).lerp(MOSS, smooth(2.9, 2.0, d) * smooth(0.3, 0.55, m)).lerp(CRUST, smooth(1.5, 0.8, d)).lerp(SLATE, smooth(0.25, -0.15, edgeDist(x, z)));
}
