import type { Encounter } from '../../enemies/enemies';
import { HEARTHWICK } from '../soon';
import { PLAZA } from './plan';

/**
 * Fights along the road west, each with one new thing to learn. Small ones come in numbers, so a wide swing has something to hit; one big one gives the group its shape:
 * one ambusher; a pack; one machine alone; a pack in a Lampwright's light, then a Ruinbound with company.
 * Many players skip the side paths, so the plaza teaches before it tests: a flood of what they know, then the first machine, then a stronger one sheltered by a lamp.
 */
const ALONE: Encounter['waves'][number] = [{ kind: 'rustling', x: -9.8, z: 1.2 }];
// nobody but the first ambusher may wait within 7 m of the first road lamp, or it won't light and the teleporter stays asleep
export const ENCOUNTERS: Encounter[] = [
  ...(HEARTHWICK ? [] : [{ at: [-9.4, 2.6], wake: 6.2, waves: [ALONE] } satisfies Encounter]),
  {
    at: [-17.4, 5], wake: 7.5, waves: [
      ...(HEARTHWICK ? [ALONE.map((e) => ({ ...e, x: -14.8, z: 3.4 }))] : []), // Barnaby's words are followed by a quiet stretch of road, so the lone one waits here and still comes first
      [{ kind: 'rustling', x: -18.6, z: 2.6 }, { kind: 'rustling', x: -20.2, z: 6.4 }, { kind: 'rustling', x: -16.6, z: 7.6 }],
      [{ kind: 'rustling', x: -22.6, z: 3.8 }, { kind: 'rustling', x: -15.6, z: 2.2 }, { kind: 'rustling', x: -22, z: 6.8 }, { kind: 'rustling', x: -20.6, z: 1.8 }],
    ],
  },
  // side paths
  { at: [-4, 15.6], wake: 8, waves: [[{ kind: 'scrapjaw', x: -0.4, z: 16 }]] },
  {
    at: [-21.6, -13], wake: 7.5, level: 2, waves: [
      [{ kind: 'rustling', x: -20.6, z: -10.8 }, { kind: 'rustling', x: -18.2, z: -14.6 }, { kind: 'rustling', x: -21.4, z: -14.8 }, { kind: 'lampwright', x: -17, z: -12.4 }],
      [{ kind: 'ruinbound', x: -26, z: -15.4 }, { kind: 'rustling', x: -23.4, z: -13.8 }, { kind: 'rustling', x: -24.4, z: -12.2 }],
    ],
  },
  // the pillar plaza
  {
    at: [PLAZA.x, PLAZA.z], wake: 7.5, waves: [
      [{ kind: 'rustling', x: -36.4, z: -1.6 }, { kind: 'rustling', x: -37.8, z: 3.4 }, { kind: 'rustling', x: -33.2, z: -3.2 }, { kind: 'rustling', x: -31.2, z: 4.6 }],
      [{ kind: 'scrapjaw', x: -39.4, z: 0.6 }, { kind: 'rustling', x: -30.6, z: -2.6 }, { kind: 'rustling', x: -35, z: -4.6 }],
      [{ kind: 'scrapjaw', x: -33.6, z: -5.6, elite: true, power: 'ringing' }, { kind: 'lampwright', x: -38.8, z: -2.6 }, { kind: 'rustling', x: -28.6, z: 1.6 }, { kind: 'rustling', x: -29.6, z: 4.8 }, { kind: 'rustling', x: -39.8, z: 3.2 }],
    ],
  },
];
