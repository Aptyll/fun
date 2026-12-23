// Every stance and move of the Thirsty Heron. body.ts turns them into joints.
// Metres in its own axes: +x its left, +y up, +z forward, measured from the ground between its feet. Turns are [pitch forward, yaw left, roll] in radians.
import { poser } from '../keys';

export const { AT, blank, pose, clips } = poser({
  /** The body over its feet, and how it leans. */ hip: 3, lean: 3,
  /** Where the neck carries the head, and which way the head looks. */ head: 3, face: 3,
  /** Bill, 0 shut to 1 wide. */ jaw: 1,
  /** Plumes on the head, 0 flat to 1 raised. */ crest: 1,
  /** Wings: 0 folded to 1 spread; then raised (radians) and swept forward (radians). */ wing: 1, beat: 1, sweep: 1,
  tail: 1,
  /** Metres off the ground, and legs from 0 standing to 1 trailing behind. */ lift: 1, tuck: 1,
  /** One leg drawn up, as a heron sleeps. */ perch: 1,
  /** Metres it lunges during a move. */ travel: 1,
});

/** Ready to strike: neck drawn back in an S. */
export const GUARD = pose({ head: [0, 5.05, 1.45], face: [0.14, 0, 0], crest: 0.45, wing: 0.05 });
/** Asleep on one leg with its bill on its breast. */
export const SLEEP = pose({ hip: [0.12, -0.02, 0], lean: [-0.05, 0, 0.03], head: [0, 4.55, 0.85], face: [0.62, 0, 0], perch: 1, tail: -0.2 });
/** Bill stuck fast in a millstone. */
export const WEDGED = pose({ hip: [0, -0.35, 0.2], lean: [0.42, 0, 0], head: [0, 1.62, 2.35], face: [1.32, 0, 0], crest: 1, wing: 0.55, beat: 0.35, tail: 0.6, travel: 0 });
const DRINKING = pose({ hip: [0, -0.42, 0.1], lean: [0.30, 0, 0], head: [0, 1.36, 2.5], face: [0.95, 0, 0], jaw: 0.35, wing: 0.12, tail: 0.35 });
const CHOKED = pose({ hip: [0, -0.3, -0.15], lean: [-0.10, 0, 0.05], head: [-0.2, 4.2, 1.7], face: [-0.25, 0.2, 0.15], jaw: 0.9, crest: 1, wing: 0.45, beat: -0.35, tail: -0.3 });
const REARED = { hip: [0, 0.03, -0.35], lean: [-0.24, 0, 0], head: [0, 5.35, 0.15], face: [-0.1, 0, 0], crest: 1 };
/** In the air, coming down bill first. */
const STOOP = pose({ lean: [0.75, 0, 0], head: [0, 2.7, 2.9], face: [1.05, 0, 0], crest: 0.2, wing: 0.8, beat: 0.85, sweep: -0.5, tail: 0.2, tuck: 1, lift: 0 });
/** Its place for good: neck in a high arch, bill open over the pool. */
export const FOUNT = pose({ hip: [0, 0, 0], lean: [-0.06, 0, 0], head: [0, 5.35, 1.75], face: [0.42, 0, 0], jaw: 0.6, crest: 0.6, wing: 0.1, tail: 0.1 });

