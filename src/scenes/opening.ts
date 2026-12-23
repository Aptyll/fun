import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import { U } from '../render/material';
import { fullMood, mixMood } from '../sky/blend';
import { OPENING } from '../story/lines';
import { wrap } from '../game/ease';
import { Hearth, hearthKit } from './hearth';
import { drop, Flame, Streams } from './lights';
import { ASLEEP, hold, lay, PALM, wake } from './poses';
import type { Script } from './stage';
import { ramp, swell } from './track';

/** Where the hero wakes: beside the last lamp, at the edge of the clearing. */
const BED = { x: 0.2, z: -1.95, heading: 0.5 };
/** Where play begins: a few steps on, with the road west ahead. The first ambush wakes 5.2 m from (-9.4, 2.6), so not further. */
const START = { x: -1.2, z: -0.3, heading: -1.3 };
/** Where Maren kneels down to the hero, and the way she leaves. */
const BY = { x: -0.95, z: -1.15 }, WAY = { x: -9, z: 3.0 };

// Seconds. The night: the lamps of three far villages go out one by one, then Hearthwick's, its windows, the lamps on the road, and the candle.
const OTHERS = [4.4, 5.3, 6.1], GREAT = 7.4, PARTS = [7.8, 8.05, 8.25, 8.5], ROAD = 8.9, CANDLE = 9.8;
// The morning: Maren gives, stands up and leaves; the hero's hand opens around the flame; the table again; back to the hero.
const MORNING = 10.9, GIVE = [11.9, 14.0], LEAVE = 14.5, EYES = 16.0, PALM_UP = [15.8, 16.9], KEEP = [19.2, 19.9], TABLE_AGAIN = 20.2, BACK = 25.4;

const EMBER = new THREE.Color(1.0, 0.5, 0.13), FIRE = new THREE.Color(1.0, 0.46, 0.15);
const rgb = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
const NIGHT = { low: rgb(0.115, 0.125, 0.27), high: rgb(0.018, 0.026, 0.085), mist: rgb(0.085, 0.095, 0.20) }, DAY = { low: rgb(1.02, 0.70, 0.56), high: rgb(0.44, 0.42, 0.66), mist: rgb(0.40, 0.36, 0.50) };

/**
 * One night, from a laid table at the end of the road: Hearthwick shines on its hill, and goes out. In the morning Maren shares her light with
 * the hero, who is nearly burnt out, and walks on. The table still stands there, and the village is dark. That is where the road leads.
 */
