import * as THREE from 'three';
import { campfire } from '../../world/campfire';
import { buildCanyon, tinyTree } from '../../world/canyon';
import { CANYON_COLOR } from '../../world/assets';
import { piece } from '../../world/land';
import { edgeDist, fbm2, pathDist, smooth } from '../../world/layout';
import { bedded } from '../../world/rock';
import type { GroundPaint } from '../../world/terrain';
import type { MapDef, Mood } from '../map';
import { buildFallingLeaves } from '../autumn/leaves';
import { autumnSky } from '../autumn/sky';
import { buildTown, wake } from './buildings';
import { buildFoliage } from './foliage';
import { WILDLIFE } from './wildlife';
import { CRAGS, CROSSINGS, FIRE, HAUNTS, LAMP_REACH, LAMPS, LANTERNS, LAYOUT, ROADS, ROOM_LIGHT, SUN_POOLS, trodden, VILLAGE } from './plan';

const C = (h: string) => new THREE.Color(h), rgb = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
const STRAW = C('#93793f'), MOSS = C('#7a6b3c'), SOIL = C('#5e4a40'), PATH = C('#7a685c'), EARTH = C('#4d382f'), GOLD = C('#ac8f55');

const ground: GroundPaint = (x, z, out) => {
  const a = fbm2(x * 0.16, z * 0.16, 21), b = fbm2(x * 0.42, z * 0.42, 31), p = pathDist(x, z), e = edgeDist(x, z);
  out.copy(STRAW).lerp(MOSS, smooth(0.42, 0.66, a)).lerp(GOLD, smooth(0.55, 0.75, b) * 0.55).lerp(SOIL, smooth(0.5, 0.28, b) * 0.5);
  out.lerp(EARTH, smooth(0.25, 0.7, trodden(x, z) + (b - 0.5) * 0.7) * 0.85);
  out.lerp(PATH, smooth(0.9, -0.5, p + (b - 0.5) * 1.6) * 0.9);
  return out.lerp(SOIL, smooth(1.6, 0, e) * 0.5);
};

/** A late golden afternoon. The sun stands a little to the camera's side, so it falls on the fronts of the houses. */
const mood: Mood = {
  sunDir: [0.62, 0.92, 0.42], sun: rgb(1.0, 0.72, 0.45), sunPower: 5.6,
  sky: rgb(0.44, 0.44, 0.80), bounce: rgb(0.54, 0.28, 0.17), skyPower: 0.76,
  envLow: rgb(0.30, 0.14, 0.09), envHigh: rgb(0.42, 0.38, 0.62), envSun: rgb(3.2, 1.9, 1.0), envPower: 0.42,
  backdrop: rgb(0.54, 0.45, 0.56), deep: rgb(0.250, 0.205, 0.270), pale: rgb(0.80, 0.69, 0.84), warm: rgb(0.60, 0.42, 0.42), haze: rgb(0.33, 0.23, 0.24),
  shadowTint: rgb(0.0035, 0.0012, 0.0065), lightTint: rgb(1.045, 1.0, 0.93), exposure: 0.57,
  through: rgb(1.25, 0.72, 0.36), rim: rgb(1.0, 0.80, 0.66),
  lamp: rgb(1.0, 0.47, 0.16), lampPower: 24,
  glimmer: { mote: rgb(1.0, 0.66, 0.34), shaft: rgb(1.0, 0.55, 0.26), lamp: rgb(1.0, 0.46, 0.14) },
};
/** The cliffs' day, with every sun moved to the camera's side. */
const sky = (() => {
  const plan = autumnSky(mood), dusk = plan.day?.find((d) => d.name === 'dusk');
  // the evening everybody comes home: the sun is almost gone, so shadows are blue-violet and what is warm comes from lamps and windows
  if (dusk) dusk.mood = { ...dusk.mood, sun: rgb(1.0, 0.50, 0.34), sunPower: 1.7, sky: rgb(0.22, 0.31, 1.0), bounce: rgb(0.13, 0.12, 0.38), skyPower: 0.92, lightTint: rgb(1.02, 0.99, 0.98), lampPower: 42, lanternPower: 5.2, exposure: 0.62, haze: rgb(0.17, 0.12, 0.25), envTint: rgb(0.62, 0.62, 1.0) };
  return { ...plan, day: plan.day?.map((d) => ({ ...d, mood: d.mood === mood ? mood : { ...d.mood, sunDir: [d.mood.sunDir[0], d.mood.sunDir[1], Math.abs(d.mood.sunDir[2]) + 0.24] as Mood['sunDir'] } })) };
})();

/** The middle colour of the rope's picture, tools/textures/make_rope.py. */
const STRAW_ROPE = C('#e2cc99');
const HOLD = { ground: 0.12, rim: 0.3, tall: true, hearth: true };
/** Hearthwick: the first village, dark until its great lamp burns, and from then on the place everybody comes back to. */
export const town: MapDef = {
  id: 'hearthwick', name: 'Hearthwick', loading: 'Following the road home',
  layout: LAYOUT, bounds: [-40, -34, 84, 72], sunRect: [-46, -54, 96, 112],
  spawn: { x: 0, z: 27, heading: Math.PI }, arrive: { x: 26, z: -1.2, heading: 4.7 }, way: { x: 2.8, z: -23.6 }, roads: CROSSINGS,
  lamps: LAMPS, lanterns: LANTERNS, lampReach: LAMP_REACH, fires: [[FIRE.x, 0.7, FIRE.z]], pools: SUN_POOLS, glowPools: ROOM_LIGHT, ground,
  mood, sky, edgeFrom: [0.66, 0.42, -0.62], village: VILLAGE, haunts: HAUNTS, wildlife: WILDLIFE,
  skin: {
    own: { hold_loaf: HOLD, hold_kettle: HOLD, hold_foxes: HOLD, hold_hare: HOLD, hold_chapel: HOLD, hold_smithy: HOLD, hold_keep: HOLD, hold_site: HOLD, rope: { ground: 0.1, rim: 0.35, tall: true, keeps: 0.4, calm: STRAW_ROPE }, town: { ground: 0.3, rim: 0.3, tall: true, hearth: true }, market: { ground: 0.12, rim: 0.4, hearth: true }, supper: { ground: 0.1, rim: 0.4, hearth: true } },
    dress: { cliffs: bedded(1.45), canyon: bedded(1.3, CANYON_COLOR) },
  },
  *build(A) { return [
    yield* buildTown(A),
    yield* buildCanyon(A, { crags: CRAGS, roads: ROADS, trees: [tinyTree(3, 6, '#7c3319', '#b9541f', '#dd7c36'), tinyTree(8, 7, '#7a3418', '#c0641f', '#e0913f'), tinyTree(14, 5, '#87501f', '#c98a30', '#ecb654')] }),
    yield* buildFoliage(A), yield* piece(buildFallingLeaves),
  ]; },
  *air(_A, pipe) { return [campfire(pipe, FIRE.x, FIRE.z, { tall: 1.4, wide: 0.38 })]; },
  live(_dt, _hero, _sky, village) { wake(village); },
};
