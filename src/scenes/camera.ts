import { Vector3 } from 'three';
import { wrap } from '../game/ease';
import { settings } from '../game/settings';
import { BLOCKERS } from '../world/layout';
import { type Key } from './track';

/** What a camera can look at: the hero, a villager, a boss, or a plain place with a height. */
export interface Subject { readonly pos: Vector3; readonly height: number; readonly heading?: number; /** Eyes above the ground. Left out: near the top. */ readonly eyes?: number }

/** Where the camera looks (x, y, z), how close it is (1 is the game's own distance), and its tilt and turn in degrees. */
type Placed = { x: number; y: number; z: number; zoom: number; pitch: number; yaw: number };
type Extras = {
  /** Blurs what lies before and behind, 0 to 1. A framed shot chooses by its size. */ soft: number;
  /** Metres from the middle of the picture towards the camera that are sharpest. */ far: number;
  /** Takes light away from the world around, 0 to 1. */ dim: number;
  /** A warm light on whoever is in the picture, from the camera's side: 0 none, 1 clear. */ key: number;
};
export type View = Placed & Extras;
type Common = { t: number; /** Jumps here instead of gliding. */ cut?: boolean } & Partial<Pick<Extras, 'soft' | 'dim' | 'key'>> & { /** Keeps this sharp instead, for example whoever answers. */ sharp?: Subject };

/** How much of somebody fills the picture's height. */
export const SIZES = { eyes: 0.34, face: 0.52, bust: 0.8, waist: 1.15, full: 1.75, wide: 3.4 } as const;
const RISE = { eyes: 0.03, face: 0.12, bust: 0.15, waist: 0.16, full: 0, wide: 0 } as const; // close to somebody, their eyes lie this share of the picture above its middle; 0 centres the whole figure
const SOFT = { eyes: 1, face: 1, bust: 0.8, waist: 0.5, full: 0.2, wide: 0 } as const;

/** A shot set on people instead of places, so it holds for every hero, whatever they wear and wherever they stand. */
export interface Framed extends Common {
  /** Who is in the picture. Two or more: the middle between the first and the last. */
  on: Subject | Subject[];
  size: keyof typeof SIZES;
  /**
   * Degrees around them. For one: 0 looks them in the face, 90 at their left side, 180 at their back. With `facing`, 0 is seen from where that
   * one stands. For two: 0 is straight from the side, with the first on the left.
   */
  from?: number;
  facing?: Subject;
  /** Looks past the shoulder of this one. `from` then chooses the shoulder: above 0 their right one. */
  over?: Subject;
  /** Tilt in degrees: above 0 looks down at them, below 0 up. */
  pitch?: number;
  /** Moves them out of the middle, to the left (-1) or right (1). A third of the way is 0.33. */
  side?: number;
  /** Lifts the picture by this many metres. */
  up?: number;
  /** Stays where it was set up while they move on. Otherwise it goes along, a little late. */
  still?: boolean;
}
export type Shot = (Common & { v: Omit<Placed, 'yaw'> & { yaw?: number } }) | Framed;

const DEG = 180 / Math.PI, TALL = 2 * 33 * Math.tan((13.5 * Math.PI) / 180); // metres the picture is high at zoom 1
const WIDE = 1.6; // width of the picture in heights that a shot can count on; wider windows show more
const LATE = 5; // how quickly a shot goes after whoever moves
const eyes = (s: Subject) => s.eyes ?? s.height * 0.92;
const between = (a: Vector3, b: Vector3) => Math.atan2(b.x - a.x, b.z - a.z);

/** Works out, every frame, where the camera of each shot has to be. */
export class Framer {
  private kept: { at: Vector3; set: boolean; base: number; fixed: boolean }[];
  readonly keys: Key<keyof View>[];

  constructor(private shots: Shot[]) {
    this.kept = shots.map(() => ({ at: new Vector3(), set: false, base: 0, fixed: false }));
    this.keys = shots.map((s) => ({ t: s.t, cut: s.cut, v: { x: 0, y: 0, z: 0, zoom: 1, pitch: 47, yaw: 0, soft: 0, far: 0, dim: 0, key: 0 } }));
  }

  /** Call before gliding through `keys`. Only the shots between two cuts matter at one time. */
  update(t: number, dt: number) {
    const { shots } = this;
    let a = 0;
    while (a + 1 < shots.length && shots[a + 1].t <= t) a++;
    let from = a, to = a;
    while (from > 0 && !shots[from].cut) from--;
    while (to + 1 < shots.length && !shots[to + 1].cut) to++;
    for (let i = from; i <= to; i++) this.place(i, dt, i <= a ? true : i === a + 1 && t > shots[a].t + 0.001, i > from ? this.keys[i - 1].v.yaw : null);
  }

