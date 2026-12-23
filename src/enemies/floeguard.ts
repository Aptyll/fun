import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import type { Blow, Hit } from '../game/combat';
import { floorAt } from '../game/ground';
import { Feet, type Model } from './body';
import { type Arena, damp, ease, Enemy, type Nature, type Rank, wrap } from './enemy';

export const FLOEGUARD: Nature = {
  kind: 'floeguard', surface: 'ice', health: 135, damage: 21, radius: 0.85, height: 2.1, weight: 4.5, scale: 1.12, nimble: 3.5, turning: 1.9, menace: 0.55,
};

const COVER = 1.15; // half the angle its shield covers, in radians
const LIFT = 1.05, HOLD = 0.55, STUCK = 1.7; // swing: seconds of warning, of which it still turns, and with its fist in the ice
const AHEAD = 1.9, WIDE = 1.75; // where the swing lands, and how wide
const SHOVE = 0.55, PATIENCE = 4; // shield push: warning, and how many blows on the shield it takes first
const P = new THREE.Vector3(), Q = new THREE.Vector3();

/**
 * Shield bearer. Walks at the hero behind a slab of ice that turns blows aside. Get behind it, wait for its swing, or knock the shield away with
 * two heavy blows. A Drumlin that rolls into it does the same.
 */
export class Floeguard extends Enemy {
  protected lasting = ['shield']; // it is gone in a flurry of snow, and the slab falls over
  protected puffs = 4;
  private feet: Feet;
  private spin: number; private wait: number; private bored = 0; private dents = 0; private dented = 0;
  // eased pose values
  private sink = 1; private lift = 0; private fall = 0; private cover = 1; private push = 0; private rattle = 0; private bright = 0; private thud = 0;
  private hand = new THREE.Vector3(); private held = new THREE.Vector3(); private set = false;

  constructor(model: Model, arena: Arena, x: number, z: number, heading: number, rank: Rank) {
    super(FLOEGUARD, model, arena, x, z, heading, rank);
    this.spin = arena.rnd() < 0.5 ? -1 : 1;
    this.wait = 0.6 + arena.rnd() * 0.6;
    this.feet = new Feet(this.body, [['leg_l'], ['leg_r']], floorAt);
    this.feet.onStep = (at) => { this.thud = 1; if (this.hunting) sounds.play('step.snow', { at, pitch: -7, gain: 2 }); };
    this.settle();
    this.feet.plant();
    this.settle();
  }

  get attacking() { return this.state === 'swing' || this.state === 'shove'; }
  private get open() { return this.state === 'stuck' || this.state === 'stagger'; }

  /** True for a blow that travels along `way` into the shield. */
  private shielded(way: THREE.Vector3) { return !this.open && Math.abs(wrap(Math.atan2(-way.x, -way.z) - this.heading)) < COVER; }

  guard(_: Blow, way: THREE.Vector3) { return this.open ? 1.25 : this.shielded(way) ? 0.08 : 1; }

  hurt(hit: Hit) {
    if (hit.turned && !hit.fatal && !this.asleep) {
      this.rattle = 1;
      this.bored++;
      if (hit.power > 1.4) this.dents += 1; else this.dents += 0.12;
      this.dented = 5;
      hit.shove.multiplyScalar(0.3);
    }
    super.hurt(hit);
  }

  /** Blows from behind hurt but do not stop it. The shield gives way to two heavy blows. */
  protected stagger() {
    if (this.open || this.dents < 2) return false;
    this.dents = 0;
    sounds.play('break.stone', { at: this.pos, pitch: 3 });
    return true;
  }

  /** Something big ran into it. */
  jar() { if (this.health.dead || this.asleep) return; this.dents = 0; this.drop(); this.rattle = 1; this.go('stagger'); }

