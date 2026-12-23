import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import { roleOf } from '../classes/classes';
import type { Combat, Fighter, Hit } from '../game/combat';
import { floorAt } from '../game/ground';
import { slow as slowFor } from '../game/slow';
import { closes } from '../hero/attacks';
import type { Hero } from '../hero/hero';
import type { CombatFx } from '../world/combatfx';
import { Art, type MakeFx } from '../world/makefx';
import type { Gear } from './gear';
import { powerScale, SLOTS } from './items';
import { MAKE, type MakePowerId } from './maketable';
import { POWERS } from './powertable';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** One shared point for places that are only passed on, so a frame full of snow makes no garbage. */
const S = V(), here = (x: number, y: number, z: number) => S.set(x, y, z);
const ahead = (heading: number) => V(Math.sin(heading), 0, Math.cos(heading));
/** Swells in over the first `a` seconds and out over the last `b`. */
const fade = (age: number, life: number, a = 0.25, b = 0.6) => Math.max(0, Math.min(1, age / a, (life - age) / b));
const share = (i: number) => (i * 0.618034) % 1;

const isAbility = (move: string) => { const role = roleOf(move); return !!role && role !== 'dodge'; };
/** A swing of the blade, as opposed to an ability or a dodge. */
const isSwing = (move: string) => !isAbility(move) && move !== 'roll';

interface Chill { until: number; blows: number; slow: number }
interface Gust { at: THREE.Vector3; way: THREE.Vector3; left: number; puff: number; struck: Set<Fighter> }
interface Drift { at: THREE.Vector3; born: number }
interface Moon { at: THREE.Vector3; way: THREE.Vector3; gone: number; back: boolean; struck: Set<Fighter>; spin: number }
interface Thrown { at: THREE.Vector3; way: THREE.Vector3; left: number; struck: Set<Fighter>; seed: number }
interface Glint { from: THREE.Vector3; to: THREE.Vector3; age: number; seed: number }

/**
 * The powers of gear made in one place. Like powers.ts and legends.ts it only listens to the fight, and all it strikes is an echo,
 * so powers never set each other off. Numbers and words are in maketable.ts.
 */
export class MakePowers {
  private has: Partial<Record<MakePowerId, number>> = {};
  private time = 0;
  private counted = -1; // moment of the last counted blow: one swing through a crowd counts once
  private later: { at: number; run: () => void }[] = [];
  private cold = new Map<Fighter, Chill>();
  private swings = 0; private twice = -1;                                   // Millblade
  private turns = 0; private spring = { left: 0, next: 0, damage: 0 };      // Mainspring
  private windUntil = -1; private gusts: Gust[] = []; private blown = -99;  // Weathervane
  private still = 0; private covered = false; private drifts: Drift[] = []; // Drift Cloak
  private moons: Moon[] = [];                                              // Moonrise
  private tided = -99; private tide: { at: THREE.Vector3; age: number; struck: Set<Fighter> } | null = null; // Moonshell
  private climb = 0; private climbed = -99; private noonUntil = -1; private beams: { at: THREE.Vector3; age: number }[] = []; // Duneblade
  private path: THREE.Vector3[] = []; private stepped = 0; private saved = -999; private turning = false; private rings: { at: THREE.Vector3; age: number }[] = []; // Hourglass
  private glints: Glint[] = []; private planted = new Map<Fighter, number>(); // Shardblade
  private grown = 0; private grew = -99; private thrown: Thrown[] = [];      // Geode Mail

