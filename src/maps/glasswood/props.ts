import * as THREE from 'three';
import type { Assets } from '../../world/assets';
import { Dresser } from '../../world/dress';
import { type Pieces } from '../../world/land';
import { block, edgeDist, heightAt, OUTLINE, pathDist } from '../../world/layout';
import { place } from '../../world/scatter';
import { ARENA, ELDER, FIGHT_LAMPS, GEMS, LAMPS } from './plan';

/** Everything hard: the rim over the deep, the cave walls behind, dripstone, geodes and loose rock. */
export function* buildProps(A: Assets): Pieces<{ root: THREE.Group; holds: Hold[] }> {
  const D = new Dresser(A, 4321), { r } = D, G = A.own.glasswood;
  D.skirt();
  D.terrace();

  const stand = (k: string, x: number, z: number, ry: number, s: number, rad: number, dy = -0.08) => { D.put(G, k, place(x, heightAt(x, z) + dy, z, ry, s)); if (rad) block(x, z, rad); };
  // dripstone gathers in families, away from the paths
  for (const [x, z, n] of [[7.6, -13.2, 4], [-7.4, -18.4, 4], [-20.6, -9.6, 3], [12.6, -5.6, 3], [-22.4, 9.6, 3], [6.6, 12.0, 3], [-13.0, 14.6, 3], [-37.0, -10.4, 4], [-59.4, -6.6, 4], [-41.6, 15.2, 4], [-59.0, 11.6, 3]] as const)
    for (let i = 0; i < n; i++) {
      const a = r() * 6.28, q = i ? 1.1 + r() * 1.1 : 0, px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q;
      if (edgeDist(px, pz) < 0.4 || pathDist(px, pz) < 0.7) continue;
      stand(i ? D.pick('drip', 2) : 'drip2', px, pz, r() * 6.28, 0.8 + r() * 0.45, i ? 0.5 : 0.9);
    }
  for (const [x, z, ry, s] of [[6.0, -2.6, 0.2, 1.0], [-14.2, -6.6, -0.5, 0.9], [-3.2, 8.0, 0.3, 0.85], [-17.4, 13.4, 0.6, 1.1], [-41.6, 6.6, 0.2, 1.0], [11.2, -7.2, 0.5, 1.2]] as const)
    stand(s > 0.95 ? 'geode0' : 'geode1', x, z, ry, s > 0.95 ? s : s * 1.5, 1.05 * s, -0.1);

  // stones round the spring
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * 6.283 + r() * 0.12, q = ELDER.pool + 0.3 + r() * 0.5, x = ELDER.x + Math.cos(a) * q, z = ELDER.z + Math.sin(a) * q;
    D.ruin(D.pick('rock', 5), x, z, r() * 6.28, 0.42 + r() * 0.38, -0.12, 0);
  }
  for (const [x, z, s] of [[2.4, 7.4, 1.1], [-4.4, 11.6, 0.9], [-22.0, 6.6, 0.9], [5.4, -8.0, 1.2], [-13.4, -13.4, 1.2], [-37.4, 7.4, 0.9], [-55.0, 7.4, 1.0], [-43.2, 8.8, 0.8]] as const) D.ruin('rockpile', x, z, x * 3.1, s * 0.85, -0.12, 0.95 * s);
  for (let i = 0; i < 420; i++) {
    const x = -61 + r() * 76, z = -21 + r() * 40, p = pathDist(x, z), e = edgeDist(x, z);
    if (e < 0.6 || p < 0.15 || Math.hypot(x - ELDER.x, z - ELDER.z) < 6 || Math.hypot(x - ARENA.x, z - ARENA.z) < ARENA.r + 0.4 || r() > 0.75 / (1 + p * 0.35) + 0.25 * Number(e < 2.4)) continue;
    const big = r() < 0.16, s = big ? 0.75 + r() * 0.55 : 0.25 + r() * 0.35;
    D.ruin(D.pick('rock', 5), x, z, r() * 6.28, s, -0.2 * s, big ? 0.7 : 0);
  }
  for (const g of GEMS) block(g.x, g.z, 0.75 * g.s);
  for (const l of LAMPS) D.machine('lamp', l[0], l[1], l[2], 1.05, -0.05, 0.45);
  for (const [x, z] of FIGHT_LAMPS) { D.put(A.props, 'signal', place(x, heightAt(x, z) - 0.03, z, x, 1.5)); block(x, z, 0.45); }
  const wall = yield* buildWalls(A), root = D.build();
  return { root: root.add(wall.root), holds: wall.holds };
}

