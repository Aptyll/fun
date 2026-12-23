import * as THREE from 'three';
import { patch } from '../../render/material';
import type { Assets } from '../../world/assets';
import { Builder, canopy, col, leaf, leafMaterial, type Pad, type Palette, UP } from '../../world/foliage';
import { block, edgeDist, heightAt, pathDist, rng } from '../../world/layout';
import { instanced, place, type Placement } from '../../world/scatter';
import { ARENA, poolDepth } from './plan';

/** Umbrella thorns in violet flower, the cool accent among so much gold: x, z, turn, size. They stand where the eye rests beside the road, never between the camera and a fight. */
export const THORNS: [number, number, number, number][] = [
  [0.2, 11.0, 0.4, 1.0], [-1.6, -10.4, 2.2, 0.9], [-21.8, 13.0, 1.4, 1.05], [-37.6, -1.8, 3.6, 1.0], [-34.6, -21.2, 5.2, 0.95],
  [-54.0, -12.0, 0.9, 1.05], [-28.6, 17.6, 2.9, 0.9],
];

const FLOWER: Palette = { gap: col('#1f1830'), deep: col('#443a8c'), mid: col('#8076cf'), top: col('#b9aef4'), accent: col('#eae2ff') };

/** Flat crowns, one on the end of every bough of `thorn` in tools/blender/harbour.py (there z is up). */
const PADS: Pad[] = ([[-1.9, 0.5, 3.7, 1.35], [0.2, 1.7, 4.5, 1.4], [2.1, 0.2, 3.9, 1.35], [0.4, -1.6, 3.4, 1.25], [-0.4, 0.1, 5.0, 1.45]] as const).map(([x, y, z, r]) => [x, z + 0.28, -y, r, 0.46]);

export function buildThorns(A: Assets): THREE.Group {
  const root = new THREE.Group(), K = A.own.harbour, r = rng(616);
  const at: Placement[] = THORNS.map(([x, z, ry, s]) => ({ m: place(x, heightAt(x, z) - 0.05, z, ry, s) }));
  root.add(instanced(K.geo.thorn, K.mat, at, { cell: 24 }));
  for (const [x, z, , s] of THORNS) block(x, z, 0.55 * s);
  const crown = canopy(PADS, FLOWER, 41, 40, 0.5), group = instanced(crown, leafMaterial(A, { translucent: 0.42, lit: 0.22, late: 'outgoingLight += diffuseColor.rgb * uThrough * 0.10;' }), at, { cell: 24 });
  for (const m of group.children) {
    m.onBeforeShadow = () => crown.setDrawRange(0, crown.userData.shadowCount);
    m.onAfterShadow = () => crown.setDrawRange(0, Infinity);
  }
  root.add(group);

  // fallen petals: thick under each crown, then a tail blown downwind
  const b = new Builder(), petals: Placement[] = [];
  leaf(b, new THREE.Vector3(-0.5, 0, 0), new THREE.Vector3(1, 0, 0), UP, 1, 0.7, UP, new THREE.Color(1, 1, 1), 0, 0);
  for (const [tx, tz, , s] of THORNS) for (let i = 0; i < 260; i++) {
    const a = r() * 6.28, q = Math.pow(r(), 0.65) * 3.4 * s, blown = r() < 0.4 ? r() * r() * 5 : 0, x = tx + Math.cos(a) * q + blown * 0.94, z = tz + Math.sin(a) * q + blown * 0.34;
    if (edgeDist(x, z) < 0.3 || poolDepth(x, z) > -0.05 || Math.hypot(x - ARENA.x, z - ARENA.z) < ARENA.r) continue;
    petals.push({ m: place(x, heightAt(x, z) + (pathDist(x, z) < 0 ? 0.10 : 0.05), z, r() * 6.28, 0.09 + r() * 0.08, (r() - 0.5) * 0.6, (r() - 0.5) * 0.6), c: FLOWER.mid.clone().lerp(FLOWER.accent, r() * r()).multiplyScalar(0.75 + r() * 0.35) });
  }
  root.add(instanced(b.geo(), patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide })), petals, { cast: false, order: 1 }));
  return root;
}
