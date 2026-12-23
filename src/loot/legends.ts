import { roleOf } from '../classes/classes';
import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import type { Combat, Fighter, Hit } from '../game/combat';
import { floorAt } from '../game/ground';
import { closes } from '../hero/attacks';
import { PLAIN } from '../hero/energy';
import type { Hero } from '../hero/hero';
import type { CombatFx } from '../world/combatfx';
import { Card, type LegendFx } from '../world/legendfx';
import type { Gear } from './gear';
import { powerScale, SLOTS } from './items';
import { LEGEND, POWERS, type PowerId } from './powertable';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** One shared point for places that are only passed on, so a frame full of leaves makes no garbage. */
const S = V(), here = (x: number, y: number, z: number) => S.set(x, y, z);
const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** Swells in over the first `a` seconds and out over the last `b`. */
const fade = (age: number, life: number, a = 0.25, b = 0.6) => Math.max(0, Math.min(1, age / a, (life - age) / b));

interface Sun { at: THREE.Vector3; born: number; flared: number }
interface Ring { at: THREE.Vector3; age: number; struck: Set<Fighter> }
interface Swallow { at: THREE.Vector3; vel: THREE.Vector3; to: Fighter; wait: number; left: number }
interface Lamp { at: THREE.Vector3; born: number }

/**
 * The signature power of each legendary item. Like powers.ts it only listens to the fight, and all it strikes is an echo,
 * so it works with every form an ability can take and never sets itself off. Numbers and words are in powertable.ts.
 */
export class Legends {
  private has: Partial<Record<PowerId, number>> = {};
  private time = 0;
  private counted = -1; // moment of the last counted blow: one swing through a crowd counts once
  private suns: Sun[] = [];
  private quiet = 0; private rings: Ring[] = [];
  private flock = 0; private flying: Swallow[] = [];
  private slipped = false; private slowUntil = -1; private slippedAt = -99; private hush: { at: THREE.Vector3; seed: number }[] = [];
  private glass = 0; private shards: THREE.Vector3 | null = null;
  private lamps: Lamp[] = [];
  private grown = 0; private oak: { at: THREE.Vector3; born: number } | null = null; // grown: how far the acorn has come
  private whirl = 0;
  private song = 0; private idle = 0; private burst = -1; private ploughed: THREE.Vector3[] = [];
  private stood = 0; private lit = 0; // lamppost: how long the hero has stood still, and how far its light has spread
  private felt: Record<string, WeakMap<Fighter, number>> = { road: new WeakMap(), leaves: new WeakMap() };

  constructor(private fight: Combat, private fx: CombatFx, private hero: Hero, private gear: Gear, private art: LegendFx) {
    gear.watch(() => this.read());
    this.read();
    fight.on('act', ({ move }) => {
      if (move === 'roll' && this.has.swallows) this.loose();
      if (['around', 'ahead'].includes(roleOf(move)!) && this.has.road) this.light();
    });
    fight.on('swing', ({ move, at }) => {
      if (this.has.suns) this.flare(closes(move) || roleOf(move) === 'arrive' ? at : null);
      if (this.has.bell) {
        if (this.quiet >= LEGEND.bell.hold) { this.rings.push({ at: hero.pos.clone(), age: 0, struck: new Set() }); sounds.play('legend.bell.toll'); fx.jolt(V(0, -1.6, 0)); }
        this.quiet = 0;
      }
      if (roleOf(move) === 'arrive' && this.has.road) this.light();
    });
    fight.on('before', ({ target, blow }) => {
      if (this.has.farsight && blow.from === hero && !blow.echo && target.side === 'enemy') {
        const { from, full, damage } = LEGEND.farsight;
        blow.damage *= 1 + damage * this.has.farsight * Math.max(0, Math.min(1, (flat(target.pos, hero.pos) - from) / (full - from)));
      }
      if (this.has.stray && blow.from === hero && !blow.echo && target.side === 'enemy' && !this.foes(target.pos, LEGEND.stray.apart).some((f) => f !== target)) {
        blow.damage *= 1 + LEGEND.stray.damage * this.has.stray;
        fx.embers(target.pos.clone().setY(target.pos.y + target.height * 0.7), 8, { spread: 0.25, speed: 1.6, light: 0.8 });
      }
      if (target !== hero || blow.damage <= 0 || blow.kind === 'mist') return;
      if (this.oak && flat(this.oak.at, hero.pos) < LEGEND.oak.range) blow.damage *= 1 - LEGEND.oak.guard;
      if (this.has.glass && this.glass >= LEGEND.glass.blows) {
        blow.damage = 0; blow.push = 0; blow.power = 0.3;
        this.glass = 0;
        this.shards = hero.pos.clone(); // struck on the next update, once this blow is done with
      }
    });
    fight.on('hit', (h) => this.landed(h));
    fight.on('death', ({ target }) => { if (target.side === 'enemy') this.grow(LEGEND.oak.beaten); });
    fight.on('evade', ({ target, blow }) => {
      if (!this.has.hush || target !== hero || hero.doing !== 'roll' || blow.kind === 'mist' || this.time - this.slippedAt < LEGEND.hush.wait) return;
      this.slippedAt = this.time;
      this.slipped = true; // the world slows once the hero is on their feet, so none of it is spent rolling
      sounds.play('legend.hush.slow');
      fx.embers(hero.pos.clone().setY(hero.pos.y + 0.9), 18, { spread: 0.5, speed: 1.4, light: 1.6 });
    });
    fight.on('revive', () => this.clear());
  }

