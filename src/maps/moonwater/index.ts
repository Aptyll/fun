import * as THREE from 'three';
import { CANYON_COLOR } from '../../world/assets';
import { buildCanyon, tinyTree } from '../../world/canyon';
import { piece } from '../../world/land';
import { edgeDist, fbm2, heightAt, pathDist, smooth } from '../../world/layout';
import { dusty } from '../../world/paving';
import { bedded } from '../../world/rock';
import type { GroundPaint } from '../../world/terrain';
import type { PatchOptions } from '../../render/material';
import type { MapDef } from '../map';
import { buildFireflies, buildHalos } from './air';
import { ENCOUNTERS } from './encounters';
import { buildCragPlants } from './crags';
import { along } from '../../world/light';
import { FIND_POOLS, FINDS } from './finds';
import { at, CRAGS, LAMPS, LAYOUT, level, ROADS, turning, uv, pool } from './plan';
import { buildPlants, seed } from './plants';
import { buildProps, buildWheel } from './props';
import { buildShelf, shelfGround, shelfLight, shelfWater } from './shelf';
import { onShelf, SHELF_FOUND, SHELF_MOON } from './shelfplan';
import { WILDLIFE } from './wildlife';
import { buildFalls, buildWater } from './water';

const C = (h: string) => new THREE.Color(h), rgb = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
const MOSS = C('#3b6a5c'), TEAL = C('#2b5560'), PALE = C('#6d9a84'), SOIL = C('#3c4250'), SILT = C('#26373f'), WALK = C('#69757c');

const ground: GroundPaint = (x, z, out) => {
  if (onShelf(x, z)) return shelfGround(x, z, out);
  const a = fbm2(x * 0.16, z * 0.16, 21), b = fbm2(x * 0.42, z * 0.42, 31), p = pathDist(x, z), sunk = level(...uv(x, z)) - heightAt(x, z);
  out.copy(MOSS).lerp(TEAL, smooth(0.42, 0.66, a)).lerp(PALE, smooth(0.55, 0.75, b) * 0.5).lerp(SOIL, smooth(0.5, 0.28, b) * 0.6);
  out.lerp(WALK, smooth(0.9, -0.5, p + (b - 0.5) * 1.6) * 0.8);
  // wet earth darkens toward the water and turns to silt under it
  out.lerp(SILT, smooth(-0.02, 0.16, sunk) * 0.85);
  return out.lerp(SOIL, smooth(1.6, 0, edgeDist(x, z)) * 0.5);
};

/** Turns the shared autumn stone and wood to moonlit slate: most of the rust goes, then a tint. */
const COOL = (keep: number, r: number, g: number, b: number) =>
  `diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.30,0.55,0.15))), diffuseColor.rgb, ${keep.toFixed(2)})*vec3(${r.toFixed(2)},${g.toFixed(2)},${b.toFixed(2)});`;
/** Paving dusted with this garden's soil instead of fallen leaves. */
const SILTED = dusty('vec3(1.05,1.0,0.95)');
SILTED.color = COOL(0.35, 0.92, 1.03, 1.08) + SILTED.color!.replace(/float leaf = [^;]+;/, 'float leaf = 0.0;');
/** Rock in beds, cooled to moonlit slate, with wet streaks down the faces and moss on every shelf, along the ledges and hanging a little way over them. */
const slate = (pale: number, cool: string, moss: number, before = ''): PatchOptions => {
  const o = bedded(pale, before);
  o.color += /* glsl */ `
${cool}
{
  float up = (vec4(normalize(vNormal), 0.0)*viewMatrix).y, side = vWPos.x*0.8 + vWPos.z*0.6;
  float wall = 1.0 - smoothstep(0.25, 0.6, up), n1 = texture2D(uNoise, vWPos.xz*0.09).r;
  float n2 = mix(texture2D(uNoise, vWPos.xz*0.31).g, texture2D(uNoise, vec2(side*0.41, vWPos.y*0.19)).g, wall), streak = texture2D(uNoise, vec2(side*0.30, vWPos.y*0.020)).g;
  diffuseColor.rgb *= mix(1.0, 0.66 + 0.56*smoothstep(0.30, 0.66, streak), wall);
  float grown = smoothstep(0.42, 0.72, up + (n2 - 0.5)*0.7 + (n1 - 0.5)*0.5);
  grown = max(grown, smoothstep(0.50, 0.68, n2*0.55 + n1*0.45 + rockLip*0.16)*wall*(0.35 + 0.65*rockLip))*(1.0 - 0.7*rockGap);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.022,0.080,0.074), vec3(0.120,0.240,0.170), n2*n2*1.7)*(0.6 + 0.9*n1), grown*${moss.toFixed(2)});
}`;
  return o;
};
const LAWN = /* glsl */ `{
  // the shared ground picture is an autumn floor: keep its brushwork, drop its leaves
  vec3 t = diffuseColor.rgb, t2 = texture2D(map, vMapUv*0.37 + 0.31).rgb;
  float l1 = min(dot(t, vec3(0.333)), 0.24)/0.19, l2 = min(dot(t2, vec3(0.333)), 0.24)/0.19;
  diffuseColor.rgb = texture2D(uGroundMap, (vWPos.xz - uGroundRect.xy)*uGroundRect.zw).rgb * mix(l1, l2, 0.4);
}`;

