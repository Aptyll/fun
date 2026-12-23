import * as THREE from 'three';
import { patch } from '../render/material';
import type { Assets } from './assets';
import { block, edgeDist, fbm2, heightAt, noise2, pathDist, rng, smooth } from './layout';
import { CRACKS } from './paving';
import { instanced, place, type Placement } from './scatter';

const col = (h: string) => new THREE.Color(h);

type Pad = [number, number, number, number, number];
interface Palette { gap: THREE.Color; deep: THREE.Color; mid: THREE.Color; top: THREE.Color; accent: THREE.Color }
const EMBER: Palette = { gap: col('#30120f'), deep: col('#8a2c12'), mid: col('#c94a15'), top: col('#ec742a'), accent: col('#f49a3c') };
const YELLOW: Palette = { gap: col('#33190f'), deep: col('#8a4814'), mid: col('#cf8420'), top: col('#ecae42'), accent: col('#f8d072') };

class Builder {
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

const UP = new THREE.Vector3(0, 1, 0);

/** One pointed, creased leaf made of four triangles. */
function leaf(b: Builder, at: THREE.Vector3, dir: THREE.Vector3, face: THREE.Vector3, L: number, W: number, shade: THREE.Vector3, c: THREE.Color, sway: number, ph: number) {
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
function canopy(pads: Pad[], pal: Palette, seed: number, density: number, size: number): THREE.BufferGeometry {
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
  // a random share of the sprays casts the shadow; inside each share the outermost draw first and hide the rest
  for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
  const cast = Math.round(cards.length * 0.4), outer = (p: { out: number }, q: { out: number }) => q.out - p.out;
  const order = [...cards.slice(0, cast).sort(outer), ...cards.slice(cast).sort(outer)];
  b.i = [...core, ...order.flatMap((k) => k.i)];
  const g = b.geo();
  g.userData.shadowCount = core.length + cast * 12;
  return g;
}

function tuft(seed: number, blades: number, h: number, w: number, spread: number): THREE.BufferGeometry {
  const b = new Builder(), r = rng(seed), root = new THREE.Color(0.62, 0.58, 0.58), white = new THREE.Color(1.25, 1.2, 1.1), n = new THREE.Vector3();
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
    for (let k = 0; k < 2; k++) b.i.push(ring[k][0], ring[k][1], ring[k + 1][0], ring[k + 1][0], ring[k][1], ring[k + 1][1]);
    b.i.push(ring[2][0], ring[2][1], tip);
  }
  return b.geo();
}

/** Goldenrod style stalks: thin stems topped with a spray of tiny petals. */
function flower(seed: number): THREE.BufferGeometry {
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

export interface TreeSpot { k: 'treeA' | 'treeB' | 'treeC'; x: number; z: number; s: number; ry: number; y?: number; yellow?: boolean }
export const TREES: TreeSpot[] = [
  // framing trees around the teleporter clearing
  { k: 'treeA', x: -5.8, z: -5.6, s: 1.0, ry: 0.4 },
  { k: 'treeB', x: -0.6, z: 9.6, s: 0.9, ry: 2.2 }, { k: 'treeA', x: 5.2, z: 12.2, s: 0.86, ry: 1.2 }, { k: 'treeB', x: -7.5, z: 12.4, s: 0.95, ry: 4.4 },
  { k: 'treeB', x: -11.8, z: -11.2, s: 1.05, ry: 5.2, yellow: true }, { k: 'treeC', x: -1.6, z: -10.6, s: 1.1, ry: 0.2, yellow: true },
  // along the road west
  { k: 'treeA', x: -19, z: -3.6, s: 0.95, ry: 3.4 }, { k: 'treeB', x: -22.8, z: 12.4, s: 1.0, ry: 0.9 }, { k: 'treeC', x: -14.6, z: 9.8, s: 1.1, ry: 1.7, yellow: true },
  { k: 'treeA', x: -30, z: 14.6, s: 1.05, ry: 2.6 }, { k: 'treeB', x: -39, z: 14, s: 1.0, ry: 5.6 }, { k: 'treeB', x: -25.4, z: -5.4, s: 0.9, ry: 1.3 },
  { k: 'treeA', x: -40.5, z: -9.2, s: 1.1, ry: 0.3 }, { k: 'treeB', x: -49, z: -10, s: 1.0, ry: 2.2, yellow: true }, { k: 'treeA', x: -51.4, z: 2, s: 0.9, ry: 4.1 },
  { k: 'treeC', x: -45, z: 0.4, s: 1.2, ry: 0.7 }, { k: 'treeB', x: -50, z: 16.2, s: 1.1, ry: 3.7 }, { k: 'treeC', x: -34, z: -13.4, s: 1.2, ry: 1.9 },
  // along the rims
  { k: 'treeB', x: -20, z: -16.4, s: 0.9, ry: 1.1 }, { k: 'treeC', x: -7.2, z: 17.8, s: 1.2, ry: 0 }, { k: 'treeB', x: -16, z: 17.6, s: 0.95, ry: 2.9 },
];

/** Loose leaves lying on stone and soil, thickest under the canopies. */
function litter(): THREE.Group {
  const b = new Builder();
  leaf(b, new THREE.Vector3(-0.5, 0, 0), new THREE.Vector3(1, 0, 0), UP, 1, 0.6, UP, new THREE.Color(1, 1, 1), 0, 0);
  const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }));
  const r = rng(333), out: Placement[] = [];
  for (let i = 0; i < 15000; i++) {
    const near = r() < 0.6, t = TREES[Math.floor(r() * TREES.length)], a = r() * 6.28, q = Math.pow(r(), 0.7) * 5.5;
    const x = near ? t.x + Math.cos(a) * q : -61 + r() * 74, z = near ? t.z + Math.sin(a) * q : -24 + r() * 46, p = pathDist(x, z);
    if (edgeDist(x, z) < 0.3 || (!near && r() > (p < 0.6 ? 0.75 : 0.3))) continue;
    // drifts gather along the paving edges
    if (p < -1.2 && r() < 0.55) continue;
    const c = EMBER.deep.clone().lerp(near && t.yellow ? YELLOW.top : EMBER.top, r()).multiplyScalar(0.7 + r() * 0.4);
    out.push({ m: place(x, heightAt(x, z) + (p < 0 ? 0.10 : 0.05) + r() * 0.02, z, r() * 6.28, 0.13 + r() * 0.11, (r() - 0.5) * 0.6, (r() - 0.5) * 0.6), c });
  }
  return instanced(b.geo(), mat, out, { cast: false });
}

