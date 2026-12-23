import * as THREE from 'three';
import { sounds } from '../../audio/sounds';
import type { Enemy } from '../../enemies/enemy';
import { floorAt } from '../../game/ground';
import { settings } from '../../game/settings';
import { U } from '../../render/material';
import type { FullMood } from '../../sky/blend';
import type { Rarity } from '../../world/combatfx';
import { BLOCKERS, edgeDist, pathDist } from '../../world/layout';
import type { Telegraph } from '../../world/telegraph';
import type { Ctx, Goal, Outcome, WorldEvent } from '../event';
import { starlit } from './light';
import { type Falling, FIGURES, leavesRoom, ramp, type Spot, STORM, strength, swellAt } from './plan';
import { Fall, type Light, StarFx, WAY } from './starfx';

interface Star extends Falling { at: THREE.Vector3; great: boolean; wakes: boolean; mark: Telegraph; heard: boolean }
/** Starlight on the ground. */
export interface Piece extends Light { readonly born: number; /** The hero has it: seconds since. */ taken: number }

const SILVER = new THREE.Color(0.55, 0.85, 1.0), GLOW = new THREE.Color(0.50, 0.74, 1.0);
const SCALE = [0, 2, 4, 7, 9]; // semitones: gathering quickly climbs a gentle scale
const V = new THREE.Vector3();
const flat = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * A storm of falling stars that rolls over a map. The light turns to silver, stars come down in three swells, each with its landing place marked,
 * and leave starlight that fades within seconds. Some wake what slept in the ground. One great star ends it, and what the hero gathered decides the find they are given.
 */
export class StarStorm implements WorldEvent {
  readonly id = 'stars'; readonly title = 'Starfall'; readonly line = 'The light turns silver. Stars are falling close by.';
  readonly ending = { passed: 'The last star has fallen, and the light comes back.' };
  readonly length = STORM.ends + 5;
  outcome: Outcome | null = null;
  readonly fx: StarFx;
  /** Pieces the hero gathered. */
  gathered = 0;
  /** Its middle, which rolls on. Stars land within STORM.wide of it. */
  readonly at = new THREE.Vector3(); readonly radius = STORM.wide;
  private on = false;
  readonly pieces: Piece[] = [];
  private rnd = () => this.g.rng();
  private t = 0;
  private from = new THREE.Vector3(); private to = new THREE.Vector3();
  private stars: Star[] = [];
  private woken: Enemy[] = [];
  private figure = 0; private lone = 0; private far = 0; // when the next of each is due
  private last = ''; private great = false; private cut = false;
  private streak = { n: 0, at: -9 };
  private here = 0; // how much of the storm there is where the hero stands
  private lamp = { at: new THREE.Vector3(), k: 0 };

  constructor(private g: Ctx) {
    this.fx = new StarFx(g.pipe);
    this.fx.announce(STORM.warns, STORM.warnsGreat);
    g.glow.add(this.fx.group);
    g.fight.on('revive', () => this.fade());
  }

  /** Seconds since it began. */
  get age() { return this.t; }
  get progress() { return Math.min(1, this.t / STORM.ends); }
  get state() { return this.gathered ? `${this.gathered} starlight gathered` : this.t > STORM.swells[0][0] + 2 ? 'Gather the starlight before it fades' : undefined; }

  /** A good place for one to begin: open ground some way off from the hero. Null when nothing fits. */
  place(): THREE.Vector3 | null {
    const { hero } = this.g;
    if (hero.down) return null;
    for (let i = 0; i < 60; i++) {
      const a = this.rnd() * 6.283, d = 9 + this.rnd() * 12, x = hero.pos.x + Math.sin(a) * d, z = hero.pos.z + Math.cos(a) * d;
      if (pathDist(x, z) < 6 && this.g.allowed({ x, z }, 3)) return new THREE.Vector3(x, floorAt(x, z), z);
    }
    return null;
  }

