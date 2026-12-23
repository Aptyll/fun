import type * as THREE from 'three';
import type { Encounter } from '../enemies/enemies';
import type { Pipeline } from '../render/pipeline';
import type { Sky, SkyPlan } from '../sky/sky';
import type { Assets, Skin } from '../world/assets';
import type { PropPlan } from '../props/plan';
import type { Causeway } from '../world/causeway';
import type { Lamp } from '../world/dress';
import type { Glimmer } from '../world/fx';
import type { Pieces } from '../world/land';
import type { Layout } from '../world/layout';
import type { GlowPool, SunPool } from '../world/light';
import type { GroundPaint, Rect } from '../world/terrain';
import type { TracePlan } from '../lore/traces';
import type { Haunt } from '../social/haunts';
import type { VillageDef } from '../village/plan';
import type { Village } from '../village/village';
import type { WildlifePlan } from '../wildlife';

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
  // The rest may be left out; src/sky/blend.ts holds the values used then.
  /** Multiplies reflections. The env colours are baked once per map from `mood`, so a time of day recolours them here. */
  envTint?: THREE.Color;
  /** Edge light that keeps characters readable: on the sun's side, and the faint one opposite. */
  edge?: THREE.Color; edgeBack?: THREE.Color;
  /** Light on things drawn without shading, such as falling leaves and rain. */
  airlit?: THREE.Color;
  /** Warm light the hero casts around them, for the dark. */
  ember?: THREE.Color;
  /** Brightness of the map's `lanterns`, which are baked and so cost the same however many there are. */
  lanternPower?: number;
  /** Ground fog, when the weather brings it. */
  fog?: THREE.Color;
}

/** Gives the mist in the drop the shape of a sunlit sea of cloud. */
export interface MistPlan {
  /** 0 is plain haze, 1 is full crests and hollows. */
  relief: number;
  /** Up to three broad patches on the sea of cloud, 64 m down: x, z, radius, and how much lighter (or, below zero, darker). */
  banks?: [number, number, number, number][];
}

/** Ground there are footstep sounds for. */
export type Footing = 'grass' | 'stone' | 'metal' | 'snow' | 'sand' | 'wood';

/** An optional place off the road. The first time the hero stands within `r` of `at`, its line from src/story/lines.ts is shown. */
export interface Hidden { id: string; at: [x: number, z: number]; r: number }

/** One place in the game. Add it to the list in src/maps/index.ts. */
export interface MapDef {
  id: string;
  name: string;
  /** Shown while the map loads. */
  loading: string;
  layout: Layout;
  /** Area covered by ground, and the wider area the sun map covers so tall things are lit too. */
  bounds: Rect; sunRect: Rect;
  /** Start of a new game, and where the hero steps off the teleporter. */
  spawn: { x: number; z: number; heading: number }; arrive: { x: number; z: number; heading: number };
  /** A second portal at the far end, always open, so nobody has to walk back. Put it where the road leads and no boss wakes. Only the last map has none. */
  way?: { x: number; z: number };
  /** Bridges to other lands, to cross on foot, by the id of the land each leads to. That land needs one back. Each also needs its `deck` in the layout's `ledges`, and a path to it. */
  roads?: Record<string, Causeway>;
  /** A doorway the map's boss leaves standing (src/boss/index.ts), and its heading. Once the boss is freed it leads on too. */
  gate?: { x: number; z: number; heading: number; /** Id of the land behind it, entered on foot. Without one it opens the travel map. */ to?: string };
  /** Lamp posts. The first three lights also glow in the mist. */
  lamps: Lamp[];
  /** How far the light hangs from the foot of a lamp or lantern, sideways and up. Left out, it fits the iron lamp in the machines kit. */
  lampReach?: [number, number];
  /** Other warm lights: x, height above ground, z. */
  fires?: [number, number, number][];
  pools: SunPool[];
  /** Coloured light on the ground without real lights: blossoms, crystals, embers. */
  glowPools?: GlowPool[] | (() => Pieces<GlowPool[]>);
  ground: GroundPaint;
  /** What footsteps sound like: off the paving, on it, and on the teleporter. Left out: grass, stone and metal. */
  footing?: Partial<Record<'open' | 'path' | 'pad', Footing>>;
  /** Things to break, open and solve. */
  props?: PropPlan;
  /** Things to find and read, and what people left behind (docs/LORE.md). */
  traces?: TracePlan;
  /** Average linear brightness of the ground texture, if the skin brings its own. */
  soilMean?: number;
  mood: Mood;
  /** Left out, the mist is plain drifting haze. */
  mist?: MistPlan;
  /** Direction the hero's bright edge light comes from. Best on the sun's side, a little behind. */
  edgeFrom?: [number, number, number];
  /** How the light changes over time. Left out, the map keeps `mood` for good. */
  sky?: SkyPlan;
  /** More standing lamps, lit through `lanternPower`. The map places the models itself. */
  lanterns?: Lamp[];
  /** Set when the last of `lanterns` stands apart and burns by itself: everything east of this x is its light. */
  lastLight?: number;
  /** Changes to the shared materials, such as settled snow, and any models only this map uses. */
  skin?: Skin;
  /** Birds, animals and butterflies. */
  wildlife?: WildlifePlan;
  /** Where fights happen. Left out: a peaceful place. */
  encounters?: Encounter[];
  /** Share of full health the hero regains each second at a spot, such as in a warm spring. */
  balm?(x: number, z: number): number;
  /** Side places worth finding. */
  hidden?: Hidden[];
  /** Low mist that always lies here, 0 to 1, for caves: one sees eyes and glowing things before the creature. Elsewhere fog brings it. */
  veil?: number;
  /** A village that sleeps until its great lamp burns. */
  village?: VillageDef;
  /** Places to sit, warm up or stop for a talk, for adventurers and villagers. See src/social/haunts.ts. */
  haunts?: Haunt[];
  /** Everything specific to the map. Runs after the ground and paving exist. It may be built while the hero is still in another land, so it has to `yield` every few milliseconds. */
  build(A: Assets): Pieces<THREE.Object3D[]>;
  /** Extra objects for the glow layer, drawn after the mist: water, falls, light. `pipe.soft` holds the finished world's depth and colour. */
  air?(A: Assets, pipe: Pipeline): Pieces<THREE.Object3D[]>;
  /** Called every frame with the hero's position, the current light and weather, and the village if there is one. */
  live?(dt: number, hero: THREE.Vector3, sky: Sky, village: Village | null): void;
  /** A blade went all the way round just above the ground, `radius` metres out: soft ground keeps a mark. */
  brushed?(at: THREE.Vector3, radius: number): void;
}
