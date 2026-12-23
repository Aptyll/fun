import * as THREE from 'three';
import { floodAt } from '../../maps/moonwater/flood';
import { type Light, type PropGlow, Shine } from '../../props/glow';
import { COURT, CYAN, inCourt, MILLSTONE, MILLSTONES, POOLS, ROSE, at, waterLevel } from '../../maps/moonwater/plan';
import { courtFlowers } from '../../maps/moonwater/plants';
import { heightAt, pathDist, rng } from '../../world/layout';
import { place } from '../../world/scatter';

interface Bloom { x: number; y: number; z: number; ry: number; s: number; wait: number }

/** The flowers that open in the court when the water runs again: lotus in the pool, moonbells round the stones and along the edge. */
export class Blossom {
  readonly group = new THREE.Group();
  private beds: { mesh: THREE.InstancedMesh; list: Bloom[] }[];
  private since = Infinity;
  private grown = false;

  private lights: { l: Light; b: Bloom; k: number }[] = [];

  constructor(glow: PropGlow) {
    const r = rng(88), { lotus, bell } = courtFlowers(), pool = POOLS[2], wet: Bloom[] = [], dry: Bloom[] = [];
    for (let i = 0; i < 400 && wet.length < 16; i++) {
      const u = pool.u[0] + 0.6 + r() * (pool.u[1] - pool.u[0] - 1.2), v = pool.v[0] + 0.6 + r() * (pool.v[1] - pool.v[0] - 1.2), [x, z] = at(u, v);
      if (Math.hypot(u + 46.4, v + 5.6) < 1.3 || wet.some((o) => Math.hypot(o.x - x, o.z - z) < 0.62)) continue; // the heron stands and pours there
      wet.push({ x, y: waterLevel(pool) + 0.02, z, ry: r() * 6.28, s: 1.0 + r() * 0.7, wait: 0 });
    }
    for (let i = 0; i < 3000 && dry.length < 90; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * (COURT.r + 0.8), u = COURT.u + Math.cos(a) * d, v = COURT.v + Math.sin(a) * d, [x, z] = at(u, v);
      const stone = Math.min(...MILLSTONES.map((s) => Math.hypot(s.u - u, s.v - v))) - MILLSTONE;
      if (!inCourt(u, v, 0.8) || stone < 0.08 || pathDist(x, z) < 0.25 || (stone > 0.6 && d < COURT.r - 1.2) || r() > 0.5) continue;
      dry.push({ x, y: heightAt(x, z) - 0.02, z, ry: r() * 6.28, s: 0.75 + r() * 0.6, wait: 0 });
    }
    this.beds = ([[lotus, wet], [bell, dry]] as const).map(([[geo, mat], list]) => {
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      mesh.receiveShadow = true;
      this.group.add(mesh);
      return { mesh, list };
    });
    const shine = (list: Bloom[], every: number, c: THREE.Color, size: number, k: number) => list.forEach((b, i) => { if (i % every === 0) this.lights.push({ l: glow.add(Shine.Pool, new THREE.Vector3(b.x, b.y + 0.12, b.z), c, size), b, k }); });
    shine(wet, 3, ROSE, 1.7, 0.5); shine(dry, 6, CYAN, 1.9, 0.55);
    this.group.visible = false;
    this.lay(-1);
  }

  private lay(t: number) {
    let all = true;
    for (const { mesh, list } of this.beds) {
      list.forEach((b, i) => {
        const k = THREE.MathUtils.clamp((t - b.wait) / 1.3, 0, 1), s = k <= 0 ? 0.001 : k === 1 ? 1 : 1 - Math.exp(-5.5 * k) * Math.cos(k * 9); // springs open
        all &&= k === 1;
        mesh.setMatrixAt(i, place(b.x, b.y, b.z, b.ry, b.s * Math.max(0.001, s)));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    for (const { l, b, k } of this.lights) l.power = k * THREE.MathUtils.clamp((t - b.wait) / 1.3, 0, 1);
    this.grown = all;
  }

  /** Opens them one after another, nearest to `from` first. */
  open(t: number, from: THREE.Vector3) {
    for (const { list } of this.beds) for (const b of list) b.wait = 0.3 + Math.hypot(b.x - from.x, b.z - from.z) * 0.26 + Math.max(0, floodAt(b.x, b.z)) * 2;
    this.since = t; this.grown = false; this.group.visible = true;
  }

  update(t: number) { if (!this.grown && t >= this.since) this.lay(t - this.since); }

  dispose() { this.group.removeFromParent(); for (const { mesh } of this.beds) { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); mesh.dispose(); } }
}
