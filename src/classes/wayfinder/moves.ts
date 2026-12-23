import { Euler, Quaternion, Vector3 } from 'three';
import type { Attack } from '../../hero/attacks';
import { REST } from '../../hero/moves';
import { clip, pose, type Clip, type Spec } from '../../hero/pose';

// The Wayfinder's stances, moves and numbers. The bow is in the left hand: `grip` is where it is held, `blade` runs along its limbs and `flat` points where it shoots.
// `free` is the right hand and `two` how much that hand is on the string, with an arrow while it is above a half. bow.ts draws string and arrow from these.
// Almost everything is layered: an archer who keeps moving shoots on the run.

type Turn = [number, number, number];
/** A shot being held: from the turn of hips and spine, works out where bow and string hand are, so the arrow really points ahead.
 *  `draw` is how far the string hand is behind the bow, `up` how high it aims in radians, `cant` how far the bow leans, `at` the string hand beside the chest. */
function aim(hipR: Turn, spine: Turn, draw: number, o: { up?: number; cant?: number; at?: Turn; yaw?: number } = {}): Spec {
  const { up = 0, cant = 0.42, at = [-0.13, 1.42, 0.2], yaw = 0 } = o;
  const turned = (r: Turn) => new Quaternion().setFromEuler(new Euler(...r, 'YXZ')), back = turned(hipR).multiply(turned(spine)).invert();
  const way = new Vector3(Math.sin(yaw) * Math.cos(up), Math.sin(up), Math.cos(yaw) * Math.cos(up)), limbs = new Vector3(-Math.sin(cant), Math.cos(cant), 0);
  limbs.addScaledVector(way, -limbs.dot(way)).normalize();
  way.applyQuaternion(back); limbs.applyQuaternion(back);
  return { hipR, spine, head: [-(hipR[0] + spine[0]) * 0.5 - up * 0.6, -(hipR[1] + spine[1]) * 0.47 + yaw, 0], free: at, grip: new Vector3(...at).addScaledVector(way, draw).toArray(), flat: way.toArray(), blade: limbs.toArray(), two: 1 };
}
const NOCK = 0.27, FULL = 0.66; // string at rest, and fully drawn

/** At rest: the bow hangs low in the left hand, string up, like something carried all day. */
export const BOW_REST = pose({
  hip: [0.02, -0.02, 0], hipR: [0, 0.1, -0.02], spine: [0.02, -0.04, 0.03], head: [0, -0.04, 0],
  footL: [0.03, 0, -0.04, 0, 0.32], footR: [-0.02, 0, 0.09, 0, -0.14],
  grip: [0.43, 0.94, 0.12], blade: [0.12, 0.5, 0.86], flat: [0.45, -0.76, 0.4], free: [-0.38, 0.86, 0.06], two: 0, elbow: [0.12, 0.05],
}, REST);

/** In a fight: side on, an arrow on the string, the bow low and slanted across the knee. */
export const BOW_GUARD = pose({
  hip: [0, -0.11, -0.02], head: [0.03, 0.62, 0],
  footL: [0.03, 0, 0.28, 0, 0.1], footR: [-0.06, 0, -0.26, 0.08, -0.95],
  ...aim([0.05, -0.55, 0], [0.1, -0.22, 0], NOCK, { up: -0.42, cant: 0.75, at: [0.05, 1.12, 0.34], yaw: 0.25 }), elbow: [0.12, 0.1], knees: 0.1,
}, BOW_REST);

/** Running: the bow streams behind the left hip and the other arm swings free. */
export const BOW_RUN = pose({ grip: [0.47, 1.0, 0.02], blade: [0.16, 0.3, 0.94], flat: [0.5, -0.8, 0.2], two: 0, elbow: [0.25, 0] }, BOW_REST);

