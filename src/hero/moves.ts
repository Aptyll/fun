import type { ClassMove } from '../classes/moves';
import type { StyleMove } from './styles';
import { guardClip, plantClip, starClip } from './callings';
import { AT, clip, pose, type Clip } from './pose';

const TURN = Math.PI * 2;
// Foot keys and `travel` are both measured from where the move began, so a planted foot simply keeps its value.

/** Relaxed: greatsword resting over the right shoulder. */
export const REST = pose({
  hip: [-0.025, -0.03, 0], hipR: [0, -0.2, 0.03], spine: [0.0, 0.12, -0.05], head: [0.0, 0.12, 0],
  footL: [0.03, 0, 0.1, 0, 0.18], footR: [-0.03, 0, -0.07, 0, -0.38],
  grip: [-0.27, 1.38, 0.26], blade: [-0.1, 0.74, -0.67], flat: [0.1, 0.67, 0.74],
  free: [0.4, 0.86, 0.06], two: 0, elbow: [0.1, 0], pivot: 0.5,
});

/** On guard: both hands on the hilt, blade forward, weight low. */
export const GUARD = pose({
  hip: [0, -0.11, 0], hipR: [0.06, -0.42, 0], spine: [0.14, 0.16, 0], head: [0.05, 0.14, 0],
  footL: [0.05, 0, 0.27, 0, 0.1], footR: [-0.07, 0, -0.25, 0.12, -0.6],
  grip: [-0.06, 1.1, 0.35], blade: [0.16, 0.66, 0.73], flat: [1, 0, -0.2], two: 1, elbow: [0, 0], knees: 0.12,
}, REST);

/** Running: blade trailing low behind the right hip. */
export const TRAIL = pose({
  grip: [-0.46, 0.98, -0.02], blade: [-0.3, -0.02, -0.95], flat: [0.35, 0.93, -0.1], two: 0, elbow: [0.25, 0],
}, REST);

const slashRight = clip('slash', GUARD, [
  [0, {}],
  [0.15, { hip: [-0.07, -0.19, -0.13], hipR: [0.08, -0.86, 0.04], spine: [0.1, -0.78, 0.12], head: [0.05, 0.72, 0], grip: [-0.38, 1.18, 0.08], blade: [-0.96, 0.08, -0.22], flat: [0.15, 0.95, 0.2], footL: [0.05, 0.05, 0.3, -0.1, 0.1] }],
  [0.2, { spine: [0.1, -0.88, 0.12], grip: [-0.4, 1.19, 0.05], blade: [-0.93, 0.05, -0.34], footL: [0.05, 0.05, 0.5, -0.2, 0.1], travel: 0.08 }],
  [0.27, { hip: [0, -0.17, 0.02], hipR: [0.1, -0.15, 0], spine: [0.18, -0.05, 0], head: [0, 0.1, 0], grip: [-0.1, 1.14, 0.5], blade: [-0.36, 0.0, 0.93], flat: [0, 1, 0.05], footL: [0.06, 0, 0.74, 0, 0.1], travel: 0.32, trail: 1 }],
  [0.33, { hipR: [0.12, 0.22, 0], spine: [0.16, 0.5, -0.04], head: [0, -0.3, 0], grip: [0.17, 1.12, 0.42], blade: [0.8, -0.05, 0.6], footR: [-0.08, 0, -0.25, 0.5, -0.45], travel: 0.42, trail: 1 }],
  [0.42, { hip: [0.03, -0.2, 0.08], hipR: [0.12, 0.42, -0.03], spine: [0.14, 0.94, -0.08], head: [0, -0.62, 0], grip: [0.29, 1.17, 0.24], blade: [0.9, 0.1, -0.44], travel: 0.46, trail: 0 }],
  [0.66, { hip: [0, -0.14, 0.03], hipR: [0.1, 0.36, 0], spine: [0.1, 0.72, -0.04], head: [0, -0.5, 0], grip: [0.26, 1.13, 0.28], blade: [0.93, 0.0, -0.2] }],
], { free: 0.4, layered: true, strikes: [0.28] });

