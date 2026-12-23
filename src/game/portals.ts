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
import * as mist from '../ui/mist';
import { busy } from '../ui/screens';
import { type Causeway, MIST, onDeck } from '../world/causeway';
import { TELEPORTER } from '../world/layout';
import { WayOn } from '../world/way';
import type { World } from '../world/world';
import { before, beyond, type Crossing, landing } from './crossing';
import type { Eye } from './eye';
import * as journey from './journey';
import { levels, walk, WALKS } from './walk';

/** What the portals need from the game. The getters stand for what changes with the map or is made later. */
export interface Realm {
  pipe: Pipeline; hero: Hero; eye: Eye; boss: BossFights; caption: Caption;
  readonly world: World; readonly quests: Quests | null; readonly input: Input;
  /** Puts another map in place of this one, with the hero at `spot`, or where the map says newcomers arrive. */
  travel: (next: MapDef, spot?: MapDef['arrive']) => Promise<void>;
  /** The hero is about to leave on foot: what happens on this map only ends now. */
  leaving: () => void;
  /** The hero has come over on foot and walks ashore from this bridge. */
  ashore: (from: Causeway) => void;
  /** Called once the veil or the mist lifts on a new map, or on the old one when the way was closed. */
  lifted: () => void;
}

/** The furthest walk open: one more than the last boss was freed on. */
const furthest = () => { let n = 1; while (n < WALKS && found.has(FREED, n)) n++; return n; };

/** The teleporter and the ways on: stand in one until it fires, choose a place, then step off somewhere else. */
export class Portals {
  /** On the way: the old map is going and the new one is not here yet. */
  travelling = false;
  /** The ways on that stand on this map. */
  ways: WayOn[] = [];
  private gate: WayOn | null = null;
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
    this.gate = null;
    this.ways = world.map.way ? [new WayOn(world, pipe, world.map.way)] : [];
    if (found.has(freedOf(world.map.id))) this.openGate();
  }

  /** The gate of this land can be walked through. */
  get open() { return !!this.gate; }

  private openGate() {
    const { world, pipe } = this.realm, { gate: g } = world.map;
    if (!g) return;
    this.gate = new WayOn(world, pipe, { x: g.x, z: g.z, gate: g.heading, onFoot: !!g.to });
    this.ways.push(this.gate);
  }

  /** Through the gate into the land behind it, on foot. */
  private async pass(by: Crossing) {
    const { hero, world, leaving } = this.realm;
    leaving();
    await mist.close(world.map.mood);
    if (hero.down || this.travelling || this.realm.world !== world) return mist.open(); // something stopped them on the threshold
    return this.cross(by);
  }

  /** Sets the hero down where they enter this map. `home` is where they wake after a fall. */
  land(at: MapDef['arrive'], home = at) {
    this.home = home;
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

  /** Over a bridge or through a gate into the next land. The mist has closed already. */
  cross(by: Crossing) { return this.jump(by.to, by); }

  /** The journey the player sees: the veil closes, the map changes, and its name appears. On foot, mist takes the veil's place. */
  private async jump(next: MapDef, by?: Crossing) {
    const { sign, realm } = this;
    this.travelling = true;
    sign.style.opacity = '0';
    realm.caption.leave();
    if (by) mist.turn(next.mood, next.name);
    try {
      if (!by) await loading.lower(next, realm.eye.spot(realm.hero.pos), !!realm.quests && journey.restored(realm.quests.log, next.id)); // the portal's light closes first
      await realm.travel(next, by && landing(by));
      if (by?.onto) realm.ashore(by.onto);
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
      if (by) this.turnBack(by);
    }
    realm.world.charge = 0;
    this.travelling = false;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); // the first picture of a land takes longest: it is drawn behind the mist or the light
    if (by) mist.open(); else loading.lift(realm.eye.spot(realm.hero.pos));
    realm.lifted();
  }

  /** Sets the hero down on the near side of the mist again, facing the land they came from. */
  private turnBack({ here, from }: Crossing) {
    const { hero, eye } = this.realm, [bx, bz] = onDeck(from, MIST.free - 1), { x, z, heading } = from === here.gate ? before(from) : { x: bx, z: bz, heading: from.heading + Math.PI };
    hero.place(x, z, heading);
    eye.jump(x, z);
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
    const open = this.gate && beyond(world.map); // a gate that stands open is the way to go, so the ring beside it nearly goes out
    for (const w of this.ways) if (w.update(dt, hero.pos, !hero.down, busy(), boss.now?.fighting, boss.now?.fighting || (open && w !== this.gate) ? 1.45 : boss.dread)) {
      const by = w === this.gate && beyond(world.map);
      if (by) void this.pass(by); else this.consult();
    }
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
