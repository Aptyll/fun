// Endless textures, computed once and looped under a filter. Two loops of different lengths never line up, so no repeat is heard.

export type Texture = 'pink' | 'brown' | 'leaves' | 'grit' | 'water' | 'crickets' | 'patter';

const TAU = Math.PI * 2;
const white = () => Math.random() * 2 - 1;

/** Runs `gen` past the end and blends the overrun into the start, so the loop has no seam. */
function seamless(n: number, gen: () => number) {
  const fade = 8192, out = new Float32Array(n);
  for (let i = 0; i < 4096; i++) gen(); // let the filters settle
  for (let i = 0; i < n; i++) out[i] = gen();
  for (let i = 0; i < fade; i++) { const k = (i / fade) * Math.PI / 2; out[i] = out[i] * Math.sin(k) + gen() * Math.cos(k); }
  return out;
}

/** Scatters `rate` short sounds a second around a loop. `one(i, k)` is the sample `i` of a sound with random draw `k`. */
function scatter(n: number, sr: number, rate: number, grain: () => { len: number; one: (i: number) => number }) {
  const out = new Float32Array(n);
  for (let c = Math.round((n / sr) * rate); c > 0; c--) {
    const at = Math.floor(Math.random() * n), { len, one } = grain();
    for (let i = 0; i < len; i++) out[(at + i) % n] += one(i);
  }
  return out;
}

const MAKE: Record<Texture, (sr: number) => Float32Array> = {
  pink(sr) {
    let a = 0, b = 0, c = 0;
    return seamless(Math.round(sr * 9.7), () => {
      const w = white();
      a = 0.99765 * a + w * 0.099; b = 0.963 * b + w * 0.2965; c = 0.57 * c + w * 1.0527;
      return a + b + c + w * 0.1848;
    });
  },
  /** Deep air, without the lowest rumble: small speakers can't play it and it would only crowd the music. */
  brown(sr) {
    const k = (TAU * 55) / sr;
    let a = 0, b = 0, c = 0;
    return seamless(Math.round(sr * 12.1), () => {
      a = a * 0.996 + white() * 0.1;
      b += (a - b) * k;
      c += (a - b - c) * k;
      return a - b - c;
    });
  },
  /** Dry leaves touching: many small scrapes, a few of them loud. */
  leaves: (sr) => scatter(Math.round(sr * 11.3), sr, 260, () => {
    const amp = Math.random() ** 3.5, fall = sr * (0.002 + Math.random() * 0.009), soft = 0.15 + Math.random() * 0.75;
    let low = 0;
    return { len: Math.round(fall * 4), one: (i) => { low += (white() - low) * soft; return low * amp * Math.min(1, i / (fall * 0.4)) * Math.exp(-i / fall); } };
  }),
  /** Blown sand or powder snow: a dense hiss of tiny ticks. */
  grit: (sr) => scatter(Math.round(sr * 8.9), sr, 2600, () => {
    const amp = Math.random() ** 3, fall = sr * (0.0002 + Math.random() * 0.0007);
    return { len: Math.round(fall * 5), one: (i) => white() * amp * Math.exp(-i / fall) };
  }),
  /** Trapped air: each bubble rings and rises in pitch as it nears the surface. */
  water: (sr) => scatter(Math.round(sr * 12.7), sr, 34, () => {
    const amp = 0.15 + Math.random() ** 4, f = 330 * 6 ** Math.random(), fall = sr * (9 / f) * (0.6 + Math.random()), rise = 0.1 + Math.random() * 0.5;
    let p = 0;
    return { len: Math.round(fall * 5), one: (i) => { p += (TAU * f * (1 + (rise * i) / (fall * 5))) / sr; return Math.sin(p) * amp * Math.min(1, i / 40) * Math.exp(-i / fall); } };
  }),
  /** Rain landing close by: drops on leaves, stone and wet ground. */
  patter: (sr) => scatter(Math.round(sr * 10.3), sr, 420, () => {
    const amp = Math.random() ** 3, fall = sr * (0.0012 + Math.random() * 0.005), soft = 0.12 + Math.random() * 0.45;
    let low = 0;
    return { len: Math.round(fall * 5), one: (i) => { low += (white() - low) * soft; return low * amp * Math.min(1, i / (fall * 0.3)) * Math.exp(-i / fall); } };
  }),
  crickets(sr) {
    const n = Math.round(sr * 13.1), out = new Float32Array(n);
    for (let k = 0; k < 5; k++) {
      const f = 3900 + k * 170 + Math.random() * 90, chirps = 15 + k, amp = 0.4 + Math.random() * 0.6, first = Math.random() * n;
      for (let c = 0; c < chirps; c++) {
        if (Math.random() < 0.18) continue; // now and then one holds its breath
        const at = Math.floor(first + ((c + Math.random() * 0.08) / chirps) * n);
        for (let p = 0; p < 3; p++) {
          const len = Math.round(sr * 0.022), from = at + Math.round(p * sr * 0.037);
          for (let i = 0; i < len; i++) out[(from + i) % n] += Math.sin((TAU * f * i) / sr) * amp * Math.sin((Math.PI * i) / len) ** 2;
        }
      }
    }
    return out;
  },
};

/** Every texture leaves here equally loud, so the levels in beds.ts can be compared with each other. */
export function weave(name: Texture, sr: number) {
  const d = MAKE[name](sr);
  let sum = 0;
  for (const v of d) sum += v * v;
  const k = 0.1 / Math.sqrt(sum / d.length);
  // no single leaf or bubble may stand out, or the ear would catch it coming round again
  for (let i = 0; i < d.length; i++) d[i] = 0.4 * Math.tanh((d[i] * k) / 0.4);
  return d;
}
