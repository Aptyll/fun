// Every stance and move of the Gatewarden, as goals for its hands, hips and head. body.ts turns them into joints.
// Metres in its own axes: +x its left, +y up, +z forward, measured from between its feet.
// Turns are [pitch forward, yaw left, roll] in radians.

import { type Clip, poser } from './keys';
export { mix, type Pose, sample } from './keys';

export const { AT, blank, pose, clips } = poser({
  hip: 3, hipR: 3, waist: 3, head: 3,
  /** -1 worried, 1 stern. */ brow: 1,
  /** Furnace doors, 0 shut to 1 open. */ doors: 1,
  /** Claw, 0 open to 1 closed. */ grip: 1,
  /** Hammer hand and claw hand, with a turn at the wrist. */ handR: 3, handL: 3, wristR: 3, wristL: 3,
  /** Metres it lunges during a move. */ travel: 1,
});

/** Ready to fight. */
export const GUARD = pose({ hip: [0, -0.17, 0], waist: [0.10, -0.12, 0], head: [0.04, 0.1, 0], brow: 0.8, grip: 0.25, handR: [-2.0, 1.25, 0.75], handL: [1.75, 1.5, 1.05], wristR: [-0.25, 0, 0], wristL: [-0.5, 0, 0] });
/** At its post, lamp low, hammer resting on the road. */
export const SLEEP = pose({ hip: [0, -0.30, -0.05], waist: [0.34, 0, 0.03], head: [0.42, 0, 0.05], brow: 0.1, grip: 0.7, handR: [-1.75, 0.99, 0.75], handL: [1.7, 1.0, 0.45] });
/** Running with its shoulder down. */
export const RAM = pose({ hip: [0, -0.30, 0.2], waist: [0.62, 0.1, 0], head: [-0.35, 0, 0], brow: 1, grip: 1, handR: [-1.7, 1.9, 1.5], handL: [1.5, 1.75, 1.75], wristR: [-1.0, 0, 0], wristL: [-1.0, 0, 0] });
/** Stopped by a stone, seeing stars. */
export const DAZED = pose({ hip: [0, -0.42, -0.1], waist: [0.36, 0.1, 0.10], head: [0.25, 0.1, 0.22], brow: -0.7, doors: 1, grip: 0.1, handR: [-1.9, 1.0, 0.6], handL: [1.75, 0.95, 0.7] });
/** Down on its haunches beside the open gate, a claw to its cap. */
export const CALM = pose({ hip: [0, -0.62, -0.12], waist: [0.10, 0.05, 0], head: [0.02, 0.0, 0.10], brow: -0.9, doors: 0.45, grip: 0.8, handR: [-1.8, 0.99, 0.6], handL: [1.12, 3.18, 1.0], wristL: [-0.4, 0, 0.3] });
export const REST = pose({ handL: [1.72, 1.0, 0.7] }, CALM);

const clip = clips(GUARD);

