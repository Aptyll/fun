import * as THREE from 'three';
import { patch } from '../../render/material';
import type { Assets } from '../../world/assets';
import { Builder, col, crown, crowns, EMBER, flower, grassMaterial, leaf, leafMaterial, petalMaterial, shuffle, tagged, tuft, UP, YELLOW } from '../../world/foliage';
import type { Pieces } from '../../world/land';
import { block, fbm2, heightAt, noise2, OUTLINE, pathDist, rimDist, rng, smooth } from '../../world/layout';
import { CRACKS } from '../../world/paving';
import { instanced, place, type Placement } from '../../world/scatter';
import { ANVIL, at, BENCHES, FORGE, HOLDS, HOUSES, KEEPERS, PICTURE, kept, STALLS, TABLES, trodden, WAGON, WELL, YARD } from './plan';

interface Tree { k: 'treeA' | 'treeB' | 'treeC'; x: number; z: number; s: number; ry: number; yellow?: boolean }
/** Behind and between the houses, never in front of a door or a shop sign. */
const TREES: Tree[] = [
  { k: 'treeB', x: -9.6, z: -19.4, s: 1, ry: 0.4 }, { k: 'treeC', x: 3.8, z: -20.6, s: 1, ry: 2, yellow: true }, { k: 'treeC', x: 13.4, z: -13.8, s: 1, ry: 1, yellow: true }, { k: 'treeA', x: 15.4, z: -19.4, s: 0.95, ry: 3 },
  { k: 'treeB', x: 27, z: -10.6, s: 1, ry: 5.2, yellow: true }, { k: 'treeB', x: -30.2, z: -13.6, s: 0.95, ry: 1.3 }, { k: 'treeA', x: -30.6, z: 12.2, s: 0.95, ry: 0.2 }, { k: 'treeC', x: -27.4, z: 17.6, s: 1.1, ry: 4, yellow: true },
  { k: 'treeA', x: -21.4, z: 19.6, s: 0.95, ry: 2.4 }, { k: 'treeC', x: -18, z: 10.4, s: 1, ry: 1.8 }, { k: 'treeB', x: 20.6, z: 20, s: 1, ry: 3.3, yellow: true }, { k: 'treeA', x: 28.6, z: 14.6, s: 0.95, ry: 0.9 },
  { k: 'treeC', x: 17.4, z: 15, s: 1, ry: 2.8, yellow: true }, { k: 'treeC', x: 32.6, z: 7.4, s: 1.1, ry: 5 }, { k: 'treeC', x: 22, z: -17.8, s: 1, ry: 1.5 }, { k: 'treeC', x: -20.6, z: -18.8, s: 1.1, ry: 5.6, yellow: true },
  { k: 'treeC', x: -30.8, z: 1.6, s: 1, ry: 0.9, yellow: true }, { k: 'treeC', x: -9.4, z: 24.4, s: 1, ry: 0.6 }, { k: 'treeC', x: 8.8, z: 25.2, s: 0.9, ry: 3.6 },
];

const SPREAD = { treeA: 1.15, treeB: 0.85, treeC: 0.6 };
const GLOW = 'outgoingLight += diffuseColor.rgb * uThrough * 0.13;';
const BOXES = [...HOUSES, ...HOLDS, { ...FORGE, w: 3.4, d: 2.6 }, { ...WELL, w: 2.4, d: 2.4 }, { x: WAGON.x, z: WAGON.z, ry: 0, w: 7, d: 5 },
  ...STALLS.map((s) => ({ ...s, w: 3.6, d: 3.6 })), ...TABLES.map((s) => ({ ...s, w: 3, d: 3 })), ...BENCHES.map((s) => ({ ...s, w: 2.2, d: 1.8 }))];
