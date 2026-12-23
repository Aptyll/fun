import * as THREE from 'three';
import { patch } from '../../render/material';
import type { Assets } from '../../world/assets';
import { col, grassMaterial, shuffle, tagged, tuft } from '../../world/foliage';
import { trodden } from './finds';
import { type Pieces } from '../../world/land';
import { block, edgeDist, fbm2, heightAt, noise2, pathDist, rng, smooth } from '../../world/layout';
import { CRACKS } from '../../world/paving';
import { instanced, place, type Placement } from '../../world/scatter';
import { AMBER, cluster, crystalMaterial, fallenLeaf, GLASS, SHAPES, tree, VIOLET } from './crystal';
import type { Hold } from './props';
import { CAPS, ELDER, GEMS, SPIRES, TREES, WATER } from './plan';

const inSpring = (x: number, z: number, m = 0) => Math.hypot(x - ELDER.x, z - ELDER.z) < ELDER.pool + 0.9 + m;

/** Crystal trees, clusters on the ground and the great spires standing in the drop. */
export function* buildCrystals(holds: Hold[]): Pieces<THREE.Group> {
  const root = new THREE.Group(), mat = crystalMaterial();
  root.add(instanced(yield* tree(SHAPES.elder), mat, [{ m: place(ELDER.x, heightAt(ELDER.x, ELDER.z) + 0.1, ELDER.z, 0.3, 1) }]));
  block(ELDER.x, ELDER.z, ELDER.pool + 0.35);
  for (const k of ['glassA', 'glassB', 'glassC'] as const) {
    yield;
    const spots = TREES.filter((t) => t.k === k);
    root.add(instanced(yield* tree(SHAPES[k]), mat, spots.map((t) => ({ m: place(t.x, heightAt(t.x, t.z) - 0.05, t.z, t.ry, t.s) })), { cell: 24 }));
    for (const t of spots) block(t.x, t.z, (k === 'glassA' ? 0.95 : k === 'glassB' ? 0.75 : 0.55) * t.s);
  }
  yield;
  const fans = [cluster(1, 11, GLASS), cluster(2, 9, VIOLET, 0.95), cluster(3, 7, AMBER, 1.1)], r = rng(77), lists: Placement[][] = [[], [], []];
  for (const g of GEMS) {
    lists[g.v].push({ m: place(g.x, heightAt(g.x, g.z), g.z, g.ry, g.s) });
    for (let i = 0; i < 4; i++) { // offspring
      const a = r() * 6.28, q = g.s * (0.9 + r() * 1.3), x = g.x + Math.cos(a) * q, z = g.z + Math.sin(a) * q;
      if (pathDist(x, z) > 0.1 && edgeDist(x, z) > 0.2) lists[Math.floor(r() * 3)].push({ m: place(x, heightAt(x, z), z, r() * 6.28, g.s * (0.22 + r() * 0.3)) });
    }
  }
  for (let i = 0; i < 260; i++) { // seams of small crystal along the rim and under the walls
    const x = -61 + r() * 76, z = -21 + r() * 40, e = edgeDist(x, z);
    if (e < 0.3 || pathDist(x, z) < 0.5 || trodden(x, z) > 0.1 || inSpring(x, z, 0.5) || r() > smooth(3.4, 0.5, e) * smooth(0.42, 0.62, noise2(x * 0.3, z * 0.3, 14))) continue;
    lists[Math.floor(r() * 3)].push({ m: place(x, heightAt(x, z) - 0.03, z, r() * 6.28, 0.22 + r() * 0.42) });
  }
  // veins breaking out of the walls, leaning into the light
  for (const { p, ry, k } of holds) lists[p.x < -37 ? Math.floor(k * 3) : k < 0.62 ? 0 : 1].push({ m: place(p.x, p.y, p.z, ry + (r() - 0.5) * 0.5, 0.45 + k * k * 1.1, 0.75 + r() * 0.5) });
  for (const [i, g] of fans.entries()) { yield; root.add(instanced(g, mat, lists[i])); }
  yield;
  // the oldest tree sheds a little gold on the stones and the water
  const shed: Placement[] = [], gold = [col('#ffd46a'), col('#e27a14'), col('#a8480c')];
  for (let i = 0; i < 620; i++) {
    const a = r() * 6.283, q = 1.6 + r() * r() * 10, x = ELDER.x + Math.cos(a) * q * 1.15, z = ELDER.z + Math.sin(a) * q, wet = heightAt(x, z) < WATER;
    if (wet && r() < 0.72) continue;
    shed.push({ m: place(x, (wet ? WATER : heightAt(x, z) + (pathDist(x, z) < 0 ? 0.09 : 0.03)) + 0.02, z, r() * 6.283, 0.16 + r() * 0.16, wet ? 0 : (r() - 0.5) * 0.5, wet ? 0 : (r() - 0.5) * 0.5), c: gold[Math.floor(r() * 3)] });
  }
  root.add(instanced(fallenLeaf(), mat, shed, { cell: 40, cast: false }));
  const far = crystalMaterial({ open: true, glow: 1.25 });
  fans.forEach((g, i) => root.add(instanced(g, far, SPIRES.filter((s) => s[5] === i).map(([x, y, z, s, ry]) => ({ m: place(x, y, z, ry, [s, s * 1.9, s]) })), { cell: 45, cast: false })));
  return root;
}

