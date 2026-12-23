import type { P2 } from '../world/layout';
import type { BeastKind, BirdKind } from './bodies';
import type { FlutterKind } from './flutter';

/** x, z, radius, how many. */
export type Patch = readonly [number, number, number, number];

/** The peaceful life of one map. Every list is optional. Nothing here can be hit, and nothing here glows pink, which is the enemies' colour. */
export interface WildlifePlan {
  /** Birds feeding on the ground. The whole flock flies off when the hero comes near and settles at another of its spots, so give each at least two, 14 m or more apart. */
  flocks?: { kind: BirdKind; n: number; spots: P2[]; r?: number }[];
  /** Animals that wander between haunts, stop to watch the hero, and run to a far haunt when pressed. */
  beasts?: { kind: BeastKind; n?: number; haunts: P2[] }[];
  /** Small winged things that drift around flowers. */
  flutter?: { kind: FlutterKind; patches: Patch[] }[];
  /** Sparks of soft light for shaded places. `strength` 0 to 1 is for daytime; after dark they glow in full. */
  fireflies?: { patches: Patch[]; strength: number; tone?: [number, number, number] };
}
