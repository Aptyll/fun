import * as THREE from 'three';
import { damp, wrap } from '../game/ease';
import { floorAt } from '../game/ground';
import { prepare } from '../render/usher';
import { Body, openBody } from './body';
import { blank, type Feeling, type Mood, MOODS } from './moods';
import { GESTURES, type Gesture, type Key, type Move, type Part, PARTS, type Place, type Pose, reset, rest, type Stance, STANCES, type Job, type Work, WORKS } from './poses';

/** How one villager carries themselves. Everything is optional: left out, they move like anybody. */
export interface Manner {
  /** Metres a second. */
  walk?: number; run?: number;
  /** Length of their steps against the usual. */
  stride?: number;
  /** Rocking from side to side, and rising and sinking, while they walk. */
  sway?: number; bounce?: number;
  /** Leaning forward at all times, and the head sunk between the shoulders. Radians. */
  lean?: number; stoop?: number;
  /** Feet apart (leg lengths), and heels off the ground. */
  wide?: number; toes?: number;
  /** Standing with the weight on one leg, -1 to 1, and pulled to that side by something heavy. */
  hip?: number; tug?: number;
  /** Wears a skirt to the ground, and so kneels on both knees. */
  skirt?: boolean;
  /** How wide awake they look: 1 as usual. */
  awake?: number;
  /** Brows higher or lower than they were modelled, in eye radii. */
  brow?: number;
  /** Where the hands are when they have nothing to do. */
  hands?: { armL?: [number, number, number] | Place; armR?: [number, number, number] | Place; wristL?: number[]; wristR?: number[]; elbow?: number[] };
}
export interface VillagerLook {
  name: string;
  /** Model in public/models/folk. */
  model: string;
  /** Top of the head: where speech bubbles point. */
  height: number;
  /** Where people know them from, such as "at the Loaf". */
  from?: string;
  /** The picture beside a talk: how far under the face it is centred, how much it shows, both in heads, and how far they are turned. */
  portrait?: { up?: number; show?: number; turn?: number };
  manner?: Manner;
}

const { sin, cos, PI, abs, min, max, hypot, exp, sqrt } = Math;
const clamp = THREE.MathUtils.clamp, TAU = PI * 2;
const soft = (x: number) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Something that wavers without repeating soon, -1 to 1. */
const drift = (t: number, k = 0) => sin(t * 0.73 + k) * 0.5 + sin(t * 1.31 + k * 2.3) * 0.3 + sin(t * 2.17 + k * 0.7) * 0.2;
const spot = new THREE.Vector3(), here = new THREE.Vector3(), local = new THREE.Vector3(), tilt = new THREE.Matrix4(), lean = new THREE.Euler();
const UP = new THREE.Vector3(0, 1, 0);
const pA = new THREE.Vector3(), pB = new THREE.Vector3(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), sA = new THREE.Vector3(), sB = new THREE.Vector3();
/** Moves `m` towards `to`, `k` from 0 to 1. */
function blend(m: THREE.Matrix4, to: THREE.Matrix4, k: number) {
  m.decompose(pA, qA, sA); to.decompose(pB, qB, sB);
  return m.compose(pA.lerp(pB, k), qA.slerp(qB, k), sA);
}
/** Down on one knee with both arms wide. */
const OPEN: Omit<Key, 't'> = { armL: [0.62, -0.18, 0.62], armR: [0.62, -0.18, 0.62], wristL: [-0.3, 0, 0], wristR: [-0.3, 0, 0], elbow: [0.3, 0.3], spine: [0.10, 0, 0] };
const NEAR = 14, FAR = 30; // metres from whoever watches: beyond the first they are posed every other frame, beyond the second not at all
const ON_FACE: Place[] = ['mouth', 'eye', 'brow', 'ear'];

/** How something is carried: between both hands, hanging from the right one, under the left arm, pointing straight ahead from both hands, or standing on the ground with both hands at its stick. */
export type Carry = 'both' | 'hang' | 'under' | 'along' | 'broom';

interface Playing { move: Move; name: Gesture; t: number }
/** A gesture under way. `done` resolves when it is over, and at once if another one takes its place. */
export interface Acting { readonly length: number; readonly over: boolean }

/**
 * Someone who lives in a village: walks, looks about, talks, feels and gestures. Told what to do by whoever stages them; everything that moves
 * is worked out in `update`, from its own clock, so a scene can stop, slow or skip it.
 */
export class Villager {
  readonly root = new THREE.Group();
  readonly pos = new THREE.Vector3();
  /** Metres above the ground they stand on: a seat hung from the ribs, a platform. Set it before `place`. */
  lift = 0;
  heading: number;
  /** As for every friendly character: beckons to the hero from afar, and is talking now. */
  hail = false; speaking = false;
  /** Takes them out of their day for a scene (true) and gives them back. Set by whoever keeps that day. */
  lend?: (on: boolean) => void;
  body?: Body;
  private coming?: Promise<void>;
  private gone = false;
  private t: number;
  private pose = rest();
  private seen = 0; // frames
  private owed = 0; // seconds not yet shown
  // on the way
  private way: { x: number; z: number }[] = [];
  private running = false; private led = false;
  private want: number;
  /** How far each foot is from under the body, forward, in leg lengths; `since` is the moment of the stride it left the ground, `home` runs from 0 to 1 while it steps back. */
  private feet = { footL: { z: 0, from: 0, since: 0, down: true, home: 1 }, footR: { z: 0, from: 0, since: 0, down: true, home: 1 } };
  private lastX = NaN; private lastZ = 0;
  private v = 0; private phase = 0; private stir = 0; private gait = 0; private lastTurn = 0; private still = true;
  // doing
  private seat = 0.3; // metres: how high what they sit on is
  private stance: Stance = 'stand'; private wasStance: Stance = 'stand'; private settled = 1;
  private job?: Job; private jobs: { name: Job; w: number; t: number }[] = [];
  /** Where they look for a moment when a talk makes them sad: Nell turns to her fire. Left out, they look down and away. */
  aside?: THREE.Vector3;
  /** Hears each blow, stitch or pull of whatever they work at, at the moment it lands. */
  onStrike?: () => void;
  /** Doesn't wave, whatever they have to say. */
  hushed = false;
  /** One of those landed in this very update. */
  struck = false;
  private act?: Playing; private last?: Playing & { w: number };
  private feels: Feeling = { ...MOODS.plain };
  private face = blank();
  private _mood: Mood = 'plain';
  private target?: THREE.Vector3 | (() => THREE.Vector3);
  private bent = 0; // how far the back and neck are bowed before anybody looks at anything
  private headYaw = 0; private headPitch = 0; private eyeYaw = 0; private eyePitch = 0;
  private blinkAt = 1; private glance = 0; private glanceAt = 0; private talk = 0; private jaw = 0;
  private waveAt = 0;
  private held?: { who: Villager; k: number; to: number; low: boolean; near?: boolean; comes?: boolean; open?: number };
  private where = new Map<string, [number, number, number]>();
  private things: { o: THREE.Object3D; bone: string; at: THREE.Matrix4; how?: Carry; k?: number; was?: THREE.Matrix4 }[] = [];
  private m: Required<Omit<Manner, 'hands'>> & Pick<Manner, 'hands'>;

