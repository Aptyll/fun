import * as THREE from 'three';
import { floorAt } from '../../game/ground';
import type { Kit } from '../../world/assets';
import type { Pose } from '../keys';
import { wrap } from '../../game/ease';
import { type Joints, ONE, Puppet } from '../puppet';
import { AT } from './poses';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), clamp = THREE.MathUtils.clamp;
const ease = (k: number) => k * k * (3 - 2 * k), NONE = V(1e-3, 1e-3, 1e-3);

interface Leg { up: string; low: string; hoof: string; front: boolean; walk: number; gallop: number; at: THREE.Vector3; from: THREE.Vector3; k: number }
/** Something that hangs: swings when what carries it moves. */
interface Swing { x: number; z: number; vx: number; vz: number; last: THREE.Vector3 | null; was: THREE.Vector3 }

/** A very large sheep. Hooves keep their place on the ground while they stand, at a walk and at a gallop. */
export class SheepBody extends Puppet {
  onStep?: (at: THREE.Vector3, fast: boolean) => void;
  /** Crusts of ice on its bell, and clusters on its back, each 0 gone to 1 whole. */
  readonly crust = [1, 1, 1]; readonly shards = [1, 1, 1];
  /** Where it is in its stride, for the rocking of its body. */
  phase = 0;
  readonly bell: Swing = { x: 0, z: 0, vx: 0, vz: 0, last: null, was: V() };
  private lamp: Swing = { x: 0, z: 0, vx: 0, vz: 0, last: null, was: V() };
  private legs: Leg[];
  private e = new THREE.Euler(); private q = new THREE.Quaternion();
  private turned = 0;

  constructor(kit: Kit, joints: Joints) {
    super(kit, joints);
    const leg = (up: string, low: string, hoof: string, front: boolean, walk: number, gallop: number): Leg => ({ up, low, hoof, front, walk, gallop, at: V(), from: V(), k: 1 });
    this.legs = [leg('thigh_l', 'hock_l', 'heel_l', false, 0, 0), leg('fore_l', 'cannon_l', 'hoof_l', true, 0.75, 0.52), leg('thigh_r', 'hock_r', 'heel_r', false, 0.5, 0.90), leg('fore_r', 'cannon_r', 'hoof_r', true, 0.25, 0.40)];
  }

  private home(l: Leg, pos: THREE.Vector3, heading: number, lead?: THREE.Vector3) {
    const p = this.rest[l.hoof].clone().setY(0).applyAxisAngle(Y, heading).add(pos);
    if (lead) p.add(lead);
    return p.setY(floorAt(p.x, p.z));
  }

  /** Puts all hooves under the body at once. */
  plant(pos: THREE.Vector3, heading: number) {
    for (const l of this.legs) { l.at.copy(this.home(l, pos, heading)); l.k = 1; }
    this.turned = heading; this.bell.last = this.lamp.last = null;
  }

  step(dt: number, pos: THREE.Vector3, heading: number, vel: THREE.Vector3) {
    const speed = Math.hypot(vel.x, vel.z), spin = Math.abs(wrap(heading - this.turned)) / Math.max(dt, 1e-3), fast = speed > 6;
    this.turned = heading;
    const go = Math.max(speed, Math.min(4, spin * 1.3)), off = Math.max(...this.legs.map((l) => (l.k < 1 ? 1 : l.at.distanceTo(this.home(l, pos, heading)))));
    if (go < 0.2 && off < 0.18) return;
    const beat = fast ? 2.5 : 0.95 + go * 0.27, swing = fast ? 0.62 : 0.36, lead = V(vel.x, 0, vel.z).multiplyScalar(((1 - swing) / beat) * 0.5);
    const was = this.phase;
    this.phase = (was + beat * dt) % 1;
    for (const l of this.legs) {
      const at = fast ? l.gallop : l.walk, a = (was - at + 2) % 1, b = (this.phase - at + 2) % 1;
      if (b < swing && (a > b || l.k >= 1) && (a > b || b < swing * 0.4)) { l.from.copy(l.at); l.k = 0; }
      if (l.k >= 1) { if (l.at.distanceTo(this.home(l, pos, heading)) > 1.5) { l.from.copy(l.at); l.k = 0.4; } else continue; }
      l.k = Math.min(1, l.k + (dt * beat) / swing);
      const to = this.home(l, pos, heading, lead);
      l.at.lerpVectors(l.from, to, ease(l.k)).y += Math.sin(Math.PI * l.k) * (fast ? 0.42 : 0.22);
      if (l.k >= 1) { l.at.copy(to); this.onStep?.(l.at.clone(), fast); }
    }
  }

