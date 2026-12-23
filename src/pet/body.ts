// The lantern owlet's shape, built in code, so it adds nothing to the download. It faces +z with its feet at y = 0 and is about 1 high, wings spread; the rig folds them.
// Its back is what the camera sees most, so everything a food changes sits on crest, wings and tail.
import * as THREE from 'three';
import { smooth } from '../world/layout';
import { type Joint, PART, Sculpt } from '../wildlife/bodies';
import type { PetLook, Stage, Treat } from './plan';

const C = (h: string) => new THREE.Color(h);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** One more part for the rig: eyes, which close. */
export const EYE = 5;

/** Colours a food gives: feathers, their tips, a small accent, and the glass. No pink (the Glare) and no blue or violet (loot and magic). */
interface Tint { feather: THREE.Color; tip: THREE.Color; accent: THREE.Color; back: THREE.Color; glass: THREE.Color }
const tint = (feather: string, tip: string, accent: string, back: string, glass: string): Tint => ({ feather: C(feather), tip: C(tip), accent: C(accent), back: C(back), glass: C(glass) });
export const TINTS: Record<Treat, Tint> = {
  apple: tint('#e8842c', '#b83a14', '#f7c050', '#a8683c', '#ff8a1c'),
  berry: tint('#f3f7fa', '#b4cbd6', '#ffffff', '#b9b4ae', '#dfeef0'),
  lily: tint('#fbf0dc', '#8fb46a', '#f6d878', '#a79a72', '#ffe2a8'),
  date: tint('#ecae70', '#94481f', '#fbe0b0', '#b8773f', '#ff9a30'),
  honey: tint('#f5b944', '#8fe0b4', '#d8fbe0', '#a97f45', '#ffb52e'),
};
const CREAM = C('#f7e8cd'), BROWN = C('#8a5c3a'), BRASS = C('#c08a3a'), DARK = C('#140d0c'), IRIS = C('#d98a1e'), WHITE = C('#ffffff'), BEAK = C('#d9963a');

/** Size on the ground in metres, and how much of head, wings, tail and crest each stage has. Growing changes proportions more than size. */
export const GROWTH: Record<Stage, { size: number; head: number; body: number; wing: number; tail: number; crest: number }> = {
  0: { size: 0.56, head: 1.16, body: 0.86, wing: 0.42, tail: 0.18, crest: 0.34 },
  1: { size: 0.65, head: 1.04, body: 0.95, wing: 0.92, tail: 0.50, crest: 0.62 },
  2: { size: 0.76, head: 0.94, body: 1.0, wing: 1.18, tail: 1.12, crest: 1.12 },
};

const BODY: Joint = { part: PART.body, w: 0, id: 0, py: 0, pz: 0 };

/** Sculpt with three more numbers a point: how much it glows, how much it is metal, and how loosely it hangs. */
class Shape extends Sculpt {
  s: number[] = [];
  glow = 0; metal = 0; loose = 0;
  override point(p: THREE.Vector3, c: THREE.Color, j: Joint) { this.s.push(this.glow, this.metal, this.loose); return super.point(p, c, j); }

