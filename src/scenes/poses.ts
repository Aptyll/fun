import { AT, clip, type Clip, type Pose, pose, sample, SIZE, mix } from '../hero/pose';
import { REST } from '../hero/moves';

/** On one knee, asleep: hood sunk, the sword leaning on the ground. */
export const ASLEEP = pose({
  hip: [0, -0.5, -0.24], hipR: [0.2, 0, 0], spine: [0.62, 0.1, 0.04], head: [0.72, 0.1, 0.06],
  footL: [0.06, 0, 0.1, 0, 0.14], footR: [-0.05, 0.02, -0.62, 1.3, -0.05], knees: 0.14,
  grip: [-0.3, 1.1, 0.36], blade: [-0.42, -0.62, 0.66], flat: [0.8, 0, 0.5], two: 0, free: [0.24, 0.98, 0.4], elbow: [0.1, 0],
}, REST);
/** The same knee, awake and looking up. */
export const KNEEL = pose({ hip: [0, -0.47, -0.2], hipR: [0.06, 0, 0], spine: [0.12, 0, 0], head: [-0.22, 0, 0], grip: [-0.3, 1.0, 0.34], free: [0.18, 1.02, 0.4] }, ASLEEP);
/** Holding the flame out and up. */
export const OFFER = pose({ spine: [-0.1, -0.22, 0], head: [-0.42, 0.05, 0], hip: [0, -0.45, -0.16], free: [0.14, 1.52, 0.5], elbow: [0.1, 0.1] }, KNEEL);
/** On the knee, the open hand before the face, looking at what burns in it. */
export const PALM = pose({ spine: [0.2, -0.05, 0], head: [0.3, 0.12, 0], hip: [0, -0.48, -0.2], free: [0.0, 1.38, 0.62], elbow: [0.16, 0] }, KNEEL);
/** Standing, a flame held up as high as the arm goes. */
export const LIFT = pose({ spine: [-0.06, -0.16, 0], head: [-0.28, 0.08, 0], free: [0.16, 1.62, 0.42], elbow: [0.12, 0.05] }, REST);
/** Standing, looking up. */
export const GAZE = pose({ head: [-0.38, 0, 0], spine: [-0.06, 0.08, 0] }, REST);

/** Standing, looking back and up over the left shoulder. */
export const DOUBT = pose({ hipR: [0, 0.3, 0], spine: [-0.05, 0.5, 0.03], head: [-0.34, 0.82, 0] }, REST);

export const wake: Clip = clip('wake', ASLEEP, [
  [0, {}],
  [0.7, { spine: [0.5, 0.06, 0.02], head: [0.3, 0.1, 0.03] }],
  [1.5, { spine: [0.22, 0, 0], head: [-0.14, 0.05, 0], hip: [0, -0.48, -0.2], free: [0.2, 1.0, 0.42] }],
  [2.1, { spine: [0.42, 0, 0], head: [-0.2, 0, 0], hip: [0, -0.42, -0.1], hipR: [0.3, 0, 0], free: [0.26, 0.98, 0.42], grip: [-0.28, 1.06, 0.42] }],
  [2.75, { hip: [0, -0.16, -0.08], hipR: [0.2, -0.05, 0], spine: [0.22, 0, 0], head: [-0.12, 0, 0], footR: [-0.05, 0.05, -0.4, 0.7, -0.2], free: [0.36, 0.9, 0.2], grip: [-0.34, 1.12, 0.36], blade: [-0.6, -0.3, 0.74], knees: 0.05 }],
  [3.5, { hip: [-0.01, -0.04, -0.08], hipR: [0, -0.1, 0.02], spine: [0, 0.05, -0.02], head: [-0.05, 0.05, 0], footR: [-0.03, 0, -0.1, 0, -0.38], footL: [0.03, 0, 0.1, 0, 0.18], blade: [-0.5, 0.2, 0.84] }],
  [4.4, { hip: [-0.025, -0.03, 0.0], hipR: [0, -0.2, 0.03], spine: [0, 0.12, -0.05], head: [0, 0.12, 0], grip: [-0.27, 1.38, 0.26], blade: [-0.1, 0.74, -0.67], flat: [0.1, 0.67, 0.74], free: [0.4, 0.86, 0.06], footR: [-0.03, 0, -0.07, 0, -0.38], elbow: [0.1, 0], knees: 0 }],
]);

export const giveUp: Clip = clip('give', GAZE, [
  [0, {}],
  [0.8, { hip: [0, -0.2, -0.15], hipR: [0.15, 0, 0], spine: [0.3, 0, 0], head: [-0.1, 0, 0], footL: [0.06, 0, 0.1, 0, 0.14], footR: [-0.05, 0.05, -0.4, 0.8, -0.05], blade: [-0.6, 0.2, 0.7], flat: [0.8, 0, 0.5], grip: [-0.34, 1.12, 0.34], free: [0.34, 0.95, 0.25], knees: 0.1 }],
  [1.7, { ...spec(KNEEL) }],
  [3.4, {}],
  [5.6, { ...spec(OFFER) }],
  [9.4, {}],
  [11.2, { spine: [0.06, -0.1, 0], head: [-0.2, 0.05, 0], free: [0.2, 1.2, 0.46] }],
  [13.4, { ...spec(ASLEEP) }],
]);

/** A pose written out again, for a key that sets everything. */
function spec(p: Pose) {
  const w = { hip: 3, hipR: 3, spine: 3, head: 3, footL: 5, footR: 5, grip: 3, blade: 3, flat: 3, free: 3, two: 1, elbow: 2, knees: 1 } as const;
  return Object.fromEntries((Object.keys(w) as (keyof typeof w)[]).map((k) => [k, w[k] === 1 ? p[AT[k]] : [...p.slice(AT[k], AT[k] + w[k])]]));
}

const buffer = new Float64Array(SIZE);
/** Lays `c` at time `t` over the hero's own pose. */
export const lay = (c: Clip, t: number, w = 1) => (out: Pose) => { mix(out, out, sample(c, t, buffer), w); };
export const hold = (p: Pose, w = 1) => (out: Pose) => { mix(out, out, p, w); };