/** The string hand after letting go, over the shoulder at the quiver, and back at the bow. */
const LET: Spec = { two: 0, free: [-0.42, 1.44, -0.06] }, QUIVER: Spec = { two: 0, free: [-0.2, 1.62, -0.16], elbow: [0.12, 0.3] };
const ready: Spec = { hip: [0, -0.11, -0.02], ...aim([0.05, -0.55, 0], [0.1, -0.22, 0], NOCK, { up: -0.3, cant: 0.65, at: [0.05, 1.16, 0.36], yaw: 0.2 }), elbow: [0.12, 0.1], knees: 0.1 };

/** One breath: up, back, gone. */
const loose = clip('loose', BOW_GUARD, [
  [0, {}],
  [0.07, { hip: [0, -0.1, -0.04], ...aim([0.03, -0.72, 0], [0.02, -0.38, 0], 0.4), footL: [0.03, 0, 0.32, 0, 0.1] }],
  [0.14, { hip: [0, -0.11, -0.06], ...aim([0.03, -0.8, 0], [0, -0.5, 0.03], FULL) }],
  [0.17, { ...aim([0.03, -0.8, 0], [0, -0.52, 0.03], FULL + 0.02) }],
  [0.21, { hip: [0, -0.11, -0.02], ...aim([0.03, -0.78, 0], [0.02, -0.56, 0.02], FULL), ...LET }],
  [0.33, { ...aim([0.04, -0.66, 0], [0.05, -0.34, 0], FULL, { up: -0.12, cant: 0.55 }), ...QUIVER }],
  [0.46, ready],
], { free: 0.27, layered: true, strikes: [0.17] });

/** The next arrow goes from the hip, bow almost level, before the first has arrived. */
const quickshot = clip('quickshot', pose(ready, BOW_GUARD), [
  [0, {}],
  [0.06, { hip: [0, -0.18, -0.02], ...aim([0.06, -0.6, 0], [0.12, -0.4, 0], 0.42, { cant: 1.0, at: [-0.08, 1.26, 0.24] }), footL: [0.04, 0, 0.36, 0, 0.1] }],
  [0.12, { hip: [0, -0.2, -0.03], ...aim([0.06, -0.66, 0], [0.12, -0.54, 0.03], 0.6, { cant: 1.1, at: [-0.16, 1.26, 0.2] }) }],
  [0.14, {}],
  [0.18, { ...aim([0.06, -0.64, 0], [0.13, -0.58, 0.02], 0.6, { cant: 1.05, at: [-0.16, 1.26, 0.2] }), two: 0, free: [-0.46, 1.24, -0.08] }],
  [0.3, { hip: [0, -0.14, -0.02], ...aim([0.05, -0.62, 0], [0.08, -0.34, 0], 0.6, { up: -0.1, cant: 0.75 }), ...QUIVER }],
  [0.42, ready],
], { free: 0.23, layered: true, strikes: [0.14] });

/** Drawn past the ear with the whole back, and held for a heartbeat. */
const longshot = clip('longshot', pose(ready, BOW_GUARD), [
  [0, {}],
  [0.1, { hip: [0, -0.04, -0.05], ...aim([0, -0.8, 0], [-0.08, -0.4, 0.02], 0.42, { cant: 0.3, up: 0.12 }), footL: [0.03, 0.05, 0.42, -0.1, 0.1] }],
  [0.22, { hip: [0, -0.16, -0.1], ...aim([0.02, -0.95, 0], [-0.04, -0.6, 0.05], 0.74, { cant: 0.3, at: [-0.2, 1.44, 0.18] }), footL: [0.04, 0, 0.52, 0, 0.1], knees: 0.16 }],
  [0.3, { hip: [0, -0.17, -0.11], ...aim([0.02, -0.96, 0], [-0.05, -0.64, 0.06], 0.77, { cant: 0.3, at: [-0.22, 1.44, 0.17] }) }],
  [0.35, { hip: [0, -0.15, 0.02], ...aim([0.05, -0.9, 0], [0.04, -0.66, 0.02], 0.74, { cant: 0.24, at: [-0.2, 1.44, 0.18] }), two: 0, free: [-0.52, 1.42, -0.16] }],
  [0.44, { hip: [0, -0.14, 0.02], free: [-0.5, 1.3, -0.2] }],
  [0.6, { hip: [0, -0.12, 0], ...aim([0.04, -0.66, 0], [0.05, -0.34, 0], FULL, { up: -0.12, cant: 0.5 }), ...QUIVER }],
  [0.76, { ...ready, footL: [0.03, 0, 0.36, 0, 0.1] }],
], { free: 0.45, layered: true, strikes: [0.3] });

