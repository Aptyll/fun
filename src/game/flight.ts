import * as THREE from 'three';
import { BLOCKERS } from '../world/layout';
import type { Combat, Fighter, Side } from './combat';
import { floorAt } from './ground';

// Things that fly and strike what they meet: arrows, bolts of light. Only the flying; what one looks like and what it does is up to whoever sends it.

export type Ending = 'hit' | 'wall' | 'far' | 'gone';
export interface ShotPlan {
  /** Where it leaves the bow or hand. */
  from: THREE.Vector3;
  heading: number;
  /** Metres a second, and metres until it is spent. */
  speed: number; range: number;
  /** Half its width, added to the size of whoever it meets. */
  radius?: number;
  /** How many it goes through before one stops it. Infinity never stops. */
  pierce?: number;
  /** Whom it was meant for. It flies at their height, and turns after them when `homing` says so. */
  to?: Fighter | null;
  /** Radians a second it can turn. */
  homing?: number;
  /** False flies over scenery instead of being stopped by it. */
  wall?: boolean;
  /** Whom it can meet. The hero's own: enemies and breakable things. */
  sides?: readonly Side[];
  /** Already struck by a sister shot. Shots that share this strike each target once between them. */
  met?: Set<Fighter>;
  /** It met someone. `nth` counts from 0. Return false to fly on as if nothing had happened, which does not use up `pierce`. */
  hit(target: Fighter, shot: Shot, nth: number): boolean | void;
  /** It ends, for any reason but `clear`. */
  end?(shot: Shot, why: Ending): void;
}
export interface Shot {
  readonly at: THREE.Vector3; readonly vel: THREE.Vector3;
  readonly plan: ShotPlan;
  heading: number; speed: number;
  /** Seconds and metres since it left. */
  age: number; gone: number;
  to: Fighter | null;
  /** It is no longer flying. */
  over: boolean;
  /** Ends it where it is. */
  stop(): void;
}
interface Live extends Shot { left: number; count: number; met: Set<Fighter> }

/** Scenery thinner than this is flown past: a lamp post in the way of every other arrow is no fun. */
const THIN = 0.5;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Metres until scenery stops something flying from (x, z), up to `max`. What stands around the start does not count, so nobody shoots the pillar they lean on. */
export function clearFor(x: number, z: number, heading: number, max: number) {
  const s = Math.sin(heading), c = Math.cos(heading);
  let reach = max;
  for (const b of BLOCKERS) {
    if (b.r < THIN) continue;
    const ex = b.x - x, ez = b.z - z, ahead = ex * s + ez * c, side = ex * c - ez * s, r = b.r * 0.85, half = r * r - side * side; // a graze is let through
    if (half <= 0 || ahead <= 0) continue;
    const at = ahead - Math.sqrt(half);
    if (at > 0.5) reach = Math.min(reach, at);
  }
  return reach;
}

/** Everything in the air. The owner calls `update` with game time, so blows hold shots back like everyone else. */
export class Flight {
  private shots: Live[] = [];

  constructor(private combat: Combat) {}

  /** What is flying now. */
  get live(): readonly Shot[] { return this.shots; }

  send(plan: ShotPlan): Shot {
    const s: Live = {
      plan, at: plan.from.clone(), vel: new THREE.Vector3(), heading: plan.heading, speed: plan.speed, age: 0, gone: 0, to: plan.to ?? null, over: false,
      left: plan.pierce ?? 0, count: 0, met: plan.met ?? new Set(), stop: () => this.finish(s, 'gone'),
    };
    this.shots.push(s);
    return s;
  }

  private finish(s: Live, why: Ending) {
    if (s.over) return;
    s.over = true;
    s.plan.end?.(s, why);
  }

  private steer(s: Live, dt: number) {
    const { homing } = s.plan;
    if (!homing || !s.to) return;
    if (s.to.health.dead || !this.combat.fighters.has(s.to)) { s.to = null; return; }
    const d = wrap(Math.atan2(s.to.pos.x - s.at.x, s.to.pos.z - s.at.z) - s.heading), most = homing * dt;
    if (Math.abs(d) < 1.9) s.heading += Math.min(most, Math.max(-most, d)); // once past them it does not circle back
  }

  private fly(s: Live, dt: number) {
    this.steer(s, dt);
    const sin = Math.sin(s.heading), cos = Math.cos(s.heading), { x, z } = s.at, { radius = 0.12, range, sides = ['enemy', 'prop'] } = s.plan;
    const step = Math.min(s.speed * dt, range - s.gone), wall = s.plan.wall === false ? Infinity : clearFor(x, z, s.heading, step + 1);
    // whoever the path touches in this step, nearest first
    const met: { f: Fighter; d: number }[] = [];
    for (const f of this.combat.fighters) {
      if (!sides.includes(f.side) || f.health.dead || s.met.has(f)) continue;
      const ex = f.pos.x - x, ez = f.pos.z - z, along = ex * sin + ez * cos, off = Math.abs(ex * cos - ez * sin), r = f.radius + radius;
      if (off > r) continue;
      const enter = along - Math.sqrt(r * r - off * off), leave = along * 2 - enter;
      if (enter <= step && leave >= 0 && enter < wall + 0.4) met.push({ f, d: Math.max(0, enter) }); // breakable things stand inside their own blocker
    }
    met.sort((a, b) => a.d - b.d);
    for (const { f, d } of met) {
      s.at.x = x + sin * d; s.at.z = z + cos * d;
      s.met.add(f);
      if (s.plan.hit(f, s, s.count) === false || f.safe) continue; // what is safe lets it through
      s.count++;
      if (s.over) return;
      if (s.left-- <= 0) { this.finish(s, 'hit'); return; }
    }
    const go = Math.min(step, wall);
    s.at.x = x + sin * go; s.at.z = z + cos * go;
    // it keeps its height over the ground, sinking toward the middle of whoever it is meant for
    const { to } = s, near = to && !to.health.dead ? to.pos.y + Math.min(1.1, to.height * 0.6) : floorAt(s.at.x, s.at.z) + 1.05, was = s.at.y;
    s.at.y += (near - s.at.y) * (1 - Math.exp(-(s.speed / 5) * dt));
    s.vel.set(sin * s.speed, dt > 0 ? (s.at.y - was) / dt : 0, cos * s.speed);
    s.gone += go; s.age += dt;
    if (wall < step) this.finish(s, 'wall');
    else if (s.gone >= range - 1e-6) this.finish(s, 'far');
  }

  update(dt: number) {
    if (dt <= 0) return;
    for (const s of [...this.shots]) if (!s.over) this.fly(s, dt);
    this.shots = this.shots.filter((s) => !s.over);
  }

  /** Everything vanishes, without an ending. */
  clear() { for (const s of this.shots) s.over = true; this.shots = []; }
}
