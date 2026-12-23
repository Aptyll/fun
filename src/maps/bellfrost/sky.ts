import * as THREE from 'three';
import type { SkyPlan } from '../../sky/sky';
import type { Mood } from '../map';

const rgb = (r: number, g: number, b: number) => new THREE.Color(r, g, b);

/**
 * Bellfrost's day. First light is what the pass is known for and lasts longest. Then a short hard-blue noon, a rose dusk that sets the
 * snow alight, and a night the northern lights belong to: they are never seen directly, only in the ice, the mist and the green on the drifts.
 */
export const frostSky = (dawn: Mood): SkyPlan => {
  const day: Mood = {
    ...dawn,
    sunDir: [-0.52, 1.0, -0.30], sun: rgb(1.0, 0.86, 0.66), sunPower: 6.4,
    sky: rgb(0.24, 0.44, 1.0), bounce: rgb(0.28, 0.38, 0.62), skyPower: 1.0,
    envTint: rgb(1.0, 1.1, 1.15),
    backdrop: rgb(0.36, 0.48, 0.66), deep: rgb(0.105, 0.165, 0.310), pale: rgb(0.56, 0.68, 0.90), warm: rgb(0.86, 0.82, 0.86), haze: rgb(0.26, 0.36, 0.52),
    lightTint: rgb(1.01, 1.0, 0.99), exposure: 0.54,
    lampPower: 20, lanternPower: 0.6,
    glimmer: { mote: rgb(0.85, 0.90, 1.0), shaft: rgb(0.75, 0.66, 0.52), lamp: dawn.glimmer.lamp },
  };
  const dusk: Mood = {
    ...dawn,
    sunDir: [0.74, 0.74, -0.30], sun: rgb(1.0, 0.42, 0.30), sunPower: 5.8,
    sky: rgb(0.30, 0.28, 0.92), bounce: rgb(0.34, 0.20, 0.44), skyPower: 0.78,
    envTint: rgb(1.0, 0.72, 0.95),
    backdrop: rgb(0.36, 0.26, 0.44), deep: rgb(0.095, 0.070, 0.190), pale: rgb(0.50, 0.36, 0.62), warm: rgb(0.98, 0.46, 0.42), haze: rgb(0.27, 0.18, 0.34),
    shadowTint: rgb(0.0028, 0.0010, 0.0090), lightTint: rgb(1.05, 0.97, 0.95),
    through: rgb(1.1, 0.5, 0.35), rim: rgb(1.0, 0.72, 0.86),
    edge: rgb(5.2, 2.7, 2.0), edgeBack: rgb(0.65, 0.60, 1.6), airlit: rgb(0.95, 0.72, 0.80),
    lampPower: 36, lanternPower: 3.7, ember: rgb(0.28, 0.12, 0.05), fog: rgb(0.42, 0.30, 0.50),
    glimmer: { mote: rgb(1.0, 0.66, 0.66), shaft: rgb(1.0, 0.38, 0.28), lamp: rgb(1.0, 0.45, 0.14) },
  };
  const night: Mood = {
    ...dawn,
    sunDir: [-0.50, 0.95, -0.34], sun: rgb(0.40, 0.62, 1.0), sunPower: 2.5,
    sky: rgb(0.10, 0.30, 0.66), bounce: rgb(0.05, 0.16, 0.22), skyPower: 0.44,
    envTint: rgb(0.24, 0.52, 0.72), envPower: 0.30,
    backdrop: rgb(0.050, 0.105, 0.170), deep: rgb(0.016, 0.034, 0.075), pale: rgb(0.100, 0.175, 0.290), warm: rgb(0.10, 0.42, 0.34), haze: rgb(0.030, 0.065, 0.125),
    shadowTint: rgb(0.0004, 0.0022, 0.0080), lightTint: rgb(0.98, 1.01, 1.02), exposure: 0.64,
    through: rgb(0.08, 0.14, 0.22), rim: rgb(0.34, 0.58, 0.92),
    edge: rgb(2.4, 3.5, 5.2), edgeBack: rgb(0.35, 0.80, 1.1), airlit: rgb(0.22, 0.32, 0.44),
    lampPower: 46, lanternPower: 6.8, ember: rgb(0.80, 0.34, 0.12), fog: rgb(0.08, 0.15, 0.22),
    glimmer: { mote: rgb(0.40, 0.75, 0.85), shaft: rgb(0.05, 0.10, 0.17), lamp: rgb(1.15, 0.52, 0.16) },
  };
  return {
    day: [
      { name: 'dawn', mood: dawn, hold: 13, turn: 2 },
      { name: 'day', mood: day, hold: 3, turn: 2 },
      { name: 'dusk', mood: dusk, hold: 2, turn: 1.5 },
      { name: 'night', mood: night, hold: 4, turn: 2 },
    ],
    // no rain in the snow: wind that lifts the powder, and fog in the dim hours
    weather: { gust: { every: 5, last: 1 }, fog: { every: 7, last: 2.5, power: 0.7, during: ['dusk', 'night'] } },
  };
};