/** The same with a bow as thick as an arm, where every arrow is drawn like this. */
const heavyshot: Clip = { ...longshot, name: 'heavyshot' };

/** Up off the ground and once around, an arrow leaving at every turn of the shoulder. */
const TURN = Math.PI * 2, tight = (draw: number, up = -0.1): Spec => aim([0.05, -0.7, 0], [0.1, -0.5, 0.04], draw, { up, cant: 1.0, at: [-0.12, 1.36, 0.22] });
const fan = clip('fan', BOW_GUARD, [
  [0, {}],
  [0.13, { hip: [0, -0.34, -0.02], ...tight(0.5), hipR: [0.16, -0.95, 0], spin: -0.4, knees: 0.2, footL: [0.05, 0, 0.24, 0, 0.1], footR: [-0.08, 0, -0.22, 0.2, -0.8] }],
  [0.24, { hip: [0, 0.22, 0], ...tight(0.6), spin: TURN * 0.18, footL: [0.02, 0.34, 0.04, 0.7, 0.1], footR: [-0.02, 0.42, -0.16, 0.9, -0.3] }],
  [0.38, { hip: [0, 0.3, 0], ...tight(0.56), spin: TURN * 0.6, footL: [0.02, 0.5, 0.02, 0.7, 0.1], footR: [-0.02, 0.5, -0.2, 1.0, -0.3] }],
  [0.5, { hip: [0, 0.06, 0], ...tight(0.6), spin: TURN * 0.94, footL: [0.05, 0.12, 0.2, 0.2, 0.1], footR: [-0.06, 0.14, -0.24, 0.5, -0.5] }],
  [0.57, { hip: [0, -0.3, 0], ...tight(0.6), two: 0, free: [-0.5, 1.3, -0.12], spin: TURN, footL: [0.08, 0, 0.32, 0, 0.1], footR: [-0.12, 0, -0.34, 0.25, -0.8], knees: 0.26 }],
  [0.68, { hip: [0, -0.32, 0], free: [-0.48, 1.24, -0.16] }],
  [0.98, { ...ready, footL: [0.03, 0, 0.28, 0, 0.1], footR: [-0.06, 0, -0.26, 0.08, -0.95] }],
], { free: 0.66, strikes: [0.22, 0.31, 0.4, 0.49] });

/** Off the ground and away, loosing on the way; craft.ts moves him while he is in the air. */
const vault = clip('vault', BOW_GUARD, [
  [0, {}],
  [0.08, { hip: [0, -0.34, -0.04], hipR: [0.2, -0.6, 0], spine: [0.24, -0.2, 0], head: [-0.1, 0.38, 0], knees: 0.22 }],
  [0.2, { hip: [0, 0.5, 0.0], ...aim([-0.14, -0.75, 0.1], [-0.06, -0.46, 0.06], 0.52, { up: -0.16, cant: 0.8 }), footL: [0.04, 0.72, 0.28, 0.5, 0.1], footR: [-0.05, 0.5, -0.3, 1.1, -0.4], knees: 0.14 }],
  [0.3, { hip: [0, 0.66, 0.0], ...aim([-0.18, -0.85, 0.1], [-0.08, -0.54, 0.06], 0.68, { up: -0.22, cant: 0.8 }), footL: [0.05, 0.92, 0.34, 0.4, 0.1], footR: [-0.05, 0.66, -0.36, 1.2, -0.4] }],
  [0.35, { ...aim([-0.16, -0.82, 0.08], [-0.04, -0.56, 0.05], 0.66, { up: -0.24, cant: 0.8 }), two: 0, free: [-0.5, 1.44, -0.1] }],
  [0.46, { hip: [0, 0.14, 0], spine: [0.1, -0.4, 0], footL: [0.06, 0.2, 0.36, 0.1, 0.1], footR: [-0.08, 0.2, -0.32, 0.7, -0.6] }],
  [0.54, { hip: [0, -0.38, 0.02], hipR: [0.16, -0.6, 0], spine: [0.28, -0.24, 0], head: [-0.16, 0.4, 0], free: [-0.5, 1.12, 0.02], footL: [0.1, 0, 0.36, 0, 0.1], footR: [-0.12, 0, -0.36, 0.4, -0.8], knees: 0.28 }],
  [0.62, { hip: [0, -0.36, 0.02] }],
  [0.92, { ...ready, footL: [0.03, 0, 0.28, 0, 0.1], footR: [-0.06, 0, -0.26, 0.08, -0.95] }],
], { free: 0.62, strikes: [0.31] });