  begin(at: THREE.Vector3) {
    this.end();
    const { hero, world } = this.g;
    this.on = true; this.outcome = null; this.t = 0; this.gathered = 0; this.great = this.cut = false;
    this.figure = STORM.swells[0][0]; this.lone = STORM.swells[0][0] - 1; this.far = 1.5; this.last = '';
    this.from.copy(at);
    // it rolls towards the hero and on past them
    this.to.copy(at).addScaledVector(V.subVectors(hero.pos, at).setY(0).normalize(), STORM.rolls);
    for (let i = 0; i < 8 && edgeDist(this.to.x, this.to.z) < 3; i++) this.to.lerp(at, 0.2);
    this.at.copy(at);
    world.sky.event = (m: FullMood) => starlit(m, this.here);
  }

  /** Ends early but gently: nothing new falls, and the light comes back. */
  fade() {
    if (!this.on || this.cut) return;
    this.cut = true;
    for (const s of this.stars) s.mark.cancel();
    this.stars = []; this.queue = [];
    this.fx.clear();
    this.t = Math.max(this.t, STORM.ends - STORM.home);
    for (const e of this.woken) this.g.enemies.dismiss(e);
    this.woken = [];
  }

  /** Over at once: before leaving a map, or for a scene. */
  end() {
    if (!this.on) return;
    this.on = false; this.here = 0;
    for (const s of this.stars) s.mark.cancel();
    this.stars = []; this.queue = []; this.pieces.length = 0;
    for (const e of this.woken) this.g.enemies.dismiss(e);
    this.woken = [];
    this.g.world.sky.event = null;
    U.uFlameCol.value.setRGB(0, 0, 0);
    this.lamp.k = 0;
    this.fx.clear();
  }

  goals(): Goal[] {
    return [
      ...this.pieces.filter((p) => p.taken < 0).map((p) => ({ at: p.at, kind: 'gather' as const, radius: STORM.reach })),
      ...this.woken.filter((e) => !e.health.dead).map((e) => ({ at: e.pos, kind: 'fight' as const, radius: e.radius })),
      ...this.stars.map((s) => ({ at: s.at, kind: 'avoid' as const, radius: s.r })),
    ];
  }

  fighters() { return this.woken; }
  worth(n: number): Rarity | null { const { gifts } = STORM; return n >= gifts.legendary ? 'legendary' : n >= gifts.rare ? 'rare' : n >= gifts.magic ? 'magic' : null; }

  /** Whether somebody can stand here, and so can fetch what a star leaves. */
  private stands = (x: number, z: number) => edgeDist(x, z) > 1.1 && BLOCKERS.every((b) => Math.hypot(b.x - x, b.z - z) > b.r + 0.45);

  /** Sends a star. False if it would land where it must not, or leave the hero no way out. */
  private send(x: number, z: number, great = false): boolean {
    const { hero, warnings } = this.g, r = great ? STORM.radiusGreat : STORM.radius, warns = great ? STORM.warnsGreat : STORM.warns, lands = this.t + warns;
    if (!this.g.allowed({ x, z }, great ? 3 : 0) || !(great ? this.g.clear({ x, z }, 2.2) : this.stands(x, z)) || (!great && !leavesRoom(hero.pos, { x, z, r, lands }, this.stars, this.stands))) return false;
    const at = new THREE.Vector3(x, floorAt(x, z), z);
    this.stars.push({ x, z, r, lands, at, great, wakes: false, heard: false, mark: warnings.start({ shape: 'circle', radius: r, faint: true }, at, 0, warns) });
    this.fx.add({ at, radius: r, lands, fall: Fall.Lands });
    return true;
  }
  private queue: { at: number; x: number; z: number }[] = []; // stars of a figure that are not announced yet

