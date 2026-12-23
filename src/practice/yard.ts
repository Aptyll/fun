import * as THREE from 'three';
import { Combat } from '../game/combat';
import { floorAt } from '../game/ground';
import type { SavedForms } from '../hero/forms';
import { Hero } from '../hero/hero';
import type { Move } from '../hero/moves';
import { U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import type { Place } from '../hero/paths';
import type { Assets } from '../world/assets';
import { BLOCKERS, edgeDist } from '../world/layout';
import { CombatFx } from '../world/combatfx';
import type { Show } from './shows';
import { Strawman } from './strawman';

const REST = 0.45; // seconds at the mark before he shows it again
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * A quiet spot on the map where the hero shows an ability over and over, for the ability screen. He is a second hero with a fight of his own,
 * so nothing here touches the game that waits meanwhile: no enemy is hurt, no energy spent, nothing learned.
 */
export class Yard {
  readonly hero: Hero;
  /** Seconds since the screen was opened; effects need a clock that runs while the game stands still. */
  time = 0;
  /** Runs when he has shown it once and is about to start over. It may call `play` with something else. */
  round = () => {};
  private fight: Combat; private fx: CombatFx;
  private group = new THREE.Group(); private glow = new THREE.Group();
  private men: Strawman[] = [];
  private mark = { x: 0, z: 0, heading: 0 };
  private now: Show | null = null; private move: Move | 'attack' = 'attack';
  private t = 0; private act = 0; private blow = 0;
  private resting = 0;
  private want = new THREE.Vector3(); private middle = new THREE.Vector3(); private wide = 1;

  constructor(A: Assets, pipe: Pipeline, private scene: THREE.Scene, private light: THREE.Scene) {
    this.fx = new CombatFx(pipe, this.glow);
    this.fight = new Combat(this.fx);
    this.hero = new Hero(A, pipe, this.fight);
    this.group.add(this.hero.root);
    this.glow.add(this.hero.effects);
  }

  /** Goes to a place with room for six metres along `heading`. */
  enter(at: { x: number; z: number; heading: number }, map: string) {
    this.mark = at;
    this.fx.visit(map);
    this.scene.add(this.group); this.light.add(this.glow);
  }

  leave() {
    this.now = null;
    this.hero.place(this.mark.x, this.mark.z, this.mark.heading);
    this.fx.clear();
    this.scene.remove(this.group); this.light.remove(this.glow);
  }

  /** Starts over at the mark with another ability, or another way of using it. */
  play(show: Show, move: Move | 'attack', forms: SavedForms, choice?: { place: Place; id: string }) {
    const { hero, mark } = this;
    this.now = show; this.move = move;
    this.fx.clear();
    hero.forms.fill(forms);
    if (choice) hero.forms.preview(choice.place, choice.id);
    hero.place(mark.x, mark.z, mark.heading);
    while (this.men.length < show.targets.length) this.men.push(new Strawman(floorAt, 0.35 - this.men.length * 0.3));
    this.men.forEach((m, i) => {
      const spot = show.targets[i];
      this.fight.remove(m); this.group.remove(m.mesh);
      if (!spot) return;
      const at = this.at(spot[0], spot[1]);
      m.put(at.x, at.z);
      this.fight.add(m); this.group.add(m.mesh);
    });
    this.begin();
    const xs = [0, ...show.targets.map((s) => s[0])], from = Math.min(...xs), to = Math.max(...xs), c = this.at((from + to) / 2, 0);
    this.middle.set(c.x, floorAt(c.x, c.z), c.z);
    this.wide = show.wide ?? 1;
  }

  private begin() { this.t = this.act = this.blow = this.resting = 0; this.hero.douse(); for (const { move } of this.hero.forms.list) this.hero.renew(move); this.hero.health.heal(1e9); this.hero.energy.fill(); }

  private at(ahead: number, side: number) {
    const { x, z, heading: h } = this.mark;
    return { x: x + Math.sin(h) * ahead + Math.cos(h) * side, z: z + Math.cos(h) * ahead - Math.sin(h) * side };
  }

  /** `real` seconds went by. */
  update(real: number) {
    const { hero, now, want, mark } = this, dt = this.fight.pace(Math.min(0.05, real));
    if (!now) return;
    this.time += dt; this.t += dt;
    const { t } = this, done = t > now.length;
    want.set(0, 0, 0);
    let face: number | undefined;
    for (let a; (a = now.acts[this.act]) && t >= a.at; this.act++) hero.act(a.move ?? (a.role ? hero.forms.list.find((o) => o.role === a.role)!.move : this.move), mark.heading, a.far);
    for (; now.struck && t >= (now.struck[this.blow] ?? Infinity); this.blow++) {
      const near = this.men.filter((m) => m.mesh.parent).sort((a, b) => a.pos.distanceTo(hero.pos) - b.pos.distanceTo(hero.pos))[0];
      near.lunge(hero.pos);
      this.fight.strike(hero, { from: near, damage: 1, kind: 'practice' });
    }
    if (now.walk && t > now.walk[0] && t < now.walk[1]) want.set(Math.sin(mark.heading), 0, Math.cos(mark.heading)).multiplyScalar(now.walk[2]);
    if (done) { // back to the mark on his own feet, so the picture never jumps
      const dx = mark.x - hero.pos.x, dz = mark.z - hero.pos.z, d = Math.hypot(dx, dz);
      if (d > 0.3 && !this.resting) want.set(dx / d, 0, dz / d).multiplyScalar(Math.min(1, 0.25 + d * 0.5));
      else {
        this.resting += dt; face = mark.heading;
        if (this.resting > REST && Math.abs(wrap(hero.heading - mark.heading)) < 0.05) { this.begin(); this.round(); }
      }
    }
    const clock = U.uTime.value;
    hero.update(dt, clock, want, face);
    for (const m of this.men) m.update(dt, done);
    this.fx.update(dt, clock);
  }

  /** Where the camera should look, and from how far. */
  get view() { return { at: this.middle, wide: this.wide, kick: this.fx.kick }; }
}

/** The nearest place to `from` where nothing stands in the way of a leap: level, open ground, well inside the rim. Takes some hundredths of a second. */
export function clearing(from: { x: number; z: number }) {
  let best = { ...from, heading: 1.2 }, least = Infinity;
  for (let r = 0; r < 40 && r * 0.05 < least; r += 1) for (let i = 0; i < Math.max(1, r * 4); i++) {
    const a = (i / Math.max(1, r * 4)) * Math.PI * 2, x = from.x + Math.sin(a) * r, z = from.z + Math.cos(a) * r;
    if (edgeDist(x, z) < 2.4) continue;
    const near = BLOCKERS.filter((b) => Math.abs(b.x - x) < 14 && Math.abs(b.z - z) < 18), broad = near.filter((b) => b.r > 0.6); // pots and posts hide little
    const free = (px: number, pz: number, room: number) => near.every((b) => Math.hypot(b.x - px, b.z - pz) > b.r + room) && edgeDist(px, pz) > room + 0.8;
    if (!free(x, z, 1.6)) continue;
    const y = floorAt(x, z);
    for (const heading of [1.25, 0.95, 1.55]) {
      const sx = Math.sin(heading), sz = Math.cos(heading);
      let bad = r * 0.05 + Math.abs(heading - 1.25);
      for (let d = -2; d <= 7 && bad < least; d += 1) {
        const px = x + sx * d, pz = z + sz * d;
        if (!free(px, pz, 1.6)) bad += 4; else if (!free(px, pz, 2.6)) bad += 0.5;
        bad += Math.abs(floorAt(px, pz) - y) * 4;
        for (const side of [2.5, 4, 5.5, 7]) if (broad.some((b) => Math.hypot(b.x - px, b.z - pz - side) < b.r + 0.8)) bad += 2; // it would be in front of the camera
      }
      if (bad < least) { least = bad; best = { x, z, heading }; }
    }
  }
  return best;
}
