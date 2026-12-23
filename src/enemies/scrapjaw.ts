import * as THREE from 'three';
import { DIFFICULTY } from '../game/difficulty';
import { sounds } from '../audio/sounds';
import type { Hit } from '../game/combat';
import { floorAt } from '../game/ground';
import { settings } from '../game/settings';
import { Feet, type Model } from './body';
import { type Arena, damp, ease, Enemy, type Nature, type Rank } from './enemy';

export const SCRAPJAW: Nature = {
  kind: 'scrapjaw', surface: 'metal', health: 150, damage: 14, radius: 0.85, height: 1.8, weight: 3.2, scale: 1, nimble: 4, turning: 4.5, menace: 0.5,
};

const LOAD = 0.95, RECOIL = 0.7, AIR = 1.15; // mortar: glow builds, body settles, shell in the air
const GAP = 0.36, SHOTS = [0, 1, 2].map((i) => LOAD + AIR + i * GAP); // between the shells of a salvo, and when each lands
const OPEN = 0.62, REACH = 2.9, ARC = 0.8, AFTER = 1.05; // bite
const P = new THREE.Vector3(), Q = new THREE.Vector3();

/** Walking mortar. Keeps its distance and lobs mist; bites whoever comes close, then stands open for a moment. */
export class Scrapjaw extends Enemy {
  private feet: Feet;
  private spin: number; private reload: number; private hunger = 0.6; private firm = 0;
  private salvo = 0;
  private sink = 1; private jaw = 0; private barrel = 0; private bright = 0; private pitch = 0; private lunge = 0; private clank = 0;

  constructor(model: Model, arena: Arena, x: number, z: number, heading: number, rank: Rank) {
    super(SCRAPJAW, model, arena, x, z, heading, rank);
    this.spin = arena.rnd() < 0.5 ? -1 : 1;
    this.reload = 0.5 + arena.rnd() * 0.8;
    this.feet = new Feet(this.body, [['leg_fl', 'leg_br'], ['leg_fr', 'leg_bl']], floorAt);
    this.feet.onStep = () => { this.clank = 1; };
    this.settle();
    this.feet.plant(0.92);
    this.settle();
  }

  get attacking() { return this.state === 'load' || this.state === 'bite'; }

  /** Only a heavy blow rocks it, and not twice in a row. */
  protected stagger(hit: Hit) {
    if (hit.power <= 1.4 || this.firm > 0) return false;
    this.firm = 3.5;
    return true;
  }

  protected think(dt: number) {
    const { hero, warnings } = this.arena, to = this.toHero(P), d = to.length();
    if (d > 1e-3) to.divideScalar(d);
    const facing = Math.atan2(to.x, to.z);
    this.reload -= dt * DIFFICULTY.tempo; this.hunger -= dt; this.firm -= dt;
    switch (this.state) {
      case 'wake':
        this.face = facing;
        if (this.age > 0.95) this.go('stalk');
        break;
      case 'stalk': {
        this.face = facing;
        if (Math.sin(this.age * 0.7 + this.home.x) > 0.995) this.spin *= -1;
        const back = d < 5.5 ? -1 : d > 9 ? 1 : 0, dir = Q.set(to.z, 0, -to.x).multiplyScalar(this.spin * (back ? 0.35 : 0.7)).addScaledVector(to, back);
        this.travel(dir, d > 12 ? 3.4 : 1.9);
        if (hero.down) break;
        const shells = this.elite || this.health.ratio < 0.5 ? 3 : 1; // a damaged one stops saving them
        if (d < REACH + 0.2 && this.hunger < 0 && this.arena.turn(this, [OPEN])) {
          this.warning = warnings.start({ shape: 'fan', radius: REACH * this.body.root.scale.x, arc: ARC }, this.pos, this.heading, OPEN);
          this.go('bite');
          sounds.play('chest.creak', { at: this.pos, pitch: -4 }); // the jaw opens
        } else if (d > 3.4 && d < 13 && this.reload < 0 && this.arena.turn(this, SHOTS.slice(0, shells), true)) {
          this.salvo = shells;
          this.go('load');
          sounds.play('step.metal', { at: this.pos, pitch: -5 });
        }
        break;
      }
      case 'load':
        this.face = facing;
        if (this.age > LOAD) { this.fire(); this.go('recoil'); }
        break;
      case 'recoil':
        if (this.age > RECOIL) { this.reload = 1.7 + this.arena.rnd() * 1.2; this.go('stalk'); }
        break;
      case 'bite':
        if (this.age < OPEN * 0.5) { this.face = facing; if (this.warning) { this.warning.heading = this.heading; this.warning.at.copy(this.pos); } }
        if (this.age > OPEN) { sounds.play('swing.heavy', { at: this.pos, pitch: -4 }); this.blow('bite', 8, 1.6, 1.1); this.go('chewed'); }
        break;
      case 'chewed': // jaw stuck in the paving: the moment to strike back
        if (this.age > AFTER) { this.hunger = 1.1; this.go('stalk'); }
        break;
      case 'stagger':
        if (this.age > 0.75) this.go('stalk');
        break;
    }
  }

