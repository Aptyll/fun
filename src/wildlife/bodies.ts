// Animal shapes, built in code when a map loads, so wildlife adds nothing to the download.
// Every animal faces +z with its feet at y = 0. Each point also carries what the rigs in rigs.ts need to move it.
import * as THREE from 'three';
import { smooth } from '../world/layout';

const C = (h: string) => new THREE.Color(h);
type V3 = [number, number, number];
/** Centre x, y, z, half width, half height. */
type Ring = [number, number, number, number, number];

/** Part of the body, as numbered in rigs.ts. */
export const PART = { body: 0, leg: 1, head: 2, tail: 3, wing: 4 } as const;
export interface Joint { part: number; /** 0 where it joins the body, 1 at the far end. */ w: number; /** Which leg, or which side for wings. */ id: number; /** Height and depth of the point it turns about. */ py: number; pz: number }
const BODY: Joint = { part: PART.body, w: 0, id: 0, py: 0, pz: 0 };

type Paint = (t: number, up: number, at: THREE.Vector3) => THREE.Color;

export class Sculpt {
  p: number[] = []; c: number[] = []; j: number[] = []; v: number[] = []; i: number[] = [];

  point(p: THREE.Vector3, c: THREE.Color, j: Joint) {
    this.p.push(p.x, p.y, p.z); this.c.push(c.r, c.g, c.b); this.j.push(j.part, j.w, j.id); this.v.push(j.py, j.pz);
    return this.p.length / 3 - 1;
  }

  /** A smooth closed tube through the rings. */
  tube(rings: Ring[], sides: number, sub: number, paint: Paint, joint: (t: number) => Joint) {
    const at = (i: number) => rings[Math.min(Math.max(i, 0), rings.length - 1)], line: Ring[] = [];
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < sub; k++) {
      const t = k / sub, [a, b, d, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      line.push(b.map((_, q) => {
        const v = 0.5 * (2 * b[q] + (d[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * t * t * t);
        return q > 2 ? Math.max(0.001, v) : v;
      }) as Ring);
    }
    line.push(at(rings.length));
    const n = line.length, side = new THREE.Vector3(), up = new THREE.Vector3(), dir = new THREE.Vector3(), q = new THREE.Vector3(), first = this.p.length / 3;
    line.forEach(([x, y, z, w, h], i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], t = i / (n - 1), j = joint(t);
      dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      side.set(1, 0, 0).addScaledVector(dir, -dir.x).normalize();
      up.crossVectors(dir, side);
      for (let s = 0; s < sides; s++) {
        const g = (s / sides) * Math.PI * 2, u = Math.sin(g);
        q.set(x, y, z).addScaledVector(side, Math.cos(g) * w).addScaledVector(up, u * h);
        this.point(q, paint(t, u, q), j);
      }
    });
    const cap = (i: number) => this.point(q.set(line[i][0], line[i][1], line[i][2]), paint(i / (n - 1), 0, q), joint(i / (n - 1)));
    const a = cap(0), b = cap(n - 1), l = first + (n - 1) * sides;
    for (let s = 0; s < sides; s++) {
      const e = (s + 1) % sides;
      this.i.push(a, first + e, first + s, b, l + s, l + e);
      for (let i = 0; i < n - 1; i++) {
        const o = first + i * sides, m = o + sides;
        this.i.push(o + s, o + e, m + s, m + s, o + e, m + e);
      }
    }
  }

  ball(at: V3, r: number, c: THREE.Color, j: Joint) {
    this.tube([[at[0], at[1], at[2] - r, r * 0.2, r * 0.2], [at[0], at[1], at[2] - r * 0.5, r * 0.86, r * 0.86], [at[0], at[1], at[2] + r * 0.5, r * 0.86, r * 0.86], [at[0], at[1], at[2] + r, r * 0.2, r * 0.2]], 5, 1, () => c, () => j);
  }

  geo(shoulder: [number, number]) {
    const g = new THREE.BufferGeometry(), n = this.p.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aJoint', new THREE.Float32BufferAttribute(this.j, 3));
    g.setAttribute('aPivot', new THREE.Float32BufferAttribute(this.v, 2));
    g.setAttribute('aShoulder', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => shoulder).flat(), 2));
    g.setIndex(this.i);
    g.computeVertexNormals();
    return g;
  }
}

