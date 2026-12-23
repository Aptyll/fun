import { Vector3 } from 'three';
import { AT, SIZE, type Pose } from './pose';

const { min, max, sin, cos, hypot, exp, PI, atan2 } = Math;
const wrap = (a: number) => atan2(sin(a), cos(a));
const clamp = (x: number, m: number) => min(m, max(-m, x));
const smooth = (a: number, b: number, x: number) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const FEET = [AT.footL, AT.footR];
const LEG = 0.6; // how far from under him a foot can stand without pulling the hips down

/**
 * Joins one move to the next. The new move plays from its first frame, and whatever the body was doing before
 * is added on top and fades out: where it was, and how fast it was going. So nothing freezes or snaps at a join.
 */
export class Join {
  private off = new Float64Array(SIZE); private vel = new Float64Array(SIZE);
  private k = 1; private seconds = 0.2; private fresh = false; private legs = true;

  /** `was` is the pose shown last and `speed` how fast each part of it was changing. Without `legs` the feet are left to Feet. */
  start(was: Pose, speed: Pose, seconds: number, legs: boolean) {
    this.legs = legs;
    this.off.set(was); this.vel.set(speed);
    this.k = 0; this.seconds = seconds; this.fresh = true;
  }
  stop() { this.k = 1; }

  /** Adds what is left of the old movement to `p`. */
  apply(p: Pose, dt: number) {
    if (this.k >= 1) return;
    const { off, vel, seconds } = this;
    if (this.fresh) {
      this.fresh = false;
      for (let i = 0; i < SIZE; i++) {
        off[i] -= p[i];
        if (!this.legs && i >= AT.footL && i < AT.footR + 5) off[i] = vel[i] = 0;
        if (i === AT.spin || i === AT.flip) off[i] = wrap(off[i]);
        const v = vel[i] * seconds, most = Math.abs(off[i]) * 2.5 + 0.12;
        vel[i] = clamp(v, most);
      }
    }
    this.k = min(1, this.k + dt / seconds);
    const u = this.k, u3 = u * u * u, a = 1 - u3 * (10 - 15 * u + 6 * u * u), b = u - u3 * (6 - 8 * u + 3 * u * u);
    for (let i = 0; i < SIZE; i++) p[i] += off[i] * a + vel[i] * b;
    for (const o of FEET) p[o + 1] = max(0, p[o + 1] + sin(PI * u) * min(0.13, hypot(off[o], off[o + 2]) * 0.4)); // a step, not a slide
  }
}

/** Two values that swing after a push and come to rest. */
class Swing {
  readonly x = new Vector3(); readonly v = new Vector3();
  constructor(private rate: number, private damping: number) {}
  update(push: Vector3, dt: number) {
    for (let left = dt; left > 1e-6; left -= 1 / 120) {
      const h = min(left, 1 / 120);
      this.v.addScaledVector(push, h).addScaledVector(this.x, -this.rate * this.rate * h).multiplyScalar(exp(-2 * this.damping * this.rate * h));
      this.x.addScaledVector(this.v, h);
    }
  }
  clear() { this.x.set(0, 0, 0); this.v.set(0, 0, 0); }
}

/** Weight: the trunk leans into every change of speed, and arms, blade and head arrive a moment later. */
export class Momentum {
  private lean = new Swing(9.5, 0.5);
  private drag = new Swing(7.5, 0.36);
  private last = new Vector3(); private push = new Vector3();
  private share = 1;

  clear(vel: Vector3) { this.lean.clear(); this.drag.clear(); this.last.copy(vel); this.share = 1; }

  /** Takes a new speed without leaning into it, when a move has already shown the change. */
  follow(vel: Vector3) { this.last.copy(vel); }

