import * as THREE from 'three';
import type { Combat, Fighter } from '../game/combat';
import { glide } from '../game/ground';
import type { Pipeline } from '../render/pipeline';
import { ATTACKS, type Attack } from './attacks';
import { GroundFire, SwirlRing } from './formfx';
import type { EmberWave } from './effects';
import type { Forms } from './forms';
import type { Hero } from './hero';
import { MOVES, type Move } from './moves';
import { AT, sample, SIZE } from './pose';

/** Every number the forms use. Damage is a share of the plain ability's own unless noted. */
export const FORM = {
  gather: { reach: 5.5, speed: 11 },
  unbroken: { turns: 4, damage: 0.75, pace: 0.85 },
  hearth: { radius: 2.6, seconds: 4, every: 0.5, damage: 0.28 /* of a sword blow, each time */ },
  twice: { within: 3, first: 0.8, second: 1.15 },
  fan: { spread: 0.38, damage: 0.9 },
  homing: { damage: 0.9 },
  wake: { reach: 0.9, damage: 1.2 /* of a sword blow */ },
  escape: { seconds: 3 },
};
const WAKE: Attack = { damage: FORM.wake.damage, reach: FORM.wake.reach, ahead: 0, arc: Math.PI, push: 1.5, power: 1.2 };

/** The part of the spin that can repeat: `to` shows the same pose as `from`, one turn later. It holds one blow. */
const TURN = (() => {
  const pose = new Float64Array(SIZE), spin = (t: number) => sample(MOVES.whirl, t, pose)[AT.spin], from = 0.27, goal = spin(from) + Math.PI * 2;
  let to = from;
  while (spin(to) < goal) to += 0.0005;
  return { from, to };
})();

/** What the hero lends to the forms. */
interface Reins {
  cut(move: Move, target: Fighter, how: Attack): void;
  /** Takes seconds off the wait for every ability. */
  hasten(seconds: number): void;
}

interface Blaze { at: THREE.Vector3; until: number; next: number }

/** Plays the forms the player chose: what each ability does beyond its plain self. The hero calls in at the right moments. */
export class FormPlay {
  readonly group = new THREE.Group();
  readonly fire: GroundFire;
  private ring: SwirlRing;
  private turns = 0; // of the spin, still to add
  private again = -99; private second = false; // until when a second leap may follow, and whether this is it
  private rolled = new Set<Fighter>(); private lit = new THREE.Vector3(); private escaped = false;
  private blazes: Blaze[] = [];
  private clock = 0;

  constructor(pipe: Pipeline, private hero: Hero, private combat: Combat, private forms: Forms, private reins: Reins) {
    this.fire = new GroundFire(pipe);
    this.ring = new SwirlRing(pipe);
    this.group.add(this.ring.mesh, this.fire.group);
    combat.on('evade', ({ target, blow }) => {
      if (target !== hero || hero.doing !== 'roll' || this.escaped || (blow.power ?? 1) < 0.5 || !forms.has('escape')) return; // standing mist does not count as a blow
      this.escaped = true;
      reins.hasten(FORM.escape.seconds);
      combat.linger(0.35);
      this.ring.start('flare', 3.2, 0.6);
    });
  }

  /** A second leap is still to be had. */
  get encore() { return this.clock < this.again; }
  /** Share of walking speed while spinning. */
  get pace() { return this.forms.has('unbroken') ? FORM.unbroken.pace : 0.6; }
  /** The spin is in its added turns, which go where the hero walks and nowhere by themselves. */
  get turning() { return this.turns > 0; }

  begin(move: Move) {
    const { forms, hero } = this;
    if (this.turns) this.ring.stop(); // broken off
    this.turns = 0;
    if (move === 'whirl') {
      const { attackSpeed, reach } = hero.stats.now;
      if (forms.has('gather')) this.ring.start('in', FORM.gather.reach * reach, 0.62 / attackSpeed);
      if (forms.has('unbroken')) { this.turns = FORM.unbroken.turns; this.ring.start('wheel', 3.0 * reach, 1.5 / attackSpeed); }
    }
    if (move === 'leap') {
      this.second = this.encore;
      this.again = !this.second && forms.has('twice') ? this.clock + FORM.twice.within : -99;
    }
    if (move === 'roll') { this.rolled.clear(); this.lit.set(0, 1e6, 0); this.escaped = false; }
  }

