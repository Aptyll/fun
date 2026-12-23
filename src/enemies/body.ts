import * as THREE from 'three';
import { patch } from '../render/material';
import { facing } from '../world/closed';
import { casts, joinShade } from '../render/shade';
import { openModel } from '../world/model';

// The jointed body every enemy shares: rigid parts from a model's node tree, two-bone limbs that reach for a point,
// feet that stay planted until they step, and falling apart into those same parts when beaten.

interface Joint { name: string; parent: number; at: THREE.Vector3; mid: THREE.Vector3; size: number; low: THREE.Vector3; faces: [number, number] }
export interface Model { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial; joints: Joint[]; marks: Record<string, { bone: string; at: THREE.Vector3 }>; reach: number }

const models = new Map<string, Promise<Model>>();
/** Downloads an enemy model once. */
export function loadModel(name: string): Promise<Model> {
  let p = models.get(name);
  if (!p) models.set(name, (p = download(name)));
  p.catch(() => models.delete(name));
  return p;
}

async function download(name: string): Promise<Model> {
  const g = await openModel(`enemies/${name}`);
  const joints: Joint[] = [], marks: Model['marks'] = {}, meshes: THREE.Mesh[] = [];
  g.scene.updateMatrixWorld(true);
  const visit = (o: THREE.Object3D, parent: number) => {
    const at = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
    if (o instanceof THREE.Mesh) {
      const box = new THREE.Box3().setFromBufferAttribute(o.geometry.getAttribute('position') as THREE.BufferAttribute), P = o.geometry.getAttribute('position');
      const low = new THREE.Vector3(), v = new THREE.Vector3();
      let n = 0;
      for (let i = 0; i < P.count; i++) if (v.fromBufferAttribute(P, i).y < box.min.y + 0.05) { low.add(v); n++; }
      low.divideScalar(n).setY(box.min.y);
      joints.push({ name: o.name, parent, at, mid: box.getCenter(new THREE.Vector3()), size: box.getSize(new THREE.Vector3()).length(), low, faces: [0, 0] });
      meshes.push(o);
      parent = joints.length - 1;
    } else if (o.name.startsWith('fx_') && parent >= 0) marks[o.name] = { bone: joints[parent].name, at: at.sub(joints[parent].at) };
    for (const c of o.children) visit(c, parent);
  };
  visit(g.scene, -1);
  if (!meshes.length) throw new Error(`${name}.glb has no mesh`);

  // one mesh, each vertex following one bone, so an enemy costs a single draw call
  let verts = 0, tris = 0;
  const shade = joinShade(meshes.map((m) => m.geometry));
  for (const m of meshes) { verts += m.geometry.getAttribute('position').count; tris += m.geometry.index!.count; }
  const pos = new Float32Array(verts * 3), nor = new Float32Array(verts * 3), uv = new Float32Array(verts * 2), bone = new Uint16Array(verts * 4), weight = new Float32Array(verts * 4), out = new Float32Array(verts * 3), index = new Uint32Array(tris);
  let v0 = 0, i0 = 0, reach = 0;
  meshes.forEach((m, b) => {
    const G = m.geometry, P = G.getAttribute('position'), N = G.getAttribute('normal'), T = G.getAttribute('uv'), I = G.index!, { at, mid } = joints[b], v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i) + at.x, y = P.getY(i) + at.y, z = P.getZ(i) + at.z, k = v0 + i;
      pos.set([x, y, z], k * 3); nor.set([N.getX(i), N.getY(i), N.getZ(i)], k * 3); uv.set([T.getX(i), T.getY(i)], k * 2);
      bone[k * 4] = b; weight[k * 4] = 1;
      v.fromBufferAttribute(P, i).sub(mid).normalize().toArray(out, k * 3);
      reach = Math.max(reach, Math.hypot(x, y, z));
    }
    for (let i = 0; i < I.count; i++) index[i0 + i] = I.getX(i) + v0;
    joints[b].faces = [i0, I.count];
    v0 += P.count; i0 += I.count;
    G.dispose();
  });
  const geo = new THREE.BufferGeometry();
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.userData.shade = shade;
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(bone, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
  geo.setAttribute('aOut', new THREE.BufferAttribute(out, 3)); // away from the middle of its part, for the outline
  const mat = meshes[0].material as THREE.MeshStandardMaterial;
  for (const t of [mat.map, mat.normalMap, mat.roughnessMap, mat.emissiveMap]) if (t) t.anisotropy = 4;
  mat.side = THREE.DoubleSide; // leaves are single sheets
  facing(`enemies/${name}`, mat);
  return { geo, mat, joints, marks, reach };
}

