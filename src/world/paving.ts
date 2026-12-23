import * as THREE from 'three';
import type { PatchOptions } from '../render/material';
import type { Kit } from './assets';
import { perLand, type Pieces } from './land';
import { hash, heightAt, noise2, OUTLINE, pathDist, rng, smooth, soilDist } from './layout';
import { lighten, rejoin, type Lighter } from './herd';
import { QUAKE } from './quake';
import { instanced, place, type Placement } from './scatter';

/** What settles into the low parts of each stone and swallows the path edges. `extra` is GLSL that may still change `dust`. */
export const dusty = (tint: string, level = 0.5, extra = '', more: PatchOptions = {}): PatchOptions => ({
  ...more,
  vertexHead: QUAKE.head + (more.vertexHead ?? ''), vertexBody: QUAKE.body + (more.vertexBody ?? ''),
  fragHead: 'uniform sampler2D uPathMap; uniform sampler2D uGroundTex;' + (more.fragHead ?? ''),
  color: /* glsl */ `{
    vec2 guv = (vWPos.xz - uGroundRect.xy) * uGroundRect.zw;
    float edge = texture2D(uPathMap, guv).r;
    vec3 n1 = texture2D(uNoise, vWPos.xz*0.11).rgb, n2 = texture2D(uNoise, vWPos.zx*0.47).rgb;
    float relief = texture2D(roughnessMap, vRoughnessMapUv).r;
    float level = ${level.toFixed(2)} + smoothstep(0.42, 0.78, n1.r*0.6 + n2.g*0.4)*0.62 + smoothstep(-1.5, 0.1, edge + (n1.g-0.5)*1.6)*0.60;
    float dust = smoothstep(-0.07, 0.13, level - relief - (n2.b-0.5)*0.22);
    ${extra}
    vec3 soil = texture2D(uGroundTex, vec2(vWPos.x, -vWPos.z)/7.0).rgb;
    float mx = max(soil.r,max(soil.g,soil.b)), mn = min(soil.r,min(soil.g,soil.b));
    float leaf = smoothstep(0.35, 0.6, (mx-mn)/max(mx,0.01));
    vec3 g = texture2D(uGroundMap, guv).rgb * ${tint};
    soil = mix(g*dot(soil, vec3(0.333))/uSoilMean, soil*0.95, leaf);
    // broad damp and sun-bleached areas keep the road from reading as one tone
    diffuseColor.rgb *= mix(vec3(0.84,0.80,0.80), vec3(1.08,1.03,0.96), smoothstep(0.3, 0.7, n1.b));
    diffuseColor.rgb = mix(diffuseColor.rgb, soil, dust*0.88);
  }`,
});
export const DUSTY = dusty('vec3(1.22,0.90,0.68)');

/** Joints where grass has taken root: x, z, size. Read by the foliage builder. */
export let CRACKS: [number, number, number][] = [];
perLand(() => CRACKS, (v) => { CRACKS = v; }, () => []);

/** Enlarges the modelled 0.8 m cells. */
const SLAB = 1.22, TOP = 0.3 * SLAB;
/** Sizes in cells, largest first, with how many whole variants each has. Built by tools/blender/paving.py. */
const KINDS = [{ n: 'x', a: 3, b: 2, v: 2 }, { n: 'l', a: 2, b: 2, v: 3 }, { n: 'm', a: 2, b: 1, v: 4 }, { n: 's', a: 1, b: 1, v: 4 }];

