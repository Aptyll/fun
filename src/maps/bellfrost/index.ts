import * as THREE from 'three';
import { buildCanyon } from '../../world/canyon';
import { piece } from '../../world/land';
import { edgeDist, fbm2, pathDist, smooth, TELEPORTER } from '../../world/layout';
import { dusty } from '../../world/paving';
import { Tracks } from '../../world/tracks';
import { GROUND_COLOR, type GroundPaint, type Rect } from '../../world/terrain';
import type { MapDef, Mood } from '../map';
import { buildBell } from './bell';
import { ENCOUNTERS } from './encounters';
import { FIND_POOLS, FINDS } from './finds';
import { CLIFF_LOOK, SNOW_LOOK } from './cliffs';
import { AURORA, buildLake, ICE_LOOK } from './ice';
import { BELL, CABIN, CRAGS, LAMPS, LANTERNS, LAYOUT, ROADS, SOUTH_ROAD, SUN_POOLS, TOWN_ROAD } from './plan';
import { buildProps, farPine } from './props';
import { buildWeather } from './weather';
import { buildFarLights } from './gulf';
import { frostSky } from './sky';
import { WILDLIFE } from './wildlife';
import { buildSpring, SPRING_FOUND, SPRING_SUN, springBalm, springGround, springWater } from './warmspring';

const C = (h: string) => new THREE.Color(h), rgb = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
const SNOW = rgb(0.52, 0.53, 0.62), SHADE = rgb(0.38, 0.44, 0.60), HOLLOW = rgb(0.17, 0.26, 0.54), TROD = rgb(0.34, 0.36, 0.43), SOIL = C('#6a5b58');

const ground: GroundPaint = (x, z, out) => {
  const a = fbm2(x * 0.16, z * 0.16, 221), b = fbm2(x * 0.42, z * 0.42, 231), p = pathDist(x, z), e = edgeDist(x, z);
  out.copy(SNOW).lerp(SHADE, smooth(0.62, 0.36, a) * 0.6);
  // wind has combed the open snow into long low drifts: their far sides lie in blue shade, their crests catch the light
  const wave = (x * 0.40 + z) * 0.24 + (a - 0.5) * 2.6 + (b - 0.5) * 0.7, t = wave - Math.floor(wave);
  out.lerp(HOLLOW, smooth(0.0, 0.10, t) * smooth(0.85, 0.12, t) * smooth(0.30, 0.55, fbm2(x * 0.09, z * 0.09, 251)) * 0.9);
  out.lerp(SOIL, smooth(0.70, 0.84, b) * 0.40);
  out.lerp(TROD, smooth(0.7, -0.6, p + (b - 0.5) * 1.8) * 0.75);
  const pad = Math.hypot(x - TELEPORTER[0], z - TELEPORTER[1]);
  out.lerp(TROD, smooth(5.2, 3.2, pad + (b - 0.5) * 2) * 0.8);
  out.lerp(SOIL, smooth(0.9, 0.0, e) * 0.35);
  return springGround(x, z, out);
};

const BOUNDS: Rect = [-44, -26, 90, 62];
const TRACKED = 'uniform sampler2D uTracks; uniform vec4 uTrackRect; float trod = 0.0;';
/** Warm stone looks out of place under a blue sky; this cools it without greying it out. */
const cool = (keep: number) => `diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3,0.5,0.2))), diffuseColor.rgb, ${keep.toFixed(2)})*vec3(0.80,0.88,1.05);`;
let tracks: Tracks | undefined;

/** Leaves a footprint, for anyone but the hero, whose steps are followed below. */
export const print = (x: number, z: number, heading: number) => tracks?.stamp(x, z, heading, 0.17, 0.10, 0.8);

const DAWN: Mood = {
  sunDir: [-0.66, 0.80, -0.36], sun: rgb(1.0, 0.54, 0.25), sunPower: 6.0,
  sky: rgb(0.13, 0.31, 1.05), bounce: rgb(0.17, 0.27, 0.62), skyPower: 0.98,
  envLow: rgb(0.10, 0.14, 0.24), envHigh: rgb(0.22, 0.36, 0.66), envSun: rgb(3.4, 2.0, 1.1), envPower: 0.42,
  backdrop: rgb(0.36, 0.36, 0.56), deep: rgb(0.066, 0.082, 0.215), pale: rgb(0.52, 0.47, 0.76), warm: rgb(1.15, 0.62, 0.54), haze: rgb(0.20, 0.28, 0.42),
  shadowTint: rgb(0.0010, 0.0022, 0.0080), lightTint: rgb(1.04, 1.0, 0.95), exposure: 0.57,
  through: rgb(0.9, 0.75, 0.45), rim: rgb(0.80, 0.90, 1.05),
  lamp: rgb(1.0, 0.48, 0.16), lampPower: 30, lanternPower: 2.4,
  glimmer: { mote: rgb(0.75, 0.80, 1.0), shaft: rgb(1.0, 0.58, 0.34), lamp: rgb(1.0, 0.48, 0.15) },
};

