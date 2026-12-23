import * as THREE from 'three';
import { around } from '../../props/plan';
import type { Pipeline } from '../../render/pipeline';
import type { Assets } from '../../world/assets';
import { buildBrook } from '../../world/brook';
import { Dresser } from '../../world/dress';
import { crown, grassMaterial, leafMaterial, shuffle, tagged, tuft, col } from '../../world/foliage';
import type { Pieces } from '../../world/land';
import { block, edgeDist, fbm2, heightAt, LEDGES, type P2, rimDist, rng, smooth } from '../../world/layout';
import type { GlowPool } from '../../world/light';
import { instanced, place, type Placement } from '../../world/scatter';
import { type Bloom, CYAN, pool, ROSE } from './plan';
import { BLOSSOM, glowing, lily, lotus, moonbell, strands, WILLOW } from './plants';
import { bed, BRINK, by, down, FALL, FLOOR, GATE, HEAD, LEVEL, LOWER, NX, NZ, onShelf, RUN, SHELF_CHESTS, STREAM } from './shelfplan';

const trodden = around({ clutter: [], rubble: [], puzzles: [], chests: SHELF_CHESTS });

/** Moonbells: two crowds inside the gate, so its light shows through the falling water, and a few round the basin. */
const BELLS: [number, number, number][] = [
  [...by(-1.35, -1.5), 1.15], [...by(1.35, -1.5), 1.2], [...by(-1.5, -0.7), 0.85], [...by(1.5, -0.6), 0.9], [...by(-2.6, 0.9), 0.9], [...by(2.8, 0.9), 1.0],
  [-0.9, 26.6, 0.9], [5.9, 24.0, 1], [5.6, 28.4, 0.85], [0.8, 28.4, 0.8], [-6.7, 32.3, 0.95], [9.7, 25.6, 0.9],
];
const LILIES: [number, number, number][] = [[0.4, 25.8, 0.5], [1.0, 26.6, 0.4], [4.4, 25.2, 0.48], [4.7, 25.9, 0.3], [3.9, 26.6, 0.36], [0.0, 25.0, 0.34]];
let lights: { blooms: Bloom[]; pools: GlowPool[] } | null = null;
export function shelfLight() {
  if (lights) return lights;
  const at = (x: number, z: number, h: number, size: number, c: THREE.Color): Bloom => ({ x, y: heightAt(x, z) + h, z, size, c });
  return (lights = {
    blooms: [...BELLS.map(([x, z, k]) => at(x, z, 0.5 * k, 1.9 * k, CYAN)), ...LILIES.filter((_, i) => i % 2 === 0).map(([x, z]) => at(x, z, 0.7, 1.7, ROSE))],
    pools: [pool(...by(0, -1.2), 3.6, CYAN, 1.5), ...BELLS.map(([x, z, k]) => pool(x, z, 2.6 * k, CYAN, 0.6)), ...LILIES.filter((_, i) => i % 2 === 0).map(([x, z]) => pool(x, z, 2.3, ROSE, 0.8))],
  });
}

