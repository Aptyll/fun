// Every stance and move of the Great Snuffer. body.ts turns them into joints.
// Metres in its own axes: +x its left, +y up, +z forward, measured from the ground between its feet. Turns are [pitch forward, yaw left, roll] in radians.
import { poser } from '../keys';

export const { AT, blank, pose, clips } = poser({
  /** The whole body over its feet, and how it leans. */ hip: 3, lean: 3,
  /** Turns the lamp and all it carries, arm included, on its legs. */ spin: 1,
  /** The ring the hood hangs from, turning with the lamp, and the hood's own tilt. Its rim hangs 1.75 below. */ hand: 3, hood: 3,
  /** Shutters, 0 closed to 1 flat like petals. */ open: 1,
  /** Horn, 0 at rest to 1 wide and drawing, and how far it lifts. */ horn: 1, lift: 1,
  /** Metres it lunges during a move. */ travel: 1,
});

/** Ready to fight. */
export const GUARD = pose({ hip: [0, -0.10, 0], lean: [0.03, 0, 0], hand: [-1.55, 3.55, 1.75], hood: [0.1, 0, 0.1], open: 0.16 });
/** Its own hood pulled down over its light. */
export const SLEEP = pose({ hip: [0, -0.46, 0], hand: [0, 5.66, 0], open: 0 });
const LIFTED = { hip: [0, -0.02, 0], lean: [-0.06, 0, 0], hand: [-0.2, 6.75, 0.2], open: 0 };
/** Blinking at the light of three lamps. */
export const DAZED = pose({ hip: [0, -0.36, -0.1], lean: [0.05, 0, 0.09], hand: [-2.5, 2.5, 1.1], hood: [0.2, 0, -0.35], open: 1, lift: -0.3 });
/** A lamp again: legs folded, shutters down, the hood set aside. */
export const LAMP = pose({ hip: [0, -0.55, 0], hand: [-3.05, 1.77, 0.75], open: 1, lift: -0.45 });

