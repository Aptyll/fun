import * as THREE from 'three';
import { sounds } from '../../audio/ambience/sources';
import type { Assets } from '../../world/assets';
import { Dresser } from '../../world/dress';
import { Builder, col, crown, grassMaterial, leafMaterial, shuffle, tagged, tuft, type Palette } from '../../world/foliage';
import { piece, type Pieces } from '../../world/land';
import { block, rimDist as edgeDist, fbm2, heightAt, noise2, pathDist, rng, smooth, TELEPORTER } from '../../world/layout';
import { instanced, place, type Placement } from '../../world/scatter';
import { TURN } from './bell';
import { barkMaterial, heapMaterial, needleMaterial, pine, trunk } from './pines';
import { trodden } from './finds';
import { SPRING_POSTS, threshold } from './warmspring';
import { BELL, CABIN, FALL, ICE, lakeDist, LAMPS, LANTERNS } from './plan';

/** Kind, x, z, size, turn. */
type Pine = [0 | 1 | 2 | 3, number, number, number, number];
const PINES: Pine[] = [
  // grove behind the cabin and along the northern rim
  [0, -22.4, -12.2, 1.0, 0.4], [1, -19.4, -14.2, 1.05, 2.1], [0, -10.4, -15.0, 1.1, 1.2], [2, -8.4, -12.4, 1.0, 3.0], [2, -21.0, -8.2, 1.0, 0.2], [3, -9.6, -9.6, 1.1, 0.9],
  [0, 11.4, -14.4, 1.05, 4.0], [1, 15.6, -11.8, 1.0, 0.9], [0, 19.4, -14.2, 0.95, 2.7], [2, 17.4, -8.8, 1.05, 5.0], [1, 24.6, -13.0, 0.95, 3.3], [2, 13.2, -8.4, 0.9, 1.0],
  // framing the arrival and the road
  [1, -26.2, 5.8, 1.0, 1.4], [2, -23.2, 6.6, 1.1, 0.1], [0, -27.8, 9.6, 0.95, 3.9], [3, -21.2, -6.6, 1.1, 2.2], [2, -12.8, 6.8, 1.0, 4.4], [3, -14.6, 5.8, 1.1, 1.0],
  // southern rim
  [0, -17.4, 14.6, 0.95, 5.5], [1, -11.0, 16.0, 0.95, 0.7], [2, -7.0, 16.2, 1.1, 2.4], [3, -4.6, 9.8, 1.0, 0.5], [1, 2.6, 15.4, 0.9, 3.6], [2, 9.6, 14.8, 1.1, 1.8], [0, 16.6, 13.0, 0.9, 4.8],
  [2, 20.6, 8.4, 1.05, 0.6], [1, 24.0, 6.4, 0.95, 2.5], [3, 13.4, 5.6, 1.15, 3.1], [2, 31.6, 3.4, 1.0, 5.9],
];
/** Rowans that kept their leaves: the one hot colour on the pass, set where the eye should go. Trunk, x, z, size, turn. */
const ROWANS: ['treeB' | 'treeC', number, number, number, number][] = [
  ['treeB', -8.4, -7.2, 0.95, 0.6], ['treeB', -25.3, -9.2, 0.9, 2.0], ['treeB', 11.4, -7.2, 1.0, 3.4], ['treeC', 21.0, 3.5, 1.05, 1.1],
  ['treeB', 33.2, -7.2, 0.95, 4.6], ['treeC', 7.6, 9.8, 1.0, 5.3], ['treeB', -14.6, 15.4, 0.95, 2.6],
];
const HEIGHT = [9.6, 8.0, 5.4, 2.7], TRUNK = [0.42, 0.36, 0.25, 0.13];

