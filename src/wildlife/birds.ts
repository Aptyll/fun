import * as THREE from 'three';
import { BLOCKERS, type P2, rng } from '../world/layout';
import { birdBody, BIRDS, type BirdKind } from './bodies';
import { damp, wrap } from '../game/ease';
import { footing, NEAR, safe, type Walker } from './ground';
import { Herd } from './rigs';

type Doing = 'feed' | 'leave' | 'circle' | 'land';
interface Bird {
  at: THREE.Vector3; vel: THREE.Vector3; heading: number; doing: Doing;
  /** Seconds left before it reacts, and before its next small action. */ wait: number; next: number;
  hop: number; from: THREE.Vector3; to: THREE.Vector3; turn: number; peck: number; look: number; nod: number; gaze: number;
  open: number; beat: number; effort: number; bank: number; lean: number; seed: number; spot: THREE.Vector3;
}
const HOP = 0.2, CRUISE = 8.5;

/** Birds that feed together, leave together, and come down somewhere quieter. */
export class Flock {
  readonly herd: Herd;
  private birds: Bird[] = [];
  private home = 0;
  private alarm = false;
  private aloft = 0;
  private r: () => number;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private one = new THREE.Vector3(1, 1, 1); private want = new THREE.Vector3();

  /** `onTakeoff` hears where a flock left the ground, once per flight. */
  constructor(readonly kind: BirdKind, n: number, private spots: P2[], private radius: number, seed: number, private onTakeoff: (at: THREE.Vector3, n: number) => void) {
    this.herd = new Herd(birdBody(kind), 'bird', n);
    this.r = rng(seed);
    for (let i = 0; i < n; i++) {
      const p = this.place(0);
      this.birds.push({ at: p, vel: new THREE.Vector3(), heading: this.r() * 6.28, doing: 'feed', wait: 0, next: this.r() * 2, hop: 0, from: p.clone(), to: p.clone(), turn: 0, peck: 0, look: 0, nod: 0, gaze: 0, open: 0, beat: this.r() * 6, effort: 0, bank: 0, lean: 0, seed: this.r(), spot: p.clone() });
    }
  }

