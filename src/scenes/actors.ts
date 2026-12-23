import { type Object3D, Vector3 } from 'three';
import type { Folk } from '../folk/folk';
import { damp, wrap } from '../game/ease';
import type { Hero } from '../hero/hero';
import { AT, type Pose } from '../hero/pose';
import type { Subject } from './camera';
import { type GestureName, type Mood, Playing } from './gestures';
import { ramp } from './track';

export type { GestureName, Mood } from './gestures';

/** Somebody who plays a part in a scene. The hero, today's five characters and the people of the villages all answer to the same calls. */
export interface Actor extends Subject {
  readonly name: string;
  readonly heading: number;
  /** Still on the way, or still in the middle of a gesture. */
  readonly walking: boolean; readonly acting: boolean;
  /** Their mouth or hands move. A line with `by` sets it. */
  talking: boolean;
  /** Goes there on foot, along further points if there are more. */
  walkTo(x: number, z: number, o?: { run?: boolean; then?: [number, number][] }): void;
  /** Turns the whole body. */
  face(heading: number): void;
  /** Turns the head, and keeps following. Null looks ahead again. */
  lookAt(at: Vector3 | Subject | null): void;
  /** Returns how many seconds it takes. `hold` keeps it at its height for so long; the next gesture, or `gesture(null)`, ends that. */
  gesture(name: GestureName | null, o?: { hold?: number }): number;
  mood(name: Mood): void;
  /** Stands there at once, and drops whatever they were doing. */
  place(x: number, z: number, heading: number): void;
}

/** The heading from one place to another. */
export const toward = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.atan2(b.x - a.x, b.z - a.z);

const WALK = 0.34, NEAR = 0.12, STUCK = 0.7; // share of full speed, metres that count as there, seconds of getting nowhere
const MOODS: Record<Mood, { life: number; head: number; spine: number }> = {
  calm: { life: 1, head: 0, spine: 0 }, glad: { life: 1.3, head: -0.1, spine: -0.05 }, worried: { life: 0.75, head: 0.1, spine: 0.08 },
  sad: { life: 0.5, head: 0.34, spine: 0.16 }, surprised: { life: 1.6, head: -0.12, spine: -0.12 },
};
const V = new Vector3();
const point = (at: Vector3 | Subject, out: Vector3) => ('isVector3' in at ? out.copy(at) : out.copy(at.pos).setY(at.pos.y + (at.eyes ?? at.height * 0.92)));

/** The player's hero as an actor. It leaves the hero alone until one of its calls is used. */
export class HeroActor implements Actor {
  readonly name = '';
  talking = false;
  /** Where the stage sends the hero this frame, or null while nobody told them to go anywhere. */
  steer: Vector3 | null = null;
  private way: [number, number][] = []; private fast = false; private stuck = 0;
  private was = new Vector3();
  private turn: number | null = null;
  private eye: Vector3 | Subject | null = null; private watch = 0; private yaw = 0; private tilt = 0;
  private now: Playing | null = null; private old: Playing | null = null; private fade = 0;
  private feel: Mood | null = null; private life = 1; private droop = 0; private bend = 0;
  private used = false;

  constructor(private hero: Hero) {}
  get pos() { return this.hero.pos; }
  get heading() { return this.hero.heading; }
  get height() { return 2.2; } // to the tip of the hood, which stands above what blows can hit
  get eyes() { return 1.88; }
  get walking() { return this.way.length > 0; }
  get acting() { return this.now !== null && !this.now.over; }

  private begin() { if (!this.used) { this.used = true; this.steer = new Vector3(); this.hero.atEase(); } this.hero.staged = this.pose; }

  walkTo(x: number, z: number, o: { run?: boolean; then?: [number, number][] } = {}) {
    this.begin();
    this.way = [[x, z], ...(o.then ?? [])]; this.fast = !!o.run; this.stuck = 0; this.turn = null;
  }
  face(heading: number) { this.begin(); this.turn = heading; }
  lookAt(at: Vector3 | Subject | null) { this.begin(); this.eye = at; }
  gesture(name: GestureName | null, o: { hold?: number } = {}) {
    this.begin();
    if (!name) { this.now?.release(); return 0; }
    this.old = this.now; this.fade = 1;
    this.now = new Playing(name, o.hold);
    return this.now.length;
  }
  mood(name: Mood) { this.begin(); this.feel = name; }
  place(x: number, z: number, heading: number) {
    this.hero.place(x, z, heading);
    this.way = []; this.hero.ghost = false; this.turn = null; this.now = this.old = null; this.eye = null; this.watch = this.yaw = this.tilt = 0;
    this.steer?.set(0, 0, 0);
  }

