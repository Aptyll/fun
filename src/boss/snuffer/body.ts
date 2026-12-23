import * as THREE from 'three';
import { floorAt } from '../../game/ground';
import type { Kit } from '../../world/assets';
import type { Pose } from '../keys';
import { wrap } from '../../game/ease';
import { type Joints, ONE, Puppet } from '../puppet';
import { AT } from './poses';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), LEGS = [0, 1, 2], THIRD = (Math.PI * 2) / 3;
const ease = (k: number) => k * k * (3 - 2 * k), clamp = THREE.MathUtils.clamp;
interface Foot { at: THREE.Vector3; from: THREE.Vector3; yaw: number; yaw0: number; k: number }

/**
 * A lamp on three legs. The legs look the same from three sides, so the lamp turns freely on top and the legs only shuffle round when they must.
 */
export class LampBody extends Puppet {
  /** Called with the place where a foot comes down. */
  onStep?: (at: THREE.Vector3) => void;
  /** 0 to 1: how much flame there is in the cage. */
  flame = 1;
  private feet: Foot[];
  private yaw = 0; // of the legs
  private bend: THREE.Vector3[]; private bendArm: THREE.Vector3;
  private q = new THREE.Quaternion(); private e = new THREE.Euler();

  constructor(kit: Kit, joints: Joints) {
    super(kit, joints);
    this.feet = LEGS.map(() => ({ at: V(), from: V(), yaw: 0, yaw0: 0, k: 1 }));
    this.bend = LEGS.map((k) => this.hinge(`thigh${k}`, `shin${k}`, `foot${k}`));
    this.bendArm = this.hinge('upper', 'fore', 'hood');
  }

  /** The axis two joints bend about, read from the way they are bent in the model. */
  private hinge(a: string, b: string, c: string) {
    const to = this.rest[c].clone().sub(this.rest[a]).normalize(), bend = this.rest[b].clone().sub(this.rest[a]);
    return bend.addScaledVector(to, -bend.dot(to)).normalize().cross(to);
  }

  private home(k: number, pos: THREE.Vector3, lead?: THREE.Vector3) {
    const p = this.rest[`foot${k}`].clone().setY(0).applyAxisAngle(Y, this.yaw).add(pos);
    if (lead) p.add(lead);
    return p.setY(floorAt(p.x, p.z));
  }

  /** Puts all feet under the body at once. */
  plant(pos: THREE.Vector3, heading: number) {
    this.yaw = heading;
    for (const k of LEGS) { const f = this.feet[k]; f.at.copy(this.home(k, pos)); f.yaw = heading; f.k = 1; }
  }

  /** Moves the feet, one at a time. `vel` is how fast the body travels, `haste` shortens each step. */
  step(dt: number, pos: THREE.Vector3, heading: number, vel: THREE.Vector3, haste = 1) {
    const speed = Math.hypot(vel.x, vel.z), time = clamp(0.40 - speed * 0.05, 0.17, 0.40) / haste;
    const off = wrap(heading - this.yaw), turn = off - Math.round(off / THIRD) * THIRD; // the nearest of three equal ways to stand
    this.yaw += clamp(turn, -1.6 * dt, 1.6 * dt);
    const lead = V(vel.x, 0, vel.z).multiplyScalar(time * 1.4);
    let busy = false;
    LEGS.forEach((k) => {
      const f = this.feet[k];
      if (f.k >= 1) return;
      f.k = Math.min(1, f.k + dt / time);
      const w = ease(f.k), to = this.home(k, pos, lead), far = f.from.distanceTo(to);
      f.at.lerpVectors(f.from, to, w).y += Math.sin(Math.PI * f.k) * Math.min(0.5, 0.18 + far * 0.2);
      f.yaw = f.yaw0 + wrap(this.yaw - f.yaw0) * w;
      if (f.k === 1) this.onStep?.(f.at.clone());
      busy ||= f.k < 0.7;
    });
    if (busy) return;
    let next: Foot | null = null, most = speed > 0.3 ? 0.34 : 0.2;
    LEGS.forEach((k) => { const f = this.feet[k], d = f.k < 1 ? 0 : f.at.distanceTo(this.home(k, pos, lead)); if (d > most) { most = d; next = f; } });
    if (next) { const f = next as Foot; f.from.copy(f.at); f.yaw0 = f.yaw; f.k = 0; }
  }

