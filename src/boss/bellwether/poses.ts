// Every stance and move of the Bellwether. body.ts turns them into joints.
// Metres in its own axes: +x its left, +y up, +z forward. Turns are [pitch forward, yaw left, roll] in radians.
import { poser } from '../keys';

export const { AT, blank, pose, clips } = poser({
  /** The whole body over its feet, and how it leans about its middle. */ hip: 3, lean: 3,
  /** Front end up, turning about its hind legs. */ rear: 1,
  neck: 3, head: 3, jaw: 1, /** Ears: -1 laid back, 1 pricked. */ ears: 1, /** Bend between its two halves. */ rump: 3,
  /** Front and hind hooves off the ground: where from their usual place, and how free (0 stand, 1 carried by the body). */ fore: 4, hind: 4,
  /** Its bell: 0 hangs at its throat, 1 lies on the ice before its nose. */ bell: 1,
  /** Metres it lunges during a move. */ travel: 1,
});

export const GUARD = pose({ hip: [0, -0.10, 0], lean: [0.04, 0, 0], neck: [-0.02, 0, 0], head: [-0.12, 0, 0], ears: -0.3 });
/** Lying in the snow, nose down. */
export const SLEEP = pose({ hip: [0, -0.80, 0], neck: [0.62, 0.3, 0], head: [0.1, 0.2, 0.1], ears: -0.6, bell: 0.35 });
/** Lying down, awake and at peace. */
export const REST = pose({ hip: [0, -0.78, 0], neck: [-0.2, 0.1, 0], head: [-0.2, 0, 0], ears: 0.35, bell: 0.5 });
/** Head and bell down by the ice. */
const LOW = { hip: [0, -0.42, 0.10], lean: [0.24, 0, 0], neck: [0.74, 0, 0], head: [-0.05, 0, 0], ears: -0.8, bell: 1 };
/** Flat out over the lake. */
export const RUN = pose({ hip: [0, -0.16, 0], lean: [0.10, 0, 0], neck: [0.66, 0, 0], head: [-0.05, 0, 0], ears: -1 });

const clip = clips(GUARD);
/** Seconds into each move at which the blow lands. */
export const BLOW = { butt: 1.0, leap: 0.55, land: 1.12, kick: 0.72, brace: 1.05, shake: 0.55, stamp: 1.05, burst: 1.0 };
/** Between these moments of a clip the bell hangs within reach. */
export const BELL_LOW: Partial<Record<string, [number, number]>> = { butt: [1.02, 2.25], pant: [0.25, 2.5], stuck: [0.15, 3.7] };

