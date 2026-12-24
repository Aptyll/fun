import * as THREE from 'three';
import { LEFTY } from '../classes/who';
import { AT, read, type Pose } from './pose';

export interface RigData {
  grip: number;
  /** How far a long robe stands out from the middle of the legs. Left out: no robe. */
  robe?: number;
  /** How high the poses in moves.ts think the breast is. A taller body holds its hands a little higher than that. Left out: where this body's own is. */
  breast?: number;
  /** Eyes in a human face: they lie under real lids, and shine only faintly. */
  face?: boolean;
  eyes: [number, number, number][];
  bones: { name: string; parent: string | null; at: [number, number, number] }[];
  cloth: Record<string, { bone: string; cols: number; rows: number; rest: number[] }>;
}
interface Joint { at: THREE.Vector3; rest: THREE.Vector3; pos: THREE.Vector3; q: THREE.Quaternion; bone: THREE.Bone }

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { min, max, sqrt, cos, sin } = Math;
const UP = V(0, 1, 0), FWD = V(0, 0, 1), BACK = V(0, 0, -1), ONE = V(1, 1, 1);
const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), e1 = new THREE.Euler(0, 0, 0, 'YXZ');
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
const a1 = V(), a2 = V(), a3 = V(), a4 = V(), a5 = V();

const euler = (p: Pose, i: number, k: number, out: THREE.Quaternion) => out.setFromEuler(e1.set(p[i] * k, p[i + 1] * k, p[i + 2] * k));

const FULL = LEFTY ? 0.98 : 0; // a bow reaches this far to both sides of the hand
/** Body parts that can touch the ground in a somersault: joint, offset up, offset forward, radius. */
const TOUCH: [string, number, number, number][] = [['head', 0.26, 0, 0.285], ['chest', 0.05, -0.05, 0.17], ['padL', 0, 0, 0.17], ['padR', 0, 0, 0.15], ['hips', 0, -0.04, 0.16],
  ['shinL', 0, 0, 0.11], ['shinR', 0, 0, 0.11], ['footL', 0, 0, 0.12], ['footR', 0, 0, 0.12], ['toeL', 0, 0, 0.035], ['toeR', 0, 0, 0.035]];

/** Orthonormal frame with y along `dir` and z as near to `hint` as possible. */
function basis(dir: THREE.Vector3, hint: THREE.Vector3, out: THREE.Matrix4) {
  a4.copy(hint).addScaledVector(dir, -hint.dot(dir));
  if (a4.lengthSq() < 1e-8) a4.set(dir.y, dir.z, dir.x).addScaledVector(dir, -(dir.y * dir.x + dir.z * dir.y + dir.x * dir.z));
  a4.normalize();
  a5.crossVectors(dir, a4);
  return out.makeBasis(a5, dir, a4);
}

/** Skeleton with goal-driven limbs: turns a Pose into bone transforms in world space. */
export class Rig {
  readonly joints: Record<string, Joint> = {};
  readonly skeleton: THREE.Skeleton;
  readonly swordPos = V();
  readonly swordQ = new THREE.Quaternion();
  /** Hero space to world space. */
  readonly world = new THREE.Matrix4();
  readonly worldQ = new THREE.Quaternion();
  private tail: { p: THREE.Vector3; prev: THREE.Vector3; len: number }[] = [];
  private grip: number;
  private order: Joint[] = [];
  private from = V(); // where the breast is in the poses' own measure

  constructor(data: RigData, public scale: number) {
    this.grip = data.grip;
    for (const { name, parent, at } of data.bones) {
      const rest = V(...at);
      if (parent) rest.add(this.joints[parent].rest);
      const bone = new THREE.Bone();
      bone.name = name;
      bone.matrixAutoUpdate = bone.matrixWorldAutoUpdate = false;
      this.order.push((this.joints[name] = { at: V(...at), rest, pos: rest.clone(), q: new THREE.Quaternion(), bone }));
    }
    this.from.copy(this.joints.chest.rest);
    this.from.y = data.breast ?? this.from.y;
    this.skeleton = new THREE.Skeleton(this.order.map((j) => j.bone), this.order.map((j) => new THREE.Matrix4().makeTranslation(-j.rest.x, -j.rest.y, -j.rest.z)));
  }