  private read() {
    const before = this.has;
    this.has = {};
    for (const s of SLOTS) { const i = this.gear.worn[s]; if (i?.power && POWERS[i.power].kind) { this.has[i.power] = powerScale(i); sounds.need(i.power); } }
    if ((Object.keys(before) as PowerId[]).some((p) => !this.has[p])) this.clear(); // nothing outlasts the item it came from
  }

  /** Foes within reach that are awake. Those still disguised as scenery are left alone, or stray light would give them away. */
  private foes(at: THREE.Vector3, range: number) { return this.fight.within('enemy', at, range).filter((f) => !(f as Fighter & { asleep?: boolean }).asleep); }

  /** `share` is of the hero's plain damage. */
  private strike(f: Fighter, kind: string, share: number, power: number, push = 0, from?: THREE.Vector3) {
    const dir = from && f.pos.clone().sub(from).setY(0);
    this.fight.strike(f, { from: from ? null : this.hero, dir: dir && dir.lengthSq() > 1e-4 ? dir : undefined, kind, echo: true, damage: this.hero.stats.now.damage * share, power, push });
  }

  /** For light that touches a foe continuously: at most one burn every `wait` seconds, however many cards overlap. */
  private burn(f: Fighter, kind: 'road' | 'leaves', share: number, wait: number) {
    if (this.time - (this.felt[kind].get(f) ?? -99) < wait) return;
    this.felt[kind].set(f, this.time);
    this.strike(f, kind, share, 0.35);
  }

  private landed(h: Hit) {
    if (h.from !== this.hero || h.echo || h.target.side !== 'enemy') return;
    if (this.has.swallows) this.flock = Math.min(LEGEND.swallows.most, this.flock + 1);
    if (this.has.plough && (closes(h.kind) || roleOf(h.kind) === 'ahead') && this.time - this.burst > 0.1) { this.burst = this.time; this.ploughed.push(h.target.pos.clone()); }
    if (this.counted === this.time) return;
    this.counted = this.time;
    if (this.has.glass && this.glass < LEGEND.glass.blows && ++this.glass === LEGEND.glass.blows) sounds.play('legend.glass.whole');
    if (this.has.rounds && PLAIN.has(h.kind)) this.hero.hasten(LEGEND.rounds.sooner * this.has.rounds);
    if (this.has.wren && this.idle < 0.1) { this.song = Math.min(LEGEND.wren.most, this.song + 1); this.sing(); }
    this.grow(1);
  }

  /** Shortbow: how fast it makes the archer, by how many blows it has sung. */
  private sing() { this.hero.stats.set('wren', this.song && this.has.wren ? { more: { attackSpeed: LEGEND.wren.each * this.has.wren * this.song } } : undefined); }