  private put(n: string, parent: THREE.Matrix4, at: THREE.Vector3, q = new THREE.Quaternion(), scale = ONE) { this.M[n].compose(at, q, scale).premultiply(parent); }
  private turn(p: Pose, o: number) { return new THREE.Quaternion().setFromEuler(this.e.set(p[o], p[o + 1], p[o + 2], 'YXZ')); }

  /** `shake` trembles loose ends, `t` keeps the vane turning. */
  solve(p: Pose, pos: THREE.Vector3, heading: number, shake: number, t: number) {
    const { M, rest } = this, v3 = (o: number) => V(p[o], p[o + 1], p[o + 2]), off = (n: string, from: string) => rest[n].clone().sub(rest[from]);
    const face = new THREE.Quaternion().setFromAxisAngle(Y, heading), spun = new THREE.Quaternion().setFromAxisAngle(Y, heading + p[AT.spin]);
    // the body sinks and leans towards the foot that is in the air
    const dip = V();
    for (const f of this.feet) if (f.k < 1) { const a = Math.sin(Math.PI * f.k); dip.x += (f.at.x - pos.x) * a; dip.z += (f.at.z - pos.z) * a; dip.y += a; }
    const lean = face.clone().multiply(this.turn(p, AT.lean)).multiply(face.clone().invert());
    lean.premultiply(this.q.setFromAxisAngle(V(dip.z, 0, -dip.x).normalize(), Math.min(0.05, Math.hypot(dip.x, dip.z) * 0.025)));
    const base = new THREE.Matrix4().compose(pos.clone().add(v3(AT.hip).applyQuaternion(face)).add(V(0, -0.04 * dip.y, 0)), lean, ONE);
    this.put('chassis', base, rest.chassis, new THREE.Quaternion().setFromAxisAngle(Y, this.yaw));
    this.put('turret', base, rest.turret, spun.clone().multiply(this.q.setFromEuler(this.e.set(Math.sin(t * 29) * 0.012 * shake, 0, Math.sin(t * 33) * 0.012 * shake))));
    const T = M.turret;

    for (const k of LEGS) {
      const f = this.feet[k], ankle = f.at.clone(), out = ankle.clone().sub(pos).setY(0).normalize();
      ankle.y += rest[`foot${k}`].y;
      const c = this.reach(`thigh${k}`, `shin${k}`, `foot${k}`, ankle, out.clone().setY(1.2), 1, this.bend[k]);
      M[`foot${k}`].compose(c, this.q.setFromAxisAngle(Y, f.yaw), ONE);
    }

    const grip = v3(AT.hand).applyQuaternion(spun).add(pos), ring = this.reach('upper', 'fore', 'hood', grip, V(-0.55, 1, -0.35).applyQuaternion(spun), 1, this.bendArm);
    M.hood.compose(ring, spun.clone().multiply(this.turn(p, AT.hood)), ONE);

    for (let k = 0; k < 6; k++) { // front petals first, then round both sides
      const n = `shutter${k}`, at = off(n, 'turret'), late = Math.min(k, 6 - k) * 0.06, w = clamp((p[AT.open] - late * (1 - p[AT.open])) , 0, 1), out = rest[n].clone().setY(0).normalize();
      this.put(n, T, at, this.q.setFromAxisAngle(V().crossVectors(Y, out), w * 1.66 + Math.sin(t * 41 + k * 2) * 0.02 * shake).clone());
    }
    const swell = p[AT.horn], hum = swell * Math.sin(t * 37) * 0.025, w = 1 + swell * 0.28 + hum;
    this.put('horn', T, off('horn', 'turret'), this.q.setFromAxisAngle(V(1, 0, 0), -p[AT.lift]).clone(), V(w, w, 1 + swell * 0.10));
    this.put('cab', T, off('cab', 'turret'), this.q.setFromAxisAngle(V(0, 0, 1), Math.sin(t * 2.1) * 0.012 + Math.sin(t * 27) * 0.02 * shake).clone());
    // the vane folds away under the hood
    const top = this.point('turret', 0, 3.2, 0), clear = clamp((ring.distanceTo(top) - 0.9) * 2, 0.001, 1);
    this.put('vane', T, off('vane', 'turret'), this.q.setFromAxisAngle(Y, Math.sin(t * 0.7) * 0.8 + shake * Math.sin(t * 9)).clone(), V(clear, clear, clear));
    const f = Math.max(0.001, this.flame), lick = 1 + 0.07 * Math.sin(t * 11) + 0.05 * Math.sin(t * 17.3);
    this.put('core', T, off('core', 'turret'), new THREE.Quaternion(), V(f ** 0.7, f * lick, f ** 0.7));
    this.show();
  }
}
