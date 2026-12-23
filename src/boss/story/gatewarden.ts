import * as THREE from 'three';
import { GAZE, lay } from '../../scenes/poses';
import type { Script } from '../../scenes/stage';
import { ramp, swell } from '../../scenes/track';
import { clip } from '../../hero/pose';
import type { Gatewarden } from '../gatewarden';
import { LINES, NAME, PLACE } from '../tuning';

const { home, gate, rested } = PLACE;
/** Between the open gate and the machine beside it. */
const BETWEEN = { x: (gate.x + rested.x) / 2, z: (gate.z + rested.z) / 2 };
/** Where the hero stops before it, out of reach. */
const HERE = { x: home.x + 6.1, z: home.z - 0.3 };
const FACING = Math.atan2(home.x - HERE.x, home.z - HERE.z);
/** Where the hero watches the gate open. */
const SEES = { x: gate.x + 3.6, z: gate.z + 0.2 };
// seconds: it hears the hero, the hero answers, its hope goes, it is on its feet and wakes for the fight
const HEARS = 7.4, ANSWER = 11.9, SINKS = 14.0, WAKES = 23.2;

/** The hero never speaks. A slow shake of the head: no. */
const no = clip('no', GAZE, [
  [0, {}], [0.45, { head: [-0.2, 0.06, 0] }], [0.8, { head: [-0.16, 0.42, 0] }], [1.2, { head: [-0.14, -0.4, 0] }], [1.6, { head: [-0.12, 0.2, 0] }], [2.1, { head: [-0.02, 0, 0] }],
]);

/** The first meeting. It counts in its sleep, takes the hero's light for its master, and stands up when it is not. */
export const meeting = (b: Gatewarden): Script => ({ hero }) => {
  const steer = new THREE.Vector3();
  let placed = false;
  b.meet();
  return {
    length: 26.2, quiet: 1.5, away: [0, 2.6], home: [24.6, 26.1], steer,
    lines: [
      { t: 3.0, for: 4.2, text: LINES.meet.count, who: NAME },
      { t: 8.4, for: 3.3, text: LINES.meet.hope, who: NAME },
      { t: 14.5, for: 2.6, text: LINES.meet.no, who: NAME },
      { t: 17.4, for: 3.9, text: LINES.meet.order, who: NAME },
      { t: 21.5, for: 1.9, text: LINES.meet.stand, who: NAME },
    ],
    card: { t: WAKES + 0.67, for: 1.9, name: NAME, under: LINES.under },
    shots: [
      { t: 0, v: { x: home.x + 1.2, y: 1.9, z: home.z, zoom: 0.5, pitch: 16, yaw: 52 } },
      { t: 7.2, v: { x: home.x + 0.5, y: 2.0, z: home.z, zoom: 0.33, pitch: 9, yaw: 60 } },
      { t: ANSWER - 0.1, v: { x: home.x + 0.7, y: 2.3, z: home.z, zoom: 0.29, pitch: 6, yaw: 64 } },
      { t: ANSWER, cut: true, v: { x: HERE.x, y: 1.35, z: HERE.z, zoom: 0.21, pitch: 9, yaw: -48 } },
      { t: SINKS - 0.05, v: { x: HERE.x, y: 1.4, z: HERE.z, zoom: 0.19, pitch: 8, yaw: -44 } },
      { t: SINKS, cut: true, v: { x: home.x + 0.6, y: 2.2, z: home.z, zoom: 0.31, pitch: 8, yaw: 40 } },
      { t: 17.2, v: { x: home.x + 0.6, y: 2.2, z: home.z, zoom: 0.32, pitch: 8, yaw: 46 } },
      { t: 21.2, v: { x: home.x + 2.6, y: 2.2, z: home.z, zoom: 0.38, pitch: 11, yaw: 57 } },
      { t: WAKES + 1, v: { x: home.x + 2.6, y: 2.4, z: home.z, zoom: 0.38, pitch: 9, yaw: 61 } },
    ],
    cues: [[WAKES, () => b.wake(true)]],
    frame(t) {
      const dx = HERE.x - hero.pos.x, dz = HERE.z - hero.pos.z, far = Math.hypot(dx, dz);
      steer.set(dx, 0, dz).multiplyScalar(far > 0.1 && t < ANSWER - 0.5 ? Math.min(0.45, 0.12 + far * 0.4) / far : 0);
      if (!placed && t > ANSWER - 0.5) { placed = true; if (far > 0.4) hero.place(HERE.x, HERE.z, FACING); else hero.heading = FACING; } // whoever struck from afar has a longer way, out of the picture
      hero.staged = t > ANSWER - 0.5 && t < WAKES ? lay(no, t - ANSWER, ramp(ANSWER - 0.5, ANSWER, t) * (1 - ramp(WAKES - 1, WAKES, t))) : null;
      b.heart.hope = swell(HEARS + 0.3, HEARS + 1.8, SINKS + 0.2, SINKS + 1.8, t);
      b.heart.power = 0.55 + 2.2 * ramp(HEARS, HEARS + 0.5, t) - 1.7 * swell(SINKS + 0.6, SINKS + 1.8, 20.5, 22, t);
    },
    end() {
      hero.staged = null;
      if (b.state === 'meet') b.wake();
    },
  };
};

