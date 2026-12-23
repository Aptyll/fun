// Single sounds that happen now and then: a leaf on stone, a falling pebble, singing ice, a drip. Each is computed dry,
// then given the echo of its place. Tuned ones use D, E, F sharp, A and B, which suit both pieces of music.

export type Grain = 'skitter' | 'pebble' | 'metal' | 'wood' | 'tick' | 'crackle' | 'ice' | 'bell' | 'drip' | 'glass' | 'wings';
export type Space = 'canyon' | 'cave' | 'open';

const TAU = Math.PI * 2;
const white = () => Math.random() * 2 - 1, between = (a: number, b: number) => a + Math.random() * (b - a);

/** Adds decaying tones: [frequency, level, seconds to fade]. */
function ring(out: Float32Array, sr: number, at: number, modes: number[][], amp = 1) {
  const s = Math.round(at * sr);
  for (const [f, a, d] of modes) {
    const n = Math.min(out.length - s, Math.round(d * sr * 5)), w = (TAU * f) / sr, fall = Math.exp(-1 / (d * sr));
    let e = a * amp;
    for (let i = 0; i < n; i++) { out[s + i] += Math.sin(w * i) * e * Math.min(1, i / 24); e *= fall; }
  }
}

/** Stick and slip: a rough pulse train, sliding in pitch, that shakes a resonant body. */
function creak(out: Float32Array, sr: number, body: number[], f0: number, f1: number) {
  const n = Math.round(out.length * 0.8), y = body.map(() => [0, 0]);
  let next = 0;
  for (let i = 0; i < n; i++) {
    const k = i / n, env = Math.sin(Math.PI * k) ** 1.5;
    let x = white() * 0.01 * env;
    if (i >= next) { x += env * between(0.5, 1); next = i + (sr / (f0 + (f1 - f0) * k)) * between(0.85, 1.2); }
    body.forEach((f, j) => {
      const r = 0.9965, v = x + 2 * r * Math.cos((TAU * f) / sr) * y[j][0] - r * r * y[j][1];
      y[j][1] = y[j][0]; y[j][0] = v;
      out[i] += (v * Math.sin((TAU * f) / sr)) / (1 + j);
    });
  }
}

