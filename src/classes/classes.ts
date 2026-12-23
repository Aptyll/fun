import type * as THREE from 'three';
import type { Combat, Fighter } from '../game/combat';
import type { StatTable } from '../game/stats';
import { ABILITIES as EMBERBLADE } from '../hero/forms';
import type { AbilityInfo, Role } from '../hero/forms';
import type { Hero } from '../hero/hero';
import type { Move } from '../hero/moves';
import type { StyleName } from '../hero/styles';
import type { Pipeline } from '../render/pipeline';
import type { Kit } from '../world/assets';
import { SAGE_ABILITIES } from './sage/abilities';
import { sageCraft } from './sage/craft';
import { WAY_ABILITIES } from './wayfinder/abilities';
import { WayCraft } from './wayfinder/craft';
import { type ClassId, CLASS_IDS, playing } from './who';

// Every hero a player can choose. docs/CLASSES.md says how to build one.

/** What a class does that swinging a blade does not cover: arrows, light, traps. The hero calls it at the right moments. */
export interface Craft {
  /** Drawn in the layer for light, after the mist. */
  readonly group: THREE.Object3D;
  /** A move begins. `aim` is the heading it goes along. `far` is how many metres away the player points, or else how far `prey` is, the enemy it was turned toward. */
  begin?(move: Move, aim?: number, far?: number, prey?: Fighter | null): void;
  /** A move strikes. Return true when the class dealt with it; otherwise it lands like a blade. */
  land?(move: Move, t: number): boolean;
  /** Blows pass through the hero at this moment. */
  readonly safe?: boolean;
  /** Share of the walking speed kept during a move, where it differs from its attack's `pace`. */
  pace?(move: Move): number | undefined;
  /** A move that costs no energy this time, because it belongs to the one before. */
  free?(move: Move): boolean;
  /** Another weapon was put in the hand. */
  hold?(geo: THREE.BufferGeometry, mat: THREE.Material): void;
  update(dt: number, t: number): void;
  /** The hero is moved, or leaves the map: nothing may stay behind. */
  clear(): void;
}

export interface HeroClass {
  id: ClassId;
  name: string;
  /** One line on how it plays. */
  about: string;
  /** Players can choose it. Until then only `?class=` and `?classes` show it, borrowing whatever it lacks from the Emberblade. */
  ready: boolean;
  /** Its model: public/models/<model>.glb and .json, on the skeleton of tools/blender/hero.py. */
  model: string;
  /** Where it differs from HERO_BASE in src/game/stats.ts. */
  base: Partial<StatTable>;
  /** One or two abilities for each role, in the order of the keys, and the dodge last. Of two, the first is there from the start and the other is learned (src/game/levels.ts). */
  abilities: AbilityInfo[];
  /** How it fights with what it starts with (src/hero/styles.ts). Left out: like a greatsword. */
  style?: StyleName;
  craft?: (pipe: Pipeline, hero: Hero, combat: Combat, model: Kit) => Craft;
}

export const CLASSES: Record<ClassId, HeroClass> = {
  emberblade: { id: 'emberblade', name: 'Emberblade', about: 'Fights up close with great blades and fire.', ready: true, model: 'hero', base: {}, abilities: EMBERBLADE },
  wayfinder: { id: 'wayfinder', name: 'Wayfinder', about: 'Keeps moving and strikes from afar with a longbow.', ready: true, model: 'wayfinder', style: 'longbow', base: { health: 82, moveSpeed: 1.06 }, abilities: WAY_ABILITIES,
    craft: (pipe, hero, combat) => new WayCraft(pipe, hero, combat) },
  sage: { id: 'sage', name: 'Lantern Sage', about: 'Holds back crowds with light from a lamp on a staff.', ready: true, model: 'sage', style: 'crook', base: { health: 86 }, abilities: SAGE_ABILITIES, craft: sageCraft },
  forgeheart: { id: 'forgeheart', name: 'Forgeheart', about: 'Slow and sturdy, with hammer and shield.', ready: false, model: 'hero', base: {}, abilities: EMBERBLADE },
};

/** The one being played. */
export const CLASS = CLASSES[playing];
/** Those the player can choose from. */
export const choices = () => CLASS_IDS.map((id) => CLASSES[id]).filter((c) => c.ready || new URLSearchParams(location.search).has('classes'));

/** What kind of ability a move is, or undefined for plain blows. Gear asks this instead of naming moves, so it works for every class. */
export const roleOf = (move: string): Role | undefined => CLASS.abilities.find((a) => a.move === move)?.role;
/** What the player calls the ability in that role, for the words on an item: "spin". */
export const called = (role: Role) => onKeys.find((a) => a.role === role)!.short;
let onKeys: readonly AbilityInfo[] = CLASS.abilities;
/** Tells the words which abilities the player has on the keys. */
export const carries = (list: readonly AbilityInfo[]) => { onKeys = list; };
