import * as THREE from 'three';
import { U } from '../render/material';
import { TELEPORTER } from './layout';
import type { Rect } from './terrain';

const PER_M = 12, STRIDE = 0.62;

/** Footprints: a height map of trodden snow that ground shaders read as uTracks (0 fresh, 1 trodden). It slowly fills in again. */
export class Tracks {
  private w: number; private h: number; private px: Uint8Array<ArrayBuffer>; private tex: THREE.DataTexture;
  private last = new THREE.Vector3(1e6, 0, 0);
  private left = false;
  private row = 0;

  constructor(private area: Rect) {
    this.w = area[2] * PER_M; this.h = area[3] * PER_M;
    this.px = new Uint8Array(this.w * this.h);
    this.tex = new THREE.DataTexture(this.px, this.w, this.h, THREE.RedFormat);
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    this.tex.needsUpdate = true;
    U.uTracks.value = this.tex;
    U.uTrackRect.value.set(area[0], area[1], 1 / area[2], 1 / area[3]);
  }

  /** Presses an oval into the snow, long axis along `heading`. */
  stamp(x: number, z: number, heading: number, long = 0.22, wide = 0.12, depth = 1) {
    const cx = (x - this.area[0]) * PER_M, cz = (z - this.area[1]) * PER_M, R = Math.ceil((long + 0.12) * PER_M), s = Math.sin(heading), c = Math.cos(heading);
    for (let j = Math.floor(cz) - R; j <= cz + R; j++) for (let i = Math.floor(cx) - R; i <= cx + R; i++) {
      if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue;
      const dx = (i + 0.5 - cx) / PER_M, dz = (j + 0.5 - cz) / PER_M, a = (dx * s + dz * c) / long, b = (dx * c - dz * s) / wide;
      const v = Math.min(1, Math.max(0, (1.35 - Math.hypot(a, b)) / 0.6)) * depth * 255, o = j * this.w + i;
      if (v > this.px[o]) this.px[o] = v;
    }
    this.tex.needsUpdate = true;
  }

  /** Lays one print per stride behind a walker. */
  walk(at: THREE.Vector3) {
    const dx = at.x - this.last.x, dz = at.z - this.last.z, d = Math.hypot(dx, dz);
    if (d < STRIDE) return;
    this.last.copy(at);
    if (d > 3 || Math.hypot(at.x - TELEPORTER[0], at.z - TELEPORTER[1]) < 2.8) return; // jumped here, or standing on the pad
    const h = Math.atan2(dx, dz), side = (this.left = !this.left) ? 0.13 : -0.13;
    this.stamp(at.x + Math.cos(h) * side, at.z - Math.sin(h) * side, h);
    this.fill();
  }

  /** Snow drifts back in, a band of the map at a time. */
  private fill() {
    const n = Math.ceil(this.h / 6);
    for (let k = 0; k < n; k++) {
      const o = this.row * this.w;
      for (let i = o; i < o + this.w; i++) if (this.px[i]) this.px[i] -= Math.min(this.px[i], 3);
      this.row = (this.row + 1) % this.h;
    }
  }

  dispose() { this.tex.dispose(); }
}
