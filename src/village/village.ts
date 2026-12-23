import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import type { Mood } from '../maps/map';
import { U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import { Flame } from '../scenes/lights';
import { isHome, onHome, onVillageLit, villageLit } from '../quests/villages';
import type { FullMood } from '../sky/blend';
import type { Sky } from '../sky/sky';
import { inThisLand } from '../world/land';
import { heightAt } from '../world/layout';
import { CUES } from './cues';
import { buildDawn, type Dawn } from './dawn';
import { buildHorizon, type Horizon } from './horizon';
import type { Lamplight } from './lamplight';
import type { Asleep, Home, VillageDef } from './plan';
import { buildSigns, type Signs } from './signs';
import { WakingSound } from './sound';

const rgb = (r: number, g: number, b: number) => new THREE.Color(r, g, b), { clamp, smoothstep } = THREE.MathUtils;

/** Clear slate-blue dusk: light from everywhere and hardly any sun, so all of it can be seen, and nothing stands out or is warm. */
const ASLEEP: Asleep = {
  sun: rgb(0.40, 0.62, 1.0), sunPower: 2.2, sky: rgb(0.32, 0.51, 0.88), skyPower: 0.98,
  backdrop: rgb(0.20, 0.23, 0.36), deep: rgb(0.085, 0.095, 0.165), pale: rgb(0.34, 0.39, 0.56), warm: rgb(0.27, 0.27, 0.42), haze: rgb(0.13, 0.15, 0.25), fog: rgb(0.30, 0.36, 0.54),
  fade: 0.86, murk: 0.7,
};
const EMBER = rgb(1.3, 0.62, 0.22);
/** The sky over a sleeping village: blue-violet, with the end of a day far away. */
const DUSK = { high: rgb(0.060, 0.068, 0.185), mid: rgb(0.215, 0.215, 0.40), band: rgb(1.05, 0.56, 0.38), far: rgb(0.20, 0.20, 0.36), near: rgb(0.095, 0.10, 0.195) };
const EDGE = 4.6; // metres over which the light's edge fades in, with its raggedness: a house is fully lit this far behind it

const EVERYWHERE = 500; // metres: past the ends of any map, where the light stops growing

type When = 'lit' | 'awake';

/** The middle of the great lamp's glass. */
export const glassOf = ({ lamp: [x, h, z] }: VillageDef) => new THREE.Vector3(x, heightAt(x, z) + h, z);

/**
 * A village and the light that brings it back. `at` sets every part of it for any moment of its waking, in any order, so a scene, a skipped
 * scene and a loaded game all end in the same place. Left alone it plays by itself. Who may light the lamp, and that it burns, is kept elsewhere: see quests/villages.ts.
 */
export class Village {
  readonly glow = new THREE.Group();
  readonly cues;
  readonly lamp: THREE.Vector3;
  /** Metres from the lamp to which its light has come. */
  radius = 0;
  /** Seconds since the flame was lifted; -1 while the village sleeps. */
  now = -1;
  /** A scene moves the time. */
  led = false;
  private first: number; private all: number; // how far the light is to come: first the square, then everything
  private told = new Set<When>();
  private ears: [When, () => void][] = [];
  private flame: Flame; private dawn: Dawn; private signs: Signs; private horizon: Horizon; private sound: WakingSound;
  private asleep: Asleep;
  private deaf: (() => void)[]; // stops listening to the story
  private last: number; // when nothing changes any more
  private crest = 0; private power = 0;

  /** `solid` is all of the map's scenery, finished, and `shine` what stands in the lamp's way there. */
  constructor(readonly map: string, readonly def: VillageDef, pipe: Pipeline, private sky: Sky, solid: THREE.Object3D, private shine: Lamplight) {
    const [x, , z] = def.lamp;
    this.cues = def.cues ?? CUES;
    this.last = Math.max(this.cues.end, this.cues.front[this.cues.front.length - 1][0] + 16);
    this.asleep = { ...ASLEEP, ...def.asleep };
    this.lamp = glassOf(def);
    const far = (b: Home) => Math.hypot(b.x - x, b.z - z) + b.r, first = def.homes.find((b) => b.id === def.first);
    if (!first) throw new Error(`No home called ${def.first} in the village of ${map}`);
    this.first = Math.max(5, Math.min(...def.homes.map((b) => (b === first ? Infinity : Math.hypot(b.x - x, b.z - z) - b.r)))); // the square, up to the doorsteps: only one window answers
    U.uFirst.value.set(first.x, first.z, first.r, 0);
    this.all = Math.max(...def.homes.map(far)) + EDGE + 24; // on past the houses, until the whole picture is warm
    this.horizon = buildHorizon(this.lamp);
    solid.add(this.horizon.parts); // after the look from above, see lamplight.ts, which it has no part in
    this.flame = new Flame(pipe);
    this.dawn = buildDawn(pipe, this.lamp, def.homes, this.all);
    this.signs = buildSigns(pipe, this.lamp, def.homes, this.cues.signs);
    if (this.signs.mesh) this.glow.add(this.signs.mesh);
    this.glow.add(this.flame.mesh, ...this.dawn.parts);
    this.sound = new WakingSound(def.homes, def.first, this.lamp, this.cues);
    if (!villageLit(map)) sounds.need('village');
    sky.veil = (m) => this.veil(m);
    this.show(-1);
    this.recall();
    this.deaf = [onVillageLit(inThisLand((id: string) => { if (id === map && !this.led) this.relight(); })), onHome(inThisLand(() => this.shut()))];
  }

  /** Puts everything as the saved game has it: the lamp, and who is home. The first map is built before that is known, so it is told once more. */
  recall() { this.shut(); if (this.now < 0 && villageLit(this.map)) this.settle(); }

  get awake() { return this.now >= this.cues.end; }
  get lit() { return this.now >= this.cues.catch; }

  /** 0 where the village still sleeps, 1 where its light has come. For things that wake one by one: awnings, doors, animals. */
  wokenAt(x: number, z: number, soft = EDGE) { return clamp((this.radius - Math.hypot(x - this.lamp.x, z - this.lamp.z)) / soft, 0, 1); }
  /** 0 to 1: how far a door stands open. They open once people have come, those near the lamp first. */
  doorAt(x: number, z: number) { const t = this.now - this.cues.doors - Math.hypot(x - this.lamp.x, z - this.lamp.z) * 0.22; return smoothstep(t, 0, 1.4) * this.wokenAt(x, z); }

  /** Tells once when the lamp burns, or when everything has settled. At once if that has already happened. */
  on(when: When, run: () => void) { if (this.told.has(when)) run(); else this.ears.push([when, run]); }

  /** The hero lifts a flame to the lamp. */
  relight() { if (this.now < 0) { this.led = false; this.show(0); } }

  /** Everything as it is `seconds` after the flame was lifted. The caller moves the time from here on. */
  at(seconds: number) { this.led = true; this.show(seconds); }

  /** After a scene: the time runs on by itself from where `at` left it, until the light is everywhere. */
  free() { this.led = false; }

  /** Ends the waking at once: how a village looks on every later visit. */
  settle() { this.led = false; this.show(1e6); }

  private show(seconds: number) {
    const hour = this.def.hour ?? 'dusk';
    if (seconds < 0) this.sky.keeps = hour;
    else if (this.sky.keeps) { if (seconds < this.last) this.sky.begin(hour); else this.sky.keeps = null; } // it wakes into an evening, whenever the hero came; a village found awake has the hour of the world
    this.now = seconds;
    const { cues, lamp } = this, burns = smoothstep(seconds, cues.catch, cues.catch + 1.2), flare = Math.exp(-Math.max(0, seconds - cues.catch) * 1.4) * burns;
    this.radius = this.reach(seconds);
    const moving = this.reach(seconds + 0.1) - this.radius;
    this.crest = burns * (0.25 + clamp(moving * 3, 0, 1)) * (1 - smoothstep(this.radius, this.all * 0.6, this.all));
    U.uFront.value.set(lamp.x, lamp.z, this.radius, this.crest * 0.55);
    this.power = burns + flare * 1.4;
    U.uLamp.value.set(lamp.x, lamp.y, lamp.z, this.power);
    this.flame.set(lamp, 0.55 * burns + 0.5 * flare, burns * 1.1 + flare);
    U.uFirst.value.w = smoothstep(seconds, cues.front[1][0] - 0.5, cues.front[1][0] + 0.7);
    this.signs.at(seconds);
    this.dawn.set(this.radius, this.crest, seconds - cues.doors);
    this.sky.advance(0); // the light of the whole picture follows at once
    this.sound.at(seconds, (x, z) => this.wokenAt(x, z), (h) => !!h.waits && !isHome(h.waits));
    if (this.lit) this.tell('lit');
    if (this.awake) this.tell('awake');
  }

  update(dt: number, t: number) {
    if (!this.led && this.now >= 0 && this.now < this.last) this.show(this.now + dt);
    U.uLamp.value.w = this.power * (0.95 + 0.05 * Math.sin(t * 9 + Math.sin(t * 5.3) * 2));
  }

  /** Windows and pictures that wait for somebody. Call again when a person has been found. */
  shut() {
    const waiting = this.def.homes.filter((b) => b.waits && !isHome(b.waits));
    U.uShut.value.forEach((v, i) => { const b = waiting[i]; if (b) v.set(b.x, b.z, b.r, 0); else v.set(0, 0, -1, 0); });
    const back = this.def.homes.filter((b) => !waiting.includes(b));
    this.shine.draw(back); this.signs.show(back);
  }

  private reach(s: number): number {
    const { front } = this.cues, dist = (stage: number) => (stage <= 1 ? (this.first + EDGE) * stage - EDGE : // at 0 the ground under the lamp sleeps too
      this.first + (this.all - this.first) * (stage - 1));
    if (s < front[0][0]) return dist(0);
    for (let i = 1; i < front.length; i++) {
      const [a, from] = front[i - 1], [b, to] = front[i];
      if (s < b) return dist(from) + (dist(to) - dist(from)) * smoothstep(s, a, b);
    }
    return Math.min(EVERYWHERE, dist(front[front.length - 1][1]) + 2 * (s - front[front.length - 1][0]) ** 2); // and on, to the ends of the map
  }

  private tell(when: When) {
    if (this.told.has(when)) return;
    this.told.add(when);
    const mine = this.ears.filter(([w]) => w === when);
    this.ears = this.ears.filter(([w]) => w !== when);
    for (const [, run] of mine) run();
  }

  /** Colours that belong to the whole picture follow the light as it spreads; sun and sky are worked out for each spot, from how they differ asleep. */
  private veil(m: FullMood) {
    const z = this.asleep, share = 1 - smoothstep(this.radius, this.first, this.all);
    ratio(U.uAsleepSun.value, z.sun, z.sunPower, m.sun, m.sunPower);
    ratio(U.uAsleepSky.value, z.sky, z.skyPower, m.sky, m.skyPower);
    U.uFade.value = z.fade;
    U.uMurk.value = share * z.murk;
    U.uLull.value = share;
    const sun = m.sunPower * (0.21 * m.sun.r + 0.72 * m.sun.g + 0.07 * m.sun.b); // about 4.2 in full day, 3 at dusk, 1.4 by moonlight
    U.uEvening.value = (1 - smoothstep(sun, 2, 3.5)) * (1 - share);
    this.signs.day(smoothstep(sun, 3.1, 4.1) * (1 - share));
    this.farAway(m, share);
    if (share <= 0) return;
    for (const k of ['backdrop', 'deep', 'pale', 'warm', 'haze', 'fog'] as const) (m[k] as THREE.Color).lerp(z[k], share);
    m.airlit.lerp(z.sky, share * 0.8);
    m.ember.lerp(EMBER, share); // the hero's own flame is the one warm light there is
    m.lightTint.lerp(rgb(0.97, 1.0, 1.04), share);
    m.glimmer.shaft.multiplyScalar(1 - share);
    m.glimmer.mote.lerp(z.pale, share).multiplyScalar(1 - 0.5 * share);
  }

  /** The sky and far cliffs that low cameras see take their colours from the hour, and keep a last thin light at the edge while the village sleeps. */
  private farAway(m: FullMood, share: number) {
    const { high, mid, band, far, near } = this.horizon.colors, strong = clamp(m.sunPower / 5, 0.12, 1);
    high.copy(m.sky).multiplyScalar(0.42 * m.skyPower).lerp(DUSK.high, share);
    mid.copy(m.backdrop).lerp(m.sky, 0.35).multiplyScalar(0.8).lerp(DUSK.mid, share);
    band.copy(m.sun).multiplyScalar(1.3 * strong).lerp(m.pale, 0.12).lerp(DUSK.band, share);
    far.copy(m.deep).lerp(m.pale, 0.35).lerp(DUSK.far, share);
    near.copy(m.deep).lerp(m.sky, 0.12).lerp(DUSK.near, share);
    this.horizon.sunward.set(m.sunDir[0], m.sunDir[2]).normalize();
  }

  dispose() { this.deaf.forEach((f) => f()); this.shine.dispose(); this.signs.dispose(); }
}

/** What a sleeping village's light is to the map's own, so that it looks the same at any hour. Limited as a whole and not colour by colour, which would tint it. */
function ratio(out: THREE.Color, asleep: THREE.Color, power: number, own: Mood['sun'], ownPower: number) {
  const r = (a: number, b: number) => (a * power) / Math.max(1e-3, b * ownPower);
  out.setRGB(r(asleep.r, own.r), r(asleep.g, own.g), r(asleep.b, own.b));
  out.multiplyScalar(Math.min(1, 4 / Math.max(out.r, out.g, out.b)));
}
