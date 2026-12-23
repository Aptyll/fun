import * as THREE from 'three';
import { DIFFICULTY } from '../game/difficulty';
import { sounds } from '../audio/sounds';
import type { Hit } from '../game/combat';
import { floorAt } from '../game/ground';
import type { Telegraph } from '../world/telegraph';
import { Feet, type Model } from './body';
import { type Arena, clearWay, damp, ease, Enemy, type Nature, type Rank } from './enemy';

export const GEODLING: Nature = {
  kind: 'geodling', surface: 'stone', health: 88, damage: 12, radius: 0.62, height: 1.6, weight: 2.4, scale: 1.05, nimble: 6, turning: 5, menace: 0.38,
};
const HALF: Nature = { ...GEODLING, kind: 'geodling-half', health: 22, damage: 7, radius: 0.42, weight: 1.1, nimble: 10, turning: 10, menace: 0.2 };

const REAR = 0.8, STOMP = 1.9, RING = 5.2, SPREAD = 0.85, SET = 1.05; // rears up, crushes this circle, then a ring runs out this far in SPREAD seconds
const AGAIN = 0.4; // an elite stomps twice, with this pause between
const CROUCH = 0.55, DASH = 0.28, LONG = 3.3, BREATH = 0.8, LANDS = CROUCH + DASH * 0.6; // a half's lunge
const APART = 7.5, SEEK = 4.5; // seconds until two halves look for each other, and for how long
const LEGS = ['fl', 'fr', 'bl', 'br'];
const P = new THREE.Vector3(), Q = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

/**
 * Walking geode. Its stomp sends a ring along the floor: step out of the circle, then roll through the ring. Beaten, it cracks
 * in two and each half fights on. Leave both standing too long and they close up again, once.
 */
export class Geodling extends Enemy {
  private feet: Feet;
  private wait: number; private stomps = 0; private firm = 0;
  private ring: Telegraph | null = null; private rang = false;
  private sink = 1; private lift = 0; private bright = 0; private crack = 0; private step = 0;

  /** `mended`: closed up again after breaking once. The next time it breaks for good. */
  constructor(model: Model, arena: Arena, x: number, z: number, heading: number, rank: Rank, private mended = false) {
    super(GEODLING, model, arena, x, z, heading, rank);
    this.wait = 0.3 + arena.rnd() * 0.6;
    this.feet = new Feet(this.body, [['leg_fl', 'leg_br'], ['leg_fr', 'leg_bl']], floorAt);
    this.feet.onStep = () => { this.step = 1; };
    if (mended) { this.noLoot = true; this.sink = 0; this.crack = 1; this.health.current *= 0.5; this.go('close'); }
    this.settle();
    this.feet.plant();
    this.settle();
  }

  get attacking() { return this.state === 'rear' || (this.state === 'set' && this.stomps > 1); }

  protected stagger(hit: Hit) {
    if (hit.power <= 1.4 || this.firm > 0) return false;
    this.firm = 3;
    return true;
  }

  protected think(dt: number) {
    const { hero, warnings } = this.arena, to = this.toHero(P), d = to.length(), facing = Math.atan2(to.x, to.z);
    if (d > 1e-3) to.divideScalar(d);
    this.wait -= dt * DIFFICULTY.tempo; this.firm -= dt;
    switch (this.state) {
      case 'wake':
        this.face = facing;
        if (this.age > 0.8) this.go('stalk');
        break;
      case 'close':
        this.face = facing;
        if (this.age > 0.7) this.go('stalk');
        break;
      case 'stalk':
        this.face = facing;
        this.travel(Q.copy(to).multiplyScalar(THREE.MathUtils.clamp((d - 1.7) * 1.4, -0.4, 1)), 2.9);
        if (hero.down || this.wait > 0 || d > 2.4) break;
        if (this.arena.turn(this, this.elite ? [REAR, REAR * 2 + AGAIN] : [REAR])) { this.stomps = this.elite ? 2 : 1; this.lean(); } else this.wait = 0.15;
        break;
      case 'rear':
        if (this.age < REAR * 0.45) { this.face = facing; this.warning?.at.copy(this.pos); }
        if (this.age > REAR) {
          this.blow('stomp', 6, 1.6);
          this.ring = warnings.start({ shape: 'wave', radius: RING, width: 0.75 }, this.pos, 0, SPREAD);
          this.rang = false;
          sounds.play('slam', { at: this.pos, pitch: 2 });
          this.arena.fx.impact(Q.copy(this.pos).addScaledVector(P.set(Math.sin(this.heading), 0, Math.cos(this.heading)), 0.5).setY(this.pos.y + 0.15), { dir: UP.clone(), surface: 'stone', power: 1.3, floor: this.pos.y });
          this.go('set');
        }
        break;
      case 'set': // its feet are stuck in the floor
        if (this.stomps > 1 && this.age > AGAIN) { this.stomps--; this.lean(); }
        else if (this.age > SET) { this.wait = 0.9 + this.arena.rnd() * 1.1; this.go('stalk'); }
        break;
      case 'stagger':
        if (this.age > 0.7) this.go('stalk');
        break;
    }
  }