  private place(name: string, parent: string, q: THREE.Quaternion) {
    const j = this.joints[name], p = this.joints[parent];
    j.pos.copy(j.at).applyQuaternion(p.q).add(p.pos);
    j.q.copy(q);
    return j;
  }

  /** Two-bone reach. `pole` is the way the middle joint bends. */
  private reach(up: string, mid: string, end: string, root: THREE.Vector3, target: THREE.Vector3, pole: THREE.Vector3, restPole: THREE.Vector3) {
    const A = this.joints[up], B = this.joints[mid], C = this.joints[end];
    const la = B.at.length(), lb = C.at.length();
    A.pos.copy(root);
    const dir = a1.copy(target).sub(root);
    const d = min(max(dir.length(), Math.abs(la - lb) + 0.02), (la + lb) * 0.999);
    dir.normalize();
    const out = a2.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize();
    const x = (la * la - lb * lb + d * d) / (2 * d), h = sqrt(max(0, la * la - x * x));
    B.pos.copy(root).addScaledVector(dir, x).addScaledVector(out, h);
    C.pos.copy(root).addScaledVector(dir, d);
    for (const [J, K] of [[A, B], [B, C]]) {
      basis(a3.copy(K.pos).sub(J.pos).normalize(), pole, m1);
      basis(a3.copy(K.at).normalize(), restPole, m2);
      J.q.setFromRotationMatrix(m1.multiply(m2.transpose()));
    }
  }

