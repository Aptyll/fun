import * as THREE from 'three';
import type { Mood } from '../maps/map';

/** A mood with every optional value filled in. */
export type FullMood = Required<Mood>;

const rgb = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
const ease = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b);

/** Copies a mood, so it can be changed without touching the map's own. */
export function fullMood(m: Mood): FullMood {
  const all = {
    envTint: rgb(1, 1, 1), edge: rgb(5.6, 3.5, 1.9), edgeBack: rgb(0.55, 0.60, 1.35), airlit: rgb(1, 1, 1),
    ember: rgb(0, 0, 0), lanternPower: 0, fog: m.pale, ...m,
  };
  const copy = (o: object) => Object.fromEntries(Object.entries(o).map(([k, v]): [string, unknown] =>
    [k, v instanceof THREE.Color ? v.clone() : Array.isArray(v) ? [...v] : typeof v === 'object' ? copy(v) : v]));
  return copy(all) as unknown as FullMood;
}

type Values = Record<string, unknown>;
function mixInto(out: Values, a: Values, b: Values, k: number) {
  for (const key in out) {
    const o = out[key], p = a[key], q = b[key];
    if (key === 'sunDir') continue;
    if (o instanceof THREE.Color) o.lerpColors(p as THREE.Color, q as THREE.Color, k);
    else if (typeof o === 'number') out[key] = THREE.MathUtils.lerp(p as number, q as number, k);
    else mixInto(o as Values, p as Values, q as Values, k);
  }
}

const A = new THREE.Vector3(), B = new THREE.Vector3();
/**
 * Writes the mood `k` of the way from `a` to `b` into `out`, keeping its colour objects, since shaders hold on to them.
 * A sun that only sinks a little slides across. When the light has to come from somewhere else (sunset to moonrise) it
 * fades out first and returns from its new place, so shadows never swing across the ground.
 */
export function mixMood(out: FullMood, a: FullMood, b: FullMood, k: number) {
  mixInto(out as unknown as Values, a as unknown as Values, b as unknown as Values, k);
  A.set(...a.sunDir).normalize(); B.set(...b.sunDir).normalize();
  if (A.dot(B) > 0.8) A.lerp(B, k).normalize();
  else {
    const late = k >= 0.5, from = late ? b : a;
    if (late) A.copy(B);
    out.sun.copy(from.sun);
    out.sunPower = from.sunPower * (late ? ease(0.5, 1, k) : 1 - ease(0, 0.5, k));
    out.through.copy(from.through).multiplyScalar(out.sunPower / (from.sunPower || 1));
  }
  A.toArray(out.sunDir);
}
