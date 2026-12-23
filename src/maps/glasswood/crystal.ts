import * as THREE from 'three';
import { patch } from '../../render/material';
import { type Pieces } from '../../world/land';
import { rng } from '../../world/layout';

/**
 * Everything made of crystal: prisms, trees and the shader that makes them look like glass.
 * All faces are flat. `aGem` holds the distance along the crystal (0 root, 1 tip) and a random number per face;
 * `aEdge` is zero along the real edges of a face, so the shader can draw bright bevels.
 * Leaves share the geometry: there `aGem` starts at 2 (2 deep in the crown, 3 on top), `aEdge` is the place on the leaf
 * (along, across), and the normal is mostly the crown's own, so a crown is shaded as one round thing.
 */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = (h: string) => new THREE.Color(h);
export interface Tint { root: THREE.Color; tip: THREE.Color }
export const GLASS: Tint = { root: C('#0b5f78'), tip: C('#9ff5e6') };
export const VIOLET: Tint = { root: C('#30309c'), tip: C('#b0b8ff') };
export const AMBER: Tint = { root: C('#a8480c'), tip: C('#ffd98a') };
/** Leaf colours: deep inside the crown, on its sides, and where the light lands. */
export type Foliage = [deep: THREE.Color, side: THREE.Color, crown: THREE.Color];
const TEAL_LEAF: Foliage = [C('#06384c'), C('#139a94'), C('#8ff2d2')], DUSK_LEAF: Foliage = [C('#1f1a5c'), C('#5a50c8'), C('#c0c4ff')], GOLD_LEAF: Foliage = [C('#6e2408'), C('#e27a14'), C('#ffd46a')];

const RIB = [0.46, 0, 0.2], LEAF = [[0, 0, 0], [0.24, -0.40, 0], [0.56, -0.42, 0.02], [1.08, 0, -0.14], [0.56, 0.42, 0.02], [0.24, 0.40, 0]] as const;

class Facets {
  private p: number[] = []; private n: number[] = []; private c: number[] = []; private g: number[] = []; private s: number[] = []; private h: number[] = []; private e: number[] = [];
  private col = new THREE.Color(); private a = V(); private b = V();
  constructor(readonly r: () => number) {}
  /** One flat face as a fan of corners, each with its place along the crystal. */
  face(pts: THREE.Vector3[], at: number[], tint: Tint, phase = 0, sway = 0, away?: THREE.Vector3) {
    const nor = this.a.subVectors(pts[1], pts[0]).cross(this.b.subVectors(pts[2], pts[0])).normalize().clone(), id = this.r();
    const flip = away && nor.dot(away) < 0;
    if (flip) nor.negate();
    for (let i = 1; i < pts.length - 1; i++) for (const k of flip ? [0, i + 1, i] : [0, i, i + 1]) {
      const q = pts[k];
      this.e.push(k === 0 ? 1 : 0, k === i || i + 1 < pts.length - 1 ? 1 : 0, k === i + 1 || i > 1 ? 1 : 0);
      this.col.copy(tint.root).lerp(tint.tip, at[k]);
      this.p.push(q.x, q.y, q.z); this.n.push(nor.x, nor.y, nor.z); this.c.push(this.col.r, this.col.g, this.col.b);
      this.g.push(at[k], id); this.s.push(sway); this.h.push(phase);
    }
  }
  /** One long facet of a limb, `around` its axis: flat enough to be crystal, round enough to be a tree. `strand`, 0 to 1, is the same all along the limb. A face number from 1 up tells the shader it is bark. */
  bark(q: THREE.Vector3[], around: THREE.Vector3[], at: number[], tint: Tint, strand: number) {
    const nor = this.a.subVectors(q[2], q[0]).cross(this.b.subVectors(q[3], q[1])).normalize().clone(), id = 1 + strand;
    if (nor.dot(around[0]) < 0) nor.negate();
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const n = nor.clone().multiplyScalar(0.40).addScaledVector(around[k], 0.75).normalize(), side = k === 0 || k === 3 ? 0 : 1;
      this.col.copy(tint.root).lerp(tint.tip, at[k]);
      this.p.push(q[k].x, q[k].y, q[k].z); this.n.push(n.x, n.y, n.z); this.c.push(this.col.r, this.col.g, this.col.b);
      this.g.push(at[k], id); this.e.push(side, 1 - side, 1); this.s.push(0); this.h.push(0);
    }
  }
  /** One leaf: rounded, folded along its rib. `round` is the crown's normal there. */
  leaf(at: THREE.Vector3, dir: THREE.Vector3, up: THREE.Vector3, L: number, W: number, round: THREE.Vector3, color: THREE.Color, t: number, phase: number, sway: number) {
    const side = dir.clone().cross(up).normalize(), top = side.clone().cross(dir).normalize(), id = this.r(), nor = top.clone().multiplyScalar(0.35).add(round).normalize();
    const q = ([l, w, h]: readonly number[]) => at.clone().addScaledVector(dir, l * L).addScaledVector(side, w * W).addScaledVector(top, h * W);
    for (let i = 0; i < LEAF.length; i++) for (const k of [RIB, LEAF[i], LEAF[(i + 1) % LEAF.length]]) {
      const v = q(k);
      this.p.push(v.x, v.y, v.z); this.n.push(nor.x, nor.y, nor.z); this.c.push(color.r, color.g, color.b);
      this.g.push(2 + t, id); this.e.push(k[0], Math.abs(k[1]) * 2, 1); this.s.push(sway); this.h.push(phase);
    }
  }
  geo() {
    const g = new THREE.BufferGeometry(), put = (n: string, a: number[], k: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
    put('position', this.p, 3); put('normal', this.n, 3); put('color', this.c, 3); put('aGem', this.g, 2); put('aEdge', this.e, 3); put('aSway', this.s, 1); put('aPhase', this.h, 1);
    return g;
  }
}