// --- four-legged animals

interface Beast {
  /** Rump to nose. `neck` and `skull` say where along it, 0 to 1, the head starts to turn and turns fully. */
  spine: Ring[]; neck: number; skull: number;
  legs: { front: [x: number, top: number, z: number]; hind: [x: number, top: number, z: number]; thick: number; thigh: number };
  ears: { at: V3; tip: V3; w: number; d: number }; eye: V3; eyeR: number; tail: Ring[];
  coat: THREE.Color; back: THREE.Color; belly: THREE.Color; sock: THREE.Color; /** How far up the legs the socks reach. */ sockTop: number;
  muzzle: THREE.Color; earIn: THREE.Color; tailTip: THREE.Color; tipFrom: number; size: number;
}

const DARK = C('#1d1412');
const FOX: Beast = {
  spine: [[0, 0.40, -0.35, 0.05, 0.05], [0, 0.395, -0.26, 0.105, 0.115], [0, 0.40, -0.07, 0.078, 0.088], [0, 0.395, 0.12, 0.118, 0.14], [0, 0.46, 0.25, 0.092, 0.12], [0, 0.57, 0.35, 0.128, 0.106], [0, 0.565, 0.44, 0.108, 0.084], [0, 0.535, 0.54, 0.042, 0.038], [0, 0.525, 0.635, 0.019, 0.019]],
  neck: 0.42, skull: 0.6,
  legs: { front: [0.062, 0.36, 0.15], hind: [0.066, 0.38, -0.25], thick: 0.026, thigh: 0.062 },
  ears: { at: [0.074, 0.64, 0.36], tip: [0.112, 0.82, 0.345], w: 0.054, d: 0.022 }, eye: [0.076, 0.60, 0.465], eyeR: 0.019,
  tail: [[0, 0.41, -0.34, 0.03, 0.03], [0, 0.37, -0.46, 0.062, 0.062], [0, 0.31, -0.62, 0.112, 0.106], [0, 0.27, -0.80, 0.092, 0.088], [0, 0.27, -0.96, 0.008, 0.008]],
  coat: C('#d4581a'), back: C('#a83c12'), belly: C('#f6e6d0'), sock: C('#2a1a18'), sockTop: 0.62, muzzle: C('#f8ecda'), earIn: C('#2a1a18'), tailTip: C('#fbf1e2'), tipFrom: 0.66, size: 1.32,
};
const RABBIT: Beast = {
  spine: [[0, 0.19, -0.23, 0.05, 0.05], [0, 0.20, -0.16, 0.105, 0.12], [0, 0.21, -0.03, 0.108, 0.125], [0, 0.19, 0.09, 0.08, 0.09], [0, 0.25, 0.16, 0.062, 0.07], [0, 0.295, 0.22, 0.066, 0.068], [0, 0.28, 0.29, 0.046, 0.046], [0, 0.265, 0.33, 0.018, 0.018]],
  neck: 0.45, skull: 0.66,
  legs: { front: [0.045, 0.15, 0.09], hind: [0.085, 0.17, -0.10], thick: 0.022, thigh: 0.066 },
  ears: { at: [0.03, 0.345, 0.20], tip: [0.055, 0.55, 0.13], w: 0.026, d: 0.014 }, eye: [0.058, 0.312, 0.25], eyeR: 0.017,
  tail: [[0, 0.22, -0.22, 0.02, 0.02], [0, 0.245, -0.26, 0.048, 0.05], [0, 0.25, -0.31, 0.012, 0.012]],
  coat: C('#a5805c'), back: C('#7d5b40'), belly: C('#efe2cf'), sock: C('#c9ab88'), sockTop: 0.4, muzzle: C('#ddc6a8'), earIn: C('#d9a690'), tailTip: C('#fbf4e8'), tipFrom: 0.2, size: 1.45,
};
const DEER: Beast = {
  spine: [[0, 0.95, -0.50, 0.07, 0.08], [0, 0.96, -0.40, 0.145, 0.165], [0, 0.92, -0.10, 0.15, 0.175], [0, 0.94, 0.20, 0.135, 0.18], [0, 1.08, 0.40, 0.075, 0.115], [0, 1.30, 0.52, 0.055, 0.075], [0, 1.44, 0.60, 0.075, 0.082], [0, 1.42, 0.71, 0.06, 0.06], [0, 1.375, 0.83, 0.036, 0.038], [0, 1.36, 0.88, 0.02, 0.022]],
  neck: 0.36, skull: 0.66,
  legs: { front: [0.085, 0.88, 0.22], hind: [0.09, 0.92, -0.38], thick: 0.027, thigh: 0.095 },
  ears: { at: [0.065, 1.50, 0.57], tip: [0.20, 1.58, 0.52], w: 0.045, d: 0.02 }, eye: [0.066, 1.455, 0.665], eyeR: 0.018,
  tail: [[0, 1.0, -0.49, 0.03, 0.03], [0, 0.95, -0.56, 0.045, 0.035], [0, 0.85, -0.60, 0.008, 0.008]],
  coat: C('#b0713f'), back: C('#8a5230'), belly: C('#efdcc0'), sock: C('#8f6444'), sockTop: 0.7, muzzle: C('#5a3b2c'), earIn: C('#e6c8ac'), tailTip: C('#fbf4e8'), tipFrom: 0.45, size: 1.08,
};
/** The same animal in another coat. */
const wear = (b: Beast, coat: string, back: string, belly: string, sock: string, more: Partial<Beast> = {}): Beast => ({ ...b, coat: C(coat), back: C(back), belly: C(belly), sock: C(sock), muzzle: C(belly), ...more });