const clip = clips(GUARD);
const DOWN = { hip: [0, -0.30, 0.35], lean: [0.16, 0, 0], hand: [-0.45, 1.78, 3.75], hood: [0, 0, 0], open: 0.3, travel: 0.6 };
/** Seconds into each move at which the blow lands. */
export const BLOW = { snuff: 1.12, sweep: 1.02, glare: 1.15, volley: 1.3, draw: 2.45, hush: 1.5, land: 1.62, burst: 1.0 };
export const CLIPS = {
  snuff: clip(3.0, GUARD,
    [0.45, { hip: [0, -0.02, -0.15], lean: [-0.10, 0, 0], hand: [-1.0, 5.6, 0.9], hood: [-0.2, 0, 0], open: 0.1 }],
    [0.96, { hip: [0, 0.02, -0.15], lean: [-0.12, 0, 0], hand: [-0.6, 5.75, 2.1], hood: [-0.25, 0, 0], open: 0.1, travel: 0 }, 'out'],
    [1.12, DOWN, 'in'], [1.24, { ...DOWN, hand: [-0.45, 1.92, 3.75], hood: [0.05, 0, 0.05], open: 0.6 }, 'out'], [1.36, { ...DOWN, open: 0.8 }],
    // the rim has bitten into the floor
    [1.75, { ...DOWN, lean: [0.08, 0, 0.05], open: 0.8 }], [2.05, { ...DOWN, lean: [0.13, 0, -0.04], open: 0.8 }], [2.35, { ...DOWN, lean: [0.02, 0, 0.02], hand: [-0.5, 2.2, 3.6], open: 0.6 }], [3.0, { travel: 0.6 }]),
  sweep: clip(2.0, GUARD,
    [0.45, { hip: [0, -0.18, 0], spin: -1.35, hand: [-1.9, 2.75, 2.7], hood: [-0.3, 0, 0.5] }],
    [0.90, { hip: [0, -0.24, -0.05], lean: [0, 0, 0.05], spin: -1.62, hand: [-1.9, 2.6, 2.7], hood: [-0.3, 0, 0.75] }, 'out'],
    [1.02, { hip: [0, -0.26, 0.1], spin: 0, hand: [-1.3, 2.1, 3.4], hood: [-0.35, 0, 1.0] }, 'in'],
    [1.18, { hip: [0, -0.24, 0.05], lean: [0, 0, -0.06], spin: 1.7, hand: [-1.3, 2.3, 3.3], hood: [-0.35, 0, 0.9] }, 'out'],
    [1.45, { hip: [0, -0.2, 0], spin: 1.75, hand: [-1.4, 2.7, 2.9], hood: [-0.1, 0, 0.3], open: 0.5 }], [2.0, {}]),
  /** Holds itself tall while beams leave it; as long as its volleys need. */
  glare: clip(9, GUARD, [0.5, { hip: [0, -0.3, 0], hand: [-1.9, 4.5, -0.2], open: 0 }], [1.05, { hip: [0, -0.34, 0], hand: [-1.9, 4.6, -0.3], open: 0.05 }], [1.15, { hip: [0, 0.06, 0], hand: [-2.0, 5.0, -0.3], open: 0.55 }, 'in'], [9, { hip: [0, 0.06, 0], hand: [-2.0, 5.0, -0.3], open: 0.55 }]),
  sparks: clip(2.6, GUARD, [0.4, { hip: [0, -0.4, 0], hand: [-2.2, 3.0, 0.8], open: 0 }], [0.6, { hip: [0, 0.02, 0], lean: [-0.1, 0, 0], hand: [-2.2, 3.6, 0.6], open: 0.5 }, 'out'], [2.1, { hip: [0, -0.02, 0], lean: [-0.08, 0, 0], hand: [-2.2, 3.4, 0.6], open: 0.5 }], [2.6, {}]),
  draw: clip(3.3, GUARD,
    [0.5, { hip: [0, -0.28, 0.1], lean: [0.12, 0, 0], hand: [-2.4, 3.7, -0.6], horn: 0.7, lift: 0.1, open: 0.7 }],
    [2.2, { hip: [0, -0.42, 0.15], lean: [0.17, 0, 0], hand: [-2.5, 3.9, -0.8], horn: 1, lift: 0.15, open: 1 }],
    [2.45, { hip: [0, 0.04, -0.05], lean: [-0.12, 0, 0], hand: [-2.2, 4.4, -0.2], horn: 0.1, lift: 0.3, open: 0.4 }, 'in'], [2.7, { hip: [0, -0.02, 0], hand: [-2.0, 4.0, 0.2], horn: 0, open: 0.8 }], [3.3, {}]),
  hush: clip(2.3, GUARD, [0.5, { hip: [0, -0.3, 0], lean: [-0.05, 0, 0], hand: [-1.8, 4.6, 0.2], horn: 0.8, lift: 0.5, open: 0.3 }], [1.4, { hip: [0, -0.05, 0], lean: [-0.13, 0, 0], hand: [-0.9, 6.2, 0.4], horn: 1, lift: 0.55, open: 0.3 }], [1.58, { hip: [0, -0.35, 0], hand: [-1.2, 4.8, 1.0], open: 0 }, 'in'], [2.3, { open: 0 }]),
  dazed: clip(5.6, GUARD, [0.16, { hip: [0, -0.05, -0.35], lean: [-0.20, 0, -0.05], hand: [-2.6, 4.4, 0.3], open: 0.9 }, 'out'], [0.7, DAZED], [1.6, pose({ lean: [0.02, 0, -0.08], hood: [0.1, 0, 0.25] }, DAZED)], [2.6, pose({ lean: [0.08, 0, 0.07] }, DAZED)], [3.6, pose({ lean: [0.02, 0, -0.06], hood: [0.1, 0, 0.2] }, DAZED)], [4.8, DAZED], [5.6, {}]),
  wake: clip(3.0, SLEEP, [0.35, pose({ lean: [0, 0, 0.03] }, SLEEP)], [0.55, pose({ lean: [0, 0, -0.03] }, SLEEP)], [0.8, SLEEP], [1.25, LIFTED, 'out'], [1.45, LIFTED], [1.62, { hip: [0, -0.42, 0], hand: [-1.5, 3.0, 1.9], open: 0.9 }, 'in'], [2.2, { hip: [0, -0.2, 0], open: 0.8 }], [3.0, {}]),
  // the first meeting, timed to src/boss/story/snuffer.ts: lifts its hood a crack, leans to look, grows tall as Tallow boasts, bends down to ask
  meet: clip(30, SLEEP, [6.6, SLEEP], [6.8, pose({ lean: [0, 0, 0.03] }, SLEEP)], [7.0, SLEEP],
    [7.9, pose({ hip: [0, -0.42, 0], hand: [0, 6.1, -0.1], hood: [-0.12, 0, 0], open: 0.08 }, SLEEP)], [9.0, pose({ hip: [0, -0.42, 0], lean: [0.1, 0, 0.04], hand: [-0.1, 6.2, -0.15], hood: [-0.2, 0, 0.05], open: 0.14 }, SLEEP)],
    [13.4, pose({ hip: [0, -0.44, 0], lean: [0.1, 0, -0.03], hand: [-0.1, 6.1, -0.15], hood: [-0.14, 0, -0.03], open: 0.1 }, SLEEP)], [17.0, pose({ hip: [0, -0.46, 0], lean: [0.02, 0, 0], hand: [0, 5.85, 0], open: 0.05 }, SLEEP)],
    [18.4, pose({ hip: [0, -0.12, 0], lean: [-0.05, 0, 0], hand: [-0.9, 6.3, 0.2], hood: [0, 0, 0.12], open: 0.55 }, SLEEP)], [21.2, pose({ hip: [0, -0.1, 0], lean: [-0.06, 0, 0], hand: [-1.0, 6.35, 0.2], hood: [0, 0, 0.15], open: 0.6 }, SLEEP)],
    [22.4, pose({ hip: [0, -0.34, 0.2], lean: [0.17, 0, 0], hand: [-1.7, 4.6, 0.9], hood: [0.1, 0, 0.1], open: 0.3 }, SLEEP)], [26.2, pose({ hip: [0, -0.34, 0.2], lean: [0.17, 0, 0.02], hand: [-1.7, 4.6, 0.9], hood: [0.1, 0, 0.1], open: 0.25 }, SLEEP)],
    [27.6, pose({ hip: [0, -0.1, 0], lean: [-0.06, 0, 0], hand: [-0.8, 6.0, 0.4], open: 0 }, SLEEP)], [30, LIFTED]),
  burst: clip(2.3, GUARD, [0.6, { hip: [0, -0.5, 0], lean: [0.05, 0, 0], hand: [-1.7, 3.0, 1.0], open: 0 }], [1.0, { hip: [0, 0.08, 0], lean: [-0.12, 0, 0], hand: [-2.4, 5.2, 0], open: 1 }, 'in'], [1.7, { hip: [0, 0.02, 0], lean: [-0.08, 0, 0], hand: [-2.4, 4.9, 0.1], open: 0.9 }], [2.3, {}]),
  soften: clip(3.4, GUARD, [0.2, { hip: [0, -0.05, -0.3], lean: [-0.18, 0, 0.06], hand: [-2.6, 4.2, 0.4], open: 0.9 }, 'out'], [1.1, DAZED], [2.2, pose({ lean: [0.1, 0, -0.04] }, DAZED)], [3.4, pose({ hip: [0, -0.12, 0], lean: [0, 0, 0], hand: [-1.7, 3.4, 1.2], hood: [0, 0, 0], open: 0.5 })]),
  settle: clip(3.6, pose({ hip: [0, -0.12, 0], hand: [-1.7, 3.4, 1.2], open: 0.5 }), [1.1, pose({ hip: [0, -0.2, 0], hand: [-3.0, 3.0, 0.75], open: 0.4 })], [1.9, pose({ hip: [0, -0.24, 0], hand: [-3.05, 1.77, 0.75], open: 0.4 })], [2.5, pose({ hip: [0, -0.55, 0], open: 0.4 }, LAMP)], [3.6, LAMP]),
};
export type ClipName = keyof typeof CLIPS;
/** Between the end of its last move and its place as a lamp. */
export const WALKING = pose({ hip: [0, -0.12, 0], hand: [-1.7, 3.4, 1.2], open: 0.5 });
