import * as THREE from 'three';
import { at, BENCHES, FIRE, FORGE, home, house, KEEPERS, LANTERNS, LOGS, POSTBOX, STALLS, SUPPER, TROUGH } from '../maps/town/plan';
import { hammer } from '../maps/town/buildings';
import type { Village } from '../village/village';
import { stepOf } from '../village/walk';
import { floorAt, glide } from '../game/ground';
import { type Chore, Life, type Ways } from './life';
import { PEOPLE, type Who } from './people';
import { type Carry, Villager } from './villager';
import { thing, type Thing } from './things';
import { findWays } from './ways';

// What the people of Hearthwick do all day. Nobody explains any of it: Nell looks up the north road once a day because Oswin went that way, Thistle
// counts the places at the table, and Corin looks at every lantern twice.

type Spot = Chore['at'];
type P = { x: number; z: number };
/** Maren walks on: she has no house here. */
export type Neighbour = Exclude<Who, 'maren'>;
const DEG = Math.PI / 180;
const facing = (x: number, z: number, to: P): Spot => ({ x, z, heading: Math.atan2(to.x - x, to.z - z) });
/** A place in front of (or behind) something, looking at it unless `turn` says otherwise. */
const by = (b: { x: number; z: number; ry: number }, x: number, z: number, turn = Math.PI): Spot => { const [px, pz] = at(b, x, z); return { x: px, z: pz, heading: b.ry + turn }; };
const bench = (i: number, side: 1 | -1) => by(BENCHES[i], side * 0.42, 0.05, 0);
const log = (i: number): Spot => facing(LOGS[i].x, LOGS[i].z, FIRE);
/** A place at the long table: `side` 0 has its back to the lamp, 1 looks at it. */
export const place = (side: 0 | 1, i: number): Spot => {
  const a = (SUPPER.from + ((i + 0.5) * (SUPPER.to - SUPPER.from)) / SUPPER.seats) * DEG, r = SUPPER.benches[side];
  return facing(r * Math.cos(a), -r * Math.sin(a), { x: SUPPER.r * Math.cos(a), z: -SUPPER.r * Math.sin(a) });
};
const LAMP = { x: 0, z: 0 }, UP = { x: 0, y: 5.4, z: 0 };
const NORTH = { x: 9, y: 1.4, z: -30 }, SOUTH = { x: 0, y: 1.4, z: 34 };
const BENCH = 0.46, LOG = 0.38;
/** The house nobody will talk about, in its own metres: `x`, `z` is where somebody stands, `tx`, `tz` what they look at. */
const site = (x: number, z: number, tx: number, tz: number): Spot => { const h = home('unfinished'), [px, pz] = at(h, x, z), [lx, lz] = at(h, tx, tz); return facing(px, pz, { x: lx, z: lz }); };
const DRUM = site(7.76, 1.18, 6.84, 0.36), BOX = site(6.3, 4.26, 5.28, 3.72), RING = site(6.38, -0.91, 6.1, -2.08), WALL = site(0.95, 3.34, 0.28, -0.08), PERCH = site(5.03, -0.72, 4.23, -0.92);
/** How high Nib's rope seat hangs above the ground, and the sling under her. While the house has no such seat (0) she sews standing at its wall. */
const SEAT: number = 2.3, SLING = 0.3, HIGH = SEAT ? SEAT - SLING : 0, UP_THERE: Partial<Chore> = SEAT ? { be: 'sit', seat: SLING } : {};
const loaf = home('loaf'), kettle = home('kettle'), foxes = home('foxes'), hare = home('hare'), keep = house('keep');

/** The fortieth plate. It stays empty until somebody brings Linden in. */
const HIS_PLACE = place(1, 13);
/** Before that he stands on the south bridge with his back to its wall and his cap over it, and never gets further than a few steps. */
const BRIDGE = { x: -1.95, z: 31.5, heading: 1.5 }, HEARS = { x: 1, y: 1.6, z: 4 };
const OUTSIDE: Chore[] = [
  { at: BRIDGE, long: 26, watch: HEARS, mood: 'listening' },
  { at: { x: -1.2, z: 27.2, heading: Math.PI }, long: 4, watch: HEARS, mood: 'listening' },
  { at: BRIDGE, long: 34, mood: 'sad', does: ['shake', 'sigh'] },
];

