import * as THREE from 'three';
import type { Encounter } from '../../enemies/enemies';
import type { Hidden } from '../map';
import { around, type ChestSpot } from '../../props/plan';
import { patch } from '../../render/material';
import type { Pipeline } from '../../render/pipeline';
import type { WildlifePlan } from '../../wildlife';
import type { Assets } from '../../world/assets';
import { buildBrook, type Fall } from '../../world/brook';
import { Dresser } from '../../world/dress';
import { Builder, col, crown, crowns, grassMaterial, leaf, leafMaterial, type Pad, type Palette, petalMaterial, shuffle, tagged, tuft, UP } from '../../world/foliage';
import { type Pieces } from '../../world/land';
import { block, edgeDist, fbm2, heightAt, type Ledge, LEDGES, type P2, noise2, rimDist, rng, smooth } from '../../world/layout';
import type { SunPool } from '../../world/light';
import { instanced, place, type Placement } from '../../world/scatter';

/**
 * Summer's Ledge: a shelf six metres below the south rim, out of the wind, where autumn never came. A long stair leads down from a small roofed
 * gate at the end of an overgrown trail. Travellers once rested here: a shelter cut into the cliff, a vine arbor, garden beds, a bench over the mist.
 * A spring crosses it. The strongbox behind the stream opens for whoever drives the intruders out.
 */
const FLOOR = -6, HEAD = { x: -21, z: 19.6 }, RUN = 9.25;
const HOLLOW = { x: -31, z: 24.9 }, ARBOR = { x: -25.4, z: 27.4, ry: 0.06 }, BENCH = { x: -28.6, z: 35.2 };
const BEDS: [number, number, number][] = [[-35.0, 27.0, 0.05], [-34.9, 29.3, -0.06]];
const SPRING = { x: -38.6, y: -2.6, z: 25.7 }, STREAM: P2[] = [[-38.6, 26.9], [-38.4, 29.4], [-37.5, 32], [-38.2, 34.4], [-38.6, 37.4]], LEVEL = FLOOR - 0.13;

const down = (z: number) => Math.min(1, Math.max(0, (z - HEAD.z) / RUN));
/** 0 on the bank to 1 in the middle of the stream or its pool. */
function bed(x: number, z: number) {
  let d = Infinity;
  for (let i = 1; i < STREAM.length; i++) {
    const [ax, az] = STREAM[i - 1], [bx, bz] = STREAM[i], ux = bx - ax, uz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)));
    d = Math.min(d, Math.hypot(x - ax - ux * t, z - az - uz * t));
  }
  const n = (noise2(x * 0.9, z * 0.9, 401) - 0.5) * 0.7, pool = Math.hypot((x - STREAM[0][0]) / 1.15, z - STREAM[0][1] - 0.3);
  return Math.max(smooth(1.35, 0.35, d + n), smooth(2.5, 1.2, pool + n));
}

export const LEDGE: Ledge = {
  outline: [
    [-23.3, 17.4], [-21, 17.0], [-18.7, 17.4], [-18.7, 22], [-18.7, 26], [-18.2, 29], [-16.6, 31.4], [-17.2, 34.6], [-21.4, 36.6], [-27, 37.4], [-33, 36.8], [-39, 37.4], [-44.4, 35.2],
    [-46.4, 31], [-44.8, 27.2], [-39.6, 25.4], [-33, 24.6], [-27, 24.2], [-23.6, 24.4], [-23.3, 23], [-23.3, 20],
  ],
  floor(x, z, h) {
    if (z < HEAD.z) return h;
    if (x > -23.6 && z < HEAD.z + RUN) return FLOOR * down(z) - 0.12 * smooth(0, 0.05, down(z)) * smooth(1, 0.97, down(z));
    return FLOOR + (fbm2(x * 0.3, z * 0.3, 402) - 0.5) * 0.22 - bed(x, z) * 0.42;
  },
  under: (x, z) => (x > -23.6 && x < -18 && z > HEAD.z - 0.2 && z < HEAD.z + RUN + 0.3 ? 0.4 + 1.6 * smooth(1.5, 2.0, Math.abs(x - HEAD.x)) : 0),
};
/** Keeps the ground level where the stair begins. */
export const levelHead = (x: number, z: number, h: number) => h * smooth(1.8, 4.6, Math.hypot(x - HEAD.x, (z - HEAD.z) * 0.8));

