import * as THREE from 'three';
import { buildCanyon, tinyTree } from '../../world/canyon';
import { CANYON_COLOR } from '../../world/assets';
import { piece } from '../../world/land';
import { edgeDist, fbm2, pathDist, smooth } from '../../world/layout';
import { bedded } from '../../world/rock';
import type { GroundPaint } from '../../world/terrain';
import { PLACE as YARD } from '../../boss/tuning';
import { HEARTHWICK } from '../soon';
import type { MapDef, Mood } from '../map';
import { ENCOUNTERS } from './encounters';
import { FIND_POOLS, FINDS } from './finds';
import { buildFoliage } from './foliage';
import { buildFallingLeaves } from './leaves';
import { buildFarHearthwick, farGleam } from './hearthwick';
import { buildLedge, LEDGE_FIGHT, LEDGE_FIRE, LEDGE_FOUND, LEDGE_POOLS, ledgeGround, ledgeWater, onLedge } from './ledge';
import { CRAGS, LAMPS, LANTERNS, LAST_LIGHT, LAYOUT, NORTH_ROAD, ROADS, SUN_POOLS } from './plan';
import { buildOrchard, EAST, mown, ORCHARD, WAKE } from './orchard';
import { buildProps } from './props';
import { autumnSky } from './sky';
import { buildTraces, TRACE_POOLS, TRACES } from './traces';
import { WILDLIFE } from './wildlife';

const C = (h: string) => new THREE.Color(h), rgb = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
const STRAW = C('#9c7a4a'), RUST = C('#8a5a3a'), SOIL = C('#5a463f'), PATH = C('#76655c'), GOLD = C('#b3935a'), MOWN = C('#857d48');

const ground: GroundPaint = (x, z, out) => {
  if (onLedge(x, z)) return ledgeGround(x, z, out);
  const a = fbm2(x * 0.16, z * 0.16, 21), b = fbm2(x * 0.42, z * 0.42, 31), p = pathDist(x, z), e = edgeDist(x, z);
  out.copy(STRAW).lerp(RUST, smooth(0.42, 0.66, a)).lerp(GOLD, smooth(0.55, 0.75, b) * 0.55).lerp(SOIL, smooth(0.52, 0.28, b) * 0.65);
  out.lerp(MOWN, mown(x, z) * 0.6);
  out.lerp(PATH, smooth(0.9, -0.5, p + (b - 0.5) * 1.6) * 0.85);
  out.lerp(SOIL, smooth(1.6, 0.0, e) * 0.5);
  return out;
};

/** Red paint that has stood in the sun for years: paler and pinker, most of all on top. Iron, brass and lights keep their colour. */
const BLEACHED = `{
  float red = smoothstep(0.35, 0.65, 1.0 - max(diffuseColor.g, diffuseColor.b)/max(diffuseColor.r, 1e-3)) * smoothstep(0.03, 0.10, diffuseColor.r);
  float top = smoothstep(0.2, 0.9, (vec4(normalize(vNormal), 0.0)*viewMatrix).y), worn = texture2D(uNoise, vWPos.xz*0.31 + vWPos.y*0.23).g;
  float l = dot(diffuseColor.rgb, vec3(0.45, 0.45, 0.10));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.225, 0.185)*(0.35 + 4.2*l), red*(0.50 + 0.30*top*smoothstep(0.35, 0.65, worn)));
}`;

/** The sun stands north of the road, so what faces the camera is in shade. Paint there is mixed lighter, or doors, letters and drawings would not be seen. */
const FACED = 'diffuseColor.rgb *= 1.3 + 1.5*max(0.0, (vec4(normalize(vNormal), 0.0)*viewMatrix).z);';

const mood: Mood = {
  sunDir: [0.62, 0.95, -0.12], sun: rgb(1.0, 0.72, 0.46), sunPower: 5.8,
  sky: rgb(0.44, 0.42, 0.80), bounce: rgb(0.50, 0.23, 0.16), skyPower: 0.72,
  envLow: rgb(0.30, 0.13, 0.09), envHigh: rgb(0.42, 0.36, 0.62), envSun: rgb(3.2, 1.9, 1.0), envPower: 0.42,
  backdrop: rgb(0.54, 0.45, 0.56), deep: rgb(0.250, 0.205, 0.270), pale: rgb(0.80, 0.69, 0.84), warm: rgb(0.60, 0.42, 0.42), haze: rgb(0.33, 0.23, 0.24),
  shadowTint: rgb(0.0035, 0.0012, 0.0065), lightTint: rgb(1.045, 1.0, 0.93), exposure: 0.57,
  through: rgb(1.25, 0.72, 0.36), rim: rgb(1.0, 0.80, 0.66),
  lamp: rgb(1.0, 0.45, 0.15), lampPower: 26,
  glimmer: { mote: rgb(1.0, 0.66, 0.34), shaft: rgb(1.0, 0.55, 0.26), lamp: rgb(1.0, 0.46, 0.14) },
};

/** An autumn cliff ruin above violet mist: rust, straw and amber against cold purple. */
export const autumn: MapDef = {
  id: 'autumn', name: 'Amber Cliffs', loading: 'Gathering leaves',
  layout: LAYOUT, bounds: [-66, -30, EAST + 69, 70], sunRect: [-72, -58, EAST + 97, 100],
  spawn: ORCHARD ? WAKE : { x: -1.2, z: 1.0, heading: 2.2 }, arrive: { x: 3.7, z: -2.2, heading: 4.9 },
  way: { x: -46, z: 3.5 }, roads: { bellfrost: NORTH_ROAD }, gate: { ...YARD.gate, ...(HEARTHWICK && { to: 'hearthwick' }) },
  lamps: LAMPS, pools: [...SUN_POOLS, ...FIND_POOLS, ...LEDGE_POOLS, ...TRACE_POOLS], fires: [LEDGE_FIRE], ground, props: FINDS, traces: TRACES, encounters: [...ENCOUNTERS, LEDGE_FIGHT],
  wildlife: WILDLIFE,
  skin: { own: { refuge: { ground: 0.25, rim: 0.35, tall: true }, traces: { ground: 0.2, rim: 0.4, tall: true, lit: 0.55, color: FACED }, paving: { rim: 0.2 }, ...(ORCHARD ? { orchard: { ground: 0.2, rim: 0.35 } } : {}) }, dress: { cliffs: bedded(1.45), canyon: bedded(1.3, CANYON_COLOR), machines: { ground: 0.25, rim: 0.6, lit: 0.3, color: BLEACHED } } },
  mood, sky: autumnSky(mood), lanterns: LANTERNS, lastLight: LAST_LIGHT,
  hidden: [LEDGE_FOUND],
  *build(A) { return [
    yield* piece(() => buildProps(A, [...LAMPS, ...LANTERNS])),
    yield* buildCanyon(A, { crags: CRAGS, roads: ROADS, trees: [tinyTree(3, 6, '#7c3319', '#b9541f', '#dd7c36'), tinyTree(8, 7, '#7a3418', '#c0641f', '#e0913f'), tinyTree(14, 5, '#87501f', '#c98a30', '#ecb654')] }),
    yield* buildFoliage(A), yield* piece(() => buildOrchard(A)), yield* piece(buildFallingLeaves), yield* buildLedge(A), yield* piece(() => buildTraces(A)), yield* piece(buildFarHearthwick),
  ]; },
  *air(_, pipe) { return [...(yield* ledgeWater(pipe)), ...farGleam(pipe)]; },
};