const clip = clips(GUARD);
/** Seconds into each move at which the blow lands. */
export const BLOW = { stab: 0.86, beat: 1.05, jet: 1.0, up: 0.75, pour: 0.7, surge: 0, drink: 0.8, land: 1.55, burst: 1.0 };
export const CLIPS = {
  stab: clip(1.36, GUARD,
    [0.40, { ...REARED, hip: [0, -0.12, -0.30], head: [0, 4.75, 0.55], face: [0.22, 0, 0] }], [0.78, { ...REARED, hip: [0, -0.16, -0.38], head: [0, 4.7, 0.35], face: [0.28, 0, 0], jaw: 0.15, travel: 0 }, 'out'],
    [0.86, { hip: [0, -0.30, 0.35], lean: [0.34, 0, 0], head: [0, 1.55, 3.35], face: [0.62, 0, 0], crest: 0, wing: 0.25, travel: 0.7 }, 'in'], [1.00, { hip: [0, -0.28, 0.32], lean: [0.32, 0, 0], head: [0, 1.62, 3.3], face: [0.6, 0, 0], wing: 0.2, travel: 0.7 }], [1.36, { travel: 0.6 }]),
  beat: clip(1.95, GUARD,
    [0.45, { hip: [0, -0.1, -0.1], lean: [-0.18, 0, 0], head: [0, 5.2, 0.9], wing: 0.8, beat: 0.5, sweep: -0.5, crest: 1 }], [0.92, { hip: [0, 0.05, -0.2], lean: [-0.30, 0, 0], head: [0, 5.35, 0.6], face: [0, 0, 0], jaw: 0.5, wing: 1, beat: 1.0, sweep: -0.6, crest: 1 }, 'out'],
    [1.08, { hip: [0, -0.1, 0.1], lean: [0.12, 0, 0], head: [0, 4.6, 1.8], face: [0.3, 0, 0], jaw: 0.7, wing: 1, beat: -0.45, sweep: 0.85, travel: -0.5 }, 'in'], [1.35, { hip: [0, 0.1, 0], wing: 0.9, beat: 0.1, sweep: 0.3, travel: -2.4 }, 'out'], [1.95, { travel: -2.6 }]),
  /** Holds its aim while the jet sweeps; the fight turns the head. */
  jet: clip(9, GUARD, [0.45, { ...REARED, hip: [0, -0.1, -0.2], jaw: 0 }], [0.92, { ...REARED, hip: [0, -0.15, -0.3], face: [-0.2, 0, 0], jaw: 0.1, wing: 0.3 }], [1.0, { hip: [0, -0.1, 0.1], lean: [0.12, 0, 0], head: [0, 4.15, 2.1], face: [0.42, 0, 0], jaw: 0.75, crest: 0.2, wing: 0.4, beat: 0.2 }, 'in'], [9, { hip: [0, -0.1, 0.1], lean: [0.12, 0, 0], head: [0, 4.15, 2.1], face: [0.42, 0, 0], jaw: 0.75, crest: 0.2, wing: 0.4, beat: 0.2 }]),
  jetEnd: clip(0.55, GUARD, [0.55, {}]),
  /** Up and out of sight. */
  up: clip(1.35, GUARD, [0.42, { hip: [0, -0.75, 0], lean: [0.1, 0, 0], head: [0, 4.0, 1.4], wing: 1, beat: 1.0, sweep: -0.1 }], [0.72, { hip: [0, -0.8, 0], lean: [0, 0, 0], head: [0, 4.0, 1.5], wing: 1, beat: 1.15 }],
    [0.92, { lean: [-0.1, 0, 0], head: [0, 5.3, 1.6], face: [-0.3, 0, 0], wing: 1, beat: -0.8, lift: 2.4, tuck: 0.6 }, 'out'], [1.10, { head: [0, 5.2, 1.6], wing: 1, beat: 0.8, lift: 7, tuck: 1 }], [1.35, { head: [0, 5.2, 1.8], wing: 1, beat: -0.6, lift: 17, tuck: 1 }, 'in']),
  /** Down onto the spot in 0.3 seconds. Then it either sticks or splashes. */
  down: clip(0.30, pose({ lift: 17 }, STOOP), [0.30, STOOP, 'in']),
  splash: clip(1.5, STOOP, [0.10, { hip: [0, -0.75, 0.1], lean: [0.45, 0, 0], head: [0, 1.7, 2.5], face: [1.1, 0, 0], wing: 0.9, beat: 0.5 }, 'out'], [0.45, { hip: [0, -0.6, 0], lean: [0.35, 0, 0], head: [0, 2.1, 2.4], face: [0.9, 0, 0], wing: 0.6, beat: 0.1 }], [1.5, {}]),
  stuck: clip(6, STOOP, [0.10, WEDGED, 'out'], [0.7, pose({ hip: [0, -0.2, -0.35], lean: [0.3, 0, 0.08], wing: 0.9, beat: 0.8 }, WEDGED)], [0.85, WEDGED], [1.5, pose({ hip: [0, -0.2, -0.4], lean: [0.28, 0, -0.1], wing: 0.9, beat: -0.2 }, WEDGED)], [1.65, WEDGED], [2.4, pose({ hip: [0, -0.25, -0.35], lean: [0.3, 0, 0.1], wing: 0.8, beat: 0.7 }, WEDGED)], [2.55, WEDGED],
    [3.4, pose({ hip: [0, -0.15, -0.45], lean: [0.25, 0, 0], wing: 1, beat: 0.9 }, WEDGED)], [3.9, pose({ hip: [0, -0.2, -0.5], lean: [0.22, 0, 0], wing: 1, beat: -0.3 }, WEDGED)], [4.1, { hip: [0, 0, -0.4], lean: [-0.2, 0, 0], head: [0, 5.2, 0.6], face: [-0.2, 0, 0], jaw: 0.4, wing: 0.7, beat: 0.3 }, 'in'], [6, {}]),
  /** Tips up like a can and lets it run. */
  pour: clip(3.5, GUARD, [0.6, { ...REARED, jaw: 0.1, wing: 0.4 }], [0.95, { hip: [0, -0.05, 0.1], lean: [0.32, 0, 0], head: [0, 4.0, 2.3], face: [0.75, 0, 0], jaw: 1, wing: 0.6, beat: 0.4, tail: 0.6 }], [2.7, { hip: [0, -0.05, 0.15], lean: [0.36, 0, 0], head: [0, 3.9, 2.35], face: [0.8, 0, 0], jaw: 1, wing: 0.7, beat: 0.5, tail: 0.7 }], [3.5, {}]),
  /** One foot raised over the water; the fight sets how long. It comes down at the end. */
  surge: clip(3.2, GUARD, [0.5, { ...REARED, perch: 1, wing: 0.7, beat: 0.5 }], [2.0, { ...REARED, head: [0, 5.5, 0.2], perch: 1.15, wing: 1, beat: 1.0 }], [2.2, { hip: [0, -0.4, 0.1], lean: [0.2, 0, 0], head: [0, 3.7, 2.0], face: [0.4, 0, 0], perch: 0, wing: 1, beat: -0.5, sweep: 0.3 }, 'in'], [2.5, { hip: [0, -0.35, 0.1], lean: [0.15, 0, 0], head: [0, 4.0, 1.9], wing: 0.8, beat: -0.2 }], [3.2, {}]),
  drink: clip(7, GUARD, [0.4, { ...REARED }], [0.8, DRINKING], [1.6, pose({ hip: [0, -0.36, 0.1] }, DRINKING)], [2.4, DRINKING], [3.2, pose({ hip: [0, -0.36, 0.1] }, DRINKING)], [4.0, DRINKING], [4.8, pose({ hip: [0, -0.36, 0.1] }, DRINKING)], [5.6, DRINKING], [6.2, { ...REARED, jaw: 0.2 }], [7, {}]),
  choke: clip(4.2, DRINKING, [0.16, CHOKED, 'out'], [0.7, pose({ head: [0.3, 3.4, 2.1], face: [0.5, -0.2, -0.1], lean: [0.15, 0, -0.05] }, CHOKED)], [1.1, CHOKED, 'out'], [1.7, pose({ head: [0.25, 3.5, 2.1], face: [0.45, -0.2, -0.1], lean: [0.12, 0, -0.06] }, CHOKED)], [2.2, pose({ head: [-0.1, 4.0, 1.7] }, CHOKED), 'out'], [3.0, pose({ head: [0.1, 3.6, 1.9], face: [0.3, 0, 0], jaw: 0.4 }, CHOKED)], [4.2, {}]),
  wake: clip(2.9, SLEEP, [0.5, pose({ head: [0, 4.7, 0.9], face: [0.3, 0.5, 0] }, SLEEP)], [0.9, pose({ head: [0, 4.7, 0.9], face: [0.3, -0.4, 0], perch: 0.6 }, SLEEP)], [1.35, { ...REARED, wing: 1, beat: 0.9, perch: 0 }, 'out'], [1.55, { hip: [0, -0.25, 0.1], head: [0, 4.6, 1.9], face: [0.2, 0, 0], jaw: 1, crest: 1, wing: 1, beat: -0.4, sweep: 0.3 }, 'in'], [2.1, { head: [0, 5.0, 1.7], jaw: 0.8, crest: 1, wing: 0.9, beat: 0.2 }], [2.9, {}]),
  // the first meeting, timed to src/boss/story/heron.ts: sips in its sleep, one eye open, comes close, looks at the gardens, rears up
  meet: clip(24, SLEEP, [3.0, SLEEP], [3.5, pose({ head: [0, 4.4, 0.95], face: [0.75, 0, 0], jaw: 0.15 }, SLEEP)], [4.0, SLEEP], [6.2, SLEEP], [6.7, pose({ head: [0, 4.75, 0.9], face: [0.3, 0.45, 0] }, SLEEP)], [7.3, pose({ head: [0, 4.75, 0.9], face: [0.3, 0.4, 0] }, SLEEP)],
    [8.3, { hip: [0, -0.15, 0.1], lean: [0.16, 0, 0], head: [0.1, 4.1, 2.2], face: [0.3, 0, 0.25], jaw: 0.25, crest: 0.6 }], [9.3, { hip: [0, -0.15, 0.1], lean: [0.16, 0, 0], head: [-0.1, 4.05, 2.25], face: [0.3, 0, -0.22], jaw: 0.1, crest: 0.6 }], [11, { hip: [0, -0.15, 0.1], lean: [0.16, 0, 0], head: [0, 4.1, 2.2], face: [0.3, 0, 0.1], jaw: 0.2, crest: 0.5 }],
    [13.4, { head: [0.5, 5.0, 1.2], face: [0.1, 0.8, 0], jaw: 0.1, crest: 0.2 }], [15.2, { head: [0.5, 5.0, 1.2], face: [0.15, 0.9, 0], jaw: 0.2, crest: 0.1 }], [17.4, { hip: [0, -0.1, 0], head: [0, 4.3, 1.3], face: [0.6, 0, 0], crest: 0 }],
    [18.6, { ...REARED, jaw: 0.3, wing: 0.3 }], [20.2, { ...REARED, jaw: 0.1, wing: 0.5, beat: 0.3 }], [24, { ...REARED, wing: 0.5, beat: 0.3 }]),
  burst: clip(2.1, GUARD, [0.6, { hip: [0, -0.45, 0], lean: [0.1, 0, 0], head: [0, 3.6, 1.2], face: [0.6, 0, 0], wing: 0.2 }], [1.0, { hip: [0, 0.05, -0.1], lean: [-0.25, 0, 0], head: [0, 5.6, 0.7], face: [-0.5, 0, 0], jaw: 1, crest: 1, wing: 1, beat: 0.7 }, 'in'], [1.6, { lean: [-0.2, 0, 0], head: [0, 5.5, 0.8], face: [-0.3, 0, 0], jaw: 0.7, crest: 1, wing: 0.9, beat: 0.3 }], [2.1, {}]),
  soften: clip(3.0, GUARD, [0.2, CHOKED, 'out'], [1.0, pose({ hip: [0, -0.5, 0], lean: [0.1, 0, 0], head: [0, 2.7, 1.9], face: [0.7, 0, 0], jaw: 0.5, crest: 0, wing: 0.6, beat: -0.5 })], [2.0, pose({ hip: [0, -0.45, 0], lean: [0.08, 0, 0], head: [0, 2.9, 1.9], face: [0.5, 0, 0], wing: 0.3, beat: -0.4 })], [3.0, { hip: [0, -0.05, 0], head: [0, 4.9, 1.5], face: [0.1, 0, 0], crest: 0.2, wing: 0.05 }]),
  settle: clip(3.0, GUARD, [0.7, pose({ hip: [0, -0.1, 0], head: [0, 4.4, 1.2], face: [0.5, 0, 0], crest: 0.2, wing: 0.3 })], [1.5, pose({ head: [0, 5.6, 0.9], face: [-0.35, 0, 0], jaw: 0.1, crest: 1, wing: 1, beat: 0.5 })], [2.2, pose({ jaw: 1, wing: 0.7, beat: 0.2 }, FOUNT)], [3.0, FOUNT]),
};
export type ClipName = keyof typeof CLIPS;
