/** One moment of a movement: when, and the values then. `cut` jumps here instead of gliding from the key before. */
export interface Key<K extends string> { t: number; v: Record<K, number>; cut?: boolean }

/** Glides through a list of moments without overshooting: a value that is the same in two keys stays still between them. */
export function glide<K extends string>(keys: Key<K>[], t: number, out: Record<K, number>): Record<K, number> {
  const n = keys.length - 1;
  if (t <= keys[0].t) return Object.assign(out, keys[0].v);
  if (t >= keys[n].t) return Object.assign(out, keys[n].v);
  let i = 0;
  while (keys[i + 1].t <= t) i++;
  const a = keys[i], b = keys[i + 1];
  if (b.cut) return Object.assign(out, a.v);
  const h = b.t - a.t, u = (t - a.t) / h, u2 = u * u, u3 = u2 * u, before = i > 0 && !a.cut ? keys[i - 1] : null, after = keys[i + 2] && !keys[i + 2].cut ? keys[i + 2] : null;
  const slope = (l: number, r: number) => (l * r <= 0 ? 0 : (2 * l * r) / (l + r));
  for (const k in a.v) {
    const y0 = a.v[k], y1 = b.v[k], d = (y1 - y0) / h;
    const m0 = before ? slope((y0 - before.v[k]) / (a.t - before.t), d) : 0, m1 = after ? slope(d, (after.v[k] - y1) / (after.t - b.t)) : 0;
    out[k] = y0 * (2 * u3 - 3 * u2 + 1) + m0 * h * (u3 - 2 * u2 + u) + y1 * (3 * u2 - 2 * u3) + m1 * h * (u3 - u2);
  }
  return out;
}

/** 0 before `a`, 1 after `b`, easing in between. */
export const ramp = (a: number, b: number, t: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
/** Up from `a` to `b`, down from `c` to `d`. */
export const swell = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * (1 - ramp(c, d, t));