/** Ground behind the homes, where only short grass grows, so that their pictures lie clear. */
const PICTURES = HOLDS.map((h) => { const [x, z] = at(h, 0, -h.d / 2 - PICTURE / 2); return { x, z }; });
const pictured = (x: number, z: number) => PICTURES.some((p) => Math.hypot(x - p.x, z - p.z) < PICTURE / 2 + 0.4);
/** Beside the road and where people stand and talk, tall grass would hide their feet. */
const CLEAR = [[0.9, 7.9, 2], [4.7, 8.3, 2], [ANVIL.x, ANVIL.z + 0.8, 2.6], [KEEPERS.trader.x, KEEPERS.trader.z + 0.8, 2]];
const mown = (x: number, z: number) => (z > 6 && z < 24 && Math.abs(x) < 4.2) || CLEAR.some(([a, b, r]) => Math.hypot(x - a, z - b) < r);
/** Metres to the nearest thing people built, below zero inside it. */
function built(x: number, z: number) {
  let d = 99;
  for (const b of BOXES) {
    const c = Math.cos(b.ry), s = Math.sin(b.ry), dx = x - b.x, dz = z - b.z;
    d = Math.min(d, Math.max(Math.abs(dx * c - dz * s) - b.w / 2, Math.abs(dx * s + dz * c) - b.d / 2));
  }
  return d;
}

