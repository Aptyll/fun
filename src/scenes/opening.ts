import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import { U } from '../render/material';
import { fullMood, mixMood } from '../sky/blend';
import { ORCHARD, WAKE } from '../maps/autumn/orchard';
import { OPENING } from '../story/lines';
import { Hearth, hearthKit } from './hearth';
import { drop, Flame, Streams } from './lights';
import { ASLEEP, hold, lay, PALM, wake } from './poses';
import type { Script } from './stage';
import { ramp, swell } from './track';
import { PEOPLE } from '../villagers/people';
import { thing } from '../villagers/things';
import { Villager } from '../villagers/villager';

/** Where the hero wakes, where play begins with the road ahead, where Maren kneels down to the hero, and the way she leaves. */
const { BED, START, BY, WAY } = ORCHARD
  ? { BED: { x: WAKE.x, z: WAKE.z, heading: 0.5 }, START: { x: 62, z: 2.3, heading: -1.3 }, BY: { x: WAKE.x - 0.5, z: WAKE.z + 0.62 }, WAY: [{ x: 57, z: 4.4 }, { x: 49, z: 5 }, { x: 41, z: 2.6 }] }
  // the first ambush wakes 5.2 m from (-9.4, 2.6), so not further
  : { BED: { x: 0.2, z: -1.95, heading: 0.5 }, START: { x: -1.2, z: -0.3, heading: -1.3 }, BY: { x: -0.3, z: -1.33 }, WAY: [{ x: -9, z: 3.0 }] };

// Seconds. The night: the lamps of three far villages go out one by one, then Hearthwick's, its windows, the lamps on the road, and the candle.
const OTHERS = [4.4, 5.3, 6.1], GREAT = 7.4, PARTS = [7.8, 8.05, 8.25, 8.5], ROAD = 8.9, CANDLE = 9.8;
// The morning: Maren gives, sets the hood straight, stands up and leaves; the hero's hand opens around the flame; the table again; back to the hero.
const MORNING = 10.9, GIVE = [11.7, 13.5], TUG = [14.1, 15.7], LEAVE = 16.0, EYES = 17.9, PALM_UP = [17.7, 18.8], KEEP = [21.6, 22.3], TABLE_AGAIN = 22.6, BACK = 27.8;

const EMBER = new THREE.Color(1.0, 0.5, 0.13), FIRE = new THREE.Color(1.0, 0.46, 0.15);
const rgb = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
const NIGHT = { low: rgb(0.115, 0.125, 0.27), high: rgb(0.018, 0.026, 0.085), mist: rgb(0.085, 0.095, 0.20) }, DAY = { low: rgb(1.02, 0.70, 0.56), high: rgb(0.44, 0.42, 0.66), mist: rgb(0.40, 0.36, 0.50) };

/**
 * One night, from a laid table at the end of the road: Hearthwick shines on its hill, and goes out. In the morning Maren shares her light with
 * the hero, who is nearly burnt out, and walks on. The table still stands there, and the village is dark. That is where the road leads.
 */