/** Button mushrooms a few centimetres high, thousands of them: the floor's own starlight. */
function buttons(): THREE.BufferGeometry {
  const p: number[] = [], n: number[] = [], c: number[] = [], r = rng(6);
  const tri = (a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3, ka: number, kb: number, kd: number, o: THREE.Vector3) => {
    for (const [q, k] of [[a, ka], [b, kb], [d, kd]] as const) { const m = q.clone().sub(o).normalize(); p.push(q.x, q.y, q.z); n.push(m.x, Math.max(m.y, 0.1), m.z); c.push(k, k, k); }
  };
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4 + r(), q = i ? 0.10 + r() * 0.2 : 0, x = Math.cos(a) * q, z = Math.sin(a) * q, h = 0.08 + r() * 0.13, w = 0.045 + r() * 0.05, o = new THREE.Vector3(x, h - w * 0.4, z), S = 7;
    const at = (k: number, rad: number, y: number) => new THREE.Vector3(x + Math.cos((k / S) * 6.283) * rad, y, z + Math.sin((k / S) * 6.283) * rad);
    for (let k = 0; k < S; k++) {
      tri(at(k, w * 0.62, h + w * 0.34), new THREE.Vector3(x, h + w * 0.55, z), at(k + 1, w * 0.62, h + w * 0.34), 0.75, 0.6, 0.75, o);
      tri(at(k, w, h), at(k, w * 0.62, h + w * 0.34), at(k + 1, w, h), 1.4, 0.75, 1.4, o); tri(at(k + 1, w, h), at(k, w * 0.62, h + w * 0.34), at(k + 1, w * 0.62, h + w * 0.34), 1.4, 0.75, 0.75, o);
    }
    for (let k = 0; k < 3; k++) { const e = (k / 3) * 6.283, f = e + 2.1; tri(new THREE.Vector3(x + Math.cos(e) * w * 0.3, -0.02, z + Math.sin(e) * w * 0.3), new THREE.Vector3(x, h, z), new THREE.Vector3(x + Math.cos(f) * w * 0.3, -0.02, z + Math.sin(f) * w * 0.3), 0.3, 0.7, 0.3, o); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}

export function* buildFungi(A: Assets): Pieces<THREE.Group> {
  const root = new THREE.Group(), K = A.own.glasswood, r = rng(515), bag: Record<string, Placement[]> = {};
  const put = (k: string, x: number, z: number, s: number, dy = -0.05) => (bag[k] ??= []).push({ m: place(x, heightAt(x, z) + dy, z, r() * 6.28, s) });
  for (const c of CAPS) {
    (bag[c.k] ??= []).push({ m: place(c.x, heightAt(c.x, c.z) - 0.05, c.z, c.ry, c.s) });
    block(c.x, c.z, 0.7 * c.s);
    const kin = c.k === 'giant0' || c.k === 'giant3' ? 'honey' : 'aqua';
    for (let i = 0; i < 5; i++) {
      const a = r() * 6.28, q = 0.9 + r() * 1.7, x = c.x + Math.cos(a) * q, z = c.z + Math.sin(a) * q;
      if (pathDist(x, z) > 0.2 && edgeDist(x, z) > 0.4 && !inSpring(x, z)) put(`${kin}${r() < 0.5 ? 0 : 1}`, x, z, 0.55 + r() * 0.6);
    }
  }
  const small: Placement[] = [], hot = new THREE.Color(1.0, 0.55, 0.16), cool = new THREE.Color(0.18, 0.85, 0.74), pale = new THREE.Color(0.5, 0.8, 0.95);
  for (let i = 0; i < 9000; i++) {
    if (i % 250 === 0) yield;
    const x = -62 + r() * 78, z = -21 + r() * 41, e = edgeDist(x, z), p = pathDist(x, z);
    if (e < 0.3 || p < -0.05 || trodden(x, z) > 0.1 || inSpring(x, z, -0.4)) continue;
    const bed = smooth(0.54, 0.72, fbm2(x * 0.32, z * 0.32, 40)), warm = smooth(-34, -46, x) * 0.6 + 0.12 > noise2(x * 0.16, z * 0.16, 41);
    if (r() < 0.05 * bed + 0.012 * smooth(2.2, 0.4, p)) put(warm ? `honey${r() < 0.6 ? 0 : 1}` : `aqua${r() < 0.6 ? 0 : 1}`, x, z, 0.45 + r() * 0.65);
    if (r() < bed * 0.6 + smooth(1.6, 0.2, p) * 0.10) small.push({ m: place(x, heightAt(x, z), z, r() * 6.28, 0.6 + r() * 0.7), c: (warm ? hot : r() < 0.8 ? cool : pale).clone().multiplyScalar(0.6 + r() * 0.6) });
  }
  for (const [n, l] of Object.entries(bag)) root.add(instanced(K.geo[n], K.mat, l, { cast: n.startsWith('giant') }));
  const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide }), {
    color: 'totalEmissiveRadiance += uHush*diffuseColor.rgb*(0.75 + 0.35*sin(uTime*0.9 + vWPos.x*1.3 + vWPos.z*1.9)); diffuseColor.rgb *= 0.8;',
  });
  root.add(tagged(instanced(buttons(), mat, shuffle(small, r), { cell: 14, cast: false })));
  return root;
}