  /** One feather, leaf or petal from `at` along `dir`, its upper face towards `up`. `wide` gives its half width along it, 0 to 1. */
  blade(at: THREE.Vector3, dir: THREE.Vector3, up: THREE.Vector3, o: { long: number; wide: (t: number) => number; bend?: number; cup?: number; thick?: number; steps?: number; paint: (t: number, across: number) => THREE.Color; joint: (t: number) => Joint; loose?: number }) {
    const { long, wide, bend = 0, cup = 0.12, thick = 0.012, steps = 7, paint, joint, loose = 0 } = o, d = dir.clone().normalize(), side = V(0, 0, 0).crossVectors(up, d).normalize(), n = V(0, 0, 0).crossVectors(d, side).normalize();
    const rows: number[][][] = [];
    for (const face of [1, -1]) {
      const lid: number[][] = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, w = Math.max(0.0015, wide(t)), mid = at.clone().addScaledVector(d, long * t).addScaledVector(n, -bend * long * t * t), row: number[] = [];
        this.loose = loose * t;
        for (const x of [-1, -0.5, 0, 0.5, 1]) {
          const edge = 1 - x * x;
          row.push(this.point(mid.clone().addScaledVector(side, x * w).addScaledVector(n, -cup * w * x * x + face * thick * edge * (1 - t * 0.7)), paint(t, x), joint(t)));
        }
        lid.push(row);
      }
      rows.push(lid);
    }
    this.loose = 0;
    rows.forEach((lid, l) => { for (let i = 0; i < steps; i++) for (let k = 0; k < 4; k++) {
      const [a, b, e, f] = [lid[i][k], lid[i][k + 1], lid[i + 1][k], lid[i + 1][k + 1]];
      if (l === 0) this.i.push(a, e, b, b, e, f); else this.i.push(a, b, e, b, f, e);
    } });
  }

  /** A pointed crystal with flat faces. */
  crystal(at: THREE.Vector3, dir: THREE.Vector3, long: number, r: number, paint: (t: number, face: number) => THREE.Color, joint: (t: number) => Joint, flat = 0.5) {
    const d = dir.clone().normalize(), side = V(0, 0, 0).crossVectors(Math.abs(d.y) > 0.9 ? V(0, 0, 1) : V(0, 1, 0), d).normalize(), n = V(0, 0, 0).crossVectors(d, side), ring = (t: number, w: number) => Array.from({ length: 6 }, (_, k) => { const a = (k / 6) * 6.2832 + 0.3; return at.clone().addScaledVector(d, long * t).addScaledVector(side, Math.cos(a) * w).addScaledVector(n, Math.sin(a) * w * flat); });
    const levels: [number, number][] = [[0, r * 0.55], [0.55, r], [1, 0.001]];
    for (let l = 0; l < 2; l++) { const [ta, wa] = levels[l], [tb, wb] = levels[l + 1], A = ring(ta, wa), B = ring(tb, wb);
      for (let k = 0; k < 6; k++) { const m = (k + 1) % 6, q = [this.point(A[k], paint(ta, k), joint(ta)), this.point(A[m], paint(ta, k), joint(ta)), this.point(B[k], paint(tb, k), joint(tb)), this.point(B[m], paint(tb, k), joint(tb))]; this.i.push(q[0], q[1], q[2], q[2], q[1], q[3]); } }
  }

  done(size: number) {
    const g = this.geo([0, 0]);
    g.setAttribute('aSurf', new THREE.Float32BufferAttribute(this.s, 3));
    g.scale(size, size, size);
    const p = g.getAttribute('aPivot').array;
    for (let i = 0; i < p.length; i++) p[i] *= size;
    return g;
  }
}

// how wide a blade is along its length
const feather = (w: number) => (t: number) => w * Math.pow(Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84)), 0.6) * (1 - 0.25 * t);
const petal = (w: number) => (t: number) => w * Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.92)), 0.8);
/** Three points on each side, like an oak or maple leaf. */
const leaf = (w: number) => (t: number) => w * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)) * (0.74 + 0.42 * Math.abs(Math.sin(t * Math.PI * 3.1)));

