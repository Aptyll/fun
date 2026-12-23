import * as THREE from 'three';
import { floorAt, glide } from '../game/ground';
import { type Light, type PropGlow, Shine } from '../props/glow';
import type { P2 } from '../world/layout';
import { type Lit, Parts } from './parts';

const FLAME = new THREE.Color(1.0, 0.50, 0.16);
const TALL = [1.62, 1.40, 1.02]; // the three shapes in the model file
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** One of the lost: a small cloaked figure with a lantern, who follows a route while someone shows the way and waits when nobody does. */
export class Walker {
  readonly root: THREE.Group;
  readonly pos = new THREE.Vector3();
  /** Who speaks when they call out. */
  readonly def: { name: string; height: number };
  /** Called at every step, for footprints. */
  onStep?: (x: number, z: number, heading: number) => void;
  heading = 0;
  private body: THREE.Group; private hand: THREE.Group;
  private solid: Lit = { value: 0 }; private flame: Lit = { value: 0 };
  private halo: Light; private pool: Light;
  private route: P2[] = [];
  private look = 0;
  private phase: number; private speed = 0; private stuck = 0;
  private there = false;
  private bright = 0;

  constructor(parts: Parts, root: THREE.Object3D, glow: PropGlow, readonly shape: 0 | 1 | 2, tint: THREE.Color, name = 'Traveller') {
    this.def = { name, height: TALL[shape] };
    this.root = Parts.group(root);
    this.body = Parts.group(this.root);
    this.hand = Parts.group(this.body, -0.32, TALL[shape] - 0.53, 0.43);
    this.phase = shape * 1.7 + tint.r * 9;
    parts.put(this.body, `walker${shape}`, { tint, ghost: this.solid });
    parts.put(this.hand, 'walker_lamp', { ghost: this.solid, shadow: false });
    parts.put(this.hand, 'walker_glass', { lit: this.flame, ghost: this.solid });
    this.halo = glow.add(Shine.Halo, this.pos, FLAME, 0.9);
    this.pool = glow.add(Shine.Pool, this.pos, FLAME, 2.2);
    this.root.visible = false;
  }

  /** Still on the way somewhere. */
  get walking() { return this.route.length > 0; }
  get seen() { return this.there; }

  /** Stands them somewhere. `now` skips the slow arrival out of the snow. */
  stand(x: number, z: number, heading = 0, now = false) {
    this.pos.set(x, floorAt(x, z), z);
    this.heading = this.look = heading;
    this.route = [];
    this.there = this.root.visible = true;
    if (now) { this.solid.value = 1; this.bright = 1; }
    this.sit(0);
  }

  /** Follow these points, then turn to `heading`. */
  walk(route: P2[], heading: number) { this.route = [...route]; this.look = heading; }

  hide() { this.there = this.root.visible = false; this.halo.power = this.pool.power = 0; }

  /** `led`: 0 when nobody shows the way, 1 when the call is clear. */
  update(dt: number, t: number, led: number) {
    if (!this.there) return;
    const go = this.route.length && led > 0.2 ? 1 : 0;
    this.speed = damp(this.speed, go * (this.shape === 2 ? 2.35 : 2.1), 3, dt);
    this.bright = damp(this.bright, this.route.length ? 0.4 + 0.6 * Math.min(1, led * 1.5) : 0.85, 1.6, dt);
    this.solid.value = Math.min(1, this.solid.value + dt * (this.bright > 0.3 ? 0.6 : 0)); // the light comes out of the snow first, then whoever carries it
    if (this.route.length) {
      const [x, z] = this.route[0], dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz), v = this.speed * dt, was = { x: this.pos.x, z: this.pos.z };
      this.heading += wrap(Math.atan2(dx, dz) - this.heading) * (1 - Math.exp(-6 * dt));
      if (v > 0) glide(this.pos, (dx / Math.max(d, 1e-3)) * v, (dz / Math.max(d, 1e-3)) * v, 0.3);
      // round something in the way: after a moment of getting nowhere, aim for the point after
      this.stuck = go && Math.hypot(this.pos.x - was.x, this.pos.z - was.z) < v * 0.3 ? this.stuck + dt : 0;
      if (d < 0.35 || this.stuck > 1.5) { this.route.shift(); this.stuck = 0; }
      this.pos.y = floorAt(this.pos.x, this.pos.z);
    } else this.heading += wrap(this.look - this.heading) * (1 - Math.exp(-4 * dt));
    const before = this.phase;
    this.phase += this.speed * dt * (this.shape === 2 ? 1.5 : 1.05); // one per pair of steps
    if (this.speed > 0.5 && Math.floor(before * 2) !== Math.floor(this.phase * 2)) {
      const s = Math.floor(this.phase * 2) % 2 ? 0.11 : -0.11;
      this.onStep?.(this.pos.x + Math.cos(this.heading) * s, this.pos.z - Math.sin(this.heading) * s, this.heading);
    }
    this.sit(t);
  }

  private sit(t: number) {
    const k = this.phase * Math.PI * 2, go = Math.min(1, this.speed / 1.6), cold = 1 - go; // shivers a little while standing in the snow
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.heading;
    this.body.position.y = go * 0.035 * Math.abs(Math.sin(k)) + 0.004 * Math.sin(t * 1.7 + this.phase);
    this.body.rotation.set(0.07 * go, 0.05 * go * Math.sin(k), 0.055 * go * Math.sin(k) + cold * 0.006 * Math.sin(t * 2.1 + this.shape));
    this.hand.rotation.set(0.22 * go * Math.sin(k * 2 + 0.6) + 0.05 * Math.sin(t * 1.9 + this.shape), 0, 0.12 * go * Math.sin(k) + 0.05 * Math.sin(t * 1.3));
    const f = this.bright * (0.92 + 0.08 * Math.sin(t * 9.3 + this.shape * 2 + Math.sin(t * 5.1) * 2));
    this.flame.value = 2.6 * f;
    const c = Math.cos(this.heading), s = Math.sin(this.heading), h = this.hand.position;
    this.halo.at.set(this.pos.x + h.x * c + h.z * s, this.pos.y + h.y - 0.22, this.pos.z - h.x * s + h.z * c);
    this.halo.power = 1.0 * f;
    this.pool.at.set(this.halo.at.x, this.pos.y + 0.07, this.halo.at.z);
    this.pool.power = 0.55 * f;
  }

  /** For someone riding on something that moves: puts their light where the figure is drawn. */
  ride() {
    this.root.updateWorldMatrix(true, true);
    this.halo.at.set(0, -0.22, 0).applyMatrix4(this.hand.matrixWorld);
    this.pool.power = 0;
  }
}
