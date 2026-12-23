import { Vector3 } from 'three';

/**
 * A pose is a flat list of numbers so poses can be mixed, layered and splined freely.
 * It describes goals (where the feet, sword and head should be) and rig.ts solves the joints.
 *
 * Positions are metres in the hero's own axes (+x left, +y up, +z forward). `foot*` and `hip` are offsets from
 * the rest stance; `grip` and `free` move with the chest and use rest-stance coordinates.
 * Rotations are [pitch forward, yaw left, roll right] in radians.
 */
const LAYOUT = {
  hip: 3, hipR: 3, spine: 3, head: 3,
  footL: 5, footR: 5, // x, y, z, pitch (heel up), yaw
  grip: 3, blade: 3, flat: 3, // sword: where it is held, where it points, which way its flat faces
  free: 3, two: 1, // left fist when it is off the sword, and how much it is on the sword
  elbow: 2, knees: 1,
  travel: 1, flip: 1, pivot: 1, spin: 1, // whole-body motion: forward metres, somersault about `pivot` height, turn
  trail: 1,
} as const;

export type Channel = keyof typeof LAYOUT;
export type Pose = Float64Array;
export type Spec = { [K in Channel]?: number | number[] };

export const AT = {} as Record<Channel, number>;
let size = 0;
for (const k of Object.keys(LAYOUT) as Channel[]) { AT[k] = size; size += LAYOUT[k]; }
export const SIZE = size;

const LOWER = new Uint8Array(SIZE);
for (const k of ['hip', 'hipR', 'footL', 'footR', 'knees', 'travel'] as Channel[]) LOWER.fill(1, AT[k], AT[k] + LAYOUT[k]);

export function set(p: Pose, s: Spec): Pose {
  for (const k of Object.keys(s) as Channel[]) {
    const v = s[k]!;
    if (typeof v === 'number') p[AT[k]] = v; else p.set(v, AT[k]);
  }
  return p;
}

export const pose = (s: Spec, base?: Pose): Pose => set(base ? base.slice() : new Float64Array(SIZE), s);
export const read = (p: Pose, k: Channel, out: Vector3) => out.fromArray(p, AT[k]);

/** a towards b. `lower` scales the amount for hips and legs, so attacks can ride on running legs. */
export function mix(out: Pose, a: Pose, b: Pose, w: number, lower = 1): Pose {
  for (let i = 0; i < SIZE; i++) out[i] = a[i] + (b[i] - a[i]) * (LOWER[i] ? w * lower : w);
  return out;
}

/** The same pose seen in a mirror: left and right change places. */
export function mirror(p: Pose): Pose {
  for (const i of [AT.hip, AT.hipR + 1, AT.hipR + 2, AT.spine + 1, AT.spine + 2, AT.head + 1, AT.head + 2, AT.grip, AT.blade, AT.flat, AT.free, AT.spin]) p[i] = -p[i];
  for (let k = 0; k < 5; k++) { const l = p[AT.footL + k], r = p[AT.footR + k], s = k === 0 || k === 4 ? -1 : 1; p[AT.footL + k] = r * s; p[AT.footR + k] = l * s; }
  return p;
}

export interface Clip {
  name: string;
  length: number;
  keys: { t: number; p: Pose }[];
  /** From this time a queued move, or walking, may take over. */
  free: number;
  /** Legs keep running underneath when the hero is moving. */
  layered?: boolean;
  /** Stays on the last frame until told otherwise. */
  hold?: boolean;
  /** Moment of ground impact, for effects. */
  impact?: number;
  /** Moments a blow should land on whatever is in reach. */
  strikes?: number[];
}

/** Each key lists only what changes from the key before it. */
export function clip(name: string, base: Pose, frames: [number, Spec][], o: Partial<Clip> = {}): Clip {
  let p = base;
  const keys = frames.map(([t, s]) => ({ t, p: (p = pose(s, p)) }));
  const length = keys[keys.length - 1].t;
  return { name, length, keys, free: length, ...o };
}

/** Smooth curve through the keys, flattened wherever a value holds or turns so nothing overshoots into the ground. */
export function sample(c: Clip, t: number, out: Pose): Pose {
  const K = c.keys, n = K.length - 1;
  if (t <= K[0].t) { out.set(K[0].p); return out; }
  if (t >= K[n].t) { out.set(K[n].p); return out; }
  let i = 0;
  while (K[i + 1].t < t) i++;
  const a = K[i], b = K[i + 1], h = b.t - a.t, u = (t - a.t) / h, u2 = u * u, u3 = u2 * u;
  const prev = K[i - 1], next = K[i + 2];
  for (let k = 0; k < SIZE; k++) {
    const y0 = a.p[k], y1 = b.p[k], d = (y1 - y0) / h;
    const slope = (dl: number, hl: number, dr: number, hr: number) => (dl * dr <= 0 ? 0 : (3 * (hl + hr)) / ((2 * hr + hl) / dl + (hr + 2 * hl) / dr));
    const m0 = prev ? slope((y0 - prev.p[k]) / (a.t - prev.t), a.t - prev.t, d, h) : 0;
    const m1 = next ? slope(d, h, (next.p[k] - y1) / (next.t - b.t), next.t - b.t) : 0;
    out[k] = y0 * (2 * u3 - 3 * u2 + 1) + m0 * h * (u3 - 2 * u2 + u) + y1 * (3 * u2 - 2 * u3) + m1 * h * (u3 - u2);
  }
  return out;
}
