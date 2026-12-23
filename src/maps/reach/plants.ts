import * as THREE from 'three';
import type { Assets } from '../../world/assets';
import { Builder, col, flower, grassMaterial, petalMaterial, shuffle, tagged, tuft } from '../../world/foliage';
import { piece, type Pieces } from '../../world/land';
import { block, edgeDist, fbm2, heightAt, pathDist, rng, smooth } from '../../world/layout';
import { instanced, place, type Placement } from '../../world/scatter';
import { trodden } from './finds';
import { poolDepth } from './plan';

const UP = new THREE.Vector3(0, 1, 0);

/** Palm crown: arching fronds, each a rib with two rows of drooping leaflets. Old fronds hang yellow below the green ones. */
function crown(seed: number, fronds: number, L: number): THREE.BufferGeometry {
  const b = new Builder(), r = rng(seed), deep = col('#1c4430'), mid = col('#4a7a38'), tip = col('#a9a84c'), dry = col('#b98a48'), rib = col('#a9a25a');
  for (let i = 0; i < fronds; i++) {
    const t = i / (fronds - 1), a = i * 2.39996 + r() * 0.3, len = L * (0.8 + 0.3 * r()) * (0.72 + 0.28 * Math.sin(t * 2.6 + 0.4)), rise = 1.15 - t * 1.75, old = t > 0.86;
    const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), side = new THREE.Vector3(-out.z, 0, out.x), ph = r() * 6.28, twist = (r() - 0.5) * 0.7;
    const at = (s: number) => out.clone().multiplyScalar(len * s * (1 - 0.18 * s)).addScaledVector(UP, len * (rise * s - (0.86 + 0.25 * t) * s * s)).addScaledVector(side, twist * s * s * len * 0.3);
    const N = 17, nor = new THREE.Vector3();
    let last: number[] | null = null;
    for (let k = 0; k <= N; k++) {
      const s = k / N, p = at(s), d = at(Math.min(1, s + 0.02)).sub(at(Math.max(0, s - 0.02))).normalize(), n = new THREE.Vector3().crossVectors(side, d).normalize();
      if (n.y < 0) n.negate();
      const w = 0.035 * (1 - s * 0.8), c = rib.clone().multiplyScalar(0.7 + s * 0.4), row = [b.v(p.clone().addScaledVector(side, -w), n, c, s, ph), b.v(p.clone().addScaledVector(side, w), n, c, s, ph)];
      if (last) b.i.push(last[0], last[1], row[0], row[0], last[1], row[1]);
      last = row;
      if (k < 2) continue;
      for (const q of [-1, 1]) for (const h of [0, 0.5]) {
        const s2 = Math.min(1, s + h / N), base = at(s2), LL = len * 0.30 * Math.sin(Math.min(1, s2 * 1.12) * 2.75 + 0.35) * (0.85 + r() * 0.3), W = 0.04 * L / 2.6;
        const dir = side.clone().multiplyScalar(q).addScaledVector(d, 0.75).addScaledVector(n, -0.12 - r() * 0.22).normalize(), across = new THREE.Vector3().crossVectors(dir, n).normalize();
        nor.copy(n).lerp(UP, 0.3).addScaledVector(side, q * 0.35).normalize();
        const lit = smooth(-0.7, 0.9, rise - s2 * 0.5) * 0.55 + r() * 0.35, c0 = deep.clone().lerp(mid, lit * 0.8), c1 = mid.clone().lerp(tip, lit);
        if (old || r() < 0.05) { c0.lerp(dry, 0.75); c1.lerp(dry, 0.85); }
        const p0 = base, p1 = base.clone().addScaledVector(dir, LL * 0.5).addScaledVector(n, -LL * 0.05), p2 = base.clone().addScaledVector(dir, LL).addScaledVector(UP, -LL * 0.30);
        const o = [b.v(p0.clone().addScaledVector(across, -W * 0.5), nor, c0, s2, ph), b.v(p0.clone().addScaledVector(across, W * 0.5), nor, c0, s2, ph),
          b.v(p1.clone().addScaledVector(across, -W), nor, c0.clone().lerp(c1, 0.6), s2, ph), b.v(p1.clone().addScaledVector(across, W), nor, c0.clone().lerp(c1, 0.75), s2, ph), b.v(p2, nor, c1, 1, ph)];
        b.i.push(o[0], o[1], o[2], o[2], o[1], o[3], o[2], o[3], o[4]);
      }
    }
  }
  return b.geo();
}

