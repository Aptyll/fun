import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import type { Combat, Fighter } from '../game/combat';
import { floorAt, glide } from '../game/ground';
import type { Pipeline } from '../render/pipeline';
import { type Attack, ATTACKS } from './attacks';
import type { Forms } from './forms';
import type { Hero } from './hero';
import { Bowl, WatchFx } from './watchfirefx';

/** Every number of the watchfire. Damage is a share of a plain blow, lengths are metres, times are seconds. */
export const WATCH = {
  seconds: 12,
  /** How far it strikes, and how close to it a blow of the hero's must land to wake it. */
  reach: 3.4,
  /** Each time it wakes. `apart`: the least time between two. */
  flare: { damage: 0.16, push: 1.2, power: 0.45, apart: 0.3 },
  ahead: 0.95,
  twin: { aside: 2.1, damage: 0.65, reach: 0.85 },
  recall: { speed: 17, wide: 1.1, damage: 1.5, push: 5, power: 1.3, /** So one press too many doesn't take it away at once. */ after: 0.4 },
  /** Two uses with twin fires. More would only be clutter. */
  most: 4,
};

interface Fire { bowl: Bowl; at: THREE.Vector3; reach: number; share: number; born: number; until: number; next: number; woken: boolean }
interface Flight { at: THREE.Vector3; met: Set<Fighter>; share: number }

/** Watchfire: a small fire the hero sets down. It strikes all around once, and again whenever he lands a blow on someone near it. */
export class Watchfire {
  /** The iron, among solid things, and the fire, among lights. */
  readonly solid = new THREE.Group(); readonly light = new THREE.Group();
  private bowls: Bowl[]; private show: WatchFx;
  private fires: Fire[] = [];
  private flights: Flight[] = [];
  private clock = 0;

  constructor(pipe: Pipeline, private hero: Hero, private combat: Combat, private forms: Forms, private cut: (target: Fighter, how: Attack, from: THREE.Vector3) => void) {
    this.bowls = Array.from({ length: WATCH.most }, () => new Bowl(pipe));
    this.solid.add(...this.bowls.map((b) => b.iron));
    this.show = new WatchFx(pipe, combat.fx, forms);
    this.light.add(...this.bowls.map((b) => b.fire), this.show.rings.mesh);
    combat.on('hit', (h) => {
      if (h.from !== hero || h.echo || h.kind === 'watchfire' || h.target.side !== 'enemy') return;
      const { pos, radius } = h.target;
      for (const f of this.fires) if (this.clock >= f.next && Math.hypot(pos.x - f.at.x, pos.z - f.at.z) - radius <= f.reach) f.woken = true;
    });
  }

  /** Pressing again would call the fire back. */
  get waiting() { return this.forms.has('homefire') && this.fires.some((f) => this.clock - f.born > WATCH.recall.after); }

  /** Sets the fire down in front of the hero, or one on each side of him. */
  plant() {
    const { hero, forms, combat } = this, { pos, heading } = hero, twin = forms.has('twin'), A = ATTACKS.watchfire!, share = twin ? WATCH.twin.damage : 1;
    const fx = Math.sin(heading), fz = Math.cos(heading), felt = new Set<Fighter>();
    for (const side of twin ? [-1, 1] : [0]) {
      const at = pos.clone(), x = fx * WATCH.ahead * (side ? 0.4 : 1) + fz * side * WATCH.twin.aside, z = fz * WATCH.ahead * (side ? 0.4 : 1) - fx * side * WATCH.twin.aside;
      for (let i = 0; i < 6; i++) glide(at, x / 6, z / 6, 0.24); // never inside a rock or over the edge
      at.y = floorAt(at.x, at.z);
      while (this.fires.length >= WATCH.most) this.end(this.fires[0]);
      const reach = WATCH.reach * (twin ? WATCH.twin.reach : 1) * hero.stats.now.reach, bowl = this.bowls.find((b) => !this.fires.some((f) => f.bowl === b))!;
      bowl.place(at, reach, WATCH.seconds, this.show.tone, this.show.grow);
      this.fires.push({ bowl, at, reach, share, born: this.clock, until: this.clock + WATCH.seconds, next: this.clock + WATCH.flare.apart, woken: false });
      this.show.strike(at, reach, true);
      for (const kind of ['enemy', 'prop'] as const) for (const f of combat.within(kind, at, reach)) if (!felt.has(f)) { felt.add(f); this.cut(f, A, at); }
    }
    sounds.play('watch.set', { at: pos });
  }

  /** The fire leaves its bowls and flies back to the hero. */
  recall() {
    for (const f of [...this.fires]) {
      this.flights.push({ at: f.at.clone().setY(f.at.y + 0.75), met: new Set(), share: f.share });
      this.end(f);
    }
    sounds.play('watch.home', { at: this.hero.pos });
  }

  private end(f: Fire) { f.bowl.out(); this.fires.splice(this.fires.indexOf(f), 1); }

  update(dt: number) {
    const { combat, hero } = this, { flare, recall } = WATCH;
    this.clock += dt;
    for (const f of [...this.fires]) {
      if (this.clock >= f.until) { sounds.play('watch.out', { at: f.at }); this.end(f); continue; }
      if (!f.woken) continue;
      f.woken = false; f.next = this.clock + flare.apart;
      f.bowl.flare(); this.show.strike(f.at, f.reach, false); sounds.play('watch.flare', { at: f.at });
      for (const e of combat.within('enemy', f.at, f.reach)) if (!(e as Fighter & { asleep?: boolean }).asleep) { this.show.lick(f.at, e.pos.clone().setY(e.pos.y + e.height * 0.5)); this.cut(e, { damage: flare.damage * f.share, push: flare.push, power: flare.power, reach: f.reach, ahead: 0, arc: Math.PI }, f.at); }
    }
    for (const w of [...this.flights]) {
      const x = hero.pos.x - w.at.x, z = hero.pos.z - w.at.z, d = Math.hypot(x, z), go = Math.min(d, recall.speed * dt), was = w.at.clone();
      if (d > 1e-3) { w.at.x += (x / d) * go; w.at.z += (z / d) * go; }
      w.at.y = floorAt(w.at.x, w.at.z) + 0.75;
      this.show.streak(was, w.at, recall.wide, dt);
      for (const kind of ['enemy', 'prop'] as const) for (const e of combat.within(kind, w.at, recall.wide)) if (!w.met.has(e)) { w.met.add(e); this.cut(e, { damage: recall.damage * w.share, push: recall.push, power: recall.power, reach: recall.wide, ahead: 0, arc: Math.PI }, was); }
      if (d - go < 0.4) { this.flights.splice(this.flights.indexOf(w), 1); this.show.home(hero.pos); }
    }
    for (const b of this.bowls) b.update(dt);
    this.show.rings.update(dt);
  }

  clear() { this.fires = []; this.flights = []; for (const b of this.bowls) b.clear(); this.show.rings.clear(); }
}
