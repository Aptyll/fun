import * as THREE from 'three';
import { patch } from '../../render/material';
import type { Assets } from '../../world/assets';
import { Builder, col, crown, crowns, grassMaterial, leaf, leafMaterial, type Pad, type Palette, petalMaterial, shuffle, tagged, tuft, UP } from '../../world/foliage';
import { finish, piece, type Pieces } from '../../world/land';
import { block, rimDist as edgeDist, fbm2, heightAt, noise2, pathDist, type P2, rng, smooth } from '../../world/layout';
import type { GlowPool } from '../../world/light';
import { CRACKS } from '../../world/paving';
import { instanced, place, type Placement } from '../../world/scatter';
import { trodden } from './finds';
import { at, type Bloom, built, CYAN, drained, GATE, inCourt, land, LOWER, MILLSTONE, MILLSTONES, ROSE, pool, POOLS, RUNS, TURN, UPPER, URNS, uv, VIOLET, waterLevel } from './plan';
import { shelfHead } from './shelfplan';

export const BLOSSOM: Palette = { gap: col('#1b1230'), deep: col('#54306e'), mid: col('#a765ad'), top: col('#e9aedb'), accent: col('#fff0fb') };
export const WILLOW: Palette = { gap: col('#06141a'), deep: col('#12424a'), mid: col('#2c7a74'), top: col('#79c4ae'), accent: col('#c6f2dc') };
const HEDGE: Palette = { gap: col('#05120f'), deep: col('#123a33'), mid: col('#276a50'), top: col('#58a076'), accent: col('#a4d8a4') };
const WISTERIA: Palette = { gap: col('#140d2c'), deep: col('#3a2a80'), mid: col('#7258c8'), top: col('#b7a2f4'), accent: col('#ece4ff') };

interface Tree { k: 'treeA' | 'treeB' | 'treeC'; u: number; v: number; s: number; ry: number; willow?: boolean }
const TREES: Tree[] = [
  { k: 'treeA', u: -15.4, v: -17.8, s: 0.92, ry: 0.4 }, { k: 'treeB', u: -4.4, v: -13.4, s: 0.95, ry: 2.2 }, { k: 'treeC', u: -3.6, v: -10.3, s: 0.9, ry: 1.0 },
  { k: 'treeB', u: -25.2, v: -12.2, s: 0.95, ry: 4.1 }, { k: 'treeA', u: -29.4, v: -17.6, s: 0.95, ry: 5.0 }, { k: 'treeA', u: -40.2, v: -16.6, s: 0.9, ry: 2.4, willow: true },
  { k: 'treeC', u: -15.8, v: -10.2, s: 0.8, ry: 0.6 }, { k: 'treeB', u: -48.6, v: -11.4, s: 0.9, ry: 1.1 },
  // middle terrace
  { k: 'treeB', u: -14.6, v: 5.5, s: 0.92, ry: 0.9, willow: true }, { k: 'treeC', u: 7.4, v: 7.6, s: 1.0, ry: 3.3 }, 
  { k: 'treeC', u: -26.0, v: -6.8, s: 0.95, ry: 2.0 }, { k: 'treeA', u: -53.4, v: -7.2, s: 0.85, ry: 3.8, willow: true },
  // drowned lawn
  { k: 'treeA', u: -26.2, v: 11.4, s: 0.82, ry: 1.7, willow: true }, { k: 'treeB', u: -28.8, v: 17.4, s: 0.95, ry: 4.4 }, { k: 'treeA', u: -44.6, v: 15.6, s: 0.95, ry: 0.8 },
  { k: 'treeB', u: -44.0, v: 11.6, s: 0.8, ry: 3.0, willow: true }, { k: 'treeC', u: 1.4, v: 16.2, s: 1.0, ry: 0.1 },
];

const wetAt = (x: number, z: number) => {
  const [u, v] = uv(x, z), p = POOLS.find((q) => u > q.u[0] && u < q.u[1] && v > q.v[0] && v < q.v[1]);
  return p ? { y: waterLevel(p), deep: waterLevel(p) - land(x, z), p } : null;
};

// ---------------------------------------------------------------- where things grow

interface Garden { pads: Placement[][]; lotus: Placement[]; bud: Placement[]; bells: Placement[]; stars: Placement[]; blooms: Bloom[]; lights: GlowPool[] }
let grown: Garden | null = null;