/** Metres inside the ledge, counting only the shelf and not the stair. */
const inside = (x: number, z: number) => (x > -23.8 && z < HEAD.z + RUN + 0.4 ? -1 : edgeDist(x, z) - Math.max(0, rimDist(x, z)));
export const onLedge = (x: number, z: number) => z > 23.5 && rimDist(x, z) < -0.5 && x < -15 && x > -48;

/** Trail from the south path to the gate: 1 in the middle, 0 a metre or so beside it. Grass thins out here. */
const TRAIL: P2[] = [[-17.6, 11], [-19.4, 14], [-21, 17], [-21, 19.4]];
export function trail(x: number, z: number) {
  let d = Infinity;
  for (let i = 1; i < TRAIL.length; i++) for (let t = 0; t <= 1; t += 0.1) d = Math.min(d, Math.hypot(x - TRAIL[i - 1][0] - (TRAIL[i][0] - TRAIL[i - 1][0]) * t, z - TRAIL[i - 1][1] - (TRAIL[i][1] - TRAIL[i - 1][1]) * t));
  return smooth(1.5, 0.5, d);
}

/** The sun map is read where the light would meet height 0, so pools for low ground sit a little to the side. */
const pool = (x: number, z: number, r: number, k: number): SunPool => [x - FLOOR * 0.65, z + FLOOR * 0.126, r, k];
export const LEDGE_POOLS: SunPool[] = [
  [-20.6, 17.6, 2.4, 0.84], pool(-21, 26, 2.8, 0.8), pool(-29, 30.6, 5.6, 0.98), pool(-38.4, 28.4, 3.6, 0.95), pool(-42.8, 31, 3.4, 0.9), pool(-28.6, 35, 3.4, 0.84), pool(-21.4, 32.6, 3.2, 0.8), pool(-31, 25, 2.6, 0.7),
];
export const LEDGE_CHEST: ChestSpot = { id: 'ledge', kind: 'coffer', x: -43.4, z: 31.6, ry: 0.9, sealed: true, items: 3, best: 'rare' };
const clear = around({ clutter: [], rubble: [], puzzles: [], chests: [LEDGE_CHEST] });

/**
 * For a hero who went looking: autumn's creatures in the summer garden, and the machines that lead them. As hard as the pillar plaza
 * (tools/balance.mjs, no gear: an average player falls 3 times in 4, a strong one 1 in 5).
 */
export const LEDGE_FIGHT: Encounter = {
  at: [-28.6, 31], wake: 6.4, level: 2, opens: 'ledge', waves: [
    [{ kind: 'rustling', x: -26.6, z: 32.6 }, { kind: 'rustling', x: -31.6, z: 32.4 }, { kind: 'rustling', x: -29.4, z: 28.8 }, { kind: 'rustling', x: -24.6, z: 30.2 }],
    [{ kind: 'scrapjaw', x: -33.6, z: 33.6, elite: true, power: 'ringing' }, { kind: 'scrapjaw', x: -24.2, z: 34.2 }, { kind: 'rustling', x: -35.2, z: 31.4 }, { kind: 'rustling', x: -22.4, z: 31.6 }],
  ],
};
export const LEDGE_LIFE: Pick<Required<WildlifePlan>, 'flutter' | 'fireflies'> = {
  flutter: [{ kind: 'butterfly', patches: [[-34.8, 28.4, 2.2, 6], [-42.6, 29.4, 2.4, 5], [-26, 33.6, 3, 5], [-20.6, 32.4, 2, 3]] }],
  fireflies: { strength: 0.45, patches: [[-41.6, 28, 3, 12], [-24.6, 27, 3, 10], [-20, 33, 2.6, 8]] },
};
export const LEDGE_FIRE: [number, number, number] = [HOLLOW.x, 1.05, HOLLOW.z - 1.3];
export const LEDGE_FOUND: Hidden = { id: 'autumn/ledge', at: [-27, 31], r: 7 };