/** A six-sided prism with uneven sides and an off-centre point. */
function prism(f: Facets, root: THREE.Vector3, dir: THREE.Vector3, L: number, rad: number, tint: Tint, o: { sides?: number; phase?: number; sway?: number; t0?: number; t1?: number; waist?: number } = {}) {
  const { sides = 6, phase = 0, sway = 0, t0 = 0, t1 = 1, waist = 0.8 } = o, r = f.r, d = dir.clone().normalize();
  const u = V(0.37, 0.21, 0.9).cross(d).normalize(), v = d.clone().cross(u), turn = r() * 6.28;
  const rings: THREE.Vector3[][] = [[], []], skew = V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(L * 0.16);
  const wide = Array.from({ length: sides }, () => 0.78 + r() * 0.4);
  for (let i = 0; i < sides; i++) {
    const a = turn + ((i + (r() - 0.5) * 0.35) / sides) * 6.283, out = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
    rings[0].push(root.clone().addScaledVector(out, rad * waist * wide[i]));
    rings[1].push(root.clone().addScaledVector(d, L * 0.70 + out.dot(skew) * 1.6).addScaledVector(out, rad * wide[i]));
  }
  const tip = root.clone().addScaledVector(d, L).addScaledVector(u, (r() - 0.5) * rad * 0.7).addScaledVector(v, (r() - 0.5) * rad * 0.7), m = t0 + (t1 - t0) * 0.7;
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides, away = rings[1][i].clone().add(rings[1][j]).multiplyScalar(0.5).sub(root).addScaledVector(d, -L * 0.7);
    f.face([rings[0][i], rings[0][j], rings[1][j], rings[1][i]], [t0, t0, m, m], tint, phase, sway, away);
    f.face([rings[1][i], rings[1][j], tip], [m, m, t1], tint, phase, sway, away);
  }
}

