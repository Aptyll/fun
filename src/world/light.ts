import * as THREE from 'three';
import { fbm2, smooth } from './layout';

/** Where sun breaks through the canopy: x, z, radius, strength. Placed by hand so light leads along the road to the teleporter. */
export const SUN_POOLS: readonly (readonly [number, number, number, number])[] = [
  // clearing and the crowns that frame it
  [1.0, 0.0, 4.6, 1], [-9.4, -4.6, 3.6, 0.85], [5.0, 4.6, 3.0, 0.75], [-4.6, 10.4, 3.0, 0.8], [1.2, 13.0, 2.4, 0.7],
  // road west
  [-9.0, 3.4, 2.8, 0.7], [-17.4, 4.6, 4.2, 1], [-25.6, 5.6, 2.8, 0.75], [-22.6, -4.4, 3.2, 0.7], [-26.6, 12.2, 2.8, 0.75], [-17.2, 9.6, 1.8, 0.7],
  // plaza, side paths and the far west
  [-34.0, 2.0, 6.0, 1], [-30.4, -7.4, 2.8, 0.7], [-21.0, -12.6, 3.6, 0.85], [-14.0, 13.6, 3.2, 0.8], [-3.0, 16.0, 4.0, 0.9],
  [-46.0, 6.4, 5.0, 1], [-44.6, -8.0, 3.4, 0.7], [-55.0, 9.6, 3.6, 0.8], [-34.0, 14.4, 2.8, 0.75], [-42.6, 14.0, 2.8, 0.75],
];

const MIN_X = -72, MIN_Z = -36, W = 112, D = 72, PER_M = 2;
/** minX, minZ, 1/width, 1/depth */
export const SUN_RECT = new THREE.Vector4(MIN_X, MIN_Z, 1 / W, 1 / D);

/** Bakes the pools into one small map, so any number of them costs a single texture read. */
export function sunMap(): THREE.DataTexture {
  const w = W * PER_M, h = D * PER_M, px = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = MIN_X + (i + 0.5) / PER_M, z = MIN_Z + (j + 0.5) / PER_M;
    // ragged edges, like light through leaves rather than a spotlight
    const n = (fbm2(x * 0.42, z * 0.42, 131) - 0.5) * 0.9;
    let dark = 1 - 0.2 * smooth(0.35, 0.7, fbm2(x * 0.11, z * 0.11, 140));
    for (const [cx, cz, r, k] of SUN_POOLS) dark *= 1 - k * smooth(1.35, 0.55, Math.hypot(x - cx, z - cz) / r + n);
    px[j * w + i] = Math.round((1 - dark) * 255);
  }
  const t = new THREE.DataTexture(px, w, h, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
