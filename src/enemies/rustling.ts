import * as THREE from 'three';
import { DIFFICULTY } from '../game/difficulty';
import type { Hit } from '../game/combat';
import { floorAt } from '../game/ground';
import { Feet, type Model } from './body';
import { damp, wrap } from '../game/ease';
import { type Arena, clearWay, ease, Enemy, type Nature, type Rank } from './enemy';
import type { Ending } from './remains';

export const RUSTLING: Nature = {
  kind: 'rustling', surface: 'leaf', health: 36, damage: 11, radius: 0.5, height: 0.95, weight: 0.65, scale: 1.05, nimble: 9, turning: 11, menace: 0.28, skittish: true,
};

const WAKE = 0.4, AIM = 0.36, COIL = 0.62, FLIGHT = 0.36, REST = 0.85; // seconds: shakes itself awake, follows the hero, holds still, in the air, off balance
const NEAR = 2.4, FAR = 5.2; // leap distances, in metres
const P = new THREE.Vector3(), Q = new THREE.Vector3(), LAND = new THREE.Vector3();

/** It comes apart into leaves and nothing else: tufts of its coat roll away in a gust, and settle. */
const END: Ending = {
  lasting: ['crown', 'back_l', 'back_r', 'tail'], fan: 0.34, go: [5.2, 7], up: [2.2, 3.4], lies: 1.7,
  parts: { crown: { skids: true, spin: 9 }, tail: { skids: true, spin: 11 } },
};

/** Pack ambusher. Hides as a shrub, circles just out of reach, and leaps when its turn comes. */
export class Rustling extends Enemy {
  protected override ending = END;
  private feet: Feet;
  private spin: number; // which way it circles
  private range = 4; private rethink = 0; private wait: number;
  private cuts = false; private bend = 0; private way = 0; private running = 0; // see `watch`
  private lead = 0.16; // seconds of the hero's running it reckons with: some land where the hero is, some where they are going
  private from = new THREE.Vector3(); private to = new THREE.Vector3();
  private gap = new THREE.Vector3(); private seeks = 0; // an open side to leap from, and for how many more seconds it heads there
  private air = 0;
  // eased pose values
  private hide = 1; private sink = 1; private bristle = 0; private fold = 0; private nod = 0; private tilt = 0; private bright = 0; private step = 0;

  constructor(model: Model, arena: Arena, x: number, z: number, heading: number, rank: Rank) {
    super(RUSTLING, model, arena, x, z, heading, rank);
    this.spin = arena.rnd() < 0.5 ? -1 : 1;
    this.wait = 0.05 + arena.rnd() * 0.9;
    this.feet = new Feet(this.body, [['arm_l', 'leg_r'], ['arm_r', 'leg_l']], floorAt);
    this.feet.onStep = () => { this.step = 1; };
    this.settle();
    this.feet.plant(0.6);
    this.settle();
  }

  get attacking() { return this.state === 'coil' || this.state === 'leap'; }

  protected stagger(hit: Hit) { return !this.attacking || hit.power > 1.4; }

  protected think(dt: number) {
    this.watch(dt);
    const { hero, warnings, rnd } = this.arena, to = this.toHero(P), d = to.length();
    if (d > 1e-3) to.divideScalar(d);
    const facing = Math.atan2(to.x, to.z);
    switch (this.state) {
      case 'wake':
        this.face = facing;
        if (this.age > WAKE) { if (this.eager) this.wait = 0; this.go('stalk'); }
        break;
      case 'stalk': {
        this.face = facing;
        this.wait -= dt * DIFFICULTY.tempo;
        if ((this.rethink -= dt) < 0) { // now and then it changes its mind about where to stand
          this.rethink = 0.8 + rnd() * 1.4;
          this.range = 3.2 + rnd() * 1.6;
          if (rnd() < 0.35) this.spin *= -1;
          this.lead = rnd() < 0.5 ? 0.16 : 0.45 + rnd() * 0.25;
          this.cuts = rnd() < 0.5;
        }
        const far = d - this.range, dir = Q.set(to.z, 0, -to.x).multiplyScalar(this.spin * (1 - ease(0.5, 3, Math.abs(far))) * 0.75).addScaledVector(to, THREE.MathUtils.clamp(far * 0.9, -1, 1));
        if ((this.seeks -= dt) > 0 && this.gap.distanceTo(this.pos) > 0.3) this.travel(Q.subVectors(this.gap, this.pos).setY(0).normalize(), 5.4);
        else if (this.cuts && this.running > 0.5) this.travel(this.ahead(1.0, Q).sub(this.pos).setY(0), 5.6); // cuts off a hero who keeps running
        else this.travel(dir, d > 7 ? 5.4 : 4.2);
        if (hero.down) { this.wait = 0.8; break; }
        if (this.wait > 0 || d < NEAR || d > FAR) break;
        if (this.aim() && this.arena.turn(this, [COIL + FLIGHT])) {
          this.seeks = 0;
          this.go('coil');
          this.warning = warnings.start({ shape: 'circle', radius: 1.15 * this.body.root.scale.x }, this.to, 0, COIL + FLIGHT);
        } else { this.wait = 0.15; if (this.seeks <= 0 && !this.aim()) this.seek(); }
        break;
      }
      case 'coil':
        if (this.age < AIM) { this.aim(); this.warning?.at.copy(this.to); this.face = facing; }
        else this.face = Math.atan2(this.to.x - this.pos.x, this.to.z - this.pos.z);
        if (this.age >= COIL) { this.from.copy(this.pos); this.go('leap'); }
        break;
      case 'leap': {
        const k = Math.min(1, this.age / FLIGHT);
        this.vel.set(0, 0, 0);
        this.pos.x = THREE.MathUtils.lerp(this.from.x, this.to.x, k);
        this.pos.z = THREE.MathUtils.lerp(this.from.z, this.to.z, k);
        this.air = 4 * k * (1 - k) * 1.15;
        if (k === 1) {
          this.air = 0;
          this.feet.plant();
          this.blow('leap', 4.5, 1.1);
          this.go('rest');
        }
        break;
      }
      case 'rest':
        if (this.age > REST) { this.wait = 1.0 + rnd() * 1.6; this.go('stalk'); }
        break;
      case 'stagger':
        this.air = damp(this.air, 0, 14, dt);
        if (this.age > 0.42) { this.wait = Math.max(this.wait, 0.1); this.go('stalk'); }
        break;
    }
  }