  /** What falls, second by second. */
  private direct() {
    const { hero } = this.g, { t, rnd } = this, swell = swellAt(t), inside = flat(hero.pos, this.at) < STORM.wide && !hero.down;
    for (const q of this.queue.filter((q) => q.at <= t)) this.send(q.x, q.z);
    this.queue = this.queue.filter((q) => q.at > t);
    if (swell && inside && t >= this.figure) {
      const [slow, fast] = STORM.pause[swell.n], names = Object.keys(FIGURES).filter((n) => n !== this.last), name = names[Math.floor(rnd() * names.length)];
      this.last = name;
      for (const s of FIGURES[name](rnd, hero.vel)) this.queue.push({ at: t + s.after, x: hero.pos.x + s.x, z: hero.pos.z + s.z });
      this.figure = t + slow + (fast - slow) * swell.k;
    } else if (!swell) this.figure = Math.max(this.figure, t + 0.6);
    if (swell && t >= this.lone) { // others land all over the storm: something to run for, and to look at
      this.lone = t + 0.75 - 0.3 * swell.k;
      for (let i = 0; i < 4; i++) {
        const a = rnd() * 6.283, d = Math.sqrt(rnd()) * STORM.wide, x = this.at.x + Math.sin(a) * d, z = this.at.z + Math.cos(a) * d, near = Math.hypot(x - hero.pos.x, z - hero.pos.z);
        if (near < 26 && near > 5 && this.send(x, z)) break;
      }
      const few = this.woken.filter((e) => !e.health.dead).length;
      if (few < 1 + swell.n && rnd() < 0.10 + 0.05 * swell.n) { const s = this.stars.at(-1); if (s && flat(s, hero.pos) > 4.5 && flat(s, hero.pos) < 15) s.wakes = true; }
    }
    if (!this.great && t >= STORM.great - STORM.warnsGreat && t < STORM.great + 3 && inside) {
      for (let i = 0; i < 20 && !this.great; i++) { const a = rnd() * 6.283, d = 2 + i * 0.5; this.great = this.send(hero.pos.x + Math.sin(a) * d, hero.pos.z + Math.cos(a) * d, true); }
    }
    // far ones that hurt nobody: over the drop they sink into the mist, elsewhere they burn out in the air
    if (t >= this.far && t < STORM.ends - STORM.home) {
      this.far = t + (swell ? 0.28 : 0.55) * (0.5 + rnd());
      const x = hero.pos.x + (rnd() - 0.5) * 46, z = hero.pos.z + (rnd() - 0.6) * 36, deep = edgeDist(x, z) < -5;
      this.fx.add({ at: V.set(x, deep ? -9 - rnd() * 12 : 3 + rnd() * 5, z).clone(), radius: 1, lands: t + 1.1, fall: deep ? Fall.Deep : Fall.High });
    }
  }

  private land(s: Star) {
    const { hero, fight, enemies } = this.g, { fx } = fight, near = flat(s, hero.pos), size = s.great ? 2.6 : 1;
    if (near < s.r + hero.radius * 0.5) fight.strike(hero, { from: null, origin: s.at, kind: 'falling star', damage: hero.health.max * (s.great ? STORM.harmGreat : STORM.harm), push: s.great ? 9 : 5, power: s.great ? 1.8 : 1.2 });
    for (const f of fight.within('enemy', s.at, s.r)) if (f.weight < Infinity) fight.strike(f, { from: null, origin: s.at, kind: 'falling star', damage: f.health.max * STORM.harmFoe, push: 5, power: 1.2 });
    if (near < 24) {
      fx.billow(s.at, s.r * 1.3, s.great ? 16 : 5);
      fx.embers(V.copy(s.at).setY(s.at.y + 0.25), s.great ? 60 : 14, { spread: s.r * 0.35, speed: s.great ? 4 : 2.6, color: SILVER, light: 0, size: 0.9 });
      fx.jolt(V.set(0, -(s.great ? 1.8 : 0.45) * (1 - near / 24), 0));
      sounds.play('break.arcane', { at: s.at, pitch: s.great ? -8 : 3 + this.rnd() * 4, gain: s.great ? 2 : -7 });
      if (s.great) sounds.play('slam', { at: s.at, pitch: -6, gain: 2 });
    }
    this.flare(s.at, s.great ? 1.6 : 0.8 * Math.max(0, 1 - near / 20));
    for (let i = 0, n = s.great ? 9 : 1; i < n; i++) {
      const a = i * 2.4 + this.rnd(), d = i ? 1.1 + 0.33 * i : 0, x = s.x + Math.sin(a) * d, z = s.z + Math.cos(a) * d;
      if (this.stands(x, z)) this.pieces.push({ at: new THREE.Vector3(x, floorAt(x, z), z), size: s.great && !i ? 1.7 : 0.85 + 0.35 * this.rnd(), left: 1, seed: this.rnd(), born: this.t, taken: -1 });
    }
    if (this.pieces.length > 30) this.pieces.splice(0, this.pieces.length - 30);
    if (s.wakes || s.great) {
      const x = s.x + 1.3 * size * 0.6, e = this.stands(x, s.z) ? enemies.visit(x, s.z, { elite: s.great }) : null;
      if (e) { if (!s.great) e.body.dye(SILVER); this.woken.push(e); }
    }
  }