  /** Winds the spin back by one turn when it should go on. Returns how far, in clip seconds. */
  rewind(move: Move | null, at: number) {
    if (move !== 'whirl' || !this.turns || at < TURN.to) return 0;
    this.turns--;
    return TURN.to - TURN.from;
  }
  static readonly from = TURN.from;

  /** The attack as its form makes it. */
  shape(move: Move): Attack {
    const A = ATTACKS[move]!, { forms } = this;
    if (move === 'whirl' && forms.has('gather')) return { ...A, push: 0 };
    if (move === 'whirl' && forms.has('unbroken')) return { ...A, damage: A.damage * FORM.unbroken.damage, push: 1 };
    if (move === 'leap' && this.second) return { ...A, damage: A.damage * FORM.twice.second, power: 2.3 };
    if (move === 'leap' && forms.has('twice')) return { ...A, damage: A.damage * FORM.twice.first };
    if (move === 'wave' && forms.has('fan')) return { ...A, damage: A.damage * FORM.fan.damage };
    if (move === 'wave' && forms.has('homing')) return { ...A, damage: A.damage * FORM.homing.damage };
    return A;
  }

  send(waves: EmberWave, reach: number) {
    const { pos, heading } = this.hero, met = new Set<unknown>(); // shared, so standing close does not mean being burnt three times
    for (const side of this.forms.has('fan') ? [-1, 0, 1] : [0]) waves.send(pos, heading + side * FORM.fan.spread, reach, met, this.forms.has('homing'));
  }

  /** The leap came down at `at`. Returns how large the burst should be. */
  landed(at: THREE.Vector3, t: number) {
    if (this.forms.has('hearth')) {
      const { radius, seconds, every } = FORM.hearth;
      this.fire.light(at.x, at.z, radius, seconds, t);
      this.blazes.push({ at: at.clone(), until: this.clock + seconds * 0.9, next: this.clock + every });
    }
    return this.second ? 1.4 : 1;
  }

  update(dt: number, t: number) {
    const { hero, combat, forms } = this;
    this.clock += dt;
    if (hero.doing === 'whirl' && forms.has('gather') && hero.moveAge < 0.52) {
      const reach = FORM.gather.reach * hero.stats.now.reach;
      for (const f of combat.within('enemy', hero.pos, reach)) {
        const x = hero.pos.x - f.pos.x, z = hero.pos.z - f.pos.z, d = Math.hypot(x, z), left = d - hero.radius - f.radius - 0.5;
        if (left <= 0 || f.weight === Infinity) continue;
        const step = Math.min(left, (FORM.gather.speed / Math.max(1, f.weight)) * dt);
        glide(f.pos, (x / d) * step, (z / d) * step, f.radius * 0.8);
      }
    }
    if (hero.doing === 'roll' && forms.has('wake') && hero.moveAge < 0.46) {
      if (Math.hypot(hero.pos.x - this.lit.x, hero.pos.z - this.lit.z) + Math.abs(hero.pos.y - this.lit.y) > 0.55) { this.lit.copy(hero.pos); this.fire.light(hero.pos.x, hero.pos.z, 0.6, 1.5, t); }
      for (const side of ['enemy', 'prop'] as const) for (const f of combat.within(side, hero.pos, WAKE.reach)) if (!this.rolled.has(f)) { this.rolled.add(f); this.reins.cut('roll', f, WAKE); }
    }
    this.blazes = this.blazes.filter((b) => b.until > this.clock);
    for (const b of this.blazes) if (this.clock >= b.next) {
      b.next += FORM.hearth.every;
      for (const f of combat.within('enemy', b.at, FORM.hearth.radius)) combat.strike(f, { from: hero, kind: 'leap', damage: hero.stats.now.damage * FORM.hearth.damage, power: 0.4, echo: true, lingering: true, dir: new THREE.Vector3(0, 1, 0) });
    }
    this.ring.update(dt, hero.pos);
    this.fire.update(t);
  }

  /** Marks a newly earned choice around the hero. */
  flare() { this.ring.start('flare', 4, 1); }

  clear() { this.turns = 0; this.again = -99; this.second = false; this.blazes = []; this.ring.clear(); this.fire.clear(); }
}
