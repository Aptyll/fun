import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import type { Hit } from '../game/combat';
import { floorAt } from '../game/ground';
import type { Telegraph } from '../world/telegraph';
import { Feet, type Model } from './body';
import { type Arena, damp, ease, Enemy, type Nature, type Rank } from './enemy';

export const NIGHTBLOOM: Nature = {
  kind: 'nightbloom', surface: 'petal', health: 105, damage: 12, radius: 0.65, height: 1.5, weight: 3.5, scale: 1.25, nimble: 5, turning: 4, menace: 0.42,
};

const OPEN = 0.85, GAP = 1.05; // seconds to unfold, and between rings
const RING = { time: 1.35, radius: 7.6, from: 2.9, width: 0.85 }; // they rise outside the sword's reach (about 2.3 m), so whoever is close enough to strike is safe from them
const BREW = 0.6; // seconds in which the next ring gathers
const LINGER = 0.75, SNAP = 0.85, SNAPS = 2.9; // stays open after the last ring, then warns before it snaps shut on whoever is near
const P = new THREE.Vector3(), Q = new THREE.Vector3(), POLLEN = new THREE.Color(1.0, 0.72, 0.34);

/**
 * Armoured flower. Shut, it shrugs off almost anything. To send out its rings of sparks it has to open, and right beside it is the one place
 * they do not reach: step in, strike, and be gone before it snaps shut.
 */
export class Nightbloom extends Enemy {
  protected lasting = ['petal_1', 'petal_2', 'petal_3', 'petal_4', 'petal_5', 'petal_6'];
  protected puffs = 3;
  private feet: Feet;
  private wait: number; private spin: number;
  private left = 0; private next = 0; private rings: { warning: Telegraph; end: number; hit: boolean }[] = []; private firm = false; private brewed = false;
  // eased pose values
  private shut = 1; private sink = 1; private bright = 0; private pulse = 0; private step = 0;

  constructor(model: Model, arena: Arena, x: number, z: number, heading: number, rank: Rank) {
    super(NIGHTBLOOM, model, arena, x, z, heading, rank);
    this.spin = arena.rnd() < 0.5 ? -1 : 1;
    this.wait = 0.5 + arena.rnd() * 1.2;
    this.feet = new Feet(this.body, [['leg_fl', 'leg_br'], ['leg_fr', 'leg_bl']], floorAt);
    this.feet.onStep = () => { this.step = 1; };
    this.settle();
    this.feet.plant();
    this.settle();
  }

  /** While its rings travel, others may take their turn. */
  get attacking() { return this.state === 'open' || this.state === 'snap'; }
  private get bare() { return this.state === 'bloom' || this.state === 'snap' || this.state === 'reel' || (this.state === 'open' && this.age > OPEN * 0.5); }

  guard() { return this.asleep ? 1 : this.state === 'reel' ? 1.4 : this.bare ? 1.15 : 0.12; }

  /** Once per opening, a heavy blow stuns it and ends its rings. */
  protected stagger(hit: Hit) {
    if (!this.bare || this.firm || hit.power <= 1.4) return false;
    this.firm = true;
    return true;
  }

  protected drop() { super.drop(); for (const r of this.rings) r.warning.cancel(); this.rings = []; }

  protected think(dt: number) {
    const { hero, warnings, rnd, time } = this.arena, to = this.toHero(P), d = to.length();
    if (d > 1e-3) to.divideScalar(d);
    const facing = Math.atan2(to.x, to.z);
    this.sweep();
    switch (this.state) {
      case 'wake':
        this.face = facing;
        if (this.age > 0.8) { if (this.eager) this.wait = 0; this.go('stalk'); }
        break;
      case 'stalk': {
        this.face = facing;
        this.wait -= dt;
        const far = THREE.MathUtils.clamp((d - 4) * 0.7, -0.8, 1);
        this.travel(Q.set(to.z, 0, -to.x).multiplyScalar(this.spin * 0.5 * (1 - Math.abs(far))).addScaledVector(to, far), d > 8 ? 3.4 : 1.9);
        if (hero.down) { this.wait = 1; break; }
        if (this.wait < 0 && d < 6.6 && this.arena.turn(this, this.beats(d))) {
          this.left = this.rounds;
          this.firm = false;
          this.go('open');
          this.brew(OPEN);
          sounds.play('break.leaf', { at: this.pos, pitch: -5 });
        }
        break;
      }
      case 'open':
        if (this.age >= OPEN) { this.next = 0; this.brewed = true; this.go('bloom'); }
        break;
      case 'bloom':
        this.next -= dt;
        if (this.left && !this.brewed && this.next < BREW) this.brew(this.next);
        if (this.left && this.next <= 0) {
          this.left--; this.next = GAP; this.pulse = 1; this.warning = null; this.brewed = false;
          this.rings.push({ warning: warnings.start({ shape: 'wave', radius: RING.radius, width: RING.width, from: RING.from }, this.pos, 0, RING.time), end: time + RING.time, hit: false });
          this.arena.fx.burst(this.body.point('fx_pollen', Q), POLLEN, 0.35, this.pos.y);
          sounds.play('hit.arcane', { at: this.pos, pitch: 5 });
        } else if (!this.left && this.next <= GAP - LINGER) {
          this.go('snap');
          this.warning = warnings.start({ shape: 'circle', radius: SNAPS }, this.pos, 0, SNAP);
          sounds.play('hit.leaf', { at: this.pos, pitch: -6, gain: 3 });
        }
        break;
      case 'snap':
        if (this.age >= SNAP) {
          this.blow('snap', 10, 1.5);
          this.arena.fx.billow(this.pos, 1.8, 12);
          sounds.play('hit.heavy', { at: this.pos, pitch: 5 });
          this.wait = 2.2 + rnd() * 1.4;
          this.go('stalk');
        }
        break;
      case 'stagger': this.go('reel'); break;
      case 'reel':
        if (this.age > 1.9) { this.wait = 1.6 + rnd(); this.go('stalk'); }
        break;
    }
  }