  private lean() {
    this.warning = this.arena.warnings.start({ shape: 'circle', radius: STOMP * this.body.root.scale.x }, this.pos, 0, REAR);
    sounds.play('step.stone', { at: this.pos, pitch: -6, gain: 3 });
    this.go('rear');
  }

  /** The ring keeps running whatever happens to the one that sent it, so the paint never lies. */
  private spread() {
    const { hero, fight } = this.arena, { ring } = this;
    if (!ring) return;
    if (!this.rang && !hero.down && ring.progress > 0.12 && ring.covers(hero.pos, hero.radius * 0.4)) {
      this.rang = true;
      fight.strike(hero, { from: null, dir: hero.pos.clone().sub(ring.at).setY(0), kind: 'quake', damage: this.damage * 0.6, push: 3, power: 1 });
    }
    if (ring.progress >= 1) this.ring = null;
  }

  protected override crumble(hit: Hit) {
    this.ring?.cancel();
    if (this.mended) { super.crumble(hit); return; }
    const { arena, pos, level } = this, c = Math.cos(this.heading), s = Math.sin(this.heading);
    arena.fx.impact(Q.copy(pos).setY(pos.y + 0.8), { dir: UP.clone(), surface: 'arcane', power: 1.4, floor: pos.y });
    const pair = ([1, -1] as const).map((side) => new Half(this.body.model, arena, pos.x + c * side * 0.4, pos.z - s * side * 0.4, this.heading, { level, elite: false }, side, this.body.root.scale.x, hit.shove));
    pair[0].twin = pair[1]; pair[1].twin = pair[0];
    for (const h of pair) { h.home.copy(this.home).addScaledVector(Q.set(c, 0, -s), h.half * 0.7); arena.join(h, this); }
    this.vanish();
  }

  override update(dt: number) { super.update(dt); this.spread(); }

  protected animate(dt: number) {
    const { body, state, age } = this, t = this.arena.time, seed = this.home.x + this.home.z * 1.7, hidden = state === 'asleep', v = Math.hypot(this.vel.x, this.vel.z);
    const rear = state === 'rear' ? ease(0, REAR * 0.6, age) : 0, drop = state === 'rear' ? ease(REAR - 0.12, REAR, age) : 0, set = state === 'set' ? 1 - ease(SET - 0.35, SET, age) : 0;
    const hit = state === 'stagger' ? 1 - ease(0.2, 0.7, age) : 0, wake = state === 'wake' ? Math.sin(Math.PI * Math.min(1, age / 0.8)) : 0, close = state === 'close' ? 1 - ease(0, 0.5, age) : 0;
    this.sink = damp(this.sink, hidden ? 1 : set * 0.55, state === 'set' ? 40 : hidden ? 4 : 10, dt);
    this.lift = damp(this.lift, rear * (1 - drop), drop > 0 ? 60 : 11, dt);
    this.crack = damp(this.crack, close + rear * 0.35 * (1 - drop) + set * 0.2 + hit * 0.5 + wake * 0.4 + (1 - this.health.ratio) * 0.35, 12, dt);
    this.step = damp(this.step, 0, 13, dt);
    this.bright = damp(this.bright, hidden ? 0.05 : 0.8 + rear * 2.2 + close * 2 - set * 0.4 - hit * 0.3 + (1 - this.health.ratio) * 0.5, 14, dt);
    body.glow = this.bright;
    const shake = wake * Math.sin(t * 52) * 0.05 + hit * Math.sin(age * 26) * 0.08, waddle = Math.sin(this.age * 8) * 0.05 * Math.min(1, v * 0.5);
    body.pose('body', -this.lift * 0.42 + set * 0.12 + Math.min(0.1, v * 0.03), 0, waddle + shake, 0, -this.sink * 0.17 + this.lift * 0.42 - this.step * 0.035 + (hidden ? 0 : Math.sin(t * 2.2 + seed) * 0.01), -this.lift * 0.1);
    for (const [n, side] of [['half_l', 1], ['half_r', -1]] as const) body.pose(n, 0, side * this.crack * 0.1, side * -this.crack * 0.13, side * this.crack * 0.07, 0, 0);
    this.feet.update(dt, this.vel, { time: 0.17, slack: 0.09 + v * 0.09, lift: 0.18 }, 1 - (hidden ? 0.15 : 0));
    if (this.lift > 0.03) for (const l of ['fl', 'fr']) { // forefeet off the ground
      const f = this.feet.feet.find((o) => o.limb === `leg_${l}`)!, up = this.lift * 0.75;
      body.reach(f.limb, P.copy(f.at).addScaledVector(Q.set(Math.sin(this.heading), 0, Math.cos(this.heading)), up * 0.25).setY(f.at.y + up));
    }
  }
}

