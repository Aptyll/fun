import * as THREE from 'three';
import { floorAt } from '../../game/ground';
import type { Kit } from '../../world/assets';
import type { Pose } from '../keys';
import { wrap } from '../../game/ease';
import { type Joints, ONE, Puppet } from '../puppet';
import { AT } from './poses';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
const ease = (k: number) => k * k * (3 - 2 * k), { clamp, lerp } = THREE.MathUtils;
const SIDES = [[1, 'L'], [-1, 'R']] as const, RINGS = 9, LINK = 0.42, LONG = RINGS * LINK;
/** Where the neck leaves the breast, from the body's joint, and the way it leaves. */
const ROOT = V(0, 0.45, 1.075), OUT = V(0, 0.66, 0.75);
/** Tips of things, from their own joints. */
export const BILL = 1.66;
interface Foot { at: THREE.Vector3; from: THREE.Vector3; yaw: number; yaw0: number; k: number }

/** A heron on two stilts: a neck of nine rings that always keeps its length, wings that fold, and a belly in which its water stands as high as its health. */
export class HeronBody extends Puppet {
  /** Called with the place where a foot comes down. */
  onStep?: (at: THREE.Vector3) => void;
  /** How full the belly is, 0 to 1. */
  fill = 1;
  private feet: Foot[];
  private yaw = 0;
  private slosh = V(); private last = V(); private pushed = V();
  private bend = V(1, 0, 0);
  private q = new THREE.Quaternion(); private e = new THREE.Euler();

  constructor(kit: Kit, joints: Joints) {
    super(kit, joints);
    this.feet = SIDES.map(() => ({ at: V(), from: V(), yaw: 0, yaw0: 0, k: 1 }));
  }

  private home(k: number, pos: THREE.Vector3, lead?: THREE.Vector3) {
    const p = V(SIDES[k][0] * 0.42, 0, 0.0).applyAxisAngle(Y, this.yaw).add(pos);
    if (lead) p.add(lead);
    return p.setY(floorAt(p.x, p.z));
  }

  /** Puts both feet under the body at once. */
  plant(pos: THREE.Vector3, heading: number) {
    this.yaw = heading;
    this.feet.forEach((f, k) => { f.at.copy(this.home(k, pos)); f.yaw = heading; f.k = 1; });
    this.last.copy(pos);
  }

