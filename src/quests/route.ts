import type * as THREE from 'three';
import { BLOCKERS, edgeDist, OUTLINE, type P2 } from '../world/layout';

const CELL = 0.4, ROOM = 0.37, RIM = 0.97; // metres: one square of the grid, and what the hero needs beside a prop and at the cliff (see glide)
const SPARE = 2; // milliseconds of a frame it may use while it works a way out
const NEAR = 3; // squares from a wall or an edge that cost extra, so the way keeps to the open
const AROUND = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

/** A way on foot around water, walls and props. It is worked out once for each goal, for the whole map and over a few frames, so asking every frame costs nothing. */
export class Route {
  private ring?: typeof OUTLINE;
  private x0 = 0; private z0 = 0; private w = 0; private h = 0;
  private rim = new Float32Array(0); // metres to the cliff edge
  private left = new Float64Array(0); // cost of the way to the goal, Infinity where nobody can stand
  private goal = { x: NaN, z: NaN };
  private props = -1;
  private tracks?: P2[];
  private spot = { x: 0, z: 0 };
  private surveyed = false;
  private work?: Generator<void, void>; // what is still to be calculated

  private *survey() {
    const xs = OUTLINE.map((p) => p[0]), zs = OUTLINE.map((p) => p[1]);
    this.x0 = Math.min(...xs); this.z0 = Math.min(...zs);
    this.w = Math.ceil((Math.max(...xs) - this.x0) / CELL) + 1; this.h = Math.ceil((Math.max(...zs) - this.z0) / CELL) + 1;
    this.rim = new Float32Array(this.w * this.h);
    for (let i = 0; i < this.rim.length; i++) { this.rim[i] = edgeDist(this.x0 + (i % this.w) * CELL, this.z0 + Math.floor(i / this.w) * CELL); if (i % 200 === 0) yield; }
    this.surveyed = true;
  }

  private *solve(x: number, z: number, tracks?: P2[]) {
    if (!this.surveyed) yield* this.survey();
    const { w, h, rim } = this, n = w * h, slow = new Float32Array(n), left = new Float64Array(n).fill(Infinity); // as exact as the sums, or equal ways would be tried again and again
    for (let i = 0; i < n; i++) slow[i] = rim[i] < RIM ? Infinity : 1 + 1.5 * Math.max(0, 1 - (rim[i] - RIM) / (NEAR * CELL));
    yield;
    for (const [j, b] of [...BLOCKERS].entries()) {
      if (j % 60 === 0) yield;
      const r = b.r + ROOM, far = r + NEAR * CELL;
      for (let k = Math.max(0, Math.ceil((b.z - far - this.z0) / CELL)); k < h && this.z0 + k * CELL <= b.z + far; k++) for (let i = Math.max(0, Math.ceil((b.x - far - this.x0) / CELL)); i < w && this.x0 + i * CELL <= b.x + far; i++) {
        const d = Math.hypot(this.x0 + i * CELL - b.x, this.z0 + k * CELL - b.z), c = k * w + i;
        slow[c] = d < r ? Infinity : Math.max(slow[c], 1 + 1.5 * (1 - (d - r) / (NEAR * CELL)));
      }
    }
    for (let j = 1; j < (tracks?.length ?? 0); j++) {
      const [ax, az] = tracks![j - 1], [bx, bz] = tracks![j], n = Math.ceil(Math.hypot(bx - ax, bz - az) / CELL);
      for (let s = 0; s <= n; s++) for (const [dx, dz] of [[0, 0], ...AROUND]) {
        const c = (Math.round((az + (bz - az) * s / n - this.z0) / CELL) + dz) * w + Math.round((ax + (bx - ax) * s / n - this.x0) / CELL) + dx;
        if (slow[c] < Infinity) slow[c] = 0.4;
      }
    }
    yield;
    // the goal is often a prop itself: start from the places beside it where someone can stand
    const todo: number[][] = [], put = (c: number, cost: number) => { if (cost < left[c]) { left[c] = cost; (todo[Math.round(cost / CELL * 2)] ??= []).push(c); } };
    for (let far = 1.2; far < 5 && !todo.length; far += 0.6) for (let c = 0; c < n; c++) {
      const d = Math.hypot(this.x0 + (c % w) * CELL - x, this.z0 + Math.floor(c / w) * CELL - z);
      if (d < far && slow[c] < Infinity) put(c, d);
    }
    let done = 0;
    for (let k = 0; k < todo.length; k++) for (let j = 0; j < (todo[k]?.length ?? 0); j++) {
      const c = todo[k][j], i = c % w, r = (c - i) / w;
      if (Math.round(left[c] / CELL * 2) < k) continue; // a shorter way was found since
      if (++done % 300 === 0) yield;
      for (const [dx, dz, long] of AROUND) {
        const a = i + dx, b = r + dz, to = b * w + a;
        if (a < 0 || b < 0 || a >= w || b >= h || slow[to] === Infinity || (dx && dz && (slow[r * w + a] === Infinity || slow[b * w + i] === Infinity))) continue;
        put(to, left[c] + long * CELL * slow[to]);
      }
    }
    this.left = left;
  }