/** Interlocking flagstones in a rotated grid that crack, sink and crumble away toward the path edges. */
export function* buildPaving(K: Kit): Pieces<THREE.Group> {
  const root = new THREE.Group(), r = rng(77), cell = 0.8 * SLAB, ang = 0.3, ca = Math.cos(ang), sa = Math.sin(ang);
  const lists: Record<string, Placement[]> = {}, used = new Set<string>();
  const put = (n: string, p: Placement) => (lists[n] ??= []).push(p);
  const xs = OUTLINE.map((p) => p[0]), zs = OUTLINE.map((p) => p[1]), [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const toW = (u: number, v: number): [number, number] => [u * ca + v * sa, -u * sa + v * ca];
  const ok = (i: number, j: number) => {
    if (used.has(`${i},${j}`)) return false;
    const [x, z] = toW((i + 0.5) * cell, (j + 0.5) * cell);
    if (x < x0 || x > x1 || z < z0 || z > z1) return false;
    return soilDist(x, z) > 0.4 && pathDist(x, z) + (noise2(x * 0.55, z * 0.55, 3) - 0.5) * 2.8 < 0.1;
  };
  const tone = () => { const v = 0.56 + r() * 0.34; return new THREE.Color(v * (0.98 + r() * 0.06), v * 0.97, v * (0.94 + r() * 0.08)); };
  const rubble = (x: number, z: number, n: number, spread: number) => {
    for (let q = 0; q < n; q++) {
      const px = x + (r() - 0.5) * spread, pz = z + (r() - 0.5) * spread;
      if (soilDist(px, pz) < 0.3) continue;
      const s = 0.35 + Math.pow(r(), 2) * 0.95;
      put(`chip${Math.floor(r() * 4)}`, { m: place(px, heightAt(px, pz) - 0.05 * s, pz, r() * 6.28, s, (r() - 0.5) * 0.7, (r() - 0.5) * 0.7), c: tone() });
    }
  };
  for (let j = -100; j < 100; j++, yield) for (let i = -100; i < 100; i++) {
    if (!ok(i, j)) continue;
    const [cx, cz] = toW((i + 0.5) * cell, (j + 0.5) * cell), rim = smooth(-1.7, 0.1, pathDist(cx, cz));
    if (hash(i, j, 5) < rim * 0.42 + 0.012) {
      used.add(`${i},${j}`);
      rubble(cx, cz, Math.floor(r() * 4), cell * 1.1);
      if (r() < 0.5) CRACKS.push([cx + (r() - 0.5) * 0.4, cz + (r() - 0.5) * 0.4, 1 + r() * 0.7]);
      continue;
    }
    // big stones hold the middle of the road; the edges are small pieces
    const start = Math.min(3, Math.floor((Math.pow(r(), 0.75) + rim * 0.35) * 4));
    for (let q = start; q < 4; q++) {
      const k = KINDS[q], turn = k.a !== k.b && r() < 0.5, a = turn ? k.b : k.a, b = turn ? k.a : k.b;
      let fits = true;
      for (let y = 0; y < b && fits; y++) for (let x = 0; x < a && fits; x++) fits = ok(i + x, j + y);
      if (!fits) continue;
      for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) used.add(`${i + x},${j + y}`);
      const [x, z] = toW((i + a / 2) * cell, (j + b / 2) * cell), out = smooth(-1.5, 0.3, pathDist(x, z)), age = r();
      const n = age < 0.02 + out * 0.3 ? `${k.n}_broke${r() < 0.5 ? 0 : 1}` : age < 0.12 + out * 0.5 ? `${k.n}_crack${r() < 0.5 ? 0 : 1}` : k.n + Math.floor(r() * k.v);
      if (age < 0.02 + out * 0.3) rubble(x, z, 1 + Math.floor(r() * 3), a * cell);
      // stones near the verge have sunk and tipped, so soil closes over them instead of a clean step
      const y = heightAt(x, z) + 0.052 + r() * 0.04 - out * (0.03 + r() * 0.035), tip = 0.022 + out * 0.055;
      put(n, { m: place(x, y - TOP, z, ang + (turn ? Math.PI / 2 : 0) + (r() < 0.5 ? Math.PI : 0) + (r() - 0.5) * (0.03 + out * 0.12), SLAB, (r() - 0.5) * tip, (r() - 0.5) * tip), c: tone() });
      // grass follows two joints of the stone, in clumps
      for (const [u0, v0, u1, v1] of [[i, j, i + a, j], [i, j, i, j + b]]) {
        const len = Math.hypot(u1 - u0, v1 - v0) * cell;
        for (let t = r() * 0.2; t < len; t += 0.1 + r() * 0.1) {
          const f = t / len, [gx, gz] = toW((u0 + (u1 - u0) * f) * cell, (v0 + (v1 - v0) * f) * cell);
          const lush = smooth(0.46, 0.72, noise2(gx * 0.7, gz * 0.7, 91)) * 0.65 + smooth(-1.6, 0, pathDist(gx, gz)) * 0.55;
          if (r() < lush) CRACKS.push([gx, gz, 0.75 + r() * 0.7 + lush * 0.5]);
        }
      }
      break;
    }
  }
  yield;
  const parts = new Map<string, Stone[]>();
  for (const [n, l] of Object.entries(lists)) for (const p of l) {
    const k = `${Math.floor(p.m.elements[12] / PART)},${Math.floor(p.m.elements[14] / PART)}`, part = parts.get(k);
    if (part) part.push({ geo: K.geo[n], ...p }); else parts.set(k, [{ geo: K.geo[n], ...p }]);
  }
  K.mat.vertexColors = true; // each stone's own tone
  for (const stones of parts.values()) { yield; root.add(instanced(joined(stones), K.mat, [{ m: new THREE.Matrix4() }], { cast: false, order: 2 })); }
  return root;
}