  private hang(s: Swing, at: THREE.Vector3, heading: number, dt: number, pull: number, drag: number) {
    if (!s.last || at.distanceTo(s.last) > 3) { s.last = at.clone(); s.was.set(0, 0, 0); }
    if (dt <= 0) return;
    const v = at.clone().sub(s.last).divideScalar(dt), a = v.clone().sub(s.was).divideScalar(dt).clampLength(0, 60).applyAxisAngle(Y, -heading);
    s.last.copy(at); s.was.copy(v);
    s.vx += (-pull * s.x + a.z * 0.9 - s.vx * drag) * dt; s.vz += (-pull * s.z - a.x * 0.9 - s.vz * drag) * dt;
    s.x = clamp(s.x + s.vx * dt, -1.1, 1.1); s.z = clamp(s.z + s.vz * dt, -1.1, 1.1);
  }

  private put(n: string, parent: THREE.Matrix4, q = new THREE.Quaternion(), scale = ONE) {
    this.M[n].compose(this.rest[n].clone().sub(this.rest[this.joints[n].parent!]), q, scale).premultiply(parent);
  }
  private turn(p: Pose, o: number) { return new THREE.Quaternion().setFromEuler(this.e.set(p[o], p[o + 1], p[o + 2], 'YXZ')); }
  private tilt(x: number, y = 0, z = 0) { return new THREE.Quaternion().setFromEuler(this.e.set(x, y, z, 'YXZ')); }