  /** One moving light for the whole storm: it follows whichever star matters most near the hero. */
  private flare(at: THREE.Vector3, k: number) { if (k > this.lamp.k) { this.lamp.at.copy(at).setY(at.y + 1.2); this.lamp.k = k; } }

  private shine(dt: number) {
    const { hero } = this.g, { lamp, t } = this, next = this.stars.filter((s) => s.lands - t < 0.55 && flat(s, hero.pos) < 14).sort((a, b) => a.lands - b.lands)[0];
    lamp.k *= Math.exp(-dt * 3.2);
    if (next) { // it slides over the ground with the star that is coming down
      const left = Math.max(0, next.lands - t), k = (1 - left / 0.55) ** 2 * (next.great ? 1.1 : 0.5);
      if (k > lamp.k) { lamp.k += (k - lamp.k) * (1 - Math.exp(-dt * 18)); lamp.at.copy(next.at).addScaledVector(WAY, left * 31).setY(next.at.y + 1.2 + left * 12); }
    }
    U.uFlame.value.set(lamp.at.x, lamp.at.y, lamp.at.z, 0.05);
    U.uFlameCol.value.copy(GLOW).multiplyScalar(lamp.k * (settings.calm ? 0.35 : 1));
  }

  private gather(dt: number) {
    const { hero, fight, embers, helped } = this.g;
    for (const p of this.pieces) {
      if (p.taken >= 0) { // it comes to the hand
        p.taken += dt;
        p.at.lerp(V.copy(hero.pos).setY(hero.pos.y + 0.9), 1 - Math.exp(-dt * 13));
        p.left = Math.max(0, 1 - p.taken / 0.32) * 0.6;
      } else {
        p.left = 1 - (this.t - p.born) / STORM.stays;
        if (hero.down || p.left <= 0 || this.t - p.born < 0.35 || flat(p.at, hero.pos) > STORM.reach + p.size * 0.2) continue;
        p.taken = 0;
        this.gathered++;
        embers(STORM.embers); helped(hero, 1);
        hero.health.heal(hero.health.max * STORM.mends);
        const { streak } = this;
        streak.n = this.t - streak.at < 3 ? streak.n + 1 : 0; streak.at = this.t;
        sounds.play('puzzle.lantern', { at: p.at, pitch: SCALE[streak.n % 5] + 12 * Math.min(1, Math.floor(streak.n / 5)), gain: -5 });
        fight.fx.embers(V.copy(p.at).setY(p.at.y + 0.4), 8, { spread: 0.25, speed: 1.6, color: SILVER, light: 0, size: 0.8, to: hero.pos.clone().setY(hero.pos.y + 1) });
      }
    }
    for (let i = this.pieces.length - 1; i >= 0; i--) if (this.pieces[i].left <= 0) this.pieces.splice(i, 1);
  }

  /** `dt` is game time, 0 while the fight stands still. */
  update(dt: number) {
    if (!this.on) return;
    const { hero, enemies } = this.g;
    this.t += dt;
    this.at.lerpVectors(this.from, this.to, this.progress);
    const way = 1 - ramp(STORM.wide - 4, STORM.wide + STORM.edge, flat(hero.pos, this.at));
    this.here = strength(this.t) * (0.25 + 0.75 * way); // from far off it is only a change in the light
    if (!this.cut) this.direct();
    for (const s of this.stars) {
      if (!s.heard && s.lands - this.t < 0.75) { s.heard = true; if (s.great || flat(s, hero.pos) < 9) sounds.play('wave', { at: s.at, pitch: s.great ? -3 : 9, gain: s.great ? 0 : -12 }); }
      if (this.t >= s.lands) this.land(s);
    }
    this.stars = this.stars.filter((s) => this.t < s.lands);
    this.gather(dt);
    for (const e of this.woken) if (!e.health.dead && !e.hunting && !e.asleep && flat(e.pos, hero.pos) > 20) enemies.dismiss(e);
    this.woken = this.woken.filter((e) => !e.health.dead);
    this.shine(dt);
    this.fx.update(this.t, this.here, this.pieces, settings.calm);
    if (this.t >= STORM.ends) this.outcome = 'passed';
  }
}