/** Fluted limb: long facets that run along a smooth curve through the points, swelling and pinching a little, so it reads as grown and not as folded. */
function limb(f: Facets, pts: THREE.Vector3[], radii: number[], sides: number, tint: Tint, t0: number, t1: number, twist = 0.5) {
  const r = f.r, curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), N = (pts.length - 1) * 3, rings: THREE.Vector3[][] = [], outs: THREE.Vector3[][] = [];
  const flute = Array.from({ length: sides }, () => 0.84 + r() * 0.32), wave = r() * 6.28, strands = flute.map(() => r() * 0.999);
  let u = V(0.3, 0.1, 0.95);
  for (let i = 0; i <= N; i++) {
    const t = i / N, s = t * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(s)), rad = THREE.MathUtils.lerp(radii[j], radii[j + 1], s - j), p = curve.getPoint(t), d = curve.getTangent(t);
    u = u.clone().addScaledVector(d, -u.dot(d)).normalize();
    const v = d.clone().cross(u), row: THREE.Vector3[] = [], out: THREE.Vector3[] = [];
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * 6.283 + s * twist * 0.7, q = rad * flute[k] * (1 + 0.07 * Math.sin(i * 1.7 + k * 2.1 + wave)), o = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
      row.push(p.clone().addScaledVector(o, q)); out.push(o);
    }
    rings.push(row); outs.push(out);
  }
  for (let i = 0; i < N; i++) {
    const a = t0 + ((t1 - t0) * i) / N, b = t0 + ((t1 - t0) * (i + 1)) / N;
    for (let k = 0; k < sides; k++) {
      const j = (k + 1) % sides;
      f.bark([rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]], [outs[i][k], outs[i][j], outs[i + 1][j], outs[i + 1][k]], [a, a, b, b], tint, strands[k]);
    }
  }
}

/** A fan of prisms from one root. */
export function cluster(seed: number, n: number, tint: Tint, spread = 0.75): THREE.BufferGeometry {
  const r = rng(seed), f = new Facets(r);
  for (let i = 0; i < n; i++) {
    const t = i / n, a = i * 2.4 + r(), lean = spread * (0.12 + t * 0.95), L = (1.9 - t * 1.35) * (0.8 + r() * 0.4), q = 0.5 * Math.sqrt(t);
    prism(f, V(Math.cos(a) * q, -0.2, Math.sin(a) * q), V(Math.cos(a) * lean, 1, Math.sin(a) * lean), L, 0.12 + 0.15 * (1 - t) * (0.7 + r() * 0.6), tint);
  }
  return f.geo();
}

/** One tall crystal standing upright, for something to be seen in. Its root is at the origin. */
export function shard(seed: number, height: number, width: number, tint: Tint): THREE.BufferGeometry {
  const f = new Facets(rng(seed));
  prism(f, V(0, -0.4, 0), V(0, 1, 0.02), height + 0.4, width / 2, tint, { sides: 6, waist: 0.86 });
  return f.geo();
}

/** One great crystal: foot, direction, length, radius, colour. */
export interface Shaft { at: THREE.Vector3; dir: THREE.Vector3; L: number; rad: number; tint: Tint }
/** Many crystals in one shape, placed where they stand. */
export function shafts(seed: number, list: Shaft[]): THREE.BufferGeometry {
  const f = new Facets(rng(seed));
  for (const s of list) prism(f, s.at, s.dir, s.L, s.rad, s.tint, { sides: 6, waist: 0.86 });
  return f.geo();
}

/** A single fallen leaf, lying flat. */
export function fallenLeaf(): THREE.BufferGeometry {
  const f = new Facets(rng(5));
  f.leaf(V(-0.5, 0, 0), V(1, 0, 0), V(0, 1, 0), 1, 0.85, V(0, 1, 0), C('#ffffff'), 0.7, 0, 0);
  return f.geo();
}

