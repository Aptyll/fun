import * as THREE from 'three';
import { FoeVoice } from '../audio/foes';
import { DIFFICULTY, fierceness, toughness } from '../game/difficulty';
import { Balance, BREAK, type Sturdy } from '../game/balance';
import type { Combat, Fighter, Hit, Prey } from '../game/combat';
import { damp, wrap } from '../game/ease';
import { floorAt, glide } from '../game/ground';
import { Health } from '../game/health';
import { settings } from '../game/settings';
import { choose, type Taste } from './prey';
import type { CombatFx, Surface } from '../world/combatfx';
import { BLOCKERS, edgeDist } from '../world/layout';
import type { Telegraph, Telegraphs } from '../world/telegraph';
import type { Beams } from './beams';
import type { Gusts } from './gusts';
import type { Hazards } from './hazards';
import type { Shelter } from './shelter';
import { Body, type Model } from './body';
import type { Life } from './lives';
import { type Ending, ENDING } from './remains';
import { type Power, type PowerName, TINT, TOUGH } from './powers';

/** What an enemy can see and use. One per game, handed to every enemy. */
export interface Arena {
  /** Whom the one who asks is after: the hero, or an ally who came too close. */ readonly hero: Prey;
  /** Everyone its blows can hurt, the hero first. A blow that covers ground hurts all who stand there. */ readonly prey: readonly Prey[]; readonly fight: Combat; readonly fx: CombatFx; readonly warnings: Telegraphs; readonly hazards: Hazards; readonly beams: Beams; readonly gusts: Gusts; readonly shelter: Shelter;
  /** Every enemy still standing. */
  readonly crowd: readonly Enemy[];
  /**
   * Asks for a turn to attack. Turns are few, and blows never land together, so a pack takes them one after another.
   * `lands` says in how many seconds each blow will come down; `flies` that it comes even when the attacker is stopped, as a shell does.
   */
  turn(e: Enemy, lands?: readonly number[], flies?: boolean): boolean;
  /** Brings in an enemy that appears in the middle of a fight. It belongs to the same wave as `beside`. */
  join(e: Enemy, beside: Enemy): void;
  time: number;
  /** 0 to 1. */
  readonly rnd: () => number;
}

export interface Nature {
  kind: string; surface: Surface;
  health: number; damage: number;
  radius: number; height: number; weight: number; scale: number;
  /** How quickly it takes up speed and how quickly it turns. */ nimble: number; turning: number;
  /** Share of the music's heat it brings. */ menace: number;
  /** What it takes to throw it off balance. Left out for small ones, which any blow throws. */ balance?: Sturdy;
  /** Any light blow makes it flinch, unless it is an elite. */ skittish?: true;
}

/** `power`: what an elite can do beyond its kind, see powers.ts. */
export interface Rank { level: number; elite: boolean; power?: PowerName }

const SHELTERED = 100; // armour: half of every blow gets through

export const ease = (a: number, b: number, v: number) => THREE.MathUtils.smoothstep(v, a, b);
const FEET = 0.45; // seconds of finding its feet again, which still count as open
const DAZED = 0.4; // how fast one with light in its eyes still lives
const STILL = new THREE.Vector3(), T = new THREE.Vector3(), WAY = new THREE.Vector3(), TILT = new THREE.Quaternion();

/** True when a body of `radius` can go straight from a to b: no props in the way and solid ground at the end. `over` ignores what is low enough to reach across. */
export function clearWay(a: { x: number; z: number }, b: { x: number; z: number }, radius: number, over = false) {
  const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
  if (edgeDist(b.x, b.z) < radius + 0.6) return false;
  return BLOCKERS.every((o) => {
    if (over && o.low) return true;
    const k = THREE.MathUtils.clamp(((o.x - a.x) * dx + (o.z - a.z) * dz) / l2, 0, 1);
    return Math.hypot(a.x + dx * k - o.x, a.z + dz * k - o.z) > o.r + radius;
  });
}