export const BEASTS = {
  fox: FOX, rabbit: RABBIT, deer: DEER,
  snowfox: wear(FOX, '#dfe6ee', '#b9c6d6', '#ffffff', '#c3cedb', { tailTip: C('#ffffff'), earIn: C('#8d9bab') }),
  sandfox: wear(FOX, '#e2b476', '#c08e52', '#fff2dc', '#e8c899', { ears: { at: [0.074, 0.64, 0.36], tip: [0.165, 0.90, 0.34], w: 0.072, d: 0.022 }, earIn: C('#e9b9a0'), tailTip: C('#5a3b2a'), tipFrom: 0.8, size: 1.05 }),
  snowhare: wear(RABBIT, '#eef2f6', '#ccd6e2', '#ffffff', '#ffffff', { earIn: C('#54525c'), size: 1.55 }),
  moonhare: wear(RABBIT, '#8f9bb8', '#66718f', '#e4e8f4', '#b6c0d8', { earIn: C('#c9b7cc') }),
} satisfies Record<string, Beast>;
export type BeastKind = keyof typeof BEASTS;

export function beast(kind: BeastKind): THREE.BufferGeometry {
  const B: Beast = BEASTS[kind], s = new Sculpt(), c = new THREE.Color(), n = B.spine.length - 1;
  const [, ny, nz] = B.spine[Math.round(B.neck * n)], shoulder: [number, number] = [B.legs.front[1], B.legs.front[2]];
  const head: Joint = { part: PART.head, w: 1, id: 0, py: ny, pz: nz };
  s.tube(B.spine, 10, 3, (t, up) => {
    const face = smooth(B.skull, 1, t), cheek = smooth(B.skull - 0.08, B.skull + 0.04, t);
    c.copy(B.coat).lerp(B.back, smooth(0.45, 0.95, up) * (1 - face * 0.6)).lerp(B.belly, smooth(-0.15 + cheek * 0.42, -0.6 + cheek * 0.55, up));
    return t > 0.955 ? c.copy(DARK) : c.lerp(B.muzzle, face * smooth(0.6, -0.2, up) * 0.7);
  }, (t) => { const w = smooth(B.neck, B.skull, t); return w > 0 ? { ...head, w } : BODY; });

  for (const side of [1, -1]) {
    for (const hind of [0, 1]) {
      const [x, top, z] = hind ? B.legs.hind : B.legs.front, { thick: k, thigh } = B.legs, id = hind * 2 + (side > 0 ? 0 : 1), back = hind ? top * 0.16 : 0;
      const wide = hind ? thigh : thigh * 0.72;
      s.tube([[x * side * 0.8, top + wide * 0.4, z, wide * 0.5, wide * 0.8], [x * side, top * 0.78, z + back * 0.3, wide * 0.72, wide], [x * side, top * 0.44, z - back * 0.7, k * 1.05, k * 1.15], [x * side, top * 0.14, z - back * 0.2, k * 0.85, k * 0.85], [x * side, k * 0.85, z + k * 0.5, k * 1.15, k * 1.5], [x * side, k * 0.4, z + k * 1.7, k * 0.5, k * 0.5]], 7, 2,
        (_, up, at) => c.copy(B.coat).lerp(B.back, 0.25).lerp(B.sock, smooth(B.sockTop + 0.12, B.sockTop - 0.12, at.y / top)).multiplyScalar(0.96 + up * 0.04),
        (t) => ({ part: PART.leg, w: smooth(0.05, 1, t), id, py: top * 0.94, pz: z }));
    }
    const { at, tip, w, d } = B.ears, mid = at.map((v, i) => v + (tip[i] - v) * 0.45);
    s.tube([[at[0] * side, at[1] - 0.02, at[2], w * 0.75, d], [mid[0] * side, mid[1], mid[2], w, d], [tip[0] * side, tip[1], tip[2], w * 0.12, d * 0.3]], 6, 2,
      (t, up) => c.copy(up > 0.4 ? B.earIn : B.coat).lerp(B.earIn, smooth(0.75, 1, t) * 0.7), () => head);
    s.ball([B.eye[0] * side, B.eye[1], B.eye[2]], B.eyeR, DARK, head);
  }
  const [, ty, tz] = B.tail[0];
  s.tube(B.tail, 8, 3, (t, up) => c.copy(B.coat).lerp(B.back, smooth(0.2, 0.9, up) * 0.7).lerp(B.belly, smooth(-0.4, -0.9, up) * 0.4).lerp(B.tailTip, smooth(B.tipFrom - 0.05, B.tipFrom + 0.07, t)),
    (t) => ({ part: PART.tail, w: t, id: 0, py: ty, pz: tz }));
  const g = s.geo(shoulder);
  return B.size === 1 ? g : grow(g, B.size);
}

