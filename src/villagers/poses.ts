/** Hands are measured from their shoulder in arm lengths (out, up, forward); feet from where they rest and hips from theirs in leg lengths. Turns are radians. */
export interface Pose {
  hip: number[]; hipR: number[]; spine: number[]; head: number[];
  armL: number[]; armR: number[]; wristL: number[]; wristR: number[]; elbow: number[];
  footL: number[]; footR: number[]; knees: number[]; tail: number[];
  /** 0 to 1 for each hand (left, right): goes along with the head instead of the chest, for hands on a face. */
  ride: number[];
}
export type Part = keyof Pose;
const REST: Pose = {
  hip: [0, 0, 0], hipR: [0, 0, 0], spine: [0.02, 0, 0], head: [0, 0, 0],
  armL: [0.30, -0.88, 0.10], armR: [0.30, -0.88, 0.10], wristL: [0, 0, 0], wristR: [0, 0, 0], elbow: [0, 0],
  footL: [0, 0, 0, 0], footR: [0, 0, 0, 0], knees: [0], tail: [0, 0], ride: [0, 0],
};
export const PARTS = Object.keys(REST) as Part[];
export const rest = (): Pose => Object.fromEntries(PARTS.map((k) => [k, [...REST[k]]])) as unknown as Pose;
export function reset(p: Pose) { for (const k of PARTS) for (let i = 0; i < REST[k].length; i++) p[k][i] = REST[k][i]; }

/** A place on the body a hand can go to. Where that is depends on who it is: see `Villager.where`. */
export type Place = 'mouth' | 'eye' | 'heart' | 'brow' | 'belly' | 'lap' | 'hip';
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
  cheer: { length: 1.7, into: 0.18, keys: [{ t: 0, armR: [0.30, 0.90, 0.16], armL: [0.30, 0.90, 0.16], spine: [-0.10, 0, 0], head: [-0.20, 0, 0] }], shake: [['armR', 1, 0.10, 3], ['armL', 1, 0.10, 3]] },
  up: { length: 2.2, into: 0.5, keys: [{ t: 0, head: [-0.34, 0, 0], spine: [-0.06, 0, 0] }] },
  sigh: { length: 2.2, into: 0.5, out: 0.7, keys: [{ t: 0, spine: [-0.10, 0, 0], head: [-0.05, 0, 0] }, { t: 0.4, spine: [0.16, 0, 0], head: [0.24, 0, 0], hip: [0, -0.02, 0] }], shut: [0.3, 0.7] },
} satisfies Record<string, Move>;
export type Gesture = keyof typeof GESTURES;

/** Ways to be that last until told otherwise. */
export type Stance = 'stand' | 'sit' | 'kneel' | 'kneelboth' | 'knead' | 'sweep' | 'warm' | 'read';
export interface Habit extends Omit<Move, 'length' | 'keys'> { key: Omit<Key, 't'> }
/** `sit` is on something a third of a leg high; Villager lowers or raises it. */
export const STANCES: Record<Exclude<Stance, 'stand'>, Habit> = {
  sit: { key: { hip: [0, -0.58, -0.10], hipR: [-0.06, 0, 0], spine: [0.14, 0, 0], footL: [0.10, 0, 0.62, -0.10], footR: [0.06, 0, 0.56, 0], knees: [0.12], armL: 'lap', armR: 'lap' } },
  kneel: { key: { hip: [0, -0.50, 0.02], spine: [0.08, 0, 0], footL: [0.05, 0, 0.42, 0], footR: [0.02, 0.0, -0.58, 1.25], knees: [0.10] } },
  /** On both knees, for whoever wears a long skirt. */
  kneelboth: { key: { hip: [0, -0.52, -0.05], spine: [0.10, 0, 0], footL: [0, -0.02, -0.62, 1.4], footR: [0, -0.02, -0.62, 1.4], knees: [0.05], armL: 'lap', armR: 'lap' } },
  knead: { key: { spine: [0.24, 0, 0], head: [0.18, 0, 0], armL: [-0.12, -0.52, 0.62], armR: [-0.12, -0.52, 0.62] }, shake: [['spine', 0, 0.07, 0.75], ['armL', 2, 0.08, 0.75], ['armR', 2, 0.08, 0.75], ['armL', 1, 0.05, 0.75], ['armR', 1, 0.05, 0.75]] },
  sweep: { key: { spine: [0.16, 0, 0], head: [0.14, 0, 0], armL: [-0.20, -0.34, 0.56], armR: [-0.05, -0.62, 0.52] }, shake: [['spine', 1, 0.24, 0.6], ['armL', 0, 0.10, 0.6], ['armR', 0, 0.14, 0.6]] },
  warm: { key: { spine: [0.12, 0, 0], head: [0.10, 0, 0], armL: [-0.06, -0.38, 0.72], armR: [-0.06, -0.38, 0.72], wristL: [0.5, 0, 0], wristR: [0.5, 0, 0] }, shake: [['wristL', 1, 0.14, 0.9], ['wristR', 1, 0.14, 0.9]] },
  read: { key: { spine: [0.06, 0, 0], head: [0.30, 0, 0], armL: [-0.16, -0.24, 0.60], armR: [-0.16, -0.24, 0.60], wristL: [-0.7, 0, 0], wristR: [-0.7, 0, 0] }, shake: [['head', 1, 0.07, 0.35]] },
};
