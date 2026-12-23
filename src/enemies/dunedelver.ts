import * as THREE from 'three';
import { DIFFICULTY } from '../game/difficulty';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Hit } from '../game/combat';
import { floorAt } from '../game/ground';
import { patch } from '../render/material';
import { noise2 } from '../world/layout';
import { Feet, type Model } from './body';
import { damp } from '../game/ease';
import { type Arena, ease, Enemy, type Nature, type Rank } from './enemy';

export const DUNEDELVER: Nature = {
  kind: 'dunedelver', surface: 'stone', health: 78, damage: 20, radius: 0.6, height: 1.2, weight: 2, scale: 1.12, nimble: 8, turning: 7, menace: 0.36, balance: { size: 4, opens: 1.5 },
};

const TREMBLE = 0.78, FOLLOW = 0.3, CIRCLE = 1.45; // the ground shakes, and follows the hero only at first
const JUMP = 0.42, SHAKE = 1.65, DIVE = 0.45; // comes down, shakes off the sand (the moment to strike), goes under
const SAND = 0.5, DEEP = 150, GRIP = { tunnel: 0.4, tremble: 1.1 }; // under the sand (armour DEEP) a blow does a fifth of its damage. It shakes its balance (times GRIP), little while the mound runs, much while the ground trembles
const THROWN = 0.55; // seconds it is in the air then
const LONGEST = 4.5; // seconds it stays under before it settles for a spot nearby
const P = new THREE.Vector3(), Q = new THREE.Vector3(), DUST = new THREE.Color(0.80, 0.52, 0.30);

let heap: THREE.Mesh | undefined;
/** The sand it pushes up: a hump with two smaller ones in its wake. */
function mound() {
  if (!heap) {
    const hump = (r: number, h: number, z: number, y = 0) => {
      const g = new THREE.SphereGeometry(1, 18, 7, 0, Math.PI * 2, 0, Math.PI / 2);
      return { g: g.scale(r, h, r * 1.15).translate(0, y, z) };
    };
    const parts = [hump(0.78, 0.36, 0), hump(0.5, 0.17, -0.8), hump(0.34, 0.08, -1.35)], pos: number[] = [], index: number[] = [];
    for (const { g } of parts) {
      const o = pos.length / 3, p = g.getAttribute('position');
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (noise2(x * 4 + 9, z * 4 + 3, 5) - 0.5) * 0.35; pos.push(x * k, y * k - 0.03, z * k); }
      for (let i = 0; i < g.index!.count; i++) index.push(g.index!.getX(i) + o);
    }
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g = mergeVertices(g);
    g.computeVertexNormals();
    heap = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ color: '#cc915c', roughness: 1 }), {}));
    heap.castShadow = heap.receiveShadow = true;
  }
  return new THREE.Mesh(heap.geometry, heap.material); // shape and material are shared by all of them and stay for the whole game
}

/**
 * Goggled mole. It tunnels as a moving mound, the ground trembles, then it bursts up. Step off the spot and strike while it shakes the sand out
 * of its fur, or dare to strike the mound: when its balance breaks under there it is thrown out and lies
 * helpless. It counts most while the ground trembles.
 */
export class Dunedelver extends Enemy {
  protected lasting = ['scarf']; // it slips away under a cloud of sand and leaves its scarf
  private feet: Feet; private heap = mound();
  private tries = 0; private trail = 0; private under = false; private thrown = 0;
  private sink = 0.62; private up = 0; private raise = 0; private bright = 0; private hill = 0.6; private tilt = 0; private claws = 0;

  constructor(model: Model, arena: Arena, x: number, z: number, heading: number, rank: Rank) {
    super(DUNEDELVER, model, arena, x, z, heading, rank);
    this.heap.castShadow = this.heap.receiveShadow = true;
    this.body.root.add(this.heap);
    this.feet = new Feet(this.body, [['arm_l', 'leg_r'], ['arm_r', 'leg_l']], floorAt);
    this.settle();
    this.feet.plant();
    this.settle();
  }

  get attacking() { return this.state === 'tremble'; }

  protected stagger() { return false; }

  protected override go(state: string) {
    super.go(state);
    this.under = state === 'tunnel' || state === 'tremble';
    if (this.balance) this.balance.takes = state === 'tunnel' || state === 'tremble' ? GRIP[state] : 1;
  }

  /** Under the sand no power of its own or of others finds it. */
  override get hidden() { return this.under; }
  override get armour() { return super.armour + (this.under ? DEEP : 0); }
  lets() { return this.under ? SAND : 1; }

  /** Its balance broke. Under the sand that throws it out. */
  protected override broken() {
    if (!this.under) return;
    this.thrown = THROWN;
    this.under = false; // or it could not reel
    this.spray();
  }

