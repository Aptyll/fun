import * as THREE from 'three';
import { arm, type Parts } from './model';
import { struckFlash } from '../hero/effects';
import { Rig } from '../hero/rig';
import type { Pose } from '../hero/pose';
import type { Pipeline } from '../render/pipeline';
import { twin } from '../render/material';
import { SwordTrail } from '../world/combatfx';
import type { Role } from './cast';


const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const SCALE = 1.06, ONE = V(1, 1, 1), LINKS = 3;
/** Rows of the cape's bones in the shape it was modelled in, hero axes: where it leaves the shoulders, then each joint down to the hem. */
export const CAPE = [V(0, 1.43, -0.15), V(0, 1.12, -0.24), V(0, 0.8, -0.31), V(0, 0.42, -0.37)];
const a = V(), b = V(), c = V(), side = V(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), e = new THREE.Euler();

/**
 * One adventurer as drawn: the hero's body and rig, everything they wear in a single mesh. Their cape hangs on three bones that swing, instead of
 * the hero's simulated cloth, which costs as much as the rest of a figure together.
 */
export class Figure {
  readonly root = new THREE.Group();
  readonly rig: Rig;
  /** The light their blade leaves in the air. */ readonly trail: SwordTrail;
  /** Somebody has it. */
  busy = false;
  readonly flash: { value: number };
  private body: THREE.SkinnedMesh;
  private sword: THREE.Mesh;
  private bones: THREE.Bone[] = [];
  private cape = CAPE.map(() => ({ p: V(), was: V() }));
  private look: { uCloth: { value: THREE.Color }; uPlate: { value: THREE.Color } };
  /** The blade lies on the ground beside them. */
  laid = false;

  constructor(private parts: Parts, pipe: Pipeline) {
    this.trail = new SwordTrail(pipe);
    this.rig = new Rig(parts.rig, SCALE);
    const { bones, boneInverses } = this.rig.skeleton;
    for (let i = 0; i < LINKS; i++) {
      const bone = new THREE.Bone();
      bone.matrixAutoUpdate = bone.matrixWorldAutoUpdate = false;
      this.bones.push(bone);
    }
    const mat = twin(parts.mat), base = mat.onBeforeCompile, look = (this.look = { uCloth: { value: new THREE.Color() }, uPlate: { value: new THREE.Color() } });
    mat.onBeforeCompile = (sh, r) => { base.call(mat, sh, r); Object.assign(sh.uniforms, look); };
    this.flash = struckFlash(mat);
    this.body = new THREE.SkinnedMesh(parts.geo, mat);
    this.body.bind(new THREE.Skeleton([...bones, ...this.bones], [...boneInverses, ...CAPE.slice(0, LINKS).map((r) => m.clone().makeTranslation(-r.x, -r.y, -r.z))]), new THREE.Matrix4());
    this.body.boundingSphere = new THREE.Sphere(V(), 1.7);
    this.sword = new THREE.Mesh(parts.sword, parts.steel);
    this.sword.matrixAutoUpdate = false;
    for (const o of [this.body, this.sword]) { o.castShadow = o.receiveShadow = true; this.root.add(o); }
    this.root.visible = false;
  }

  /** Becomes someone else. */
  dress(role: Role) {
    this.look.uCloth.value.set(role.cloth); this.look.uPlate.value.set(role.plate);
    this.rig.scale = SCALE * role.tall;
    this.worn = role.blade;
    this.hold();
    if (!this.parts.blades) void arm(this.parts).then(() => this.hold(), () => {}); // a lost connection leaves them the plain one
  }
  private worn = '';
  private hold() {
    const { blades, sword, steel } = this.parts, own = blades?.geo[this.worn];
    this.sword.geometry = own ?? sword; this.sword.material = own ? blades!.mat : steel;
  }

  /** World place of a point on the blade, `up` metres from the grip. */
  blade(up: number, out: THREE.Vector3) { return out.set(0, up, 0).applyMatrix4(this.sword.matrix); }