  /** `share` is how much of it shows, less during attacks, which have weight of their own. */
  update(p: Pose, dt: number, vel: Vector3, heading: number, share: number) {
    if (dt <= 0) return;
    this.share += (share - this.share) * (1 - exp(-14 * dt));
    this.push.copy(vel).sub(this.last).divideScalar(dt);
    this.last.copy(vel);
    this.lean.update(this.push, dt); this.drag.update(this.push, dt);
    const s = sin(heading), c = cos(heading), w = this.share;
    const ahead = clamp((this.lean.x.x * s + this.lean.x.z * c) * 0.95, 0.42) * w, side = clamp((this.lean.x.x * c - this.lean.x.z * s) * 0.95, 0.4) * w;
    const lag = clamp((this.drag.x.x * s + this.drag.x.z * c) * 0.95, 0.6) * w, across = clamp((this.drag.x.x * c - this.drag.x.z * s) * 0.95, 0.6) * w;
    p[AT.hip + 2] += ahead * 0.3; p[AT.hip] += side * 0.26;
    p[AT.hip + 1] -= min(0.12, hypot(ahead, side) * 0.24) + max(0, -ahead) * 0.12;
    p[AT.hipR] += ahead * 0.5; p[AT.hipR + 2] -= side * 0.5;
    p[AT.spine] += ahead * 0.55; p[AT.spine + 2] -= side * 0.5;
    p[AT.head] -= ahead * 0.45; p[AT.head + 2] += side * 0.4;
    p[AT.grip + 2] -= lag * 0.2; p[AT.grip] -= across * 0.16; p[AT.grip + 1] += Math.abs(lag) * 0.05;
    p[AT.blade + 2] -= lag * 0.55; p[AT.blade] -= across * 0.5; p[AT.blade + 1] += max(0, lag) * 0.15 - max(0, -lag) * 0.35;
    p[AT.free + 2] -= lag * 0.42 * (1 - p[AT.two]); p[AT.free] -= (across * 0.3 - Math.abs(lag) * 0.12) * (1 - p[AT.two]); p[AT.free + 1] += Math.abs(lag) * 0.1 * (1 - p[AT.two]);
  }
}

interface Foot { x: number; y: number; z: number; yaw: number; pitch: number; k: number; for: number; fx: number; fy: number; fz: number; fyaw: number; fpitch: number; far: number }

/**
 * Keeps feet where they stand in the world. Standing, a foot stays put until the body has moved or turned too far, then steps, one at a time.
 * Walking, the gait says when a foot is down and it holds its spot until it lifts, whatever the body does meanwhile.
 */