/** Those who come home when the lamp burns, and what they do from then on. */
type Hands = Pick<Chore, 'start' | 'end'>;
const AWAKE: Record<Neighbour, (carry: (what: Thing, how: Carry) => Hands, hammers: Hands) => Chore[]> = {
  nell: (carry) => [
    { at: by(loaf, 0.6, 4.4), long: 26, work: 'knead', ...carry('dough', 'both'), does: ['wipe'] },
    { at: by(loaf, -1.5, 5, 0), long: 9, watch: NORTH, mood: 'worried', does: ['heart'] },
    { at: facing(-1.2, -7.9, LAMP), long: 12, work: 'basket', ...carry('basket', 'both'), mood: 'glad', does: ['nod'] },
    { at: log(0), long: 24, be: 'sit', seat: LOG, work: 'twist', ...carry('cord', 'both'), does: ['nod', 'sigh'] },
  ],
  corin: (carry) => [
    { at: facing(-3, -2.4, LAMP), long: 14, watch: UP, does: ['up', 'hips'] },
    ...LANTERNS.slice(0, 3).map(([x, z]): Chore => ({ at: facing(x * 0.72, z + 1.1, { x, z }), long: 8, watch: { x, y: 2.3, z }, does: ['up', 'nod'] })),
    { at: bench(1, 1), long: 30, be: 'sit', seat: BENCH, work: 'twist', ...carry('cord', 'both'), mood: 'glad' },
    { at: by(foxes, 0.9, 4.4, 0), long: 10, watch: UP, does: ['hips'] },
  ],
  posy: (carry) => [
    { at: facing(2.6, -3.4, LAMP), long: 9, watch: UP, does: ['cheer', 'point'] },
    { at: by(foxes, -4.1, -3.2), long: 18, be: 'kneel', mood: 'glad', does: ['give', 'nod'] }, // before the small house she has built herself
    { at: bench(1, -1), long: 26, be: 'sit', seat: BENCH, work: 'clutch', ...carry('duck', 'both'), mood: 'glad' },
    { at: by(STALLS[1], 0.7, 1.6), long: 12, does: ['think', 'point', 'up'] },
  ],
  linden: (carry) => [
    { at: HIS_PLACE, long: 40, be: 'sit', seat: BENCH, mood: 'glad', does: ['nod', 'sigh'] },
    { at: by(POSTBOX, 0, 0.9), long: 16, work: 'read', ...carry('letter', 'both'), does: ['shrug'] },
    { at: by(loaf, -0.5, 4.6), long: 6, does: ['give', 'bow'] },
    { at: by(kettle, 0.2, 5.2), long: 6, does: ['give', 'nod'] },
    { at: bench(0, 1), long: 22, be: 'sit', seat: BENCH, work: 'read', ...carry('letter', 'both'), does: ['think', 'sigh'] },
    { at: by(hare, 0.6, 4.4, 0), long: 8, watch: SOUTH, does: ['wave'] },
  ],
  orla: (carry, hammers) => [
    { at: { ...KEEPERS.smith }, long: 34, work: 'hammer', does: ['wipe'], ...hammers },
    { at: by(FORGE, -0.5, 1.7), long: 12, work: 'warm' },
    { at: { ...KEEPERS.smith }, long: 26, work: 'hammer', does: ['hips'], ...hammers },
    { at: bench(3, 1), long: 18, be: 'sit', seat: BENCH, work: 'twist', ...carry('cord', 'both') },
  ],
  pim: (carry) => [
    { at: { ...KEEPERS.trader }, long: 60, does: ['beckon', 'wave', 'think', 'nod'], mood: 'glad' },
    { at: { ...KEEPERS.trader }, long: 9, work: 'twist', ...carry('cord', 'both'), does: ['think'] },
  ],
  hale: (carry) => [
    { at: DRUM, long: 30, work: 'crank', does: ['wipe'] },
    { at: BOX, long: 12, work: 'warm', does: ['nod'] },
    { at: RING, long: 20, work: 'feed', watch: { x: PERCH.x, y: SEAT + 0.6, z: PERCH.z } },
    { at: place(1, 3), long: 22, be: 'sit', seat: BENCH, work: 'twist', ...carry('cord', 'both'), does: ['nod'] },
  ],
  // she has her seat in the ribs, and no reason to come down
  nib: (carry) => [
    { at: PERCH, long: 42, ...UP_THERE, work: 'sew', ...carry('needle', 'along') },
    { at: PERCH, long: 7, ...UP_THERE, watch: { x: DRUM.x, y: 1.8, z: DRUM.z }, does: ['shake', 'point'] },
    { at: PERCH, long: 34, ...UP_THERE, work: 'sew', ...carry('needle', 'along'), does: ['think'] },
  ],
  moss: (carry) => [
    { at: { ...KEEPERS.innkeeper }, long: 40, work: 'stir', ...carry('bowl', 'both'), does: ['nod', 'beckon'], mood: 'glad' },
    { at: by(kettle, -0.9, 4.9, 0), long: 16, work: 'sweep', ...carry('broom', 'broom') },
    { at: facing(-7.6, 0.6, LAMP), long: 10, work: 'basket', ...carry('basket', 'both'), mood: 'glad' },
  ],
  wenna: (carry) => [
    { at: by(keep, 2.1, 3.5, 0), long: 30, work: 'read', ...carry('letter', 'both'), does: ['think', 'nod'] },
    { at: bench(2, 1), long: 34, be: 'sit', seat: BENCH, work: 'twist', ...carry('cord', 'both'), does: ['nod'] },
    { at: by(keep, -1.2, 4.2, 0), long: 10, work: 'sweep', ...carry('broom', 'broom') },
  ],
  bean: () => [
    { at: by(keep, 0.9, 4.6, 0), long: 10, does: ['point', 'up', 'shrug'] },
    { at: bench(2, -1), long: 20, be: 'sit', seat: BENCH, does: ['point', 'think', 'up'] },
    { at: WALL, long: 24, work: 'measure', does: ['up', 'think'], mood: 'glad' },
  ],
  thistle: () => [
    { at: place(1, 9), long: 40, be: 'sit', seat: BENCH, does: ['shake', 'sigh', 'think'] },
    { at: facing(-6.6, -5.6, LAMP), long: 14, does: ['point', 'think', 'point', 'nod'] },
    { at: log(2), long: 26, be: 'sit', seat: LOG, work: 'warm', does: ['shake', 'sigh'] },
  ],
};
/** While the village sleeps there is only Nell, her small fire, and the places she goes to look. Until somebody has spoken to her she never leaves her dough: it is what a stranger hears in the mist. */
const KNEADS: Chore = { at: by(TROUGH, 0, -0.52, 0), long: 44, work: 'knead', mood: 'sad' };
const ASLEEP = (carry: (what: Thing, how: Carry) => Hands): Chore[] => [
  KNEADS,
  { at: log(0), long: 34, be: 'sit', seat: LOG, work: 'warm', mood: 'worried', does: ['sigh'] },
  { at: facing(1.4, 7.8, SOUTH), long: 11, watch: SOUTH, mood: 'worried', does: ['heart', 'up'] },
  { at: log(0), long: 22, be: 'sit', seat: LOG, work: 'twist', ...carry('cord', 'both'), mood: 'sad' },
  { at: facing(2.4, -8.3, LAMP), long: 9, mood: 'sad', does: ['sigh', 'heart'] },
];

