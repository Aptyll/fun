import * as THREE from 'three';
import { DIFFICULTY } from '../game/difficulty';
import { sounds } from '../audio/sounds';
import type { Hit } from '../game/combat';
import type { Model } from './body';
import { type Arena, clearWay, damp, ease, Enemy, type Nature, type Rank } from './enemy';

export const GALEWING: Nature = {
  kind: 'galewing', surface: 'metal', health: 62, damage: 17, radius: 0.6, height: 2, weight: 1.6, scale: 1.1, nimble: 3.5, turning: 6, menace: 0.34,
};

const LIFT = 0.85, AIM = 0.55, WIND = 7.6, OPEN = 0.36; // wings go up, follows the hero until AIM, then a gust this far and this wide
const TUCK = 0.9, SWOOP = 0.55, LONG = 9.4, WIDE = 1.9; // the dive along a line, as wide as its half-folded wings
const PASS = TUCK + SWOOP * 0.45; // about when it reaches the hero
const RUNDOWN = 2.1, REWIND = 0.6; // out of spring on the ground, then up again
const P = new THREE.Vector3(), Q = new THREE.Vector3(), SAND = new THREE.Color(0.84, 0.62, 0.42);

/**
 * Wind-up bird from the stranded sky-ship. Circles out of reach and shoves the hero about with gusts, which hardly hurt but carry
 * them where they don't want to be. Then it swoops through: step off the line and it lies there with its spring run down.
 */
export class Galewing extends Enemy {
  private spin: number; private wait: number; private spring: number; private firm = 0;
  private from = new THREE.Vector3(); private way = new THREE.Vector3(); private far = LONG; private dealt = false;
  private low = 0.9; private beat = 0; private lift = 0; private fold = 1; private bank = 0; private nose = 0; private key = 0; private bright = 0;

  constructor(model: Model, arena: Arena, x: number, z: number, heading: number, rank: Rank) {
    super(GALEWING, model, arena, x, z, heading, rank);
    this.spin = arena.rnd() < 0.5 ? -1 : 1;
    this.wait = 0.1 + arena.rnd() * 0.5;
    this.spring = 0; // it opens with the swoop, so everyone gets to see it
    this.settle();
  }

  /** Gusts before it swoops. */
  private turns() { return this.elite ? 1 : 1 + Math.round(this.arena.rnd()); }

  get attacking() { return this.state === 'lift' || this.state === 'tuck' || this.state === 'swoop'; }

  protected stagger(hit: Hit) {
    if (this.state === 'swoop' || this.state === 'rundown') return false; // it is down already, and hitting it must not wake it early
    if (hit.power <= 1.4 && (this.firm > 0 || this.state === 'tuck')) return false; // once it tucks its wings only a heavy blow stops it
    this.firm = 2.5;
    return true;
  }

