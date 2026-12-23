import { clip, type Pose } from './pose';

// Clips of the two abilities the hero learns on the way. They begin and end on guard, which moves.ts hands in.

/** Stands low behind the upright blade, like a wick behind its flame. `GUARD_HOLD` is where the pose can last. */
export const guardClip = (guard: Pose) => clip('guard', guard, [
  [0, {}],
  [0.08, { hip: [0, -0.06, -0.02], hipR: [0, -0.16, 0], spine: [-0.08, 0, 0], head: [-0.04, 0.06, 0], grip: [-0.02, 1.3, 0.36], blade: [0, 0.96, -0.2], flat: [1, 0, 0], footL: [0.1, 0.05, 0.24, 0, 0.3] }],
  [0.16, { hip: [0, -0.26, 0.02], hipR: [0.1, 0, 0], spine: [0.16, 0, 0], head: [0.02, 0, 0], grip: [0, 1.12, 0.5], blade: [0, 0.99, 0.12], footL: [0.13, 0, 0.26, 0, 0.35], footR: [-0.13, 0, -0.26, 0.15, -0.5], knees: 0.25 }],
  [0.8, { hip: [0, -0.28, 0.02], spine: [0.19, 0, 0] }],
  [1.05, { hip: [0, -0.11, 0], hipR: [0.06, -0.42, 0], spine: [0.14, 0.16, 0], head: [0.05, 0.14, 0], grip: [-0.06, 1.1, 0.35], blade: [0.16, 0.66, 0.73], flat: [1, 0, -0.2], footL: [0.05, 0, 0.27, 0, 0.1], footR: [-0.07, 0, -0.25, 0.12, -0.6], knees: 0.12 }],
], { free: 0.9, layered: true });
export const GUARD_HOLD = 0.6;

/** Lifts the blade to the sky with one hand, then brings it down toward the place. */
export const starClip = (guard: Pose) => clip('star', guard, [
  [0, {}],
  [0.13, { hip: [0, -0.26, 0], hipR: [0.12, -0.3, 0], spine: [0.24, -0.2, 0], head: [0.05, 0.2, 0], grip: [-0.2, 1.16, 0.34], blade: [-0.1, 0.92, 0.3], knees: 0.2 }],
  [0.3, { hip: [0, 0.04, 0.02], hipR: [-0.06, -0.1, 0], spine: [-0.24, -0.1, 0.04], head: [-0.42, 0.1, 0], grip: [-0.24, 1.95, 0.16], blade: [0.04, 1, 0.02], two: 0, free: [0.52, 1.12, -0.04], footR: [-0.08, 0, -0.27, 0.35, -0.5], knees: 0.08 }],
  [0.46, { spine: [-0.28, -0.1, 0.05], grip: [-0.24, 1.98, 0.14] }],
  [0.62, { hip: [0, -0.2, 0.06], hipR: [0.14, 0, 0], spine: [0.26, 0.1, 0], head: [-0.12, 0, 0], grip: [-0.12, 1.24, 0.6], blade: [0, 0.12, 0.99], free: [0.46, 0.96, -0.14], knees: 0.2 }],
  [0.76, { hip: [0, -0.2, 0.06] }],
  [1.0, { hip: [0, -0.11, 0], hipR: [0.06, -0.42, 0], spine: [0.14, 0.16, 0], head: [0.05, 0.14, 0], grip: [-0.06, 1.1, 0.35], blade: [0.16, 0.66, 0.73], two: 1, footR: [-0.07, 0, -0.25, 0.12, -0.6], knees: 0.12 }],
], { free: 0.62, layered: true, strikes: [0.3] });

/** Stoops and sets the fire down with the left hand, then straightens. He can walk meanwhile. */
export const plantClip = (guard: Pose) => clip('watchfire', guard, [
  [0, {}],
  [0.1, { hip: [0, -0.2, 0], hipR: [0.2, -0.3, 0], spine: [0.3, -0.3, 0], head: [-0.05, 0.25, 0], two: 0, free: [0.34, 1.3, 0.3], grip: [-0.4, 1.06, 0.06], blade: [-0.7, 0.1, -0.7], flat: [0.2, 0.95, 0], knees: 0.2 }],
  [0.22, { hip: [0.02, -0.42, 0.1], hipR: [0.42, 0.25, 0], spine: [0.62, 0.35, 0], head: [-0.35, -0.2, 0], free: [0.16, 1.0, 0.66], grip: [-0.48, 1.02, -0.06], blade: [-0.72, 0.16, -0.66], footL: [0.08, 0, 0.4, 0, 0.15], knees: 0.3 }],
  [0.32, { hip: [0.02, -0.4, 0.08], free: [0.22, 1.04, 0.6] }],
  [0.62, { hip: [0, -0.11, 0], hipR: [0.06, -0.42, 0], spine: [0.14, 0.16, 0], head: [0.05, 0.14, 0], two: 1, grip: [-0.06, 1.1, 0.35], blade: [0.16, 0.66, 0.73], flat: [1, 0, -0.2], footL: [0.05, 0, 0.27, 0, 0.1], knees: 0.12 }],
], { free: 0.32, layered: true, strikes: [0.22] });
