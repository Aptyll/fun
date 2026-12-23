import * as THREE from 'three';
import { patch } from '../../render/material';
import type { Assets } from '../../world/assets';
import { Builder, col, crown, crowns, EMBER, flower, grassMaterial, leaf, leafMaterial, petalMaterial, shuffle, tagged, tuft, UP, YELLOW } from '../../world/foliage';
import { type Pieces } from '../../world/land';
import { block, rimDist as edgeDist, fbm2, hash, heightAt, noise2, pathDist, rng, smooth } from '../../world/layout';
import { CRACKS } from '../../world/paving';
import { trodden } from './finds';
import { EAST, mown, ORCHARD } from './orchard';
import { kept } from './traces';
import { instanced, place, type Placement } from '../../world/scatter';

export interface TreeSpot { k: 'treeA' | 'treeB' | 'treeC'; x: number; z: number; s: number; ry: number; y?: number; yellow?: boolean }
const TREES: TreeSpot[] = [
  // framing trees around the teleporter clearing
  { k: 'treeA', x: -5.8, z: -5.6, s: 1.0, ry: 0.4 },
  // the lane from the orchard comes in under the first two
  ...(ORCHARD ? [] : [{ k: 'treeB', x: -0.6, z: 9.6, s: 0.9, ry: 2.2 }, { k: 'treeA', x: 5.2, z: 12.2, s: 0.86, ry: 1.2 }] as TreeSpot[]),
  { k: 'treeB', x: -7.5, z: 12.4, s: 0.95, ry: 4.4 },
  { k: 'treeB', x: -11.8, z: -11.2, s: 1.05, ry: 5.2, yellow: true }, { k: 'treeC', x: -1.6, z: -10.6, s: 1.1, ry: 0.2, yellow: true },
  // along the road west
  { k: 'treeA', x: -19, z: -3.6, s: 0.95, ry: 3.4 }, { k: 'treeB', x: -22.8, z: 12.4, s: 1.0, ry: 0.9 }, { k: 'treeC', x: -14.6, z: 9.8, s: 1.1, ry: 1.7, yellow: true },
  { k: 'treeA', x: -30, z: 14.6, s: 1.05, ry: 2.6 }, { k: 'treeB', x: -43.8, z: 18.6, s: 1.0, ry: 5.6 }, { k: 'treeB', x: -25.4, z: -5.4, s: 0.9, ry: 1.3 },
  { k: 'treeA', x: -40.5, z: -9.2, s: 1.1, ry: 0.3 }, { k: 'treeB', x: -49, z: -10, s: 1.0, ry: 2.2, yellow: true }, { k: 'treeA', x: -53, z: -2.6, s: 0.9, ry: 4.1 },
  { k: 'treeC', x: -44.4, z: -0.6, s: 1.2, ry: 0.7 }, { k: 'treeB', x: -46.4, z: 19.2, s: 1.1, ry: 3.7 }, { k: 'treeC', x: -34, z: -13.4, s: 1.2, ry: 1.9 },
  // along the rims
  { k: 'treeB', x: -20, z: -16.4, s: 0.9, ry: 1.1 }, { k: 'treeC', x: -7.2, z: 17.8, s: 1.2, ry: 0 }, { k: 'treeB', x: -16, z: 17.6, s: 0.95, ry: 2.9 },
];

