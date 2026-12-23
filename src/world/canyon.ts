import * as THREE from 'three';
import { patch } from '../render/material';
import type { Assets, Kit } from './assets';
import { edgeDist, heightAt, LEDGES, noise2, OUTLINE, rimDist, rng } from './layout';
import { instanced, place, type Placement } from './scatter';

/**
 * The drop and everything in it. Rock is full size, while the ruins and trees on the far crags are built at about
 * half size and sit 35 to 60 m down: the eye takes them for full size, so the canyon reads as far larger than it is.
 * None of it can be reached, casts shadows or blocks movement.
 */
export interface Crag { k: 'crag0' | 'crag1' | 'crag2' | 'needle'; x: number; y: number; z: number; ry: number; s?: number; trees?: number; top?: 'tower0' | 'tower1' | 'court'; ts?: number; tr?: number }

/** Causeway runs: from, to, and how far along each end the road has fallen away (0 to 1). */
export interface Road { a: [number, number, number]; b: [number, number, number]; gap?: [number, number] }
/** What stands in the drop. `trees` are three small tree shapes, shared out at random. `rock` is a map's own kit of crags with the same names; ruins still come from the shared one. */
export interface CanyonPlan { crags: Crag[]; roads: Road[]; trees: THREE.BufferGeometry[]; rock?: Kit }

const ROAD_SCALE = 0.5, MODULE = 12 * ROAD_SCALE;