/**
 * Anything that fights the hero. A subclass gives it a body, decides what it does (`think`) and moves its parts (`animate`).
 * It starts asleep, disguised as part of the scenery, until its group is roused.
 */
export abstract class Enemy implements Fighter {
  readonly side = 'enemy';
  readonly kind: string; readonly surface: Surface;
  private whole = Infinity; // health it mends to on its way home
  readonly pos = new THREE.Vector3(); readonly home = new THREE.Vector3(); readonly vel = new THREE.Vector3();
  readonly radius: number; readonly height: number; readonly weight: number;
  readonly health: Health;
  readonly level: number; readonly elite: boolean;
  readonly balance?: Balance;
  /** Set for summoned helpers, which drop nothing. */
  noLoot = false;
  /** 0 to 1: how far it stands in the light of a Lampwright, which takes most of every blow. See shelter.ts. */
  sheltered = 0;
  /** It carries such a light itself, and stands in nobody's. */
  readonly keepsLight: boolean = false;
  slowed = 0;
  /** What it does while it has not noticed anybody. Left out: it hides as part of the scenery. See lives.ts. */
  life: Life | null = null;
  /** Set by whoever places it, when its rank names one. */
  power: Power | null = null;
  readonly body: Body;
  /** Its sounds: src/audio/foes.ts says which state makes which. */
  protected readonly voice: FoeVoice;
  heading = 0;
  protected state = 'asleep';
  /** Seconds in the current state. */
  protected age = 0;
  protected damage: number;
  /** Where it wants to go (length up to 1) and how fast that is; and where it looks. */
  protected want = new THREE.Vector3(); protected pace = 0; protected face: number | null = null;
  protected warning: Telegraph | null = null;
  /** Parts that lie around for a moment after it falls apart. Left out: all of them. */
  protected lasting?: readonly string[];
  /** How it falls apart, where that differs from the rest. */
  protected ending: Ending = ENDING;
  private shove = new THREE.Vector3();
  private nook = { last: new THREE.Vector3(), idle: 0, detour: 0, side: 1, tries: 0 }; // see `unstick`
  private slant = new THREE.Vector3(); private slanting = new THREE.Vector3(); // tilt away from blows, and how fast it changes
  private stun = 0; // seconds it stays off balance
  private delay = 0; // before it reacts to being roused, so a pack does not move as one
  /** Its body has fallen apart and faded. */
  gone = false;

  constructor(readonly nature: Nature, model: Model, arena: Arena, x: number, z: number, heading: number, rank: Rank) {
    const s = nature.scale * (rank.power ? TOUGH.size : rank.elite ? 1.25 : 1);
    const own = this;
    this.arena = Object.create(arena, { hero: { get: () => own.target } }); // the game as this one sees it
    this.target = arena.prey[0];
    this.kind = nature.kind; this.surface = nature.surface;
    this.level = rank.level; this.elite = rank.elite;
    this.radius = nature.radius * s; this.height = nature.height * s; this.weight = nature.weight * (rank.elite ? 2 : 1);
    this.health = new Health(Math.round(nature.health * toughness(rank.level) * (rank.elite ? 2.4 : 1) + (rank.power ? TOUGH.health * toughness(rank.level) : 0)));
    const { balance: b } = nature;
    if (b || rank.power) this.balance = new Balance(!rank.power ? b! : b ? { ...b, size: b.size * BREAK.elite } : { size: BREAK.small, opens: BREAK.smallOpens });
    this.damage = nature.damage * DIFFICULTY.harm * fierceness(rank.level) * (rank.power ? TOUGH.damage : rank.elite ? 1.15 : 1);
    this.body = new Body(model);
    this.body.root.scale.setScalar(s);
    this.voice = new FoeVoice(this);
    if (rank.power) this.body.dye(TINT[rank.power]);
    this.pos.set(x, floorAt(x, z), z);
    this.home.copy(this.pos);
    this.heading = heading;
  }

  /** Whom it is after. It only changes its mind between two attacks. */
  target: Prey;
  /** What it goes for when there is a choice. Left out: the nearest, and rather the hero. */
  taste: Taste = {};
  private grudge: { on: Prey; until: number } | null = null;
  private mind = 0; // when it thinks again about whom to go for
  readonly arena: Arena;