interface Anchor { x: number; z: number; nx: number; nz: number }
/** A point on the finished wall where something can grow: position, the way out of the rock, and a random number. */
export interface Hold { p: THREE.Vector3; ry: number; k: number }

/** Where the edge faces away from the camera a wall climbs out of view, so the place feels roofed without hiding anything. */
function wallLine(): Anchor[] {
  const out: Anchor[] = [];
  let carry = 0;
  for (let i = 0; i < OUTLINE.length; i++) {
    const a = OUTLINE[i], b = OUTLINE[(i + 1) % OUTLINE.length], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    let t = carry;
    for (; t < L; t += 3.1) {
      const x = a[0] + (dx * t) / L, z = a[1] + (dz * t) / L, nx = dz / L, nz = -dx / L; // the outline runs clockwise on screen, so this points out
      if ((x > -36.5 && x < -21.5) || nz > 0.25 || (z > -5 && nz > -0.8) || z > 0) continue;
      out.push({ x, z, nx, nz });
    }
    carry = t - L;
  }
  return out;
}

/** The rock itself, then everything that grows on it, set exactly on the surface. */
function* buildWalls(A: Assets): Pieces<{ root: THREE.Group; holds: Hold[] }> {
  const line = wallLine(), rock = new Dresser(A, 99), grown = new Dresser(A, 98), { r } = rock, G = A.own.glasswood, holds: Hold[] = [];
  for (const { x, z, nx, nz } of line) {
    const ry = Math.atan2(-nx, -nz) + (r() - 0.5) * 0.4, out = 1.7 + r() * 1.0, s = 1.05 + r() * 0.3;
    rock.put(A.cliffs, rock.pick('cliff', 3), place(x + nx * out, 11.2 + r() * 1.6, z + nz * out, ry, [s, 1.05, s]), 0.8 + r() * 0.25);
    // the same face carried down past the floor, for where the wall ends over the deep
    rock.put(A.cliffs, rock.pick('cliff', 3), place(x + nx * (out + 0.35), 0.6 + r(), z + nz * (out + 0.35), ry, [s, 1.05, s]), 0.8 + r() * 0.2);
    // a stepped foot, so the wall grows out of the floor
    if (r() < 0.8) rock.put(A.cliffs, rock.pick('cliff', 3), place(x + nx * (out - 1.3), 0.9 + r() * 2.6, z + nz * (out - 1.3), ry + (r() - 0.5) * 0.5, [s * 0.75, 0.9, s * 0.7]), 0.8 + r() * 0.25);
    for (let k = 0; k < 2; k++) if (r() < 0.7) rock.put(A.stone, rock.pick('rock', 5), place(x - nx * r() * 0.9 - nz * r() * 2, heightAt(x, z) - 0.2, z - nz * r() * 0.9 + nx * r() * 2, r() * 6.28, 0.7 + r() * 0.8), 0.95);
  }
  const root = rock.build(), ray = new THREE.Raycaster(), from = new THREE.Vector3(), dir = new THREE.Vector3();
  root.updateMatrixWorld(true);
  const touch = ({ x, z, nx, nz }: Anchor, along: number, y: number) => {
    ray.set(from.set(x - nx * 3 - nz * along, y, z - nz * 3 + nx * along), dir.set(nx, 0, nz));
    return ray.intersectObject(root, true)[0]?.point ?? null;
  };
  for (const [n, a] of line.entries()) {
    yield;
    const ry = Math.atan2(-a.nx, -a.nz);
    if (n % 3 === 1) {
      const p = touch(a, 0, 2.4);
      if (p) grown.put(G, 'curtain', place(p.x + a.nx * 0.25, heightAt(a.x, a.z) + 0.1, p.z + a.nz * 0.25, ry, [0.8 + r() * 0.3, 0.9 + r() * 0.35, 0.9]));
    }
    for (let k = 0; k < 4; k++) {
      yield;
      const p = touch(a, (r() - 0.5) * 2.8, 0.9 + r() * 6.2), q = r();
      if (!p) continue;
      if (q < 0.2) grown.put(G, grown.pick('shelf', 2), place(p.x + a.nx * 0.1, p.y, p.z + a.nz * 0.1, ry + (r() - 0.5) * 0.4, 0.55 + r() * 0.5));
      else holds.push({ p, ry, k: r() });
    }
  }
  return { root: root.add(grown.build()), holds };
}
