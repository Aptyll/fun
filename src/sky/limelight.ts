import * as THREE from 'three';
import type { Pipeline } from '../render/pipeline';
import { damp } from '../game/ease';

/** What the light should gather around right now. */
export interface Drama { hero: THREE.Vector3; /** The boss being fought. */ boss?: THREE.Vector3 | null; /** A boss asleep ahead, and how near it is, 0 to 1. */ asleep?: THREE.Vector3 | null; dread?: number; /** Ordinary enemies are after the hero. */ hunted: boolean; /** A scene or talk has its own light. */ off: boolean }

const DUEL = { depth: 1, reach: 7.5 }, FIGHT = { depth: 0.4, reach: 7 }, WALK = { depth: 0, reach: 9 }, DREAD = { depth: 0.75, reach: 8.5 };

/** In a fight the land around it steps back a little, so the light says where to look: a hint for ordinary enemies, a stage for a boss. It comes with a held breath and leaves slower than it came. */
export class Limelight {
  private depth = 0; private reach = WALK.reach;
  private at = new THREE.Vector2(); private to = new THREE.Vector2();
  constructor(private pipe: Pipeline) {}

  update(dt: number, { hero, boss, asleep, dread = 0, hunted, off }: Drama) {
    // the walk up to a sleeping boss: day draws back step by step, and the last light left lies on what sleeps there
    const want = off ? WALK : boss ? DUEL : hunted ? FIGHT : asleep && dread > 0 ? { depth: DREAD.depth * dread, reach: DREAD.reach } : WALK;
    this.to.set(hero.x, hero.z);
    if (boss) this.to.lerp(HERE.set(boss.x, boss.z), 0.5);
    else if (asleep && !hunted) this.to.lerp(HERE.set(asleep.x, asleep.z), 0.5 * dread);
    if (this.depth < 0.02) this.at.copy(this.to); else this.at.lerp(this.to, 1 - Math.exp(-3 * dt));
    this.depth = damp(this.depth, want.depth, want.depth > this.depth ? 1.6 : 0.8, dt);
    this.reach = damp(this.reach, want.reach, 1.5, dt);
    this.pipe.feet.value = damp(this.pipe.feet.value, hero.y, 6, dt);
    this.pipe.stage.set(this.at.x, this.at.y, this.reach, this.depth < 0.004 ? 0 : this.depth);
  }

  /** Straight to the full effect or to none, for tools and after travel. */
  settle(drama: Drama) { for (let i = 0; i < 40; i++) this.update(0.2, drama); }
}
const HERE = new THREE.Vector2();