// --- what is built here
export function* buildLedge(A: Assets): Pieces<THREE.Group> {
  const root = new THREE.Group(), D = new Dresser(A, 8120), K = A.own.refuge, { r } = D, S = A.stone, y = (x: number, z: number) => heightAt(x, z);
  const ring = LEDGES[0].ring;
  // the shelf's own cliff, left out where it backs onto the plateau and beside the stair, whose sides need slimmer pieces
  D.skirt((x, z) => bed(x, z) > 0.1 || rimDist(x, z) > -5 || Math.abs(x - BENCH.x) < 2.4, (x, z) => rimDist(x, z) > -4.6 || (x > -24 && z < HEAD.z + RUN + 1), ring);
  for (const [i, z] of [21.6, 23.9, 26.2, 28.5, 30.4].entries()) D.put(A.cliffs, `cliff${i % 3}`, place(-18.7 + (i > 3 ? 0.4 : 0), FLOOR * down(z + 0.7) - 0.4, z, Math.PI / 2 + (r() - 0.5) * 0.2, [0.62, 1, 0.42]), 0.95);
  for (const [i, z] of [21.8, 24, 26.1].entries()) D.put(A.cliffs, `cliff${(i + 1) % 3}`, place(-23.0, FLOOR * down(z + 1.2) - 0.55, z, -Math.PI / 2 + (r() - 0.5) * 0.2, [0.6, 1, 0.4]), 0.95);
  for (const [x, z, a] of [[-16.6, 20.0, 0.3], [-25.4, 20.3, -0.25]]) D.put(A.cliffs, 'cliff2', place(x, -0.3, z - 0.9, a, [0.7, 1, 0.8]), 0.95);
  D.put(K, 'stair', place(HEAD.x, 0.02, HEAD.z, 0));
  D.put(K, 'gate', place(HEAD.x, y(HEAD.x, 18.4) - 0.04, 18.4, 0.03));
  for (const s of [-1, 1]) block(HEAD.x + s * 1.78, 18.4, 0.5);
  for (let z = 23.6; z < HEAD.z + RUN - 0.5; z += 0.35) block(-22.9, z, 0.4); // the parapet, where the shelf lies right beside the stair

  // --- the wall behind: the shelter's front, and rock closing round it
  const { x: hx, z: hz } = HOLLOW;
  D.put(K, 'hollow', place(hx, FLOOR + 0.06, hz, 0));
  for (const [dx, r0] of [[-3.0, 1.1], [-1.8, 0.7], [1.8, 0.7], [3.0, 1.1]]) block(hx + dx, hz - 0.3, r0);
  block(hx, hz - 1.6, 0.9);
  D.put(A.cliffs, 'cliff1', place(hx - 0.4, 0.1, 20.6, 0.05, [1.05, 1, 0.55]), 0.95); // set back: the shelter's roof makes a step in the cliff
  D.put(A.cliffs, 'cliff0', place(hx - 5.6, -0.1, 21.9, -0.1, [0.72, 1, 0.8])); D.put(A.cliffs, 'cliff2', place(hx + 5.4, -0.15, 21.5, 0.12, [0.74, 1, 0.8]));
  for (const [dx, dy, dz, s, a] of [[-2.2, 3.4, -1.2, 1.5, 0.4], [0.2, 3.5, -1.5, 1.7, 2.1], [2.3, 3.2, -1.2, 1.5, 4], [-3.6, 2.2, -0.9, 1.5, 1], [3.7, 2.0, -0.9, 1.6, 5]]) D.put(K, D.pick('mossrock', 3), place(hx + dx, FLOOR + dy + 0.2, hz + dz, a, s * 0.8), 0.95);
  D.put(K, 'spout', place(SPRING.x, SPRING.y + 0.12, SPRING.z - 1.1, 0.06, 1.15));
  for (const [x, z, s, a] of [[-40.9, 26.5, 1.3, 0.3], [-36.2, 25.9, 1.2, 2], [-41.3, 27.9, 0.8, 4], [-36.3, 27.7, 0.6, 1], [-39.9, 33.2, 0.7, 2.4], [-36.4, 34.4, 0.8, 5], [-40.2, 35.8, 1.1, 1.2], [-36.8, 36.4, 1.0, 3.3], [-27.2, 25.4, 1.1, 2.7]]) D.put(K, D.pick('mossrock', 3), place(x, y(x, z) - 0.2 * s, z, a, s), 0.9);
  // stones to cross on, left flat by many feet
  for (const [x, z, a] of [[-36.6, 31.0, 0.3], [-37.5, 31.3, 1.4], [-38.5, 31.2, 2.2], [-39.4, 31.5, 0.8]]) D.put(S, 'block3', place(x, LEVEL - 0.43, z, a, [1.05, 0.85, 1.0]), 1.05);

  D.put(K, 'arbor', place(ARBOR.x, y(ARBOR.x, ARBOR.z), ARBOR.z, ARBOR.ry));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) block(ARBOR.x + sx * 1.55, ARBOR.z + sz * 0.95, 0.24);
  for (const [x, z, a] of BEDS) { D.put(K, 'bed', place(x, y(x, z) - 0.02, z, a)); for (const k of [-0.8, 0, 0.8]) block(x + k, z, 0.66); }
  D.put(K, 'bench', place(BENCH.x, y(BENCH.x, BENCH.z), BENCH.z, 0.05)); for (const k of [-0.7, 0, 0.7]) block(BENCH.x + k, BENCH.z, 0.4);

  // flagstones: the trail above, the foot of the stair, and a worn way to the shelter and the stream
  const flags: Placement[] = [], steps: P2[] = [], slab = (x: number, z: number, s: number) => {
    if (bed(x, z) > 0.05 || (edgeDist(x, z) < 0.7)) return;
    steps.push([x, z]);
    const v = 0.62 + r() * 0.26;
    flags.push({ m: place(x, y(x, z) - 0.245 * s + r() * 0.02, z, r() * 6.28, s, (r() - 0.5) * 0.05, (r() - 0.5) * 0.05), c: new THREE.Color(v, v * 1.0, v * 0.93) });
  };
  const way = (pts: P2[], step: number, spread: number, s: number) => { for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 0; d < L; d += step) slab(a[0] + ((b[0] - a[0]) * d) / L + (r() - 0.5) * spread, a[1] + ((b[1] - a[1]) * d) / L + (r() - 0.5) * spread, s * (0.85 + r() * 0.3)); } };
  way(TRAIL, 0.8, 0.9, 0.8);
  way([[-21, 29.3], [-22.4, 30.6], [-26, 30.4], [-31, 29.6], [-33.4, 31], [-36.0, 31]], 0.62, 1.2, 0.95); way([[-31, 29.6], [-31, 25.9]], 0.55, 1.5, 1.0); way([[-28.6, 30.2], [-28.6, 34.2]], 0.75, 0.6, 0.85); way([[-39.9, 31.5], [-42.2, 31.6]], 0.7, 0.7, 0.85);
  const slate = A.own.paving.mat; // clean of the soil the road's stones carry
  root.add(instanced(A.paving.geo.l0, slate, flags.filter((_, i) => i % 3 === 0), { cast: false, order: 2 }), instanced(A.paving.geo.s0, slate, flags.filter((_, i) => i % 3 === 1), { cast: false, order: 2 }), instanced(A.paving.geo.s1, slate, flags.filter((_, i) => i % 3 === 2), { cast: false, order: 2 }));
  yield;
  root.add(D.build(), yield* grow(A, steps));
  return root;
}

