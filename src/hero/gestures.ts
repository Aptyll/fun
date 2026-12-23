import { REST } from './moves';
import { type Clip, clip, mix, type Pose, pose, sample, SIZE } from './pose';

export const EMOTES = ['wave', 'cheer', 'bow', 'laugh', 'point', 'thanks', 'dance', 'sit'] as const;
export type Emote = (typeof EMOTES)[number];

interface Gesture {
  clip: Clip;
  /** How much of it the legs do. 0: they stay as they are. */
  legs: number;
  /** Goes round from this second until something ends it. */
  loop?: number;
}

const wave = clip('wave-hand', REST, [
  [0, {}],
  [0.28, { free: [0.42, 1.62, 0.2], spine: [-0.05, 0.02, 0.05], head: [-0.1, 0.06, -0.06], elbow: [0.1, 0.3] }],
  [0.44, { free: [0.6, 1.72, 0.16] }], [0.6, { free: [0.32, 1.74, 0.2] }], [0.76, { free: [0.62, 1.72, 0.16] }], [0.92, { free: [0.32, 1.74, 0.2] }], [1.08, { free: [0.58, 1.7, 0.16] }],
  [1.5, { free: [0.4, 0.86, 0.06], spine: [0, 0.12, -0.05], head: [0, 0.12, 0], elbow: [0.1, 0] }],
]);

const cheer = clip('cheer', REST, [
  [0, {}],
  [0.16, { hip: [0, -0.2, 0], hipR: [0.12, 0, 0], spine: [0.24, 0, 0], head: [0.1, 0, 0], grip: [-0.34, 1.02, 0.24], blade: [-0.1, 0.5, 0.86], free: [0.34, 0.92, 0.2] }],
  [0.38, { hip: [0, 0.2, 0], hipR: [-0.05, 0, 0], spine: [-0.2, 0, 0], head: [-0.34, 0, 0], grip: [-0.34, 1.86, 0.14], blade: [-0.06, 0.99, 0.08], flat: [1, 0, 0], free: [0.4, 1.84, 0.1], footL: [0.03, 0.2, 0.1, 0.6, 0.18], footR: [-0.03, 0.2, -0.07, 0.6, -0.3] }],
  [0.56, { hip: [0, -0.12, 0], hipR: [0.05, 0, 0], footL: [0.03, 0, 0.1, 0, 0.18], footR: [-0.03, 0, -0.07, 0, -0.38], spine: [-0.08, 0, 0] }],
  [0.74, { hip: [0, -0.02, 0], spine: [-0.18, 0, 0], grip: [-0.34, 1.9, 0.12], free: [0.42, 1.88, 0.08] }],
  [1.1, { grip: [-0.34, 1.86, 0.14] }],
  [1.6, { hip: [-0.025, -0.03, 0], hipR: [0, -0.2, 0.03], spine: [0, 0.12, -0.05], head: [0, 0.12, 0], grip: [-0.27, 1.38, 0.26], blade: [-0.1, 0.74, -0.67], flat: [0.1, 0.67, 0.74], free: [0.4, 0.86, 0.06] }],
]);

const bow = clip('bow', REST, [
  [0, {}],
  [0.5, { hip: [0, -0.08, -0.12], hipR: [0.3, -0.1, 0], spine: [0.62, 0, 0], head: [0.3, 0, 0], free: [0.06, 1.16, 0.3], grip: [-0.42, 1.1, 0.0], blade: [-0.5, -0.5, -0.7], footR: [-0.04, 0, -0.26, 0.2, -0.38] }],
  [1.05, { spine: [0.66, 0, 0] }],
  [1.65, { hip: [-0.025, -0.03, 0], hipR: [0, -0.2, 0.03], spine: [0, 0.12, -0.05], head: [0, 0.12, 0], grip: [-0.27, 1.38, 0.26], blade: [-0.1, 0.74, -0.67], free: [0.4, 0.86, 0.06], footR: [-0.03, 0, -0.07, 0, -0.38] }],
]);

