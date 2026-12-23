import * as THREE from 'three';
import { floorAt } from '../../game/ground';
import type { Kit } from '../../world/assets';
import type { Pose } from '../keys';
import { type Joints, ONE, Puppet } from '../puppet';
import { AT } from './poses';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), X = V(1, 0, 0), LEGS = [0, 1, 2, 3, 4, 5];
const ease = (k: number) => k * k * (3 - 2 * k), clamp = THREE.MathUtils.clamp;
/** Metres between links, and how many there are: enough for the longest throw. */
const PITCH = 0.215, LINKS = 90;
interface Foot { at: THREE.Vector3; from: THREE.Vector3; k: number }

/** Six crab legs under a small tug. They step in two sets of three, so it always stands on a tripod. */
export class CrabBody extends Puppet {
  /** Called with the place where a foot comes down. */
  onStep?: (at: THREE.Vector3) => void;
  /** The chain, drawn link by link. */
  readonly chain: THREE.InstancedMesh;
  /** The anchor's ring and way up. While `adrift` the fight moves it, else it hangs from the boom. */
  readonly anchor = V(); readonly tilt = new THREE.Quaternion(); adrift = false;
  /** Metres the chain sags between the boom and the anchor. */
  sag = 0.1;
  /** Turns of the fans a second, and which way the windsock points. */
  gust = 0; wind = 0;
  private feet: Foot[];
  private bend: THREE.Vector3[]; private bendBoom: THREE.Vector3; private bendArm: THREE.Vector3;
  private q = new THREE.Quaternion(); private e = new THREE.Euler();
  private swing = V(); private swingVel = V(); private lastTip = V(); private spin = 0; private wound = 0; private out = 0; private last = 0; private sock = 0;

  constructor(kit: Kit, joints: Joints, link: THREE.BufferGeometry, iron: THREE.Material) {
    super(kit, joints);
    this.feet = LEGS.map(() => ({ at: V(), from: V(), k: 1 }));
    this.bend = LEGS.map((k) => this.hinge(`thigh${k}`, `shin${k}`, `foot${k}`));
    this.bendBoom = this.hinge('boom', 'jib', 'tip');
    this.bendArm = this.hinge('arm', 'fore', 'claw');
    this.chain = new THREE.InstancedMesh(link, iron, LINKS);
    this.chain.frustumCulled = false;
    this.chain.castShadow = this.chain.receiveShadow = true;
  }

  /** The axis two joints bend about, read from the way they are bent in the model. */
  private hinge(a: string, b: string, c: string) {
    const to = this.rest[c].clone().sub(this.rest[a]).normalize(), bend = this.rest[b].clone().sub(this.rest[a]);
    return bend.addScaledVector(to, -bend.dot(to)).normalize().cross(to);
  }

  private home(k: number, pos: THREE.Vector3, heading: number, lead?: THREE.Vector3) {
    const p = this.rest[`foot${k}`].clone().setY(0).applyAxisAngle(Y, heading).add(pos);
    if (lead) p.add(lead);
    return p.setY(floorAt(p.x, p.z));
  }

  /** Puts all feet under the body at once. */
  plant(pos: THREE.Vector3, heading: number) { for (const k of LEGS) { this.feet[k].at.copy(this.home(k, pos, heading)); this.feet[k].k = 1; } }