const slashLeft = clip('backslash', slashRight.keys[slashRight.keys.length - 1].p, [
  [0, { travel: 0, footL: [0.06, 0, 0.3, 0, 0.1], footR: [-0.08, 0, -0.68, 0.5, -0.45] }],
  [0.1, { hip: [0.04, -0.23, 0], hipR: [0.16, 0.5, -0.04], spine: [0.3, 0.98, -0.14], grip: [0.26, 0.99, 0.25], blade: [0.8, -0.32, -0.5], flat: [0.35, 0.93, 0], footR: [-0.12, 0.09, -0.4, 0.4, -0.3] }],
  [0.17, { hip: [0, -0.14, 0.04], hipR: [0.08, 0.2, 0], spine: [0.14, 0.3, 0], head: [0, -0.1, 0], grip: [0.1, 1.08, 0.49], blade: [0.5, -0.14, 0.85], footR: [-0.14, 0.05, 0.2, -0.2, -0.1], travel: 0.22, trail: 1 }],
  [0.23, { hipR: [0.04, -0.2, 0], spine: [0.02, -0.4, 0.06], head: [0, 0.3, 0], grip: [-0.22, 1.24, 0.44], blade: [-0.62, 0.22, 0.75], footR: [-0.14, 0, 0.42, 0, -0.1], travel: 0.38, trail: 1 }],
  [0.31, { hip: [-0.03, -0.06, 0.05], hipR: [-0.04, -0.42, 0.02], spine: [-0.16, -0.84, 0.14], head: [0.04, 0.7, 0], grip: [-0.42, 1.46, 0.14], blade: [-0.8, 0.52, -0.3], footL: [0.06, 0, 0.3, 0.45, 0.2], travel: 0.44, trail: 0.3 }],
  [0.4, { spine: [-0.18, -0.9, 0.15], grip: [-0.43, 1.5, 0.08], blade: [-0.68, 0.56, -0.47], trail: 0 }],
  [0.62, { hip: [0, -0.1, 0.04], spine: [-0.04, -0.62, 0.08] }],
], { free: 0.38, layered: true, strikes: [0.19] });

const slam = clip('slam', slashLeft.keys[slashLeft.keys.length - 1].p, [
  [0, { travel: 0, footL: [0.06, 0, -0.14, 0.45, 0.2], footR: [-0.14, 0, -0.02, 0, -0.1] }],
  [0.12, { hip: [0, -0.31, -0.02], hipR: [0.18, -0.2, 0], spine: [0.26, -0.3, 0], head: [-0.1, 0.2, 0], grip: [-0.26, 1.55, 0.2], blade: [-0.4, 0.75, -0.5], flat: [0.9, 0.2, 0], footL: [0.04, 0, 0.0, 0.3, 0.1] }],
  [0.27, { hip: [0, 0.4, 0.05], hipR: [-0.16, 0, 0], spine: [-0.44, 0, 0], head: [0.15, 0, 0], grip: [-0.02, 1.86, 0.14], blade: [0, 0.35, -0.93], flat: [1, 0, 0], footL: [0.03, 0.68, 0.24, 0.7, 0.1], footR: [-0.04, 0.5, -0.26, 1.15, -0.1], travel: 0.6 }],
  [0.33, { hip: [0, 0.36, 0.1], grip: [-0.02, 1.87, 0.16], blade: [0, 0.6, -0.8], travel: 0.85 }],
  [0.4, { hip: [0, -0.08, 0.06], hipR: [0.15, 0, 0], spine: [0.3, 0, 0], head: [-0.2, 0, 0], grip: [0, 1.28, 0.56], blade: [0, 0.42, 0.9], footL: [0.06, 0.06, 1.42, -0.1, 0.05], footR: [-0.08, 0.06, 0.72, 0.4, -0.3], travel: 1.08, trail: 1 }],
  [0.44, { hip: [0, -0.34, 0.06], hipR: [0.24, 0, 0], spine: [0.6, 0, 0], head: [-0.55, 0, 0], grip: [0, 1.0, 0.54], blade: [0, 0.46, 0.89], footL: [0.06, 0, 1.42, 0, 0.05], footR: [-0.1, 0, 0.68, 0.75, -0.3], knees: 0.25, travel: 1.12, trail: 1 }],
  [0.52, { hip: [0, -0.42, 0.05], spine: [0.66, 0, 0], trail: 0 }],
  [0.74, { hip: [0, -0.35, 0.05], head: [-0.6, 0, 0] }],
  [1.02, { hip: [0, -0.13, 0], hipR: [0.06, -0.42, 0], spine: [0.14, 0.16, 0], head: [0.05, 0.14, 0], grip: [-0.06, 1.1, 0.35], blade: [0.16, 0.66, 0.73], footR: [-0.07, 0, 0.88, 0.12, -0.6], knees: 0.12 }],
], { free: 0.66, impact: 0.44, strikes: [0.44] });

