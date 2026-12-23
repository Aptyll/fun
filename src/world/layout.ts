// The ground of the map being played: its outline, paths and heights. Each map supplies the data (see src/maps), and
// everything that builds or walks the world asks here. useLayout() switches maps; every export below then follows.
// Each land has its own copy (see land.ts).
// World axes: +x is screen right, -z is screen up (away from the camera), y is height. 1 unit = 1 metre.

import { perLand } from './land';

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
  /** Ice over a hollow, which bears whoever walks there: its height, and where it lies. Lower ground elsewhere stays as low as it is. */
  ice?: { y: number; over(x: number, z: number): boolean };
  /** Ground that hangs outside the outline at its own height, such as a shelf below the rim. It must overlap the outline where the way in is, and stay 2 m or more off it elsewhere, so a wall fits between. */
  ledges?: Ledge[];
}

/** A place below or above the main ground. `floor` is its height, given the height `h` the rolling ground would have; `under` is how far the soil lies below that, where something is built on it. */
export interface Ledge {
  outline: P2[]; floor(x: number, z: number, h: number): number; under?(x: number, z: number): number;
  /** Something built, such as a bridge: no soil, cliff or paving belongs to it. */
  built?: boolean;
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
let relief: Layout['relief'];
let ice: Layout['ice'];
/** Ground of height `h`, or the ice over it. */
export const onIce = (x: number, z: number, h: number) => (ice && h < ice.y && ice.over(x, z) ? ice.y : h);
/** The ledges of this map: their smoothed outlines, and boxes that say quickly when a point is far from one. */
export let LEDGES: (Ledge & { ring: P2[]; lines: Lines; box: [number, number, number, number] })[] = [];

export function useLayout(l: Layout) {
  TELEPORTER = l.teleporter; ice = l.ice;
  OUTLINE = catmull(l.outline, true, 6);
  PLAZAS = l.plazas;
  rim = ringOf(OUTLINE);
  roads = new Lines();
  for (const p of l.paths) catmull(p.pts, false, 6).forEach((b, i, pts) => { if (i) roads.add(pts[i - 1], b, p.w); });
  lastX = NaN;
  relief = l.relief;
  LEDGES = (l.ledges ?? []).map((k) => {
    const ring = catmull(k.outline, true, 6), xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
    return { ...k, ring, lines: ringOf(ring), box: [Math.min(...xs) - 6, Math.max(...xs) + 6, Math.min(...zs) - 6, Math.max(...zs) + 6] };
  });
  BLOCKERS = [];
}

/**
 * The line pieces of a path or an outline, sorted by place. A map asks for distances to them millions of times while it is built, and enemies ask
 * every frame. In each square of ground only a few pieces can be the nearest one, so only those are looked at. The answers are exactly the same.
 */
class Lines {
  private ax: number[] = []; private az: number[] = []; private dx: number[] = []; private dz: number[] = []; private dd: number[] = []; private w: number[] = [];
  private near = new Map<number, number[]>();
  private rows = new Map<number, number[]>();
  private all: number[] = [];

  /** `w` is taken off the distance: half the width of a path. */
  add(a: P2, b: P2, w = 0) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    this.all.push(this.ax.length);
    this.ax.push(a[0]); this.az.push(a[1]); this.dx.push(dx); this.dz.push(dz); this.dd.push(dx * dx + dz * dz || 1); this.w.push(w);
  }

  private piece(i: number, px: number, pz: number) {
    const x = px - this.ax[i], z = pz - this.az[i], dx = this.dx[i], dz = this.dz[i], k = (x * dx + z * dz) / this.dd[i], t = k < 0 ? 0 : k > 1 ? 1 : k;
    const u = x - dx * t, v = z - dz * t;
    return Math.sqrt(u * u + v * v) - this.w[i];
  }

  /** Metres to the nearest piece. */
  dist(x: number, z: number) {
    const cx = Math.floor(x / SQUARE), cz = Math.floor(z / SQUARE), key = cx * 65536 + cz;
    let list = this.near.get(key);
    if (!list) {
      const mx = (cx + 0.5) * SQUARE, mz = (cz + 0.5) * SQUARE, d = this.all.map((i) => this.piece(i, mx, mz)), least = Math.min(...d) + SQUARE * 1.415; // no point of the square is further than half its diagonal from the middle
      this.near.set(key, (list = this.all.filter((i) => d[i] <= least)));
    }
    let best = Infinity;
    for (let n = 0; n < list.length; n++) { const d = this.piece(list[n], x, z); if (d < best) best = d; }
    return best;
  }

