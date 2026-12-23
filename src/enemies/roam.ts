import { BLOCKERS, edgeDist, TELEPORTER } from '../world/layout';
import type { Encounter, Spot } from './enemies';

/** How many packs roam a map on each walk, from the first on, and the last number for all that follow. */
const PACKS = [0, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10];
/** On a small map packs may stand closer together, until there are this many. */
const FEW = 5;
const APART = { packs: 11, close: 8, arrival: 15, keep: 17 }; // metres between the middles of two fights (`close` where room is short), from where the hero arrives, and from places that must stay quiet
const S = 1; // metres between two points looked at

interface Place { x: number; z: number }
const far = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.z - b.z);
const open = (x: number, z: number, room: number) => edgeDist(x, z) >= room && BLOCKERS.every((b) => Math.hypot(x - b.x, z - b.z) >= b.r + room * 0.6);

/** Every point the hero can walk to from `start`, a metre apart. */
export function reachable(start: Place) {
  const seen = new Set(['0,0']), todo: [number, number][] = [[0, 0]], out: Place[] = [];
  for (let n = 0; n < todo.length && n < 20000; n++) {
    const [a, b] = todo[n];
    out.push({ x: start.x + a * S, z: start.z + b * S });
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${a + i},${b + j}`;
      if (seen.has(k)) continue;
      seen.add(k);
      if (open(start.x + (a + i) * S, start.z + (b + j) * S, 0.8)) todo.push([a + i, b + j]);
    }
  }
  return out;
}

/**
 * Packs for a later walk, somewhere else on every visit: the map's own kinds, in the company they keep in its planned fights.
 * `keep`: places that must stay quiet, such as portals and where a boss sleeps. Call once the map is built, since props decide where there is room.
 */
export function roam(plans: Encounter[], walk: number, start: Place, keep: Place[], rnd: () => number = Math.random): Encounter[] {
  const count = PACKS[Math.min(walk, PACKS.length) - 1], models = plans.filter((p) => p.waves.flat().length > 1), out: Encounter[] = [];
  if (!count || !models.length) return out;
  const ground = reachable(start), roomy = ground.filter((p) => open(p.x, p.z, 2.2) && far(p, start) > APART.arrival && far(p, { x: TELEPORTER[0], z: TELEPORTER[1] }) > APART.arrival && keep.every((k) => far(p, k) > APART.keep));
  const middles: Place[] = plans.map(({ at: [x, z] }) => ({ x, z }));
  for (let k = 0; k < 400 && out.length < count && roomy.length; k++) {
    const at = roomy[Math.floor(rnd() * roomy.length)];
    if (middles.some((m) => far(m, at) < (k > 200 && out.length < FEW ? APART.close : APART.packs))) continue;
    const near = ground.filter((p) => far(p, at) < 5 && open(p.x, p.z, 1)), model = models[Math.floor(rnd() * models.length)], taken: Place[] = [];
    const waves = model.waves.map((w) => w.flatMap(({ kind, noLoot }): Spot[] => {
      const free = near.filter((p) => taken.every((o) => far(o, p) > 1.7)), p = free[Math.floor(rnd() * free.length)];
      if (!p) return [];
      taken.push(p);
      return [{ kind, x: p.x, z: p.z, noLoot }];
    })).filter((w) => w.length);
    if (!waves.length) continue;
    middles.push(at);
    out.push({ at: [at.x, at.z], wake: 7, level: 1 + Math.round(rnd()), waves });
  }
  return out;
}
