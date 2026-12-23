import * as THREE from 'three';
import { DIFFICULTY } from '../game/difficulty';
import { floorAt } from '../game/ground';
import { Feet, type Model } from './body';
import { damp, wrap } from '../game/ease';
import { type Arena, ease, Enemy, type Nature, type Rank } from './enemy';
import type { Ending } from './remains';

export const RUINBOUND: Nature = {
  kind: 'ruinbound', surface: 'stone', health: 290, damage: 15, radius: 1.05, height: 2.9, weight: 9, scale: 1, nimble: 3, turning: 1.7, menace: 0.7, balance: { size: 9, opens: 2.2, gain: 1 },
};

const SHUT = 0.6, OPEN = 1.6; // share of a blow that gets through while its chest is closed, and while it stands open
const LIFT = 1.25, HOLD = 0.7, SPENT = 2.1; // slam: seconds of warning, of which it still turns, and with its chest open after
const AHEAD = 2.35, WIDE = 2.05; // where the slam lands, and how wide
const SWEEP = 0.95, SWEEP_HOLD = 0.4, REACH = 3.5, ARC = 1.25, SWUNG = 0.9; // for whoever stays close or gets beside it
const DRAG = 1.15, DRAG_HOLD = 0.6, LONG = 8.5, NARROW = 1.7, RIDGE_SPENT = 1.4; // a ridge of stone thrown up toward whoever keeps away
const AGAIN = 0.75; // an elite slams twice, this many seconds after the first
const P = new THREE.Vector3(), Q = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

/** Too heavy to be thrown: its light goes out, its knees give way, and it comes down where it stood, block upon block. Only the top leans over with the blow. */
const END: Ending = {
  lasting: ['body', 'chest', 'sapling', 'slab_l', 'slab_r', 'arm_l', 'hand_l', 'arm_r', 'hand_r', 'leg_l', 'leg_r', 'shin_l', 'shin_r', 'rubble', 'head'], fan: 0.5, go: [0.5, 1], up: [0, 0.4], lies: 2.2,
  parts: {
    shin_l: { wait: 0, go: 0.3, up: 0, aside: 1.5, spin: 0.6 }, shin_r: { wait: 0, go: 0.3, up: 0, aside: -1.5, spin: 0.6 },
    leg_l: { wait: 0.02, go: 0.8, up: 0.3, aside: 0.9, spin: 2 }, leg_r: { wait: 0.02, go: 0.8, up: 0.3, aside: -0.9, spin: 2 }, rubble: { wait: 0.05, go: 0.2, up: 0, spin: 0.5 },
    body: { wait: 0.06, go: 0.2, up: 0, spin: 0.4, bed: -0.15 },
    slab_l: { wait: 0.1, go: 3.4, up: 1.6, aside: 0.45, spin: 5 }, slab_r: { wait: 0.12, go: 1.3, up: 0.6, aside: -0.8, spin: 2 },
    arm_l: { wait: 0.16, go: 1.1, up: 0.2, aside: 1.0, spin: 1 }, hand_l: { wait: 0.12, go: 0.9, up: 0, aside: 1.2, spin: 1 },
    chest: { wait: 0.18, go: 0.8, up: 0, spin: 0.9, bed: -0.42, stays: 0.2 }, sapling: { wait: 0.2, go: 1.9, up: 0.8, aside: -0.35, spin: 2.4 },
    arm_r: { wait: 0.2, go: 1.2, up: 0.2, aside: -1.0, spin: 1 }, hand_r: { wait: 0.24, go: 1.4, up: 0.4, aside: -0.8, spin: 1.2, bed: -0.2 },
    head: { wait: 0.22, go: 4.4, up: 1.6, aside: 0.1, spin: 5 },
  },
};

/**
 * Slow heavy of tumbled blocks. Closed, its stone takes much of every blow. After a slam its chest falls open for a moment: that is when to strike.
 * It is too slow to catch anyone, so it holds ground, sweeps those who stand beside it and throws a ridge of stone at those who keep away.
 */
export class Ruinbound extends Enemy {
  protected override ending = END;
  private feet: Feet;
  private wait: number; private ridge = 3; private slams = 0;
  // eased pose values. The drum goes round its shoulder: angle from hanging (0) over ahead (90) to overhead (180), and distance
  private sink = 1; private gape = 0; private swing = 50; private far = 2.2; private across = -1.4; private round = 0; private around = 0; private lean = 0; private twist = 0; private bright = 0; private thud = 0; private shake = 0;
  private drum = new THREE.Vector3(); private fist = new THREE.Vector3(); private set = false;

