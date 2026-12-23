import * as THREE from 'three';
import { patch, type PatchOptions } from '../render/material';
import type { Assets } from './assets';
import { type Herd, lighten, rejoin, simplify } from './herd';
import { finish, perLand, type Pieces } from './land';
import { rng, smooth } from './layout';
import { instanced, type Placement } from './scatter';

export const col = (h: string) => new THREE.Color(h);

export type Pad = [number, number, number, number, number];
export interface Palette { gap: THREE.Color; deep: THREE.Color; mid: THREE.Color; top: THREE.Color; accent: THREE.Color }
export const EMBER: Palette = { gap: col('#30120f'), deep: col('#8a2c12'), mid: col('#c94a15'), top: col('#ec742a'), accent: col('#f49a3c') };
export const YELLOW: Palette = { gap: col('#33190f'), deep: col('#8a4814'), mid: col('#cf8420'), top: col('#ecae42'), accent: col('#f8d072') };

export class Builder {
  p: number[] = []; n: number[] = []; c: number[] = []; s: number[] = []; h: number[] = []; uv: number[] = []; i: number[] = [];
  v(p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color, sway: number, phase: number) {
    this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(c.r, c.g, c.b); this.s.push(sway); this.h.push(phase);
    return this.p.length / 3 - 1;
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.s, 1));
    g.setAttribute('aPhase', new THREE.Float32BufferAttribute(this.h, 1));
    if (this.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.i);
    return g;
  }
}

export const UP = new THREE.Vector3(0, 1, 0);

/** One pointed, creased leaf made of four triangles. */
export function leaf(b: Builder, at: THREE.Vector3, dir: THREE.Vector3, face: THREE.Vector3, L: number, W: number, shade: THREE.Vector3, c: THREE.Color, sway: number, ph: number) {
  const side = new THREE.Vector3().crossVectors(dir, face).normalize();
  const f = new THREE.Vector3().crossVectors(side, dir).normalize();
  const q = (l: number, w: number, up: number) => at.clone().addScaledVector(dir, l * L).addScaledVector(side, w * W).addScaledVector(f, up * W);
  const dk = c.clone().multiplyScalar(0.82), lt = c.clone().multiplyScalar(1.1);
  const nl = shade.clone().addScaledVector(side, -0.22).normalize(), nr = shade.clone().addScaledVector(side, 0.22).normalize();
  const o = b.v(q(0, 0, 0), shade, dk, sway, ph), t = b.v(q(1, 0, -0.25), shade, lt, sway, ph);
  const l1 = b.v(q(0.3, -0.5, 0.22), nl, c, sway, ph), l2 = b.v(q(0.66, -0.36, 0.1), nl, lt, sway, ph);
  const r1 = b.v(q(0.3, 0.5, 0.22), nr, dk, sway, ph), r2 = b.v(q(0.66, 0.36, 0.1), nr, c, sway, ph);
  b.i.push(o, l2, l1, o, t, l2, o, r1, r2, o, r2, t);
}

/** Breaks each pad into a crown lobe and a ring of smaller ones, leaving creases between them. */
function cluster(pads: Pad[], seed: number): Pad[] {
  const r = rng(seed), out: Pad[] = [];
  for (const [x, y, z, pr, ph] of pads) {
    out.push([x, y + ph * 0.1, z, pr * 0.8, ph * 0.88]);
    const n = pr > 1.3 ? 7 : pr > 0.9 ? 6 : 4, a0 = r() * 6.28;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * 6.28 + (r() - 0.5) * 0.5, q = pr * (0.62 + r() * 0.16), s = pr * (0.36 + r() * 0.13);
      out.push([x + Math.cos(a) * q, y + ph * (r() * 0.5 - 0.32), z + Math.sin(a) * q, s, s * 0.8]);
    }
  }
  return out;
}

/** How much leaf a ray crosses on its way out of the crown, as chord length through the lobes. */
function buried(lobes: Pad[], p: THREE.Vector3, d: THREE.Vector3): number {
  let sum = 0;
  for (const [x, y, z, pr, ph] of lobes) {
    const ox = (p.x - x) / pr, oy = (p.y - y) / ph, oz = (p.z - z) / pr, dx = d.x / pr, dy = d.y / ph, dz = d.z / pr;
    const a = dx * dx + dy * dy + dz * dz, b = ox * dx + oy * dy + oz * dz, c = ox * ox + oy * oy + oz * oz - 0.8, q = b * b - a * c;
    if (q > 0) sum += Math.max(0, (-b + Math.sqrt(q)) / a - Math.max(0, (-b - Math.sqrt(q)) / a));
  }
  return sum;
}

