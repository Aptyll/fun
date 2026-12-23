import type { Attack } from '../../hero/attacks';
import { REST } from '../../hero/moves';
import { clip, pose, type Clip } from '../../hero/pose';

// The Lantern Sage's stances, moves and numbers. The staff is held in the right hand.
// Everything is cast with the legs free: a lamp bearer keeps walking.

// Which way the flat of the staff faces. With its bend ahead it is a mere line to anyone in front or behind, so while nothing is cast it opens to his right and its outline shows.
const AHEAD = [-0.92, 0, -0.4], OUT = [-0.6, 0, -0.8];

/** At rest: the crook stands beside the right foot like a walking staff. */
export const SAGE_REST = pose({
  hip: [-0.02, -0.02, 0], hipR: [0, -0.1, 0.02], spine: [0.01, 0.06, -0.03], head: [0.0, 0.06, 0],
  footL: [0.02, 0, 0.09, 0, 0.16], footR: [-0.03, 0, -0.05, 0, -0.32],
  grip: [-0.42, 1.12, 0.24], blade: [-0.03, 1, 0.04], flat: OUT, free: [0.36, 0.92, 0.12], two: 0, elbow: [0.12, 0.05],
}, REST);

/** In a fight: side on, the lamp held forward, the open hand gathering light. */
export const SAGE_GUARD = pose({
  hip: [0, -0.1, -0.02], hipR: [0.04, -0.4, 0], spine: [0.08, -0.05, 0], head: [0.03, 0.36, 0],
  footL: [0.03, 0, 0.26, 0, 0.1], footR: [-0.06, 0, -0.24, 0.1, -0.62],
  grip: [-0.34, 1.2, 0.32], blade: [0.08, 0.93, 0.34], flat: OUT, free: [0.34, 1.2, 0.36], two: 0, elbow: [0.18, 0.12], knees: 0.1,
}, SAGE_REST);

/** Running: the lamp goes ahead and lights the way. The crook hangs from the chest, which leans forward, so here it leans back. */
export const SAGE_RUN = pose({ grip: [-0.43, 1.14, 0.12], blade: [-0.2, 0.97, -0.1], flat: OUT, two: 0, elbow: [0.2, 0] }, SAGE_REST);

/** The lamp is drawn back over the shoulder and flicked forward; its light flies on. */
const mote = clip('mote', SAGE_GUARD, [
  [0, {}],
  [0.09, { hip: [-0.03, -0.12, -0.08], hipR: [0.02, -0.62, 0], spine: [-0.06, -0.42, 0.06], head: [0.02, 0.6, 0], grip: [-0.46, 1.38, 0.06], blade: [-0.3, 0.86, -0.42], free: [0.34, 1.26, 0.44] }],
  [0.17, { hip: [0, -0.15, 0.05], hipR: [0.08, -0.24, 0], spine: [0.16, 0.18, -0.02], head: [0, 0.12, 0], grip: [-0.2, 1.24, 0.6], blade: [0.04, 0.62, 0.78], free: [0.46, 1.04, -0.02], footL: [0.04, 0, 0.36, 0, 0.1], travel: 0.08 }],
  [0.26, { spine: [0.17, 0.3, -0.03], grip: [-0.12, 1.18, 0.58], blade: [0.2, 0.82, 0.52] }],
  [0.52, { hip: [0, -0.11, 0], hipR: [0.05, -0.3, 0], spine: [0.1, 0.12, 0], head: [0.02, 0.2, 0], grip: [-0.2, 1.18, 0.44], blade: [0.16, 0.86, 0.46], free: [0.38, 1.12, 0.22] }],
], { free: 0.27, layered: true, strikes: [0.17] });

/** Back the other way, from across the chest. */
const glint = clip('glint', mote.keys[mote.keys.length - 1].p, [
  [0, { travel: 0, footL: [0.04, 0, 0.28, 0, 0.1] }],
  [0.09, { hipR: [0.02, 0.0, 0], spine: [-0.04, 0.56, -0.05], head: [0, -0.3, 0], grip: [0.0, 1.36, 0.32], blade: [0.66, 0.74, -0.2], free: [0.44, 1.0, -0.1] }],
  [0.17, { hip: [0, -0.15, 0.05], hipR: [0.08, -0.3, 0], spine: [0.16, -0.1, 0.02], head: [0, 0.24, 0], grip: [-0.24, 1.24, 0.6], blade: [-0.06, 0.62, 0.78], free: [0.42, 1.14, 0.3], footR: [-0.07, 0, -0.16, 0.2, -0.5], travel: 0.08 }],
  [0.26, { spine: [0.15, -0.28, 0.03], grip: [-0.34, 1.2, 0.52], blade: [-0.26, 0.82, 0.5] }],
  [0.52, { hip: [0, -0.1, -0.02], hipR: [0.04, -0.4, 0], spine: [0.08, -0.1, 0], head: [0.03, 0.36, 0], grip: [-0.34, 1.2, 0.36], blade: [0, 0.9, 0.4], free: [0.34, 1.2, 0.36] }],
], { free: 0.27, layered: true, strikes: [0.17] });