/** A mountain pass at first light: rose gold on cobalt snow, a frozen lake, and the great bell that guides travellers in. */
export const bellfrost: MapDef = {
  id: 'bellfrost', name: 'Bellfrost', loading: 'Looking for the bell in the snow',
  layout: LAYOUT, bounds: BOUNDS, sunRect: [-50, -32, 100, 84],
  footing: { open: 'snow' },
  spawn: { x: -26.8, z: -1.3, heading: 1.4 }, arrive: { x: -26.9, z: -1.4, heading: 1.4 },
  way: { x: 34.3, z: -4.4 }, roads: { autumn: SOUTH_ROAD, hearthwick: TOWN_ROAD },
  lamps: LAMPS, lanterns: LANTERNS, lampReach: [0.76, 1.95],
  fires: [[BELL[0] - 0.3, 2.5, BELL[1] + 2.5], [CABIN.x + 0.4, 1.5, CABIN.z + 3.5]],
  pools: [...SUN_POOLS, ...FIND_POOLS, ...SPRING_SUN], hidden: [SPRING_FOUND], balm: springBalm, ground, props: FINDS, encounters: ENCOUNTERS, wildlife: WILDLIFE, edgeFrom: [-0.66, 0.42, -0.62],
  // bright behind the watchtower the hero first looks out to, dark in the far corner and at the foot of the pass
  mist: { relief: 1, banks: [[-66, -74, 19, 0.62], [-98, -114, 30, -0.45], [-76, -30, 24, -0.50]] },
  mood: DAWN, sky: frostSky(DAWN),
  skin: {
    groundFiles: ['snow.webp', 'snow_n.webp'], textures: ['ice.webp', 'needles.webp'],
    dress: {
      ground: {
        fragHead: TRACKED,
        color: GROUND_COLOR + 'snowK = smoothstep(0.22, 0.40, diffuseColor.b); trod = texture2D(uTracks, (vWPos.xz - uTrackRect.xy)*uTrackRect.zw).r; diffuseColor.rgb *= mix(vec3(1.0), vec3(0.66,0.73,0.86), trod);',
        // footprints dent the light: slope of the print map, turned into view space
        surface: `{
          vec2 tuv = (vWPos.xz - uTrackRect.xy)*uTrackRect.zw, e = uTrackRect.zw*0.07;
          vec2 g = vec2(texture2D(uTracks, tuv + vec2(e.x,0.0)).r - texture2D(uTracks, tuv - vec2(e.x,0.0)).r, texture2D(uTracks, tuv + vec2(0.0,e.y)).r - texture2D(uTracks, tuv - vec2(0.0,e.y)).r);
          normal = normalize(normal + (viewMatrix*vec4(g.x, 0.0, g.y, 0.0)).xyz*0.9);
        }`,
      },
      stone: { snow: 0.80, color: cool(0.55) }, cliffs: { snow: 0.78, color: cool(0.40) + 'diffuseColor.rgb *= 1.45;' }, machines: { snow: 0.62 }, trees: { snow: 0.7 }, props: { snow: 0.5 },
      canyon: { snow: 0.70, color: `{
        vec2 q = vec2(vWPos.x + vWPos.z*0.8, vWPos.y*0.55 + (vWPos.z - vWPos.x)*0.5);
        float d1 = texture2D(uNoise, q*0.11).r, d2 = texture2D(uNoise, q.yx*0.27).g, d3 = texture2D(uNoise, q*0.75).r;
        diffuseColor.rgb *= 0.50 + 0.34*d1 + 0.30*d2 + 0.44*d3;
        ${cool(0.35)}
        diffuseColor.rgb *= mix(vec3(0.60,0.66,0.80), vec3(1.0), smoothstep(-48.0, -8.0, vWPos.y));
      }` },
      paving: dusty('vec3(1.0)', 0.60, `
        trod = texture2D(uTracks, (vWPos.xz - uTrackRect.xy)*uTrackRect.zw).r;
        dust *= 1.0 - 0.65*trod; snowK = dust;
        diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.333))), diffuseColor.rgb, 0.35)*vec3(0.78,0.88,1.06);`, { fragHead: TRACKED, surface: ' ' }),
    },
    own: { refuge: { ground: 0.3, rim: 0.35, snow: 0.62 }, peaks: { ...CLIFF_LOOK, open: true }, bluffs: CLIFF_LOOK, caps: SNOW_LOOK, frost: { ground: 0.5, rim: 0.4, snow: 0.74, branch: true }, ice: ICE_LOOK },
  },
  soilMean: 0.54,
  *build(A) {
    tracks?.dispose();
    tracks = new Tracks(BOUNDS);
    return [yield* piece(() => buildLake(A)), ...yield* buildProps(A), ...yield* buildSpring(A), yield* piece(() => buildBell(A)), yield* buildCanyon(A, { rock: A.own.peaks, crags: CRAGS, roads: ROADS, trees: [farPine(3, 0.6), farPine(8, 0.4), farPine(14, 0.75)] })];
  },
  *air(_, pipe) { return [buildFarLights(pipe), ...yield* piece(() => springWater(pipe)), ...yield* piece(() => buildWeather(pipe))]; },
  brushed(at, radius) { tracks?.sweep(at.x, at.z, radius); },
  live(_, hero, sky) { tracks?.walk(hero); AURORA.value = sky.share('night'); },
};