export class Feet {
  mode: 'stand' | 'walk' | null = null;
  private off = [0, 1].map(() => ({ x: 0, z: 0, yaw: 0, y: 0, pitch: 0, down: false, hx: 0, hz: 0, hyaw: 0 })); // walking: how far each foot is from where the gait wants it
  private feet: Foot[] = [0, 1].map(() => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, k: 1, for: 0.2, fx: 0, fy: 0, fz: 0, fyaw: 0, fpitch: 0, far: 0 }));

  constructor(private rest: Vector3[], private scale: number) {}

  /** Takes over from pose `p`. A foot that is in the air finishes its step. */
  take(p: Pose, pos: Vector3, heading: number) {
    this.mode = 'stand';
    const s = sin(heading), c = cos(heading), k = this.scale;
    this.feet.forEach((f, i) => {
      const o = FEET[i], x = (this.rest[i].x + p[o]) * k, z = (this.rest[i].z + p[o + 2]) * k;
      f.x = pos.x + x * c + z * s; f.z = pos.z - x * s + z * c;
      f.y = p[o + 1]; f.pitch = p[o + 3]; f.yaw = heading + p[o + 4]; f.k = 1;
      if (f.y > 0.03) this.lift(f, 0.17);
    });
  }

  private lift(f: Foot, seconds: number) { f.k = 0; f.for = seconds; f.fx = f.x; f.fy = f.y; f.fz = f.z; f.fyaw = f.yaw; f.fpitch = f.pitch; f.far = 0; }

  /** The foot further back along `x, z`: 0 for the left one, 1 for the right. */
  behind(x: number, z: number) { const [l, r] = this.feet; return (l.x - r.x) * x + (l.z - r.z) * z < 0 ? 0 : 1; }

  /** Starts walking from the feet of `was`; `p` is the first pose of the gait. */
  go(was: Pose, p: Pose, heading: number) {
    this.mode = 'walk';
    const s = sin(heading), c = cos(heading), k = this.scale;
    this.off.forEach((f, i) => {
      const o = FEET[i], x = was[o] - p[o], z = was[o + 2] - p[o + 2];
      f.x = (x * c + z * s) * k; f.z = (z * c - x * s) * k; f.y = was[o + 1] - p[o + 1]; f.pitch = was[o + 3] - p[o + 3]; f.yaw = wrap(was[o + 4] - p[o + 4]); f.down = false;
    });
  }

  /** `p` holds the gait at `phase`, with each foot on the ground for the first `duty` of its stride. Rewrites the feet of `p`. */
  walk(p: Pose, dt: number, phase: number, duty: number, pos: Vector3, heading: number) {
    const s = sin(heading), c = cos(heading), k = this.scale;
    this.off.forEach((f, i) => {
      const o = FEET[i], down = (phase + i * 0.5) % 1 < duty, x = (this.rest[i].x + p[o]) * k, z = (this.rest[i].z + p[o + 2]) * k;
      const gx = pos.x + x * c + z * s, gz = pos.z - x * s + z * c, gyaw = heading + p[o + 4];
      if (down) {
        if (!f.down) { f.hx = gx + f.x; f.hz = gz + f.z; f.hyaw = gyaw + f.yaw; }
        f.x = f.hx - gx; f.z = f.hz - gz; f.yaw = clamp(wrap(f.hyaw - gyaw), 0.7);
        const far = hypot(f.x, f.z);
        if (far > 0.4) { f.x *= 0.4 / far; f.z *= 0.4 / far; f.hx = gx + f.x; f.hz = gz + f.z; }
      } else { const e = exp(-15 * dt); f.x *= e; f.z *= e; f.yaw *= e; }
      f.down = down;
      const e = exp(-24 * dt);
      f.y *= e; f.pitch *= e;
      const wx = p[o], wz = p[o + 2], most = max(LEG, hypot(wx, wz));
      p[o] += (f.x * c - f.z * s) / k; p[o + 2] += (f.x * s + f.z * c) / k;
      const long = hypot(p[o], p[o + 2]) / most; // out of a deep lunge into walking backwards: drag the foot rather than drop the hips to reach it
      if (long > 1) { p[o] /= long; p[o + 2] /= long; if (down) { f.hx = gx + ((p[o] - wx) * c + (p[o + 2] - wz) * s) * k; f.hz = gz + ((p[o + 2] - wz) * c - (p[o] - wx) * s) * k; } }
      p[o + 1] = max(0, p[o + 1] + f.y); p[o + 3] += f.pitch; p[o + 4] += f.yaw;
    });
  }

  /** `p` holds the stance to end in. `coast` is how far the body will still slide. Rewrites the feet of `p`. */
  update(p: Pose, dt: number, pos: Vector3, heading: number, coast: Vector3) {
    const s = sin(heading), c = cos(heading), k = this.scale, goal = this.feet.map((_, i) => {
      const o = FEET[i], x = (this.rest[i].x + p[o]) * k, z = (this.rest[i].z + p[o + 2]) * k;
      return { x: pos.x + coast.x + x * c + z * s, z: pos.z + coast.z - x * s + z * c, yaw: heading + p[o + 4], pitch: p[o + 3], y: p[o + 1] };
    });
    const off = this.feet.map((f, i) => hypot(goal[i].x - f.x, goal[i].z - f.z) + Math.abs(wrap(goal[i].yaw - f.yaw)) * 0.22);
    const [first, second] = off[0] >= off[1] ? [0, 1] : [1, 0];
    for (const i of [first, second]) {
      const f = this.feet[i], other = this.feet[1 - i];
      if (f.k >= 1 && off[i] > 0.09 && (other.k > 0.75 || off[i] > 0.85)) this.lift(f, 0.15 + 0.1 * min(1, off[i]));
    }
    let up = 0;
    this.feet.forEach((f, i) => {
      const g = goal[i], o = FEET[i];
      if (f.k < 1) {
        f.k = min(1, f.k + dt / f.for);
        const e = smooth(0, 0.92, f.k), arc = sin(PI * f.k);
        f.far = max(f.far, hypot(g.x - f.fx, g.z - f.fz));
        f.x = f.fx + (g.x - f.fx) * e; f.z = f.fz + (g.z - f.fz) * e;
        f.yaw = f.fyaw + wrap(g.yaw - f.fyaw) * e;
        f.y = f.fy * (1 - e) + g.y * e + arc * (0.045 + 0.1 * min(1, f.far));
        f.pitch = f.fpitch * (1 - e) + g.pitch * e + arc * 0.5 * min(1, f.far * 1.6) * (1 - 1.5 * f.k);
        up = max(up, arc);
      }
      const dx = (f.x - pos.x) / k, dz = (f.z - pos.z) / k, x = dx * c - dz * s, z = dx * s + dz * c;
      if (f.k >= 1) f.pitch += (max(g.pitch, clamp((-0.3 - z) * 2, 0.95)) - f.pitch) * (1 - exp(-16 * dt)); // the heel comes up when the body has gone on ahead
      p[o] = x - this.rest[i].x; p[o + 1] = f.y; p[o + 2] = z - this.rest[i].z; p[o + 3] = f.pitch; p[o + 4] = wrap(f.yaw - heading);
    });
    p[AT.hip + 1] -= up * 0.012;
  }
}
