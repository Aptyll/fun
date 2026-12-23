import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { wrap } from '../../game/ease';
import { type Joints, ONE, Puppet } from '../../boss/puppet';
import { floorAt } from '../../game/ground';
import type { Assets, Kit } from '../../world/assets';
import { Builder, canopy, col, EMBER, grassMaterial, leaf, leafMaterial, type Pad, petalMaterial, tuft, UP } from '../../world/foliage';
import { BLOCKERS, edgeDist, rng } from '../../world/layout';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0);
const ease = (k: number) => k * k * (3 - 2 * k), clamp = THREE.MathUtils.clamp;

export type LimbName = 'handL' | 'footR' | 'handR' | 'footL';
export const LIMBS: LimbName[] = ['handL', 'footR', 'handR', 'footL'];
/** The parts of one limb, its bend at rest, and the axis its joints turn around. */
interface Chain { upper: string; lower: string; pole: THREE.Vector3; hinge: THREE.Vector3; back: 1 | -1 }
export interface Limb {
  readonly name: LimbName; readonly front: boolean;
  /** Where it stands: on the ground, below its last joint. */ at: THREE.Vector3; yaw: number;
  /** 1 while it stands, below that in the middle of a step. */ k: number;
  from: THREE.Vector3; to: THREE.Vector3; yaw0: number; time: number;
  /** A move has taken it over: it is placed from outside and does not step. */ held: boolean;
  /** How far the sole is tipped. */ tip: number;
}

/** What the body does besides walking. All of it eases by itself. */
export interface Stance { /** 0 upright, 1 down on its knees. */ low: number; /** Chest up (below 0) or bowed. */ bow: number; /** Chest turned to a side. */ twist: number; /** Trembling, 0 to 1. */ shake: number; look: THREE.Vector3 | null }

/** Open flowers on short stems, five round petals about a warm eye. They were asleep under the grass until it was free. */
function blossom(seed: number, count: number) {
  const b = new Builder(), r = rng(seed), stem = col('#6f7a3a'), petal = new THREE.Color(1.25, 1.18, 1.05), eye = new THREE.Color(1.5, 0.75, 0.16), at = V(), out = V(), top = V();
  for (let i = 0; i < count; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 0.26, h = 0.2 + r() * 0.22, ph = r() * 6, s = 0.10 + r() * 0.05, x = Math.cos(a) * d, z = Math.sin(a) * d;
    b.i.push(b.v(at.set(x * 0.5 - 0.012, 0, z * 0.5), UP, stem, 0, ph), b.v(at.set(x * 0.5 + 0.012, 0, z * 0.5), UP, stem, 0, ph), b.v(at.set(x, h, z), UP, stem, 0.7, ph));
    top.set(x, h, z);
    for (let k = 0; k < 5; k++) { const w = a + k * 1.257; leaf(b, top, out.set(Math.cos(w), 0.35, Math.sin(w)).normalize().clone(), UP, s, s * 0.95, UP, petal, 0.7, ph); }
    for (let k = 0; k < 3; k++) { const w = k * 2.094; leaf(b, at.copy(top).setY(h + 0.022), out.set(Math.cos(w), 0.1, Math.sin(w)).normalize().clone(), UP, s * 0.42, s * 0.6, UP, eye, 0.7, ph); }
  }
  return b.geo();
}

const WALL = 1.7; // beyond the edge of the land it climbs: so many metres down for each one out
/** Height of the ground, or of the slope it climbs beyond the edge. */
export const footing = (x: number, z: number) => { const e = edgeDist(x, z); return e > 0.4 ? floorAt(x, z) : (e - 0.4) * WALL; };

/** The giant: stone on one skeleton, with grass and flowers on its back and a maple that has grown there. Four limbs stand on the ground and carry it; the body follows a moment after them. */
export class HillBody extends Puppet {
  readonly root = V(); heading = 0;
  readonly limbs: Record<LimbName, Limb>;
  readonly stance: Stance = { low: 0, bow: 0, twist: 0, shake: 0, look: null };
  readonly group = new THREE.Group();
  /** Told where a limb came down, and how hard: 1 is an ordinary step. */
  onStep?: (l: Limb) => void;
  /** 0 to 1: flowers opening on its back. */
  readonly bloom = { value: 0 };
  private now = { low: 0, bow: 0, twist: 0, yaw: 0, nod: 0, pitch: 0, roll: 0, dip: 0, dipping: 0 };
  private chains: Record<LimbName, Chain>;
  private since = 9; // seconds since a limb was lifted
  private crown: THREE.Mesh; private green: THREE.SkinnedMesh; private flowers: THREE.SkinnedMesh;
  private hidden = new Set<string>();