/** Lilies and every flower that gives light. Asked for early by the light pools, so it depends only on the ground. */
export const garden = (): Garden => finish(seed());
export function* seed(): Pieces<Garden> {
  if (grown) return grown;
  const r = rng(2024), g: Garden = { pads: [[], [], []], lotus: [], bud: [], bells: [], stars: [], blooms: [], lights: [] };
  const white = new THREE.Color(1, 1, 1);
  const taken: [number, number, number][] = [];
  // lily rafts: big leaves first, small ones fill in round them
  const heart = (x: number, z: number) => smooth(0.52, 0.70, fbm2(x * 0.28, z * 0.28, 410));
  for (let i = 0; i < 9000; i++) {
    if (i % 250 === 0) yield;
    const q = POOLS[Math.floor(Math.pow(r(), 0.8) * POOLS.length)], [x, z] = at(q.u[0] + r() * (q.u[1] - q.u[0]), q.v[0] + r() * (q.v[1] - q.v[0]));
    const w = wetAt(x, z), s = (i < 1700 ? 0.36 + r() * 0.26 : 0.15 + r() * 0.17);
    if (!w || w.deep < 0.14 || pathDist(x, z) < s * 0.5 || r() > heart(x, z) * (q.y === LOWER ? 1 : 0.8) + 0.015 || built(...uv(x, z))) continue;
    const [pu, pv] = uv(x, z), wall = Math.min(pu - q.u[0], q.u[1] - pu, pv - q.v[0], q.v[1] - pv);
    if (q.built && wall < s + 0.5) continue;
    if (Math.abs(uv(x, z)[0] + 20) < 1.6 && uv(x, z)[1] < -4) continue; // under the aqueduct's fall
    if (taken.some(([a, b, c]) => Math.hypot(a - x, b - z) < (c + s) * 0.86)) continue;
    taken.push([x, z, s]);
    const c = new THREE.Color().setScalar(0.75 + r() * 0.5).lerp(new THREE.Color(0.75, 0.55, 0.8), r() * 0.35);
    g.pads[Math.floor(r() * 3)].push({ m: place(x, w.y + 0.012 + r() * 0.012, z, r() * 6.28, s), c });
    if (s > 0.34 && r() < 0.5) {
      const a = r() * 6.28, [cx, cz] = at((q.u[0] + q.u[1]) / 2, (q.v[0] + q.v[1]) / 2), in0 = q.built ? Math.atan2(cz - z, cx - x) : a, bx = x + Math.cos(in0) * s * 0.75, bz = z + Math.sin(in0) * s * 0.75, k = 1.0 + r() * 0.6;
      if (r() < 0.75) {
        g.lotus.push({ m: place(bx, w.y + 0.05, bz, r() * 6.28, k, (r() - 0.5) * 0.3, (r() - 0.5) * 0.3), c: white });
        g.blooms.push({ x: bx, y: w.y + 0.25, z: bz, size: 1.5 * k, c: ROSE });
        g.lights.push(pool(bx, bz, 2.3 * k, ROSE, 0.85));
      } else g.bud.push({ m: place(bx, w.y, bz, r() * 6.28, k), c: white });
    }
  }
  // moonbells crowd the shore, the foot of the walls and the aqueduct
  const bell = (x: number, z: number, k: number) => {
    const y = heightAt(x, z), n = 2 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) { const a = r() * 6.28, q = r() * 0.55; const px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q; g.bells.push({ m: place(px, heightAt(px, pz) - 0.02, pz, r() * 6.28, k * (0.7 + r() * 0.6)), c: white }); }
    g.blooms.push({ x, y: y + 0.5 * k, z, size: 1.9 * k, c: CYAN });
    g.lights.push(pool(x, z, 2.6 * k, CYAN, 0.55));
  };
  for (let i = 0, n = 0; i < 6000 && n < 70; i++) {
    if (i % 250 === 0) yield;
    const u = -54 + r() * 64, v = -19 + r() * 39, [x, z] = at(u, v), p = pathDist(x, z);
    if (edgeDist(x, z) < 0.9 || p < 0.5 || built(u, v) || trodden(x, z) > 0.1) continue;
    const w = wetAt(x, z), shore = w ? smooth(0.12, 0.0, Math.abs(w.deep + 0.02)) : 0, patch = smooth(0.5, 0.66, fbm2(x * 0.22, z * 0.22, 420));
    if (w && (w.p.built || w.deep > 0.06)) continue;
    if (POOLS.some((q) => q.built && u > q.u[0] - 0.8 && u < q.u[1] + 0.8 && v > q.v[0] - 0.8 && v < q.v[1] + 0.8) || RUNS.some((q) => q.a[1] === q.b[1] && Math.abs(v - q.a[1]) < 0.9)) continue;
    if (r() > shore * 0.5 * (0.3 + patch) + patch * smooth(2.4, 0.6, p) * 0.10) continue;
    if (URNS.some((q) => Math.hypot(q[0] - u, q[1] - v) < 1.2)) continue;
    if (g.blooms.some((b) => b.c === CYAN && Math.hypot(b.x - x, b.z - z) < 1.5)) continue;
    bell(x, z, 0.8 + r() * 0.5); n++;
  }
  // violet stars climb the terrace walls
  for (const run of RUNS) {
    yield;
    if (run.face !== 'v') continue;
    for (let u = run.a[0]; u < run.b[0]; u += 0.16) {
      const grow = smooth(0.52, 0.68, noise2(u * 0.33, run.a[1], 431));
      if (r() > grow || run.gaps?.some(([p, q]) => u > p - 0.6 && u < q + 0.6) || run.spills?.some((s) => Math.abs(u - s) < 1.1)) continue;
      const [x, z] = at(u, run.a[1] + 0.47 + r() * 0.12), y = run.top - Math.pow(r(), 0.7) * 1.15 * grow;
      if (edgeDist(x, z) < 0.3) continue;
      g.stars.push({ m: place(x, y + 0.1, z, 0.3 + (r() - 0.5) * 0.8, 0.55 + r() * 0.6, 1.1 + (r() - 0.5) * 0.8, 0), c: white });
      if (r() < 0.10) { g.blooms.push({ x, y, z, size: 1.4, c: VIOLET }); g.lights.push(pool(x, z + 0.4, 2.2, VIOLET, 0.55)); }
    }
  }
  // sown on the garden as it was before the shelf below it, so nothing else moved; what stood in the way of the stair is taken out, and the boss's court stays clear
  const stays = (x: number, z: number) => edgeDist(x, z) > -0.5 && shelfHead(x, z) < 0.4 && !inCourt(...uv(x, z), -0.6), kept = (l: Placement[]) => l.filter(({ m: { elements: e } }) => stays(e[12], e[14]));
  return (grown = { pads: g.pads.map(kept), lotus: kept(g.lotus), bud: kept(g.bud), bells: kept(g.bells), stars: g.stars, blooms: g.blooms.filter((b) => stays(b.x, b.z)), lights: g.lights.filter(([x, z]) => stays(x, z)) });
}