const whirl = clip('whirl', GUARD, [
  [0, {}],
  [0.16, { hip: [-0.05, -0.3, -0.06], hipR: [0.14, -0.85, 0.04], spine: [0.22, -0.9, 0.1], head: [-0.1, 0.8, 0], grip: [-0.4, 1.06, 0.06], blade: [-0.95, -0.22, -0.2], flat: [0.1, 1, 0.1], spin: -0.25 }],
  [0.24, { hip: [0, -0.12, 0], hipR: [0.05, -0.2, 0], spine: [0.12, -0.2, 0.1], head: [0, 0.5, 0], grip: [-0.2, 1.1, 0.5], blade: [-0.45, -0.02, 0.9], flat: [0, 1, 0], footL: [0.0, 0.02, 0.14, 0.5, 0.2], footR: [-0.05, 0.16, -0.2, 0.7, -0.3], spin: 0.7, travel: 0.2, trail: 1 }],
  [0.4, { hip: [0, 0.02, 0], spine: [0.06, -0.2, 0.12], footL: [0.02, 0.1, 0.1, 0.6, 0.2], footR: [-0.02, 0.04, -0.12, 0.5, -0.3], spin: TURN * 0.72, travel: 0.6 }],
  [0.56, { hip: [0, -0.1, 0], spine: [0.1, -0.1, 0.1], footL: [0.03, 0.02, 0.1, 0.5, 0.2], footR: [-0.05, 0.16, -0.16, 0.7, -0.3], spin: TURN * 1.42, travel: 1.0 }],
  [0.7, { hip: [0, -0.24, 0.02], hipR: [0.1, 0.1, 0], spine: [0.2, 0.35, 0], head: [-0.1, -0.2, 0], grip: [0.1, 1.06, 0.46], blade: [0.6, -0.04, 0.8], footL: [0.09, 0, 1.4, 0, 0.1], footR: [-0.12, 0, 0.76, 0.4, -0.5], spin: TURN * 1.97, knees: 0.2, travel: 1.12, trail: 0.6 }],
  [0.8, { hip: [0, -0.26, 0.02], spine: [0.2, 0.62, 0], grip: [0.2, 1.06, 0.36], blade: [0.93, -0.02, 0.2], spin: TURN * 2, trail: 0 }],
  [1.05, { hip: [0, -0.13, 0], spine: [0.14, 0.4, 0], grip: [0.1, 1.08, 0.36], blade: [0.7, 0.35, 0.5], knees: 0.12 }],
], { free: 0.74, strikes: [0.28, 0.52] });
/** Thrown forward through the air, landing blade first. The hero adds the distance to the target while airborne. */
const leap = clip('leap', GUARD, [
  [0, {}],
  [0.13, { hip: [0, -0.34, 0], hipR: [0.3, -0.2, 0], spine: [0.3, -0.2, 0], head: [-0.2, 0.1, 0], grip: [-0.3, 1.05, 0.05], blade: [-0.35, 0.1, -0.9], flat: [0.9, 0.2, 0], knees: 0.2 }],
  [0.3, { hip: [0, 0.75, 0.05], hipR: [-0.05, 0, 0], spine: [-0.3, 0, 0], head: [0.2, 0, 0], grip: [-0.02, 1.84, 0.12], blade: [0, 0.35, -0.93], flat: [1, 0, 0], footL: [0.03, 0.95, 0.55, 0.7, 0.1], footR: [-0.04, 0.72, 0.1, 1.1, -0.1], knees: 0.1, travel: 0.5 }],
  [0.42, { hip: [0, 0.66, 0.08], spine: [-0.36, 0, 0], grip: [-0.02, 1.88, 0.14], blade: [0, 0.6, -0.8], footL: [0.05, 0.75, 1.0, 0.4, 0.1], footR: [-0.05, 0.75, 0.55, 0.9, -0.1], travel: 0.85 }],
  [0.5, { hip: [0, -0.02, 0.06], hipR: [0.15, 0, 0], spine: [0.3, 0, 0], head: [-0.2, 0, 0], grip: [0, 1.28, 0.56], blade: [0, 0.42, 0.9], footL: [0.06, 0.08, 1.42, -0.1, 0.05], footR: [-0.08, 0.08, 0.72, 0.4, -0.3], travel: 1.08, trail: 1 }],
  [0.54, { hip: [0, -0.38, 0.06], hipR: [0.24, 0, 0], spine: [0.56, 0, 0], head: [-0.5, 0, 0], grip: [0, 1.0, 0.54], blade: [0, 0.46, 0.89], footL: [0.06, 0, 1.42, 0, 0.05], footR: [-0.1, 0, 0.68, 0.75, -0.3], knees: 0.25, travel: 1.12, trail: 1 }],
  [0.62, { hip: [0, -0.42, 0.05], trail: 0 }],
  [0.8, { hip: [0, -0.36, 0.05], head: [-0.6, 0, 0] }],
  [1.1, { hip: [0, -0.13, 0], hipR: [0.06, -0.42, 0], spine: [0.14, 0.16, 0], head: [0.05, 0.14, 0], grip: [-0.06, 1.1, 0.35], blade: [0.16, 0.66, 0.73], footR: [-0.07, 0, 0.88, 0.12, -0.6], knees: 0.12 }],
], { free: 0.76, impact: 0.54, strikes: [0.54] });