/** Small autumn tree that only has to hold up at 10 to 40 pixels tall. */
export function tinyTree(seed: number, lobes: number, deep: string, mid: string, top: string): THREE.BufferGeometry {
  const r = rng(seed), p: number[] = [], n: number[] = [], c: number[] = [];
  const cd = new THREE.Color(deep), cm = new THREE.Color(mid), ct = new THREE.Color(top), q = new THREE.Color(), v = new THREE.Vector3(), d = new THREE.Vector3();
  const tri = (pts: THREE.Vector3[], nor: THREE.Vector3, col: THREE.Color) => pts.forEach((e) => { p.push(e.x, e.y, e.z); n.push(nor.x, nor.y, nor.z); c.push(col.r, col.g, col.b); });
  const bark = new THREE.Color('#4a3230');
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * 6.28, b = a + 1.57, w = 0.22;
    tri([new THREE.Vector3(Math.cos(a) * w, -0.6, Math.sin(a) * w), new THREE.Vector3(0, 3.4, 0), new THREE.Vector3(Math.cos(b) * w, -0.6, Math.sin(b) * w)], new THREE.Vector3(Math.cos(a), 0.2, Math.sin(a)).normalize(), bark);
  }
  for (let l = 0; l < lobes; l++) {
    const t = l / (lobes - 1), a = l * 2.4 + r(), R = 1.75 - t * 0.95, off = (1 - t) * 1.0 + 0.1, cx = Math.cos(a) * off, cy = 2.1 + t * 3.7, cz = Math.sin(a) * off;
    const ico = new THREE.IcosahedronGeometry(1, 1).getAttribute('position');
    for (let i = 0; i < ico.count; i += 3) {
      const pts = [0, 1, 2].map((j) => { v.fromBufferAttribute(ico, i + j); return new THREE.Vector3(cx + v.x * R * 0.82, cy + v.y * R * 0.62, cz + v.z * R * 0.82); });
      d.fromBufferAttribute(ico, i).normalize();
      tri(pts, d, q.copy(cd).multiplyScalar(0.7));
    }
    for (let i = 0; i < 60; i++) {
      const y = 1 - 1.6 * r(), g = r() * 6.28, s = Math.sqrt(Math.max(0, 1 - y * y));
      d.set(Math.cos(g) * s, y, Math.sin(g) * s);
      const lump = 0.8 + 0.35 * noise2(d.x * 3 + l * 7 + 20, d.z * 3 + d.y * 2 + 20, seed), L = 0.34 + r() * 0.3;
      const o = new THREE.Vector3(cx + d.x * R * lump, cy + d.y * R * 0.76 * lump, cz + d.z * R * lump), e = () => new THREE.Vector3((r() - 0.5) * L, (r() - 0.7) * L, (r() - 0.5) * L).multiplyScalar(1.7);
      const h = 0.5 * (y * 0.5 + 0.5) + 0.3 * t + (r() - 0.3) * 0.4;
      q.copy(cd).lerp(cm, Math.min(1, h * 2)).lerp(ct, Math.max(0, h * 2 - 1));
      tri([o, o.clone().add(e()), o.clone().add(e())], d, q);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}

export function buildCanyon(A: Assets, plan: CanyonPlan): THREE.Group {
  const root = new THREE.Group(), r = rng(4242), K = A.canyon, R = plan.rock ?? K, bag: Record<string, Placement[]> = {};
  const put = (n: string, m: THREE.Matrix4, tint = 1) => { (bag[n] ??= []).push({ m, c: new THREE.Color(tint, tint, tint) }); };
  const trees: Placement[][] = [[], [], []];

  // --- drop trees onto whatever shelves the rock offers
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), probes = new Map<string, THREE.Mesh>();
  const shelf = (k: string, x: number, z: number) => {
    let m = probes.get(k);
    if (!m) probes.set(k, (m = new THREE.Mesh(R.geo[k], new THREE.MeshBasicMaterial())));
    ray.set(new THREE.Vector3(x, 20, z), down);
    const h = ray.intersectObject(m)[0];
    return h?.face && h.face.normal.y > 0.8 ? h.point : null;
  };
  for (const c of plan.crags) {
    const s = c.s ?? 1, m = place(c.x, c.y, c.z, c.ry, s);
    put(c.k, m, 0.9 + r() * 0.15);
    const box = R.geo[c.k].boundingBox ?? (R.geo[c.k].computeBoundingBox(), R.geo[c.k].boundingBox!);
    if (c.top) put(c.top, place(c.x, c.y - 0.6, c.z, c.ry + (c.tr ?? 0), c.ts ?? 0.5));
    for (let i = 0, got = 0; i < 90 && got < (c.trees ?? 0) * 2; i++) {
      const lx = box.min.x + r() * (box.max.x - box.min.x), lz = box.min.z + r() * (box.max.z - box.min.z);
      if (c.top && Math.hypot(lx, lz) * s < (c.top === 'court' ? 5.2 : 2.6)) continue;
      const p = shelf(c.k, lx, lz);
      if (!p) continue;
      // groves: a parent and a couple of smaller neighbours
      p.applyMatrix4(m);
      trees[Math.floor(r() * 3)].push({ m: place(p.x, p.y, p.z, r() * 6.28, (0.42 + r() * 0.24) * (0.9 + s * 0.15)), c: new THREE.Color().setScalar(0.85 + r() * 0.3) });
      got++;
    }
  }

  for (const { a, b, gap } of plan.roads) {
    const A3 = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A3), L = Math.hypot(D.x, D.z), ry = Math.atan2(-D.z, D.x), n = Math.max(1, Math.round(L / MODULE)), sx = L / (n * MODULE);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, p = A3.clone().addScaledVector(D, t);
      if (gap && t > gap[0] && t < gap[1]) continue;
      // the span before a gap ends ragged, and the one after it is turned to face back across
      const before = gap && t < gap[0] && t + 1 / n > gap[0], after = gap && t > gap[1] && t - 1 / n < gap[1];
      const slope = Math.atan2(D.y, L);
      put(before || after ? 'causeway2' : `causeway${i % 2}`, place(p.x, p.y, p.z, after ? ry + Math.PI : ry, [ROAD_SCALE * sx, ROAD_SCALE, ROAD_SCALE], 0, after ? -slope : slope));
    }
  }

  // --- the plateau's own foot: only faces turned toward the camera can ever be seen
  let last = new THREE.Vector2(1e3, 0);
  for (const ring of [OUTLINE, ...LEDGES.map((l) => l.ring)]) for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L;
    if (edgeDist(a[0] + nx, a[1] + nz) > 0) { nx = -nx; nz = -nz; }
    if (nz < -0.35 || last.distanceTo(new THREE.Vector2(...a)) < 9) continue;
    last = new THREE.Vector2(...a);
    if (ring !== OUTLINE && rimDist(...a) > -8) continue; // the way down to a ledge
    const sunk = ring === OUTLINE ? 0 : heightAt(...a);
    put(i % 2 ? 'crag0' : 'crag2', place(a[0] - nx * 4.4, sunk - 8.5 - r() * 2.5, a[1] - nz * 4.4, Math.atan2(nx, nz) + (r() - 0.5) * 0.3, 0.9), 0.95);
  }

  for (const [n, list] of Object.entries(bag)) { const k = R.geo[n] ? R : K; root.add(instanced(k.geo[n], k.mat, list, { cell: 45, cast: false, order: 4 })); }
  const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), { open: true });
  plan.trees.forEach((g, i) => root.add(instanced(g, mat, trees[i], { cell: 60, cast: false, order: 4 })));
  return root;
}
