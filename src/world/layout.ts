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
  /** Ground that hangs outside the outline at its own height, such as a shelf below the rim. It must overlap the outline where the way in is, and stay 2 m or more off it elsewhere, so a wall fits between. */
  ledges?: Ledge[];
}

/** A place below or above the main ground. `floor` is its height, given the height `h` the rolling ground would have; `under` is how far the soil lies below that, where something is built on it. */
export interface Ledge { outline: P2[]; floor(x: number, z: number, h: number): number; under?(x: number, z: number): number }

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
/** Each path with a box around it, to pass over those too far away to matter. */
let PATH_LINES: { pts: P2[]; w: number; box: [number, number, number, number] }[] = [];
let relief: Layout['relief'];
/** The ledges of this map: their smoothed outlines, and boxes that say quickly when a point is far from one. */
export let LEDGES: (Ledge & { ring: P2[]; box: [number, number, number, number] })[] = [];

export function useLayout(l: Layout) {
  TELEPORTER = l.teleporter;
  OUTLINE = catmull(l.outline, true, 6);
  PLAZAS = l.plazas;
  PATH_LINES = l.paths.map((p) => {
    const pts = catmull(p.pts, false, 6), xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1]);
    return { w: p.w, pts, box: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] };
  });
  relief = l.relief;
  LEDGES = (l.ledges ?? []).map((k) => {
    const ring = catmull(k.outline, true, 6), xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
    return { ...k, ring, box: [Math.min(...xs) - 6, Math.max(...xs) + 6, Math.min(...zs) - 6, Math.max(...zs) + 6] };
  });
  BLOCKERS.length = 0;
}

/** Math.hypot, but many times faster. What follows is asked millions of times while a map is built, and for every body in every frame. */
const away = (x: number, z: number) => Math.sqrt(x * x + z * z);
/** Squared distance to a line piece. */
function segDist2(px: number, pz: number, a: P2, b: P2) {
  const x = px - a[0], z = pz - a[1], dx = b[0] - a[0], dz = b[1] - a[1], k = (x * dx + z * dz) / (dx * dx + dz * dz || 1), t = k < 0 ? 0 : k > 1 ? 1 : k;
  const u = x - dx * t, v = z - dz * t;
  return u * u + v * v;
}

/** Metres to the edge of the main ground alone, as if no ledge hung below it. */
export const rimDist = (x: number, z: number) => ringDist(OUTLINE, x, z);

/** The nearest ledge and the metres to its edge, or null far from all of them. */
export function ledgeAt(x: number, z: number) {
  let best: { ledge: (typeof LEDGES)[number]; d: number } | null = null;
  for (const k of LEDGES) {
    if (x < k.box[0] || x > k.box[1] || z < k.box[2] || z > k.box[3]) continue;
    const d = ringDist(k.ring, x, z);
    if (!best || d > best.d) best = { ledge: k, d };
  }
  return best;
}

/** Metres to the cliff edge: positive on solid ground, ledges included, negative over the chasm. */
export function edgeDist(x: number, z: number): number {
  const d = rimDist(x, z), k = LEDGES.length ? ledgeAt(x, z) : null;
  return k && k.d > d ? k.d : d;
}

function ringDist(ring: P2[], x: number, z: number): number {
  let d = Infinity, inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    d = Math.min(d, segDist2(x, z, a, b));
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  d = Math.sqrt(d);
  return inside ? d : -d;
}

/** Signed distance to paving: negative on the path. */
export function pathDist(x: number, z: number): number {
  let d = Infinity;
  for (const p of PLAZAS) d = Math.min(d, away(x - p.x, z - p.z) - p.r);
  for (const p of PATH_LINES) {
    const [x0, x1, z0, z1] = p.box, bx = x < x0 ? x0 - x : x > x1 ? x - x1 : 0, bz = z < z0 ? z0 - z : z > z1 ? z - z1 : 0, most = d + p.w;
    if (most <= 0 || bx * bx + bz * bz > most * most + 1e-6) continue; // even its box is further than what was found
    let near = Infinity;
    for (let i = 1; i < p.pts.length; i++) near = Math.min(near, segDist2(x, z, p.pts[i - 1], p.pts[i]));
    d = Math.min(d, Math.sqrt(near) - p.w);
  }
  return Math.min(d, away(x - TELEPORTER[0], z - TELEPORTER[1]) - 4.3);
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
  const y = relief ? relief(x, z, h) : h, k = LEDGES.length ? ledgeAt(x, z) : null;
  return k && k.d > -3 && k.d > rimDist(x, z) ? k.ledge.floor(x, z, y) : y;
}

/** How far the bare soil lies below `heightAt`, under stairs and other built floors. */
export function soilDepth(x: number, z: number): number {
  const k = LEDGES.length ? ledgeAt(x, z) : null;
  return k?.ledge.under && k.d > -3 ? k.ledge.under(x, z) : 0;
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
