import * as THREE from 'three';
import type { ClassId } from '../classes/who';
import type { Boss } from '../boss/boss';
import type { Enemy } from '../enemies/enemy';
import type { Combat, Hit, Prey } from '../game/combat';
import { fierceness, toughness } from '../game/difficulty';
import { wrap } from '../game/ease';
import { Health } from '../game/health';
import { HERO_BASE } from '../game/stats';
import { ATTACKS } from '../hero/attacks';
import { type Emote, Gestures } from '../hero/gestures';
import type { Move } from '../hero/moves';
import type { Answer, Leader, Member } from '../party/party';
import type { Person } from '../social/social';
import type { Telegraphs } from '../world/telegraph';
import type { Role } from './cast';
import type { Place } from './places';
import type { Roads, Spot } from './roads';
import { RULES } from './rules';
import { Walker } from './walker';

/** What an adventurer sees of the world, handed in every frame by the one who keeps them all. */
export interface Scene {
  fight: Combat; roads: Roads; warnings: Telegraphs;
  /** Ways for whoever goes with the hero: also where the others never go, such as a boss's yard. */ trails: Roads;
  /** Something stands in the way that was not there when the ways were drawn. */ redraw(): void;
  hero: { pos: THREE.Vector3; down: boolean; level: number };
  /** Enemies that are awake. */ foes: readonly Enemy[];
  /** The boss, while it fights. Only companions take part in that. */ boss: Boss | null;
  /** Everybody's bodies, to walk around. */ others: readonly Adventurer[];
  /** Says something about a topic, in their own words. */ tell(who: Adventurer, topic: 'greet' | 'idle' | 'fight' | 'won' | 'hurt' | 'fell' | 'helped' | 'level' | 'bye' | 'weather'): void;
  emote(who: Adventurer, e: Emote): void;
  rnd(): number;
}

type Foe = Enemy | Boss;
const after = (f: Foe): unknown => ('foe' in f ? f.foe : f.target);

type Goal =
  | { do: 'go'; place: Place; path: Spot[]; pace: number }
  | { do: 'stay'; place: Place; until: number; sat: boolean }
  | { do: 'fight'; foe: Foe; from: Spot; next: number; back: boolean }
  | { do: 'leave'; path: Spot[]; pace: number };

const want = new THREE.Vector3(), way = new THREE.Vector3();
const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z), toward = (a: Spot, b: Spot) => Math.atan2(b.x - a.x, b.z - a.z);

/** One of the game's own adventurers, with a mind of their own. To the fight an ally, to src/social/ a person, and through `member` to src/party/ someone who may come along. */
export class Adventurer implements Prey, Person {
  readonly side = 'ally'; readonly kind = 'adventurer'; readonly surface = 'ember';
  readonly radius = 0.35; readonly weight = 1; readonly adventurer = true;
  readonly pos = new THREE.Vector3();
  readonly health = new Health(RULES.health);
  readonly walker: Walker;
  readonly gestures: Gestures;
  level = 1;
  readonly member: Member;
  /** Has left the map, or was never in it. */
  gone = true;
  /** Set while they are in the player's party. */
  leader: Leader | null = null;
  /** Holds them where they are, whatever they feel like. The one who waits for the lamp. */
  bound: Place | null = null;
  /** Nobody knows their name yet, and it is not shown. */
  nameless = false;
  /** The land they are on their way out of is behind them. */
  onGone: (() => void) | null = null;
  private goal: Goal | null = null;
  private clock = 0; private fellAt = 0; private hurtSaid = -99; private greeted = -999; private mood = 0;
  private attended = false; private stuck = 0; private rests = 0; private lastPlace: Place | null = null;
  /** Fights won at the hero's side since they last asked to come along. */
  shared = 0;
  /** Has asked, and stands there for the answer. */
  asking = false;
  private asks = 0; // moment from which they may ask to come along