  constructor(kit: Kit, joints: Joints, pads: Pad[], A: Assets) {
    super(kit, joints);
    // its shadow is drawn with fewer triangles over the same points: the lighter versions that tools/lod.ts works out
    const g = this.mesh.geometry, full = g.index!, light: number[] = [];
    let base = 0;
    for (const n of this.names) {
      const { index } = (kit.geo[n].userData.lighter as { geo: THREE.BufferGeometry }[] | undefined)?.at(-1)?.geo ?? kit.geo[n];
      for (let i = 0; i < index!.count; i++) light.push(index!.getX(i) + base);
      base += kit.geo[n].getAttribute('position').count;
    }
    g.setIndex([...full.array, ...light]); g.setDrawRange(0, full.count);
    this.mesh.onBeforeShadow = () => g.setDrawRange(full.count, light.length);
    this.mesh.onAfterShadow = () => g.setDrawRange(0, full.count);
    Object.assign(this.mesh.material, { side: THREE.FrontSide, shadowSide: THREE.DoubleSide }); // every stone is closed: back faces only flicker through as bright dots along the edges
    this.glow.tint.set(1, 1, 1); // its crystals and eyes are painted in their own colours
    const limb = (name: LimbName): Limb => ({ name, front: name.startsWith('hand'), at: V(), yaw: 0, k: 1, from: V(), to: V(), yaw0: 0, time: 1, held: false, tip: 0 });
    this.limbs = { handL: limb('handL'), footR: limb('footR'), handR: limb('handR'), footL: limb('footL') };
    const chain = (name: LimbName): Chain => {
      const s = name.slice(-1), front = name.startsWith('hand'), upper = (front ? 'upper' : 'thigh') + s, lower = (front ? 'fore' : 'shin') + s, back = front ? -1 : 1;
      const a = this.rest[upper], to = this.rest[name].clone().sub(a).normalize(), b = this.rest[lower].clone().sub(a), pole = b.addScaledVector(to, -b.dot(to)).normalize();
      return { upper, lower, pole, back, hinge: pole.clone().cross(to).multiplyScalar(back) };
    };
    this.chains = { handL: chain('handL'), footR: chain('footR'), handR: chain('handR'), footL: chain('footL') };

    const leaves = leafMaterial(A, { lit: 0.8 });
    this.crown = new THREE.Mesh(canopy(pads, EMBER, 61, 46, 0.46), leaves);
    this.crown.matrixAutoUpdate = false; this.crown.castShadow = this.crown.receiveShadow = true;
    this.crown.onBeforeShadow = () => this.crown.geometry.setDrawRange(0, this.crown.geometry.userData.shadowCount);
    this.crown.onAfterShadow = () => this.crown.geometry.setDrawRange(0, Infinity);
    this.green = this.grown(kit, 330, 7, [tuft(71, 9, 0.34, 0.036, 0.15), tuft(72, 8, 0.5, 0.034, 0.13), tuft(73, 10, 0.24, 0.04, 0.17)], ['#a08a3c', '#b8923f', '#c9883a', '#8a7c38'], grassMaterial({ lit: 0.62 }), 0.5);
    const petals = petalMaterial(), { bloom } = this, dressed = petals.onBeforeCompile;
    petals.onBeforeCompile = (sh, r) => {
      dressed.call(petals, sh, r);
      sh.uniforms.uBloom = bloom;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRoot; uniform float uBloom;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat grown = clamp(uBloom*1.6 - fract(aRoot.x*7.3 + aRoot.z*3.1)*0.6, 0.0, 1.0); transformed = mix(aRoot, transformed, grown*(1.0 + 0.25*sin(grown*3.14)));');
    };
    const key = petals.customProgramCacheKey(); petals.customProgramCacheKey = () => `${key}bloom`;
    this.flowers = this.grown(kit, 110, 19, [blossom(3, 5), blossom(4, 6)], ['#ffffff', '#fff0c8', '#ffd9c4'], petals, 0.72);
    this.group.add(this.mesh, this.crown, this.green, this.flowers);
  }

