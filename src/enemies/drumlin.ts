import * as THREE from 'three';
import { DIFFICULTY } from '../game/difficulty';
import type { Blow, Hit, Prey } from '../game/combat';
import { floorAt } from '../game/ground';
import { BLOCKERS, edgeDist } from '../world/layout';
import { Feet, type Model } from './body';
import { damp } from '../game/ease';
import { type Arena, clearWay, ease, Enemy, type Nature, type Rank } from './enemy';

export const DRUMLIN: Nature = {
  kind: 'drumlin', surface: 'ice', health: 46, damage: 27, radius: 0.55, height: 1.0, weight: 1.3, scale: 1.2, nimble: 7, turning: 9, menace: 0.32, balance: { size: 4, opens: 1.4 }, skittish: true,
};

const AIM = 0.5, CURL = 0.85; // seconds: follows the hero, then the line stays where it is
const PATIENT = 1.6; // seconds it stays a snowball once it has noticed the hero, waiting for its turn to roll out
const FAST = 14, FAR = 10.5; // roll: metres a second, and how long the painted line is
const MISSED = 1.15, CRASHED = 2.1, STRUCK = 0.7; // seconds it is dizzy after stopping by itself, against something, or against the hero
const INSIDE = ['head', 'leg_fl', 'leg_fr', 'shell_1', 'shell_2', 'shell_3']; // what the ball hides while it braces itself
const P = new THREE.Vector3(), Q = new THREE.Vector3(), SNOW = new THREE.Color(0.62, 0.70, 0.84);

/** Rolling charger. Lies in the snow as a ball, keeps its distance, then rolls down a painted line. Whatever stops it leaves it dizzy. */
export class Drumlin extends Enemy {
  protected lasting = ['shell_1', 'shell_2', 'shell_3']; // the plates fall into the snow, the rest is a puff of it
  private feet: Feet;
  private spin: number; private range = 6; private rethink = 0; private wait: number;
  private way = new THREE.Vector3(0, 0, 1); private run = 0; private met = new Set<Prey>(); private daze = MISSED;
  private turn = 0; private trail = 0; private fresh = true; // it has not rolled yet
  // eased pose values
  private tuck = 1; private bristle = 0; private sag = 0; private bright = 0; private step = 0; private press = 0;

  constructor(model: Model, arena: Arena, x: number, z: number, heading: number, rank: Rank) {
    super(DRUMLIN, model, arena, x, z, heading, rank);
    this.spin = arena.rnd() < 0.5 ? -1 : 1;
    this.wait = 0.5 + arena.rnd() * 1.4;
    this.turn = arena.rnd() * 6;
    this.feet = new Feet(this.body, [['leg_fl', 'leg_br'], ['leg_fr', 'leg_bl']], floorAt);
    this.feet.onStep = () => { this.step = 1; };
    this.settle();
    this.feet.plant();
  }

  get attacking() { return this.state === 'curl' || this.state === 'roll'; }
  private get ball() { return this.asleep || this.state === 'roll' || (this.state === 'curl' && (this.fresh || this.age > 0.2)) || (this.state === 'wake' && (this.fresh || this.age < 0.3)); }

  /** Rolled up it is all shell. Dizzy, it is all belly. */
  lets(_: Blow, __: THREE.Vector3, power: number) { return this.state === 'daze' ? 1.4 : this.ball && !this.asleep && power <= 1.4 ? 0.35 : 1; }

  /** Once it is rolled up only a broken balance stops it. */
  protected stagger() { return this.state !== 'daze' && !this.ball; }

  protected think(dt: number) {
    const { hero, rnd } = this.arena, to = this.toHero(P), d = to.length();
    if (d > 1e-3) to.divideScalar(d);
    const facing = Math.atan2(to.x, to.z);
    switch (this.state) {
      case 'wake':
        this.face = facing;
        if (this.fresh) { // the first roll comes straight out of the snow, so that everyone gets to see it
          if (!hero.down && d < 9 && this.curl(to, d, facing)) break;
          if (this.age > PATIENT) { this.fresh = false; this.age = 0; }
          break;
        }
        if (this.age > 0.7) { if (this.eager) this.wait = 0; this.go('stalk'); }
        break;
      case 'stalk': {
        this.face = facing;
        this.wait -= dt * DIFFICULTY.tempo;
        if ((this.rethink -= dt) < 0) {
          this.rethink = 1 + rnd() * 1.6;
          this.range = 5 + rnd() * 2.2;
          if (rnd() < 0.35) this.spin *= -1;
        }
        const far = d - this.range, dir = Q.set(to.z, 0, -to.x).multiplyScalar(this.spin * (1 - ease(0.5, 3.5, Math.abs(far))) * 0.7).addScaledVector(to, THREE.MathUtils.clamp(far * 0.7, -1, 1));
        this.travel(dir, d > 8 ? 4.8 : 3.2);
        if (hero.down) { this.wait = 1; break; }
        if (this.wait > 0 || d < 2.2 || d > 9) break;
        if (!this.curl(to, d, facing)) this.wait = 0.2;
        break;
      }
      case 'curl': {
        if (this.age < AIM) this.way.copy(to);
        const h = Math.atan2(this.way.x, this.way.z);
        this.face = h;
        if (this.warning) { this.warning.heading = h; this.warning.at.copy(this.pos); }
        if (this.age >= CURL) {
          this.warning = null; // the paint fades by itself; the ball is the danger now
          this.run = 0; this.met.clear();
          this.go('roll'); this.fresh = false;
        }
        break;
      }
      case 'roll': this.roll(dt); break;
      case 'daze':
        if (this.age > this.daze) { this.wait = 0.9 + rnd() * 1.5; this.go('stalk'); }
        break;
      case 'stagger':
        if (this.age > 0.45) { this.wait = Math.max(this.wait, 0.5); this.go('stalk'); }
        break;
    }
  }