  /** A free bit of ground at one of the flock's spots. */
  private place(spot: number): THREE.Vector3 {
    const [x, z] = this.spots[spot], out = new THREE.Vector3();
    for (let k = 0; k < 24; k++) {
      const a = this.r() * 6.283, q = Math.sqrt(this.r()) * this.radius;
      out.set(x + Math.cos(a) * q, 0, z + Math.sin(a) * q);
      if (this.clear(out.x, out.z)) break;
    }
    return out.setY(footing(out.x, out.z));
  }
  private clear(x: number, z: number) {
    return safe(x, z, 0.6) && !BLOCKERS.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + 0.1) && !this.birds.some((b) => b.doing === 'feed' && Math.hypot(b.to.x - x, b.to.z - z) < 0.28);
  }

  /** Sends the flock up if any bird is within `r` of the point. */
  startle(x: number, z: number, r: number) {
    if (this.alarm || !this.birds.some((b) => b.doing !== 'leave' && b.doing !== 'circle' && Math.hypot(b.at.x - x, b.at.z - z) < r)) return;
    this.alarm = true;
    this.aloft = 0;
    const mid = new THREE.Vector3();
    for (const b of this.birds) {
      b.wait = Math.max(0, Math.hypot(b.at.x - x, b.at.z - z) - r * 0.6) * 0.07 + this.r() * 0.22;
      mid.addScaledVector(b.at, 1 / this.birds.length);
      // away from whoever came, fanned out
      const a = Math.atan2(b.at.x - x, b.at.z - z) + (this.r() - 0.5) * 1.5;
      b.to.set(Math.sin(a), 0, Math.cos(a));
    }
    this.onTakeoff(mid, this.birds.length);
  }

  /** Brings the flock in from beyond the north rim, high up, to land where it lives. */
  flyIn() {
    const [hx, hz] = this.spots[this.home];
    for (const b of this.birds) {
      b.at.set(hx + (this.r() - 0.5) * 14, 11 + this.r() * 4, hz - 24 - this.r() * 9);
      b.vel.set(0, 0, CRUISE); b.heading = 0; b.open = b.effort = 1; b.doing = 'land'; b.wait = 1 + this.r() * 3; b.spot.copy(this.place(this.home));
    }
  }

  private settleOn(who: Walker) {
    // somewhere else, well clear of the hero, and near enough to be found again
    const free = this.spots.map((_, i) => i).filter((i) => Math.hypot(this.spots[i][0] - who.x, this.spots[i][1] - who.z) > 11);
    if (!free.length) return false;
    const other = free.filter((i) => i !== this.home), pool = other.length ? other : free;
    this.home = pool[Math.floor(this.r() * pool.length)];
    for (const b of this.birds) { b.doing = 'land'; b.wait = this.r() * 1.6; b.spot.copy(this.place(this.home)); }
    this.alarm = false;
    return true;
  }

  update(dt: number, t: number, who: Walker) {
    this.herd.begin();
    const [hx, hz] = this.spots[this.home], grounded = this.birds.every((b) => b.doing === 'feed');
    if (grounded && Math.hypot(hx - who.x, hz - who.z) > NEAR) { this.herd.end(); return; }
    this.startle(who.x, who.z, 2.4 + who.speed * 0.42);
    if (this.alarm) {
      this.aloft += dt;
      if (this.aloft > 5 + this.birds[0].seed * 3) this.settleOn(who);
    }
    for (const b of this.birds) {
      if (b.doing === 'feed') this.feed(b, dt, who);
      else this.fly(b, dt, t);
      if (Math.hypot(b.at.x - who.x, b.at.z - who.z) > NEAR) continue;
      this.e.set(0, b.heading, b.bank);
      this.m.compose(b.at, this.q.setFromEuler(this.e), this.one);
      this.herd.add(this.m, [b.beat, b.open, b.effort, b.gaze], [b.nod, b.lean, 0, 0]);
    }
    this.herd.end();
  }

  private feed(b: Bird, dt: number, who: Walker) {
    b.open = damp(b.open, 0, 14, dt); b.effort = damp(b.effort, 0, 12, dt); b.bank = damp(b.bank, 0, 12, dt); b.lean = damp(b.lean, 0, 10, dt);
    if (this.alarm) {
      b.look = wrap(Math.atan2(who.x - b.at.x, who.z - b.at.z) - b.heading) * 0.5;
      b.peck = 0;
      if ((b.wait -= dt) <= 0) {
        b.doing = 'leave'; b.next = 1.0 + b.seed * 0.7; b.hop = 0;
        b.vel.copy(b.to).multiplyScalar(2.6).setY(3.4 + b.seed);
      }
    } else if (b.hop > 0) {
      b.hop = Math.max(0, b.hop - dt / HOP);
      b.at.lerpVectors(b.to, b.from, b.hop);
      b.at.y += Math.sin(b.hop * Math.PI) * 0.06;
    } else if ((b.next -= dt) <= 0) {
      const k = this.r();
      if (k < 0.45) { b.peck = 2 + Math.floor(this.r() * 3); b.next = b.peck * 0.32 + 0.3; }
      else if (k < 0.65) { b.look = (this.r() - 0.5) * 2; b.next = 0.4 + this.r() * 1.2; }
      else {
        const [sx, sz] = this.spots[this.home], home = Math.hypot(b.at.x - sx, b.at.z - sz) > this.radius;
        b.turn = home ? Math.atan2(sx - b.at.x, sz - b.at.z) : b.heading + (this.r() - 0.5) * 2.2;
        const d = 0.14 + this.r() * 0.14, x = b.at.x + Math.sin(b.turn) * d, z = b.at.z + Math.cos(b.turn) * d;
        b.next = this.r() < 0.6 ? 0.06 : 0.5 + this.r();
        b.look = 0;
        if (safe(x, z, 0.6)) { b.from.copy(b.at); b.to.set(x, footing(x, z), z); b.hop = 1; b.heading += wrap(b.turn - b.heading) * 0.8; }
      }
    }
    if (b.peck > 0) b.peck = Math.max(0, b.peck - dt / 0.32);
    b.nod = damp(b.nod, b.peck > 0 ? Math.max(0, Math.sin(b.peck * 6.283)) * 1.5 : 0, 26, dt);
    b.gaze = damp(b.gaze, THREE.MathUtils.clamp(b.look, -1.2, 1.2), 18, dt);
  }

  private fly(b: Bird, dt: number, t: number) {
    const [hx, hz] = this.spots[this.home], w = this.want;
    let pull = 2.2, effort = 0.75, lean = -0.12;
    b.next -= dt;
    if (b.doing === 'leave') {
      w.copy(b.to).multiplyScalar(CRUISE * 0.8).setY(4.2);
      effort = 1; lean = -0.55; pull = 3;
      if (b.next <= 0) b.doing = 'circle';
    } else if (b.doing === 'circle' || b.wait > 0) {
      // a loose ring over the feeding ground, each bird on its own line
      if (b.doing === 'land') b.wait -= dt;
      const rad = 6.5 + b.seed * 3, a = Math.atan2(b.at.x - hx, b.at.z - hz) + 0.55, y = 6.2 + b.seed * 2.2 + Math.sin(t * 0.7 + b.seed * 9) * 0.5;
      w.set(hx + Math.sin(a) * rad - b.at.x, 0, hz + Math.cos(a) * rad - b.at.z).normalize().multiplyScalar(CRUISE);
      w.y = THREE.MathUtils.clamp(y - b.at.y, -2, 2.5);
      effort = 0.45 + 0.5 * Math.max(0, Math.sin(t * 1.3 + b.seed * 20)); // flap, then glide
    } else {
      w.copy(b.spot).sub(b.at);
      const d = w.length(), flat = Math.hypot(w.x, w.z);
      if (d < 0.12 || b.at.y < b.spot.y + 0.02) {
        b.doing = 'feed'; b.at.copy(b.spot); b.vel.set(0, 0, 0); b.next = 0.4 + b.seed; b.look = b.hop = b.peck = 0; if (!this.alarm) b.to.copy(b.at); // frightened on the way down, `to` is already where it flees
        return;
      }
      const v = Math.min(CRUISE * 0.8, 0.8 + d * 1.7);
      w.y += Math.min(1.2, flat * 0.16); // come in on a shallow slope
      w.normalize().multiplyScalar(v);
      const brake = THREE.MathUtils.smoothstep(3 - d, 0, 2.4);
      pull = 3 + brake * 7; effort = 0.5 + brake * 0.4; lean = -0.1 - brake * 0.5;
    }
    b.vel.lerp(w, 1 - Math.exp(-pull * dt));
    b.at.addScaledVector(b.vel, dt);
    const go = Math.atan2(b.vel.x, b.vel.z), d = wrap(go - b.heading), step = d * (1 - Math.exp(-9 * dt));
    b.heading += step;
    b.bank = damp(b.bank, THREE.MathUtils.clamp(-step / Math.max(dt, 1e-3) * 0.35, -0.7, 0.7), 6, dt);
    b.lean = damp(b.lean, lean - b.vel.y * 0.03, 8, dt);
    b.open = damp(b.open, 1, 22, dt);
    b.effort = damp(b.effort, effort, 8, dt);
    b.beat += dt * (17 + effort * 14) / Math.sqrt(BIRDS[this.kind].size);
    b.nod = damp(b.nod, 0, 12, dt); b.gaze = damp(b.gaze, 0, 12, dt);
  }
}
