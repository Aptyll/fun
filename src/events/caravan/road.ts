import * as THREE from 'three';

const STEP = 0.25;

/** A road as one smooth curve, asked by the metres walked along it. Before its first and past its last point it goes straight on. */
export class Road {
  readonly length: number;
  private readonly x: number[] = []; private readonly z: number[] = []; // every STEP metres

  constructor(points: [number, number][]) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
    curve.arcLengthDivisions = 400;
    this.length = curve.getLength();
    const n = Math.round(this.length / STEP);
    for (let i = 0; i <= n; i++) { const p = curve.getPointAt(i / n); this.x.push(p.x); this.z.push(p.z); }
  }

  at(s: number, out: { x: number; z: number }) {
    const { x, z } = this, n = x.length - 1, k = (s / this.length) * n, i = THREE.MathUtils.clamp(Math.floor(k), 0, n - 1), f = k - i;
    out.x = x[i] + (x[i + 1] - x[i]) * f; out.z = z[i] + (z[i + 1] - z[i]) * f;
    return out;
  }
  /** Which way it leads between two points on it. */
  heading(from: number, to: number) { const a = this.at(from, { x: 0, z: 0 }), b = this.at(to, { x: 0, z: 0 }); return Math.atan2(b.x - a.x, b.z - a.z); }
}