  /** Every frame, before the hero is moved again. */
  step(dt: number) {
    if (!this.used) return;
    const { hero } = this, steer = this.steer!.set(0, 0, 0), next = this.way[0];
    if (next) {
      const x = next[0] - hero.pos.x, z = next[1] - hero.pos.z, far = Math.hypot(x, z), last = this.way.length === 1, full = this.fast ? 0.9 : WALK;
      this.stuck = hero.pos.distanceTo(this.was) < dt * 0.3 ? this.stuck + dt : 0;
      if (far < (last ? NEAR : 0.5)) this.way.shift();
      else {
        steer.set(x / far, 0, z / far).multiplyScalar(last ? Math.min(full, 0.1 + far * 0.42) : full);
        if (this.stuck > STUCK) hero.ghost = true; // something stands in the way: the scene has to go on
      }
      if (!this.way.length) hero.ghost = false;
    } else if (this.turn !== null) hero.heading += wrap(this.turn - hero.heading) * (1 - Math.exp(-4.5 * dt));
    this.was.copy(hero.pos);

    this.watch = damp(this.watch, this.eye ? 1 : 0, 4, dt);
    if (this.eye) {
      const to = point(this.eye, V).sub(hero.pos), flat = Math.hypot(to.x, to.z), side = wrap(Math.atan2(to.x, to.z) - hero.heading);
      this.yaw = damp(this.yaw, Math.min(1.25, Math.max(-1.25, side)), 5, dt);
      this.tilt = damp(this.tilt, -Math.min(0.7, Math.max(-0.6, Math.atan2(to.y - this.eyes, Math.max(0.3, flat)))), 5, dt);
    }
    this.now?.step(dt); this.old?.step(dt);
    if (this.now?.over) this.now = null;
    this.fade = damp(this.fade, 0, 9, dt);
    if (this.feel) {
      const m = MOODS[this.feel];
      this.life = damp(this.life, m.life, 3, dt); this.droop = damp(this.droop, m.head, 3, dt); this.bend = damp(this.bend, m.spine, 3, dt);
      hero.life = this.life;
    }
  }

  private pose = (out: Pose) => {
    const w = this.watch, waist = this.yaw * 0.28;
    out[AT.head + 1] += (this.yaw - waist * 0.45 - out[AT.head + 1]) * w; out[AT.head] += (this.tilt - out[AT.head]) * w;
    out[AT.spine + 1] += waist * w;
    out[AT.head] += this.droop; out[AT.spine] += this.bend;
    if (this.old && !this.old.over && this.fade > 0.02) this.old.lay(out, this.fade);
    this.now?.lay(out);
  };

  /** Gives the hero back to the player. */
  release() {
    if (!this.used) return;
    this.used = this.hero.ghost = false; this.steer = null; this.way = []; this.now = this.old = null;
    if (this.hero.staged === this.pose) this.hero.staged = null;
    if (this.feel) this.hero.life = 1;
    this.feel = null;
  }
}

/** One of the first five characters, who are built from stiff parts: they turn, look, talk, nod and wave, but have no walk. */
export class FolkActor implements Actor {
  readonly walking = false;
  private left = 0; private long = 1; private what: GestureName | null = null;
  constructor(readonly folk: Folk) { folk.led = { heading: folk.facing, look: null, talking: false, wave: 0, nod: 0, shake: 0 }; }
  private get led() { return this.folk.led!; }
  get name() { return this.folk.def.name; }
  get pos() { return this.folk.pos; }
  get heading() { return this.folk.facing; }
  get height() { return this.folk.def.height; }
  get root(): Object3D { return this.folk.root; }
  get acting() { return this.left > 0; }
  get talking() { return this.led.talking; }
  set talking(on: boolean) { this.led.talking = on; }
  walkTo() { throw new Error(`${this.name} has no walk. Place them, or give the part to one of the villagers.`); }
  face(heading: number) { this.led.heading = heading; }
  lookAt(at: Vector3 | Subject | null) { this.led.look = at ? () => point(at, V) : null; }
  gesture(name: GestureName | null, o: { hold?: number } = {}) { this.what = name; return (this.left = this.long = name ? 1.8 + (o.hold ?? 0) : 0); }
  mood(name: Mood) { if (name === 'glad') this.folk.cheer(2); }
  place(x: number, z: number, heading: number) { this.folk.stand(x, z, heading); this.led.heading = heading; this.left = 0; }
  step(dt: number) {
    this.left = Math.max(0, this.left - dt);
    const t = this.long - this.left, on = this.left > 0 ? ramp(0, 0.3, t) * (1 - ramp(this.long - 0.4, this.long, t)) : 0, { led } = this;
    led.wave = this.what === 'wave' ? on : 0;
    led.nod = this.what === 'nod' || this.what === 'bow' ? on * (this.what === 'bow' ? 0.3 : 0.16 - 0.16 * Math.cos(t * 7)) : 0;
    led.shake = this.what === 'shake' ? on * 0.3 * Math.sin(t * 6) : 0;
  }
  release() { this.folk.led = null; }
}
