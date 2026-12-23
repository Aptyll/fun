import { CLASS_CLIPS } from '../classes/moves';
import { LEFTY } from '../classes/who';
import { BOW_GUARD, BOW_REST, BOW_RUN } from '../classes/wayfinder/moves';
import { SAGE_GUARD, SAGE_REST, SAGE_RUN } from '../classes/sage/moves';
import type { TRAILS } from '../world/combatfx';
import type { Attack } from './attacks';
import { GUARD, MOVES, REST, TRAIL } from './moves';
import { clip, mirror, pose, type Clip, type Pose } from './pose';

// How each kind of blade is fought with: its stance, its chain of blows, and what they do.
// The greatsword is the plain one: two sweeps and a leaping slam, all in moves.ts and attacks.ts.
// The cleaver takes few, wide, heavy swings that nothing interrupts. The longblade cuts fast while walking and ends in a long thrust.

/** Cleaver: weight low, the broad blade hanging behind the right hip, ready to be swung. */
const HEFT = pose({
  hip: [-0.02, -0.17, -0.02], hipR: [0.08, -0.62, 0], spine: [0.2, -0.22, 0.04], head: [-0.04, 0.42, 0],
  footL: [0.09, 0, 0.32, 0, 0.1], footR: [-0.12, 0, -0.3, 0.1, -0.7],
  grip: [-0.33, 0.98, 0.12], blade: [-0.62, -0.22, -0.75], flat: [0.2, 0.95, -0.3], two: 1, knees: 0.2,
}, GUARD);

/** Longblade: side on, one hand, the blade level beside the hood and pointing at the enemy. */
const WARD = pose({
  hip: [0, -0.13, -0.05], hipR: [0.02, -0.7, 0], spine: [0.02, -0.3, 0.03], head: [0.02, 0.62, 0],
  footL: [0.0, 0, 0.32, 0, 0.05], footR: [-0.05, 0, -0.3, 0.1, -0.9],
  grip: [-0.3, 1.46, 0.16], blade: [0.42, 0.06, 0.9], flat: [0, 1, 0], two: 0, free: [0.36, 1.12, 0.36], elbow: [0.25, 0.1], knees: 0.08,
}, REST);

/** One flat sweep from far behind the right hip to far behind the left. */
const reap = clip('reap', HEFT, [
  [0, {}],
  [0.2, { hip: [-0.07, -0.24, -0.12], hipR: [0.08, -0.95, 0], spine: [0.14, -0.85, 0.1], head: [-0.02, 0.75, 0], grip: [-0.4, 1.1, -0.02], blade: [-0.5, 0.05, -0.86], flat: [0, 1, 0.1], footL: [0.08, 0.06, 0.34, -0.1, 0.1] }],
  [0.28, { spine: [0.12, -0.95, 0.12], grip: [-0.42, 1.12, -0.06], footL: [0.08, 0.09, 0.68, -0.2, 0.1], travel: 0.16 }],
  [0.35, { hip: [0, -0.27, 0.04], hipR: [0.14, -0.1, 0], spine: [0.24, 0, 0], head: [-0.05, 0, 0], grip: [-0.06, 1.18, 0.54], blade: [-0.1, 0.38, 0.92], flat: [0, 1, 0.05], footL: [0.09, 0, 1.0, 0, 0.1], travel: 0.5, trail: 1 }],
  [0.42, { hipR: [0.14, 0.42, 0], spine: [0.22, 0.75, -0.06], head: [0, -0.5, 0], grip: [0.26, 1.14, 0.34], blade: [0.95, 0.12, 0.26], footR: [-0.12, 0, -0.1, 0.6, -0.4], travel: 0.66, trail: 1 }],
  [0.5, { hip: [0.03, -0.24, 0.03], hipR: [0.12, 0.55, 0], spine: [0.16, 1.02, -0.08], head: [0, -0.75, 0], grip: [0.34, 1.1, 0.16], blade: [0.72, 0.08, -0.7], travel: 0.7, trail: 0.3 }],
  [0.6, { spine: [0.14, 1.06, -0.08], blade: [0.6, 0.14, -0.8], trail: 0 }],
  [0.95, { hip: [0.02, -0.18, 0.03], spine: [0.14, 0.92, -0.06], grip: [0.32, 1.06, 0.2], blade: [0.7, 0.02, -0.65] }],
], { free: 0.58, layered: true, strikes: [0.35] });

