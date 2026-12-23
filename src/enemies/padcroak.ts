import * as THREE from 'three';
import { DIFFICULTY } from '../game/difficulty';
import type { Hit } from '../game/combat';
import { floorAt } from '../game/ground';
import { Feet, type Model } from './body';
import { damp } from '../game/ease';
import { type Arena, clearWay, ease, Enemy, type Nature, type Rank } from './enemy';

export const PADCROAK: Nature = {
  kind: 'padcroak', surface: 'lily', health: 58, damage: 38, radius: 0.6, height: 1.05, weight: 1.6, scale: 1.18, nimble: 16, turning: 10, menace: 0.34, skittish: true,
};

const AIM = 0.55, SWELL = 0.95, SHOOT = 0.12, LONG = 7.6; // tongue: follows the hero, whole warning, time in flight, metres
const CLIMB = 1.5; // metres up or down its tongue still reaches, so nobody is safe on the bridge
const PATIENCE = 1.5; // seconds without a clear line to the hero before it looks for a better place
const REEL = 0.3, STUCK = 1.4; // seconds to pull in, and to get an empty tongue back
const SQUAT = 0.72, FOLLOW = 0.3, FLIGHT = 0.36, SPLAT = 1.05; // belly flop
const HOP = 0.36;
const P = new THREE.Vector3(), Q = new THREE.Vector3(), SPRAY = new THREE.Color(0.40, 0.62, 0.72);

/** Grabber. Floats as a lily pad, then hops about at a distance. Its tongue drags the hero close, and a belly flop follows. */
export class Padcroak extends Enemy {
  protected lasting = ['pad']; // it slips away into a splash and leaves its lily pad
  private feet: Feet;
  private spin: number; private wait: number; private flopWait = 0; private pause = 0.3; private hop = 0; private dir = new THREE.Vector3();
  private from = new THREE.Vector3(); private to = new THREE.Vector3(); private air = 0; private caught = false; private slope = 0; private blind = 0; private perch: THREE.Vector3 | null = null;
  // eased pose values
  private hide = 1; private swell = 0; private gape = 0; private squash = 0; private tilt = 0; private long = 0; private bright = 0; private crouch = 0; private knees: Record<string, THREE.Vector3> = {};

  constructor(model: Model, arena: Arena, x: number, z: number, heading: number, rank: Rank) {
    super(PADCROAK, model, arena, x, z, heading, rank);
    this.spin = arena.rnd() < 0.5 ? -1 : 1;
    this.wait = arena.rnd() * 0.5; // the first tongue comes early, before a quick player ends it
    this.feet = new Feet(this.body, [['arm_l', 'leg_r'], ['arm_r', 'leg_l']], floorAt);
    this.settle();
    this.feet.plant();
    this.settle();
  }

  get attacking() { return ['swell', 'reel', 'squat', 'flop'].includes(this.state); }

  /** With its tongue out, or flat on its belly, it cannot brace. */
  lets() { return this.state === 'stuck' || this.state === 'splat' ? 1.35 : 1; }
  protected stagger(hit: Hit) { return this.state !== 'flop' && this.state !== 'stuck' && (this.state !== 'squat' || hit.power > 1.4); }

