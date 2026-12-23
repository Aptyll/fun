import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Fighter, Hit } from '../game/combat';
import { Health } from '../game/health';
import { patch } from '../render/material';
import { rng } from '../world/layout';

// A straw target on a wooden foot. It tips, slides and springs back, so a player sees how hard and which way a blow pushes.

let shape: THREE.BufferGeometry | undefined, paint: THREE.MeshStandardMaterial | undefined;

const SACK = [0.43, 0.27, 0.125], PALE = [0.60, 0.42, 0.21], STRAW = [0.86, 0.56, 0.17], WOOD = [0.24, 0.13, 0.075], ROPE = [0.30, 0.17, 0.08], RED = [0.55, 0.075, 0.035];

function build() {
  const r = rng(31), parts: THREE.BufferGeometry[] = [], up = new THREE.Vector3(0, 1, 0);
  /** Adds a piece in one colour, uneven like something painted by hand and darker toward `low`. */
  const add = (g: THREE.BufferGeometry, c: number[], low = -1, high = 0) => {
    const k = g.index ? g.toNonIndexed() : g, at = k.getAttribute('position'), col = new Float32Array(at.count * 3);
    k.deleteAttribute('uv');
    for (let i = 0; i < at.count; i++) {
      const y = at.getY(i), shade = (0.62 + 0.38 * Math.min(1, Math.max(0, (y - low) / Math.max(0.01, high - low)))) * (0.94 + 0.12 * Math.sin(at.getX(i) * 19 + y * 23 + at.getZ(i) * 17));
      for (let j = 0; j < 3; j++) col[i * 3 + j] = c[j] * shade;
    }
    k.setAttribute('color', new THREE.BufferAttribute(col, 3));
    parts.push(k);
  };
  /** A sack: turned from a profile, then pulled out of round. */
  const sack = (points: [number, number][], y: number, deep = 0.84) => {
    const g = new THREE.LatheGeometry(new THREE.SplineCurve(points.map(([x, h]) => new THREE.Vector2(x, h))).getPoints(14), 18), at = g.getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i), h = at.getY(i), z = at.getZ(i), a = Math.atan2(z, x), k = 1 + 0.045 * Math.sin(a * 3 + h * 7) + 0.03 * Math.sin(a * 7 - h * 13);
      at.setXYZ(i, x * k, h + y, z * k * deep);
    }
    g.computeVertexNormals();
    const n = g.getAttribute('normal'), rows = at.count / 19, v = new THREE.Vector3(), w = new THREE.Vector3(); // one smooth surface across the seam
    for (let i = 0; i < rows; i++) { v.fromBufferAttribute(n, i).add(w.fromBufferAttribute(n, i + 18 * rows)).normalize(); n.setXYZ(i, v.x, v.y, v.z); n.setXYZ(i + 18 * rows, v.x, v.y, v.z); }
    return g;
  };
  /** A tuft of straw from `at`, pointing along `way`. */
  const tuft = (at: THREE.Vector3, way: THREE.Vector3, n: number, long: number, wide: number) => {
    for (let i = 0; i < n; i++) {
      const g = new THREE.ConeGeometry(0.011 + r() * 0.008, long * (0.65 + r() * 0.6), 4).translate(0, long * 0.4, 0), to = way.clone().add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(wide)).normalize();
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, to)).translate(at.x + (r() - 0.5) * 0.08, at.y + (r() - 0.5) * 0.05, at.z + (r() - 0.5) * 0.08);
      add(g, STRAW.map((c) => c * (0.7 + r() * 0.5)), at.y - 0.4, at.y);
    }
  };
  const beam = (w: number, h: number, d: number, x: number, y: number, z: number, turn = 0) => add(new THREE.BoxGeometry(w, h, d, 2, 2, 2).rotateY(turn).translate(x, y, z), WOOD, 0, 0.3);
  beam(1.0, 0.11, 0.16, 0, 0.06, 0, 0.5); beam(1.0, 0.11, 0.16, 0, 0.075, 0, 0.5 + Math.PI / 2);
  add(new THREE.CylinderGeometry(0.052, 0.062, 1.75, 9).translate(0, 0.9, 0), WOOD, 0, 0.6);
  add(new THREE.CylinderGeometry(0.043, 0.048, 1.34, 8).rotateZ(Math.PI / 2 + 0.03).translate(0, 1.2, 0), WOOD, 0.6, 1);
  add(sack([[0.02, 0], [0.2, 0.02], [0.29, 0.18], [0.27, 0.4], [0.31, 0.58], [0.2, 0.76], [0.07, 0.82]], 0.52), SACK, 0.45, 1.15);
  add(sack([[0.06, 0], [0.16, 0.06], [0.2, 0.19], [0.16, 0.32], [0.05, 0.4], [0.07, 0.45]], 1.36, 0.94), PALE, 1.3, 1.6);
  for (const [y, w] of [[0.93, 0.275], [1.355, 0.095], [1.755, 0.062]]) add(new THREE.TorusGeometry(w, 0.021, 6, 20).rotateX(Math.PI / 2).scale(1, 1, 0.87).translate(0, y, 0), ROPE, y - 0.05, y);
  for (const s of [-1, 1]) {
    tuft(new THREE.Vector3(s * 0.6, 1.2, 0), new THREE.Vector3(s, -0.25, 0), 20, 0.26, 0.75);
    add(new THREE.CapsuleGeometry(0.075, 0.3, 4, 10).rotateZ(Math.PI / 2).translate(s * 0.43, 1.2, 0), SACK, 1.05, 1.25);
    add(new THREE.TorusGeometry(0.078, 0.016, 5, 14).rotateY(Math.PI / 2).translate(s * 0.6, 1.2, 0), ROPE, 1.1, 1.2);
  }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; tuft(new THREE.Vector3(Math.cos(a) * 0.17, 0.56, Math.sin(a) * 0.15), new THREE.Vector3(Math.cos(a) * 0.55, -1, Math.sin(a) * 0.55), 6, 0.26, 0.5); }
  tuft(new THREE.Vector3(0, 1.38, 0), new THREE.Vector3(0, -0.3, 0.4), 14, 0.17, 2.2);
  tuft(new THREE.Vector3(0, 1.78, 0), new THREE.Vector3(0, 1, 0), 13, 0.19, 0.9);
  // the rings to aim at, wrapped onto the chest
  for (const [from, to, c, lift] of [[0, 0.055, RED, 0.02], [0.055, 0.115, PALE, 0.012], [0.115, 0.17, RED, 0.016]] as const) {
    const g = new THREE.RingGeometry(from, to, 22, 2), at = g.getAttribute('position');
    for (let i = 0; i < at.count; i++) { const x = at.getX(i), y = at.getY(i) + 1.05; at.setXYZ(i, x, y, Math.sqrt(Math.max(0, 0.305 ** 2 - x * x)) * 0.88 + lift); }
    g.computeVertexNormals();
    add(g, [...c], 0.6, 1.1);
  }
  const g = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return g;
}

