import * as THREE from 'three';
import type { Assets } from '../world/assets';
import { Health } from './health';
import { BLOCKERS, edgeDist, heightAt, pathDist, TELEPORTER } from '../world/layout';

const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));

/** Player figure: jointed parts posed in code, with a run cycle that follows real speed. */
export class Hero {
  readonly root = new THREE.Group();
  readonly pos = new THREE.Vector3(-1.2, 0, 1.0);
  readonly vel = new THREE.Vector3();
  readonly health = new Health(100);
  heading = 2.2;
  private j: Record<string, THREE.Mesh> = {};
  private stride = 0;
  private turn = 0;
  private body = new THREE.Group();

  constructor(A: Assets) {
    for (const [name, { parent, at }] of Object.entries(A.rig)) {
      const m = new THREE.Mesh(A.hero.geo[name], A.hero.mat);
      m.position.set(...at);
      m.castShadow = m.receiveShadow = true;
      this.j[name] = m;
      (parent ? this.j[parent] : this.body).add(m);
    }
    this.body.scale.setScalar(1.06);
    this.root.add(this.body);
  }

  static floor(x: number, z: number) {
    const d = Math.hypot(x - TELEPORTER[0], z - TELEPORTER[1]);
    if (d < 2.7) return heightAt(...TELEPORTER) + 0.12 + (d < 1.1 ? 0.38 : 0.5);
    return heightAt(x, z) + (pathDist(x, z) < 0 ? 0.08 : 0.02);
  }

  update(dt: number, t: number, want: THREE.Vector3) {
    const speed = 5.6;
    this.vel.x = damp(this.vel.x, want.x * speed, 11, dt);
    this.vel.z = damp(this.vel.z, want.z * speed, 11, dt);
    let x = this.pos.x + this.vel.x * dt, z = this.pos.z + this.vel.z * dt;
    for (const b of BLOCKERS) {
      const dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz), m = b.r + 0.35;
      if (d < m && d > 1e-4) { x = b.x + (dx / d) * m; z = b.z + (dz / d) * m; }
    }
    // slide along the cliff edge
    if (edgeDist(x, z) < 0.95) {
      if (edgeDist(x, this.pos.z) >= 0.95) z = this.pos.z;
      else if (edgeDist(this.pos.x, z) >= 0.95) x = this.pos.x;
      else { x = this.pos.x; z = this.pos.z; }
    }
    this.pos.x = x; this.pos.z = z;
    this.pos.y = damp(this.pos.y, Hero.floor(x, z), 16, dt);
    const v = Math.hypot(this.vel.x, this.vel.z);
    if (v > 0.4) {
      const target = Math.atan2(this.vel.x, this.vel.z);
      const d = Math.atan2(Math.sin(target - this.heading), Math.cos(target - this.heading));
      this.heading += d * (1 - Math.exp(-13 * dt));
      this.turn = damp(this.turn, d, 8, dt);
    } else this.turn = damp(this.turn, 0, 8, dt);
    this.stride += v * dt * 2.05;
    this.pose(t, Math.min(1, v / speed));
  }

  private pose(t: number, run: number) {
    const J = this.j, s = Math.sin(this.stride), c = Math.cos(this.stride), idle = 1 - run, br = Math.sin(t * 1.7);
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.heading;
    J.hips.position.y = 1.02 + run * (Math.cos(this.stride * 2) * 0.055 - 0.075) - idle * (0.03 + br * 0.006);
    J.hips.rotation.set(run * 0.16, run * s * 0.2 - idle * 0.25, -this.turn * 0.22 * run + run * c * 0.05);
    J.torso.rotation.set(run * 0.26 + idle * (0.03 + br * 0.012), -run * s * 0.42 + idle * 0.2, -run * c * 0.06);
    J.head.rotation.set(-run * 0.3 - idle * 0.03, run * s * 0.2 + idle * (0.12 + Math.sin(t * 0.6) * 0.14), 0);
    // thigh swings forward (negative x); the knee folds only while the leg travels forward
    const leg = (up: THREE.Mesh, lo: THREE.Mesh, p: number, forward: number, side: number) => {
      up.rotation.set(-(p * 0.85 + 0.28) * run - idle * (side > 0 ? 0.16 : -0.1), 0, side * idle * 0.12);
      lo.rotation.x = run * (0.22 + Math.pow(Math.max(0, forward), 1.3) * 1.6) + idle * 0.12;
    };
    leg(J.legL, J.shinL, s, c, 1);
    leg(J.legR, J.shinR, -s, -c, -1);
    J.armL.rotation.set(s * 0.95 * run + idle * (0.05 + br * 0.02), 0, 0.2 + run * 0.12);
    J.foreL.rotation.set(-1.15 * run - idle * 0.28, 0, 0);
    // sword arm: carried low and back at a run, rested outward when idle
    J.armR.rotation.set(run * (0.62 - s * 0.22) + idle * (-0.12 + br * 0.02), 0, -0.42 - run * 0.1);
    J.foreR.rotation.set(-0.35 * run - idle * 0.5, 0, 0);
    J.sword.rotation.set(run * 3.78 + idle * 2.35, 0, run * 0.25 + idle * -0.3);
    const flap = Math.sin(t * 7.5) * 0.05 * run + Math.sin(t * 1.9) * 0.025;
    J.cape.rotation.set(run * 0.62 + flap, 0, -this.turn * 0.35 + Math.sin(t * 5.2) * 0.03 * run);
    J.skirt.rotation.set(run * 0.17 + flap * 0.4, -run * s * 0.08, 0);
    J.skirt.scale.set(1 + run * 0.08, 1 - run * 0.05, 1 + run * 0.24);
  }
}
