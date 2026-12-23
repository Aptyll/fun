import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import { FROST, GLASS, MINT } from '../maps/glasswood/crystal';
import { twin, U } from '../render/material';
import { ENDING } from '../story/lines';
import { heightAt } from '../world/layout';
import { place } from '../world/scatter';
import { drop, Flame, Streams } from './lights';
import { Memory } from './memory';
import { GAZE, giveUp, hold, lay, wake } from './poses';
import type { Script, Set } from './stage';
import { ramp, swell } from './track';

export const ENDING_SEEN = 'ending';
/** The great lamp of Glasswood once the fight is over: where its wick is, and how brightly it burns, 0 to 1. */
export interface GreatLamp { wick: THREE.Vector3; setLight(k: number): void; dispose?(): void }

const LAMP = { x: -50, z: -3 }, FROM = { x: -56.0, z: -7.4 }, HERE = { x: -52.3, z: -5.2 };
const FACING = Math.atan2(LAMP.x - HERE.x, LAMP.z - HERE.z);
// seconds: kneels, holds the flame out, lets it go, the lamp takes it, the eyes are dark, the first far light, all glass shines, the eyes open
const KNEEL = 7, HOLD = 11.0, GO = 14.0, LIT = 17.0, DARK = 21.0, FIRST = 28, ALL = 37, WAKE = 44;
const ROAD = [
  { id: 'autumn', t: FIRST, x: -55.4, z: -7.6, h: 4.6, w: 2.3, tint: GLASS, tone: new THREE.Color(1.0, 0.52, 0.16) },
  { id: 'bellfrost', t: 31.5, x: -52.2, z: -9.6, h: 5.4, w: 2.5, tint: FROST, tone: new THREE.Color(0.55, 0.78, 1.15) },
  { id: 'moonwater', t: 33.5, x: -48.6, z: -9.4, h: 5.0, w: 2.4, tint: MINT, tone: new THREE.Color(0.36, 1.0, 0.72) },
  { id: 'golden-reach', t: 35.5, x: -45.4, z: -7.2, h: 4.4, w: 2.2, tint: GLASS, tone: new THREE.Color(1.1, 0.80, 0.30) },
];
const FIRE = new THREE.Color(1.0, 0.46, 0.15), KEPT = 0.5; // how much of the glow stays in the glass for good

/** Stands in for the great lamp when its fight is not there. */
function standIn({ A, scene }: Set): GreatLamp {
  const mat = twin(A.machines.mat as THREE.MeshStandardMaterial), m = new THREE.Mesh(A.machines.geo.lamp, mat), s = 1.55, ry = 2.38, out = 0.76 * s, x = LAMP.x - Math.cos(ry) * out, z = LAMP.z + Math.sin(ry) * out;
  m.applyMatrix4(place(x, heightAt(x, z), z, ry, s));
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  return { wick: new THREE.Vector3(LAMP.x, heightAt(x, z) + 2.4 * s, LAMP.z), setLight(k) { mat.emissiveIntensity = 1.6 * k; }, dispose() { m.removeFromParent(); mat.dispose(); } };
}

/** Leaves Glasswood as the ending does: the glass stays warm. Also for later visits. */
export function afterwards(lamp: GreatLamp) {
  lamp.setLight(1);
  U.uKindle.value.set(HERE.x, HERE.z, 90, KEPT);
}