  protected think(dt: number) {
    const { hero, warnings, fight, rnd } = this.arena, to = this.toHero(P), d = to.length();
    if (d > 1e-3) to.divideScalar(d);
    const facing = Math.atan2(to.x, to.z);
    switch (this.state) {
      case 'wake':
        this.face = facing;
        if (this.age > 0.6) { this.go('stalk'); this.pause = rnd() * 0.3; if (this.eager) this.wait = 0; }
        break;
      case 'stalk': {
        this.face = facing;
        this.wait -= dt * DIFFICULTY.tempo; this.flopWait -= dt * DIFFICULTY.tempo;
        if (this.hop > 0) { // in the air
          this.hop -= dt;
          this.want.copy(this.dir); this.pace = 5.4;
          this.air = Math.sin(Math.PI * Math.max(0, this.hop / HOP)) * 0.55;
          if (this.hop <= 0) { this.air = 0; this.feet.plant(); this.squash = 0.5; this.pause = 0.25 + rnd() * 0.5; this.voice.say('enemy.step.padcroak'); }
          break;
        }
        this.pause -= dt;
        if (hero.down) { this.wait = 1; break; }
        const sees = this.sees(this.pos);
        this.blind = sees ? 0 : this.blind + dt;
        if (d < 2.6 && this.flopWait < 0 && clearWay(this.pos, hero.pos, this.radius * 0.5) && this.arena.turn(this, [SQUAT + FLIGHT])) { this.squat(); break; }
        if (d > 2.4 && d < LONG - 0.6 && this.wait < 0) {
          if (sees && this.arena.turn(this, [SWELL])) {
            this.go('swell');
            this.warning = warnings.start({ shape: 'lane', length: LONG, width: 1.05 }, this.pos, facing, SWELL);
            break;
          }
          this.wait = 0.2;
        }
        if (this.pause < 0) {
          if (rnd() < 0.3) this.spin *= -1;
          if (sees || (this.perch && Math.hypot(this.perch.x - this.pos.x, this.perch.z - this.pos.z) < 0.8)) this.perch = null;
          else if (this.blind > PATIENCE) { this.perch = this.lookout(); this.blind = 0; }
          const far = THREE.MathUtils.clamp((d - 5.4) * 0.5, -1, 1);
          if (this.perch) this.travel(Q.subVectors(this.perch, this.pos).setY(0).normalize(), 0);
          else this.travel(Q.set(to.z, 0, -to.x).multiplyScalar(this.spin * (1 - Math.abs(far) * 0.7)).addScaledVector(to, far).normalize(), 0); // bends the way around props
          this.dir.copy(this.want);
          this.hop = HOP;
        }
        break;
      }
      case 'swell':
        if (this.age < AIM) { this.face = facing; this.slope = (hero.pos.y - this.pos.y) / Math.max(1, d); if (this.warning) { this.warning.heading = this.heading; this.warning.at.copy(this.pos); } }
        if (this.age >= SWELL) {
          this.voice.say('enemy.padcroak.tongue');
          this.caught = !!this.warning?.covers(hero.pos, hero.radius * 0.5);
          this.warning = null;
          // the shove dies away at 9 per second, so nine times the distance brings the hero right up to its chin
          this.caught &&= !!fight.strike(hero, { from: null, dir: P.copy(this.pos).sub(hero.pos).setY(0), kind: 'tongue', damage: this.damage * 0.35, push: Math.max(0, d - this.radius - hero.radius - 0.5) * 9, power: 1.5 });
          this.long = d;
          this.go(this.caught ? 'reel' : 'stuck');
        }
        break;
      case 'reel':
        this.face = facing;
        if (this.age > REEL) this.squat();
        break;
      case 'stuck':
        if (this.age > STUCK) { this.wait = 1.6 + rnd() * 1.4; this.go('stalk'); }
        break;
      case 'squat':
        if (this.age < FOLLOW) { this.face = facing; this.aim(); this.warning?.at.copy(this.to); }
        if (this.age >= SQUAT) { this.from.copy(this.pos); this.go('flop'); }
        break;
      case 'flop': {
        const k = Math.min(1, this.age / FLIGHT);
        this.vel.set(0, 0, 0);
        this.pos.x = THREE.MathUtils.lerp(this.from.x, this.to.x, k);
        this.pos.z = THREE.MathUtils.lerp(this.from.z, this.to.z, k);
        this.air = 4 * k * (1 - k) * 1.5;
        if (k === 1) {
          this.air = 0;
          this.feet.plant(1.25);
          this.blow('flop', 7, 1.6);
          this.arena.fx.billow(this.pos, 1.7, 14);
          this.splash(9);
          this.go('splat');
        }
        break;
      }
      case 'splat':
        if (this.age > SPLAT) { this.wait = 1.4 + rnd() * 1.4; this.flopWait = 1.6; this.pause = 0; this.go('stalk'); }
        break;
      case 'stagger':
        this.air = damp(this.air, 0, 14, dt); this.hop = 0;
        if (this.age > 0.5) { this.wait = Math.max(this.wait, 0.5); this.flopWait = Math.max(this.flopWait, 0.4); this.pause = 0; this.go('stalk'); }
        break;
    }
  }

  /** Its tongue can reach the hero from here: nothing tall in between, and not too far up or down. */
  private sees(from: THREE.Vector3) { const { pos } = this.arena.hero; return Math.abs(pos.y - from.y) < CLIMB && clearWay(from, pos, 0.2, true); }