export const opening: Script = ({ world, hero, A, pipe, fx, scene, company }) => {
  const { map, sky, lit } = world, posts = [...map.lamps, ...(map.lanterns ?? [])], last = ORCHARD ? -1 : posts.length - 1, before = lit.map((l) => l.value);
  const night = fullMood(sky.mood('night')), dawn = fullMood(sky.mood('dawn')), streams = new Streams(pipe), flame = new Flame(pipe), candle = new Flame(pipe), hearth = hearthKit && new Hearth(hearthKit, A, pipe);
  const NEAR = { x: BED.x - 0.52, z: BED.z + 0.34 }; // within reach of the hood
  const maren = new Villager(PEOPLE.maren, BY.x, BY.z, Math.atan2(BED.x - BY.x, BED.z - BY.z)), lantern = new THREE.Group(), carried = new THREE.Vector3(), brim = new THREE.Vector3();
  let left = false, stood = false;
  const chest = new THREE.Vector3(), hand = new THREE.Vector3(), steer = new THREE.Vector3(), low = new THREE.Color(), high = new THREE.Color(), mist = new THREE.Color();
  fx.add(streams.mesh, flame.mesh, candle.mesh);
  if (hearth) { scene.add(hearth.solid); fx.add(hearth.glow); }
  scene.add(maren.root);
  void maren.arrive();
  void thing('lantern').then((l) => lantern.add(l));
  maren.carry(lantern, 'hang'); maren.work('lantern'); maren.be('kneel'); maren.lookAt(() => brim);
  hero.place(BED.x, BED.z, BED.heading);
  hero.staged = hold(ASLEEP);
  hero.life = 0;
  world.sweep = true;
  U.uThin.value = 0.2;
  hero.gentle = 1;
  let t0 = 0;
  sky.touch = (m, w) => {
    const day = fullMood(m), k = t0 < MORNING ? 0 : 1; // the night ends under black
    if (k) mixMood(m, dawn, day, ramp(MORNING, 18.6, t0)); else mixMood(m, night, day, 0);
    m.lampPower *= k ? 1 : 1.15;
    const thick = k ? 0.42 * (1 - ramp(MORNING + 1, 18.6, t0)) : 0.85 * ramp(6.5, 10, t0);
    w.fog = k ? Math.max(w.fog * ramp(BACK, BACK + 1, t0), thick) : thick;
    m.exposure *= 1 - 0.26 * swell(PALM_UP[0], PALM_UP[1], KEEP[0], KEEP[1], t0); // so that a small flame reads in daylight
    if (!k) { w.rain = 0; w.wet = 0; m.exposure *= 1 - 0.2 * ramp(GREAT, CANDLE, t0); }
  };
  /** A flame that gutters before it dies at `at`. */
  const dying = (t: number, at: number, long = 0.7) => (t > at ? 0 : t < at - long ? 1 : 0.55 + 0.45 * Math.sin(t * 41) * Math.sin(t * 17));

  /** A picture beside the hero's bed. */
  const by = (t: number, x: number, y: number, z: number, zoom: number, pitch: number, yaw: number, cut = false) => ({ t, cut, v: { x: BED.x + x, y, z: BED.z + z, zoom, pitch, yaw } });

  return {
    length: 31, home: [BACK + 1.2, 30.9], steer,
    lines: [{ t: 0.7, for: 3.5, text: OPENING[0] }, { t: OTHERS[0], for: 2.6, text: OPENING[1] }, { t: GREAT + 0.5, for: 3.3, text: OPENING[2] }, { t: TABLE_AGAIN + 0.4, for: 5.0, text: OPENING[3] }],
    shots: [
      { t: 0, v: { x: -59.6, y: 1.1, z: 5.55, zoom: 0.232, pitch: 3.8, yaw: 86 } }, // nothing nearer than 4 m is drawn, so the view draws back and never in
      { t: 10.2, v: { x: -59.2, y: 1.12, z: 5.6, zoom: 0.238, pitch: 3.9, yaw: 87 } },
      by(MORNING - 0.1, -0.55, 0.95, 0.2, 0.27, 13, 24, true), by(TUG[0] - 0.1, -0.45, 1.0, 0.18, 0.235, 12, 22),
      by(TUG[0], -0.2, 1.05, 0.25, 0.15, 6, 46, true), by(LEAVE + 0.2, -0.2, 1.08, 0.25, 0.142, 6, 44),
      by(LEAVE + 0.3, -0.5, 1.05, 0.2, 0.27, 12, 24, true), by(EYES - 0.3, -0.3, 1.05, 0.15, 0.22, 11, 23),
      by(EYES + 0.7, 0.05, 1.12, 0.1, 0.155, 9, 22), by(KEEP[1], 0.05, 1.14, 0.1, 0.148, 9, 23),
      { t: TABLE_AGAIN, cut: true, v: { x: -59.6, y: 1.1, z: 5.55, zoom: 0.232, pitch: 3.8, yaw: 86 } },
      { t: BACK - 0.4, v: { x: -60.6, y: 2.0, z: 4.8, zoom: 0.232, pitch: 1.5, yaw: 88 } },
      // alone, and small
      { t: BACK, cut: true, v: { x: START.x - 3.2, y: 1.2, z: START.z + 0.3, zoom: 0.56, pitch: 34, yaw: 20 } },
      { t: BACK + 2, v: { x: START.x - 4.6, y: 1.2, z: START.z + 0.9, zoom: 0.8, pitch: 39, yaw: 14 } },
    ],
    dark: (t) => Math.max(1 - ramp(0.1, 1.5, t), swell(CANDLE + 0.1, MORNING - 0.35, MORNING, MORNING + 0.9, t), swell(TABLE_AGAIN - 0.3, TABLE_AGAIN - 0.02, TABLE_AGAIN, TABLE_AGAIN + 0.5, t), swell(BACK - 0.45, BACK - 0.02, BACK, BACK + 0.45, t)),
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
      const given = ramp(GIVE[0], GIVE[1], t), bright = 1 - 0.62 * given;
      hero.rig.point('chest', chest, 0, 0.1, 0.16);
      maren.root.visible = morning && t < TABLE_AGAIN;
      if (morning) {
        // the lantern stands on the stone while she sets the hood straight with both hands, as one does for a child
        const tug = t > TUG[0] + 0.15 && t < TUG[1], down = t >= TUG[0] && t < LEAVE + 0.3;
        if (down !== stood) {
          stood = down;
          if (down) { maren.drop(lantern); maren.place(NEAR.x, NEAR.z, Math.atan2(BED.x - NEAR.x, BED.z - NEAR.z)); lantern.position.set(BY.x + 0.35, maren.pos.y + 0.27, BY.z + 0.55); lantern.rotation.set(0, 0.5, 0); lantern.scale.setScalar(1); scene.add(lantern); }
          else maren.carry(lantern, 'hang');
        }
        const pull = tug ? 0.035 * Math.sin((t - TUG[0]) * 7) : 0;
        hero.rig.point('head', brim, 0.02, -0.06 + pull, 0.24); maren.touch('L', tug ? brim : null);
        hero.rig.point('head', brim, -0.16, 0.0 + pull, 0.21); maren.touch('R', tug ? brim : null);
        if (t > TUG[0] - 0.5) maren.be('stand');
        if (t > LEAVE && !left) { left = true; maren.lookAt(); maren.walkTo(WAY[0].x, WAY[0].z); }
        maren.update(dt);
        lantern.updateWorldMatrix(true, false);
        carried.set(0, -0.22, 0).applyMatrix4(lantern.matrixWorld);
        if (t > GIVE[0] && t < GIVE[1]) streams.pour(carried, chest, dt, clock, 60, 0.7, EMBER, 0.18, 0.1);
      }
      if (hearth) {
        hearth.light(PARTS.map((p) => (morning ? 0 : dying(t, p, 0.4))), morning ? 0 : dying(t, GREAT, 1.2), morning ? 0 : dying(t, ROAD, 0.3), wick);
        hearth.autumn(morning); hearth.show(!morning || (t > TABLE_AGAIN - 0.05 && t < BACK));
        const far = OTHERS.map((p) => (morning ? 0 : dying(t, p, 0.5)));
        hearth.horizon(far[0], far[1], far[2]);
        const d = morning ? DAY : NIGHT;
        hearth.behind(low.copy(d.low), high.copy(d.high), morning ? 0 : 1);
        hearth.shroud(morning ? 0.95 : 0.12 + 0.83 * ramp(6.0, 9.8, t), mist.copy(d.mist));
        candle.set(hearth.wick, 0.075, 0.5 * wick);
      }
      // the hero: a last glow, then a small flame of its own, held in the open hand and kept
      // first half open, looking at the light
      const eyes = (0.45 * ramp(EYES, EYES + 0.4, t) + 0.55 * ramp(EYES + 1.4, EYES + 1.9, t)) * (1 - 0.9 * ramp(EYES + 2.1, EYES + 2.22, t) * (1 - ramp(EYES + 2.28, EYES + 2.45, t))), shown = swell(PALM_UP[0], PALM_UP[1], KEEP[0], KEEP[1], t);
      hero.life = Math.max(eyes, 0.16 * given * (1 - ramp(EYES - 0.3, EYES, t)));
      // too weak to open them; the touch is felt, and they are round once somebody has been kind
      hero.lids = 0.3 + 0.2 * ramp(TUG[0] + 0.7, TUG[1] - 0.3, t) + 0.5 * ramp(EYES - 0.3, EYES + 0.5, t);
      const up = t - TABLE_AGAIN;
      hero.staged = up < 0 ? (out) => { hold(ASLEEP)(out); hold(PALM, ramp(EYES - 0.5, PALM_UP[1], t))(out); } : lay(wake, up + 1.4, 1 - ramp(2.0, 2.8, up));
      hero.rig.point('handL', hand, 0, 0.03, 0.03).y += 0.13;
      flame.set(hand, 0.24, 1.1 * shown);
      // one light moves through the scene: the candle, Maren's lantern, the flame in the hand
      const at = !morning ? hearth?.wick ?? chest : t < LEAVE + 1.5 ? carried : hand, power = !morning ? 1.7 * wick : t < LEAVE + 1.5 ? 1.5 * bright * (1 - ramp(LEAVE + 0.4, LEAVE + 1.5, t)) : 2.4 * shown;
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
      hero.staged = null; hero.life = 1; hero.lids = 1; hero.gentle = 0;
      if (skipped) hero.place(START.x, START.z, START.heading);
      maren.dispose();
      hearth?.dispose();
      lantern.removeFromParent();
      drop(streams.mesh, flame.mesh, candle.mesh);
    },
  };
};
