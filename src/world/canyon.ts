import * as THREE from 'three';
import { patch } from '../render/material';
import type { Assets } from './assets';
import { edgeDist, noise2, OUTLINE, rng } from './layout';
import { instanced, place, type Placement } from './scatter';

/**
 * The drop and everything in it. Rock is full size, while the ruins and trees on the far crags are built at about
 * half size and sit 35 to 60 m down: the eye takes them for full size, so the canyon reads as far larger than it is.
 * None of it can be reached, casts shadows or blocks movement.
 */
interface Crag { k: 'crag0' | 'crag1' | 'crag2' | 'needle'; x: number; y: number; z: number; ry: number; s?: number; trees?: number; top?: 'tower0' | 'tower1' | 'court'; ts?: number; tr?: number }

const CRAGS: Crag[] = [
  // near walls: sharp and sunlit, they frame the view and set the scale for what lies behind
  { k: 'crag1', x: -3, y: -15, z: -48, ry: 0.15 },
  { k: 'crag2', x: 33, y: -2, z: -11, ry: 0.5 },
  { k: 'crag1', x: -39, y: -11, z: -49, ry: 2.7 },
  { k: 'crag0', x: -78, y: -6, z: -22, ry: 0.5 },
  // middle distance
  { k: 'crag0', x: 24, y: -31, z: -19, ry: -0.35, s: 0.7, trees: 3, top: 'court', ts: 0.5, tr: -0.5 },
  { k: 'crag1', x: 60, y: -24, z: -52, ry: -0.4, trees: 9 },
  { k: 'needle', x: 12, y: -34, z: -52, ry: 1.0, s: 0.8, trees: 2 },
  { k: 'crag0', x: -20, y: -36, z: -66, ry: 0.2, s: 0.8, trees: 7, top: 'court', ts: 0.48, tr: 0.35 },
  { k: 'crag2', x: -62, y: -32, z: -58, ry: 0.3, s: 0.9, trees: 7, top: 'tower1', ts: 0.55, tr: 0.2 },
  // far: silhouettes joined by the causeway
  { k: 'crag0', x: 25, y: -48, z: -88, ry: 0.4, s: 0.8, trees: 9, top: 'tower0', ts: 0.5, tr: 0.4 },
  { k: 'crag2', x: 38.5, y: -48, z: -56, ry: -0.2, s: 0.7, trees: 6, top: 'tower1', ts: 0.5, tr: 0.45 },
  { k: 'crag1', x: 50, y: -46, z: -92, ry: 0.3, trees: 12 },
  { k: 'crag2', x: -46, y: -47, z: -92, ry: -0.3, s: 0.8, trees: 7, top: 'tower0', ts: 0.5, tr: 0.1 },
  { k: 'crag1', x: -84, y: -42, z: -94, ry: 0.2, trees: 12, top: 'court', ts: 0.5, tr: -0.2 },
  { k: 'needle', x: -4, y: -46, z: -100, ry: 0.2, trees: 3 },
  { k: 'crag0', x: 4, y: -62, z: -74, ry: 1.2, s: 0.8, trees: 6 },
];

/** Causeway runs: from, to, and how far along each end the road has fallen away (0 to 1). */
const ROADS: { a: [number, number, number]; b: [number, number, number]; gap?: [number, number] }[] = [
  { a: [27.5, -48.6, -83], b: [37, -48.6, -60] },
  { a: [41, -49, -52.5], b: [50, -53, -36], gap: [0.45, 0.62] },
  { a: [20, -49, -86], b: [-15, -38, -70], gap: [0.38, 0.58] },
  { a: [-26, -37.5, -68], b: [-43, -47.5, -89] },
  { a: [-51, -48, -91], b: [-76, -43.5, -93], gap: [0.5, 0.6] },
  { a: [27, -32.5, -23], b: [44, -36, -36], gap: [0.42, 0.75] },
];

const ROAD_SCALE = 0.5, MODULE = 12 * ROAD_SCALE;

/** Small autumn tree that only has to hold up at 10 to 40 pixels tall. */
function tinyTree(seed: number, lobes: number, deep: string, mid: string, top: string): THREE.BufferGeometry {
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

export function buildCanyon(A: Assets): THREE.Group {
  const root = new THREE.Group(), r = rng(4242), K = A.canyon, bag: Record<string, Placement[]> = {};
  const put = (n: string, m: THREE.Matrix4, tint = 1) => { (bag[n] ??= []).push({ m, c: new THREE.Color(tint, tint, tint) }); };
  const trees: Placement[][] = [[], [], []];

  // --- drop trees onto whatever shelves the rock offers
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), probes = new Map<string, THREE.Mesh>();
  const shelf = (k: string, x: number, z: number) => {
    let m = probes.get(k);
    if (!m) probes.set(k, (m = new THREE.Mesh(K.geo[k], new THREE.MeshBasicMaterial())));
    ray.set(new THREE.Vector3(x, 20, z), down);
    const h = ray.intersectObject(m)[0];
    return h?.face && h.face.normal.y > 0.8 ? h.point : null;
  };
  for (const c of CRAGS) {
    const s = c.s ?? 1, m = place(c.x, c.y, c.z, c.ry, s);
    put(c.k, m, 0.9 + r() * 0.15);
    const box = K.geo[c.k].boundingBox ?? (K.geo[c.k].computeBoundingBox(), K.geo[c.k].boundingBox!);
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

  for (const { a, b, gap } of ROADS) {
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
  for (let i = 0; i < OUTLINE.length; i++) {
    const a = OUTLINE[i], b = OUTLINE[(i + 1) % OUTLINE.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L;
    if (edgeDist(a[0] + nx, a[1] + nz) > 0) { nx = -nx; nz = -nz; }
    if (nz < -0.35 || last.distanceTo(new THREE.Vector2(...a)) < 9) continue;
    last = new THREE.Vector2(...a);
    put(i % 2 ? 'crag0' : 'crag2', place(a[0] - nx * 4.4, -8.5 - r() * 2.5, a[1] - nz * 4.4, Math.atan2(nx, nz) + (r() - 0.5) * 0.3, 0.9), 0.95);
  }

  for (const [n, list] of Object.entries(bag)) root.add(instanced(K.geo[n], K.mat, list, { cell: 45, cast: false }));
  const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), { open: true });
  [tinyTree(3, 6, '#7c3319', '#b9541f', '#dd7c36'), tinyTree(8, 7, '#7a3418', '#c0641f', '#e0913f'), tinyTree(14, 5, '#87501f', '#c98a30', '#ecb654')]
    .forEach((g, i) => root.add(instanced(g, mat, trees[i], { cell: 60, cast: false })));
  return root;
}