  /** Looks for someone to go for. Alone with the hero there is nothing to choose. */
  private look() {
    const { prey, time } = this.arena;
    if (prey.length === 1) { this.target = prey[0]; return; }
    const lost = this.target.down || !prey.includes(this.target);
    if (this.attacking || !(lost || time > this.mind)) return;
    this.mind = time + 1.5;
    if (this.grudge && (time > this.grudge.until || this.grudge.on.down || !prey.includes(this.grudge.on))) this.grudge = null;
    this.target = this.grudge?.on ?? choose(this, prey);
  }

  protected abstract think(dt: number): void;
  protected abstract animate(dt: number): void;
  /** Asked at every blow that did not break its balance: does it flinch all the same? */
  protected abstract stagger(hit: Hit): boolean;

  get armour(): number { return this.sheltered > 0.5 ? SHELTERED : 0; }

  get asleep() { return this.state === 'asleep'; }
  /** Asleep and in disguise, not about its own business. */
  protected get hiding() { return this.asleep && !this.life; }
  /** It knows about the hero and means harm. */
  get hunting() { return !this.asleep && this.state !== 'return' && !this.health.dead; }
  /** Off balance. */
  get reeling() { return this.state === 'stagger' || this.state === 'reel'; }
  /** Looking for its chance, so a power may take over for a moment. */
  get idle() { return this.state === 'stalk'; }
  /** Out of reach and sight, for example under the sand. */
  get hidden() { return !this.arena.fight.fighters.has(this); }
  /** How hard it hits. */
  get might() { return this.damage; }
  /** Loses its balance for so many seconds, whatever it was doing. */
  reel(seconds: number) { if (this.health.dead || this.asleep || this.hidden) return; this.drop(); this.stun = Math.max(0.05, seconds - FEET); this.balance?.give(seconds); this.go('stagger'); }
  /** Runs when its balance breaks, before it staggers. */
  protected broken() {}
  /** It can't be broken right now. */
  protected get firm() { return false; }
  /** Stands still and gives itself to its power. */
  channel(seconds: number) { this.go('channel'); this.trance = seconds; }
  private trance = 0;
  get winding() { return this.attacking || this.state === 'channel'; }
  /** Light in its eyes: for so many seconds it moves slowly and starts no attack. One already begun goes on, so its warning stays true. */
  dazzle(seconds: number) { if (!this.health.dead) this.dazed = Math.max(this.dazed, seconds * (this.elite ? 0.5 : 1)); }
  get dazzled() { return this.dazed > 0; }
  private dazed = 0;
  /** For so many seconds it goes for a place instead of the hero. */
  lure(at: THREE.Vector3, seconds: number) { if (this.hunting && !this.attacking && !this.warning) this.bait = { at, left: seconds }; }
  private bait: { at: THREE.Vector3; left: number } | null = null;
  /** Holds one of the few turns to attack. */
  abstract readonly attacking: boolean;

  /** Goes for the hero as soon as it is awake, so the first fight shows its attack before a quick player ends it. */
  protected eager = false;
  /** Notices the hero, after `delay` seconds. */
  rouse(delay = 0, eager = false) { this.eager = eager; if (this.asleep && !this.delay) this.delay = delay + 1e-3; else if (this.state === 'return') this.go('stalk'); }
  /** Gets ready for a player with `company` others beside them. Never in the middle of a fight, so nobody's coming or going changes it. */
  brace(company: number) { this.health.raise(1 + DIFFICULTY.party * company); }

  /** Loses interest: walks home, mends this share of its wounds and hides again. */
  calm(mends = 1) { if (this.hunting) { this.drop(); this.go('return'); this.whole = this.health.current + (this.health.max - this.health.current) * mends; } this.delay = 0; }

  /** Something big and careless ran into it. */
  jar() {}

