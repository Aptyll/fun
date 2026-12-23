// Every stance and move of the Harbourmaster. body.ts turns them into joints.
// Metres in its own axes: +x its left, +y up, +z forward, measured from the ground between its feet. Turns are [pitch forward, yaw left, roll] in radians.
import { poser } from '../keys';

export const { AT, blank, pose, clips } = poser({
  /** The whole body over its feet, and how it leans. */ hip: 3, lean: 3,
  /** Turn of the head. */ head: 3,
  /** The wheel at the end of the boom, where the chain runs out. */ tip: 3,
  /** Wrist of the pincer, how the pincer is turned, and how far it is open. */ hand: 3, claw: 3, grip: 1,
  /** Fans: 0 folded back, 1 raised and facing out. */ fans: 1,
  /** Metres it lunges during a move. */ travel: 1,
});

/** Ready to fight. */
export const GUARD = pose({ hip: [0, 0, 0], head: [0, 0, 0], tip: [-1.45, 4.05, 1.0], hand: [1.65, 1.62, 1.72], claw: [0, 0, 0], grip: 0.5 });
/** Moored: legs folded, cap pulled down over its lamps, boom laid along the deck. */
export const SLEEP = pose({ hip: [0, -0.62, 0], head: [0.42, 0, 0.06], tip: [-1.3, 2.95, 1.25], hand: [1.15, 0.72, 1.6], claw: [0.15, -0.5, 0], grip: 0 });
export const CAUGHT = pose({ hip: [0, -0.16, 0.3], lean: [0.16, 0, -0.10], head: [-0.25, 0, 0.12], tip: [-0.9, 2.9, 2.5], hand: [2.2, 2.2, 1.0], claw: [-0.6, 0.6, 0], grip: 1 });
/** Its legs gave way: down on its belly, cap askew, boom and pincer hanging. */
export const TOPPLED = pose({ hip: [0, -0.50, -0.1], lean: [0.10, 0, 0.13], head: [0.34, 0.12, 0.2], tip: [-2.0, 2.7, 1.3], hand: [2.1, 0.75, 1.3], claw: [0.3, 0.3, 0], grip: 1 });
/** Freed: settled for good, looking up, the pincer held out to wave ships off. */
export const MOORED = pose({ hip: [0, -0.55, 0], head: [-0.28, 0, 0], tip: [-1.5, 4.2, 0.7], hand: [1.9, 2.5, 1.1], claw: [-0.9, 0, 0], grip: 0.6, fans: 0.4 });