  constructor(private fight: Combat, private fx: CombatFx, private hero: Hero, private gear: Gear, private art: MakeFx) {
    gear.watch(() => this.read());
    this.read();
    fight.on('act', ({ move }) => {
      if (move === 'roll') this.rolled();
      else if (isAbility(move)) this.cast();
    });
    fight.on('swing', ({ move, heading }) => this.swung(move, heading));
    fight.on('before', ({ target, blow }) => {
      if (target === hero) { this.guard(blow); return; }
      if (blow.from !== hero || blow.echo || target.side !== 'enemy') return;
      const { has } = this;
      if (has.apart && this.foes(target.pos, MAKE.apart.range).length <= 1) blow.damage *= 1 + MAKE.apart.damage * has.apart;
      if (has.daybreak && target.health.current >= target.health.max) { blow.damage *= 1 + MAKE.daybreak.damage * has.daybreak; blow.power = Math.max(1.5, blow.power ?? 1); }
      if (has.chill && this.cold.has(target)) blow.damage *= 1 + MAKE.chill.damage * has.chill;
    });
    fight.on('hit', (h) => { if (h.target === hero) this.stung(h); else this.landed(h); });
    fight.on('death', ({ target }) => {
      this.cold.delete(target);
      this.planted.delete(target);
      if (target.side !== 'enemy') return;
      if (this.has.tailwind) {
        const { pace, swing, seconds } = MAKE.tailwind;
        this.windUntil = this.time + seconds;
        hero.stats.set('power.tailwind', { more: { moveSpeed: pace * this.has.tailwind, attackSpeed: swing * this.has.tailwind } });
      }
      if (this.has.sands) { hero.hasten(MAKE.sands.seconds * this.has.sands); fx.embers(target.pos.clone().setY(target.pos.y + 0.8), 10, { to: hero.pos.clone().setY(hero.pos.y + 1), speed: 0.4, size: 0.7 }); }
    });
    fight.on('revive', () => this.clear());
  }

  private read() {
    const before = this.has;
    this.has = {};
    for (const s of SLOTS) { const i = this.gear.worn[s]; if (i?.power && POWERS[i.power].make) this.has[i.power as MakePowerId] = powerScale(i); }
    if ((Object.keys(before) as MakePowerId[]).some((p) => !this.has[p])) this.clear(); // nothing outlasts the item it came from
  }

  /** Foes within reach that are awake. Sleepers in disguise are left alone, or stray light would give them away. */
  private foes(at: THREE.Vector3, range: number) { return this.fight.within('enemy', at, range).filter((f) => !(f as Fighter & { asleep?: boolean }).asleep); }

  /** `damage` is a share of the hero's plain damage. */
  private strike(f: Fighter, kind: string, damage: number, power: number, push = 0, from?: THREE.Vector3) {
    const dir = from && f.pos.clone().sub(from).setY(0);
    this.fight.strike(f, { from: from ? null : this.hero, dir: dir && dir.lengthSq() > 1e-4 ? dir : undefined, kind, echo: true, damage: this.hero.stats.now.damage * damage, power, push });
  }
  private after(seconds: number, run: () => void) { this.later.push({ at: this.time + seconds, run }); }

  private swung(move: string, heading: number) {
    const { has, hero } = this;
    if (isSwing(move) && has.backswing && ++this.swings % MAKE.backswing.every === 0) this.twice = this.time;
    if (roleOf(move) === 'around' && has.mainspring && this.turns) {
      this.spring = { left: this.turns, next: this.time + 0.1, damage: MAKE.mainspring.damage * has.mainspring };
      this.turns = 0;
      sounds.play('puzzle.lantern', { pitch: -7 });
    }
    if (closes(move) && has.moonrise) {
      this.moons.push({ at: hero.pos.clone(), way: ahead(heading), gone: 0, back: false, struck: new Set(), spin: heading });
      sounds.play('wave', { pitch: 5, gain: -5 });
    }
  }

