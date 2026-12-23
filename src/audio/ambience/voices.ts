import type { Grain } from './grains';
import type { Texture } from './textures';

/** The sound of one thing, heard only from nearby. Hums sit on A and D so they never argue with the music. */
export interface Voice {
  /** Metres at which it fades to nothing. */
  range: number;
  db: number;
  /** [frequency, level, waveform]: pairs a fraction apart beat slowly against each other. */
  tones: [number, number, OscillatorType][];
  /** Everything above this is dulled. */
  dull: number;
  air?: { of: Texture; pass: BiquadFilterType; hz: number; q?: number; level: number };
  /** Loudness from 0 to 1 at time t. `s` differs from one machine to the next. */
  life(t: number, s: number): number;
  now?: { play: Grain; every: [number, number]; db: [number, number] };
}

const wave = (t: number, s: number) => 0.5 + 0.5 * Math.sin(t + s * 40);
/** An old power cell: it holds, dips, and sometimes nearly gives out. */
const failing = (t: number, s: number) => {
  const dip = wave(t * 0.23, s) * wave(t * 0.61, s * 3) * 1.6;
  return Math.max(0.12, 1 - dip * (0.7 + 0.3 * Math.sign(Math.sin(t * 19) + Math.sin(t * 31.7 + s))));
};

const WRECK: Voice = {
  range: 9, db: -27, dull: 420, life: failing,
  tones: [[55, 0.5, 'sawtooth'], [110, 0.5, 'sawtooth'], [110.35, 0.4, 'sawtooth'], [220.4, 0.12, 'square']],
  air: { of: 'grit', pass: 'bandpass', hz: 2400, q: 1.5, level: 0.10 },
  now: { play: 'metal', every: [15, 40], db: [-36, -29] },
};

export const VOICES: Record<string, Voice> = {
  wreck: WRECK,
  pod: {
    range: 6.5, db: -31, dull: 900, life: (t, s) => 0.45 + 0.55 * wave(t * 1.3, s) ** 2,
    tones: [[146.8, 0.7, 'sine'], [147.3, 0.5, 'sine'], [293.7, 0.3, 'triangle'], [440.5, 0.10, 'sine']],
    now: { play: 'tick', every: [5, 16], db: [-40, -32] },
  },
  ring_post: {
    range: 6.5, db: -33, dull: 1200, life: (t, s) => 0.6 + 0.4 * wave(t * 0.5, s),
    tones: [[220, 0.6, 'triangle'], [220.6, 0.6, 'triangle'], [659.6, 0.08, 'sine']],
    now: { play: 'tick', every: [8, 24], db: [-42, -35] },
  },
  /** The great bell, humming to itself in the wind. */
  bell: {
    range: 16, db: -38, dull: 700, life: (t, s) => 0.35 + 0.65 * wave(t * 0.35, s) ** 2,
    tones: [[73.4, 0.4, 'sine'], [146.8, 0.7, 'sine'], [147.1, 0.5, 'sine'], [293.6, 0.3, 'sine'], [440.4, 0.08, 'sine']],
    now: { play: 'bell', every: [16, 40], db: [-27, -23] },
  },
  lamp: {
    range: 5, db: -32, dull: 2600, life: (t, s) => 0.65 + 0.2 * Math.sin(t * 9 + Math.sin(t * 5.3) * 2) + 0.15 * wave(t * 3.7, s), // flickers with its light
    tones: [],
    air: { of: 'brown', pass: 'bandpass', hz: 330, q: 0.6, level: 9 },
    now: { play: 'crackle', every: [0.5, 3], db: [-46, -36] },
  },
};