  /** Shows its line, if the way is free and it is its turn. */
  private curl(to: THREE.Vector3, d: number, facing: number) {
    const { hero, warnings } = this.arena;
    if (!clearWay(this.pos, hero.pos, this.radius * 0.7) || !this.arena.turn(this, [CURL + d / FAST])) return false;
    this.way.copy(to);
    this.go('curl');
    this.warning = warnings.start({ shape: 'lane', length: FAR, width: this.radius * 2 + 0.25 }, this.pos, facing, CURL);
    return true;
  }

  private roll(dt: number) {
    const { prey, fight, crowd, fx } = this.arena, { way, pos, radius } = this, left = FAR - this.run, step = Math.min(left, FAST * dt * Math.min(1, 0.35 + this.age * 4) * (left < 2 ? 0.45 + left * 0.275 : 1) + 0.002);
    this.heading = Math.atan2(way.x, way.z);
    this.vel.set(0, 0, 0);
    // what lies ahead within this step
    const x = pos.x + way.x * step, z = pos.z + way.z * step, ahead = (o: { x: number; z: number }) => (o.x - pos.x) * way.x + (o.z - pos.z) * way.z > 0;
    const wall = BLOCKERS.find((b) => Math.hypot(b.x - x, b.z - z) < b.r + radius * 0.75 && ahead(b));
    if (wall || edgeDist(x, z) < radius + 0.7) { this.stop(wall ? CRASHED : MISSED, !!wall); return; }
    const big = crowd.find((o) => o !== this && o.weight > 3 && Math.hypot(o.pos.x - x, o.pos.z - z) < o.radius + radius && ahead(o.pos));
    if (big) { big.jar(); this.stop(CRASHED, true); return; } // it cannot tell friend from wall
    pos.x = x; pos.z = z;
    this.run += step;
    this.turn += step / (0.56 * this.body.root.scale.x);
    if ((this.trail += step) > 0.55) { this.trail = 0; fx.puff(pos.clone().setY(pos.y + 0.2), new THREE.Vector3(-way.x, 0.7, -way.z), 0.6, 0.7, SNOW); }
    // as wide as its painted lane
    for (const hero of prey) if (!this.met.has(hero) && !hero.down && Math.hypot(hero.pos.x - x, hero.pos.z - z) < radius + 0.125 + hero.radius * 0.5) {
      this.met.add(hero);
      const side = (hero.pos.x - x) * way.z - (hero.pos.z - z) * way.x > 0 ? 0.6 : -0.6; // thrown ahead and out of the line
      if (fight.strike(hero, { from: null, dir: new THREE.Vector3(way.x + way.z * side, 0, way.z - way.x * side), kind: 'roll', damage: this.damage, push: 9, power: 1.5 })) { this.stop(STRUCK, false); return; }
    }
    if (this.run >= FAR - 0.01) this.stop(MISSED, false);
  }

  private stop(daze: number, crash: boolean) {
    const { fx } = this.arena, at = this.pos.clone().addScaledVector(this.way, this.radius);
    this.daze = daze;
    this.feet.plant();
    this.go('daze');
    fx.billow(this.pos, crash ? 1.6 : 0.9, crash ? 14 : 7);
    if (!crash) return;
    fx.impact(at.setY(this.pos.y + 0.6), { dir: new THREE.Vector3(-this.way.x, 0.6, -this.way.z), surface: 'ice', power: 1.5, floor: this.pos.y });
    this.voice.say('enemy.drumlin.crash');
  }

  hurt(hit: Hit) {
    if (hit.fatal) { this.body.pose('ball', 0, 0, 0, 0, 0, 0, 1e-3); this.body.pose('body'); for (const n of INSIDE) this.body.pose(n); } // it comes apart as an animal, not as a ball
    super.hurt(hit);
  }

  /** One that was busy when it was roused is seen to draw itself in first; for the fight it is a ball at once, like any other. */
  protected override get rolled() { return this.ball && !(this.life && (this.asleep || this.tuck < 0.8)); }