  constructor(readonly role: Role, private s: Scene, seed: number) {
    this.walker = new Walker(this.pos, seed * 7.3, s.fight.fx);
    this.walker.wield(role.blade.split('-')[0]);
    this.walker.onLand = (m) => this.land(m);
    const me = this;
    this.member = {
      id: role.id, name: role.name, classId: role.classId, face: role.id, pos: this.pos,
      get level() { return me.level; }, get health() { return me.health.current; }, get maxHealth() { return me.health.max; }, get down() { return me.down; },
      consider: () => me.consider(), join: (l) => me.join(l), leave: () => me.leave(), lift: () => { if (me.down) me.rise(); }, refused: (how) => { me.asks = me.clock + RULES[how]; },
    };
    this.gestures = new Gestures(Object.defineProperties({} as never, { vel: { get: () => this.walker.vel }, down: { get: () => this.down }, staged: { get: () => this.walker.staged, set: (f) => { this.walker.staged = f; } } }));
  }

  get id() { return this.role.id; }
  get name() { return this.role.name; }
  get classId(): ClassId { return this.role.classId; }
  get height() { return 1.9 * this.role.tall; }
  get tall() { return this.height; }
  get vel() { return this.walker.vel; }
  get down() { return this.health.dead || this.walker.down; }
  get company() { return !!this.leader; }
  /** On screen or close to it, with a body. */
  get seen() { return !!this.walker.figure; }
  get fighting() { return this.goal?.do === 'fight'; }
  get doing() { return this.goal?.do ?? null; }

  grow(level: number) { this.level = level; this.health.resize(RULES.health * fierceness(level)); }

  /** Stands there from now on. Whoever is bound to a place has no part in fights, or enemies would leave the player for someone who only sits there. */
  appear(x: number, z: number, heading: number) { this.walker.place(x, z, heading); this.goal = null; this.gone = false; this.health.heal(this.health.max); if (!this.bound) this.s.fight.add(this); }
  vanish() { this.gone = true; this.goal = null; this.gestures.stop(); this.s.fight.remove(this); }

  perform(e: Emote) { if (!this.fighting && this.walker.free) this.gestures.play(e); }
  /** Their menu is open. */
  attend(on: boolean) { this.attended = on; }

  // --- as a companion

  consider(): Answer {
    if (this.bound) return { yes: false, reason: 'mood' };
    if (Math.abs(this.level - this.s.hero.level) > RULES.apart) return { yes: false, reason: 'level' };
    if (this.fighting || this.goal?.do === 'leave') return { yes: false, reason: 'busy' };
    if (this.health.ratio < 0.4) return { yes: false, reason: 'tired' };
    const { warm } = this.role.temper, swing = Math.sin(this.mood) * 0.3; // moods last for minutes, so the same question gets the same answer
    if (warm < 0.25) return { yes: warm + swing > 0.25, reason: 'alone' };
    return { yes: warm + swing > 0.35, reason: 'mood' };
  }
  join(leader: Leader) { this.leader = leader; this.goal = null; this.shared = 0; }
  leave() { this.leader = null; this.goal = null; this.asks = this.clock + RULES.ignored; }
  /** They may ask to come along now. */
  get willing() { return !this.leader && this.clock > this.asks && this.consider().yes; }

  // --- being hurt

  hurt(hit: Hit) {
    const f = this.walker.figure;
    if (f) f.flash.value = 0.45;
    if (hit.fatal) { this.gestures.stop(); this.walker.push(hit.shove); this.walker.begin('fall'); this.fellAt = this.clock; this.goal = null; this.s.tell(this, 'fell'); return; }
    if (hit.power > 1.4) { this.walker.push(hit.shove); this.walker.begin('hit'); }
    if (this.health.ratio < 0.35 && this.clock - this.hurtSaid > 30) { this.hurtSaid = this.clock; this.s.tell(this, 'hurt'); }
    const from = hit.from as Foe | null;
    if (from?.side === 'enemy' && this.goal?.do !== 'fight' && (this.s.foes.includes(from as Enemy) || (this.leader && from === this.s.boss))) this.engage(from);
  }
  private rise() { this.walker.begin('rise'); this.health.heal(this.health.max * RULES.risen); }

  // --- fighting