  /** Poses the blade alone, for in-between frames of a swing. */
  trace(pose: Pose, pos: THREE.Vector3, heading: number) {
    this.rig.solve(pose, pos, heading);
    this.sword.matrix.compose(this.rig.swordPos, this.rig.swordQ, ONE).premultiply(this.rig.world);
    if (this.laid) this.sword.matrix.makeRotationFromEuler(e.set(Math.PI / 2, heading + 0.2, 0, 'YXZ')).setPosition(pos.x - Math.cos(heading) * 0.62 - Math.sin(heading) * 0.5, pos.y + 0.05, pos.z + Math.sin(heading) * 0.62 - Math.cos(heading) * 0.5);
    this.sword.matrixWorldNeedsUpdate = true;
  }

  /** Between the two hands. */
  palms(out: THREE.Vector3) { return this.rig.point('handL', out, 0, -0.06, 0.02).add(this.rig.point('handR', b, 0, -0.06, 0.02)).multiplyScalar(0.5); }

  /** `reset`: they were not seen until now, so nothing may still be swinging. */
  pose(pose: Pose, pos: THREE.Vector3, heading: number, dt: number, t: number, reset: boolean) {
    this.trace(pose, pos, heading);
    this.rig.finish(reset ? 0 : dt, reset, pos.y);
    this.hang(dt, t, pos.y, reset);
    this.body.boundingSphere!.center.copy(pos).y += 1;
  }

  private hang(dt: number, t: number, floor: number, reset: boolean) {
    const { rig, cape } = this, chest = rig.joints.chest.bone.matrixWorld, rest = rig.joints.chest.rest, s = rig.scale;
    const at = (i: number, out: THREE.Vector3) => out.copy(CAPE[i]).sub(rest).applyMatrix4(chest);
    const back = c.set(0, 0, -1).transformDirection(chest);
    cape.forEach((k, i) => {
      at(i, a);
      if (!i || reset) { k.p.copy(a); k.was.copy(a); return; }
      if (dt <= 0) return;
      b.copy(k.p).sub(k.was).multiplyScalar(Math.exp(-3.2 * dt)).clampLength(0, 0.35);
      k.was.copy(k.p);
      k.p.add(b);
      k.p.y -= 9 * dt * dt;
      k.p.x += (Math.sin(t * 1.7 + pos(i)) * 0.5 - 0.35) * i * dt * dt * 1.3; // the wind blows from the right, as it does for leaves
      k.p.lerp(a, 1 - Math.exp(-(6.5 - i * 1.7) * dt));
      // it may lift away from the back but never pass through it
      const deep = b.copy(k.p).sub(a).dot(back);
      if (deep < -0.05) k.p.addScaledVector(back, -0.05 - deep);
      k.p.y = Math.max(k.p.y, floor + 0.06);
      const up = cape[i - 1].p;
      k.p.sub(up).setLength(CAPE[i].distanceTo(CAPE[i - 1]) * s).add(up);
    });
    side.set(1, 0, 0).transformDirection(chest);
    for (let i = 0; i < LINKS; i++) {
      // the bone's own axes at rest are the hero's, turned by however the cape was modelled to lean there
      const down = a.copy(cape[i + 1].p).sub(cape[i].p).normalize(), was = b.copy(CAPE[i + 1]).sub(CAPE[i]).normalize();
      frame(down, side, m); q.setFromRotationMatrix(m);
      frame(was, V(1, 0, 0), m); q.multiply(turn.setFromRotationMatrix(m).invert());
      this.bones[i].matrixWorld.compose(cape[i].p, q, c.setScalar(s));
    }
  }
}
const turn = new THREE.Quaternion(), y = V(), z = V(), x = V();
const pos = (i: number) => i * 0.9;
function frame(down: THREE.Vector3, across: THREE.Vector3, out: THREE.Matrix4) {
  y.copy(down); x.copy(across).addScaledVector(y, -across.dot(y)).normalize(); z.crossVectors(x, y);
  return out.makeBasis(x, y, z);
}
