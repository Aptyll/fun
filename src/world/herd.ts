import * as THREE from 'three';
import { twin } from '../render/material';
import { asFirst, firstOf } from '../render/first';
import { perLand } from './land';

/**
 * Draws many copies of one model, but only those the camera can see. Copies are kept in small map cells; when a new cell
 * comes into view the visible ones are copied, nearest first, to the front of the buffer the graphics card reads.
 * One model is one draw call however much of the map it covers. Nothing here casts a shadow: see `instanced()`.
 */

/** A lighter version of a model, and how far its surface strays from the original, in metres at scale 1. */
export interface Lighter { geo: THREE.BufferGeometry; off: number }
/** Attaches lighter versions to a model, finest first. They share its vertices. */
export const lighten = (g: THREE.BufferGeometry, list: Lighter[]) => { g.userData.lighter = list; };
/** The same vertices joined into fewer triangles. */
export function rejoin(g: THREE.BufferGeometry, index: THREE.BufferAttribute): THREE.BufferGeometry {
  const o = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) o.setAttribute(k, a);
  o.setIndex(index);
  if (!g.boundingSphere) g.computeBoundingSphere();
  o.boundingSphere = g.boundingSphere;
  return o;
}

export interface Placement { m: THREE.Matrix4; c?: THREE.Color }

/** Side of a cell in metres. */
const CELL = 2;
/** Wind and the hero push plants this far out of the bounds they were made with, in metres. */
const LEAN = 0.8;
/** What a solid model needs to be worth a second, depth-only draw, in square metres: enough surface to hide something, and triangles that are not tiny. */
const COVERS = 6, COARSE = 0.01;
const surfaces = new WeakMap<THREE.BufferGeometry, number>();
/** The area of all triangles of a model at scale 1. */
function surface(g: THREE.BufferGeometry) {
  let sum = surfaces.get(g);
  if (sum !== undefined) return sum;
  const p = g.getAttribute('position'), at = (k: number, v: THREE.Vector3) => v.fromBufferAttribute(p, g.index ? g.index.getX(k) : k), t = new THREE.Triangle();
  sum = 0;
  for (let k = 0, n = (g.index ?? p).count; k < n; k += 3) { at(k, t.a); at(k + 1, t.b); at(k + 2, t.c); sum += t.getArea(); }
  surfaces.set(g, sum);
  return sum;
}
/** Cells this far outside the picture are drawn too, so that walking does not refill the buffer every step. */
const SPARE = 1.2;
/**
 * A lighter version is used once its error is smaller than this many pixels. At 0, the high level, every model is drawn whole:
 * even half a pixel can move the edge of settled snow, and that would show as a flicker when walking swaps versions.
 */
let fine = 0;
/** Lets models further away be simpler, for the lower quality levels. */
export function simplify(on: boolean) {
  const to = on ? 0.6 : 0;
  if (to === fine) return;
  fine = to;
  regather();
}

interface Cell { x: number; y: number; z: number; r: number; from: number; n: number; scale: number; way: number }

let herds = new Set<Herd>();
perLand(() => herds, (v) => { herds = v; }, () => new Set<Herd>());
/** Has every model of this land picked anew, after something changed while the hero was elsewhere. */
export const regather = () => { for (const h of herds) h.refill(); };
/** Tinted and untinted copies cannot share one material: three would look up its shader again at every change from one to the other, several times a frame. */
const looks = new WeakMap<THREE.Material, { first: boolean; other?: THREE.Material }>();
function own(mat: THREE.Material, tinted: boolean) {
  const known = looks.get(mat);
  if (!known) { looks.set(mat, { first: tinted }); return mat; }
  return known.first === tinted ? mat : (known.other ??= twin(mat));
}
const planes: THREE.Vector4[] = Array.from({ length: 5 }, () => new THREE.Vector4());
const inside = (c: Cell, pad: number) => {
  for (const p of planes) if (p.x * c.x + p.y * c.y + p.z * c.z + p.w < -c.r - pad) return false;
  return true;
};

/** Picks what every herd draws. Called once a frame, before the world is drawn. `height` is the picture's, in pixels. */
export function gather(cam: THREE.PerspectiveCamera, height: number) {
  const f = _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  // the far plane is left out: nothing on a map lies beyond it
  [0, 1, 2, 3, 5].forEach((k, i) => { const { normal: n, constant } = f.planes[k]; planes[i].set(n.x, n.y, n.z, constant); });
  const sharp = (height * cam.projectionMatrix.elements[5]) / 2; // pixels a metre covers at a distance of one metre
  for (const h of herds) h.look(cam.position, sharp);
}
const _f = new THREE.Frustum(), _m = new THREE.Matrix4();

export class Herd {
  /** One mesh for each level of detail. */
  readonly meshes: THREE.InstancedMesh[];
  /** For solid models, twins of those that lay down depth before anything is painted. They share the same copies. */
  readonly first: THREE.InstancedMesh[] = [];
  private cells: Cell[] = [];
  private mats: Float32Array; private tints: Float32Array | null;
  private shown = new Uint8Array(0);
  private stale = true; private sharp = 0; private eye = new THREE.Vector3();
  private part = 1; private plain = false;
  private offs: number[]; private lean: number;