  private engage(foe: Foe) { this.gestures.stop(); this.goal = { do: 'fight', foe, from: { x: this.pos.x, z: this.pos.z }, next: 0.2 + this.s.rnd() * 0.5, back: false }; }

  /** A foe worth walking up to: near, awake, and not beyond what they dare. */
  private threat(): Foe | null {
    const { foes, hero, boss } = this.s;
    let best: Foe | null = null, least: number = RULES.notice;
    for (const e of foes) {
      const d = far(e.pos, this.pos), mine = (e.target as unknown) === this;
      if (d >= least || !e.hunting || (!mine && !this.leader && this.role.temper.bold < 0.25) || (!mine && far(e.pos, hero.pos) > RULES.notice)) continue;
      least = d; best = e;
    }
    if (!best && this.leader && boss && !hero.down && far(boss.pos, hero.pos) < RULES.leash && far(this.pos, hero.pos) < RULES.leash) best = boss; // small ones first, or they gather on the player
    return best;
  }

  private land(m: Move) {
    const A = ATTACKS[m];
    if (!A) return;
    const { heading } = this.walker, at = way.set(Math.sin(heading), 0, Math.cos(heading)).multiplyScalar(A.ahead).add(this.pos).clone();
    if (A.closes || m === 'fell') this.walker.crack();
    for (const f of this.s.fight.within('enemy', at, A.reach, heading, A.arc)) {
      if ((f as Enemy).hunting === false) continue; // sleepers and bosses at rest are the player's to wake
      this.s.fight.strike(f, { from: this, kind: m, damage: HERO_BASE.damage * toughness(this.level) * RULES.damage * A.damage * (0.9 + this.s.rnd() * 0.2), push: A.push * 0.4, power: 0.45 });
    }
  }

  // --- one step of their life

  update(dt: number, t: number, near: boolean) {
    this.clock += dt; this.mood += dt * 0.012;
    if (this.down) {
      if (this.walker.down && this.clock - this.fellAt > RULES.rest && !(this.s.boss && this.leader) && !this.s.foes.some((e) => e.hunting && far(e.pos, this.pos) < 14)) this.rise();
      this.step(dt, t, want.set(0, 0, 0), null, near);
      return;
    }
    if (!this.fighting) { this.health.heal(this.health.max * 0.03 * dt); const foe = this.bound || this.walker.move ? null : this.threat(); if (foe) { this.engage(foe); if (this.s.rnd() < 0.5) this.s.tell(this, 'fight'); } }
    const { hero } = this.s, d = far(hero.pos, this.pos);
    if (this.attended && !this.fighting) { this.step(dt, t, want.set(0, 0, 0), this.bound ? this.bound.heading : toward(this.pos, hero.pos), near); return; }
    if (!this.bound && this.walker.free && this.dodge()) {
      if (this.goal?.do === 'fight') this.goal.next = Math.min(this.goal.next, 0.1); // and back in as soon as it has landed
      this.gestures.stop();
      this.step(dt, t, want, this.goal?.do === 'fight' ? toward(this.pos, this.goal.foe.pos) : null, near);
      return;
    }
    if (this.asking && !this.fighting) { this.step(dt, t, want.set(0, 0, 0), toward(this.pos, hero.pos), near); return; }
    this.meet(d);
    if (!this.goal && !this.leader && this.clock > this.think) { this.decide(); this.think = this.clock + 1.5 + this.s.rnd(); } // without a way they stand and wonder for a moment
    const g = this.goal;
    if (g?.do === 'fight') this.battle(g, dt, t, near);
    else if (this.leader) this.follow(this.leader, dt, t, near);
    else if (g?.do === 'stay') this.stay(g, dt, t, near);
    else if (g) this.travel(g, dt, t, near);
    else this.step(dt, t, want.set(0, 0, 0), null, near);
  }