/** Pale cave sedge and moss tufts, thick by the water and thin on bare rock. */
export function* buildSedge(): Pieces<THREE.Group> {
  const root = new THREE.Group(), mat = grassMaterial(), r = rng(808), lists: Placement[][] = [[], [], []];
  const geos = [tuft(1, 9, 0.42, 0.045, 0.24), tuft(2, 9, 0.66, 0.04, 0.2), tuft(3, 11, 0.24, 0.05, 0.28)];
  const teal = col('#46b09c'), blue = col('#6a78cc'), pale = col('#bdeccb'), dark = col('#23486c');
  for (let x = -62; x < 16; x += 0.29, yield) for (let z = -21; z < 20; z += 0.29) {
    const wx = x + (r() - 0.5) * 0.3, wz = z + (r() - 0.5) * 0.3, e = edgeDist(wx, wz);
    if (e < 0.25 || trodden(wx, wz) > 0.4 || inSpring(wx, wz, -0.7)) continue;
    const p = pathDist(wx, wz), n = fbm2(wx * 0.3, wz * 0.3, 61), wet = smooth(9, 5.5, Math.hypot(wx - ELDER.x, wz - ELDER.z));
    if (r() > smooth(-0.6, 1.2, p + (n - 0.5) * 2.2) * (0.16 + 0.85 * smooth(0.42, 0.62, n) + wet * 0.6)) continue;
    const tall = Math.max(wet, smooth(0.8, 3, p) * smooth(0.48, 0.64, n)), k = r() < tall * 0.7 ? 1 : r() < 0.5 ? 2 : 0, v = fbm2(wx * 0.18, wz * 0.18, 71);
    lists[k].push({ m: place(wx, heightAt(wx, wz) - 0.03, wz, r() * 6.28, 0.75 + r() * 0.55), c: teal.clone().lerp(blue, smooth(0.45, 0.62, v)).lerp(pale, smooth(0.5, 0.34, v) * 0.6 + r() * 0.15).lerp(dark, r() * 0.45) });
  }
  const sprig = CRACKS.map(([x, z, s]): Placement => ({ m: place(x, heightAt(x, z), z, r() * 6.28, s), c: teal.clone().lerp(pale, r() * 0.4).lerp(dark, r() * 0.5) }));
  root.add(tagged(instanced(tuft(4, 7, 0.2, 0.034, 0.09), mat, shuffle(sprig, r), { cell: 12, cast: false })));
  for (const [i, g] of geos.entries()) { yield; root.add(tagged(instanced(g, mat, shuffle(lists[i], r), { cell: 12, cast: false }))); }
  return root;
}
