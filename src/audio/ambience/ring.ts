import { echo, type Grain, type Space, strike, WET } from './grains';

/** In-place Fourier transform of `n` (a power of two) complex numbers. */
function fourier(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  const cos = new Float64Array(n >> 1), sin = new Float64Array(n >> 1);
  for (let i = 0; i < n >> 1; i++) { const a = (-2 * Math.PI * i) / n; cos[i] = Math.cos(a); sin[i] = Math.sin(a); }
  for (let half = 1; half < n; half <<= 1) for (let at = 0, step = n / half >> 1; at < n; at += half * 2) for (let k = 0; k < half; k++) {
    const c = cos[k * step], s = sin[k * step], a = at + k, b = a + half, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c;
    re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
  }
}

/** A sound as heard through an echo with two sides. Both sides come out of one pass, one as the real and one as the imaginary part. */
export function through(dry: Float32Array, [left, right]: Float32Array[]) {
  let n = 1;
  while (n < dry.length + left.length) n <<= 1;
  const a = Float64Array.from({ length: n }, (_, i) => dry[i] ?? 0), b = new Float64Array(n), c = new Float64Array(n), d = new Float64Array(n);
  c.set(left); d.set(right);
  fourier(a, b); fourier(c, d);
  for (let i = 0; i < n; i++) { const x = a[i] * c[i] - b[i] * d[i], y = a[i] * d[i] + b[i] * c[i]; a[i] = y; b[i] = x; } // the two swapped, which turns the transform back round
  fourier(a, b);
  for (let i = 0; i < n; i++) { a[i] /= n; b[i] /= n; }
  return [b, a];
}

const tails = new Map<string, Float32Array[]>();

/** A finished take of a single sound in its place, two sides, with its loudest moment at 0.5. Slow, about 0.1 s: meant for the worker. */
export function take(name: Grain, space: Space, sr: number): Float32Array[] {
  const dry = strike(name, sr), wet = WET[name], key = `${space} ${sr}`;
  if (wet && !tails.has(key)) tails.set(key, echo(space, sr));
  const tail = tails.get(key), rung = wet ? through(dry, tail!) : null, n = dry.length + (wet ? tail![0].length : 0);
  const out = [0, 1].map((side) => {
    const o = new Float32Array(n);
    o.set(dry);
    if (rung) for (let i = 0; i < n; i++) o[i] += rung[side][i] * wet;
    return o;
  });
  level(out);
  return out;
}

/** Brings the loudest moment of both sides together to 0.5. */
export function level(sides: Float32Array[]) {
  let peak = 1e-6;
  for (const o of sides) for (let i = 0; i < o.length; i++) peak = Math.max(peak, Math.abs(o[i]));
  for (const o of sides) for (let i = 0; i < o.length; i++) o[i] *= 0.5 / peak;
}
