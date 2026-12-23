import * as THREE from 'three';
import { DIFFICULTY } from '../game/difficulty';
import { floorAt } from '../game/ground';
import { settings } from '../game/settings';
import { Feet, type Model } from './body';
import { damp } from '../game/ease';
import { type Arena, ease, Enemy, type Nature, type Rank } from './enemy';
import type { Ending } from './remains';

export const SCRAPJAW: Nature = {
  kind: 'scrapjaw', surface: 'metal', health: 150, damage: 14, radius: 0.85, height: 1.8, weight: 3.2, scale: 1, nimble: 4, turning: 4.5, menace: 0.5, balance: { size: 5, opens: 1.7 },
};

const SHELL = 0.75; // of its damage: whoever fights from afar meets little else, and a bite is easier to see
const FAR = 1.8; // more seconds between salvos at someone 8 m off or further: an archer is never bitten, so shells came without a pause
const LOAD = 0.95, RECOIL = 0.7, AIR = 1.15; // mortar: glow builds, body settles, shell in the air
const GAP = 0.36, SHOTS = [0, 1, 2].map((i) => LOAD + AIR + i * GAP); // between the shells of a salvo, and when each lands
const OPEN = 0.62, REACH = 2.9, ARC = 0.8, AFTER = 1.05, DROP = 0.07; // bite: rears up and holds, reaches this far, half the opening, stands open afterwards; the fall itself, at the end of OPEN
const P = new THREE.Vector3(), Q = new THREE.Vector3();

/** Its legs fly off and the shell, all that was on it still in place, skids away spinning. */
const END: Ending = {
  fan: 0.4, go: [3, 6.2], up: [1.6, 3.6], lies: 2.1,
  parts: {
    body: { go: 4.4, up: 1.3, aside: 0, spin: 4, wait: 0.07, skids: true, tips: true, holds: ['shell_l', 'shell_r', 'shell_b', 'mortar'], stays: 0.3 },
    jaw: { go: 3.2 }, stack: { go: 7, up: 4.4 },
  },
};

/** Walking mortar. Keeps its distance and lobs mist; bites whoever comes close, then stands open for a moment. */
export class Scrapjaw extends Enemy {
  protected override ending = END;
  private skid = new THREE.Vector3(); // where it last left a mark
  private feet: Feet;
  private spin: number; private reload: number; private hunger = 0.6;
  private salvo = 0;
  private sink = 1; private jaw = 0; private barrel = 0; private bright = 0; private pitch = 0; private lunge = 0; private clank = 0; private rear = 0; private slam = 0; private squat = 0; // eased: up on its hind legs, both claws down ahead, squatting to fire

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

  /** Too heavy to flinch: only a broken balance stops it. */
  protected stagger() { return false; }