  /** Greatsword: every swing makes the suns flare; a finishing blow or a leap leaves one behind. */
  private flare(plant: THREE.Vector3 | null) {
    const { apart, range, most } = LEGEND.suns, damage = LEGEND.suns.damage * this.has.suns!;
    for (const s of this.suns) {
      if (this.time - s.flared < 0.12) continue;
      s.flared = this.time;
      this.fx.embers(s.at, 0, { light: 0.5 });
      for (const f of this.foes(s.at, range)) this.strike(f, 'sun', damage, 0.2, 1, s.at);
    }
    if (!plant) return;
    const near = this.suns.find((s) => flat(s.at, plant) < apart);
    if (near) near.born = this.time - 0.3; // fed instead of crowded
    else { sounds.play('legend.suns.rise', { at: plant }); this.suns.push({ at: plant.clone().setY(floorAt(plant.x, plant.z)), born: this.time, flared: this.time }); }
    if (this.suns.length > most) this.suns.shift();
  }

  /** Longblade: a dodge sends the flock to the nearest foes, shared out between them. */
  private loose() {
    const { hero } = this, foes = this.foes(hero.pos, LEGEND.swallows.range);
    if (!foes.length) return;
    for (let i = 0; i < this.flock; i++) {
      const at = this.perch(i), out = at.clone().sub(hero.pos).setY(0).normalize();
      this.flying.push({ at, vel: out.multiplyScalar(7).setY(3), to: foes[i % foes.length], wait: i * 0.045, left: 2.5 });
    }
    if (this.flock) sounds.play('legend.swallows.loose');
    this.flock = 0;
  }
  private perch(i: number) {
    const a = this.time * 2.6 + (i / LEGEND.swallows.most) * 6.283, { pos } = this.hero;
    return V(pos.x + Math.sin(a) * 1.05, pos.y + 2.05 + Math.sin(this.time * 3 + i * 1.9) * 0.14, pos.z + Math.cos(a) * 1.05);
  }

  /** Lantern: a lamp where the hero stands. */
  private light() {
    const at = this.hero.pos.clone(), near = this.lamps.find((l) => flat(l.at, at) < 1.4);
    if (near) { near.born = this.time - 0.3; return; }
    this.lamps.push({ at, born: this.time });
    if (this.lamps.length > LEGEND.road.most) this.lamps.shift();
    this.fx.embers(at, 14, { light: 1.8 });
    sounds.play('legend.road.lamp', { at });
  }
  /** Lines between lamps near enough to see each other: a road for two, a closed yard for three. */
  private road() {
    const L = this.lamps, pairs = L.length === 3 ? [[0, 1], [1, 2], [2, 0]] : L.length === 2 ? [[0, 1]] : [];
    return pairs.map(([a, b]) => [L[a], L[b]] as const).filter(([a, b]) => flat(a.at, b.at) < LEGEND.road.range);
  }

  /** Acorn: blows and beaten foes bring the oak closer, except while one stands. */
  private grow(by: number) {
    if (!this.has.oak || this.oak || this.hero.down || (this.grown += by) < LEGEND.oak.blows) return;
    this.grown = 0;
    this.oak = { at: this.hero.pos.clone(), born: this.time };
    this.fx.billow(this.oak.at, 1.2, 8);
    sounds.play('legend.oak.grow', { at: this.oak.at });
  }

  /** Puts everything out, for travel, after a fall and when an item comes off. */
  clear() {
    this.suns = []; this.rings = []; this.flying = []; this.lamps = []; this.hush = [];
    this.quiet = this.flock = this.glass = this.grown = this.whirl = this.song = this.stood = this.lit = 0;
    this.hero.stats.set('corner');
    this.oak = this.shards = null;
    this.slipped = false; this.slowUntil = -1; this.ploughed = [];
    this.sing();
    this.hero.stats.set('power.hush');
    this.art.begin(); this.art.end();
  }

  /** Draws between `begin` and `end` of the shared picture, which index.ts calls. `dt` is game time: 0 while the fight is held. */
  update(dt: number) {
    const { has } = this;
    this.time += dt;
    if (has.suns) this.drawSuns();
    if (has.bell) this.toll(dt);
    if (has.corner) this.stand(dt);
    if (has.wren) this.stay(dt);
    if (this.ploughed.length) this.turn();
    if (has.swallows) this.fly(dt);
    if (has.hush) this.still();
    if (has.glass) this.shell();
    if (has.road) this.shine();
    if (has.oak) this.shade(dt);
    if (has.leaves) this.leaves(dt);
  }

