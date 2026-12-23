import { around, type PropPlan } from '../../props/plan';
import type { SunPool } from '../../world/light';
import { ELDER } from './plan';

/**
 * What there is to break and find under the glass trees: stores left by whoever hung the lamps.
 * Chests: one at the end of the south path, one beside the spring sealed by lanterns, one in the far grotto sealed by bells,
 * and one in the dark behind the northern trees of that grotto.
 */
export const FINDS: PropPlan = {
  dry: (x, z) => Math.hypot(x - ELDER.x, z - ELDER.z) > 6.4,
  clutter: [
    [6.6, 1.2, 1.5, 'crate barrel jar'], [8.6, 9.4, 1.4, 'jar bowl'], [0.6, 7.0, 1.5, 'barrel jar'], [-22.4, 7.0, 1.5, 'crate barrel'], [-17.6, 13.6, 1.7, 'stack jar bowl'],
    [-1.4, 17.0, 1.5, 'crate jar'], [10.4, -2.0, 1.5, 'barrel bowl'], [3.4, -13.6, 1.8, 'stack barrel jar'], [-12.3, -16.6, 1.6, 'crate jar jar'], [-18.4, -15.0, 1.7, 'barrel crate'],
    [-30.4, 6.9, 1.3, 'jar jar'], [-37.6, 7.0, 1.5, 'crate bowl'], [-42.0, -12.0, 1.7, 'barrel jar'], [-52.0, -12.6, 1.7, 'stack jar'], [-58.0, -7.0, 1.7, 'crate barrel'],
    [-46.4, 13.6, 1.7, 'crate jar bowl'], [-55.4, 9.6, 1.6, 'barrel jar'], [-48.6, 3.8, 1.4, 'jar bowl'],
  ],
  rubble: [],
  chests: [
    { id: 'south', kind: 'chest', x: -7.4, z: 11.6, ry: 0.2 },
    { id: 'spring', kind: 'chest', x: -3.8, z: 5.4, ry: -0.3, sealed: true, items: 3 },
    { id: 'grotto', kind: 'coffer', x: -50.4, z: -5.2, ry: 0.2, sealed: true, best: 'magic' },
    { id: 'dark', kind: 'coffer', x: -42.0, z: -14.6, ry: -0.2, best: 'rare' },
  ],
  puzzles: [
    { kind: 'lanterns', opens: 'spring', at: [[1.6, -5.4], [-12.6, -13.6], [-10.6, 4.2]], seconds: 10 },
    { kind: 'bells', opens: 'grotto', at: [[-52.8, 6.6, 0.3], [-43.6, 4.6, 0.2], [-41.0, -4.4, 2.8]] },
  ],
};

/** Where grass, ferns and mushrooms leave the finds in view. */
export const trodden = around(FINDS);

/** Daylight from above on the finds. */
export const FIND_POOLS: SunPool[] = [[-7.4, 12.1, 2.0, 0.8], [-4.0, 6.0, 2.0, 0.8], [-41.8, -14.0, 2.4, 0.8]];
