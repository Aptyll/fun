import * as THREE from 'three';
import type { Assets } from '../../world/assets';
import { Dresser } from '../../world/dress';
import { block, edgeDist, heightAt, rng } from '../../world/layout';
import { instanced, place } from '../../world/scatter';
import { AMBER, crystalMaterial, GLASS, type Shaft, shafts, type Tint, VIOLET } from './crystal';
import { trodden } from './finds';
import { ARENA } from './plan';

const blend = (a: Tint, b: Tint, t: number): Tint => ({ root: a.root.clone().lerp(b.root, t), tip: a.tip.clone().lerp(b.tip, t) });

/** A gap at the eastern end, where a chest waits in the dark. */
const hidden = (x: number, z: number) => trodden(x, z) > 0 || (Math.abs(x + 42) < 2.3 && z > -17);

/**
 * The great crown: a geode the size of a house, broken open behind the hall where the last fight happens. Its crystals rise in ranks
 * like organ pipes, amber in the middle and violet toward the ends, all leaning away so the floor in front stays clear.
 */
export function buildCrown(A: Assets): THREE.Group {
  const r = rng(2024), list: Shaft[] = [], D = new Dresser(A, 2025);
  // angle runs over the north side, from the west wall round to the gulf
  for (const [q0, n, tall, thick] of [[10.6, 26, 1.7, 0.26], [12.2, 19, 4.2, 0.55], [14.2, 13, 7.6, 0.95]] as const) for (let i = 0; i < n; i++) {
    const u = ((i + 0.5 + (r() - 0.5) * 0.7) / n) * 2 - 1, a = -Math.PI / 2 - 0.12 + u * (q0 < 11 ? 1.36 : 1.18), q = q0 + (r() - 0.5) * 1.3;
    const x = ARENA.x + Math.cos(a) * q, z = ARENA.z + Math.sin(a) * q;
    if (edgeDist(x, z) < 0.3 || hidden(x, z)) continue;
    const mid = 1 - Math.abs(u), L = tall * (0.45 + 0.85 * mid) * (0.8 + r() * 0.45), lean = 0.12 + 0.30 * Math.abs(u) + r() * 0.12, inward = q0 < 11 ? -0.55 : 1;
    const tint = Math.abs(u) + (r() - 0.5) * 0.34 < 0.42 ? AMBER : r() < 0.16 ? GLASS : blend(VIOLET, AMBER, r() * 0.12);
    list.push({ at: new THREE.Vector3(x, heightAt(x, z) - 0.35, z), dir: new THREE.Vector3(Math.cos(a) * lean * inward + (r() - 0.5) * 0.16, 1, Math.sin(a) * lean * inward + (r() - 0.5) * 0.16), L, rad: thick * (0.75 + r() * 0.5), tint });
    if (q0 < 13) block(x, z, q0 < 11 ? 0.6 : 0.95);
  }
  // the broken shell they grow from
  for (let i = 0; i < 30; i++) {
    const a = -Math.PI / 2 - 0.12 + ((i + 0.5) / 30 * 2 - 1) * 1.42, q = 11.0 + D.r() * 1.6, x = ARENA.x + Math.cos(a) * q, z = ARENA.z + Math.sin(a) * q;
    if (edgeDist(x, z) > 0.4 && !hidden(x, z)) D.put(A.stone, D.pick('rock', 5), place(x, heightAt(x, z) - 0.3, z, D.r() * 6.28, 0.7 + D.r() * 0.8), 0.95);
  }
  const root = D.build();
  return root.add(instanced(shafts(2026, list), crystalMaterial({ glow: 1.1 }), [{ m: new THREE.Matrix4() }]));
}
