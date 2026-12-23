import * as THREE from 'three';
import type { Hero } from '../../hero/hero';
import type { Kit } from '../../world/assets';
import type { Lamplight } from './light';

const HOOK: [number, number, number] = [0.335, 1.15, 0]; // the ring on the crook he starts with, measured from the hand (HOOK in tools/blender/sage.py)
const DOWN = new THREE.Vector3(0, -1, 0), UP = new THREE.Vector3(0, 1, 0);
const ONE = new THREE.Vector3(1, 1, 1), a = new THREE.Vector3(), b = new THREE.Vector3();

/** The lamp on the crook. It swings by its own weight, and its flame answers to what the Sage does. */
export class Lamp {
  readonly mesh: THREE.Mesh;
  /** Where the flame burns, in the world. */
  readonly at = new THREE.Vector3();
  /** How bright it is beyond its calm self. Fades by itself. */
  flame = 0;
  /** 0 while its light hangs somewhere else. */
  lit = 1; private shown = 1;
  private bob = new THREE.Vector3(); private was = new THREE.Vector3(); private hung = false;
  private q = new THREE.Quaternion(); private yaw = new THREE.Quaternion();

  private hook = HOOK;
  private drop = 0.2; // the length of its swing
  /** How far the flame is below the ring. */
  wick = 0.2;

  constructor(private hero: Hero, private model: Kit) {
    this.mesh = new THREE.Mesh();
    this.hang();
    this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false;
    hero.root.add(this.mesh);
  }

  /** Hangs the lamp that belongs to a staff (src/items/art.ts says which), or the one he starts with. */
  hang(staff?: THREE.BufferGeometry, mat?: THREE.Material) {
    const { lamp = this.model.geo.lamp, hook = HOOK } = (staff?.userData ?? {}) as { lamp?: THREE.BufferGeometry; hook?: typeof HOOK };
    this.mesh.geometry = lamp; this.mesh.material = lamp === this.model.geo.lamp ? this.model.mat : mat!;
    if (!lamp.boundingBox) lamp.computeBoundingBox();
    const deep = -lamp.boundingBox!.min.y;
    this.hook = hook; this.drop = deep * 0.55; this.wick = deep * 0.52; this.hung = false;
  }

  /** The flame leaps up. */
  flash(to: number) { this.flame = Math.max(this.flame, to); }

  update(dt: number, light: Lamplight, calm: number) {
    const ring = this.hero.held(a, ...this.hook);
    if (!this.hung || this.bob.distanceToSquared(ring) > 1.2) { this.bob.copy(ring).addScaledVector(DOWN, this.drop); this.was.copy(this.bob); this.hung = true; }
    const n = Math.max(1, Math.round(dt * 120)), h = dt / n;
    for (let i = 0; i < n && dt > 0; i++) { // a weight on a string
      b.copy(this.bob).sub(this.was).multiplyScalar(Math.exp(-3.6 * h));
      this.was.copy(this.bob);
      this.bob.add(b).addScaledVector(DOWN, 9.8 * h * h).sub(ring).setLength(this.drop);
      const side = Math.hypot(this.bob.x, this.bob.z), most = this.drop * 0.72; // it is heavy: it never swings up level with its ring
      if (side > most) { this.bob.x *= most / side; this.bob.z *= most / side; }
      this.bob.y = -Math.sqrt(Math.max(0.01, this.drop ** 2 - Math.min(side, most) ** 2));
      this.bob.add(ring);
    }
    b.subVectors(this.bob, ring).normalize();
    this.q.setFromUnitVectors(DOWN, b).multiply(this.yaw.setFromAxisAngle(UP, this.hero.heading));
    this.mesh.matrix.compose(ring, this.q, ONE);
    this.mesh.matrixWorldNeedsUpdate = true;
    this.at.copy(ring).addScaledVector(b, this.wick);
    this.flame *= Math.exp(-5 * dt);
    this.shown += (this.lit - this.shown) * (1 - Math.exp(-6 * dt));
    if (!this.hero.root.visible) return;
    const k = (0.55 + 0.35 * calm) * this.shown + this.flame * 0.55;
    light.glow(this.at, 1.05 + 0.5 * calm + this.flame * 0.9, k, 0.1);
    const { pos } = this.hero;
    light.pool(b.set(this.at.x * 0.7 + pos.x * 0.3, pos.y, this.at.z * 0.7 + pos.z * 0.3), 1.9 + 0.7 * calm + this.flame * 0.5, (0.13 + 0.10 * calm) * this.shown + this.flame * 0.10, { seed: 0.1 });
  }

  clear() { this.hung = false; this.flame = 0; this.lit = this.shown = 1; }
}
