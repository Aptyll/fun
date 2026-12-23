import * as THREE from 'three';
import type { SkyPlan } from '../../sky/sky';
import type { Mood } from '../map';

const rgb = (r: number, g: number, b: number) => new THREE.Color(r, g, b);

/**
 * The cliff's day. The golden afternoon is its signature and lasts longest; dusk, night and dawn pass through as a treat.
 * Night keeps the palette's idea and swaps the parts: cold moonlight where the sun was, warm lanterns where the shade was.
 */
export const autumnSky = (golden: Mood): SkyPlan => {
  const dusk: Mood = {
    ...golden,
    sunDir: [0.84, 0.78, -0.12], sun: rgb(1.0, 0.44, 0.24), sunPower: 5.6,
    sky: rgb(0.46, 0.34, 0.84), bounce: rgb(0.42, 0.15, 0.24), skyPower: 0.58,
    envTint: rgb(0.95, 0.72, 0.95),
    backdrop: rgb(0.40, 0.23, 0.36), deep: rgb(0.125, 0.075, 0.150), pale: rgb(0.56, 0.32, 0.47), warm: rgb(0.86, 0.40, 0.30), haze: rgb(0.30, 0.15, 0.22),
    shadowTint: rgb(0.0040, 0.0006, 0.0085), lightTint: rgb(1.06, 0.97, 0.92),
    through: rgb(1.25, 0.46, 0.24), rim: rgb(1.0, 0.62, 0.62),
    edge: rgb(5.2, 2.6, 1.6), edgeBack: rgb(0.75, 0.60, 1.6), airlit: rgb(0.8, 0.62, 0.62),
    lampPower: 36, lanternPower: 3.5, ember: rgb(0.3, 0.12, 0.04), fog: rgb(0.40, 0.24, 0.36),
    glimmer: { mote: rgb(1.0, 0.50, 0.30), shaft: rgb(1.0, 0.36, 0.20), lamp: rgb(1.0, 0.44, 0.14) },
  };
  const night: Mood = {
    ...golden,
    sunDir: [-0.46, 0.95, -0.30], sun: rgb(0.33, 0.54, 1.0), sunPower: 2.6,
    sky: rgb(0.13, 0.24, 0.78), bounce: rgb(0.06, 0.09, 0.26), skyPower: 0.42,
    envTint: rgb(0.24, 0.40, 0.90), envPower: 0.26,
    backdrop: rgb(0.085, 0.090, 0.185), deep: rgb(0.026, 0.028, 0.066), pale: rgb(0.140, 0.150, 0.290), warm: rgb(0.17, 0.13, 0.27), haze: rgb(0.045, 0.055, 0.125),
    shadowTint: rgb(0.0008, 0.0016, 0.0085), lightTint: rgb(1.0, 1.0, 1.0), exposure: 0.66,
    through: rgb(0.10, 0.13, 0.26), rim: rgb(0.34, 0.46, 0.95),
    edge: rgb(2.6, 3.3, 5.4), edgeBack: rgb(0.45, 0.55, 1.5), airlit: rgb(0.16, 0.20, 0.36),
    lampPower: 46, lanternPower: 6.5, ember: rgb(0.85, 0.36, 0.13), fog: rgb(0.10, 0.12, 0.23),
    glimmer: { mote: rgb(0.80, 0.72, 0.26), shaft: rgb(0.05, 0.08, 0.17), lamp: rgb(1.15, 0.52, 0.16) },
  };
  const dawn: Mood = {
    ...golden,
    sunDir: [0.70, 0.86, -0.30], sun: rgb(1.0, 0.74, 0.60), sunPower: 5.4,
    sky: rgb(0.44, 0.50, 0.86), bounce: rgb(0.40, 0.24, 0.26), skyPower: 0.80,
    envTint: rgb(0.88, 0.86, 1.05),
    backdrop: rgb(0.44, 0.37, 0.47), deep: rgb(0.150, 0.130, 0.195), pale: rgb(0.62, 0.52, 0.64), warm: rgb(0.80, 0.54, 0.50), haze: rgb(0.34, 0.27, 0.32),
    through: rgb(1.10, 0.66, 0.44), rim: rgb(0.95, 0.80, 0.82), airlit: rgb(0.8, 0.75, 0.8),
    lampPower: 26, lanternPower: 1.5, fog: rgb(0.52, 0.43, 0.52),
    glimmer: { mote: rgb(1.0, 0.70, 0.50), shaft: rgb(1.0, 0.60, 0.42), lamp: golden.glimmer.lamp },
  };
  return {
    day: [
      { name: 'golden', mood: golden, hold: 13, turn: 2 },
      { name: 'dusk', mood: dusk, hold: 1.5, turn: 1.5 },
      { name: 'night', mood: night, hold: 4, turn: 1.5 },
      { name: 'dawn', mood: dawn, hold: 1, turn: 1.5 },
    ],
    // mostly settled: a passing shower, short gusts, and fog that belongs to the dark hours
    weather: { rain: { every: 9, last: 1.8 }, gust: { every: 4, last: 0.6 }, fog: { every: 5, last: 3, power: 0.85, during: ['night', 'dawn'] } },
  };
};