export const CLIPS = {
  butt: clip(2.9, GUARD,
    [0.40, { hip: [0, -0.12, -0.25], lean: [-0.02, 0, 0], neck: [0.10, 0, 0], head: [0.3, 0, 0], ears: -0.8, travel: -0.25 }],
    [0.84, { hip: [0, -0.34, -0.42], lean: [0.06, 0, 0], neck: [0.52, 0, 0], head: [0.42, 0, 0], ears: -1, travel: -0.45 }, 'out'],
    [1.0, { hip: [0, -0.30, 0.45], lean: [0.20, 0, 0], neck: [0.80, 0, 0], head: [0.05, 0, 0], ears: -1, travel: 2.2 }, 'in'],
    [1.2, { ...LOW, lean: [0.28, 0, 0.03], travel: 2.45 }, 'out'], [1.55, { ...LOW, neck: [0.76, 0.14, 0], travel: 2.45 }], [1.9, { ...LOW, neck: [0.72, -0.14, 0], travel: 2.45 }], [2.25, { ...LOW, travel: 2.45 }], [2.9, { travel: 2.45 }]),
  pounce: clip(2.1, GUARD,
    [0.42, { hip: [0, -0.62, -0.15], lean: [-0.02, 0, 0], neck: [0.35, 0, 0], ears: -0.7 }, 'out'], [0.54, { hip: [0, -0.5, 0], rear: 0.25, neck: [0.1, 0, 0] }, 'in'],
    [0.80, { hip: [0, 0, 0], rear: 0.12, neck: [-0.1, 0, 0], head: [0.2, 0, 0], ears: 1, fore: [0, 0.55, 0.25, 1], hind: [0, 0.35, -0.35, 1] }, 'out'],
    [1.04, { hip: [0, 0, 0], lean: [0.12, 0, 0], neck: [0.3, 0, 0], ears: 1, fore: [0, 0.15, 0.25, 1], hind: [0, 0.35, -0.2, 1] }],
    [1.12, { hip: [0, -0.55, 0], lean: [0.05, 0, 0], neck: [0.5, 0, 0], ears: -0.5 }, 'in'], [1.35, { hip: [0, -0.62, 0], neck: [0.55, 0, 0], ears: -0.5 }], [2.1, {}]),
  kick: clip(1.7, GUARD,
    [0.42, { hip: [0, -0.18, 0.15], lean: [0.02, 0, 0], neck: [0.05, 0.75, 0], head: [0, 0.35, 0], ears: -1 }], [0.62, { hip: [0, -0.20, 0.25], lean: [0.12, 0, 0], neck: [0.4, 0.5, 0], ears: -1, hind: [0, 0.35, 0.35, 0.8] }, 'in'],
    [0.72, { hip: [0, 0.05, 0.25], lean: [0.34, 0, 0], rump: [0.12, 0, 0], neck: [0.55, 0, 0], ears: -1, hind: [0, 0.95, -1.15, 1] }, 'in'], [0.86, { hip: [0, 0.02, 0.2], lean: [0.30, 0, 0], neck: [0.5, 0, 0], ears: -1, hind: [0, 0.85, -1.0, 1] }], [1.2, { hip: [0, -0.24, 0] }, 'in'], [1.7, {}]),
  brace: clip(1.05, GUARD,
    [0.28, { hip: [0, -0.2, -0.2], neck: [0.6, 0, 0], ears: -1, fore: [0.0, 0.32, 0.30, 0.55] }], [0.44, { hip: [0, -0.24, -0.25], neck: [0.66, 0, 0], ears: -1, fore: [0, 0.03, -0.25, 0.4] }, 'in'],
    [0.66, { hip: [0, -0.24, -0.25], neck: [0.6, 0, 0], ears: -1, fore: [0, 0.32, 0.30, 0.55] }], [0.82, { hip: [0, -0.28, -0.32], neck: [0.68, 0, 0], ears: -1, fore: [0, 0.03, -0.25, 0.4] }, 'in'], [1.05, { hip: [0, -0.40, -0.42], neck: [0.72, 0, 0], ears: -1 }, 'out']),
  skid: clip(0.6, RUN, [0.2, { hip: [0, -0.35, -0.3], lean: [-0.12, 0, 0.16], neck: [0.2, 0, 0], ears: 0.5 }, 'out'], [0.6, { hip: [0, -0.2, 0] }]),
  pant: clip(3.1, RUN, [0.25, { hip: [0, -0.42, -0.35], lean: [0.02, 0, 0.10], neck: [0.4, 0, 0], ears: 0.4 }, 'out'], [0.6, LOW], [1.1, { ...LOW, hip: [0, -0.36, 0.1] }], [1.6, LOW], [2.1, { ...LOW, hip: [0, -0.36, 0.1] }], [2.5, LOW], [3.1, {}]),
  /** Both forelegs through the ice. */
  stuck: clip(4.5, RUN, [0.14, { hip: [0, -0.62, 0.2], lean: [0.34, 0, 0.05], neck: [0.75, 0, 0], ears: 1, fore: [0, -0.75, 0.25, 1] }, 'out'], [0.8, { ...LOW, hip: [0, -0.60, 0.1], lean: [0.32, 0, -0.06], fore: [0, -0.7, 0.2, 1] }],
    [1.5, { ...LOW, hip: [0, -0.52, 0.05], lean: [0.28, 0, 0.08], fore: [0, -0.5, 0.35, 1] }], [2.3, { ...LOW, hip: [0, -0.60, 0.1], lean: [0.32, 0, -0.07], fore: [0, -0.7, 0.2, 1] }], [3.0, { ...LOW, hip: [0, -0.52, 0.05], lean: [0.28, 0, 0.06], fore: [0, -0.5, 0.35, 1] }],
    [3.6, { ...LOW, hip: [0, -0.60, 0], lean: [0.3, 0, 0], fore: [0, -0.7, 0.2, 1] }], [3.95, { hip: [0, -0.3, -0.6], rear: 0.4, neck: [0, 0, 0], ears: 0.5, fore: [0, 0.3, 0.1, 1] }, 'out'], [4.5, {}]),
  /** Shakes the snow out of its fleece. The game adds the shaking. */
  flock: clip(9, GUARD, [0.35, { hip: [0, -0.34, 0], neck: [0.45, 0, 0], ears: -0.6 }], [0.55, { hip: [0, -0.05, 0], neck: [0, 0, 0], ears: 0.3 }, 'in'], [9, { hip: [0, -0.05, 0], neck: [0.05, 0, 0], ears: 0.2 }]),
  stamp: clip(1.9, GUARD, [0.35, { hip: [0, -0.4, -0.1], neck: [0.5, 0, 0] }], [0.8, { hip: [0, -0.1, -0.1], rear: 0.62, neck: [-0.35, 0, 0], head: [-0.1, 0, 0], jaw: 0.5, ears: 0.8, fore: [0, 0.30, 0.30, 1] }, 'out'], [0.92, { hip: [0, -0.1, -0.1], rear: 0.60, neck: [-0.4, 0, 0], jaw: 0.6, ears: 0.8, fore: [0, 0.22, 0.38, 1] }],
    [1.05, { hip: [0, -0.4, 0.1], lean: [0.12, 0, 0], neck: [0.55, 0, 0], ears: -0.6 }, 'in'], [1.9, {}]),
  /** It hears its own bell. */
  listen: clip(5.4, GUARD, [0.25, { hip: [0, 0.02, -0.15], neck: [-0.35, 0, 0], head: [0.1, 0, 0], ears: 1 }, 'out'], [1.0, { hip: [0, -0.06, 0], neck: [-0.2, 0.35, 0], head: [0.1, 0.2, 0.18], ears: 1 }], [2.2, { hip: [0, -0.06, 0], neck: [-0.2, 0.3, 0], head: [0.15, 0.2, 0.2], ears: 1 }],
    [3.0, { hip: [0, -0.06, 0], neck: [-0.15, -0.35, 0], head: [0.1, -0.2, -0.18], ears: 1 }], [4.4, { hip: [0, -0.08, 0], neck: [-0.05, -0.25, 0], head: [0.15, -0.1, -0.1], ears: 0.8 }], [5.4, {}]),
  wake: clip(2.8, SLEEP, [0.5, pose({ neck: [0.5, 0.1, 0], ears: 0.8 }, SLEEP)], [0.95, pose({ neck: [0.1, -0.3, 0], head: [0, -0.2, 0], ears: 1 }, SLEEP)], [1.5, { hip: [0, -0.25, -0.2], lean: [0.12, 0, 0], neck: [0.2, 0, 0], ears: 0.2 }],
    [1.95, { hip: [0, 0.02, 0], neck: [-0.35, 0, 0], head: [-0.15, 0, 0], jaw: 0.6, ears: -0.4 }, 'out'], [2.4, { hip: [0, -0.02, 0], neck: [-0.3, 0, 0], head: [-0.15, 0, 0], jaw: 0.5, ears: -0.6 }], [2.8, {}]),
  soften: clip(3.6, GUARD, [0.2, { hip: [0, -0.25, -0.35], lean: [-0.08, 0, 0.08], neck: [-0.2, 0.2, 0], ears: 1 }, 'out'], [1.0, { ...LOW, ears: 0 }], [2.0, { ...LOW, hip: [0, -0.36, 0], ears: 0.2 }], [2.8, { neck: [-0.2, 0, 0], head: [0, 0, 0.1], ears: 1 }], [3.6, { neck: [-0.05, 0, 0], ears: 0.5 }]),
  lie: clip(2.6, pose({ hip: [0, -0.06, 0], neck: [-0.05, 0, 0], ears: 0.5 }), [0.8, { hip: [0, -0.35, 0.1], lean: [0.16, 0, 0], neck: [0.1, 0, 0], ears: 0.3 }], [1.6, { hip: [0, -0.7, 0], lean: [0.02, 0, 0], neck: [0.1, 0, 0], ears: 0.3 }], [2.6, REST]),
};
export type ClipName = keyof typeof CLIPS;
/** On its way to its resting place, free. */
export const FREE = pose({ hip: [0, -0.06, 0], neck: [-0.05, 0, 0], ears: 0.5 });