/** The blade goes on over the head and is brought down with the whole body. Both feet stay on the ground: this is weight, not a jump. */
const fell = clip('fell', reap.keys[reap.keys.length - 1].p, [
  [0, { travel: 0, footL: [0.09, 0, 0.3, 0, 0.1], footR: [-0.12, 0, -0.8, 0.6, -0.4] }],
  [0.17, { hip: [0, -0.06, -0.02], hipR: [0.02, 0.2, 0], spine: [-0.1, 0.45, -0.05], head: [0, -0.3, 0], grip: [0.16, 1.58, 0.22], blade: [0.5, 0.75, -0.4], flat: [0.8, 0.1, 0.6], footR: [-0.14, 0.09, -0.3, 0.5, -0.2], travel: 0.1 }],
  [0.31, { hip: [0, 0.03, -0.05], hipR: [-0.12, 0, 0], spine: [-0.46, 0, 0], head: [0.2, 0, 0], grip: [-0.01, 1.88, 0.08], blade: [0, 0.22, -0.97], flat: [1, 0, 0], footR: [-0.14, 0.14, 0.3, -0.1, -0.1], travel: 0.24 }],
  [0.4, { hip: [0, 0.04, -0.03], spine: [-0.5, 0, 0], grip: [-0.01, 1.89, 0.06], blade: [0, 0.12, -0.99], footR: [-0.14, 0.1, 0.62, -0.2, -0.1], travel: 0.4 }],
  [0.46, { hip: [0, -0.16, 0.06], hipR: [0.18, 0, 0], spine: [0.24, 0, 0], head: [-0.2, 0, 0], grip: [0, 1.36, 0.56], blade: [0, 0.5, 0.87], footR: [-0.14, 0, 0.96, 0, -0.1], footL: [0.09, 0, 0.28, 0.4, 0.3], travel: 0.62, trail: 1 }],
  [0.5, { hip: [0, -0.42, 0.08], hipR: [0.3, 0, 0], spine: [0.66, 0, 0], head: [-0.6, 0, 0], grip: [0, 0.98, 0.54], blade: [0, 0.42, 0.91], footL: [0.1, 0, 0.26, 0.8, 0.3], knees: 0.3, travel: 0.66, trail: 1 }],
  [0.58, { hip: [0, -0.46, 0.07], trail: 0 }],
  [0.86, { hip: [0, -0.43, 0.06], head: [-0.7, 0, 0] }],
  [1.05, { hip: [0, -0.28, 0.02], hipR: [0.14, -0.2, 0], spine: [0.3, 0, 0], head: [-0.2, 0.2, 0], grip: [-0.1, 1.05, 0.4], blade: [-0.3, 0.1, 0.94], flat: [0.7, 0.6, 0], knees: 0.2 }],
  [1.3, { hipR: [0.08, -0.5, 0], spine: [0.2, -0.2, 0.04], head: [-0.04, 0.42, 0], grip: [-0.33, 0.98, 0.14], blade: [-0.85, -0.2, -0.3], flat: [0.2, 0.95, -0.3] }],
], { free: 0.86, impact: 0.5, strikes: [0.5] });

