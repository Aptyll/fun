import * as THREE from 'three';
import { openModel } from '../world/model';
import { url } from '../world/files';
import { patch } from '../render/material';
import { casts, shadeOf } from '../render/shade';
import type { Face } from './moods';
import type { Pose } from './poses';

/** What tools/blender/villager.py writes beside each model. Metres, facing +z, feet at 0. */
export interface BodyData {
  name: string; height: number; palm: number; eye: number;
  /** How far the upper lids turn to close, and the axis the left hand's fingers bend round. */
  shut: number; curl: [number, number, number];
  bones: { name: string; parent: string | null; at: [number, number, number] }[];
}
interface Joint { at: THREE.Vector3; rest: THREE.Vector3; pos: THREE.Vector3; q: THREE.Quaternion; bone: THREE.Bone; up?: Joint }

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const FWD = V(0, 0, 1), BACK = V(0, 0, -1), ONE = V(1, 1, 1);
const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), m3 = new THREE.Matrix4(), e1 = new THREE.Euler(0, 0, 0, 'YXZ'), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
const a1 = V(), a2 = V(), a3 = V(), a4 = V(), a5 = V(), a6 = V(), a7 = V(), a8 = V();

/** Axes with y along `dir` and z as near to `hint` as they can be. */
function basis(dir: THREE.Vector3, hint: THREE.Vector3, out: THREE.Matrix4) {
  a4.copy(hint).addScaledVector(dir, -hint.dot(dir));
  if (a4.lengthSq() < 1e-8) a4.set(dir.y, dir.z, dir.x).addScaledVector(dir, -(dir.y * dir.x + dir.z * dir.y + dir.x * dir.z));
  a4.normalize();
  return out.makeBasis(a5.crossVectors(dir, a4), dir, a4);
}

const loads = new Map<string, Promise<{ geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial; data: BodyData }>>();
/** Fetches a villager's model once. A dropped connection can be tried again. */
export function openBody(model: string) {
  let p = loads.get(model);
  if (!p) {
    loads.set(model, (p = Promise.all([openModel(`folk/${model}`, true), fetch(url(`models/folk/${model}.json`)).then((r) => r.json() as Promise<BodyData>)]).then(([g, data]) => {
      let mesh: THREE.Mesh | undefined;
      g.scene.traverse((o) => { if (o instanceof THREE.Mesh) mesh ??= o; });
      if (!mesh) throw new Error(`${model}.glb has no mesh`);
      const src = mesh.geometry as THREE.BufferGeometry, geo = new THREE.BufferGeometry(), mat = mesh.material as THREE.MeshStandardMaterial;
      for (const k of ['position', 'normal', 'uv']) geo.setAttribute(k, src.getAttribute(k));
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Uint16Array.from(src.getAttribute('_joints').array), 4));
      geo.setAttribute('skinWeight', src.getAttribute('_weights'));
      geo.setIndex(src.index);
      geo.userData.shade = shadeOf(src);
      geo.userData.whole = src.index;
      geo.userData.plain = (src.userData.lighter as { geo: THREE.BufferGeometry }[] | undefined)?.[0].geo.index;
      geo.boundingSphere = new THREE.Sphere(V(0, data.height * 0.5, 0), data.height * 0.75);
      for (const t of [mat.map, mat.normalMap, mat.roughnessMap]) if (t) t.anisotropy = 8;
      mat.side = THREE.FrontSide; // Blender says both, and the far side of every rim then shines through as white dots
      return { geo, mat: patch(mat, { hero: true }), data };
    })));
    p.catch(() => loads.delete(model));
  }
  return p;
}

/** How open the lids are in a calm face: see `plain` in moods.ts. */
const REST = { lid: 0.76, low: 0.74 };
const SIDES = [['L', 1], ['R', -1]] as const;

/**
 * One villager's skeleton and skin, all of it a single draw. `solve` turns a Pose into bones: hands and feet are told where to be, and arms and
 * legs bend to get there, so the same gesture works on a smith and on a child.
 */
