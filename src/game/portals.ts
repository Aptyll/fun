import * as THREE from 'three';
import { type BossFights, freedOf } from '../boss';
import { bossEvents, type BossEvent } from '../boss/events';
import { FREED } from '../boss/snuffer/tuning';
import type { Hero } from '../hero/hero';
import type { Input } from '../input/input';
import { after, FIRST, MAPS, ROUTE } from '../maps';
import type { MapDef } from '../maps/map';
import { found } from '../props/found';
import type { Quests } from '../quests/quests';
import type { Pipeline } from '../render/pipeline';
import { atlas, loadAtlas } from '../ui/atlas';
import { type Caption, visited } from '../ui/caption';
import * as loading from '../ui/loading';
import { busy } from '../ui/screens';
import { TELEPORTER } from '../world/layout';
import { WayOn } from '../world/way';
import type { World } from '../world/world';
import type { Eye } from './eye';
import * as journey from './journey';
import { levels, walk, WALKS } from './walk';

/** What the portals need from the game. The getters stand for what changes with the map or is made later. */
export interface Realm {
  pipe: Pipeline; hero: Hero; eye: Eye; boss: BossFights; caption: Caption;
  readonly world: World; readonly quests: Quests | null; readonly input: Input;
  /** Puts another map in place of this one, and the hero where its teleporter is or at `to`. */
  travel: (next: MapDef, to?: MapDef['arrive']) => Promise<void>;
  /** Called once the veil lifts on a new map, or on the old one when the way was closed. */
  lifted: () => void;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The furthest walk open: one more than the last boss was freed on. */
const furthest = () => { let n = 1; while (n < WALKS && found.has(FREED, n)) n++; return n; };

/** The teleporter and the ways on: stand in one until it fires, choose a place, then step off somewhere else. */
export class Portals {
  /** On the way: the old map is going and the new one is not here yet. */
  travelling = false;
  /** The ways on that stand on this map. */
  ways: WayOn[] = [];
  private sign = document.querySelector<HTMLElement>('#sign')!;
  private armed = true; // the hero has been off the pad since the last jump
  private home: MapDef['arrive']; // where the hero comes back after falling

  constructor(private realm: Realm) { this.home = realm.world.map.spawn; }

  /** Call once, when the game starts: puts this map among the places seen, and listens for bosses whose end opens a way. */
  begin() {
    const { realm } = this, here = realm.world.map.id;
    journey.arrive(FIRST.id); // the road starts there, whatever map the address asked for
    journey.arrive(here);
    for (const m of ROUTE) if (visited(m.name)) journey.arrive(m.id); // places seen before the game kept this list
    bossEvents.addEventListener('end', (e) => {
      if ((e as BossEvent).detail.boss === 'snuffer' && walk.now < WALKS) realm.caption.say(walk.now === 1 ? 'The road can be walked again now. It will be harder, and it will give more. Any portal leads there.' : `Walk ${walk.now + 1} of ${WALKS} lies open. Any portal leads there.`);
    });
    bossEvents.addEventListener('end', (e) => { if (freedOf(realm.world.map.id) === `boss/${(e as BossEvent).detail.boss}`) this.openGate(); });
  }

  /** Puts up the ways on that belong to this map. */
  raise() {
    const { world, pipe } = this.realm;
    this.ways = world.map.way ? [new WayOn(world, pipe, world.map.way)] : [];
    if (found.has(freedOf(world.map.id))) this.openGate();
  }

  private openGate() {
    const { world, pipe } = this.realm, { gate: g } = world.map;
    if (g) this.ways.push(new WayOn(world, pipe, { x: g.x, z: g.z, gate: g.heading }));
  }

  /** Sets the hero down where they enter this map, which is also where they wake after a fall. */
  land(at: MapDef['arrive']) {
    this.home = at;
    this.realm.hero.place(at.x, at.z, at.heading);
    this.settle();
  }

  /** Carries the fallen hero back to where they came in. */
  carry() {
    const { realm: { hero }, home } = this;
    hero.place(home.x, home.z, home.heading);
    hero.lie();
    this.settle();
  }

  /** Whatever was held or half done before belongs to another place. */
  private settle() {
    const { hero, input, eye } = this.realm;
    input.reset(); this.armed = false;
    eye.jump(hero.pos.x, hero.pos.z);
  }

  /** The journey the player sees: the veil closes, the map changes, and its name appears. */
  private async jump(next: MapDef, to?: MapDef['arrive']) {
    const { sign, realm } = this;
    this.travelling = true;
    sign.style.opacity = '0';
    loading.lower(next.loading);
    try {
      await wait(450); // the veil closes first
      await realm.travel(next, to);
      journey.arrive(next.id, true);
      sign.textContent = walk.now > 1 ? `${next.name}, walk ${walk.now}` : next.name;
      realm.caption.arrive(next.name);
      sign.style.opacity = '1';
      setTimeout(() => { sign.style.opacity = '0'; }, 3200);
    } catch (e) {
      console.warn('Travel failed', e);
      sign.textContent = 'The way is closed. Check your connection, then step on again.';
      sign.style.opacity = '1';
      this.armed = false;
    }
    realm.world.charge = 0;
    this.travelling = false;
    loading.lift();
    realm.lifted();
  }

  /** Opens the travel map with the next place already picked. Every portal does the same, and none is ever locked. */
  private consult() {
    const { world: { map }, quests } = this.realm, last = after(map) === FIRST, open = furthest();
    atlas({
      route: ROUTE, here: map.id, been: journey.been, ahead: journey.ahead(ROUTE), next: last ? undefined : after(map).id,
      restored: (id) => !!quests && journey.restored(quests.log, id), go: (id, n) => { if (n) walk.start(n); void this.jump(MAPS[id]); },
      walks: open > 1 ? { now: walk.now, open, all: WALKS, level: (n) => 1 + levels(n, 0), offer: last && found.has(FREED) && walk.now < open ? walk.now + 1 : walk.now } : undefined,
    });
  }

  /** Call every frame: charges the teleporter and the ways on while the hero stands in them. */
  update(dt: number) {
    const { hero, world, boss } = this.realm;
    for (const w of this.ways) if (w.update(dt, hero.pos, !hero.down, busy(), boss.now?.fighting)) { const next = after(world.map); if (next.village) void this.jump(next, next.spawn); else this.consult(); } // a road that ends at a village's gate goes on inside it
    const { arrive } = world.map;
    if (this.home !== arrive && Math.hypot(hero.pos.x - arrive.x, hero.pos.z - arrive.z) < 9) this.home = arrive; // whoever falls later need not walk the way in again
    const d = Math.hypot(hero.pos.x - TELEPORTER[0], hero.pos.z - TELEPORTER[1]), on = this.armed && d < 1.7 && !hero.down;
    if (d > 3) { if (!this.armed) this.sign.style.opacity = '0'; this.armed = true; }
    if (on && world.charge === 0) loadAtlas();
    world.charge = THREE.MathUtils.clamp(world.charge + (on ? dt / 0.9 : -dt * 2), 0, 1);
    if (world.charge < 1 || busy()) return;
    this.armed = false; // whoever stays has to step off before the map opens again
    this.consult();
  }

  /** Takes the sign off the page, for pictures. */
  hide() { this.sign.remove(); }
}