  protected think(dt: number) {
    const { hero, warnings, fx } = this.arena, to = this.toHero(P), d = to.length(), size = this.body.root.scale.x;
    if (d > 1e-3) to.divideScalar(d);
    const facing = Math.atan2(to.x, to.z), off = Math.abs(wrap(facing - this.heading));
    this.wait -= dt;
    if ((this.dented -= dt) < 0) this.dents = this.bored = 0;
    switch (this.state) {
      case 'wake':
        this.face = facing;
        if (this.age > 1.1) this.go('stalk');
        break;
      case 'stalk': {
        this.face = facing;
        const reach = (AHEAD + WIDE * 0.5) * size, near = d < reach;
        this.travel(near ? Q.set(to.z, 0, -to.x).multiplyScalar(this.spin * 0.35) : Q.copy(to), d > 9 ? 3.2 : 1.7);
        if (hero.down) { this.wait = 1; break; }
        if (this.bored >= PATIENCE && d < 3.2 * size && off < 0.8 && this.arena.turn(this, [SHOVE])) {
          this.bored = 0;
          this.warning = warnings.start({ shape: 'fan', radius: 3 * size, arc: 0.85 }, this.pos, this.heading, SHOVE);
          this.go('shove');
          sounds.play('step.stone', { at: this.pos, pitch: -6, gain: 4 });
        } else if (near && off < 0.7 && this.wait < 0 && this.arena.turn(this, [LIFT])) {
          this.warning = warnings.start({ shape: 'circle', radius: WIDE * size }, this.landing(), 0, LIFT);
          this.go('swing');
          sounds.play('chest.creak', { at: this.pos, pitch: -7 });
        }
        break;
      }
      case 'swing':
        if (this.age < HOLD) { this.face = facing; if (this.warning) this.warning.at.copy(this.landing()); }
        if (this.age >= LIFT) {
          const at = this.landing().clone();
          this.blow('swing', 9, 1.7);
          fx.impact(at.clone().setY(at.y + 0.2), { dir: new THREE.Vector3(0, 1, 0), surface: 'ice', power: 1.7, floor: at.y });
          fx.billow(at, 2, 16); fx.jolt(new THREE.Vector3(0, -1.2, 0));
          sounds.play('slam', { at, pitch: -3 });
          this.go('stuck');
        }
        break;
      case 'stuck':
        if (this.age > STUCK) { this.wait = 1.3 + this.arena.rnd(); this.bored = 0; this.go('stalk'); }
        break;
      case 'shove':
        this.travel(Q.set(Math.sin(this.heading), 0, Math.cos(this.heading)), this.age > SHOVE * 0.7 ? 4 : 0);
        if (this.warning) this.warning.at.copy(this.pos);
        if (this.age >= SHOVE) { sounds.play('swing.heavy', { at: this.pos, pitch: -5 }); this.blow('shove', 15, 1.5, 0.45); fx.billow(this.pos, 1.6, 10); this.wait = Math.max(this.wait, 0.7); this.go('stalk'); }
        break;
      case 'stagger':
        if (this.age > 1.8) { this.wait = 0.8; this.go('stalk'); }
        break;
    }
  }

  private landing() { const s = this.body.root.scale.x, x = this.pos.x + Math.sin(this.heading) * AHEAD * s, z = this.pos.z + Math.cos(this.heading) * AHEAD * s; return Q.set(x, floorAt(x, z), z); }

