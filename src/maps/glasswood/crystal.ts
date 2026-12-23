import * as THREE from 'three';
import { patch } from '../../render/material';
import { rng } from '../../world/layout';

/**
 * Everything made of crystal: prisms, trees and the shader that makes them look like glass.
 * All faces are flat. `aGem` holds the distance along the crystal (0 root, 1 tip) and a random number per face;
 * `aEdge` is zero along the real edges of a face, so the shader can draw bright bevels.
 */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = (h: string) => new THREE.Color(h);
export interface Tint { root: THREE.Color; tip: THREE.Color }
export const GLASS: Tint = { root: C('#0f6a7c'), tip: C('#c6faec') };
export const FROST: Tint = { root: C('#27529c'), tip: C('#cfe3ff') };
export const MINT: Tint = { root: C('#1c7a5e'), tip: C('#dcfbd0') };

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

/** Glass leaf: a kite folded along its rib. */
function blade(f: Facets, at: THREE.Vector3, dir: THREE.Vector3, up: THREE.Vector3, L: number, W: number, tint: Tint, t: number, phase: number, sway: number) {
  const side = dir.clone().cross(up).normalize(), top = side.clone().cross(dir).normalize();
  const q = (l: number, w: number, h: number) => at.clone().addScaledVector(dir, l * L).addScaledVector(side, w * W).addScaledVector(top, h * W);
  const root = q(0, 0, 0), l = q(0.44, -0.5, 0), r = q(0.40, 0.5, 0), tip = q(1, 0.04, -0.12), rib = q(0.46, 0.03, 0.26);
  const e = 0.35 + t * 0.65;
  f.face([root, rib, l], [t * 0.4, t, t], tint, phase, sway, top); f.face([l, rib, tip], [t, t, e], tint, phase, sway, top);
  f.face([root, r, rib], [t * 0.4, t, t], tint, phase, sway, top); f.face([r, tip, rib], [t, e, t], tint, phase, sway, top);
}

