import type * as THREE from 'three';
import type { Combat } from '../game/combat';
import * as ansel from '../folk/ansel';
import type { Folk } from '../folk/folk';
import * as hester from '../folk/hester';
import * as tamsin from '../folk/tamsin';
import * as umber from '../folk/umber';
import type { Hero } from '../hero/hero';
import type { Input } from '../input/input';
import type { Pipeline } from '../render/pipeline';
import { Talk } from '../ui/talk';
import type { World } from '../world/world';
import { meet } from './company';
import { QuestLog } from './log';
import { lightTheRoad } from './road';
import { Sparks } from './sparks';

/** What a quest may touch while its map is the one being played. */
export interface Here { world: World; hero: Hero; fight: Combat; log: QuestLog; sparks: Sparks; talk: Talk }

/** A quest with its characters, running on one map. */
export interface Errand { folk: Folk[]; update(dt: number, t: number): void; dispose(): void }

/** Quests by map id. Each one sets itself up from saved progress every time the hero arrives. */
const ERRANDS: Record<string, ((here: Here) => Errand)[]> = {
  autumn: [lightTheRoad],
  bellfrost: [meet(ansel.ANSEL, ansel.LINES, ansel.STAND)],
  moonwater: [meet(hester.HESTER, hester.LINES, hester.STAND)],
  reach: [meet(tamsin.TAMSIN, tamsin.LINES, tamsin.STAND)],
  glasswood: [meet(umber.UMBER, umber.LINES, umber.STAND)],
};

/** The friendly side of a map: who is there, what they say and what they ask for. */
export class Quests {
  readonly log = new QuestLog();
  readonly talk: Talk;
  private errands: Errand[] = [];
  private sparks?: Sparks;

  constructor(private pipe: Pipeline, private fx: THREE.Scene, private hero: Hero, private fight: Combat, input: Input, view: HTMLCanvasElement, camera: THREE.Camera) {
    this.talk = new Talk(input, view, camera, hero);
  }

  /** Call once a new map stands. */
  enter(world: World) {
    this.leave();
    const make = ERRANDS[world.map.id];
    if (!make) return;
    const { hero, fight, log, talk } = this, sparks = (this.sparks = new Sparks(this.pipe));
    this.fx.add(sparks.group);
    this.errands = make.map((m) => m({ world, hero, fight, log, sparks, talk }));
  }

  /** Call before the old map is freed. */
  leave() {
    this.talk.clear();
    this.errands.forEach((e) => e.dispose());
    this.errands = [];
    this.sparks?.dispose();
    this.sparks = undefined;
  }

  /** Resolves once everyone on this map stands in the world. They come by themselves; tests wait for it. */
  async everyone() { await Promise.all(this.errands.flatMap((e) => e.folk).map((f) => f.arrive())); }

  /** Scenes hide everyone for a while. */
  show(on: boolean) { for (const e of this.errands) for (const f of e.folk) f.root.visible = on; }

  update(dt: number, t: number) { for (const e of this.errands) e.update(dt, t); }
}
