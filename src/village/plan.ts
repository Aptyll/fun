import type * as THREE from 'three';
import type { P2 } from '../world/layout';
import type { Cues } from './cues';

/** A house whose windows light up when the village's light reaches it. */
export interface Home {
  id: string; x: number; z: number;
  /** Everything of the house lies within this distance. */
  r: number;
  /** Where its people go in. `heading` faces out of the house. */
  door?: { x: number; z: number; heading: number };
  /** Top of the chimney: x, height above the ground at the house, z. */
  chimney?: [number, number, number];
  /** Its windows stay dark, even in a woken village, until this person has been found. */
  waits?: string;
}

/** Somebody who comes home when the lamp burns: from where, past what, to which spot, and how many seconds after the hero lifts the flame. */
export interface Homecomer { id: string; way: P2[]; heading: number; at: number; /** Metres a second. */ pace?: number }

/** Light and mist over a village that sleeps. The direction of the light stays the map's own. */
export interface Asleep {
  sun: THREE.Color; sunPower: number; sky: THREE.Color; skyPower: number;
  backdrop: THREE.Color; deep: THREE.Color; pale: THREE.Color; warm: THREE.Color; haze: THREE.Color; fog: THREE.Color;
  /** Share of colour that is lost, and how thick the mist lies, 0 to 1. */
  fade: number; murk: number;
}

/** A village and its one great lamp. Part of a MapDef. */
export interface VillageDef {
  /** The flame in the great lamp: x, height above the ground, z. */
  lamp: [number, number, number];
  /** How close the hero stands to light it. */
  near: number;
  homes: Home[];
  /** Which of the homes lights first. */
  first: string;
  people?: Homecomer[];
  /** Where someone with something to say stands, by name: x, z, heading. */
  stands?: Record<string, [x: number, z: number, heading: number]>;
  asleep?: Partial<Asleep>;
  cues?: Cues;
}