  /** Sand flies where it comes up. */
  private spray() {
    const { fx, rnd } = this.arena;
    fx.billow(this.pos, 1.5, 14);
    for (let i = 0; i < 12; i++) fx.puff(Q.copy(this.pos).setY(this.pos.y + 0.3), P.set((rnd() - 0.5) * 3, 3 + rnd() * 4, (rnd() - 0.5) * 3), 0.6 + rnd() * 0.4, 0.8, DUST);
  }

  protected think(dt: number) {
    const { hero, warnings, fx, rnd } = this.arena, to = this.toHero(P), d = to.length(), facing = Math.atan2(to.x, to.z);
    if (d > 1e-3) to.divideScalar(d);
    switch (this.state) {
      case 'wake':
        this.face = facing;
        if (this.age > 0.6) { this.tries = this.elite ? 3 : 1; this.dive(); }
        break;
      case 'stalk': // comes here from walking home
        this.tries = this.elite ? 3 : 1;
        this.dive();
        break;
      case 'dive':
        if (this.age > DIVE) this.go('tunnel');
        break;
      case 'tunnel':
        this.face = Math.atan2(this.vel.x, this.vel.z);
        this.travel(Q.copy(to).multiplyScalar(hero.down ? -0.4 : ease(0.2, 1.2, d)), 5);
        if ((this.trail -= dt) < 0) { this.trail = 0.07; fx.puff(Q.copy(this.pos).setY(this.pos.y + 0.12), P.set(rnd() - 0.5, 0.6, rnd() - 0.5), 0.7, 0.75, DUST); }
        if (!hero.down && this.age > 0.7 / DIFFICULTY.tempo && (d < 0.9 || (this.age > LONGEST && d < 4)) && this.arena.turn(this, [TREMBLE])) {
          this.warning = warnings.start({ shape: 'circle', radius: CIRCLE * this.body.root.scale.x }, this.pos, 0, TREMBLE);
          this.go('tremble');
        }
        break;
      case 'tremble':
        if (this.age < FOLLOW) { this.travel(Q.copy(to).multiplyScalar(ease(0.1, 0.8, d)), 4); this.warning?.at.copy(this.pos); }
        else this.vel.set(0, 0, 0);
        if ((this.trail -= dt) < 0) { this.trail = 0.05; const a = rnd() * 6.28; fx.puff(Q.set(this.pos.x + Math.sin(a) * 0.7, this.pos.y + 0.1, this.pos.z + Math.cos(a) * 0.7), P.set(Math.sin(a), 1.2, Math.cos(a)), 0.5, 0.6, DUST); }
        if (this.age > TREMBLE) {
          this.go('burst');
          this.blow('burst', 7, 1.6);
          this.spray();
        }
        break;
      case 'burst':
        this.face = facing;
        if (this.age > JUMP) {
          this.feet.plant();
          if (--this.tries > 0) this.dive(); else this.go('shake');
        }
        break;
      case 'shake':
        if ((this.trail -= dt) < 0 && this.age < SHAKE - 0.4) { this.trail = 0.12; const a = rnd() * 6.28; fx.puff(Q.copy(this.pos).setY(this.pos.y + 0.8), P.set(Math.sin(a) * 2, 1, Math.cos(a) * 2), 0.5, 0.45, DUST); }
        if (this.age > SHAKE) { this.tries = this.elite ? 3 : 1; this.dive(); }
        break;
      case 'stagger':
        if (this.age > 0.6) this.dive();
        break;
    }
  }

  private dive() {
    this.go('dive');
    this.arena.fx.billow(this.pos, 0.9, 8);
  }

  protected override crumble(hit: Hit) {
    super.crumble(hit);
    this.heap.visible = false;
    this.arena.fx.billow(this.pos, 1.4, 16);
    for (let i = 0; i < 8; i++) this.arena.fx.puff(Q.copy(this.pos).setY(this.pos.y + 0.5), P.set(this.arena.rnd() - 0.5, 1.4, this.arena.rnd() - 0.5), 0.8, 1.3, DUST);
  }

