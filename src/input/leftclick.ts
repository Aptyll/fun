import * as THREE from 'three';
import type { Fighter } from '../game/combat';
import { onSetting, settings } from '../game/settings';

const REACH = 1.9;   // metres from the hero to a target's side at which he stops walking and swings; the swing itself steps in a little
const LOSE = 3;      // how far it must get away before he follows again
const GIVE_UP = 5;   // seconds of chasing with something in the way
const BLOCKED = 1.5; // seconds without getting nearer, after which a walk is over; longer than an attack or a dodge takes
const EASY = 0.35;   // metres beside a body that still count as pointing at it

/** Whatever the ray points at, nearest to its middle. Bodies are treated as upright capsules. */
export function pointedAt(ray: THREE.Ray, fighters: Iterable<Fighter>): Fighter | null {
  let best: Fighter | null = null, score = 1;
  for (const f of fighters) {
    if (f.side === 'hero' || f.health.dead) continue;
    FEET.copy(f.pos).y += Math.min(f.radius, f.height / 2);
    HEAD.copy(f.pos).y += Math.max(f.radius, f.height - f.radius);
    const s = Math.sqrt(ray.distanceSqToSegment(FEET, HEAD)) / (f.radius + EASY);
    if (s < score) { score = s; best = f; }
  }
  return best;
}
const FEET = new THREE.Vector3(), HEAD = new THREE.Vector3();

/**
 * One button that does what the thing under it asks for: walks to ground, and attacks an enemy or a breakable after walking into range.
 * With `stand` it attacks toward the mouse without moving. Held down, it keeps going.
 */
export class LeftClick {
  private held = false;
  private plan: 'walk' | 'hunt' | 'strike' | null = null;
  private prey: Fighter | null = null;
  private goal = new THREE.Vector3();
  private close = false; // near enough to swing at the prey
  private chasing = 0;
  private nearest = Infinity; // closest the walk came to its goal,
  private stuck = 0;          // and the seconds since
  private swinging = false;
  private going = false; // let go, but attacks go on by themselves

  /** `ray` follows the mouse. `attack` presses and lets go of the attack. */
  constructor(private ray: () => THREE.Ray, private fighters: ReadonlySet<Fighter>, private attack: (on: boolean) => void) {
    onSetting('pressToAttack', () => this.reset());
  }

  /** `stand`: attack from where he is, because Shift is down or the keys do the walking. */
  press(stand: boolean) {
    this.stop();
    this.held = true;
    this.choose(stand);
  }

  release() {
    if (!this.held) return;
    this.held = false;
    this.going = settings.pressToAttack && (this.plan === 'hunt' || this.plan === 'strike');
  }

  /** Forgets everything, also a walk under way. */
  reset() { this.held = false; this.stop(); }

  /** The target an attack from this button is for, or null when it goes toward the mouse. */
  get target() { return this.plan === 'hunt' ? this.prey : null; }

  private stop() { this.swing(false); this.going = false; this.plan = this.prey = null; this.close = false; this.chasing = 0; }

  private choose(stand: boolean) {
    this.prey = stand ? null : pointedAt(this.ray(), this.fighters);
    this.plan = stand ? 'strike' : this.prey ? 'hunt' : 'walk';
    this.close = false; this.chasing = 0;
    if (this.plan === 'walk') this.aimWalk();
  }

  private aimWalk() { this.nearest = Infinity; this.stuck = 0; if (!this.ray().intersectPlane(GROUND, this.goal)) this.plan = null; }

  private swing(on: boolean) { if (on !== this.swinging) { this.swinging = on; this.attack(on); } }

  /** Once a frame. Writes the way to walk and returns true, or false to stand. `stand` as in `press`. */
  steer(out: THREE.Vector3, hero: THREE.Vector3, stand: boolean, dt: number): boolean {
    if (stand !== (this.plan === 'strike')) { // Shift or the walking keys went down or up
      if (this.held) { this.stop(); this.choose(stand); } else if (stand || this.going) this.stop();
    }
    if (this.plan === 'strike') {
      this.swing(true);
      if (!this.held && !this.going) this.stop();
      return false;
    }
    if (this.plan === 'hunt') {
      const p = this.prey!;
      if (p.health.dead || !this.fighters.has(p)) { // on to the next one under the mouse, or walk on
        this.stop();
        if (!this.held) return false;
        this.choose(false);
        return this.steer(out, hero, stand, 0);
      }
      const x = p.pos.x - hero.x, z = p.pos.z - hero.z, d = Math.hypot(x, z), gap = d - p.radius;
      this.close = gap < (this.close ? LOSE : REACH);
      if (this.close) {
        this.chasing = 0;
        this.swing(true);
        if (!this.held && !this.going) this.stop(); // one click, one blow
        return false;
      }
      this.swing(false);
      if ((this.chasing += dt) > GIVE_UP) { this.stop(); return false; }
      out.set(x / d, 0, z / d);
      return true;
    }
    if (this.plan !== 'walk') return false;
    if (this.held) this.aimWalk();
    return this.walk(out, hero, dt);
  }

  private walk(out: THREE.Vector3, hero: THREE.Vector3, dt: number) {
    out.set(this.goal.x - hero.x, 0, this.goal.z - hero.z);
    const d = out.length();
    if (d < 0.25) { if (!this.held) this.plan = null; return false; }
    if (d < this.nearest - 0.05) { this.nearest = d; this.stuck = 0; } else if ((this.stuck += dt) > BLOCKED) { this.plan = null; return false; } // something is in the way
    out.multiplyScalar(Math.min(1, d / 0.8) / d);
    return true;
  }
}
const GROUND = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