/** Both hands lift the lamp high, where it gathers, and bring it forward. */
const gleam = clip('gleam', glint.keys[glint.keys.length - 1].p, [
  [0, { travel: 0, footR: [-0.06, 0, -0.24, 0.1, -0.62] }],
  [0.16, { hip: [0, 0.0, -0.08], hipR: [-0.06, -0.3, 0], spine: [-0.26, -0.1, 0.02], head: [-0.16, 0.2, 0], grip: [-0.16, 1.62, 0.16], blade: [-0.04, 0.93, -0.36], two: 1 }],
  [0.24, { spine: [-0.3, -0.1, 0.02], grip: [-0.16, 1.66, 0.13], footL: [0.04, 0.07, 0.4, -0.1, 0.1] }],
  [0.33, { hip: [0, -0.24, 0.1], hipR: [0.14, -0.12, 0], spine: [0.3, 0.05, 0], head: [-0.16, 0.05, 0], grip: [-0.08, 1.22, 0.62], blade: [0, 0.46, 0.89], footL: [0.05, 0, 0.62, 0, 0.1], footR: [-0.07, 0, -0.22, 0.5, -0.5], knees: 0.16, travel: 0.2 }],
  [0.46, { hip: [0, -0.26, 0.1], spine: [0.33, 0.05, 0] }],
  [0.8, { hip: [0, -0.1, -0.02], hipR: [0.04, -0.4, 0], spine: [0.08, -0.05, 0], head: [0.03, 0.36, 0], grip: [-0.34, 1.2, 0.32], blade: [0.08, 0.93, 0.34], two: 0, free: [0.34, 1.2, 0.36], footL: [0.03, 0, 0.46, 0, 0.1], footR: [-0.06, 0, -0.04, 0.1, -0.62], knees: 0.1 }],
], { free: 0.47, layered: true, strikes: [0.33] });

/** A heavy lamp cannot be flicked: both hands swing it round from behind the hip, and its light flies on when it stops. */
const toss = clip('toss', SAGE_GUARD, [
  [0, {}],
  [0.15, { hip: [-0.06, -0.2, -0.1], hipR: [0.06, -0.85, 0], spine: [0.04, -0.5, 0.06], head: [0, 0.95, 0], grip: [-0.44, 1.14, -0.02], blade: [-0.62, 0.66, -0.42], two: 1, footR: [-0.1, 0, -0.34, 0.2, -0.7], knees: 0.16 }],
  [0.2, { grip: [-0.46, 1.12, -0.05], blade: [-0.66, 0.6, -0.45] }],
  [0.3, { hip: [0.02, -0.22, 0.1], hipR: [0.12, -0.05, 0], spine: [0.2, 0.3, -0.04], head: [-0.06, -0.1, 0], grip: [-0.1, 1.24, 0.6], blade: [-0.02, 0.6, 0.8], footL: [0.06, 0, 0.5, 0, 0.1], footR: [-0.08, 0, -0.26, 0.45, -0.5], knees: 0.14, travel: 0.14 }],
  [0.42, { hipR: [0.1, 0.12, 0], spine: [0.18, 0.44, -0.05], grip: [0.02, 1.2, 0.54], blade: [0.34, 0.72, 0.6] }],
  [0.78, { hip: [0, -0.1, -0.02], hipR: [0.04, -0.4, 0], spine: [0.08, -0.05, 0], head: [0.03, 0.36, 0], grip: [-0.34, 1.2, 0.32], blade: [0.08, 0.93, 0.34], two: 0, free: [0.34, 1.2, 0.36], footL: [0.03, 0, 0.36, 0, 0.1], footR: [-0.06, 0, -0.12, 0.1, -0.62], knees: 0.1 }],
], { free: 0.44, layered: true, strikes: [0.3] });