/** A rising cut from low behind the hip that throws the wave of embers. */
const wave = clip('wave', GUARD, [
  [0, {}],
  [0.17, { hip: [-0.06, -0.36, -0.08], hipR: [0.2, -0.74, 0.04], spine: [0.36, -0.66, 0.16], head: [-0.2, 0.66, 0], grip: [-0.44, 0.96, 0.0], blade: [-0.84, -0.46, -0.2], flat: [0.6, 0.7, -0.3], footL: [0.05, 0.02, 0.45, -0.1, 0.1], travel: 0.06 }],
  [0.26, { hip: [0, -0.18, 0.04], hipR: [0.08, -0.1, 0], spine: [0.12, 0, 0], head: [0, 0, 0], grip: [-0.04, 1.08, 0.54], blade: [-0.1, -0.12, 0.98], flat: [0.8, 0.6, 0], footL: [0.06, 0, 0.72, 0, 0.1], travel: 0.3, trail: 1 }],
  [0.34, { hip: [0, -0.02, 0.07], hipR: [-0.04, 0.34, 0], spine: [-0.26, 0.56, -0.08], head: [0.08, -0.4, 0], grip: [0.2, 1.52, 0.38], blade: [0.5, 0.82, 0.25], footR: [-0.08, 0, -0.2, 0.6, -0.4], travel: 0.42, trail: 1 }],
  [0.44, { hip: [0, 0.0, 0.07], spine: [-0.3, 0.74, -0.1], grip: [0.24, 1.6, 0.24], blade: [0.5, 0.75, -0.4], trail: 0 }],
  [0.74, { hip: [0, -0.12, 0.02], hipR: [0.06, 0, 0], spine: [0.1, 0.3, 0], head: [0, -0.1, 0], grip: [0.05, 1.15, 0.36], blade: [0.35, 0.7, 0.5] }],
], { free: 0.46, layered: true, strikes: [0.28] });