  constructor(readonly def: VillagerLook, x: number, z: number, heading = 0) {
    this.m = { walk: 1.25, run: 3.2, stride: 1, sway: 0.04, bounce: 1, lean: 0, stoop: 0, wide: 0, toes: 0, hip: 0.4, tug: 0, skirt: false, awake: 1, brow: 0, ...def.manner };
    this.heading = this.want = heading;
    // nobody breathes or blinks in step with anyone else
    let seed = 7;
    for (const c of def.name) seed = (seed * 31 + c.charCodeAt(0)) % 997;
    this.t = seed;
    this.blinkAt = this.t + 1; this.waveAt = this.t;
    this.root.userData.folk = def.name;
    this.place(x, z, heading);
  }

  // ---- being there

  /** True once the model stands in the world. */
  get here() { return !!this.body; }
  /** Metres by which their hips are lower than when they stand. */
  get sunk() { return this.body && this.stance !== 'stand' ? max(0, -this.pose.hip[1] * this.body.leg) : 0; }
  private readonly sits = { at: new THREE.Vector3(), size: 0 };
  /** Where their face is for the picture beside a talk. It follows them only half the way, or they would seem to sit still while the room moves. */
  get likeness() {
    if (!this.body) return null;
    const { head } = this.body.joints, { sits } = this;
    sits.size = this.body.data.height - head.rest.y;
    sits.at.copy(head.pos).lerp(head.rest, 0.5); sits.at.y = head.rest.y - this.sunk;
    sits.at.y += sits.size * 0.45;
    sits.at.applyMatrix4(this.root.matrixWorld);
    return sits;
  }
  get visible() { return this.root.visible; }
  set visible(on) { this.root.visible = on; }

  /** Fetches the model, trying again after a dropped connection. Safe to call often. */
  arrive() { return (this.coming ??= this.fetch()); }
  private async fetch() {
    while (!this.gone && !this.body) {
      try {
        const { geo, mat, data } = await openBody(this.def.model);
        if (this.gone) return;
        const body = new Body(geo, mat, data);
        await prepare([body.mesh, ...this.things.map((t) => t.o)]); // they come while somebody plays
        if (this.gone) { body.dispose(); return; }
        this.body = body;
        this.root.add(this.body.mesh);
        for (const { o } of this.things) this.root.add(o);
        this.show(0);
      } catch (e) { console.warn(`${this.def.name} is late`, e); await new Promise((r) => setTimeout(r, 5000)); }
    }
  }

  /** Puts them somewhere at once and ends whatever they were doing. */
  place(x: number, z: number, heading = this.heading) {
    this.pos.set(x, floorAt(x, z) + this.lift, z);
    this.heading = this.want = heading;
    this.way = []; this.v = 0; this.stir = 0; this.lastX = NaN;
    for (const f of Object.values(this.feet)) { f.z = 0; f.down = true; f.home = 1; }
    this.act = this.last = undefined;
    this.release();
    this.root.position.copy(this.pos);
    this.root.rotation.y = heading;
    if (this.body) this.show(0);
    return this;
  }

  // ---- telling them what to do