/** After the supper: which place at the long table is whose, the second (since the flame was lifted) at which they get up, and the chore they go to. One first,
 * then a father and his daughter, then the others, and the one who counts heads stays a while alone. */
const SUPPER_ENDS: [Neighbour, Spot, number, number][] = [
  ['moss', place(1, 15), 66, 0], ['corin', place(1, 7), 70.5, 5], ['posy', place(1, 8), 71.2, 1],
  ['hale', place(1, 3), 76, 0], ['orla', place(1, 5), 77.4, 0], ['nell', place(0, 6), 79, 1], ['pim', place(1, 12), 80.5, 0], ['thistle', place(1, 9), 104, 1],
];
/** Those who come up the south road later, each with a lantern: from which second, and how far to the side of the road's middle. */
const LATER: [Neighbour, number, number, number][] = [['wenna', 56, 0.5, 1.15], ['bean', 57.6, -0.5, 1.15], ['nib', 60, 0.2, 1.5]];
const SCENE_ENDS = 63;

const FIST = new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, -0.13, 0.02);
const PASS = 0.85; // metres between two people below which one gives way
const BODY = 0.3; // metres: how much room a walking villager takes

/**
 * Everybody who lives in Hearthwick. Nell is there from the start; the others are once the lamp burns and everything has settled. Until then a scene can
 * bring them home itself: `cast(id)` lends a person to it, and `back(id)` gives them to their day.
 */