const JUNIPER: Palette = { gap: col('#0f1d20'), deep: col('#22453f'), mid: col('#5c8580'), top: col('#c6d6e2'), accent: col('#e8f0f8') };
const ROWAN: Palette = { gap: col('#251416'), deep: col('#7a3a14'), mid: col('#c8701c'), top: col('#dfc9a8'), accent: col('#ffb040') };
const ROWAN_CROWN: Palette = { gap: col('#30110f'), deep: col('#a42e12'), mid: col('#ec6218'), top: col('#ff9a3e'), accent: col('#ffc070') };

function* growth(A: Assets): Pieces<THREE.Object3D[]> {
  const out: THREE.Object3D[] = [], needles = needleMaterial(A), bark = barkMaterial(), heap = heapMaterial();
  const shape = [yield* piece(() => pine(3, HEIGHT[0], 3.1, 17)), yield* piece(() => pine(7, HEIGHT[1], 2.8, 15)), yield* piece(() => pine(12, HEIGHT[2], 2.2, 12, 0.08)), yield* piece(() => pine(18, HEIGHT[3], 1.35, 8, 0.03))];
  for (const [k, g] of shape.entries()) {
    yield;
    const at = PINES.filter((p) => p[0] === k).map(([, x, z, s, ry]): Placement => ({ m: place(x, heightAt(x, z) - 0.1, z, ry, s) }));
    out.push(instanced(g.boughs, needles, at, { cell: 24 }), instanced(g.heaps, heap, at, { cell: 34, cast: false }), instanced(trunk(HEIGHT[k], TRUNK[k]), bark, at, { cell: 24 }));
  }
  for (const [k, x, z, s] of PINES) block(x, z, [0.75, 0.65, 0.5, 0.45][k] * s);

  // low growth: snow-dusted juniper, and rowan still holding its orange leaves
  const r = rng(610), low: Placement[][] = [[], [], []];
  for (let i = 0; i < 5200; i++) {
    if (i % 250 === 0) yield;
    const x = -37 + r() * 75, z = -19 + r() * 38, e = edgeDist(x, z), p = pathDist(x, z), l = lakeDist(x, z);
    if (e < 0.9 || p < 0.6 || l < 0.9 || trodden(x, z) > 0.1 || Math.hypot(x - CABIN.x, z - CABIN.z) < 4.6) continue;
    const want = smooth(0.56, 0.72, fbm2(x * 0.28, z * 0.28, 255)) * 0.30 + smooth(2.2, 0.9, l) * 0.05 + smooth(2.4, 0.8, e) * 0.05;
    if (r() > want * 0.5) continue;
    const kind = low[r() < 0.48 ? 0 : r() < 0.6 ? 1 : 2], m = place(x, heightAt(x, z) - 0.08, z, r() * 6.28, 0.7 + r() * 0.55);
    if (threshold(x, z) < 0.3) kind.push({ m });
  }
  const leaves = leafMaterial(A);
  for (const k of ['treeB', 'treeC'] as const) {
    yield;
    const at = ROWANS.filter((t) => t[0] === k).map(([, x, z, s, ry]): Placement => ({ m: place(x, heightAt(x, z) - 0.12, z, ry, s) }));
    out.push(instanced(A.trees.geo[k], A.trees.mat, at, { cell: 24 }), instanced(yield* crown(A.pads[k].map(([x, y, z, q, h]) => [x, y, z, q * 0.94, h * 0.94]), ROWAN_CROWN, 29, 38, 0.52), leaves, at, { cell: 24 }));
  }
  for (const [, x, z] of ROWANS) block(x, z, 0.6);
  yield;
  for (const [i, g] of [yield* crown([[0, 0.16, 0, 0.8, 0.36], [0.62, 0.1, 0.25, 0.5, 0.28], [-0.5, 0.12, 0.3, 0.52, 0.28]], JUNIPER, 71, 40, 0.42),
    yield* crown([[0, 0.2, 0, 0.55, 0.36], [0.4, 0.1, -0.3, 0.4, 0.26]], JUNIPER, 72, 40, 0.4),
    yield* crown([[0, 0.28, 0, 0.55, 0.46], [-0.42, 0.16, 0.1, 0.4, 0.3]], ROWAN, 73, 26, 0.44)].entries()) out.push(instanced(g, leaves, low[i]));

  // straw standing through the snow, reeds round the shore
  const straw: Placement[] = [], reeds: Placement[] = [], c1 = col('#a98d62'), c2 = col('#7d6a58'), frost = col('#c9d2df');
  for (let x = -37; x < 38; x += 0.34, yield) for (let z = -19; z < 19; z += 0.34) {
    const wx = x + (r() - 0.5) * 0.4, wz = z + (r() - 0.5) * 0.4, l = lakeDist(wx, wz), p = pathDist(wx, wz);
    if (edgeDist(wx, wz) < 0.4 || l < 0.15 || trodden(wx, wz) > 0.5) continue;
    const n = fbm2(wx * 0.32, wz * 0.32, 261), c = c1.clone().lerp(c2, r()).lerp(frost, r() * 0.55);
    if (l < 2.4 && r() < smooth(2.4, 0.3, l) * smooth(0.45, 0.6, noise2(wx * 0.5, wz * 0.5, 262)) * 0.75) reeds.push({ m: place(wx, heightAt(wx, wz) - 0.05, wz, r() * 6.28, 0.85 + r() * 0.6), c });
    else if (p > -0.4 && r() < smooth(0.54, 0.74, n) * 0.5 + smooth(1.6, 0.2, p) * 0.10) straw.push({ m: place(wx, heightAt(wx, wz) - 0.06, wz, r() * 6.28, 0.7 + r() * 0.6), c });
  }
  const grass = grassMaterial();
  out.push(tagged(instanced(tuft(31, 7, 0.46, 0.036, 0.16), grass, shuffle(straw, r), { cell: 12, cast: false })), tagged(instanced(tuft(32, 8, 0.95, 0.042, 0.17), grass, shuffle(reeds, r), { cell: 12, cast: false })));
  return out;
}