  /** For a closed ring: whether a point lies inside. */
  holds(x: number, z: number) {
    const row = Math.floor(z / SQUARE);
    let list = this.rows.get(row), inside = false;
    if (!list) this.rows.set(row, (list = this.all.filter((i) => Math.max(this.az[i], this.az[i] + this.dz[i]) >= row * SQUARE - 0.01 && Math.min(this.az[i], this.az[i] + this.dz[i]) <= (row + 1) * SQUARE + 0.01)));
    for (let n = 0; n < list.length; n++) { const i = list[n], az = this.az[i], bz = this.end[i]; if (az > z !== bz > z && x < (this.dx[i] * (z - az)) / (bz - az) + this.ax[i]) inside = !inside; }
    return inside;
  }
  /** The far end's z as given, because a start plus a difference can miss it by a hair. */
  end: number[] = [];
}
const SQUARE = 2;
const ringOf = (ring: P2[]) => { const l = new Lines(); ring.forEach((a, i) => { const b = ring[(i || ring.length) - 1]; l.add(a, b); l.end.push(b[1]); }); return l; };
let rim = new Lines(), roads = new Lines();

/** Metres to the edge of the main ground alone, as if no ledge hung below it. */
export const rimDist = (x: number, z: number) => ringDist(rim, x, z);

/** The nearest ledge and the metres to its edge, or null far from all of them. */
export function ledgeAt(x: number, z: number) {
  let best: { ledge: (typeof LEDGES)[number]; d: number } | null = null;
  for (const k of LEDGES) {
    if (x < k.box[0] || x > k.box[1] || z < k.box[2] || z > k.box[3]) continue;
    const d = ringDist(k.lines, x, z);
    if (!best || d > best.d) best = { ledge: k, d };
  }
  return best;
}

/** Metres to the cliff edge: positive on solid ground, ledges included, negative over the chasm. */
export function edgeDist(x: number, z: number): number {
  const d = rimDist(x, z), k = LEDGES.length ? ledgeAt(x, z) : null;
  return k && k.d > d ? k.d : d;
}

/** The same, counting only soil: bridges and the like are left out. */
export function soilDist(x: number, z: number): number {
  const d = rimDist(x, z), k = LEDGES.length ? ledgeAt(x, z) : null;
  return k && !k.ledge.built && k.d > d ? k.d : d;
}

function ringDist(ring: Lines, x: number, z: number): number {
  const d = ring.dist(x, z);
  return ring.holds(x, z) ? d : -d;
}

let lastX = NaN, lastZ = NaN, last = 0; // the ground asks for its height, its colour and its paving at the same spot
/** Signed distance to paving: negative on the path. */
export function pathDist(x: number, z: number): number {
  if (x === lastX && z === lastZ) return last;
  let d = Infinity;
  for (const p of PLAZAS) d = Math.min(d, Math.hypot(x - p.x, z - p.z) - p.r);
  lastX = x; lastZ = z;
  return (last = Math.min(d, roads.dist(x, z), Math.hypot(x - TELEPORTER[0], z - TELEPORTER[1]) - 4.3));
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

/** Circles where nobody can walk, filled in as props are placed. `low` ones, such as a parapet, can be seen and reached over. */
export let BLOCKERS: { x: number; z: number; r: number; low?: boolean }[] = [];
export const block = (x: number, z: number, r: number, low = false) => BLOCKERS.push(low ? { x, z, r, low } : { x, z, r });

perLand(
  () => ({ TELEPORTER, OUTLINE, PLAZAS, relief, LEDGES, rim, roads, BLOCKERS, ice }),
  (v) => { ({ TELEPORTER, OUTLINE, PLAZAS, relief, LEDGES, rim, roads, BLOCKERS, ice } = v); lastX = NaN; },
  () => ({ TELEPORTER: [0, 0] as P2, OUTLINE: [], PLAZAS: [], relief: undefined, LEDGES: [], rim: new Lines(), roads: new Lines(), BLOCKERS: [], ice: undefined }),
);