// ---------------------------------------------------------------- shapes

/** A round floating leaf with a notch, pale veins and a lifted rim. */
export function lily(seed: number): THREE.BufferGeometry {
  const b = new Builder(), r = rng(seed), N = 15, open = 0.32, mid = col('#296650'), rim = col('#6cae88'), deep = col('#16433e'), c = new THREE.Color(), rows: number[][] = [];
  const o = b.v(new THREE.Vector3(0, 0.012, 0), UP, rim, 0, 0);
  for (const [t, y] of [[0.35, 0.004], [0.8, 0.008], [1, 0.05]]) {
    const row: number[] = [];
    for (let i = 0; i <= N; i++) {
      const a = open / 2 + (i / N) * (Math.PI * 2 - open), wob = 1 + 0.045 * Math.sin(a * 5 + seed) * t + (r() - 0.5) * 0.02, vein = i % 3 === 0;
      c.copy(t < 0.5 ? mid : deep).lerp(mid, t < 0.9 ? 0.5 : 0).lerp(rim, vein ? 0.34 : t === 1 ? 0.45 : 0);
      row.push(b.v(new THREE.Vector3(Math.cos(a) * t * wob, y + (t === 1 ? 0.03 * Math.sin(a * 3 + seed * 2) : 0), Math.sin(a) * t * wob), new THREE.Vector3(-Math.cos(a) * 0.35 * t, 1, -Math.sin(a) * 0.35 * t).normalize(), c, 0, 0));
    }
    rows.push(row);
  }
  for (let i = 0; i < N; i++) {
    b.i.push(o, rows[0][i + 1], rows[0][i]);
    for (let k = 0; k < 2; k++) b.i.push(rows[k][i], rows[k][i + 1], rows[k + 1][i], rows[k + 1][i], rows[k][i + 1], rows[k + 1][i + 1]);
  }
  return b.geo();
}