/** x, y, z, radius, thickness of one plate of leaves */
type Plate = [number, number, number, number, number];
export interface TreeShape { h: number; r: number; lean: [number, number]; plates: Plate[]; seed: number; leaf: number; tint: Tint; foliage: Foliage }
export const SHAPES: Record<'glassA' | 'glassB' | 'glassC' | 'elder', TreeShape> = {
  glassA: { h: 3.7, r: 0.38, lean: [0.3, -0.2], seed: 3, leaf: 0.36, tint: GLASS, foliage: TEAL_LEAF, plates: [[0.3, 5.3, -0.3, 1.5, 1.0], [-1.7, 4.4, -0.5, 1.3, 0.8], [1.8, 4.2, 0.4, 1.35, 0.8], [-0.5, 3.7, 1.6, 1.2, 0.7], [0.9, 4.5, -1.7, 1.15, 0.7], [-2.2, 3.3, 1.2, 0.75, 0.5]] },
  glassB: { h: 2.8, r: 0.30, lean: [-0.25, 0.1], seed: 5, leaf: 0.32, tint: VIOLET, foliage: DUSK_LEAF, plates: [[-0.2, 4.1, -0.1, 1.2, 0.85], [1.3, 3.3, 0.4, 1.05, 0.65], [-1.45, 3.1, 0.3, 1.0, 0.6], [0.1, 2.8, 1.3, 0.85, 0.5], [-0.3, 3.5, -1.35, 0.9, 0.55]] },
  glassC: { h: 1.7, r: 0.18, lean: [0.15, 0.1], seed: 7, leaf: 0.27, tint: AMBER, foliage: GOLD_LEAF, plates: [[0.1, 2.6, 0, 0.8, 0.6], [0.75, 2.0, 0.3, 0.62, 0.42], [-0.7, 1.9, 0.35, 0.6, 0.4], [-0.1, 2.1, -0.7, 0.55, 0.38]] },
  // the oldest tree stands open: gaps between the boughs show the trunk and the water it stands in
  elder: { h: 5.4, r: 0.86, lean: [0.4, -0.5], seed: 11, leaf: 0.41, tint: AMBER, foliage: GOLD_LEAF, plates: [
    [0.3, 8.8, -1.6, 2.2, 1.45], [-2.9, 7.5, -2.0, 1.9, 1.15], [3.3, 7.4, -1.4, 2.0, 1.2], [0.5, 7.2, -4.2, 1.9, 1.1], [-4.6, 5.7, 0.3, 1.6, 0.95], [5.0, 5.6, 0.9, 1.6, 0.95], [-4.5, 6.5, -3.8, 1.35, 0.8], [4.2, 6.1, -4.2, 1.4, 0.85], [-2.2, 6.0, 1.7, 1.15, 0.7], [2.3, 6.1, 1.6, 1.25, 0.75]] },
};