/** Scales the shape and the points it turns about together. */
function grow(g: THREE.BufferGeometry, k: number) {
  g.scale(k, k, k);
  for (const a of ['aPivot', 'aShoulder']) for (let i = 0, t = g.getAttribute(a).array; i < t.length; i++) t[i] *= k;
  return g;
}

// --- birds

interface Bird { back: THREE.Color; breast: THREE.Color; belly: THREE.Color; cap: THREE.Color; wing: THREE.Color; tip: THREE.Color; tail: THREE.Color; bill: THREE.Color; size: number; /** Metres of tail behind the body, and half its width, before size. */ long: number; fan: number }
const bird = (back: string, breast: string, belly: string, cap: string, wing: string, tip: string, tail: string, bill: string, size: number, long = 0.12, fan = 0.03): Bird =>
  ({ back: C(back), breast: C(breast), belly: C(belly), cap: C(cap), wing: C(wing), tip: C(tip), tail: C(tail), bill: C(bill), size, long, fan });

export const BIRDS = {
  dove: bird('#c9ccd8', '#eadfe0', '#fbf6f0', '#e8e8ee', '#dfe1ea', '#8b8fa2', '#f6f4f2', '#a9756c', 1.3, 0.15, 0.045),
  bluebird: bird('#3f78b8', '#d98a4e', '#f6ead8', '#4a8acb', '#3f7cc4', '#22406e', '#2f62a4', '#3a302c', 0.95),
  robin: bird('#6f6a70', '#e2562a', '#f4eee6', '#6f6a70', '#5f5a62', '#38343c', '#575259', '#2e282a', 0.95),
  snowfinch: bird('#9d8f86', '#ffffff', '#ffffff', '#c9ccd2', '#f7f9fc', '#41404a', '#f1f3f6', '#e0a94a', 0.95),
  lark: bird('#c39a62', '#f0dcb4', '#fff4de', '#d3ac72', '#cda56c', '#7c5c3a', '#a57c4c', '#6e5238', 0.95),
  kingfisher: bird('#2f9db0', '#ec9a52', '#f8e6cc', '#2b87a8', '#2d8fb4', '#1d4d70', '#247c9c', '#2c2a30', 0.95, 0.08),
  glasswing: bird('#8fd0d8', '#e4f6f2', '#ffffff', '#6fb6cc', '#b9ecea', '#5a8fb0', '#a6e0e0', '#5a6a78', 0.9, 0.2),
} satisfies Record<string, Bird>;
export type BirdKind = keyof typeof BIRDS;

