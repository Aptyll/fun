import type { WildlifePlan } from '../../wildlife';

/** Pale glasswings by the spring and in the far grotto, moths round the lamps and caps, cool sparks in the deep shade. */
export const WILDLIFE: WildlifePlan = {
  flocks: [{ kind: 'glasswing', n: 6, spots: [[-1.2, 3.6], [-22.6, 3.4], [-43.4, 7.0], [-9.4, 10.6]], r: 1.3 }],
  flutter: [{ kind: 'moth', patches: [[1.8, 4.6, 2, 3], [3.8, -1, 2.4, 4], [-20.2, 1.6, 2, 3], [-13.6, 6.8, 2.4, 3], [-40.4, 4.8, 2, 3], [-49.6, -11.4, 3, 5], [-46.6, 9.4, 2.4, 3]] }],
  fireflies: { strength: 0.5, tone: [0.35, 1.0, 0.85], patches: [[-9, -4.4, 6, 18], [-28.6, 1.6, 4, 12], [-19, -8, 3.4, 10], [4, -11, 4, 12], [-55, 9, 3.4, 12], [-5, 13, 4, 12]] },
};