  constructor(model: Model, arena: Arena, x: number, z: number, heading: number, rank: Rank) {
    super(RUINBOUND, model, arena, x, z, heading, rank);
    this.wait = 0.3 + arena.rnd() * 0.5;
    this.feet = new Feet(this.body, [['leg_l'], ['leg_r']], floorAt);
    this.feet.onStep = () => { this.thud = 1; if (this.hunting) this.arena.fx.jolt(P.set(0, -0.12, 0)); };
    this.settle();
    this.feet.plant(1.12);
    this.settle();
  }

  get attacking() { return this.state === 'slam' || this.state === 'sweep' || this.state === 'drag' || (this.state === 'open' && this.slams > 0); }
  /** Its chest has fallen open and its light lies bare. */
  get bare() { return this.state === 'open' || this.state === 'stagger'; }

  lets() { return this.bare ? OPEN : SHUT; }

  /** Far too heavy to flinch. When its balance breaks, its chest falls open. */
  protected stagger() { return false; }
  protected override broken() { this.slams = 0; }

  protected think(dt: number) {
    const { hero, warnings, rnd } = this.arena, to = this.toHero(P), d = to.length(), size = this.body.root.scale.x;
    if (d > 1e-3) to.divideScalar(d);
    const facing = Math.atan2(to.x, to.z), off = Math.abs(wrap(facing - this.heading));
    this.wait -= dt * DIFFICULTY.tempo; this.ridge -= dt * DIFFICULTY.tempo;
    switch (this.state) {
      case 'wake':
        if (this.age > 0.5) this.face = facing;
        if (this.age > 1.5) this.go('stalk');
        break;
      case 'stalk': {
        this.face = facing;
        this.travel(Q.copy(to).multiplyScalar(THREE.MathUtils.clamp((d - 2.1 * size) * 1.2, 0, 1)), d > 11 ? 3.0 : 2.0);
        if (hero.down) { this.wait = 1; break; }
        if (this.wait > 0) break;
        const close = d < 2.0 * size;
        if (d < (REACH - 0.4) * size && (close || off > 0.7) && off < 1.9 && rnd() < 0.7) {
          if (!this.arena.turn(this, [SWEEP])) { this.wait = 0.15; break; }
          this.warning = warnings.start({ shape: 'fan', radius: REACH * size, arc: ARC }, this.pos, facing, SWEEP);
          this.go('sweep');
        } else if (d < (AHEAD + WIDE * 0.6) * size && off < 0.6) {
          this.slams = this.elite ? 2 : 1;
          if (this.arena.turn(this, this.slams > 1 ? [LIFT, LIFT * 2 + AGAIN] : [LIFT])) this.raise(); else { this.slams = 0; this.wait = 0.15; }
        } else if (d > 4 && d < LONG && off < 0.4 && this.ridge < 0) {
          if (!this.arena.turn(this, [DRAG])) { this.wait = 0.15; break; }
          this.warning = warnings.start({ shape: 'lane', length: LONG * size, width: NARROW * size }, this.pos, facing, DRAG);
          this.go('drag');
        }
        break;
      }
      case 'slam':
        if (this.age < HOLD) { this.face = facing; this.warning?.at.copy(this.landing()); }
        if (this.age >= LIFT) { this.slams--; this.land(this.landing().clone(), WIDE * size); this.blow('crush', 10, 1.9); this.go('open'); }
        break;
      case 'sweep':
        if (this.age < SWEEP_HOLD) this.face = facing;
        if (this.warning) { this.warning.at.copy(this.pos); if (this.age < SWEEP_HOLD) this.warning.heading = facing; else this.face = this.warning.heading; }
        if (this.age >= SWEEP) { this.arena.fx.billow(this.pos, 2.4, 14); this.blow('sweep', 13, 1.5, 0.7); this.go('swung'); }
        break;
      case 'swung':
        if (this.age > SWUNG) { this.wait = 0.5 + rnd() * 0.6; this.go('stalk'); }
        break;
      case 'drag':
        if (this.warning) { if (this.age < DRAG_HOLD) this.warning.heading = facing; this.face = this.warning.heading; this.warning.at.copy(this.pos); }
        if (this.age >= DRAG) {
          const s = Math.sin(this.warning?.heading ?? this.heading), c = Math.cos(this.warning?.heading ?? this.heading);
          for (let r = 2; r < LONG * size; r += 1.6) this.land(Q.set(this.pos.x + s * r, 0, this.pos.z + c * r).clone(), 0.8, 1.1);
          this.blow('ridge', 7, 1.6, 0.8);
          this.ridge = 5 + rnd() * 2;
          this.go('open');
          this.age = SPENT - RIDGE_SPENT; // a shorter chance
        }
        break;
      case 'open':
        if (this.slams > 0 && this.age > AGAIN) this.raise();
        else if (this.age > SPENT) { this.wait = 0.7 + rnd() * 0.6; this.go('stalk'); }
        break;
      case 'stagger':
        if (this.age > 0.6) { this.wait = 0.6; this.go('stalk'); }
        break;
    }
  }

