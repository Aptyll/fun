/** Hands are measured from their shoulder in arm lengths (out, up, forward); feet from where they rest and hips from theirs in leg lengths. Turns are radians. */
export interface Pose {
  hip: number[]; hipR: number[]; spine: number[]; head: number[];
  armL: number[]; armR: number[]; wristL: number[]; wristR: number[]; elbow: number[];
  footL: number[]; footR: number[];
  /** How far the knees point outwards, and upwards as well as forward: somebody who sits has them up in front. */
  knees: number[];
  /** 0 to 1 for each hand (left, right): goes along with the head instead of the chest, for hands on a face. */
  ride: number[];
}
export type Part = keyof Pose;
const REST: Pose = {
  hip: [0, 0, 0], hipR: [0, 0, 0], spine: [0.02, 0, 0], head: [0, 0, 0],
  armL: [0.30, -0.88, 0.10], armR: [0.30, -0.88, 0.10], wristL: [0, 0, 0], wristR: [0, 0, 0], elbow: [0, 0],
  footL: [0, 0, 0, 0], footR: [0, 0, 0, 0], knees: [0, 0], ride: [0, 0],
};
export const PARTS = Object.keys(REST) as Part[];
export const rest = (): Pose => Object.fromEntries(PARTS.map((k) => [k, [...REST[k]]])) as unknown as Pose;
export function reset(p: Pose) { for (const k of PARTS) for (let i = 0; i < REST[k].length; i++) p[k][i] = REST[k][i]; }

/** A place on the body a hand can go to. Where that is depends on who it is: see `Villager.where`. */
export type Place = 'mouth' | 'eye' | 'heart' | 'brow' | 'ear' | 'belly' | 'lap' | 'hip';
type Hand = [number, number, number] | Place;
export interface Key {
  /** Share of the gesture's length. */
  t: number;
  hip?: number[]; hipR?: number[]; spine?: number[]; head?: number[]; armL?: Hand; armR?: Hand; wristL?: number[]; wristR?: number[]; elbow?: number[]; footL?: number[]; footR?: number[]; knees?: number[]; tail?: number[];
}
export interface Move {
  /** Seconds. */
  length: number;
  /** Seconds to get into it and out of it. */
  into?: number; out?: number;
  keys: Key[];
  /** Something quick on top: which part, which number of it, how far, and how often a second. Only while the move is fully in. */
  shake?: [Part, number, number, number][];
  /** Eyes shut from and to these shares of its length. */
  shut?: [number, number];
}