/** A flick of the wrist and shoulder, down from the right. */
const nick = clip('nick', WARD, [
  [0, {}],
  [0.07, { hipR: [0.02, -0.8, 0], spine: [0, -0.6, 0.06], head: [0, 0.75, 0], grip: [-0.44, 1.48, 0.06], blade: [-0.62, 0.55, -0.55], flat: [0.4, 0.8, 0.3], footL: [0, 0.05, 0.42, -0.1, 0.05], travel: 0.04 }],
  [0.13, { hip: [0, -0.16, 0.02], hipR: [0.06, -0.35, 0], spine: [0.12, 0, 0], head: [0, 0.2, 0], grip: [-0.16, 1.24, 0.58], blade: [-0.12, 0.06, 0.99], flat: [0.3, 0.95, 0], free: [0.42, 1.02, 0.05], footL: [0, 0, 0.62, 0, 0.05], travel: 0.22, trail: 0.85 }],
  [0.18, { hipR: [0.06, -0.1, 0], spine: [0.14, 0.4, -0.04], head: [0, -0.2, 0], grip: [0.16, 1.06, 0.5], blade: [0.9, -0.3, 0.35], free: [0.48, 0.98, -0.14], travel: 0.28, trail: 0.85 }],
  [0.24, { spine: [0.12, 0.58, -0.04], head: [0, -0.35, 0], grip: [0.24, 1.0, 0.36], blade: [0.93, -0.28, -0.3], trail: 0 }],
  [0.5, { hip: [0, -0.13, 0.02], grip: [0.23, 1.02, 0.36], blade: [0.94, -0.18, -0.2] }],
], { free: 0.25, layered: true, strikes: [0.13] });

/** Back up the same way. */
const flick = clip('flick', nick.keys[nick.keys.length - 1].p, [
  [0, { travel: 0, footL: [0, 0, 0.34, 0, 0.05], footR: [-0.05, 0, -0.5, 0.3, -0.7] }],
  [0.06, { hipR: [0.08, 0.05, 0], spine: [0.2, 0.66, -0.06], grip: [0.24, 0.96, 0.3], blade: [0.8, -0.45, -0.4], footR: [-0.07, 0.06, -0.24, 0.3, -0.5] }],
  [0.12, { hipR: [0.04, -0.2, 0], spine: [0.08, 0.1, 0], head: [0, 0, 0], grip: [0.0, 1.14, 0.6], blade: [0.2, 0.05, 0.98], flat: [-0.3, 0.95, 0], free: [0.44, 1.02, 0.02], footR: [-0.07, 0, 0.02, 0, -0.5], travel: 0.18, trail: 0.85 }],
  [0.17, { hipR: [0, -0.5, 0], spine: [-0.06, -0.4, 0.06], head: [0, 0.4, 0], grip: [-0.34, 1.42, 0.42], blade: [-0.8, 0.45, 0.4], free: [0.4, 1.08, 0.24], travel: 0.24, trail: 0.85 }],
  [0.24, { hipR: [0, -0.6, 0], spine: [-0.08, -0.58, 0.08], head: [0, 0.6, 0], grip: [-0.46, 1.52, 0.18], blade: [-0.85, 0.5, -0.25], trail: 0 }],
  [0.5, { grip: [-0.45, 1.5, 0.18], blade: [-0.8, 0.5, -0.15] }],
], { free: 0.25, layered: true, strikes: [0.12] });