  private get rounds() { return this.elite || this.health.ratio < 0.5 ? 3 : 2; }

  /** When each ring reaches a hero `d` metres away, and when the flower snaps shut. */
  private beats(d: number) {
    const reach = OPEN + (Math.max(0, d - RING.from) / (RING.radius - RING.from)) * RING.time, n = this.rounds;
    return [...Array.from({ length: n }, (_, i) => reach + i * GAP), OPEN + (n - 1) * GAP + LINGER + SNAP];
  }

  /** Paints the band a ring is about to rise from, so the first step of it is never a surprise. */
  private brew(seconds: number) {
    this.brewed = true;
    this.warning = this.arena.warnings.start({ shape: 'fan', radius: RING.from + RING.width / 2, from: RING.from - RING.width / 2, arc: Math.PI }, this.pos, 0, seconds);
  }

  /** Rings hurt where they pass. A dodge goes through them. */
  private sweep() {
    const { hero, fight, time } = this.arena;
    for (const r of this.rings) if (!r.hit && Math.abs(hero.pos.y - this.pos.y) < 0.8 && r.warning.covers(hero.pos, 0) && !hero.safe) {
      r.hit = true;
      fight.strike(hero, { from: this, kind: 'ring', damage: this.damage * 0.8, push: 4, power: 1.1 });
    }
    this.rings = this.rings.filter((r) => time < r.end);
  }

  protected animate(dt: number) {
    const { body, state, age } = this, t = this.arena.time, seed = this.home.x + this.home.z * 2.1, asleep = state === 'asleep', v = Math.hypot(this.vel.x, this.vel.z);
    const open = state === 'open' ? ease(0.1, OPEN, age) : state === 'bloom' || state === 'reel' ? 1 : state === 'snap' ? 1 + 0.22 * ease(0, SNAP * 0.7, age) - 1.22 * ease(SNAP - 0.08, SNAP, age) : 0;
    const reel = state === 'reel' ? 1 - ease(1.5, 1.9, age) : 0, tense = state === 'snap' ? ease(0, SNAP, age) : 0;
    this.shut = damp(this.shut, 1 - open, state === 'snap' || state === 'stalk' ? 40 : 14, dt);
    this.sink = damp(this.sink, asleep ? 1 : state === 'bloom' || state === 'open' || state === 'snap' ? 0.35 : reel * 0.4, asleep ? 4 : 7, dt);
    this.pulse = damp(this.pulse, 0, 5, dt); this.step = damp(this.step, 0, 12, dt);
    this.bright = damp(this.bright, asleep ? 0.12 + 0.08 * Math.sin(t * 1.2 + seed) : 0.7 + open * 0.9 + this.pulse * 2.4 + tense * 1.6 - reel * 0.5, 18, dt);
    body.glow = this.bright;

    const sway = Math.sin(t * 1.5 + seed) * 0.05 * (asleep ? 0.5 : 1), waddle = Math.sin(t * 7) * 0.07 * Math.min(1, v);
    body.pose('body', v * 0.05, 0, waddle + reel * Math.sin(age * 9) * 0.12, 0, -this.sink * 0.3 - this.step * 0.025 + this.pulse * 0.06, 0);
    body.pose('head', reel * 0.25 - this.pulse * 0.12, reel * Math.sin(age * 7) * 0.4, sway + reel * Math.cos(age * 9) * 0.2, 0, -0.1 * this.shut, 0, 1 - 0.12 * this.shut + 0.06 * this.pulse);
    for (let k = 0; k < 6; k++) {
      const n = `petal_${k + 1}`, a = -Math.PI / 2 + (k * Math.PI) / 3, flutter = Math.sin(t * 3 + k * 1.7 + seed) * 0.03 * (1 - this.shut) + tense * Math.sin(t * 50 + k) * 0.05 * open;
      body.pose(n);
      // each petal turns about its own hinge line, across the way it points
      body.parts[n].bone.quaternion.setFromAxisAngle(P.set(-Math.sin(a), 0, -Math.cos(a)), -1.01 * this.shut + flutter + reel * 0.2 + this.pulse * 0.16);
    }
    this.feet.update(dt, this.vel, { time: 0.17, slack: 0.08 + v * 0.08, lift: 0.14 }, 1 + this.sink * 0.15);
  }
}