// --- what grows here
const LEAF: Palette = { gap: col('#16240f'), deep: col('#2f5a18'), mid: col('#6ba02c'), top: col('#aed14e'), accent: col('#d8ea84') };
const IVY: Palette = { gap: col('#1d3a16'), deep: col('#2a5a20'), mid: col('#4d8a2c'), top: col('#86bb45'), accent: col('#b8dc78') };
const BLOSSOM: Palette = { gap: col('#5a4a3a'), deep: col('#b8858c'), mid: col('#ffc9d2').multiplyScalar(1.15), top: col('#fff0f4').multiplyScalar(1.4), accent: col('#a6cc58') };

/** A low plant with one flower head per stalk: a ring of petals round a yellow eye. */
function daisies(seed: number, petal: string, eye: string, heads: number, h: number, size: number): THREE.BufferGeometry {
  const b = new Builder(), r = rng(seed), stem = col('#4f7a2a'), P = col(petal), E = col(eye);
  for (let i = 0; i < heads; i++) {
    const a = r() * 6.28, q = 0.05 + r() * 0.24, hh = h * (0.7 + r() * 0.5), ph = r() * 6, foot = new THREE.Vector3(Math.cos(a) * q * 0.4, 0, Math.sin(a) * q * 0.4), top = new THREE.Vector3(Math.cos(a) * q, hh, Math.sin(a) * q), w = 0.012;
    b.i.push(b.v(foot.clone().setX(foot.x - w), UP, stem, 0, ph), b.v(foot.clone().setX(foot.x + w), UP, stem, 0, ph), b.v(top, UP, stem, 1, ph));
    leaf(b, foot.clone().lerp(top, 0.25), new THREE.Vector3(Math.cos(a * 3), 0.7, Math.sin(a * 3)).normalize(), UP, 0.17, 0.05, UP, stem, 0.4, ph);
    const face = new THREE.Vector3(Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35 + 0.3).normalize(), side = new THREE.Vector3(1, 0, 0).cross(face).normalize(), up = face.clone().cross(side).normalize();
    for (let k = 0; k < 7; k++) { const t = (k / 7) * 6.28 + r() * 0.2; leaf(b, top, side.clone().multiplyScalar(Math.cos(t)).addScaledVector(up, Math.sin(t)).addScaledVector(face, 0.15).normalize(), face, size, size * 0.62, UP, P.clone().multiplyScalar(0.88 + r() * 0.2), 1, ph); }
    leaf(b, top.clone().addScaledVector(face, 0.012).addScaledVector(side, -size * 0.28), side, face, size * 0.56, size * 0.6, UP, E, 1, ph);
  }
  return b.geo();
}
/** Arching fronds with paired leaflets. */
function fern(seed: number): THREE.BufferGeometry {
  const b = new Builder(), r = rng(seed), lo = col('#2f6420'), hi = col('#86b840');
  for (let f = 0; f < 8; f++) {
    const a = (f / 8) * 6.28 + r() * 0.5, L = 0.55 + r() * 0.3, d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), s = new THREE.Vector3(-d.z, 0, d.x), ph = r() * 6;
    for (let k = 1; k <= 8; k++) {
      const t = k / 8, at = d.clone().multiplyScalar(L * t).setY(L * (1.15 * t - 0.95 * t * t) + 0.04), w = 0.2 * Math.sin(Math.PI * (0.12 + 0.86 * t)), c = lo.clone().lerp(hi, t * 0.8 + r() * 0.2);
      for (const q of [-1, 1]) leaf(b, at, s.clone().multiplyScalar(q).addScaledVector(d, 0.45).normalize(), UP, w, w * 0.42, UP, c, t * 0.8, ph);
    }
  }
  return b.geo();
}
/** Rows of broad leaves, as in a kitchen garden. */
function greens(seed: number): THREE.BufferGeometry {
  const b = new Builder(), r = rng(seed);
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * 6.28 + r(), up = k < 4 ? 1.1 : 0.45, L = k < 4 ? 0.2 : 0.3, c = col(k < 4 ? '#b9d868' : '#5d9a34').multiplyScalar(0.9 + r() * 0.2);
    leaf(b, new THREE.Vector3(0, 0.02, 0), new THREE.Vector3(Math.cos(a), up, Math.sin(a)).normalize(), UP, L, L * 0.8, UP, c, 0.3, a);
  }
  return b.geo();
}