  private place(i: number, dt: number, begun: boolean, before: number | null) {
    const s = this.shots[i], v = this.keys[i].v, k = this.kept[i];
    v.dim = s.dim ?? 0; v.key = s.key ?? 0; v.far = 0;
    if ('v' in s) Object.assign(v, { yaw: 0, soft: s.soft ?? 0 }, s.v);
    else {
      const all = Array.isArray(s.on) ? s.on : [s.on], one = all[0], last = all[all.length - 1], pair = all.length > 1, tall = Math.max(...all.map((p) => p.height));
      const at = T.addVectors(one.pos, last.pos).multiplyScalar(0.5);
      let high = tall * SIZES[s.size];
      const apart = Math.hypot(last.pos.x - one.pos.x, last.pos.z - one.pos.z);
      if (pair) high = Math.max(high, (apart + tall * 0.75) / WIDE);
      if (s.over) high = Math.max(high, ((Math.hypot(s.over.pos.x - one.pos.x, s.over.pos.z - one.pos.z) + s.over.height * 1.15) / 33) * TALL); // far enough back to stand behind the shoulder
      const rise = RISE[s.size], mean = (f: (p: Subject) => number) => all.reduce((n, p) => n + f(p), 0) / all.length;
      at.y += (rise ? mean(eyes) - rise * high : mean((p) => p.height) * 0.5) + (s.up ?? 0);
      if (!k.set) k.at.copy(at); else if (!s.still) k.at.lerp(at, 1 - Math.exp(-LATE * dt));
      k.set = true;
      // the side it is seen from is settled when the shot begins: turning round must not swing the camera
      if (!k.fixed) {
        k.base = s.over ? between(one.pos, s.over.pos) : pair ? Math.atan2(one.pos.z - last.pos.z, last.pos.x - one.pos.x) : s.facing ? between(one.pos, s.facing.pos) : one.heading ?? 0;
        k.fixed = begun;
      }
      let turn = s.from ?? (s.over ? 29 : 0);
      const side = s.side ?? (s.over ? 0.2 * Math.sign(turn) : 0), off = side * high * WIDE * 0.5;
      if (s.facing && !pair && !s.over) turn = clear(one, s.facing, turn, (high / TALL) * 33, off);
      const yaw = k.base + turn / DEG;
      v.x = k.at.x - Math.cos(yaw) * off; v.y = k.at.y; v.z = k.at.z + Math.sin(yaw) * off;
      v.zoom = high / TALL; v.pitch = s.pitch ?? (s.over ? 14 : 4); v.yaw = yaw * DEG; v.soft = s.soft ?? SOFT[s.size];
    }
    if (before !== null) v.yaw = before + wrap((v.yaw - before) / DEG) * DEG; // the short way round
    if (s.sharp) v.far = T.copy(s.sharp.pos).setY(s.sharp.pos.y + eyes(s.sharp)).sub(U.set(v.x, v.y, v.z)).dot(toCamera(v));
  }
}
/** Turns a shot of one further aside until whoever they talk to is out of it. */
function clear(one: Subject, other: Subject, turn: number, far: number, off: number) {
  const apart = Math.hypot(other.pos.x - one.pos.x, other.pos.z - one.pos.z), way = turn < 0 ? -1 : 1, room = other.height * 0.4;
  for (let a = Math.abs(turn); a < 80; a += 2) {
    const depth = far - apart * Math.cos(a / DEG); // of the other one, from the camera
    if (depth < -room || apart * Math.sin(a / DEG) - way * off > Math.max(0, depth) * 0.24 * WIDE + room) return a * way;
  }
  return 80 * way;
}
const T = new Vector3(), U = new Vector3(), W = new Vector3();
/** Unit vector from what a view looks at to its camera. */
export const toCamera = (v: Placed, out = W) => out.set(Math.sin(v.yaw / DEG) * Math.cos(v.pitch / DEG), Math.sin(v.pitch / DEG), Math.cos(v.yaw / DEG) * Math.cos(v.pitch / DEG));

/** A held picture is never quite still: a slow drift of a fraction of a degree, unless the player asked for less movement. */
export function breathe(v: View, t: number) {
  if (settings.calm) return;
  v.yaw += Math.sin(t * 0.53) * 0.22 + Math.sin(t * 0.91 + 1) * 0.09;
  v.pitch += Math.sin(t * 0.47 + 2) * 0.12;
}

/** What stands in front of the camera of a view, if anything does: for tools and checks. Leaves are not counted. */
export function inTheWay(v: View): { x: number; z: number } | null {
  const c = toCamera(v), d = 33 * v.zoom;
  for (const b of BLOCKERS) {
    if (b.low) continue;
    for (let s = d; s > d * 0.3 + b.r; s -= 0.2) if (v.y + c.y * s < 2.2 && Math.hypot(v.x + c.x * s - b.x, v.z + c.z * s - b.z) < b.r) return { x: b.x, z: b.z };
  }
  return null;
}