/** Built with wings spread; the rig folds them. */
export function birdBody(kind: BirdKind): THREE.BufferGeometry {
  const B = BIRDS[kind], s = new Sculpt(), c = new THREE.Color(), neck: Joint = { part: PART.head, w: 1, id: 0, py: 0.125, pz: 0.05 };
  s.tube([[0, 0.105, -0.12, 0.012, 0.012], [0, 0.108, -0.07, 0.052, 0.046], [0, 0.108, 0.0, 0.074, 0.066], [0, 0.128, 0.055, 0.062, 0.06], [0, 0.178, 0.08, 0.046, 0.045], [0, 0.188, 0.112, 0.037, 0.035], [0, 0.182, 0.136, 0.013, 0.012], [0, 0.172, 0.172, 0.003, 0.003]], 8, 2, (t, up) => {
    c.copy(B.back).lerp(B.cap, smooth(0.5, 0.62, t)).lerp(t > 0.42 && t < 0.72 ? B.breast : B.belly, smooth(0.35, -0.1, up));
    return t > 0.85 ? c.copy(B.bill) : c;
  }, (t) => { const w = smooth(0.4, 0.62, t); return w > 0 ? { ...neck, w } : BODY; });
  for (const x of [1, -1]) {
    s.ball([x * 0.034, 0.198, 0.118], 0.008, DARK, neck);
    // legs: a single stick with a toe
    s.tube([[x * 0.02, 0.075, 0.005, 0.006, 0.006], [x * 0.021, 0.035, -0.004, 0.0045, 0.0045], [x * 0.022, 0.005, 0.004, 0.005, 0.005], [x * 0.022, 0.004, 0.032, 0.003, 0.003]], 4, 1, () => B.bill, () => ({ part: PART.leg, w: 1, id: 0, py: 0.075, pz: 0 }));
    // wing: rows of points from shoulder to tip, thin but closed so both sides are lit properly
    const rows: [number, number, number][] = [[0.03, 0.06, -0.055], [0.10, 0.068, -0.075], [0.17, 0.06, -0.085], [0.235, 0.028, -0.085], [0.285, -0.03, -0.075]], first: number[][] = [];
    for (const lid of [1, -1]) for (const [q, lead, trail] of rows) {
      const w = (q - 0.03) / 0.255, j: Joint = { part: PART.wing, w, id: x, py: 0.135, pz: 0.02 };
      first.push([0, 0.35, 1].map((t) => {
        const z = lead + (trail - lead) * t;
        c.copy(lid > 0 ? B.wing : B.belly).lerp(B.back, lid > 0 && w < 0.2 ? 0.6 : 0).lerp(B.tip, Math.max(smooth(0.62, 0.95, w), t === 1 ? 0.6 : 0) * (lid > 0 ? 1 : 0.55));
        return s.point(new THREE.Vector3(q * x, 0.135 + lid * 0.0035 * (1 - t), z), c, j);
      }));
    }
    for (const l of [0, 5]) for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) {
      const [a, b, d, e] = [first[l + i][k], first[l + i + 1][k], first[l + i][k + 1], first[l + i + 1][k + 1]];
      if ((l === 0) === (x > 0)) s.i.push(a, b, d, d, b, e); else s.i.push(a, d, b, d, e, b);
    }
  }
  s.tube([[0, 0.108, -0.09, 0.02, 0.008], [0, 0.106, -0.10 - B.long * 0.5, B.fan * 0.8, 0.006], [0, 0.103, -0.10 - B.long, B.fan, 0.003]], 6, 1, (t) => c.copy(B.tail).lerp(B.tip, smooth(0.5, 1, t) * 0.5), (t) => ({ part: PART.tail, w: t, id: 0, py: 0.108, pz: -0.09 }));
  return grow(s.geo([0, 0]), B.size * 1.12);
}
