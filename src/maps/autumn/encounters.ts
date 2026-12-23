import type { Encounter } from '../../enemies/enemies';
import { PLAZA } from './plan';

/** Fights along the road west, each asking a little more: one ambusher, a pack in two waves, one machine; a pack in a Lampwright's light and then a Ruinbound; and all four kinds in the plaza. */
// nobody but the first ambusher may wait within 7 m of the first road lamp, or it won't light and the teleporter stays asleep
export const ENCOUNTERS: Encounter[] = [
  { at: [-9.4, 2.6], wake: 6.2, waves: [[{ kind: 'rustling', x: -9.8, z: 1.2 }]] },
  { at: [-17.4, 5], wake: 7.5, waves: [[{ kind: 'rustling', x: -18.6, z: 2.6 }, { kind: 'rustling', x: -20.2, z: 6.4 }, { kind: 'rustling', x: -16.6, z: 7.6 }], [{ kind: 'rustling', x: -22.6, z: 3.8 }, { kind: 'rustling', x: -15.6, z: 2.2 }]] },
  // side paths
  { at: [-4, 15.6], wake: 8, waves: [[{ kind: 'scrapjaw', x: -0.4, z: 16 }]] },
  { at: [-21.6, -13], wake: 7.5, level: 2, waves: [[{ kind: 'rustling', x: -20.6, z: -10.8 }, { kind: 'rustling', x: -18.2, z: -14.6 }, { kind: 'lampwright', x: -17, z: -12.4 }], [{ kind: 'ruinbound', x: -26, z: -15.4 }]] },
  // the pillar plaza
  {
    at: [PLAZA.x, PLAZA.z], wake: 7.5, level: 2, waves: [
      [{ kind: 'rustling', x: -36.4, z: -1.6 }, { kind: 'rustling', x: -31.2, z: 4.6 }, { kind: 'lampwright', x: -37.6, z: 0.8 }],
      [{ kind: 'scrapjaw', x: -39.4, z: 0.6 }, { kind: 'rustling', x: -28.2, z: 3.6 }, { kind: 'rustling', x: -30.6, z: -2.6 }],
      [{ kind: 'scrapjaw', x: -33.6, z: -5.6, elite: true, power: 'ringing' }, { kind: 'ruinbound', x: -39.6, z: 4.6 }, { kind: 'lampwright', x: -30.4, z: -4.4 }, { kind: 'rustling', x: -28.6, z: 1.6 }],
    ],
  },
];