export class Strawman implements Fighter {
  readonly side = 'enemy'; readonly kind = 'strawman'; readonly surface = 'wood';
  readonly radius = 0.38; readonly height = 1.8; readonly weight = 1;
  readonly pos = new THREE.Vector3();
  readonly health = new Health(1e6);
  readonly mesh: THREE.Mesh;
  private home = new THREE.Vector3();
  private vel = new THREE.Vector3();
  private lean = new THREE.Vector2(); private tip = new THREE.Vector2(); // how far it leans along x and z, and how fast that changes
  private since = 9; // seconds since the last blow

  constructor(private floor: (x: number, z: number) => number, private facing: number) {
    shape ??= build();
    paint ??= patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }), { lit: 0.7, rim: 0.7 });
    this.mesh = new THREE.Mesh(shape, paint);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.rotation.order = 'ZXY';
  }

  /** Where it stands and comes back to. */
  put(x: number, z: number) {
    this.home.set(x, this.floor(x, z), z);
    this.pos.copy(this.home);
    this.vel.set(0, 0, 0); this.lean.set(0, 0); this.tip.set(0, 0);
    this.since = 9;
    this.health.heal(1e9);
  }

  hurt({ shove, dir, power }: Hit) {
    this.vel.copy(shove).multiplyScalar(1.15);
    const way = shove.lengthSq() > 0.01 ? shove.clone().normalize() : dir;
    this.tip.x += way.x * 5.2 * Math.min(2, power); this.tip.y += way.z * 5.2 * Math.min(2, power);
    this.since = 0;
    this.health.heal(1e9);
  }

  /** Tips over toward a point, for the moment it pretends to strike. */
  lunge(at: THREE.Vector3) { const d = at.clone().sub(this.pos).setY(0).normalize(); this.tip.x += d.x * 9; this.tip.y += d.z * 9; }

  update(dt: number, back: boolean) {
    this.since += dt;
    this.pos.addScaledVector(this.vel, dt);
    this.vel.multiplyScalar(Math.exp(-6.5 * dt));
    if (back && this.since > 0.5) this.pos.lerp(this.home, 1 - Math.exp(-5 * dt));
    this.pos.y = this.floor(this.pos.x, this.pos.z);
    for (const k of ['x', 'y'] as const) { this.tip[k] += (-190 * this.lean[k] - 7 * this.tip[k]) * dt; this.lean[k] += this.tip[k] * dt; }
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.set(Math.min(1.2, Math.max(-1.2, this.lean.y)), this.facing, Math.min(1.2, Math.max(-1.2, -this.lean.x)));
  }
}
