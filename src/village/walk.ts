import type { P2 } from '../world/layout';
import type { Homecomer } from './plan';

export interface Step { x: number; z: number; heading: number; /** Metres a second right now; 0 while waiting or arrived. */ pace: number; /** Not to be seen before they set out. */ here: boolean; arrived: boolean }

const PACE = 1.25, EASE = 0.7; // metres a second, and metres over which they slow down at the end
const long = (a: P2, b: P2) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Where somebody on the way home is, `s` seconds after the flame was lifted. Any moment can be asked for in any order. */
export function stepOf(h: Homecomer, s: number): Step {
  const { way, pace = PACE } = h, all = way.slice(1).reduce((d, p, i) => d + long(way[i], p), 0), t = s - h.at, last = way[way.length - 1];
  // steady, then easing to a stop: the last stretch takes twice as long
  const slow = Math.min(EASE, all), reach = (all - slow) / pace, tail = (slow * 2) / pace, k = Math.min(1, Math.max(0, (t - reach) / tail));
  let d = t <= 0 ? 0 : t < reach ? t * pace : all - slow + slow * (2 * k - k * k);
  if (t > 0 && (k >= 1 || all === 0)) return { x: last[0], z: last[1], heading: h.heading, pace: 0, here: true, arrived: true };
  const now = t <= 0 ? 0 : t < reach ? pace : pace * (1 - k);
  for (let i = 1; i < way.length; i++) {
    const [a, b] = [way[i - 1], way[i]], l = long(a, b);
    if (d <= l || i === way.length - 1) { const f = l ? Math.min(1, d / l) : 0; return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, heading: Math.atan2(b[0] - a[0], b[1] - a[1]), pace: now, here: t > 0, arrived: false }; }
    d -= l;
  }
  return { x: last[0], z: last[1], heading: h.heading, pace: 0, here: t > 0, arrived: t > 0 };
}