  private fire() {
    const { hero, hazards, rnd } = this.arena, from = this.body.point('mortar', new THREE.Vector3(), 0, 0.75, 0.3);
    for (let i = 0; i < this.salvo; i++) {
      const lead = 0.25 + rnd() * 0.35, at = hero.pos.clone().addScaledVector(hero.vel, lead);
      if (i) { const a = this.heading + Math.PI / 2 * (i === 1 ? 1 : -1); at.x += Math.sin(a) * (2.4 + rnd()); at.z += Math.cos(a) * (2.4 + rnd()); }
      hazards.lob(this, from, at, AIR + i * GAP, 1.5, this.damage);
    }
    sounds.play('hit.heavy', { at: this.pos, pitch: 4, gain: -3 });
    this.arena.fx.impact(from, { dir: new THREE.Vector3(0, 1, 0), surface: 'metal', power: 0.6, floor: this.pos.y });
  }

  protected animate(dt: number) {
    const { body, state, age } = this, t = this.arena.time, seed = this.home.x + this.home.z * 1.3, hidden = state === 'asleep', v = Math.hypot(this.vel.x, this.vel.z);
    const load = state === 'load' ? ease(0, LOAD, age) : 0, recoil = state === 'recoil' ? Math.exp(-age * 6) : 0;
    const open = state === 'bite' ? ease(0, OPEN * 0.7, age) : 0, snap = state === 'chewed' ? 1 - ease(AFTER * 0.6, AFTER, age) : 0, hit = state === 'stagger' ? 1 - ease(0.2, 0.75, age) : 0;
    this.sink = damp(this.sink, hidden ? 1 : load * 0.3 + recoil * 0.5 + snap * 0.45 + hit * 0.35, hidden ? 3 : state === 'wake' ? 6 : 18, dt);
    this.jaw = damp(this.jaw, open * 0.75 + load * 0.3 + (hidden ? -0.1 : 0.08 + 0.05 * Math.sin(t * 2.4 + seed)) + hit * 0.4, snap && age < 0.15 ? 60 : 16, dt);
    this.barrel = damp(this.barrel, load * -0.22 + recoil * 0.3 + (hidden ? 0.5 : 0), 20, dt);
    this.pitch = damp(this.pitch, open * -0.24 + snap * 0.3 - hit * 0.3 - recoil * 0.1 + (hidden ? 0.12 : 0), 16, dt);
    this.lunge = damp(this.lunge, open * -0.3 + snap * 0.55, state === 'chewed' ? 34 : 10, dt);
    this.clank = damp(this.clank, 0, 14, dt);
    const flicker = state === 'wake' && !settings.calm ? (Math.sin(t * 47) > 0 ? 1 : 0.15) : 1;
    this.bright = damp(this.bright, hidden ? 0.03 : (0.8 + load * 2.6 + open * 1.4 - snap * 0.45 - hit * 0.5) * flicker, 20, dt);
    body.glow = this.bright;
    const hum = hidden ? 0 : Math.sin(t * 31 + seed) * 0.004 + load * Math.sin(t * 70) * 0.012, sway = Math.sin(t * 1.4 + seed) * 0.02 * (hidden ? 0 : 1);
    body.pose('body', this.pitch, sway, sway + hit * Math.sin(age * 20) * 0.12, 0, -this.sink * 0.5 + hum - this.clank * 0.035, this.lunge);
    body.pose('jaw', this.jaw, 0, 0, 0, -Math.max(0, this.jaw) * 0.06, 0);
    body.pose('mortar', this.barrel, 0, 0, 0, -recoil * 0.22 - (hidden ? 0.1 : 0), 0);
    body.pose('stack', Math.sin(t * 40) * 0.02 * (v + load), 0, 0);
    for (const [n, x] of [['shell_l', 1], ['shell_r', -1]] as const) body.pose(n, 0, 0, -x * (load * 0.1 + hit * 0.12), x * load * 0.05, 0, 0);
    body.pose('shell_b', load * 0.12, 0, 0, 0, load * 0.03, -load * 0.04);
    this.feet.update(dt, this.vel, { time: 0.2, slack: 0.12 + v * 0.13, lift: 0.26 }, 1 + this.sink * (hidden ? -0.08 : 0.06));
  }
}