/** Down on one knee behind the bow while the arrow gathers fire. */
const piercer = clip('piercer', BOW_GUARD, [
  [0, {}],
  [0.12, { hip: [0, -0.16, -0.08], ...aim([0.02, -0.85, 0], [-0.05, -0.42, 0.03], 0.42, { cant: 0.25, up: 0.05 }), footL: [0.05, 0.04, 0.5, -0.1, 0.1] }],
  [0.3, { hip: [0, -0.36, -0.1], ...aim([0.02, -1.0, 0], [-0.02, -0.6, 0.05], 0.76, { cant: 0.2, at: [-0.21, 1.44, 0.17] }), footL: [0.08, 0, 0.66, 0, 0.1], footR: [-0.1, 0, -0.42, 0.55, -1.1], knees: 0.22 }],
  [0.44, { hip: [0, -0.38, -0.12], ...aim([0.02, -1.02, 0], [-0.03, -0.62, 0.06], 0.8, { cant: 0.2, at: [-0.23, 1.44, 0.17] }) }],
  [0.49, { hip: [0, -0.34, -0.16], ...aim([-0.02, -0.98, 0], [-0.08, -0.68, 0.06], 0.74, { cant: 0.1, at: [-0.2, 1.44, 0.18], up: 0.12 }), two: 0, free: [-0.56, 1.42, -0.2], travel: -0.12 }],
  [0.62, { hip: [0, -0.33, -0.12], free: [-0.54, 1.34, -0.22], travel: -0.2 }],
  [0.98, { ...ready, footL: [0.03, 0, 0.08, 0, 0.1], footR: [-0.06, 0, -0.46, 0.08, -0.95] }],
], { free: 0.62, strikes: [0.44] });

/** Pulls the leaf mantle round and is hard to find. The legs run on underneath. */
const thicket = clip('thicket', BOW_GUARD, [
  [0, {}],
  [0.08, { hip: [0, -0.2, 0], hipR: [0.14, 0.3, 0], spine: [0.24, 0.3, 0], head: [0.06, -0.3, 0], grip: [0.44, 1.14, 0.12], blade: [0.3, 0.5, 0.8], flat: [0.8, -0.4, 0.2], two: 0, free: [0.16, 1.4, 0.34], knees: 0.14 }],
  [0.2, { hip: [0, -0.26, 0.03], hipR: [0.16, -0.3, 0], spine: [0.34, -0.34, 0], head: [-0.12, 0.4, 0], grip: [0.46, 1.06, -0.04], blade: [0.2, 0.3, 0.93], free: [-0.46, 1.24, 0.28] }],
  [0.7, { hip: [0, -0.24, 0.03], spine: [0.32, -0.2, 0], head: [-0.12, 0.3, 0], free: [-0.4, 1.1, 0.24] }],
  [0.95, ready],
], { free: 0.24, layered: true });

