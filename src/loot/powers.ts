import { roleOf } from '../classes/classes';
import * as THREE from 'three';
import type { Combat, Fighter } from '../game/combat';
import { floorAt } from '../game/ground';
import { closes } from '../hero/attacks';
import type { Hero } from '../hero/hero';
import type { CombatFx } from '../world/combatfx';
import type { Gear } from './gear';
import { powerScale, SLOTS } from './items';
import { POWER, type PowerId } from './powertable';

interface Wave { at: THREE.Vector3; way: THREE.Vector3; left: number; damage: number; struck: Set<Fighter> }
interface Flame { at: THREE.Vector3; until: number; next: number; damage: number }

/** Makes worn powers happen, by listening to the fight. Every blow made here is an echo, so powers never feed themselves. */
export class Powers {
  private has: Partial<Record<PowerId, number>> = {}; // strength of each worn power
  private waves: Wave[] = [];
  private flames: Flame[] = [];
  private time = 0;
  private readyUntil = -1; private spent = false; // riposte
  private answered = -99;
  private stacks = 0; private stackUntil = 0;
  private dusk = false;
  private trailed = new THREE.Vector3();
  private scorched: Record<string, WeakMap<Fighter, number>> = { burn: new WeakMap(), lamp: new WeakMap() }; // when each foe last felt it

  /** `lamp` is the model that circles the hero. */
  constructor(private fight: Combat, private fx: CombatFx, private hero: Hero, private gear: Gear, private lamp: THREE.Object3D & { light(): void }) {
    gear.watch(() => this.read());
    this.read();
    const mine = (from: Fighter | null) => from === hero;

    fight.on('act', ({ move }) => {
      if (move === 'roll') { this.trailed.copy(hero.pos).setY(-99); if (this.has.riposte) { this.readyUntil = this.time + POWER.riposte.seconds; this.spent = false; } }
    });
    fight.on('before', ({ target, blow }) => {
      if (!mine(blow.from) || blow.echo || target.side !== 'enemy') return;
      if (this.has.riposte && this.time < this.readyUntil) {
        blow.damage *= 1 + POWER.riposte.extra * this.has.riposte;
        blow.power = Math.max(1.5, (blow.power ?? 1) * 1.3);
        this.spent = true; // everything this swing reaches counts, so it ends with the frame
      }
    });
    fight.on('hit', (h) => {
      if (h.target === hero && h.lost > 0) this.hurt();
      if (!mine(h.from) || h.echo || h.target.side !== 'enemy') return;
      if (this.has.kindling) { this.stacks = Math.min(POWER.kindling.most, this.stacks + 1); this.stackUntil = this.time + POWER.kindling.seconds; this.kindle(); }
      if (this.has.spark) {
        const next = fight.within('enemy', h.target.pos, POWER.spark.range).find((f) => f !== h.target);
        if (next) {
          fx.embers(h.at, 14, { to: next.pos.clone().setY(next.pos.y + Math.min(1.1, next.height * 0.6)), speed: 0.3, size: 0.8 });
          this.strike(next, 'spark', POWER.spark.damage * this.has.spark, 0.8);
        }
      }
    });
    fight.on('swing', ({ move, at, heading }) => {
      if ((closes(move) || roleOf(move) === 'arrive') && this.has.wave) {
        const way = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
        this.waves.push({ at: at.clone(), way, left: POWER.wave.range, damage: POWER.wave.damage * this.has.wave, struck: new Set() });
      }
      if (roleOf(move) === 'around' && this.has.gather) {
        fx.nova(hero.pos.clone(), POWER.gather.range * 0.8);
        for (const f of fight.within('enemy', hero.pos, POWER.gather.range)) {
          const d = Math.hypot(f.pos.x - hero.pos.x, f.pos.z - hero.pos.z);
          if (d > 1.8) this.strike(f, 'gale', POWER.gather.damage * this.has.gather, 0.7, -Math.min(14, d * 4.2)); // a negative push pulls
        }
      }
    });
    fight.on('death', (h) => {
      if (h.target.side !== 'enemy' || !this.has.measure) return;
      const { pos } = h.target, s = this.has.measure;
      this.later.push({ at: this.time + 0.16, run: () => { // a beat later, so a chain can be followed by eye
        fx.nova(pos.clone(), POWER.measure.range);
        for (const f of fight.within('enemy', pos, POWER.measure.range)) this.strike(f, 'burst', POWER.measure.damage * s, 1.1, 4, pos);
      } });
    });
    fight.on('revive', () => this.clear());
  }
  private later: { at: number; run: () => void }[] = [];

  private read() {
    this.has = {};
    for (const s of SLOTS) { const i = this.gear.worn[s]; if (i?.power) this.has[i.power] = powerScale(i); }
    this.lamp.visible = !!this.has.lamp;
    if (this.has.lamp) this.lamp.light();
    if (!this.has.kindling && this.stacks) { this.stacks = 0; this.kindle(); }
    if (!this.has.lastlight && this.dusk) { this.dusk = false; this.hero.stats.set('power.lastlight'); }
  }

  /** `share` is of the hero's plain damage. */
  private strike(f: Fighter, kind: string, share: number, power: number, push = 0, from?: THREE.Vector3) {
    const dir = from && f.pos.clone().sub(from).setY(0);
    this.fight.strike(f, { from: from ? null : this.hero, dir, kind, echo: true, damage: this.hero.stats.now.damage * share, power, push });
  }