/** Cupped petals in rings round a gold heart. `open` runs from a closed bud to a full flower. */
export function lotus(seed: number, open: number): THREE.BufferGeometry {
  const b = new Builder(), r = rng(seed), base = col('#fff3ea'), tip = col('#f2b0b8'), side = new THREE.Vector3(), d = new THREE.Vector3(), c = new THREE.Color();
  for (const [n, tilt, L, W, y] of [[9, 0.32, 0.36, 0.15, 0.02], [8, 0.75, 0.34, 0.15, 0.04], [6, 1.12, 0.29, 0.13, 0.06]]) for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + tilt * 4 + (r() - 0.5) * 0.12, rise = 1.45 - (1.45 - tilt) * open;
    side.set(-Math.sin(a), 0, Math.cos(a));
    const row: number[][] = [];
    for (const [t, w] of [[0, 0.3], [0.4, 0.95], [0.75, 0.75], [1, 0.0]]) {
      const e = rise + t * 0.35, m = new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)).multiplyScalar(L * t).add(new THREE.Vector3(Math.cos(a) * 0.04, y, Math.sin(a) * 0.04));
      d.set(-Math.cos(a) * 0.5, 0.9, -Math.sin(a) * 0.5).normalize();
      c.copy(base).lerp(tip, smooth(0.35, 1, t));
      row.push([-1, 1].map((q) => b.v(m.clone().addScaledVector(side, q * w * W * 0.5), d, c, 0, 0)));
    }
    for (let k = 0; k < 3; k++) b.i.push(row[k][0], row[k][1], row[k + 1][0], row[k + 1][0], row[k][1], row[k + 1][1]);
  }
  const gold = col('#ffdc7a');
  for (let i = 0; i < 12; i++) { const a = r() * 6.28, q = r() * 0.05; leaf(b, new THREE.Vector3(Math.cos(a) * q, 0.07, Math.sin(a) * q), new THREE.Vector3(Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4).normalize(), new THREE.Vector3(1, 0, 0.1), 0.1, 0.025, UP, gold, 0, 0); }
  return b.geo();
}

/** Tall stems bowed under rows of hanging bells. */
export function moonbell(seed: number): THREE.BufferGeometry {
  const b = new Builder(), r = rng(seed), green = col('#3f8f7c'), pale = col('#c4f4ff'), blue = col('#3a9ae0'), n = new THREE.Vector3(0, 1, 0.2).normalize();
  for (let i = 0; i < 3; i++) {
    const a = r() * 6.28, h = 0.62 + r() * 0.4, ph = r() * 6.28, bend = 0.34 + r() * 0.16, dx = Math.cos(a), dz = Math.sin(a), ox = dx * 0.06, oz = dz * 0.06;
    const p = (t: number) => new THREE.Vector3(ox + dx * bend * t * t, h * (t * 1.25 - 0.32 * t * t * t), oz + dz * bend * t * t);
    let last: number[] | null = null;
    for (let k = 0; k <= 5; k++) {
      const q = p(k / 5), w = 0.018, row = [b.v(q.clone().add(new THREE.Vector3(-dz * w, 0, dx * w)), n, green, k / 5, ph), b.v(q.clone().add(new THREE.Vector3(dz * w, 0, -dx * w)), n, green, k / 5, ph)];
      if (last) b.i.push(last[0], last[1], row[0], row[0], last[1], row[1]);
      last = row;
    }
    for (let k = 0; k < 4; k++) {
      const t = 0.46 + k * 0.17, top = p(t), S = 0.155 - k * 0.018, N = 6, ring = [0, 1, 2].map((j) => Array.from({ length: N }, (_, m) => {
        const g = (m / N) * 6.283, rad = [0.25, 0.72, 1.0][j] * S * 0.62;
        return b.v(top.clone().add(new THREE.Vector3(Math.cos(g) * rad, -0.02 - [0, 0.45, 1.05][j] * S, Math.sin(g) * rad)), new THREE.Vector3(Math.cos(g), 0.35, Math.sin(g)).normalize(), [pale, blue, pale][j], t, ph);
      }));
      for (let j = 0; j < 2; j++) for (let m = 0; m < N; m++) { const q = (m + 1) % N; b.i.push(ring[j][m], ring[j][q], ring[j + 1][m], ring[j + 1][m], ring[j][q], ring[j + 1][q]); }
    }
  }
  for (let i = 0; i < 6; i++) { const a = r() * 6.28; leaf(b, new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.cos(a), 0.7 + r() * 0.5, Math.sin(a)).normalize(), UP, 0.42 + r() * 0.16, 0.11, UP, green, 0.4, a); }
  return b.geo();
}