/** Builds one look. `grey` leaves all paint off, to judge the outline alone. */
export function petBody({ stage, shape, tint: by }: PetLook, grey = false): THREE.BufferGeometry {
  const s = new Shape(), G = GROWTH[stage], T = TINTS[by], c = new THREE.Color(), hb = G.body, hh = G.head;
  const neckY = 0.60 * hb, headY = neckY + 0.17 * hh, head: Joint = { part: PART.head, w: 1, id: 0, py: neckY, pz: 0 };
  const back = BROWN.clone().lerp(T.back, 0.7), cream = CREAM.clone().lerp(T.feather, 0.12);
  const h = (x: number, y: number, z: number) => V(x * hh, headY + y * hh, z * hh);

  // body: an egg of soft feathers, open in front for the glass
  s.tube([[0, 0.05, -0.02, 0.10, 0.10], [0, 0.12, -0.03, 0.235, 0.22], [0, 0.30, -0.045, 0.30, 0.265], [0, 0.48, -0.03, 0.262, 0.235], [0, 0.62, 0, 0.205, 0.20], [0, 0.70, 0.01, 0.10, 0.10]].map(([x, y, z, w, d]) => [x, y * hb, z * hb, w * hb, d * hb] as [number, number, number, number, number]), 18, 4,
    (_, __, at) => { return c.copy(cream).lerp(back, smooth(0.10, -0.08, at.z)).multiplyScalar(0.86); }, () => BODY);
  // the coat: rows of short feathers from the tail up to the nape, each lying over the next
  const tuft = (at: THREE.Vector3, dir: THREE.Vector3, up: THREE.Vector3, long: number, wide: number, a: THREE.Color, b: THREE.Color, j: Joint, thick = 0.016) => s.blade(at, dir, up, { long, wide: (t) => wide * Math.pow(Math.sin(Math.PI * Math.min(1, 0.3 + t * 0.7)), 0.55), cup: 0.25, thick, steps: 4, bend: 0.12, paint: (t, x) => c.copy(a).lerp(b, smooth(0.35, 1, t)).multiplyScalar(1.04 - 0.14 * smooth(0.3, 0, Math.abs(x))), joint: () => j });
  const shell = (y: number): [number, number] => { const k = y / hb, w = k < 0.3 ? 0.235 + (k - 0.12) * 0.36 : 0.30 - (k - 0.3) * 0.24; return [w * hb, (w - 0.03) * hb]; };
  for (let row = 0; row < 5; row++) {
    const y = (0.16 + row * 0.115) * hb, [rx, rz] = shell(y), n = 9 - (row > 2 ? 1 : 0), light = back.clone().lerp(row > 2 ? T.feather : cream, row > 2 ? 0.45 : 0.32);
    for (let i = 0; i < n; i++) { const a = Math.PI + (((i + (row % 2) * 0.5) / (n - 0.5)) * 2 - 1) * 1.62, nx = Math.sin(a), nz = Math.cos(a); tuft(V(nx * rx * 0.97, y + 0.05 * hb, nz * rz * 0.97 - 0.035 * hb), V(nx * 0.34, -1, nz * 0.34), V(nx, 0.2, nz), 0.165 * hb, 0.066 * hb, back, light, BODY); }
  }
  // and a pale bib over the top of the glass
  for (let i = 0; i < 9; i++) { const a = ((i / 8) * 2 - 1) * 1.25, nx = Math.sin(a), nz = Math.cos(a); tuft(V(nx * 0.185 * hb, 0.625 * hb, nz * 0.175 * hb), V(nx * 0.75, -1, nz * 0.75), V(nx, 0.6, nz), 0.15 * hb, 0.062 * hb, cream, WHITE, BODY); }

  // the glass: big enough to wrap round the sides, so its glow shows from above and behind
  const gy = 0.31 * hb, gz = 0.045 * hb, gr = 0.292 * hb;
  s.glow = 1;
  s.tube([-1, -0.86, -0.5, 0, 0.5, 0.86, 1].map((k) => [0, gy + k * gr * 0.94, gz, Math.max(0.01, Math.sqrt(1 - k * k * 0.985)) * gr * 1.06, Math.max(0.01, Math.sqrt(1 - k * k * 0.985)) * gr] as [number, number, number, number, number]), 20, 3, (_, __, at) => c.copy(T.glass).multiplyScalar(0.55 + 0.45 * smooth(gr * 1.15, 0, Math.hypot(at.x, at.y - gy + gr * 0.3))), () => BODY);
  s.glow = 0;
  // brass: ribs over the glass, and a band above and below
  s.metal = 1;
  const rib = (a: number) => { const line = Array.from({ length: 9 }, (_, i) => { const u = -1.12 + (i / 8) * 2.24, q = Math.cos(u) * gr; return [Math.sin(a) * q * 1.09, gy + Math.sin(u) * gr * 0.98, gz + Math.cos(a) * q * 1.03, 0.0135, 0.0135] as [number, number, number, number, number]; }); s.tube(line, 6, 2, () => c.copy(BRASS), () => BODY); };
  for (const a of [-1.75, -1.05, -0.35, 0.35, 1.05, 1.75]) rib(a);
  const hoop = (y: number, r: number, zz: number, thick: number, j: Joint, sx = 1.06) => { const line = Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * 6.2832; return [Math.sin(a) * r * sx, y, zz + Math.cos(a) * r, thick, thick] as [number, number, number, number, number]; }); s.tube(line, 6, 1, () => c.copy(BRASS), () => j); };
  hoop(gy + gr * 0.87, gr * 0.54, gz, 0.02, BODY); hoop(gy - gr * 0.84, gr * 0.60, gz, 0.024, BODY);
  s.metal = 0;

  // head: round, with a pale face like a barn owl's
  s.tube([[0, -0.21, 0, 0.12, 0.11], [0, -0.13, 0.005, 0.265, 0.225], [0, 0.0, 0.01, 0.312, 0.258], [0, 0.12, 0.0, 0.272, 0.228], [0, 0.205, -0.01, 0.15, 0.13], [0, 0.23, -0.01, 0.03, 0.03]].map(([x, y, z, w, d]) => [x, headY + y * hh, z * hh, w * hh, d * hh] as [number, number, number, number, number]), 20, 4,
    (_, __, at) => { const y = (at.y - headY) / hh, x = Math.abs(at.x / hh), z = at.z / hh, disc = smooth(0.0, 0.10, z) * smooth(0.19, 0.145, Math.hypot(x - 0.112, y * 0.92 + 0.012)), rim = smooth(0.0, 0.10, z) * smooth(0.235, 0.195, Math.hypot(x - 0.112, y * 0.92 + 0.012)); return c.copy(back).lerp(T.feather, 0.18).multiplyScalar(0.92).lerp(DARK, rim * 0.34).lerp(cream, Math.max(disc, smooth(-0.08, -0.17, y) * smooth(-0.1, 0.1, z))).lerp(WHITE, disc * 0.4); }, () => head);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) { // the back of the head
    const y = (-0.02 + row * 0.085) * hh, a = Math.PI + (((i + (row % 2) * 0.5) / 8.5) * 2 - 1) * 1.72, w = [0.305, 0.285, 0.225][row] * hh, nx = Math.sin(a), nz = Math.cos(a);
    tuft(V(nx * w, headY + y + 0.03 * hh, nz * w * 0.84), V(nx * 0.3, -1, nz * 0.3), V(nx, 0.3, nz), 0.15 * hh, 0.066 * hh, back.clone().lerp(T.feather, 0.18), back.clone().lerp(T.feather, 0.55), head);
  }
  for (const x of [1, -1]) { // small tufts over the eyes give it a face from the side, too
    tuft(h(x * 0.17, 0.15, 0.10), V(x * 0.95, 0.75, -0.25), V(-x * 0.4, 0.5, 0.8), 0.17 * hh, 0.05 * hh, back, T.feather, head, 0.022);
  }
  for (const x of [1, -1]) {
    const e = h(x * 0.122, 0.0, 0.208), eye: Joint = { part: EYE, w: 1, id: x, py: e.y, pz: e.z }, r = 0.102 * hh;
    s.tube([[e.x, e.y, e.z - r * 0.6, r * 0.7, r * 0.7], [e.x, e.y, e.z, r, r], [e.x, e.y, e.z + r * 0.42, r * 0.84, r * 0.84], [e.x, e.y, e.z + r * 0.62, r * 0.2, r * 0.2]], 14, 2, (_, __, at) => { const q = Math.hypot(at.x - e.x, at.y - e.y) / r; return c.copy(DARK).lerp(IRIS, smooth(0.74, 0.84, q)).lerp(DARK, smooth(0.93, 1, q)); }, () => eye);
    s.glow = 0.5;
    s.ball([e.x - 0.03 * hh, e.y + 0.042 * hh, e.z + r * 0.50], 0.027 * hh, WHITE, eye);
    s.glow = 0;
    // feet, tucked away in flight
    for (const k of [-1, 0, 1]) s.tube([[x * 0.10, 0.05, 0.04, 0.02, 0.02], [x * 0.10 + k * 0.035, 0.016, 0.12, 0.022, 0.018], [x * 0.10 + k * 0.05, 0.012, 0.19, 0.012, 0.01]], 5, 2, () => c.copy(BEAK), () => ({ part: PART.leg, w: 1, id: x, py: 0.10, pz: 0 }));
  }
  s.tube([[0, 0.0, 0.245, 0.03, 0.02], [0, -0.03, 0.275, 0.034, 0.028], [0, -0.085, 0.278, 0.008, 0.008]].map(([x, y, z, w, d]) => [x, headY + y * hh, z * hh, w * hh, d * hh] as [number, number, number, number, number]), 8, 3, () => c.copy(BEAK), () => head);

  // the brass cap of a lantern, with its ring
  s.metal = 1;
  const cap = h(0, 0.20, -0.01), k = 0.78 * hh;
  s.tube([[0, cap.y - 0.02 * k, cap.z, 0.200 * k, 0.188 * k], [0, cap.y + 0.012 * k, cap.z, 0.206 * k, 0.194 * k], [0, cap.y + 0.03 * k, cap.z, 0.150 * k, 0.142 * k], [0, cap.y + 0.085 * k, cap.z, 0.065 * k, 0.062 * k], [0, cap.y + 0.105 * k, cap.z, 0.052 * k, 0.05 * k], [0, cap.y + 0.12 * k, cap.z, 0.01, 0.01]], 16, 2, (t) => c.copy(BRASS).multiplyScalar(t < 0.3 ? 0.42 : 1), () => head);
  s.tube(Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * 6.2832; return [Math.sin(a) * 0.075 * k, cap.y + 0.185 * k - Math.cos(a) * 0.075 * k, cap.z, 0.017 * k, 0.017 * k] as [number, number, number, number, number]; }), 6, 1, () => c.copy(BRASS), () => head);
  s.metal = 0;

  // --- what the food makes of it

  const along = (a: THREE.Color, b: THREE.Color, from = 0.45) => (t: number, x: number) => c.copy(a).lerp(b, smooth(from, 1, t)).multiplyScalar(1.05 - 0.16 * smooth(0.25, 0, Math.abs(x)));
  const pale = T.feather.clone().lerp(cream, 0.45), tailJ = (py: number, pz: number) => (t: number): Joint => ({ part: PART.tail, w: t, id: 0, py, pz });
  const ty = 0.17 * hb, tz = -0.20 * hb, tailAt = V(0, ty, tz), K = G.crest, L = G.tail;
  /** A fan of `n` blades behind the body. `lift`: how steeply it stands. */
  const fan = (n: number, spread: number, lift: number, one: (at: THREE.Vector3, dir: THREE.Vector3, up: THREE.Vector3, u: number, i: number) => void) => {
    for (let i = 0; i < n; i++) { const u = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, a = u * spread, dir = V(Math.sin(a), lift - Math.abs(u) * 0.06, -Math.cos(a)); one(tailAt.clone().add(V(u * 0.06, Math.abs(u) * 0.012 - i * 0.002, 0)), dir, V(0, 1, 0.25), u, i); }
  };

  if (shape === 'apple') {
    // leaves: a tall ragged crest and a tail like a dropped maple leaf
    [[0, 1], [-0.5, 0.84], [0.5, 0.84], [-1.02, 0.6], [1.02, 0.6]].forEach(([a, l], i) => s.blade(h(Math.sin(a) * 0.12, 0.15, -0.13), V(Math.sin(a) * 0.95, 0.95, -0.06), V(0, 0, 1), { long: 0.52 * K * l, wide: leaf(0.135 * K * l), bend: 0.12, paint: along(i % 2 ? T.accent : T.feather, T.tip, 0.3), joint: () => head, loose: 0.7 }));
    fan(5, 1.05, 0.30, (at, dir, up, u) => s.blade(at, dir, up, { long: L * (0.72 - Math.abs(u) * 0.2), wide: leaf(0.17 * L), bend: -0.1, paint: along(Math.abs(u) < 0.3 ? T.feather : T.accent, T.tip, 0.35), joint: tailJ(ty, tz), loose: 0.6 }));
  } else if (shape === 'berry') {
    // a ruff so thick that the head sits in it like in a scarf, and a round puff of a tail
    for (const [ring, n, long, tip] of [[0, 17, 0.33, 0], [1, 15, 0.27, 0.5], [2, 13, 0.2, 1]] as const) for (let i = 0; i < n; i++) {
      const a = ((i + ring * 0.5) / n) * 6.2832, q = 0.17 * hb, y = neckY - 0.06 + ring * 0.05, out = V(Math.sin(a), 0.10 + ring * 0.30, Math.cos(a) * (Math.cos(a) > 0 ? 0.72 : 1)), l = long * (0.42 + 0.66 * K) * (Math.cos(a) > 0.55 ? 0.72 : 1);
      s.blade(V(Math.sin(a) * q, y, Math.cos(a) * q), out, V(0, 1, 0), { long: l, wide: feather(0.088 * (0.6 + 0.4 * K)), bend: 0.22, cup: 0.3, thick: 0.03, steps: 5, paint: along(T.tip.clone().lerp(T.feather, 0.45 + tip * 0.5), T.feather, 0.2), joint: () => BODY, loose: 0.35 });
    }
    for (const [a, l] of [[-0.55, 1], [0.55, 1]]) s.blade(h(a * 0.34, 0.12, -0.03), V(a * 1.2, 1, -0.35), V(0, 0.4, 1), { long: 0.26 * K * l, wide: feather(0.06 * K), thick: 0.03, paint: along(T.feather, T.tip, 0.5), joint: () => head, loose: 0.3 });
    const p = 0.16 + 0.20 * L;
    for (let i = 0; i < 22; i++) { const y = 1 - (i / 21) * 1.75, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4, d = V(Math.cos(a) * r, y * 0.9 + 0.15, -0.55 - Math.abs(Math.sin(a)) * r); s.blade(V(0, ty + 0.05, tz - p * 0.25), d, V(0, 1, 0.4), { long: p * 1.12, wide: feather(p * 0.32), cup: 0.4, thick: 0.03, steps: 4, paint: along(T.tip.clone().lerp(T.feather, 0.4), T.feather, 0.15), joint: tailJ(ty, tz), loose: 0.3 }); }
  } else if (shape === 'lily') {
    // petals: a small open flower for a crest and three long streamers
    for (let i = 0; i < 6; i++) { const a = -1.75 + (i / 5) * 3.5; s.blade(h(Math.sin(a) * 0.10, 0.17, -0.09 - Math.cos(a) * 0.05), V(Math.sin(a) * 1.05, 0.95 + 0.2 * Math.cos(a), -0.12 * Math.cos(a)), V(0, 0, 1), { long: 0.36 * K, wide: petal(0.088 * K), bend: 0.32, cup: 0.3, paint: along(T.feather, T.tip, 0.62), joint: () => head, loose: 0.5 }); }
    fan(5, 0.72, 0.22, (at, dir, up, u, i) => s.blade(at, dir, up, { long: L * (i % 2 ? 0.92 : 1.42 - Math.abs(u) * 0.3), wide: (t) => 0.085 * (0.5 + 0.5 * L) * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + 0.9 * Math.pow(t, 1.5))), 0.8) + 0.018, bend: 0.12, cup: 0.35, steps: 14, paint: along(i % 2 ? pale : T.feather, i % 2 ? T.accent : T.tip, 0.55), joint: tailJ(ty, tz), loose: 1.5 }));
  } else if (shape === 'date') {
    // ears like a desert fox, tall enough to be seen from anywhere
    for (const x of [1, -1]) {
      const at = h(x * 0.17, 0.10, -0.03), dir = V(x * 0.62, 1, -0.04);
      s.blade(at, dir, V(x * 0.2, 0.1, 1), { long: 0.68 * K, wide: (t) => 0.155 * K * Math.pow(1 - t, 0.62) * (0.62 + 0.38 * Math.min(1, t * 5)), bend: 0.10, cup: -0.35, thick: 0.03, steps: 8, paint: (t, u) => c.copy(T.feather).lerp(T.accent, smooth(0.75, 0.3, Math.abs(u)) * 0.8).lerp(T.tip, smooth(0.66, 0.95, t)), joint: () => head, loose: 0.35 });
    }
    fan(5, 0.55, 0.16, (at, dir, up, u) => s.blade(at, dir, up, { long: L * (0.62 - Math.abs(u) * 0.12), wide: feather(0.085 * (0.4 + 0.6 * L)), paint: along(T.feather, T.tip, 0.6), joint: tailJ(ty, tz), loose: 0.4 }));
  } else {
    // crystal: hard edges where every other owlet is soft
    const clear = (t: number, face: number) => c.copy(T.feather).lerp(T.tip, smooth(0.3, 1, t)).lerp(WHITE, [0.05, 0.42, 0.12, 0, 0.3, 0.08][face]);
    s.glow = 0.16;
    ([[0, 1, 0], [-0.5, 0.78, 0], [0.5, 0.78, 0], [-1.0, 0.55, 0.02], [1.0, 0.55, 0.02], [0, 0.7, -0.12]] as const).forEach(([a, l, z]) => s.crystal(h(Math.sin(a) * 0.14, 0.13, -0.10 + z), V(Math.sin(a) * 0.95, 1, -0.08 + z * 2), 0.50 * K * l, 0.062 * K * (0.7 + 0.3 * l), clear, () => head));
    fan(7, 1.0, 0.30, (at, dir, _, u, i) => s.crystal(at, dir, L * (0.86 - Math.abs(u) * 0.34) * (i % 2 ? 0.8 : 1), 0.062 * (0.4 + 0.6 * L), clear, tailJ(ty, tz), 0.42));
    s.glow = 0;
  }

  // wings: long feathers under short ones, spread flat to the side
  const W = G.wing, sy = 0.47 * hb, sx = 0.20 * hb, sz = -0.04, F = { apple: [0.80, 1, 1], berry: [0.68, 1.45, 0.8], lily: [0.92, 0.82, 1.1], date: [1.10, 1.55, 1.75], honey: [0.92, 0.8, 1.05] }[shape];
  for (const x of [1, -1]) {
    const joint = (at0: number, far: number) => (t: number): Joint => ({ part: PART.wing, w: Math.min(1, at0 + (far - at0) * t), id: x, py: sy, pz: sz }), n = shape === 'date' ? 7 : 6;
    // the arm
    s.tube([[x * sx * 0.7, sy, sz, 0.05, 0.05], [x * (sx + 0.13 * W), sy + 0.012, sz + 0.05 * W, 0.045 * W + 0.01, 0.034], [x * (sx + 0.30 * W * F[0]), sy, sz + 0.05 * W, 0.03 * W, 0.022], [x * (sx + 0.42 * W * F[0]), sy, sz + 0.02 * W, 0.006, 0.006]], 8, 3, (t) => c.copy(back).lerp(T.feather, 0.3 + t * 0.4), (t) => joint(0, 0.6)(t));
    for (const [layer, lng, wdt] of [[0, 1, 1], [1, 0.56, 0.92]] as const) for (let i = 0; i < n; i++) {
      const u = i / (n - 1), root = 0.05 + u * 0.33, a = 0.06 + (1 - u) * 1.38, sail = shape === 'date' ? 0.62 + 0.38 * u * u : 0.66 + 0.34 * u; // the last ones point outward, the first ones back
      const at = V(x * (sx + root * W * F[0]), sy + 0.012 + layer * 0.016 - i * 0.0015, sz + 0.03 * W), dir = V(x * Math.cos(a), 0, -Math.sin(a)), long = 0.52 * W * F[0] * sail * lng * (shape === 'date' ? 1.0 + (1 - u) * 0.42 : 1), wide = 0.068 * (0.35 + 0.65 * W) * F[1] * wdt;
      const j = joint(root, root + (long / (W || 1)) * Math.cos(a) * 1.05), tip = layer ? T.feather : T.tip, base = layer ? pale : T.feather;
      if (shape === 'honey') { s.glow = 0.12; s.crystal(at, dir, long * 1.06, wide * 0.95, (t, f) => c.copy(base).lerp(tip, smooth(0.4, 1, t)).lerp(WHITE, [0.02, 0.4, 0.1, 0, 0.28, 0.06][f]), j, 0.3); s.glow = 0; }
      else s.blade(at, dir, V(0, 1, 0), { long, wide: (shape === 'apple' && !layer ? leaf(wide * 1.12) : shape === 'lily' ? petal(wide * 1.1) : feather(wide)), bend: 0.05, thick: 0.012, paint: along(base, tip, 0.5), joint: j, loose: 0.15 });
    }
  }
  if (grey) { for (let i = 0; i < s.c.length; i++) s.c[i] = 0.42; for (let i = 0; i < s.s.length; i += 3) s.s[i] = s.s[i + 1] = 0; }
  return s.done(G.size);
}