/** Loose leaves lying on stone and soil, thickest under the canopies. */
function* litter(): Pieces<THREE.Group> {
  const b = new Builder();
  leaf(b, new THREE.Vector3(-0.5, 0, 0), new THREE.Vector3(1, 0, 0), UP, 1, 0.6, UP, new THREE.Color(1, 1, 1), 0, 0);
  const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }));
  const r = rng(333), out: Placement[] = [];
  for (let i = 0; i < (ORCHARD ? 25000 : 15000); i++) {
    if (i % 250 === 0) yield;
    const near = r() < 0.6, t = TREES[Math.floor(r() * TREES.length)], a = r() * 6.28, q = Math.pow(r(), 0.7) * 5.5;
    const x = near ? t.x + Math.cos(a) * q : -61 + r() * (EAST + 59), z = near ? t.z + Math.sin(a) * q : -24 + r() * 46, p = pathDist(x, z);
    if (edgeDist(x, z) < 0.3 || (!near && r() > (p < 0.6 ? 0.75 : 0.3)) || (x > 14 && i % 3)) continue;
    // drifts gather along the paving edges
    if (p < -1.2 && r() < 0.55) continue;
    const c = EMBER.deep.clone().lerp(near && t.yellow ? YELLOW.top : EMBER.top, r()).multiplyScalar(0.7 + r() * 0.4);
    out.push({ m: place(x, heightAt(x, z) + (p < 0 ? 0.10 : 0.05) + r() * 0.02, z, r() * 6.28, 0.13 + r() * 0.11, (r() - 0.5) * 0.6, (r() - 0.5) * 0.6), c });
  }
  return instanced(b.geo(), mat, out, { cast: false, order: 1 });
}

/** Sun passed from leaf to leaf inside a crown, so its shaded side stays orange instead of turning crimson under the violet sky. */
const GLOW = 'outgoingLight += diffuseColor.rgb * uThrough * 0.13;';

