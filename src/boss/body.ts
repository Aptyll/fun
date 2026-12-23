import * as THREE from 'three';
import type { Kit } from '../world/assets';
import { floorAt } from '../game/ground';
import { AT, type Pose } from './poses';
import { wrap } from '../game/ease';
import { type Joints, ONE, Puppet } from './puppet';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0);
const sides = [['L', 1], ['R', -1]] as const;
const ease = (k: number) => k * k * (3 - 2 * k);

interface Loose { q: THREE.Quaternion; p: THREE.Vector3; v: THREE.Vector3; spin: THREE.Vector3; still: boolean; land?: () => void;
  /** Flight to a set place, for building the gate. */ go?: { p0: THREE.Vector3; q0: THREE.Quaternion; p1: THREE.Vector3; q1: THREE.Quaternion; t: number; time: number; lift: number } }
interface Foot { at: THREE.Vector3; yaw: number; from: THREE.Vector3; to: THREE.Vector3; yaw0: number; yaw1: number; k: number }

/**
 * The machine's body. Every frame `solve` turns a pose
 * into a matrix for each part. Feet stay planted in the world and step when the body has moved on; arms and legs reach
 * for their goals. Stones can come loose and lie on the ground.
 */
export class Body extends Puppet {
  readonly loose = new Map<string, Loose>();
  /** Called with the place where a foot comes down. */
  onStep?: (at: THREE.Vector3) => void;
  private feet: Record<'L' | 'R', Foot>;
  private world = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();

  constructor(kit: Kit, joints: Joints) {
    super(kit, joints);
    const foot = (): Foot => ({ at: V(), yaw: 0, from: V(), to: V(), yaw0: 0, yaw1: 0, k: 1 });
    this.feet = { L: foot(), R: foot() };
  }

  /** Puts both feet under the body at once. */
  plant(pos: THREE.Vector3, heading: number) {
    for (const [n, s] of sides) { const f = this.feet[n]; f.at.copy(this.home(s, pos, heading)); f.yaw = heading; f.k = 1; }
  }

  private home(s: number, pos: THREE.Vector3, h: number, lead?: THREE.Vector3) {
    const p = V(pos.x + Math.cos(h) * 0.76 * s, 0, pos.z - Math.sin(h) * 0.76 * s);
    if (lead) p.add(lead);
    return p.setY(floorAt(p.x, p.z));
  }

  /** Moves the feet. `vel` is how fast the body travels, `haste` shortens each step. */
  step(dt: number, pos: THREE.Vector3, heading: number, vel: THREE.Vector3, haste = 1) {
    const { L, R } = this.feet, speed = Math.hypot(vel.x, vel.z), time = THREE.MathUtils.clamp(0.46 - speed * 0.035, 0.16, 0.46) / haste;
    const lead = V(vel.x, 0, vel.z).multiplyScalar(time * 0.9);
    for (const [n, s] of sides) {
      const f = this.feet[n];
      if (f.k >= 1) continue;
      f.to.copy(this.home(s, pos, heading, lead)); f.yaw1 = heading;
      f.k = Math.min(1, f.k + dt / time);
      const w = ease(f.k);
      f.at.lerpVectors(f.from, f.to, w).y += Math.sin(Math.PI * f.k) * Math.min(0.42, 0.16 + f.from.distanceTo(f.to) * 0.16);
      f.yaw = f.yaw0 + wrap(f.yaw1 - f.yaw0) * w;
      if (f.k === 1) this.onStep?.(f.at.clone());
    }
    if (L.k < 1 && L.k < 0.62 || R.k < 1 && R.k < 0.62) return;
    // the foot that is further from where it should be goes next
    const off = sides.map(([n, s]) => { const f = this.feet[n]; return { f, d: f.k < 1 ? 0 : f.at.distanceTo(this.home(s, pos, heading, lead)) + Math.abs(wrap(heading - f.yaw)) * 0.5 }; }).sort((a, b) => b.d - a.d)[0];
    if (off.d > (speed > 0.3 ? 0.38 : 0.2)) { off.f.from.copy(off.f.at); off.f.yaw0 = off.f.yaw; off.f.k = 0; }
  }

  private turn(p: Pose, o: number, more?: [number, number, number]) {
    return this.q.setFromEuler(this.e.set(p[o] + (more?.[0] ?? 0), p[o + 1] + (more?.[1] ?? 0), p[o + 2] + (more?.[2] ?? 0), 'YXZ'));
  }

  /** Places part `n` on its parent, turned by `q` and moved by `by`. */
  private hang(n: string, q?: THREE.Quaternion, by?: THREE.Vector3) {
    const { parent } = this.joints[n], at = this.rest[n].clone();
    if (parent) at.sub(this.rest[parent]);
    if (by) at.add(by);
    this.M[n].compose(at, q ?? new THREE.Quaternion(), ONE).premultiply(parent ? this.M[parent] : this.world);
  }