  /** Lands just short of where the hero is heading, so the hero stands well inside the circle. */
  /** Learns how the hero runs: how fast the path bends (radians a second), and for how long they have kept running. */
  private watch(dt: number) {
    const { vel } = this.arena.hero, way = Math.atan2(vel.x, vel.z);
    if (dt < 1e-4) return;
    if (Math.hypot(vel.x, vel.z) < 2.5) { this.running = 0; this.bend = 0; }
    else {
      if (this.running > 0) this.bend = damp(this.bend, THREE.MathUtils.clamp(wrap(way - this.way) / dt, -3, 3), 5, dt);
      this.running += dt;
    }
    this.way = way;
  }

  /** Where the hero will be in `seconds` if they carry on like this, along a curve as well as a straight line. A change of direction or a dodge makes it wrong. */
  private ahead(seconds: number, out: THREE.Vector3) {
    const { pos, vel } = this.prey, a = this.bend * seconds, s = Math.abs(a) < 1e-3 ? 1 : Math.sin(a) / a, c = Math.abs(a) < 1e-3 ? 0 : (1 - Math.cos(a)) / a;
    return out.set(pos.x + (vel.x * s + vel.z * c) * seconds, pos.y, pos.z + (vel.z * s - vel.x * c) * seconds);
  }

  /** Sets where it will land. False, and no change, when something is in the way or the cliff edge is too close. */
  private aim() {
    this.ahead(this.lead, LAND).sub(this.pos).setY(0);
    const d = LAND.length() || 1;
    LAND.multiplyScalar(THREE.MathUtils.clamp(d - 0.6, NEAR - 0.8, FAR) / d).add(this.pos);
    if (!clearWay(this.pos, LAND, this.radius * 0.8)) return false;
    this.to.copy(LAND).setY(floorAt(LAND.x, LAND.z));
    return true;
  }

