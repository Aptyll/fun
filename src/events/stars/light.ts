import * as THREE from 'three';
import type { FullMood } from '../../sky/blend';

const rgb = (r: number, g: number, b: number) => new THREE.Color(r, g, b);

/**
 * Starlight: silver from above, violet in the shade, and a pale green shimmer on the sea of mist, so the drop looks like a second sky.
 * Less blue and much clearer than any map's night, and leaves keep some of their own warmth. The sun keeps its place, so no shadow swings.
 */
const COLOURS: Partial<Record<keyof FullMood, THREE.Color>> = {
  sun: rgb(0.40, 0.66, 1.0), sky: rgb(0.27, 0.22, 0.74), bounce: rgb(0.10, 0.17, 0.24), envTint: rgb(0.32, 0.50, 0.95),
  backdrop: rgb(0.10, 0.12, 0.23), deep: rgb(0.040, 0.036, 0.110), pale: rgb(0.225, 0.325, 0.430), warm: rgb(0.36, 0.24, 0.60), haze: rgb(0.060, 0.070, 0.160), fog: rgb(0.14, 0.18, 0.28),
  shadowTint: rgb(0.0014, 0.0012, 0.0095), lightTint: rgb(0.92, 1.0, 1.08),
  through: rgb(0.17, 0.20, 0.34), rim: rgb(0.50, 0.64, 1.0), edge: rgb(3.3, 4.0, 5.4), edgeBack: rgb(0.62, 0.50, 1.6), airlit: rgb(0.28, 0.32, 0.50),
};
const POWERS: Partial<Record<keyof FullMood, number>> = { sunPower: 3.0, skyPower: 0.5, envPower: 0.3, exposure: 0.66 };
const EMBER = rgb(0.36, 0.26, 0.26), MOTE = rgb(0.55, 0.85, 0.95);

/** Turns the light towards starlight by `k`, 0 to 1, whatever hour it is. Changes `m` in place. */
export function starlit(m: FullMood, k: number) {
  if (k <= 0) return;
  for (const n in COLOURS) (m[n as keyof FullMood] as THREE.Color).lerp(COLOURS[n as keyof FullMood]!, k);
  for (const n in POWERS) (m as unknown as Record<string, number>)[n] += (POWERS[n as keyof FullMood]! - (m[n as keyof FullMood] as number)) * k;
  // lamps come up as they do at dusk, and never go down
  m.lampPower = Math.max(m.lampPower, m.lampPower + (40 - m.lampPower) * k);
  m.lanternPower = Math.max(m.lanternPower, m.lanternPower + (4.5 - m.lanternPower) * k);
  m.ember.lerp(EMBER, k);
  m.glimmer.shaft.multiplyScalar(1 - k);
  m.glimmer.mote.lerp(MOTE, k);
}