const laugh = clip('laugh', REST, [
  [0, {}],
  [0.25, { spine: [-0.22, 0.05, 0], head: [-0.36, 0, 0], free: [0.14, 1.06, 0.3], hip: [0, -0.04, 0.05] }],
  ...[0.38, 0.51, 0.64, 0.77, 0.9, 1.03].map((t, i): [number, Parameters<typeof pose>[0]] => [t, i % 2 ? { spine: [-0.2, 0.05, 0], hip: [0, -0.03, 0.05], head: [-0.34, 0, 0] } : { spine: [-0.06, 0.05, 0], hip: [0, -0.08, 0.03], head: [-0.14, 0, 0] }]),
  [1.5, { spine: [0, 0.12, -0.05], head: [0, 0.12, 0], free: [0.4, 0.86, 0.06], hip: [-0.025, -0.03, 0] }],
]);

const point = clip('point', REST, [
  [0, {}],
  [0.3, { spine: [0.06, -0.3, 0], head: [-0.05, 0.26, 0], free: [0.2, 1.42, 0.62], hip: [0, -0.05, 0.05] }],
  [1.1, {}],
  [1.5, { spine: [0, 0.12, -0.05], head: [0, 0.12, 0], free: [0.4, 0.86, 0.06], hip: [-0.025, -0.03, 0] }],
]);

const thanks = clip('thanks', REST, [
  [0, {}],
  [0.35, { free: [0.05, 1.3, 0.24], spine: [0.08, 0, 0], head: [0.06, 0, 0], elbow: [0.1, 0.2] }],
  [0.7, { spine: [0.26, 0, 0], head: [0.24, 0, 0], hip: [0, -0.05, -0.04] }],
  [1.0, {}],
  [1.6, { spine: [0, 0.12, -0.05], head: [0, 0.12, 0], free: [0.4, 0.86, 0.06], hip: [-0.025, -0.03, 0], elbow: [0.1, 0] }],
]);

const step = (side: 1 | -1) => ({ // one beat of the dance: weight on one foot, the other lifted
  hip: [side * 0.1, -0.1, 0], hipR: [0, side * 0.35, side * -0.1], spine: [0.02, side * -0.4, side * 0.12], head: [-0.05, side * 0.2, side * -0.1],
  footL: [0.05, side < 0 ? 0.2 : 0, 0.1, side < 0 ? 0.5 : 0, 0.2], footR: [-0.05, side > 0 ? 0.2 : 0, -0.04, side > 0 ? 0.5 : 0, -0.3],
});
const dance = clip('dance', REST, [
  [0, {}],
  [0.3, { ...step(1), grip: [-0.42, 1.2, 0.2], blade: [-0.4, 0.85, -0.35], free: [0.5, 1.5, 0.2] }],
  [0.6, { hip: [0, 0.02, 0], footL: [0.05, 0, 0.1, 0, 0.2], footR: [-0.05, 0, -0.04, 0, -0.3] }],
  [0.9, { ...step(-1), free: [0.44, 1.1, 0.34], grip: [-0.42, 1.44, 0.2] }],
  [1.2, { hip: [0, 0.02, 0], footL: [0.05, 0, 0.1, 0, 0.2], footR: [-0.05, 0, -0.04, 0, -0.3] }],
  [1.5, { ...step(1), free: [0.5, 1.5, 0.2], grip: [-0.42, 1.2, 0.2] }],
]);

/** On the ground, knees up, the sword laid beside the hip. */
const sit = clip('sit', REST, [
  [0, {}],
  [0.35, { hip: [0, -0.34, -0.12], hipR: [0.3, 0, 0], spine: [0.4, 0, 0], head: [0.1, 0, 0], footL: [0.06, 0, 0.16, 0, 0.16], footR: [-0.06, 0, 0.06, 0, -0.16], knees: 0.1, grip: [-0.42, 1.06, 0.16], blade: [-0.5, -0.3, 0.8], flat: [0.2, 0.9, 0.3], free: [0.36, 0.9, 0.2] }],
  [0.85, { hip: [0, -0.7, -0.24], hipR: [-0.2, 0, 0], spine: [0.34, 0, 0], head: [-0.1, 0, 0], footL: [0.08, 0, 0.36, -0.05, 0.2], footR: [-0.08, 0, 0.3, -0.05, -0.2], knees: 0.12, free: [0.26, 1.02, 0.46], grip: [-0.44, 0.98, 0.2], blade: [-0.25, -0.12, 0.96] }],
  [1.1, { spine: [0.26, 0.05, 0] }],
]);