/** The hero gives its flame to the great lamp and goes dark; the lamps it lit along the road shine back through the glass and wake it. */
export const ending = (great?: () => GreatLamp | null): Script => (set) => {
  const { world, hero, pipe, scene, fx } = set, { sky } = world, found = great?.(), lamp = found ?? standIn(set), { wick } = lamp;
  const flame = new Flame(pipe), streams = new Streams(pipe), folk = [0, 1, 2, 3, 4].map(() => new Flame(pipe));
  const glass = ROAD.map((r, i) => new Memory(pipe, r.id, 11 + i * 7, new THREE.Vector3(r.x, heightAt(r.x, r.z), r.z), r.h, r.w, r.tint, r.tone));
  fx.add(flame.mesh, streams.mesh, ...folk.map((f) => f.mesh), ...glass.map((g) => g.glow));
  scene.add(...glass.map((g) => g.solid));
  const hand = new THREE.Vector3(), chest = new THREE.Vector3(), at = new THREE.Vector3(), a = new THREE.Vector3(), steer = new THREE.Vector3();
  const spare = pipe.glows[0], beam = { pos: new THREE.Vector3(), color: new THREE.Color(1.0, 0.45, 0.14), power: 0 };
  pipe.glows[0] = beam;
  let dim = 1;
  sky.touch = (m) => {
    m.sunPower *= dim; m.skyPower *= 0.3 + 0.7 * dim; m.envPower *= 0.3 + 0.7 * dim; m.lampPower *= dim;
    m.edge.multiplyScalar(0.35 + 0.65 * dim); m.edgeBack.multiplyScalar(0.35 + 0.65 * dim); m.rim.multiplyScalar(0.4 + 0.6 * dim); m.glimmer.shaft.multiplyScalar(dim); m.glimmer.lamp.multiplyScalar(0.25 + 0.75 * dim);
  };
  hero.place(FROM.x, FROM.z, Math.atan2(HERE.x - FROM.x, HERE.z - FROM.z));
  hero.life = 0.7;
  let arrived = false, flash = 0;

  return {
    length: 62.5, home: [57.5, 62.5], steer,
    lines: [{ t: 1.6, for: 5.0, text: ENDING.given[0] }, { t: 8.8, for: 5.2, text: ENDING.given[1] }, { t: 29.4, for: 6.2, text: ENDING.returned[0] }, { t: 50.2, for: 6.4, text: ENDING.returned[1] }],
    shots: [
      { t: 0, v: { x: -52.6, y: 2.3, z: -5.0, zoom: 0.86, pitch: 13, yaw: -14 } },
      { t: 6.5, v: { x: -51.4, y: 2.0, z: -4.4, zoom: 0.60, pitch: 11, yaw: 0 } },
      { t: 12.4, v: { x: -52.0, y: 1.35, z: -5.0, zoom: 0.36, pitch: 12, yaw: 14 } },
      { t: 14.6, v: { x: -51.9, y: 1.5, z: -4.9, zoom: 0.36, pitch: 11, yaw: 14 } },
      { t: 18.0, v: { x: -51.0, y: 2.7, z: -4.0, zoom: 0.54, pitch: 6, yaw: 8 } },
      { t: 19.2, v: { x: -51.0, y: 2.7, z: -4.0, zoom: 0.55, pitch: 6, yaw: 8 } },
      { t: 23.4, v: { x: -52.1, y: 0.95, z: -5.1, zoom: 0.34, pitch: 14, yaw: 16 } },
      { t: 27.6, v: { x: -52.15, y: 0.95, z: -5.1, zoom: 0.31, pitch: 13, yaw: 17 } },
      { t: 30.4, v: { x: -53.2, y: 2.1, z: -6.6, zoom: 0.52, pitch: 9, yaw: 6 } },
      { t: 36.4, v: { x: -48.6, y: 2.3, z: -7.0, zoom: 0.58, pitch: 9, yaw: -4 } },
      { t: 40.0, v: { x: -50.6, y: 2.2, z: -5.6, zoom: 0.92, pitch: 13, yaw: 2 } },
      { t: 43.6, v: { x: -52.15, y: 1.05, z: -5.1, zoom: 0.33, pitch: 12, yaw: 18 } },
      { t: 46.2, v: { x: -52.15, y: 1.2, z: -5.1, zoom: 0.33, pitch: 12, yaw: 18 } },
      { t: 50.0, v: { x: -51.8, y: 1.7, z: -5.0, zoom: 0.55, pitch: 14, yaw: 10 } },
      { t: 57.5, v: { x: -49.4, y: 2.6, z: -3.8, zoom: 1.42, pitch: 25, yaw: 0 } },
    ],
    dark: (t) => 1 - ramp(0.2, 2.2, t),
    cues: [
      [GO, () => sounds.play('wave', { gain: -9 })], [LIT, () => sounds.play('puzzle.lantern')],
      ...ROAD.map((r, i): [number, () => void] => [r.t, () => { sounds.play('puzzle.bell', { gain: -3, pitch: [0, 2, 7, 12][i] }); sounds.play('break.arcane', { gain: -16, pitch: -5 }); }]),
      [WAKE, () => { sounds.play('puzzle.solved'); flash = 1; for (let i = 0; i < 70; i++) { const k = Math.random() * 6.283, r = 1.5 + Math.random() * 3; streams.send(chest, a.set(chest.x + Math.cos(k) * r, chest.y - 0.6 + Math.random() * 2.4, chest.z + Math.sin(k) * r), U.uTime.value, 1 + Math.random() * 1.4, FIRE, 0.5, 0.1); } }],
      [WAKE + 1.4, () => sounds.play('rise', { gain: -4 })],
    ],
    frame(t, dt, clock) {
      // --- the walk to the lamp
      const dx = HERE.x - hero.pos.x, dz = HERE.z - hero.pos.z, far = Math.hypot(dx, dz);
      arrived ||= far < 0.12 || t > KNEEL - 0.5;
      if (!arrived && t > 0.8) steer.set(dx / far, 0, dz / far).multiplyScalar(0.21 * Math.min(1, 0.35 + far)); else steer.set(0, 0, 0);
      if (arrived) {
        if (t > KNEEL - 0.4) { hero.pos.x += dx * Math.min(1, dt * 5); hero.pos.z += dz * Math.min(1, dt * 5); }
        const turn = Math.atan2(Math.sin(FACING - hero.heading), Math.cos(FACING - hero.heading));
        hero.heading += turn * (1 - Math.exp(-4 * dt));
      }
      // --- the body
      hero.staged = t < KNEEL ? hold(GAZE, ramp(4.6, 6, t)) : t < WAKE + 0.9 ? lay(giveUp, t - KNEEL) : lay(wake, t - WAKE - 0.9, 1 - ramp(wake.length - 0.2, wake.length + 0.6, t - WAKE - 0.9));
      flash *= Math.exp(-1.1 * dt);
      hero.life = t < WAKE ? 0.7 + 0.3 * ramp(HOLD - 1, HOLD, t) - 0.55 * ramp(GO - 0.6, GO + 1.5, t) - 0.45 * ramp(LIT, DARK, t) : ramp(WAKE, WAKE + 0.35, t) * (1 + 0.35 * ramp(WAKE + 1, WAKE + 3, t) * (1 - ramp(55, 62, t)) + 0.9 * flash);
      hero.rig.point('chest', chest, 0, 0.12, 0.16);
      hero.rig.point('handL', hand, 0, 0.02, 0.05).y += 0.26;

      // --- the flame: out of the chest, into the hand, up to the wick
      const out = ramp(HOLD - 0.6, HOLD + 1.0, t), go = ramp(GO, LIT, t), taken = ramp(LIT - 0.15, LIT + 0.6, t), spent = ramp(22, 27, t), full = ramp(ALL, WAKE, t);
      at.lerpVectors(chest, hand, out).lerp(a.copy(wick).setY(wick.y + Math.sin(go * Math.PI) * 0.5), go);
      at.x += Math.sin(go * Math.PI * 2) * 0.22;
      const burn = out * (1 + 1.4 * Math.exp(-Math.abs(t - LIT) * 2.4)) * (1 - 0.45 * spent + 0.6 * full);
      flame.set(at, 0.24 + 0.05 * out + 0.42 * taken, burn);
      lamp.setLight(taken * (1 - 0.65 * spent + 0.65 * full));
      if (go > 0.01 && go < 0.99) streams.pour(at, a.copy(at).setY(at.y - 0.7), dt, clock, 26, 0.9, FIRE, 0.1, 0.05);

      // --- the room: only the flame, then nearly nothing, then every light there is
      const lights = ramp(ALL - 0.5, WAKE + 1, t);
      dim = 1 - 0.80 * ramp(0, 2, t) * (1 - ramp(WAKE - 1, WAKE + 5, t)) - 0.12 * swell(21, 25, ALL, WAKE, t);
      U.uHush.value = 1 - 0.80 * ramp(0, 2, t) * (1 - ramp(ALL, WAKE + 3, t)) - 0.12 * swell(21, 25, ALL, WAKE, t);
      U.uFlame.value.set(at.x, at.y, at.z, 0.16 - 0.12 * taken);
      U.uFlameCol.value.copy(FIRE).multiplyScalar(burn * (1.7 + 1.5 * taken) * (1 - 0.25 * spent) + 1.2 * lights * (1 - 0.6 * ramp(56, 62, t)));
      beam.pos.copy(at); beam.power = 0.012 * burn + 0.02 * taken * burn;

      // --- the road shines back
      ROAD.forEach((r, i) => {
        const awake = ramp(r.t, r.t + 2.4, t) * (1 + 0.5 * full);
        glass[i].set(0.12 + 0.88 * ramp(r.t - 1.2, r.t + 1.5, t), awake);
        glass[i].glow.visible = awake > 0;
        if (t < r.t - 1.2) glass[i].solid.visible = false;
        if (t > ALL + i * 0.45 && t < WAKE - 0.7) streams.pour(glass[i].heart(a), chest, dt, clock, 14 + 60 * ramp(ALL, WAKE - 1, t), 2.1, r.tone, 1.3, 0.5);
      });
      U.uKindle.value.set(-51, -8.5, 60 * ramp(ALL - 1, WAKE + 5, t) ** 1.3, ramp(ALL - 1, ALL, t) * (1 - (1 - KEPT) * ramp(54, 62, t)));

      // --- and people come out of the mist, by the light of small lamps
      folk.forEach((f, i) => {
        const k = ramp(48 + i * 0.7, 61 + i * 0.6, t), x = -31 - 8.5 * k + i * 0.9, z = 4.1 + Math.sin(i * 2.4) * 0.9 - k * 0.8;
        a.set(x, heightAt(x, z) + 0.9 + 0.07 * Math.sin(clock * 5 + i * 1.7) + (i % 3) * 0.18, z);
        f.set(a, 0.16, ramp(48 + i * 0.7, 50.5 + i * 0.7, t) * (1 - ramp(60, 62.4, t)) * 0.8);
      });
    },
    end() {
      sky.touch = null;
      pipe.glows[0] = spare;
      U.uFlameCol.value.setRGB(0, 0, 0); U.uHush.value = 1;
      hero.staged = null; hero.life = 1;
      hero.place(HERE.x, HERE.z, FACING);
      afterwards(lamp);
      if (!found) lamp.dispose?.();
      drop(flame.mesh, streams.mesh, ...folk.map((f) => f.mesh));
      glass.forEach((g) => g.dispose());
    },
  };
};