  /** Crossing paths with the player: a wave or a word, then on they go. Not twice in a few minutes. */
  private meet(d: number) {
    if (d > 6.5 || this.bound || this.fighting || this.leader || this.s.hero.down || this.clock - this.greeted < 150 || !this.seen) return;
    this.greeted = this.clock;
    const { warm } = this.role.temper, luck = this.s.rnd();
    if (luck > 0.25 + warm) return;
    if (this.goal?.do === 'go') { this.pause(1.8); this.s.emote(this, 'wave'); } else if (this.goal?.do === 'stay' && !this.goal.sat) this.s.emote(this, 'wave');
    if (luck < 0.2 + warm * 0.6) this.s.tell(this, 'greet');
  }
  private halt = 0; private think = 0;
  private pause(seconds: number) { this.halt = this.clock + seconds; }

  private decide() {
    if (!this.places.length && this.onGone) { this.goal = this.off(); return; } // a land they only came to with the player
    if (this.bound) { this.goal = { do: 'stay', place: this.bound, until: Infinity, sat: false }; return; }
    this.goal = this.rests > 0 && this.onGone && this.s.rnd() < 0.18 * this.rests ? this.off() : this.on();
  }

  /** Where people go next: nearby more often than far, never twice in a row, and never where somebody already is. */
  places: readonly Place[] = [];
  exits: readonly Spot[] = [];
  private on(): Goal | null {
    const { rnd, others, roads } = this.s, { brisk, curious } = this.role.temper;
    const free = this.places.filter((p) => p !== this.lastPlace && !others.some((o) => o !== this && !o.gone && o.heads === p));
    if (!free.length) return null;
    const score = (p: Place) => rnd() * 26 - Math.abs(far(p, this.pos) - (10 + curious * 14));
    const place = free.map((p) => ({ p, k: score(p) })).sort((a, b) => b.k - a.k)[0].p, path = roads.find(this.pos, place);
    this.lastPlace = place;
    return path.length ? { do: 'go', place, path, pace: brisk > 0.75 ? RULES.run : brisk > 0.45 || rnd() < 0.4 ? RULES.walk : RULES.stroll } : null;
  }
  private get heads() { return this.goal && 'place' in this.goal ? this.goal.place : null; }
  private off(): Goal | null {
    const to = this.exits[Math.floor(this.s.rnd() * this.exits.length)], path = to ? this.s.roads.find(this.pos, to) : [];
    if (path.length) this.s.tell(this, 'bye');
    return path.length ? { do: 'leave', path, pace: RULES.walk } : null;
  }

  private travel(g: Goal & { path: Spot[]; pace: number }, dt: number, t: number, near: boolean) {
    if (this.halt > this.clock) { this.step(dt, t, want.set(0, 0, 0), toward(this.pos, this.s.hero.pos), near); return; }
    while (g.path.length && far(g.path[0], this.pos) < (g.path.length > 1 ? 0.7 : 0.3)) g.path.shift();
    if (!g.path.length) {
      if (g.do === 'leave') { this.onGone?.(); return; }
      const { place } = g as Goal & { do: 'go' }, { rnd } = this.s;
      this.goal = { do: 'stay', place, until: this.clock + (8 + rnd() * 26) * (1.5 - this.role.temper.brisk), sat: false };
      return;
    }
    const left = g.path.length > 1 ? 9 : far(g.path[0], this.pos), pace = Math.min(g.pace, 0.7 + left * 2.2), a = toward(this.pos, g.path[0]);
    this.step(dt, t, want.set(Math.sin(a) * pace, 0, Math.cos(a) * pace), null, near);
    // held up by something that is not on the map: think again
    this.stuck = Math.hypot(this.vel.x, this.vel.z) > 0.5 && far(this.pos, this.was) < 0.25 * pace * dt ? this.stuck + dt : Math.max(0, this.stuck - dt * 2);
    this.was.x = this.pos.x; this.was.z = this.pos.z;
    if (this.stuck > 1) { this.stuck = 0; this.goal = null; }
  }
  private was = { x: 0, z: 0 };