/** Leans far back and sends one up into the sky. */
const rainfall = clip('rainfall', BOW_GUARD, [
  [0, {}],
  [0.12, { hip: [0, -0.18, 0.02], ...aim([0.04, -0.75, 0], [0.04, -0.4, 0], 0.4, { up: 0.35, cant: 0.4 }), knees: 0.14 }],
  [0.28, { hip: [0, -0.1, -0.02], ...aim([-0.12, -0.85, 0.06], [-0.3, -0.52, 0.12], 0.7, { up: 1.08, cant: 0.35, at: [-0.18, 1.4, 0.24] }), footR: [-0.08, 0, -0.34, 0.1, -0.95] }],
  [0.35, { ...aim([-0.12, -0.86, 0.06], [-0.32, -0.54, 0.12], 0.73, { up: 1.1, cant: 0.35, at: [-0.19, 1.4, 0.24] }) }],
  [0.4, { hip: [0, -0.14, -0.02], ...aim([-0.1, -0.84, 0.06], [-0.28, -0.56, 0.1], 0.7, { up: 1.1, cant: 0.35, at: [-0.18, 1.4, 0.24] }), two: 0, free: [-0.5, 1.2, 0.0] }],
  [0.56, { free: [-0.48, 1.12, 0.0], head: [-0.5, 0.62, 0] }],
  [0.88, { ...ready, footR: [-0.06, 0, -0.26, 0.08, -0.95] }],
], { free: 0.5, layered: true, strikes: [0.35] });

export const WAY_CLIPS = { loose, quickshot, longshot, heavyshot, fan, vault, piercer, thicket, rainfall } satisfies Record<string, Clip>;
type Own = keyof typeof WAY_CLIPS;

/** What each arrow does to one enemy. `reach` is how wide it counts; how arrows fly and how many there are is in craft.ts. */
export const WAY_ATTACKS: Partial<Record<Own, Attack>> = {
  loose: { damage: 0.72, reach: 0.2, ahead: 0, arc: Math.PI, push: 1.4, power: 0.85, range: 13, aimed: true, pace: 0.94 },
  quickshot: { damage: 0.72, reach: 0.2, ahead: 0, arc: Math.PI, push: 1.4, power: 0.85, range: 13, aimed: true, pace: 0.94 },
  longshot: { damage: 1.5, reach: 0.26, ahead: 0, arc: Math.PI, push: 5, power: 1.45, range: 14, aimed: true, pace: 0.6, closes: true },
  heavyshot: { damage: 1.5, reach: 0.26, ahead: 0, arc: Math.PI, push: 4, power: 1.45, range: 14, aimed: true, pace: 0.6 },
  fan: { damage: 1.5, reach: 0.34, ahead: 0, arc: Math.PI, push: 5, power: 1.2, turns: false },
  vault: { damage: 0.8, reach: 0.26, ahead: 0, arc: Math.PI, push: 4, power: 1.1, range: 12, aimed: true },
  piercer: { damage: 2.6, reach: 0.6, ahead: 0, arc: Math.PI, push: 7, power: 1.8, range: 15, aimed: true },
  thicket: { damage: 1.2, reach: 0.3, ahead: 0, arc: Math.PI, push: 5, power: 1.2, turns: false, pace: 1 }, // the arrow that answers a blow
  rainfall: { damage: 0.5, reach: 2.9, ahead: 0, arc: Math.PI, push: 0.6, power: 0.7, range: 12, placed: true, pace: 0.55 },
};
/** As in hero/attacks.ts: seconds between uses, and speed compared with the keyframes. */
export const WAY_WAIT: Partial<Record<Own, number>> = { fan: 5, vault: 6, piercer: 6, thicket: 10, rainfall: 14 };
export const WAY_TEMPO: Partial<Record<Own, number>> = { fan: 1.1, vault: 1.05, piercer: 1.1, longshot: 1.1, heavyshot: 1.1 };

export type WayForm = 'thornring' | 'whirlwind' | 'caltrops' | 'secondwind' | 'splinter' | 'recall' | 'ambush' | 'windrun' | 'gale' | 'snare' | 'parting';