  /** Plants spread over everything on it that faces the sky, bound to the same bones as the stone below them. */
  private grown(kit: Kit, count: number, seed: number, plants: THREE.BufferGeometry[], tints: string[], mat: THREE.Material, scale: number) {
    const r = rng(seed), spots: { bone: number; at: THREE.Vector3; n: THREE.Vector3; area: number }[] = [], a = V(), b = V(), c = V(), n = V();
    for (const part of ['chest', 'hips', 'upperL', 'upperR']) {
      const g = kit.geo[part], p = g.getAttribute('position'), ix = g.index!, box = this.half[part], floor = box.min.y + (box.max.y - box.min.y) * 0.52;
      for (let i = 0; i < ix.count; i += 3) {
        a.fromBufferAttribute(p, ix.getX(i)); b.fromBufferAttribute(p, ix.getX(i + 1)); c.fromBufferAttribute(p, ix.getX(i + 2));
        n.crossVectors(b.clone().sub(a), c.clone().sub(a));
        const area = n.length(); n.divideScalar(area || 1);
        const at = a.clone().add(b).add(c).divideScalar(3);
        if (n.y > 0.72 && at.y > floor) spots.push({ bone: this.names.indexOf(part), at, n: n.clone(), area });
      }
    }
    const sum = spots.reduce((s, o) => s + o.area, 0), out: THREE.BufferGeometry[] = [], m = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < count; i++) {
      let pick = r() * sum, s = spots[0];
      for (const o of spots) { s = o; if ((pick -= o.area) <= 0) break; }
      const src = plants[i % plants.length], g = new THREE.BufferGeometry(), size = scale * (0.8 + r() * 0.7) * 1.5, verts = src.getAttribute('position').count;
      for (const k of ['position', 'normal', 'color', 'aSway', 'aPhase']) g.setAttribute(k, src.getAttribute(k).clone());
      g.setIndex(src.index!.clone());
      q.setFromUnitVectors(Y, s.n.clone().lerp(Y, 0.6).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(Y, r() * 6.28));
      g.applyMatrix4(m.compose(s.at.clone().addScaledVector(s.n, -0.04), q, V(size, size, size)));
      const tint = col(tints[Math.floor(r() * tints.length)]), paint = g.getAttribute('color'), phase = g.getAttribute('aPhase'), off = r() * 6.28;
      const bones = new Uint8Array(verts * 4), full = new Uint8Array(verts * 4), roots = new Float32Array(verts * 3);
      for (let v = 0; v < verts; v++) {
        paint.setXYZ(v, paint.getX(v) * tint.r, paint.getY(v) * tint.g, paint.getZ(v) * tint.b); phase.setX(v, (phase.getX(v) + off) % 6.28);
        bones[v * 4] = s.bone; full[v * 4] = 255; s.at.toArray(roots, v * 3);
      }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(bones, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(full, 4, true)); g.setAttribute('aRoot', new THREE.BufferAttribute(roots, 3));
      out.push(g);
    }
    const mesh = new THREE.SkinnedMesh(mergeGeometries(out), mat);
    mesh.bind(this.mesh.skeleton, new THREE.Matrix4());
    mesh.receiveShadow = true; mesh.frustumCulled = false;
    return mesh;
  }

  /** Stands it somewhere at once. */
  stand(x: number, z: number, heading: number) {
    this.heading = heading;
    for (const n of LIMBS) { const l = this.limbs[n]; this.home(n, x, z, l.at); l.yaw = heading; l.k = 1; l.held = false; l.tip = 0; }
    this.carry(1e3);
    Object.assign(this.now, { low: this.stance.low, bow: 0, twist: 0, roll: 0, dip: 0, dipping: 0 });
  }

  /** Where a limb belongs when the body stands at x, z. */
  home(n: LimbName, x: number, z: number, out = V(), heading = this.heading) {
    const o = this.rest[n], s = Math.sin(heading), c = Math.cos(heading), wide = 1 + 0.10 * this.now.low;
    out.set(x + (o.x * c + o.z * s) * wide, 0, z + (o.z * c - o.x * s) * wide);
    // never onto a tree or a wall
    for (const b of BLOCKERS) { const dx = out.x - b.x, dz = out.z - b.z, d = Math.hypot(dx, dz), m = b.r + 0.75; if (d < m && d > 1e-4 && !this.own.has(b)) { out.x = b.x + (dx / d) * m; out.z = b.z + (dz / d) * m; } }
    return out.setY(footing(out.x, out.z));
  }
  /** Blockers that are its own limbs. */
  readonly own = new Set<object>();

  /** Hides a crystal, or brings all of them back. */
  lose(part: string) { this.hidden.add(part); }
  whole() { this.hidden.clear(); this.bloom.value = 0; }

  /** Moves the limbs. `x`, `z` is where the body wants to be, `vel` how fast it goes there. */
  step(dt: number, x: number, z: number, vel: THREE.Vector3, haste = 1) {
    const time = 0.86 / haste, speed = Math.hypot(vel.x, vel.z), lead = V(vel.x, 0, vel.z).multiplyScalar(time * 1.05), want = V();
    this.since += dt;
    let swinging = 0;
    for (const n of LIMBS) {
      const l = this.limbs[n];
      if (l.held || l.k >= 1) continue;
      swinging++;
      if (l.k < 0.6) this.home(n, x + lead.x, z + lead.z, l.to);
      l.k = Math.min(1, l.k + dt / l.time);
      // up slowly, over, and down with all its weight
      const go = ease(clamp((l.k - 0.12) / 0.72, 0, 1)), high = 0.62 + 0.12 * l.from.distanceTo(l.to), up = l.k < 0.55 ? ease(l.k / 0.55) : 1 - ((l.k - 0.55) / 0.45) ** 2;
      l.at.lerpVectors(l.from, l.to, go).y += up * high;
      l.yaw = l.yaw0 + wrap(this.heading - l.yaw0) * go; l.tip = Math.sin(Math.PI * l.k) * 0.34;
      if (l.k === 1) { l.at.copy(l.to); l.tip = 0; this.thud(0.8); this.onStep?.(l); }
    }
    if (swinging > 1 || this.since < time * 0.46) return;
    const free = LIMBS.map((n) => ({ l: this.limbs[n], off: this.home(n, x, z, want).distanceTo(this.limbs[n].at) + Math.abs(wrap(this.heading - this.limbs[n].yaw)) * 0.7 }))
      .filter(({ l, off }) => !l.held && l.k >= 1 && off > (speed > 0.1 ? 0.42 : 0.3) && !LIMBS.some((o) => o !== l.name && this.limbs[o].front === l.front && (this.limbs[o].k < 1 || this.limbs[o].held)));
    const next = free.sort((p, q) => q.off - p.off)[0]?.l;
    if (!next) return;
    next.from.copy(next.at); next.yaw0 = next.yaw; next.k = 0; next.time = time; this.since = 0;
    this.home(next.name, x + lead.x, z + lead.z, next.to);
  }

  /** Something heavy came down: the body sags and rises again. */
  thud(force: number) { this.now.dipping -= force; }

  /** The body settles over the limbs that stand. */
  private carry(dt: number) {
    const at = V(), o = V(), s = Math.sin(this.heading), c = Math.cos(this.heading);
    let w = 0, front = 0, hind = 0, fw = 0, hw = 0;
    for (const n of LIMBS) {
      const l = this.limbs[n], k = l.held ? 0.0 : l.k < 1 ? 0.35 : 1, r = this.rest[n], ground = l.k < 1 ? THREE.MathUtils.lerp(l.from.y, l.to.y, l.k) : l.at.y;
      o.set(l.at.x - (r.x * c + r.z * s), ground, l.at.z - (r.z * c - r.x * s));
      at.addScaledVector(o, k); w += k;
      if (l.held) continue;
      if (l.front) { front += ground * k; fw += k; } else { hind += ground * k; hw += k; }
    }
    if (w > 0) this.root.lerp(at.divideScalar(w), 1 - Math.exp(-3.2 * dt));
    if (fw && hw) this.now.pitch += (-Math.atan2(front / fw - hind / hw, 2.6) - this.now.pitch) * (1 - Math.exp(-3 * dt));
  }

  private hang(n: string, q = new THREE.Quaternion(), by?: THREE.Vector3) {
    const { parent } = this.joints[n], at = this.rest[n].clone().sub(this.rest[parent!]);
    if (by) at.add(by);
    this.M[n].compose(at, q, ONE).premultiply(this.M[parent!]);
  }

  /** Places every part. Call once a frame after `step`. */
  solve(dt: number, t: number) {
    const { now, stance: S, M, rest, limbs } = this, glide = (a: number, b: number, rate: number) => a + (b - a) * (1 - Math.exp(-rate * dt)), E = (x: number, y: number, z: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
    this.carry(dt);
    now.low = glide(now.low, S.low, 3.2); now.bow = glide(now.bow, S.bow, 6); now.twist = glide(now.twist, S.twist, 6);
    const step = Math.min(dt, 0.05); now.dipping += (-now.dip * 60 - now.dipping * 9) * step; now.dip += now.dipping * step;
    const up = (n: LimbName) => { const l = limbs[n]; return l.held ? clamp((l.at.y - this.root.y) / 1.6, 0, 1) : l.k < 1 ? Math.sin(Math.PI * l.k) : 0; };
    now.roll = glide(now.roll, 0.085 * (up('handL') - up('handR')) + 0.045 * (up('footL') - up('footR')), 5);
    const breath = Math.sin(t * 1.25), tremble = S.shake * Math.sin(t * 34) * 0.05, face = new THREE.Quaternion().setFromAxisAngle(Y, this.heading);
    // on a slope the whole body turns around the point it stands on
    const world = new THREE.Matrix4().compose(this.root, face.clone().multiply(E(now.pitch, 0, 0)), ONE);
    M.hips.compose(rest.hips.clone().add(V(-now.roll * 0.9, now.dip * 0.5 - now.low * 0.92 - Math.max(up('footL'), up('footR')) * 0.05, now.low * 0.12)), E(-0.05 * now.low, now.twist * 0.25, now.roll * 0.5 + tremble * 0.6), ONE).premultiply(world);
    this.hang('chest', E(now.bow + 0.10 * now.low + breath * 0.012 - now.dip * 0.22, now.twist * 0.75, now.roll + tremble), V(0, breath * 0.03 + now.dip * 0.35, 0));
    const at = this.point('head'); let yaw = 0, nod = -0.20 + 0.16 * now.low;
    if (S.look) { yaw = clamp(wrap(Math.atan2(S.look.x - at.x, S.look.z - at.z) - this.heading) - now.twist, -0.75, 0.75); nod = clamp(Math.atan2(at.y - S.look.y - 1.2, Math.hypot(S.look.x - at.x, S.look.z - at.z)) * 0.4 - 0.34 - now.bow, -0.4, 0.2); }
    now.yaw = glide(now.yaw, yaw, 1.8); now.nod = glide(now.nod, nod, 1.8);
    this.hang('head', E(now.nod + breath * 0.02 - now.bow * 0.4, now.yaw, -now.roll * 0.7 + tremble));
    this.hang('tree', E(-now.bow * 0.35 + now.dip * 0.10, 0, -now.roll * 0.8 + tremble * 1.5));
    this.hang('glareBack');
    const body = new THREE.Quaternion().setFromRotationMatrix(world), turned = V();
    for (const n of LIMBS) {
      const l = limbs[n], c = this.chains[n], goal = l.at.clone().add(turned.set(0, rest[n].y, 0));
      const end = this.reach(c.upper, c.lower, n, goal, c.pole.clone().applyQuaternion(l.front ? new THREE.Quaternion().setFromRotationMatrix(M.chest) : body), c.back, c.hinge);
      M[n].compose(end, new THREE.Quaternion().setFromAxisAngle(Y, l.yaw).multiply(E(l.tip + now.pitch * 0.8, 0, 0)), ONE);
      this.hang(l.front ? `glareFore${n.slice(-1)}` : `glareShin${n.slice(-1)}`);
    }
    for (const n of this.hidden) M[n].scale(V(1e-4, 1e-4, 1e-4));
    this.crown.matrix.copy(M.tree); this.crown.matrixWorldNeedsUpdate = true;
    this.flowers.visible = this.bloom.value > 0;
    this.show();
  }

  override dispose() {
    this.group.removeFromParent();
    for (const m of [this.crown, this.green, this.flowers]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
    super.dispose();
  }
}
