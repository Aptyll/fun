import * as THREE from 'three';
import { BLOCKERS, type P2, rng } from '../world/layout';
import { beast, type BeastKind } from './bodies';
import { damp, wrap } from '../game/ease';
import { footing, NEAR, safe, type Walker } from './ground';
import { Herd } from './rigs';

interface Nature {
  /** Metres per second at a walk and at a run. */ walk: number; run: number;
  /** Metres covered by one full stride at each. */ stride: number; bound: number;
  /** Moves by hopping at any speed, this high. */ hop: number;
  /** It notices the hero at `wary` metres and runs at `flee`. */ wary: number; flee: number;
  /** Head angle when nosing at the ground, and whether it sits down to rest. */ graze: number; sits: boolean;
}
const FOX: Nature = { walk: 1.15, run: 7.2, stride: 0.78, bound: 1.9, hop: 0, wary: 9.5, flee: 5.2, graze: 0.95, sits: true };
const HARE: Nature = { walk: 1.0, run: 6.6, stride: 0.5, bound: 1.35, hop: 0.11, wary: 7.5, flee: 4.4, graze: 0.55, sits: true };
const DEER: Nature = { walk: 1.1, run: 8, stride: 1.35, bound: 3, hop: 0, wary: 13, flee: 8, graze: 1.75, sits: false };
const NATURE: Record<BeastKind, Nature> = { fox: FOX, snowfox: FOX, sandfox: FOX, rabbit: HARE, snowhare: HARE, moonhare: HARE, deer: DEER };

type Mood = 'rest' | 'wander' | 'watch' | 'flee';
interface Beast {
  at: THREE.Vector3; heading: number; speed: number; mood: Mood; left: number; goal: P2; haunt: number;
  stride: number; run: number; look: number; gaze: number; nose: number; nod: number; sitting: boolean; sit: number; tail: number; seed: number; calm: number;
}

/** Animals on the ground of one kind that share a set of haunts. */
export class Pack {
  readonly herd: Herd;
  private all: Beast[] = [];
  private r: () => number;
  private k: Nature;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private p = new THREE.Vector3(); private one = new THREE.Vector3(1, 1, 1);

  constructor(readonly kind: BeastKind, n: number, private haunts: P2[], seed: number) {
    this.herd = new Herd(beast(kind), 'beast', n);
    this.k = NATURE[kind];
    this.r = rng(seed);
    for (let i = 0; i < n; i++) {
      const haunt = this.kind === 'deer' ? 0 : i % haunts.length, [x, z] = this.near(haunt);
      this.all.push({ at: new THREE.Vector3(x, footing(x, z), z), heading: this.r() * 6.28, speed: 0, mood: 'rest', left: this.r() * 3, goal: [x, z], haunt, stride: 0, run: 0, look: 0, gaze: 0, nose: 0, nod: 0, sitting: false, sit: 0, tail: 0, seed: this.r(), calm: 1 });
    }
  }

  private near(haunt: number): P2 {
    const [x, z] = this.haunts[haunt];
    for (let k = 0; k < 20; k++) {
      const a = this.r() * 6.283, q = this.r() * 1.8, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q;
      if (safe(X, Z, 1.2) && !BLOCKERS.some((b) => Math.hypot(b.x - X, b.z - Z) < b.r + 0.4)) return [X, Z];
    }
    return [x, z];
  }

  startle(x: number, z: number, r: number) {
    for (const b of this.all) if (b.mood !== 'flee' && Math.hypot(b.at.x - x, b.at.z - z) < r) this.flee(b, x, z);
  }

  private flee(b: Beast, x: number, z: number) {
    // the best haunt is far from the hero and does not lie past them
    let best = b.haunt, score = -Infinity;
    const ax = b.at.x - x, az = b.at.z - z, al = Math.hypot(ax, az) || 1;
    this.haunts.forEach(([hx, hz], i) => {
      const gx = hx - b.at.x, gz = hz - b.at.z, gl = Math.hypot(gx, gz);
      if (gl < 4) return;
      const s = Math.min(18, Math.hypot(hx - x, hz - z)) + 9 * (gx * ax + gz * az) / (gl * al) - gl * 0.12;
      if (s > score) { score = s; best = i; }
    });
    b.haunt = best; b.goal = this.near(best); b.mood = 'flee'; b.left = 9; b.sitting = false;
  }

  update(dt: number, t: number, who: Walker) {
    this.herd.begin();
    for (const b of this.all) {
      const dx = who.x - b.at.x, dz = who.z - b.at.z, d = Math.hypot(dx, dz);
      if (d > NEAR + 4) continue;
      this.think(b, dt, who, d);
      this.travel(b, dt, who, d);
      this.animate(b, dt, t, Math.atan2(dx, dz));
    }
    this.herd.end();
  }

