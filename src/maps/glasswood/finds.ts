import { around, type PropPlan } from '../../props/plan';
import type { SunPool } from '../../world/light';
import { ELDER } from './plan';

/**
 * What there is to break and find under the glass trees: stores left by whoever hung the lamps.
 * Chests: one at the end of the south path, one beside the spring that light must be led to, one past the last hall sealed by bells,
 * and one in the dark beside the crown of crystal. The hall itself (ARENA in plan.ts) stays empty for its fight.
 */
export const FINDS: PropPlan = {
  dry: (x, z) => Math.hypot(x - ELDER.x, z - ELDER.z) > 6.4,
  clutter: [
    [6.6, 1.2, 1.5, 'crate barrel jar'], [8.6, 9.4, 1.4, 'jar bowl'], [0.6, 7.0, 1.5, 'barrel jar'], [-22.4, 7.0, 1.5, 'crate barrel'], [-17.6, 13.6, 1.7, 'stack jar bowl'],
    [-1.4, 17.0, 1.5, 'crate jar'], [10.4, -2.0, 1.5, 'barrel bowl'], [3.4, -13.6, 1.8, 'stack barrel jar'], [-12.3, -16.6, 1.6, 'crate jar jar'], [-18.4, -15.0, 1.7, 'barrel crate'],
    [-30.4, 6.9, 1.3, 'jar jar'], [-37.6, 7.0, 1.5, 'crate bowl'], [-39.4, -10.8, 1.5, 'barrel jar'], [-41.0, 15.6, 1.5, 'stack jar'],
    [-46.4, 13.6, 1.7, 'crate jar bowl'], [-55.4, 9.6, 1.6, 'barrel jar'], [-36.4, -3.8, 1.4, 'jar bowl'],
  ],
  rubble: [],
  chests: [
    { id: 'south', kind: 'chest', x: -7.4, z: 11.6, ry: 0.2 },
    { id: 'spring', kind: 'chest', x: -3.8, z: 5.4, ry: -0.3, sealed: true, items: 3 },
    { id: 'grotto', kind: 'coffer', x: -49.2, z: 12.6, ry: 0.2, sealed: true, best: 'magic' },
    { id: 'dark', kind: 'coffer', x: -42.0, z: -14.6, ry: -0.2, best: 'rare' },
  ],
  puzzles: [
    { kind: 'beam', opens: 'spring', from: [-18.9, -1.8], at: [[-13.4, 3.3], [-10.4, 8.6], [-5.8, 9.4]], turns: [2, 4, 3] },
    { kind: 'bells', opens: 'grotto', at: [[-51.8, 8.7, 0.3], [-38.3, 5.7, 0.2], [-39.6, -5.0, 2.8]] },
  ],
};

/** Where grass, ferns and mushrooms leave the finds in view. */
export const trodden = around(FINDS);

/** Daylight from above on the finds. */
export const FIND_POOLS: SunPool[] = [[-7.4, 12.1, 2.0, 0.8], [-4.0, 6.0, 2.0, 0.8], [-41.8, -14.0, 2.4, 0.8], [-49.2, 13.0, 2.0, 0.8]];