export const opening: Script = ({ world, hero, A, pipe, fx, scene, company }) => {
  const { map, sky, lit } = world, posts = [...map.lamps, ...(map.lanterns ?? [])], last = posts.length - 1, before = lit.map((l) => l.value);
  const night = fullMood(sky.mood('night')), dawn = fullMood(sky.mood('dawn')), streams = new Streams(pipe), flame = new Flame(pipe), candle = new Flame(pipe), hearth = hearthKit && new Hearth(hearthKit, A, pipe);
  const chest = new THREE.Vector3(), hand = new THREE.Vector3(), steer = new THREE.Vector3(), low = new THREE.Color(), high = new THREE.Color(), mist = new THREE.Color();
  fx.add(streams.mesh, flame.mesh, candle.mesh);
  if (hearth) { scene.add(hearth.solid); fx.add(hearth.glow); }
  hero.place(BED.x, BED.z, BED.heading);
  hero.staged = hold(ASLEEP);
  hero.life = 0;
  world.sweep = true;
  U.uThin.value = 0.2;
  U.uEyes.value.w = 1;
  let t0 = 0;
  sky.touch = (m, w) => {
    const day = fullMood(m), k = t0 < MORNING ? 0 : 1; // the night ends under black
    if (k) mixMood(m, dawn, day, ramp(MORNING, 17, t0)); else mixMood(m, night, day, 0);
    m.lampPower *= k ? 1 : 1.15;
    const thick = k ? 0.42 * (1 - ramp(MORNING + 1, 17, t0)) : 0.85 * ramp(6.5, 10, t0);
    w.fog = k ? Math.max(w.fog * ramp(BACK, BACK + 1, t0), thick) : thick;
    m.exposure *= 1 - 0.26 * swell(PALM_UP[0], PALM_UP[1], KEEP[0], KEEP[1], t0); // so that a small flame reads in daylight
    if (!k) { w.rain = 0; w.wet = 0; m.exposure *= 1 - 0.2 * ramp(GREAT, CANDLE, t0); }
  };
  /** A flame that gutters before it dies at `at`. */
  const dying = (t: number, at: number, long = 0.7) => (t > at ? 0 : t < at - long ? 1 : 0.55 + 0.45 * Math.sin(t * 41) * Math.sin(t * 17));
  const away = Math.atan2(WAY.x - BY.x, WAY.z - BY.z), down = Math.atan2(BED.x - BY.x, BED.z - BY.z);

  return {
    length: 28, home: [BACK + 0.6, 27.9], steer,
    lines: [{ t: 0.9, for: 4.3, text: OPENING[0] }, { t: 5.7, for: 4.7, text: OPENING[1] }, { t: 20.6, for: 5.0, text: OPENING[2] }],
    shots: [
      { t: 0, v: { x: -59.6, y: 1.1, z: 5.55, zoom: 0.232, pitch: 3.8, yaw: 86 } }, // nothing nearer than 4 m is drawn, so the view draws back and never in
      { t: 10.2, v: { x: -59.2, y: 1.12, z: 5.6, zoom: 0.238, pitch: 3.9, yaw: 87 } },
      { t: MORNING - 0.1, cut: true, v: { x: -0.35, y: 0.95, z: -1.75, zoom: 0.27, pitch: 13, yaw: 24 } },
      { t: 15.2, v: { x: -0.2, y: 1.0, z: -1.8, zoom: 0.25, pitch: 12, yaw: 20 } },
      { t: 17.4, v: { x: 0.25, y: 1.12, z: -1.85, zoom: 0.155, pitch: 9, yaw: 22 } },
      { t: 19.9, v: { x: 0.25, y: 1.14, z: -1.85, zoom: 0.148, pitch: 9, yaw: 23 } },
      { t: TABLE_AGAIN, cut: true, v: { x: -59.6, y: 1.1, z: 5.55, zoom: 0.232, pitch: 3.8, yaw: 86 } },
      { t: 25.0, v: { x: -60.6, y: 2.0, z: 4.8, zoom: 0.232, pitch: 1.5, yaw: 88 } },
      { t: BACK, cut: true, v: { x: -4.4, y: 1.2, z: 0.0, zoom: 0.56, pitch: 34, yaw: 20 } },
      { t: 27, v: { x: -5.8, y: 1.2, z: 0.6, zoom: 0.76, pitch: 39, yaw: 14 } },
    ],
    dark: (t) => Math.max(1 - ramp(0.1, 1.5, t), swell(CANDLE + 0.1, MORNING - 0.35, MORNING, MORNING + 0.9, t), swell(19.9, TABLE_AGAIN - 0.02, TABLE_AGAIN, 20.7, t), swell(24.95, BACK - 0.02, BACK, BACK + 0.45, t)),
    cues: [
      ...OTHERS.map((t): [number, () => void] => [t, () => sounds.play('puzzle.out', { gain: -14 })]), [GREAT, () => sounds.play('puzzle.out', { gain: -5 })], [CANDLE, () => sounds.play('puzzle.out', { gain: -8 })],
      [GIVE[0] + 0.6, () => sounds.play('puzzle.lantern', { gain: -7 })],
    ],
    frame(t, dt, clock) {
      t0 = t;
      const morning = t >= MORNING;
      company(false, t > BACK);
      world.wildlife.solid.visible = !morning || t > TABLE_AGAIN; // no rabbit runs through the close pictures
      // the night's lights
      const road = morning ? ramp(TABLE_AGAIN, TABLE_AGAIN + 0.1, t) : 1 - ramp(ROAD - 0.1, ROAD + 0.1, t);
      posts.forEach((_, i) => { lit[i].value = i === last ? (t > TABLE_AGAIN ? 1 : 0) : morning ? before[i] * road : road; });
      U.uLit.value.set(map.lastLight!, morning ? before[map.lamps.length] * road : road, morning ? road : 0);
      const wick = morning ? 0 : dying(t, CANDLE, 1.1);
      // what Maren has, and what she gives
      const given = ramp(GIVE[0], GIVE[1], t), carried = 1 - 0.62 * given;
      hero.rig.point('chest', chest, 0, 0.1, 0.16);
      if (hearth) {
        hearth.light(PARTS.map((p) => (morning ? 0 : dying(t, p, 0.4))), morning ? 0 : dying(t, GREAT, 1.2), morning ? 0 : dying(t, ROAD, 0.3), wick, morning ? carried : 0);
        const far = OTHERS.map((p) => (morning ? 0 : dying(t, p, 0.5)));
        hearth.horizon(far[0], far[1], far[2]);
        const gone = ramp(LEAVE, LEAVE + 1.1, t), walked = Math.max(0, t - LEAVE - 0.6) * 1.05, x = BY.x + Math.sin(away) * walked, z = BY.z + Math.cos(away) * walked;
        hearth.maren.visible = morning && t < TABLE_AGAIN;
        hearth.stand(x, z, down + wrap(away - down) * gone, walked * 1.75, ramp(LEAVE + 0.5, LEAVE + 1.2, t), 1 - ramp(LEAVE - 0.7, LEAVE + 0.5, t));
        const d = morning ? DAY : NIGHT;
        hearth.behind(low.copy(d.low), high.copy(d.high), morning ? 0 : 1);
        hearth.shroud(morning ? 0.95 : 0.12 + 0.83 * ramp(6.0, 9.8, t), mist.copy(d.mist));
        candle.set(hearth.wick, 0.075, 0.5 * wick);
        if (t > GIVE[0] && t < GIVE[1]) streams.pour(hearth.carried, chest, dt, clock, 60, 0.7, EMBER, 0.18, 0.1);
      }
      // the hero: a last glow, then a small flame of its own, held in the open hand and kept
      const eyes = ramp(EYES, EYES + 0.5, t) * (1 - 0.9 * ramp(EYES + 0.75, EYES + 0.87, t) * (1 - ramp(EYES + 0.93, EYES + 1.1, t))), shown = swell(PALM_UP[0], PALM_UP[1], KEEP[0], KEEP[1], t);
      hero.life = Math.max(eyes, 0.16 * given * (1 - ramp(EYES - 0.3, EYES, t)));
      const up = t - TABLE_AGAIN;
      hero.staged = up < 0 ? (out) => { hold(ASLEEP)(out); hold(PALM, ramp(EYES - 0.5, PALM_UP[1], t))(out); } : lay(wake, up + 1.4, 1 - ramp(2.0, 2.8, up));
      hero.rig.point('handL', hand, 0, 0.03, 0.03).y += 0.13;
      flame.set(hand, 0.24, 1.1 * shown);
      // one light moves through the scene: the candle, Maren's lantern, the flame in the hand
      const at = !morning ? hearth?.wick ?? chest : t < LEAVE + 1.5 ? hearth?.carried ?? chest : hand, power = !morning ? 1.7 * wick : t < LEAVE + 1.5 ? 1.5 * carried * (1 - ramp(LEAVE + 0.4, LEAVE + 1.5, t)) : 2.4 * shown;
      U.uFlame.value.set(at.x, at.y + 0.05, at.z, 0.55);
      U.uFlameCol.value.copy(FIRE).multiplyScalar(power);
      // out of sight, down to the road and facing the way on
      const dx = START.x - hero.pos.x, dz = START.z - hero.pos.z, far = Math.hypot(dx, dz);
      steer.set(dx, 0, dz).multiplyScalar(up > 2.4 && far > 0.1 ? Math.min(0.5, 0.12 + far * 0.4) / far : 0);
    },
    end(skipped) {
      company(true, true);
      sky.touch = null;
      world.sweep = false;
      world.wildlife.solid.visible = true;
      before.forEach((v, i) => { lit[i].value = i === last ? 1 : v; });
      U.uFlameCol.value.setRGB(0, 0, 0);
      U.uThin.value = 1;
      U.uEyes.value.w = 0;
      hero.staged = null; hero.life = 1;
      if (skipped) hero.place(START.x, START.z, START.heading);
      hearth?.dispose();
      drop(streams.mesh, flame.mesh, candle.mesh);
    },
  };
};