  private stay(g: Goal & { do: 'stay' }, dt: number, t: number, near: boolean) {
    const off = Math.abs(wrap(g.place.heading - this.walker.heading)), { rnd } = this.s;
    if (!g.sat && off < 0.15) { g.sat = true; if (g.place.as === 'sit') this.rest(); }
    else if (g.sat && g.place.as === 'sit' && !this.gestures.now && this.walker.free) this.rest(); // after a wave they sit down again
    if (rnd() < dt * 0.02 && near && !this.bound) this.s.tell(this, rnd() < 0.8 ? 'idle' : 'weather');
    if (this.clock > g.until) { this.rests++; this.gestures.stop(); this.goal = null; }
    this.step(dt, t, want.set(0, 0, 0), g.place.heading, near);
  }

  /** Sits down. Whoever is bound to a place has put the blade aside and holds their small flame in both hands. */
  private rest() { this.gestures.play('sit'); this.holds = !!this.bound; }
  /** Gets up and goes on with their life. */
  stir() { this.s.fight.add(this); this.holds = false; this.gestures.stop(); this.goal = null; }
  /** Both hands are around a flame. */
  holds = false;

  private follow(l: Leader, dt: number, t: number, near: boolean) {
    const party = this.s.others.filter((o) => o.leader), n = party.indexOf(this), d = far(l.pos, this.pos);
    if (d > 38) { const back = toward(l.pos, this.pos) + n * 0.5; this.walker.place(l.pos.x + Math.sin(back) * 18, l.pos.z + Math.cos(back) * 18, back + Math.PI); }
    // each keeps to their own side of the way, so they walk as a group and not in a line
    const keep = 2.9 + n * 0.6, // out of arm's reach, or a name to talk to would hang over the player all the way
       a = toward(this.pos, l.pos);
    if (d < keep + 0.4 || (d < keep + 1.6 && Math.hypot(this.vel.x, this.vel.z) < 0.4)) { this.step(dt, t, want.set(0, 0, 0), null, near); this.trail = []; return; }
    let to: Spot = l.pos;
    if (d > 7) to = this.way(l.pos);
    const go = d > 7 ? toward(this.pos, to) : a + (n - 1) * 0.25, pace = Math.min(RULES.haste, 1 + (d - keep) * 2.4);
    this.step(dt, t, want.set(Math.sin(go) * pace, 0, Math.cos(go) * pace), null, near);
  }
  /** The next corner on the way to `to`, thought over again every second or so. */
  private way(to: Spot): Spot {
    if (!this.trail.length || this.clock > this.replan) { this.trail = (this.leader ? this.s.trails : this.s.roads).find(this.pos, to); this.replan = this.clock + 1.2; }
    while (this.trail.length > 1 && far(this.trail[0], this.pos) < 0.8) this.trail.shift();
    return this.trail[0] ?? to;
  }
  private trail: Spot[] = []; private replan = 0; private held = 0; private aside = 0; private slant = 1;

  /** Sets `want` to the shortest way out of a marked place. Some marks they see too late, the bold more often than the careful. */
  private dodge() {
    for (const w of this.s.warnings.over(this.pos, 0.45, RULES.react)) {
      if (!this.seenMarks.has(w)) this.seenMarks.set(w, this.s.rnd() > 0.15 + this.role.temper.bold * 0.3);
      if (!this.seenMarks.get(w)) continue;
      const x = this.pos.x - w.at.x, z = this.pos.z - w.at.z, r = Math.hypot(x, z), { size } = w;
      let a = r > 0.05 ? Math.atan2(x, z) : this.walker.heading + Math.PI;
      if (size.shape === 'lane') { const s = Math.sin(w.heading), c = Math.cos(w.heading), side = c * x - s * z; a = w.heading + (side < 0 ? -Math.PI / 2 : Math.PI / 2); }
      else if (size.shape === 'fan' && size.arc < 1.7) { const off = wrap(a - w.heading); if (r * Math.sin(Math.max(0, size.arc - Math.abs(off))) < size.radius - r) a += off < 0 ? -Math.PI / 2 : Math.PI / 2; }
      else if (size.shape === 'fan' && size.from && r - size.from < size.radius - r) a += Math.PI; // the free middle is nearer
      want.set(Math.sin(a), 0, Math.cos(a)).multiplyScalar(RULES.run);
      return true;
    }
    return false;
  }
  private seenMarks = new WeakMap<object, boolean>();