  private landed(h: Hit) {
    const { has, hero, fx } = this, { target } = h;
    if (h.from !== hero || h.echo || target.side !== 'enemy') return;
    if (has.chill) this.chill(target, MAKE.chill.slow * has.chill, MAKE.chill.seconds);
    if (has.thaw) {
      const c = this.chill(target, MAKE.thaw.slow, MAKE.thaw.seconds);
      if (++c.blows >= MAKE.thaw.blows) { c.blows = 0; this.after(0.06, () => this.shatter(target)); }
    }
    if (this.twice === this.time) this.after(0.17, () => {
      this.strike(target, 'backswing', MAKE.backswing.damage * (this.has.backswing ?? 0), 1.1, 2);
      fx.embers(target.pos.clone().setY(target.pos.y + 0.9), 8, { spread: 0.3 });
    });
    if (has.splinter && h.crit) {
      const near = this.foes(target.pos, MAKE.splinter.range).filter((f) => f !== target).slice(0, MAKE.splinter.most);
      for (const f of near) {
        this.glints.push({ from: h.at.clone(), to: f.pos.clone().setY(f.pos.y + Math.min(1, f.height * 0.6)), age: 0, seed: Math.random() });
        this.after(0.1, () => this.strike(f, 'splinter', MAKE.splinter.damage * (this.has.splinter ?? 0), 0.8));
      }
    }
    if (has.honeyglass) {
      const held = this.planted.get(target) ?? 0;
      if (isAbility(h.kind)) { if (held) { this.planted.delete(target); this.after(0.05, () => this.release(target.pos.clone(), held)); } }
      else if (!h.fatal) this.planted.set(target, Math.min(MAKE.honeyglass.most, held + 1));
    }
    if (has.noon && this.time < this.noonUntil) {
      this.beams.push({ at: target.pos.clone(), age: 0 });
      this.after(0.07, () => this.strike(target, 'noon', MAKE.noon.damage * (this.has.noon ?? 0), 0.7));
    }
    if (this.counted === this.time) return;
    this.counted = this.time;
    if (has.mainspring && isSwing(h.kind)) this.turns = Math.min(MAKE.mainspring.most, this.turns + 1);
    if (has.noon && this.time >= this.noonUntil) {
      this.climbed = this.time;
      if (++this.climb >= MAKE.noon.blows) { this.climb = 0; this.noonUntil = this.time + MAKE.noon.seconds; sounds.play('puzzle.solved', { gain: -4 }); fx.embers(hero.pos.clone().setY(hero.pos.y + 1), 24, { spread: 0.6, speed: 1.4, light: 2 }); }
    }
  }

  private chill(f: Fighter, share: number, seconds: number) {
    const c = this.cold.get(f) ?? { until: 0, blows: 0, slow: 0 };
    c.until = this.time + seconds;
    if (!f.health.dead) this.cold.set(f, c);
    c.slow = Math.max(c.slow, share);
    slowFor(f, 'chill', c.slow);
    return c;
  }

  /** The ice on `target` breaks. Those around it take less, or a crowd frozen together would strike itself many times over. */
  private shatter(target: Fighter) {
    const { range, damage, others, slow, seconds } = MAKE.thaw, at = target.pos.clone();
    sounds.play('break.arcane', { at, pitch: 3 });
    this.fx.burst(at.clone().setY(at.y + 0.9), new THREE.Color(0.95, 0.95, 1), 1, at.y);
    for (let i = 0; i < 12; i++) { const a = i * 2.4, d = range * (0.6 + 0.4 * share(i)); this.glints.push({ from: at.clone().setY(at.y + 0.8), to: V(at.x + Math.sin(a) * d, at.y + 0.2 + share(i * 3), at.z + Math.cos(a) * d), age: -0.02 * (i % 3), seed: -1 - share(i) }); }
    for (const f of this.foes(at, range)) { this.strike(f, 'thaw', (f === target ? damage : others) * (this.has.thaw ?? 0), 1.3, 5, f === target ? undefined : at); this.chill(f, slow, seconds); }
  }

  /** Splinters held in a foe break out together. */
  private release(at: THREE.Vector3, count: number) {
    const { range, damage } = MAKE.honeyglass;
    sounds.play('break.arcane', { at, pitch: 7 });
    this.fx.burst(at.clone().setY(at.y + 0.9), new THREE.Color(1, 0.62, 0.18), 0.6 + count * 0.12, at.y);
    for (let i = 0; i < count * 3; i++) { const a = i * 2.4, d = range * (0.6 + 0.4 * share(i)); this.glints.push({ from: at.clone().setY(at.y + 0.9), to: V(at.x + Math.sin(a) * d, at.y + 0.3 + share(i * 3), at.z + Math.cos(a) * d), age: 0, seed: share(i) }); }
    for (const f of this.foes(at, range)) this.strike(f, 'honeyglass', damage * count * (this.has.honeyglass ?? 0), 1.3, 3, at);
  }