export function* buildFoliage(A: Assets): Pieces<THREE.Group> {
  const root = new THREE.Group(), r = rng(410);
  const leafMat = leafMaterial(A, { translucent: 0.4, lit: 0.22, late: GLOW }), grassMat = grassMaterial({ translucent: 0.3, lit: 0.2 });
  const xs = OUTLINE.map((p) => p[0]), zs = OUTLINE.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);

  for (const k of ['treeA', 'treeB', 'treeC'] as const) {
    const spots = TREES.filter((t) => t.k === k), where = (t: Tree): Placement => ({ m: place(t.x, heightAt(t.x, t.z) - 0.05, t.z, t.ry, t.s) });
    root.add(instanced(A.trees.geo[k], A.trees.mat, spots.map(where), { cell: 24 }));
    for (const y of [false, true]) {
      const list = spots.filter((t) => !!t.yellow === y).map(where);
      if (list.length) root.add(crowns(yield* crown(A.pads[k], y ? YELLOW : EMBER, 11, 40, 0.62), leafMat, list));
    }
    for (const t of spots) block(t.x, t.z, SPREAD[k] * t.s);
  }

  // swept from the middle of the streets, drifted against walls and kerbs
  const lb = new Builder(), litter: Placement[] = [];
  leaf(lb, new THREE.Vector3(-0.5, 0, 0), new THREE.Vector3(1, 0, 0), UP, 1, 0.6, UP, new THREE.Color(1, 1, 1), 0, 0);
  for (let i = 0; i < 9000; i++) {
    if (i % 300 === 0) yield;
    const near = r() < 0.6, t = TREES[Math.floor(r() * TREES.length)], a = r() * 6.28, q = Math.pow(r(), 0.7) * 5.5;
    const x = near ? t.x + Math.cos(a) * q : x0 + r() * (x1 - x0), z = near ? t.z + Math.sin(a) * q : z0 + r() * (z1 - z0), p = pathDist(x, z), b = built(x, z);
    if (rimDist(x, z) < 0.3 || b < 0.05 || (!near && r() > (b < 0.9 ? 0.8 : p < 0.6 ? 0.35 : 0.25)) || (p < -0.9 && r() < 0.8)) continue;
    const c = EMBER.deep.clone().lerp(near && t.yellow ? YELLOW.top : EMBER.top, r()).multiplyScalar(0.7 + r() * 0.4);
    litter.push({ m: place(x, heightAt(x, z) + (p < 0 ? 0.1 : 0.05) + r() * 0.02, z, r() * 6.28, 0.13 + r() * 0.11, (r() - 0.5) * 0.6, (r() - 0.5) * 0.6), c });
  }
  root.add(instanced(lb.geo(), patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), { loose: true }), litter, { cast: false, order: 1 }));

  // shrubs hug the walls and the drop
  const shapes = [
    yield* crown([[0, 0.18, 0, 0.75, 0.38], [0.6, 0.12, 0.25, 0.5, 0.3], [-0.5, 0.14, 0.3, 0.52, 0.3]], YELLOW, 21, 42, 0.52),
    yield* crown([[0, 0.2, 0, 0.6, 0.42], [0.45, 0.1, -0.3, 0.42, 0.28]], YELLOW, 22, 42, 0.5),
    yield* crown([[0, 0.25, 0, 0.62, 0.5], [-0.5, 0.15, 0.1, 0.45, 0.34], [0.4, 0.15, 0.35, 0.4, 0.3]], EMBER, 23, 42, 0.54),
  ], shrubs: Placement[][] = [[], [], []];
  for (let i = 0; i < 5000; i++) {
    if (i % 300 === 0) yield;
    const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0), e = rimDist(x, z), p = pathDist(x, z), b = built(x, z);
    if (e < 0.7 || p < 0.7 || b < 0.5 || pictured(x, z) || kept(x, z) || mown(x, z) || Math.hypot(x - YARD.x, z - YARD.z) < 4.6) continue;
    if (r() > smooth(0.56, 0.74, fbm2(x * 0.3, z * 0.3, 55)) * 0.3 + smooth(2.4, 0.6, e) * 0.12 + smooth(1.4, 0.5, b) * 0.16) continue;
    shrubs[r() < 0.45 ? 0 : r() < 0.72 ? 1 : 2].push({ m: place(x, heightAt(x, z) - 0.05, z, r() * 6.28, 0.6 + r() * 0.5) });
  }
  for (const [i, g] of shapes.entries()) { yield; root.add(instanced(g, leafMat, shrubs[i])); }

  // short lawns with taller tufts at the edges, a little greener than the cliffs because somebody looked after them
  const geos = [tuft(1, 9, 0.38, 0.05, 0.24), tuft(2, 8, 0.6, 0.045, 0.2), tuft(3, 10, 0.27, 0.05, 0.28)], lists: Placement[][] = [[], [], []], blooms: Placement[] = [];
  const c1 = col('#a8904a'), c2 = col('#8f7a3c'), c3 = col('#c4a45c'), c4 = col('#6f6a3a');
  for (let x = x0; x < x1; x += 0.27, yield) for (let z = z0; z < z1; z += 0.27) {
    const wx = x + (r() - 0.5) * 0.3, wz = z + (r() - 0.5) * 0.3, e = rimDist(wx, wz);
    if (e < 0.25) continue;
    const p = pathDist(wx, wz);
    if (p < -1.2) continue;
    const b = built(wx, wz), n = fbm2(wx * 0.35, wz * 0.35, 61), bald = trodden(wx, wz);
    if (b < 0.05 || r() < smooth(0.15, 0.6, bald + (n - 0.5) * 0.9) * 0.93 || r() > smooth(-0.6, 1.1, p + (n - 0.5) * 2) * (0.46 + 0.6 * smooth(0.36, 0.6, n))) continue;
    const tall = Math.max(smooth(3, 1, e), smooth(1, 0.2, b) * 0.6) * smooth(0.35, 0.6, n), k = pictured(wx, wz) || mown(wx, wz) || bald > 0.3 ? 2 : r() < tall * 0.8 ? 1 : r() < 0.45 ? 2 : 0;
    const v = fbm2(wx * 0.2, wz * 0.2, 71), c = c1.clone().lerp(c2, smooth(0.45, 0.65, v)).lerp(c3, smooth(0.5, 0.3, v) * 0.8).lerp(c4, r() * 0.35).multiplyScalar(0.85 + r() * 0.3);
    lists[k].push({ m: place(wx, heightAt(wx, wz) - 0.03, wz, r() * 6.28, 0.8 + r() * 0.5), c });
    if (r() < 0.05 * smooth(0.5, 0.7, noise2(wx * 0.4, wz * 0.4, 81)) + 0.03 * smooth(1.2, 0.3, b)) blooms.push({ m: place(wx, heightAt(wx, wz), wz, r() * 6.28, 0.8 + r() * 0.5) });
  }
  const sprigs: Placement[] = CRACKS.map(([x, z, s]) => ({ m: place(x, heightAt(x, z), z, r() * 6.28, s), c: c2.clone().lerp(c3, r() * 0.7).lerp(c4, r() * 0.4).multiplyScalar(0.8 + r() * 0.3) }));
  root.add(tagged(instanced(tuft(4, 7, 0.24, 0.032, 0.09), grassMat, shuffle(sprigs, r), { cell: 12, cast: false })));
  for (const [i, g] of geos.entries()) { yield; root.add(tagged(instanced(g, grassMat, shuffle(lists[i], r), { cell: 12, cast: false }))); }
  root.add(instanced(flower(5), petalMaterial(), blooms, { cast: false }));
  return root;
}