/** The crook goes up, and its foot comes down on the stones. */
const flare = clip('flare', SAGE_GUARD, [
  [0, {}],
  [0.15, { hip: [0, 0.03, 0], hipR: [-0.06, -0.12, 0], spine: [-0.2, 0, 0], head: [-0.24, 0.1, 0], grip: [-0.22, 1.62, 0.3], blade: [0, 1, 0.02], two: 1 }],
  [0.21, { grip: [-0.22, 1.67, 0.3] }],
  [0.28, { hip: [0, -0.26, 0.02], hipR: [0.12, 0, 0], spine: [0.24, 0, 0], head: [-0.02, 0, 0], grip: [-0.12, 1.24, 0.44], blade: [0, 1, -0.3], footL: [0.12, 0, 0.24, 0, 0.35], footR: [-0.12, 0, -0.22, 0.12, -0.5], knees: 0.24 }],
  [0.42, { hip: [0, -0.28, 0.02], spine: [0.27, 0, 0] }],
  [0.72, { hip: [0, -0.1, -0.02], hipR: [0.04, -0.4, 0], spine: [0.08, -0.05, 0], head: [0.03, 0.36, 0], grip: [-0.34, 1.2, 0.32], blade: [0.08, 0.93, 0.34], two: 0, footL: [0.03, 0, 0.26, 0, 0.1], footR: [-0.06, 0, -0.24, 0.1, -0.62], knees: 0.1 }],
], { free: 0.44, layered: true, strikes: [0.28] });

/** Draws himself in around the lamp and is gone; `strikes` is when he leaves. The rest is the arrival. */
const lightstep = clip('lightstep', SAGE_GUARD, [
  [0, {}],
  [0.09, { hip: [0, -0.3, -0.02], hipR: [0.2, -0.2, 0], spine: [0.36, -0.1, 0], head: [0.1, 0.1, 0], grip: [-0.16, 1.24, 0.34], blade: [0.04, 0.98, 0.12], free: [0.14, 1.2, 0.4], knees: 0.2 }],
  [0.16, { hip: [0, -0.1, 0.08], spine: [0.2, 0, 0], grip: [-0.2, 1.36, 0.42], blade: [0, 0.9, 0.42], free: [0.42, 1.2, -0.1], footR: [-0.08, 0.05, -0.4, 0.8, -0.3] }],
  [0.34, { hip: [0, -0.22, 0.06], hipR: [0.14, -0.1, 0], spine: [0.22, 0, 0], head: [-0.06, 0.05, 0], grip: [-0.24, 1.2, 0.5], blade: [-0.02, 0.78, 0.6], footL: [0.05, 0, 0.36, 0, 0.1], footR: [-0.08, 0, -0.36, 0.5, -0.4] }],
  [0.66, { hip: [0, -0.1, -0.02], hipR: [0.04, -0.4, 0], spine: [0.08, -0.05, 0], head: [0.03, 0.36, 0], grip: [-0.34, 1.2, 0.32], blade: [0.08, 0.93, 0.34], free: [0.34, 1.2, 0.36], footL: [0.03, 0, 0.26, 0, 0.1], footR: [-0.06, 0, -0.24, 0.1, -0.62], knees: 0.1 }],
], { free: 0.36, strikes: [0.12] });

/** Leans in behind the lamp and opens its shutter. Each strike is one beat of the beam. */
const beam = clip('beam', SAGE_GUARD, [
  [0, {}],
  [0.13, { hip: [-0.02, -0.16, -0.12], hipR: [0.06, -0.7, 0], spine: [0.02, -0.42, 0.03], head: [0, 0.8, 0], grip: [-0.4, 1.28, 0.06], blade: [0.06, 0.82, -0.2], two: 0.4 }],
  [0.22, { hip: [0, -0.24, 0.1], hipR: [0.12, -0.3, 0], spine: [0.22, 0.04, 0], head: [-0.1, 0.2, 0], grip: [-0.16, 1.32, 0.52], blade: [0, 0.8, 0.6], two: 1, footL: [0.05, 0, 0.5, 0, 0.1], footR: [-0.08, 0, -0.3, 0.35, -0.5], knees: 0.14 }],
  [0.72, { hip: [0, -0.25, 0.06], spine: [0.18, 0.02, 0], grip: [-0.16, 1.33, 0.49], blade: [0, 0.82, 0.57] }],
  [1.0, { hip: [0, -0.1, -0.02], hipR: [0.04, -0.4, 0], spine: [0.08, -0.05, 0], head: [0.03, 0.36, 0], grip: [-0.34, 1.2, 0.32], blade: [0.08, 0.93, 0.34], two: 0, footL: [0.03, 0, 0.26, 0, 0.1], footR: [-0.06, 0, -0.24, 0.1, -0.62], knees: 0.1 }],
], { free: 0.74, layered: true, strikes: [0.24, 0.36, 0.48, 0.6, 0.72] });

