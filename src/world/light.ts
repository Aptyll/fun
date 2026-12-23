import * as THREE from 'three';
import { type Lamp, lampHead } from './dress';
import { fbm2, smooth } from './layout';
import type { Rect } from './terrain';

/** Where sun breaks through: x, z, radius, strength. */
export type SunPool = readonly [number, number, number, number];

const PER_M = 2;

/** Bakes the pools (red) and the lanterns' glow (green) into one small map, so any number of them costs a single texture read. */
export function sunMap(pools: readonly SunPool[], [MIN_X, MIN_Z, W, D]: Rect, lanterns: readonly Lamp[] = [], reach?: [number, number]): THREE.DataTexture {
  const w = W * PER_M, h = D * PER_M, px = new Uint8Array(w * h * 2), heads = lanterns.map((l) => lampHead(l, reach));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = MIN_X + (i + 0.5) / PER_M, z = MIN_Z + (j + 0.5) / PER_M;
    // ragged edges, like light through leaves rather than a spotlight
    const n = (fbm2(x * 0.42, z * 0.42, 131) - 0.5) * 0.9;
    let dark = 1 - 0.2 * smooth(0.35, 0.7, fbm2(x * 0.11, z * 0.11, 140));
    for (const [cx, cz, r, k] of pools) dark *= 1 - k * smooth(1.35, 0.55, Math.hypot(x - cx, z - cz) / r + n);
    let glow = 0;
    for (const p of heads) { const d2 = (x - p.x) ** 2 + (z - p.z) ** 2; if (d2 < 81) glow += (1 - d2 / 81) ** 2 / (1 + d2 * 0.55); }
    px[(j * w + i) * 2] = Math.round((1 - dark) * 255);
    px[(j * w + i) * 2 + 1] = Math.round(Math.min(1, glow) * 255);
  }
  const t = new THREE.DataTexture(px, w, h, THREE.RGFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
