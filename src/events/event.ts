import type * as THREE from 'three';
import type { BossFights } from '../boss';
import type { Enemies } from '../enemies/enemies';
import type { Combat, Fighter } from '../game/combat';
import type { Hero } from '../hero/hero';
import type { MapDef } from '../maps/map';
import type { Pipeline } from '../render/pipeline';
import type { Rarity } from '../world/combatfx';
import type { Telegraphs } from '../world/telegraph';
import type { World } from '../world/world';

/** How an event closed. `passed`: it simply went by; whoever helped is still thanked. */
export type Outcome = 'won' | 'lost' | 'passed';

/** Something to do at an event, for adventurers who want to join in. `avoid` is a place to stay out of. */
export interface Goal { at: THREE.Vector3; kind: 'fight' | 'gather' | 'avoid' | 'guard' | 'help'; radius?: number }

/** What an event may use. One for all events, made when the game loads; `world` and `map` always are the ones being played. */
export interface Ctx {
  pipe: Pipeline;
  /** Solid things, and light drawn after the mist. Add models and hidden effects here; take them away again in `end`, or leave effects in place, invisible. */
  scene: THREE.Scene; glow: THREE.Scene;
  hero: Hero; fight: Combat; warnings: Telegraphs; enemies: Enemies; boss: BossFights;
  readonly world: World; readonly map: MapDef;
  /** Chance, 0 to 1. Tests replace it. */
  rng: () => number;
  /** Someone did their share. Blows on the event's own `fighters` count by themselves, by the health they took. */
  helped(who: object, amount: number): void;
  /** Room for a circle of `radius`: solid ground without props, away from portals, people and the boss's yard. */
  clear(at: { x: number; z: number }, radius: number): boolean;
  /** The same without looking at props: for areas something passes over or falls into. */
  allowed(at: { x: number; z: number }, radius: number): boolean;
  /** Prepares shaders for what was just added to a scene, so that its first picture does not stall. */
  warm(): Promise<void>;
  /** Gives the player embers. */
  embers(n: number): void;
}

/** One kind of thing that happens in the world. It is made once and begins again and again. */
export interface WorldEvent {
  readonly id: string;
  /** Its name on screen, and the line that announces it. */
  readonly title: string; readonly line: string;
  /** Said when it closes. */
  readonly ending: Partial<Record<Outcome, string>>;
  /** The most seconds it may last. After that it counts as passed. */
  readonly length: number;
  /** Seconds that `update` keeps running after the outcome, for what stays behind. Another event may begin meanwhile. */
  readonly linger?: number;
  /** Nothing is left to see: `end` comes now, before `linger` has run out. */
  readonly over?: boolean;
  /** Ids of the maps it belongs to. Left out: all. */
  readonly maps?: readonly string[];
  /** Downloads what it needs. Awaited before `begin`. */
  prepare?(): Promise<void>;
  /** Where it would begin right now, or null for "not here, not now". */
  place(): THREE.Vector3 | null;
  begin(at: THREE.Vector3): void;
  /** `dt` is game time, 0 while the fight stands still. */
  update(dt: number): void;
  /** Null while it goes on. */
  readonly outcome: Outcome | null;
  /** Its middle and size, read live: it may move. */
  readonly at: THREE.Vector3; readonly radius: number;
  /** 0 to 1. */
  readonly progress: number;
  /** A few words beside the progress, such as "Ambush". */
  readonly state?: string;
  goals(): Goal[];
  /** Enemies that belong to it. */
  fighters?(): Iterable<Fighter>;
  /** For big things: moves the picture by `x`, `z` metres and steps back by a share of its distance. Glides there by itself. */
  view?(): { x: number; z: number; back: number };
  /** What the player's share is worth. Left out: a rare find when won, a magic one when it passed. Null: nothing. */
  worth?(amount: number, outcome: Outcome): Rarity | null;
  /** Asks it to close within seconds, because a boss fight began. Left out: it closes at once. */
  fade?(): void;
  /** Everything of it leaves the world: when it is over, or at once when the map changes or a scene begins. */
  end(): void;
}