export class HearthwickFolk {
  readonly root = new THREE.Group();
  readonly people = {} as Record<Neighbour, Villager>;
  private lives = {} as Record<Neighbour, Life>;
  private readonly ways: Ways;
  private lent = new Set<string>();
  private home = false;
  /** Seconds since the flame was lifted, once people are to be seen; runs on by itself after the scene. */
  private t = -1;
  private due: (() => boolean)[] = [];
  private seen = new Set<Neighbour>();
  private spoken = false;
  private lindenIn = false;
  private board?: { all: THREE.Group; dough: THREE.Object3D; flat: number };

  constructor(private village: Village | null) {
    this.root.name = 'villagers';
    const p = { x: 0, z: 0 };
    const ways = this.ways = findWays((x, z) => { p.x = x; p.z = z; glide(p, 0, 0, BODY); return Math.hypot(p.x - x, p.z - z) < 0.02; });
    for (const id of Object.keys(AWAKE) as Neighbour[]) {
      const chores = this.day(id), first = id === 'nell' ? KNEADS : chores[0];
      const who = (this.people[id] = new Villager(PEOPLE[id], first.at.x, first.at.z, first.at.heading));
      if (id === 'nib') { who.lift = HIGH; who.place(PERCH.x, PERCH.z, PERCH.heading); }
      who.visible = id === 'nell';
      this.root.add(who.root);
      who.lend = (on) => { if (on) this.cast(id); else this.back(id); };
      this.lives[id] = new Life(who, id === 'nell' ? [KNEADS] : id === 'linden' ? OUTSIDE : chores, ways);
      if (id === 'nell') { void who.arrive(); this.lives.nell.settle(0); who.aside = new THREE.Vector3(FIRE.x, 0.5, FIRE.z); if (!village?.awake) { who.hushed = true; this.lay(); } }
    }
    if (!village || village.awake) this.settle();
    // their models come while the lamp catches, so nobody is late for the walk home
    else village.on('lit', () => { for (const who of Object.values(this.people)) void who.arrive(); });
  }

  private day(id: Neighbour) {
    // the hammer lies across the fist, head forwards, and stays at the anvil when she goes
    return AWAKE[id]((what, how) => this.carry(id, what, how), { start: () => this.people[id].hold(hammer(), 'handR', FIST), end: () => this.people[id].drop(hammer()) });
  }
  private first(id: Neighbour) { return this.day(id)[0]; }
  private carry(id: Neighbour, what: Thing, how: Carry): Pick<Chore, 'start' | 'end'> {
    let have: THREE.Object3D | undefined, busy = false;
    return {
      start: () => { busy = true; void thing(what).then((o) => { have ??= o; if (busy) this.people[id].carry(have, how); }); },
      end: () => { busy = false; if (have) this.people[id].drop(have); },
    };
  }

