import type { WildlifePlan } from '../../wildlife';

/** White coats on white snow, save for the robins on the swept road: hares by the drifts, and one snow fox. */
export const WILDLIFE: WildlifePlan = {
  flocks: [{ kind: 'robin', n: 7, spots: [[-19, 2.2], [16.6, -1.2], [-6, 13.2], [25.6, -1.6]], r: 1.6 }],
  beasts: [
    { kind: 'snowhare', n: 4, haunts: [[-22.4, 7.4], [-15, -5.4], [9.6, 11.6], [20, 6.6], [-29, 4.6], [-8.4, 14.6]] },
    { kind: 'snowfox', haunts: [[-23, -5.6], [-16.4, 5.6], [12.6, -11.6], [27, 4.2], [-2, 14.6]] },
  ],
};