/** The shared trees' warm glow would turn green leaves brown, so this one is cool. */
const FRESH = 'outgoingLight += diffuseColor.rgb * vec3(0.22, 0.34, 0.12);';

function* grow(A: Assets, steps: P2[]): Pieces<THREE.Group> {
  const root = new THREE.Group(), r = rng(8121), y = heightAt;
  const leafMat = leafMaterial(A, { translucent: 0.12, lit: 0.3, late: FRESH }), grassMat = grassMaterial({ translucent: 0.08, lit: 0.26, late: 'outgoingLight += diffuseColor.rgb * vec3(0.10, 0.16, 0.05);' }), petals = petalMaterial();

  // trees: an apple in blossom over the strongbox, green ones where the shelf ends
  for (const [k, x, z, s, ry, pal, seed] of [['treeB', -44.0, 29.0, 1.0, 0.7, BLOSSOM, 31], ['treeB', -18.9, 32.4, 0.85, 2.4, LEAF, 32], ['treeC', -23.2, 35.0, 1.05, 1.2, LEAF, 33], ['treeC', -34.6, 25.6, 0.95, 4.2, BLOSSOM, 34]] as const) {
    yield;
    const at = [{ m: place(x, y(x, z) - 0.05, z, ry, s) }];
    root.add(instanced(A.trees.geo[k], A.trees.mat, at), crowns(yield* crown(A.pads[k], pal, seed, 40, 0.6), leafMat, at));
    block(x, z, (k === 'treeB' ? 0.85 : 0.6) * s);
  }

  // ivy: curtains down the wall, over the shelter, the arbor and the gate. Each strand is a column of small pads
  const hang = (seed: number, w: number, h: number): Pieces<THREE.BufferGeometry> => {
    const q = rng(seed), pads: Pad[] = [];
    for (let i = 0; i < 4; i++) { const x = (i / 3 - 0.5) * w, L = h * (0.5 + q() * 0.5); for (let d = 0; d < L; d += 0.34) pads.push([x + (q() - 0.5) * 0.24, -d, 0.05 + q() * 0.1, 0.34 * (1 - (d / L) * 0.45), 0.24]); }
    return crown(pads, IVY, seed, 34, 0.34);
  };
  const vines = [yield* hang(51, 1.5, 2.8), yield* hang(52, 1.2, 1.7), yield* crown([[0, 0.1, 0, 0.7, 0.26], [0.8, 0.06, 0.2, 0.6, 0.24], [-0.8, 0.08, -0.1, 0.6, 0.24]], IVY, 53, 40, 0.36)], put: Placement[][] = [[], [], []];
  const v = (k: number, x: number, h: number, z: number, a = 0, s = 1) => put[k].push({ m: place(x, h, z, a, s) });
  for (const [x, z] of [[-44.6, 26.5], [-41.8, 25.3], [-36.6, 24.9], [-35.2, 24.6], [-27.4, 24.0], [-25.4, 23.7], [-43.2, 25.8]]) v(r() < 0.6 ? 0 : 1, x, -0.4 - r() * 1.4, z - 0.1, (r() - 0.5) * 0.4, 0.95 + r() * 0.35);
  for (const [dx, h, dz, k] of [[-2.0, 3.6, -0.3, 1], [1.9, 3.5, -0.3, 1], [-0.3, 3.75, -0.5, 2], [2.9, 2.6, -0.1, 1], [-3.2, 2.7, -0.1, 0]] as const) v(k, HOLLOW.x + dx, FLOOR + h, HOLLOW.z + dz + 0.1, 0, 0.85);
  for (const [dx, dz] of [[-1.3, -0.6], [0.2, -0.3], [1.4, -0.7], [-0.6, 0.6], [1.0, 0.6]]) v(2, ARBOR.x + dx, FLOOR + 2.72, ARBOR.z + dz, r() * 6, 0.95);
  v(1, ARBOR.x - 1.6, FLOOR + 2.6, ARBOR.z + 1.05, 0.2, 0.9); v(1, ARBOR.x + 1.7, FLOOR + 2.6, ARBOR.z - 0.4, 1.4, 0.8);
  v(2, HEAD.x - 1.5, y(HEAD.x, 18.4) + 3.05, 18.6, 0.4, 0.62); v(1, HEAD.x - 1.85, y(HEAD.x, 18.4) + 2.8, 18.75, 0, 0.72); v(2, HEAD.x + 2.2, 0.3, 19.6, 1, 0.6); v(2, HEAD.x - 2.2, 0.3, 20.3, 1, 0.7);
  vines.forEach((g, i) => root.add(instanced(g, leafMat, put[i])));

  yield;
  // bushes at the foot of the wall and along the brink
  const bushes = [yield* crown([[0, 0.24, 0, 0.72, 0.5], [0.6, 0.14, 0.2, 0.5, 0.36], [-0.5, 0.16, 0.25, 0.5, 0.36]], LEAF, 61, 42, 0.46), yield* crown([[0, 0.22, 0, 0.6, 0.44], [0.42, 0.12, -0.2, 0.42, 0.3]], BLOSSOM, 62, 42, 0.4)], bs: Placement[][] = [[], []];
  for (const [x, z, s, k] of [[-28.0, 26.0, 1, 0], [-23.6, 25.5, 1.1, 0], [-22.9, 28.0, 0.8, 1], [-37.0, 26.6, 0.7, 0], [-42.4, 27.0, 1.1, 0], [-45.2, 31.6, 1, 0], [-44.0, 34.2, 1.15, 0], [-41.6, 35.7, 0.8, 1], [-34.8, 35.8, 1, 0], [-32.4, 36.0, 0.75, 1], [-24.9, 36.3, 0.9, 0], [-20.4, 35.8, 1.1, 0], [-17.9, 34.0, 0.9, 0], [-17.9, 31.2, 0.8, 1]] as const) bs[k].push({ m: place(x, y(x, z) - 0.06, z, x * 5, s) });
  bushes.forEach((g, i) => root.add(instanced(g, leafMat, bs[i])));

  yield;
  // meadow
  const worn = (x: number, z: number) => Math.max(clear(x, z), smooth(0.62, 0.3, Math.min(9, ...steps.map(([a, b]) => Math.hypot(x - a, z - b)))) * 0.96, x > HOLLOW.x - 1.7 && x < HOLLOW.x + 1.7 && z < 25.6 ? 1 : 0, smooth(1.4, 0.9, Math.abs(x - HEAD.x) + Math.max(0, z - 30.4)), ...BEDS.map(([a, b]) => (Math.abs(x - a) < 1.5 && Math.abs(z - b) < 0.8 ? 1 : 0)));
  const geos = [tuft(1, 9, 0.46, 0.05, 0.24), tuft(2, 8, 0.66, 0.045, 0.2), tuft(3, 10, 0.32, 0.05, 0.28)], lists: Placement[][] = [[], [], []], blooms: Placement[][] = [[], [], []], ferns: Placement[] = [];
  const g1 = col('#6f9434'), g2 = col('#8fae44'), g3 = col('#4a7630'), g4 = col('#b4b85c');
  for (let x = -47; x < -15.5; x += 0.24, yield) for (let z = 23.8; z < 38; z += 0.24) {
    const wx = x + (r() - 0.5) * 0.28, wz = z + (r() - 0.5) * 0.28, e = inside(wx, wz), wet = bed(wx, wz), q = r(), pick = r(), tone = r(), turn = r() * 6.28, bloom = r();
    if (e < 0.2 || wet > 0.42) continue;
    const n = fbm2(wx * 0.4, wz * 0.4, 411), lush = smooth(0.02, 0.3, wet), w = worn(wx, wz);
    if (q > (0.5 + 0.7 * smooth(0.34, 0.6, n) + lush * 0.5) * (1 - w)) continue;
    const c = g1.clone().lerp(g2, smooth(0.4, 0.7, n)).lerp(g3, smooth(0.5, 0.3, fbm2(wx * 0.25, wz * 0.25, 412)) * 0.8 + lush * 0.4).lerp(g4, tone * 0.22).multiplyScalar(0.85 + tone * 0.3), tall = smooth(0.5, 0.66, n) + lush;
    lists[pick < tall * 0.6 ? 1 : pick < 0.5 ? 2 : 0].push({ m: place(wx, y(wx, wz) - 0.03, wz, turn, 0.8 + tone * 0.5), c });
    const patchy = smooth(0.52, 0.7, noise2(wx * 0.45, wz * 0.45, 413));
    if (bloom < 0.10 * patchy + 0.006) blooms[noise2(wx * 0.3, wz * 0.3, 414) > 0.5 ? 0 : bloom < 0.03 ? 2 : 1].push({ m: place(wx, y(wx, wz) - 0.01, wz, turn, 0.85 + tone * 0.4) });
    if (wet > 0.02 && wet < 0.3 && bloom > 0.93) ferns.push({ m: place(wx, y(wx, wz) - 0.02, wz, turn, 0.8 + tone * 0.5) });
  }
  for (const [x, z] of [[-26.9, 26.2], [-29.0, 25.8], [-33.0, 25.8], [-41.8, 28.6], [-23.9, 26.8], [-45, 29.8]]) ferns.push({ m: place(x, y(x, z), z, x * 3, 1.15) });
  for (const [i, g] of geos.entries()) { yield; root.add(tagged(instanced(g, grassMat, shuffle(lists[i], r), { cell: 12, cast: false }))); }
  // green creeping up through the gate: the first sign of what lies below
  const hint: Placement[] = [];
  for (let i = 0; i < 520; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * 4, x = HEAD.x + Math.cos(a) * q * 0.8, z = 18.6 - Math.abs(Math.sin(a) * q) * 1.1 + 1.0; if (Math.abs(x - HEAD.x) < 1.1 * r() || rimDist(x, z) < 0.3) continue; hint.push({ m: place(x, y(x, z) - 0.03, z, r() * 6.28, (0.95 - q * 0.12) * (0.8 + r() * 0.4)), c: g1.clone().lerp(g2, r()).multiplyScalar(0.95) }); if (r() < 0.07) blooms[0].push({ m: place(x, y(x, z), z, r() * 6, 0.9) }); }
  root.add(tagged(instanced(geos[0], grassMat, hint, { cell: 12, cast: false })));
  [daisies(71, '#ffffff', '#f2b32c', 5, 0.34, 0.085), daisies(72, '#7f9cf4', '#f6e27a', 6, 0.38, 0.075), daisies(73, '#ffd95a', '#e08a24', 4, 0.3, 0.07)].forEach((g, i) => root.add(instanced(g, petals, blooms[i], { cast: false })));
  root.add(instanced(fern(74), petals, ferns));
  const rows: Placement[] = [];
  for (const [bx, bz, a] of BEDS) for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const u = -1.02 + i * 0.41, w = -0.34 + j * 0.34; rows.push({ m: place(bx + u * Math.cos(a) + w * Math.sin(a), y(bx, bz) + 0.2, bz + w * Math.cos(a) - u * Math.sin(a), r() * 6, 0.8 + r() * 0.35), c: new THREE.Color().setScalar(0.9 + r() * 0.2) }); }
  root.add(instanced(greens(75), petals, rows));

  yield;
  // blossom that has drifted down: petals on grass, stone and water's edge
  const b = new Builder(), fallen: Placement[] = [], flat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), { lit: 0.3, loose: true });
  leaf(b, new THREE.Vector3(-0.5, 0, 0), new THREE.Vector3(1, 0, 0), UP, 1, 0.8, UP, new THREE.Color(1, 1, 1), 0, 0);
  for (let i = 0; i < 1500; i++) {
    const [tx, tz, R] = r() < 0.7 ? [-43.2, 30.2, 4.6] : [-34.4, 27, 3.2], a = r() * 6.28, q = Math.pow(r(), 0.6) * R, x = tx + Math.cos(a) * q, z = tz + Math.sin(a) * q;
    if (inside(x, z) < 0.3 || bed(x, z) > 0.3) continue;
    fallen.push({ m: place(x, y(x, z) + 0.05 + r() * 0.04, z, r() * 6.28, 0.07 + r() * 0.05, (r() - 0.5) * 0.7, (r() - 0.5) * 0.7), c: col('#fbe6de').lerp(col('#f2b8b0'), r() * 0.6) });
  }
  root.add(instanced(b.geo(), flat, fallen, { cast: false, order: 1 }));
  return root;
}

export function ledgeWater(pipe: Pipeline): Pieces<THREE.Object3D[]> {
  const falls: Fall[] = [{ ...SPRING, heading: 0.03, w: 1.0, to: LEVEL, out: 1.15 }, { x: -38.6, y: LEVEL + 0.01, z: 37.35, heading: 0, w: 1.7, to: -44, out: 3.4 }];
  return buildBrook(pipe, { level: LEVEL, area: [-43, 24.4, -34.4, 38.4], flow: STREAM, falls });
}

const MOSS = col('#6a7a36'), LUSH = col('#87994a'), EARTH = col('#5c4a38'), PEBBLE = col('#8d8470');
/** Broad ground colour of the shelf. */
export function ledgeGround(x: number, z: number, out: THREE.Color) {
  const a = fbm2(x * 0.3, z * 0.3, 421), b = fbm2(x * 0.7, z * 0.7, 422);
  return out.copy(MOSS).lerp(LUSH, smooth(0.42, 0.68, a)).lerp(EARTH, smooth(0.52, 0.3, b) * 0.6).lerp(PEBBLE, smooth(0.15, 0.6, bed(x, z)) * 0.9);
}
