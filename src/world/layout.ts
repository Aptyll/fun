// The ground of the map being played: its outline, paths and heights. Each map supplies the data (see src/maps), and
// everything that builds or walks the world asks here. useLayout() switches maps; every export below then follows.
// World axes: +x is screen right, -z is screen up (away from the camera), y is height. 1 unit = 1 metre.

export type P2 = [number, number];

export interface Layout {
  /** Cliff edge as a closed ring of control points, smoothed. */
  outline: P2[];
  paths: { pts: P2[]; w: number }[];
  /** Round paved areas. */
  plazas: { x: number; z: number; r: number }[];
  teleporter: P2;
  /** Reshapes the gentle rolling ground every map has, whose height here is `h`: lakes, drifts, banks. Keep paving level. */
  relief?(x: number, z: number, h: number): number;
  /** Height of ice over the hollows, which bears whoever walks there. */
  ice?: number;
}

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

export let TELEPORTER: P2 = [0, 0];
export let OUTLINE: P2[] = [];
let PLAZAS: Layout['plazas'] = [];
let PATH_LINES: Layout['paths'] = [];
let relief: Layout['relief'];
/** Nobody stands lower than this. */
export let SHEET = -Infinity;

export function useLayout(l: Layout) {
  TELEPORTER = l.teleporter; SHEET = l.ice ?? -Infinity;
  OUTLINE = catmull(l.outline, true, 6);
  PLAZAS = l.plazas;
  PATH_LINES = l.paths.map((p) => ({ w: p.w, pts: catmull(p.pts, false, 6) }));
  relief = l.relief;
  BLOCKERS.length = 0;
}

/** Squared distance to a line piece. Asked millions of times while a map is built, so no Math.hypot here: it is many times slower. */
function segDist2(px: number, pz: number, a: P2, b: P2) {
  const x = px - a[0], z = pz - a[1], dx = b[0] - a[0], dz = b[1] - a[1], k = (x * dx + z * dz) / (dx * dx + dz * dz || 1), t = k < 0 ? 0 : k > 1 ? 1 : k;
  const u = x - dx * t, v = z - dz * t;
  return u * u + v * v;
}

/** Metres to the cliff edge: positive on solid ground, negative over the chasm. */
export function edgeDist(x: number, z: number): number {
  let d = Infinity, inside = false;
  for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) {
    const a = OUTLINE[i], b = OUTLINE[j];
    d = Math.min(d, segDist2(x, z, a, b));
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  d = Math.sqrt(d);
  return inside ? d : -d;
}

/** Signed distance to paving: negative on the path. */
export function pathDist(x: number, z: number): number {
  let d = Infinity;
  for (const p of PLAZAS) d = Math.min(d, Math.hypot(x - p.x, z - p.z) - p.r);
  for (const p of PATH_LINES) {
    let near = Infinity;
    for (let i = 1; i < p.pts.length; i++) near = Math.min(near, segDist2(x, z, p.pts[i - 1], p.pts[i]));
    d = Math.min(d, Math.sqrt(near) - p.w);
  }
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
  const h = (fbm2(x * 0.12, z * 0.12, 7) - 0.5) * 1.3 * off + (noise2(x * 0.6, z * 0.6, 9) - 0.5) * 0.16 * off;
  return relief ? relief(x, z, h) : h;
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
/** Where nobody can walk. `low` ones, such as a parapet, can be seen and reached over. */
export const BLOCKERS: { x: number; z: number; r: number; low?: boolean }[] = [];
export const block = (x: number, z: number, r: number, low = false) => BLOCKERS.push(low ? { x, z, r, low } : { x, z, r });