/** The crowns along the upper walk keep the moon off its paving, so the way is lit by a pale blue of its own. */
const SKYLIGHT = along([LAYOUT.paths[2].pts], 3.2, 1).map(([x, z, r]) => pool(x, z, r, new THREE.Color(0.46, 0.66, 1.0), 3.0));

let solid: THREE.Object3D, wheel: THREE.Mesh;
const [sx, sz] = at(-3.4, 0.3), [ax, az] = at(4.6, -0.4), [wx, wz] = at(-41.2, 0.3);
/** Flooded garden terraces under a full moon: silver and teal, lit from below by pearl lotus and blue moonbells. */
export const moonwater: MapDef = {
  id: 'moonwater', name: 'Moonwater Gardens', loading: 'Waiting for moonrise',
  layout: LAYOUT, bounds: [-66, -32, 86, 72], sunRect: [-70, -38, 94, 84],
  spawn: { x: sx, z: sz, heading: 2.2 }, arrive: { x: ax, z: az, heading: 4.9 },
  way: { x: wx, z: wz },
  lamps: LAMPS, pools: [...FIND_POOLS, ...SHELF_MOON, ...along(LAYOUT.paths.map((p) => p.pts), 2.8, 0.34)], hidden: [SHELF_FOUND], ground, props: FINDS, encounters: ENCOUNTERS, edgeFrom: [-0.62, 0.42, -0.66],
  *glowPools() { return [...(yield* seed()).lights, ...shelfLight().pools, ...SKYLIGHT]; },
  mood: {
    sunDir: [-0.60, 0.95, -0.22], sun: rgb(0.56, 0.76, 1.0), sunPower: 5.6,
    sky: rgb(0.20, 0.33, 0.66), bounce: rgb(0.10, 0.17, 0.24), skyPower: 1.0,
    envLow: rgb(0.05, 0.09, 0.14), envHigh: rgb(0.16, 0.26, 0.46), envSun: rgb(1.6, 2.1, 2.8), envPower: 0.42,
    backdrop: rgb(0.17, 0.26, 0.40), deep: rgb(0.040, 0.072, 0.135), pale: rgb(0.27, 0.40, 0.58), warm: rgb(0.27, 0.25, 0.47), haze: rgb(0.10, 0.17, 0.27),
    shadowTint: rgb(0.001, 0.0028, 0.0085), lightTint: rgb(0.97, 1.0, 1.04), exposure: 0.74,
    through: rgb(0.42, 0.62, 0.80), rim: rgb(0.62, 0.82, 1.0),
    lamp: rgb(1.0, 0.50, 0.20), lampPower: 24,
    glimmer: { mote: rgb(0.45, 0.75, 1.0), shaft: rgb(0.24, 0.42, 0.80), lamp: rgb(1.0, 0.50, 0.18) },
    edge: rgb(3.0, 3.9, 5.2), edgeBack: rgb(1.0, 0.42, 0.62),
  },
  skin: {
    dress: {
      ground: { color: LAWN }, paving: SILTED, stone: { color: COOL(0.28, 0.84, 1.0, 1.06) },
      cliffs: slate(1.35, COOL(0.22, 0.80, 1.0, 1.18), 0.7), canyon: slate(1.75, COOL(0.20, 0.76, 0.98, 1.18), 0.85, CANYON_COLOR), trees: { color: COOL(0.5, 0.9, 0.95, 1.2) }, props: { color: COOL(0.75, 0.92, 1.0, 1.08) },
    },
    own: { refuge: { ground: 0.3, rim: 0.4, color: COOL(0.3, 0.84, 1.0, 1.1) }, garden: { ground: 0.4, rim: 0.4, branch: true }, waterworks: { rim: 0.45, branch: true }, millstone: { ground: 0.3, rim: 0.4, branch: true } },
  },
  wildlife: WILDLIFE,
  *build(A) { return [
    (solid = new THREE.Group().add(yield* piece(() => buildProps(A)), yield* buildPlants(A), (wheel = buildWheel(A)))),
    yield* buildCanyon(A, { crags: CRAGS, roads: ROADS, trees: [tinyTree(3, 6, '#12363c', '#1f5c58', '#4a9484'), tinyTree(8, 7, '#432a5c', '#80508c', '#c088bc'), tinyTree(14, 5, '#123040', '#24606a', '#5ea6a0')] }),
    yield* buildCragPlants(A), yield* buildShelf(A),
  ]; },
  live: (dt) => { wheel.rotation.x -= dt * 0.55 * turning.value; },
  *air(A, pipe) { return [yield* buildWater(A, pipe, solid), ...yield* buildFalls(A, pipe), ...yield* shelfWater(pipe), yield* piece(() => buildHalos(pipe, shelfLight().blooms)), yield* piece(() => buildFireflies(pipe))]; },
};