  protected go(state: string) { this.state = state; this.age = 0; this.voice.turn(state); }
  /** Takes back a warning whose blow will not come. */
  protected drop() { this.warning?.cancel(); this.warning = null; }

  /** Puts the body where it belongs in its first pose. Call at the end of a constructor. */
  protected settle() {
    this.body.root.position.copy(this.pos);
    this.body.root.rotation.y = this.heading;
    this.animate(0);
  }

  /** Whom it is after: the hero, or a light that lured it away. */
  protected get prey(): { pos: THREE.Vector3; vel: THREE.Vector3 } { return this.bait ? { pos: this.bait.at, vel: STILL } : this.arena.hero; }
  protected toHero(out = T) { return out.subVectors(this.bait?.at ?? this.arena.hero.pos, this.pos).setY(0); }

  hurt(hit: Hit) {
    this.body.flash.value = (hit.quiet ? 0.16 : settings.calm || hit.lingering ? 0.25 : 0.6) * Math.min(1, 1.3 / this.height); // light that hits again and again would bleach it, and so would as much light on a big body as on a small one
    this.voice.hurt(hit);
    if (this.taste.grudge && hit.from && !hit.lingering) { const on = this.arena.prey.find((p) => p === hit.from); if (on) { this.grudge = { on, until: this.arena.time + this.taste.grudge }; this.mind = 0; } }
    if (this.sheltered > 0.5 && !hit.lingering) this.arena.fx.impact(hit.at, { dir: hit.dir, surface: 'arcane', power: 0.5, floor: this.pos.y });
    this.shove.add(hit.shove);
    this.slanting.addScaledVector(hit.dir, 6.5 * Math.min(1.4, hit.power)).setY(0);
    if (hit.fatal) {
      this.drop();
      this.go('beaten');
      this.body.root.position.copy(this.pos);
      this.crumble(hit);
      return;
    }
    if (this.asleep) this.delay = 1e-3;
    else if (this.state === 'return') this.go('stalk');
    else if (hit.broke) { this.broken(); this.reel(this.balance!.opens); }
    else if (!hit.lingering && !this.power && this.stun <= 0 && this.stagger(hit)) { this.drop(); this.go('stagger'); } // an elite keeps its feet until its balance breaks
  }

  /** What the last blow leaves behind: its parts, thrown the way it was struck. */
  protected crumble(hit: Hit) {
    const { fx, rnd } = this.arena, way = WAY.copy(hit.dir).setY(0);
    if (way.lengthSq() < 0.01) way.copy(hit.shove).setY(0);
    if (way.lengthSq() < 1e-6) way.set(Math.sin(this.heading), 0, Math.cos(this.heading)).negate();
    way.normalize();
    const force = hit.lingering ? 0.5 : THREE.MathUtils.clamp(0.75 + 0.25 * hit.power, 0.8, 1.25); // burnt down, it only falls over
    const left = this.body.burst(way, force, this.lasting ? { ...this.ending, lasting: this.lasting } : this.ending, rnd);
    left.onLand = (at, speed, size) => { if (speed > 1.5 && size > 0.45) fx.dust(at, this.surface, Math.min(3, Math.round(size * 1.6))); };
    fx.shatter(T.copy(this.pos).setY(this.pos.y + this.height * 0.5), this.surface, way, this.height, this.pos.y, force);
  }

  /** Runs every frame while its remains lie about. */
  protected mourn(_dt: number) {}

  /** Leaves at once and without a trace, because something else takes its place or nobody is looking. Nobody counts it as beaten. */
  vanish() { this.drop(); this.voice.hush(); this.health.current = 0; this.body.root.visible = false; this.gone = true; }

  /** Strikes everyone who still stands in the warned area. */
  protected blow(kind: string, push: number, power: number, share = 1) {
    for (const p of this.arena.prey) if (this.warning?.covers(p.pos, p.radius * 0.5)) this.arena.fight.strike(p, { from: this, kind, damage: this.damage * share, push, power });
    this.warning = null;
  }

  /** Goes without a fight, for whoever brought it here. */
  leave() { this.vanish(); }