/** Half of a broken Geodling: two legs, one eye and a temper. Lunges along a line, and looks for its other half. */
class Half extends Enemy {
  twin: Half | null = null;
  private feet: Feet;
  private wait: number; private spin: number; private apart = APART;
  private from = new THREE.Vector3(); private way = new THREE.Vector3(); private dealt = false;
  private roll = 0; private hop = 0; private bright = 1; private sink = 0; private tilt = 0;

  constructor(model: Model, arena: Arena, x: number, z: number, heading: number, rank: Rank, readonly half: 1 | -1, scale: number, push: THREE.Vector3) {
    super({ ...HALF, scale }, model, arena, x, z, heading, rank);
    this.noLoot = true; // the whole one already paid
    this.spin = half;
    this.wait = 0.8 + arena.rnd() * 0.8 + (half > 0 ? 0 : 0.6);
    this.vel.set(Math.cos(heading) * half * 5, 0, -Math.sin(heading) * half * 5).addScaledVector(push, 0.5);
    this.feet = new Feet(this.body, half > 0 ? [['leg_fl'], ['leg_bl']] : [['leg_fr'], ['leg_br']], floorAt);
    for (const f of this.feet.feet) f.home.x -= half * 0.3; // it stands where its own middle is
    this.go('tumble');
    this.settle();
    this.feet.plant();
    this.settle();
  }

  get attacking() { return this.state === 'crouch' || this.state === 'dash'; }
  private get free() { return this.hunting && (this.state === 'stalk' || this.state === 'seek'); }

  protected stagger() { this.apart = Math.max(this.apart, 2.5); return this.state !== 'dash'; }

  protected think(dt: number) {
    const { hero, warnings, rnd } = this.arena, to = this.toHero(P), d = to.length(), facing = Math.atan2(to.x, to.z), twin = this.twin && !this.twin.health.dead ? this.twin : null;
    if (d > 1e-3) to.divideScalar(d);
    this.wait -= dt * DIFFICULTY.tempo; this.apart -= dt;
    switch (this.state) {
      case 'tumble':
        this.pace = 0;
        if (this.age > 0.55) this.go('stalk');
        break;
      case 'wake':
        this.face = facing;
        this.apart = APART;
        if (this.age > 0.4) this.go('stalk');
        break;
      case 'stalk': {
        this.face = facing;
        if (twin && this.apart < 0 && twin.apart < 0 && twin.free) { this.go('seek'); sounds.play('hit.arcane', { at: this.pos, pitch: 7, gain: -6 }); break; }
        const far = d - 2.9;
        this.travel(Q.set(to.z, 0, -to.x).multiplyScalar(this.spin * (1 - ease(0.4, 2.5, Math.abs(far))) * 0.8).addScaledVector(to, THREE.MathUtils.clamp(far, -1, 1)), 4.3);
        if (hero.down || this.wait > 0 || d < 1.2 || d > 3.6) break;
        if (clearWay(this.pos, Q.copy(this.pos).addScaledVector(to, LONG), this.radius * 0.7) && this.arena.turn(this, [LANDS])) {
          this.warning = warnings.start({ shape: 'lane', length: LONG + this.radius, width: 0.95 }, this.pos, facing, LANDS);
          this.way.copy(to);
          sounds.play('step.stone', { at: this.pos, pitch: 2 });
          this.go('crouch');
        } else { this.wait = 0.15; if (rnd() < 0.1) this.spin *= -1; }
        break;
      }
      case 'crouch':
        if (this.age < CROUCH * 0.5) { this.way.copy(to); if (this.warning) { this.warning.heading = facing; this.warning.at.copy(this.pos); } }
        this.face = Math.atan2(this.way.x, this.way.z);
        if (this.age > CROUCH) { this.from.copy(this.pos); this.dealt = false; this.go('dash'); sounds.play('swing.light', { at: this.pos, pitch: -4 }); }
        break;
      case 'dash': {
        const k = Math.min(1, this.age / DASH);
        this.vel.set(0, 0, 0);
        this.pos.x = this.from.x + this.way.x * LONG * k; this.pos.z = this.from.z + this.way.z * LONG * k;
        if (!this.dealt && this.pos.distanceTo(hero.pos) < this.radius + hero.radius + 0.25 && this.warning?.covers(hero.pos, hero.radius * 0.5)) {
          this.dealt = true;
          this.arena.fight.strike(hero, { from: this, kind: 'dash', damage: this.damage, push: 4, power: 1 });
        }
        if (k === 1) { this.warning = null; this.feet.plant(); this.go('rest'); }
        break;
      }
      case 'rest':
        if (this.age > BREATH) { this.wait = 1.1 + rnd() * 1.4; this.go('stalk'); }
        break;
      case 'seek': { // back to the other half: catch one before they meet
        if (!twin || this.age > SEEK || !twin.free) { this.apart = 3; this.go('stalk'); break; }
        const near = P.subVectors(twin.pos, this.pos).setY(0), gap = near.length();
        this.face = Math.atan2(near.x, near.z);
        this.travel(near.divideScalar(Math.max(gap, 1e-3)), 3.1);
        if (twin.state === 'seek' && gap < this.radius + twin.radius + 0.35) this.mend(twin);
        break;
      }
      case 'stagger':
        if (this.age > 0.45) this.go('stalk');
        break;
    }
  }