  /** Moves the feet, three at a time. `vel` is how fast the body travels. */
  step(dt: number, pos: THREE.Vector3, heading: number, vel: THREE.Vector3, haste = 1) {
    const speed = Math.hypot(vel.x, vel.z), time = clamp(0.30 - speed * 0.03, 0.09, 0.30) / haste, lead = V(vel.x, 0, vel.z).multiplyScalar(time * 1.3);
    let busy = false;
    for (const k of LEGS) {
      const f = this.feet[k];
      if (f.k >= 1) continue;
      f.k = Math.min(1, f.k + dt / time);
      const to = this.home(k, pos, heading, lead), far = f.from.distanceTo(to);
      f.at.lerpVectors(f.from, to, ease(f.k)).y += Math.sin(Math.PI * f.k) * Math.min(0.55, 0.16 + far * 0.22);
      if (f.k === 1 && k % 3 === 1) this.onStep?.(f.at.clone()); // one sound for each set
      busy ||= f.k < 0.85;
    }
    if (busy) return;
    const off = [0, 1].map((set) => Math.max(...LEGS.filter((k) => k % 2 === set).map((k) => this.feet[k].at.distanceTo(this.home(k, pos, heading, lead)))));
    const set = off[0] > off[1] ? 0 : 1;
    if (off[set] > (speed > 0.3 ? 0.36 : 0.22)) for (const k of LEGS) if (k % 2 === set && this.feet[k].at.distanceTo(this.home(k, pos, heading, lead)) > 0.12) { this.feet[k].from.copy(this.feet[k].at); this.feet[k].k = 0; }
  }

  private put(n: string, parent: THREE.Matrix4, at: THREE.Vector3, q = new THREE.Quaternion()) { this.M[n].compose(at, q, ONE).premultiply(parent); }
  private turn(p: Pose, o: number) { return new THREE.Quaternion().setFromEuler(this.e.set(p[o], p[o + 1], p[o + 2], 'YXZ')); }

  /** Where the chain leaves the boom. */
  get tip() { return this.point('tip', 0, -0.05, 0.2); }