/** A tree of living glass: twisted trunk, limbs that lift flat plates of leaves, and long drops hanging from their rims. */
export function* tree(s: TreeShape): Pieces<THREE.BufferGeometry> {
  const r = rng(s.seed * 97), f = new Facets(r), R = s.r, wood: Tint = { root: s.tint.root.clone().lerp(C('#8fd8d0'), 0.2), tip: s.tint.tip.clone().lerp(s.tint.root, 0.45) };
  const top = V(s.lean[0], s.h, s.lean[1]);
  const spine = [V(0, -0.5, 0), V(0, 0.25, 0), V(-s.lean[0] * 0.6, s.h * 0.22, 0.12 * R), V(-s.lean[0] * 0.2, s.h * 0.45, -0.3 * R), V(s.lean[0] * 0.5, s.h * 0.72, 0.2 * R), top];
  limb(f, spine, [R * 2.1, R * 1.35, R * 0.95, R * 0.82, R * 0.78, R * 0.6], 9, wood, 0, 0.55, 0.34);
  for (let i = 0; i < 7; i++) { // roots
    const a = (i / 7) * 6.283 + r() * 0.5, L = R * (3.2 + r() * 2.4), d = V(Math.cos(a), 0, Math.sin(a)), bend = V(-d.z, 0, d.x).multiplyScalar((r() - 0.5) * L * 0.5);
    limb(f, [d.clone().multiplyScalar(R * 0.4).setY(R * 1.6), d.clone().multiplyScalar(R * 1.5).setY(R * 0.5), d.clone().multiplyScalar(L * 0.65).add(bend).setY(0.06), d.clone().multiplyScalar(L).addScaledVector(bend, 2).setY(-0.3)], [R * 0.55, R * 0.42, R * 0.26, R * 0.05], 5, wood, 0.1, 0.0);
  }
  for (let i = 0; i < 9; i++) { // young prisms at the foot
    const a = r() * 6.283, q = R * (1.6 + r() * 1.6), l = 0.3 + r() * 0.5;
    prism(f, V(Math.cos(a) * q, -0.1, Math.sin(a) * q), V(Math.cos(a) * l, 1, Math.sin(a) * l), R * (1.2 + r() * 2.0), R * (0.16 + r() * 0.2), s.tint);
  }
  for (const [px, py, pz, pr, ph] of s.plates) {
    yield;
    const end = V(px, py - ph * 0.45, pz), from = spine[4].clone().lerp(top, r()), run = end.clone().sub(from), rr = R * (0.36 + 0.12 * pr);
    const elbow = from.clone().add(V(run.x * 0.5, run.y * 0.28, run.z * 0.5)).add(V(-run.z, 0, run.x).multiplyScalar((r() - 0.5) * 0.35));
    limb(f, [from, elbow, end], [rr, rr * 0.72, rr * 0.3], 5, wood, 0.4, 0.75);
    for (let k = 0; k < 5; k++) { // ribs that fan out under the plate
      const a = (k / 5) * 6.283 + r(), tip = V(px + Math.cos(a) * pr * 0.85, py - ph * 0.25, pz + Math.sin(a) * pr * 0.85);
      limb(f, [end.clone().lerp(elbow, 0.15), end.clone().lerp(tip, 0.5).add(V(0, -0.06, 0)), tip], [rr * 0.3, rr * 0.22, rr * 0.06], 4, wood, 0.6, 0.9);
    }
    // leaves shingle over a dome, tips hanging outward; a darker lining behind them closes the gaps
    const n = Math.round((pr * pr * 11) / (s.leaf * s.leaf)), hue = (r() - 0.5) * 0.24, tone = new THREE.Color(), [deep, flank, crown] = s.foliage;
    for (let i = 0; i < n; i++) {
      if (i % 100 === 0) yield;
      const lining = i % 5 === 4, y = 1 - ((i + r()) / n) * 1.42, a = i * 2.39996 + r() * 0.6, q = Math.sqrt(Math.max(0, 1 - y * y)), out = V(Math.cos(a), 0, Math.sin(a));
      const lump = 1 + 0.16 * Math.sin(a * 3 + px * 5) * q + 0.10 * Math.sin(a * 7 + y * 6 + pz * 3) + (r() - 0.5) * 0.10, k = lining ? 0.72 : lump;
      const round = V(out.x * q / pr, y / ph, out.z * q / pr).normalize();
      const at = V(px + out.x * q * pr * k, py + y * (y > 0 ? ph : ph * 0.75) * k, pz + out.z * q * pr * k);
      const fall = V(out.x * (0.4 + y), -q, out.z * (0.4 + y)).normalize(), dir = fall.addScaledVector(round, 0.42 + r() * 0.35).add(V((r() - 0.5) * 0.7, (r() - 0.5) * 0.5, (r() - 0.5) * 0.7)).normalize();
      const L = s.leaf * (0.75 + r() * 0.5), t = Math.max(0, Math.min(1, lining ? r() * 0.12 : 0.50 + 0.52 * y + hue + (r() - 0.5) * 0.22));
      if (t < 0.5) tone.copy(deep).lerp(flank, t * 2); else tone.copy(flank).lerp(crown, (t - 0.5) * 2);
      f.leaf(at, dir, round.clone().add(V((r() - 0.5) * 0.3, 0.1, (r() - 0.5) * 0.3)).normalize(), L, L * (0.80 + r() * 0.2), round, tone, t, r() * 6.28, 0.25);
    }
    for (let i = 0; i < pr * 3; i++) { // drops
      const a = r() * 6.283, q = pr * (0.55 + r() * 0.5), L = s.leaf * (0.5 + r() * 1.0);
      prism(f, V(px + Math.cos(a) * q, py - ph * 0.55, pz + Math.sin(a) * q), V((r() - 0.5) * 0.15, -1, (r() - 0.5) * 0.15), L, L * 0.09, s.tint, { sides: 4, phase: r() * 6.28, sway: 0.2, t0: 0.5, waist: 0.3 });
    }
  }
  yield;
  return f.geo();
}

/**
 * Glass without transparency, because the mist and contact shading need depth: each crystal face bends the view inward, bounces it off
 * an imagined far face and asks what it would see there. Looking down finds the light rising from below, looking up the dark of the cave.
 */
