import * as THREE from 'three';
import { type CombatFx, TRAILS } from '../world/combatfx';
import { damp, wrap } from '../game/ease';
import { floorAt, glide } from '../game/ground';
import { ATTACKS, TEMPO } from '../hero/attacks';
import { Feet, Join, Momentum } from '../hero/body';
import { ease, standing, stepLegs, strideLength, swingArms } from '../hero/gait';
import { type Move, REST, TRAIL } from '../hero/moves';
import { AT, mix, type Pose, sample, SIZE } from '../hero/pose';
import { CLIPS, styleFor } from '../hero/styles';
import type { Figure } from './figure';

const buffer = (): Pose => new Float64Array(SIZE);
const GAIN = 9, BRAKE = 12; // softer than the hero, who answers to a key
const none = new THREE.Vector3(), base3 = new THREE.Vector3(), tip3 = new THREE.Vector3();

/** The same pose with both hands together in front of the chest and the face bent over them. */
function CUPPED(from: Pose, out: Pose) {
  out.set(from);
  out.set([-0.065, 1.09, 0.33], AT.grip); out.set([0.35, 0.75, 0.55], AT.blade); out.set([0.9, -0.3, 0.1], AT.flat);
  out.set([0.065, 1.09, 0.33], AT.free); out[AT.two] = 0; out.set([0.05, 0.05], AT.elbow);
  out[AT.head] += 0.2;
  return out;
}

/**
 * Moves one adventurer over the ground and gives their figure its pose. It uses the hero's clips, steps and blends, but none of the hero's play:
 * no energy, no queue of presses, no forms. Without a figure only the place on the ground is kept.
 */
export class Walker {
  readonly vel = new THREE.Vector3();
  heading = 0;
  /** For gestures: may change the pose about to be taken. */
  staged: ((p: Pose) => void) | null = null;
  move: Move | null = null;
  figure: Figure | null = null;
  /** The blow of the current swing lands now. */
  onLand: ((m: Move) => void) | null = null;
  style = styleFor();
  /** Seconds the blade stays ready after the last blow. */
  alertFor = 0;
  /** Holds something small in both hands, close to the chest. The blade lies beside them meanwhile. */
  cups = false;
  private cupped = 0;
  private shove = new THREE.Vector3();
  private aim: number | null = null; private lunge = 0;
  private moveT = 0; private travelled = 0; private combo = 0;
  private phase = Math.random(); private alert = 0; private legs = 1; private stepping = 1; private turn = 0; private carry = 0;
  private out = REST.slice(); private last = REST.slice(); private rate = buffer(); private a = buffer(); private b = buffer();
  private join = new Join(); private sway = new Momentum(); private feet: Feet | null = null;
  private fresh = true; private lastAt = new THREE.Vector3(); private lastTurn = 0; private lastTrail = 0;
  private skipped = 0;

  constructor(readonly pos: THREE.Vector3, private seed: number, private fx: CombatFx) {}

  get down() { return this.move === 'fall'; }
  /** May begin something new. */
  get free() { return !this.move; }

  place(x: number, z: number, heading: number) {
    this.pos.set(x, floorAt(x, z), z); this.heading = heading;
    this.vel.set(0, 0, 0); this.shove.set(0, 0, 0);
    this.move = this.aim = null; this.renew();
  }

  /** Gets a body, or gives it back. */
  wear(f: Figure | null) {
    this.figure = f;
    f?.trail.clear(); f?.trail.restyle(TRAILS[this.style.trail]);
    if (f) this.feet = new Feet([f.rig.joints.footL.rest, f.rig.joints.footR.rest], f.rig.scale);
    this.renew();
  }
  private renew() { this.fresh = true; this.join.stop(); this.sway.clear(this.vel); this.rate.fill(0); if (this.feet) this.feet.mode = null; }

  wield(kind: string) { this.style = styleFor(kind); this.figure?.trail.restyle(TRAILS[this.style.trail]); }

  push(v: THREE.Vector3) { this.shove.copy(v); }

  /** Begins the next blow of the chain toward `heading`, stepping up to `lunge` metres closer. */
  swing(heading: number, gap: number) {
    const m = this.style.chain[this.combo++ % this.style.chain.length], A = ATTACKS[m]!;
    this.begin(m);
    this.aim = heading;
    this.lunge = A.step ? Math.min(A.step, Math.max(0, gap - A.reach * 0.6)) : 0;
    this.alertFor = 5;
  }

