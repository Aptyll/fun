import type * as THREE from 'three';
import type { Assets } from '../../world/assets';
import { Dresser, type Lamp } from '../../world/dress';
import { block, rimDist as edgeDist, pathDist, TELEPORTER } from '../../world/layout';
import { place } from '../../world/scatter';
import { hideaway } from './finds';
import { dressOrchard, EAST, ORCHARD } from './orchard';
import { PLAZA } from './plan';
import { kept } from './traces';

/** Everything hard: the plateau rim, ruins and machinery. */
export function buildProps(A: Assets, lamps: Lamp[]): THREE.Group {
  const D = new Dresser(A, 1234), { r } = D, C = A.cliffs, M = A.machines, [tx, tz] = TELEPORTER;
  D.skirt();
  const ty = D.terrace();
  D.put(M, 'ring_gate', place(tx + 5.7, ty - 1.9, tz + 3.7, -0.75, 1.0, 0.1, 0.25));
  D.put(M, 'rail', place(tx - 4.4, ty - 0.05, tz - 3.3, 1.9, 1.15));
  D.put(M, 'rail', place(tx - 2.2, ty - 0.05, tz - 4.0, 1.6, 1.1));
  D.put(M, 'handles', place(tx + 0.6, ty - 0.4, tz + 4.2, 0.5, 1.2));
  D.put(M, 'handles', place(tx + 1.8, ty - 0.7, tz + 4.7, 0.6, 1.2));

  // --- ruins
  D.wall('wall0', -1.8, -8.4, -0.5, 1.15);
  D.wall('wall1', -6.4, -11.2, -0.35, 1.25);
  D.wall('wall0', -15.5, -10.4, 0.15, 1.1);
  D.wall('wall1', -12.4, 13.4, 0.2, 1);
  D.wall('wall1', -42.4, 15.4, 0.35, 1.1);
  D.wall('wall0', -27.6, 17.8, 0.05, 1.1);
  D.wall('wall0', -46, -14, -0.2, 1.2);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283 + 0.35, x = PLAZA.x + Math.cos(a) * 8.6, z = PLAZA.z + Math.sin(a) * 8.6;
    if (pathDist(x, z) < 0.2) continue;
    D.ruin(i % 3 === 1 ? 'pillar' : 'pillar_broken', x, z, a, 1, -0.08, 0.95);
  }
  D.ruin('pillar_broken', -15.2, 1.4, 0.4, 1, -0.1); D.ruin('pillar', -21.5, 9.2, 0.2, 1, -0.1); D.ruin('pillar_broken', -3.8, 4.4, 1.2, 0.95, -0.1);
  D.ruin('steps', -14.6, -13.4, -1.4, 1, -0.1, 0); for (const z of [-14.3, -13.4, -12.5]) block(-14.2, z, 0.7);
  block(-9.0, 12.6, 0.5); block(-2.6, -11.4, 0.55); block(-7.0, -7.4, 0.55); block(tx - 1.7, tz - 2.3, 0.45); // wall ends, the wreck's tail and the pad's pipes
  for (const [x, z, s] of [[-2.6, 3.4, 1], [-1.6, 4.0, 0.7], [0.6, 6.2, 1.1], [ORCHARD ? 9.4 : 7.2, ORCHARD ? 3.6 : 4.4, 1.1], [-8.4, -1.2, 1.1], [-17, 8.2, 1.1], [-24, 1.4, 1.1], [-28, -9.4, 1.2], [-47, -1.4, 1.2]] as const) {
    D.ruin('rockpile', x, z, x * 3.1, s * 0.8, -0.1, 0.9 * s);
  }
  const scatter = (from: number, to: number, n: number) => { for (let i = 0; i < n; i++) {
    const x = from + r() * (to - from), z = -23 + r() * 45, p = pathDist(x, z);
    if (edgeDist(x, z) < 0.8 || p < 0.1 || r() > 0.8 / (1 + p * 0.5)) continue;
    const big = r() < 0.2, s = big ? 0.8 + r() * 0.5 : 0.35 + r() * 0.35;
    const n = r() < 0.3 ? D.pick('block', 5) : D.pick('rock', 5), turn = r() * 6.28;
    if (kept(x, z) < 0.05) D.ruin(n, x, z, turn, s, -0.18 * s, big ? 0.7 : 0);
  } };
  scatter(-60, 12, 260);

  // --- machinery left to rust in the grass
  D.machine('wreck', -10.6, -5.6, 0.7, 1.25, -0.25, 1.9); block(-12.2, -4.3, 1.5); block(-9.2, -6.8, 1.4);
  D.machine('ring_post', -14.6, -5.4, 0.5, 1.25, -0.05, 0.7);
  D.machine('pod', -13.4, 0.9, 0.4, 1.15, -0.05, 1.2);
  D.machine('pod', -26.2, 10.4, -0.5, 1.1, -0.05, 1.2);
  D.machine('wreck', -44.6, -6.0, -0.4, 1.3, -0.3, 2.1); block(-46.6, -6.9, 1.5); block(-42.8, -5.1, 1.4); D.machine('ring_post', -37, 11.4, 2.2, 1.2, -0.05, 0.7); D.machine('ring_post', -28.4, -13.2, 1.2, 1.1, -0.05, 0.7);
  D.lamps(lamps);

  // a raised shoulder behind the wall gives the clearing a backdrop
  D.put(C, 'cliff1', place(-1.2, 2.6, -13.6, 0.35, [0.8, 0.9, 0.9])); D.put(C, 'cliff0', place(-5.4, 3.8, -15.8, 0.1, [0.9, 0.9, 0.9])); D.put(C, 'cliff2', place(2.2, 0.9, -11.8, 0.5, [0.65, 0.8, 0.7]));

  hideaway(D);
  dressOrchard(D);
  if (ORCHARD) scatter(12, EAST, 90);

  return D.build();
}