/** Agave: a rosette of thick grooved blades with pale edges. */
function agave(seed: number): THREE.BufferGeometry {
  const b = new Builder(), r = rng(seed), root = col('#2f5a50'), mid = col('#6a9a80'), tip = col('#cfd49a'), edge = col('#e8dfa6');
  for (let i = 0; i < 26; i++) {
    const t = i / 25, a = i * 2.39996, lift = 1.35 - t * 1.15, L = 0.5 + 0.42 * Math.sin(0.5 + t * 2.2) + r() * 0.08, W = 0.085;
    const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), side = new THREE.Vector3(-out.z, 0, out.x), rows: number[][] = [];
    for (let k = 0; k <= 4; k++) {
      const s = k / 4, p = out.clone().multiplyScalar(L * s * Math.cos(lift * (1 - s * 0.2)) + 0.05).addScaledVector(UP, L * (s * Math.sin(lift) - 0.10 * s * s + 0.05));
      const w = W * Math.sin(0.55 + s * 2.35) * (k === 4 ? 0.12 : 1), n = UP.clone().multiplyScalar(Math.cos(lift) + 0.3).addScaledVector(out, -Math.sin(lift)).normalize(), c = root.clone().lerp(mid, Math.min(1, s * 1.7)).lerp(tip, Math.max(0, s - 0.6) * 1.6);
      rows.push([b.v(p.clone().addScaledVector(side, -w).addScaledVector(n, w * 0.45), n.clone().addScaledVector(side, 0.5).normalize(), c.clone().lerp(edge, 0.55), 0.05 * s, 0), b.v(p, n, c.clone().multiplyScalar(0.82), 0.05 * s, 0),
        b.v(p.clone().addScaledVector(side, w).addScaledVector(n, w * 0.45), n.clone().addScaledVector(side, -0.5).normalize(), c.clone().lerp(edge, 0.55), 0.05 * s, 0)]);
    }
    for (let k = 0; k < 4; k++) for (const j of [0, 1]) b.i.push(rows[k][j], rows[k][j + 1], rows[k + 1][j], rows[k + 1][j], rows[k][j + 1], rows[k + 1][j + 1]);
  }
  return b.geo();
}

/** Where each trunk model ends, in its own space (from PALMS in tools/blender/reach.py). */
const TOPS = { palm0: new THREE.Vector3(2.1, 6.6, -0.2), palm1: new THREE.Vector3(-1.0, 4.6, -0.1) };
type Palm = [keyof typeof TOPS, number, number, number, number];
const PALMS: Palm[] = [
  ['palm0', -51.6, 9.6, 0.4, 1.0], ['palm1', -50.2, 8.0, 2.4, 1.05], ['palm0', -36.8, 13.4, 3.4, 0.95], ['palm1', -38.4, 12.6, 0.9, 1.0], ['palm0', -53.4, 15.4, 2.6, 1.05], ['palm1', -51.4, 18.6, 4.0, 0.95], ['palm1', -37.2, 17.2, 5.2, 0.9], ['palm0', -41.6, 7.2, 5.4, 0.9],
  ['palm1', -11.8, 9.4, 1.2, 1.0], ['palm0', 6.6, 6.6, 3.6, 0.9],
];

