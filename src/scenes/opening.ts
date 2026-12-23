import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import { U } from '../render/material';
import { fullMood, mixMood } from '../sky/blend';
import { OPENING } from '../story/lines';
import { lampHead } from '../world/dress';
import { drop, Streams } from './lights';
import { ASLEEP, hold, lay, wake } from './poses';
import type { Script } from './stage';
import { ramp, swell } from './track';

/** Where the hero wakes: beside the last lamp, at the edge of the clearing. */
const BED = { x: 0.2, z: -1.95, heading: 0.5 };
/** Where play begins: a few steps on, with the road west ahead. The first ambush wakes 5.2 m from (-9.4, 2.6), so not further. */
const START = { x: -2.7, z: 0.15, heading: -1.3 };
const GONE = [5.4, 5.9, 6.4, 7.1, 7.8, 8.7, 9.6, 9.9, 10.5, 11.5, 12.4], LAST = 14.0, EYES = 16.3, UP = 16.9, CATCH = 20.1; // seconds: each lamp goes out, west to east, then the last one, the eyes open, the hero gets up, the lamp catches
/** A few embers drift from the hero down the road, over the first ambush, so that the eye goes west and not to the bright teleporter. */
const AWAY = new THREE.Vector3(-15, 0.9, 4.4), BLOW = [20.8, 22.6], FAINT = new THREE.Color(0.75, 0.27, 0.05);
const EMBER = new THREE.Color(1.0, 0.5, 0.13);

/** The road at night with every lamp burning; the mist comes and they go out one by one; one ember is left, and wakes. */
export const opening: Script = ({ world, hero, pipe, fx, company }) => {
  const { map, sky, lit } = world, posts = [...map.lamps, ...(map.lanterns ?? [])], last = posts.length - 1, head = lampHead(posts[last], map.lampReach);
  // west to east, each with the moment it goes out
  const order = posts.map((p, i) => ({ i, x: p[0] })).filter((p) => p.i !== last).sort((a, b) => a.x - b.x).map((p, n, all) => ({ ...p, t: GONE[Math.round((n * (GONE.length - 1)) / (all.length - 1))] }));
  const night = fullMood(sky.mood('night')), streams = new Streams(pipe), chest = new THREE.Vector3(), steer = new THREE.Vector3(), before = lit.map((l) => l.value);
  fx.add(streams.mesh);
  hero.place(BED.x, BED.z, BED.heading);
  hero.staged = hold(ASLEEP);
  hero.life = 0;
  world.sweep = true;
  let day = 0, mist = 0, alone = 0;
  sky.touch = (m, w) => {
    mixMood(m, night, fullMood(m), day);
    m.lampPower *= 1.15;
    w.fog = Math.max(w.fog * day, mist); w.rain *= day; w.wet *= day;
    m.sunPower *= 1 - 0.35 * mist;
    m.exposure *= 1 - 0.26 * alone;
  };
  const front = (t: number) => { let x = -90; order.forEach((p, n) => { const to = n + 1 < order.length ? (p.x + order[n + 1].x) / 2 : map.lastLight!; x += (to - x) * ramp(p.t, p.t + 0.35, t); }); return x; };
  /** A flame that gutters before it dies at `at`. */
  const dying = (t: number, at: number) => (t > at ? 0 : t < at - 0.7 ? 1 : 0.55 + 0.45 * Math.sin(t * 41) * Math.sin(t * 17));

  return {
    length: 25.5, home: [22.6, 25.4], steer,
    lines: [{ t: 1.2, for: 4.9, text: OPENING[0] }, { t: 7.0, for: 5.4, text: OPENING[1] }, { t: 15.0, for: 4.2, text: OPENING[2] }],
    shots: [
      { t: 0, v: { x: -35, y: 1.2, z: 1.2, zoom: 1.0, pitch: 37, yaw: -12 } },
      { t: 6.5, v: { x: -25, y: 1.2, z: 2.6, zoom: 0.92, pitch: 38, yaw: -8 } },
      { t: 12.4, v: { x: -5.5, y: 1.3, z: 0.2, zoom: 0.76, pitch: 31, yaw: 4 } },
      { t: 15.6, v: { x: 0.8, y: 1.2, z: -2.2, zoom: 0.36, pitch: 17, yaw: 15 } },
      { t: 19.0, v: { x: 1.0, y: 1.12, z: -2.1, zoom: 0.29, pitch: 14, yaw: 18 } },
      { t: 21.3, v: { x: 0.0, y: 1.2, z: -1.9, zoom: 0.46, pitch: 22, yaw: 8 } },
      { t: 23.6, v: { x: -8.2, y: 1.2, z: 1.4, zoom: 0.78, pitch: 34, yaw: 2 } },
    ],
    dark: (t) => 1 - ramp(0.1, 1.8, t),
    cues: [
      ...order.map((p): [number, () => void] => [p.t, () => sounds.play('puzzle.out', { gain: -7 })]), [LAST, () => sounds.play('puzzle.out', { gain: -2 })],
      [UP, () => sounds.play('rise', { gain: -4 })], [CATCH, () => { sounds.play('puzzle.lantern'); }],
    ],
    frame(t, dt, clock) {
      day = ramp(18.2, 23.6, t);
      alone = swell(LAST - 1.5, LAST + 0.4, UP + 1, CATCH, t);
      company(false, t > 17.6); // by then the picture is close on the hero, and Barnaby waits just outside it
      mist = 0.9 * ramp(5.5, 12, t) * (1 - ramp(17.5, 22.5, t));
      const back = ramp(20.6, 24, t); // with the day every lamp is as the quest has it again
      for (const p of order) lit[p.i].value = dying(t, p.t) + before[p.i] * back;
      const own = t < CATCH ? dying(t, LAST) : 1 + 1.7 * Math.exp(-(t - CATCH) * 2.6);
      lit[last].value = own;
      U.uLit.value.set(front(t), back * before[map.lamps.length], own);
      // the eyes open, close once, and stay open
      const eyes = ramp(EYES, EYES + 0.5, t) * (1 - 0.9 * ramp(EYES + 0.75, EYES + 0.87, t) * (1 - ramp(EYES + 0.93, EYES + 1.1, t)));
      hero.life = eyes * (0.7 + 0.3 * ramp(UP, UP + 2, t));
      hero.staged = t < UP ? hold(ASLEEP) : lay(wake, t - UP, 1 - ramp(wake.length - 0.2, wake.length + 0.6, t - UP));
      // then down to the road, facing the way on
      const dx = START.x - hero.pos.x, dz = START.z - hero.pos.z, far = Math.hypot(dx, dz);
      steer.set(dx, 0, dz).multiplyScalar(t > UP + wake.length + 0.3 && far > 0.1 ? Math.min(0.42, 0.12 + far * 0.4) / far : 0);
      hero.rig.point('chest', chest, 0, 0.1, 0.1);
      if (t > CATCH - 1.1 && t < CATCH) streams.pour(chest, head, dt, clock, 46, 0.6, EMBER, 0.3);
      if (t > BLOW[0] && t < BLOW[1]) streams.pour(chest, AWAY, dt, clock, 34, 2.2, FAINT, 0.7, 0.8);
    },
    end(skipped) {
      company(true, true);
      sky.touch = null;
      world.sweep = false;
      before.forEach((v, i) => { if (i !== last) lit[i].value = v; });
      lit[last].value = 1;
      hero.staged = null; hero.life = 1;
      if (skipped) hero.place(START.x, START.z, START.heading);
      drop(streams.mesh);
    },
  };
};