  /** Lamppost: whoever stands still long enough stands in its light. */
  private stand(dt: number) {
    const { hero } = this, { still, damage, armour, range } = LEGEND.corner, was = this.stood >= still;
    this.stood = Math.hypot(hero.vel.x, hero.vel.z) > 1 || hero.doing === 'roll' || hero.down ? 0 : this.stood + dt;
    const on = this.stood >= still;
    if (on !== was) {
      hero.stats.set('corner', on ? { add: { armour: armour * this.has.corner! }, more: { damage: damage * this.has.corner! } } : undefined);
      if (on) { this.fx.embers(hero.pos, 14, { spread: 0.6, light: 1.2 }); sounds.play('puzzle.lantern', { gain: -6 }); }
    }
    this.lit += ((on ? 1 : 0) - this.lit) * (1 - Math.exp(-(on ? 5 : 9) * dt));
    if (this.lit > 0.02) this.art.put(Card.Pool, here(hero.pos.x, hero.pos.y + 0.1, hero.pos.z), range * (0.6 + 0.4 * this.lit), { strength: this.lit * 0.9, part: 0.4, seed: 0.6 });
  }

  /** Shortbow: its song lasts as long as the archer keeps moving. */
  private stay(dt: number) {
    const { vel } = this.hero;
    this.idle = Math.hypot(vel.x, vel.z) > 1 ? 0 : this.idle + dt;
    if (this.song && this.idle > LEGEND.wren.rest) { this.song = 0; this.sing(); }
    if (this.song) this.fx.embers(here(this.hero.pos.x, this.hero.pos.y + 1.1, this.hero.pos.z), dt * this.song * 5, { spread: 0.35, speed: 0.9, size: 0.8 });
  }

  /** Greatbow: the ground opens where the arrow struck. Done a moment after the blow, so blows do not nest. */
  private turn() {
    for (const at of this.ploughed.splice(0)) {
      at.y = floorAt(at.x, at.z);
      this.fx.nova(at, LEGEND.plough.range);
      this.fx.billow(at, 1.4, 8);
      for (const f of this.foes(at, LEGEND.plough.range)) this.strike(f, 'plough', LEGEND.plough.damage * this.has.plough!, 1, 4, at);
    }
  }

  private drawSuns() {
    const { life, range } = LEGEND.suns;
    this.suns = this.suns.filter((s) => this.time - s.born < life);
    for (const s of this.suns) {
      const age = this.time - s.born, k = fade(age, life), hot = Math.exp(-(this.time - s.flared) * 7), up = 1.35 * (1 - Math.exp(-age * 7));
      this.art.put(Card.Pool, here(s.at.x, s.at.y + 0.1, s.at.z), range, { strength: k * (0.8 + hot * 0.3), seed: s.born % 1 });
      this.art.put(Card.Sun, here(s.at.x, s.at.y + 0.3 + up + Math.sin(this.time * 1.6 + s.born) * 0.06, s.at.z), (0.95 + hot * 0.55) * (0.4 + 0.6 * k), { strength: k, part: hot, seed: s.born % 1 });
    }
  }

  private toll(dt: number) {
    const { hold, range, seconds, damage } = LEGEND.bell, { hero, art } = this, full = this.quiet >= hold;
    if (!hero.down) this.quiet += dt;
    if (!full && this.quiet >= hold && hero.swing < 0.02) { this.fx.embers(hero.blade(V(), V()).tip, 8, { light: 1.2, spread: 0.1 }); sounds.play('legend.bell.full'); }
    const k = Math.min(1, this.quiet / hold);
    if (k > 0.25) { const { base, tip } = hero.blade(V(), V()); art.put(Card.Line, base, 0.12 + 0.12 * k, { to: tip, strength: k * k * (full ? 0.9 + 0.2 * Math.sin(this.time * 7) : 0.45) }); }
    for (const r of this.rings) {
      const reach = (r.age += dt) / seconds, open = 1 - (1 - Math.min(1, reach)) ** 2;
      for (const f of this.foes(r.at, range * open)) if (!r.struck.has(f)) { r.struck.add(f); this.strike(f, 'bell', damage * this.has.bell!, 1.5, 10, r.at); }
      art.put(Card.Ring, here(r.at.x, r.at.y + 0.12, r.at.z), range / 0.95, { part: open, seed: 0.3 });
    }
    this.rings = this.rings.filter((r) => r.age < seconds);
  }