  begin(m: Move) {
    const v = Math.hypot(this.vel.x, this.vel.z);
    this.legs = CLIPS[m].layered && v > 0.7 ? 0 : 1;
    if (!this.fresh) this.join.start(this.out, this.rate, m === 'hit' ? 0.06 : 0.12, this.legs > 0.5);
    this.move = m; this.moveT = 0; this.travelled = 0; this.aim = null; this.lunge = 0;
  }

  /** `want` is a velocity in m/s. `face` turns them elsewhere. `near`: close enough to the camera for planted feet. */
  update(dt: number, t: number, want: THREE.Vector3, face: number | null, bodies: { x: number; z: number; r: number }[], near: boolean) {
    const M0 = this.move ? CLIPS[this.move] : null, was = this.moveT;
    let M = M0;
    if (M) {
      this.moveT += dt * (TEMPO[this.move!] ?? 1) * (ATTACKS[this.move!] ? 0.85 : 1);
      if (!M.hold && this.moveT >= (ATTACKS[this.move!] ? Math.max(M.free, M.length * 0.8) : M.length)) {
        this.join.start(this.out, this.rate, 0.28, true);
        this.move = this.aim = M = null;
        if (this.feet) this.feet.mode = null;
      }
    }
    const rooted = M ? (M.layered ? 0.6 : 0) : 1, k = want.lengthSq() > 0.01 ? GAIN : BRAKE;
    this.vel.x = damp(this.vel.x, want.x * rooted, k, dt); this.vel.z = damp(this.vel.z, want.z * rooted, k, dt);
    const { x: x0, z: z0 } = this.pos;
    glide(this.pos, (this.vel.x + this.shove.x) * dt, (this.vel.z + this.shove.z) * dt, 0.35, bodies);
    const v = Math.hypot(this.vel.x, this.vel.z), went = dt > 0 ? Math.hypot(this.pos.x - x0, this.pos.z - z0) / dt : v, gait = Math.min(v, went);
    this.shove.multiplyScalar(Math.exp(-9 * dt));
    const to = this.aim ?? face ?? (v > 0.3 ? Math.atan2(this.vel.x, this.vel.z) : null), d = to === null || this.down ? 0 : wrap(to - this.heading);
    this.heading += d * (1 - Math.exp(-(this.aim !== null ? 22 : 9) * dt));
    this.turn = damp(this.turn, v > 0.4 ? d : 0, 6, dt);
    if (M && this.lunge > 0) {
      const end = M.strikes?.[0] ?? 0.2, part = Math.min(1, (this.moveT - was) / Math.max(1e-3, end - was)) * this.lunge;
      this.lunge -= part;
      glide(this.pos, Math.sin(this.heading) * part, Math.cos(this.heading) * part, 0.35, bodies);
    }
    this.pos.y = damp(this.pos.y, floorAt(this.pos.x, this.pos.z), 16, dt);
    this.alertFor = Math.max(0, this.alertFor - dt);
    if (this.figure) this.show(dt, t, M, gait, near);
    if (M) for (const s of M.strikes ?? []) if (this.moveT >= s && was < s) this.onLand?.(this.move!);
    const { figure } = this;
    if (figure) figure.flash.value = Math.max(0, figure.flash.value - dt * 4.5);
  }