const DOWN = { hip: [0, -0.42, 0.28], waist: [0.66, 0.16, 0], head: [-0.30, 0, 0], handR: [-0.55, 0.78, 2.3], wristR: [-0.92, 0, 0], handL: [1.7, 1.2, 0.2], travel: 1.0, brow: 1 };
/** Seconds into each move at which the blow lands. */
export const BLOW = { slam: 1.10, sweep: 0.98, toss: 1.20, stomp: 1.0, pound: 1.62, burst: 1.0 };
export const CLIPS = {
  slam: clip(3.0, GUARD,
    [0.38, { hip: [0, -0.26, -0.18], waist: [-0.2, -0.4, 0], handR: [-1.7, 3.5, -0.5], wristR: [0.2, 0, 0], handL: [1.55, 1.9, 1.2], travel: -0.15, brow: 1 }],
    [0.90, { hip: [0, -0.20, -0.22], waist: [-0.30, -0.34, 0], head: [0.15, 0.2, 0], handR: [-1.0, 4.45, -0.35], wristR: [0.35, 0, 0], handL: [1.5, 2.0, 1.25], travel: -0.2, brow: 1 }, 'out'],
    [1.02, { hip: [0, -0.26, 0.05], waist: [0.18, -0.05, 0], handR: [-0.8, 3.3, 1.75], wristR: [-0.4, 0, 0], handL: [1.65, 1.6, 0.6], travel: 0.5, brow: 1 }, 'in'],
    [1.10, DOWN, 'out'], [1.20, { ...DOWN, hip: [0, -0.36, 0.26], handR: [-0.55, 0.9, 2.28] }, 'out'], [1.32, DOWN],
    // tugging at the hammer, furnace open to the air
    [1.75, { ...DOWN, doors: 1, head: [-0.1, -0.2, 0.05], waist: [0.56, 0.05, 0.03] }], [2.05, { ...DOWN, doors: 1, waist: [0.62, 0.1, -0.02], hip: [0, -0.38, 0.12] }], [2.4, { ...DOWN, doors: 0.8, waist: [0.5, 0.05, 0.02], handR: [-0.7, 1.05, 2.05] }],
    [3.0, { travel: 1.0 }]),
  sweep: clip(1.95, GUARD,
    [0.42, { hip: [0, -0.28, 0], hipR: [0, 0.35, 0], waist: [0.12, 0.75, 0], head: [0, -0.6, 0], handL: [2.75, 1.7, -0.5], wristL: [-0.2, 0, 0], grip: 0, handR: [-1.5, 1.5, 1.2], brow: 1 }],
    [0.86, { hip: [0, -0.32, 0], hipR: [0, 0.42, 0], waist: [0.16, 0.86, 0], head: [0, -0.7, 0], handL: [2.75, 1.55, -0.95], wristL: [-0.2, 0, 0], grip: 0, handR: [-1.5, 1.5, 1.3], brow: 1 }, 'out'],
    [0.98, { hip: [0, -0.32, 0.12], hipR: [0, 0, 0], waist: [0.42, 0.1, 0], handL: [0.9, 1.0, 2.6], wristL: [-0.8, 0, 0], grip: 0, handR: [-1.9, 1.5, 0.6], brow: 1, travel: 0.8 }, 'in'],
    [1.14, { hip: [0, -0.26, 0.1], hipR: [0, -0.35, 0], waist: [0.25, -0.72, 0], head: [0, 0.5, 0], handL: [-1.2, 1.35, 2.1], wristL: [-0.6, 0, 0], grip: 0.2, handR: [-2.2, 1.6, -0.3], brow: 1, travel: 0.95 }, 'out'],
    [1.45, { hip: [0, -0.24, 0.06], hipR: [0, -0.3, 0], waist: [0.2, -0.62, 0], head: [0, 0.45, 0], handL: [-1.0, 1.4, 2.0], wristL: [-0.6, 0, 0], handR: [-2.2, 1.5, -0.2], travel: 0.95 }],
    [1.95, { travel: 0.95 }]),
  toss: clip(1.95, GUARD,
    [0.42, { hip: [0, -0.48, 0.15], waist: [0.62, -0.25, 0], head: [-0.2, 0.2, 0], handL: [1.15, 0.78, 1.95], wristL: [-0.1, 0, 0], grip: 0 }],
    [0.56, { hip: [0, -0.50, 0.15], waist: [0.62, -0.25, 0], head: [-0.2, 0.2, 0], handL: [1.15, 0.70, 1.95], wristL: [-0.1, 0, 0], grip: 0.75 }],
    [1.02, { hip: [0, -0.20, -0.2], waist: [-0.28, 0.5, 0], head: [0.1, -0.4, 0], handL: [1.7, 4.2, -0.5], wristL: [0.2, 0, 0], grip: 0.75, handR: [-1.8, 1.5, 1.2] }],
    [1.20, { hip: [0, -0.26, 0.2], waist: [0.36, -0.35, 0], handL: [1.0, 3.3, 1.9], wristL: [-0.5, 0, 0], grip: 0, handR: [-2.1, 1.3, 0.2] }, 'in'],
    [1.40, { hip: [0, -0.28, 0.2], waist: [0.44, -0.42, 0], handL: [0.5, 1.7, 2.2], wristL: [-0.7, 0, 0], grip: 0, handR: [-2.1, 1.3, 0.2] }, 'out'], [1.95, {}]),
  stomp: clip(2.0, GUARD,
    [0.40, { hip: [0, -0.42, 0], waist: [0.3, 0, 0], handR: [-1.7, 1.2, 1.0], handL: [1.6, 1.2, 1.2] }],
    [0.84, { hip: [0, 0.0, -0.05], waist: [-0.30, 0, 0], head: [0.2, 0, 0], handR: [-1.6, 4.4, 0.0], handL: [1.6, 4.3, 0.1], wristR: [0.4, 0, 0], grip: 1, doors: 0.4, brow: 1 }, 'out'],
    [1.0, { hip: [0, -0.52, 0.05], waist: [0.60, 0, 0], head: [-0.35, 0, 0], handR: [-1.35, 0.98, 1.75], handL: [1.25, 0.66, 1.8], wristR: [-0.92, 0, 0], grip: 1, doors: 0.4, brow: 1 }, 'in'],
    [1.12, { hip: [0, -0.42, 0.05], waist: [0.54, 0, 0], head: [-0.3, 0, 0], handR: [-1.35, 1.1, 1.75], handL: [1.25, 0.8, 1.8], wristR: [-0.92, 0, 0], grip: 1, doors: 0.7 }, 'out'],
    [1.5, { hip: [0, -0.46, 0.05], waist: [0.56, 0, 0], head: [-0.3, 0, 0], handR: [-1.35, 0.98, 1.75], handL: [1.25, 0.68, 1.8], wristR: [-0.92, 0, 0], grip: 1, doors: 0.7 }], [2.0, {}]),
  brace: clip(1.2, GUARD, [0.45, { hip: [0, -0.46, -0.35], waist: [0.42, 0, 0], head: [-0.3, 0, 0], handR: [-1.9, 1.2, -0.2], handL: [1.7, 1.1, 0.1], brow: 1, grip: 1 }],
    [1.1, { hip: [0, -0.54, -0.5], waist: [0.52, 0, 0], head: [-0.4, 0, 0], handR: [-1.9, 1.3, -0.6], handL: [1.7, 1.2, -0.4], brow: 1, grip: 1 }, 'out'], [1.2, RAM, 'in']),
  dazed: clip(3.1, RAM, [0.12, { hip: [0, -0.2, -0.45], waist: [-0.35, 0.1, 0], head: [0.3, 0, -0.2], handR: [-2.3, 2.6, 0.2], handL: [2.3, 2.7, 0.3], doors: 0.6, brow: -1 }, 'out'], [0.55, DAZED], [1.2, pose({ head: [0.2, -0.2, -0.2], waist: [0.40, -0.05, -0.06] }, DAZED)], [1.9, DAZED], [2.5, pose({ head: [0.1, -0.15, -0.1], doors: 0.8 }, DAZED)], [3.1, {}]),
  skid: clip(0.8, RAM, [0.2, { hip: [0, -0.4, -0.3], waist: [-0.12, 0, 0], handR: [-2.2, 1.6, 0.6], handL: [2.0, 1.7, 0.7] }, 'out'], [0.8, {}]),
  wake: clip(2.7, SLEEP, [0.55, pose({ head: [0.1, 0, -0.05], waist: [0.3, 0, 0], brow: -0.2 }, SLEEP)], [0.95, { hip: [0, -0.1, 0], waist: [-0.05, 0, 0], handR: [-1.9, 1.3, 0.8], handL: [1.7, 1.3, 0.7], brow: 0.4 }],
    [1.42, { hip: [0, -0.08, 0], waist: [-0.18, -0.2, 0], handR: [-1.9, 2.9, 0.7], handL: [1.9, 1.9, 0.9], brow: 1 }, 'out'], [1.62, { hip: [0, -0.32, 0], waist: [0.22, -0.1, -0.08], handR: [-1.85, 0.99, 1.0], handL: [1.9, 1.9, 0.9], brow: 1 }, 'in'], [2.15, { hip: [0, -0.28, 0], waist: [0.16, -0.1, -0.05], handR: [-1.85, 0.99, 1.0], brow: 1 }], [2.7, {}]),
  // the first meeting, timed to src/boss/story/gatewarden.ts: nods as it counts, looks up, reaches out, sinks, looks back at its gate, stands up
  meet: clip(24, SLEEP, [3.2, SLEEP], [3.5, pose({ head: [0.58, 0.04, 0.05] }, SLEEP)], [3.9, SLEEP], [5.0, SLEEP], [5.3, pose({ head: [0.58, -0.04, 0.04] }, SLEEP)], [5.7, SLEEP], [7.3, SLEEP],
    [8.0, pose({ head: [-0.12, 0, 0.02], waist: [0.26, 0, 0.02], brow: -0.7 }, SLEEP)], [8.7, pose({ head: [-0.1, 0, 0.12], waist: [0.26, 0, 0.02], brow: -1 }, SLEEP)],
    [10.0, pose({ hip: [0, -0.22, 0.1], waist: [0.34, -0.12, 0], head: [-0.2, 0.1, 0.12], brow: -1, grip: 0.1, handL: [1.1, 1.7, 1.9], wristL: [-0.9, 0, 0] }, SLEEP)],
    [13.6, pose({ hip: [0, -0.22, 0.1], waist: [0.36, -0.12, 0], head: [-0.2, 0.1, 0.16], brow: -1, grip: 0.1, handL: [1.1, 1.75, 1.95], wristL: [-0.9, 0, 0] }, SLEEP)],
    [15.0, pose({ hip: [0, -0.32, -0.05], waist: [0.42, 0, 0], head: [0.4, 0, 0], brow: -0.6, grip: 0.8 }, SLEEP)], [16.6, pose({ hip: [0, -0.32, -0.05], waist: [0.42, 0, 0], head: [0.42, 0, 0], brow: -0.3, grip: 0.9 }, SLEEP)],
    [18.0, pose({ hip: [0, -0.26, 0], waist: [0.2, 0.42, 0], head: [0.0, 0.7, 0], brow: -0.2, grip: 0.8 }, SLEEP)], [19.6, pose({ hip: [0, -0.26, 0], waist: [0.2, 0.42, 0], head: [0.05, 0.7, 0.03], brow: 0, grip: 0.8 }, SLEEP)],
    [20.7, pose({ hip: [0, -0.2, 0], waist: [0.16, 0, 0], head: [0.08, 0, 0], brow: 0.6, grip: 1 }, SLEEP)], [22.2, { hip: [0, -0.02, 0], waist: [-0.06, 0, 0], head: [0.12, 0, 0], handR: [-1.9, 1.3, 0.8], handL: [1.7, 1.3, 0.7], brow: 1 }], [24, { hip: [0, -0.02, 0], waist: [-0.06, 0, 0], head: [0.12, 0, 0], handR: [-1.9, 1.3, 0.8], handL: [1.7, 1.3, 0.7], brow: 1 }]),
  burst: clip(2.4, GUARD, [0.6, { hip: [0, -0.5, 0], waist: [0.5, 0, 0], head: [0.3, 0, 0], handR: [-1.2, 1.5, 1.4], handL: [1.1, 1.6, 1.4], grip: 1, brow: 1 }], [1.0, { hip: [0, 0.0, 0], waist: [-0.34, 0, 0], head: [-0.2, 0, 0], handR: [-2.7, 3.2, 0.3], handL: [2.7, 3.3, 0.3], grip: 0, doors: 1, brow: 1 }, 'in'],
    [1.85, { hip: [0, -0.05, 0], waist: [-0.28, 0, 0], head: [-0.15, 0, 0], handR: [-2.6, 3.0, 0.4], handL: [2.6, 3.1, 0.4], grip: 0, doors: 1, brow: 1 }], [2.4, {}]),
  soften: clip(3.0, GUARD, [0.25, { hip: [0, -0.3, -0.3], waist: [-0.15, 0, 0], head: [0.1, 0, 0.2], handR: [-2.2, 1.6, 0.3], handL: [2.0, 1.6, 0.4], doors: 0.6, brow: -0.6 }, 'out'], [1.1, DAZED], [1.9, pose({ doors: 1, brow: -1, head: [0.35, 0, 0.05] }, DAZED)], [3.0, REST]),
  salute: clip(0.9, REST, [0.9, CALM]),
} satisfies Record<string, Clip>;
export type ClipName = keyof typeof CLIPS;