/** Stands close to the planted crook, one arm spread, like someone holding a door open. */
const haven = clip('haven', SAGE_GUARD, [
  [0, {}],
  [0.07, { hip: [0, -0.04, 0], hipR: [0, -0.2, 0], spine: [-0.06, 0, 0], head: [-0.08, 0.1, 0], grip: [-0.24, 1.42, 0.34], blade: [0, 1, 0], flat: AHEAD }],
  [0.14, { hip: [0, -0.24, 0], hipR: [0.08, -0.1, 0], spine: [0.12, 0, 0], head: [-0.04, 0.05, 0], grip: [-0.18, 1.22, 0.4], blade: [0, 1, -0.14], free: [0.56, 1.3, 0.24], footL: [0.12, 0, 0.22, 0, 0.35], footR: [-0.12, 0, -0.24, 0.12, -0.5], knees: 0.22 }],
  [0.72, { hip: [0, -0.26, 0], free: [0.6, 1.34, 0.18] }],
  [0.98, { hip: [0, -0.1, -0.02], hipR: [0.04, -0.4, 0], spine: [0.08, -0.05, 0], head: [0.03, 0.36, 0], grip: [-0.34, 1.2, 0.32], blade: [0.08, 0.93, 0.34], free: [0.34, 1.2, 0.36], footL: [0.03, 0, 0.26, 0, 0.1], footR: [-0.06, 0, -0.24, 0.1, -0.62], knees: 0.1 }],
], { free: 0.76, layered: true });

/** Hangs a light in the air: up with the crook, then an arm out toward the place. */
const beacon = clip('beacon', SAGE_GUARD, [
  [0, {}],
  [0.14, { hip: [0, -0.2, 0], hipR: [0.1, -0.3, 0], spine: [0.2, -0.15, 0], head: [0, 0.2, 0], grip: [-0.3, 1.18, 0.34], blade: [0, 0.95, 0.3], free: [0.2, 1.05, 0.42], knees: 0.16 }],
  [0.3, { hip: [0, 0.03, 0.02], hipR: [-0.06, -0.1, 0], spine: [-0.22, -0.1, 0.03], head: [-0.36, 0.1, 0], grip: [-0.26, 1.84, 0.22], blade: [0.02, 0.98, 0.2], free: [0.44, 1.5, 0.36], footR: [-0.07, 0, -0.26, 0.3, -0.5], knees: 0.06 }],
  [0.46, { spine: [-0.24, -0.1, 0.03], free: [0.36, 1.46, 0.5] }],
  [0.86, { hip: [0, -0.1, -0.02], hipR: [0.04, -0.4, 0], spine: [0.08, -0.05, 0], head: [0.03, 0.36, 0], grip: [-0.34, 1.2, 0.32], blade: [0.08, 0.93, 0.34], free: [0.34, 1.2, 0.36], footR: [-0.06, 0, -0.24, 0.1, -0.62], knees: 0.1 }],
], { free: 0.5, layered: true, strikes: [0.3] });

export const SAGE_CLIPS = { mote, glint, gleam, toss, flare, lightstep, beam, haven, beacon } satisfies Record<string, Clip>;
type Own = keyof typeof SAGE_CLIPS;

/** What each does to one enemy it reaches, for one beat. `reach` is how far around its light counts; how lights fly and where they go is in craft.ts. */
export const SAGE_ATTACKS: Partial<Record<Own, Attack>> = {
  mote: { damage: 0.8, reach: 0.34, ahead: 0, arc: Math.PI, push: 1.6, power: 0.9, range: 12, pace: 0.86 },
  glint: { damage: 0.8, reach: 0.34, ahead: 0, arc: Math.PI, push: 1.6, power: 0.9, range: 12, pace: 0.86 },
  gleam: { damage: 1.35, reach: 1.9, ahead: 0, arc: Math.PI, push: 4, power: 1.45, range: 12, pace: 0.6, closes: true },
  toss: { damage: 1.05, reach: 1.6, ahead: 0, arc: Math.PI, push: 4, power: 1.3, range: 12, pace: 0.6 },
  flare: { damage: 1.5, reach: 4.2, ahead: 0, arc: Math.PI, push: 9, power: 1.6, turns: false, pace: 0.5 },
  lightstep: { damage: 0.9, reach: 1.1, ahead: 0, arc: Math.PI, push: 2, power: 1.1, range: 8, placed: true },
  beam: { damage: 0.62, reach: 8.5, ahead: 0, arc: 0.2, push: 3.4, power: 0.5, range: 10, pace: 0.35 },
  beacon: { damage: 0.42, reach: 3.6, ahead: 0, arc: Math.PI, push: 0, power: 0.5, range: 11, placed: true },
};
/** As in hero/attacks.ts: seconds between uses, and speed compared with the keyframes. */
export const SAGE_WAIT: Partial<Record<Own, number>> = { flare: 6, lightstep: 7, beam: 6, haven: 11, beacon: 15 };
export const SAGE_TEMPO: Partial<Record<Own, number>> = { mote: 1.15, glint: 1.15, gleam: 1.15, toss: 1.15, flare: 1.15 };

export type SageForm = 'farlight' | 'afterglow' | 'decoy' | 'daybreak' | 'sweeping' | 'lens' | 'mirror' | 'resting' | 'string' | 'longwatch' | 'lamptrail';