  private think(b: Beast, dt: number, who: Walker, d: number) {
    const { k } = this;
    b.left -= dt;
    // a slow walk is let closer than a run
    const flee = k.flee * (0.62 + 0.38 * Math.min(1, who.speed / 5));
    if (d < flee && b.mood !== 'flee') { this.flee(b, who.x, who.z); return; }
    if (b.mood === 'flee') {
      const there = Math.hypot(b.goal[0] - b.at.x, b.goal[1] - b.at.z) < 0.7;
      if (there || b.left < 0) { if (d < flee * 1.3) this.flee(b, who.x, who.z); else { b.mood = 'watch'; b.left = 1.5 + this.r() * 1.5; } }
      return;
    }
    if (b.mood !== 'watch' && d < k.wary && b.calm <= 0) { b.mood = 'watch'; b.left = 2 + this.r() * 2.5; b.sitting = b.sitting && d > flee * 1.5; }
    b.calm -= dt;
    if (b.left > 0 && !(b.mood === 'wander' && Math.hypot(b.goal[0] - b.at.x, b.goal[1] - b.at.z) < 0.35)) return;
    if (b.mood === 'watch') b.calm = 3 + this.r() * 4; // it has seen enough for a while
    const c = this.r();
    if (c < 0.34 && !b.sitting) {
      // mostly potter about, sometimes move on
      if (this.r() < 0.35) { const quiet = this.haunts.map((_, i) => i).filter((i) => Math.hypot(this.haunts[i][0] - who.x, this.haunts[i][1] - who.z) > k.wary); if (quiet.length) b.haunt = quiet[Math.floor(this.r() * quiet.length)]; }
      b.goal = this.near(b.haunt); b.mood = 'wander'; b.left = 40; b.look = b.nose = 0;
    } else {
      b.mood = 'rest'; b.left = 1.2 + this.r() * 3; b.look = (this.r() - 0.5) * 1.8;
      b.nose = !b.sitting && this.r() < 0.5 ? k.graze : 0;
      if (b.nose) { b.left += 1.5; b.look *= 0.2; }
      if (k.sits && this.r() < 0.3) { b.sitting = !b.sitting; b.nose = 0; b.left += 2.5; }
    }
  }

  private travel(b: Beast, dt: number, who: Walker, d: number) {
    const { k } = this, moving = b.mood === 'wander' || b.mood === 'flee';
    let want = 0;
    if (moving) {
      let gx = b.goal[0] - b.at.x, gz = b.goal[1] - b.at.z;
      const far = Math.hypot(gx, gz), fast = b.mood === 'flee';
      gx /= far || 1; gz /= far || 1;
      want = fast ? k.run * Math.min(1, 0.35 + far * 0.3) : k.walk * Math.min(1, 0.4 + far);
      // round trees and walls rather than through them
      const see = fast ? 2.2 : 1.1;
      for (const o of BLOCKERS) {
        const ox = o.x - b.at.x, oz = o.z - b.at.z, od2 = ox * ox + oz * oz, room = o.r + 0.45, ahead = ox * gx + oz * gz;
        if (room + see <= 0 || od2 > (room + see) ** 2 || ahead < -0.1) continue; // a blocker that is switched off has a negative size
        const side = ox * gz - oz * gx, near = 1 - Math.min(1, Math.max(0, Math.sqrt(od2) - room) / see), s = (side > 0 ? -1 : 1) * near * near * 2.2;
        if (Math.abs(side) < room + 0.3) { gx += gz * s; gz -= gx * s; }
      }
      if (fast && d < 6) { const s = (6 - d) * 0.22 / (d || 1); gx -= (who.x - b.at.x) * s; gz -= (who.z - b.at.z) * s; }
      const turn = wrap(Math.atan2(gx, gz) - b.heading);
      b.heading += turn * (1 - Math.exp(-(fast ? 9 : 3.5) * dt));
      want *= 1 - 0.7 * Math.min(1, Math.abs(turn) / 2);
    }
    b.speed = damp(b.speed, want, b.mood === 'flee' ? 6 : 5, dt);
    if (b.speed < 0.02) return;
    let x = b.at.x + Math.sin(b.heading) * b.speed * dt, z = b.at.z + Math.cos(b.heading) * b.speed * dt;
    for (const o of BLOCKERS) {
      const ex = x - o.x, ez = z - o.z, od2 = ex * ex + ez * ez, m = o.r + 0.22;
      if (m > 0 && od2 < m * m && od2 > 1e-8) { const od = Math.sqrt(od2); x = o.x + (ex / od) * m; z = o.z + (ez / od) * m; }
    }
    // keep off the edge: turn along it instead
    if (!safe(x, z, 0.8)) { b.heading += (this.r() < 0.5 ? 1 : -1) * 0.6; if (b.mood === 'wander') b.left = 0; return; }
    b.at.set(x, damp(b.at.y, footing(x, z), 14, dt), z);
  }

  private animate(b: Beast, dt: number, t: number, toHero: number) {
    const { k } = this, fast = THREE.MathUtils.smoothstep(b.speed, k.walk * 1.4, k.walk * 1.4 + 2), hop = k.hop > 0;
    b.run = hop ? 1 : fast;
    const len = k.stride + (k.bound - k.stride) * fast;
    b.stride = (b.stride + (b.speed * dt / len) * 6.2832) % 6.2832;
    const go = Math.min(1, b.speed / (k.walk * 0.7)), wary = b.mood === 'watch';
    b.gaze = damp(b.gaze, wary ? THREE.MathUtils.clamp(wrap(toHero - b.heading), -1.25, 1.25) : b.mood === 'rest' ? b.look : 0, wary ? 9 : 5, dt);
    b.nod = damp(b.nod, b.mood === 'rest' ? b.nose + (b.nose ? Math.sin(t * 7 + b.seed * 9) * 0.05 : 0) : wary ? -0.12 : fast * 0.15, 5, dt);
    b.sit = damp(b.sit, b.sitting && b.speed < 0.2 ? 1 : 0, 6, dt);
    b.tail = Math.sin(t * (1.6 + fast * 5) + b.seed * 9) * (0.28 - fast * 0.1) + (b.sit > 0.5 ? 0.5 : 0);
    const lift = Math.max(0, Math.sin(b.stride + 1.2)) * (hop ? k.hop * (0.5 + fast) : 0.10 * fast) * go;
    this.e.set(0, b.heading, 0);
    this.m.compose(this.p.set(b.at.x, b.at.y + lift, b.at.z), this.q.setFromEuler(this.e), this.one);
    this.herd.add(this.m, [b.stride, go, b.run, b.gaze], [b.nod + b.sit * 0.55, b.sit, b.tail, Math.sin(t * 2.2 + b.seed * 6)]);
  }
}