  private rolled() {
    const { has, hero, time } = this;
    this.still = 0;
    if (has.fairwind && time - this.blown > MAKE.fairwind.wait) {
      this.blown = time;
      this.gusts.push({ at: hero.pos.clone(), way: ahead(hero.heading), left: MAKE.fairwind.range, puff: 0, struck: new Set() });
      sounds.play('wave', { pitch: -3, gain: -6 });
    }
    if (has.firstsnow && this.drifts.length < MAKE.firstsnow.most) this.drifts.push({ at: hero.pos.clone(), born: time });
  }

  /** The hero begins an ability. */
  private cast() {
    const { has, hero, time } = this;
    if (has.ebb) hero.health.heal(hero.health.max * MAKE.ebb.mend * has.ebb);
    if (has.tide && time - this.tided > MAKE.tide.wait) { this.tided = time; this.after(0.15, () => { this.tide = { at: hero.pos.clone(), age: 0, struck: new Set() }; }); sounds.play('wave', { pitch: -7 }); }
    if (has.geode && this.grown) {
      const n = this.grown * MAKE.geode.shards, from = hero.pos.clone();
      for (let i = 0; i < n; i++) this.thrown.push({ at: from.clone(), way: ahead(hero.heading + (i / n) * 6.283), left: MAKE.geode.range, struck: new Set(), seed: share(i) });
      this.grown = 0;
      this.harden();
      sounds.play('break.arcane', { pitch: 5 });
    }
  }
  private harden() { this.hero.stats.set('power.geode', this.grown ? { add: { armour: this.grown * MAKE.geode.armour * (this.has.geode ?? 0) } } : undefined); }

  /** A blow is about to meet the hero. */
  private guard(blow: { damage: number; push?: number; power?: number; kind: string }) {
    const { has, hero, fx } = this;
    if (blow.damage <= 0) return;
    if (this.covered && blow.kind !== 'mist') {
      blow.damage *= 1 - Math.min(0.8, MAKE.drift.guard * (has.drift ?? 0));
      this.covered = false;
      this.still = -MAKE.drift.wait;
      fx.burst(hero.pos.clone().setY(hero.pos.y + 1), new THREE.Color(0.95, 0.95, 1), 0.5, hero.pos.y);
    }
    if (has.turned && this.time - this.saved > MAKE.turned.wait && (blow.damage * 100) / (100 + hero.armour) >= hero.health.current) {
      blow.damage = 0; blow.push = 0; blow.power = 0.3;
      this.saved = this.time;
      this.turning = true; // carried out on the next update, once this blow is done with
    }
  }

  /** A blow reached the hero. */
  private stung(h: Hit) {
    const { has, time } = this;
    if (h.lost <= 0 || h.fatal || h.kind === 'mist') return;
    const { from } = h;
    if (has.facet && from?.side === 'enemy') this.after(0.05, () => { this.strike(from, 'facet', MAKE.facet.damage * (this.has.facet ?? 0), 0.9); });
    if (has.geode && this.grown < MAKE.geode.most && time - this.grew > 0.3) { this.grew = time; this.grown++; this.harden(); }
  }

  /** Puts everything out, for travel, after a fall and when an item comes off. The hourglass stays spent. */
  clear() {
    const { stats } = this.hero;
    for (const f of this.cold.keys()) slowFor(f, 'chill', 0);
    this.cold.clear(); this.planted.clear();
    this.later = []; this.gusts = []; this.drifts = []; this.moons = []; this.beams = []; this.path = []; this.rings = []; this.glints = []; this.thrown = [];
    this.swings = this.turns = this.climb = this.still = this.grown = this.spring.left = 0;
    this.noonUntil = this.windUntil = this.twice = -1;
    this.covered = this.turning = false;
    this.tide = null;
    stats.set('power.tailwind'); stats.set('power.geode');
    this.art.begin(); this.art.end();
  }

