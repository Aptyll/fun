import type { Spot } from './roads';

/** Somewhere an adventurer likes to spend time: what they do there, and which way they look. */
export interface Place extends Spot { heading: number; as: 'sit' | 'look' | 'stand' }
export interface Land {
  places: Place[];
  /** Where people come in and go out, besides the teleporter. */ ways: Spot[];
  /** Kept clear, such as a boss's yard. */ shun: (Spot & { r: number })[];
  /** Who waits here while the village's great lamp is dark, and where. Nobody else is on the road until it is lit. */ before: { id: string; place: Place } | null;
}

/** Lands where adventurers walk. A land joins once its places have been chosen and looked at. */
export const LANDS: Record<string, Land> = {
  autumn: {
    places: [
      { x: -8.4, z: -12.6, heading: 2.7, as: 'look' }, // over the canyon to the broken causeway
      { x: 4.6, z: 9.6, heading: 1.3, as: 'sit' },
      { x: -10.8, z: 7.4, heading: 0.5, as: 'sit' }, // by the first lamp
      { x: -22.8, z: 3.6, heading: 1.0, as: 'stand' },
      { x: -30.4, z: 9.2, heading: 0.7, as: 'sit' },
      { x: -33.0, z: 18.6, heading: 0.1, as: 'look' },
      { x: -26.0, z: -20.2, heading: 3.1, as: 'look' },
      { x: -13.6, z: -14.8, heading: 2.9, as: 'stand' },
      { x: -2.6, z: 15.2, heading: 0.4, as: 'sit' },
      { x: -40.6, z: -2.4, heading: -0.94, as: 'sit' },
      { x: 1.4, z: -1.6, heading: 0.6, as: 'stand' },
    ],
    ways: [{ x: -42.6, z: 3.6 }],
    shun: [{ x: -51.4, z: 8.6, r: 8 }],
    before: { id: 'tobin', place: { x: -40.6, z: -2.4, heading: -0.94, as: 'sit' } },
  },
};
