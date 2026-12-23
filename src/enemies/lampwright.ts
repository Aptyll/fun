import * as THREE from 'three';
import { DIFFICULTY } from '../game/difficulty';
import type { Hit } from '../game/combat';
import { floorAt } from '../game/ground';
import { settings } from '../game/settings';
import { Feet, type Model } from './body';
import { damp } from '../game/ease';
import { type Arena, ease, Enemy, type Nature, type Rank } from './enemy';
import type { Ending } from './remains';
import type { Shine } from './shelter';

export const LAMPWRIGHT: Nature = {
  kind: 'lampwright', surface: 'metal', health: 76, damage: 5, radius: 0.5, height: 2.55, weight: 1.3, scale: 0.98, nimble: 6, turning: 6, menace: 0.4,
};

const LIGHT = 6; // metres its shelter reaches
const DARK = 4.5; // seconds its light stays out after a blow
const LOAD = 0.7, AIR = 0.85, GAP = 0.46, SPARKS = 3, SMALL = 1.05; // sparks one after another, each where the hero is by then
const FLASH = 0.8, GLARE = 2.6, SPENT = 1.1, DROP = 0.09; // when cornered: a burst of light, then a moment without any
const P = new THREE.Vector3(), Q = new THREE.Vector3(), W = new THREE.Vector3();

const OUT = 2.8; // seconds after the blow at which its lantern goes out, last of all
/** Nobody is in its clothes any more: coat and cape sink into a heap, and the lantern that was its head rolls on. The light in it turns gold again, and goes out last of all. */
const END: Ending = {
  lasting: ['lantern', 'lamp', 'coat', 'cape', 'scarf', 'head'], fan: 0.3, go: [0.8, 3], up: [0.4, 2], lies: 1.7,
  parts: {
    coat: { wait: 0.04, go: 1.1, up: 0, spin: 0, slumps: 0.15 },
    cape: { wait: 0.06, go: 1.7, up: 0.2, spin: 0, slumps: 0.22, bed: 0.1 },
    scarf: { wait: 0.05, go: 2.3, up: 0.9, aside: 0.5, spin: 1.5 },
    head: { wait: 0.03, go: 3.3, up: 2.4, aside: 0.05, spin: 4.5, skids: true, tips: true, stays: 1.0 },
    lamp: { go: 3.4, up: 2.4, aside: 0.5, spin: 5 },
    lantern: { go: 3, up: 2.8, aside: -0.45, spin: 5 },
  },
};

/**
 * Old lamp-keeper that has lost its way. Everyone in its light takes far less from each blow, so it is the one to reach first, and it knows:
 * it keeps behind the others and backs away. Any blow puts its light out for a while.
 */
export class Lampwright extends Enemy {
  override readonly keepsLight = true;
  protected override ending = END;
  private feet: Feet; private shine: Shine;
  private spin: number; private reload: number; private scared = 0; private dark = 0; private calmFor = 0;
  private thrown = 0; private many = SPARKS; private friends = 0;
  // eased pose values
  private raise = 0; private strike = 0; private toss = 0; private lift = 0; private bow = 0; private bright = 0; private step = 0;
  private hand = new THREE.Vector3(); private staff = new THREE.Vector3(); private set = false;
  private sway = { x: 0, z: 0, vx: 0, vz: 0 }; private last = new THREE.Vector3();

  constructor(model: Model, arena: Arena, x: number, z: number, heading: number, rank: Rank) {
    super(LAMPWRIGHT, model, arena, x, z, heading, rank);
    this.spin = arena.rnd() < 0.5 ? -1 : 1;
    this.reload = 0.6 + arena.rnd() * 0.8;
    this.shine = arena.shelter.light(LIGHT * (rank.elite ? 1.25 : 1));
    this.feet = new Feet(this.body, [['leg_l'], ['leg_r', 'arm_l']], floorAt); // the staff walks along
    this.feet.onStep = () => { this.step = 1; };
    this.last.copy(this.pos);
    this.settle();
    this.feet.plant();
    this.settle();
  }

