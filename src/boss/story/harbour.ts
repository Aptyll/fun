import * as THREE from 'three';
import { lay } from '../../scenes/poses';
import type { Script } from '../../scenes/stage';
import { swell } from '../../scenes/track';
import type { Harbourmaster } from '../harbour/harbour';
import { LINES, NAME, PLACE } from '../harbour/tuning';
import { ahead, lookAt, no, standBefore, walkTo } from './hero';

const { home, rested } = PLACE;
/** Where the hero stops before it, out of reach. */
const HERE = ahead(home, 6.6), MID = ahead(home, 1), FACING = home.heading + Math.PI;
// seconds: it looks up, the hero answers, it remembers, it is on its feet and wakes for the fight
const LOOKS = 6.6, ANSWER = 11.0, SINKS = 13.1, RISES = 17.3, WAKES = 20.4;

/** The first meeting. It calls the roll of its ships in its sleep, and hopes the hero has news of the one that is gone. */
export const meeting = (b: Harbourmaster): Script => ({ hero }) => {
  const part = standBefore(hero, HERE, FACING, ANSWER, ANSWER, WAKES);
  b.meet();
  return {
    length: 23.3, quiet: 1.5, away: [0, 2.6], home: [21.7, 23.2], steer: part.steer,
    lines: [
      { t: 2.9, for: 3.6, text: LINES.meet.roll, who: NAME },
      { t: 7.5, for: 3.3, text: LINES.meet.who, who: NAME },
      { t: 13.3, for: 3.8, text: LINES.meet.lost, who: NAME },
      { t: RISES + 0.2, for: 2.8, text: LINES.meet.now, who: NAME },
    ],
    card: { t: WAKES + 0.6, for: 1.9, name: NAME, under: LINES.under },
    shots: [
      { t: 0, v: { x: MID.x, y: 2.0, z: MID.z, zoom: 0.55, pitch: 16, yaw: 30 } },
      { t: LOOKS, v: { x: MID.x, y: 2.1, z: MID.z, zoom: 0.4, pitch: 10, yaw: 38 } },
      { t: ANSWER - 0.05, v: { x: MID.x, y: 2.3, z: MID.z, zoom: 0.36, pitch: 8, yaw: 42 } },
      { t: ANSWER, cut: true, v: { x: HERE.x, y: 1.35, z: HERE.z, zoom: 0.21, pitch: 9, yaw: -55 } },
      { t: SINKS - 0.05, v: { x: HERE.x, y: 1.4, z: HERE.z, zoom: 0.19, pitch: 8, yaw: -50 } },
      { t: SINKS, cut: true, v: { x: home.x + 0.8, y: 2.1, z: home.z + 0.3, zoom: 0.33, pitch: 8, yaw: 34 } },
      { t: RISES - 0.05, v: { x: home.x + 0.8, y: 2.0, z: home.z + 0.3, zoom: 0.29, pitch: 7, yaw: 38 } },
      { t: RISES, cut: true, v: { x: MID.x + 1.4, y: 2.2, z: MID.z, zoom: 0.5, pitch: 10, yaw: 48 } },
      { t: 21.7, v: { x: MID.x + 1.4, y: 2.3, z: MID.z, zoom: 0.48, pitch: 9, yaw: 51 } },
    ],
    cues: [[WAKES, () => b.wake(true)]],
    frame: part.frame,
    end() {
      hero.staged = null;
      if (b.state === 'meet') b.wake();
    },
  };
};

/** Once it is beaten. It walks to its mooring and lays the anchor down. How long that takes depends on where the fight ended. */
export const parting = (b: Harbourmaster): Script => ({ hero }) => {
  const steer = new THREE.Vector3(), from = b.pos.clone(), walk = 3.0 + Math.hypot(from.x - rested.x, from.z - rested.z) / 2.3 + 1.2, laid = walk + 4.2, over = laid + 6.4;
  /** Where the hero watches it settle. */
  const sees = { x: rested.x + 3.3, z: rested.z + 4.4 };
  return {
    length: over + 2, quiet: 2.5, away: [0, 1.6], home: [over, over + 1.9], steer,
    lines: [{ t: 1.2, for: 3.6, text: LINES.calm, who: NAME }, { t: walk + 0.6, for: 4.4, text: LINES.wick, who: NAME }, { t: laid + 1.6, for: 3.6, text: LINES.end, who: NAME }],
    shots: [
      { t: 0, v: { x: from.x, y: 1.9, z: from.z, zoom: 0.44, pitch: 14, yaw: 16 } },
      { t: 3.4, v: { x: from.x, y: 1.9, z: from.z, zoom: 0.4, pitch: 12, yaw: 10 } },
      { t: Math.max(walk - 1, 5), v: { x: rested.x + 0.4, y: 1.9, z: rested.z + 1, zoom: 0.46, pitch: 13, yaw: 14 } },
      { t: over, v: { x: rested.x + 0.4, y: 2.1, z: rested.z + 1, zoom: 0.4, pitch: 9, yaw: 20 } },
    ],
    cues: [[walk + 1.6, () => b.handOver()]],
    frame(t) {
      if (t < 3 || walkTo(hero, sees, steer)) { steer.set(0, 0, 0); lookAt(hero, b.pos); }
      hero.staged = lay(no, 0, swell(walk - 1, walk, over - 1, over, t));
    },
    end() { hero.staged = null; b.give?.(); },
  };
};
