import * as THREE from 'three';
import { type Lamp, lampHead } from './dress';
import type { Pieces } from './land';
import { edgeDist, fbm2, smooth } from './layout';
import type { Rect } from './terrain';

/** Where sun breaks through: x, z, radius, strength. */
export type SunPool = readonly [number, number, number, number];

/** Coloured light lying on the ground, from blossoms, crystals and the like: x, z, radius, colour. Strength is in the colour, which may go above 1. */
export type GlowPool = readonly [number, number, number, THREE.Color];

/** A soft, even row of pools along a walk, so the gaps between the placed ones stay shade and never turn into black holes on the paving. */
export function along(paths: readonly (readonly (readonly [number, number])[])[], r: number, k: number, skip: (x: number, z: number) => boolean = () => false): SunPool[] {
  const out: SunPool[] = [], step = r * 0.8;
  for (const pts of paths) {
    let next = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], d = Math.hypot(bx - ax, bz - az);
      for (; next <= d; next += step) { const x = ax + ((bx - ax) * next) / d, z = az + ((bz - az) * next) / d; if (!skip(x, z)) out.push([x, z, r, k]); }
      next -= d;
    }
  }
  return out;
}

const PER_M = 2;

/** Bakes the pools (red) and the lanterns' glow (green) and how far ground fog reaches past the rim (blue) into one small map, so any number of them costs a single texture read. */
export function* sunMap(pools: readonly SunPool[], [MIN_X, MIN_Z, W, D]: Rect, lanterns: readonly Lamp[] = [], reach?: [number, number]): Pieces<THREE.DataTexture> {
  const w = W * PER_M, h = D * PER_M, px = new Uint8Array(w * h * 4), heads = lanterns.map((l) => lampHead(l, reach));
  for (let j = 0; j < h; j++, yield) for (let i = 0; i < w; i++) {
    const x = MIN_X + (i + 0.5) / PER_M, z = MIN_Z + (j + 0.5) / PER_M;
    // ragged edges, like light through leaves rather than a spotlight
    const n = (fbm2(x * 0.42, z * 0.42, 131) - 0.5) * 0.9;
    let dark = 1 - 0.2 * smooth(0.35, 0.7, fbm2(x * 0.11, z * 0.11, 140));
    for (const [cx, cz, r, k] of pools) {
      const dx = x - cx, dz = z - cz, far = r * 1.81; // out here a pool adds nothing, however ragged its edge
      if (dx * dx + dz * dz < far * far) dark *= 1 - k * smooth(1.35, 0.55, Math.hypot(dx, dz) / r + n);
    }
    let glow = 0;
    for (const p of heads) { const d2 = (x - p.x) ** 2 + (z - p.z) ** 2; if (d2 < 81) glow += (1 - d2 / 81) ** 2 / (1 + d2 * 0.55); }
    px[(j * w + i) * 4] = Math.round((1 - dark) * 255);
    px[(j * w + i) * 4 + 1] = Math.round(Math.min(1, glow) * 255);
    px[(j * w + i) * 4 + 2] = Math.round(smooth(-5, 1.5, edgeDist(x, z)) * 255);
  }
  const t = new THREE.DataTexture(px, w, h, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Bakes coloured pools into one map over the same rectangle, so hundreds of them cost no real lights. */
export function* glowMap(pools: readonly GlowPool[], [MIN_X, MIN_Z, W, D]: Rect): Pieces<THREE.DataTexture> {
  const w = W * PER_M, h = D * PER_M, sum = new Float32Array(w * h * 4);
  for (const [n, [cx, cz, r, c]] of pools.entries()) {
    if (n % 8 === 0) yield;
    const i0 = Math.max(0, Math.floor((cx - r - MIN_X) * PER_M)), i1 = Math.min(w - 1, Math.ceil((cx + r - MIN_X) * PER_M));
    const j0 = Math.max(0, Math.floor((cz - r - MIN_Z) * PER_M)), j1 = Math.min(h - 1, Math.ceil((cz + r - MIN_Z) * PER_M));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const q = 1 - Math.hypot(MIN_X + (i + 0.5) / PER_M - cx, MIN_Z + (j + 0.5) / PER_M - cz) / r;
      if (q <= 0) continue;
      const k = q * q * (0.4 + 0.6 * q), o = (j * w + i) * 4;
      sum[o] += c.r * k; sum[o + 1] += c.g * k; sum[o + 2] += c.b * k;
    }
  }
  const half = new Uint16Array(sum.length);
  for (let j = 0; j < h; j++, yield) for (let o = j * w * 4; o < (j + 1) * w * 4; o++) half[o] = THREE.DataUtils.toHalfFloat(sum[o]);
  const t = new THREE.DataTexture(half, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
