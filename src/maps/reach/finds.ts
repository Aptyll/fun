import { around, type PropPlan } from '../../props/plan';
import type { SunPool } from '../../world/light';
import { poolDepth } from './plan';

/**
 * What there is to break and find in the dunes: cargo that fell wide when the ship came down.
 * Nothing stands at the camp itself, because people live there.
 * Chests: one in the open sand south of the camp, one past the small arch at the end of the side road,
 * one on the pool's far shore that opens for whoever keeps up with the whirlwind, and one under the hoodoos sealed by bells.
 */
export const FINDS: PropPlan = {
  dry: (x, z) => poolDepth(x, z) < -0.12,
  clutter: [
    [10.4, -3.4, 1.4, 'crate barrel'], [-0.6, -4.6, 1.6, 'crate jar'], [-4.0, -11.4, 1.7, 'stack barrel'], [1.0, 15.4, 1.7, 'barrel jar jar'], [-7.6, 17.0, 1.5, 'crate bowl'],
    [-14.6, 9.6, 1.3, 'jar jar'], [-20.4, 17.0, 1.6, 'crate barrel'], [-20.6, -22.6, 1.5, 'crate jar'], [-24.6, -19.4, 1.4, 'barrel bowl'], [-9.2, -16.6, 1.4, 'jar'],
    [-35.8, -9.2, 1.6, 'stack crate'], [-34.0, -19.6, 1.7, 'barrel jar'], [-41.6, -1.6, 1.6, 'crate jar bowl'], [-36.4, 19.4, 1.5, 'barrel jar'], [-54.0, -17.0, 1.6, 'stack jar'],
    [-46.0, -8.2, 1.3, 'jar bowl'], [-58.4, -7.6, 1.4, 'crate barrel'], [-57.6, 3.6, 1.6, 'barrel jar'], [-44.6, 6.8, 1.2, 'jar jar bowl'],
  ],
  rubble: [],
  chests: [
    { id: 'dunes', kind: 'chest', x: -24.4, z: 15.0, ry: 0.25 },
    { id: 'arch', kind: 'coffer', x: -10.6, z: -19.6, ry: -0.4, best: 'rare' },
    { id: 'pool', kind: 'chest', x: -45.0, z: 20.2, ry: 0.15, sealed: true, items: 3 },
    { id: 'hoodoos', kind: 'coffer', x: -43.6, z: -17.2, ry: 0.1, sealed: true, best: 'magic' },
  ],
  puzzles: [
    { kind: 'whirl', opens: 'pool', at: [[-43.4, 4.4], [-49.0, 5.4], [-54.2, 8.0], [-55.8, 11.4], [-55.8, 14.0], [-54.3, 17.2], [-52.8, 19.2], [-50.4, 20.0], [-47.6, 20.8], [-45.0, 21.5]] },
    { kind: 'bells', opens: 'hoodoos', at: [[-52.8, -14.8, 0.4], [-41.6, -13.0, 0.1], [-36.8, -19.4, -0.4]] },
  ],
};

/** Where grass and agaves leave the finds in view. */
export const trodden = around(FINDS);

/** Sunlight on the finds. */
export const FIND_POOLS: SunPool[] = [[-24.4, 15.6, 2.4, 0.9], [-10.8, -19.0, 2.4, 0.9], [-45.0, 20.6, 2.6, 0.9]];