  /** In for a blow or two, then out of reach while the foe answers. Someone hurt keeps further back. */
  private battle(g: Goal & { do: 'fight' }, dt: number, t: number, near: boolean) {
    const { rnd } = this.s, home = this.leader ? this.leader.pos : g.from;
    if (this.leader && far(this.pos, home) > RULES.leash + 6) { this.goal = null; this.follow(this.leader, dt, t, near); return; } // the player went on
    if (!g.foe.hunting || far(g.foe.pos, home) > RULES.leash) {
      const next = this.threat();
      if (next && far(next.pos, home) < RULES.leash) g.foe = next;
      else { this.goal = null; if (rnd() < 0.5) this.s.tell(this, 'won'); this.step(dt, t, want.set(0, 0, 0), null, near); return; }
    }
    const { foe } = g, gap = far(foe.pos, this.pos) - foe.radius, a = toward(this.pos, foe.pos), shy = this.health.ratio < 0.3 && this.role.temper.bold < 0.8;
    g.next -= dt;
    want.set(0, 0, 0);
    if (this.walker.free) {
      const hold = (shy ? 6 : 3.6), hunted = after(foe) === this && foe.attacking;
      if (g.next <= 0 && !shy && !hunted) {
        if (gap < 1.7) { this.walker.swing(a, gap); g.next = rnd() < 0.45 ? 0.15 : 0.9 + rnd() * 1.1; g.back = g.next > 0.5; }
        else { const to = gap > 6 ? toward(this.pos, this.way(foe.pos)) : a; want.set(Math.sin(to), 0, Math.cos(to)).multiplyScalar(gap > 4 ? RULES.run : 4.2); }
      } else if (g.back || shy || hunted) {
        // back and around, watching it
        const round = Math.sin(this.mood * 60 + this.level) > 0 ? 1 : -1, out = gap < hold ? 1 : 0;
        want.set(-Math.sin(a) * out + Math.cos(a) * round * 0.5, 0, -Math.cos(a) * out - Math.sin(a) * round * 0.5).multiplyScalar(2.9);
      }
    }
    this.walker.alertFor = 3;
    this.step(dt, t, want, a, near);
  }

  private step(dt: number, t: number, go: THREE.Vector3, face: number | null, near: boolean) {
    const bodies = [], { hero, others, foes, boss } = this.s;
    // out of the player's way before they bump into each other: to the side, not backwards
    const x = this.pos.x - hero.pos.x, z = this.pos.z - hero.pos.z, d = Math.hypot(x, z);
    if (d < 1.25 && d > 1e-3 && !this.down && !hero.down) { const k = (1.25 - d) * 3.2; if (!this.gestures.now || d < 0.7) { go.x += (x / d) * k; go.z += (z / d) * k; } }
    for (const o of others) if (o !== this && !o.gone && !o.down && Math.abs(o.pos.x - this.pos.x) < 2) bodies.push({ x: o.pos.x, z: o.pos.z, r: 0.4 });
    for (const e of foes) if (Math.abs(e.pos.x - this.pos.x) < 3) bodies.push({ x: e.pos.x, z: e.pos.z, r: e.radius });
    if (boss) bodies.push({ x: boss.pos.x, z: boss.pos.z, r: boss.radius });
    if (this.clock < this.aside) { const a = Math.atan2(go.x, go.z) + this.slant * 1.3, v = go.length(); go.set(Math.sin(a) * v, 0, Math.cos(a) * v); }
    this.gestures.update(dt);
    const { x: x0, z: z0 } = this.pos, wish = this.walker.free && (this.leader || this.fighting) ? go.length() : 0;
    this.walker.update(dt, t, go, face, bodies, near);
    // held up on the way to a fight or to the player: round it, to one side or the other
    this.held = wish > 1.5 && far(this.pos, { x: x0, z: z0 }) < 0.25 * wish * dt ? this.held + dt : Math.max(0, this.held - dt * 2);
    if (this.held > 0.7) { this.held = 0; this.aside = this.clock + 0.7; this.slant = this.s.rnd() < 0.5 ? 1 : -1; this.trail = []; this.s.redraw(); }
  }
}
