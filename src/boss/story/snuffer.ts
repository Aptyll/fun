import type { Script } from '../../scenes/stage';
import type { Snuffer } from '../snuffer/snuffer';
import { LINES, NAME, PLACE } from '../snuffer/tuning';
import { ahead, standBefore } from './hero';

const { home } = PLACE, WHO = 'Tallow';
/** Where the hero stops before it, out of reach. */
const HERE = ahead(home, 7), MID = ahead(home, 1), FACING = home.heading + Math.PI;
// seconds: it lifts its hood, the hero is seen, Tallow asks, the hero refuses, it wakes for the fight
const LIFTS = 7.0, SEEN = 11.4, ASKS = 21.8, REFUSES = 24.6, ANSWERS = 26.6, WAKES = 29.0;

/** The first meeting. Tallow whispers to the light under the hood, says why he took it, and asks for the hero's. */
export const meeting = (b: Snuffer): Script => ({ hero }) => {
  const part = standBefore(hero, HERE, FACING, SEEN, REFUSES, WAKES);
  b.meet();
  return {
    length: 31.7, quiet: 1.5, away: [0, 2.6], home: [30.1, 31.6], steer: part.steer,
    lines: [
      { t: 3.0, for: 3.6, text: LINES.meet.hush, who: WHO },
      { t: 8.0, for: 3.2, text: LINES.meet.who, who: WHO },
      { t: 13.2, for: 4.4, text: LINES.meet.dark, who: WHO },
      { t: 17.9, for: 3.8, text: LINES.meet.took, who: WHO },
      { t: ASKS + 0.1, for: 2.6, text: LINES.meet.give, who: WHO },
      { t: ANSWERS + 0.1, for: 2.3, text: LINES.meet.take, who: WHO },
    ],
    card: { t: WAKES + 0.4, for: 2.0, name: NAME, under: LINES.under },
    shots: [
      { t: 0, v: { x: MID.x, y: 2.8, z: MID.z, zoom: 0.62, pitch: 15, yaw: 14 } },
      { t: LIFTS, v: { x: MID.x, y: 3.0, z: MID.z, zoom: 0.46, pitch: 9, yaw: 24 } },
      { t: SEEN - 0.05, v: { x: MID.x, y: 3.1, z: MID.z, zoom: 0.4, pitch: 7, yaw: 28 } },
      { t: SEEN, cut: true, v: { x: HERE.x, y: 1.35, z: HERE.z, zoom: 0.22, pitch: 9, yaw: -70 } },
      { t: 13.05, v: { x: HERE.x, y: 1.4, z: HERE.z, zoom: 0.2, pitch: 8, yaw: -66 } },
      { t: 13.1, cut: true, v: { x: home.x + 1.0, y: 3.1, z: home.z, zoom: 0.32, pitch: 6, yaw: 36 } },
      { t: 17.6, v: { x: home.x + 1.7, y: 3.0, z: home.z, zoom: 0.23, pitch: 5, yaw: 32 } },
      { t: ASKS - 0.6, v: { x: MID.x + 1, y: 3.1, z: MID.z, zoom: 0.62, pitch: 8, yaw: 30 } },
      { t: REFUSES - 0.05, v: { x: MID.x + 1, y: 2.9, z: MID.z, zoom: 0.52, pitch: 8, yaw: 34 } },
      { t: REFUSES, cut: true, v: { x: HERE.x, y: 1.4, z: HERE.z, zoom: 0.19, pitch: 8, yaw: -66 } },
      { t: ANSWERS - 0.05, v: { x: HERE.x, y: 1.42, z: HERE.z, zoom: 0.18, pitch: 8, yaw: -62 } },
      { t: ANSWERS, cut: true, v: { x: MID.x + 1, y: 2.9, z: MID.z, zoom: 0.58, pitch: 8, yaw: 34 } },
      { t: 30.1, v: { x: MID.x + 1, y: 2.9, z: MID.z, zoom: 0.6, pitch: 10, yaw: 34 } },
    ],
    cues: [[WAKES, () => b.wake(true)]],
    frame: part.frame,
    end() {
      hero.staged = null;
      if (b.state === 'meet') b.wake();
    },
  };
};