  protected animate(dt: number) {
    const { body, state, age } = this, t = this.arena.time, seed = this.home.x + this.home.z * 1.4, hidden = state === 'asleep', v = Math.hypot(this.vel.x, this.vel.z);
    const dive = state === 'dive' ? ease(0, DIVE, age) : 0, under = state === 'tunnel' || state === 'tremble', trembling = state === 'tremble' ? 1 : 0, burst = state === 'burst';
    const shake = state === 'shake' ? 1 - ease(SHAKE - 0.55, SHAKE - 0.15, age) : 0, hit = state === 'stagger' ? 1 - ease(0.2, 0.8, age) : 0, wake = state === 'wake' ? Math.sin(Math.PI * Math.min(1, age / 0.6)) : 0;
    this.thrown = Math.max(0, this.thrown - dt);
    const flung = this.thrown > 0 ? 1 - this.thrown / THROWN : 0;
    this.sink = damp(this.sink, hidden ? 0.62 : under ? 0.98 : dive ? dive * 0.98 : 0, burst || flung ? 45 : hidden ? 4 : 20, dt);
    this.up = flung ? Math.sin(Math.PI * flung) * 1.25 : burst ? Math.sin(Math.PI * Math.min(1, age / JUMP)) * 0.95 : damp(this.up, 0, 20, dt);
    this.raise = damp(this.raise, burst || dive || flung || trembling ? 1 : 0, burst ? 40 : trembling ? 18 : 14, dt);
    this.claws = damp(this.claws, trembling, trembling ? 18 : 30, dt); // both paws stand out of the sand, and stay there
    this.tilt = damp(this.tilt, burst ? -0.45 + (age / JUMP) * 0.7 : flung ? -0.9 : dive * 0.9 + hit * -0.3, 20, dt);
    this.hill = damp(this.hill, hidden ? 0.7 : under ? 1 + trembling * 0.35 : dive * 0.8, burst ? 30 : 10, dt);
    this.bright = damp(this.bright, hidden ? 0.18 + 0.12 * Math.sin(t * 1.3 + seed) : 0.9 + (burst ? 1.6 : 0) + wake - shake * 0.2 - hit * 0.4, 14, dt);
    body.glow = this.bright;

    const s = this.sink, low = -s * 0.98 + this.up + wake * 0.12, shiver = shake * Math.sin(t * 46) * 0.14 + trembling * Math.sin(t * 60) * 0.03 + hit * Math.sin(age * 24) * 0.12;
    body.pose('body', this.tilt, shiver * 0.7, shiver, 0, low + (hidden || under ? 0 : Math.sin(t * 3 + seed) * 0.012), 0);
    body.pose('head', -this.tilt * 0.5 + (hidden ? -0.25 + 0.06 * Math.sin(t * 0.9 + seed) : 0) + shake * 0.1, Math.sin(t * 1.1 + seed) * 0.2 * (hidden ? 1 : 0) - shiver * 1.6, -shiver, 0, 0, 0);
    body.pose('jaw', (burst ? 0.4 : 0) + shake * 0.12 * (1 + Math.sin(t * 20)));
    body.pose('scarf', 0.15 + Math.sin(t * 6 + seed) * 0.12 + (under ? 0.75 : 0) + Math.min(0.3, v * 0.05), Math.sin(t * 4.2) * 0.2, 0, 0, under ? 0.16 : 0, 0);
    body.pose('tail_1', 0.2 + shake * 0.3 * Math.sin(t * 15), Math.sin(t * 5 + seed) * 0.4, 0);
    if (s < 0.25 && !burst && !dive && !flung) this.feet.update(dt, this.vel, { time: 0.14, slack: 0.08 + v * 0.07, lift: 0.12 });
    else {
      const c = this.claws, paddle = under && !trembling ? Math.sin(t * 14) * 0.4 : 0;
      for (const [n, side] of [['l', 1], ['r', -1]] as const) {
        body.pose(`arm_${n}`, -this.raise * 1.5 + side * paddle, 0, side * this.raise * 0.35);
        body.pose(`hand_${n}`, -this.raise * 0.35);
        body.pose(`leg_${n}`, this.raise * 0.5, 0, 0, 0, low, 0);
        body.pose(`shin_${n}`, this.raise * 0.4);
      }
      if (c > 0.02) for (const [n, side] of [['l', 1], ['r', -1]] as const) { // straight up through the sand, wide apart
        const s = body.root.scale.x, x = side * 0.76, z = 0.3, sn = Math.sin(this.heading), cs = Math.cos(this.heading);
        body.pose(`arm_${n}`, 0, 0, 0, side * 0.2 * c, 0.72 * c, 0);
        body.root.updateMatrixWorld(true);
        body.reach(`arm_${n}`, P.set(this.pos.x + (cs * x + sn * z) * s, this.pos.y + (0.2 + 1.05 * c) * s, this.pos.z + (cs * z - sn * x) * s));
      }
    }
    const h = Math.max(0.001, this.hill);
    this.heap.visible = h > 0.05 && !this.health.dead;
    this.heap.scale.set(0.5 + h * 0.5 + trembling * Math.sin(t * 55) * 0.05, h * (1 + trembling * 0.25 * Math.sin(t * 43)), 0.5 + h * 0.5);
  }
}