/** Five small petals with two leaves behind: climbs walls, hangs from beams and dots the crowns. */
function star(): THREE.BufferGeometry {
  const b = new Builder(), v = col('#cdb4ff'), g = col('#2a6a58');
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; leaf(b, new THREE.Vector3(0, 0.03, 0), new THREE.Vector3(Math.cos(a), 0.25, Math.sin(a)).normalize(), UP, 0.085, 0.065, UP, v, 0.2, 0); }
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.5; leaf(b, new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.cos(a), -0.05, Math.sin(a)).normalize(), UP, 0.17, 0.11, UP, g, 0.2, 0); }
  return b.geo();
}

/** Curtains of leaves or blossom hanging below a crown: cards from the spray atlas, chained tip to tail. */
export function strands(pads: Pad[], pal: Palette, seed: number, per: number, len: [number, number], wide: number, arch = 0.26): THREE.BufferGeometry {
  const b = new Builder(), r = rng(seed), c = new THREE.Color(), side = new THREE.Vector3(), down = new THREE.Vector3();
  for (const [px, py, pz, pr, ph] of pads) {
    const n = Math.round(pr * per);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + r() * 0.5, q = pr * (0.72 + r() * 0.34), out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), L = len[0] + r() * (len[1] - len[0]), pieces = Math.max(2, Math.round(L / 0.5));
      const top = new THREE.Vector3(px + out.x * q, py - ph * 0.15, pz + out.z * q), phase = r() * 6.28, hue = (r() - 0.5) * 0.25, turn = a + (r() - 0.5) * 1.4;
      side.set(-Math.sin(turn), 0, Math.cos(turn));
      const nor = out.clone().multiplyScalar(0.8).add(UP).normalize(), cell = Math.floor(r() * 4), u0 = (cell % 2) * 0.5 + 0.25, v0 = (cell >> 1) * 0.5;
      for (let k = 0; k < pieces; k++) {
        const t0 = k / pieces, t1 = (k + 1.25) / pieces, w = wide * (1 - t0 * 0.45), row: number[] = [];
        for (const [t, e] of [[t0, 0], [t1, 1]]) {
          down.copy(top).addScaledVector(out, arch * Math.sin(Math.min(1, t) * 1.6)); down.y = top.y - t * L + arch * 0.5 * Math.sin(Math.min(1, t * 2) * 3.14);
          const lit = smooth(-0.1, 0.9, 1 - t0 * 0.75 + hue - 0.15);
          c.copy(pal.deep).lerp(pal.mid, smooth(0, 0.5, lit)).lerp(pal.top, smooth(0.45, 1, lit)).multiplyScalar(0.8 + 0.2 * e);
          for (const s of [-1, 1]) { row.push(b.v(down.clone().addScaledVector(side, s * w), nor, c, 0.3 + t * 1.1, phase)); b.uv.push(u0 + s * 0.244, v0 + 0.012 + e * 0.476); }
        }
        b.i.push(row[0], row[1], row[2], row[2], row[1], row[3]);
      }
    }
  }
  return b.geo();
}

/** Reeds with dark seed heads, standing in the shallows. */
function reeds(seed: number): THREE.BufferGeometry {
  const g = tuft(seed, 11, 1.15, 0.045, 0.24);
  return g;
}

/** Vertex-coloured petals that shine by themselves. */
export const glowing = (power: number) => patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), {
  wind: 'leaf',
  // green parts stay unlit: only petals, which are paler and less green than leaves, give light
  color: `totalEmissiveRadiance += diffuseColor.rgb*diffuseColor.rgb * ${power.toFixed(2)} * smoothstep(0.30, 0.55, max(diffuseColor.r, diffuseColor.b)) * (0.85 + 0.15*sin(uTime*1.3 + vWPos.x*2.0 + vWPos.z*1.7));`,
});