// foot keys are measured from where the move began; while spinning the feet stay under the body instead
for (const k of whirl.keys) if (k.t < 0.6) for (const foot of [AT.footL, AT.footR]) k.p[foot + 2] += k.p[AT.travel];

const roll = clip('roll', REST, [
  [0, { two: 0, travel: 0 }],
  [0.09, { hip: [0, -0.3, 0.08], hipR: [0.4, 0, 0], spine: [0.7, 0, 0], head: [0.5, 0, 0], grip: [-0.44, 1.1, 0.22], blade: [-0.8, 0.1, -0.6], flat: [0, 1, 0.1], free: [0.26, 1.0, 0.42], footL: [0, 0, 0.06, 0.5, 0], footR: [0, 0, -0.3, 0.9, 0], pivot: 0.46, flip: 0.35 }],
  [0.2, { hip: [0, -0.44, 0.02], hipR: [0.5, 0, 0], spine: [1.1, 0, 0], head: [0.7, 0, 0], blade: [-0.98, 0.08, -0.12], free: [0.2, 1.08, 0.36], footL: [0.02, 0.32, 0.12, 0.5, 0], footR: [-0.02, 0.36, 0.04, 0.6, 0], flip: 2.2 }],
  [0.33, { footL: [0.02, 0.36, 0.2, 0.2, 0], footR: [-0.02, 0.34, 0.14, 0.2, 0], flip: 4.5 }],
  [0.43, { hip: [0, -0.4, 0], hipR: [0.3, 0, 0], spine: [0.7, 0, 0], head: [0.1, 0, 0], footL: [0.04, 0.06, 0.24, 0, 0.1], footR: [-0.04, 0.1, -0.12, 0.6, -0.1], flip: 6.0 }],
  [0.5, { hip: [0, -0.32, 0], hipR: [0.2, 0, 0], spine: [0.4, 0, 0], head: [-0.1, 0, 0], blade: [-0.7, -0.05, -0.7], footL: [0.04, 0, 0.26, 0, 0.1], footR: [-0.04, 0, -0.2, 0.6, -0.1], flip: TURN }],
  [0.64, { hip: [0, -0.12, 0], hipR: [0.1, -0.1, 0], spine: [0.15, 0, 0], free: [0.38, 0.95, 0.16] }],
], { free: 0.5 });

const hit = clip('hit', GUARD, [
  [0, {}],
  [0.06, { hip: [0.03, -0.1, -0.12], hipR: [-0.12, -0.2, 0.05], spine: [-0.36, -0.35, 0.14], head: [-0.3, -0.3, 0.1], grip: [-0.22, 1.08, 0.3], blade: [-0.4, 0.75, 0.5], two: 0.2, free: [0.46, 1.16, 0.2], footR: [-0.1, 0.03, -0.38, 0.2, -0.6], travel: -0.12 }],
  [0.16, { hip: [0.02, -0.17, -0.14], spine: [-0.12, -0.2, 0.08], head: [0.1, 0, 0], footR: [-0.1, 0, -0.56, 0.2, -0.6], travel: -0.26 }],
  [0.42, { hip: [0, -0.11, 0], hipR: [0.06, -0.42, 0], spine: [0.14, 0.16, 0], head: [0.05, 0.14, 0], grip: [-0.06, 1.1, 0.35], blade: [0.16, 0.66, 0.73], two: 1, footL: [0.05, 0, 0.01, 0, 0.1] }],
], { free: 0.26, layered: true });