  private show(dt: number, t: number, M: (typeof CLIPS)[Move] | null, gait: number, near: boolean) {
    const { a: base, out, style } = this, dir = wrap(Math.atan2(this.vel.x, this.vel.z) - this.heading), moving = gait > 0.05, mx = moving ? Math.sin(dir) : 0, mz = moving ? Math.cos(dir) : 1;
    const scale = this.figure!.rig.scale;
    this.stepping = damp(this.stepping, Math.max(0.8, gait), 9, dt);
    this.phase = (this.phase + (gait * dt) / scale / strideLength(this.stepping, Math.abs(mx))) % 1;
    // far away every second frame is enough: they are small, and nobody counts their steps
    this.skipped += dt;
    if (!near && !M && !this.fresh && this.skipped < 0.03) return;
    dt = this.skipped; this.skipped = 0;
    const go = ease(0.15, 1.3, gait), jog = ease(1.2, 3.6, gait), feet = near ? this.feet! : null;
    this.alert = damp(this.alert, this.alertFor > 0 ? 1 : 0, this.alertFor > 0 ? 14 : 3, dt);
    this.carry = damp(this.carry, go, 7, dt);
    mix(base, REST, style.guard, this.alert);
    this.breathe(base, t + this.seed, 1 - go);
    if (go > 0 || this.carry > 0.01) {
      const lower = base.slice(0, AT.spine);
      mix(base, base, TRAIL, Math.min(this.carry, 0.2 + jog) * (1 - this.alert * 0.3));
      base.set(lower);
      stepLegs(base, this.phase, this.stepping, mx, mz, go);
      swingArms(base, this.phase, gait, mz, this.carry);
      base[AT.hipR + 2] += this.turn * 0.2 * jog; base[AT.spine + 1] += this.turn * 0.3 * go; base[AT.head + 1] += this.turn * 0.5 * go;
    }
    this.sway.update(base, dt, this.vel, this.heading, M ? (M.layered ? 0.5 : 0) : 1);
    if (feet && !M) {
      if (go < 0.02) { if (feet.mode !== 'stand') feet.take(this.fresh ? base : out, this.pos, this.heading); feet.update(base, dt, this.pos, this.heading, none); }
      else { if (feet.mode !== 'walk') feet.go(this.fresh ? base : out, base, this.heading); feet.walk(base, dt, this.phase, standing(this.stepping), this.pos, this.heading); }
    } else if (this.feet) this.feet.mode = null;

    let cut = 0;
    if (M) {
      const p = sample(M, this.moveT, this.b);
      this.legs = damp(this.legs, M.layered && gait > 0.7 ? 0 : 1, 14, dt);
      const step = (p[AT.travel] - this.travelled) * scale * (M.layered ? this.legs : 1);
      this.travelled = p[AT.travel];
      p[AT.footL + 2] -= this.travelled; p[AT.footR + 2] -= this.travelled; p[AT.travel] = 0;
      if (step) glide(this.pos, Math.sin(this.heading) * step, Math.cos(this.heading) * step);
      p[AT.spine + 1] += (p[AT.hipR + 1] - base[AT.hipR + 1]) * (1 - this.legs) * 0.8;
      mix(out, base, p, 1, this.legs);
      cut = p[AT.trail];
    } else { this.legs = 1; out.set(base); }
    if (this.fresh) this.join.stop();
    this.join.apply(out, dt);
    if (dt > 0 && !this.fresh) for (let i = 0; i < SIZE; i++) this.rate[i] = (out[i] - this.last[i]) / dt;
    this.staged?.(out);
    this.cupped = damp(this.cupped, this.cups ? 1 : 0, 4, dt);
    if (this.cupped > 0.01) mix(out, out, CUPPED(out, this.b), this.cupped);
    this.draw(dt, t, cut);
    this.last.set(out); this.lastAt.copy(this.pos); this.lastTurn = this.heading; this.lastTrail = cut;
    this.fresh = false;
  }

  private draw(dt: number, t: number, cut: number) {
    const f = this.figure!, { trail } = f;
    const mark = (at: number, power: number) => trail.add(at, f.blade(0.33, base3), f.blade(1.66, tip3), power);
    // the ribbon follows an arc, so a swing gets poses in between, as the hero's does
    if ((cut > 0.02 || this.lastTrail > 0.02) && !this.fresh && dt > 0) for (let k = 1; k < 3; k++) {
      const u = k / 3;
      f.trace(mix(this.b, this.last, this.out, u), this.lastAt.lerp(this.pos, 1 / (4 - k)), this.lastTurn + wrap(this.heading - this.lastTurn) * u);
      mark(t - dt * (1 - u), (this.lastTrail + (cut - this.lastTrail) * u) * 0.7);
    }
    f.laid = this.cups;
    f.pose(this.out, this.pos, this.heading, dt, t, this.fresh);
    mark(t, cut * 0.7);
    trail.update(t);
  }

  private breathe(p: Pose, t: number, w: number) {
    const br = Math.sin(t * 1.9), sway = Math.sin(t * 0.55), glance = ease(0.55, 0.8, Math.sin(t * 0.43 + 0.6)) - ease(0.6, 0.85, Math.sin(t * 0.31 + 3.9));
    p[AT.hip + 1] -= w * 0.006 * br; p[AT.hip] += w * 0.018 * sway; p[AT.hipR + 2] += w * 0.02 * sway;
    p[AT.spine] -= w * 0.022 * br; p[AT.spine + 2] -= w * 0.022 * sway;
    p[AT.head] += w * (0.012 * br + 0.05 * Math.abs(glance)); p[AT.head + 1] += w * glance * 0.6;
    p[AT.grip + 1] += w * 0.01 * br; p[AT.free + 1] += w * 0.008 * br; p[AT.free + 2] += w * 0.03 * sway;
  }

  /** Dust where a heavy blow comes down. */
  crack() { this.fx.dust(new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading)).multiplyScalar(1.6).add(this.pos), 'stone', 0.6, this.pos.y); }
}