  get attacking() { return this.state === 'toss' || this.state === 'flash'; }

  protected stagger(hit: Hit) {
    if (hit.power < 0.5) return false;
    this.dark = DARK;
    if (this.calmFor > 0 && hit.power <= 1.4) return false; // stopped once, it gets its next move out
    this.calmFor = 2.6;
    return true;
  }

  protected think(dt: number) {
    const { hero, warnings, crowd, rnd } = this.arena, to = this.toHero(P), d = to.length(), size = this.body.root.scale.x;
    if (d > 1e-3) to.divideScalar(d);
    const facing = Math.atan2(to.x, to.z);
    this.reload -= dt * DIFFICULTY.tempo; this.scared -= dt; this.calmFor -= dt; this.dark -= dt;
    this.face = facing;
    switch (this.state) {
      case 'wake':
        if (this.age > 0.95) this.go('stalk');
        break;
      case 'stalk': {
        if (Math.sin(this.age * 0.6 + this.home.x) > 0.995) this.spin *= -1;
        // away from the hero, toward the far side of whoever it shelters
        const away = d < 6 ? -1 : d > 9.5 ? 0.9 : 0, dir = Q.set(to.z, 0, -to.x).multiplyScalar(this.spin * 0.3).addScaledVector(to, away);
        let friends = 0; // there may be nobody left to shelter
        W.set(0, 0, 0);
        for (const o of crowd) if (o !== this && o.hunting && !o.keepsLight && Math.hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z) < 14) { W.add(o.pos); friends++; }
        this.friends = friends;
        if (friends) { W.divideScalar(friends).addScaledVector(to, -2.6).sub(this.pos).setY(0); dir.addScaledVector(W.clampLength(0, 3), 0.33); }
        this.travel(dir.clampLength(0, 1), d < 4 ? 4.1 : 2.8);
        if (hero.down) break;
        if (d < 2.7 * size && this.scared < 0 && this.arena.turn(this, [FLASH])) {
          this.warning = warnings.start({ shape: 'circle', radius: GLARE * size }, this.pos, 0, FLASH);
          this.go('flash');
        } else if (d > 3.2 && d < 13 && this.reload < 0) {
          this.many = this.elite ? SPARKS + 1 : SPARKS;
          if (!this.arena.turn(this, Array.from({ length: this.many }, (_, i) => LOAD + AIR + i * GAP))) { this.reload = 0.15; break; }
          this.thrown = 0;
          this.reload = (friends ? 6 : 3.4) + rnd() * 1.2; // alone, all its light goes into sparks
          this.go('toss');
        }
        break;
      }
      case 'toss':
        if (this.age > LOAD + this.thrown * GAP) this.spark();
        if (this.thrown >= this.many) this.go('tossed');
        break;
      case 'tossed':
        if (this.age > 0.45) this.go('stalk');
        break;
      case 'flash':
        this.warning?.at.copy(this.pos);
        if (this.age >= FLASH) {
          const { fx } = this.arena;
          fx.impact(P.copy(this.pos).setY(this.pos.y + 1), { dir: new THREE.Vector3(0, 1, 0), surface: 'arcane', power: 1.6, floor: this.pos.y });
          fx.billow(this.pos, 1.8, 10);
          this.blow('glare', 12, 1.4, 0.9);
          this.scared = 4; this.dark = Math.max(this.dark, SPENT);
          this.go('spent');
        }
        break;
      case 'spent':
        if (this.age > SPENT) this.go('stalk');
        break;
      case 'stagger':
        if (this.age > 0.6) this.go('stalk');
        break;
    }
  }

  private spark() {
    const { hero, hazards } = this.arena, first = this.thrown++ === 0;
    const at = hero.pos.clone().addScaledVector(hero.vel, first ? 0.2 : 0.35);
    hazards.lob(this, this.body.point('lantern', new THREE.Vector3(), 0, -0.3, 0), at, AIR, SMALL, this.damage, false);
    this.toss = 1;
    this.voice.say('enemy.lampwright.toss');
  }

  update(dt: number) {
    super.update(dt);
    const { shine } = this, on = this.hunting && this.dark <= 0 && this.friends > 0;
    shine.power = damp(shine.power, on ? 1 : 0, on ? 3 : 14, dt);
    if (this.health.dead) return;
    this.body.point('lamp', shine.from, 0, -0.25, 0);
    shine.ground = this.pos.y;
  }

  protected override mourn(dt: number) {
    const { body, arena } = this, { age } = body.remains!, left = 1 - ease(OUT - 0.5, OUT, age), at = body.remains!.where('head', P);
    body.folds = ease(0.05, 0.5, age);
    body.warmth.value = Math.min(1, age / 0.25);
    const gutter = settings.calm ? 1 : 0.8 + 0.2 * Math.sin(age * 31) * Math.sin(age * 17);
    body.glow = 2.2 * left * gutter;
    if (at === null || left <= 0) return;
    if ((this.ember -= dt) > 0) return;
    this.ember = 0.13;
    arena.fx.embers(P, 0.5, { spread: 0.12, light: 0.8 * left * gutter });
  }
  private ember = 0;

  dispose() { this.shine.out(); super.dispose(); }

  protected animate(dt: number) {
    const { body, state, age } = this, t = this.arena.time, seed = this.home.x * 1.3 + this.home.z, asleep = this.hiding, v = Math.hypot(this.vel.x, this.vel.z);
    const load = state === 'toss' ? ease(0, 0.24, age) : 0, flash = state === 'flash' ? ease(0, 0.24, age) * (1 - ease(FLASH - DROP, FLASH, age)) : 0, hit = state === 'stagger' ? 1 - ease(0.2, 0.6, age) : 0;
    const spent = state === 'spent' ? 1 - ease(SPENT * 0.6, SPENT, age) : 0, struck = state === 'flash' ? ease(FLASH - DROP, FLASH, age) : 0, wake = state === 'wake' ? Math.sin(Math.PI * Math.min(1, age / 0.95)) : 0;
    this.raise = damp(this.raise, flash, struck ? 50 : 20, dt); this.strike = damp(this.strike, struck + spent * 0.5, struck ? 45 : 9, dt);
    this.lift = damp(this.lift, load, 20, dt); this.toss = damp(this.toss, 0, 7, dt);
    this.bow = damp(this.bow, asleep ? 0.55 : spent * 0.7 + hit * 0.8, 9, dt); this.step = damp(this.step, 0, 11, dt);
    const flicker = (state === 'wake' || this.dark > 0) && !settings.calm ? (Math.sin(t * 37) * Math.sin(t * 23 + 1) > -0.1 ? 1 : 0.25) : 1, lit = this.dark > 0 ? 0.32 : 1;
    this.bright = damp(this.bright, asleep ? 0.02 : ((0.95 + load * 0.9 + this.toss) * lit + flash * 2.6) * flicker, 16, dt);
    body.glow = this.bright;

    const T = this.toss, L = this.lift * (1 - T), K = this.raise;
    const breath = asleep ? 0 : Math.sin(t * 2.0 + seed), back = Math.max(-1, Math.min(1, (this.vel.x * Math.sin(this.heading) + this.vel.z * Math.cos(this.heading)) / 3));
    body.pose('body', back * 0.13 - this.raise * 0.12 + this.strike * 0.2 + this.toss * 0.3 - L * 0.26 - hit * 0.28, -L * 0.55 + this.toss * 0.5, Math.sin(age * 24) * hit * 0.06 + Math.sin(this.age * 7) * 0.03 * Math.min(1, v), 0, breath * 0.012 - this.step * 0.03 - this.strike * 0.08 + wake * 0.06 + this.raise * 0.1, -L * 0.12);
    body.pose('coat', back * -0.16 + breath * 0.01, 0, Math.sin(t * 2.6 + seed) * 0.02 + Math.sin(this.age * 7) * 0.05 * Math.min(1, v));
    const drawn = Math.max(K, L * 0.8);
    body.stretch('coat', 1 - 0.03 * drawn, 1, 1 - 0.03 * drawn); // the coat is drawn in, all of it goes up into the lantern
    body.pose('cape', -this.raise * 0.05 + this.toss * 0.06, 0, breath * 0.012, 0, breath * 0.008 + this.raise * 0.05, 0);
    body.pose('scarf', Math.sin(t * 3.1 + seed) * 0.12 + back * 0.4, Math.sin(t * 2.3) * 0.2, 0);
    body.pose('head', this.bow * 0.55 - this.raise * 0.25, Math.sin(t * 0.9 + seed) * 0.12 * (1 - this.bow) + hit * Math.sin(age * 21) * 0.3, Math.sin(t * 1.3 + seed) * 0.06 + wake * Math.sin(t * 40) * 0.05, 0, wake * 0.05 + K * 0.06, 0, 1 + 0.2 * K + 0.12 * L);
    body.root.updateMatrixWorld(true);
    this.feet.update(dt, this.vel, { time: 0.17 + 0.05 * (1 - ease(0.5, 3, v)), slack: 0.06 + v * 0.07, lift: 0.1 }, 1);

    // hands in its own axes: x to its left, z ahead
    const s = body.root.scale.x, c = Math.cos(this.heading), n = Math.sin(this.heading), at = (x: number, y: number, z: number) => P.set(this.pos.x + (c * x + n * z) * s, this.pos.y + y * s, this.pos.z + (-n * x + c * z) * s);
    at(-0.52 - L * 0.3 + T * 0.2 - K * 0.2, 1.36 + L * 0.7 + T * 0.12 + K * 0.8 - this.bow * 0.22 + breath * 0.015, 0.46 - L * 1.1 + T * 0.34 - K * 0.3);
    if (this.set) this.hand.lerp(P, 1 - Math.exp(-30 * dt)); else this.hand.copy(P);
    body.reach('arm_r', this.hand);
    if (K > 0.02 || L > 0.02) { // for the flash the staff goes straight up and comes down hard; for a throw it points at whom it is meant for
      const f = this.feet.feet.find((o) => o.limb === 'arm_l')!;
      this.staff.copy(f.at).lerp(at(0.6, 1.1, -0.18), K).lerp(at(0.62, 0.85, -0.65), L);
      body.reach('arm_l', this.staff);
    }
    this.set = true;
    this.hang(dt);
  }

  protected override plumb() { this.hang(0); }

  /** Both lanterns hang from their hooks and lag behind whatever carries them. */
  private hang(dt: number) {
    const { sway } = this, h = Math.min(dt, 1 / 30);
    if (h > 0) {
      const ax = (this.pos.x - this.last.x) / h, az = (this.pos.z - this.last.z) / h, c = Math.cos(this.heading), n = Math.sin(this.heading), side = c * ax - n * az, ahead = n * ax + c * az;
      sway.vx += (-60 * sway.x + ahead * 2.4 + this.toss * 22 - this.lift * 8) * h; sway.vz += (-60 * sway.z - side * 2.4) * h;
      sway.vx *= Math.exp(-3.2 * h); sway.vz *= Math.exp(-3.2 * h);
      sway.x = THREE.MathUtils.clamp(sway.x + sway.vx * h, -1, 1); sway.z = THREE.MathUtils.clamp(sway.z + sway.vz * h, -1, 1);
    }
    this.last.copy(this.pos);
    for (const [name, k] of [['lantern', 1], ['lamp', 0.7]] as const) {
      const { bone } = this.body.parts[name];
      bone.parent!.updateWorldMatrix(true, false);
      bone.quaternion.setFromRotationMatrix(M.extractRotation(bone.parent!.matrixWorld)).invert().multiply(R.setFromEuler(E.set(sway.x * k, this.heading, sway.z * k, 'YXZ')));
    }
  }
}
const M = new THREE.Matrix4(), R = new THREE.Quaternion(), E = new THREE.Euler();
