import * as THREE from 'three';
import { U } from '../render/material';

export interface Capsule { a: THREE.Vector3; b: THREE.Vector3; r: number }
export interface ClothTuning {
  /** Pull back toward the modelled shape, per second, at the top and at the hem. */
  hold: [number, number];
  /** Capsules this sheet rests against. */
  solids: Capsule[];
  wind: number;
}

const v = new THREE.Vector3();

/**
 * Small Verlet sheet. The rest grid follows one bone, the top row is sewn to it, and the rest
 * swings under gravity, wind and its own momentum. The render mesh is a smooth surface through the grid.
 */
export class Cloth {
  readonly mesh: THREE.Mesh;
  private p: Float32Array; private prev: Float32Array; private goal: Float32Array;
  private rest: Float64Array;
  /** Threads between grid points, side by side in plain arrays because they are walked five times a step: where both ends lie in `p`, how long and how stiff it is, and whether either end can move. */
  private from: Uint16Array; private to: Uint16Array; private len: Float64Array; private stiff: Float64Array; private freeA: Uint8Array; private freeB: Uint8Array;
  /** The spots on the sheet that render vertices lie over. Several vertices share one: both faces of the cloth, and seams. */
  private spot: Uint16Array;
  private idx: Uint16Array; private w: Float32Array; private wu: Float32Array; private wv: Float32Array; private off: Float32Array;
  private laid: Float64Array; // for each spot this frame: its place, the way along the sheet, the way across, and the way out of it
  private lean: Float32Array; // how each vertex is turned away from the sheet it lies on: along it, across it, and out of it
  private pos: THREE.BufferAttribute; private nor: THREE.BufferAttribute;
  private fresh = true;

  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, readonly cols: number, readonly rows: number, rest: number[],
    origin: THREE.Vector3, private scale: number, private tune: ClothTuning) {
    const n = cols * rows;
    this.rest = Float64Array.from(rest, (x, i) => x - origin.getComponent(i % 3)); // rest grid measured from its bone
    this.p = new Float32Array(n * 3); this.prev = new Float32Array(n * 3); this.goal = new Float32Array(n * 3);
    const links: { a: number; b: number; len: number; k: number }[] = [];
    const link = (a: number, b: number, k: number) => {
      if (b < cols) return; // both ends are sewn on
      const d = Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1], rest[a * 3 + 2] - rest[b * 3 + 2]);
      links.push({ a, b, len: d * scale, k });
    };
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const c = j * cols + i;
      if (i + 1 < cols) link(c, c + 1, 0.5);
      if (j + 1 < rows) link(c, c + cols, 0.5);
      if (i + 1 < cols && j + 1 < rows) { link(c, c + cols + 1, 0.3); link(c + 1, c + cols, 0.3); }
      if (i + 2 < cols) link(c, c + 2, 0.12);
      if (j + 2 < rows) link(c, c + 2 * cols, 0.12);
    }
    this.from = Uint16Array.from(links, (l) => l.a * 3); this.to = Uint16Array.from(links, (l) => l.b * 3);
    this.len = Float64Array.from(links, (l) => l.len);
    this.freeA = Uint8Array.from(links, (l) => (l.a < cols ? 0 : 1)); this.freeB = Uint8Array.from(links, (l) => (l.b < cols ? 0 : 1));
    this.stiff = Float64Array.from(links, (l, i) => l.k / 0.5 / (this.freeA[i] + this.freeB[i]));
    // --- bind each spot under a render vertex to the 4x4 grid points around it
    const uvo = geo.getAttribute('_cloth'), N = uvo.count, spots = new Map<string, number>(), first: number[] = [];
    this.off = new Float32Array(N);
    this.spot = Uint16Array.from({ length: N }, (_, q) => {
      const key = `${uvo.getX(q)},${uvo.getY(q)}`;
      this.off[q] = uvo.getZ(q);
      if (!spots.has(key)) { spots.set(key, first.length); first.push(q); }
      return spots.get(key)!;
    });
    const M = first.length;
    this.idx = new Uint16Array(M * 16); this.w = new Float32Array(M * 16); this.wu = new Float32Array(M * 16); this.wv = new Float32Array(M * 16); this.laid = new Float64Array(M * 12);
    const curve = (x: number, count: number) => {
      const f = Math.min(count - 1 - 1e-5, Math.max(0, x * (count - 1))), i = Math.floor(f), t = f - i, t2 = t * t, t3 = t2 * t;
      const w = [-t3 + 2 * t2 - t, 3 * t3 - 5 * t2 + 2, -3 * t3 + 4 * t2 + t, t3 - t2].map((q) => q / 2);
      const d = [-3 * t2 + 4 * t - 1, 9 * t2 - 10 * t, -9 * t2 + 8 * t + 1, 3 * t2 - 2 * t].map((q) => q / 2);
      const at = [0, 1, 2, 3];
      if (i === 0) { w[1] += 2 * w[0]; w[2] -= w[0]; w[0] = 0; d[1] += 2 * d[0]; d[2] -= d[0]; d[0] = 0; at[0] = 1; } // extend the edge in a straight line
      if (i + 2 > count - 1) { w[2] += 2 * w[3]; w[1] -= w[3]; w[3] = 0; d[2] += 2 * d[3]; d[1] -= d[3]; d[3] = 0; at[3] = 2; }
      return { id: at.map((k) => i - 1 + k), w, d };
    };
    for (let q = 0; q < M; q++) {
      const U = curve(uvo.getX(first[q]), cols), W = curve(uvo.getY(first[q]), rows);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const o = q * 16 + j * 4 + i;
        this.idx[o] = (W.id[j] * cols + U.id[i]) * 3;
        this.w[o] = U.w[i] * W.w[j]; this.wu[o] = U.d[i] * W.w[j]; this.wv[o] = U.w[i] * W.d[j];
      }
    }
    // --- pleats and sewn-on ornaments are finer than the grid, so their own normals are kept, measured against the sheet at rest
    this.lean = new Float32Array(N * 3);
    const own = geo.getAttribute('normal'), n0 = new THREE.Vector3(), du = new THREE.Vector3(), dv = new THREE.Vector3(), out = new THREE.Vector3();
    for (let q = 0; q < N; q++) {
      du.set(0, 0, 0); dv.set(0, 0, 0);
      for (let k = this.spot[q] * 16, end = k + 16; k < end; k++) { v.fromArray(rest, this.idx[k]); du.addScaledVector(v, this.wu[k]); dv.addScaledVector(v, this.wv[k]); }
      out.crossVectors(du, dv).normalize(); du.normalize(); dv.crossVectors(out, du);
      n0.fromBufferAttribute(own, q).normalize();
      v.set(n0.dot(du), n0.dot(dv), n0.dot(out)).toArray(this.lean, q * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setIndex(geo.index); g.setAttribute('uv', geo.getAttribute('uv'));
    g.setAttribute('position', (this.pos = new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage)));
    g.setAttribute('normal', (this.nor = new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage)));
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }

  reset() { this.fresh = true; }
  /** Not yet hanging: it has to settle before it is shown. */
  get new() { return this.fresh; }

  step(dt: number, t: number, bone: THREE.Matrix4, floor: number) {
    const { p, prev, goal, rest, cols, rows, tune, from, to, len, stiff, freeA, freeB } = this, n = cols * rows, s = this.scale, e = bone.elements;
    const [e0, e1, e2, , e4, e5, e6, , e8, e9, e10, , e12, e13, e14] = e;
    for (let o = 0; o < n * 3; o += 3) {
      const x = rest[o], y = rest[o + 1], z = rest[o + 2];
      goal[o] = e0 * x + e4 * y + e8 * z + e12; goal[o + 1] = e1 * x + e5 * y + e9 * z + e13; goal[o + 2] = e2 * x + e6 * y + e10 * z + e14;
    }
    if (this.fresh) { p.set(goal); prev.set(goal); this.fresh = false; }
    if (dt <= 0) return;
    const drag = Math.exp(-3.6 * dt), g = 9.8 * dt * dt;
    const gust = (0.5 + 0.5 * Math.sin(t * 0.9)) * (0.6 + 0.4 * Math.sin(t * 2.3 + 1)) * (1 + 1.5 * U.uWind.value.x) * tune.wind * dt * dt;
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / cols), o = i * 3, f = row / (rows - 1);
      if (row === 0) { for (let k = 0; k < 3; k++) { prev[o + k] = p[o + k]; p[o + k] = goal[o + k]; } continue; }
      const hold = 1 - Math.exp(-(tune.hold[0] + (tune.hold[1] - tune.hold[0]) * Math.sqrt(f)) * dt);
      const wave = Math.sin(t * 4.1 + (i % cols) * 0.9 - row * 0.6) * 0.5 + 0.8;
      let dx = (p[o] - prev[o]) * drag - gust * wave * f, dy = (p[o + 1] - prev[o + 1]) * drag - g, dz = (p[o + 2] - prev[o + 2]) * drag + gust * 0.45 * wave * f;
      const fast = Math.min(6, Math.sqrt(dx * dx + dz * dz) / dt); // cloth pulled through the air ripples from the shoulders down
      if (fast > 1) { const flap = Math.sin(t * 13 - row * 0.95 + (i % cols) * 0.45) * (fast - 1) * tune.wind * 0.75 * f * dt * dt; dy += flap; const q = flap * 0.6 / (fast * dt); const sx = dx; dx -= dz * q; dz += sx * q; }
      const l = Math.sqrt(dx * dx + dy * dy + dz * dz), top = 16 * dt;
      if (l > top) { dx *= top / l; dy *= top / l; dz *= top / l; }
      prev[o] = p[o]; prev[o + 1] = p[o + 1]; prev[o + 2] = p[o + 2];
      p[o] += dx + (goal[o] - p[o]) * hold; p[o + 1] += dy + (goal[o + 1] - p[o + 1]) * hold; p[o + 2] += dz + (goal[o + 2] - p[o + 2]) * hold;
    }
    for (let it = 0; it < 5; it++) {
      for (let i = 0; i < from.length; i++) {
        const A = from[i], B = to[i], x = p[B] - p[A], y = p[B + 1] - p[A + 1], z = p[B + 2] - p[A + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-5;
        const e = ((d - len[i]) / d) * stiff[i];
        if (freeA[i]) { p[A] += x * e; p[A + 1] += y * e; p[A + 2] += z * e; }
        if (freeB[i]) { p[B] -= x * e; p[B + 1] -= y * e; p[B + 2] -= z * e; }
      }
      if (it % 2 === 0) this.collide(floor, s);
    }
  }

  private collide(floor: number, s: number) {
    const { p, cols, rows } = this;
    for (const c of this.tune.solids) {
      const ax = c.a.x, ay = c.a.y, az = c.a.z, bx = c.b.x - ax, by = c.b.y - ay, bz = c.b.z - az, bb = bx * bx + by * by + bz * bz || 1e-6, r = c.r * s;
      for (let o = cols * 3; o < cols * rows * 3; o += 3) {
        const x = p[o] - ax, y = p[o + 1] - ay, z = p[o + 2] - az, t = Math.min(1, Math.max(0, (x * bx + y * by + z * bz) / bb));
        const nx = x - bx * t, ny = y - by * t, nz = z - bz * t, d2 = nx * nx + ny * ny + nz * nz;
        if (d2 < r * r) { const d = Math.sqrt(d2) || 1e-4, k = (r - d) / d; p[o] += nx * k; p[o + 1] += ny * k; p[o + 2] += nz * k; }
      }
    }
    for (let o = cols * 3 + 1; o < cols * rows * 3; o += 3) if (p[o] < floor + 0.03) p[o] = floor + 0.03;
  }

  /** Lays the render mesh over the simulated grid. */
  skin() {
    const { p, idx, w, wu, wv, off, lean, laid, spot } = this, P = this.pos.array as Float32Array, Q = this.nor.array as Float32Array, s = this.scale;
    for (let j = 0, o = 0; j < laid.length; j += 12) {
      let x = 0, y = 0, z = 0, ux = 0, uy = 0, uz = 0, vx = 0, vy = 0, vz = 0;
      for (const end = o + 16; o < end; o++) {
        const i = idx[o], a = p[i], b = p[i + 1], c = p[i + 2], f = w[o], g = wu[o], h = wv[o];
        x += a * f; y += b * f; z += c * f;
        ux += a * g; uy += b * g; uz += c * g;
        vx += a * h; vy += b * h; vz += c * h;
      }
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1e-6; nx /= l; ny /= l; nz /= l;
      const lu = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1e-6; ux /= lu; uy /= lu; uz /= lu;
      laid[j] = x; laid[j + 1] = y; laid[j + 2] = z;
      laid[j + 3] = ux; laid[j + 4] = uy; laid[j + 5] = uz;
      laid[j + 6] = ny * uz - nz * uy; laid[j + 7] = nz * ux - nx * uz; laid[j + 8] = nx * uy - ny * ux;
      laid[j + 9] = nx; laid[j + 10] = ny; laid[j + 11] = nz;
    }
    for (let q = 0, i = 0; q < off.length; q++, i += 3) {
      const j = spot[q] * 12, h = off[q] * s, a = lean[i], b = lean[i + 1], c = lean[i + 2], nx = laid[j + 9], ny = laid[j + 10], nz = laid[j + 11];
      P[i] = laid[j] + nx * h; P[i + 1] = laid[j + 1] + ny * h; P[i + 2] = laid[j + 2] + nz * h;
      Q[i] = laid[j + 3] * a + laid[j + 6] * b + nx * c;
      Q[i + 1] = laid[j + 4] * a + laid[j + 7] * b + ny * c;
      Q[i + 2] = laid[j + 5] * a + laid[j + 8] * b + nz * c;
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
  }
}