/** Down across and straight back again, in one breath. */
const flurry = clip('flurry', flick.keys[flick.keys.length - 1].p, [
  [0, { travel: 0, footL: [0, 0, 0.1, 0.2, 0.05], footR: [-0.07, 0, -0.22, 0, -0.5] }],
  [0.07, { spine: [-0.06, -0.7, 0.1], grip: [-0.46, 1.58, 0.1], blade: [-0.6, 0.6, -0.55], footL: [0, 0.07, 0.36, 0, 0.05], travel: 0.05 }],
  [0.13, { hip: [0, -0.15, 0.03], hipR: [0.06, -0.3, 0], spine: [0.1, 0, 0], head: [0, 0.2, 0], grip: [-0.12, 1.26, 0.6], blade: [-0.1, 0.0, 0.99], flat: [0.2, 0.97, 0], free: [0.45, 1.02, 0], footL: [0, 0, 0.6, 0, 0.05], travel: 0.24, trail: 0.85 }],
  [0.18, { hipR: [0.06, 0.05, 0], spine: [0.14, 0.45, -0.04], head: [0, -0.25, 0], grip: [0.2, 1.08, 0.44], blade: [0.93, -0.2, 0.2], travel: 0.3, trail: 0.85 }],
  [0.23, { spine: [0.14, 0.55, -0.04], grip: [0.25, 1.05, 0.34], blade: [0.93, -0.12, -0.3], trail: 0.1 }],
  [0.29, { hipR: [0.04, -0.2, 0], spine: [0.1, 0.05, 0], head: [0, 0.1, 0], grip: [-0.02, 1.2, 0.62], blade: [0.1, 0.05, 0.99], footR: [-0.07, 0.05, 0.05, 0.3, -0.5], travel: 0.4, trail: 0.85 }],
  [0.34, { hipR: [0.0, -0.5, 0], spine: [0, -0.4, 0.04], head: [0, 0.45, 0], grip: [-0.36, 1.32, 0.38], blade: [-0.92, 0.15, 0.3], footR: [-0.07, 0, 0.16, 0, -0.6], travel: 0.46, trail: 0.85 }],
  [0.41, { hipR: [0, -0.65, 0], spine: [-0.02, -0.6, 0.06], head: [0, 0.65, 0], grip: [-0.44, 1.34, 0.12], blade: [-0.85, 0.15, -0.45], trail: 0 }],
  [0.66, { grip: [-0.43, 1.34, 0.12], blade: [-0.75, 0.2, -0.3] }],
], { free: 0.43, layered: true, strikes: [0.13, 0.29] });

/** Coiled low, then the whole body straight behind the point. */
const pierce = clip('pierce', flurry.keys[flurry.keys.length - 1].p, [
  [0, { travel: 0, footL: [0, 0, 0.14, 0, 0.05], footR: [-0.07, 0, -0.3, 0, -0.6] }],
  [0.12, { hip: [-0.02, -0.26, -0.14], hipR: [0.08, -0.95, 0], spine: [0.06, -0.75, 0.05], head: [0, 0.95, 0], grip: [-0.36, 1.24, -0.14], blade: [0.98, 0.02, 0.2], flat: [0, 1, 0], free: [0.3, 1.24, 0.5], footL: [0, 0.05, 0.24, -0.1, 0.05], elbow: [0.35, 0.1] }],
  [0.19, { hip: [-0.02, -0.28, -0.12], grip: [-0.36, 1.24, -0.18], footL: [0, 0.1, 0.62, -0.25, 0.05], travel: 0.2 }],
  [0.25, { hip: [0, -0.34, 0.16], hipR: [0.22, -0.55, 0], spine: [0.24, 0.1, 0], head: [-0.15, 0.4, 0], grip: [-0.1, 1.36, 0.72], blade: [0.44, 0.4, 0.88], free: [0.5, 1.02, -0.3], footL: [0, 0, 1.42, 0, 0.05], footR: [-0.08, 0, -0.12, 0.7, -0.7], elbow: [0.05, 0.2], travel: 0.86, trail: 1 }],
  [0.31, { hip: [0, -0.36, 0.18], spine: [0.26, 0.16, 0], grip: [-0.08, 1.37, 0.75], travel: 0.92, trail: 0.5 }],
  [0.38, { trail: 0 }],
  [0.48, { hip: [0, -0.33, 0.14], grip: [-0.1, 1.36, 0.68] }],
  [0.8, { hip: [0, -0.13, -0.05], hipR: [0.02, -0.7, 0], spine: [0.02, -0.3, 0.03], head: [0.02, 0.62, 0], grip: [-0.3, 1.46, 0.16], blade: [0.42, 0.06, 0.9], free: [0.36, 1.12, 0.36], elbow: [0.25, 0.1], footL: [0, 0, 1.24, 0, 0.05], footR: [-0.05, 0, 0.62, 0.1, -0.9] }],
], { free: 0.4, strikes: [0.25] });

const BLOWS = { reap, fell, nick, flick, flurry, pierce } satisfies Record<string, Clip>;
export type StyleMove = keyof typeof BLOWS;
/** Every move there is, by name. */
export const CLIPS = { ...MOVES, ...BLOWS, ...CLASS_CLIPS };
// what every class does is written for the right hand
if (LEFTY) for (const c of [MOVES.roll, MOVES.hit, MOVES.fall, MOVES.rise]) for (const k of c.keys) mirror(k.p);