/** Directions sampled for baked sky light: straight up plus a tilted ring. */
const SKY = [new THREE.Vector3(0, 1, 0), ...[0, 1, 2, 3, 4].map((i) => new THREE.Vector3(Math.cos(i * 1.257), 0.9, Math.sin(i * 1.257)).normalize())];

/**
 * A crown of leaf sprays. Each spray is one bent card carrying about 35 painted leaves (see tools/textures/make_leaves.py),
 * coloured by how much sky reaches it, so creases between clumps fall to near black.
 */
export const canopy = (pads: Pad[], pal: Palette, seed: number, density: number, size: number): THREE.BufferGeometry => finish(crown(pads, pal, seed, density, size));
/** The same in pieces. Whole trees take long enough to be felt, so maps grow them this way. */
export function* crown(pads: Pad[], pal: Palette, seed: number, density: number, size: number): Pieces<THREE.BufferGeometry> {
  const b = new Builder(), r = rng(seed), lobes = cluster(pads, seed), core: number[] = [];
  const at = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), dir = new THREE.Vector3(), side = new THREE.Vector3(), c = new THREE.Color();
  // solid dark hearts stop light leaking through; they sit well inside the leaves
  for (const [px, py, pz, pr, ph] of pads) {
    const ico = new THREE.IcosahedronGeometry(1, 1), ip = ico.getAttribute('position');
    for (let i = 0; i < ip.count; i++) {
      d.set(ip.getX(i), ip.getY(i), ip.getZ(i));
      core.push(b.v(at.set(px + d.x * pr * 0.62, py - ph * 0.08 + d.y * ph * 0.5, pz + d.z * pr * 0.62), d, pal.gap, 0.3, 0));
      b.uv.push(8 / 1024, 1 - 8 / 1024);
    }
  }
  const cards: { i: number[]; out: number }[] = [];
  for (const [px, py, pz, pr, ph] of lobes) {
    const skin = Math.round(pr * (pr + ph) * density), count = Math.round(skin * 1.4), hue = (r() - 0.5) * 0.24;
    for (let i = 0; i < count; i++) {
      if (i % 60 === 0) yield;
      const y = 1 - 1.55 * r(), a = r() * Math.PI * 2, s = Math.sqrt(Math.max(0, 1 - y * y));
      d.set(Math.cos(a) * s, y, Math.sin(a) * s);
      // the extra sprays sit deeper, so gaps open onto shaded leaves and not a bare surface
      const rad = i < skin ? 0.74 + 0.28 * r() : 0.5 + 0.2 * r(), flat = smooth(0.55, 0.95, y);
      at.set(px + d.x * pr * rad, py + d.y * ph * rad, pz + d.z * pr * rad);
      n.set(d.x / pr, d.y / ph, d.z / pr).normalize();
      // sprays shingle outward and droop, like tiles down a roof
      dir.set(d.x + (r() - 0.5) * (0.9 + flat), (-0.28 + (r() - 0.5) * 0.5) * (1 - flat) - 0.25 * (1 - y), d.z + (r() - 0.5) * (0.9 + flat));
      dir.addScaledVector(n, 0.3 - 0.2 * flat - dir.dot(n)).normalize();
      const face = n.clone().add(new THREE.Vector3(r() - 0.5, r() * 0.4, r() - 0.5).multiplyScalar(0.7));
      side.crossVectors(dir, face).normalize();
      const up = new THREE.Vector3().crossVectors(side, dir).normalize();
      let sky = 0;
      for (const k of SKY) sky += Math.exp(-3.0 * buried(lobes, at, k));
      sky /= SKY.length;
      const lit = sky * (0.8 + 0.2 * y) + hue + (r() - 0.5) * 0.16;
      c.copy(pal.gap).lerp(pal.deep, smooth(0.0, 0.24, lit)).lerp(pal.mid, smooth(0.16, 0.52, lit)).lerp(pal.top, smooth(0.5, 0.95, lit));
      if (i >= skin) c.multiplyScalar(0.62);
      if (r() < 0.05) c.lerp(pal.accent, 0.6 * smooth(0.3, 0.6, lit));
      const L = size * (0.8 + r() * 0.45), W = L * (r() < 0.5 ? -0.5 : 0.5), sway = 0.4 + r() * 0.4, ph0 = r() * 6.28;
      const cell = Math.floor(r() * 4), u0 = (cell % 2) * 0.5, v0 = (cell >> 1) * 0.5;
      const shade = n.clone().lerp(UP, 0.2).addScaledVector(up, 0.3).normalize(), row: number[] = [];
      // rows: distance along the spray, bend, half width. The card narrows with the painted spray to save empty pixels
      for (const [t, lift, wide] of [[0, -0.02, 0.95], [0.62, 0.1, 1], [1, -0.08, 0.32]]) {
        const m = at.clone().addScaledVector(dir, (t - 0.42) * L).addScaledVector(up, lift * L), dark = c.clone().multiplyScalar(0.78 + 0.26 * t);
        for (const q of [-1, 1]) {
          row.push(b.v(m.clone().addScaledVector(side, q * wide * W), shade, dark, sway * (0.5 + 0.5 * t), ph0));
          b.uv.push(u0 + 0.25 + q * wide * 0.244, v0 + 0.012 + t * 0.476);
        }
      }
      const [p0, p1, p2, p3, p4, p5] = row;
      cards.push({ i: [p0, p1, p2, p2, p1, p3, p2, p3, p4, p4, p3, p5], out: sky });
    }
  }
  yield;
  // a random share of the sprays casts the shadow; inside each share the outermost draw first and hide the rest
  for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
  const cast = Math.round(cards.length * 0.4), outer = (p: { out: number }, q: { out: number }) => q.out - p.out;
  const order = [...cards.slice(0, cast).sort(outer), ...cards.slice(cast).sort(outer)];
  b.i = [...core, ...order.flatMap((k) => k.i)];
  const g = b.geo();
  g.userData.shadowCount = core.length + cast * 12;
  return g;
}

