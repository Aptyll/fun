import { LEFTY } from '../classes/who';
import { AT, type Pose } from './pose';

const { cos, sin, PI, max, min, abs, pow } = Math;
export const ease = (a: number, b: number, x: number) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Share of a stride each foot spends on the ground. */
export const standing = (v: number) => lerp(0.62, 0.34 - 0.05 * ease(5, 7, v), ease(2, 4.4, v));

/** Ground covered by one full left-right cycle. */
export const strideLength = (v: number, side: number) => lerp(0.85 + 0.42 * v, 3.05 + 0.5 * ease(5, 7, v), ease(2, 4.6, v)) * (1 - 0.3 * side);

/**
 * Hips and legs for any travel direction. A planted foot moves back exactly as fast as the
 * body moves forward, so feet never slide. (mx, mz) is the direction of travel in the hero's own axes.
 */
export function stepLegs(p: Pose, phase: number, v: number, mx: number, mz: number, w: number) {
  const run = ease(2, 4.4, v), L = strideLength(v, abs(mx)), duty = standing(v), half = (L * duty) / 2;
  const back = max(0, -mz);
  for (const side of [1, -1]) {
    const q = (phase + (side > 0 ? 0 : 0.5)) % 1, o = side > 0 ? AT.footL : AT.footR;
    let along: number, y = 0, pitch: number;
    if (q < duty) {
      const k = q / duty;
      along = half * (1 - 2 * k);
      pitch = lerp(-0.28, -0.1, run) * (1 - ease(0, 0.2, k)) + lerp(0.7, 1.0, run) * ease(0.55, 1, k);
    } else {
      const s = (q - duty) / (1 - duty), s2 = s * s, s3 = s2 * s, m = -L * (1 - duty) * 0.55;
      along = -half * (2 * s3 - 3 * s2 + 1) + half * (3 * s2 - 2 * s3) + m * (s3 - 2 * s2 + s) + m * (s3 - s2);
      y = lerp(0.075 * sin(PI * s), 0.42 * pow(sin(PI * pow(s, 0.78)), 1.25) * (1 - 0.45 * s), run) * (1 - 0.45 * back);
      const top = lerp(0.8, 1.35, run);
      pitch = s < 0.3 ? lerp(lerp(0.7, 1.0, run), top, s / 0.3) : lerp(top, lerp(-0.28, -0.1, run), ease(0.3, 0.95, s));
    }
    pitch *= 1 - 0.55 * max(back, abs(mx));
    const x = along * mx - side * 0.055 * run * abs(mz) + side * 0.05 * abs(mx), z = along * mz;
    const put = (i: number, val: number) => { p[o + i] = lerp(p[o + i], val, w); };
    put(0, x); put(1, y); put(2, z); put(3, pitch); put(4, side * 0.1);
  }
  const a = phase * PI * 2, flight = (duty + 0.5) / 2, bob = cos((phase - flight) * PI * 4);
  const swing = cos(a) * mz, H = AT.hip, R = AT.hipR;
  const put = (i: number, val: number) => { p[i] = lerp(p[i], val, w); };
  put(H, lerp(0.028, 0.012, run) * sin(a));
  put(H + 1, lerp(-0.045 + 0.018 * -bob, -0.085 + 0.055 * bob, run));
  put(H + 2, 0);
  put(R, lerp(0.03, 0.17, run) * mz);
  put(R + 1, -lerp(0.12, 0.24, run) * swing - mx * 0.12);
  put(R + 2, lerp(0.03, 0.055, run) * sin(a) - mx * 0.08 * run);
  put(AT.knees, 0.02);
}

/** Torso, head and arms while travelling, with the sword trailing. */
export function swingArms(p: Pose, phase: number, v: number, mz: number, w: number) {
  const run = ease(2, 4.4, v), a = phase * PI * 2, c = cos(a - 0.25) * mz, b = sin(a * 2);
  const add = (i: number, val: number) => { p[i] += val * w; };
  const put = (i: number, val: number) => { p[i] = lerp(p[i], val, w); };
  put(AT.spine, lerp(0.04, 0.2, run) * mz + 0.025 * b * run);
  put(AT.spine + 1, lerp(0.16, 0.34, run) * c);
  put(AT.spine + 2, -0.05 * run * sin(a));
  put(AT.head, -lerp(0.0, 0.16, run) - 0.02 * b * run);
  put(AT.head + 1, -0.12 * c);
  put(AT.head + 2, 0);
  // free arm pumps against the legs
  const f = LEFTY ? -c : c;
  put(AT.free, (lerp(0.4, 0.36, run) - max(0, -f) * 0.13 * run) * (LEFTY ? -1 : 1));
  put(AT.free + 1, lerp(0.86, 1.06, run) + max(0, -f) * 0.16 * run + abs(f) * 0.02);
  put(AT.free + 2, 0.06 - lerp(0.2, 0.3, run) * f + 0.1 * run);
  add(AT.grip + 1, 0.022 * b * run);
  add(AT.grip + 2, lerp(0.02, 0.07, run) * f);
  add(AT.blade + 1, -0.05 * b * run);
}