export class Body {
  readonly joints: Record<string, Joint> = {};
  readonly mesh: THREE.SkinnedMesh;
  /** Shoulder to wrist, and hip to ankle. */
  readonly arm: number; readonly leg: number; readonly shin: number;
  /** Where the hands should be in the world, instead of where the pose has them, and how much. */
  readonly reach = { L: { to: V(), share: 0 }, R: { to: V(), share: 0 } };
  /** How far the fingers of each hand are closed, 0 to 1. */
  readonly grip = { L: 0, R: 0 };
  private order: Joint[] = [];
  private inv = new THREE.Matrix4();

  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, readonly data: BodyData) {
    for (const { name, parent, at } of data.bones) {
      const up = parent ? this.joints[parent] : undefined, rest = V(...at);
      if (up) rest.add(up.rest);
      const bone = new THREE.Bone();
      bone.name = name;
      bone.matrixAutoUpdate = bone.matrixWorldAutoUpdate = false;
      const j: Joint = { at: V(...at), rest, pos: rest.clone(), q: new THREE.Quaternion(), bone, up };
      this.joints[name] = j;
      this.order.push(j);
    }
    const J = this.joints;
    this.arm = J.foreL.at.length() + J.handL.at.length();
    this.leg = J.shinL.at.length() + J.footL.at.length();
    this.shin = J.footL.at.length();
    this.mesh = new THREE.SkinnedMesh(geo, mat);
    this.mesh.bind(new THREE.Skeleton(this.order.map((j) => j.bone), this.order.map((j) => new THREE.Matrix4().makeTranslation(-j.rest.x, -j.rest.y, -j.rest.z))), new THREE.Matrix4());
    casts(this.mesh).receiveShadow = true;
    this.mesh.boundingSphere = geo.boundingSphere; // three would measure every point of the skin otherwise
  }

  /** Seen from the play camera and not in a talk or a scene: fewer triangles over the same points, at most half a centimetre off. */
  set plain(on: boolean) { const { geometry: g } = this.mesh; g.index = (on && g.userData.plain) || g.userData.whole; }

  /** A place on the resting body, measured from the shoulder in arm lengths: how poses say where a hand goes. */
  spot(joint: string, x = 0, y = 0, z = 0, side: 1 | -1 = -1) {
    const s = this.joints[side > 0 ? 'armL' : 'armR'].rest, p = a1.copy(this.joints[joint].rest).add(a2.set(x, y, z)).sub(s).divideScalar(this.arm);
    return [p.x * side, p.y, p.z] as [number, number, number];
  }

  private hang(name: string, q: THREE.Quaternion) {
    const j = this.joints[name], up = j.up!;
    j.pos.copy(j.at).applyQuaternion(up.q).add(up.pos);
    j.q.copy(q);
    return j;
  }

  private bend(up: string, mid: string, end: string, target: THREE.Vector3, pole: THREE.Vector3, restPole: THREE.Vector3) {
    const A = this.joints[up], B = this.joints[mid], C = this.joints[end], la = B.at.length(), lb = C.at.length(), dir = a1.copy(target).sub(A.pos);
    const d = Math.min(Math.max(dir.length(), Math.abs(la - lb) + 0.01), (la + lb) * 0.999);
    dir.normalize();
    const out = a2.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize(), x = (la * la - lb * lb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, la * la - x * x));
    B.pos.copy(A.pos).addScaledVector(dir, x).addScaledVector(out, h);
    C.pos.copy(A.pos).addScaledVector(dir, d);
    for (const [J, K] of [[A, B], [B, C]]) {
      basis(a3.copy(K.pos).sub(J.pos).normalize(), pole, m1);
      basis(a3.copy(K.at).normalize(), restPole, m2);
      J.q.setFromRotationMatrix(m1.multiply(m2.transpose()));
    }
  }

  /** Upper arms swing without turning round themselves, or a sleeve tears at the shoulder when the elbow goes far back; what turn a pose asks for is mostly left to the elbow. */
  private untwist(arm: Joint, fore: Joint, chest: THREE.Quaternion) {
    const rest = a1.copy(fore.at).normalize(), now = a2.copy(fore.pos).sub(arm.pos).applyQuaternion(q1.copy(chest).invert()).normalize();
    const swung = q2.copy(chest).multiply(q1.setFromUnitVectors(rest, now)), turn = q1.copy(swung).invert().multiply(arm.q);
    arm.q.copy(swung).multiply(q1.setFromAxisAngle(rest, 0.5 * Math.sin(2 * Math.atan2(turn.x * rest.x + turn.y * rest.y + turn.z * rest.z, turn.w))));
  }

  /** Works out every bone in the body's own space, then places them in the world with `world`. */
  solve(p: Pose, f: Face, world: THREE.Matrix4) {
    const J = this.joints, { hips, chest, head } = J, turn = (v: ArrayLike<number>, k = 1) => q1.setFromEuler(e1.set(v[0] * k, v[1] * k, v[2] * k));
    hips.pos.copy(hips.rest).add(a1.set(p.hip[0], p.hip[1], p.hip[2]).multiplyScalar(this.leg));
    hips.q.copy(turn(p.hipR));
    // both halves of the back share the bend
    this.hang('spine', q2.copy(hips.q).multiply(turn(p.spine, 0.5)));
    this.hang('chest', q2.copy(J.spine.q).multiply(turn(p.spine, 0.5)));
    this.hang('neck', q2.copy(chest.q).multiply(turn(p.head, 0.4)));
    this.hang('head', q2.copy(J.neck.q).multiply(turn(p.head, 0.6)));

    this.inv.copy(world).invert();
    for (const [n, s] of SIDES) {
      const arm = this.hang(`arm${n}`, chest.q), want = p[`arm${n}`], hand = J[`hand${n}`], goal = a6.set(want[0] * s, want[1], want[2]).multiplyScalar(this.arm).applyQuaternion(chest.q).add(arm.pos), { to, share } = this.reach[n];
      const ride = p.ride[s > 0 ? 0 : 1];
      if (ride > 0) goal.lerp(a7.set(want[0] * s, want[1], want[2]).multiplyScalar(this.arm).add(arm.rest).sub(head.rest).applyQuaternion(head.q).add(head.pos), ride);
      if (share > 0) goal.lerp(a7.copy(to).applyMatrix4(this.inv), share);
      // elbows hang down, out and a little back; `elbow` lifts them outwards
      const lift = p.elbow[s > 0 ? 0 : 1], pole = a8.set(s * (0.35 + lift), -0.75 + lift * 0.6, -0.55).applyQuaternion(chest.q).normalize();
      this.bend(`arm${n}`, `fore${n}`, `hand${n}`, goal, pole, BACK);
      this.untwist(arm, J[`fore${n}`], chest.q);
      const w = p[`wrist${n}`];
      hand.q.copy(J[`fore${n}`].q).multiply(q1.setFromEuler(e1.set(w[0], w[1] * s, w[2] * s)));

      this.hang(`thigh${n}`, hips.q);
      const ft = p[`foot${n}`], foot = J[`foot${n}`], L = this.leg;
      a6.set(foot.rest.x + ft[0] * s * L, foot.rest.y + ft[1] * L, foot.rest.z + ft[2] * L);
      this.bend(`thigh${n}`, `shin${n}`, `foot${n}`, a6, a8.set(s * (0.10 + p.knees[0]), 0, 1).applyQuaternion(hips.q), FWD);
      foot.q.setFromEuler(e1.set(ft[3], s * 0.12, 0)).premultiply(q1.setFromAxisAngle(a1.set(0, 1, 0), hips.q.y * 2 * 0.5));

      const { curl, shut } = this.data;
      this.hang(`curl${n}`, q2.copy(hand.q).multiply(q1.setFromAxisAngle(a1.set(curl[0], curl[1] * s, curl[2] * s), s * this.grip[n] * 1.25)));

      // the face
      const r = this.data.eye, wink = s > 0 ? f.winkL : f.winkR, eyeQ = q1.setFromEuler(e1.set(f.look[1], f.look[0], 0));
      this.hang(`eye${n}`, q2.copy(head.q).multiply(eyeQ));
      const open = f.lid * (1 - wink), low = f.low * (1 - wink * 0.5);
      // lids are modelled as open as they are when nothing is the matter
      const upper = (open < REST.lid ? shut * 0.9 * (1 - open / REST.lid) : (REST.lid - open) * 0.45) + f.look[1] * 0.4;
      const lower = (low - REST.low) * 0.35 - wink * 0.10;
      this.hang(`lid${n}`, q2.copy(head.q).multiply(q1.setFromEuler(e1.set(upper, 0, -s * f.droop * 0.6))));
      this.hang(`low${n}`, q2.copy(head.q).multiply(q1.setFromEuler(e1.set(lower, 0, -s * f.droop * 0.4))));
      const brow = this.hang(`brow${n}`, q2.copy(head.q).multiply(q1.setFromEuler(e1.set(0, 0, -s * f.tilt))));
      brow.pos.add(a1.set(0, (f.brow - wink * 0.25) * r, 0).applyQuaternion(head.q));
      const mouth = this.hang(`mouth${n}`, head.q), wide = 0.55;
      mouth.pos.add(a1.set(s * Math.max(0, f.smile) * r * 0.55 * wide, f.smile * r * (f.smile > 0 ? 0.95 : 0.7) * wide, Math.max(0, f.smile) * r * 0.06).applyQuaternion(head.q));
    }
    this.hang('jaw', q2.copy(head.q).multiply(q1.setFromEuler(e1.set(f.jaw * 0.30, 0, 0))));

    m3.copy(world);
    for (const j of this.order) j.bone.matrixWorld.compose(j.pos, j.q, ONE).premultiply(m3);
  }

  /** World place of a point given relative to a joint. */
  point(joint: string, out: THREE.Vector3, x = 0, y = 0, z = 0) { return out.set(x, y, z).applyMatrix4(this.joints[joint].bone.matrixWorld); }

  dispose() { this.mesh.removeFromParent(); this.mesh.skeleton.dispose(); }
}