const clip = clips(GUARD);
/** Seconds into each move at which the blow lands. A throw of the anchor has two: `cast` when it lands, and `haul` when the machine has pulled itself there. */
export const BLOW = { cast: 1.2, haul: 2.55, whirl: 1.35, turn: 1.35, pinch: 0.92, stamp: 1.05, gale: 3.0, devils: 1.0, land: 1.55, burst: 1.0 };
const THROWN = { hip: [0, -0.14, 0.25], lean: [0.14, 0, 0], head: [-0.05, 0, 0], tip: [-0.8, 3.2, 2.5], hand: [1.9, 1.5, 0.9] };
const DUG = { hip: [0, -0.24, 0.15], lean: [0.12, 0, 0.03], head: [0.22, 0.1, 0], tip: [-0.7, 2.9, 2.2], hand: [1.5, 1.3, 1.9], grip: 0.9 };
const SPUN = { hip: [0, 0.10, 0], head: [-0.12, 0, 0], tip: [-0.1, 4.75, 0.25], hand: [1.9, 1.1, 1.0], grip: 0.1 };
const BRACED = { hip: [0, -0.46, 0], lean: [0.05, 0, 0], head: [0.2, 0, 0], tip: [-1.4, 3.3, 0.6], hand: [1.5, 0.8, 1.5], grip: 0, fans: 1 };
export const CLIPS = {
  cast: clip(4.3, GUARD,
    [0.45, { hip: [0, 0.02, -0.25], lean: [-0.10, 0, 0], tip: [-1.7, 4.4, -0.6], hand: [2.0, 1.6, 1.3] }], [0.96, { hip: [0, 0.02, -0.35], lean: [-0.14, 0, 0], head: [0.1, 0, 0], tip: [-1.7, 4.35, -1.0], hand: [2.0, 1.6, 1.3] }, 'out'],
    [1.12, THROWN, 'in'], [1.45, THROWN],
    // pulls itself along its own chain
    [2.2, { ...THROWN, hip: [0, -0.34, -0.2], lean: [-0.02, 0, 0] }], [2.35, { ...THROWN, hip: [0, -0.40, 0.4], lean: [0.2, 0, 0] }, 'in'], [2.6, DUG, 'out'],
    // the anchor will not come out
    [2.95, { ...DUG, lean: [0.02, 0, -0.03] }], [3.2, DUG], [3.5, { ...DUG, lean: [0.02, 0, 0.03] }], [3.7, DUG], [4.3, {}]),
  /** Holds the boom high while the anchor goes round; as long as its turns need. */
  whirl: clip(9, GUARD, [0.4, SPUN, 'out'], [9, SPUN]),
  pinch: clip(1.75, GUARD, [0.4, { hip: [0, -0.02, -0.2], lean: [-0.04, 0.12, 0], hand: [2.35, 2.3, 0.7], claw: [-0.2, 0.5, 0], grip: 1 }], [0.78, { hip: [0, -0.02, -0.25], lean: [-0.05, 0.16, 0], hand: [2.45, 2.4, 0.6], claw: [-0.2, 0.55, 0], grip: 1.1, travel: 0 }, 'out'],
    [0.92, { hip: [0, -0.18, 0.35], lean: [0.12, -0.12, 0], hand: [0.35, 1.1, 2.95], claw: [0.1, -0.1, 0], grip: 0, travel: 0.7 }, 'in'], [1.2, { hip: [0, -0.16, 0.3], lean: [0.10, -0.1, 0], hand: [0.3, 1.1, 2.85], grip: 0, travel: 0.7 }], [1.75, { travel: 0.7 }]),
  stamp: clip(1.7, GUARD, [0.4, { hip: [0, -0.30, 0], hand: [1.8, 1.9, 1.2] }], [0.88, { hip: [0, 0.34, 0], head: [0.25, 0, 0], tip: [-1.5, 4.4, 0.8], hand: [2.2, 2.6, 0.9], grip: 1 }, 'out'], [1.05, { hip: [0, -0.48, 0], head: [0.1, 0, 0], hand: [1.9, 1.0, 1.4], grip: 0 }, 'in'], [1.25, { hip: [0, -0.40, 0] }], [1.7, {}]),
  gale: clip(4.1, GUARD, [0.6, BRACED], [2.7, { ...BRACED, hip: [0, -0.52, 0] }], [3.0, { ...BRACED, hip: [0, -0.20, 0], lean: [-0.06, 0, 0], head: [-0.2, 0, 0] }, 'in'], [3.6, { ...BRACED, hip: [0, -0.24, 0], head: [-0.15, 0, 0] }], [4.1, {}]),
  devils: clip(1.9, GUARD, [0.5, { ...BRACED, hip: [0, -0.3, 0] }], [1.0, { ...BRACED, hip: [0, -0.05, 0], lean: [0, 0.3, 0] }, 'in'], [1.4, { ...BRACED, hip: [0, -0.1, 0], lean: [0, -0.3, 0] }], [1.9, {}]),
  caught: clip(5.2, GUARD, [0.14, { ...THROWN, lean: [0.3, 0, -0.1], hip: [0, -0.1, 0.6] }, 'out'], [0.6, CAUGHT], [1.2, pose({ lean: [0.02, 0, 0.08], hip: [0, -0.10, 0] }, CAUGHT)], [1.8, CAUGHT], [2.4, pose({ lean: [0.02, 0, -0.06], hip: [0, -0.12, 0.05] }, CAUGHT)], [3.0, CAUGHT], [3.8, pose({ lean: [-0.08, 0, 0], hip: [0, -0.2, -0.2] }, CAUGHT)], [4.6, pose({ lean: [-0.2, 0, 0], hip: [0, 0, -0.3], tip: [-1.4, 4.2, 0] }), 'in'], [5.2, {}]),
  toppled: clip(3.8, GUARD, [0.14, { hip: [0, 0.10, -0.4], lean: [-0.20, 0, -0.10], head: [-0.35, 0, -0.1], tip: [-1.9, 4.5, -0.3], hand: [2.5, 2.7, 0.6], grip: 1 }, 'out'], [0.42, TOPPLED, 'in'], [0.56, pose({ hip: [0, -0.42, -0.1] }, TOPPLED), 'out'], [0.75, TOPPLED], [1.4, pose({ lean: [0.06, 0, -0.08], head: [0.28, -0.2, -0.16], tip: [-1.4, 2.6, 1.5] }, TOPPLED)], [2.1, pose({ lean: [0.09, 0, 0.09], tip: [-2.0, 2.75, 1.2], grip: 0.5 }, TOPPLED)], [2.8, pose({ hip: [0, -0.42, 0], lean: [0.04, 0, -0.04], head: [0.1, 0, -0.1], grip: 0.9 }, TOPPLED)], [3.8, {}]),
  wake: clip(2.9, SLEEP, [0.3, pose({ lean: [0, 0, 0.04] }, SLEEP)], [0.5, pose({ lean: [0, 0, -0.04] }, SLEEP)], [0.7, SLEEP], [1.25, { hip: [0, 0.32, 0], head: [-0.2, 0, 0], tip: [-1.5, 4.5, 0.6], hand: [2.2, 2.7, 0.9], grip: 1 }, 'out'], [1.4, { hip: [0, 0.32, 0], head: [-0.2, 0, 0], tip: [-1.5, 4.5, 0.6], hand: [2.2, 2.7, 0.9], grip: 1 }], [1.55, { hip: [0, -0.34, 0], hand: [1.9, 1.5, 1.4], grip: 0 }, 'in'], [2.0, { grip: 1 }], [2.2, { grip: 0 }, 'in'], [2.4, { grip: 1 }], [2.9, {}]),
  // the first meeting, timed to src/boss/story/harbour.ts: ticks off its ships, looks up, holds out the empty pincer, sinks, rises
  meet: clip(24, SLEEP, [3.2, SLEEP], [3.5, pose({ hand: [1.2, 1.0, 1.6], grip: 0.6 }, SLEEP)], [3.8, pose({ hand: [1.2, 0.95, 1.6], grip: 0 }, SLEEP)], [4.3, pose({ hand: [1.2, 1.0, 1.6], grip: 0.6 }, SLEEP)], [4.6, pose({ hand: [1.2, 0.95, 1.6], grip: 0 }, SLEEP)], [6.6, SLEEP],
    [7.3, pose({ hip: [0, -0.4, 0], head: [-0.2, 0, 0], tip: [-1.4, 3.6, 1.1] }, SLEEP)], [8.2, pose({ hip: [0, -0.06, 0.15], lean: [0.1, 0, 0], head: [-0.15, 0, 0.12], tip: [-1.45, 4.0, 1.0], hand: [1.5, 2.2, 1.9], claw: [-0.4, 0, 0], grip: 0.7 }, SLEEP)],
    [10.8, pose({ hip: [0, -0.06, 0.2], lean: [0.12, 0, 0], head: [-0.15, 0, 0.16], tip: [-1.45, 4.0, 1.0], hand: [1.5, 2.25, 1.95], claw: [-0.4, 0, 0], grip: 0.7 }, SLEEP)],
    [13.6, pose({ hip: [0, -0.4, 0], lean: [0.04, 0, 0], head: [0.34, 0, 0.05], tip: [-1.4, 3.3, 1.1], hand: [1.0, 1.3, 1.9], claw: [-0.7, 0, 0], grip: 0.3 }, SLEEP)], [15.4, pose({ hip: [0, -0.4, 0], lean: [0.04, 0, 0], head: [0.3, 0.3, 0.05], tip: [-1.4, 3.3, 1.1], hand: [1.0, 1.35, 1.9], claw: [-0.7, 0, 0], grip: 0.8 }, SLEEP)],
    [17.2, pose({ hip: [0, -0.42, 0], lean: [0.05, 0, 0], head: [0.36, 0.1, 0], tip: [-1.4, 3.3, 1.1], hand: [1.0, 1.1, 1.8], claw: [-0.5, 0, 0], grip: 0 }, SLEEP)],
    [18.4, { hip: [0, 0.12, 0], head: [-0.1, 0, 0], grip: 0.8 }], [19.8, { hip: [0, 0.12, 0], head: [-0.05, 0, 0], grip: 0 }], [24, { hip: [0, 0.12, 0], head: [-0.05, 0, 0], grip: 0 }]),
  burst: clip(2.2, GUARD, [0.6, { hip: [0, -0.52, 0], head: [0.4, 0, 0], hand: [1.3, 0.9, 1.5], grip: 0 }], [1.0, { hip: [0, 0.26, 0], lean: [-0.10, 0, 0], head: [-0.35, 0, 0], tip: [-1.6, 4.6, 0.2], hand: [2.5, 2.8, 0.7], grip: 1, fans: 1 }, 'in'], [1.6, { hip: [0, 0.14, 0], lean: [-0.06, 0, 0], head: [-0.25, 0, 0], tip: [-1.6, 4.5, 0.3], hand: [2.4, 2.6, 0.8], grip: 1, fans: 1 }], [2.2, {}]),
  soften: clip(3.0, GUARD, [0.2, { hip: [0, 0, -0.35], lean: [-0.18, 0, 0.06], head: [-0.3, 0, 0], hand: [2.4, 2.6, 0.7], grip: 1 }, 'out'], [1.0, { hip: [0, -0.4, 0], lean: [0.06, 0, -0.03], head: [0.4, 0, 0], tip: [-1.4, 3.2, 1.2], hand: [1.5, 0.9, 1.6], grip: 0.2 }], [2.0, { hip: [0, -0.36, 0], head: [0.3, 0.2, 0], tip: [-1.4, 3.3, 1.2], hand: [1.5, 0.95, 1.6], grip: 0.2 }], [3.0, { hip: [0, -0.1, 0], head: [0.05, 0, 0] }]),
  settle: clip(3.4, GUARD, [1.0, { hip: [0, -0.3, 0], tip: [-1.35, 2.6, 2.1] }], [1.5, { hip: [0, -0.4, 0], tip: [-1.35, 1.95, 2.3] }], [2.2, pose({ tip: [-1.45, 3.4, 1.2], hand: [1.65, 1.6, 1.5] }, MOORED)], [3.4, MOORED]),
};
export type ClipName = keyof typeof CLIPS;
