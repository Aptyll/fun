import * as THREE from 'three';
import { lay } from '../../scenes/poses';
import type { Script } from '../../scenes/stage';
import { swell } from '../../scenes/track';
import type { Heron } from '../heron/heron';
import { LINES, NAME, PLACE } from '../heron/tuning';
import { ahead, lookAt, no, standBefore, walkTo } from './hero';

const { home, rested } = PLACE;
/** Where the hero stops before it, out of reach. */
const HERE = ahead(home, 6.4), MID = ahead(home, 1), FACING = home.heading + Math.PI;
/** Where the hero watches it pour. */
const SEES = ahead(rested, 5.6);
// seconds: it opens an eye, the hero answers, it remembers, it rears up and wakes for the fight
const LOOKS = 6.4, ANSWER = 11.0, SADDENS = 13.0, REARS = 17.5, WAKES = 20.7;

/** The first meeting. It talks of water in its sleep, asks whether the hero is thirsty too, and says why it never pours. */
export const meeting = (b: Heron): Script => ({ hero }) => {
  const part = standBefore(hero, HERE, FACING, ANSWER, ANSWER, WAKES);
  b.meet();
  return {
    length: 23.6, quiet: 1.5, away: [0, 2.6], home: [22.0, 23.5], steer: part.steer,
    lines: [
      { t: 3.0, for: 2.8, text: LINES.meet.save, who: NAME },
      { t: 7.4, for: 3.4, text: LINES.meet.who, who: NAME },
      { t: SADDENS + 0.2, for: 4.0, text: LINES.meet.why, who: NAME },
      { t: REARS + 0.2, for: 2.9, text: LINES.meet.now, who: NAME },
    ],
    card: { t: WAKES + 0.6, for: 1.9, name: NAME, under: LINES.under },
    shots: [
      { t: 0, v: { x: MID.x, y: 2.6, z: MID.z, zoom: 0.6, pitch: 15, yaw: 12 } },
      { t: LOOKS, v: { x: MID.x, y: 3.0, z: MID.z, zoom: 0.46, pitch: 9, yaw: 18 } },
      { t: ANSWER - 0.05, v: { x: MID.x + 0.4, y: 3.1, z: MID.z + 0.4, zoom: 0.36, pitch: 7, yaw: 22 } },
      { t: ANSWER, cut: true, v: { x: HERE.x, y: 1.35, z: HERE.z, zoom: 0.21, pitch: 9, yaw: -75 } },
      { t: SADDENS - 0.05, v: { x: HERE.x, y: 1.4, z: HERE.z, zoom: 0.19, pitch: 8, yaw: -70 } },
      { t: SADDENS, cut: true, v: { x: MID.x, y: 3.5, z: MID.z, zoom: 0.36, pitch: 6, yaw: 6 } },
      { t: REARS - 0.05, v: { x: MID.x, y: 3.4, z: MID.z, zoom: 0.33, pitch: 5, yaw: 12 } },
      { t: REARS, cut: true, v: { x: MID.x + 1, y: 2.8, z: MID.z + 1, zoom: 0.6, pitch: 9, yaw: 24 } },
      { t: 22.0, v: { x: MID.x + 1, y: 2.9, z: MID.z + 1, zoom: 0.57, pitch: 8, yaw: 28 } },
    ],
    cues: [[WAKES, () => b.wake(true)]],
    frame: part.frame,
    end() {
      hero.staged = null;
      if (b.state === 'meet') b.wake();
    },
  };
};

/** Once it is beaten. It wades into the last pool and pours, and the court flowers. How long that takes depends on where the fight ended. */
export const parting = (b: Heron): Script => ({ hero }) => {
  const steer = new THREE.Vector3(), from = b.pos.clone(), walk = 3.0 + Math.hypot(from.x - rested.x, from.z - rested.z) / 2.0 + 1.2, pours = walk + 2.2, over = pours + 9.4;
  return {
    length: over + 2, quiet: 2.5, away: [0, 1.6], home: [over, over + 1.9], steer,
    lines: [{ t: 1.6, for: 3.2, text: LINES.calm, who: NAME }, { t: pours + 1.0, for: 3.4, text: LINES.end, who: NAME }, { t: pours + 4.9, for: 4.2, text: LINES.wick, who: NAME }],
    shots: [
      { t: 0, v: { x: from.x, y: 2.4, z: from.z, zoom: 0.5, pitch: 14, yaw: 12 } },
      { t: 3.4, v: { x: from.x, y: 2.4, z: from.z, zoom: 0.46, pitch: 12, yaw: 8 } },
      { t: Math.max(walk - 0.5, 5), v: { x: rested.x, y: 2.6, z: rested.z + 1.4, zoom: 0.54, pitch: 13, yaw: 6 } },
      { t: pours + 3, v: { x: rested.x, y: 2.5, z: rested.z + 1.8, zoom: 0.56, pitch: 13, yaw: 12 } },
      { t: over, v: { x: rested.x, y: 2.7, z: rested.z + 1.6, zoom: 0.46, pitch: 9, yaw: 18 } },
    ],
    cues: [[pours + 5.4, () => b.handOver()]],
    frame(t) {
      if (t < 3 || walkTo(hero, SEES, steer)) { steer.set(0, 0, 0); lookAt(hero, b.pos); }
      hero.staged = lay(no, 0, swell(walk - 1, walk, over - 1, over, t));
    },
    end() { hero.staged = null; b.give?.(); },
  };
};