  /** Her board and her dough on the crate, until the village wakes and she has a kitchen again. */
  private lay() {
    void Promise.all([thing('board'), thing('dough')]).then(([board, dough]) => {
      const all = new THREE.Group();
      dough.position.set(-0.09, 0.036, 0.10);
      all.add(board, dough);
      all.position.set(TROUGH.x, floorAt(TROUGH.x, TROUGH.z) + TROUGH.h + 0.012, TROUGH.z); all.rotation.y = TROUGH.ry + Math.PI;
      this.board = { all, dough, flat: 0 };
      if (this.t < 0 && !this.home) this.root.add(all);
    });
  }
  /** What a knock or a step close by does: her fists stop, she looks up towards the hero, and goes on after so many seconds. Only while the village is dark. */
  listen(seconds: number) { if (this.t < 0 && !this.home) this.lives.nell.listen(seconds); }

  /** Nell knows about Linden now: he comes in from the bridge, sits down at the plate that was laid for him, and from then on has days like everybody else. `before` the player looks he is simply at home. */
  letLindenIn(before = false) {
    if (this.lindenIn) return;
    this.lindenIn = true;
    this.lives.linden.change(this.day('linden'));
    if (before && this.home) this.lives.linden.settle();
  }

  /** Everybody at home and in the middle of something. */
  private settle() {
    this.home = true;
    for (const id of Object.keys(this.people) as Neighbour[]) {
      const who = this.people[id];
      if (id === 'nell') this.lives.nell.change(this.day('nell'));
      who.visible = true;
      void who.arrive();
      if (!this.lent.has(id)) this.lives[id].settle();
    }
  }

  /** The rest of the evening: people get up from the table one after another, and the last ones come along the road. */
  private evening(t: number) {
    this.t = t;
    this.board?.all.removeFromParent(); this.people.nell.hushed = false;
    // he came up the road behind all the others, and stopped at the bridge
    this.due.push(() => {
      if (this.lent.has('linden')) return this.t > 600;
      const who = this.people.linden;
      who.be('stand'); who.visible = true; void who.arrive();
      this.lives.linden.settle(0); this.lives.linden.resume(0);
      return true;
    });
    for (const [id, seat, at, chore] of SUPPER_ENDS) {
      const who = this.people[id], life = this.lives[id];
      if (id === 'nell') life.change(this.day('nell'));
      life.pause();
      let sits = false;
      this.due.push(() => {
        if (this.lent.has(id)) return this.t > 600;
        if (!sits && this.t >= SCENE_ENDS) { sits = true; void who.arrive(); if (!this.seen.has(id)) { who.place(seat.x, seat.z, seat.heading); who.be('sit', BENCH); who.mood('glad'); } who.visible = true; }
        if (this.t < at) return false;
        who.mood('plain'); life.resume(chore);
        return true;
      });
    }
    for (const [id, at, side, pace] of LATER) {
      const who = this.people[id], life = this.lives[id], to = this.first(id).at, from = { x: side, z: 28 };
      life.pause();
      let lamp: THREE.Object3D | undefined, climbs = false;
      const road = [[from.x, from.z], [0.3 + side, 22], [side - 0.4, 17], [side, 10]] as [number, number][], way = [...road, ...this.ways({ x: side, z: 10 }, to).map((p): [number, number] => [p.x, p.z])];
      void thing('lantern').then((o) => { lamp = o; });
      this.due.push(() => {
        if (this.lent.has(id) || this.seen.has(id)) { if (this.lent.has(id) || this.t < 78) return false; life.resume(0); return true; } // they sat at the table in the scene
        const s = stepOf({ id, way, heading: to.heading, at, pace }, this.t);
        if (!s.here) return false;
        if (!climbs) {
          if (!who.visible) { who.visible = true; void who.arrive(); who.work('lantern'); if (id === 'nib') who.lift = 0; }
          if (lamp && !lamp.parent) who.carry(lamp, 'hang');
          who.follow(s);
          if (!s.arrived) return false;
          who.work(); if (lamp) who.drop(lamp);
          climbs = true;
        }
        if (id === 'nib' && who.lift < HIGH) { // up the rope to her seat, hand over hand
          who.work('feed');
          who.lift = Math.min(HIGH, who.lift + this.step * 0.8);
          who.pos.y = floorAt(who.pos.x, who.pos.z) + who.lift;
          return false;
        }
        life.resume(0);
        return true;
      });
    }
  }
  private step = 0;