  /** `dt` is game time: 0 while the fight is held. */
  update(dt: number) {
    const { has, art, hero } = this, now = (this.time += dt);
    for (const l of this.later.filter((o) => now >= o.at)) l.run();
    this.later = this.later.filter((o) => now < o.at);
    if (this.windUntil > 0 && now > this.windUntil) { this.windUntil = -1; hero.stats.set('power.tailwind'); }
    art.begin();
    this.freeze();
    if (this.windUntil > 0) this.leaves(hero.pos, 5, 0.75, this.windUntil - now);
    if (has.mainspring) this.wind();
    if (has.fairwind) this.blow(dt);
    if (has.drift) this.settle(dt);
    if (has.firstsnow) this.pile();
    if (has.moonrise) this.sail(dt);
    if (this.tide) this.roll(dt);
    if (has.noon) this.shine(dt);
    if (has.turned) this.remember(dt);
    if (has.honeyglass) this.hold();
    if (has.geode) this.scatter(dt);
    this.sparkle(dt);
    art.end();
  }

  private freeze() {
    for (const [f, c] of this.cold) {
      if (this.time > c.until || f.health.dead || !this.fight.fighters.has(f)) { slowFor(f, 'chill', 0); this.cold.delete(f); continue; }
      const k = Math.min(1, (c.until - this.time) * 2);
      for (let i = 0; i < 5; i++) { // a few flakes that sink around it
        const h = (share(i + 1) + this.time * 0.35) % 1, a = i * 2.4 + this.time * 0.6;
        this.art.put(Art.Flake, here(f.pos.x + Math.sin(a) * (f.radius + 0.18), f.pos.y + f.height * (1.05 - h), f.pos.z + Math.cos(a) * (f.radius + 0.18)), 0.11, { strength: k * Math.min(1, h * 6, (1 - h) * 6), turn: a });
      }
      this.art.put(Art.Drift, here(f.pos.x, f.pos.y + 0.05, f.pos.z), f.radius + 0.45, { strength: k * 0.7, part: 0.4 + 0.2 * c.blows, seed: share(Math.round(f.radius * 100)) });
    }
  }

