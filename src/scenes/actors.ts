import { type Object3D, Vector3 } from 'three';
import type { Folk } from '../folk/folk';
import { damp, wrap } from '../game/ease';
import { blink } from '../hero/eyes';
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
/** Glow, how far head and back lean forwards, and the eyes: how open, how level and round, and how far they look down. */
interface Look { life: number; head: number; spine: number; lids: number; gentle: number; low: number }
const MOODS: Record<Mood, Look> = {
  calm: { life: 1, head: 0, spine: 0, lids: 0.9, gentle: 0.55, low: 0 }, glad: { life: 1.3, head: -0.1, spine: -0.05, lids: 0.78, gentle: 1, low: 0 },
  worried: { life: 0.75, head: 0.1, spine: 0.08, lids: 0.86, gentle: 0.85, low: 0.12 }, sad: { life: 0.5, head: 0.34, spine: 0.16, lids: 0.64, gentle: 1, low: 0.75 },
  surprised: { life: 1.6, head: -0.12, spine: -0.12, lids: 1, gentle: 1, low: 0 },
};
const REACH = 0.55; // radians the eyes turn before the head has to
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
  private feel: Mood | null = null; private is: Look = { ...MOODS.calm, lids: 1, gentle: 0 };
  /** Closes the eyes for as long as it is set, to a thin line of light. */
  shut = false;
  private aside: Vector3 | Subject | null = null; private clock = 0; private closed = 0; private look = { x: 0, y: 0 };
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
  /** Turns only the eyes, while the head stays where it is. Null looks where the head does. */
  glance(at: Vector3 | Subject | null) { this.begin(); this.aside = at; }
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
    this.way = []; this.hero.ghost = false; this.turn = null; this.now = this.old = null; this.eye = this.aside = null; this.watch = this.yaw = this.tilt = 0;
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
      const [side, up] = this.angles(this.eye);
      this.yaw = damp(this.yaw, Math.min(1.25, Math.max(-1.25, side)), 5, dt);
      this.tilt = damp(this.tilt, -Math.min(0.7, Math.max(-0.6, up)), 5, dt);
    }
    this.now?.step(dt); this.old?.step(dt);
    if (this.now?.over) this.now = null;
    this.fade = damp(this.fade, 0, 9, dt);
    const { is } = this, m = MOODS[this.feel ?? 'calm'];
    for (const k of ['life', 'head', 'spine', 'lids', 'gentle', 'low'] as const) is[k] = damp(is[k], m[k], this.feel === 'surprised' ? 9 : 3, dt);
    if (this.feel) hero.life = is.life;
    this.see(dt);
  }

  /** How far to the hero's left and how far up something is. */
  private angles(at: Vector3 | Subject): [number, number] {
    const to = point(at, V).sub(this.hero.pos);
    return [wrap(Math.atan2(to.x, to.z) - this.hero.heading), Math.atan2(to.y - this.eyes, Math.max(0.3, Math.hypot(to.x, to.z)))];
  }

  /** The eyes arrive before the head does, as with anybody who looks round. */
  private see(dt: number) {
    const { hero, is, look } = this, at = this.aside ?? this.eye;
    let x = 0, y = 0;
    if (at) { const [side, up] = this.angles(at); x = (side - this.yaw * this.watch) / REACH; y = (up + this.tilt * this.watch) / REACH; }
    else if (this.feel === 'worried') x = Math.sin(this.clock * 1.3) > 0.2 ? 0.35 : -0.3; // cannot rest anywhere
    look.x = damp(look.x, Math.min(1, Math.max(-1, x)), 16, dt); look.y = damp(look.y, Math.min(1, Math.max(-1, y)), 16, dt);
    this.clock += dt;
    this.closed = damp(this.closed, this.shut ? 1 : 0, 9, dt);
    hero.lids = is.lids * blink(this.clock) * (1 - this.closed * 0.88);
    hero.gentle = is.gentle;
    hero.gaze.set(look.x, Math.max(-1, look.y - is.low));
  }

  private pose = (out: Pose) => {
    const w = this.watch, waist = this.yaw * 0.28;
    out[AT.head + 1] += (this.yaw - waist * 0.45 - out[AT.head + 1]) * w; out[AT.head] += (this.tilt - out[AT.head]) * w;
    out[AT.spine + 1] += waist * w;
    out[AT.head] += this.is.head; out[AT.spine] += this.is.spine;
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
    this.hero.lids = 1; this.hero.gentle = 0; this.hero.gaze.set(0, 0);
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