/** The same on a bench: the seat carries the hips, and the feet stand in front. */
const bench = clip('bench', sit.keys[1].p, [[0, {}], [0.5, { hip: [0, -0.44, -0.3], hipR: [-0.08, 0, 0], spine: [0.16, 0, 0], head: [-0.06, 0, 0], footL: [0.07, 0, 0.3, 0, 0.14], footR: [-0.07, 0, 0.24, 0, -0.14], free: [0.24, 1.0, 0.42] }]]);

/** Three knocks at a door, with the free hand. `BLOWS`: the seconds at which the knuckles land. */
export const BLOWS = [0.5, 0.78, 1.06];
export const KNOCK = clip('knock', REST, [
  [0, {}],
  [0.36, { free: [0.12, 1.5, 0.42], elbow: [0.1, 0.12], spine: [0.05, -0.08, 0], head: [-0.04, 0.06, 0] }],
  ...BLOWS.flatMap((t): [number, Parameters<typeof pose>[0]][] => [[t, { free: [0.12, 1.5, 0.58] }], [t + 0.16, { free: [0.12, 1.5, 0.43] }]]),
  [2.3, { head: [-0.02, -0.2, 0.06] }], // and listens
  [2.8, { free: [0.4, 0.86, 0.06], elbow: [0.1, 0], spine: [0, 0.12, -0.05], head: [0, 0.12, 0] }],
]);

const GESTURES: Record<Emote | 'bench' | 'knock', Gesture> = {
  knock: { clip: KNOCK, legs: 0 },
  wave: { clip: wave, legs: 0 }, laugh: { clip: laugh, legs: 1 }, point: { clip: point, legs: 0 }, thanks: { clip: thanks, legs: 0.6 },
  cheer: { clip: cheer, legs: 1 }, bow: { clip: bow, legs: 1 }, dance: { clip: dance, legs: 1, loop: 0.3 }, sit: { clip: sit, legs: 1, loop: 1.1 }, bench: { clip: bench, legs: 1, loop: 0.5 },
};
const IN = 0.16, OUT = 0.22; // seconds to take a gesture up, and to drop it

/** A figure with the hero's body. */
export interface Body { staged: ((p: Pose) => void) | null; readonly vel: { x: number; z: number }; readonly down: boolean }

/** Plays gestures on one figure through its `staged` hook. A scene that uses the hook comes first. Walking, fighting or falling ends a gesture. */
export class Gestures {
  /** What is being shown now. */
  now: Emote | 'knock' | null = null;
  private g: Gesture | null = null;
  private t = 0;
  private w = 0;
  private ending = false;
  private readonly p: Pose = new Float64Array(SIZE);
  private readonly mine = (out: Pose) => { if (this.g) mix(out, out, sample(this.g.clip, this.t, this.p), this.w, this.g.legs); };

  constructor(private hero: Body) {}

  /** `on` a bench: sitting uses its seat instead of the ground. */
  play(e: Emote | 'knock', on: 'ground' | 'bench' = 'ground') {
    if (this.hero.down || (this.hero.staged && this.hero.staged !== this.mine)) return false;
    this.now = e; this.g = GESTURES[e === 'sit' && on === 'bench' ? 'bench' : e]; this.t = 0; this.ending = false;
    this.hero.staged = this.mine;
    return true;
  }

  stop() { this.ending = true; }

  /** Before the hero's own update. */
  update(dt: number) {
    const { hero, g } = this;
    if (!g) return;
    if (hero.staged !== this.mine) { this.g = this.now = null; this.w = 0; return; } // a scene took over
    this.t += dt;
    if (Math.hypot(hero.vel.x, hero.vel.z) > 0.8 || hero.down) this.ending = true;
    if (g.loop === undefined) { if (this.t > g.clip.length - OUT) this.ending = true; } else if (this.t > g.clip.length) this.t = g.loop + (this.t - g.clip.length);
    this.w = Math.min(1, Math.max(0, this.w + (this.ending ? -dt / OUT : dt / IN)));
    if (this.ending) this.now = null;
    if (this.ending && !this.w) { this.g = null; hero.staged = null; }
  }
}
