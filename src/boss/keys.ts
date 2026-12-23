// Keyframes for anything posed by numbers: a pose is a row of named channels, a clip is poses over time.

export type Pose = Float64Array;
type Ease = 'in' | 'out' | 'io';
export interface Clip { length: number; keys: { t: number; p: Pose; e: Ease }[] }
const EASE: Record<Ease, (k: number) => number> = { in: (k) => k * k * k, out: (k) => 1 - (1 - k) ** 3, io: (k) => k * k * (3 - 2 * k) };

export function mix(out: Pose, a: Pose, b: Pose, w: number) { for (let i = 0; i < out.length; i++) out[i] = a[i] + (b[i] - a[i]) * w; return out; }

export function sample(c: Clip, t: number, out: Pose): Pose {
  const K = c.keys;
  let i = 0;
  while (i + 1 < K.length && K[i + 1].t <= t) i++;
  if (i + 1 === K.length) { out.set(K[i].p); return out; }
  return mix(out, K[i].p, K[i + 1].p, EASE[K[i + 1].e]((t - K[i].t) / (K[i + 1].t - K[i].t)));
}

/** Makes poses and clips for a body whose channels are `layout`: the name of each and how many numbers it holds. */
export function poser<L extends Record<string, number>>(layout: L) {
  type Channel = keyof L & string;
  type Spec = { [K in Channel]?: number | number[] };
  const AT = {} as Record<Channel, number>;
  let size = 0;
  for (const k of Object.keys(layout) as Channel[]) { AT[k] = size; size += layout[k]; }
  const blank = (): Pose => new Float64Array(size);
  const pose = (s: Spec, base: Pose = blank()): Pose => {
    const p = base.slice();
    for (const k of Object.keys(s) as Channel[]) { const v = s[k]!; if (typeof v === 'number') p[AT[k]] = v; else p.set(v, AT[k]); }
    return p;
  };
  /** Keys as [time, changes from `guard`, easing into it]. The first key is `base` itself. */
  const clips = (guard: Pose) => (length: number, base: Pose, ...keys: [number, Spec | Pose, Ease?][]): Clip => ({
    length, keys: [{ t: 0, p: base, e: 'io' as Ease }, ...keys.map(([t, s, e]) => ({ t, p: s instanceof Float64Array ? s : pose(s as Spec, guard), e: e ?? 'io' }))],
  });
  return { AT, blank, pose, clips };
}