  private fly(dt: number) {
    const { damage, range } = LEGEND.swallows, { fight, art } = this, aim = V();
    for (let i = 0; i < this.flock; i++) { const at = this.perch(i), a = this.time * 2.6 + (i / LEGEND.swallows.most) * 6.283; art.put(Card.Swallow, at, 0.30, { to: aim.set(at.x + Math.cos(a), at.y, at.z - Math.sin(a)), turn: this.time * 15 + i * 2 }); }
    for (const s of this.flying) {
      s.left -= dt; s.wait -= dt;
      if (s.to.health.dead || !fight.fighters.has(s.to)) { const next = this.foes(s.at, range)[0]; if (next) s.to = next; else s.left = Math.min(s.left, 0.25); }
      aim.copy(s.to.pos).setY(s.to.pos.y + Math.min(1.1, s.to.height * 0.6)).sub(s.at);
      const d = aim.length();
      if (s.wait < 0) s.vel.lerp(aim.multiplyScalar(17 / Math.max(d, 0.01)), 1 - Math.exp(-(6 + (2.5 - s.left) * 9) * dt)); // turns tighter the longer it flies, so it always arrives
      s.at.addScaledVector(s.vel, dt);
      if (d < 0.45 + s.to.radius && !s.to.health.dead) { s.left = 0; this.strike(s.to, 'swallow', damage * this.has.swallows!, 0.6, 1.5); continue; }
      this.fx.embers(s.at, 26 * dt, { spread: 0.04, speed: 0.2, size: 0.7 });
      art.put(Card.Swallow, s.at, 0.36, { to: aim.copy(s.at).add(s.vel), strength: Math.min(1, s.left * 4), turn: this.time * 26 + s.wait * 20 });
    }
    this.flying = this.flying.filter((s) => s.left > 0);
  }

  private still() {
    const { hero, time } = this, { seconds, lasts, quick } = LEGEND.hush;
    if (this.slipped && hero.doing !== 'roll') {
      this.slipped = false;
      if (hero.down) return;
      this.fight.linger(seconds * this.has.hush!);
      this.slowUntil = time + lasts * this.has.hush!;
      hero.stats.set('power.hush', { more: { attackSpeed: quick, moveSpeed: quick } }); // the hero keeps most of their pace
      this.hush = Array.from({ length: 34 }, (_, i) => { const a = i * 2.4, d = 0.9 + 4.6 * Math.sqrt(i / 34); return { at: V(hero.pos.x + Math.sin(a) * d, hero.pos.y + 0.4 + ((i * 0.618) % 1) * 2.2, hero.pos.z + Math.cos(a) * d), seed: (i * 0.618) % 1 }; });
    }
    if (!this.hush.length) return;
    const left = this.slowUntil - time;
    if (left <= 0) hero.stats.set('power.hush');
    if (left < -0.5) { this.hush = []; return; }
    const age = lasts * this.has.hush! - left, drop = Math.max(0, -left);
    for (const { at, seed } of this.hush) this.art.put(Card.Leaf, here(at.x, at.y - drop * 1.8 * at.y, at.z), 0.17, { strength: Math.min(1, age * 12, (left + 0.5) * 3), seed, part: 0.5, turn: age * 0.8 + drop * 7 });
  }

  private shell() {
    const { hero, art } = this, { blows, range, damage } = LEGEND.glass;
    if (this.shards) {
      const at = this.shards;
      this.shards = null;
      sounds.play('legend.glass.burst');
      this.fx.burst(at.clone().setY(at.y + 1), new THREE.Color(1, 0.55, 0.16), 0.9, at.y);
      for (const f of this.foes(at, range)) this.strike(f, 'glass', damage * this.has.glass!, 1.2, 7, at);
    }
    if (this.glass && !hero.down) art.put(Card.Shell, here(hero.pos.x, hero.pos.y + 0.98, hero.pos.z), 1.28, { part: this.glass / blows });
  }

