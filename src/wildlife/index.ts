import * as THREE from 'three';
import { U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import { Pack } from './beasts';
import { Flock } from './birds';
import type { BirdKind } from './bodies';
import { fireflies, flutter } from './flutter';
import type { Walker } from './ground';
import type { WildlifePlan } from './plan';

export type { WildlifePlan } from './plan';

export interface Takeoff { kind: BirdKind; at: THREE.Vector3; n: number }
/** Called whenever a flock takes off, on every map. For sound: `onTakeoff.add(({ at, n }) => ...)`. */
export const onTakeoff = new Set<(e: Takeoff) => void>();

/** How brightly fireflies glow after dark, where 1 is plain. */
const NIGHT = 1.7;

/** The peaceful life of the current map. Belongs to World, which draws, updates and frees it. */
export class Wildlife {
  readonly solid = new THREE.Group();
  readonly glow = new THREE.Group();
  private sparks = { value: 0 };
  private flocks: Flock[]; private packs: Pack[];
  private who: Walker = { x: 0, z: 0, speed: 0 };
  private last = -1;
  private quiet = false;

  constructor(private plan: WildlifePlan = {}, pipe: Pipeline) {
    this.flocks = (plan.flocks ?? []).map((f, i) => new Flock(f.kind, f.n, f.spots, f.r ?? 1.6, 500 + i, (at, n) => onTakeoff.forEach((hear) => hear({ kind: f.kind, at, n }))));
    this.packs = (plan.beasts ?? []).map((b, i) => new Pack(b.kind, b.n ?? 1, b.haunts, 700 + i));
    for (const g of [...this.flocks, ...this.packs]) this.solid.add(g.herd.mesh);
    (plan.flutter ?? []).forEach((f, i) => this.solid.add(flutter(f.kind, f.patches, 900 + i)));
    if (plan.fireflies) {
      this.glow.add(fireflies(pipe, plan.fireflies.patches, this.sparks, plan.fireflies.tone ?? [0.80, 0.95, 0.30]));
    }
  }

  /** A loud moment, such as a heavy blow: everything within `r` metres takes flight. */
  startle(x: number, z: number, r: number) {
    for (const g of [...this.flocks, ...this.packs]) g.startle(x, z, r);
  }

  /** No animal stays in a village that sleeps. When it wakes, the birds are the first to come back. */
  set asleep(on: boolean) {
    if (on === this.quiet) return;
    this.quiet = on;
    this.solid.visible = this.glow.visible = !on;
    if (!on && this.last >= 0) this.flocks.forEach((f) => f.flyIn());
  }

  update(t: number) {
    if (this.quiet) { this.last = t; return; }
    // the hero's own warmth in the mood says how dark it is: more fireflies then, and butterflies go to sleep in their shader
    const day = this.plan.fireflies?.strength ?? 0;
    this.sparks.value = day + (NIGHT - day) * Math.min(1, U.uEmber.value.r * 1.2);
    const { x, z } = U.uHero.value, dt = this.last < 0 ? 0 : Math.min(0.05, Math.max(0, t - this.last)), w = this.who;
    // speed from travel, so knocks and rolls count too; a jump across the map does not
    const v = dt > 0 ? Math.hypot(x - w.x, z - w.z) / dt : 0;
    if (dt > 0) w.speed += ((v < 20 ? v : 0) - w.speed) * Math.min(1, dt * 10);
    w.x = x; w.z = z;
    this.last = t;
    for (const g of [...this.flocks, ...this.packs]) g.update(dt, t, w);
  }
}