export function* buildShelf(A: Assets): Pieces<THREE.Group> {
  const root = new THREE.Group(), D = new Dresser(A, 6131), { r } = D, C = A.cliffs, G = A.own.garden, W = A.own.waterworks, K = A.own.refuge, y = heightAt;
  D.skirt((x, z) => bed(x, z) > 0.05 || rimDist(x, z) > -4, (x, z) => rimDist(x, z) > -3.6 || (x < -2.6 && z < HEAD.z + RUN + 1), LEDGES[0].ring);
  // rock closing round the stair
  for (const [i, z] of [23.4, 25.7, 28, 30.2].entries()) D.put(C, `cliff${i % 3}`, place(-7.7, LOWER - 6 * down(z + 0.7) - 0.4, z, -Math.PI / 2 + (r() - 0.5) * 0.2, [0.62, 1, 0.42]), 0.95);
  for (const [i, z] of [23.0, 25.2, 27.4].entries()) D.put(C, `cliff${(i + 1) % 3}`, place(-3.4, LOWER - 6 * down(z + 1.2) - 0.55, z, Math.PI / 2 + (r() - 0.5) * 0.2, [0.6, 1, 0.4]), 0.95);
  D.put(K, 'stair', place(HEAD.x, LOWER + 0.02, HEAD.z, 0));
  for (let z = 23.2; z < HEAD.z + RUN - 0.5; z += 0.35) block(-3.5, z, 0.4); // the parapet, where the shelf lies right beside the stair

  yield;
  // the gate, rock closing over and beside the room behind it
  D.put(W, 'moon_gate', place(GATE.x, FLOOR + 0.05, GATE.z, GATE.turn, GATE.s), 1.05);
  for (const s of [-1, 1]) { for (const q of [2.3, 2.9, 3.5]) block(...by(s * q, 0), 0.5); for (const q of [-0.9, -1.7, -2.4]) block(...by(s * 2.5, q), 0.7); }
  for (const [side, front, h, a, sx, sz] of [[-3.0, -1.5, 3.0, 0.1, 0.5, 0.5], [3.4, -1.5, 3.3, -0.1, 0.6, 0.6]] as const) { const [x, z] = by(side, front); D.put(C, D.pick('cliff', 3), place(x, FLOOR + h, z, GATE.turn + a, [sx, 1, sz]), 0.95); }
  for (const [side, front, h, s] of [[-1.9, -2.0, 2.7, 1.2], [0.1, -2.1, 3.0, 1.25], [2.1, -2.0, 2.7, 1.2], [3.6, 0.4, -0.2, 1.3], [-3.5, 0.5, -0.2, 1.0]] as const) { const [x, z] = by(side, front); D.put(A.stone, D.pick('rock', 5), place(x, FLOOR + h, z, r() * 6.28, s), 0.9); if (h < 0) block(x, z, 0.6 * s); }

  // the wall behind the open side of the shelf
  for (const [i, [x, z, a]] of ([[3.8, 17.4, 0.4], [6.2, 16.4, 0.45], [8.5, 14.6, 0.7], [10.5, 12.5, 0.8]] as const).entries()) D.put(C, `cliff${i % 3}`, place(x, LOWER - 0.1 - r() * 0.3, z, a, [0.85, 1, 0.8]), 0.95);
  for (const [x, z] of [[0.6, 18.3], [-1.6, 19.2]] as const) D.put(C, D.pick('cliff', 3), place(x, LOWER - 0.45, z, 0.38, [0.7, 1, 0.5]), 0.95);

  // flat stones from the stair to the shallows, through the water and in at the gate; more toward the chest in the open
  const step = (x: number, z: number, s: number) => D.put(G, D.pick('stepstone', 3), place(x, Math.max(y(x, z), LEVEL - 0.1) - 0.05, z, r() * 6.28, s), 0.6 + r() * 0.2);
  for (const [x, z] of [[-5.2, 31.4], [-4.1, 30.7], [-3.0, 29.7], [-2.1, 28.5], [-1.3, 27.6], [-0.8, 26.5], [-0.5, 25.3], [0.0, 24.2], [0.7, 23.3], [1.2, 28.9], [2.4, 28.7], [3.6, 28.5], [5.0, 28.0], [6.2, 26.9], [7.0, 25.7], [7.7, 24.5]] as P2[]) step(x + (r() - 0.5) * 0.25, z + (r() - 0.5) * 0.25, 1 + r() * 0.35);
  D.put(K, 'bench', place(-5.3, y(-5.3, 32.7), 32.7, 0.05)); for (const k of [-0.7, 0, 0.7]) block(-5.3 + k, 32.7, 0.4);
  for (const [x, z, s] of [[-0.9, 23.4, 0.7], [5.2, 23.0, 0.95], [6.0, 29.4, 1.1], [2.7, 30.0, 0.8], [9.9, 24.2, 0.9], [-7.4, 31.4, 0.8], [4.9, 22.0, 1.2], [1.2, 30.4, 0.7]] as const) { D.put(A.stone, D.pick('rock', 5), place(x, y(x, z) - 0.22 * s, z, r() * 6.28, s * 1.1), 0.88); block(x, z, 0.6 * s); }
  yield;
  root.add(D.build(), yield* grow(A));
  return root;
}