/** Marks what lies too low or is too small to show in the water. */
const flat = (g: THREE.BufferGeometry) => { g.userData.flat = true; return g; };
/** Lets what floats on the drowned lawn sink with its water, until it settles on the bed. */
const afloat = (m: THREE.MeshStandardMaterial) => {
  const base = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r);
    s.uniforms.uDrained = drained;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uDrained; uniform sampler2D uGroundMap; uniform vec4 uGroundRect;')
      .replace('vWPos = wp.xyz;', `if (uDrained > 0.0) {
          vec3 o = instanceMatrix[3].xyz;
          float bed = texture2D(uGroundMap, (o.xz - uGroundRect.xy)*uGroundRect.zw).a*4.0 - 2.0;
          if (o.y < -1.0) wp.y -= min(uDrained, max(0.0, o.y - bed - 0.03));
        }
        vWPos = wp.xyz;`);
  };
  m.customProgramCacheKey = () => `${key.call(m)}+afloat`;
  return m;
};

// ---------------------------------------------------------------- planting

/** Flowers that open round the mill court once its heron pours again (src/boss/heron). Lotus for the water, moonbells for the ground. */
export const courtFlowers = () => ({ lotus: [lotus(1, 1), glowing(1.5)] as const, bell: [moonbell(3), glowing(0.8)] as const });

