import * as THREE from 'three';
import type { MapDef } from '../maps/map';
import { read, write } from './save';

/** Side of a cell in metres, and how far around the hero the land counts as seen. */
const CELL = 2, SIGHT = 11;
const SECTION = 'explored';

const pack = (bits: Uint8Array) => { const out = new Uint8Array(Math.ceil(bits.length / 8)); bits.forEach((b, i) => { if (b) out[i >> 3] |= 1 << (i & 7); }); return btoa(String.fromCharCode(...out)); };
const unpack = (text: string, into: Uint8Array) => { const raw = atob(text); for (let i = 0; i < into.length; i++) into[i] = (raw.charCodeAt(i >> 3) >> (i & 7)) & 1; };

/**
 * Where the hero has been on the map being played, and remembers it for every map. Kept as the size of the grid and one bit for each cell:
 * a map that has since changed its size starts afresh, which costs nothing but a walk.
 */
export class Explored {
  /** x, z of the corner, then width and depth, in metres. */
  rect: [number, number, number, number] = [0, 0, 2, 2];
  /** The same as a picture for the mist: 255 where it has drawn away. */
  tex = new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat);
  private w = 1; private h = 1;
  private cells = new Uint8Array(1);
  private shown = new Float32Array(1);
  private saved: Record<string, unknown>;
  private id = '';
  private at = { i: NaN, j: NaN };
  private changed = false; private since = 0;

  constructor(private keep: boolean) {
    const s = keep ? read(SECTION) : null;
    this.saved = typeof s === 'object' && s && !Array.isArray(s) ? { ...s } : {};
  }

  /** The hero arrives on a map. */
  enter(map: MapDef) {
    this.store();
    this.id = map.id; this.rect = [...map.sunRect]; this.at.i = NaN; this.since = 0;
    this.w = Math.ceil(map.sunRect[2] / CELL); this.h = Math.ceil(map.sunRect[3] / CELL);
    this.cells = new Uint8Array(this.w * this.h);
    const s = this.saved[map.id];
    if (typeof s === 'string') { const [size, bits] = s.split(':'); if (size === `${this.w}x${this.h}`) try { unpack(bits, this.cells); } catch { this.cells.fill(0); } }
    this.shown = Float32Array.from(this.cells);
    this.tex.dispose();
    this.tex = new THREE.DataTexture(new Uint8Array(this.cells.length), this.w, this.h, THREE.RedFormat);
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.unpackAlignment = 1;
    this.paint();
  }

  has(x: number, z: number) {
    const i = Math.floor((x - this.rect[0]) / CELL), j = Math.floor((z - this.rect[1]) / CELL);
    return i >= 0 && j >= 0 && i < this.w && j < this.h && this.cells[j * this.w + i] > 0;
  }

  /** Every frame, with where the hero is. */
  see(x: number, z: number, dt: number) {
    if (this.changed && (this.since += dt) > 4) this.store();
    const i = Math.floor((x - this.rect[0]) / CELL), j = Math.floor((z - this.rect[1]) / CELL);
    if (i === this.at.i && j === this.at.j) return;
    this.at.i = i; this.at.j = j;
    const n = Math.ceil(SIGHT / CELL);
    for (let b = Math.max(0, j - n); b <= Math.min(this.h - 1, j + n); b++) for (let a = Math.max(0, i - n); a <= Math.min(this.w - 1, i + n); a++) {
      const k = b * this.w + a;
      if (!this.cells[k] && Math.hypot(a - i, b - j) * CELL <= SIGHT) { this.cells[k] = 1; this.changed = true; }
    }
  }

  /** Lets the picture catch up with what has been seen since the map was last open, spreading from the hero. True while it still moves. */
  clear(dt: number, x: number, z: number, passed: number) {
    let moves = false;
    this.cells.forEach((c, k) => {
      if (!c || this.shown[k] >= 1) return;
      moves = true;
      const far = Math.hypot(this.rect[0] + ((k % this.w) + 0.5) * CELL - x, this.rect[1] + (Math.floor(k / this.w) + 0.5) * CELL - z);
      if (passed > 0.25 + far * 0.02) this.shown[k] = Math.min(1, this.shown[k] + dt * 1.6);
    });
    if (moves) this.paint();
    return moves;
  }

  private paint() { const px = this.tex.image.data as Uint8Array; this.shown.forEach((s, k) => { px[k] = s * 255; }); this.tex.needsUpdate = true; }

  private store() {
    if (!this.changed) return;
    this.changed = false; this.since = 0;
    this.saved[this.id] = `${this.w}x${this.h}:${pack(this.cells)}`;
    if (this.keep) write(SECTION, this.saved);
  }
}
