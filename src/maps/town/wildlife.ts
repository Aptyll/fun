import type { WildlifePlan } from '../../wildlife';

/** Only birds and small winged things: foxes, hares and badgers are the neighbours here. Doves wait round the supper table for crumbs. None of them come before the lamp is lit. */
export const WILDLIFE: WildlifePlan = {
  flocks: [
    { kind: 'dove', n: 8, spots: [[2.6, 7.6], [-14, 3.4], [16.4, -1.6], [9, -21]], r: 1.4 },
    { kind: 'robin', n: 4, spots: [[-17, 14.4], [13, 19], [-19.6, -13], [21, -11.4]], r: 1.2 },
  ],
  flutter: [{ kind: 'butterfly', patches: [[-14.6, 17, 3, 5], [13.4, 19.4, 3, 5], [-19, -13, 3, 4], [19, -10.4, 3, 4], [-7.6, 6, 2, 3]] }],
  fireflies: { strength: 0.3, patches: [[-26, 18, 3.4, 12], [24, 17.4, 3.4, 12], [-15, -20, 3.4, 12], [24, -15, 3.4, 12], [-7, 25.4, 2.6, 8], [31, 11, 2.8, 9]] },
};
