import * as THREE from 'three';
import type { Gatewarden, Stage } from './gatewarden';
import { PLACE } from './tuning';

/** Brings the boss to its map and takes it away again. The model is only downloaded once the hero has settled in, or heads that way. */
export class BossFights {
  now: Gatewarden | null = null;
  private map = '';
  private since = 0;
  private asked = false;

  constructor(private stage: Stage) {
    stage.fight.on('before', ({ target, blow }) => { if (target === this.now) blow.damage = this.now.limit(blow.damage); });
  }

  /** Call when a map opens. */
  enter(map: string) {
    this.now?.dispose();
    this.now = null; this.map = map; this.since = 0; this.asked = false;
  }

  /** Fetches the boss now. Resolves once it stands at its post. */
  async load() {
    this.asked = true;
    const { map } = this;
    try {
      const { Gatewarden } = await import('./gatewarden'); // its code comes with its model, so neither delays the start
      const g = await Gatewarden.arrive(this.stage);
      if (map === this.map && !this.now) this.now = g; else g.dispose();
    } catch (e) {
      console.warn('The boss could not load', e);
      this.since = 0; this.asked = false; // try again in a while
    }
  }

  update(dt: number, t: number) {
    this.now?.update(dt, t);
    if (this.map !== 'autumn' || this.asked) return;
    const { pos } = this.stage.hero;
    this.since += dt;
    if (this.since > 8 || (this.since > 1 && Math.hypot(pos.x - PLACE.home.x, pos.z - PLACE.home.z) < 42)) void this.load();
  }

  private none = new THREE.Vector3();
  /** Added to what the camera looks at, so hero and boss both stay in the picture. */
  lean() { return this.now ? this.now.lean(this.none) : this.none.set(0, 0, 0); }
}