  solve(p: Pose, root: THREE.Vector3, heading: number) {
    const J = this.joints;
    // --- hips, lowered if a planted foot would otherwise be out of reach
    const hips = J.hips;
    euler(p, AT.hipR, 1, hips.q);
    hips.pos.copy(hips.rest);
    hips.pos.x += p[AT.hip]; hips.pos.y += p[AT.hip + 1]; hips.pos.z += p[AT.hip + 2];
    const feet = [['L', AT.footL, 1], ['R', AT.footR, -1]] as const;
    const goal: THREE.Vector3[] = [];
    let drop = 0;
    for (const [n, o] of feet) {
      const f = J['foot' + n], pitch = p[o + 3], yaw = p[o + 4], g = V(f.rest.x + p[o], f.rest.y + p[o + 1], f.rest.z + p[o + 2]);
      // roll over the ball of the foot, or back onto the heel
      const c = cos(pitch), s = sin(pitch), by = 0.095, bz = 0.15;
      const dz = pitch > 0 ? bz - bz * c + by * s : 0.04 * s, dy = pitch > 0 ? by * c + bz * s - by : -0.05 * s;
      g.y += dy; g.x += dz * sin(yaw); g.z += dz * cos(yaw);
      goal.push(g);
      const h = a1.copy(J['thigh' + n].at).applyQuaternion(hips.q).add(hips.pos);
      const lim = (J['shin' + n].at.length() + f.at.length()) * 0.992, fx = g.x - h.x, fz = g.z - h.z;
      const flat = fx * fx + fz * fz;
      if (g.y < f.rest.y + 0.16) drop = max(drop, h.y - g.y - sqrt(max(0.02, lim * lim - flat)));
    }
    hips.pos.y -= min(drop, 0.34);
    // --- trunk
    const half = euler(p, AT.spine, 0.5, qa);
    const spine = this.place('spine', 'hips', qb.copy(hips.q).multiply(half));
    const chest = this.place('chest', 'spine', qb.copy(spine.q).multiply(half));
    // the head keeps facing the way the hero faces while the shoulders turn under it
    const look = euler(p, AT.head, 1, new THREE.Quaternion()), steady = look.clone();
    look.premultiply(chest.q).slerp(steady, 0.55);
    this.place('neck', 'chest', chest.q.clone().slerp(look, 0.4));
    const head = this.place('head', 'neck', look);
    // --- sword
    const toChest = (o: number, out: THREE.Vector3) => read(p, o === AT.grip ? 'grip' : 'free', out).sub(this.from).applyQuaternion(chest.q).add(chest.pos);
    const grip = toChest(AT.grip, V()), blade = read(p, 'blade', V()).normalize().applyQuaternion(chest.q), flat = read(p, 'flat', V()).applyQuaternion(chest.q);
    if (FULL) {
      const most = max(0.05, min(1, (grip.y - 0.04) / FULL)), y = max(-most, min(most, blade.y));
      if (y !== blade.y && !p[AT.flip]) { const k = sqrt((1 - y * y) / max(1e-4, 1 - blade.y * blade.y)); blade.x *= k; blade.z *= k; blade.y = y; }
    } else if (!p[AT.flip]) { // the point rests on the ground instead of passing through it
      const low = (-0.05 - grip.y) / 1.66;
      if (blade.y < low && low > -1) { const k = sqrt((1 - low * low) / max(1e-4, 1 - blade.y * blade.y)); blade.x *= k; blade.z *= k; blade.y = low; }
    }
    this.swordPos.copy(grip);
    this.swordQ.setFromRotationMatrix(basis(blade, flat, m1));
    // --- arms
    const two = p[AT.two], free = toChest(AT.free, V());
    const hold = grip.clone().addScaledVector(blade, -0.185);
    for (const [n, side] of [['R', -1], ['L', 1]] as const) {
      const armed = LEFTY ? side > 0 : side < 0;
      const fist = armed ? grip : LEFTY ? free : free.lerp(hold, two); // on a bow, `two` says how much the free hand is on the string
      const axis = armed ? blade.clone() : V(-0.15 * side, 0.25, 1).applyQuaternion(chest.q).normalize().lerp(blade, two).normalize();
      const clav = J['clav' + n];
      clav.pos.copy(clav.at).applyQuaternion(chest.q).add(chest.pos);
      const rel = a1.copy(fist).sub(clav.pos).applyQuaternion(qb.copy(chest.q).invert());
      const lift = min(1, max(-0.25, (rel.y + 0.12) / 0.5)) * 0.42, fore = min(0.4, max(-0.3, rel.z * 0.45 - 0.08));
      clav.q.setFromEuler(e1.set(0, -side * fore, side * lift)).premultiply(chest.q);
      const sh = J['arm' + n].at.clone().applyQuaternion(clav.q).add(clav.pos);
      // elbows hang down, out and a little back
      const w = p[AT.elbow + (armed ? 0 : 1)];
      const pole = V(side * (0.45 + w), -0.8, -0.5).applyQuaternion(chest.q);
      if (LEFTY && !armed && two > 0) pole.lerp(a2.set(side * 0.55, 0.35, -0.8).applyQuaternion(chest.q), two); // drawing, the elbow is up and back
      const along = fist.clone().sub(sh), wrist = V();
      for (let i = 0; i < 3; i++) {
        // the fist sits square to the handle, facing away from the forearm
        along.addScaledVector(axis, -along.dot(axis) * 0.86).normalize();
        wrist.copy(fist).addScaledVector(along, -this.grip);
        this.reach('arm' + n, 'fore' + n, 'hand' + n, sh, wrist, pole, BACK);
        along.copy(fist).sub(J['fore' + n].pos);
      }
      const hand = J['hand' + n], restDir = a2.copy(hand.at).normalize();
      along.copy(fist).sub(hand.pos).normalize();
      basis(along, axis, m1);
      basis(restDir, FWD, m2);
      hand.q.setFromRotationMatrix(m1.multiply(m2.transpose()));
      // shoulder plates follow the arm part of the way
      const pad = this.place('pad' + n, 'clav' + n, clav.q);
      pad.q.slerp(J['arm' + n].q, 0.32);
    }
    // --- legs
    feet.forEach(([n, o, side], i) => {
      const thigh = J['thigh' + n], pitch = p[o + 3], yaw = p[o + 4];
      const h = V().copy(thigh.at).applyQuaternion(hips.q).add(hips.pos);
      const pole = V(side * (0.12 + p[AT.knees] * 1.6), 0, 1).applyQuaternion(hips.q).add(a1.set(sin(yaw), 0, cos(yaw)).multiplyScalar(0.9));
      this.reach('thigh' + n, 'shin' + n, 'foot' + n, h, goal[i], pole.normalize(), FWD);
      const foot = J['foot' + n];
      foot.q.setFromEuler(e1.set(pitch, yaw, 0));
      const near = 1 - min(1, max(0, p[o + 1] / 0.12));
      this.place('toe' + n, 'foot' + n, qb.setFromEuler(e1.set(pitch - max(0, min(pitch, 0.95)) * near, yaw, 0)));
    });
    // --- whole-body motion and placement in the world
    const s = this.scale;
    this.worldQ.setFromAxisAngle(UP, heading + p[AT.spin]);
    this.world.compose(root, this.worldQ, ONE).multiply(m1.makeScale(s, s, s));
    if (p[AT.flip]) {
      const y = p[AT.pivot];
      this.world.multiply(m1.makeTranslation(0, y, 0)).multiply(m2.makeRotationX(p[AT.flip])).multiply(m1.makeTranslation(0, -y, 0));
      this.worldQ.multiply(qa.setFromAxisAngle(a1.set(1, 0, 0), p[AT.flip]));
      // roll over whatever part of the body is lowest
      let low = 0;
      for (const [n, y, z, r] of TOUCH) low = min(low, a1.set(0, y, z).applyQuaternion(J[n].q).add(J[n].pos).applyMatrix4(this.world).y - root.y - r * s);
      this.world.premultiply(m1.makeTranslation(0, -low, 0));
    }
    for (let i = 0; i < 4; i++) { const h = J['tail' + i]; h.pos.copy(h.rest).sub(head.rest).applyQuaternion(head.q).add(head.pos); h.q.copy(head.q); }
  }