  /** Scenes without them hide them all for a while. */
  show(on: boolean) { this.root.visible = on; }
  /** Lends somebody to a scene, who moves them from now on. */
  cast(id: Neighbour) { this.lent.add(id); this.seen.add(id); this.lives[id].pause(); return this.people[id]; }
  /** Back to their day, from where the scene left them. */
  back(id: Neighbour) { this.lent.delete(id); if (this.t < 0 || this.home) this.lives[id].resume(); } // at supper they stay until it is their turn to get up

  update(dt: number, hero: THREE.Vector3) {
    this.step = dt;
    const v = this.village, bare = !!v?.awake && !v.led && v.now < LATER[0][1] - 1; // lit without a scene: the light stops there, and people still have to come home
    const now = bare ? 1e4 : v?.now ?? 1e4;
    if (!this.home && this.t < 0 && now >= LATER[0][1] - 1) this.evening(now > 1000 ? SCENE_ENDS : now); // a scene that was skipped ends at once
    if (this.t >= 0 && !this.home) {
      this.t = now > this.t && now < 1000 ? now : this.t + dt;
      this.due = this.due.filter((f) => !f());
      this.home = !this.due.length;
    }
    for (const id of Object.keys(this.people) as Neighbour[]) {
      if (!this.people[id].visible || this.lent.has(id)) continue; // whoever borrows somebody moves them too
      this.lives[id].update(dt, hero);
      this.people[id].update(dt, hero);
    }
    if (this.t < 0 && !this.home) this.alone(dt);
    this.giveWay(dt);
  }
  /** Nell by her fire, before anybody has come home. */
  private alone(dt: number) {
    const { nell } = this.people, life = this.lives.nell;
    if (!this.lent.has('nell')) {
      if (nell.speaking) { this.spoken = true; nell.hushed = false; }
      else if (this.spoken && life.chore === KNEADS) { this.spoken = false; life.change(ASLEEP((what, how) => this.carry('nell', what, how))); } // once she has somebody to hope with, she goes and looks
    }
    const b = this.board;
    if (!b) return;
    if (nell.struck) b.flat = 1;
    b.flat *= Math.exp(-dt * 2.2);
    b.dough.scale.set(1 + 0.10 * b.flat, 1 - 0.34 * b.flat, 1 + 0.10 * b.flat);
  }

  /** Whoever walks steps a little to their right when somebody is in their way, so people pass each other instead of through each other. */
  private giveWay(dt: number) {
    const all = Object.entries(this.people) as [Neighbour, Villager][];
    for (const [id, a] of all) {
      if (a.arrived || !a.visible || this.lent.has(id)) continue;
      for (const [, b] of all) {
        const x = b.pos.x - a.pos.x, z = b.pos.z - a.pos.z, d = Math.hypot(x, z);
        if (a === b || !b.visible || d > PASS || (x * Math.sin(a.heading) + z * Math.cos(a.heading) < -0.1 && d > PASS / 2)) continue;
        const go = (1 - d / PASS) * 1.1 * dt;
        a.pos.x -= Math.cos(a.heading) * go; a.pos.z += Math.sin(a.heading) * go;
        glide(a.pos, 0, 0, 0.12);
      }
    }
  }

  dispose() { for (const who of Object.values(this.people)) who.dispose(); this.root.removeFromParent(); if (now?.folk === this) now = undefined; }
}

let now: { world: object; folk: HearthwickFolk } | undefined;
/** The people of the village that stands now, the same ones for every quest, shop and scene. */
export function folkOf(world: { village: Village | null }): HearthwickFolk {
  if (now?.world !== world) { now?.folk.dispose(); now = { world, folk: new HearthwickFolk(world.village) }; }
  return now.folk;
}