/** A small pine for the far crags, seen at 10 to 40 pixels. */
export function farPine(seed: number, snow: number): THREE.BufferGeometry {
  const b = new Builder(), r = rng(seed), green = col('#1f3a38'), white = col('#a9b9d2'), c = new THREE.Color(), n = new THREE.Vector3();
  for (let k = 0; k < 5; k++) {
    const y = 0.7 + k * 1.15, R = 1.75 * (1 - k / 5.6), a0 = r() * 6.28, top = new THREE.Vector3(0, y + 1.9, 0);
    for (let i = 0; i < 9; i++) {
      const p = [i, i + 1].map((j, q) => { const a = a0 + (j / 9) * 6.283, w = R * (q ^ (i & 1) ? 1 : 0.68); return new THREE.Vector3(Math.cos(a) * w, y - (w / R) * 0.35, Math.sin(a) * w); });
      n.copy(p[0]).add(p[1]).setY(1.6).normalize();
      const lit = r() < snow ? 1 : 0.15;
      b.i.push(b.v(top, n, c.copy(green).lerp(white, lit * 0.8), 0, 0), b.v(p[1], n, c.copy(green).lerp(white, lit), 0, 0), b.v(p[0], n, c, 0, 0));
    }
  }
  return b.geo();
}

export function* buildProps(A: Assets): Pieces<THREE.Object3D[]> {
  const D = new Dresser({ ...A, cliffs: A.own.bluffs }, 5150, A.own.caps), { r } = D, F = A.own.frost, I = A.own.ice, [tx, tz] = TELEPORTER;
  D.skirt();
  yield;
  const ty = D.terrace(-1);
  D.put(A.machines, 'ring_gate', place(tx - 4.9, ty - 1.9, tz + 4.4, 2.2, 1.0, 0.1, 0.25));
  D.put(A.machines, 'handles', place(tx - 0.6, ty - 0.4, tz + 4.2, 2.6, 1.2));

  // --- the great bell on its terrace
  const [bx, bz] = BELL, by = heightAt(bx, bz) + 0.06, turn = TURN;
  sounds('bell', bx, bz);
  D.put(F, 'belfry', place(bx, by, bz, turn));
  for (const s of [-1, 1]) for (const q of [-1.2, 0, 1.2]) block(bx + s * 2.65 * Math.cos(turn) + q * Math.sin(turn), bz - s * 2.65 * Math.sin(turn) + q * Math.cos(turn), 0.75);
  for (let i = 0; i < 12; i++) { // low kerb round the terrace, open toward the road and the view
    const a = (i / 12) * 6.283 + 0.2, x = bx + Math.cos(a) * 6.7, z = bz + Math.sin(a) * 6.5;
    if (Math.abs(Math.atan2(Math.sin(a - 2.95), Math.cos(a - 2.95))) < 0.5 || edgeDist(x, z) < 0.8) continue;
    D.ruin(i % 3 === 0 ? 'block2' : i % 3 === 1 ? 'block1' : 'block4', x, z, -a + 1.57 + (r() - 0.5) * 0.2, i % 3 === 0 ? 0.85 : 0.95, -0.25, 0.85);
  }
  D.ruin('pillar', bx - 5.6, bz - 5.0, 0.3, 0.95, -0.1); D.ruin('pillar_broken', bx + 5.4, bz + 4.8, 1.1, 1, -0.1); D.ruin('pillar', bx - 6.2, bz + 3.6, 0.9, 0.95, -0.1);

  // --- cabin clearing
  const near = (lx: number, lz: number): [number, number] => [CABIN.x + lx * Math.cos(CABIN.ry) + lz * Math.sin(CABIN.ry), CABIN.z - lx * Math.sin(CABIN.ry) + lz * Math.cos(CABIN.ry)];
  D.put(F, 'cabin', place(CABIN.x, heightAt(...near(0.6, 3)) + 0.02, CABIN.z, CABIN.ry));
  for (const lx of [-2.6, -1.3, 0, 1.3, 2.6]) for (const lz of [-1.4, 0, 1.4]) block(...near(lx, lz), 1.0);
  const own = (n: string, x: number, z: number, ry: number, s = 1, rad = 0) => { D.put(F, n, place(x, heightAt(x, z) - 0.04, z, ry, s)); if (rad) block(x, z, rad); };
  const [wx, wz] = near(4.7, 0.9);
  own('woodpile', wx, wz, CABIN.ry - 0.15, 1, 1.2);
  const rail = (x: number, z: number, ry: number, broken = false) => { own(broken ? 'fence_broken' : 'fence', x, z, ry); for (const q of [-1.2, 0, 1.2]) block(x + Math.cos(ry) * q, z - Math.sin(ry) * q, 0.45); };
  rail(-20.4, -5.0, 0.5); rail(-12.2, -4.4, -0.2); rail(-9.3, -4.9, 0.55, true); rail(-23.0, 1.9, -0.45, true); rail(-11.9, 4.0, 0.12); rail(13.2, 2.9, 0.35); rail(16.8, -4.4, 0.42); rail(-22.2, 8.4, 1.3); rail(-8.6, 14.8, -0.2); rail(9.8, 10.0, 0.5, true);
  for (const l of [...LAMPS, ...LANTERNS]) if (!SPRING_POSTS.includes(l)) own('post', l[0], l[1], l[2], 1, 0.45);

  // --- rock wall and frozen waterfall above the lake
  const C = A.own.bluffs, [fx, fz] = FALL;
  for (const [n, x, y, z, ry, sx, sy, sz] of [['cliff1', -4.6, 7.4, -13.0, 0.35, 0.95, 0.95, 0.9], ['cliff0', -1.8, 8.8, -14.4, 0.1, 0.9, 0.95, 0.9], ['cliff2', 5.6, 8.2, -14.2, -0.2, 1.05, 1, 0.9], ['cliff0', 8.8, 5.8, -13.6, -0.45, 0.9, 0.9, 0.9],
    ['cliff1', 1.8, 8.6, -15.4, 0, 1.2, 1, 0.9], ['cliff2', -7.8, 4.6, -13.2, 0.5, 0.8, 0.8, 0.8]] as const) D.put(C, n, place(x, y, z, ry, [sx, sy, sz]));
  for (const x of [-7.6, -5, -2.6, 0, 2, 4, 6.4, 9]) block(x, -12.0 + Math.abs(x - fx) * 0.05, 1.7);
  D.put(I, 'icefall', place(fx, ICE - 0.05, fz - 0.4, 0.05, [0.95, 0.98, 1]));
  for (const q of [-3, -1, 1, 3]) block(fx + q, fz + 0.7, 1.2);
  for (const [x, z, k, s] of [[-3.6, -9.0, 2, 0.95], [6.4, -8.8, 0, 1.2], [7.6, -7.4, 1, 1.1], [-5.6, -7.8, 1, 1.2], [9.6, 4.4, 0, 0.9], [-9.4, -3.6, 2, 0.7], [31.8, -9.6, 0, 1.1], [-28.6, -8.2, 1, 1.3], [4.6, 8.4, 1, 1.0]] as const) {
    D.put(I, `shard${k}`, place(x, Math.max(ICE, heightAt(x, z)) - 0.08, z, x * 3.3, s));
    block(x, z, 0.6 * s);
  }
  D.put(I, 'icicles', place(bx, by + 5.6, bz + 0.36, turn, [1.2, 0.8, 1])); D.put(I, 'icicles', place(...near3(near(0, 2.98), heightAt(...near(0.6, 3)) + 2.6), CABIN.ry, [2.2, 0.9, 1]));

  // --- old stones and machines under the snow
  D.wall('wall0', -8.0, 6.6, -0.5, 0.9); D.wall('wall1', 20.4, -8.6, 0.45, 1.05); D.wall('wall0', 15.2, 11.2, 0.6, 0.95);
  D.ruin('pillar_broken', -11.4, -1.6, 0.4, 0.95, -0.1); D.ruin('pillar', 11.8, 3.4, 0.2, 0.95, -0.1); D.ruin('steps', 24.6, 3.4, 0.2, 0.9, -0.15, 0);
  D.machine('wreck', -23.4, -7.2, 0.5, 1.1, -0.45, 1.9); D.machine('pod', -18.0, 5.4, 0.9, 1.0, -0.2, 1.1); D.machine('ring_post', 18.6, 5.6, 0.8, 1.05, -0.2, 0.6); D.machine('pod', 9.0, -11.0, -0.6, 1, -0.2, 1.1);
  for (const [x, z, s] of [[-24.4, 3.2, 1], [-9.8, 4.6, 0.9], [10.4, -4.6, 1.1], [19.0, 1.2, 0.9], [-6.2, 11.0, 1], [11.0, 7.8, 0.9], [-27.0, -5.0, 0.9], [30.2, 1.6, 1.1]] as const) D.ruin('rockpile', x, z, x * 3.1, s * 0.8, -0.15, 0.9 * s);
  for (let i = 0; i < 190; i++) {
    const x = -36 + r() * 72, z = -18 + r() * 36, p = pathDist(x, z);
    if (edgeDist(x, z) < 0.8 || p < 0.15 || lakeDist(x, z) < 0.2 || Math.hypot(x - CABIN.x, z - CABIN.z) < 4.8 || r() > 0.8 / (1 + p * 0.5)) continue;
    const big = r() < 0.2, s = big ? 0.8 + r() * 0.5 : 0.35 + r() * 0.35;
    const n = r() < 0.25 ? D.pick('block', 5) : D.pick('rock', 5), turn = r() * 6.28;
    if (threshold(x, z) < 0.3) D.ruin(n, x, z, turn, s, -0.22 * s, big ? 0.7 : 0);
  }
  yield;
  return [D.build(), ...yield* growth(A)];
}

const near3 = ([x, z]: [number, number], y: number): [number, number, number] => [x, y, z];
