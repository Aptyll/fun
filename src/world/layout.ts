// The map as pure data and functions: outline, paths, heights and densities.
// World axes: +x is screen right, -z is screen up (away from the camera), y is height. 1 unit = 1 metre.

export type P2 = [number, number];

const OUTLINE_CTRL: P2[] = [
  [-56, -20], [-44, -24], [-30, -23], [-18, -20], [-9, -17.5], [-2.5, -13.5], [2, -10], [7, -8.6], [11.6, -7.6], [13.6, -4],
  [12.6, -0.5], [9.4, 2.4], [8.6, 6.5], [10.5, 11], [7.5, 16], [0, 19.5], [-10, 21], [-22, 20], [-32, 22], [-44, 23], [-55, 20], [-61, 9], [-60, -8],
];

export const TELEPORTER: P2 = [8.4, -3.9];
export const PLAZA = { x: -34, z: 2, r: 7.5 };

const PATHS: { pts: P2[]; w: number }[] = [
  { w: 2.7, pts: [[-62, 11], [-50, 10], [-41, 6], [-34, 2], [-26, 5.4], [-17, 5.2], [-9, 3.2], [-2.5, 0.4], [3, -2], [8, -3.9]] },
  { w: 1.9, pts: [[-34, 2], [-31, -6], [-24, -12], [-14, -13.5]] },
  { w: 1.8, pts: [[-19, 5.2], [-17, 11], [-11, 15.5], [-2, 16]] },
];

function catmull(c: P2[], closed: boolean, sub: number): P2[] {
  const n = c.length, out: P2[] = [];
  const at = (i: number) => (closed ? c[(i + n) % n] : c[Math.min(Math.max(i, 0), n - 1)]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, d, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < sub; k++) {
      const t = k / sub, t2 = t * t, t3 = t2 * t;
      const f = (j: 0 | 1) => 0.5 * (2 * b[j] + (d[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t2 + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  if (!closed) out.push(c[n - 1]);
  return out;
}

export const OUTLINE = catmull(OUTLINE_CTRL, true, 6);
const PATH_LINES = PATHS.map((p) => ({ w: p.w, pts: catmull(p.pts, false, 6) }));

function segDist(px: number, pz: number, a: P2, b: P2) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.min(1, Math.max(0, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t);
}

/** Metres to the cliff edge: positive on solid ground, negative over the chasm. */
export function edgeDist(x: number, z: number): number {
  let d = Infinity, inside = false;
  for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) {
    const a = OUTLINE[i], b = OUTLINE[j];
    d = Math.min(d, segDist(x, z, a, b));
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside ? d : -d;
}

/** Signed distance to paving: negative on the path. */
export function pathDist(x: number, z: number): number {
  let d = Math.hypot(x - PLAZA.x, z - PLAZA.z) - PLAZA.r;
  for (const p of PATH_LINES) for (let i = 1; i < p.pts.length; i++) d = Math.min(d, segDist(x, z, p.pts[i - 1], p.pts[i]) - p.w);
  return Math.min(d, Math.hypot(x - TELEPORTER[0], z - TELEPORTER[1]) - 4.3);
}

export const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function hash(x: number, z: number, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s + 1, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function noise2(x: number, z: number, s = 0) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz, s), b = hash(ix + 1, iz, s), c = hash(ix, iz + 1, s), d = hash(ix + 1, iz + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm2(x: number, z: number, s = 0) {
  return noise2(x, z, s) * 0.55 + noise2(x * 2.1, z * 2.1, s + 1) * 0.3 + noise2(x * 4.3, z * 4.3, s + 2) * 0.15;
}

/** Gentle ground height. Paths stay nearly level so paving sits flush. */
export function heightAt(x: number, z: number): number {
  const off = smooth(0.2, 4, pathDist(x, z));
  return (fbm2(x * 0.12, z * 0.12, 7) - 0.5) * 1.3 * off + (noise2(x * 0.6, z * 0.6, 9) - 0.5) * 0.16 * off;
}

/** Seeded generator so the world is identical on every load. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Circles the hero cannot walk through. Filled in as props are placed. */
export const BLOCKERS: { x: number; z: number; r: number }[] = [];
export const block = (x: number, z: number, r: number) => BLOCKERS.push({ x, z, r });