  /** The nearest place it can hop straight to and see the hero from. Without one, the reachable place closest to the hero, to look again from there. */
  private lookout() {
    const { pos } = this.arena.hero;
    let best: THREE.Vector3 | null = null, least = Infinity;
    for (let i = 0; i < 48; i++) {
      const a = (i % 16) * (Math.PI / 8), r = 1.6 * (1 + Math.floor(i / 16)), p = new THREE.Vector3(this.pos.x + Math.cos(a) * r, 0, this.pos.z + Math.sin(a) * r);
      if (!clearWay(this.pos, p, this.radius * 0.8)) continue;
      p.y = floorAt(p.x, p.z);
      const cost = (this.sees(p) ? 0 : 100 + p.distanceTo(pos)) + r;
      if (cost < least) { least = cost; best = p; }
    }
    return best;
  }

  private squat() {
    this.aim();
    this.go('squat');
    this.warning = this.arena.warnings.start({ shape: 'circle', radius: 1.35 * this.body.root.scale.x }, this.to, 0, SQUAT + FLIGHT);
  }

  /** On top of the hero, but never through a wall. */
  private aim() {
    const { hero } = this.arena;
    this.to.copy(hero.pos).addScaledVector(hero.vel, 0.12);
    if (!clearWay(this.pos, this.to, this.radius * 0.5) || this.to.distanceTo(this.pos) > 4.5) this.to.copy(this.pos).addScaledVector(this.toHero(Q).normalize(), 0.4);
    this.to.y = floorAt(this.to.x, this.to.z);
  }