  /** `shake` trembles its wool, `t` keeps ears and tail alive. */
  solve(p: Pose, pos: THREE.Vector3, heading: number, look: [number, number], shake: number, t: number, dt: number) {
    const { M, rest } = this, v3 = (o: number) => V(p[o], p[o + 1], p[o + 2]), face = new THREE.Quaternion().setFromAxisAngle(Y, heading);
    const jig = (k: number, a: number) => Math.sin(t * 38 + k) * a * shake;
    // lean about its middle, then rear up about the hips
    const mid = rest.body.clone().setY(1.4), hips = V(0, rest.thigh_l.y, rest.thigh_l.z);
    const base = new THREE.Matrix4().compose(pos.clone().add(v3(AT.hip).applyQuaternion(face)), face, ONE)
      .multiply(new THREE.Matrix4().makeTranslation(mid)).multiply(new THREE.Matrix4().makeRotationFromQuaternion(this.turn(p, AT.lean).multiply(this.tilt(0, jig(2, 0.03), jig(0, 0.07))))).multiply(new THREE.Matrix4().makeTranslation(mid.clone().negate()))
      .multiply(new THREE.Matrix4().makeTranslation(hips)).multiply(new THREE.Matrix4().makeRotationX(-p[AT.rear])).multiply(new THREE.Matrix4().makeTranslation(hips.clone().negate()));
    M.body.makeTranslation(rest.body).premultiply(base);
    this.put('rump', M.body, this.turn(p, AT.rump).multiply(this.tilt(0, 0, jig(1.6, 0.07))));
    this.put('tail', M.rump, this.tilt(-0.15 + jig(4, 0.2), Math.sin(t * 2.3) * 0.12 + Math.sin(t * 13) * 0.25 * Math.max(0, p[AT.ears] - 0.4)));
    this.put('neck', M.body, this.turn(p, AT.neck).multiply(this.tilt(look[1] * 0.5 + jig(1, 0.05), look[0] * 0.55, jig(3, 0.10))));
    this.put('head', M.neck, this.turn(p, AT.head).multiply(this.tilt(look[1] * 0.5, look[0] * 0.55, jig(5, 0.12))));
    this.put('jaw', M.head, this.tilt(p[AT.jaw] * 0.5));
    for (const s of [1, -1]) { // laid back they lie along the neck, pricked they stand out
      const w = p[AT.ears], flick = Math.max(0, Math.sin(t * 1.7 + s) - 0.93) * 3 * Math.sin(t * 40);
      this.put(s > 0 ? 'ear_l' : 'ear_r', M.head, this.tilt(0, s * -0.55 * Math.min(0, w) * -1 + flick * 0.2, s * (0.10 + w * 0.42) + jig(6 + s, 0.25)));
    }
    for (let k = 0; k < 3; k++) { const c = this.shards[k]; this.put(`ice${k}`, k ? M.rump : M.body, this.tilt(0), c > 0.01 ? V(c, c, c) : NONE); }

    // bell and lantern hang straight down, and swing
    const ring = this.point('neck', ...rest.bell.clone().sub(rest.neck).toArray()), floor = floorAt(ring.x, ring.z) + 0.93, lying = clamp(floor - ring.y, 0, 0.6);
    this.hang(this.bell, ring, heading, dt, 26, 1.5);
    const upright = face.clone();
    // with its head down, the bell slides out on its strap and lies before its nose, mouth forward
    const out = p[AT.bell], nose = this.point('head', 0, -0.62, 1.0), away = V(0, 0, 1).applyQuaternion(face), end = ring.clone().setY(Math.max(ring.y, floor - 0.35));
    end.lerp(nose.addScaledVector(away, 0.35).setY(floorAt(nose.x, nose.z) + 0.5), out);
    M.bell.compose(end, upright.clone().multiply(this.tilt((this.bell.x - lying * 1.5) * (1 - out) - 1.35 * out, 0, this.bell.z * (1 - out * 0.6))), ONE);
    const to = end.clone().sub(ring), long = Math.max(0.1, to.length());
    M.strap.compose(ring, this.q.setFromUnitVectors(V(0, -1, 0), to.divideScalar(long)).clone(), V(1, long, 1));
    this.put('clapper', M.bell, this.tilt(-this.bell.x * 0.9, 0, -this.bell.z * 0.9));
    for (let k = 0; k < 3; k++) { const c = this.crust[k]; this.put(`rime${k}`, M.bell, this.tilt(0), c > 0.01 ? V(c, c, c) : NONE); }
    const hook = this.point('body', ...rest.lantern.clone().sub(rest.body).toArray());
    this.hang(this.lamp, hook, heading, dt, 18, 1.1);
    M.lantern.compose(hook, upright.multiply(this.tilt(this.lamp.x, 0, this.lamp.z)), ONE);

    this.legs.forEach((l, k) => {
      const o = l.front ? AT.fore : AT.hind, alt = o === AT.fore && p[o + 3] < 0.95 && l.up === 'fore_r' ? 0 : 1; // pawing uses one hoof
      const free = p[o + 3] * alt, rig = this.point('body', ...rest[l.hoof].clone().sub(rest.body).add(V(p[o], p[o + 1] + Math.sin(t * 9 + k * 2) * 0.05 * free, p[o + 2])).toArray());
      const ankle = l.at.clone().setY(l.at.y + rest[l.hoof].y).lerp(rig, free), fold = clamp(-p[AT.hip + 1] - 0.45, 0, 0.35);
      if (fold > 0) ankle.lerp(this.point('body', rest[l.hoof].x * 1.05, -1.45, rest[l.hoof].z + (l.front ? 0.55 : 0.45)).setY(l.at.y + 0.22), fold * 2.8);
      const c = this.reach(l.up, l.low, l.hoof, ankle, V(0, 0, l.front ? 1 : -1).applyQuaternion(face), l.front ? 1 : -1);
      const lift = Math.max(l.k < 1 ? Math.sin(Math.PI * l.k) : 0, free);
      M[l.hoof].compose(c, this.q.copy(face).multiply(this.tilt(lift * 0.7)), ONE);
    });
    this.show();
  }
}