/** Faceted limb: few sides and few joints, so it reads as grown crystal and not as wood. */
function limb(f: Facets, pts: THREE.Vector3[], radii: number[], sides: number, tint: Tint, t0: number, t1: number, twist = 0.5) {
  const r = f.r, rings: THREE.Vector3[][] = [];
  let u = V(0.3, 0.1, 0.95);
  pts.forEach((p, i) => {
    const d = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
    u = u.clone().addScaledVector(d, -u.dot(d)).normalize();
    const v = d.clone().cross(u), row: THREE.Vector3[] = [];
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * 6.283 + i * twist, q = radii[i] * (0.82 + r() * 0.36);
      row.push(p.clone().addScaledVector(u, Math.cos(a) * q).addScaledVector(v, Math.sin(a) * q).addScaledVector(d, (r() - 0.5) * radii[i] * 0.7));
    }
    rings.push(row);
  });
  for (let i = 0; i < pts.length - 1; i++) {
    const a = t0 + ((t1 - t0) * i) / (pts.length - 1), b = t0 + ((t1 - t0) * (i + 1)) / (pts.length - 1), mid = pts[i].clone().add(pts[i + 1]).multiplyScalar(0.5);
    for (let k = 0; k < sides; k++) {
      const j = (k + 1) % sides, away = rings[i][k].clone().add(rings[i + 1][j]).multiplyScalar(0.5).sub(mid);
      // two triangles that do not lie flat: every facet catches light on its own
      f.face([rings[i][k], rings[i][j], rings[i + 1][j]], [a, a, b], tint, 0, 0, away);
      f.face([rings[i][k], rings[i + 1][j], rings[i + 1][k]], [a, b, b], tint, 0, 0, away);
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

/** x, y, z, radius, thickness of one plate of leaves */
type Plate = [number, number, number, number, number];
export interface TreeShape { h: number; r: number; lean: [number, number]; plates: Plate[]; seed: number; leaf: number; tint: Tint }
export const SHAPES: Record<'glassA' | 'glassB' | 'glassC' | 'elder', TreeShape> = {
  glassA: { h: 3.9, r: 0.40, lean: [0.3, -0.2], seed: 3, leaf: 0.62, tint: GLASS, plates: [[0.3, 5.7, -0.3, 1.5, 0.7], [-1.9, 4.7, -0.5, 1.45, 0.55], [1.9, 4.5, 0.4, 1.55, 0.55], [-0.6, 4.0, 1.9, 1.35, 0.5], [0.9, 4.9, -1.9, 1.25, 0.5], [-2.3, 3.5, 1.3, 0.85, 0.35]] },
  glassB: { h: 2.8, r: 0.30, lean: [-0.25, 0.1], seed: 5, leaf: 0.54, tint: FROST, plates: [[-0.2, 4.3, -0.1, 1.2, 0.6], [1.35, 3.5, 0.4, 1.1, 0.42], [-1.5, 3.3, 0.3, 1.1, 0.42], [0.1, 3.0, 1.35, 0.95, 0.36], [-0.3, 3.6, -1.4, 0.95, 0.36]] },
  glassC: { h: 1.7, r: 0.20, lean: [0.15, 0.1], seed: 7, leaf: 0.46, tint: MINT, plates: [[0.1, 2.7, 0, 0.8, 0.45], [0.8, 2.1, 0.3, 0.7, 0.3], [-0.75, 2.0, 0.35, 0.7, 0.3], [-0.1, 2.2, -0.75, 0.6, 0.28]] },
  elder: { h: 5.6, r: 0.86, lean: [0.4, -0.3], seed: 11, leaf: 0.74, tint: GLASS, plates: [
    [0.4, 9.2, -0.6, 2.2, 1.0], [-2.6, 8.0, -1.2, 2.1, 0.8], [3.0, 7.8, -0.4, 2.2, 0.8], [0.4, 7.4, -3.4, 2.1, 0.75], [-3.9, 6.4, 1.2, 1.9, 0.65], [1.6, 6.5, 2.6, 2.0, 0.7], [4.7, 6.2, 1.8, 1.5, 0.55], [-1.6, 6.0, 3.4, 1.6, 0.55], [-4.4, 6.9, -3.0, 1.5, 0.55], [3.9, 6.6, -3.4, 1.5, 0.55]] },
};

/** A tree of living glass: twisted trunk, limbs that lift flat plates of leaves, and long drops hanging from their rims. */
export function tree(s: TreeShape): THREE.BufferGeometry {
  const r = rng(s.seed * 97), f = new Facets(r), R = s.r, wood: Tint = { root: s.tint.root.clone().lerp(C('#8fd8d0'), 0.35), tip: s.tint.tip.clone().lerp(s.tint.root, 0.3) };
  const top = V(s.lean[0], s.h, s.lean[1]);
  const spine = [V(0, -0.5, 0), V(0, 0.25, 0), V(-s.lean[0] * 0.6, s.h * 0.22, 0.12 * R), V(-s.lean[0] * 0.2, s.h * 0.45, -0.3 * R), V(s.lean[0] * 0.5, s.h * 0.72, 0.2 * R), top];
  limb(f, spine, [R * 2.1, R * 1.35, R * 0.95, R * 0.82, R * 0.78, R * 0.6], 7, wood, 0, 0.55, 0.34);
  for (let i = 0; i < 7; i++) { // roots
    const a = (i / 7) * 6.283 + r() * 0.5, L = R * (3.2 + r() * 2.4), d = V(Math.cos(a), 0, Math.sin(a)), bend = V(-d.z, 0, d.x).multiplyScalar((r() - 0.5) * L * 0.5);
    limb(f, [d.clone().multiplyScalar(R * 0.4).setY(R * 1.6), d.clone().multiplyScalar(R * 1.5).setY(R * 0.5), d.clone().multiplyScalar(L * 0.65).add(bend).setY(0.06), d.clone().multiplyScalar(L).addScaledVector(bend, 2).setY(-0.3)], [R * 0.55, R * 0.42, R * 0.26, R * 0.05], 5, wood, 0.1, 0.0);
  }
  for (let i = 0; i < 9; i++) { // young prisms at the foot
    const a = r() * 6.283, q = R * (1.6 + r() * 1.6), l = 0.3 + r() * 0.5;
    prism(f, V(Math.cos(a) * q, -0.1, Math.sin(a) * q), V(Math.cos(a) * l, 1, Math.sin(a) * l), R * (1.2 + r() * 2.0), R * (0.16 + r() * 0.2), s.tint);
  }
  const up = V(0, 1, 0);
  for (const [px, py, pz, pr, ph] of s.plates) {
    const end = V(px, py - ph * 0.45, pz), from = spine[4].clone().lerp(top, r()), run = end.clone().sub(from), rr = R * (0.36 + 0.12 * pr);
    const elbow = from.clone().add(V(run.x * 0.5, run.y * 0.28, run.z * 0.5)).add(V(-run.z, 0, run.x).multiplyScalar((r() - 0.5) * 0.35));
    limb(f, [from, elbow, end], [rr, rr * 0.72, rr * 0.3], 5, wood, 0.4, 0.75);
    for (let k = 0; k < 5; k++) { // ribs that fan out under the plate
      const a = (k / 5) * 6.283 + r(), tip = V(px + Math.cos(a) * pr * 0.85, py - ph * 0.25, pz + Math.sin(a) * pr * 0.85);
      limb(f, [end.clone().lerp(elbow, 0.15), end.clone().lerp(tip, 0.5).add(V(0, -0.06, 0)), tip], [rr * 0.3, rr * 0.22, rr * 0.06], 4, wood, 0.6, 0.9);
    }
    const n = Math.round((pr * pr * 25) / (s.leaf * s.leaf * 2.4)), hue = r() * 0.25;
    for (let i = 0; i < n; i++) {
      // leaves shingle outward from the middle of the plate, steeper toward the rim
      const q = Math.sqrt((i + r()) / n), a = i * 2.39996 + r() * 0.5, y = Math.sqrt(1 - q * q * 0.96), out = V(Math.cos(a), 0, Math.sin(a)), under = r() < 0.18;
      const at = V(px + out.x * q * pr, py + (under ? -0.35 : 1) * y * ph * (0.75 + r() * 0.35), pz + out.z * q * pr);
      const dir = out.clone().multiplyScalar(0.55 + q).add(V((r() - 0.5) * 0.45, 0.85 * (1 - q) + (r() - 0.6) * 0.35 - q * 0.30, (r() - 0.5) * 0.45)).normalize();
      const L = s.leaf * (0.55 + 0.5 * q + r() * 0.5), face = up.clone().addScaledVector(out, 0.5 * q).add(V((r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4)).normalize();
      blade(f, at, dir, face, L, L * (0.46 + r() * 0.2), s.tint, Math.max(0, Math.min(1, (under ? -0.1 : 0.06) + 0.86 * q ** 1.6 + hue * 0.6 + (r() - 0.5) * 0.2)), r() * 6.28, 0.25);
    }
    for (let i = 0; i < pr * 5; i++) { // drops
      const a = r() * 6.283, q = pr * (0.55 + r() * 0.5), L = s.leaf * (0.5 + r() * 1.0);
      prism(f, V(px + Math.cos(a) * q, py - ph * 0.15, pz + Math.sin(a) * q), V((r() - 0.5) * 0.15, -1, (r() - 0.5) * 0.15), L, L * 0.09, s.tint, { sides: 4, phase: r() * 6.28, sway: 0.2, t0: 0.5, waist: 0.3 });
    }
  }
  return f.geo();
}

/**
 * Glass without transparency: each face bends the view inward, bounces it off an imagined far face and asks what it would see
 * there. Looking down finds the light rising from below, looking up finds the dark of the cave.
 */
export function crystalMaterial(o: { open?: boolean; glow?: number; still?: boolean } = {}) {
  return patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.14, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 1.5 }), {
    wind: 'leaf', open: o.open,
    vertexHead: 'attribute vec2 aGem; attribute vec3 aEdge; varying vec2 vGem; varying vec3 vEdge;', vertexBody: 'vGem = aGem; vEdge = aEdge;',
    fragHead: 'varying vec2 vGem; varying vec3 vEdge;',
    color: /* glsl */ `{
      vec3 look = normalize(vWPos - cameraPosition), face = normalize(inverseTransformDirection(normalize(vNormal), viewMatrix));
      if (dot(face, look) > 0.0) face = -face;
      vec3 bent = refract(look, face, 0.66);
      // an imagined far side, one per face, split once where two of its facets meet
      vec3 h = fract(vGem.y*vec3(17.31, 53.77, 91.13)), far = normalize(h*2.0 - 1.0 + vec3(0.0, 0.5, 0.0));
      float split = dot(vEdge, vec3(h.x, h.y, 1.0 - h.x)) + dot(bent.xz, vec2(1.3, 0.9))*0.35 - 0.42 - 0.3*h.z;
      vec3 seen = reflect(bent, split > 0.0 ? far : normalize(far.zxy*vec3(1.0,-1.0,1.0) + vec3(0.0, 0.4, 0.0)));
      float below = smoothstep(0.7, -0.8, seen.y), rise = 1.0 - vGem.x;
      // bevels: a crisp bright line with a soft glow inside it, and one healed crack where the far facets meet
      vec3 w = fwidth(vEdge) + 1e-5; vec3 near = vEdge/w;
      float bevel = 1.0 - smoothstep(0.5, 1.7, min(near.x, min(near.y, near.z)));
      float soft = 1.0 - smoothstep(0.0, 0.22, min(vEdge.x, min(vEdge.y, vEdge.z)));
      float cloud = texture2D(uNoise, vWPos.xz*0.07 + vWPos.y*0.09 + bent.xz*0.05, 3.0).r;
      vec3 tint = diffuseColor.rgb, sea = mix(vec3(0.02, 0.46, 0.50), tint*tint, 0.35);
      float breath = 0.88 + 0.12*sin(uTime*0.7 + vWPos.x*0.35 + vWPos.z*0.27);
      // the light comes from below, so it thins out toward the crown
      float well = ${o.open ? 'mix(0.55, 1.5, smoothstep(0.0, -26.0, vWPos.y))' : 'mix(1.45, 0.72, smoothstep(0.0, 7.0, vWPos.y))'};
      vec3 inner = mix(sea, tint, 0.10 + 0.60*vGem.x)*(0.04 + below*below*(0.45 + 0.60*rise)*(0.35 + h.y*1.1))*(0.4 + 1.2*cloud);
      // light from far away, spreading from glass to glass: first a bright front, then a warm glow that stays
      float from = distance(vWPos.xz, uKindle.xy) + (h.y - 0.5)*2.5, lit = smoothstep(uKindle.z, uKindle.z - 5.0, from)*uKindle.w*${o.still ? '0.0' : '1.0'}, front = exp(-pow((from - uKindle.z + 1.5)*0.55, 2.0))*uKindle.w*${o.still ? '0.0' : '1.0'};
      vec3 amber = mix(vec3(1.0, 0.34, 0.05), vec3(1.0, 0.58, 0.17), vGem.x);
      totalEmissiveRadiance += amber*(lit*(0.10 + 0.5*below*(0.4 + h.y) + 0.35*soft*soft + 0.5*bevel) + front*(0.5 + 1.2*h.x + bevel));
      totalEmissiveRadiance += (1.0 - 0.75*min(lit, 1.0))*uHush*${(o.still ? 0.25 : o.glow ?? 1).toFixed(2)}*breath*well*(inner*1.25 + mix(sea*1.5, vec3(0.62,1.05,1.0), vGem.x)*(bevel*0.26 + soft*soft*0.12 + 0.12*(1.0 - smoothstep(0.0, 0.03, abs(split)))));
      diffuseColor.rgb = tint*mix(0.07, 0.78, vGem.x*vGem.x)*(0.6 + 0.7*h.x)*${o.still ? '0.3' : 'mix(vec3(1.0), vec3(1.0, 0.62, 0.30), min(lit, 1.0)*0.85)'};
    }`,
  });
}
