import * as THREE from 'three';
import { clip } from '../../hero/pose';
import type { Hero } from '../../hero/hero';
import { GAZE, lay } from '../../scenes/poses';
import { ramp } from '../../scenes/track';

/** The hero never speaks. A slow shake of the head: no. */
export const no = clip('no', GAZE, [
  [0, {}], [0.45, { head: [-0.2, 0.06, 0] }], [0.8, { head: [-0.16, 0.42, 0] }], [1.2, { head: [-0.14, -0.4, 0] }], [1.6, { head: [-0.12, 0.2, 0] }], [2.1, { head: [-0.02, 0, 0] }],
]);

/** A place `d` metres in front of a boss at its post. */
export const ahead = (home: { x: number; z: number; heading: number }, d: number) => ({ x: home.x + Math.sin(home.heading) * d, z: home.z + Math.cos(home.heading) * d });

/** The hero's part in a first meeting: walks up to `here`, looks up from `seen` on, shakes their head at `answer`, and stands ready again at `until`. */
export function standBefore(hero: Hero, here: { x: number; z: number }, facing: number, seen: number, answer: number, until: number) {
  const steer = new THREE.Vector3();
  let placed = false;
  return {
    steer,
    frame(t: number) {
      const dx = here.x - hero.pos.x, dz = here.z - hero.pos.z, far = Math.hypot(dx, dz), looks = t > seen - 0.5;
      steer.set(dx, 0, dz).multiplyScalar(far > 0.1 && !looks ? Math.min(0.45, 0.12 + far * 0.4) / far : 0);
      if (!placed && looks) { placed = true; if (far > 0.4) hero.place(here.x, here.z, facing); else hero.heading = facing; } // whoever struck from afar has a longer way, out of the picture
      hero.staged = looks && t < until ? lay(no, Math.max(0, t - answer), ramp(seen - 0.5, seen, t) * (1 - ramp(until - 1, until, t))) : null;
    },
  };
}

/** The hero turns to look at a place, a little each frame. */
export function lookAt(hero: Hero, at: { x: number; z: number }) {
  const off = Math.atan2(at.x - hero.pos.x, at.z - hero.pos.z) - hero.heading;
  hero.heading += THREE.MathUtils.clamp(Math.atan2(Math.sin(off), Math.cos(off)), -0.04, 0.04);
}

/** Walks the hero to a place and stops there. Writes into `steer`; true once there. */
export function walkTo(hero: Hero, to: { x: number; z: number }, steer: THREE.Vector3, stop = 0.15) {
  const x = to.x - hero.pos.x, z = to.z - hero.pos.z, far = Math.hypot(x, z);
  steer.set(x, 0, z).multiplyScalar(far > stop ? Math.min(0.5, 0.12 + (far - stop) * 0.4) / far : 0);
  return far <= stop;
}