const FRONT: [number, number, number] = [-0.02, -0.28, 0.70];
export const GESTURES = {
  wave: { length: 2.0, keys: [{ t: 0, armR: [0.42, 0.62, 0.34], elbow: [0, 0.25], head: [-0.05, 0, -0.08], spine: [-0.02, 0, 0.05] }], shake: [['armR', 0, 0.16, 2.1], ['wristR', 2, 0.35, 2.1]] },
  wavewide: { length: 2.4, keys: [{ t: 0, armR: [0.40, 0.88, 0.20], armL: [0.40, 0.88, 0.20], spine: [-0.08, 0, 0], head: [-0.14, 0, 0] }], shake: [['armR', 0, 0.22, 1.7], ['armL', 0, 0.22, 1.7], ['hip', 1, 0.02, 3.4]] },
  nod: { length: 1.1, into: 0.15, out: 0.25, keys: [{ t: 0, head: [0, 0, 0] }, { t: 0.28, head: [0.30, 0, 0] }, { t: 0.5, head: [0.02, 0, 0] }, { t: 0.72, head: [0.20, 0, 0] }, { t: 1, head: [0, 0, 0] }] },
  shake: { length: 1.4, into: 0.15, out: 0.25, keys: [{ t: 0, head: [0.08, 0, 0] }, { t: 0.2, head: [0.10, 0.38, 0] }, { t: 0.45, head: [0.12, -0.38, 0] }, { t: 0.7, head: [0.12, 0.26, 0] }, { t: 1, head: [0.10, 0, 0] }] },
  point: { length: 2.0, into: 0.28, keys: [{ t: 0, armR: [0.10, 0.02, 0.98], elbow: [0, 0.2], spine: [0.04, 0.22, 0], wristR: [-0.1, 0, 0] }] },
  give: { length: 1.9, keys: [{ t: 0, armR: [-0.10, -0.40, 0.45], armL: [-0.10, -0.40, 0.45], wristR: [-0.7, 0, 0], wristL: [-0.7, 0, 0] }, { t: 0.45, armR: [-0.14, -0.30, 0.86], armL: [-0.14, -0.30, 0.86], spine: [0.16, 0, 0], head: [-0.06, 0, 0], wristR: [-0.8, 0, 0], wristL: [-0.8, 0, 0] }, { t: 0.8, armR: [-0.14, -0.30, 0.86], armL: [-0.14, -0.30, 0.86], spine: [0.16, 0, 0], wristR: [-0.8, 0, 0], wristL: [-0.8, 0, 0] }] },
  take: { length: 1.8, keys: [{ t: 0, armR: FRONT, armL: FRONT, wristR: [-0.8, 0, 0], wristL: [-0.8, 0, 0], spine: [0.10, 0, 0] }, { t: 0.45, armR: FRONT, armL: FRONT, wristR: [-0.8, 0, 0], wristL: [-0.8, 0, 0], spine: [0.10, 0, 0] }, { t: 0.85, armR: 'heart', armL: 'heart', head: [0.16, 0, 0] }] },
  wipe: { length: 2.4, into: 0.4, keys: [{ t: 0, armR: 'eye', elbow: [0, 0.5], head: [0.20, 0.10, 0], spine: [0.06, 0, 0] }, { t: 1, armR: 'eye', elbow: [0, 0.4], head: [0.14, 0.06, 0], spine: [0.04, 0, 0] }], shake: [['wristR', 1, 0.22, 1.6], ['head', 1, 0.05, 1.6]], shut: [0.16, 0.74] },
  gasp: { length: 2.6, into: 0.22, out: 0.6, keys: [{ t: 0, armR: 'mouth', armL: 'mouth', elbow: [0.35, 0.35], spine: [-0.06, 0, 0], head: [-0.03, 0, 0] }, { t: 1, armR: 'mouth', armL: 'mouth', elbow: [0.15, 0.15], spine: [0.04, 0, 0], head: [0.04, 0, 0] }] },
  heart: { length: 2.4, keys: [{ t: 0, armR: 'heart', elbow: [0, 0.2], head: [0.12, 0, 0.06], spine: [0.05, 0, 0] }] },
  think: { length: 3.0, keys: [{ t: 0, armR: 'mouth', armL: 'belly', head: [-0.10, 0.22, 0.10], spine: [0, 0.05, 0] }] },
  shrug: { length: 1.4, into: 0.22, keys: [{ t: 0, armR: [0.55, -0.30, 0.42], armL: [0.55, -0.30, 0.42], wristR: [-0.9, 0, 0], wristL: [-0.9, 0, 0], head: [0.03, 0, 0.16], spine: [-0.04, 0, 0] }] },
  hips: { length: 3.0, keys: [{ t: 0, armR: 'hip', armL: 'hip', elbow: [0.9, 0.9], spine: [-0.05, 0, 0] }] },
  beckon: { length: 1.8, keys: [{ t: 0, armR: [0.12, -0.02, 0.72], wristR: [-1.0, 0, 0], spine: [0.05, 0, 0] }], shake: [['wristR', 0, 0.55, 1.8], ['armR', 1, 0.07, 1.8]] },
  bow: { length: 1.9, into: 0.35, out: 0.45, keys: [{ t: 0, spine: [0.62, 0, 0], head: [0.26, 0, 0], armR: 'heart', hip: [0, -0.02, -0.12] }] },
  cheer: { length: 1.8, into: 0.28, keys: [{ t: 0, armR: [0.30, 0.90, 0.16], armL: [0.30, 0.90, 0.16], spine: [-0.10, 0, 0], head: [-0.20, 0, 0] }], shake: [['armR', 1, 0.10, 3], ['armL', 1, 0.10, 3]] },
  up: { length: 2.2, into: 0.5, keys: [{ t: 0, head: [-0.34, 0, 0], spine: [-0.06, 0, 0] }] },
  sigh: { length: 2.2, into: 0.5, out: 0.7, keys: [{ t: 0, spine: [-0.10, 0, 0], head: [-0.05, 0, 0] }, { t: 0.4, spine: [0.16, 0, 0], head: [0.24, 0, 0], hip: [0, -0.02, 0] }], shut: [0.3, 0.7] },
  // people of the road and the later lands
  hush: { length: 2.6, into: 0.5, keys: [{ t: 0, armR: 'mouth', elbow: [0, 0.15], head: [0.10, 0, 0], spine: [0.08, 0, 0] }], shake: [['head', 1, 0.10, 0.5]] },
  salute: { length: 2.1, into: 0.30, out: 0.32, keys: [{ t: 0, armR: 'brow', elbow: [0, 0.95], spine: [-0.07, 0, 0], head: [-0.05, 0, 0] }] },
  welcome: { length: 2.6, into: 0.45, out: 0.5, keys: [{ t: 0, armR: [0.80, -0.10, 0.52], wristR: [-0.4, 0, 0], spine: [0.26, -0.10, 0], head: [0.16, 0, 0.05] }] },
  hearken: { length: 3.6, into: 0.6, out: 0.7, keys: [{ t: 0, armR: 'ear', elbow: [0, 0.35], wristR: [-0.2, 0, 0], head: [-0.06, 0.30, -0.16], spine: [0.05, -0.12, -0.05] }] },
} satisfies Record<string, Move>;
export type Gesture = keyof typeof GESTURES;