export function* buildPlants(A: Assets): Pieces<THREE.Group> {
  const root = new THREE.Group(), r = rng(808), K = A.own.reach, petal = petalMaterial(), grass = grassMaterial();
  const free = (x: number, z: number, m = 0.5) => edgeDist(x, z) > 0.9 && pathDist(x, z) > m && poolDepth(x, z) < -0.04;

  const heads: Record<keyof typeof TOPS, Placement[]> = { palm0: [], palm1: [] };
  for (const k of ['palm0', 'palm1'] as const) {
    const list = PALMS.filter((p) => p[0] === k).map(([, x, z, ry, s]) => ({ m: place(x, heightAt(x, z), z, ry, s) }));
    root.add(instanced(K.geo[k], K.mat, list, { cell: 24 }));
    for (const { m } of list) { const p = TOPS[k].clone().applyMatrix4(m); heads[k].push({ m: place(p.x, p.y, p.z, r() * 6.28, 0.95 + r() * 0.15) }); }
  }
  for (const [, x, z] of PALMS) block(x, z, 0.45);
  root.add(instanced(yield* piece(() => crown(5, 19, 3.0)), petal, heads.palm0, { cell: 24 }), instanced(yield* piece(() => crown(9, 16, 2.5)), petal, heads.palm1, { cell: 24 }));
  yield;

  // cacti stand in small groups away from the road; agaves hug rocks and the road's edge
  const cactus: Record<string, Placement[]> = { cactus_tall: [], cactus_ball: [], cactus_pear: [] }, stand = (n: string, x: number, z: number, s: number) => { cactus[n].push({ m: place(x, heightAt(x, z), z, r() * 6.28, s) }); block(x, z, 0.45 * s); };
  for (const [x, z] of [[-9.6, 9.6], [-6.8, 14.8], [2.6, 8.4], [-31.4, 12.4], [-39, -6.2], [-33.4, -1.4], [-48, -16.6], [-40, -12], [-57, -1.6], [-27.4, -19.6], [-6.4, -15], [8.2, 0.6], [-51, -9.4]]) {
    stand('cactus_tall', x, z, 0.8 + r() * 0.35);
    if (r() < 0.7) stand(r() < 0.5 ? 'cactus_ball' : 'cactus_pear', x + 1 + r() * 0.6, z + r() - 0.3, 0.9 + r() * 0.4);
    if (r() < 0.6) stand('cactus_ball', x - 0.9 - r() * 0.5, z + 0.3 + r() * 0.6, 0.7 + r() * 0.4);
  }
  for (const [x, z, n, s] of [[-5.6, 8.6, 'cactus_pear', 1.3], [2.4, 3.6, 'cactus_ball', 1.2], [-3.4, -1.0, 'cactus_ball', 1.1], [3.4, -8.4, 'cactus_pear', 1.2], [-12.0, 2.6, 'cactus_ball', 1.1], [-31.6, 7.0, 'cactus_pear', 1.2], [-50.4, -0.6, 'cactus_ball', 1.3], [-46.2, -12, 'cactus_pear', 1.3]] as const) stand(n, x, z, s);
  for (const [n, l] of Object.entries(cactus)) root.add(instanced(K.geo[n], K.mat, l, { cell: 26 }));

  const agaves: Placement[] = [];
  for (let i = 0; i < 1500 && agaves.length < 85; i++) {
    if (i % 250 === 0) yield;
    const x = -60 + r() * 72, z = -24 + r() * 45, p = pathDist(x, z);
    if (!free(x, z, 0.35) || r() > smooth(0.52, 0.7, fbm2(x * 0.22, z * 0.22, 95)) * 0.7 + smooth(1.6, 0.4, p) * 0.12 + smooth(-0.6, -0.15, poolDepth(x, z)) * 0.3 || trodden(x, z) > 0.1) continue;
    agaves.push({ m: place(x, heightAt(x, z) - 0.03, z, r() * 6.28, 0.7 + r() * 0.7), c: new THREE.Color().setScalar(0.85 + r() * 0.3) });
  }
  root.add(instanced(agave(3), petal, agaves));

  // grass: bleached tussocks in the open, a green collar round the water
  const tufts: Placement[][] = [[], [], []], blooms: Placement[] = [], reeds: Placement[] = [];
  const straw = col('#c9a45e'), pale = col('#e2c98a'), olive = col('#93904a'), green = col('#5f8f3c');
  for (let x = -61; x < 14; x += 0.30, yield) for (let z = -25; z < 23; z += 0.30) {
    const wx = x + (r() - 0.5) * 0.34, wz = z + (r() - 0.5) * 0.34, d = poolDepth(wx, wz), wet = smooth(-0.75, -0.12, d);
    if (edgeDist(wx, wz) < 0.4 || d > 0.05) continue;
    const p = pathDist(wx, wz), n = fbm2(wx * 0.24, wz * 0.24, 61), f = fbm2(wx * 0.9, wz * 0.9, 62);
    const dens = smooth(0.56, 0.72, n) * smooth(0.42, 0.62, f) * 0.62 + wet * smooth(0.3, 0.6, f) * 0.85 + smooth(0.62, 0.74, f) * 0.05;
    if (r() > dens * smooth(-0.2, 0.7, p) || trodden(wx, wz) > 0.4) continue;
    const c = straw.clone().lerp(pale, r() * 0.7).lerp(olive, r() * 0.4).lerp(green, wet * (0.45 + r() * 0.5)).multiplyScalar(0.85 + r() * 0.3);
    if (d > -0.14) { if (r() < 0.6) reeds.push({ m: place(wx, heightAt(wx, wz) - 0.05, wz, r() * 6.28, 0.9 + r() * 0.5), c }); continue; }
    tufts[r() < 0.45 ? 0 : r() < 0.6 ? 1 : 2].push({ m: place(wx, heightAt(wx, wz) - 0.03, wz, r() * 6.28, 0.75 + r() * 0.6), c });
    if (r() < 0.05 + wet * 0.06) blooms.push({ m: place(wx, heightAt(wx, wz), wz, r() * 6.28, 0.6 + r() * 0.45) });
  }
  [tuft(1, 11, 0.46, 0.034, 0.16), tuft(2, 10, 0.74, 0.03, 0.14), tuft(3, 12, 0.30, 0.036, 0.2)].forEach((g, i) => root.add(tagged(instanced(g, grass, shuffle(tufts[i], r), { cell: 12, cast: false }))));
  yield;
  root.add(tagged(instanced(tuft(6, 9, 1.35, 0.045, 0.16), grass, shuffle(reeds, r), { cell: 12, cast: false })), instanced(flower(5), petal, blooms, { cast: false }));
  return root;
}