  /** Swings the hood's long point, then hands every bone to the renderer. */
  finish(dt: number, reset: boolean, ground: number) {
    const J = this.joints, s = this.scale, H = this.tail;
    const head = J.head, wq = qa.copy(this.worldQ).multiply(head.q);
    const rest = [0, 1, 2, 3].map((i) => J['tail' + i].pos.clone().applyMatrix4(this.world));
    rest.push(rest[3].clone().add(V(0, -0.15 * s, 0).applyQuaternion(wq)));
    if (!H.length || reset) rest.forEach((r, i) => { H[i] = { p: r.clone(), prev: r.clone(), len: i ? r.distanceTo(rest[i - 1]) : 0 }; });
    const skull = V(0, 0.17, 0.03).applyQuaternion(head.q).add(head.pos).applyMatrix4(this.world);
    const back = V(0, 0.16, -0.05).applyQuaternion(J.chest.q).add(J.chest.pos).applyMatrix4(this.world);
    H[0].p.copy(rest[0]);
    for (let i = 1; i < 5 && dt > 0; i++) {
      const h = H[i], vel = a1.copy(h.p).sub(h.prev).multiplyScalar(Math.exp(-5 * dt)).clampLength(0, 0.4);
      h.prev.copy(h.p);
      h.p.add(vel);
      h.p.y -= 9 * dt * dt;
      h.p.lerp(rest[i], 1 - Math.exp(-(9 - i * 1.7) * dt));
      for (const [c, r] of [[skull, 0.21 * s], [back, 0.225 * s]] as const) { const d = a2.copy(h.p).sub(c), l = d.length(); if (l < r) h.p.addScaledVector(d, (r - l) / max(l, 1e-4)); }
      h.p.y = max(h.p.y, ground + 0.05);
      h.p.sub(H[i - 1].p).setLength(h.len).add(H[i - 1].p);
    }
    for (const j of this.order) j.bone.matrixWorld.compose(j.pos, j.q, ONE).premultiply(this.world);
    for (let i = 0; i < 4; i++) {
      const from = a1.copy(rest[i + 1]).sub(rest[i]).normalize(), to = a2.copy(H[i + 1].p).sub(H[i].p).normalize();
      qb.setFromUnitVectors(from, to).multiply(wq);
      J['tail' + i].bone.matrixWorld.compose(H[i].p, qb, a3.setScalar(s));
    }
  }

  point(joint: string, out: THREE.Vector3, x = 0, y = 0, z = 0) {
    return out.set(x, y, z).applyMatrix4(this.joints[joint].bone.matrixWorld);
  }
}