  /** `covers`: these stand in front of other things, so lay down their depth first if they are solid and big enough. */
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, items: Placement[], covers = false) {
    const lighter = (geo.userData.lighter ?? []) as Lighter[], n = items.length;
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    const bins = new Map<string, Placement[]>();
    for (const it of items) {
      const e = it.m.elements, k = `${Math.floor(e[12] / CELL)},${Math.floor(e[14] / CELL)}`, b = bins.get(k);
      if (b) b.push(it); else bins.set(k, [it]);
    }
    this.mats = new Float32Array(n * 16);
    this.tints = items.some((i) => i.c) ? new Float32Array(n * 3).fill(1) : null;
    const s = new THREE.Sphere(), all = new THREE.Sphere();
    let at = 0;
    for (const b of bins.values()) {
      const from = at;
      let scale = 0;
      all.makeEmpty();
      for (const it of b) {
        this.mats.set(it.m.elements, at * 16);
        if (it.c) it.c.toArray(this.tints!, at * 3);
        all.union(s.copy(geo.boundingSphere!).applyMatrix4(it.m));
        scale = Math.max(scale, it.m.getMaxScaleOnAxis());
        at++;
      }
      this.cells.push({ x: all.center.x, y: all.center.y, z: all.center.z, r: all.radius, from, n: b.length, scale, way: 0 });
    }
    this.shown = new Uint8Array(this.cells.length);
    this.lean = geo.hasAttribute('aSway') ? LEAN : 0;
    this.offs = lighter.map((l) => l.off);
    const paint = own(mat, this.tints !== null);
    this.meshes = [geo, ...lighter.map((l) => l.geo)].map((g) => {
      const m = new THREE.InstancedMesh(g, paint, n);
      if (this.tints) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.instanceColor?.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.count = 0;
      return m;
    });
    // until the first frame every copy is in place, so that code which looks through a new map finds them all (the water mirror does)
    const [whole] = this.meshes;
    whole.instanceMatrix.array.set(this.mats);
    if (this.tints) whole.instanceColor!.array.set(this.tints);
    whole.count = n;
    let depth = covers ? firstOf(mat) : null;
    if (depth) {
      const area = surface(geo) * Math.max(...this.cells.map((c) => c.scale)) ** 2;
      if (area < COVERS || area / ((geo.index ?? geo.getAttribute('position')).count / 3) < COARSE) depth = null;
    }
    if (depth) for (const m of this.meshes) {
      const f = asFirst(new THREE.InstancedMesh(m.geometry, depth, 0));
      f.instanceMatrix = m.instanceMatrix;
      f.frustumCulled = false;
      this.first.push(f);
    }
    const ours = herds; // another land may be in place by the time this one goes
    ours.add(this);
    this.meshes[0].addEventListener('dispose', () => ours.delete(this));
  }

  /** Draws only the first `part` of each cell, 0 to 1, and with `plain` only the lightest version. */
  thin(part: number, plain: boolean) { this.part = part; this.plain = plain; this.stale = true; }

  refill() { this.stale = true; }

  look(eye: THREE.Vector3, sharp: number) {
    const { cells, shown } = this;
    // the last two let go of what has been left behind, and of detail that zooming out made too fine
    let stale = this.stale || eye.distanceToSquared(this.eye) > 9 || Math.abs(sharp / this.sharp - 1) > 0.05;
    for (let i = 0; !stale && i < cells.length; i++) stale = !shown[i] && inside(cells[i], this.lean);
    if (stale) this.fill(eye, sharp);
  }

  private fill(eye: THREE.Vector3, sharp: number) {
    const { cells, shown, meshes, mats, tints, offs, part } = this, list: Cell[] = [];
    this.sharp = sharp;
    this.stale = false;
    this.eye.copy(eye);
    cells.forEach((c, i) => {
      shown[i] = inside(c, this.lean + SPARE) ? 1 : 0;
      if (!shown[i]) return;
      c.way = Math.max(1, Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z) - c.r);
      list.push(c);
    });
    list.sort((a, b) => a.way - b.way); // what is in front hides what is behind
    for (const m of meshes) m.count = 0;
    for (const c of list) {
      let level = offs.length;
      if (!this.plain) while (level > 0 && (offs[level - 1] * c.scale * sharp) / c.way > fine) level--;
      const m = meshes[level], n = Math.ceil(c.n * part);
      (m.instanceMatrix.array as Float32Array).set(mats.subarray(c.from * 16, (c.from + n) * 16), m.count * 16);
      if (tints) (m.instanceColor!.array as Float32Array).set(tints.subarray(c.from * 3, (c.from + n) * 3), m.count * 3);
      m.count += n;
    }
    this.first.forEach((f, i) => { f.count = meshes[i].count; f.visible = f.count > 0; });
    for (const m of meshes) {
      m.visible = m.count > 0;
      if (!m.count) continue;
      for (const a of [m.instanceMatrix, m.instanceColor]) {
        if (!a) continue;
        a.clearUpdateRanges();
        a.addUpdateRange(0, m.count * a.itemSize);
        a.needsUpdate = true;
      }
    }
  }
}
