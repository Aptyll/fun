import type { WildlifePlan } from '../../wildlife';
import { LEDGE_LIFE } from './ledge';

/**
 * Doves on the road, bluebirds in the grass, butterflies in the sun, a fox and rabbits at the tree line, two shy deer in the far west,
 * fireflies in the deep shade. Spots sit in front of the trees as the camera sees them, never under a crown,
 * and beside the paving where the grass is short enough to see them.
 */
export const WILDLIFE: WildlifePlan = {
  flocks: [
    { kind: 'dove', n: 7, spots: [[-6.2, 1.8], [-19.6, 5.4], [-36.5, 3.6], [-50.4, 7.4]], r: 1.5 },
    { kind: 'bluebird', n: 5, spots: [[-0.4, -3.8], [-3.4, 14.8], [-18.6, 2], [-29.2, -4.2]], r: 1.2 },
  ],
  beasts: [
    { kind: 'fox', haunts: [[-9.6, 0.4], [-19, 1.4], [-29, -4.6], [-24, -14], [-11.4, 17.2]] },
    { kind: 'deer', n: 2, haunts: [[-46, -3.5], [-41, -1], [-38, -5.4]] },
    { kind: 'rabbit', n: 4, haunts: [[-3, 13.6], [-19.2, 11.4], [-43.2, 4.6], [-1.6, -3.4], [-31.4, -9.4], [-10.4, 17.4]] },
  ],
  flutter: [{ kind: 'butterfly', patches: [[1.6, 3.4, 3.2, 7], [-9, -2.6, 2.6, 4], [-4.6, 10.4, 3, 4], [-17.4, 7.4, 2.8, 5], [-21, -11, 3, 4], [-3, 15.4, 3.4, 4], [-45, 4, 4, 6], [-33, 9.6, 3, 4]] }, ...LEDGE_LIFE.flutter],
  fireflies: { strength: 0.45, patches: [[-6.4, -8.4, 3.4, 14], [-14.4, -8, 3.6, 13], [-10, 9.4, 3.6, 15], [-3.4, 6.6, 3, 10], [-20.4, 0.6, 3.4, 12], [-26.4, -9.8, 3.4, 13], [-20.4, 14.6, 3.4, 13], [-38.6, -13, 4, 14], [-51, 12.6, 3.6, 13], ...LEDGE_LIFE.fireflies.patches] },
};
