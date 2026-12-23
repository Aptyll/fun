import type { Grain, Space } from './grains';
import type { Texture } from './textures';

type Range = [number, number];

/** A texture through a filter. Pairs run from still air to the height of a gust. */
export interface Layer {
  of: Texture;
  pass: BiquadFilterType; hz: Range; q?: number;
  db: Range;
  /** Decibels added deep inland and right at the cliff edge. */
  rim?: Range;
  /** Drifts on its own slow swell of about this many seconds, instead of following the wind. */
  swell?: number;
  /** Follows the weather or the hour instead of the wind, and is silent without it. */
  by?: 'rain' | 'night';
}

export interface Event {
  play: Grain;
  /** Seconds between one and the next. */
  every: Range;
  db: Range;
  /** Playback speeds to pick from, or a range. */
  notes?: number[]; speed?: Range;
  /** Only in a gust. */
  windy?: boolean;
}

export interface Bed { space: Space; layers: Layer[]; events: Event[] }

const D5 = [1, 1.1225, 1.2599, 1.4983, 1.6818, 0.7492, 0.8409]; // D E F# A B, and A B below

export const BEDS: Record<string, Bed> = {
  /** Wind across a high ruin, dry leaves, and a very deep drop. */
  autumn: {
    space: 'canyon',
    layers: [
      { of: 'pink', pass: 'bandpass', hz: [260, 520], q: 0.7, db: [-19, -8] },
      { of: 'leaves', pass: 'highpass', hz: [1700, 1300], db: [-34, -17], rim: [0, -5] },
      { of: 'brown', pass: 'lowpass', hz: [150, 230], db: [-22, -16], rim: [-12, 0] },
      // the canyon breathing: hollow notes on D and A
      { of: 'pink', pass: 'bandpass', hz: [146.8, 148], q: 16, db: [-14, -7], rim: [-20, 0], swell: 17 },
      { of: 'pink', pass: 'bandpass', hz: [219, 222], q: 20, db: [-20, -11], rim: [-20, 0], swell: 23 },
      { of: 'crickets', pass: 'bandpass', hz: [4200, 4200], q: 0.7, db: [-60, -36], by: 'night', rim: [0, -5] },
    ],
    events: [
      { play: 'skitter', every: [3, 9], db: [-37, -29], speed: [0.8, 1.25], windy: true },
      { play: 'pebble', every: [28, 70], db: [-38, -31], speed: [0.7, 1] },
    ],
  },
  /** Thin cold wind, powder snow, ice singing on the lake, and once in a while the bell. */
  bellfrost: {
    space: 'canyon',
    layers: [
      { of: 'pink', pass: 'bandpass', hz: [420, 900], q: 1.1, db: [-16, -6] },
      { of: 'pink', pass: 'bandpass', hz: [587, 592], q: 26, db: [-26, -10] },
      { of: 'grit', pass: 'bandpass', hz: [5200, 4200], q: 0.6, db: [-38, -17] },
      { of: 'brown', pass: 'lowpass', hz: [140, 180], db: [-23, -17], rim: [-8, 0] },
    ],
    events: [
      { play: 'ice', every: [14, 38], db: [-32, -24], speed: [0.6, 1.1] },
      { play: 'bell', every: [70, 130], db: [-30, -26] },
    ],
  },
  /** A still night over flooded terraces. */
  moonwater: {
    space: 'open',
    layers: [
      { of: 'water', pass: 'lowpass', hz: [1500, 2400], db: [-27, -19], swell: 9 },
      { of: 'pink', pass: 'bandpass', hz: [330, 620], q: 0.6, db: [-28, -18], swell: 6 },
      { of: 'pink', pass: 'highpass', hz: [2600, 2200], db: [-40, -31], swell: 13 },
      { of: 'crickets', pass: 'bandpass', hz: [4200, 4200], q: 0.7, db: [-40, -34], swell: 31, rim: [0, -6] },
      { of: 'pink', pass: 'bandpass', hz: [220, 380], q: 0.8, db: [-27, -17] },
    ],
    events: [{ play: 'drip', every: [6, 17], db: [-40, -32], speed: [0.7, 1.1] }],
  },
  /** Broad dry wind, running sand, dunes that hum, and the timbers of a stranded ship. */
  goldenreach: {
    space: 'open',
    layers: [
      { of: 'pink', pass: 'bandpass', hz: [300, 680], q: 0.5, db: [-19, -7] },
      { of: 'grit', pass: 'highpass', hz: [3800, 2600], db: [-39, -18] },
      { of: 'pink', pass: 'bandpass', hz: [440, 444], q: 22, db: [-33, -14] }, // the arches
      { of: 'pink', pass: 'bandpass', hz: [110, 111], q: 14, db: [-18, -9], swell: 26 },
      { of: 'brown', pass: 'lowpass', hz: [130, 170], db: [-27, -20], rim: [-6, 0] },
    ],
    events: [{ play: 'wood', every: [24, 60], db: [-39, -32], speed: [0.7, 1] }],
  },
  /** Barely any wind: a large hollow room, drips, and crystal that answers. */
  glasswood: {
    space: 'cave',
    layers: [
      { of: 'brown', pass: 'lowpass', hz: [170, 260], db: [-24, -17], swell: 19 },
      { of: 'pink', pass: 'bandpass', hz: [146.8, 147.5], q: 18, db: [-17, -9], swell: 15 },
      { of: 'pink', pass: 'bandpass', hz: [440, 442], q: 30, db: [-25, -15], swell: 21 },
      { of: 'pink', pass: 'bandpass', hz: [1174, 1177], q: 60, db: [-33, -21], swell: 12 },
      { of: 'pink', pass: 'bandpass', hz: [420, 700], q: 0.5, db: [-25, -17], swell: 10 },
    ],
    events: [
      { play: 'drip', every: [2.5, 9], db: [-36, -26], speed: [0.7, 1.3] },
      { play: 'glass', every: [7, 20], db: [-38, -30], notes: D5 },
    ],
  },
};

/** Heard wherever it rains. */
export const RAIN: Layer[] = [
  { of: 'pink', pass: 'highpass', hz: [2600, 1500], db: [-60, -26], by: 'rain' },
  { of: 'patter', pass: 'highpass', hz: [900, 500], db: [-60, -19], by: 'rain' },
];

/** Finds a map's bed whatever punctuation its id uses, such as golden-reach. A map without one gets plain wind. */
export function bedFor(id: string): Bed {
  const plain = id.toLowerCase().replace(/[^a-z]/g, '');
  const key = Object.keys(BEDS).find((k) => plain.startsWith(k) || (plain.length > 3 && k.startsWith(plain)));
  return key ? BEDS[key] : { space: 'open', layers: BEDS.autumn.layers.slice(0, 1), events: [] };
}