  protected think(dt: number) {
    const { hero, warnings } = this.arena, to = this.toHero(P), d = to.length();
    if (d > 1e-3) to.divideScalar(d);
    const facing = Math.atan2(to.x, to.z);
    this.reload -= dt * DIFFICULTY.tempo; this.hunger -= dt;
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
        } else if (d > 3.4 && d < 13 && this.reload < 0 && this.arena.turn(this, SHOTS.slice(0, shells), true)) {
          this.salvo = shells;
          this.go('load');
        }
        break;
      }
      case 'load':
        this.face = facing;
        if (this.age > LOAD) { this.fire(); this.go('recoil'); }
        break;
      case 'recoil':
        if (this.age > RECOIL) { this.reload = 1.7 + this.arena.rnd() * 1.2 + FAR * THREE.MathUtils.clamp((d - 5) / 3, 0, 1); this.go('stalk'); }
        break;
      case 'bite':
        if (this.age < OPEN * 0.5) { this.face = facing; if (this.warning) { this.warning.heading = this.heading; this.warning.at.copy(this.pos); } }
        if (this.age > OPEN) { this.blow('bite', 8, 1.6, 1.1); this.go('chewed'); }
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
      hazards.lob(this, from, at, AIR + i * GAP, 1.5, this.damage * SHELL);
    }
    this.arena.fx.impact(from, { dir: new THREE.Vector3(0, 1, 0), surface: 'metal', power: 0.6, floor: this.pos.y });
  }

  /** The shell throws sparks and leaves a scraped line for as long as it slides. */
  protected override mourn(dt: number) {
    const { fx } = this.arena, go = this.body.remains!.where('body', P);
    if (!go || go < 0.9 || this.body.remains!.age < 0.2) { this.skid.copy(P); return; }
    P.y = this.pos.y + 0.1;
    fx.scrape(P, this.body.remains!.way, go, dt);
    if (P.distanceTo(this.skid) > 0.55) { this.skid.copy(P); fx.scorch(Q.copy(P).setY(this.pos.y), 0.42, 0.25, 2.2); }
  }

  /** Its legs where a pose needs them instead of under the body: the front pair raised to strike or down ahead, all four spread to fire. */
  private claws() {
    const { body, rear, slam, squat } = this;
    if (rear < 0.02 && slam < 0.02 && squat < 0.02) return;
    const s = body.root.scale.x, c = Math.cos(this.heading), n = Math.sin(this.heading), put = (x: number, y: number, z: number) => Q.set(this.pos.x + (c * x + n * z) * s, this.pos.y + y * s, this.pos.z + (-n * x + c * z) * s);
    for (const f of this.feet.feet) {
      P.copy(f.at);
      P.x += (f.at.x - this.pos.x) * squat * 0.3; P.z += (f.at.z - this.pos.z) * squat * 0.3;
      if (f.limb === 'leg_fl') { P.lerp(put(1.35, 2.3, -0.75), rear); P.lerp(put(0.55, 0.05, 1.5), slam); }
      else if (f.limb === 'leg_fr') { P.lerp(put(-1.15, 1.75, 1.05), rear); P.lerp(put(-0.55, 0.05, 1.35), slam); }
      body.reach(f.limb, P);
    }
  }

  protected animate(dt: number) {
    const { body, state, age } = this, t = this.arena.time, seed = this.home.x + this.home.z * 1.3, hidden = state === 'asleep', v = Math.hypot(this.vel.x, this.vel.z);
    const load = state === 'load' ? ease(0, LOAD, age) : 0, brace = state === 'load' ? ease(0, 0.26, age) : 0, recoil = state === 'recoil' ? Math.exp(-age * 6) : 0;
    const drop = state === 'bite' ? ease(OPEN - DROP, OPEN, age) : 0, open = state === 'bite' ? ease(0, 0.2, age) * (0.92 + 0.08 * ease(0.2, OPEN, age)) * (1 - drop) : 0, snap = state === 'chewed' ? 1 - ease(AFTER * 0.6, AFTER, age) : 0, hit = state === 'stagger' ? 1 - ease(0.2, 0.75, age) : 0;
    this.sink = damp(this.sink, hidden ? 1 : brace * 1.35 + recoil * 0.5 + snap * 0.45 + hit * 0.35, hidden ? 3 : state === 'wake' ? 6 : 18, dt);
    this.jaw = damp(this.jaw, open * 1.05 + brace * 0.3 + (hidden ? -0.1 : 0.08 + 0.05 * Math.sin(t * 2.4 + seed)) + hit * 0.4, drop || (snap && age < 0.15) ? 60 : 22, dt);
    this.barrel = damp(this.barrel, load * -0.22 + recoil * 0.3 + (hidden ? 0.5 : 0), 20, dt);
    this.pitch = damp(this.pitch, open * -0.72 + Math.max(drop, snap) * 0.32 - hit * 0.3 - brace * 0.2 - recoil * 0.1 + (hidden ? 0.12 : 0), drop || snap ? 40 : 22, dt);
    this.lunge = damp(this.lunge, open * -0.28 + Math.max(drop, snap) * 0.55, drop || snap ? 40 : 18, dt);
    this.rear = damp(this.rear, open, drop ? 60 : 22, dt); this.slam = damp(this.slam, Math.max(drop, snap), drop ? 60 : 12, dt); this.squat = damp(this.squat, brace, 20, dt);
    this.clank = damp(this.clank, 0, 14, dt);
    const flicker = state === 'wake' && !settings.calm ? (Math.sin(t * 47) > 0 ? 1 : 0.15) : 1;
    this.bright = damp(this.bright, hidden ? 0.03 : (0.8 + load * 2.6 + open * 1.4 - snap * 0.45 - hit * 0.5) * flicker, 20, dt);
    body.glow = this.bright;
    const hum = hidden ? 0 : Math.sin(t * 31 + seed) * 0.004 + load * Math.sin(t * 70) * 0.012, sway = Math.sin(t * 1.4 + seed) * 0.02 * (hidden ? 0 : 1);
    body.pose('body', this.pitch, sway, sway + hit * Math.sin(age * 20) * 0.12, 0, -this.sink * 0.5 + hum - this.clank * 0.035 + this.rear * 0.34, this.lunge);
    body.pose('jaw', this.jaw, 0, 0, 0, -Math.max(0, this.jaw) * 0.06, 0);
    body.pose('mortar', this.barrel + this.squat * 0.12, 0, 0, 0, -recoil * 0.22 + this.squat * 0.16 - (hidden ? 0.1 : 0), 0);
    const wide = 1 + this.squat * 0.04 + load * 0.08, long = this.squat * 0.6 - recoil * 0.15; // the barrel slides out, so it stands clear of its back
    body.stretch('mortar', wide, wide + long, wide + long * 0.6);
    body.pose('stack', Math.sin(t * 40) * 0.02 * (v + load), 0, 0);
    for (const [n, x] of [['shell_l', 1], ['shell_r', -1]] as const) body.pose(n, 0, 0, x * (this.squat * 1.0 - hit * 0.12), x * this.squat * 0.08, this.squat * 0.05, 0);
    body.pose('shell_b', this.squat * 0.9, 0, 0, 0, this.squat * 0.05, -this.squat * 0.06);
    this.feet.update(dt, this.vel, { time: 0.2, slack: 0.12 + v * 0.13, lift: 0.26 }, 1 + this.sink * (hidden ? -0.08 : 0.06));
    this.claws();
  }
}
