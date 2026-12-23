import * as THREE from 'three';
import { DIFFICULTY } from '../game/difficulty';
import type { Prey } from '../game/combat';
import { floorAt } from '../game/ground';
import type { Warning } from '../world/telegraph';
import { type Beam, lightReach } from './beams';
import type { Model } from './body';
import { damp, wrap } from '../game/ease';
import { type Arena, ease, Enemy, type Nature, type Rank } from './enemy';

export const PRISMSNAIL: Nature = {
  kind: 'prismsnail', surface: 'arcane', health: 120, damage: 11, radius: 0.72, height: 1.7, weight: 3.4, scale: 1.12, nimble: 3, turning: 2.4, menace: 0.45, balance: { size: 6, opens: 1.6 },
};

const CHARGE = 1.25, LOCK = 0.8, REACH = 12, WIDE = 0.8; // the line is shown for CHARGE seconds and holds still after LOCK
const LEAD = 0.55, SPIN = 0.85, SWEEP = 2.2; // starts this far beside the hero, then turns this fast, for this long
const REACHES = LEAD / SPIN + 0.2; // about when the turning light gets to someone who stands still
const GATHER = 0.85, BURST = 2.8; // flash that clears the space around it
const TIRED = 1.7;
const P = new THREE.Vector3(), Q = new THREE.Vector3();

/**
 * Light keeper. Sweeps a slow beam across the floor, always toward the hero and never back. Roll through it, run round behind,
 * or stand where rock stops the light. Afterwards it is worn out for a moment.
 */
export class Prismsnail extends Enemy {
  protected lasting = ['shell', 'prism']; // only its house is left; loose parts of an animal would look grim
  private aim: number; private way = 1; private left = 0; // where the prism points, which way it turns, sweeps still to come
  private lane: Extract<Warning, { shape: 'lane' }> = { shape: 'lane', length: REACH, width: WIDE };
  private beam: Beam;
  private reload: number; private flashIn = 3.5; /* the beam comes first */ private first = 4; /* its first beam holds */ private burnt = new WeakMap<Prey, number>(); // until when the light leaves someone alone
  private blind = 0; private round = 1; // how long something has stood between it and the hero, and which way round it goes
  private tucked = 1; private droop = 0; private bright = 0; private rear = 0; private glide = 0; private squash = 0;

  constructor(model: Model, arena: Arena, x: number, z: number, heading: number, rank: Rank) {
    super(PRISMSNAIL, model, arena, x, z, heading, rank);
    this.aim = heading;
    this.reload = arena.rnd() * 0.4;
    this.beam = arena.beams.light(WIDE);
    this.settle();
  }

  get attacking() { return this.state === 'charge' || this.state === 'gather' || (this.state === 'sweep' && this.age < 0.5); } // others may join in while the beam turns

  private get shining() { return this.state === 'charge' || this.state === 'sweep'; }

  protected stagger() { return false; }
  protected override broken() { this.reload = 1.2; }
  protected override get firm() { return this.first > 0; }