/** What each of these blows does, as in attacks.ts. Written for the speed and strength their blades add in src/loot/items.ts. */
export const STYLE_ATTACKS: Record<StyleMove, Attack> = {
  reap: { damage: 1.6, reach: 2.6, ahead: 0, arc: 2.1, push: 6, power: 1.5, across: 1, step: 1.2, pace: 0.5, firm: true },
  fell: { damage: 2.65, reach: 2, ahead: 1.7, arc: Math.PI, push: 8, power: 2.1, step: 1, pace: 0.3, firm: true, closes: true, crack: 1.3 },
  nick: { damage: 0.85, reach: 2.3, ahead: 0, arc: 0.85, push: 1.5, power: 0.8, across: 1, step: 1.3, pace: 0.92 },
  flick: { damage: 0.85, reach: 2.3, ahead: 0, arc: 0.85, push: 1.5, power: 0.8, across: -1, step: 1.3, pace: 0.92 },
  flurry: { damage: 0.75, reach: 2.3, ahead: 0, arc: 0.95, push: 1.5, power: 0.8, across: 1, step: 1.3, pace: 0.92 },
  pierce: { damage: 2.1, reach: 3.5, ahead: 0, arc: 0.14, push: 5, power: 1.5, range: 5, step: 1.6, pace: 0.6, closes: true },
};

export interface Style {
  /** How he stands in a fight. */
  guard: Pose;
  /** How he stands and runs in peace, when it isn't as with a blade. */
  rest?: Pose; run?: Pose;
  /** Pressing attack repeatedly walks through these. */
  chain: (keyof typeof CLIPS)[];
  /** How the blade cuts the air (TRAILS in combatfx.ts). */
  trail: keyof typeof TRAILS;
}
export type StyleName = 'greatsword' | 'cleaver' | 'longblade' | 'crook' | 'hoopstaff' | 'lamppost' | 'longbow' | 'shortbow' | 'greatbow';
export const STYLES: Record<StyleName, Style> = {
  greatsword: { guard: GUARD, chain: ['slash', 'backslash', 'slam'], trail: 'greatsword' },
  cleaver: { guard: HEFT, chain: ['reap', 'fell'], trail: 'cleaver' },
  longblade: { guard: WARD, chain: ['nick', 'flick', 'flurry', 'pierce'], trail: 'longblade' },
  crook: { guard: SAGE_GUARD, rest: SAGE_REST, run: SAGE_RUN, chain: ['mote', 'glint', 'gleam'], trail: 'greatsword' }, // it cuts nothing, so the trail never shows
  hoopstaff: { guard: SAGE_GUARD, rest: SAGE_REST, run: SAGE_RUN, chain: ['mote', 'glint', 'mote', 'glint', 'gleam'], trail: 'greatsword' },
  lamppost: { guard: SAGE_GUARD, rest: SAGE_REST, run: SAGE_RUN, chain: ['toss', 'toss', 'gleam'], trail: 'greatsword' },
  longbow: { guard: BOW_GUARD, rest: BOW_REST, run: BOW_RUN, chain: ['loose', 'quickshot', 'longshot'], trail: 'longblade' },
  shortbow: { guard: BOW_GUARD, rest: BOW_REST, run: BOW_RUN, chain: ['quickshot', 'loose', 'quickshot', 'longshot'], trail: 'longblade' },
  greatbow: { guard: BOW_GUARD, rest: BOW_REST, run: BOW_RUN, chain: ['heavyshot', 'heavyshot', 'longshot'], trail: 'longblade' },
};
/** The style for a kind of blade. `own` is the class's first one, for what it starts with and any kind without a style. */
export const styleFor = (kind?: string, own: StyleName = 'greatsword') => {
  const s: Style = STYLES[kind && Object.hasOwn(STYLES, kind) ? kind as StyleName : own];
  return { ...s, rest: s.rest ?? REST, run: s.run ?? TRAIL };
};