  /** `look` adds yaw and pitch to the head, `shake` trembles loose ends. */
  solve(p: Pose, pos: THREE.Vector3, heading: number, look: [number, number], shake: number, t: number) {
    const { M, world } = this, dir = (x: number, y: number, z: number) => V(x, y, z).applyQuaternion(face);
    const face = new THREE.Quaternion().setFromAxisAngle(Y, heading), v3 = (o: number) => V(p[o], p[o + 1], p[o + 2]);
    world.compose(pos, face, ONE);
    // the body dips and leans over whichever foot carries it
    const lift = { L: Math.sin(Math.PI * this.feet.L.k) * +(this.feet.L.k < 1), R: Math.sin(Math.PI * this.feet.R.k) * +(this.feet.R.k < 1) };
    const by = v3(AT.hip); by.y -= 0.05 * Math.max(lift.L, lift.R); by.x += 0.10 * (lift.R - lift.L);
    this.hang('hips', this.turn(p, AT.hipR, [0, 0, 0.05 * (lift.R - lift.L)]), by);
    this.hang('torso', this.turn(p, AT.waist, [0, 0, -0.03 * (lift.R - lift.L)]));
    this.hang('head', this.turn(p, AT.head, [look[1], look[0], Math.sin(t * 31) * 0.05 * shake]));
    const brow = p[AT.brow];
    for (const [n, s] of sides) {
      this.hang(`brow${n}`, this.q.setFromAxisAngle(V(0, 0, 1), s * brow * 0.36), V(0, brow > 0 ? -0.035 * brow : -0.05 * brow, 0));
      this.hang(`door${n}`, this.q.setFromAxisAngle(Y, s * p[AT.doors] * 1.9));
    }
    this.hang('stack', this.q.setFromEuler(this.e.set(Math.sin(t * 23) * 0.03 * shake, 0, Math.sin(t * 27) * 0.03 * shake)));
    for (const [n, s] of sides) {
      const f = this.feet[n], ankle = f.at.clone(); ankle.y += this.rest.footL.y;
      const c = this.reach(`thigh${n}`, `shin${n}`, `foot${n}`, ankle, V(Math.sin(heading) + s * Math.cos(heading) * 0.25, 0, Math.cos(heading) - s * Math.sin(heading) * 0.25), 1);
      M[`foot${n}`].compose(c, this.q.setFromEuler(this.e.set((n === 'L' ? lift.L : lift.R) * 0.3, f.yaw, 0, 'YXZ')), ONE);
    }
    for (const [n, s, hand] of [['L', 1, 'claw'], ['R', -1, 'hammer']] as const) {
      const goal = v3(n === 'L' ? AT.handL : AT.handR).applyMatrix4(world);
      const c = this.reach(`upper${n}`, `fore${n}`, hand, goal, dir(s * 0.75, 0.1, -0.7), -1);
      const q = new THREE.Quaternion().setFromRotationMatrix(M[`fore${n}`]).multiply(this.turn(p, n === 'L' ? AT.wristL : AT.wristR));
      M[hand].compose(c, q, ONE);
    }
    for (let k = 0; k < 3; k++) {
      const n = `finger${k}`, out = this.rest[n].clone().sub(this.rest.claw).setY(0).normalize();
      this.hang(n, this.q.setFromAxisAngle(V().crossVectors(V(0, -1, 0), out), 0.55 - 0.95 * p[AT.grip]));
    }
    for (const n of this.names) if (n.startsWith('stone') || n.startsWith('arch')) {
      const l = this.loose.get(n);
      if (l) M[n].compose(l.p, l.q, ONE); else this.hang(n);
    }
    this.show();
  }

  /** Lets a stone fall off, thrown at `v`. */
  drop(n: string, v: THREE.Vector3, land?: () => void) {
    const p = V(), q = new THREE.Quaternion();
    this.M[n].decompose(p, q, V());
    this.loose.set(n, { p, q, v, spin: V((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 7), still: false, land });
  }

  /** Carries a stone to a set place along an arc, over `time` seconds, starting after `wait`. */
  carry(n: string, to: THREE.Vector3, q1: THREE.Quaternion, wait: number, time: number, lift: number, land?: () => void) {
    const p0 = V(), q0 = new THREE.Quaternion();
    this.M[n].decompose(p0, q0, V());
    this.loose.set(n, { p: p0.clone(), q: q0.clone(), v: V(), spin: V(), still: true, land, go: { p0, q0, p1: to, q1, t: -wait, time, lift } });
  }

  /** Moves whatever has come loose. */
  tumble(dt: number) {
    for (const [n, l] of this.loose) {
      if (l.go) {
        const g = l.go;
        g.t += dt;
        const k = THREE.MathUtils.clamp(g.t / g.time, 0, 1), w = ease(k);
        // up first, then across, then straight down onto the pile
        l.p.lerpVectors(g.p0, g.p1, w).y = g.p0.y + (g.p1.y - g.p0.y) * w + Math.sin(Math.PI * w) * g.lift;
        l.q.slerpQuaternions(g.q0, g.q1, Math.min(1, w * 1.3));
        if (k === 1) { l.go = undefined; l.land?.(); }
      } else if (!l.still) {
        l.v.y -= 15 * dt;
        l.p.addScaledVector(l.v, dt);
        l.q.premultiply(this.q.setFromEuler(this.e.set(l.spin.x * dt, l.spin.y * dt, l.spin.z * dt)));
        const b = this.half[n], floor = floorAt(l.p.x, l.p.z) + Math.min(b.max.y - b.min.y, b.max.z - b.min.z) * 0.46;
        if (l.p.y < floor && l.v.y < 0) {
          l.p.y = floor;
          if (l.v.y < -3) { l.v.set(l.v.x * 0.4, -l.v.y * 0.28, l.v.z * 0.4); l.spin.multiplyScalar(0.4); l.land?.(); }
          else { l.still = true; }
        }
      }
    }
  }
}
