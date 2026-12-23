import * as THREE from 'three';
import type { SkyPlan } from '../../sky/sky';
import type { Mood } from '../map';

const rgb = (r: number, g: number, b: number) => new THREE.Color(r, g, b);

/**
 * The desert's day. Late gold is what the Reach is known for and lasts longest. Then a rose dusk, a clear cold night when the ship's
 * lamps and the camp are the only warm things left, and a pale morning before the heat.
 */
export const reachSky = (gold: Mood): SkyPlan => {
  const dusk: Mood = {
    ...gold,
    sunDir: [0.86, 0.62, 0.08], sun: rgb(1.0, 0.45, 0.27), sunPower: 5.7,
    sky: rgb(0.36, 0.32, 1.0), bounce: rgb(0.42, 0.17, 0.27), skyPower: 0.74,
    envTint: rgb(1.0, 0.74, 0.95),
    backdrop: rgb(0.42, 0.24, 0.42), deep: rgb(0.120, 0.070, 0.190), pale: rgb(0.62, 0.34, 0.52), warm: rgb(1.05, 0.46, 0.32), haze: rgb(0.36, 0.19, 0.28),
    shadowTint: rgb(0.0030, 0.0006, 0.0110), lightTint: rgb(1.06, 0.97, 0.93),
    through: rgb(1.25, 0.56, 0.34), rim: rgb(1.0, 0.66, 0.66),
    edge: rgb(5.2, 2.6, 1.7), edgeBack: rgb(0.70, 0.60, 1.6), airlit: rgb(0.92, 0.62, 0.62),
    lampPower: 34, lanternPower: 3.4, ember: rgb(0.28, 0.12, 0.05), fog: rgb(0.44, 0.26, 0.38),
    glimmer: { mote: rgb(1.0, 0.54, 0.36), shaft: rgb(1.0, 0.38, 0.22), lamp: rgb(1.0, 0.45, 0.15) },
  };
  const night: Mood = {
    ...gold,
    sunDir: [-0.46, 0.95, -0.24], sun: rgb(0.27, 0.52, 1.0), sunPower: 2.9,
    sky: rgb(0.12, 0.25, 0.80), bounce: rgb(0.05, 0.10, 0.28), skyPower: 0.46,
    envTint: rgb(0.24, 0.42, 0.90), envPower: 0.28,
    backdrop: rgb(0.060, 0.085, 0.190), deep: rgb(0.018, 0.024, 0.066), pale: rgb(0.110, 0.145, 0.300), warm: rgb(0.17, 0.16, 0.32), haze: rgb(0.040, 0.055, 0.130),
    shadowTint: rgb(0.0006, 0.0016, 0.0090), lightTint: rgb(0.92, 0.98, 1.10), exposure: 0.60,
    through: rgb(0.10, 0.14, 0.26), rim: rgb(0.36, 0.50, 0.95),
    edge: rgb(2.6, 3.4, 5.4), edgeBack: rgb(0.45, 0.58, 1.5), airlit: rgb(0.18, 0.23, 0.40),
    lampPower: 46, lanternPower: 6.0, ember: rgb(0.85, 0.36, 0.13), fog: rgb(0.10, 0.13, 0.24),
    glimmer: { mote: rgb(0.55, 0.65, 0.95), shaft: rgb(0.05, 0.08, 0.17), lamp: rgb(1.15, 0.52, 0.16) },
  };
  const morning: Mood = {
    ...gold,
    sunDir: [0.66, 0.86, -0.22], sun: rgb(1.0, 0.82, 0.66), sunPower: 5.6,
    sky: rgb(0.38, 0.50, 1.0), bounce: rgb(0.44, 0.30, 0.30), skyPower: 0.92,
    envTint: rgb(0.92, 0.94, 1.06),
    backdrop: rgb(0.46, 0.42, 0.58), deep: rgb(0.150, 0.150, 0.270), pale: rgb(0.68, 0.60, 0.76), warm: rgb(0.98, 0.68, 0.56), haze: rgb(0.42, 0.35, 0.42),
    through: rgb(1.15, 0.84, 0.54), rim: rgb(0.98, 0.86, 0.82), airlit: rgb(0.92, 0.86, 0.90),
    lampPower: 22, lanternPower: 1.2, fog: rgb(0.58, 0.50, 0.58),
    glimmer: { mote: rgb(1.0, 0.78, 0.56), shaft: rgb(0.95, 0.62, 0.42), lamp: gold.glimmer.lamp },
  };
  return {
    day: [
      { name: 'golden', mood: gold, hold: 13, turn: 2 },
      { name: 'dusk', mood: dusk, hold: 2, turn: 1.5 },
      { name: 'night', mood: night, hold: 4, turn: 1.5 },
      { name: 'dawn', mood: morning, hold: 1.5, turn: 1.5 },
    ],
    // never rain: only the wind that made the place
    weather: { gust: { every: 4, last: 1 } },
  };
};