/** The shared look of an enemy, plus a flash and a glow that belong to one body. */
function skin(model: Model, flash: { value: number }, tint: { value: THREE.Vector4 }) {
  const m = patch(model.mat.clone(), { hero: true }), base = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    base.call(m, sh, r);
    sh.uniforms.uFlash = flash; sh.uniforms.uTint = tint;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFlash; uniform vec4 uTint;')
      // an elite keeps its light and shade, takes on the colour of its power, and shines with it around the rim
      .replace('#include <opaque_fragment>', `if (uTint.a > 0.0) {
        float lum = dot(outgoingLight, vec3(0.30, 0.59, 0.11)), rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.5);
        outgoingLight = mix(outgoingLight, uTint.rgb*(lum*1.9 + 0.03), uTint.a*0.78) + uTint.rgb*rim*uTint.a*0.5;
      }
      if (uFlash > 0.0) { // struck: lit up from within along its edges, while its own colours and shading stay, so it never turns into a pale ghost
        float turned = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        outgoingLight = mix(outgoingLight, outgoingLight*1.5 + vec3(0.16, 0.07, 0.025), uFlash) + vec3(1.5, 0.72, 0.26)*pow(turned, 1.8)*uFlash;
      }
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `enemy${key.call(m)}`;
  return m;
}

const WIDE = 0.034; // metres
const GOLD = new THREE.Color(2.0, 1.02, 0.16);

/** A slightly larger, flat copy of the body drawn just behind it, so a thin line surrounds the whole creature. Dark rose: a pale line belongs to the hero alone, see src/hero/silhouette.ts. Works for single leaves too, which a line pushed along normals would tear. */
function outline(strength: { value: number }, wide: { value: number }) {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.62, 0.1, 0.26), side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uAwake = strength; sh.uniforms.uWide = wide;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aOut; uniform float uAwake, uWide;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += aOut * uWide * uAwake;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 back = projectionMatrix * vec4(mvPosition.xyz - vec3(0.0, 0.0, 0.16), 1.0);\ngl_Position.z = back.z / back.w * gl_Position.w;');
  };
  m.customProgramCacheKey = () => 'enemy outline';
  return m;
}

export interface Part { bone: THREE.Bone; rest: THREE.Vector3; joint: Joint }
interface Limb { upper: Part; lower: Part; a: THREE.Vector3; b: THREE.Vector3; pole: THREE.Vector3; la: number; lb: number }
interface Chunk { part: Part; p: THREE.Vector3; v: THREE.Vector3; w: THREE.Vector3; mid: THREE.Vector3; r: number; brief: boolean; hidden: boolean }

const alone = new WeakMap<Joint, THREE.BufferGeometry>(); // one part of a model, sharing its data

const HIDDEN = 1e-3; // scale of a part nobody should see; 0 would break its matrix
export const GLOW = 3.2; // brightness of eyes and lights at rest

const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler();

/** The top of a body. While it rests, nothing in it has moved, so its bones keep their places. */
class Root extends THREE.Group {
  resting = false; private done = false;
  override updateMatrixWorld(force?: boolean) {
    if (this.resting && this.done) return;
    super.updateMatrixWorld(force);
    this.done = this.resting;
  }
}

export class Body {
  readonly root = new Root();
  readonly parts: Record<string, Part> = {};
  readonly limbs: Record<string, Limb> = {};
  readonly mesh: THREE.SkinnedMesh;
  /** 0 to 1, white when just struck. */
  readonly flash = { value: 0 };
  private awake = { value: 0 };
  private wide = { value: WIDE };
  private tint = { value: new THREE.Vector4(1, 1, 1, 0) }; private dyed = 0;
  private line: THREE.SkinnedMesh; private lineIs = new THREE.Color(); private golden = 0;
  private mat: THREE.MeshStandardMaterial;
  private chunks: Chunk[] = [];
  private broken = 0;

  constructor(readonly model: Model) {
    const list = model.joints.map((j) => {
      const bone = new THREE.Bone(), rest = j.at.clone();
      bone.name = j.name;
      if (j.parent >= 0) rest.sub(model.joints[j.parent].at);
      bone.position.copy(rest);
      return (this.parts[j.name] = { bone, rest, joint: j });
    });
    list.forEach((p) => (p.joint.parent >= 0 ? list[p.joint.parent].bone : this.root).add(p.bone));
    this.mat = skin(model, this.flash, this.tint);
    this.mesh = new THREE.SkinnedMesh(model.geo, this.mat);
    casts(this.mesh).receiveShadow = true;
    this.root.add(this.mesh);
    this.root.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(list.map((p) => p.bone)), new THREE.Matrix4());
    this.line = new THREE.SkinnedMesh(model.geo, outline(this.awake, this.wide));
    this.lineIs.copy((this.line.material as THREE.MeshBasicMaterial).color);
    this.line.bind(this.mesh.skeleton, this.mesh.bindMatrix);
    this.line.visible = false;
    this.root.add(this.line);
    this.line.boundingSphere = this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0), model.reach + 0.8); // generous, so poses never leave it
    for (const [name, upper] of Object.entries(this.parts)) {
      const [kind, side] = [name.split('_')[0], name.slice(name.indexOf('_'))], lower = this.parts[(kind === 'arm' ? 'hand' : 'shin') + side];
      if ((kind !== 'arm' && kind !== 'leg') || !lower) continue;
      const a = lower.rest.clone(), b = lower.joint.low.clone(), line = a.clone().add(b), pole = a.clone().addScaledVector(line, -a.dot(line) / line.lengthSq());
      this.limbs[name] = { upper, lower, a, b, pole: pole.normalize(), la: a.length(), lb: b.length() };
    }
  }

  /** 0 blends into the scenery, 1 has a thin light line around it. */
  get outlined() { return this.awake.value; }
  set outlined(k: number) { this.awake.value = k; this.line.visible = k > 0.02; this.tint.value.w = k * this.dyed; }

  /** 0 to 1: the line turns gold and thick, because it stands open. */
  get gold() { return this.golden; }
  set gold(k: number) {
    if (k < 0.005) k = 0;
    if (k === this.golden) return;
    this.golden = k;
    this.wide.value = WIDE * ((this.dyed ? 1.5 : 1) * (1 - k) + 1.75 * k);
    (this.line.material as THREE.MeshBasicMaterial).color.copy(this.lineIs).lerp(GOLD, k);
  }

  /** Gives it another colour and a stronger line, which show once it is awake. */
  dye(c: THREE.Color) {
    this.tint.value.set(c.r, c.g, c.b, 0); this.dyed = 1; this.wide.value = WIDE * 1.5;
    this.lineIs.copy(c).multiplyScalar(Math.min(1, 0.4 / (0.3 * c.r + 0.6 * c.g + 0.1 * c.b))); // in its full colour, but never as bright as the hero's
  }

  /** Draws nothing but this part, at a fraction of the cost, for a disguise that shows no more. Null draws everything again. */
  only(name: string | null) {
    const { geo } = this.model;
    if (!name) { this.mesh.geometry = geo; return; }
    const { joint } = this.parts[name];
    let g = alone.get(joint);
    if (!g) {
      alone.set(joint, (g = new THREE.BufferGeometry()));
      g.setIndex(geo.index); Object.assign(g.attributes, geo.attributes); g.setDrawRange(...joint.faces);
    }
    this.mesh.geometry = g;
  }

  set glow(k: number) { this.mat.emissiveIntensity = GLOW * k; }

  /** Turns and shifts a part from its rest pose. */
  pose(name: string, rx = 0, ry = 0, rz = 0, dx = 0, dy = 0, dz = 0, scale = 1) {
    const p = this.parts[name];
    if (!p) return;
    p.bone.quaternion.setFromEuler(E.set(rx, ry, rz, 'YXZ'));
    p.bone.position.copy(p.rest).add(A.set(dx, dy, dz));
    p.bone.scale.setScalar(scale);
  }

  /** Bends a limb so its tip touches a world position. Pose its parent first. */
  reach(name: string, target: THREE.Vector3) {
    const L = this.limbs[name], { upper, lower, a, b } = L;
    upper.bone.parent!.updateWorldMatrix(true, false);
    const to = A.copy(target).applyMatrix4(M.copy(upper.bone.parent!.matrixWorld).invert()).sub(upper.bone.position);
    const d = THREE.MathUtils.clamp(to.length(), Math.abs(L.la - L.lb) + 0.01, L.la + L.lb - 0.004);
    to.normalize();
    // the knee keeps pointing the way it did in the model, turned along with the limb
    const pole = B.copy(L.pole).applyQuaternion(Q.setFromUnitVectors(C.copy(a).add(b).normalize(), to));
    pole.addScaledVector(to, -pole.dot(to)).normalize();
    const along = (L.la * L.la - L.lb * L.lb + d * d) / (2 * d), out = Math.sqrt(Math.max(0, L.la * L.la - along * along));
    const knee = C.copy(to).multiplyScalar(along).addScaledVector(pole, out);
    const shin = D.copy(to).multiplyScalar(d).sub(knee).normalize();
    upper.bone.quaternion.setFromUnitVectors(knee.normalize(), B.copy(a).normalize()).invert();
    Q2.setFromUnitVectors(B.copy(b).normalize(), shin);
    lower.bone.quaternion.copy(upper.bone.quaternion).invert().multiply(Q2);
  }

  /** World position of a point given in a part's own space, or of a mark such as fx_muzzle. */
  point(name: string, out: THREE.Vector3, x = 0, y = 0, z = 0) {
    const m = this.model.marks[name], p = this.parts[m ? m.bone : name];
    p.bone.updateWorldMatrix(true, false);
    return (m ? out.copy(m.at) : out.set(x, y, z)).applyMatrix4(p.bone.matrixWorld);
  }

  /** Shrinks a part and everything on it out of sight. It stays hidden when the body falls apart. */
  hide(name: string) { this.parts[name]?.bone.scale.setScalar(HIDDEN); }

  /** Lets every part go. They fly along `push`, bounce, lie still and shrink away. With `lasting`, all other parts vanish at once. */
  burst(push: THREE.Vector3, power: number, rnd: () => number, lasting?: readonly string[]) {
    this.glow = 0;
    this.outlined = 0;
    this.root.updateMatrixWorld(true);
    const s = this.root.scale.x, all = Object.values(this.parts), world = all.map((p) => p.bone.matrixWorld.clone()), base = this.root.position;
    this.root.rotation.set(0, 0, 0);
    this.broken = 1e-4;
    this.chunks = all.map((part, i) => {
      const { bone, joint } = part, pos = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
      world[i].decompose(pos, q, sc);
      this.root.add(bone);
      bone.quaternion.copy(q);
      bone.scale.setScalar(1);
      const mid = joint.mid, p = pos.sub(base).divideScalar(s).add(A.copy(mid).applyQuaternion(q));
      const v = new THREE.Vector3(p.x, 0, p.z).multiplyScalar(2.2).add(A.set(rnd() - 0.5, 0, rnd() - 0.5).multiplyScalar(2)).multiplyScalar(power).addScaledVector(push, 0.45 + rnd() * 0.4);
      v.y = (2.0 + rnd() * 2.6) * Math.sqrt(power);
      const w = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(16);
      return { part, p, v, w, mid, r: Math.min(0.3, joint.size * 0.18), brief: !!lasting && !lasting.includes(joint.name), hidden: sc.x < s * HIDDEN * 2 };
    });
  }

  /** Moves the loose parts. True once nothing is left to see. */
  scatter(dt: number, floor: (x: number, z: number) => number): boolean {
    this.broken += dt;
    const long = 1 - THREE.MathUtils.smoothstep(this.broken, 1.3, 2.0), short = 1 - THREE.MathUtils.smoothstep(this.broken, 0.02, 0.2), base = this.root.position, s = this.root.scale.x;
    for (const c of this.chunks) {
      const k = c.hidden ? 0 : c.brief ? short : long;
      c.v.y -= 15 * dt;
      c.p.addScaledVector(c.v, dt);
      const ground = (floor(base.x + c.p.x * s, base.z + c.p.z * s) - base.y) / s + c.r;
      if (c.p.y < ground) {
        c.p.y = ground;
        c.v.y = c.v.y < -1.2 ? -c.v.y * 0.36 : 0;
        const drag = Math.exp(-(c.v.y > 0 ? 3 : 9) * dt - 0.25);
        c.v.x *= drag; c.v.z *= drag; c.w.multiplyScalar(drag);
      }
      const turn = c.w.length() * dt, { bone } = c.part;
      if (turn > 1e-5) bone.quaternion.premultiply(Q.setFromAxisAngle(A.copy(c.w).normalize(), turn));
      bone.scale.setScalar(Math.max(1e-3, k));
      bone.position.copy(c.p).sub(A.copy(c.mid).multiplyScalar(k).applyQuaternion(bone.quaternion));
      bone.position.y -= (1 - k) * c.r;
    }
    return this.broken > 2;
  }

  /** Runs when one of its feet comes down. */
  onStep?: () => void;

  dispose() {
    this.root.removeFromParent();
    this.mesh.skeleton.dispose();
    (this.line.material as THREE.Material).dispose();
    this.mat.dispose(); // geometry and textures belong to the model, which other bodies share
  }
}

interface Foot { limb: string; group: number; home: THREE.Vector3; at: THREE.Vector3; from: THREE.Vector3; to: THREE.Vector3; k: number }
export interface Stride { /** Seconds a step takes. */ time: number; /** Metres a foot may lag before it steps. */ slack: number; lift: number }

/** Feet that hold their place on the ground and take turns stepping. Groups never lift together. */
export class Feet {
  readonly feet: Foot[];
  private turn = 0;
  /** Runs when a foot comes down. */
  onStep?: (at: THREE.Vector3) => void;

  constructor(private body: Body, groups: string[][], private floor: (x: number, z: number) => number) {
    this.feet = groups.flatMap((g, group) => g.map((limb) => {
      const { joint } = body.limbs[limb].lower, home = joint.at.clone().add(joint.low).setY(0);
      return { limb, group, home, at: home.clone(), from: home.clone(), to: home.clone(), k: 1 };
    }));
  }

  private goal(f: Foot, lead: THREE.Vector3, spread: number, out: THREE.Vector3) {
    const { root } = this.body;
    out.copy(f.home); out.x *= spread; out.z *= spread;
    out.multiplyScalar(root.scale.x).applyAxisAngle(UP, root.rotation.y).add(root.position).add(lead);
    return out.setY(this.floor(out.x, out.z));
  }

  /** Puts every foot straight under the body. */
  plant(spread = 1) { for (const f of this.feet) { this.goal(f, ZERO, spread, f.at); f.k = 1; } }

  update(dt: number, vel: THREE.Vector3, s: Stride, spread = 1) {
    const lead = A.copy(vel).setY(0).multiplyScalar(s.time * 0.9), goal = B;
    const busy = this.feet.some((f) => f.k < 1);
    if (!busy) {
      // the group that lags most goes next, and all of it goes together
      const lag = [0, 0];
      for (const f of this.feet) lag[f.group] = Math.max(lag[f.group], this.goal(f, ZERO, spread, goal).distanceTo(f.at));
      const next = lag[this.turn] > s.slack ? this.turn : lag[1 - this.turn] > s.slack ? 1 - this.turn : -1;
      if (next >= 0) {
        for (const f of this.feet) if (f.group === next) { f.k = 0; f.from.copy(f.at); }
        this.turn = 1 - next;
      }
    }
    for (const f of this.feet) if (f.k < 1) {
      this.goal(f, lead, spread, f.to); // keeps aiming while in the air
      f.k = Math.min(1, f.k + dt / s.time);
      const e = f.k * f.k * (3 - 2 * f.k);
      f.at.lerpVectors(f.from, f.to, e).y += Math.sin(Math.PI * f.k) * s.lift;
      if (f.k === 1) { this.onStep?.(f.at); this.body.onStep?.(); }
    }
    for (const f of this.feet) this.body.reach(f.limb, f.at);
  }
}
const UP = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Vector3();