  private mend(twin: Half) {
    const { arena, level } = this, mid = P.addVectors(this.pos, twin.pos).multiplyScalar(0.5), whole = new Geodling(this.body.model, arena, mid.x, mid.z, this.heading, { level, elite: false }, true);
    whole.home.addVectors(this.home, twin.home).multiplyScalar(0.5);
    arena.fx.impact(Q.copy(whole.pos).setY(whole.pos.y + 0.8), { dir: UP.clone(), surface: 'arcane', power: 1.5, floor: whole.pos.y });
    sounds.play('break.arcane', { at: whole.pos, pitch: -5 });
    arena.join(whole, this);
    this.vanish(); twin.vanish();
  }

  protected animate(dt: number) {
    const { body, state, age, half: side } = this, t = this.arena.time, hidden = state === 'asleep', v = Math.hypot(this.vel.x, this.vel.z);
    const crouch = state === 'crouch' ? ease(0, CROUCH * 0.7, age) : 0, dash = state === 'dash', rest = state === 'rest' ? 1 - ease(0.45, BREATH, age) : 0, hit = state === 'stagger' ? 1 - ease(0.1, 0.45, age) : 0, tumble = state === 'tumble' ? 1 - ease(0.15, 0.55, age) : 0, seek = state === 'seek' ? 1 : 0;
    this.sink = damp(this.sink, hidden ? 1 : crouch * 0.55 + rest * 0.5, hidden ? 4 : 16, dt);
    this.tilt = damp(this.tilt, crouch * -0.25 + rest * 0.2 - hit * 0.35 + Math.min(0.14, v * 0.03), 14, dt);
    this.roll = dash ? Math.min(1, age / DASH) * Math.PI * 2 : 0;
    this.hop = state === 'tumble' ? Math.sin(Math.PI * Math.min(1, age / 0.45)) * 0.5 : dash ? Math.sin(Math.PI * Math.min(1, age / DASH)) * 0.35 : damp(this.hop, Math.abs(Math.sin(t * 9 + side)) * 0.09 * Math.min(1, v * 0.5), 20, dt);
    this.bright = damp(this.bright, hidden ? 0.05 : 0.9 + crouch * 2 + (dash ? 1.4 : 0) + seek * (1.6 + 1.2 * Math.sin(t * 14)) - rest * 0.4, 16, dt);
    body.glow = this.bright;
    const lean = side * (0.10 + tumble * 1.1) + Math.sin(t * 9) * 0.05 * Math.min(1, v * 0.5), c = Math.cos(this.roll), s = Math.sin(this.roll), high = 0.5; // it rolls around its middle, not its feet
    body.pose('body', this.tilt + this.roll, 0, -lean, -side * 0.3 + lean * 0.35, -this.sink * 0.16 + this.hop + high * (1 - c), -high * s);
    body.hide(side > 0 ? 'half_r' : 'half_l');
    if (!dash && this.hop < 0.2) this.feet.update(dt, this.vel, { time: 0.11, slack: 0.06 + v * 0.05, lift: 0.14 });
    else for (const l of LEGS) if (l.endsWith(side > 0 ? 'l' : 'r')) { body.pose(`leg_${l}`); body.pose(`shin_${l}`); } // tucked in
  }
}