  /** Where someone at `from` is after `ahead` metres on the way to `to`; `to` itself when there is no way, and null while it is still being worked out. The answer is only good until the next call. */
  ahead(from: THREE.Vector3, to: { x: number; z: number }, ahead: number, tracks?: P2[]): { x: number; z: number } | null {
    const moved = this.ring !== OUTLINE || Math.hypot(to.x - this.goal.x, to.z - this.goal.z) > CELL || this.tracks !== tracks;
    if (this.ring !== OUTLINE) { this.ring = OUTLINE; this.surveyed = false; }
    if (moved) this.left = new Float64Array(0); // after a mere change of props the old way still serves
    if (moved || this.props !== BLOCKERS.length) { this.goal = { x: to.x, z: to.z }; this.props = BLOCKERS.length; this.tracks = tracks; this.work = this.solve(to.x, to.z, tracks); }
    if (this.work) for (const end = performance.now() + SPARE; performance.now() < end;) if (this.work.next().done) { this.work = undefined; break; }
    if (!this.left.length) return null;
    const { w, h, left } = this, i0 = Math.round((from.x - this.x0) / CELL), k0 = Math.round((from.z - this.z0) / CELL);
    let at = -1, best = Infinity;
    for (let k = Math.max(0, k0 - 2); k <= Math.min(h - 1, k0 + 2); k++) for (let i = Math.max(0, i0 - 2); i <= Math.min(w - 1, i0 + 2); i++) {
      const c = k * w + i, v = left[c] + 3 * CELL * Math.hypot(i - i0, k - k0); // the nearest square with a way on
      if (v < best) { best = v; at = c; }
    }
    if (at < 0) return to;
    for (let gone = 0; gone < ahead;) {
      let next = at, step = 0;
      const i = at % w, k = (at - i) / w;
      for (const [dx, dz, long] of AROUND) {
        const a = i + dx, b = k + dz, c = b * w + a;
        if (a < 0 || b < 0 || a >= w || b >= h || (dx && dz && (left[k * w + a] === Infinity || left[b * w + i] === Infinity))) continue;
        if (left[c] < left[next]) { next = c; step = long * CELL; }
      }
      if (next === at) break;
      at = next; gone += step;
    }
    this.spot.x = this.x0 + (at % w) * CELL; this.spot.z = this.z0 + Math.floor(at / w) * CELL;
    return this.spot;
  }
}

/** The closest of several things, staying with `kept` until another is clearly closer, so that a light between two does not waver. */
export function closest<T>(from: THREE.Vector3, all: T[], at: (o: T) => { x: number; z: number }, kept?: T): T | undefined {
  const far = (o: T) => Math.hypot(at(o).x - from.x, at(o).z - from.z) - (o === kept ? 4 : 0);
  return all.reduce<T | undefined>((a, b) => (a === undefined || far(b) < far(a) ? b : a), undefined);
}