  private splash(n: number) {
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; this.arena.fx.puff(Q.copy(this.pos).setY(this.pos.y + 0.15), new THREE.Vector3(Math.cos(a) * 2.6, 1.6, Math.sin(a) * 2.6), 0.55, 0.55, SPRAY); }
  }

  hurt(hit: Hit) { if (hit.fatal) { this.hideTongue(); this.splash(8); } super.hurt(hit); }
  private hideTongue() { this.body.pose('tongue', 0, 0, 0, 0, 0, 0, 1e-3); this.body.pose('tongue_tip', 0, 0, 0, 0, 0, 0, 1e-3); }

  protected animate(dt: number) {
    const { body, state, age } = this, t = this.arena.time, seed = this.home.x * 1.9 + this.home.z, asleep = state === 'asleep', s = body.root.scale.x;
    const swell = state === 'swell' ? ease(0, 0.26, age) * (0.92 + 0.08 * ease(0.26, SWELL, age)) : 0, squat = state === 'squat' ? ease(0, 0.2, age) : 0, shoot = state === 'swell' ? ease(SWELL - SHOOT, SWELL, age) : 0, flop = state === 'flop', flat = state === 'splat' ? 1 - ease(SPLAT - 0.3, SPLAT, age) : 0;
    const out = state === 'reel' || state === 'stuck', hit = state === 'stagger' ? 1 - ease(0.1, 0.5, age) : 0;
    this.hide = damp(this.hide, asleep ? 1 : 0, asleep ? 4 : 13, dt);
    const flatPad = asleep && this.hide > 0.97; // no more than its pad to see, and no shadow to speak of
    body.only(flatPad ? 'pad' : null);
    body.mesh.castShadow = !flatPad;
    this.swell = damp(this.swell, swell * (1 - shoot), shoot ? 40 : 22, dt); this.crouch = damp(this.crouch, squat, flop ? 40 : 22, dt);
    this.gape = damp(this.gape, out ? 1 : (state === 'swell' && age > SWELL - SHOOT ? 1 : 0) + (flop ? 0.5 : 0) + hit * 0.4, 32, dt);
    this.squash = damp(this.squash, squat + flat + hit * 0.3, 20, dt);
    this.tilt = damp(this.tilt, flop ? -0.6 + (age / FLIGHT) * 1.0 : this.hop > 0 ? (0.5 - this.hop / HOP) * 0.7 : -squat * 0.42 - swell * (1 - shoot) * 0.5 + shoot * 0.15 - hit * 0.3, 22, dt);
    this.bright = damp(this.bright, asleep ? Math.max(0, Math.sin(t * 0.9 + seed) - 0.85) * 3 : 0.9 + this.swell * 2.4 + squat * 1.5 - flat * 0.4, 16, dt);
    body.glow = this.bright;

    const breath = Math.sin(t * 2.6 + seed), H = this.hide, croak = asleep ? 0 : Math.max(0, Math.sin(t * 1.3 + seed)) ** 6 * 0.35;
    const shake = this.swell * Math.sin(t * 44) * 0.012 + (state === 'stuck' && age > 0.5 ? Math.sin(t * 26) * 0.05 : 0);
    body.pose('body', this.tilt, 0, shake + hit * Math.sin(age * 20) * 0.15, 0, breath * 0.012 - H * 0.84 - this.squash * 0.2 + this.swell * 0.12 + this.air / s, -this.swell * 0.2 - this.crouch * 0.14 + (out ? 0.1 : 0));
    body.stretch('body', 1 + this.crouch * 0.16, 1 - this.crouch * 0.24, 1 + this.crouch * 0.06); // pressed flat before it jumps
    const small = 1 - H * 0.55; // drawn in, so that only the pad shows
    body.pose('head', -0.38 * this.gape - this.swell * 0.12, 0, 0, 0, -0.12 * H, -0.2 * H, small);
    body.pose('jaw', 0.3 * this.gape, 0, 0, 0, -0.2 * H, -0.2 * H, small);
    const puff = Math.max(this.swell, croak);
    body.pose('pouch', 0, 0, 0, 0, -0.05 * puff, 0.2 * puff, 1 + puff * 1.35);
    for (const n of ['eye_l', 'eye_r']) body.pose(n, flat * 0.4, 0, 0, 0, -0.18 * H - 0.1 * flat + Math.max(0, Math.sin(t * 2.1 + seed * 2) - 0.96) * -2, 0);
    body.pose('pad', Math.sin(t * 9) * 0.02 * this.swell + this.swell * 0.85 + this.crouch * 0.14, 0, Math.sin(t * 0.7 + seed) * 0.03 * H, 0, 0.05 * this.squash - this.crouch * 0.17, this.crouch * 0.08);

    // tongue: a straight stretch from the mouth, with its sticky end
    const shot = state === 'swell' ? ease(SWELL - SHOOT, SWELL, age) * LONG : state === 'reel' ? this.long * (1 - ease(0, REEL, age)) : state === 'stuck' ? LONG * (1 - ease(STUCK - 0.35, STUCK, age)) : 0;
    if (shot > 0.3) {
      body.root.updateMatrixWorld(true);
      const m = body.root.worldToLocal(body.point('fx_mouth', Q)).add(P.set(0, 0, -0.2)), limp = state === 'stuck' ? ease(0.05, 0.4, age) : 0, len = shot / s, drop = Math.min(m.y - 0.08, 0.2 + limp) - this.slope * len, pitch = Math.asin(THREE.MathUtils.clamp(drop / len, -1, 1)), wave = limp * Math.sin(t * 9) * 0.03;
      const T = body.parts.tongue, E = body.parts.tongue_tip;
      body.pose('tongue', pitch, wave); T.bone.position.copy(m); T.bone.scale.set(1 - limp * 0.2, 1, len);
      body.pose('tongue_tip', pitch * (1 - limp), wave); E.bone.position.set(m.x + Math.sin(wave) * len, m.y - drop, m.z + Math.cos(pitch) * len - 0.05);
    } else this.hideTongue();

    for (const n of ['arm_l', 'arm_r', 'leg_l', 'leg_r']) body.parts[n].bone.scale.setScalar(Math.max(0.02, 1 - H)); // folded away under the pad
    for (const [n, x] of [['leg_l', 1], ['leg_r', -1]] as const) { // about to jump, its knees stand up beside its back
      const { pole } = body.limbs[n], rest = this.knees[n] ??= pole.clone();
      pole.copy(rest).lerp(P.set(x * 0.75, 0.8, -0.2), this.crouch).normalize();
      body.parts[n].bone.position.copy(body.parts[n].rest).add(P.set(x * 0.24, 0.34, -0.12).multiplyScalar(this.crouch));
    }
    if (this.air > 0.04) { // legs trail behind, arms reach ahead
      const { x, z } = this.pos, n = Math.sin(this.heading), c = Math.cos(this.heading), y = this.pos.y + this.air, k = flop ? age / FLIGHT : 1 - this.hop / HOP;
      for (const [name, side, up, ahead] of [['arm_l', 0.6, 0.3 - k * 0.1, 0.6], ['arm_r', -0.6, 0.3 - k * 0.1, 0.6], ['leg_l', 0.55, 0.12, -0.95 + k * 0.8], ['leg_r', -0.55, 0.12, -0.95 + k * 0.8]] as const)
        body.reach(name, P.set(x + (c * side + n * ahead) * s, y + up * s, z + (-n * side + c * ahead) * s));
    } else this.feet.update(dt, this.vel, { time: 0.12, slack: 0.12, lift: 0.1 }, 1 + this.squash * 0.22 - H * 0.2);
  }
}