  /** The hero stands in a nook: finds the nearest side from which a leap gets through, so that no corner is safe. */
  private seek() {
    const { hero } = this.arena, now = Math.atan2(this.pos.x - hero.pos.x, this.pos.z - hero.pos.z);
    for (let i = 1; i <= 24; i++) {
      const a = now + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 12) * this.spin, x = Math.sin(a), z = Math.cos(a);
      this.gap.set(hero.pos.x + x * 3.2, this.pos.y, hero.pos.z + z * 3.2);
      LAND.set(hero.pos.x + x * 0.6, 0, hero.pos.z + z * 0.6);
      if (!clearWay(LAND, this.gap, this.radius * 0.9)) continue;
      this.seeks = 2.5;
      return;
    }
  }

  protected animate(dt: number) {
    const { body, state, age } = this, t = this.arena.time, seed = this.home.x * 1.7 + this.home.z, v = Math.hypot(this.vel.x, this.vel.z), hidden = state === 'asleep';
    const coil = state === 'coil' ? ease(0, 0.16, age) * (0.9 + 0.1 * ease(0.16, COIL, age)) : 0, leap = state === 'leap', rest = state === 'rest' ? 1 - ease(0.45, REST, age) : 0, hit = state === 'stagger' ? 1 - ease(0.1, 0.42, age) : 0;
    const wake = state === 'wake' ? Math.sin(Math.PI * Math.min(1, age / WAKE)) : 0;
    this.sink = damp(this.sink, hidden ? 1 : coil + rest * 0.35, hidden ? 5 : 24, dt);
    this.hide = damp(this.hide, hidden ? 1 : 0, hidden ? 4 : 14, dt);
    this.bristle = damp(this.bristle, wake + hit * 0.6, 18, dt);
    this.fold = damp(this.fold, leap ? 1 : coil, leap ? 30 : 24, dt); // its leaves lie back like the ears of a cat about to spring
    this.nod = damp(this.nod, hidden ? 1 : rest * 0.35 - coil * 0.3, 16, dt);
    this.tilt = damp(this.tilt, leap ? -0.5 + (age / FLIGHT) * 0.95 : coil * 0.3 - hit * 0.45 + Math.min(0.12, v * 0.02), leap ? 30 : 20, dt);
    this.step = damp(this.step, 0, 12, dt);
    // shut eyes, except for a peek now and then: the one thing that gives the shrub away
    const peek = ease(0.93, 0.97, Math.sin(t * 0.9 + seed)), blink = Math.sin(t * 2.3 + seed * 3) > 0.985 ? 0.1 : 1;
    this.bright = damp(this.bright, hidden ? peek * 0.55 : (0.85 + coil * 1.6 + (leap ? 1.2 : 0)) * blink - rest * 0.4, 16, dt);
    body.glow = this.bright;

    const shiver = (wake + ease(0.4, COIL, age) * coil * 0.3) * Math.sin(t * 58 + seed) * 0.06, breath = Math.sin(t * 3.1 + seed) * 0.012;
    const lift = wake * 0.32 + this.air / body.root.scale.x, turn = this.face === null ? 0 : wrap(this.face - this.heading);
    body.pose('body', this.tilt, shiver, shiver * 1.4, 0, -this.sink * 0.2 - coil * 0.05 + breath + lift - this.step * 0.03, -coil * 0.42);
    const long = leap ? Math.sin(Math.PI * Math.min(1, age / FLIGHT + 0.15)) : 0;
    body.stretch('body', 1 - 0.14 * long, 1 - 0.14 * long, 1 + 0.2 * coil + 0.3 * long);
    body.pose('head', this.nod * 0.75 - this.tilt * 0.6 + (leap ? -0.25 : 0), turn * 0.5 + (rest + hit) * Math.sin(age * 22) * 0.25, Math.sin(t * 1.3 + seed) * 0.12 * (1 - this.sink), 0, -this.nod * 0.12 - this.hide * 0.06 - coil * 0.12, coil * 0.08 - this.nod * 0.1 - this.hide * 0.2, 1 - this.hide * 0.2);
    const b = this.bristle, f = this.fold, rustle = Math.sin(t * 11 + seed) * 0.03 * Math.min(1, v * 0.4 + b * 2);
    body.pose('crown', -0.1 * b - 0.95 * f + rustle, 0, rustle, 0, 0.05 * b + this.hide * 0.05, this.hide * 0.16, 1 + 0.2 * b + this.hide * 0.32); // asleep, the leaves close over its face
    body.pose('back_l', -0.25 * f, 0.1 * b + 0.75 * f, -0.24 * b - 0.3 * f - rustle, 0.05 * b, 0, this.hide * 0.12, 1 + 0.18 * b + this.hide * 0.3);
    body.pose('back_r', -0.25 * f, -0.1 * b - 0.75 * f, 0.24 * b + 0.3 * f + rustle, -0.05 * b, 0, this.hide * 0.12, 1 + 0.18 * b + this.hide * 0.3);
    body.pose('tail', 0.35 * b + rustle * 2, 0, rustle, 0, 0, 0, 1 + 0.15 * b);

    if (leap || this.air > 0.05) { // arms out ahead, hind legs trailing
      const k = Math.min(1, age / FLIGHT), { x, z } = this.pos, s = Math.sin(this.heading), c = Math.cos(this.heading), y = this.pos.y + this.air;
      for (const [name, side, up, ahead] of [['arm_l', 0.4, 0.62 - k * 0.45, 0.95], ['arm_r', -0.4, 0.62 - k * 0.45, 0.95], ['leg_l', 0.32, 0.12, -0.75 + k * 0.6], ['leg_r', -0.32, 0.12, -0.75 + k * 0.6]] as const)
        body.reach(name, P.set(x + c * side + s * ahead, y + up, z - s * side + c * ahead));
    } else {
      this.feet.update(dt, this.vel, { time: 0.1 + 0.05 * (1 - ease(0.5, 3, v)), slack: 0.05 + v * 0.045, lift: 0.1 + v * 0.012 }, 1 - this.sink * 0.28 - this.hide * 0.12);
      if (coil) for (const f of this.feet.feet) if (f.limb[0] === 'a') body.reach(f.limb, P.copy(f.at).addScaledVector(Q.set(Math.sin(this.heading), 0, Math.cos(this.heading)), 0.26 * coil * body.root.scale.x)); // claws dug in far ahead
    }
  }
}