  update(dt: number) {
    const { body } = this, { root } = body;
    body.flash.value = Math.max(0, body.flash.value - dt * 6);
    body.outlined = damp(body.outlined, this.hunting ? 1 + this.sheltered * 1.3 : 0, 6, dt); // a sleeper keeps its disguise
    if (this.health.dead) { if (!this.gone) { this.gone = body.remains!.update(dt); body.spent.value = Math.min(1, body.remains!.age * 4); this.mourn(dt); } return; }
    const real = dt;
    this.dazed = Math.max(0, this.dazed - dt);
    if (this.bait && (this.bait.left -= dt) <= 0 && !this.attacking && !this.warning) this.bait = null;
    if (this.dazed > 0 && this.hunting && !this.attacking && !this.warning && !this.reeling) dt *= DAZED; // it lives more slowly, but is pushed about as ever
    this.age += dt;
    this.voice.update(dt);
    if (this.delay > 0 && (this.delay -= dt) <= 0) { this.delay = 0; if (this.asleep) { this.arena.fight.add(this); this.go('wake'); } }
    this.want.set(0, 0, 0); this.pace = 0; this.face = null;
    if (this.balance) { this.balance.firm = this.asleep || this.state === 'wake' || this.firm; if (this.asleep || this.state === 'return') this.balance.reset(); else this.balance.update(dt); body.gold = damp(body.gold, this.balance.open ? 1 : 0, this.balance.open ? 30 : 9, dt); }
    this.look();
    if (this.state === 'return') this.walkHome(dt);
    else if (this.stun > 0 && this.reeling) { this.stun -= dt; this.age = Math.min(this.age, 0.18); } // it sways until it finds its feet
    else if (this.state === 'channel') { this.face = Math.atan2(this.toHero().x, this.toHero().z); if (this.age > this.trance) this.go('stalk'); }
    else if (!this.asleep) this.think(dt);
    else if (this.life) this.potter(dt);

    // --- travel
    const { nimble, turning } = this.nature;
    const pace = (this.pace * dt) / (real || 1);
    this.vel.x = damp(this.vel.x, this.want.x * pace, nimble, dt);
    this.vel.z = damp(this.vel.z, this.want.z * pace, nimble, dt);
    let x = this.vel.x + this.shove.x, z = this.vel.z + this.shove.z;
    if (!this.asleep) for (const o of this.arena.crowd) { // room for each other, without hard edges
      if (o === this) continue;
      const ex = this.pos.x - o.pos.x, ez = this.pos.z - o.pos.z, d = Math.hypot(ex, ez), m = this.radius + o.radius + 0.25;
      if (d < m && d > 1e-3) { const k = (((m - d) / m) * 7 * o.weight) / (this.weight + o.weight) / d; x += ex * k; z += ez * k; }
    }
    this.shove.multiplyScalar(Math.exp(-8 * real));
    if (Math.abs(x) + Math.abs(z) > 1e-3) glide(this.pos, x * real, z * real, this.radius * 0.8, this.arena.prey.filter((p) => !p.down).map((p) => ({ x: p.pos.x, z: p.pos.z, r: p.radius })));
    this.unstick(dt);
    this.pos.y = damp(this.pos.y, floorAt(this.pos.x, this.pos.z), 14, real);
    if (this.face !== null) this.heading += wrap(this.face - this.heading) * (1 - Math.exp(-turning * dt));
    root.position.copy(this.pos);
    root.rotation.set(0, this.heading, 0);
    this.rock(real);
    this.animate(dt);
    if (this.life?.pose(dt, this, this.rolled)) this.plumb();
  }

  /** Goes where its own business takes it. */
  private potter(dt: number) {
    const { to, pace, face } = this.life!.next(dt, this.arena.prey[0].pos), way = T.subVectors(to, this.pos).setY(0), d = way.length();
    this.face = face;
    if (d < 0.12) return;
    this.face = Math.atan2(way.x, way.z);
    this.travel(way.multiplyScalar(1 / d), Math.min(pace, d * 4));
  }
  /** It has drawn all of itself in, so there are no limbs to pose. */
  protected get rolled() { return false; }
  /** Runs after its life has moved its arms: whatever hangs from them hangs straight again. */
  protected plumb() {}

