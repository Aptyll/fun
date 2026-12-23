import * as THREE from 'three';
import { PLACE as LAKE } from './bellwether/tuning';
import type { Boss, Stage } from './boss';
import { prepare } from '../render/usher';
import { tellBoss } from './events';
import { PLACE as COURT } from './heron/tuning';
import { PLACE as HARBOUR } from './harbour/tuning';
import type { OpenLamp, Snuffer } from './snuffer/snuffer';
import { PLACE as GROTTO } from './snuffer/tuning';
import { PLACE as YARD } from './tuning';

/** Which boss lives on which map. A boss's code comes with its model, so neither delays the start of the game. */
const POSTS: Record<string, { boss: string; home: { x: number; z: number }; arrive: (s: Stage) => Promise<Boss> }> = {
  autumn: { boss: 'gatewarden', home: YARD.home, arrive: async (s) => (await import('./gatewarden')).Gatewarden.arrive(s) },
  bellfrost: { boss: 'bellwether', home: LAKE.home, arrive: async (s) => (await import('./bellwether/bellwether')).Bellwether.arrive(s) },
  moonwater: { boss: 'heron', home: COURT.home, arrive: async (s) => (await import('./heron/heron')).Heron.arrive(s) },
  reach: { boss: 'harbour', home: HARBOUR.home, arrive: async (s) => (await import('./harbour/harbour')).Harbourmaster.arrive(s) },
  glasswood: { boss: 'snuffer', home: GROTTO.home, arrive: async (s) => (await import('./snuffer/snuffer')).Snuffer.arrive(s) },
};

/** The name a map's boss has among the finds once it is freed, or '' where there is none. */
export const freedOf = (map: string) => (POSTS[map] ? `boss/${POSTS[map].boss}` : '');

/** Where a map's boss sleeps, if it has one. */
export const freedAt = (map: string) => POSTS[map]?.home;

/** Brings each map its boss and takes it away again. The model is only downloaded once the hero has settled in, or heads that way. */
export class BossFights {
  now: Boss | null = null;
  private map = '';
  private since = 0;
  private coming: Promise<void> | null = null;
  private near = false;
  /** What the boss and its things hang on. */
  private wings?: { scene: THREE.Group; glow: THREE.Group };

  constructor(private stage: Stage) {
    stage.fight.on('before', ({ target, blow }) => { if (this.now && target === this.now) blow.damage = this.now.limit(blow.damage); });
  }

  /** Call when a map opens. */
  enter(map: string) {
    this.now?.dispose();
    this.wings?.scene.removeFromParent(); this.wings?.glow.removeFromParent();
    this.now = null; this.map = map; this.since = 0; this.coming = null; this.near = false;
  }

  /** Fetches the map's boss now. Resolves once it stands at its post. */
  load() { return POSTS[this.map] ? (this.coming ??= this.fetch()) : Promise.resolve(); }

  private async fetch() {
    const { map } = this;
    try {
      // it waits behind the scenes until its shaders and textures are ready, or the picture would freeze when it steps out
      const { scene, glow } = this.stage, wings = (this.wings = { scene: new THREE.Group(), glow: new THREE.Group() });
      const b = await POSTS[map].arrive({ ...this.stage, ...wings }), { health, harm } = this.stage.times();
      b.toughen(health, harm);
      if (map === this.map && !this.now) this.now = b;
      else { b.dispose(); return; }
      await prepare([wings.scene, wings.glow]);
      if (this.now === b) { scene.add(wings.scene); glow.add(wings.glow); }
    } catch (e) {
      console.warn('The boss could not load', e);
      if (map === this.map) { this.since = 0; this.coming = null; } // try again in a while
    }
  }

  /** Glasswood's great lamp, standing open as after the last fight. Null on any other map, or when it could not load. */
  async finale(): Promise<OpenLamp | null> {
    if (this.map !== 'glasswood') return null;
    await this.load();
    return this.now?.kind === 'snuffer' ? (this.now as Snuffer).stand() : null;
  }

  update(dt: number, t: number) {
    this.now?.update(dt, t);
    const post = POSTS[this.map];
    if (!post) return;
    const { pos } = this.stage.hero, far = Math.hypot(pos.x - post.home.x, pos.z - post.home.z);
    if (!this.near && this.now?.state === 'asleep' && far < 36) { this.near = true; tellBoss('near', { boss: post.boss, phase: 0 }); }
    if (this.coming) return;
    this.since += dt;
    if (this.since > 8 || (this.since > 1 && far < 42)) void this.load();
  }

  /** How near the hero has come to a boss that still sleeps: 0 far off, 1 a few steps before it wakes. Everything goes quiet with it. */
  get dread() {
    if (this.now?.state !== 'asleep') return 0;
    const { pos } = this.stage.hero, k = THREE.MathUtils.clamp((25 - Math.hypot(pos.x - this.now.pos.x, pos.z - this.now.pos.z)) / 14, 0, 1);
    return k * k * (3 - 2 * k);
  }

  /** The post of this map's boss, whether it is here yet or not. */
  get home() { return POSTS[this.map]?.home; }

  /** Where the boss stands, once it is here. */
  get place() { return this.now?.pos; }

  private none = new THREE.Vector3();
  /** Added to what the camera looks at, so hero and boss both stay in the picture. */
  lean() { return this.now ? this.now.lean(this.none) : this.none.set(0, 0, 0); }
}