/** Once it is beaten. It asks, the hero comes close, and it builds the gate again and opens it. The building itself is the boss's own work, so it goes on if this is skipped. */
export const parting = (b: Gatewarden): Script => ({ hero }) => {
  const steer = new THREE.Vector3(), from = b.pos.clone(), side = Math.sin(b.heading) >= 0 ? 1 : -1;
  return {
    length: 22.5, quiet: 2.5, away: [0, 1.6], home: [20.4, 22.4], steer,
    lines: [
      { t: 1.6, for: 2.4, text: LINES.calm, who: NAME },
      { t: 5.2, for: 2.6, text: LINES.build[0], who: NAME },
      { t: 8.3, for: 2.9, text: LINES.build[1], who: NAME },
      { t: 11.7, for: 4.5, text: LINES.wick, who: NAME },
      { t: 17.0, for: 3.2, text: LINES.end, who: NAME },
    ],
    shots: [
      { t: 0, v: { x: from.x, y: 1.8, z: from.z, zoom: 0.42, pitch: 14, yaw: 38 * side } },
      { t: 3.55, v: { x: from.x, y: 1.8, z: from.z, zoom: 0.36, pitch: 11, yaw: 30 * side } },
      { t: 3.6, cut: true, v: { x: BETWEEN.x + 0.6, y: 2.1, z: BETWEEN.z, zoom: 0.52, pitch: 17, yaw: 36 } },
      { t: 11.2, v: { x: BETWEEN.x + 0.3, y: 2.3, z: BETWEEN.z, zoom: 0.45, pitch: 12, yaw: 44 } },
      { t: 20.4, v: { x: BETWEEN.x, y: 2.35, z: BETWEEN.z, zoom: 0.43, pitch: 11, yaw: 47 } },
    ],
    cues: [[12.4, () => b.handOver()]],
    frame(t) {
      const early = t < 4.4 || (t > 11.4 && t < 16.4), to = early ? b.pos : SEES, x = to.x - hero.pos.x, z = to.z - hero.pos.z, far = Math.hypot(x, z), stop = early ? 2.9 : 0.15;
      steer.set(x, 0, z).multiplyScalar(t > 0.8 && (t < 11.4 || !early) && far > stop ? Math.min(0.45, 0.12 + (far - stop) * 0.4) / far : 0);
      const dx = (early ? b.pos.x : gate.x) - hero.pos.x, dz = (early ? b.pos.z : gate.z) - hero.pos.z;
      if (steer.lengthSq() === 0) { const to = Math.atan2(dx, dz); hero.heading += THREE.MathUtils.clamp(Math.atan2(Math.sin(to - hero.heading), Math.cos(to - hero.heading)), -0.04, 0.04); }
      hero.staged = lay(no, 0, swell(1.2, 2.2, 19.5, 20.5, t));
    },
    end() { hero.staged = null; b.give?.(); },
  };
};