  protected animate(dt: number) {
    const { body, state, age, ball } = this, t = this.arena.time, seed = this.home.x * 1.3 + this.home.z, v = Math.hypot(this.vel.x, this.vel.z), asleep = this.hiding;
    const curl = state === 'curl' ? ease(0, 0.2, age) : 0, daze = state === 'daze' ? 1 - ease(this.daze - 0.35, this.daze, age) : 0, hit = state === 'stagger' ? 1 - ease(0.1, 0.45, age) : 0, wake = state === 'wake' ? 1 - ease(0.3, 0.6, age) : 0;
    this.tuck = damp(this.tuck, ball && !(this.asleep && this.life) ? 1 : curl + wake * 0.6, 24, dt);
    this.bristle = damp(this.bristle, curl + hit * 0.8 + wake, 18, dt);
    this.sag = damp(this.sag, daze + hit * 0.4, daze ? 20 : 8, dt);
    this.step = damp(this.step, 0, 14, dt);
    this.bright = damp(this.bright, asleep ? 0.05 : 0.9 + curl * 1.8 - daze * 0.5, 16, dt);
    body.glow = this.bright;

    if (this.rolled) {
      const press = this.press = state === 'curl' ? damp(this.press, 1, 26, dt) : damp(this.press, 0, 40, dt), rev = state === 'curl' ? ease(0.2, CURL, age) : 0;
      if (state === 'curl') this.turn = damp(this.turn, Math.round(this.turn / Math.PI) * Math.PI, 26, dt); // upright or on its head, so that flattening it goes straight down
      const peek = asleep ? Math.max(0, Math.sin(t * 0.8 + seed) - 0.9) * Math.sin(t * 21) * 0.4 : 0;
      if (rev && Math.sin(t * 40) > 0.6) this.arena.fx.puff(this.pos.clone().setY(this.pos.y + 0.15), new THREE.Vector3(-this.way.x * 2, 0.8, -this.way.z * 2), 0.5, 0.5, SNOW);
      const hop = state === 'roll' ? Math.abs(Math.sin(this.run * 1.7)) * 0.07 : rev * Math.sin(t * 60) * 0.012;
      body.pose('ball', this.turn, 0, peek, 0, hop - (asleep ? 0.12 : 0) - press * 0.17, press * -0.26);
      body.stretch('ball', 1 + press * 0.16, 1 - press * 0.3, 1 + press * 0.1);
      if (press < 0.05) { body.pose('body', 0, 0, 0, 0, 0, 0, 1e-3); for (const n of INSIDE) body.pose(n); return; }
      // before it rolls, the ball is pressed down and back against its stiff tail, like a spring
      body.pose('body', 0.04, 0, 0, 0, -0.12, -0.3 * press, 0.85);
      for (const n of INSIDE) body.pose(n, 0, 0, 0, 0, 0, 0, 1e-3);
      body.pose('tail_1', 0.1, 0, 0, 0, 0, 0, 1.55); body.pose('tail_2', -0.3);
      const size = body.root.scale.x, sn = Math.sin(this.heading) * size, cs = Math.cos(this.heading) * size;
      for (const [n, x] of [['leg_bl', 0.34], ['leg_br', -0.34]] as const) body.reach(n, P.set(this.pos.x + cs * x - sn * 0.85, this.pos.y + 0.04, this.pos.z - sn * x - cs * 0.85));
      return;
    }
    body.pose('ball', this.turn, 0, 0, 0, 0, 0, 1e-3);
    const k = this.tuck, b = this.bristle, s = this.sag, wobble = s * Math.sin(age * 9) * 0.16, breath = Math.sin(t * 3 + seed) * 0.012;
    body.pose('body', k * 0.35 + s * 0.05, 0, wobble, 0, breath - s * 0.1 - this.step * 0.02 + k * 0.05, 0, 1 - k * 0.12);
    body.pose('head', 0.9 * k + s * 0.35 + Math.sin(t * 1.7 + seed) * 0.08, s * Math.sin(age * 7) * 0.5, s * Math.cos(age * 7) * 0.35, 0, -0.06 * k, -0.2 * k);
    body.pose('jaw', s * 0.4 + b * 0.25);
    for (const [n, x] of [['ear_l', 1], ['ear_r', -1]] as const) body.pose(n, -0.3 * b, 0, -x * (s * 0.7 - b * 0.2) + Math.sin(t * 5 + seed + x) * 0.05);
    const clack = Math.sin(t * 34) * 0.04 * b;
    body.pose('shell_1', -0.24 * b + clack + 0.25 * k, 0, 0, 0, 0.05 * b, 0.04 * b);
    body.pose('shell_2', 0, 0, clack, 0, 0.09 * b, 0);
    body.pose('shell_3', 0.24 * b - clack - 0.25 * k, 0, 0, 0, 0.05 * b, -0.04 * b);
    const wag = Math.sin(t * (4 + v * 2) + seed) * 0.18;
    body.pose('tail_1', 0.7 * k, wag); body.pose('tail_2', 0.8 * k, wag * 1.4);
    this.feet.update(dt, this.vel, { time: 0.13, slack: 0.05 + v * 0.05, lift: 0.1 }, 1 + s * 0.25 - k * 0.3);
  }
}
