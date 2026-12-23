import { around, type PropPlan } from '../../props/plan';
import type { SunPool } from '../../world/light';
import { SPRING_CHEST, SPRING_ICE } from './warmspring';

/**
 * What there is to break and find in Bellfrost. Nothing stands by the cabin: that is somebody's home.
 * Chests: one under the old wall by the bell terrace, one sealed by lanterns round the frozen lake, one by three bells on the southern loop,
 * and one tucked behind the pines in the north west.
 */
export const FINDS: PropPlan = {
  clutter: [
    [-24.6, -2.0, 1.4, 'crate barrel jar'], [-14.2, 4.2, 1.5, 'barrel crate'], [-20.6, 12.4, 1.6, 'stack jar'], [-9.4, 10.2, 1.5, 'jar jar bowl'],
    [2.6, 14.6, 1.6, 'crate barrel'], [11.6, 12.0, 1.6, 'barrel bowl jar'], [18.6, 8.4, 1.6, 'crate crate jar'], [16.8, -6.4, 1.4, 'stack barrel'],
    [21.8, 1.0, 1.5, 'jar bowl'], [30.2, 4.2, 1.6, 'crate jar'], [11.8, -12.2, 1.6, 'barrel jar'], [21.6, -11.8, 1.6, 'crate bowl jar'], [-28.6, 5.6, 1.7, 'barrel crate'],
  ],
  rubble: [],
  chests: [
    { id: 'terrace', kind: 'chest', x: 20.8, z: -6.7, ry: 0.4 },
    { id: 'lake', kind: 'chest', x: -2.0, z: 15.0, ry: 0.2, sealed: true, items: 3 },
    { id: 'bells', kind: 'coffer', x: -23.6, z: 12.4, ry: 0.5, sealed: true, best: 'magic' },
    { id: 'pines', kind: 'coffer', x: -27.0, z: -10.0, ry: 0.5, best: 'rare' },
    SPRING_CHEST,
  ],
  puzzles: [
    { kind: 'lanterns', opens: 'lake', at: [[-10.4, 5.2], [0.4, 10.6], [10.6, 6.0]], seconds: 10 },
    { kind: 'bells', opens: 'bells', at: [[-15.8, 8.6, 0.3], [-25.6, 7.6, 0.2], [-10.8, 13.4, 2.9]] },
    SPRING_ICE,
  ],
};

/** Where shrubs and straw leave the finds in view. */
export const trodden = around(FINDS);

/** First light on the finds. */
export const FIND_POOLS: SunPool[] = [[-26.8, -9.4, 2.6, 0.85], [-23.4, 12.8, 2.6, 0.9], [-2.0, 15.2, 2.4, 0.85], [-25.4, 7.8, 1.8, 0.6]];
