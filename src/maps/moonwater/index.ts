import * as THREE from 'three';
import { CANYON_COLOR } from '../../world/assets';
import { buildCanyon, tinyTree } from '../../world/canyon';
import { edgeDist, fbm2, heightAt, pathDist, smooth } from '../../world/layout';
import { dusty } from '../../world/paving';
import type { GroundPaint } from '../../world/terrain';
import type { MapDef } from '../map';
import { buildFireflies, buildHalos } from './air';
import { ENCOUNTERS } from './encounters';
import { FIND_POOLS, FINDS } from './finds';
import { at, CRAGS, LAMPS, LAYOUT, level, ROADS, turning, uv } from './plan';
import { buildPlants, garden } from './plants';
import { buildProps, buildWheel } from './props';
import { WILDLIFE } from './wildlife';
import { buildFalls, buildWater } from './water';

const C = (h: string) => new THREE.Color(h), rgb = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
const MOSS = C('#3b6a5c'), TEAL = C('#2b5560'), PALE = C('#6d9a84'), SOIL = C('#3c4250'), SILT = C('#26373f'), WALK = C('#69757c');

const ground: GroundPaint = (x, z, out) => {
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
/** Far rock: beds of darker stone, wet streaks down the faces, and moss that catches the moon on every shelf. */
const OVERGROWN = /* glsl */ `{
  float up = (vec4(normalize(vNormal), 0.0)*viewMatrix).y, side = vWPos.x*0.8 + vWPos.z*0.6;
  float n1 = texture2D(uNoise, vWPos.xz*0.09).r, n2 = texture2D(uNoise, vWPos.xz*0.41 + vWPos.y*0.2).g;
  float bed = texture2D(uNoise, vec2(side*0.012, vWPos.y*0.16)).r, streak = texture2D(uNoise, vec2(side*0.34, vWPos.y*0.022)).g;
  float wall = 1.0 - smoothstep(0.25, 0.6, up);
  diffuseColor.rgb *= mix(1.0, 0.55 + 0.85*smoothstep(0.35, 0.65, bed), wall)*mix(1.0, 0.62 + 0.62*smoothstep(0.3, 0.62, streak), wall)*1.18;
  float moss = smoothstep(0.42, 0.72, up + (n2 - 0.5)*0.7 + (n1 - 0.5)*0.5);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.030,0.105,0.095), vec3(0.115,0.235,0.175), n2)*(0.7 + 0.8*n1), moss*0.85);
}`;
const LAWN = /* glsl */ `{
  // the shared ground picture is an autumn floor: keep its brushwork, drop its leaves
  vec3 t = diffuseColor.rgb, t2 = texture2D(map, vMapUv*0.37 + 0.31).rgb;
  float l1 = min(dot(t, vec3(0.333)), 0.24)/0.19, l2 = min(dot(t2, vec3(0.333)), 0.24)/0.19;
  diffuseColor.rgb = texture2D(uGroundMap, (vWPos.xz - uGroundRect.xy)*uGroundRect.zw).rgb * mix(l1, l2, 0.4);
}`;

let solid: THREE.Object3D, wheel: THREE.Mesh;
const [sx, sz] = at(-3.4, 0.3), [ax, az] = at(4.6, -0.4);
/** Flooded garden terraces under a full moon: silver and teal, lit from below by pearl lotus and blue moonbells. */
export const moonwater: MapDef = {
  id: 'moonwater', name: 'Moonwater Gardens', loading: 'Waiting for moonrise',
  layout: LAYOUT, bounds: [-66, -32, 86, 72], sunRect: [-70, -38, 94, 84],
  spawn: { x: sx, z: sz, heading: 2.2 }, arrive: { x: ax, z: az, heading: 4.9 },
  lamps: LAMPS, pools: FIND_POOLS, ground, props: FINDS, encounters: ENCOUNTERS, edgeFrom: [-0.62, 0.42, -0.66],
  get glowPools() { return garden().lights; },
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
      cliffs: { color: COOL(0.25, 0.80, 1.0, 1.18) }, canyon: { color: `${COOL(0.22, 0.74, 0.98, 1.20)}\n${CANYON_COLOR}\n${OVERGROWN}` }, trees: { color: COOL(0.5, 0.9, 0.95, 1.2) }, props: { color: COOL(0.75, 0.92, 1.0, 1.08) },
    },
    own: { garden: { ground: 0.4, rim: 0.4, branch: true }, waterworks: { rim: 0.45, branch: true } },
  },
  wildlife: WILDLIFE,
  build: (A) => [
    (solid = new THREE.Group().add(buildProps(A), buildPlants(A), (wheel = buildWheel(A)))),
    buildCanyon(A, { crags: CRAGS, roads: ROADS, trees: [tinyTree(3, 6, '#12363c', '#1f5c58', '#4a9484'), tinyTree(8, 7, '#432a5c', '#80508c', '#c088bc'), tinyTree(14, 5, '#123040', '#24606a', '#5ea6a0')] }),
  ],
  live: (dt) => { wheel.rotation.x -= dt * 0.55 * turning.value; },
  air: (A, pipe) => [buildWater(A, pipe, solid), ...buildFalls(A, pipe), buildHalos(pipe), buildFireflies(pipe)],
};