const fall = clip('fall', GUARD, [
  [0, {}],
  [0.12, { hip: [0, -0.1, -0.1], spine: [-0.4, -0.25, 0.1], head: [-0.4, 0, 0], two: 0, free: [0.5, 1.15, 0.1], grip: [-0.36, 1.1, 0.22], blade: [-0.3, 0.3, 0.9], pivot: 0 }],
  [0.42, { hip: [0, -0.3, -0.02], hipR: [0.1, 0, 0], spine: [0.2, 0, 0], head: [0.3, 0, 0], free: [0.4, 0.9, 0.2], grip: [-0.4, 0.98, 0.16], blade: [-0.2, -0.35, 0.9], flat: [0.3, 0.9, 0.3], footL: [0.02, 0.02, -0.12, 0.7, 0], footR: [-0.02, 0.02, -0.26, 0.9, 0] }],
  [0.62, { hip: [0, -0.5, 0.04], hipR: [0, 0, 0], spine: [0.3, 0.05, 0], head: [0.5, 0, 0], footL: [0.03, 0.02, -0.42, 1.35, 0], footR: [-0.03, 0.02, -0.44, 1.35, 0], knees: 0.15 }],
  [0.85, { spine: [0.42, 0.1, 0.05], head: [0.65, 0.1, 0], blade: [-0.25, -0.1, 0.96] }],
  [1.15, { hip: [0, -0.52, 0.3], hipR: [0.95, 0.05, 0], spine: [0.32, 0.1, 0], head: [0.0, 0.6, 0], free: [0.46, 1.5, 0.32], grip: [-0.44, 1.56, 0.24], blade: [-0.12, 0.99, 0.1], flat: [0, 0.1, 1] }],
  [1.27, { hip: [0, -0.80, 0.42], hipR: [1.5, 0.05, 0], spine: [0.06, 0.05, 0], head: [-0.15, 0.7, 0], footL: [0.05, 0.0, -0.46, 1.5, 0], footR: [-0.05, 0.0, -0.48, 1.5, 0], free: [0.42, 1.62, 0.17], grip: [-0.46, 1.6, 0.06], blade: [-0.12, 0.99, -0.04], knees: 1.2 }],
  [1.5, { hip: [0, -0.81, 0.42] }],
], { hold: true, free: 1.5 });

const rise = clip('rise', fall.keys[fall.keys.length - 1].p, [
  [0, {}],
  [0.16, { hip: [0, -0.68, 0.36] }],
  [0.35, { hip: [0, -0.55, 0.26], hipR: [1.0, 0, 0], spine: [0.3, 0, 0], head: [-0.2, 0.2, 0], free: [0.3, 1.36, 0.5], grip: [-0.3, 1.36, 0.42], knees: 0.4 }],
  [0.7, { hip: [0, -0.48, -0.02], hipR: [0.2, 0, 0], spine: [0.35, 0, 0], head: [-0.1, 0, 0], footL: [0.05, 0.05, 0.1, 0, 0.1], footR: [-0.04, 0.02, -0.44, 1.3, 0], knees: 0.12, grip: [-0.16, 1.1, 0.42], blade: [-0.05, -0.62, 0.78], flat: [1, 0, 0], free: [0.3, 1.0, 0.36] }],
  [0.95, { footL: [0.05, 0, 0.26, 0, 0.1], two: 0.6 }],
  [1.35, { hip: [0, -0.11, 0], hipR: [0.06, -0.42, 0], spine: [0.14, 0.16, 0], head: [0.05, 0.14, 0], footR: [-0.07, 0, -0.25, 0.12, -0.6], grip: [-0.06, 1.1, 0.35], blade: [0.16, 0.66, 0.73], flat: [1, 0, -0.2], two: 1, knees: 0.12 }],
], { free: 1.15 });

export const MOVES = { slash: slashRight, backslash: slashLeft, slam, whirl, leap, wave, guard: guardClip(GUARD), star: starClip(GUARD), watchfire: plantClip(GUARD), roll, hit, fall, rise } satisfies Record<string, Clip>;
/** These, the blows only some blades have (styles.ts), and the moves only some classes have. */
export type Move = keyof typeof MOVES | StyleMove | ClassMove;
