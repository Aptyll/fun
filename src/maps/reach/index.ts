import * as THREE from 'three';
import { buildCanyon, tinyTree } from '../../world/canyon';
import { piece } from '../../world/land';
import type { Rect } from '../../world/terrain';
import { Tracks } from '../../world/tracks';
import type { MapDef, Mood } from '../map';
import { buildAir } from './air';
import { ENCOUNTERS } from './encounters';
import { FIND_POOLS, FINDS } from './finds';
import { CRAGS, LAMPS, LAYOUT, SUN_POOLS } from './plan';
import { buildPlants } from './plants';
import { buildRocks } from './rocks';
import { BLOCKS, CLIFF, FAR_ROCK, ground, HEAPED, ROCK, SAND, SANDED, SHIPWOOD } from './sand';
import { buildShip } from './ship';
import { buildHarbour } from './harbour';
import { buildSandfalls } from './sandfall';
import { reachSky } from './sky';
import { buildThorns } from './thorn';
import { WILDLIFE } from './wildlife';

const BOUNDS: Rect = [-84, -30, 102, 58];
let tracks: Tracks | undefined;
const rgb = (r: number, g: number, b: number) => new THREE.Color(r, g, b);

const GOLD: Mood = {
  sunDir: [0.78, 0.56, 0.30], sun: rgb(1.0, 0.76, 0.48), sunPower: 5.7,
  sky: rgb(0.34, 0.42, 1.05), bounce: rgb(0.44, 0.26, 0.26), skyPower: 0.84,
  envLow: rgb(0.42, 0.22, 0.12), envHigh: rgb(0.48, 0.46, 0.72), envSun: rgb(3.4, 2.1, 1.1), envPower: 0.42,
  backdrop: rgb(0.40, 0.32, 0.50), deep: rgb(0.125, 0.105, 0.225), pale: rgb(0.60, 0.47, 0.66), warm: rgb(1.05, 0.62, 0.42), haze: rgb(0.40, 0.29, 0.34),
  shadowTint: rgb(0.002, 0.001, 0.011), lightTint: rgb(1.045, 1.0, 0.93), exposure: 0.52,
  through: rgb(1.25, 0.86, 0.46), rim: rgb(1.0, 0.82, 0.62),
  lamp: rgb(1.0, 0.50, 0.18), lampPower: 16,
  glimmer: { mote: rgb(1.0, 0.74, 0.42), shaft: rgb(0.9, 0.52, 0.26), lamp: rgb(1.0, 0.5, 0.18) },
};

/** Late afternoon in the high desert: gold dunes and wind-carved arches above a sea of dust, with a stranded sky-ship at the heart of it. */
export const reach: MapDef = {
  id: 'reach', name: 'Golden Reach', loading: 'Waiting for the wind to drop',
  layout: LAYOUT, edgeFrom: [0.78, 0.4, 0.1], bounds: BOUNDS, sunRect: [-104, -36, 144, 72],
  spawn: { x: 3.2, z: -2.6, heading: -0.8 }, arrive: { x: 4.5, z: -3.7, heading: -0.8 },
  way: { x: -58, z: -4.2 },
  lamps: LAMPS, pools: [...SUN_POOLS, ...FIND_POOLS], props: FINDS, ground, footing: { open: 'sand' }, wildlife: WILDLIFE, encounters: ENCOUNTERS,
  mood: GOLD, sky: reachSky(GOLD),
  mist: { relief: 0.55, banks: [[-6, -66, 26, 0.45], [-70, -78, 30, 0.35], [44, -30, 26, -0.25]] },
  skin: {
    dress: { ground: SAND, paving: SANDED, stone: BLOCKS, cliffs: CLIFF, canyon: FAR_ROCK, machines: HEAPED },
    own: { reach: ROCK, skyship: SHIPWOOD, harbour: SHIPWOOD },
  },
  *build(A) {
    tracks?.dispose();
    tracks = new Tracks(BOUNDS);
    return [
      yield* piece(() => buildRocks(A)), yield* piece(() => buildShip(A)), yield* buildPlants(A), yield* buildThorns(A), yield* piece(() => buildHarbour(A)),
      yield* buildCanyon(A, { crags: CRAGS, roads: [], trees: [tinyTree(3, 4, '#4a4a22', '#7c7a34', '#b8a850'), tinyTree(8, 5, '#5a4a24', '#8c7a38', '#c8ac58'), tinyTree(14, 4, '#3f4a26', '#6f7838', '#a8a850')] }),
    ];
  },
  *air(A, pipe) { return [yield* buildSandfalls(A, pipe), ...yield* piece(() => buildAir(pipe))]; },
  live(_, hero) { tracks?.walk(hero); },
  brushed(at, radius) { tracks?.sweep(at.x, at.z, radius); },
};