/** The road is drawn in squares of this many metres. There are some thirty models of stone but few of each in view, so a draw for each would cost more than the stones. */
const PART = 20;
interface Stone extends Placement { geo: THREE.BufferGeometry }

/** Stones as one shape, each with its tone in its corners. The lighter versions of the models are joined the same way. */
function joined(stones: Stone[]): THREE.BufferGeometry {
  const total = stones.reduce((n, s) => n + s.geo.getAttribute('position').count, 0), g = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(total * 3), 3), normal = new THREE.BufferAttribute(new Float32Array(total * 3), 3);
  const uv = new THREE.BufferAttribute(new Float32Array(total * 2), 2), color = new THREE.BufferAttribute(new Float32Array(total * 3), 3);
  const stone = new THREE.BufferAttribute(new Int16Array(total * 4), 4); // which stone it belongs to, for quake.ts
  const lighter = (s: Stone) => (s.geo.userData.lighter ?? []) as Lighter[], levels = Math.max(...stones.map((s) => lighter(s).length)) + 1;
  const index: number[][] = Array.from({ length: levels }, () => []), off = new Array<number>(levels).fill(0);
  const v = new THREE.Vector3(), turn = new THREE.Matrix3(), white = new THREE.Color(1, 1, 1);
  let at = 0;
  for (const s of stones) {
    const { geo, m, c = white } = s, P = geo.getAttribute('position'), N = geo.getAttribute('normal'), T = geo.getAttribute('uv'), light = lighter(s), scale = m.getMaxScaleOnAxis();
    turn.getNormalMatrix(m);
    const own = 1 + (at % 997);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m).toArray(position.array, (at + i) * 3);
      v.fromBufferAttribute(N, i).applyNormalMatrix(turn).toArray(normal.array, (at + i) * 3);
      uv.setXY(at + i, T.getX(i), T.getY(i));
      c.toArray(color.array, (at + i) * 3);
      stone.setXYZ(at + i, m.elements[12] * 100, m.elements[14] * 100, own);
    }
    for (let l = 0; l < levels; l++) {
      const low = l && light.length ? light[Math.min(l, light.length) - 1] : null, from = (low?.geo ?? geo).index!;
      for (let i = 0; i < from.count; i++) index[l].push(from.getX(i) + at);
      if (low) off[l] = Math.max(off[l], low.off * scale);
    }
    at += P.count;
  }
  g.setAttribute('position', position).setAttribute('normal', normal).setAttribute('uv', uv).setAttribute('color', color).setAttribute('aStone', stone).setIndex(index[0]);
  g.userData.flat = true; // no water mirrors it
  const [, ...light] = index;
  lighten(g, light.map((list, i) => ({ geo: rejoin(g, new (total > 65535 ? THREE.Uint32BufferAttribute : THREE.Uint16BufferAttribute)(list, 1)), off: off[i + 1] })));
  return g;
}
