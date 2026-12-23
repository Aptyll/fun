import type { Encounter } from '../../enemies/enemies';

/**
 * Fights along the way west. Each new enemy is met alone before they come together.
 * Crystal trees hide much of the cave from the camera; these are the open places.
 * All of them end east of x = -36: beyond that lies the honey grotto, which belongs to the final boss.
 */
export const ENCOUNTERS: Encounter[] = [
  // by the spring: one Geodling, to learn that it breaks in two
  { at: [-15.4, 0.8], wake: 5.5, waves: [[{ kind: 'geodling', x: -17, z: 1.4 }]] },
  // where the road opens out: one Prismsnail
  { at: [-23, 3], wake: 6, waves: [[{ kind: 'prismsnail', x: -24.4, z: 3.4, life: { does: 'graze', way: 1.2 } }], [{ kind: 'geodling', x: -24.8, z: 2.2 }]] },
  // the path south, for those who look
  { at: [-7.4, 10.4], wake: 5, level: 2, waves: [[{ kind: 'geodling', x: -9.8, z: 9.8 }, { kind: 'geodling', x: -4.8, z: 10.8 }], [{ kind: 'prismsnail', x: -6, z: 13 }]] },
  // the last stand before the grotto: the light drives the hero toward the stomping
  {
    at: [-32.4, 3.6], wake: 5.5, level: 1, waves: [
      [{ kind: 'geodling', x: -33.2, z: 2.2 }, { kind: 'geodling', x: -33.6, z: 5 }],
      [{ kind: 'prismsnail', x: -35, z: 3.4 }, { kind: 'geodling', x: -30.6, z: 5 }],
      [{ kind: 'prismsnail', x: -35.4, z: 4.8, elite: true, power: 'brimming' }],
    ],
  },
];