/** Random order lets slower machines draw a fraction of each tile without visible gaps. */
function shuffle<T>(a: T[], r: () => number): T[] {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const grassTiles: THREE.InstancedMesh[] = [];
function tagged(g: THREE.Group) { grassTiles.push(...(g.children as THREE.InstancedMesh[])); return g; }
export const thinGrass = (keep: number) => grassTiles.forEach((m) => { m.count = Math.ceil(m.count * keep); });

export function buildFoliage(A: Assets): THREE.Group {
  const root = new THREE.Group();
  // normals are authored for soft shading over whole clumps, so back faces must not flip them
  const softNormals = (m: THREE.MeshStandardMaterial, map = '') => {
    const base = m.onBeforeCompile;
    m.onBeforeCompile = (s, q) => {
      base.call(m, s, q);
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
      if (map) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', map);
    };
    return m;
  };
  const petalMat = softNormals(patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: THREE.DoubleSide }), { wind: 'leaf', translucent: 0.34 }));
  // alpha is a distance field: coverage gives each tiny leaf an antialiased edge without sorting
  const leafMat = softNormals(patch(new THREE.MeshStandardMaterial({ map: A.leaves, vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true }), {
    wind: 'leaf', translucent: 0.3, keep: 'fract(vKeep + textureLod(map, vMapUv, 0.0).g)',
  }), /* glsl */ `
    vec4 spray = texture2D(map, vMapUv);
    diffuseColor.a = spray.a;
    // painted light, deeper red low in the spray, and a slight hue drift from leaf to leaf
    float tone = spray.r*1.55 * mix(0.62, 1.08, spray.b);
    diffuseColor.rgb *= tone * mix(vec3(1.0, 0.72, 0.6), vec3(1.0), smoothstep(0.2, 0.75, tone)) * mix(vec3(0.94, 0.84, 0.8), vec3(1.05, 1.08, 1.06), spray.g);`);

  for (const k of ['treeA', 'treeB', 'treeC'] as const) {
    const spots = TREES.filter((t) => t.k === k);
    const at = (t: TreeSpot): Placement => ({ m: place(t.x, (t.y ?? heightAt(t.x, t.z)) - 0.05, t.z, t.ry, t.s) });
    root.add(instanced(A.trees.geo[k], A.trees.mat, spots.map(at), { cell: 24 }));
    for (const y of [false, true]) {
      const list = spots.filter((t) => !!t.yellow === y).map(at);
      if (!list.length) continue;
      const crown = canopy(A.pads[k], y ? YELLOW : EMBER, 11, 40, 0.62), group = instanced(crown, leafMat, list, { cell: 24 });
      for (const m of group.children) {
        m.onBeforeShadow = () => crown.setDrawRange(0, crown.userData.shadowCount);
        m.onAfterShadow = () => crown.setDrawRange(0, Infinity);
      }
      root.add(group);
    }
    for (const t of spots) block(t.x, t.z, (k === 'treeA' ? 1.15 : k === 'treeB' ? 0.85 : 0.6) * t.s);
  }

  root.add(litter());

  // low yellow shrubs hug the path and the drop
  const r = rng(900), shrubs: Placement[][] = [[], [], []];
  const shrubGeo = [
    canopy([[0, 0.18, 0, 0.75, 0.38], [0.6, 0.12, 0.25, 0.5, 0.3], [-0.5, 0.14, 0.3, 0.52, 0.3]], YELLOW, 21, 42, 0.52),
    canopy([[0, 0.2, 0, 0.6, 0.42], [0.45, 0.1, -0.3, 0.42, 0.28]], YELLOW, 22, 42, 0.5),
    canopy([[0, 0.25, 0, 0.62, 0.5], [-0.5, 0.15, 0.1, 0.45, 0.34], [0.4, 0.15, 0.35, 0.4, 0.3]], EMBER, 23, 42, 0.54),
  ];
  for (let i = 0; i < 6000; i++) {
    const x = -62 + r() * 76, z = -25 + r() * 49, e = edgeDist(x, z), p = pathDist(x, z);
    if (e < 0.7 || p < 0.45) continue;
    const want = smooth(0.56, 0.74, fbm2(x * 0.3, z * 0.3, 55)) * 0.55 + smooth(2.4, 0.6, e) * 0.12 + smooth(2.0, 0.5, p) * 0.10;
    if (r() > want * 0.62) continue;
    shrubs[r() < 0.45 ? 0 : r() < 0.72 ? 1 : 2].push({ m: place(x, heightAt(x, z) - 0.05, z, r() * 6.28, 0.75 + r() * 0.6) });
  }
  for (const [x, z, s, k] of [[4.6, 2.6, 1.25, 0], [5.8, 1.7, 1.1, 1], [3.2, 3.8, 1.3, 0], [2.0, 4.6, 1.1, 1], [6.6, 3.0, 1.0, 0], [0.9, -3.9, 1.1, 0], [2.4, -4.6, 1.0, 1], [-1.0, -3.4, 0.9, 1]] as const)
    shrubs[k].push({ m: place(x, heightAt(x, z) - 0.05, z, x * 7, s) });
  shrubGeo.forEach((g, i) => root.add(instanced(g, leafMat, shrubs[i])));

  // grass
  const grassMat = softNormals(patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), { wind: 'grass', translucent: 0.2 }));
  const geos = [tuft(1, 9, 0.5, 0.05, 0.24), tuft(2, 8, 0.72, 0.045, 0.2), tuft(3, 10, 0.34, 0.05, 0.28)], lists: Placement[][] = [[], [], []];
  const fl: Placement[] = [], flG = flower(5);
  const c1 = col('#ab8248'), c2 = col('#96683a'), c3 = col('#c9a866'), c4 = col('#6f5a40');
  for (let x = -62; x < 15; x += 0.27) for (let z = -25; z < 23; z += 0.27) {
    const wx = x + (r() - 0.5) * 0.3, wz = z + (r() - 0.5) * 0.3, e = edgeDist(wx, wz);
    if (e < 0.25) continue;
    const p = pathDist(wx, wz), n = fbm2(wx * 0.35, wz * 0.35, 61);
    const dens = smooth(-0.7, 1.3, p + (n - 0.5) * 2.2) * (0.42 + 0.75 * smooth(0.36, 0.6, n));
    if (r() > dens) continue;
    const tall = smooth(0.8, 3.2, p) * smooth(0.4, 0.62, n), k = r() < tall * 0.8 ? 1 : r() < 0.45 ? 2 : 0;
    const v = fbm2(wx * 0.2, wz * 0.2, 71), c = c1.clone().lerp(c2, smooth(0.45, 0.65, v)).lerp(c3, smooth(0.5, 0.3, v) * 0.8).lerp(c4, r() * 0.3).multiplyScalar(0.85 + r() * 0.3);
    lists[k].push({ m: place(wx, heightAt(wx, wz) - 0.03, wz, r() * 6.28, 0.8 + r() * 0.55), c });
    if (r() < 0.05 * smooth(0.5, 0.7, noise2(wx * 0.4, wz * 0.4, 81)) + 0.004 * tall) fl.push({ m: place(wx, heightAt(wx, wz), wz, r() * 6.28, 0.8 + r() * 0.5) });
  }
  // sprigs rooted in the paving joints
  const sprig: Placement[] = CRACKS.map(([x, z, s]) => {
    const c = c2.clone().lerp(c3, r() * 0.7).lerp(c4, r() * 0.4).multiplyScalar(0.8 + r() * 0.3);
    return { m: place(x, heightAt(x, z), z, r() * 6.28, s), c };
  });
  root.add(tagged(instanced(tuft(4, 7, 0.24, 0.032, 0.09), grassMat, shuffle(sprig, r), { cell: 12, cast: false })));
  geos.forEach((g, i) => root.add(tagged(instanced(g, grassMat, shuffle(lists[i], r), { cell: 12, cast: false }))));
  root.add(instanced(flG, petalMat, fl, { cast: false }));
  return root;
}
