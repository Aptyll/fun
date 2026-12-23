/**
 * When things happen while a village wakes, in seconds from the moment the hero lifts the flame. Everything reads this one table: the light,
 * the people, the scene's camera. Change it freely; only `front` has to rise in time.
 */
export interface Cues {
  /** The great lamp catches. */
  catch: number;
  /** How far the light has come at each moment: 0 at the lamp, 1 across the square with one window lit beyond it, 2 past the last house. Eased in between. */
  front: [second: number, stage: number][];
  /** Doors begin to open, and chimneys to smoke a little after each. */
  doors: number;
  end: number;
  /** Homes whose sign opens in the mist at a time of its own, even before the light has come that far. The others open as the light passes. */
  signs?: [home: string, second: number][];
}

/** One window lights and nobody comes. Then a lantern on the road answers it, and the rest lights up as they walk in. */
export const CUES: Cues = {
  catch: 8,
  front: [[8, 0], [10, 1], [15, 1], [21, 2]],
  doors: 22,
  end: 38,
};