  protected animate(dt: number) {
    const { body, state, age } = this, t = this.arena.time, seed = this.home.x + this.home.z * 1.7, asleep = state === 'asleep', v = Math.hypot(this.vel.x, this.vel.z);
    const up = state === 'swing' ? ease(0, LIFT * 0.6, age) * (1 - ease(LIFT - 0.13, LIFT, age)) : 0, down = state === 'swing' ? ease(LIFT - 0.13, LIFT, age) : state === 'stuck' ? 1 - ease(STUCK - 0.5, STUCK, age) : 0;
    const wide = state === 'stagger' ? 1 - ease(1.3, 1.8, age) : 0, tug = state === 'stuck' && age > 0.7 ? Math.max(0, Math.sin(age * 13)) * down : 0;
    this.lift = damp(this.lift, up, 14, dt); this.fall = damp(this.fall, down, down === 1 ? 45 : 12, dt);
    this.sink = damp(this.sink, asleep ? 1 : 0, asleep ? 3 : 5, dt);
    this.cover = damp(this.cover, this.open ? 0 : 1, 10, dt);
    this.push = damp(this.push, state === 'shove' ? (age < SHOVE * 0.75 ? -0.6 * ease(0, 0.25, age) : 1.3) : 0, 20, dt);
    this.rattle = damp(this.rattle, 0, 9, dt); this.thud = damp(this.thud, 0, 10, dt);
    this.bright = damp(this.bright, asleep ? 0.03 : 0.85 + up * 2.4 + (state === 'shove' ? 1.4 : 0) - this.fall * 0.4 - wide * 0.5, 14, dt);
    body.glow = this.bright;

    const breath = asleep ? 0 : Math.sin(t * 1.8 + seed) * 0.015, sway = Math.sin(t * 1.1 + seed) * 0.02 * (asleep ? 0 : 1);
    const lean = this.fall * 0.55 - this.lift * 0.28 + this.push * 0.16 + this.sink * 0.22 - wide * 0.24 - this.rattle * 0.05;
    body.pose('body', lean, -this.lift * 0.35 + this.fall * 0.3 + sway, wide * Math.sin(age * 8) * 0.09, 0, breath - this.sink * 0.26 - this.fall * 0.16 - this.thud * 0.03, this.push * 0.15 + this.fall * 0.12);
    body.pose('head', this.sink * 0.45 - lean * 0.5 + wide * 0.2, wide * Math.sin(age * 9) * 0.4 + sway * 2, wide * Math.cos(age * 9) * 0.2, 0, -this.sink * 0.12, 0);
    body.pose('jaw', this.lift * 0.4 + wide * 0.35 + this.fall * 0.15);
    body.root.updateMatrixWorld(true);

    // hands are placed in its own axes (x to its left, z ahead) and the arms follow
    const s = body.root.scale.x, c = Math.cos(this.heading), n = Math.sin(this.heading), put = (o: THREE.Vector3, x: number, y: number, z: number) => o.set(this.pos.x + (c * x + n * z) * s, this.pos.y + y * s, this.pos.z + (-n * x + c * z) * s);
    const L = this.lift, D = this.fall, C = this.cover;
    // fist: hanging, up over the head, down into the ground ahead
    let x = -0.95 + 0.35 * L + 0.75 * D, y = 0.55 + 2.35 * L * (1 - D) - 0.42 * D + tug * 0.12, z = 0.35 - 0.25 * L + 1.05 * D;
    y += this.sink * -0.3 + Math.sin(t * 1.8 + seed + 1) * 0.02; z += Math.sin(this.feet.feet[0].k * Math.PI) * 0.1 * Math.min(1, v);
    put(P, x, y, z);
    if (!this.set) this.hand.copy(P); else this.hand.lerp(P, 1 - Math.exp(-40 * dt));
    // shield: before the body, or swung wide when it is off guard
    x = 0.42 + (1 - C) * 0.85; y = 0.78 - (1 - C) * 0.18 - this.sink * 0.2 + this.rattle * Math.sin(t * 60) * 0.05; z = 0.92 - (1 - C) * 0.75 + this.push * 0.35 - this.rattle * 0.12;
    put(P, x, y, z);
    if (!this.set) this.held.copy(P); else this.held.lerp(P, 1 - Math.exp(-30 * dt));
    this.set = true;
    body.reach('arm_r', this.hand);
    body.reach('arm_l', this.held);
    // the slab stays upright and square to the front, whatever the arm does
    const slab = body.parts.shield.bone;
    slab.parent!.updateWorldMatrix(true, false);
    slab.quaternion.setFromRotationMatrix(M.copy(slab.parent!.matrixWorld)).invert();
    slab.quaternion.multiply(R.setFromEuler(E.set(-0.08 + this.push * 0.12 + (1 - C) * 0.25, this.heading + (1 - C) * 1.0, this.rattle * Math.sin(t * 47) * 0.08, 'YXZ')));
    this.feet.update(dt, this.vel, { time: 0.34, slack: 0.1 + v * 0.16, lift: 0.16 }, 1 + this.fall * 0.25 + this.sink * 0.1);
  }
}
const M = new THREE.Matrix4(), R = new THREE.Quaternion(), E = new THREE.Euler();
