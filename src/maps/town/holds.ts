import * as THREE from 'three';
import type { Assets } from '../../world/assets';
import { block, heightAt, type P2 } from '../../world/layout';
import { instanced, place } from '../../world/scatter';
import { at, type Hold } from './plan';

// Finished homes, from tools/blender/holds.py. Each is straw (kit `rope`) and everything else (kit `holds`); how they are built is in docs/HOLDS.md.

interface Hung { at: [number, number, number]; ry: number }
/** A home that is modelled. Everything is in its own metres: +z faces the great lamp, and the origin lies in the middle of its way. */
interface Made {
  /** Circles that keep people out of its two hands. */
  solid: P2[];
  /** The door leaf: where its hinge is and how it is turned when shut. */
  door: Hung;
  /** Middle of the counter's top, and which way it runs. */
  sill?: Hung;
}
const MADE: Record<string, Made> = {
  loaf: {
    solid: [[5.07, 1.72], [5.5, 1.24], [5.79, 0.67], [5.89, 0.04], [5.83, -0.6], [5.65, -1.21], [5.36, -1.78], [4.98, -2.3], [4.53, -2.75], [4.0, -3.12], [3.42, -3.37], [2.78, -3.46], [2.15, -3.37], [1.57, -3.11], [4.76, 1.22], [4.36, 0.67], [3.96, 0.11], [3.55, -0.44], [3.15, -1.0], [2.75, -1.55], [2.35, -2.11], [1.94, -2.66], [-3.6, 1.36], [-4.07, 0.93], [-4.35, 0.36], [-4.41, -0.27], [-4.3, -0.9], [-4.07, -1.5], [-3.73, -2.04], [-3.28, -2.49], [-2.73, -2.82], [-2.1, -2.93], [-1.48, -2.8], [-3.54, 0.88], [-3.3, 0.4], [-3.06, -0.08], [-2.81, -0.56], [-2.57, -1.04], [-2.33, -1.51], [-2.08, -1.99], [-1.84, -2.47]],
    door: { at: [-2.576, 0.3, -0.693], ry: 1.0996 }, sill: { at: [3.897, 0.885, 0.641], ry: 2.1991 },
  },
};
export const isMade = (h: Hold) => h.id in MADE;

/** Everything of a finished home that stands still, and its door. */
export function raise(A: Assets, h: Hold): { still: THREE.Object3D[]; door: { m: THREE.Mesh; x: number; z: number; ry: number } } {
  const { holds, rope } = A.own, made = MADE[h.id], y = heightAt(h.x, h.z), m = place(h.x, y, h.z, h.ry);
  for (const [x, z] of made.solid) block(...at(h, x, z), 0.45);
  const [dx, dy, dz] = made.door.at, [x, z] = at(h, dx, dz), ry = h.ry + made.door.ry, leaf = new THREE.Mesh(holds.geo[`${h.id}_door`], holds.mat);
  leaf.applyMatrix4(place(x, y + dy, z, ry));
  leaf.receiveShadow = true;
  return { still: [instanced(holds.geo[h.id], holds.mat, [{ m }]), instanced(rope.geo[`${h.id}_rope`], rope.mat, [{ m }])], door: { m: leaf, x, z, ry } };
}

/** Something laid on a finished home's counter. */
export function onSill(h: Hold): THREE.Matrix4 {
  const { at: [x, y, z], ry } = MADE[h.id].sill!, [wx, wz] = at(h, x, z);
  return place(wx, heightAt(h.x, h.z) + y, wz, h.ry + ry);
}