  /** Walks there in a straight line, by way of `via` if given, then turns to `heading`. */
  walkTo(x: number, z: number, { run = false, via = [], heading }: { run?: boolean; via?: { x: number; z: number }[]; heading?: number } = {}) {
    this.way = [...via, { x, z }];
    this.running = run;
    const from = this.way[this.way.length - 2] ?? this.pos;
    this.want = heading ?? Math.atan2(x - from.x, z - from.z);
    if (this.stance !== 'stand') this.be('stand');
    return this;
  }
  /** Somebody else decides where they are at this moment, such as a scene that can jump in time. Call it before every `update`; the legs keep up with `pace`, metres a second. */
  follow({ x, z, heading, pace }: { x: number; z: number; heading: number; pace: number }) {
    this.way = [];
    this.pos.set(x, floorAt(x, z) + this.lift, z);
    this.want = heading;
    this.v = pace; this.led = true;
  }
  stop() { this.way = []; this.want = this.heading; }
  /** Nowhere left to go. */
  get arrived() { return !this.way.length && this.v < 0.15; }
  /** Turns the whole body. */
  turnTo(heading: number) { this.want = heading; }
  turnTowards(p: { x: number; z: number }) { this.want = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); }

  /** Follows a point, or somebody's face, with the eyes and then the head. Nothing: looks about again. */
  lookAt(at?: THREE.Vector3 | Villager | (() => THREE.Vector3)) {
    if (at instanceof Villager) { const p = new THREE.Vector3(); this.target = () => at.eyes(p); } else this.target = at;
  }
  /** Between their eyes, in the world. */
  eyes(out: THREE.Vector3) { return this.at('head', out, 0, this.def.height * 0.12, this.def.height * 0.12); }
  /** A joint in the world: 'handR', 'head', 'chest'. */
  at(joint: string, out: THREE.Vector3, x = 0, y = 0, z = 0) { return this.body ? this.body.point(joint, out, x, y, z) : out.set(this.pos.x, this.pos.y + this.def.height * 0.85, this.pos.z); }

  mood(m: Mood) { this._mood = m; }
  get feeling() { return this._mood; }

  gesture(name: Gesture): Acting {
    if (this.act) this.last = { ...this.act, w: this.weight(this.act) };
    const act: Playing = (this.act = { move: GESTURES[name], name, t: 0 }), self = this;
    return { length: act.move.length, get over() { return self.act !== act; } };
  }
  /** What they are in the middle of, if anything. */
  get acting() { return this.act?.name; }

  /** Keeps the hands at something, or carrying something, until told otherwise. Nothing: they are free again. */
  work(job?: Job) {
    if (job === this.job) return;
    this.job = job;
    if (job && !this.jobs.some((j) => j.name === job)) this.jobs.push({ name: job, w: 0, t: 0 });
  }
  get working() { return this.job; }

  /** Sits, kneels, or stands again. `seat` is the height of what they sit on, in metres. */
  be(stance: Stance, seat = 0.3) {
    if (stance === 'sit') this.seat = seat;
    if (stance === 'kneel' && this.m.skirt) stance = 'kneelboth';
    if (stance === this.stance) return;
    this.wasStance = this.stance; this.stance = stance; this.settled = 0;
  }
  get being() { return this.stance; }

  /**
   * Takes `who` in both arms, and the other way round. The taller kneels to a child and opens both arms; whoever is smaller comes the last steps
   * alone. Send them near each other first: 3 m or less, with nothing between.
   */
  embrace(who: Villager) {
    const low = this.def.height > who.def.height * 1.25, high = who.def.height > this.def.height * 1.25;
    this.held = { who, k: 0, to: 1, low };
    who.held = { who: this, k: 0, to: 1, low: high };
    if (low) this.be('kneel');
    if (high) who.be('kneel');
    const [comes, waits] = this.def.height < who.def.height ? [this, who] : [who, this];
    waits.turnTowards(comes.pos); comes.held!.comes = true;
  }
  private grasp = { L: { at: new THREE.Vector3(), k: 0, on: false }, R: { at: new THREE.Vector3(), k: 0, on: false } };
  /** Reaches for a place in the world with one hand, or stops reaching. Call it again as the place moves. */
  touch(hand: 'L' | 'R', at: THREE.Vector3 | null) { const g = this.grasp[hand]; g.on = !!at; if (at) g.at.copy(at); }
  /** Lets go. */
  release() { const h = this.held; if (!h || !h.to) return; h.to = 0; h.who.release(); }
  /** How far apart two people stand to hold each other. */
  static closeness(a: Villager, b: Villager) { return (a.def.height + b.def.height) * 0.135; }

  /** Puts something in a hand (or on any other joint), `at` metres from it. Taken away again with `drop`. */
  hold(o: THREE.Object3D, bone = 'handR', at = new THREE.Matrix4()) {
    o.matrixAutoUpdate = false;
    this.things.push({ o, bone, at });
    if (this.body) this.root.add(o);
  }
  /**
   * Carries something the way people do, whatever the hands are doing: `both` between two hands, `hang` from the right hand by its ring, `under` the
   * left arm. It stays upright, and goes from one way to another without a jump when called again for the same thing.
   */
  carry(o: THREE.Object3D, how: Carry) {
    const known = this.things.find((x) => x.o === o);
    if (known) { known.how = how; known.k = 0; known.was = new THREE.Matrix4().copy(o.matrix); return; }
    this.hold(o);
    Object.assign(this.things[this.things.length - 1], { how, k: 1 });
  }
  drop(o: THREE.Object3D) { this.things = this.things.filter((x) => x.o !== o); o.removeFromParent(); o.matrixAutoUpdate = true; }

  // ---- every frame

  /** `eye` is who watches, usually the hero: far from them, less is worked out. Scenes leave it out. */
  update(dt: number, eye?: THREE.Vector3) {
    this.struck = false;
    if (!this.root.visible) return;
    this.t += dt;
    if (this.body) this.body.plain = !!eye && !this.speaking;
    this.settled = min(1, this.settled + dt / 0.55); // here and not where they are drawn: far away people get up too
    this.comeClose();
    this.move(dt);
    if (this.act && (this.act.t += dt) >= this.act.move.length) this.act = undefined;
    if (!this.body) return;
    const d = eye ? hypot(eye.x - this.pos.x, eye.z - this.pos.z) : 0;
    this.owed = min(0.1, this.owed + dt);
    if (d > FAR || (d > NEAR && this.seen++ % 2)) return;
    if (eye && this.hail && !this.hushed && !this.speaking && d > 3 && d < 15 && !this.act && this.t > this.waveAt) { this.gesture('wave'); this.waveAt = this.t + 5; }
    this.show(this.owed, eye && d < 8 ? eye : undefined);
    this.owed = 0;
  }

  private move(dt: number) {
    const { m } = this, goal = this.way[0];
    let speed = 0, facing = this.want;
    if (goal && this.settled > 0.6) {
      const dx = goal.x - this.pos.x, dz = goal.z - this.pos.z, d = hypot(dx, dz), final = this.way.length === 1;
      if (d < (final ? 0.05 : 0.35)) { this.way.shift(); } else {
        facing = Math.atan2(dx, dz);
        const off = abs(wrap(facing - this.heading));
        // turns first, then goes; slows over the last stretch
        speed = (this.running ? m.run : m.walk) * clamp(1.5 - off * 1.1, 0, 1) * (final ? clamp(d / (this.running ? 1.3 : 0.55), 0.22, 1) : 1);
        const step = min(d, this.v * dt);
        this.pos.x += (dx / d) * step; this.pos.z += (dz / d) * step;
        this.pos.y = damp(this.pos.y, floorAt(this.pos.x, this.pos.z) + this.lift, 14, dt);
      }
    }
    if (!this.led) this.v = damp(this.v, speed, speed > this.v ? 5 : 9, dt);
    this.led = false;
    const turn = wrap(facing - this.heading), rate = clamp(turn * 6, -4.5, 4.5) * (1 - exp(-40 * dt));
    this.heading = wrap(this.heading + clamp(rate * dt, -abs(turn), abs(turn)));
    this.lastTurn = damp(this.lastTurn, rate, 8, dt);
    // feet step on the spot while the body turns
    this.stir = damp(this.stir, this.v < 0.3 ? clamp(abs(rate) * 0.6, 0, 1) : 0, 7, dt);
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.heading;
  }

  /** Whoever is smaller goes the last steps into the other's arms, waiting only until those are open. */
  private comeClose() {
    const h = this.held;
    if (!h?.comes || h.near || !h.to || this.way.length || (h.who.held?.low && (h.who.held.open ?? 0) < 0.55)) return;
    const dx = this.pos.x - h.who.pos.x, dz = this.pos.z - h.who.pos.z, d = hypot(dx, dz), c = Villager.closeness(this, h.who);
    if (d > c + 0.05) this.walkTo(h.who.pos.x + (dx / d) * c, h.who.pos.z + (dz / d) * c, { run: d > 1.2 });
  }

  private weight({ move, t }: Playing) { return min(soft(t / (move.into ?? 0.3)), soft((move.length - t) / (move.out ?? 0.35))); }

  /** Where a hand goes for a place on this body, once and for all. */
  private hand(place: Place, side: 1 | -1) {
    const key = place + side, known = this.where.get(key);
    if (known) return known;
    const b = this.body!, n = side > 0 ? 'L' : 'R', p = b.data.palm, r = b.data.eye, chest = b.joints.chest.rest.y, arm = b.arm, s = side;
    const depth = b.data.height * 0.15;
    const at: Record<Place, () => [number, number, number]> = {
      mouth: () => b.spot(`mouth${n}`, s * p * 0.25, -p * 1.05, p * 0.75, side),
      eye: () => b.spot(`eye${n}`, s * p * 0.30, -p * 0.55, r + p * 0.55, side),
      brow: () => b.spot(`brow${n}`, s * p * 0.5, -p * 0.4, r + p * 0.6, side),
      ear: () => b.spot('head', s * b.joints.eyeL.rest.x * 2.3, b.joints.eyeL.rest.y - b.joints.head.rest.y - p * 0.8, p * 0.4, side),
      heart: () => b.spot('chest', s * p * 1.1, (b.joints.armL.rest.y - chest) * 0.35, depth + p * 0.5, side),
      belly: () => b.spot('spine', s * p * 1.6, 0, depth * 1.2 + p * 0.5, side),
      lap: () => b.spot('hips', s * b.joints.thighL.rest.x * 1.1, p * 1.1, max(b.leg * 0.55, b.belly * 0.85 + p * 0.5), side),
      hip: () => b.spot('hips', s * (b.joints.thighL.rest.x + depth * 0.75), arm * 0.12, 0.02, side),
    };
    const v = at[place]();
    this.where.set(key, v);
    return v;
  }

  /** Lays one set of numbers over the pose, `w` of the way. */
  private lay(p: Pose, key: Omit<Key, 't'>, w: number, next?: Omit<Key, 't'>, k = 0) {
    for (const part of PARTS) {
      const a = (key as Partial<Record<Part, number[] | Place>>)[part] ?? (next as Partial<Record<Part, number[] | Place>> | undefined)?.[part];
      if (a === undefined) continue;
      const b = (next as Partial<Record<Part, number[] | Place>> | undefined)?.[part] ?? a, side = part.endsWith('L') ? 1 : -1;
      const x = typeof a === 'string' ? this.hand(a, side) : a, y = typeof b === 'string' ? this.hand(b, side) : b, out = p[part];
      for (let i = 0; i < x.length; i++) out[i] = mix(out[i], mix(x[i], y[i] ?? x[i], k), w);
      if (part === 'armL' || part === 'armR') {
        const i = side > 0 ? 0 : 1, on = (q: number[] | Place) => (typeof q === 'string' && ON_FACE.includes(q) ? 1 : 0);
        p.ride[i] = mix(p.ride[i], mix(on(a), on(b), k), w);
      }
    }
  }

  private play(p: Pose, { move, t }: { move: Pick<Move, 'length' | 'keys'>; t: number }, w: number) {
    const at = t / move.length, keys = move.keys;
    let i = 0;
    while (i < keys.length - 1 && keys[i + 1].t <= at) i++;
    const a = keys[i], b = keys[i + 1];
    this.lay(p, a, w, b, b ? soft((at - a.t) / (b.t - a.t)) : 0);
  }
  private shiver(p: Pose, shake: Move['shake'], t: number, w: number) { for (const [part, i, far, often] of shake ?? []) p[part][i] += sin(t * often * TAU) * far * w; }

  private show(dt: number, hero?: THREE.Vector3) {
    const b = this.body!, { m, t } = this, p = this.pose, f = this.face;
    reset(p);
    // ---- feelings, eased
    const feel = MOODS[this._mood], F = this.feels;
    for (const k of Object.keys(F) as (keyof Feeling)[]) F[k] = dt ? damp(F[k], feel[k], 6, dt) : feel[k];

    // ---- standing: breath, weight on one leg and then the other
    const breath = sin(t * 1.55), shift = (m.hip + 0.5 * soft(0.5 + drift(t * 0.32, 4)) - 0.25);
    p.spine[0] += m.lean + F.slouch + 0.012 * breath; p.head[0] += m.stoop + F.nod - m.lean * 0.7 - 0.008 * breath;
    p.hip[0] = shift * 0.07; p.hip[1] = -0.012 - m.wide * 0.10; p.hipR[2] = -shift * 0.045; p.spine[2] = shift * 0.06 + m.tug; p.head[2] = -shift * 0.02 - m.tug * 0.7;
    p.footL[0] = p.footR[0] = m.wide; p.footL[2] = 0.05 * shift; p.footR[2] = -0.05 * shift;
    p.footL[3] = p.footR[3] = m.toes; p.footL[1] = p.footR[1] = m.toes * 0.16; p.hip[1] += m.toes * 0.12;
    p.armL[1] += 0.008 * breath; p.armR[1] += 0.008 * breath;
    if (m.hands) this.lay(p, m.hands, 1);

    // ---- sitting, kneeling
    const into = soft(this.settled);
    if (this.wasStance !== 'stand' && into < 1) this.lay(p, STANCES[this.wasStance as Exclude<Stance, 'stand'>], 1 - into);
    if (this.stance !== 'stand') this.lay(p, STANCES[this.stance], into);

    const sat = this.stance === 'sit' ? into : this.wasStance === 'sit' ? 1 - into : 0;
    if (sat > 0) this.settle(p, sat);
    for (const [low, w] of [[this.wasStance, 1 - into], [this.stance, into]] as const) if (w > 0 && (low === 'kneel' || low === 'kneelboth')) this.kneel(p, w, low === 'kneelboth');

    this.walk(p, dt);

    // ---- the hands at work, one job fading into the next
    for (const j of this.jobs) {
      const job: Work = WORKS[j.name], before = (j.t / job.length) % 1;
      j.w = clamp(j.w + (j.name === this.job ? dt : -dt) / 0.4, 0, 1);
      j.t += dt * (this.speaking && job.strike ? 0 : 1); // nobody hammers while they talk
      const now = (j.t / job.length) % 1, w = soft(j.w);
      if (job.strike && j.w > 0.9 && [job.strike].flat().some((at) => (before <= now ? before < at && now >= at : now >= at || before < at))) { this.struck = true; this.onStrike?.(); }
      this.play(p, { move: job, t: now * job.length }, w);
      this.shiver(p, job.shake, j.t, w * (this.speaking ? 0.2 : 1));
    }
    if (this.jobs.some((j) => j.w === 0 && j.name !== this.job)) this.jobs = this.jobs.filter((j) => j.w > 0 || j.name === this.job);

    this.bent = p.hipR[0] + p.spine[0] + p.head[0];

    // ---- talking with the hands
    this.talk = damp(this.talk, this.speaking ? 1 : 0, 6, dt);
    const tk = this.talk * (this.act ? 0.3 : 1), free = this.job ? 0 : 1;
    if (this.talk > 0.01) {
      const beat = drift(t * 2.6, 1), other = drift(t * 1.9, 5);
      p.head[0] += tk * beat * 0.09; p.head[2] += tk * other * 0.07; p.spine[1] += tk * other * 0.06;
      if (this.stance === 'stand' && free) {
        const up = tk * soft(0.5 + drift(t * 0.8, 2) * 1.4);
        p.armR[0] = mix(p.armR[0], 0.10, up); p.armR[1] = mix(p.armR[1], -0.40 + beat * 0.12, up); p.armR[2] = mix(p.armR[2], 0.52 + other * 0.08, up);
        p.wristR[0] -= up * (0.55 + 0.3 * beat);
        const l = tk * soft(0.3 + drift(t * 0.7, 9) * 1.4);
        p.armL[0] = mix(p.armL[0], 0.12, l); p.armL[1] = mix(p.armL[1], -0.46 - beat * 0.10, l); p.armL[2] = mix(p.armL[2], 0.46, l);
        p.wristL[0] -= l * 0.6;
      }
    }

    // ---- gestures, the last one fading under the new one
    if (this.last) { this.last.w -= dt / 0.22; if (this.last.w > 0) this.play(p, this.last, soft(this.last.w)); else this.last = undefined; }
    if (this.act) { const w = this.weight(this.act); this.play(p, this.act, w); this.shiver(p, this.act.move.shake, this.act.t, w * w); }

    this.hug(p, dt);
    this.gaze(p, dt, hero);

    // ---- the face
    const shut = this.act?.move.shut, at = this.act ? this.act.t / this.act.move.length : 0;
    let wink = shut ? soft((at - shut[0]) / 0.08) * soft((shut[1] - at) / 0.08) : 0;
    if (this.held) wink = max(wink, soft(this.held.k * 2 - 0.6));
    if (t > this.blinkAt + 0.17) this.blinkAt = t + (drift(t * 5, 3) > 0.45 ? 0.12 : 2.2 + 1.6 * drift(t * 3, 1));
    if (t > this.blinkAt) { const k = (t - this.blinkAt) / 0.17; wink = max(wink, k < 0.4 ? k / 0.4 : 1 - (k - 0.4) / 0.6); }
    f.winkL = f.winkR = clamp(wink, 0, 1);
    f.lid = F.lid * m.awake; f.low = F.low * m.awake; f.droop = F.droop; f.tilt = F.tilt; f.smile = F.smile;
    f.brow = m.brow + F.brow + this.talk * 0.16 * max(0, drift(t * 1.7, 6));
    // syllables: quick, uneven, with short stops between phrases
    const say = max(0, sin(t * 17.3 + 2 * sin(t * 4.1))) * (0.55 + 0.45 * drift(t * 5.3, 2)) * (drift(t * 1.4, 8) > -0.52 ? 1 : 0);
    this.jaw = damp(this.jaw, say, 28, dt);
    f.jaw = max(F.jaw * (1 - this.talk * 0.6), this.talk * this.jaw * 0.85);

    this.root.updateWorldMatrix(true, false);
    b.solve(p, f, this.root.matrixWorld, dt);
    for (const x of this.things) {
      // the bone is already in the world; what hangs on it is a child of the root like the skin
      const { o, bone, at: off } = x;
      if (x.how) {
        this.put(x.how, o.matrix);
        if (x.was && (x.k = min(1, x.k! + dt / 0.35)) < 1) blend(o.matrix, x.was, 1 - soft(x.k));
      } else o.matrix.copy(this.root.matrixWorld).invert().multiply(b.joints[bone].bone.matrixWorld).multiply(off);
      o.matrixWorldNeedsUpdate = true;
    }
  }

  /** Where the end of something long rests on them, in the world: on the right shoulder, or in both hands held up. */
  rest(out: THREE.Vector3) {
    if (!this.body) return out.copy(this.pos).setY(this.pos.y + this.def.height * 0.7);
    const { armR, handL, handR } = this.body.joints, palm = this.body.data.palm;
    if (this.job === 'overhead') return out.setFromMatrixPosition(handL.bone.matrixWorld).add(here.setFromMatrixPosition(handR.bone.matrixWorld)).multiplyScalar(0.5).setY(out.y + palm * 1.1);
    return this.at('armR', out, 0, palm * 1.15 + armR.at.y * 0.1, 0);
  }

  /** Where a carried thing is, in the body's own space. */
  private put(how: Carry, out: THREE.Matrix4) {
    const b = this.body!, { handL, handR, chest } = b.joints, palm = b.data.palm;
    if (how === 'under') { // against the ribs, under the upper arm, its nose forward
      const { armL, foreL } = b.joints;
      local.copy(armL.pos).lerp(foreL.pos, 0.75).add(here.set(-palm * 0.7, -palm * 0.5, palm * 1.3).applyQuaternion(chest.q));
      return out.makeRotationFromQuaternion(chest.q).multiply(tilt.makeRotationX(-0.12)).setPosition(local);
    }
    // the middle of a palm lies a little beyond the wrist
    const grip = (h: typeof handL, to: THREE.Vector3) => to.copy(h.at).normalize().multiplyScalar(palm * 0.9).applyQuaternion(h.q).add(h.pos);
    if (how === 'hang') {
      grip(handR, local);
      const swing = 0.05 * sin(this.t * 2.1) + 0.12 * min(1, this.v) * sin(this.phase * TAU - 0.6);
      return out.makeRotationX(swing).setPosition(local);
    }
    if (how === 'along') { // a needle: pushed by the right hand, guided by the left, always at the wall
      grip(handR, local); grip(handL, here);
      const x = (local.x + here.x) / 2;
      return out.makeRotationX(clamp((local.y - here.y) * 1.5, -0.3, 0.3)).setPosition(x, (local.y + here.y) / 2 + palm * 0.2, local.z);
    }
    if (how === 'broom') { // its straw where the line through both hands meets the ground
      grip(handR, local); grip(handL, here).sub(local).normalize();
      if (here.y < 0.8) here.multiplyScalar(0.6 / max(0.01, hypot(here.x, here.z))).setY(0.8); // never flatter than this
      tilt.makeTranslation(local.x - (here.x * local.y) / here.y, 0, local.z - (here.z * local.y) / here.y);
      return out.makeRotationFromQuaternion(qA.setFromUnitVectors(UP, here)).premultiply(tilt);
    }
    grip(handL, local).add(grip(handR, here)).multiplyScalar(0.5);
    return out.makeRotationFromEuler(lean.set(chest.q.x * 0.6, 0, 0)).setPosition(local.x, local.y, local.z + palm * 0.4);
  }

  /** Knees and toes on the ground, not in it: how high hips and ankles are then depends on the body. */
  private kneel(p: Pose, w: number, both: boolean) {
    const b = this.body!, L = b.leg, thigh = L - b.shin, { footL, thighL, hips } = b.joints, tuck = 1.15;
    const ankle = b.toe * sin(tuck) + footL.rest.y * cos(tuck), back = sqrt(max(0, b.shin ** 2 - (ankle - b.knee) ** 2));
    p.hip[1] = mix(p.hip[1], (b.knee + thigh * 0.99 - thighL.rest.y) / L, w);
    p.hip[2] = mix(p.hip[2], both ? -0.05 : 0.02, w);
    for (const part of both ? (['footL', 'footR'] as const) : (['footR'] as const)) {
      p[part][1] = mix(p[part][1], (ankle - footL.rest.y) / L, w);
      p[part][2] = mix(p[part][2], (hips.rest.z - footL.rest.z - back) / L + 0.02, w);
      p[part][3] = mix(p[part][3], tuck, w);
    }
  }

  /** Hips on the seat, whatever its height; feet that don't reach the ground from there hang, and swing a little. */
  private settle(p: Pose, w: number) {
    const b = this.body!, L = b.leg, hips = b.joints.hips.rest.y, bottom = b.data.height * 0.055, over = Math.max(0, this.seat - b.shin * 1.05) / L;
    p.hip[1] = mix(p.hip[1], (this.seat + bottom - hips) / L, w);
    const loose = min(1, over * 6);
    const edge = (w * loose * max(0, 0.24 - (L - b.shin))) / L; // whoever has short legs sits further forward, so that they hang over it
    if (this.m.skirt) { p.footL[2] = mix(p.footL[2], 0.40, w); p.footR[2] = mix(p.footR[2], 0.36, w); }
    p.footL[1] = mix(p.footL[1], over, w); p.footR[1] = mix(p.footR[1], over, w);
    p.hip[2] += edge;
    p.footL[2] += edge + loose * w * 0.16 * sin(this.t * 3.1); p.footR[2] += edge + loose * w * 0.16 * sin(this.t * 3.1 + 2.6);
    p.footL[3] = mix(p.footL[3], 0.25 * loose, w); p.footR[3] = mix(p.footR[3], 0.25 * loose, w);
  }

  /** Legs, hips and swinging arms. A planted foot goes back exactly as far as the body went forward, so feet never slide, not even while braking. */
  private walk(p: Pose, dt: number) {
    const b = this.body!, { m, v } = this, L = b.leg, pace = v / sqrt(9.8 * L), run = soft((pace - 0.75) / 0.5), stir = this.stir;
    const moved = this.lastX === this.lastX ? hypot(this.pos.x - this.lastX, this.pos.z - this.lastZ) : 0, gone = moved < 0.8 ? moved : 0, feet = this.feet;
    this.lastX = this.pos.x; this.lastZ = this.pos.z;
    const w = (this.gait = dt ? damp(this.gait, soft(v / 0.45), 14, dt) : soft(v / 0.45)); // the body gets into its walk, however fast it sets off
    if (w < 0.01 && stir < 0.01 && gone === 0 && !feet.footL.z && !feet.footR.z) return;
    // a foot lands no further ahead than the leg can reach, or it would hang in the air first: short legs take more steps instead
    // setting off, one foot leaves the ground first and the other carries: never both, and never from the middle of a step
    if (gone > 0 && this.still && !feet.footL.z && !feet.footR.z && stir < 0.05) this.phase = 0.62;
    this.still = gone === 0;
    const stride = L * min((1.0 + 1.75 * min(pace, 1.6)) * m.stride, mix(1.48, 3.4, run)), duty = min(mix(0.62, 0.36, run), (mix(0.94, 1.05, run) * L) / stride), half = (stride * duty) / 2 / L;
    this.phase += gone > 0 || w > 0.01 ? gone / stride : dt * 1.7 * stir;
    const a = this.phase * TAU, roll = sin(a - 0.5), kid = 0.20 / max(L, 0.25);
    for (const [part, off] of [['footL', 0], ['footR', 0.5]] as const) {
      const q = (this.phase + off) % 1, o = p[part];
      const f = feet[part], other = feet[part === 'footL' ? 'footR' : 'footL'];
      let y = 0, lift = 0, pitch: number;
      if (q < duty) {
        const k = q / duty;
        f.down = true; f.z -= gone / L;
        pitch = mix(-0.24, -0.08, run) * (1 - soft(k / 0.2)) + mix(0.55, 0.85, run) * soft((k - 0.55) / 0.45);
      } else {
        if (f.down) { f.down = false; f.from = f.z; f.since = q; }
        const s = clamp((q - f.since) / (1 - f.since), 0, 1);
        // swings through, reaches a little too far, and is already going back when it lands
        const back = -min((2 * half * (1 - duty)) / duty, 1.6 * half);
        if (gone > 0) f.z = f.from * (2 * s ** 3 - 3 * s * s + 1) + half * (3 * s * s - 2 * s ** 3) + back * (2 * s ** 3 - 3 * s * s + s);
        y = mix(0.11, 0.36, run) * sin(PI * s ** 0.8);
        pitch = s < 0.3 ? mix(mix(0.55, 0.85, run), mix(0.65, 1.2, run), s / 0.3) : mix(mix(0.65, 1.2, run), mix(-0.24, -0.08, run), soft((s - 0.3) / 0.65));
      }
      // once the body rests, one foot after the other steps back under it
      if (gone > 0) f.home = 1;
      else if (f.z && (f.home < 1 || other.home >= 1)) {
        if (f.home >= 1) { f.home = 0; f.from = f.z; }
        f.home = min(1, f.home + dt / 0.24);
        f.z = f.home < 1 ? f.from * (1 - soft(f.home)) : 0;
        lift = 0.10 * sin(PI * f.home) * min(1, abs(f.from) * 5);
      }
      o[0] = mix(o[0], m.wide * 0.5 - 0.03 * run, w); o[2] = o[2] * (1 - w) + f.z; o[3] = mix(o[3], pitch, w);
      o[1] = mix(o[1], y + max(0, pitch) * 0.10, w) + lift + stir * (1 - w) * 0.10 * max(0, sin((this.phase + off) * TAU));
    }
    const bob = cos(a * 2 - mix(0.2, 1.4, run)), swing = cos(a);
    p.hip[0] = mix(p.hip[0], roll * (0.03 + m.sway * 0.9), max(w, stir * 0.6));
    p.hip[1] = mix(p.hip[1], mix(-0.042, -0.10, run) - mix(0.028, 0.07 * m.bounce, run) * bob - 0.006 * m.bounce * (1 - run) * bob, w); // walking, the leg that carries is almost straight as the body passes over it
    p.hipR[0] = mix(p.hipR[0], 0.02 + 0.10 * run, w); p.hipR[1] += -0.14 * swing * w; p.hipR[2] = mix(p.hipR[2], -roll * m.sway * 0.8, max(w, stir * 0.6));
    p.spine[0] += w * (0.03 + 0.12 * run); p.spine[1] += 0.24 * swing * w; p.spine[2] += w * roll * m.sway * 0.35;
    p.head[0] -= w * 0.10 * run; p.head[1] -= 0.10 * swing * w; p.head[2] += w * roll * m.sway * 0.4;
    // arms swing against the legs, bent when running; whoever works or carries keeps the hands where they are
    if (this.stance !== 'stand') return;
    for (const [part, s] of [['armL', 1], ['armR', -1]] as const) {
      const o = p[part], c = -swing * s, held = m.hands?.[part] ? 0.35 : 1;
      o[0] = mix(o[0], mix(0.26, 0.24, run), w * held);
      o[1] = mix(o[1], mix(-0.95, -0.52, run) + abs(c) * mix(0.02, 0.05, run) + max(0, c) * mix(0.07, 0.14, run), w * held);
      o[2] = mix(o[2], mix(0.08, 0.22, run) + c * mix(0.26, 0.44, run) + kid * 0.02, w * held);
      p[part === 'armL' ? 'wristL' : 'wristR'][0] -= w * held * 0.15;
    }
  }

  private hug(p: Pose, dt: number) {
    const h = this.held, b = this.body!;
    if (!h) {
      for (const n of ['L', 'R'] as const) { const g = this.grasp[n]; g.k = clamp(g.k + (g.on ? dt : -dt) / 0.45, 0, 1); b.reach[n].share = soft(g.k); b.reach[n].to.copy(g.at); }
      return;
    }
    if (h.to && !(h.near ||= hypot(h.who.pos.x - this.pos.x, h.who.pos.z - this.pos.z) < Villager.closeness(this, h.who) + 0.07)) {
      if (h.low) this.lay(p, OPEN, soft((h.open = min(1, (h.open ?? 0) + dt / 0.5))));
      return;
    }
    if (h.low && h.k < 1 && h.open) this.lay(p, OPEN, soft(h.open = max(0, h.open - dt / 0.6)));
    h.k = clamp(h.k + (h.to ? dt / 0.7 : -dt / 0.6), 0, 1);
    const w = soft(h.k), him = h.who, hb = him.body;
    if (h.k === 0 && !h.to) { this.held = undefined; b.reach.L.share = b.reach.R.share = 0; if (h.low) this.be('stand'); return; }
    if (!hb) return;
    const mine = b.data, sway = sin(this.t * 1.3) * 0.02 * w, high = him.def.height > this.def.height * 1.25;
    // one looks over the other's left shoulder, the other does the same: heads side by side
    p.spine[0] += w * (h.low ? 0.10 : 0.12); p.spine[2] += w * 0.10 + sway; p.head[2] += w * 0.16; p.head[1] += w * -0.30; p.head[0] += w * (h.low ? 0.22 : high ? -0.10 : 0.06);
    p.elbow[0] = p.elbow[1] = w * 0.5;
    if (high) { p.footL[3] = p.footR[3] = mix(p.footL[3], 0.5, w); p.footL[1] = p.footR[1] = mix(p.footL[1], 0.08, w); p.hip[1] += 0.07 * w; }
    // arms go round: over the shoulders of someone lower down, round the ribs otherwise
    const back = him.def.height * 0.10 + mine.palm * 0.3;
    hb.point(high ? 'chest' : 'chest', b.reach.L.to, -him.def.height * 0.045, him.def.height * (high ? 0.10 : 0.075), -back);
    hb.point('chest', b.reach.R.to, him.def.height * 0.045, him.def.height * (high ? 0.10 : -0.015), -back);
    b.reach.L.share = b.reach.R.share = w;
  }

  private gaze(p: Pose, dt: number, hero?: THREE.Vector3) {
    const t = this.t, aim = this.speaking && hero ? undefined : typeof this.target === 'function' ? this.target() : this.target;
    let yaw = 0, pitch = 0, keen = 3, on = false;
    const away = this.speaking && this._mood === 'sad';
    const see = (away ? this.aside : undefined) ?? aim ?? (hero && (this.stance === 'stand' || this.stance === 'sit' || this.speaking) ? spot.set(hero.x, hero.y + 1.45, hero.z) : undefined);
    if (see) {
      this.at('head', here, 0, this.def.height * 0.12, 0);
      local.copy(see).sub(here);
      yaw = wrap(Math.atan2(local.x, local.z) - this.heading);
      pitch = -Math.atan2(local.y, hypot(local.x, local.z));
      on = abs(yaw) < 1.9; keen = 6;
      if (!on) yaw = pitch = 0;
    }
    if (!on) { yaw = 0.42 * drift(t * 0.33, 2); pitch = 0.05 + 0.05 * drift(t * 0.27, 6); keen = 1.8; }
    if (this.v > 0.4 && !aim) { yaw *= 0.4; pitch = 0.04; }
    if (this.held?.near) { yaw = pitch = 0; on = false; }
    if (away && !this.aside) { yaw = clamp(yaw + 0.55, -1, 1); pitch = 0.42; keen = 2.6; }
    // the head takes most of it and the eyes the rest; eyes get there first
    const hy = clamp(yaw * 0.8, -1.05, 1.05), hp = on && !away ? clamp(pitch * 0.85 - this.bent, -0.8, 0.45) : clamp(pitch * 0.75, -0.5, 0.5);
    this.headYaw = damp(this.headYaw, hy, keen, dt); this.headPitch = damp(this.headPitch, hp, keen, dt);
    if (t > this.glanceAt) { this.glance = on ? 0.10 * drift(t * 11, 1) : 0.5 * drift(t * 11, 1); this.glanceAt = t + 0.6 + 1.6 * abs(drift(t * 6, 4)); }
    this.eyeYaw = damp(this.eyeYaw, clamp(yaw - this.headYaw + this.glance, -0.52, 0.52), 22, dt);
    this.eyePitch = damp(this.eyePitch, clamp(pitch - this.headPitch - (on && !away ? this.bent : 0) + (on ? 0 : this.glance * 0.15), -0.35, 0.35), 22, dt);
    p.spine[1] += this.headYaw * 0.22; p.head[1] += this.headYaw * 0.78; p.head[0] += this.headPitch;
    this.face.look[0] = this.eyeYaw; this.face.look[1] = this.eyePitch;
  }

  /** Frees what is only this villager's; the model itself stays loaded. */
  dispose() { this.gone = true; this.body?.dispose(); this.root.removeFromParent(); }
}