function* grow(A: Assets): Pieces<THREE.Group> {
  const root = new THREE.Group(), r = rng(6132), y = heightAt, leaves = leafMaterial(A), white = new THREE.Color(1, 1, 1);
  for (const [k, x, z, s, ry, pal, seed] of [['treeC', 9.6, 20.6, 0.95, 1.2, BLOSSOM, 91], ['treeB', 8.6, 27.4, 0.7, 3.4, WILLOW, 92]] as const) {
    const at = [{ m: place(x, y(x, z) - 0.05, z, ry, s) }];
    root.add(instanced(A.trees.geo[k], A.trees.mat, at), instanced(yield* crown(A.pads[k], pal, seed, 38, 0.5), leaves, at));
    if (pal === WILLOW) root.add(instanced(strands(A.pads[k], pal, 93, 18, [1.2, 2.6], 0.15, 0.6), leaves, at));
    block(x, z, 0.7 * s);
  }
  // green hanging over the gate's shoulders
  const swag = yield* crown([[-0.8, 0.1, 0, 0.6, 0.3], [0, 0.16, 0.1, 0.7, 0.34], [0.8, 0.08, 0, 0.6, 0.3]], WILLOW, 94, 44, 0.4), hang = strands([[-0.8, 0, 0.1, 0.5, 0.3], [0.1, 0, 0.15, 0.6, 0.3], [0.9, 0, 0.1, 0.5, 0.3]], WILLOW, 95, 13, [0.5, 1.5], 0.13, 0.2);
  const over = [[-2.7, 0.15, 2.75], [2.5, 0.15, 2.8], [3.7, 0.1, 2.5]].map(([s, f, h]): Placement => { const [x, z] = by(s, f); return { m: place(x, FLOOR + h, z, GATE.turn, 0.95) }; });
  root.add(instanced(swag, leaves, over), instanced(hang, leaves, over));

  const bells: Placement[] = [], pads: Placement[] = [], cups: Placement[] = [];
  for (const [x, z, k] of BELLS) for (let i = 0; i < 4; i++) { const a = r() * 6.28, q = r() * 0.45, px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q; bells.push({ m: place(px, y(px, pz) - 0.02, pz, r() * 6.28, k * (0.75 + r() * 0.5)), c: white }); }
  LILIES.forEach(([x, z, s], i) => { pads.push({ m: place(x, LEVEL + 0.02, z, x * 7, s), c: white }); if (i % 2 === 0) cups.push({ m: place(x + s * 0.5, LEVEL + 0.06, z, z * 3, 1.25), c: white }); });
  root.add(instanced(moonbell(3), glowing(0.8), bells, { cast: false }), instanced(lotus(1, 1), glowing(1.5), cups, { cast: false }));
  root.add(instanced(lily(2), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: THREE.DoubleSide }), pads, { cast: false }));

  const short: Placement[] = [], tall: Placement[] = [], c1 = col('#2f6f62'), c2 = col('#63a08a');
  for (let x = -8; x < 10.8; x += 0.24, yield) for (let z = 20; z < 32.6; z += 0.24) {
    const wx = x + (r() - 0.5) * 0.28, wz = z + (r() - 0.5) * 0.28, q = r(), tone = r(), turn = r() * 6.28, wet = bed(wx, wz);
    if (!onShelf(wx, wz) || edgeDist(wx, wz) < 0.25 || wet > 0.3 || trodden(wx, wz) > q) continue;
    const front = (wx - GATE.x) * NX + (wz - GATE.z) * NZ, side = Math.abs((wx - GATE.x) * NZ - (wz - GATE.z) * NX);
    if (side < 2.2 && front < 2.6) continue; // bare wet stone behind the water
    const n = fbm2(wx * 0.4, wz * 0.4, 611);
    if (q > smooth(0.36, 0.62, n) + smooth(0.02, 0.2, wet) * 0.5) continue;
    (n > 0.58 || wet > 0.05 ? tall : short).push({ m: place(wx, y(wx, wz) - 0.03, wz, turn, 0.8 + tone * 0.5), c: c1.clone().lerp(c2, tone * 0.7).multiplyScalar(0.8 + tone * 0.3) });
  }
  const grass = grassMaterial();
  root.add(tagged(instanced(tuft(96, 9, 0.38, 0.05, 0.26), grass, shuffle(short, r), { cell: 12, cast: false })), tagged(instanced(tuft(97, 8, 0.72, 0.046, 0.2), grass, shuffle(tall, r), { cell: 12, cast: false })));
  return root;
}

export function shelfWater(pipe: Pipeline): Pieces<THREE.Object3D[]> {
  return buildBrook(pipe, {
    level: LEVEL, area: [-2.4, 21.8, 7.6, 31.4], flow: STREAM, parts: true, tint: new THREE.Color(0.50, 0.75, 1.0),
    falls: [{ ...FALL, y: LOWER - 0.12, to: LEVEL }, { x: BRINK.x, y: LEVEL + 0.01, z: BRINK.z, heading: 0.35, w: 2.1, to: -52, out: 3.6 }],
  });
}

const WET = col('#2c3b45'), MOSS = col('#356458'), GRAVEL = col('#55636c');
/** Broad ground colour of the shelf: moss, and dark wet stone toward the water and the gate. */
export function shelfGround(x: number, z: number, out: THREE.Color) {
  const a = fbm2(x * 0.3, z * 0.3, 621), b = fbm2(x * 0.7, z * 0.7, 622), near = smooth(4.2, 1.6, Math.hypot(x - GATE.x, z - GATE.z));
  return out.copy(MOSS).lerp(GRAVEL, smooth(0.5, 0.66, a) * 0.6).lerp(WET, Math.max(smooth(0.52, 0.34, b) * 0.6, near * 0.8, smooth(0.0, 0.4, bed(x, z)) * 0.85));
}