  private raise() {
    const { warnings } = this.arena;
    this.warning = warnings.start({ shape: 'circle', radius: WIDE * this.body.root.scale.x }, this.landing(), 0, LIFT);
    this.go('slam');
  }

  private landing() { const s = this.body.root.scale.x * AHEAD, x = this.pos.x + Math.sin(this.heading) * s, z = this.pos.z + Math.cos(this.heading) * s; return Q.set(x, floorAt(x, z), z); }

  /** Stone meets stone: chips, dust and a jolt, and whatever can be broken there breaks. */
  private land(at: THREE.Vector3, reach: number, power = 1.8) {
    const { fx, fight } = this.arena;
    at.y = floorAt(at.x, at.z);
    fx.impact(at.clone().setY(at.y + 0.2), { dir: UP.clone(), surface: 'stone', power, floor: at.y });
    if (power > 1.4) { fx.billow(at, reach, 18); fx.jolt(P.set(0, -1.7, 0)); }
    for (const prop of fight.within('prop', at, reach)) fight.strike(prop, { from: null, dir: prop.pos.clone().sub(at), damage: this.damage * 2, kind: 'crush', power: 1.6 });
  }

  /** Its stone goes dull, so nobody takes the heap for something that still stands. */
  protected override mourn() { this.body.dull.value = 0.3 * ease(0.1, 1, this.body.remains!.age); }