const MAKE: Record<Grain, { sec: number; wet: number; gen: (out: Float32Array, sr: number) => void }> = {
  skitter: { sec: 1.1, wet: 0.12, gen(out, sr) {
    for (let t = 0.02, gap = between(0.02, 0.05), c = between(7, 16); c > 0 && t < 1; c--, t += gap * between(0.5, 1.6), gap *= 1.09) {
      const s = Math.round(t * sr), fall = sr * between(0.0015, 0.006), a = between(0.2, 1), soft = between(0.2, 0.55);
      let low = 0;
      for (let i = 0; i < fall * 5 && s + i < out.length; i++) { low += (white() - low) * soft; out[s + i] += low * a * Math.min(1, i / (fall * 0.7)) * Math.exp(-i / fall); }
    }
  } },
  pebble: { sec: 1.6, wet: 1.6, gen(out, sr) {
    for (let t = 0.01, gap = between(0.2, 0.34), a = 1; t < 1.4 && a > 0.12; t += gap, gap *= between(0.62, 0.95), a *= between(0.6, 0.85)) {
      const f = between(700, 1500);
      ring(out, sr, t, [[f, 1, 0.006], [f * 1.83, 0.6, 0.004], [f * 0.41, 0.7, 0.010]], a);
    }
  } },
  metal: { sec: 2.2, wet: 0.5, gen: (out, sr) => creak(out, sr, [between(280, 360), between(610, 760), between(1150, 1420)], between(38, 60), between(22, 48)) },
  wood: { sec: 1.7, wet: 0.3, gen: (out, sr) => creak(out, sr, [between(190, 240), between(430, 520), between(820, 960)], between(26, 40), between(44, 70)) },
  tick: { sec: 0.4, wet: 0.35, gen: (out, sr) => { const f = between(1900, 3100); ring(out, sr, 0, [[f, 1, 0.012], [f * 1.51, 0.5, 0.008], [f * 0.37, 0.4, 0.02]]); } },
  crackle: { sec: 0.35, wet: 0, gen(out, sr) {
    for (let c = between(1, 5); c > 0; c--) ring(out, sr, between(0, 0.28), [[between(900, 3600), 1, between(0.0006, 0.002)]], between(0.2, 1));
  } },
  /** A crack far across a frozen lake: high notes travel through ice faster than low ones, so it arrives as a falling chirp. */
  ice: { sec: 1.4, wet: 1.3, gen(out, sr) {
    const top = between(1500, 2600), low = between(150, 260), slide = between(0.02, 0.05);
    let p = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / sr;
      p += (TAU * (low + (top - low) / (1 + t / slide) ** 1.3)) / sr;
      out[i] = Math.sin(p) * Math.min(1, t / 0.004) * Math.exp(-t / 0.22);
    }
  } },
  /** The great bell stirred by the wind rather than struck: slow to speak, almost all hum. */
  bell: { sec: 9, wet: 0.7, gen(out, sr) {
    ring(out, sr, 0, [[73.42, 0.8, 2.6], [146.83, 1, 2.0], [146.5, 0.5, 2.2], [174.6, 0.18, 1.4], [220, 0.35, 1.2], [293.7, 0.5, 1.1], [392, 0.08, 0.6]]);
    for (let i = 0; i < sr * 0.5; i++) out[i] *= Math.sin((i / (sr * 0.5)) * Math.PI / 2) ** 2;
  } },
  /** One small bird leaving in a hurry: soft beats of air, quick and strong at first, then further off. */
  wings: { sec: 1.6, wet: 0.15, gen(out, sr) {
    for (let t = 0.01, gap = 1 / between(8.5, 10.5), k = 0; t < 1.45; t += gap * between(0.92, 1.08), gap *= 1.03, k++) {
      const s = Math.round(t * sr), len = sr * between(0.05, 0.07), a = Math.exp(-t / 0.5) * (k % 2 ? 0.75 : 1), soft = 0.26 * Math.exp(-t / 1.2);
      let low = 0, deep = 0;
      for (let i = 0; i < len && s + i < out.length; i++) { low += (white() - low) * soft; deep += (low - deep) * 0.03; out[s + i] += (low - deep) * a * Math.sin((Math.PI * i) / len) ** 2; }
    }
  } },
  drip: { sec: 0.5, wet: 1.5, gen(out, sr) {
    for (let c = Math.random() < 0.3 ? 2 : 1, at = 0; c > 0; c--, at += between(0.09, 0.2)) {
      const f = between(620, 1500), s = Math.round(at * sr);
      let p = 0;
      for (let i = 0; i < sr * 0.12 && s + i < out.length; i++) { const t = i / sr; p += (TAU * f * (1 + t * 7)) / sr; out[s + i] += Math.sin(p) * Math.min(1, t / 0.001) * Math.exp(-t / 0.018); }
    }
  } },
  /** D5. Played faster or slower for the other notes. */
  glass: { sec: 3, wet: 1.1, gen(out, sr) {
    ring(out, sr, 0, [[587.33, 1, 0.75], [588.6, 0.5, 0.8], [1621, 0.22, 0.30], [3172, 0.07, 0.12]]);
    for (let i = 0; i < sr * 0.012; i++) out[i] *= i / (sr * 0.012);
  } },
};

/** What a clap would leave behind in each place. */
export function echo(space: Space, sr: number) {
  const sec = { canyon: 3.2, cave: 2.6, open: 0.9 }[space], n = Math.round(sr * sec);
  return [0, 1].map((c) => {
    const d = new Float32Array(n), walls = space === 'canyon' ? [0.31 + c * 0.05, 0.58 - c * 0.04, 0.97 + c * 0.07] : [];
    let low = 0, sum = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, swell = space === 'canyon' ? Math.min(1, t / 0.18) * 0.5 : Math.min(1, t / 0.01);
      let e = swell * Math.exp((-t / sec) * 6);
      for (const w of walls) if (t > w && t < w + 0.05) e += 1.6 * Math.exp(-(t - w) / 0.012) * Math.exp(-w * 1.4);
      low += (white() - low) * ((space === 'cave' ? 0.55 : 0.32) * Math.exp((-t / sec) * 1.6) + 0.03);
      d[i] = low * e;
      sum += d[i] * d[i];
    }
    for (let i = 0; i < n; i++) d[i] /= Math.sqrt(sum);
    return d;
  });
}

/** One new take, without its echo. */
export function strike(name: Grain, sr: number) {
  const { sec, gen } = MAKE[name], d = new Float32Array(Math.round(sec * sr));
  gen(d, sr);
  for (let i = 0; i < 400; i++) d[d.length - 1 - i] *= i / 400;
  return d;
}

export const WET = Object.fromEntries(Object.entries(MAKE).map(([k, v]) => [k, v.wet])) as Record<Grain, number>;