export function* buildPlants(A: Assets): Pieces<THREE.Group> {
  const root = new THREE.Group(), G = garden(), r = rng(515), leafMat = leafMaterial(A), grassMat = grassMaterial(), petals = petalMaterial();
  const crownStars: Placement[] = [];

  for (const k of ['treeA', 'treeB', 'treeC'] as const) {
    const spot = (t: Tree): Placement => { const [x, z] = at(t.u, t.v); return { m: place(x, heightAt(x, z) - 0.05, z, t.ry, t.s) }; };
    const mine = TREES.filter((t) => t.k === k);
    root.add(instanced(A.trees.geo[k], A.trees.mat, mine.map(spot), { cell: 24 }));
    for (const willow of [false, true]) {
      const list = mine.filter((t) => !!t.willow === willow);
      if (!list.length) continue;
      yield;
      const pads: Pad[] = willow ? A.pads[k].map(([x, y, z, q, h]) => [x * 0.86, y + 0.15, z * 0.86, q * 0.74, h * 0.7]) : A.pads[k], pal = willow ? WILLOW : BLOSSOM, at2 = list.map(spot);
      root.add(crowns(yield* crown(pads, pal, 31, willow ? 46 : 40, willow ? 0.42 : 0.52), leafMat, at2));
      if (willow) root.add(instanced(yield* piece(() => strands(pads, pal, 77, 27, [1.5, 3.3], 0.15, 0.75)), leafMat, at2, { cell: 24 }));
      else for (const p of at2) for (const [x, y, z, pr, ph] of pads) for (let i = 0; i < pr * 9; i++) {
        const a = r() * 6.28, q = Math.sqrt(r()) * pr * 0.95, h = Math.sqrt(Math.max(0, 1 - (q / pr) ** 2)) * ph;
        crownStars.push({ m: p.m.clone().multiply(place(x + Math.cos(a) * q, y + h + 0.05, z + Math.sin(a) * q, r() * 6.28, 0.42 + r() * 0.36, Math.sin(a) * q / pr, -Math.cos(a) * q / pr)), c: new THREE.Color(1.1, 0.8, 1.0) });
      }
    }
    for (const t of mine) { const [x, z] = at(t.u, t.v); block(x, z, (k === 'treeA' ? 1.1 : k === 'treeB' ? 0.85 : 0.6) * t.s); }
  }

  yield;
  // --- water plants
  const padMat = afloat(patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: THREE.DoubleSide }), { rim: 0.5, vertexBody: '#ifdef USE_INSTANCING\n transformed.y += 0.012*sin(uTime*0.9 + instanceMatrix[3].x*1.3 + instanceMatrix[3].z*1.7);\n#endif' }));
  G.pads.forEach((l, i) => root.add(instanced(flat(lily(i + 1)), padMat, l, { cast: false, cell: 36 })));
  root.add(instanced(lotus(1, 1), afloat(glowing(1.5)), G.lotus, { cast: false, cell: 40 }), instanced(lotus(2, 0.12), afloat(glowing(1.0)), G.bud, { cast: false, cell: 40 }));
  const lit = glowing(0.8);
  root.add(instanced(moonbell(3), lit, G.bells, { cast: false, cell: 24 }));

  yield;
  // --- wisteria over the pergola, and stars along walls and crowns
  const [px, pz] = at(-11.2, -14.9), top = UPPER + 3.2, beams: Pad[] = [];
  for (let i = 0; i < 9; i++) beams.push([-1.9 + (i % 3) * 1.9, 0, -1.6 + Math.floor(i / 3) * 1.6, 0.92 + r() * 0.25, 0.3]);
  const over = [{ m: place(px, top, pz, 0.3 + Math.PI / 2 - 0.12) }];
  root.add(instanced(yield* crown(beams, WISTERIA, 61, 44, 0.46), leafMat, over), instanced(yield* piece(() => strands(beams, WISTERIA, 62, 17, [0.5, 1.25], 0.13)), leafMat, over));
  for (const b of beams) for (let i = 0; i < 9; i++) crownStars.push({ m: over[0].m.clone().multiply(place(b[0] + (r() - 0.5) * 1.6, 0.32, b[2] + (r() - 0.5) * 1.6, r() * 6, 0.5 + r() * 0.5)), c: new THREE.Color(0.9, 0.85, 1.2) });
  root.add(instanced(flat(star()), glowing(1.1), [...G.stars, ...crownStars], { cast: false }));

  yield;
  // and one more, grown over the shoulder of the round gate
  const [gx, gz] = at(GATE.u, GATE.v), swag: Pad[] = [];
  for (let i = 0; i < 6; i++) { const a = 0.95 + i * 0.36; swag.push([Math.cos(a) * 2.5, 1.72 + Math.sin(a) * 2.5, 0, 0.62 + r() * 0.3, 0.32]); }
  swag.push([-3.0, 2.85, 0.1, 0.8, 0.34], [-3.9, 3.1, 0, 0.75, 0.4]);
  const draped = [{ m: place(gx, UPPER, gz, TURN) }];
  root.add(instanced(yield* crown(swag, WISTERIA, 63, 60, 0.4), leafMat, draped), instanced(yield* piece(() => strands(swag, WISTERIA, 64, 16, [0.4, 1.1], 0.12)), leafMat, draped));

  yield;
  // --- clipped hedges line the walk; round bushes mark the corners
  const box: Pad[] = [];
  for (let i = 0; i < 5; i++) box.push([-1 + i * 0.5, 0.5, 0, 0.5, 0.42]);
  const hedges: Placement[] = [], balls: Placement[] = [];
  const row = (u0: number, u1: number, v: number) => { for (let u = u0 + 1; u < u1 - 0.8; u += 2.0) { const [x, z] = at(u, v); if (r() < 0.1 || edgeDist(x, z) < 1) continue; hedges.push({ m: place(x, heightAt(x, z) - 0.05, z, 0.3, [1.02, 1 + r() * 0.12, 1]) }); block(x - 0.5, z + 0.15, 0.5); block(x + 0.5, z - 0.15, 0.5); } };
  row(-14, -10.6, 3.0); row(-3.2, 4.4, -2.9); row(-31, -24.5, -13.0); row(-27, -23, 3.2);
  for (const [u, v] of [[-14.6, -2.5], [-2.8, -4.2], [-24.6, 3.2], [-24.8, -2.6], [-37.2, -8.4], [-30.8, -8.4], [-42.2, 4.6], [-6.6, -9.0], [-35.6, 7.6], [4.6, -4.4]] as P2[]) { const [x, z] = at(u, v); balls.push({ m: place(x, heightAt(x, z) - 0.05, z, r() * 6, 0.9 + r() * 0.25) }); block(x, z, 0.6); }
  root.add(instanced(yield* crown(box, HEDGE, 71, 150, 0.2), leafMat, hedges), instanced(yield* crown([[0, 0.55, 0, 0.68, 0.6]], HEDGE, 72, 150, 0.18), leafMat, balls));

  yield;
  // --- grass and reeds
  const geos = [flat(tuft(1, 7, 0.42, 0.054, 0.24)), flat(tuft(2, 7, 0.66, 0.049, 0.2)), flat(tuft(3, 9, 0.26, 0.05, 0.28))], lists: Placement[][] = [[], [], []], tall: Placement[] = [];
  const c1 = col('#3c7f74'), c2 = col('#2a5f66'), c3 = col('#6fae8e'), c4 = col('#3a4a78');
  for (let u = -57; u < 15; u += 0.27, yield) for (let v = -21; v < 21; v += 0.27) {
    const [x, z] = at(u + (r() - 0.5) * 0.3, v + (r() - 0.5) * 0.3), e = edgeDist(x, z);
    if (e < 0.25) continue;
    const w = wetAt(x, z), p = pathDist(x, z), n = fbm2(x * 0.35, z * 0.35, 61), v2 = fbm2(x * 0.2, z * 0.2, 71);
    if (built(u, v) || trodden(x, z) > 0.4) continue;
    const c = c1.clone().lerp(c2, smooth(0.45, 0.65, v2)).lerp(c3, smooth(0.5, 0.3, v2) * 0.8).lerp(c4, r() * 0.35).multiplyScalar(0.8 + r() * 0.35);
    if (w && w.deep > -0.02) {
      if (w.p.built || w.deep > 0.3 || p < 0.3) continue;
      if (r() < smooth(0.56, 0.7, fbm2(x * 0.4, z * 0.4, 440)) * 0.42) tall.push({ m: place(x, heightAt(x, z) - 0.03, z, r() * 6.28, 0.8 + r() * 0.6), c: c.lerp(c3, 0.3) });
      continue;
    }
    if (r() > smooth(-0.7, 1.3, p + (n - 0.5) * 2.2) * (0.42 + 0.75 * smooth(0.36, 0.6, n))) continue;
    const high = smooth(0.8, 3.2, p) * smooth(0.42, 0.64, n), k = r() < high * 0.7 ? 1 : r() < 0.45 ? 2 : 0;
    lists[k].push({ m: place(x, heightAt(x, z) - 0.03, z, r() * 6.28, 0.8 + r() * 0.55), c });
  }
  const bare = ({ m }: Placement) => { const [u, v] = uv(m.elements[12], m.elements[14]); return !MILLSTONES.some((q) => Math.hypot(q.u - u, q.v - v) < MILLSTONE + 0.05); };
  lists.forEach((l, i) => { lists[i] = l.filter(bare); });
  const sprig: Placement[] = CRACKS.filter(([x, z]) => (wetAt(x, z)?.deep ?? -1) < 0).map(([x, z, s]) => ({ m: place(x, heightAt(x, z), z, r() * 6.28, s), c: c2.clone().lerp(c3, r() * 0.7).multiplyScalar(0.8 + r() * 0.3) })).filter(bare);
  root.add(tagged(instanced(flat(tuft(4, 7, 0.22, 0.032, 0.09)), grassMat, shuffle(sprig, r), { cell: 20, cast: false })));
  for (const [i, g] of geos.entries()) { yield; root.add(tagged(instanced(g, grassMat, shuffle(lists[i], r), { cell: 16, cast: false }))); }
  yield;
  root.add(tagged(instanced(reeds(9), grassMat, shuffle(tall, r), { cell: 24, cast: false })));

  // --- fallen blossom, on stone, lawn and water alike
  const fallen: Placement[] = [], pb = new Builder(), from = TREES.filter((t) => !t.willow);
  leaf(pb, new THREE.Vector3(-0.5, 0, 0), new THREE.Vector3(1, 0, 0), UP, 1, 0.75, UP, new THREE.Color(1, 1, 1), 0, 0);
  for (let i = 0; i < 6500; i++) {
    if (i % 250 === 0) yield;
    const t = from[Math.floor(r() * from.length)], a = r() * 6.28, q = Math.pow(r(), 0.7) * 6, [tx, tz] = at(t.u, t.v), x = tx + Math.cos(a) * q, z = tz + Math.sin(a) * q;
    if (edgeDist(x, z) < 0.3 || built(...uv(x, z))) continue;
    const w = wetAt(x, z), floats = w && w.deep > 0.02, y = floats ? w.y + 0.012 : heightAt(x, z) + (pathDist(x, z) < 0 ? 0.10 : 0.05) + r() * 0.02, tip = floats ? 0 : 0.6;
    fallen.push({ m: place(x, y, z, r() * 6.28, 0.09 + r() * 0.08, (r() - 0.5) * tip, (r() - 0.5) * tip), c: BLOSSOM.mid.clone().lerp(BLOSSOM.accent, r()).multiplyScalar(0.8) });
  }
  root.add(instanced(flat(pb.geo()), afloat(petals), fallen, { cast: false, cell: 36 }));
  return root;
}