  protected think(dt: number) {
    const { hero, warnings, crowd } = this.arena, to = this.toHero(P), d = to.length(), facing = Math.atan2(to.x, to.z);
    if (d > 1e-3) to.divideScalar(d);
    this.reload -= dt * DIFFICULTY.tempo; this.flashIn -= dt; this.first -= dt;
    switch (this.state) {
      case 'wake':
        this.face = facing;
        if (this.age > 0.7) this.go('stalk');
        break;
      case 'stalk':
        this.face = facing;
        if (lightReach(this.pos.x, this.pos.z, facing, d) >= d - 0.5) this.blind = 0;
        else if ((this.blind += dt) > 9) { this.blind = 1; this.round *= -1; }
        if (this.blind > 1) { // comes round what hides the hero, or it would wait there for good. It slides along the rock: `travel` steers clear of rock, and would turn it back
          this.want.set(to.z * this.round, 0, -to.x * this.round).addScaledVector(to, 0.4).normalize();
          this.pace = 1.5 * (1 - this.slowed);
        }
        else this.travel(Q.copy(to).multiplyScalar(d < 4.5 ? -1 : d > 8 ? 1 : 0), 1.25);
        if (hero.down) break;
        if (d < BURST && this.flashIn < 0 && this.arena.turn(this, [GATHER])) {
          this.warning = warnings.start({ shape: 'circle', radius: BURST }, this.pos, 0, GATHER);
          this.go('gather');
        } else if (d < REACH - 1.5 && this.reload < 0 && !this.blind
          && !crowd.some((o) => o !== this && o instanceof Prismsnail && o.shining) && this.arena.turn(this, [CHARGE + REACHES], true)) { // one beam at a time, or there is no way out
          this.way = this.arena.rnd() < 0.5 ? -1 : 1;
          this.left = this.elite ? 2 : 1;
          this.point(facing - this.way * LEAD);
          this.warning = warnings.start(this.lane, this.pos, this.aim, CHARGE);
          this.go('charge');
        }
        break;
      case 'charge':
        if (this.age < LOCK) this.point(this.aim + wrap(facing - this.way * LEAD - this.aim) * (1 - Math.exp(-6 * dt)));
        else this.point(this.aim);
        this.face = this.aim;
        if (this.warning) { this.warning.at.copy(this.pos); this.warning.heading = this.aim; }
        if (this.age > CHARGE) { this.warning = null; this.go('sweep'); }
        break;
      case 'sweep': {
        const speed = SPIN * ease(0, 0.45, this.age) * (1 - ease(SWEEP - 0.3, SWEEP, this.age));
        this.point(this.aim + this.way * speed * dt);
        this.face = this.aim;
        this.shine();
        if (this.age > SWEEP) {
          if (--this.left > 0) { this.way *= -1; this.go('sweep'); } else this.go('tired');
        }
        break;
      }
      case 'gather':
        this.face = facing;
        this.warning?.at.copy(this.pos);
        if (this.age > GATHER) {
          this.blow('flash', 9, 1.5, 0.9);
          this.voice.say('enemy.prismsnail.flash');
          this.arena.fx.impact(Q.copy(this.pos).setY(this.pos.y + 0.7), { dir: new THREE.Vector3(0, 1, 0), surface: 'arcane', power: 1.5, floor: this.pos.y });
          this.flashIn = 5.5;
          this.go('tired');
        }
        break;
      case 'tired': // worn out: the moment to strike
        if (this.age > TIRED) { this.reload = 1.2 + this.arena.rnd() * 1.2; this.go('stalk'); }
        break;
      case 'stagger':
        if (this.age > 0.9) this.go('stalk');
        break;
    }
  }

  /** Turns the light, and finds where it ends. */
  private point(aim: number) {
    this.aim = wrap(aim);
    this.lane.length = lightReach(this.pos.x, this.pos.z, this.aim, REACH);
  }

  /** Burns the hero while the light is on them. A roll carries them through unhurt. */
  private shine() {
    const { fight, prey, time } = this.arena;
    for (const hero of prey) {
      const x = hero.pos.x - this.pos.x, z = hero.pos.z - this.pos.z, s = Math.sin(this.aim), c = Math.cos(this.aim);
      const side = Math.abs(x * c - z * s), ahead = x * s + z * c, near = hero.radius * 0.5;
      if (time < (this.burnt.get(hero) ?? 0) || hero.down || side > WIDE / 2 + near || ahead < 0.4 || ahead > this.lane.length + near) continue;
      this.burnt.set(hero, time + 0.55); // also after a dodge, so one roll is enough to get across
      fight.strike(hero, { from: this, kind: 'beam', damage: this.damage, push: 2, power: 1.1 });
    }
  }

  override update(dt: number) {
    super.update(dt);
    const { beam, body } = this, on = this.state === 'sweep' && !this.health.dead;
    beam.power = on ? damp(beam.power, 1, 18, dt) : damp(beam.power, 0, 14, dt);
    if (this.health.dead || beam.power < 0.01) return;
    body.point('fx_beam', beam.from);
    if (on) {
      beam.to.set(this.pos.x + Math.sin(this.aim) * this.lane.length, 0, this.pos.z + Math.cos(this.aim) * this.lane.length);
      beam.to.y = floorAt(beam.to.x, beam.to.z);
    }
  }

