import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { casts, joinShade } from '../render/shade';
import type { Kit } from '../world/assets';
import { wrap } from '../game/ease';
import { settings } from '../game/settings';

export type Joints = Record<string, { parent: string | null; at: [number, number, number] }>;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), X = V(1, 0, 0);
export const ONE = V(1, 1, 1);
export { wrap };

/** Tint for everything that glows: hot pink in the Glare, gold once it is over. */
export const PINK = new THREE.Color(1.0, 0.07, 0.34), GOLD = new THREE.Color(1.0, 0.56, 0.16);

/** A machine made of rigid parts on one skinned mesh, so all of it is a single draw. A subclass places every part in `M`, then calls `show`. */
export class Puppet {
  readonly mesh: THREE.SkinnedMesh;
  readonly glow = { tint: PINK.clone(), power: 1, flash: 0 };
  readonly M: Record<string, THREE.Matrix4> = {};
  readonly half: Record<string, THREE.Box3> = {};
  protected names: string[];
  protected rest: Record<string, THREE.Vector3> = {};
  private uFlash = { value: 0 };

  constructor(kit: Kit, protected joints: Joints) {
    this.names = Object.keys(joints);
    const parts = this.names.map((n, i) => {
      const src = kit.geo[n], g = new THREE.BufferGeometry(), count = src.getAttribute('position').count;
      for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, src.getAttribute(k));
      g.setIndex(src.index);
      const bone = new Uint8Array(count * 4), full = new Uint8Array(count * 4);
      for (let v = 0; v < count; v++) { bone[v * 4] = i; full[v * 4] = 255; }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(bone, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(full, 4, true));
      src.computeBoundingBox();
      this.half[n] = src.boundingBox!;
      this.rest[n] = V(...joints[n].at);
      this.M[n] = new THREE.Matrix4();
      return g;
    });
    const mat = kit.mat, dressed = mat.onBeforeCompile;
    mat.emissive.copy(PINK);
    mat.onBeforeCompile = (sh, r) => {
      dressed.call(mat, sh, r);
      sh.uniforms.uFlash = this.uFlash;
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform float uFlash;\nvoid main() {')
        .replace('#include <opaque_fragment>', 'outgoingLight += (diffuseColor.rgb*0.8 + 0.25)*vec3(1.0,0.78,0.6)*uFlash;\n#include <opaque_fragment>');
    };
    const key = mat.customProgramCacheKey();
    mat.customProgramCacheKey = () => `${key}flash`;
    const bones = this.names.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; return b; });
    const whole = mergeGeometries(parts);
    whole.userData.shade = joinShade(this.names.map((n) => kit.geo[n]));
    this.mesh = new THREE.SkinnedMesh(whole, mat);
    this.mesh.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4());
    casts(this.mesh).receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.boundingSphere = new THREE.Sphere(); // only sorts it; left out, three measures every bent point in the first frame
  }

  /** Bounds of a part around its joint, in metres. */
  size(n: string) { return this.half[n]; }

  /** World place of a point on a part, given relative to its joint. */
  point(n: string, x = 0, y = 0, z = 0) { return V(x, y, z).applyMatrix4(this.M[n]); }

  /** Two-bone reach from part `a` over `b` to `goal`. The joint bends towards `pole`. `hinge0` is the axis of its joints in the model. Returns where the end really is. */
  protected reach(a: string, b: string, c: string, goal: THREE.Vector3, pole: THREE.Vector3, back: 1 | -1, hinge0 = X) {
    const { rest } = this, par = this.joints[a].parent!, A = rest[a].clone().sub(rest[par]).applyMatrix4(this.M[par]);
    const l1 = rest[b].distanceTo(rest[a]), l2 = rest[c].distanceTo(rest[b]);
    const to = goal.clone().sub(A), d = THREE.MathUtils.clamp(to.length(), Math.abs(l1 - l2) + 0.12, (l1 + l2) * 0.998);
    to.normalize();
    const bend = pole.clone().addScaledVector(to, -pole.dot(to)).normalize();
    const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    const B = A.clone().addScaledVector(to, along).addScaledVector(bend, out), C = A.clone().addScaledVector(to, d);
    const hinge = bend.cross(to).multiplyScalar(back);
    this.M[a].compose(A, this.swingTo(rest[b].clone().sub(rest[a]), B.clone().sub(A), hinge0, hinge), ONE);
    this.M[b].compose(B, this.swingTo(rest[c].clone().sub(rest[b]), C.clone().sub(B), hinge0, hinge), ONE);
    return C;
  }

  /** Rotation that takes the rest direction and hinge to new ones. */
  private swingTo(from: THREE.Vector3, to: THREE.Vector3, hinge0: THREE.Vector3, hinge: THREE.Vector3) {
    const frame = (d: THREE.Vector3, h: THREE.Vector3) => {
      const y = d.clone().normalize(), x = h.clone().addScaledVector(y, -h.dot(y)).normalize();
      return new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y));
    };
    return new THREE.Quaternion().setFromRotationMatrix(frame(to, hinge).multiply(frame(from, hinge0).transpose()));
  }

  /** Hands the parts and the glow to the graphics card. */
  protected show() {
    const { bones } = this.mesh.skeleton, mat = this.mesh.material as THREE.MeshStandardMaterial;
    this.names.forEach((n, i) => bones[i].matrixWorld.copy(this.M[n]));
    this.uFlash.value = this.glow.flash * (settings.calm ? 0.35 : 1);
    mat.emissive.copy(this.glow.tint);
    mat.emissiveIntensity = this.glow.power;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.skeleton.dispose();
  }
}
