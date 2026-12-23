import type { Ways } from './life';

interface P { x: number; z: number }
const CELL = 0.5;
const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]] as const;

/**
 * Finds ways round houses, tables and stalls. `free` says whether somebody can stand at a place. A way is worked out once, when they set out, and is
 * pulled straight afterwards, so nobody walks in steps like a chess piece. Without a way they go straight, which is better than standing still for ever.
 */
export function findWays(free: (x: number, z: number) => boolean, most = 6000): Ways {
  const known = new Map<string, boolean>(), open = (i: number, j: number) => { const k = `${i},${j}`; let v = known.get(k); if (v === undefined) known.set(k, (v = free(i * CELL, j * CELL))); return v; };
  /** Nothing in the way between two places. */
  const clear = (a: P, b: P) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25);
    for (let i = 1; i < n; i++) if (!free(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false;
    return true;
  };
  /** The free crossing nearest to a place: seats and counters stand against something. */
  const nearest = (p: P) => {
    const ci = Math.round(p.x / CELL), cj = Math.round(p.z / CELL);
    let best: [number, number] | undefined, far = Infinity;
    for (let i = ci - 4; i <= ci + 4; i++) for (let j = cj - 4; j <= cj + 4; j++) { const d = Math.hypot(i * CELL - p.x, j * CELL - p.z); if (d < far && open(i, j)) { far = d; best = [i, j]; } }
    return best;
  };
  return (from, to) => {
    if (clear(from, to)) return [to];
    const a = nearest(from), b = nearest(to);
    if (!a || !b) return [to];
    const key = (i: number, j: number) => `${i},${j}`, goal = key(...b), left = (i: number, j: number) => Math.hypot(i - b[0], j - b[1]);
    const cost = new Map([[key(...a), 0]]), back = new Map<string, [number, number]>(), heap: [number, number, number][] = [[left(...a), ...a]], done = new Set<string>();
    const push = (e: [number, number, number]) => { let i = heap.push(e) - 1; while (i > 0) { const up = (i - 1) >> 1; if (heap[up][0] <= heap[i][0]) break; [heap[up], heap[i]] = [heap[i], heap[up]]; i = up; } };
    const pop = () => {
      const top = heap[0], end = heap.pop()!;
      if (heap.length) { heap[0] = end; for (let i = 0; ;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } }
      return top;
    };
    while (heap.length && done.size < most) {
      const [, i, j] = pop(), k = key(i, j);
      if (done.has(k)) continue;
      done.add(k);
      if (k === goal) break;
      for (const [di, dj, l] of STEPS) {
        const ni = i + di, nj = j + dj, n = key(ni, nj), c = cost.get(k)! + l;
        if (done.has(n) || c >= (cost.get(n) ?? Infinity) || !open(ni, nj) || (di && dj && !(open(ni, j) && open(i, nj)))) continue; // never cut a corner
        cost.set(n, c); back.set(n, [i, j]);
        push([c + left(ni, nj), ni, nj]);
      }
    }
    if (!done.has(goal)) return [to];
    const way: P[] = [to];
    for (let at: [number, number] | undefined = b; at; at = back.get(key(...at))) way.unshift({ x: at[0] * CELL, z: at[1] * CELL });
    // pull it straight: skip every point whose neighbours can see each other
    const out: P[] = [];
    let here: P = from;
    for (let i = 0; i < way.length; ) { let j = way.length - 1; while (j > i && !clear(here, way[j])) j--; out.push((here = way[j])); i = j + 1; }
    return out;
  };
}
