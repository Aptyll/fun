import { AT, type Channel, type Clip, clip, type Pose, pose, sample, SIZE, type Spec } from '../hero/pose';
import { ramp } from './track';

export type GestureName = 'nod' | 'shake' | 'bow' | 'wave' | 'point' | 'give' | 'take' | 'knock' | 'raise' | 'kneel' | 'heart';
export type Mood = 'calm' | 'glad' | 'worried' | 'sad' | 'surprised';

/**
 * What the hero can do with body and left hand. The right hand and whatever it holds are never touched, so these fit every class.
 * `head` and `spine` are added to where the hero looks; everything else is where that part goes.
 */
interface Gesture { clip: Clip; uses: { at: number; n: number; adds: boolean }[]; /** Seconds in at which it can be held. */ hold?: number }

const ADDS: Channel[] = ['head', 'spine'], WIDTH: Partial<Record<Channel, number>> = { two: 1, elbow: 2, knees: 1, footL: 5, footR: 5 };
function gesture(frames: [number, Spec][], hold?: number): Gesture {
  const named = [...new Set(frames.flatMap(([, s]) => Object.keys(s) as Channel[]))], base = pose({});
  for (const k of named) if (!ADDS.includes(k)) for (const [, s] of frames) if (s[k] !== undefined) { const v = s[k]!; if (typeof v === 'number') base[AT[k]] = v; else base.set(v, AT[k]); break; } // an arm comes in at its first place
  return { clip: clip('gesture', base, frames), uses: named.map((k) => ({ at: AT[k], n: WIDTH[k] ?? 3, adds: ADDS.includes(k) })), hold };
}