  private shine() {
    const { life, damage } = LEGEND.road, { art, time } = this;
    this.lamps = this.lamps.filter((l) => time - l.born < life);
    const lit = (l: Lamp) => fade(time - l.born, life), top = (l: Lamp) => V(l.at.x, l.at.y + 0.75, l.at.z);
    for (const [a, b] of this.road()) {
      const k = Math.min(lit(a), lit(b)), dx = b.at.x - a.at.x, dz = b.at.z - a.at.z, l2 = dx * dx + dz * dz || 1;
      art.put(Card.Line, top(a), 0.34, { to: top(b), strength: k, seed: a.born % 1 });
      for (const f of this.fight.fighters) {
        if (f.side !== 'enemy' || f.health.dead || (f as Fighter & { asleep?: boolean }).asleep) continue;
        const u = THREE.MathUtils.clamp(((f.pos.x - a.at.x) * dx + (f.pos.z - a.at.z) * dz) / l2, 0, 1);
        if (Math.hypot(a.at.x + dx * u - f.pos.x, a.at.z + dz * u - f.pos.z) < f.radius + 0.35) this.burn(f, 'road', damage * this.has.road!, 0.5);
      }
    }
    for (const l of this.lamps) {
      art.put(Card.Pool, here(l.at.x, l.at.y + 0.1, l.at.z), 1.1, { strength: lit(l) * 0.8, seed: l.born % 1 });
      art.put(Card.Lamp, top(l), 0.62, { strength: lit(l), seed: l.born % 1 });
    }
  }

  private shade(dt: number) {
    const { oak, hero, art, time } = this, { life, range, mend } = LEGEND.oak;
    if (!oak) return;
    const age = time - oak.born, k = fade(age, life, 0.6, 0.9), { x, y, z } = oak.at, up = 1 - (1 - Math.min(1, age / 0.6)) ** 3;
    if (age > life) { this.oak = null; return; }
    if (!hero.down && flat(oak.at, hero.pos) < range) hero.health.heal(hero.health.max * mend * this.has.oak! * dt);
    art.put(Card.Pool, here(x, y + 0.1, z), range, { strength: k, part: 1 });
    // it stands just behind where it grew, so it never hides the hero
    const foot = V(x - 0.3, y, z - 1.5), fork = V(foot.x, y + 1.9 * up, foot.z);
    art.put(Card.Line, foot, 0.30, { to: fork, strength: k * 0.7, seed: 0.1 });
    for (const [dx, dy] of [[-0.95, 1.0], [0.9, 1.15], [0.05, 1.5]]) art.put(Card.Line, fork, 0.17, { to: V(fork.x + dx * up, fork.y + dy * up, fork.z), strength: k * 0.6, seed: dx });
    for (let i = 0; i < 90; i++) {
      const h = (i * 0.618034) % 1, a = i * 2.399963, up1 = 1 - 2 * ((i + 0.5) / 90), ring = Math.sqrt(1 - up1 * up1), s = (0.72 + 0.28 * h) * up, sway = Math.sin(time * 1.7 + h * 9) * 0.05;
      const fallen = age > life - 0.9 ? (age - life + 0.9) * (1 + h) : 0;
      art.put(Card.Leaf, here(foot.x + Math.cos(a) * ring * 1.75 * s + sway, Math.max(y + 0.1, y + (2.95 + up1 * 1.05 * s) * up - fallen * fallen * 3), foot.z + Math.sin(a) * ring * 1.3 * s), 0.24 * up, { strength: k, seed: h, part: 0.75 + 0.25 * up1, turn: sway * 4 + fallen * 6 });
    }
  }

  private leaves(dt: number) {
    const { hero, art, time } = this, { damage, range } = LEGEND.leaves, moving = !hero.down && (Math.hypot(hero.vel.x, hero.vel.z) > 2.2 || hero.doing === 'roll');
    const was = this.whirl;
    this.whirl = THREE.MathUtils.clamp(this.whirl + (moving ? dt / 0.9 : -dt / 0.7), 0, 1);
    if (!this.whirl) return;
    if (was <= 0.25 && this.whirl > 0.25) sounds.play('legend.leaves.whirl');
    if (this.whirl > 0.5) for (const f of this.foes(hero.pos, range)) this.burn(f, 'leaves', damage * this.has.leaves!, 0.4);
    for (let i = 0; i < 44; i++) {
      const h = (i * 0.618034) % 1, a = i * 2.399963 - time * (5.2 + h * 1.6), d = (range - 0.45 + h * 0.6) * (0.55 + 0.45 * this.whirl);
      art.put(Card.Leaf, here(hero.pos.x + Math.sin(a) * d, hero.pos.y + 0.12 + (0.2 + h * 0.75) * this.whirl, hero.pos.z + Math.cos(a) * d), 0.14 + h * 0.08, { strength: Math.min(1, this.whirl * 2), seed: h, part: 0.3, turn: time * (7 + h * 5) });
    }
  }
}
