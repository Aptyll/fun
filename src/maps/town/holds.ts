import * as THREE from 'three';
import type { Assets } from '../../world/assets';
import { block, heightAt, type P2 } from '../../world/layout';
import { instanced, place } from '../../world/scatter';
import { at, type Hold } from './plan';
import made from './holds.json';

// Finished homes, from tools/blender/holds.py. Each is straw (kit `rope`) and everything else (`hold_loaf` and so on); that script also writes holds.json; how they are built is in docs/HOLDS.md.

interface Hung { at: [number, number, number]; ry: number }
/** A home that is modelled. Everything is in its own metres: +z faces the great lamp, and the origin lies in the middle of its way. */
interface Made {
  /** Circles that keep people out of its two hands. */
  solid: P2[];
  /** The door leaf, if it has one yet: where its hinge is and how it is turned when shut. */
  door?: Hung;
  /** Middle of the counter's top, and which way it runs. */
  sill?: Hung;
}
const MADE = made as unknown as Record<string, Made>;
/** The unfinished house has its own name among the models. */
const MODEL: Record<string, string> = { unfinished: 'site' }, model = (h: Hold) => MODEL[h.id] ?? h.id;
export const isMade = (h: Hold) => model(h) in MADE;

type Leaf = { m: THREE.Mesh; x: number; z: number; ry: number };
/** Everything of a home that stands still, and its door. */
export function raise(A: Assets, h: Hold): { still: THREE.Object3D[]; door?: Leaf } {
  const n = model(h), kit = A.own[`hold_${n}`], { rope } = A.own, { solid, door } = MADE[n], y = heightAt(h.x, h.z), m = place(h.x, y, h.z, h.ry);
  for (const [x, z] of solid) block(...at(h, x, z), 0.45);
  const still = [instanced(kit.geo[n], kit.mat, [{ m }]), instanced(kit.geo[`${n}_rope`], rope.mat, [{ m }])];
  if (!door) return { still };
  const [dx, dy, dz] = door.at, [x, z] = at(h, dx, dz), ry = h.ry + door.ry, leaf = new THREE.Mesh(kit.geo[`${n}_door`], kit.mat);
  leaf.applyMatrix4(place(x, y + dy, z, ry));
  leaf.receiveShadow = true;
  return { still, door: { m: leaf, x, z, ry } };
}

/** Something laid on a finished home's counter. */
export function onSill(h: Hold): THREE.Matrix4 {
  const { at: [x, y, z], ry } = MADE[model(h)].sill!, [wx, wz] = at(h, x, z);
  return place(wx, heightAt(h.x, h.z) + y, wz, h.ry + ry);
}