const UP = { two: 0, elbow: [0.1, 0.12] };
export const GESTURES: Record<GestureName, Gesture> = {
  nod: gesture([[0, {}], [0.28, { head: [0.3, 0, 0] }], [0.55, { head: [-0.04, 0, 0] }], [0.8, { head: [0.16, 0, 0] }], [1.2, { head: [0, 0, 0] }]]),
  shake: gesture([[0, {}], [0.35, { head: [0.05, 0.36, 0] }], [0.78, { head: [0.06, -0.34, 0] }], [1.15, { head: [0.04, 0.2, 0] }], [1.6, { head: [0, 0, 0] }]]),
  bow: gesture([[0, {}], [0.6, { spine: [0.42, 0, 0], head: [0.3, 0, 0] }], [1.2, {}], [1.9, { spine: [0, 0, 0], head: [0, 0, 0] }]], 0.9),
  wave: gesture([[0, { ...UP, free: [0.56, 1.62, 0.3], spine: [0, 0, 0] }], [0.4, { free: [0.8, 1.72, 0.16], spine: [-0.03, 0, -0.04] }], [0.65, { free: [0.52, 1.86, 0.2] }], [0.9, { free: [0.82, 1.7, 0.16] }], [1.15, { free: [0.54, 1.86, 0.2] }], [1.4, { free: [0.78, 1.7, 0.16] }], [1.9, { free: [0.5, 1.4, 0.24], spine: [0, 0, 0] }]]),
  point: gesture([[0, { ...UP, free: [0.3, 1.1, 0.4], spine: [0, 0, 0] }], [0.45, { free: [0.2, 1.42, 0.7], spine: [0.04, -0.2, 0] }], [1.5, {}], [2.1, { free: [0.3, 1.1, 0.4], spine: [0, 0, 0] }]], 0.9),
  give: gesture([[0, { ...UP, free: [0.2, 1.05, 0.3], spine: [0, 0, 0] }], [0.7, { free: [0.12, 1.2, 0.62], spine: [0.14, -0.14, 0], head: [0.1, 0, 0] }], [1.6, {}], [2.3, { free: [0.24, 1.0, 0.3], spine: [0, 0, 0], head: [0, 0, 0] }]], 1.1),
  take: gesture([[0, { ...UP, free: [0.24, 1.0, 0.3], spine: [0, 0, 0] }], [0.6, { free: [0.12, 1.16, 0.62], spine: [0.14, -0.14, 0] }], [1.1, {}], [1.8, { free: [0.05, 1.24, 0.27], spine: [0, 0, 0], head: [0.2, 0, 0] }], [2.6, {}], [3.2, { free: [0.24, 1.0, 0.26], head: [0, 0, 0] }]], 2.1),
  knock: gesture([[0, { ...UP, free: [0.16, 1.3, 0.34], spine: [0, 0, 0] }], [0.4, { free: [0.12, 1.5, 0.42], spine: [0.05, -0.08, 0] }], [0.5, { free: [0.12, 1.5, 0.58] }], [0.68, { free: [0.12, 1.5, 0.43] }], [0.78, { free: [0.12, 1.5, 0.58] }], [0.96, { free: [0.12, 1.5, 0.43] }], [1.06, { free: [0.12, 1.5, 0.58] }], [1.3, { free: [0.13, 1.44, 0.44] }], [1.9, { free: [0.2, 1.15, 0.32], spine: [0, 0, 0] }]]),
  raise: gesture([[0, { ...UP, free: [0.22, 1.2, 0.36], spine: [0, 0, 0] }], [0.9, { free: [0.6, 2.06, 0.24], elbow: [0.1, 0.4], spine: [-0.1, -0.1, 0], head: [-0.28, 0, 0] }], [2.4, {}], [3.3, { free: [0.26, 1.15, 0.3], spine: [0, 0, 0], head: [0, 0, 0] }]], 1.4),
  kneel: gesture([[0, { hip: [0, -0.1, -0.05], hipR: [0, 0, 0], footL: [0.06, 0, 0.1, 0, 0.14], footR: [-0.05, 0, -0.2, 0.2, -0.05], knees: 0, spine: [0, 0, 0] }], [0.9, { hip: [0, -0.47, -0.2], hipR: [0.06, 0, 0], footR: [-0.05, 0.02, -0.62, 1.3, -0.05], knees: 0.14, spine: [0.12, 0, 0] }], [2.4, {}], [3.4, { hip: [0, -0.1, -0.05], hipR: [0, 0, 0], footR: [-0.05, 0, -0.2, 0.2, -0.05], knees: 0, spine: [0, 0, 0] }]], 1.4),
  heart: gesture([[0, { ...UP, free: [0.2, 1.1, 0.3], spine: [0, 0, 0] }], [0.7, { free: [0.03, 1.25, 0.25], spine: [0.08, 0, 0], head: [0.2, 0, 0] }], [1.9, {}], [2.6, { free: [0.22, 1.05, 0.28], spine: [0, 0, 0], head: [0, 0, 0] }]], 1.3),
};

/** One gesture being played. */
export class Playing {
  private t = 0; private left: number;
  /** Seconds from start to end, the time it is held included. */
  readonly length: number;
  private g: Gesture;
  constructor(readonly name: GestureName, hold = 0) { this.g = GESTURES[name]; this.left = this.g.hold === undefined ? 0 : hold; this.length = this.g.clip.length + (Number.isFinite(this.left) ? this.left : 0); }
  get over() { return this.t >= this.g.clip.length; }
  /** Lets go of what was held. */
  release() { this.left = 0; }
  step(dt: number) {
    const { hold } = this.g;
    if (hold !== undefined && this.left > 0 && this.t + dt > hold) { const wait = Math.min(this.left, this.t + dt - hold); this.t = hold; this.left -= wait; } else this.t += dt;
  }
  lay(out: Pose, w = 1) {
    const { clip: c, uses } = this.g, p = sample(c, this.t, buffer), k = w * ramp(0, 0.32, this.t) * (1 - ramp(c.length - 0.36, c.length, this.t));
    for (const { at, n, adds } of uses) for (let i = at; i < at + n; i++) out[i] += adds ? p[i] * w : (p[i] - out[i]) * k;
  }
}
const buffer = new Float64Array(SIZE);
