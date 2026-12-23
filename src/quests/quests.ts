import type * as THREE from 'three';
import type { Combat } from '../game/combat';
import type { Folk } from '../folk/folk';
import type { Villager } from '../villagers/villager';
import type { Hero } from '../hero/hero';
import type { Input } from '../input/input';
import type { Pipeline } from '../render/pipeline';
import { leaveTraces } from '../lore/traces';
import { Talk } from '../ui/talk';
import { letItRun } from './water';
import type { World } from '../world/world';
import type { CombatFx } from '../world/combatfx';
import { ringTheBell } from './bell';
import { oneMoreFlight } from './flight';
import { sendTheLight } from './glass';
import { giveGains } from './gains';
import { type Goal, goalOf } from './goals';
import { theGreatLamp, theRoadHome } from './hearthwick';
import { QuestLog } from './log';
import type { Parts } from './parts';
import { keepShop } from './shops';
import { peopleLive } from './people';
import { Sparks } from './sparks';
import { keepVillages, villageLit } from './villages';

/** The screens and embers a shopkeeper deals in. */
export interface Shop { forge(): void; market(name: string): void; store(): void; gain(embers: number): void }

/** What a quest may touch while its map is the one being played. */
export interface Here {
  world: World; hero: Hero; fight: Combat; log: QuestLog; sparks: Sparks; talk: Talk;
  /** For things a quest builds itself: the renderer, the layer light is drawn in, and the effects of blows. */
  pipe: Pipeline; fx: THREE.Scene; combat: CombatFx; shop: Shop;
  /** Shows how the village wakes once its lamp is lit. */
  wake(): void;
}

/** A quest with its characters, running on one map. */
export interface Errand {
  /** Who stands here now. Whoever has not come home yet is left out. */
  readonly folk: readonly (Folk | Villager)[];
  /** Hides everyone for a while. Left out, `folk` are hidden one by one. */
  show?(on: boolean): void;
  /** Models still on their way. */
  parts?: Parts;
  /** True during a moment that nothing on screen should talk over. */
  readonly quiet?: boolean;
  update(dt: number, t: number): void; dispose(): void }

/** Quests by map id. Each one sets itself up from saved progress every time the hero arrives. */
const ERRANDS: Record<string, ((here: Here) => Errand)[]> = { autumn: [theRoadHome, leaveTraces], hearthwick: [peopleLive, theGreatLamp, keepShop], bellfrost: [ringTheBell], moonwater: [letItRun], reach: [oneMoreFlight], glasswood: [sendTheLight] };

/** How many lamps the people of each map carry, now. Shaders are built for a number of lamps, so a map that is made ready ahead has to know. tools/checks/crossing.mjs counts them. */
const CARRIED: Record<string, () => number> = { autumn: () => +!villageLit('hearthwick'), hearthwick: () => +villageLit('hearthwick'), moonwater: () => 1, reach: () => 1, glasswood: () => 1 };
export const lampsCarried = (map: string) => CARRIED[map]?.() ?? 0;

/** The friendly side of a map: who is there, what they say and what they ask for. */
export class Quests {
  readonly log = new QuestLog();
  readonly talk: Talk;
  private errands: Errand[] = [];
  private sparks?: Sparks;
  private map = '';
  private led = ''; // the step the guiding light last had a place for
  /** How a village wakes: with a scene, where the game has one for it. */
  wake = (world: World) => { world.village?.relight(); };

  constructor(private pipe: Pipeline, private fx: THREE.Scene, private hero: Hero, private fight: Combat, private combat: CombatFx, input: Input, view: HTMLCanvasElement, camera: THREE.Camera, private shop: Shop) {
    keepVillages(this.log);
    giveGains(hero.stats, this.log);
    this.talk = new Talk(input, view, camera, hero);
    this.talk.aim = () => this.mark;
  }

  /** Call once a new map stands. */
  enter(world: World) {
    this.leave();
    this.map = world.map.id;
    const make = ERRANDS[world.map.id];
    if (!make) return;
    const { hero, fight, log, talk, pipe, fx, combat, shop } = this, sparks = (this.sparks = new Sparks(this.pipe));
    this.fx.add(sparks.group);
    this.errands = make.map((m) => m({ world, hero, fight, log, sparks, talk, pipe, fx, combat, shop, wake: () => this.wake(world) }));
  }

  /** Call before the old map is freed. */
  leave() {
    this.talk.clear();
    this.errands.forEach((e) => e.dispose());
    this.errands = [];
    this.sparks?.dispose();
    this.sparks = undefined;
    this.led = '';
  }

  /** Everyone who stands on this map. */
  get folk() { return this.errands.flatMap((e) => e.folk); }

  /** Resolves once everyone on this map stands in the world. They come by themselves; tests wait for it. */
  async everyone() { await Promise.all(this.errands.flatMap((e) => [...e.folk, ...(e.parts ? [e.parts] : [])]).map((f) => f.arrive())); }

  /** The small light that shows the way keeps out of story scenes. */
  guide(on: boolean) { if (this.sparks) this.sparks.group.visible = on; }

  /** Scenes hide everyone for a while. */
  show(on: boolean) { for (const e of this.errands) if (e.show) e.show(on); else for (const f of e.folk) (f as Folk).show(on); }

  /** What to do next here, for the line on screen. */
  get goal(): Goal | null { return this.errands.some((e) => e.quiet) ? null : goalOf(this.map, this.log); }

  /** Where that is on this map, for a mark on a map of the land. Null while the guide is silent. */
  get mark(): { x: number; z: number } | null { const t = this.sparks?.target, goal = this.goal; return goal && t && goal.aim === this.led ? { x: t.x, z: t.z } : null; }

  update(dt: number, t: number) {
    for (const e of this.errands) e.update(dt, t);
    if (this.sparks?.leads) this.led = this.goal?.aim ?? ''; // it pauses in talks and fights, but a place never outlives its step
  }
}