export function crystalMaterial(o: { open?: boolean; glow?: number; still?: boolean } = {}) {
  return patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.14, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 1.5 }), {
    wind: 'leaf', open: o.open,
    vertexHead: 'attribute vec2 aGem; attribute vec3 aEdge; varying vec2 vGem; varying vec3 vEdge;', vertexBody: 'vGem = aGem; vEdge = aEdge;',
    fragHead: 'varying vec2 vGem; varying vec3 vEdge;',
    color: /* glsl */ `if (vGem.x > 1.5) {
      // --- a leaf: stained glass, brightest where it is thin, with its own flat glint
      float t = vGem.x - 2.0, id = vGem.y;
      vec3 look = normalize(vWPos - cameraPosition), flatN = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
      if (dot(flatN, look) > 0.0) flatN = -flatN;
      float thin = smoothstep(0.35, 0.95, vEdge.y) + smoothstep(0.75, 1.0, vEdge.x)*0.6, rib = smoothstep(0.10, 0.0, vEdge.y);
      float breath = 0.90 + 0.10*sin(uTime*0.8 + vWPos.x*0.5 + vWPos.z*0.4);
      vec3 tint = diffuseColor.rgb, rich = tint*sqrt(tint);
      float facing = 0.55 + 0.45*dot(flatN, normalize(vec3(0.35, 0.85, 0.40)));
      float from = distance(vWPos.xz, uKindle.xy) + (id - 0.5)*2.5, lit = min(1.0, smoothstep(uKindle.z, uKindle.z - 5.0, from)*uKindle.w), front = exp(-pow((from - uKindle.z + 1.5)*0.55, 2.0))*uKindle.w;
      tint = mix(tint, vec3(1.0, 0.50, 0.12)*(0.55 + 0.45*id), lit*0.8); rich = tint*sqrt(tint);
      breath *= uHush*(1.0 + 0.35*lit); totalEmissiveRadiance += vec3(1.0, 0.42, 0.09)*front*(0.4 + 0.9*id);
      totalEmissiveRadiance += breath*rich*(0.16 + 0.62*t)*(0.62 + 0.55*thin + 0.35*id)*facing*1.15;
      float glint = pow(max(0.0, dot(reflect(look, flatN), normalize(vec3(0.42, 0.80, 0.42) + 0.10*vec3(sin(uTime*0.6 + id*30.0), 0.0, cos(uTime*0.5 + id*50.0))))), 60.0);
      totalEmissiveRadiance += (tint*0.6 + 0.4)*glint*t*1.6*uHush;
      diffuseColor.rgb = tint*(0.55 + 0.35*id)*(1.0 + 0.35*rib)*(0.75 + 0.35*facing);
    } else if (vGem.y >= 1.0) {
      // --- bark: amber or glass grown in long strands, dark in the creases, lit from within where it is thick
      float along = vWPos.y*0.22 + vGem.x*0.6, across = vEdge.x + floor(fract(vGem.y)*40.0);
      float strand = texture2D(uNoise, vec2(across*0.23, along)).r, fine = texture2D(uNoise, vec2(across*0.9, along*2.3)).g, cloudy = texture2D(uNoise, vWPos.xz*0.11 + vWPos.y*0.07).b;
      float crease = smoothstep(0.0, 0.26, min(vEdge.x, vEdge.y)), ridge = smoothstep(0.10, 0.0, abs(min(vEdge.x, vEdge.y) - 0.10));
      vec3 look = normalize(vWPos - cameraPosition), face = normalize(inverseTransformDirection(normalize(vNormal), viewMatrix)), tint = diffuseColor.rgb, body = tint*sqrt(tint);
      float grain = 0.55 + 0.55*smoothstep(0.30, 0.72, strand) + 0.25*(fine - 0.5), rim = pow(1.0 - abs(dot(face, look)), 2.5);
      totalEmissiveRadiance += body*(0.22 + 0.60*smoothstep(0.42, 0.75, cloudy)*crease + 0.30*(1.0 - vGem.x)*smoothstep(1.6, -0.4, vWPos.y) + 0.30*rim)*grain;
      float sky = pow(max(0.0, dot(reflect(look, face), normalize(vec3(0.35, 0.85, 0.35)))), 9.0);
      totalEmissiveRadiance += (tint*0.7 + 0.25)*(sky*0.30 + ridge*0.05)*grain;
      diffuseColor.rgb = body*1.15*grain*mix(0.35, 1.0, crease);
    } else {
      // --- crystal: a deep saturated body with light pooled in its root and core, dark where it is thin, clean bevels
      vec3 look = normalize(vWPos - cameraPosition), face = normalize(inverseTransformDirection(normalize(vNormal), viewMatrix));
      if (dot(face, look) > 0.0) face = -face;
      vec3 bent = refract(look, face, 0.66), h = fract(vGem.y*vec3(17.31, 53.77, 91.13)), far = normalize(h*2.0 - 1.0 + vec3(0.0, 0.5, 0.0));
      // what the far side shows: the light below or the dark above, split where two of its facets meet
      float split = dot(vEdge, vec3(h.x, h.y, 1.0 - h.x)) + dot(bent.xz, vec2(1.3, 0.9))*0.35 - 0.42 - 0.3*h.z;
      vec3 seen = reflect(bent, split > 0.0 ? far : normalize(far.zxy*vec3(1.0,-1.0,1.0) + vec3(0.0, 0.4, 0.0)));
      float below = smoothstep(0.75, -0.75, seen.y), rise = 1.0 - vGem.x, inside = min(vEdge.x, min(vEdge.y, vEdge.z));
      vec3 w = fwidth(vEdge) + 1e-5; vec3 near = vEdge/w;
      float bevel = (1.0 - smoothstep(0.4, 1.5, min(near.x, min(near.y, near.z))))*smoothstep(0.35, 0.05, max(w.x, max(w.y, w.z)));
      float veil = texture2D(uNoise, vec2(vWPos.x + vWPos.z, vWPos.y)*0.16 + bent.xz*0.35, 1.5).r, frost = smoothstep(0.52, 0.78, veil);
      vec3 tint = diffuseColor.rgb, body = tint*tint*(1.25 - 0.45*vGem.x);
      float breath = 0.90 + 0.10*sin(uTime*0.7 + vWPos.x*0.35 + vWPos.z*0.27);
      float well = ${o.open ? 'mix(0.55, 1.5, smoothstep(0.0, -26.0, vWPos.y))' : 'mix(1.3, 0.85, smoothstep(0.0, 7.0, vWPos.y))'};
      float shine = 0.10 + below*(0.30 + 0.85*h.y) + 0.75*rise*rise*rise + 0.35*frost;
      vec3 glow = body*shine*(0.62 + 0.9*smoothstep(0.0, 0.33, inside)) + mix(body, tint, 0.7)*(bevel*(${o.open ? '0.06 + 0.22*h.z' : '0.14 + 0.45*h.z'}) + 0.16*vGem.x*vGem.x);
      // light from far away, spreading from glass to glass: first a bright front, then a warm glow that stays
      float from = distance(vWPos.xz, uKindle.xy) + (h.y - 0.5)*2.5, lit = min(1.0, smoothstep(uKindle.z, uKindle.z - 5.0, from)*uKindle.w), front = exp(-pow((from - uKindle.z + 1.5)*0.55, 2.0))*uKindle.w;
      ${o.still ? 'lit = front = 0.0;' : ''}
      vec3 amber = mix(vec3(1.0, 0.34, 0.05), vec3(1.0, 0.58, 0.17), vGem.x);
      totalEmissiveRadiance += amber*(lit*(0.10 + 0.5*below*(0.4 + h.y) + 0.12*(1.0 - smoothstep(0.0, 0.22, inside)) + 0.5*bevel) + front*(0.5 + 1.2*h.x + bevel));
      totalEmissiveRadiance += (1.0 - 0.75*lit)*uHush*${(o.still ? 0.25 : o.glow ?? 1).toFixed(2)}*breath*well*glow*1.15;
      // some faces mirror the cold daylight whole, most stay dark: that contrast is what reads as glass
      float sky = pow(max(0.0, dot(reflect(look, face), normalize(vec3(0.35, 0.85, 0.35)))), 7.0);
      totalEmissiveRadiance += mix(tint, vec3(0.75, 0.95, 1.0), 0.5)*sky*0.55*uHush*(1.0 - 0.6*lit);
      diffuseColor.rgb = tint*mix(0.10, 0.42, vGem.x)*(0.5 + 0.8*h.x)*${o.still ? '0.3' : 'mix(vec3(1.0), vec3(1.0, 0.62, 0.30), lit*0.85)'};
    }`,
    surface: 'if (vGem.x > 1.5) { normal = normalize(vNormal); roughnessFactor = 0.42; } else if (vGem.y >= 1.0) roughnessFactor = 0.38;',
  });
}