  protected think(dt: number) {
    const { hero, warnings, rnd } = this.arena, to = this.toHero(P), d = to.length(), facing = Math.atan2(to.x, to.z);
    if (d > 1e-3) to.divideScalar(d);
    this.wait -= dt * DIFFICULTY.tempo; this.firm -= dt;
    switch (this.state) {
      case 'wake':
        this.face = facing;
        if (this.age > 0.9) this.go('stalk');
        break;
      case 'stalk': {
        this.face = facing;
        if (Math.sin(this.age * 0.8 + this.home.x) > 0.995) this.spin *= -1;
        const away = d - 5.6;
        this.travel(Q.set(to.z, 0, -to.x).multiplyScalar(this.spin * (1 - ease(0.8, 3, Math.abs(away))) * 0.8).addScaledVector(to, THREE.MathUtils.clamp(away * 0.6, -1, 1)), 4);
        if (hero.down || this.wait > 0 || d > WIND - 0.8) break;
        if (this.spring <= 0 && this.path(to)) {
          if (!this.arena.turn(this, [PASS])) { this.wait = 0.15; break; }
          this.warning = warnings.start({ shape: 'lane', length: this.far, width: WIDE }, this.pos, facing, PASS);
          sounds.play('chest.creak', { at: this.pos, pitch: 3 });
          this.go('tuck');
        } else if (this.arena.turn(this, [LIFT])) {
          this.warning = warnings.start({ shape: 'fan', radius: WIND, arc: OPEN }, this.pos, facing, LIFT);
          sounds.play('swing.light', { at: this.pos, pitch: -8 });
          this.go('lift');
        } else this.wait = 0.15;
        break;
      }
      case 'lift':
        if (this.age < AIM) { this.face = facing; if (this.warning) { this.warning.at.copy(this.pos); this.warning.heading = this.heading; } }
        if (this.age > LIFT) { this.gust(); this.go('blown'); }
        break;
      case 'blown':
        if (this.age > 0.55) { this.spring--; this.wait = this.elite && this.spring <= 0 ? 0 : 0.9 + rnd() * 0.9; this.go('stalk'); }
        break;
      case 'tuck':
        if (this.age < AIM) { this.path(to, true); if (this.warning) { this.warning.at.copy(this.pos); this.warning.heading = Math.atan2(this.way.x, this.way.z); } }
        this.face = Math.atan2(this.way.x, this.way.z);
        if (this.age > TUCK) { this.from.copy(this.pos); this.dealt = false; this.go('swoop'); sounds.play('swing.spin', { at: this.pos, pitch: -3 }); }
        break;
      case 'swoop': {
        const k = Math.min(1, this.age / SWOOP), e = k * (1.5 - 0.5 * k * k);
        this.vel.set(0, 0, 0);
        this.pos.x = this.from.x + this.way.x * this.far * e; this.pos.z = this.from.z + this.way.z * this.far * e;
        if (!this.dealt && !hero.down && Math.hypot(this.pos.x - hero.pos.x, this.pos.z - hero.pos.z) < this.radius + hero.radius + 0.45 && this.warning?.covers(hero.pos, hero.radius * 0.5)) {
          this.dealt = true;
          this.arena.fight.strike(hero, { from: this, kind: 'swoop', damage: this.damage, push: 8, power: 1.6 });
        }
        if (k === 1) { this.warning = null; this.arena.fx.billow(this.pos, 1, 10); sounds.play('land', { at: this.pos, pitch: -2 }); this.go('rundown'); }
        break;
      }
      case 'rundown': // the moment to strike
        if (this.age > RUNDOWN) this.go('rewind');
        break;
      case 'rewind':
        this.face = facing;
        if (this.age > REWIND) { this.spring = this.turns(); this.wait = 0.7 + rnd() * 0.8; this.go('stalk'); }
        break;
      case 'stagger':
        if (this.age > 0.6) this.go('stalk');
        break;
    }
  }

  /** Plans the dive through the hero and out on the other side, as far as the ground is free. Keeps the old length once the line is shown. */
  private path(to: THREE.Vector3, shown = false) {
    for (const far of shown ? [this.far] : [LONG, 7.6]) {
      if (!clearWay(this.pos, Q.copy(this.pos).addScaledVector(to, far), this.radius * 0.7)) continue;
      this.far = far; this.way.copy(to);
      return true;
    }
    return false;
  }

  private gust() {
    const { fx, rnd } = this.arena;
    this.blow('gust', 21, 1, 0.4);
    sounds.play('wave', { at: this.pos, pitch: -6 });
    this.arena.gusts.blow(this.pos, this.heading, WIND, OPEN);
    for (let i = 0; i < 16; i++) {
      const a = this.heading + (rnd() - 0.5) * 2 * OPEN, r = rnd() * WIND * 0.6, s = 9 + rnd() * 8, sx = Math.sin(a), sz = Math.cos(a);
      fx.puff(Q.set(this.pos.x + sx * r, this.pos.y + 0.25 + rnd() * 0.7, this.pos.z + sz * r), P.set(sx * s, 0.3, sz * s), 0.45 + rnd() * 0.35, 0.7 + r * 0.12, SAND);
    }
  }