export function tuft(seed: number, blades: number, h: number, w: number, spread: number): THREE.BufferGeometry {
  const b = new Builder(), r = rng(seed), plain: number[] = [], root = new THREE.Color(0.62, 0.58, 0.58), white = new THREE.Color(1.25, 1.2, 1.1), n = new THREE.Vector3();
  for (let i = 0; i < blades; i++) {
    const a = r() * 6.28, q = Math.sqrt(r()) * spread, ox = Math.cos(a) * q, oz = Math.sin(a) * q;
    const la = a + (r() - 0.5) * 1.6, lean = 0.12 + r() * 0.42, hh = h * (0.55 + r() * 0.6), ph = r() * 6.28, fa = r() * 3.14;
    const sx = Math.cos(fa) * w, sz = Math.sin(fa) * w;
    const ring: number[][] = [];
    for (let k = 0; k <= 2; k++) {
      const t = k / 2.6, off = lean * hh * t * t * 1.9, c = root.clone().lerp(white, t), ww = (1 - t * 0.55) * 0.5;
      n.set(Math.cos(la) * 0.35, 1, Math.sin(la) * 0.35).normalize();
      const cx = ox + Math.cos(la) * off, cz = oz + Math.sin(la) * off;
      ring.push([b.v(new THREE.Vector3(cx - sx * ww, hh * t, cz - sz * ww), n, c, t, ph), b.v(new THREE.Vector3(cx + sx * ww, hh * t, cz + sz * ww), n, c, t, ph)]);
    }
    const tip = b.v(new THREE.Vector3(ox + Math.cos(la) * lean * hh * 1.9, hh * 0.98, oz + Math.sin(la) * lean * hh * 1.9), n, white, 1, ph);
    const quad = (p: number[], q: number[]) => [p[0], p[1], q[0], q[0], p[1], q[1]], top = [ring[2][0], ring[2][1], tip];
    b.i.push(...quad(ring[0], ring[1]), ...quad(ring[1], ring[2]), ...top);
    // the same blade with one bend instead of two: placed and widened so that it covers what the full one covers
    const u = 0.55, bow = lean * hh * 1.9 * (u * u - 0.04), mx = ox + Math.cos(la) * bow, mz = oz + Math.sin(la) * bow, mc = root.clone().lerp(white, u);
    const mid = [-0.4, 0.4].map((q) => b.v(new THREE.Vector3(mx + sx * q, hh * u, mz + sz * q), n, mc, u, ph));
    plain.push(...quad(ring[0], mid), mid[0], mid[1], tip);
  }
  const g = b.geo();
  lighten(g, [{ geo: rejoin(g, new THREE.Uint16BufferAttribute(plain, 1)), off: 0.008 }]);
  return g;
}