  protected animate(dt: number) {
    const { body, state, age } = this, t = this.arena.time, seed = this.home.x + this.home.z * 1.3, asleep = state === 'asleep', v = Math.hypot(this.vel.x, this.vel.z);
    const slam = state === 'slam', drag = state === 'drag', full = slam ? LIFT : DRAG;
    const up = slam || drag ? ease(0, full * 0.62, age) * (1 - ease(full - 0.15, full, age)) : 0, down = slam || drag ? ease(full - 0.15, full, age) : 0;
    const stuck = state === 'open' ? 1 - ease(SPENT - 0.6, SPENT, age) : 0, dazed = state === 'stagger' ? 1 - ease(0.25, 0.6, age) : 0, bare = Math.max(stuck, dazed);
    const wound = state === 'sweep' ? ease(0, SWEEP * 0.6, age) : 0, through = state === 'sweep' ? ease(SWEEP - 0.17, SWEEP + 0.03, age) : state === 'swung' ? 1 : 0, sweeping = state === 'sweep' ? ease(0, 0.3, age) : state === 'swung' ? 1 - ease(SWUNG * 0.45, SWUNG, age) : 0;
    const quick = down > 0 || (state === 'open' && age < 0.2);
    this.sink = damp(this.sink, asleep ? 1 : 0, asleep ? 2.5 : 3.6, dt);
    this.gape = damp(this.gape, bare > 0.05 ? 1 : 0, bare > 0.05 ? 13 : 6, dt);
    this.swing = damp(this.swing, down || stuck ? 48 : 50 + up * (drag ? 118 : 158), quick ? 40 : 9, dt);
    this.far = damp(this.far, down || stuck ? 3.05 : 2.15 + up * 0.35, quick ? 40 : 8, dt);
    this.across = damp(this.across, down || stuck || up ? -0.45 : -1.35, 9, dt);
    this.round = damp(this.round, sweeping, 12, dt);
    this.around = damp(this.around, state === 'sweep' || state === 'swung' ? -0.95 - wound * 0.65 + through * 2.9 : -0.9, through ? 34 : 9, dt);
    this.lean = damp(this.lean, down || stuck ? 0.62 : -up * 0.26 + dazed * 0.3 + Math.min(0.1, v * 0.05), quick ? 30 : 8, dt);
    this.twist = damp(this.twist, (state === 'sweep' || state === 'swung' ? -wound * 0.55 + through * 1.15 : 0) + up * -0.18, through ? 30 : 9, dt);
    this.thud = damp(this.thud, 0, 9, dt);
    this.shake = damp(this.shake, (state === 'wake' ? Math.sin(Math.PI * Math.min(1, age / 1.3)) : 0) + up * 0.3 + (0), 12, dt);
    this.bright = damp(this.bright, asleep ? 0.02 : 0.75 + up * 1.7 + wound * (1 - through) * 1.6 + this.gape * (1.3 + 0.5 * Math.sin(t * 9)), 10, dt);
    body.glow = this.bright;

    const breath = asleep ? 0 : Math.sin(t * 1.5 + seed), tremble = this.shake * Math.sin(t * 43 + seed) * 0.02, sway = Math.sin(this.age * 3.4) * 0.05 * Math.min(1, v * 0.6), S = this.sink, G = this.gape;
    body.pose('body', this.lean * 0.45 + S * 0.42, this.twist * 0.4, sway + tremble + dazed * Math.sin(age * 5) * 0.09, 0, -S * 0.36 - (down + stuck) * 0.20 - this.thud * 0.05 + up * 0.05, this.lean * 0.25);
    body.pose('chest', this.lean * 0.55 + S * 0.22 + breath * 0.012, this.twist * 0.6, -sway * 0.6 + tremble, 0, -S * 0.12 + breath * 0.012, 0);
    for (const [n, k] of [['slab_l', 1], ['slab_r', -1]] as const) body.pose(n, 0, k * G * 0.55, k * -G * 0.22, k * G * 0.16, G * 0.03 + breath * 0.006, -G * 0.02 + tremble);
    body.pose('heart', 0, t * 0.7, 0, 0, Math.sin(t * 2.2) * 0.02, G * 0.12, 0.92 + G * 0.35 + 0.06 * Math.sin(t * 5));
    body.pose('head', S * 0.5 - this.lean * 0.5 - G * 0.18, (this.face === null ? 0 : THREE.MathUtils.clamp(wrap(this.face - this.heading), -0.7, 0.7)) - this.twist * 0.5 + dazed * Math.sin(age * 6) * 0.3, dazed * 0.2, 0, -S * 0.16, -S * 0.08);
    body.pose('sapling', this.lean * -0.25 + Math.sin(t * 1.9 + seed) * 0.03 - this.thud * 0.1, 0, Math.sin(t * 1.4 + seed) * 0.05 + tremble * 3);
    body.pose('rubble', 0, asleep ? 0.4 : t * 0.55 + G * 2, 0, 0, -S * 1.35 + breath * 0.05 - G * 0.35, 0, 1 + G * 0.12);
    body.root.updateMatrixWorld(true);

    // hands in its own axes: x to its left, z ahead. The drum swings in a circle around the shoulder, so it passes over the head and never through it.
    const s = body.root.scale.x, c = Math.cos(this.heading), n = Math.sin(this.heading), put = (o: THREE.Vector3, x: number, y: number, z: number, k: number) => {
      P.set(this.pos.x + (c * x + n * z) * s, this.pos.y + y * s, this.pos.z + (-n * x + c * z) * s);
      if (this.set) o.lerp(P, 1 - Math.exp(-k * dt)); else o.copy(P);
    };
    const a = THREE.MathUtils.degToRad(this.swing), R = this.round, w = this.around, drop = S * 0.75;
    const x = THREE.MathUtils.lerp(this.across, Math.sin(w) * 2.75, R), y = THREE.MathUtils.lerp(2.14 - Math.cos(a) * this.far, 0.62, R), z = THREE.MathUtils.lerp(Math.sin(a) * this.far, Math.cos(w) * 2.75, R);
    put(this.drum, x, Math.max(0.12, y - drop - G * 0.1), z - S * 0.35, 60);
    const stride = Math.sin(this.feet.feet[0].k * Math.PI) * 0.22 * Math.min(1, v);
    put(this.fist, 1.32 - up * 0.1 + dazed * 0.2, Math.max(0.05, 0.42 + breath * 0.02 - S * 0.4 + up * 0.35 - stuck * 0.3 + R * 0.4), 0.42 + stride - up * 0.7 + stuck * 0.55 - R * 0.5 + S * 0.25, 18);
    this.set = true;
    body.reach('arm_r', this.drum);
    body.reach('arm_l', this.fist);
    this.feet.update(dt, this.vel, { time: 0.46, slack: 0.12 + v * 0.22, lift: 0.24 }, 1.12 + (down + stuck) * 0.1 + S * 0.15);
  }
}