  /** `shake` trembles loose ends, `t` is the time. */
  solve(p: Pose, pos: THREE.Vector3, heading: number, shake: number, t: number) {
    const { M, rest } = this, dt = clamp(t - this.last, 0, 0.05), v3 = (o: number) => V(p[o], p[o + 1], p[o + 2]), off = (n: string, from: string) => rest[n].clone().sub(rest[from]);
    this.last = t;
    const face = new THREE.Quaternion().setFromAxisAngle(Y, heading), back = face.clone().invert(), own = (o: number) => v3(o).applyQuaternion(face).add(pos);
    const dip = LEGS.reduce((n, k) => n + (this.feet[k].k < 1 ? Math.sin(Math.PI * this.feet[k].k) : 0), 0) / 3;
    const lean = face.clone().multiply(this.turn(p, AT.lean)).multiply(back).multiply(face), hip = v3(AT.hip);
    lean.multiply(this.q.setFromEuler(this.e.set(Math.sin(t * 29) * 0.01 * shake, 0, Math.sin(t * 33) * 0.012 * shake)));
    const lift = Math.max(-0.7, hip.y); // the belly never goes under the sand
    M.hull.compose(V(hip.x, 0, hip.z).applyQuaternion(face).add(pos).setY(pos.y + rest.hull.y + lift - 0.05 * dip), lean, ONE);
    const H = M.hull;

    for (const k of LEGS) {
      const f = this.feet[k], ankle = f.at.clone(), outward = V(Math.sign(rest[`foot${k}`].x), 0, rest[`foot${k}`].z * 0.35).applyQuaternion(face);
      ankle.y += rest[`foot${k}`].y;
      const c = this.reach(`thigh${k}`, `shin${k}`, `foot${k}`, ankle, outward.setY(1.6), 1, this.bend[k]);
      M[`foot${k}`].compose(c, face, ONE);
    }

    // --- boom, and the anchor swinging from it
    const tip = this.reach('boom', 'jib', 'tip', own(AT.tip), V(-0.25, 1.0, -1.1).applyQuaternion(face), 1, this.bendBoom);
    M.tip.compose(tip, lean, ONE);
    const end = this.tip;
    if (!this.adrift) {
      if (this.lastTip.distanceTo(end) > 2) { this.swing.set(0, 0, 0); this.swingVel.set(0, 0, 0); this.lastTip.copy(end); }
      const push = end.clone().sub(this.lastTip);
      this.swingVel.addScaledVector(push, -2.2).addScaledVector(this.swing, -16 * dt).multiplyScalar(Math.exp(-1.6 * dt));
      this.swing.addScaledVector(this.swingVel, dt).clampLength(0, 0.7).setY(0);
      this.anchor.copy(end).add(V(this.swing.x * 0.3, -0.12, this.swing.z * 0.3));
      this.tilt.setFromUnitVectors(V(0, -1, 0), V(this.swing.x, -1, this.swing.z).normalize()).multiply(this.q.setFromAxisAngle(Y, heading + 0.4 * Math.sin(t * 0.9)));
    }
    this.lastTip.copy(end);
    M.anchor.compose(this.anchor, this.tilt, ONE);

    // --- pincer
    const wrist = this.reach('arm', 'fore', 'claw', own(AT.hand), V(0.9, 1, -0.5).applyQuaternion(face), 1, this.bendArm);
    M.claw.compose(wrist, face.clone().multiply(this.turn(p, AT.claw)), ONE);
    this.put('thumb', M.claw, off('thumb', 'claw'), this.q.setFromAxisAngle(Y, (0.12 - p[AT.grip]) * 0.62 + 0.03 * Math.sin(t * 31) * shake).clone());

    // --- head, drum, fans, windsock
    this.put('head', H, off('head', 'hull'), this.turn(p, AT.head));
    const far = this.adrift ? end.distanceTo(this.anchor) : 0;
    this.wound += (far - this.out) * 2; this.out = far; // paying out chain turns the drum
    this.put('drum', H, off('drum', 'hull'), this.q.setFromAxisAngle(X, this.wound).clone());
    this.spin += dt * this.gust * 6.283;
    for (const k of [0, 1]) {
      const s = k ? -1 : 1, up = p[AT.fans];
      this.put(`fan${k}`, H, off(`fan${k}`, 'hull'), new THREE.Quaternion().setFromEuler(this.e.set(-0.85 * (1 - up), s * 0.5 * up, 0, 'YXZ')));
      this.put(`blade${k}`, M[`fan${k}`], off(`blade${k}`, `fan${k}`), this.q.setFromAxisAngle(V(0, 0, 1), s * this.spin).clone());
    }
    const blow = Math.min(1, 0.35 + Math.abs(this.gust) * 0.25);
    this.sock += dt * (0.6 + blow * 6);
    const hang = new THREE.Quaternion().setFromEuler(this.e.set(1.15 * (1 - blow) + 0.09 * Math.sin(this.sock * 2.3), this.wind + 0.16 * Math.sin(this.sock), 0, 'YXZ'));
    M.sock.compose(this.point('hull', 0, rest.sock.y - rest.hull.y, rest.sock.z - rest.hull.z), hang, ONE);

    // --- chain: from the drum over the boom's wheel to the anchor's ring
    const link = new THREE.Matrix4(), run = this.point('drum', 0, 0.44, 0.15);
    let n = 0;
    const string = (a: THREE.Vector3, b: THREE.Vector3, sag: number) => {
      const len = a.distanceTo(b), count = Math.min(LINKS - n, Math.max(1, Math.round((len + sag * 0.6) / PITCH))), at = V(), next = V(), low = Math.min(floorAt(b.x, b.z), a.y) + 0.05;
      const point = (k: number, o: THREE.Vector3) => { o.lerpVectors(a, b, k).y -= sag * 4 * k * (1 - k); if (o.y < low) o.y = low; return o; };
      for (let i = 0; i < count; i++) {
        point(i / count, at); point((i + 1) / count, next);
        const d = next.clone().sub(at), long = d.length() / PITCH;
        this.q.setFromUnitVectors(Y, d.normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(Y, i % 2 ? 1.571 : 0));
        this.chain.setMatrixAt(n++, link.compose(at.clone().add(next).multiplyScalar(0.5), this.q, V(1, Math.min(1.35, long), 1)));
      }
    };
    string(run, this.point('jib', 0, 0.12, 0), 0.08); string(this.point('jib', 0, 0.12, 0), this.point('tip', 0, 0.2, 0), 0.02);
    string(end, this.anchor, this.adrift ? this.sag : 0);
    this.chain.count = n;
    this.chain.instanceMatrix.needsUpdate = true;
    this.show();
  }

  override dispose() { this.chain.removeFromParent(); this.chain.dispose(); super.dispose(); }
}
