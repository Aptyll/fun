import type * as THREE from 'three';
import type { Assets } from '../../world/assets';
import { Dresser } from '../../world/dress';
import { block, heightAt } from '../../world/layout';
import { place } from '../../world/scatter';

/** Where the mooring pier leaves the rim, and its heading: west over the drop, a little north. */
export const PIER = { x: -78.2, z: -3.6, ry: Math.PI - 0.22 };

/** What is left of the sky harbour, round the outside of the basin: a pier that ends in the air, a loading crane, and stores nobody came back for. */
export function buildHarbour(A: Assets): THREE.Group {
  const D = new Dresser(A, 904), K = A.own.harbour, S = A.own.skyship, dx = Math.cos(PIER.ry), dz = -Math.sin(PIER.ry), y = heightAt(PIER.x, PIER.z) + 0.16;
  D.put(K, 'pier', place(PIER.x, y, PIER.z, PIER.ry));
  D.put(K, 'pier_end', place(PIER.x + dx * 7.3, y - 0.02, PIER.z + dz * 7.3, PIER.ry, 1, 0, -0.02));
  // the far stretch still stands, cut off from the shore
  D.put(K, 'pier_end', place(PIER.x + dx * 24, y - 1.1, PIER.z + dz * 24 - 1.2, PIER.ry + 2.9, 1, 0.05, -0.05));
  D.put(K, 'crane', place(-73.8, heightAt(-73.8, -10.6) - 0.1, -10.6, 2.5, 0.95)); block(-73.8, -10.6, 1.5);
  const goods = (n: string, x: number, z: number, ry: number, s = 1, up = 0, rad = 0.5) => { D.put(S, n, place(x, heightAt(x, z) + up - 0.05, z, ry, s)); if (rad) block(x, z, rad); };
  goods('crate', -71.0, -12.2, 0.3, 1.1, 0, 0.75); goods('crate', -69.6, -12.5, -0.2, 1.0, 0, 0.7); goods('crate', -70.4, -12.3, 0.7, 0.8, 1.02, 0); goods('barrel', -68.4, -12.3, 0, 1.1);
  goods('barrel', -78.4, -6.6, 1, 1.05); goods('barrel_down', -78.2, 0.2, 1.9, 1.0); goods('coil', -78.6, -1.2, 0.5, 1.2, 0, 0);
  return D.build();
}