  private leaves(at: THREE.Vector3, count: number, size: number, left: number) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.4 - this.time * 6, d = size * (0.7 + 0.5 * share(i));
      this.art.put(Art.Leaf, here(at.x + Math.sin(a) * d, at.y + 0.25 + 1.1 * share(i * 2 + 1), at.z + Math.cos(a) * d), 0.15, { strength: Math.min(1, left * 2), seed: share(i), turn: this.time * 7 + i });
    }
  }

  private wind() {
    const { spring, hero, art, time } = this, { range, beat, most } = MAKE.mainspring;
    if (this.turns && !hero.down) art.put(Art.Cog, here(hero.pos.x, hero.pos.y + 2.15, hero.pos.z), 0.16 + 0.03 * this.turns, { strength: 0.45 + 0.55 * (this.turns / most), turn: this.turns * 0.55 + time * 0.3 });
    if (!spring.left) return;
    if (time > spring.next) {
      spring.left--;
      spring.next = time + beat;
      this.fx.nova(hero.pos.clone(), range * 0.7);
      for (const f of this.foes(hero.pos, range * hero.stats.now.reach)) this.strike(f, 'spring', spring.damage, 0.45, 1);
    }
    art.put(Art.Cog, here(hero.pos.x, hero.pos.y + 1, hero.pos.z), 1.5, { strength: 0.8, turn: -time * 16 });
  }

  private blow(dt: number) {
    const { wide, speed, damage } = MAKE.fairwind;
    for (const g of this.gusts) {
      const step = Math.min(g.left, speed * dt);
      g.at.addScaledVector(g.way, step);
      g.at.y = floorAt(g.at.x, g.at.z);
      g.left -= step;
      for (const f of this.foes(g.at, wide)) if (!g.struck.has(f)) { g.struck.add(f); this.strike(f, 'gust', damage * this.has.fairwind!, 1, 13, g.at.clone().addScaledVector(g.way, -3)); }
      if ((g.puff -= dt) < 0) { g.puff = 0.07; this.fx.billow(g.at.clone(), wide * 0.6, 5); } // dust off the ground, so the gust reads before its leaves do
      for (let i = 0; i < 34; i++) {
        const back = share(i) * 2.6, side = Math.sin(i * 2.4 + this.time * 9) * wide * (0.35 + 0.65 * share(i * 3)), k = Math.min(1, g.left, (2.8 - back));
        this.art.put(Art.Leaf, here(g.at.x - g.way.x * back + g.way.z * side, g.at.y + 0.2 + 1.2 * share(i * 5 + 2), g.at.z - g.way.z * back - g.way.x * side), 0.24, { strength: k, seed: share(i), turn: this.time * 9 + i });
      }
    }
    this.gusts = this.gusts.filter((g) => g.left > 0.01);
  }

  private settle(dt: number) {
    const { hero } = this, { still } = MAKE.drift;
    if (hero.doing === 'roll' || hero.down || Math.hypot(hero.vel.x, hero.vel.z) > 0.8) this.still = Math.min(this.still, 0);
    else this.still += dt;
    if (this.still < 0) this.still = Math.min(0, this.still + dt);
    if (this.still >= still) this.covered = true;
    const k = this.covered ? 1 : Math.max(0, this.still / still);
    if (!k || hero.down) return;
    this.art.put(Art.Drift, here(hero.pos.x, hero.pos.y + 0.05, hero.pos.z), 0.95, { strength: k, part: 0.75 * k, seed: 0.3 });
    if (this.covered) for (let i = 0; i < 9; i++) {
      const h = (share(i + 1) + this.time * 0.22) % 1, a = i * 2.4 + this.time * 0.4;
      this.art.put(Art.Flake, here(hero.pos.x + Math.sin(a) * 0.62, hero.pos.y + 2 - h * 2, hero.pos.z + Math.cos(a) * 0.62), 0.10, { strength: Math.min(1, h * 6, (1 - h) * 6), turn: a });
    }
  }

  private pile() {
    const { life, range, slow, damage, burst } = MAKE.firstsnow, s = this.has.firstsnow!;
    for (const d of this.drifts) {
      const age = this.time - d.born, near = this.foes(d.at, range);
      if (age > life) {
        sounds.play('break.arcane', { at: d.at, pitch: -5 });
        this.fx.burst(d.at.clone().setY(d.at.y + 0.6), new THREE.Color(0.95, 0.95, 1), 1.1, d.at.y);
        this.fx.billow(d.at, burst * 0.7, 12);
        for (const f of this.foes(d.at, burst)) this.strike(f, 'snow', damage * s, 1.4, 6, d.at);
        continue;
      }
      for (const f of near) this.chill(f, slow, 0.3);
      const deep = Math.min(1, age * 3) * (1 + 0.12 * Math.max(0, age - life + 0.6) / 0.6); // swells before it bursts
      this.art.put(Art.Drift, here(d.at.x, d.at.y + 0.07, d.at.z), range * 1.12 * deep, { strength: Math.min(1, age * 4), part: 1, seed: share(Math.round(d.born * 10)) });
      for (let i = 0; i < 10; i++) { const h = (share(i + 1) + this.time * 0.3) % 1, a = i * 2.4; this.art.put(Art.Flake, here(d.at.x + Math.sin(a) * range * share(i * 3), d.at.y + 1.6 * (1 - h), d.at.z + Math.cos(a) * range * share(i * 3)), 0.10, { strength: Math.min(1, h * 6, (1 - h) * 6), turn: a + this.time }); }
    }
    this.drifts = this.drifts.filter((d) => this.time - d.born <= life);
  }

  private sail(dt: number) {
    const { hero } = this, { range, wide, speed, damage } = MAKE.moonrise;
    for (const m of this.moons) {
      const out = m.gone / range, v = speed * (m.back ? 1.05 : Math.max(0.25, 1 - out * out)) * dt; // hangs for a moment before it turns
      if (!m.back) { m.at.addScaledVector(m.way, v); if ((m.gone += v) >= range * 0.98) { m.back = true; m.struck.clear(); } }
      else { m.way.subVectors(hero.pos, m.at).setY(0); if (m.way.length() < 0.5) { m.gone = -1; continue; } m.at.addScaledVector(m.way.normalize(), v); }
      m.at.y = floorAt(m.at.x, m.at.z);
      m.spin += dt * 11;
      for (const f of this.foes(m.at, wide)) if (!m.struck.has(f)) { m.struck.add(f); this.strike(f, 'moon', damage * this.has.moonrise!, 0.8, 1); }
      this.art.put(Art.Crescent, here(m.at.x, m.at.y + 0.85, m.at.z), wide, { turn: m.spin, seed: share(Math.round(m.way.x * 50) + 60) });
      this.fx.embers(m.at.clone().setY(m.at.y + 0.85), 14 * dt, { spread: 0.7, speed: 0.4, size: 0.7 });
    }
    this.moons = this.moons.filter((m) => m.gone >= 0);
  }

  private roll(dt: number) {
    const t = this.tide!, { range, seconds, damage, mend } = MAKE.tide, { hero } = this;
    t.age += dt;
    const k = Math.min(1, t.age / seconds), R = range * (1 - (1 - k) ** 2);
    for (const f of this.foes(t.at, R)) if (!t.struck.has(f)) {
      t.struck.add(f);
      this.strike(f, 'tide', damage * (this.has.tide ?? 0), 1.2, 9, t.at);
      if (!hero.down) hero.health.heal(hero.health.max * mend * (this.has.tide ?? 0));
    }
    this.art.put(Art.Tide, here(t.at.x, t.at.y + 0.12, t.at.z), range * 1.06, { part: 1 - (1 - k) ** 2, strength: Math.min(1, (seconds + 0.25 - t.age) * 5), seed: share(Math.round(this.tided * 7)) });
    if (t.age > seconds + 0.25) this.tide = null;
  }

  private shine(dt: number) {
    const { hero, time, art } = this, { blows, seconds, cools } = MAKE.noon, high = time < this.noonUntil;
    if (this.climb && time - this.climbed > cools) this.climb = 0;
    if (!hero.down && (high || this.climb)) {
      const p = high ? 1 : this.climb / blows, k = high ? fade(time - this.noonUntil + seconds, seconds, 0.2, 0.5) : 0.75;
      art.put(Art.Sun, here(hero.pos.x, hero.pos.y + 2.15 + 0.45 * p, hero.pos.z), 0.42 + 0.30 * (high ? 1 : 0), { part: p, strength: k });
    }
    for (const b of this.beams) {
      b.age += dt;
      const k = fade(b.age, 0.32, 0.05, 0.22);
      art.put(Art.Beam, V(b.at.x + 1.6, b.at.y + 6, b.at.z - 1.2), 0.5, { to: b.at, strength: k, seed: share(Math.round(b.at.x * 9) + 200) });
    }
    this.beams = this.beams.filter((b) => b.age < 0.32);
  }

  private remember(dt: number) {
    const { hero, path, time } = this, { back, health } = MAKE.turned, EVERY = 0.25;
    if (this.turning) {
      this.turning = false;
      const to = path[0] ?? hero.pos.clone();
      this.rings.push({ at: hero.pos.clone(), age: 0 }, { at: to.clone(), age: -0.1 });
      hero.place(to.x, to.z, hero.heading); // also makes every ability ready
      hero.health.current = hero.health.max * Math.min(0.9, health * this.has.turned!);
      this.fight.linger(0.5);
      sounds.play('puzzle.bell', { pitch: 5 });
      this.path = [];
    } else if (time - this.stepped >= EVERY && !hero.down) {
      this.stepped = time;
      path.push(hero.pos.clone());
      if (path.length > back / EVERY) path.shift();
    }
    for (const r of this.rings) {
      r.age += dt;
      const k = Math.max(0, r.age) / 0.9;
      if (k < 1 && k > 0) {
        this.art.put(Art.Cog, here(r.at.x, r.at.y + 1.1, r.at.z), 1.3, { strength: 1 - k, turn: -k * 5 });
        for (let i = 0; i < 20; i++) { const a = i * 2.4 + k * 4; this.art.put(Art.Shard, here(r.at.x + Math.sin(a) * (0.4 + share(i)), r.at.y + 2.2 * ((share(i * 3) + k) % 1), r.at.z + Math.cos(a) * (0.4 + share(i))), 0.10, { strength: 1 - k, seed: share(i) }); }
      }
    }
    this.rings = this.rings.filter((r) => r.age < 0.9);
  }

  private hold() {
    for (const [f, n] of this.planted) {
      if (f.health.dead || !this.fight.fighters.has(f)) { this.planted.delete(f); continue; }
      for (let i = 0; i < n; i++) { const a = i * 2.4 + 0.5, lean = Math.sin(a) * 0.9; this.art.put(Art.Shard, here(f.pos.x + Math.sin(a) * f.radius * 0.9, f.pos.y + f.height * (0.45 + 0.4 * share(i + 1)), f.pos.z + Math.cos(a) * f.radius * 0.6 + 0.1), 0.32, { turn: -lean, seed: share(i), near: f.radius + 0.5 }); }
    }
  }

  private scatter(dt: number) {
    const { hero, art } = this, { speed, damage, each } = MAKE.geode, side = ahead(hero.heading + Math.PI / 2);
    if (!hero.down) for (let i = 0; i < this.grown * 2; i++) {
      const s = i % 2 ? 1 : -1, k = Math.floor(i / 2);
      art.put(Art.Shard, here(hero.pos.x + side.x * s * (0.42 + 0.10 * k), hero.pos.y + 1.62 + 0.10 * (k % 2), hero.pos.z + side.z * s * (0.42 + 0.10 * k)), 0.26, { turn: -s * (0.35 + 0.3 * k) * side.x, seed: share(i) });
    }
    if (!this.thrown.length) return;
    const count = this.volley;
    for (const p of this.thrown) {
      const step = Math.min(p.left, speed * dt);
      p.at.addScaledVector(p.way, step);
      p.at.y = floorAt(p.at.x, p.at.z);
      p.left -= step;
      for (const f of this.foes(p.at, 0.35)) if (!p.struck.has(f)) { p.struck.add(f); const n = count.get(f) ?? 0; if (n < each) { count.set(f, n + 1); this.strike(f, 'geode', damage * this.has.geode!, 1, 2); } }
      const a = Math.atan2(p.way.x, -p.way.z * 0.7);
      art.put(Art.Shard, here(p.at.x, p.at.y + 0.9, p.at.z), 0.38, { turn: -a, strength: Math.min(1, p.left * 1.5), seed: p.seed });
    }
    this.thrown = this.thrown.filter((p) => p.left > 0.01);
    if (!this.thrown.length) count.clear();
  }
  private volley = new Map<Fighter, number>(); // how many shards of this throw each foe has met

  /** Splinters in the air: honey-coloured ones by seed, ice for seeds below zero. */
  private sparkle(dt: number) {
    for (const g of this.glints) {
      g.age += dt;
      const k = g.age / 0.32;
      if (k < 0 || k > 1) continue;
      const e = 1 - (1 - k) ** 2, a = Math.atan2(g.to.x - g.from.x, -(g.to.z - g.from.z) * 0.7);
      S.lerpVectors(g.from, g.to, e).y += Math.sin(k * 3.14) * 0.35;
      this.art.put(g.seed < 0 ? Art.Flake : Art.Shard, S, g.seed < 0 ? 0.24 : 0.22, { turn: g.seed < 0 ? k * 5 : -a, strength: Math.min(1, (1 - k) * 3), seed: Math.abs(g.seed) });
    }
    this.glints = this.glints.filter((g) => g.age < 0.32);
  }
}
