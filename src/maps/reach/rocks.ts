import * as THREE from 'three';
import { patch } from '../../render/material';
import type { Assets } from '../../world/assets';
import { Dresser } from '../../world/dress';
import { block, edgeDist, heightAt, pathDist, rng, TELEPORTER } from '../../world/layout';
import { instanced, place } from '../../world/scatter';
import { PIER } from './harbour';
import { LAMPS, POOL, poolDepth, SPILLS } from './plan';
import { FAR_ROCK } from './sand';

/** Arches, fins and boulders, the plateau rim, and the giant arches far down in the haze. */
export function buildRocks(A: Assets): THREE.Group {
  const D = new Dresser(A, 77), { r } = D, K = A.own.reach, M = A.machines, [tx, tz] = TELEPORTER;
  D.skirt((x, z) => Math.hypot(x - PIER.x, z - PIER.z) < 3.6 || SPILLS.rim.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < 2)); // clear where the pier starts and where sand runs over
  const ty = D.terrace();
  D.put(M, 'ring_gate', place(tx + 5.7, ty - 1.9, tz + 3.7, -0.75, 1.0, 0.1, 0.25));
  D.put(M, 'rail', place(tx - 4.2, ty - 0.05, tz - 3.0, 1.9, 1.15));
  D.put(M, 'handles', place(tx + 0.6, ty - 0.4, tz + 4.2, 0.5, 1.2));

  for (const l of LAMPS) D.machine('lamp', l[0], l[1], l[2], 1.05, -0.05, 0.45);

  /** Stands a rock on the sand. `feet` are blocked circles in the model's own space: x, z, radius. */
  const rock = (n: string, x: number, z: number, ry: number, s = 1, sink = 0.2, feet: [number, number, number][] = [[0, 0, 1]]) => {
    D.put(K, n, place(x, heightAt(x, z) - sink * s, z, ry, s), 0.92 + r() * 0.12);
    for (const [fx, fz, q] of feet) block(x + (Math.cos(ry) * fx + Math.sin(ry) * fz) * s, z + (-Math.sin(ry) * fx + Math.cos(ry) * fz) * s, q * s);
  };
  const SMALL: [number, number, number][] = [[-2.8, 0, 1.0], [3.2, 0, 1.2]];
  const long = (l: number, w: number): [number, number, number][] => [-0.36, -0.12, 0.12, 0.36].map((t) => [t * l, 0, w]);

  // the great arch steps off the plateau behind the teleporter and lands on the next crag, clear of the road
  D.put(K, 'arch_big', place(17.4, -1.6, -14.6, 0.12, 1.12));
  rock('window', -44.6, -5.0, 0.16, 0.88, 0.4, [[-6, 0, 2.2], [-3.6, 0, 1.6], [5, 0, 1.8], [7, 0, 1.6]]);
  rock('arch_small', -15.2, -20.0, 1.0, 1.15, 0.3, SMALL);
  rock('arch_small', -36.4, -16.6, -0.5, 1.3, 0.3, SMALL);
  rock('hoodoo2', -45.4, -20.4, 0.4, 1.0, 0.3, [[0, 0, 1.9]]); rock('hoodoo0', -41.6, -20.2, 1.7, 0.95, 0.3, [[0, 0, 1.6]]); rock('hoodoo1', -48.8, -19.2, 2.6, 1.0, 0.2, [[0, 0, 1.3]]);
  rock('hoodoo0', 3.4, -11.6, 2.2, 0.9, 0.3, [[0, 0, 1.5]]); rock('hoodoo1', 5.8, -11.2, 0.6, 0.8, 0.2, [[0, 0, 1.1]]);
  rock('hoodoo1', -57.4, 8.6, 1.0, 1.1, 0.2, [[0, 0, 1.4]]);
  rock('fin0', -13.4, 13.6, 0.35, 1, 0.3, long(8.5, 1.3)); rock('fin1', -4.6, 11.4, 0.2, 1.05, 0.2, long(5.5, 0.95)); rock('fin0', -33, 15.4, 0.15, 0.85, 0.3, long(8.5, 1.3));
  rock('fin1', -34.8, -4.6, 0.4, 1.1, 0.2, long(5.5, 0.95)); rock('fin0', 4.4, 12.2, 0.5, 0.8, 0.3, long(8.5, 1.3));
  rock('shelf0', 6.2, 3.4, 0.7, 1, 0.1, [[-1, 0, 1.4], [1, 0, 1.4]]); rock('shelf0', -40.6, 17.4, 2.4, 1.1, 0.1, [[-1, 0, 1.4], [1, 0, 1.4]]); rock('shelf0', -52.6, 13.6, 1.2, 1, 0.1, [[-1, 0, 1.4], [1, 0, 1.4]]);

  // deep water: the hero can wade at the shore but not swim
  for (let x = -POOL.rx; x <= POOL.rx; x += 1) for (let z = -POOL.rz; z <= POOL.rz; z += 1) if (poolDepth(POOL.x + x, POOL.z + z) > 0.2) block(POOL.x + x, POOL.z + z, 0.75);

  const loose = rng(4107); // its own dice, so a change to the rim never moves a stone onto a path
  // boulders in loose families, mostly in the lee of something bigger
  const near: [number, number][] = [[-7, -1.5], [4.4, 6.4], [-9.4, 12.4], [-17, 15], [-46, -10], [-37, -14], [-16, -18], [2, -9], [-41, 8.4], [-51, 17], [-55, 3.4], [-30, -20], [-29, 17.5]];
  for (const [nx, nz] of near) for (let i = 0; i < 7; i++) {
    const a = loose() * 6.28, q = 0.6 + loose() * 3, x = nx + Math.cos(a) * q, z = nz + Math.sin(a) * q, big = i < 2, s = big ? 0.8 + loose() * 0.5 : 0.3 + loose() * 0.4;
    if (edgeDist(x, z) < 1 || pathDist(x, z) < 0.5 || poolDepth(x, z) > -0.12) continue;
    rock(`srock${Math.floor(loose() * 4)}`, x, z, loose() * 6.28, s, 0.16, big ? [[0, 0, 0.75]] : []);
  }
  for (let i = 0; i < 170; i++) {
    const x = -60 + loose() * 72, z = -24 + loose() * 45, p = pathDist(x, z);
    if (edgeDist(x, z) < 0.8 || p < 0.2 || poolDepth(x, z) > -0.05 || loose() > 0.9 / (1 + p * 0.4)) continue;
    rock(`srock${Math.floor(loose() * 4)}`, x, z, loose() * 6.28, 0.16 + loose() * loose() * 0.42, 0.14, []);
  }
  // old milestones and curb stones along the road
  for (const [x, z, n, ry] of [[-11.4, 3.4, 'block2', 0.3], [-18.6, 9.2, 'block0', 0.8], [-35, 7.8, 'block2', 0.2], [-30.6, 0.6, 'block4', 0.5], [-49.4, -8, 'block2', 0.9], [2.2, -5.8, 'block0', 0.4], [-27.6, -16.8, 'block4', 1.2]] as const) D.ruin(n, x, z, ry, 0.95, -0.3, 0.7);

  const root = D.build();
  const far = patch(K.mat.clone(), FAR_ROCK), put = (n: string, list: THREE.Matrix4[]) => root.add(instanced(K.geo[n], far, list.map((m) => ({ m })), { cell: 60, cast: false }));
  put('arch_big', [place(20, -27, -30, 0.5, 2.3), place(-30, -44, -78, -0.3, 3.4), place(27, -34, 14, 1.1, 1.8), place(56, -50, -78, 0.4, 3.2)]);
  put('window', [place(-10, -34, -60, 0.2, 2.2), place(33, -48, -72, -0.3, 2.6), place(-70, -30, -44, 0.5, 2)]);
  put('hoodoo2', [place(18, -30, -23, 0, 2.2), place(-52, -34, -66, 1, 2.6), place(8, -44, -70, 2, 3), place(26, -36, -2, 2, 2)]);
  return root;
}
