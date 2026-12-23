import * as THREE from 'three';
import { buildCanyon, tinyTree } from '../../world/canyon';
import { piece, type Pieces } from '../../world/land';
import { edgeDist, fbm2, pathDist, smooth } from '../../world/layout';
import { DUSTY } from '../../world/paving';
import type { Assets } from '../../world/assets';
import type { GroundPaint } from '../../world/terrain';
import type { MapDef } from '../map';
import { buildAir } from './air';
import { ENCOUNTERS } from './encounters';
import { DEEP, rising, ROCK, STONES } from './deep';
import { buildCrystals, buildFungi, buildSedge } from './flora';
import { ARENA, CRAGS, ELDER, GLOW_POOLS, LAMPS, LAYOUT, SUN_POOLS } from './plan';
import { buildCrown } from './crown';
import { along } from '../../world/light';
import { FIND_POOLS, FINDS } from './finds';
import { buildProps } from './props';
import { WILDLIFE } from './wildlife';

const C = (h: string) => new THREE.Color(h), rgb = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
const LOAM = C('#3f4a6c'), MOSS = C('#2a7068'), SILT = C('#94a0b4'), DAMP = C('#262a50'), PATH = C('#8b93a4'), BED = C('#4f8f92');

const ground: GroundPaint = (x, z, out) => {
  const a = fbm2(x * 0.16, z * 0.16, 21), b = fbm2(x * 0.42, z * 0.42, 31), p = pathDist(x, z), e = edgeDist(x, z), d = Math.hypot(x - ELDER.x, z - ELDER.z);
  out.copy(LOAM).lerp(MOSS, smooth(0.40, 0.62, a) * 0.85).lerp(SILT, smooth(0.56, 0.74, b) * 0.5).lerp(DAMP, smooth(0.50, 0.28, b) * 0.7);
  out.lerp(PATH, smooth(0.9, -0.5, p + (b - 0.5) * 1.6) * 0.8);
  out.lerp(DAMP, smooth(1.6, 0, e) * 0.4);
  return out.lerp(BED, smooth(ELDER.pool + 0.6, ELDER.pool - 1, d));
};

/** Bare cave floor: the shared ground texture with its fallen leaves turned to grit, and damp hollows that shine. */
const FLOOR = /* glsl */ `{
  vec3 t = diffuseColor.rgb, t2 = texture2D(map, vMapUv*0.37 + 0.31).rgb;
  float mx = max(t.r,max(t.g,t.b)), mn = min(t.r,min(t.g,t.b)), leaf = smoothstep(0.35, 0.6, (mx-mn)/max(mx,0.01));
  float lum = mix(dot(t, vec3(0.333))/0.19, 0.62, leaf*0.75), lum2 = min(dot(t2, vec3(0.333))/0.19, 1.3);
  vec3 g = texture2D(uGroundMap, (vWPos.xz - uGroundRect.xy)*uGroundRect.zw).rgb;
  diffuseColor.rgb = g*mix(lum, lum2, 0.35)*mix(vec3(0.82,0.9,1.0), vec3(1.05), texture2D(uNoise, vWPos.xz*0.09).g);
}`;

/** Far-off growth glows, which plain colours can only do by going past white. */
const lit = (g: THREE.BufferGeometry, k: number) => { const c = g.getAttribute('color'); for (let i = 0; i < c.array.length; i++) c.array[i] *= k; return g; };

function* hard(A: Assets): Pieces<THREE.Object3D[]> { const { root, holds } = yield* buildProps(A); return [root, yield* buildCrystals(holds)]; }

/** Even light on the walks. The last hall keeps its dim floor, so warnings read well there. */
const WALKS = along(LAYOUT.paths.map((p) => p.pts), 2.8, 0.34, (x, z) => Math.hypot(x - ARENA.x, z - ARENA.z) < ARENA.r + 1);

/** A crystal cave: indigo rock, pale glass trees, honey and aqua mushrooms, and light welling up from below. */
export const glasswood: MapDef = {
  id: 'glasswood', name: 'Glasswood', loading: 'Waking the crystals',
  layout: LAYOUT, bounds: [-66, -26, 84, 50], sunRect: [-72, -36, 112, 72],
  spawn: { x: 4.6, z: 4.4, heading: 4.6 }, arrive: { x: 5.2, z: 4.6, heading: 4.7 },
  lamps: LAMPS, pools: [...SUN_POOLS, ...FIND_POOLS, ...WALKS], props: FINDS, glowPools: GLOW_POOLS, ground, wildlife: WILDLIFE, encounters: ENCOUNTERS,
  veil: 0.75,
  mood: {
    sunDir: [0.42, 1.0, 0.10], sun: rgb(0.74, 0.92, 1.0), sunPower: 4.4,
    sky: rgb(0.20, 0.30, 0.62), bounce: rgb(0.08, 0.52, 0.50), skyPower: 0.80,
    envLow: rgb(0.05, 0.42, 0.40), envHigh: rgb(0.10, 0.14, 0.34), envSun: rgb(1.6, 2.2, 2.4), envPower: 0.55,
    backdrop: rgb(0.05, 0.20, 0.25), deep: rgb(0.022, 0.036, 0.125), pale: rgb(0.065, 0.34, 0.42), warm: rgb(0.34, 0.24, 0.80), haze: rgb(0.06, 0.16, 0.24), fog: rgb(0.055, 0.155, 0.255),
    shadowTint: rgb(0.0015, 0.0015, 0.0085), lightTint: rgb(1.0, 1.01, 0.98), exposure: 0.62,
    through: rgb(0.10, 0.42, 0.40), rim: rgb(0.55, 0.95, 1.0),
    lamp: rgb(1.0, 0.50, 0.17), lampPower: 17,
    glimmer: { mote: rgb(0.45, 0.95, 0.85), shaft: rgb(0.52, 0.80, 0.92), lamp: rgb(1.0, 0.50, 0.17) },
    edge: rgb(2.4, 3.6, 3.8), edgeBack: rgb(1.5, 0.75, 0.30),
  },
  skin: {
    dress: {
      ground: { color: FLOOR, late: rising(-0.6) },
      cliffs: { ...ROCK, sunk: false }, // the walls of the cave stand in plain sight
      stone: STONES, canyon: DEEP,
      paving: { ...DUSTY, color: `${DUSTY.color}{ float l = dot(diffuseColor.rgb, vec3(0.333)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.22, 1.24, 1.30)*l, 0.86); }` },
      machines: { ground: 0.25, rim: 0.4 },
    },
    own: { glasswood: { branch: true, ground: 0.25, rim: 0.3, color: 'totalEmissiveRadiance *= uHush*(1.5 + 0.2*sin(uTime*0.8 + vWPos.x*0.4 + vWPos.z*0.3));', late: rising(0.0, 0.6) } },
  },
  *build(A) { return [
    ...yield* hard(A), yield* piece(() => buildCrown(A)), yield* buildFungi(A), yield* buildSedge(),
    yield* buildCanyon(A, { crags: CRAGS, roads: [], trees: [lit(tinyTree(3, 5, '#12525c', '#2f9c98', '#b8f4e4'), 2.0), lit(tinyTree(8, 6, '#1c4a6c', '#4a90b0', '#d4f0f4'), 2.0), lit(tinyTree(14, 4, '#7a4418', '#c98232', '#ffd48a'), 2.0)] }),
  ]; },
  air: (_, pipe) => piece(() => buildAir(pipe)),
};
