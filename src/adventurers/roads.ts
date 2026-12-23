import { BLOCKERS, edgeDist, pathDist } from '../world/layout';

export interface Spot { x: number; z: number }
const CELL = 0.8, BODY = 0.42; // metres: a square of the grid, and the room a body needs
const OFF = 1.9; // a metre through the grass is as long as this many on the road
const SIDES = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]] as const;

/** Finds the way from place to place on the map being played. People keep to the road where there is one, and stay out of `shun`. */
export class Roads {
  private readonly cost: Float32Array; private readonly w: number; private readonly h: number; private readonly x0: number; private readonly z0: number;

  /** `bounds` is minX, minZ, width, depth. Ask again when things that block the way have changed. */
  constructor([x, z, w, h]: readonly [number, number, number, number], shun: readonly (Spot & { r: number })[] = []) {
    this.x0 = x; this.z0 = z; this.w = Math.ceil(w / CELL); this.h = Math.ceil(h / CELL);
    this.cost = new Float32Array(this.w * this.h);
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const px = this.x(i), pz = this.z(j), edge = edgeDist(px, pz);
      if (edge < 1.3 || shun.some((s) => Math.hypot(s.x - px, s.z - pz) < s.r)) continue;
      this.cost[j * this.w + i] = (pathDist(px, pz) < 0 ? 1 : OFF) + (edge < 2.4 ? 1.5 : 0);
    }
    for (const b of BLOCKERS) {
      const r = b.r + BODY, span = Math.ceil(r / CELL) + 1, ci = this.i(b.x), cj = this.j(b.z);
      for (let j = cj - span; j <= cj + span; j++) for (let i = ci - span; i <= ci + span; i++) if (i >= 0 && j >= 0 && i < this.w && j < this.h && Math.hypot(this.x(i) - b.x, this.z(j) - b.z) < r) this.cost[j * this.w + i] = 0;
    }
  }

  private x(i: number) { return this.x0 + (i + 0.5) * CELL; }
  private z(j: number) { return this.z0 + (j + 0.5) * CELL; }
  private i(x: number) { return Math.floor((x - this.x0) / CELL); }
  private j(z: number) { return Math.floor((z - this.z0) / CELL); }
  private at(x: number, z: number) { const i = this.i(x), j = this.j(z); return i < 0 || j < 0 || i >= this.w || j >= this.h ? 0 : this.cost[j * this.w + i]; }

  open(x: number, z: number) { return this.at(x, z) > 0; }

  /** The nearest open square, for someone pushed against a wall or a place marked inside one. */
  private near(x: number, z: number) {
    const ci = this.i(x), cj = this.j(z);
    let best = -1, least = Infinity;
    for (let r = 0; r <= 5 && best < 0; r++) for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      if (i < 0 || j < 0 || i >= this.w || j >= this.h || !this.cost[j * this.w + i]) continue;
      const d = Math.hypot(this.x(i) - x, this.z(j) - z);
      if (d < least) { least = d; best = j * this.w + i; }
    }
    return best;
  }

  /** Whether one can walk straight from `a` to `b` without it being a worse way than the road. */
  private straight(a: Spot, b: Spot) {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / (CELL * 0.5)), most = Math.max(this.at(a.x, a.z), this.at(b.x, b.z)) + 0.05;
    for (let k = 1; k < n; k++) { const c = this.at(a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n); if (!c || c > most) return false; }
    return true;
  }

  /** Corners to walk through, ending at `to`. Empty when there is no way. */
  find(from: Spot, to: Spot): Spot[] {
    const start = this.near(from.x, from.z), goal = this.near(to.x, to.z), { w, h, cost } = this;
    if (start < 0 || goal < 0) return [];
    const far = new Float32Array(w * h).fill(Infinity), came = new Int32Array(w * h).fill(-1), heap: [number, number][] = [], gi = goal % w, gj = (goal / w) | 0;
    const push = (n: number, f: number) => { let k = heap.push([f, n]) - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => {
      const top = heap[0], end = heap.pop()!;
      if (heap.length) { heap[0] = end; for (let k = 0; ;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[k][0] <= heap[c][0]) break; [heap[c], heap[k]] = [heap[k], heap[c]]; k = c; } }
      return top[1];
    };
    const shut = new Uint8Array(w * h);
    far[start] = 0; push(start, 0);
    while (heap.length) {
      const n = pop();
      if (n === goal) break;
      if (shut[n]) continue;
      shut[n] = 1;
      const i = n % w, j = (n / w) | 0;
      for (const [di, dj, l] of SIDES) {
        const a = i + di, b = j + dj, m = b * w + a;
        if (a < 0 || b < 0 || a >= w || b >= h || !cost[m] || shut[m] || (di && dj && (!cost[j * w + a] || !cost[b * w + i]))) continue; // no cutting corners
        const d = far[n] + l * (cost[n] + cost[m]) * 0.5;
        if (d < far[m]) { far[m] = d; came[m] = n; push(m, d + Math.hypot(a - gi, b - gj)); }
      }
    }
    if (goal !== start && came[goal] < 0) return [];
    const all: Spot[] = [];
    for (let n = goal; n >= 0; n = came[n]) all.push({ x: this.x(n % w), z: this.z((n / w) | 0) });
    all.reverse();
    all[0] = { x: from.x, z: from.z };
    if (this.open(to.x, to.z)) all[all.length - 1] = { x: to.x, z: to.z };
    // pull the string tight
    const out: Spot[] = [];
    for (let k = 0; k < all.length - 1;) { let far = k + 1; while (far + 1 < all.length && far - k < 14 && this.straight(all[k], all[far + 1])) far++; out.push(all[far]); k = far; }
    return out;
  }
}