/** Goldenrod style stalks: thin stems topped with a spray of tiny petals. */
export function flower(seed: number): THREE.BufferGeometry {
  const b = new Builder(), r = rng(seed), stem = col('#8a6a34');
  for (let i = 0; i < 4; i++) {
    const a = r() * 6.28, ox = Math.cos(a) * 0.12, oz = Math.sin(a) * 0.12, h = 0.65 + r() * 0.45, lx = Math.cos(a) * 0.16, lz = Math.sin(a) * 0.16, ph = r() * 6;
    const n = new THREE.Vector3(0, 1, 0), w = 0.014;
    const q = [b.v(new THREE.Vector3(ox - w, 0, oz), n, stem, 0, ph), b.v(new THREE.Vector3(ox + w, 0, oz), n, stem, 0, ph), b.v(new THREE.Vector3(ox + lx, h, oz + lz), n, stem, 1, ph)];
    b.i.push(q[0], q[1], q[2]);
    for (let k = 0; k < 13; k++) {
      const t = 0.5 + 0.5 * (k / 13), s = (1.1 - t) * 0.22 + 0.02, a2 = r() * 6.28;
      const at = new THREE.Vector3(ox + lx * t + Math.cos(a2) * s, h * t, oz + lz * t + Math.sin(a2) * s);
      const c = YELLOW.mid.clone().lerp(YELLOW.accent, r());
      leaf(b, at, new THREE.Vector3(Math.cos(a2), 0.5, Math.sin(a2)).normalize(), new THREE.Vector3(0, 1, 0.2).normalize(), 0.085, 0.07, n, c, t, ph);
    }
  }
  return b.geo();
}

/** Random order lets slower machines draw a fraction of each patch without visible gaps. */
export function shuffle<T>(a: T[], r: () => number): T[] {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
let grass: Herd[] = [];
perLand(() => grass, (v) => { grass = v; }, () => []);
let grassKept = 1, plainBlades = false;
/** Marks grass that slower machines may draw less of. */
export function tagged(g: THREE.Group) {
  const herd = g.userData.herd as Herd | undefined;
  if (!herd) return g;
  grass.push(herd);
  herd.thin(grassKept, plainBlades);
  for (const m of herd.meshes) m.renderOrder = 1;
  return g;
}
/** Sets the share of grass that is drawn, 0 to 1, and whether its blades are always the simple ones. */
export const keepGrass = (keep: number, plain: boolean) => {
  grassKept = keep; plainBlades = plain;
  simplify(plain); // the levels that simplify grass simplify distant models too
  for (const h of grass) h.thin(keep, plain);
};
/** The same for the land the hero has just come to, which may have been built or left under other settings. */
export const settleGrass = () => { for (const h of grass) h.thin(grassKept, plainBlades); };

// normals are authored for soft shading over whole clumps, so back faces must not flip them
/** `map` replaces how the texture is read; `tint` runs once the vertex paint has been applied. */
export const softNormals = (m: THREE.MeshStandardMaterial, map = '', tint = '') => {
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (s, q) => {
    base.call(m, s, q);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    if (map) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', map);
    if (tint) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${tint}`);
  };
  return m;
};

export const petalMaterial = (more: PatchOptions = {}) => softNormals(patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: THREE.DoubleSide }), { wind: 'leaf', translucent: 0.34, ...more }));

// alpha is a distance field: coverage gives each tiny leaf an antialiased edge without sorting
export const leafMaterial = (A: Assets, more: PatchOptions = {}) => softNormals(patch(new THREE.MeshStandardMaterial({ map: A.leaves, vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true }), {
  wind: 'leaf', translucent: 0.3, keep: 'fract(vKeep + textureLod(map, vMapUv, 0.0).g)', ...more,
}), /* glsl */ `
  vec4 spray = texture2D(map, vMapUv);
  diffuseColor.a = spray.a;
  // painted light, deeper red low in the spray, and a slight hue drift from leaf to leaf
  float tone = spray.r*1.55 * mix(0.62, 1.08, spray.b);
  diffuseColor.rgb *= tone * mix(vec3(1.0, 0.72, 0.6), vec3(1.0), smoothstep(0.2, 0.75, tone)) * mix(vec3(0.94, 0.84, 0.8), vec3(1.05, 1.08, 1.06), spray.g);`);

export const grassMaterial = (more: PatchOptions = {}) => softNormals(patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), { wind: 'grass', translucent: 0.2, ...more }));

/** Tree crowns from `canopy`, standing at `at`. They cast a shadow with only as many leaves as it takes to look full. */
export function crowns(crown: THREE.BufferGeometry, mat: THREE.Material, at: Placement[]): THREE.Group {
  const group = instanced(crown, mat, at, { cell: 24 });
  for (const m of group.children) {
    m.onBeforeShadow = () => crown.setDrawRange(0, crown.userData.shadowCount);
    m.onAfterShadow = () => crown.setDrawRange(0, Infinity);
  }
  return group;
}