export function* buildFoliage(A: Assets): Pieces<THREE.Group> {
  const root = new THREE.Group();
  const leafMat = leafMaterial(A, { translucent: 0.40, lit: 0.22, late: GLOW }), petalMat = petalMaterial(), grassMat = grassMaterial({ translucent: 0.3, lit: 0.2 });

  for (const k of ['treeA', 'treeB', 'treeC'] as const) {
    const spots = TREES.filter((t) => t.k === k);
    const at = (t: TreeSpot): Placement => ({ m: place(t.x, (t.y ?? heightAt(t.x, t.z)) - 0.05, t.z, t.ry, t.s) });
    root.add(instanced(A.trees.geo[k], A.trees.mat, spots.map(at), { cell: 24 }));
    for (const y of [false, true]) {
      const list = spots.filter((t) => !!t.yellow === y).map(at);
      if (!list.length) continue;
      yield;
      root.add(crowns(yield* crown(A.pads[k], y ? YELLOW : EMBER, 11, 40, 0.62), leafMat, list));
    }
    for (const t of spots) block(t.x, t.z, (k === 'treeA' ? 1.15 : k === 'treeB' ? 0.85 : 0.6) * t.s);
  }

  root.add(yield* litter());
  yield;

  // low yellow shrubs hug the path and the drop
  const r = rng(900), shrubs: Placement[][] = [[], [], []];
  const shrubGeo = [
    yield* crown([[0, 0.18, 0, 0.75, 0.38], [0.6, 0.12, 0.25, 0.5, 0.3], [-0.5, 0.14, 0.3, 0.52, 0.3]], YELLOW, 21, 42, 0.52),
    yield* crown([[0, 0.2, 0, 0.6, 0.42], [0.45, 0.1, -0.3, 0.42, 0.28]], YELLOW, 22, 42, 0.5),
    yield* crown([[0, 0.25, 0, 0.62, 0.5], [-0.5, 0.15, 0.1, 0.45, 0.34], [0.4, 0.15, 0.35, 0.4, 0.3]], EMBER, 23, 42, 0.54),
  ];
  for (let i = 0; i < (ORCHARD ? 10800 : 6000); i++) {
    if (i % 250 === 0) yield;
    const x = -62 + r() * (EAST + 61), z = -25 + r() * 49, e = edgeDist(x, z), p = pathDist(x, z);
    if (e < 0.7 || p < 0.45 || trodden(x, z) > 0.1 || mown(x, z) > 0.1) continue;
    const want = smooth(0.56, 0.74, fbm2(x * 0.3, z * 0.3, 55)) * 0.55 + smooth(2.4, 0.6, e) * 0.12 + smooth(2.0, 0.5, p) * 0.10;
    if (r() > want * 0.62) continue;
    const k = r() < 0.45 ? 0 : r() < 0.72 ? 1 : 2;
    if (ORCHARD && k === 2 && x > 14) continue; // nothing orange beside the olive rows, least of all where the hero wakes
    const m = place(x, heightAt(x, z) - 0.05, z, r() * 6.28, 0.75 + r() * 0.6);
    if (Math.hypot(x + 60.4, z - 6.2) > 3.2 && Math.max(kept(x, z), kept(x - 0.7, z), kept(x + 0.7, z), kept(x, z - 0.8)) < 0.1) shrubs[k].push({ m }); // decided last, so that the rest of the map stays as it was; the opening looks out over the cliffs from the first spot
  }
  for (const [x, z, s, k] of [[4.6, 2.6, 1.25, 0], [5.8, 1.7, 1.1, 1], [3.2, 3.8, 1.3, 0], [2.0, 4.6, 1.1, 1], [6.6, 3.0, 1.0, 0], [0.4, -4.4, 0.9, 0], [-1.0, -3.4, 0.9, 1]] as const)
    if (!ORCHARD || z < 0) shrubs[k].push({ m: place(x, heightAt(x, z) - 0.05, z, x * 7, s) });
  for (const [i, g] of shrubGeo.entries()) { yield; root.add(instanced(g, leafMat, shrubs[i])); }

  // grass
  const geos = [tuft(1, 9, 0.5, 0.05, 0.24), tuft(2, 8, 0.72, 0.045, 0.2), tuft(3, 10, 0.34, 0.05, 0.28)], lists: Placement[][] = [[], [], []];
  const fl: Placement[] = [], flG = flower(5);
  const c1 = col('#b57e42'), c2 = col('#a26334'), c3 = col('#cda360'), c4 = col('#7c5638'), MOWN = col('#a39a55');
  for (let x = -62; x < EAST; x += 0.27, yield) for (let z = -25; z < 23; z += 0.27) {
    const wx = x + (r() - 0.5) * 0.3, wz = z + (r() - 0.5) * 0.3, e = edgeDist(wx, wz);
    if (e < 0.25) continue;
    const p = pathDist(wx, wz), n = fbm2(wx * 0.35, wz * 0.35, 61);
    const dens = smooth(-0.7, 1.3, p + (n - 0.5) * 2.2) * (0.42 + 0.75 * smooth(0.36, 0.6, n));
    if (r() > dens * (1 - trodden(wx, wz))) continue;
    const cut = mown(wx, wz), tall = smooth(0.8, 3.2, p) * smooth(0.4, 0.62, n) * (1 - cut), k = r() < tall * 0.8 ? 1 : r() < 0.45 + cut * 0.55 ? 2 : 0;
    const v = fbm2(wx * 0.2, wz * 0.2, 71), c = c1.clone().lerp(c2, smooth(0.45, 0.65, v)).lerp(c3, smooth(0.5, 0.3, v) * 0.8).lerp(c4, r() * 0.3).multiplyScalar(0.85 + r() * 0.3);
    if (cut) c.lerp(MOWN, cut * 0.7);
    const m = place(wx, heightAt(wx, wz) - 0.03, wz, r() * 6.28, (0.8 + r() * 0.55) * (1 - 0.3 * cut)), worn = kept(wx, wz);
    if (hash(wx * 97, wz * 97) >= worn) lists[k].push({ m, c });
    if (r() < 0.05 * smooth(0.5, 0.7, noise2(wx * 0.4, wz * 0.4, 81)) + 0.004 * tall) { const f = place(wx, heightAt(wx, wz), wz, r() * 6.28, 0.8 + r() * 0.5); if (worn < 0.05) fl.push({ m: f }); }
  }
  // sprigs rooted in the paving joints
  const sprig: Placement[] = CRACKS.map(([x, z, s]) => {
    const c = c2.clone().lerp(c3, r() * 0.7).lerp(c4, r() * 0.4).multiplyScalar(0.8 + r() * 0.3);
    return { m: place(x, heightAt(x, z), z, r() * 6.28, s), c };
  });
  root.add(tagged(instanced(tuft(4, 7, 0.24, 0.032, 0.09), grassMat, shuffle(sprig, r), { cell: 12, cast: false })));
  for (const [i, g] of geos.entries()) { yield; root.add(tagged(instanced(g, grassMat, shuffle(lists[i], r), { cell: 12, cast: false }))); }
  root.add(instanced(flG, petalMat, fl, { cast: false }));
  return root;
}