  protected animate(dt: number) {
    const { body, state, age } = this, t = this.arena.time, seed = this.home.x * 1.1 + this.home.z, hidden = state === 'asleep', v = Math.hypot(this.vel.x, this.vel.z);
    const lift = state === 'lift' ? ease(0, LIFT * 0.6, age) : 0, blown = state === 'blown' ? Math.exp(-age * 5) : 0, tuck = state === 'tuck' ? ease(0, TUCK * 0.7, age) : 0, swoop = state === 'swoop' ? 1 : 0;
    const down = state === 'rundown' ? 1 : 0, rewind = state === 'rewind' ? 1 : 0, hit = state === 'stagger' ? 1 - ease(0.15, 0.6, age) : 0, wake = state === 'wake' ? ease(0.2, 0.9, age) : 1;
    this.low = damp(this.low, hidden || down ? 0.62 : swoop ? 0.42 : tuck * -0.35 + hit * 0.3 + (1 - wake) * 0.6, swoop ? 14 : down ? 16 : 6, dt);
    this.lift = damp(this.lift, lift - blown * 0.9 + tuck * 0.35, blown > 0.4 ? 40 : 12, dt);
    this.fold = damp(this.fold, hidden ? 1 : down ? 0.35 : swoop ? 0.55 : tuck * 0.25, 10, dt);
    this.nose = damp(this.nose, lift * -0.35 + blown * 0.35 + tuck * -0.3 + swoop * 0.28 + down * 0.2 + v * 0.03, 12, dt);
    this.bank = damp(this.bank, hidden || down ? 0 : -(this.vel.x * Math.cos(this.heading) - this.vel.z * Math.sin(this.heading)) * 0.07, 6, dt);
    const flying = hidden || down || swoop ? 0 : 1 - lift * 0.8, quick = state === 'rewind' ? 22 : 10 + v;
    this.beat += dt * quick;
    this.key += dt * (hidden ? 0 : down ? 9 * Math.exp(-age * 3) : rewind ? -22 : 4 + lift * 10 + tuck * 14);
    this.bright = damp(this.bright, hidden ? 0.05 : 0.85 + lift * 1.6 + tuck * 2 + swoop * 1.6 - down * 0.6 - hit * 0.3, 12, dt);
    body.glow = this.bright;

    const flap = Math.sin(this.beat) * 0.42 * flying, tip = Math.sin(this.beat - 0.9) * 0.4 * flying, bob = -Math.cos(this.beat) * 0.05 * flying, twitch = down * Math.sin(t * 24) * Math.exp(-((age * 1.5) % 1.3) * 7) * 0.12;
    body.pose('body', this.nose, twitch, this.bank + hit * Math.sin(age * 22) * 0.2 + down * 0.1, 0, -this.low + bob + Math.sin(t * 1.6 + seed) * 0.05 * flying, 0);
    body.pose('head', -this.nose * 0.7 + down * 0.35 + (hidden ? 0.35 : 0), Math.sin(t * 1.4 + seed) * 0.12 * flying, 0);
    body.pose('jaw', lift * 0.5 + swoop * 0.4 + down * 0.15);
    body.pose('key', 0, 0, 0); // turned below, around its own shaft
    body.parts.key?.bone.rotation.set(0, this.key, 0);
    for (const [n, side] of [['l', 1], ['r', -1]] as const) {
      body.pose(`wing_${n}`, this.lift * -0.15, side * this.fold * 0.75, side * (flap + this.lift * 0.95 - this.fold * 0.25 - down * 0.15) + twitch);
      body.pose(`wingtip_${n}`, 0, side * this.fold * 0.7, side * (tip + this.lift * 0.4 - this.fold * 0.3));
      body.pose(`foot_${n}`, 0.5 * (swoop + flying * 0.4) - lift * 0.4, 0, 0, 0, hidden || down ? 0.04 : 0);
    }
    body.pose('tail_1', -this.nose * 0.6 + Math.sin(this.beat - 1.4) * 0.08 * flying, 0, this.bank * 0.6);
  }
}
