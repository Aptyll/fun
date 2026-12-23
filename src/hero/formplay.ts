import * as THREE from 'three';
import type { Combat, Fighter } from '../game/combat';
import type { Pipeline } from '../render/pipeline';
import { ATTACKS, type Attack } from './attacks';
import { AbilityFx } from './abilityfx';
import { GroundFire } from './formfx';
import type { EmberWave } from './effects';
import type { Forms } from './forms';
import type { Hero } from './hero';
import { MOVES, type Move } from './moves';
import { AT, sample, SIZE } from './pose';
import { TONE } from './tones';

/** Every number the forms use. Damage is a share of the plain ability's own unless noted. */
export const FORM = {
  sweep: { reach: 1.7, damage: 0.9, push: 10 },
  unbroken: { turns: 4, damage: 0.75, pace: 0.85 },
  hearth: { radius: 2.6, seconds: 4, every: 0.5, damage: 0.28 /* of a sword blow, each time */ },
  twice: { within: 3, first: 0.8, second: 1.15 },
  fan: { spread: 0.38, damage: 0.9 },
  homing: { damage: 0.9 },
  mend: { share: 0.12 /* of full health, each time */, most: 2 },
  carry: { seconds: 1.3, pace: 0.7, damage: 0.8 },
  shower: { stars: 6, over: 1.1, spread: 3.4, size: 0.62, damage: 0.36 },
  draw: { range: 5.5, tug: 0.05 /* of a sword blow */, damage: 0.85 },
  charge: { reach: 0.9, damage: 0.7 /* of a sword blow */, push: 8 },
  escape: { seconds: 3 },
};
const CHARGE: Attack = { damage: FORM.charge.damage, reach: FORM.charge.reach, ahead: 0, arc: Math.PI, push: FORM.charge.push, power: 1.5 };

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
  /** What the player sees of it all. */
  readonly show: AbilityFx;
  private turns = 0; // of the spin, still to add
  private again = -99; private second = false; // until when a second leap may follow, and whether this is it
  private rolled = new Set<Fighter>(); private escaped = false;
  private blazes: Blaze[] = [];
  private clock = 0;

  constructor(pipe: Pipeline, private hero: Hero, private combat: Combat, private forms: Forms, private reins: Reins) {
    this.fire = new GroundFire(pipe);
    this.show = new AbilityFx(pipe, hero, combat.fx, forms);
    this.group.add(this.show.group, this.fire.group);
    combat.on('evade', ({ target, blow }) => {
      if (target !== hero || hero.doing !== 'roll' || this.escaped || (blow.power ?? 1) < 0.5 || !forms.has('escape')) return; // standing mist does not count as a blow
      this.escaped = true;
      reins.hasten(FORM.escape.seconds);
      combat.linger(0.35);
      this.show.escaped();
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
    if (this.turns) this.show.endSpin(); // broken off
    this.turns = 0;
    if (move === 'whirl') {
      const { attackSpeed, reach } = hero.stats.now;
      if (forms.has('unbroken')) this.turns = FORM.unbroken.turns;
      this.show.spin(this.shape('whirl').reach * reach, 0.7 / attackSpeed, 1.5 / attackSpeed);
    }
    if (move === 'leap') {
      this.second = this.encore;
      this.again = !this.second && forms.has('twice') ? this.clock + FORM.twice.within : -99;
      this.show.jump(this.second);
    }
    if (move === 'roll') { this.rolled.clear(); this.escaped = false; this.show.roll(); }
  }

  /** Winds the spin back by one turn when it should go on. Returns how far, in clip seconds. */
  rewind(move: Move | null, at: number) {
    if (move !== 'whirl' || !this.turns || at < TURN.to) return 0;
    this.turns--;
    return TURN.to - TURN.from;
  }
  static readonly from = TURN.from;

  /** The attack as its form makes it. With both forms, each does its part. */
  shape(move: Move): Attack {
    const A = { ...ATTACKS[move]! }, { forms } = this;
    if (move === 'whirl' && forms.has('sweep')) { A.reach *= FORM.sweep.reach; A.damage *= FORM.sweep.damage; A.push = FORM.sweep.push; A.power = 1.5; }
    if (move === 'whirl' && forms.has('unbroken')) { A.damage *= FORM.unbroken.damage; A.push = 1; if (forms.has('sweep')) A.power = 1.25; } // thrown back at the first turn, they would be out of reach for the others
    if (move === 'leap' && this.second) { A.damage *= FORM.twice.second; A.power = 2.3; }
    else if (move === 'leap' && forms.has('twice')) A.damage *= FORM.twice.first;
    if (move === 'wave' && forms.has('fan')) A.damage *= FORM.fan.damage;
    if (move === 'wave' && forms.has('homing')) A.damage *= FORM.homing.damage;
    return A;
  }

  /** The blow of `move` lands, reaching this far. */
  struck(move: Move, reach: number) { if (move === 'whirl') this.show.spun(reach, !this.turns); }

  send(waves: EmberWave, reach: number) {
    const { pos, heading } = this.hero, { forms } = this, met = new Set<unknown>(); // shared, so standing close does not mean being burnt three times
    for (const side of this.forms.has('fan') ? [-1, 0, 1] : [0]) waves.send(pos, heading + side * FORM.fan.spread, reach, met, forms.has('homing'), this.show.waveTone, forms.lit('ahead'));
  }

  /** The leap came down at `at`. Returns how large the burst should be, and its colour. */
  landed(at: THREE.Vector3, t: number) {
    if (this.forms.has('hearth')) {
      const { radius, seconds, every } = FORM.hearth;
      this.fire.light(at.x, at.z, radius, seconds, t, 1 + 0.12 * this.forms.lit('arrive'));
      this.blazes.push({ at: at.clone(), until: this.clock + seconds * 0.9, next: this.clock + every });
    }
    const reach = ATTACKS.leap!.reach * this.hero.stats.now.reach;
    return { size: this.second ? 1.4 : 1, tone: this.show.landed(at, reach, this.second, Math.max(0, this.again - this.clock)) };
  }

  update(dt: number, t: number) {
    const { hero, combat, forms } = this;
    this.clock += dt;
    if (hero.doing === 'roll' && forms.has('charge') && hero.moveAge < 0.46) for (const side of ['enemy', 'prop'] as const) for (const f of combat.within(side, hero.pos, CHARGE.reach)) {
      if (this.rolled.has(f)) continue;
      this.show.bumped(!this.rolled.size, CHARGE.reach);
      this.rolled.add(f);
      this.reins.cut('roll', f, CHARGE);
    }
    this.blazes = this.blazes.filter((b) => b.until > this.clock);
    for (const b of this.blazes) if (this.clock >= b.next) {
      b.next += FORM.hearth.every;
      for (const f of combat.within('enemy', b.at, FORM.hearth.radius)) combat.strike(f, { from: hero, kind: 'leap', damage: hero.stats.now.damage * FORM.hearth.damage, power: 0.4, echo: true, lingering: true, dir: new THREE.Vector3(0, 1, 0) });
    }
    this.show.update(dt);
    this.fire.update(t);
  }

  /** Marks a newly earned choice around the hero. */
  flare() { this.show.swirls.start('flare', 4, 1, TONE.gold); }

  clear() { this.turns = 0; this.again = -99; this.second = false; this.blazes = []; this.show.clear(); this.fire.clear(); }
}