  /** For things that touch a foe continuously: strikes at most once every `wait` seconds. */
  private scorch(f: Fighter, kind: 'burn' | 'lamp', share: number, wait: number, power: number) {
    if (this.time - (this.scorched[kind].get(f) ?? -99) < wait) return;
    this.scorched[kind].set(f, this.time);
    this.strike(f, kind, share, power);
  }

  private kindle() { this.hero.stats.set('power.kindling', this.stacks ? { more: { damage: POWER.kindling.each * this.stacks * (this.has.kindling ?? 0) } } : undefined); }

  private hurt() {
    const { hero, fx } = this;
    if (this.stacks) { this.stacks = 0; this.kindle(); }
    if (this.has.answer && this.time - this.answered > POWER.answer.wait && !hero.health.dead) {
      this.answered = this.time;
      const at = hero.pos.clone(), s = this.has.answer;
      this.later.push({ at: this.time + 0.05, run: () => { fx.nova(at, POWER.answer.range); for (const f of this.fight.within('enemy', at, POWER.answer.range)) this.strike(f, 'answer', POWER.answer.damage * s, 1.5, 8); } });
    }
  }

  /** Puts out everything still burning, for travel and after a fall. */
  clear() { this.waves = []; this.flames = []; this.later = []; this.readyUntil = -1; if (this.stacks) { this.stacks = 0; this.kindle(); } }

  /** `dt` is game time: 0 while the fight is held. `t` runs on. */
  update(dt: number, t: number) {
    const { hero, fx, fight } = this, now = (this.time += dt);
    if (this.spent) { this.spent = false; this.readyUntil = -1; }
    if (this.stacks && now > this.stackUntil) { this.stacks = 0; this.kindle(); }
    for (const l of this.later.filter((o) => now >= o.at)) l.run();
    this.later = this.later.filter((o) => now < o.at);

    if (this.has.lastlight) {
      const dusk = !hero.health.dead && hero.health.ratio < POWER.lastlight.below;
      if (dusk !== this.dusk) { this.dusk = dusk; const s = this.has.lastlight; hero.stats.set('power.lastlight', dusk ? { more: { attackSpeed: POWER.lastlight.speed * s }, add: { armour: POWER.lastlight.armour * s } } : undefined); }
      if (dusk) fx.embers(hero.pos.clone().setY(hero.pos.y + 0.8), 20 * dt, { spread: 0.35 });
    }
    if (this.stacks) fx.embers(hero.pos.clone().setY(hero.pos.y + 1.0), this.stacks * 5 * dt, { spread: 0.3 });
    if (now < this.readyUntil) fx.embers(hero.pos.clone().setY(hero.pos.y + 0.1), 26 * dt, { spread: 0.45, speed: 1.2 });

    if (this.has.wake && hero.doing === 'roll' && Math.hypot(hero.pos.x - this.trailed.x, hero.pos.z - this.trailed.z) + (this.trailed.y < -9 ? 9 : 0) > 0.65) {
      this.trailed.copy(hero.pos);
      this.flames.push({ at: hero.pos.clone(), until: now + POWER.wake.seconds, next: now + 0.1, damage: POWER.wake.damage * this.has.wake });
    }
    for (const f of this.flames) {
      fx.embers(f.at, 34 * dt * Math.min(1, (f.until - now) * 1.5), { spread: 0.45, speed: 1.0, size: 1.25 });
      if (now > f.next) { f.next += 0.5; fx.embers(f.at, 1, { light: 0.9 }); }
      for (const e of fight.within('enemy', f.at, 0.75)) this.scorch(e, 'burn', f.damage, 0.5, 0.3); // flames overlap, but nobody burns faster for it
    }
    this.flames = this.flames.filter((f) => now < f.until);

    for (const w of this.waves) {
      const step = Math.min(w.left, 15 * dt);
      w.at.addScaledVector(w.way, step);
      w.at.y = floorAt(w.at.x, w.at.z);
      w.left -= step;
      const side = new THREE.Vector3(-w.way.z, 0, w.way.x).multiplyScalar(1.0);
      fx.embers(w.at.clone().sub(side), 420 * dt, { to: w.at.clone().add(side), spread: 0.15, speed: 1.7, size: 1.7 });
      if (Math.random() < dt * 22) fx.embers(w.at, 0, { light: 2.2 });
      for (const f of fight.within('enemy', w.at, 1.15)) if (!w.struck.has(f)) { w.struck.add(f); this.strike(f, 'wave', w.damage, 1.2, 4); }
    }
    this.waves = this.waves.filter((w) => w.left > 0.01);

    if (this.has.lamp) {
      const a = t * 2.4, at = this.lamp.position.set(hero.pos.x + Math.sin(a) * 1.7, hero.pos.y + 1.05 + Math.sin(t * 3.1) * 0.08, hero.pos.z + Math.cos(a) * 1.7);
      this.lamp.rotation.set(Math.sin(t * 3) * 0.12, a, 0.22);
      fx.embers(at.clone().setY(at.y - 0.05), 12 * dt, { spread: 0.05, speed: 0.4, size: 0.8 });
      if (Math.floor(t * 5) !== Math.floor((t - dt) * 5)) fx.embers(at, 0, { light: 0.7 });
      for (const f of fight.within('enemy', at, 0.45)) this.scorch(f, 'lamp', POWER.lamp.damage * this.has.lamp, 0.6, 0.45);
    }
  }
}