  override dispose() { this.beam.out(); super.dispose(); }

  protected animate(dt: number) {
    const { body, state, age } = this, t = this.arena.time, seed = this.home.x * 1.3 + this.home.z, hidden = this.hiding, v = Math.hypot(this.vel.x, this.vel.z);
    const charge = state === 'charge' ? ease(0, CHARGE * 0.28, age) : 0, sweep = state === 'sweep' ? 1 : 0, gather = state === 'gather' ? ease(0, GATHER * 0.28, age) : 0;
    const tired = state === 'tired' ? ease(0, 0.3, age) * (1 - ease(TIRED - 0.4, TIRED, age)) : 0, hit = state === 'stagger' ? 1 - ease(0.3, 0.9, age) : 0;
    this.tucked = damp(this.tucked, hidden ? 1 : gather + hit * 0.6, hidden ? 3 : gather ? 18 : 7, dt);
    this.droop = damp(this.droop, tired, 9, dt);
    this.rear = damp(this.rear, charge + sweep, 14, dt);
    this.squash = damp(this.squash, gather, state === 'tired' ? 26 : 12, dt);
    this.glide += v * dt * 5;
    const blink = state === 'wake' && Math.sin(t * 40) < 0 ? 0.3 : 1;
    this.bright = damp(this.bright, hidden ? 0.06 + 0.06 * Math.sin(t * 1.1 + seed) : (0.7 + charge * 2.4 + sweep * 2.6 + gather * 2.4 - tired * 0.45 - hit * 0.4) * blink, 14, dt);
    body.glow = this.bright;

    const k = this.tucked, out = 1 - k, wave = Math.sin(this.glide) * Math.min(1, v), breath = Math.sin(t * 1.9 + seed) * out, turn = THREE.MathUtils.clamp(wrap(this.aim - this.heading), -1.2, 1.2), kick = sweep * Math.sin(t * 50) * 0.008;
    body.pose('body', -this.rear * 0.05 + this.droop * 0.05, hit * Math.sin(age * 18) * 0.1, 0, 0, wave * 0.02 - k * 0.1 - this.squash * 0.04, 0);
    body.pose('neck', -this.rear * 0.5 + this.droop * 0.3 + wave * 0.05 + breath * 0.02, turn * 0.25, 0, 0, -k * 0.08, -k * 0.42, 1 - k * 0.42);
    body.pose('head', this.droop * 0.35 + this.rear * 0.42 - wave * 0.05, turn * 0.25 + Math.sin(t * 0.8 + seed) * 0.12 * out * (1 - this.rear), 0, 0, -k * 0.2, -k * 0.2);
    body.pose('jaw', this.rear * 0.25 + this.droop * (0.3 + 0.1 * Math.sin(t * 9)));
    for (const [n, side] of [['stalk_l', 1], ['stalk_r', -1]] as const)
      body.pose(n, this.droop * 0.9 - this.rear * 0.35 + Math.sin(t * 1.7 + side + seed) * 0.07, 0, side * (-0.05 - this.droop * 0.35) + Math.sin(t * 1.3 + side * 2) * 0.05, 0, 0, 0, 1 - k * 0.55);
    body.pose('shell', -this.rear * 0.1 + this.droop * 0.08 + wave * 0.02, 0, hit * Math.sin(age * 22) * 0.12, 0, -k * 0.14 + breath * 0.008, -this.rear * 0.04, 1 + this.squash * 0.07 + (state === 'tired' && age < 0.3 ? 0.1 * (1 - age / 0.3) : 0));
    body.pose('prism', this.rear * 0.16 + kick, this.shining ? turn + kick : Math.sin(t * 0.6 + seed) * 0.35 * out, 0, 0, this.rear * 0.4 - k * 0.12 + this.squash * 0.26, 0, 1 + this.rear * 0.4 + this.squash * 0.6);
    body.pose('tail_1', wave * -0.07, -turn * 0.3 + Math.sin(this.glide * 0.5) * 0.06 * Math.min(1, v), 0, 0, 0, k * 0.4, 1 - k * 0.45);
  }
}
