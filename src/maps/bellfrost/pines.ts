import * as THREE from 'three';
import { patch } from '../../render/material';
import type { Assets } from '../../world/assets';
import { Builder, col, softNormals } from '../../world/foliage';
import { rng } from '../../world/layout';

const DEEP = col('#17352b'), MID = col('#2f6549'), TIP = col('#74a070');

/**
 * A pine of drooping boughs in tiers. Each bough is one folded card painted with needles and lying snow
 * (tools/textures/make_frost.py). From the game's camera the tiers read as a star of white fingers over dark green.
 */
export function pine(seed: number, H: number, R: number, tiers: number, low = 0.12): THREE.BufferGeometry {
  const b = new Builder(), r = rng(seed), c = new THREE.Color(), at = new THREE.Vector3(), n = new THREE.Vector3();
  for (let k = 0; k < tiers; k++) {
    const t = (k + r() * 0.35) / tiers, y0 = H * (low + (1 - low) * (0.08 + 0.92 * t) - 0.03), reach = R * Math.pow(1 - t, 0.8) + 0.2, count = Math.round(6 + 7 * (1 - t)), a0 = r() * 6.28;
    for (let i = 0; i < count; i++) {
      const a = a0 + ((i + (r() - 0.5) * 0.55) / count) * 6.283, L = reach * (0.78 + r() * 0.36), W = L * (0.36 + 0.10 * t) + 0.08, dx = Math.cos(a), dz = Math.sin(a), ph = r() * 6.28;
      const rise = 0.10 + 0.55 * t, sag = (0.52 - 0.22 * t) * (0.8 + r() * 0.45), y = y0 + (r() - 0.5) * (H / tiers) * 0.7, roll = (r() - 0.5) * 0.35;
      const cell = Math.floor(r() * 4), u0 = (cell % 2) * 0.5, v0 = (cell >> 1) * 0.5, row: number[][] = [], tone = 0.85 + r() * 0.3;
      for (let q = 0; q < 5; q++) {
        const s = q / 4, out = L * s, up = y + L * (rise * s - sag * s * s), wide = W * (q === 0 ? 0.55 : q === 4 ? 0.6 : 1), line: number[] = [];
        for (const e of [-1, 0, 1]) {
          at.set(dx * out - dz * e * wide, up - Math.abs(e) * wide * 0.32 + e * wide * roll, dz * out + dx * e * wide);
          n.set(dx * (0.25 + 0.5 * s) - dz * e * 0.45, 1, dz * (0.25 + 0.5 * s) + dx * e * 0.45).normalize();
          // boughs start in the dark by the trunk
          c.copy(DEEP).lerp(MID, Math.min(1, s * 1.6)).lerp(TIP, Math.max(0, s - 0.55) * 1.6).multiplyScalar(tone * (0.35 + 0.75 * s));
          line.push(b.v(at, n, c, 0.12 + 0.5 * s * s, ph));
          b.uv.push(u0 + 0.25 + e * (wide / W) * 0.244, v0 + 0.006 + s * 0.488);
        }
        row.push(line);
      }
      for (let q = 0; q < 4; q++) for (let e = 0; e < 2; e++) b.i.push(row[q][e], row[q + 1][e], row[q][e + 1], row[q][e + 1], row[q + 1][e], row[q + 1][e + 1]);
    }
  }
  return b.geo();
}

export function trunk(H: number, w: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(w * 0.15, w, H * 0.95, 9, 6).translate(0, H * 0.46, 0), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const k = 1 + 0.16 * Math.sin(i * 5.1); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  g.computeVertexNormals();
  return g;
}

export const barkMaterial = () => patch(new THREE.MeshStandardMaterial({ color: '#4a3430', roughness: 0.9 }), { ground: 0.6, rim: 0.4, branch: true });

/** Needles below, snow above. Snow thins on the sheltered inner parts and shows more where the bough faces up. */
export const needleMaterial = (A: Assets) => softNormals(patch(new THREE.MeshStandardMaterial({ map: A.tex['needles.webp'], vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true }), {
  wind: 'leaf', translucent: 0.10, keep: 'fract(vKeep + textureLod(map, vMapUv, 0.0).g)',
  fragHead: 'vec3 needle = vec3(1.0), heap = vec3(1.0);', surface: ' ',
}), /* glsl */ `
  vec4 spray = texture2D(map, vMapUv);
  diffuseColor.a = spray.a;
  // each stand of trees has its own green and its own share of snow
  vec4 stand = texture2D(uNoise, vWPos.xz*0.045);
  float lie = smoothstep(0.30, 0.62, spray.b + (texture2D(uNoise, vWPos.xz*0.7 + vWPos.y).r - 0.5)*0.7 - smoothstep(0.42, 0.66, stand.g)*0.30);
  snowK = lie;
  needle = vec3(spray.r*2.1)*mix(vec3(0.9,0.95,1.05), vec3(1.12,1.05,0.8), spray.g)*mix(vec3(0.72,1.0,1.18), vec3(1.42,1.12,0.66), smoothstep(0.35, 0.65, stand.r));
  heap = uSnowTint*(0.50 + 0.85*spray.r);`, `
  float inner = dot(diffuseColor.rgb, vec3(0.333)); // vertex paint is dark near the trunk
  diffuseColor.rgb = mix(diffuseColor.rgb*needle, heap*smoothstep(0.0, 0.05, inner), snowK);`);
