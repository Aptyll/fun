import type * as THREE from 'three';
import type { Pipeline } from '../render/pipeline';
import type { Assets, Skin } from '../world/assets';
import type { Lamp } from '../world/dress';
import type { Glimmer } from '../world/fx';
import type { Layout } from '../world/layout';
import type { GlowPool, SunPool } from '../world/light';
import type { GroundPaint, Rect } from '../world/terrain';

/** Every colour and light level that gives a map its weather and time of day. */
export interface Mood {
  sunDir: [number, number, number]; sun: THREE.Color; sunPower: number;
  /** Light from above and bounced from below, everywhere. */
  sky: THREE.Color; bounce: THREE.Color; skyPower: number;
  /** What metal reflects. */
  envLow: THREE.Color; envHigh: THREE.Color; envSun: THREE.Color; envPower: number;
  /** Mist: `backdrop` shows where nothing is drawn, `deep` to `pale` with `warm` patches fills the drop, `haze` lifts the far ground. */
  backdrop: THREE.Color; deep: THREE.Color; pale: THREE.Color; warm: THREE.Color; haze: THREE.Color;
  /** Colour grade: added to shadows, multiplied into highlights. */
  shadowTint: THREE.Color; lightTint: THREE.Color; exposure: number;
  /** Light glowing through leaves, and the painted edge light on rock and wood. */
  through: THREE.Color; rim: THREE.Color;
  lamp: THREE.Color; lampPower: number;
  glimmer: Glimmer;
}

/** One place in the game. Add it to src/maps/index.ts and point a neighbour's `leadsTo` at it. */
export interface MapDef {
  id: string;
  name: string;
  /** Shown while the map loads. */
  loading: string;
  /** Where the teleporter goes. */
  leadsTo: string;
  layout: Layout;
  /** Area covered by ground, and the wider area the sun map covers so tall things are lit too. */
  bounds: Rect; sunRect: Rect;
  /** Start of a new game, and where the hero steps off the teleporter. */
  spawn: { x: number; z: number; heading: number }; arrive: { x: number; z: number; heading: number };
  /** The first three lamps also glow in the mist. */
  lamps: Lamp[];
  pools: SunPool[];
  /** Coloured light on the ground without real lights: blossoms, crystals, embers. */
  glowPools?: GlowPool[];
  ground: GroundPaint;
  mood: Mood;
  /** Changes to the shared materials, such as settled snow, and any models only this map uses. */
  skin?: Skin;
  /** Everything specific to the map. Runs after the ground and paving exist. */
  build(A: Assets): THREE.Object3D[];
  /** Extra objects for the glow layer, drawn after the mist: water, falls, light. `pipe.soft` holds the finished world's depth and colour. */
  air?(A: Assets, pipe: Pipeline): THREE.Object3D[];
}