  /** Moves the feet in turn: long, slow, careful steps, as a wading bird takes them. */
  step(dt: number, pos: THREE.Vector3, heading: number, vel: THREE.Vector3, haste = 1) {
    const speed = Math.hypot(vel.x, vel.z), time = clamp(0.55 - speed * 0.07, 0.2, 0.55) / haste;
    this.yaw += clamp(wrap(heading - this.yaw), -2.4 * dt, 2.4 * dt);
    const lead = V(vel.x, 0, vel.z).multiplyScalar(time * 1.1);
    let busy = false;
    this.feet.forEach((f, k) => {
      if (f.k >= 1) return;
      f.k = Math.min(1, f.k + dt / time);
      const w = ease(f.k), to = this.home(k, pos, lead), far = f.from.distanceTo(to);
      f.at.lerpVectors(f.from, to, w).y += Math.sin(Math.PI * f.k) * Math.min(0.75, 0.3 + far * 0.25);
      f.yaw = f.yaw0 + wrap(this.yaw - f.yaw0) * w;
      if (f.k === 1) this.onStep?.(f.at.clone());
      busy ||= f.k < 0.85;
    });
    // water in the belly swings against every change of pace
    const v = pos.clone().sub(this.last).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 6);
    this.last.copy(pos);
    this.pushed.addScaledVector(this.slosh, -60 * dt).addScaledVector(v, -1.2 * dt).multiplyScalar(Math.exp(-2.2 * dt));
    this.slosh.addScaledVector(this.pushed, dt).clampLength(0, 0.3);
    if (busy) return;
    let next: Foot | null = null, most = speed > 0.3 ? 0.4 : 0.22;
    this.feet.forEach((f, k) => { const d = f.k < 1 ? 0 : f.at.distanceTo(this.home(k, pos, lead)) + Math.abs(wrap(this.yaw - f.yaw)) * 0.4; if (d > most) { most = d; next = f; } });
    if (next) { const f = next as Foot; f.from.copy(f.at); f.yaw0 = f.yaw; f.k = 0; }
  }

  private put(n: string, parent: THREE.Matrix4, at: THREE.Vector3, q = new THREE.Quaternion(), scale = ONE) { this.M[n].compose(at, q, scale).premultiply(parent); }
  private turn(x: number, y: number, z: number) { return new THREE.Quaternion().setFromEuler(this.e.set(x, y, z, 'YXZ')); }

  /** The neck as a curve from the breast to the head, bowed until it is as long as its rings are. */
  private neck(a: THREE.Vector3, da: THREE.Vector3, b: THREE.Vector3, db: THREE.Vector3) {
    const p1 = V(), p2 = V(), pts = Array.from({ length: RINGS + 1 }, () => V());
    const lay = (h: number) => {
      p1.copy(a).addScaledVector(da, h); p2.copy(b).addScaledVector(db, -h);
      let L = 0;
      for (let i = 0; i <= RINGS; i++) {
        const t = i / RINGS, u = 1 - t;
        pts[i].set(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(p1, 3 * u * u * t).addScaledVector(p2, 3 * u * t * t).addScaledVector(b, t * t * t);
        if (i) L += pts[i].distanceTo(pts[i - 1]);
      }
      return L;
    };
    let lo = 0.15, hi = 4.2;
    for (let i = 0; i < 9; i++) { const h = (lo + hi) / 2; if (lay(h) < LONG) lo = h; else hi = h; }
    lay(lo);
    // rings share the length evenly, or the bends would bunch them up
    const sum = [0];
    for (let i = 1; i <= RINGS; i++) sum.push(sum[i - 1] + pts[i].distanceTo(pts[i - 1]));
    return Array.from({ length: RINGS + 1 }, (_, i) => {
      const want = (i / RINGS) * sum[RINGS];
      let k = 1;
      while (k < RINGS && sum[k] < want) k++;
      return pts[k - 1].clone().lerp(pts[k], clamp((want - sum[k - 1]) / Math.max(1e-4, sum[k] - sum[k - 1]), 0, 1));
    });
  }

  /** `shake` trembles loose ends. */
  solve(p: Pose, pos: THREE.Vector3, heading: number, shake: number, t: number) {
    const { M, rest } = this, v3 = (o: number) => V(p[o], p[o + 1], p[o + 2]), off = (n: string, from: string) => rest[n].clone().sub(rest[from]);
    const face = new THREE.Quaternion().setFromAxisAngle(Y, heading), lift = p[AT.lift], tuck = clamp(p[AT.tuck], 0, 1), perch = p[AT.perch];
    // the body sinks and leans over the foot that stands
    const dip = V();
    for (const f of this.feet) if (f.k < 1) { const a = Math.sin(Math.PI * f.k); dip.x -= (f.at.x - pos.x) * a * 0.10; dip.z -= (f.at.z - pos.z) * a * 0.10; dip.y -= 0.05 * a; }
    const base = pos.clone().add(V(0, lift, 0)), root = base.clone().add(v3(AT.hip).applyQuaternion(face)).addScaledVector(dip, 1 - tuck);
    const lean = face.clone().multiply(this.turn(p[AT.lean] + Math.sin(t * 31) * 0.012 * shake, p[AT.lean + 1], p[AT.lean + 2] + Math.sin(t * 27) * 0.012 * shake));
    M.body.compose(root.add(rest.body), lean, ONE);
    const B = M.body;

    // its water stands lower the less it has left, and swings
    const s = clamp(this.fill, 0.02, 1), wide = Math.sqrt(Math.max(0.05, 1 - (1 - s) ** 2)), sway = this.slosh.clone().applyQuaternion(lean.clone().invert());
    this.put('water', B, off('water', 'body'), this.turn(-sway.z * 0.6, 0, sway.x * 0.6), V(wide, s, wide));
    this.put('tail', B, off('tail', 'body'), this.turn(-p[AT.tail] * 0.6 + Math.sin(t * 1.7) * 0.05 + sway.z * 0.4, 0, sway.x * 0.5));

    // --- neck and head
    const look = face.clone().multiply(this.turn(p[AT.face], p[AT.face + 1], p[AT.face + 2]));
    const nod = face.clone().multiply(this.turn(p[AT.face] * 0.55, p[AT.face + 1] * 0.6, 0));
    const a = ROOT.clone().applyMatrix4(B), da = OUT.clone().applyQuaternion(lean), h = v3(AT.head).applyQuaternion(face).add(base), db = V(0, 0.72, 0.69).applyQuaternion(nod);
    const far = h.clone().sub(a);
    h.copy(a).add(far.clampLength(0.6, LONG * 0.985)); // it cannot stretch
    const L = this.neck(a, da, h, db), side = X.clone().applyQuaternion(lean), m = new THREE.Matrix4(), x = V(), z = V();
    for (let k = 0; k < RINGS; k++) {
      const d = L[k + 1].clone().sub(L[k]), long = d.length();
      d.normalize();
      side.lerp(this.bend.copy(X).applyQuaternion(look), 0.2);
      x.copy(side).addScaledVector(d, -side.dot(d)).normalize(); z.crossVectors(x, d);
      M[`neck${k}`].compose(L[k], this.q.setFromRotationMatrix(m.makeBasis(x, d, z)), V(1, long / LINK, 1));
    }
    M.head.compose(L[RINGS], look, ONE);
    this.put('jaw', M.head, off('jaw', 'head'), this.turn(p[AT.jaw] * 0.42, 0, 0));
    this.put('crest', M.head, off('crest', 'head'), this.turn(0.35 + p[AT.crest] * 0.75 + Math.sin(t * 5.3) * 0.04 + Math.sin(t * 33) * 0.06 * shake, 0, 0));

    // --- wings: folded, the arm hangs along the flank with its feathers pointing back; spread, it reaches out
    const w = ease(clamp(p[AT.wing], 0, 1)), flap = p[AT.beat] * w, fore = p[AT.sweep] * w;
    for (const [k, n] of SIDES) {
      const folded = this.turn(0.34, 0, 0).multiply(this.turn(0, k * 0.14, 0)).multiply(this.q.setFromAxisAngle(Z, -k * 1.42)), wide = this.turn(-0.12, -k * fore, 0).multiply(this.q.setFromAxisAngle(Z, k * flap));
      const thin = lerp(0.46, 1, w), at = off(`wing${n}`, 'body');
      this.put(`wing${n}`, B, at, folded.slerp(wide, w), V(thin, 1, 1));
      const tip = new THREE.Quaternion().setFromAxisAngle(Y, k * lerp(-0.10, 0.10, w)).multiply(this.q.setFromAxisAngle(Z, k * (flap * 0.35 + 0.05 * w)));
      this.put(`tip${n}`, M[`wing${n}`], off(`tip${n}`, `wing${n}`).setZ(0), tip, V(lerp(0.8, 1, w), 1, lerp(0.86, 1, w)));
    }

    // --- legs
    SIDES.forEach(([k, n], i) => {
      const f = this.feet[i], goal = f.at.clone(), up = i === 0 ? perch : 0;
      let yaw = f.yaw, pitch = 0;
      if (up > 0) { goal.lerp(V(0.30, 1.35, -0.05).applyAxisAngle(Y, heading).add(pos), Math.min(1.1, up)); pitch = 0.9 * up; }
      goal.y += rest[`foot${n}`].y;
      if (tuck > 0) {
        const hang = V(k * 0.30, 2.05, -2.05).applyQuaternion(lean).add(root).sub(V(0, 3.05, 0).applyQuaternion(lean)); // trailing behind, soles up
        goal.y += lift; goal.lerp(hang, ease(tuck)); pitch = lerp(pitch, 1.7, tuck); yaw = lerp(yaw, yaw + wrap(heading - yaw), tuck);
      }
      const pole = V(k * 0.12, 0.05, -1).applyAxisAngle(Y, heading), c = this.reach(`thigh${n}`, `shin${n}`, `foot${n}`, goal, pole, -1);
      M[`foot${n}`].compose(c, this.q.setFromAxisAngle(Y, yaw).multiply(this.turn(pitch, 0, 0)), ONE);
    });
    this.show();
  }
}