  /** Every blow rocks the body for a moment, also one that breaks nothing. */
  private rock(dt: number) {
    this.slanting.addScaledVector(this.slant, -190 * dt).multiplyScalar(Math.exp(-15 * dt));
    this.slant.addScaledVector(this.slanting, dt).clampLength(0, 0.3);
    if (this.balance?.open && !this.asleep) { // it reels in a slow circle until it finds its feet
      const k = 0.13 * Math.min(1, this.balance.left * 2), w = this.arena.time * 6.5 + this.home.x;
      this.slant.x += (Math.sin(w) * k - this.slant.x) * Math.min(1, 9 * dt); this.slant.z += (Math.cos(w) * k - this.slant.z) * Math.min(1, 9 * dt);
    }
    const a = this.slant.length();
    if (a > 1e-3) this.body.root.quaternion.premultiply(TILT.setFromAxisAngle(T.set(this.slant.z / a, 0, -this.slant.x / a), a));
  }

  /** Walls and props close together can hold a body that walks straight at the hero. One that gets nowhere follows the obstacle to one side for a while, then to the other, a little further each time. */
  private unstick(dt: number) {
    const n = this.nook;
    if (n.detour > 0) n.detour -= dt;
    if (this.want.length() * this.pace < 1) { n.idle = 0; n.last.copy(this.pos); return; }
    n.idle += dt;
    if (Math.hypot(this.pos.x - n.last.x, this.pos.z - n.last.z) > 0.35) {
      n.last.copy(this.pos); n.idle = 0;
      if (n.detour <= 0) n.tries = Math.max(0, n.tries - 0.4);
    } else if (n.idle > 0.5) {
      n.side = -n.side;
      n.tries = Math.min(4, n.tries + 1);
      n.detour = 0.6 + n.tries * 0.5;
      n.last.copy(this.pos); n.idle = 0;
    }
  }

  /** Heads along `dir`, bending around props that stand in the way. */
  protected travel(dir: THREE.Vector3, pace: number) {
    const l = dir.length();
    this.pace = pace * (1 - this.slowed);
    if (l < 1e-4) return;
    this.want.copy(dir).divideScalar(Math.max(1, l));
    const ux = dir.x / l, uz = dir.z / l;
    const { detour, side: round } = this.nook;
    if (detour > 0) { this.want.set(uz * round - ux * 0.25, 0, -ux * round - uz * 0.25).normalize(); return; }
    let near = 2.2 + this.radius, turn = 0;
    for (const b of BLOCKERS) {
      const ex = b.x - this.pos.x, ez = b.z - this.pos.z, ahead = ex * ux + ez * uz, side = ex * uz - ez * ux, room = b.r + this.radius + 0.15;
      if (ahead > 0 && ahead - b.r < near && Math.abs(side) < room) { near = ahead - b.r; turn = (side > 0 ? -1 : 1) * (1 - Math.abs(side) / room * 0.5); }
    }
    if (turn) {
      const w = this.want.length();
      this.want.set(this.want.x + uz * turn * 1.6, 0, this.want.z - ux * turn * 1.6).setLength(w);
    }
  }

  private walkHome(dt: number) {
    const to = T.subVectors(this.home, this.pos).setY(0), d = to.length();
    const room = Math.max(0, this.whole - this.health.current);
    this.health.heal(Math.min(room, this.health.max * 0.3 * dt));
    if (d < 0.4 || this.age > 14) { this.pos.x = this.home.x; this.pos.z = this.home.z; this.health.heal(room); this.vel.set(0, 0, 0); this.go('asleep'); return; }
    this.face = Math.atan2(to.x, to.z);
    this.travel(to.multiplyScalar(1 / d), 3.2);
  }

  dispose() { this.drop(); this.voice.hush(); this.arena.fight.remove(this); this.body.dispose(); }
}
