import * as THREE from 'three';
import type { Assets, Kit } from './assets';
import { block, edgeDist, heightAt, OUTLINE, pathDist, PLAZA, rng, TELEPORTER } from './layout';
import { instanced, place, type Placement } from './scatter';

export const LAMPS: [number, number, number][] = [[-9.6, 6.6, 0.5], [-21.6, 2.4, 2.6], [-29.2, 9.6, 0.9], [-39.4, -3.6, 4.0]];
export const lampHead = ([x, z, ry]: [number, number, number]) => new THREE.Vector3(x + Math.cos(ry) * 0.76, heightAt(x, z) + 2.4, z - Math.sin(ry) * 0.76);

/** Everything hard: cliffs, ruins, machinery and the drowned structures in the mist. */
export function buildProps(A: Assets): THREE.Group {
  const root = new THREE.Group(), r = rng(1234);
  const bag = new Map<Kit, Record<string, Placement[]>>();
  const put = (k: Kit, name: string, m: THREE.Matrix4, tint = 1) => {
    if (!k.geo[name]) throw new Error(`missing model ${name}`);
    let b = bag.get(k);
    if (!b) bag.set(k, (b = {}));
    (b[name] ??= []).push({ m, c: new THREE.Color(tint, tint, tint) });
  };
  const S = A.stone, C = A.cliffs, M = A.machines;
  const pick = (p: string, n: number) => p + Math.floor(r() * n);

  // --- cliff skirt: walk the outline, facing each module outward
  let carry = 0;
  for (let i = 0; i < OUTLINE.length; i++) {
    const a = OUTLINE[i], b = OUTLINE[(i + 1) % OUTLINE.length], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    let t = carry;
    for (; t < L; t += 3.5) {
      const x = a[0] + (dx * t) / L, z = a[1] + (dz * t) / L;
      let nx = dz / L, nz = -dx / L;
      if (edgeDist(x + nx, z + nz) > 0) { nx = -nx; nz = -nz; }
      const ry = Math.atan2(nx, nz) + (r() - 0.5) * 0.3, s = 0.95 + r() * 0.25;
      put(C, pick('cliff', 3), place(x - nx * 1.35, heightAt(x, z) - 0.05 - r() * 0.35, z - nz * 1.35, ry, [s, 1, s]), 0.86 + r() * 0.2);
      // rim dressing: boulders and tumbled blocks right on the lip
      if (Math.hypot(x - TELEPORTER[0], z - TELEPORTER[1]) > 5.6) {
        if (r() < 0.55) put(S, pick('rock', 5), place(x - nx * (0.4 + r()), heightAt(x, z) - 0.25, z - nz * (0.4 + r()), r() * 6.28, 0.8 + r() * 0.6), 0.95);
        if (r() < 0.3) put(S, pick('block', 5), place(x - nx * (0.7 + r()), heightAt(x, z) - 0.2, z - nz * (0.7 + r()), r() * 6.28, 0.8 + r() * 0.3, (r() - 0.5) * 0.4, (r() - 0.5) * 0.4), 0.95);
      }
    }
    carry = t - L;
  }

  // --- teleporter terrace: stepped blocks jut out over the drop
  const [tx, tz] = TELEPORTER, ty = heightAt(tx, tz) + 0.12;
  put(M, 'teleporter', place(tx, ty, tz, 0));
  block(tx + 3.2, tz - 1.2, 1.2);
  for (let i = 0; i < 46; i++) {
    const a = -0.9 + (i / 46) * 4.1, q = 3.5 + (i % 3) * 0.85 + r() * 0.3, x = tx + Math.cos(a) * q, z = tz + Math.sin(a) * q * 0.96;
    if (a > 2.0 && pathDist(x, z) > 0.2) continue;
    put(S, pick('block', 5), place(x, ty - 1.05 - (i % 3) * 0.32 - r() * 0.25, z, Math.round(r() * 3) * 1.57 + 0.3 + (r() - 0.5) * 0.12, 1 + r() * 0.15), 0.78 + r() * 0.2);
  }
  // a second, lower ledge under it
  for (let i = 0; i < 20; i++) {
    const a = -0.5 + (i / 20) * 2.0, q = 5.2 + r() * 0.9;
    put(S, pick('block', 5), place(tx + Math.cos(a) * q, ty - 2.4 - r() * 0.9, tz + Math.sin(a) * q, r() * 0.4 + 0.3, 1.25 + r() * 0.3), 0.75 + r() * 0.2);
  }
  put(M, 'ring_gate', place(tx + 5.7, ty - 1.9, tz + 3.7, -0.75, 1.0, 0.1, 0.25));
  put(M, 'rail', place(tx - 4.4, ty - 0.05, tz - 3.3, 1.9, 1.15));
  put(M, 'rail', place(tx - 2.2, ty - 0.05, tz - 4.0, 1.6, 1.1));
  put(M, 'handles', place(tx + 0.6, ty - 0.4, tz + 4.2, 0.5, 1.2));
  put(M, 'handles', place(tx + 1.8, ty - 0.7, tz + 4.7, 0.6, 1.2));

  // --- ruins
  const ruin = (n: string, x: number, z: number, ry: number, s = 1, dy = -0.12, rad = 1.1) => {
    put(S, n, place(x, heightAt(x, z) + dy, z, ry, s), 0.95);
    if (rad) block(x, z, rad);
  };
  const wall = (n: string, x: number, z: number, ry: number, s = 1) => {
    ruin(n, x, z, ry, s, -0.15, 0);
    for (let k = -2; k <= 2; k++) block(x + Math.cos(ry) * k * 1.05 * s, z - Math.sin(ry) * k * 1.05 * s, 0.75);
  };
  wall('wall0', -1.8, -8.4, -0.5, 1.15);
  wall('wall1', -6.4, -11.2, -0.35, 1.25);
  wall('wall0', -15.5, -10.4, 0.15, 1.1);
  wall('wall1', -12.4, 13.4, 0.2, 1);
  wall('wall1', -43, 9.8, 0.5, 1.1);
  wall('wall0', -27.6, 17.8, 0.05, 1.1);
  wall('wall0', -46, -14, -0.2, 1.2);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283 + 0.35, x = PLAZA.x + Math.cos(a) * 8.6, z = PLAZA.z + Math.sin(a) * 8.6;
    if (pathDist(x, z) < 0.2) continue;
    ruin(i % 3 === 1 ? 'pillar' : 'pillar_broken', x, z, a, 1, -0.08, 0.95);
  }
  ruin('pillar_broken', -15.2, 1.4, 0.4, 1, -0.1); ruin('pillar', -21.5, 9.2, 0.2, 1, -0.1); ruin('pillar_broken', -3.8, 4.4, 1.2, 0.95, -0.1);
  ruin('steps', -14.6, -13.4, -1.4, 1, -0.1, 0);
  for (const [x, z, s] of [[-2.6, 3.4, 1], [-1.6, 4.0, 0.7], [0.6, 6.2, 1.1], [7.2, 4.4, 1.1], [-8.4, -1.2, 1.1], [-17, 8.2, 1.1], [-24, 1.4, 1.1], [-28, -9.4, 1.2], [-46, 5, 1.2]] as const) {
    ruin('rockpile', x, z, x * 3.1, s * 0.8, -0.1, 0.9 * s);
  }
  for (let i = 0; i < 260; i++) {
    const x = -60 + r() * 72, z = -23 + r() * 45, p = pathDist(x, z);
    if (edgeDist(x, z) < 0.8 || p < 0.1 || r() > 0.8 / (1 + p * 0.5)) continue;
    const big = r() < 0.2, s = big ? 0.8 + r() * 0.5 : 0.35 + r() * 0.35;
    ruin(r() < 0.3 ? pick('block', 5) : pick('rock', 5), x, z, r() * 6.28, s, -0.18 * s, big ? 0.7 : 0);
  }

  // --- machinery left to rust in the grass
  const mach = (n: string, x: number, z: number, ry: number, s = 1, dy = 0, rad = 1) => { put(M, n, place(x, heightAt(x, z) + dy, z, ry, s)); if (rad) block(x, z, rad); };
  mach('wreck', -10.6, -5.6, 0.7, 1.25, -0.25, 1.9); block(-12.2, -4.3, 1.5); block(-9.2, -6.8, 1.4);
  mach('ring_post', -14.6, -5.4, 0.5, 1.25, -0.05, 0.7);
  mach('pod', -13.4, 0.9, 0.4, 1.15, -0.05, 1.2);
  mach('pod', -26.2, 10.4, -0.5, 1.1, -0.05, 1.2);
  mach('wreck', -44.6, -6.0, -0.4, 1.3, -0.3, 2.1); mach('ring_post', -37, 11.4, 2.2, 1.2, -0.05, 0.7); mach('ring_post', -28.4, -13.2, 1.2, 1.1, -0.05, 0.7);
  for (const l of LAMPS) mach('lamp', l[0], l[1], l[2], 1.05, -0.05, 0.45);

  // --- spires, sunken bridges and ruins seen through the mist
  const far: [string, number, number, number, number][] = [
    ['spire0', 21.5, 7, 3.2, 1.05], ['spire1', 27, 1.5, -5, 1.2], ['spire1', 24, -21, -9, 1.3], ['spire0', 8, -24, -6, 1.2], ['spire1', 38, -14, -11, 1.5],
    ['spire0', 17, 18, -7, 1.2], ['spire1', -6, -30, 0, 1.4], ['spire0', -20, -33, 3, 1.4], ['spire1', -38, -36, 1, 1.5], ['spire0', 20, 28, -6, 1.2], ['spire0', 32, -36, -10, 1.6],
  ];
  far.forEach(([n, x, z, y, s], i) => put(C, n, place(x, y, z, i * 2.1, s), 0.85));
  // canyon walls across the drop: big faces turned toward the ruin, fading into the mist
  const canyon: [number, number, number, number, number][] = [
    [22.5, 3.5, -0.6, -1.35, 1.25], [23.5, -1.5, -4.2, -1.5, 1.35], [27, -8, -9, -1.2, 1.6], [31, -6, -10, -1.3, 1.6], [29, -15, -12, -0.9, 1.6],
    [21, -25, -13, -0.45, 1.6], [13.5, -26, -12, -0.1, 1.7], [5, -25, -11, 0.05, 1.6], [-2, -25, -7, 0.2, 1.6], [21, 9.5, -3, -1.6, 1.4], [19, 15.5, -6, -1.9, 1.5],
  ];
  canyon.forEach(([x, z, y, ry, s], i) => put(C, `cliff${i % 3}`, place(x, y, z, ry, s), 0.9));
  // a raised shoulder behind the wall gives the clearing a backdrop
  put(C, 'cliff1', place(-1.2, 2.6, -13.6, 0.35, [0.8, 0.9, 0.9])); put(C, 'cliff0', place(-5.4, 3.8, -15.8, 0.1, [0.9, 0.9, 0.9])); put(C, 'cliff2', place(2.2, 0.9, -11.8, 0.5, [0.65, 0.8, 0.7]));

  const bridge = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number) => {
    const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0);
    for (let t = 0; t < L; t += 1.5) {
      if (r() < 0.14) continue;
      const k = t / L, x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k, y = y0 + (y1 - y0) * k;
      for (const o of [-1.1, 0, 1.1]) put(S, pick('block', 5), place(x - Math.sin(ry) * o, y + (o ? 0.5 : 0) + r() * 0.35, z - Math.cos(ry) * o, ry + (r() - 0.5) * 0.2, 1.25), 0.9);
    }
  };
  bridge(16, -34, 34, -16, -17, -23);
  bridge(17, 6, 38, -8, -21, -18);
  bridge(26, -20, 38, -30, -19, -17);
  for (let i = 0; i < 26; i++) {
    const a = r() * 6.28, q = 2 + r() * 4;
    put(S, r() < 0.3 ? 'pillar_broken' : pick('block', 5), place(21 + Math.cos(a) * q, -16 - r() * 2, 9 + Math.sin(a) * q, r() * 6.28, 1.3 + r() * 0.8), 0.9);
  }

  for (const [k, b] of bag) for (const [n, list] of Object.entries(b)) root.add(instanced(k.geo[n], k.mat, list, { cell: 22 }));
  return root;
}