/** How the body is, until told otherwise. What the hands do meanwhile is a `Work`. */
export type Stance = 'stand' | 'sit' | 'kneel' | 'kneelboth';
export const STANCES: Record<Exclude<Stance, 'stand'>, Omit<Key, 't'>> = {
  /** Villager puts the hips on the seat, whatever its height. */
  sit: { hip: [0, -0.58, -0.10], hipR: [-0.06, 0, 0], spine: [0.14, 0, 0], footL: [0.10, 0, 0.62, -0.10], footR: [0.06, 0, 0.56, 0], knees: [0.12, 1.2], armL: 'lap', armR: 'lap', elbow: [0.25, 0.25] },
  kneel: { hip: [0, -0.50, 0.02], spine: [0.08, 0, 0], footL: [0.05, 0, 0.42, 0], footR: [0.02, 0, -0.58, 1.25], knees: [0.10, 0.25] },
  /** On both knees, for whoever wears a long skirt. */
  kneelboth: { hip: [0, -0.52, -0.05], spine: [0.10, 0, 0], footL: [0, -0.02, -0.62, 1.4], footR: [0, -0.02, -0.62, 1.4], knees: [0.05, 0], armL: 'lap', armR: 'lap' },
};

/** What the hands do for as long as it takes: a job, or carrying something. It goes on over standing, sitting, kneeling and walking. */
export interface Work {
  /** Seconds of one round, over and over. */
  length: number;
  keys: Key[];
  shake?: Move['shake'];
  /** Share of a round at which it lands, or several: the blow of a hammer, the pull of a needle. `Villager.onStrike` hears it. */
  strike?: number | number[];
}
const BEND: [number, number, number] = [-0.12, -0.52, 0.62], LIFT: [number, number, number] = [-0.08, -0.06, 0.66], HALF: [number, number, number] = [-0.10, -0.28, 0.66];
export const WORKS = {
  /** Fists into the dough: once, a long push, then twice. Never even, so that whoever only hears it can't tell what it is. */
  knead: { length: 3.4, strike: [0.17, 0.55, 0.66], keys: [
    { t: 0, spine: [0.24, 0, 0], head: [0.18, 0, 0], armL: BEND, armR: BEND },
    { t: 0.11, spine: [0.08, 0, 0], head: [0.24, 0, 0], armL: LIFT, armR: LIFT }, { t: 0.17, spine: [0.32, 0, 0], head: [0.12, 0, 0], armL: BEND, armR: BEND },
    { t: 0.40, spine: [0.30, 0, 0], head: [0.16, 0, 0], armL: BEND, armR: BEND },
    { t: 0.49, spine: [0.08, 0, 0], head: [0.24, 0, 0], armL: LIFT, armR: LIFT }, { t: 0.55, spine: [0.32, 0, 0], head: [0.12, 0, 0], armL: BEND, armR: BEND },
    { t: 0.61, spine: [0.20, 0, 0], head: [0.18, 0, 0], armL: HALF, armR: HALF }, { t: 0.66, spine: [0.31, 0, 0], head: [0.13, 0, 0], armL: BEND, armR: BEND },
    { t: 1, spine: [0.24, 0, 0], head: [0.18, 0, 0], armL: BEND, armR: BEND },
  ], shake: [['armL', 2, 0.05, 0.9], ['armR', 2, 0.05, 0.9]] },
  sweep: { length: 1.67, keys: [{ t: 0, spine: [0.16, 0, 0], head: [0.14, 0, 0], armL: [-0.20, -0.34, 0.56], armR: [-0.05, -0.62, 0.52] }], shake: [['spine', 1, 0.24, 0.6], ['armL', 0, 0.10, 0.6], ['armR', 0, 0.14, 0.6]] },
  warm: { length: 1, keys: [{ t: 0, spine: [0.12, 0, 0], head: [0.10, 0, 0], armL: [-0.06, -0.38, 0.72], armR: [-0.06, -0.38, 0.72], wristL: [0.5, 0, 0], wristR: [0.5, 0, 0] }], shake: [['wristL', 1, 0.14, 0.9], ['wristR', 1, 0.14, 0.9]] },
  read: { length: 1, keys: [{ t: 0, head: [0.30, 0, 0], armL: [-0.16, -0.24, 0.60], armR: [-0.16, -0.24, 0.60], wristL: [-0.7, 0, 0], wristR: [-0.7, 0, 0] }], shake: [['head', 1, 0.07, 0.35]] },
  stir: { length: 1.8, keys: [{ t: 0, spine: [0.14, 0, 0], head: [0.20, 0, 0], armL: [-0.02, -0.36, 0.62], wristL: [-0.7, 0, 0], armR: [0.02, -0.20, 0.70] }, { t: 0.25, armR: [0.12, -0.22, 0.60] }, { t: 0.5, armR: [0.02, -0.22, 0.50] }, { t: 0.75, armR: [-0.08, -0.20, 0.60] }, { t: 1, spine: [0.14, 0, 0], head: [0.20, 0, 0], armR: [0.02, -0.20, 0.70] }] },
  /** One heavy blow: up slowly, down at once, a rest on the metal. */
  hammer: { length: 1.5, strike: 0.58, keys: [{ t: 0, spine: [0.20, -0.10, 0], head: [0.16, 0, 0], armR: [0.05, -0.42, 0.66], armL: [-0.05, -0.55, 0.55], wristR: [0, 0, 0] }, { t: 0.42, spine: [-0.04, -0.34, 0], head: [0.20, 0.2, 0], armR: [0.30, 0.52, 0.02], armL: [-0.05, -0.55, 0.55], wristR: [-0.9, 0, 0] }, { t: 0.58, spine: [0.34, 0.06, 0], head: [0.10, 0, 0], armR: [0.02, -0.52, 0.70], armL: [-0.05, -0.58, 0.55], wristR: [0.35, 0, 0] }, { t: 0.72, spine: [0.28, 0, 0], head: [0.14, 0, 0], armR: [0.04, -0.40, 0.68], armL: [-0.05, -0.55, 0.55], wristR: [0, 0, 0] }, { t: 1, spine: [0.20, -0.10, 0], head: [0.16, 0, 0], armR: [0.05, -0.42, 0.66], armL: [-0.05, -0.55, 0.55], wristR: [0, 0, 0] }] },
  /** Beating rope flat with a paddle: light and quick. */
  beat: { length: 0.8, strike: 0.5, keys: [{ t: 0, spine: [0.26, 0, 0], head: [0.16, 0, 0], armR: [0.02, -0.38, 0.66], armL: [-0.02, -0.60, 0.56], wristR: [0, 0, 0] }, { t: 0.32, spine: [0.16, -0.06, 0], armR: [0.10, 0.02, 0.62], wristR: [-0.8, 0, 0] }, { t: 0.5, spine: [0.30, 0.03, 0], armR: [0.0, -0.48, 0.70], wristR: [0.3, 0, 0] }, { t: 1, spine: [0.26, 0, 0], head: [0.16, 0, 0], armR: [0.02, -0.38, 0.66], armL: [-0.02, -0.60, 0.56], wristR: [0, 0, 0] }] },
  /** Sewing a house with a needle as long as an arm: push it through with the whole body, then lean back and pull tight. */
  sew: { length: 3.2, strike: 0.86, keys: [{ t: 0, spine: [0.10, 0, 0], head: [0.06, 0, 0], armR: [-0.26, -0.12, 0.62], armL: [-0.24, -0.10, 0.80] }, { t: 0.28, spine: [0.30, 0.12, 0], hip: [0, -0.04, 0.10], armR: [-0.30, -0.06, 0.96], armL: [-0.24, -0.08, 0.84] }, { t: 0.46, spine: [0.16, 0, 0], hip: [0, -0.02, 0.04], armR: [-0.28, -0.10, 0.80], armL: [-0.26, -0.10, 0.86] }, { t: 0.86, spine: [-0.16, -0.22, 0], hip: [0, -0.07, -0.16], head: [-0.04, 0.16, 0], armR: [0.08, -0.10, 0.10], armL: [-0.18, -0.12, 0.52] }, { t: 1, spine: [0.10, 0, 0], head: [0.06, 0, 0], hip: [0, 0, 0], armR: [-0.26, -0.12, 0.62], armL: [-0.24, -0.10, 0.80] }] },
  /** Twisting rope between the palms, as everybody does of an evening. */
  twist: { length: 1.1, keys: [{ t: 0, head: [0.20, 0, 0], armL: [-0.16, -0.46, 0.50], armR: [-0.16, -0.46, 0.56], wristL: [-0.3, 0, 0.5], wristR: [-0.3, 0, 0.5] }], shake: [['armL', 2, 0.06, 1.8], ['armR', 2, -0.06, 1.8]] },
  /** A knotted cord held out between both hands, looked along, and moved on. */
  measure: { length: 3.4, keys: [{ t: 0, armL: [0.10, -0.06, 0.62], armR: [0.10, -0.06, 0.62], head: [0.06, 0, 0] }, { t: 0.3, armL: [0.62, -0.04, 0.55], armR: [0.62, -0.04, 0.55], head: [0.02, 0.28, 0.10] }, { t: 0.7, armL: [0.62, -0.04, 0.55], armR: [0.62, -0.04, 0.55], head: [0.04, -0.28, -0.06] }, { t: 1, armL: [0.10, -0.06, 0.62], armR: [0.10, -0.06, 0.62], head: [0.06, 0, 0] }] },
  /** Round and round with a crank in front of the belly, the whole back in it. */
  crank: { length: 1.6, strike: 0.75, keys: [0, 0.25, 0.5, 0.75, 1].map((t) => { const a = t * Math.PI * 2, up = Math.sin(a), out = Math.cos(a); return { t, spine: [0.20 + 0.09 * out - 0.05 * up, 0.06 * up, 0] as [number, number, number], head: [0.12, 0, 0] as [number, number, number], armR: [-0.04, -0.46 + 0.17 * up, 0.62 + 0.17 * out] as [number, number, number], armL: [-0.12, -0.46 + 0.17 * up, 0.60 + 0.17 * out] as [number, number, number] }; }) },
  /** Hand over hand along a rope that comes from above. */
  feed: { length: 1.5, strike: 0.5, keys: [{ t: 0, head: [-0.10, 0, 0], armR: [-0.06, 0.34, 0.66], armL: [-0.10, -0.34, 0.60] }, { t: 0.5, spine: [0.08, 0, 0], armR: [-0.10, -0.34, 0.60], armL: [-0.06, 0.34, 0.66] }, { t: 1, head: [-0.10, 0, 0], spine: [0, 0, 0], armR: [-0.06, 0.34, 0.66], armL: [-0.10, -0.34, 0.60] }] },
  // carrying
  /** A toy, a loaf or a letter bag, clamped under the left arm. */
  underarm: { length: 1, keys: [{ t: 0, armL: [0.10, -0.52, 0.34], elbow: [0.25, 0] }] },
  /** Holding something out to somebody, with both hands. */
  offer: { length: 1, keys: [{ t: 0, armL: [-0.12, -0.20, 0.86], armR: [-0.12, -0.20, 0.86], wristL: [-0.8, 0, 0], wristR: [-0.8, 0, 0], spine: [0.10, 0, 0], head: [-0.12, 0, 0] }] },
  /** Something small held to the chest, as if it might be taken away again. */
  clutch: { length: 1, keys: [{ t: 0, armL: 'heart', armR: 'heart', head: [0.18, 0, 0] }] },
  basket: { length: 1, keys: [{ t: 0, armL: [0.0, -0.44, 0.52], armR: [0.0, -0.44, 0.52], wristL: [-0.7, 0, 0], wristR: [-0.7, 0, 0], spine: [-0.06, 0, 0] }] },
  lantern: { length: 1, keys: [{ t: 0, armR: [0.16, -0.12, 0.66], wristR: [0.4, 0, 0] }], shake: [['armR', 1, 0.02, 0.6]] },
  /** The same for somebody far too small for it: at arm's length over the head. */
  overhead: { length: 1, keys: [{ t: 0, armL: [-0.10, 0.86, 0.22], armR: [-0.10, 0.86, 0.22], elbow: [0.3, 0.3], spine: [-0.06, 0, 0], head: [-0.16, 0, 0] }], shake: [['spine', 2, 0.03, 0.9]] },
  /** One end of a long rib or rope on the right shoulder; whoever has the other end walks in step. */
  shoulder: { length: 1, keys: [{ t: 0, armR: [0.10, 0.10, 0.30], elbow: [0, 0.5], spine: [0.06, 0, -0.05], head: [0, 0, 0.08] }] },
} satisfies Record<string, Work>;
export type Job = keyof typeof WORKS;

// A key only names what changes. Whatever it leaves out stays as it was in the key before (before the first comes the last), so nothing jumps.
for (const { keys } of [...Object.values(GESTURES), ...Object.values(WORKS)] as { keys: Key[] }[]) {
  const parts = new Set(keys.flatMap((k) => Object.keys(k))) as Set<Part>;
  for (const part of parts) for (let i = 0; i < keys.length * 2; i++) {
    const k = keys[i % keys.length] as Partial<Record<Part, unknown>>;
    k[part] ??= (keys[(i + keys.length - 1) % keys.length] as Partial<Record<Part, unknown>>)[part];
  }
}
