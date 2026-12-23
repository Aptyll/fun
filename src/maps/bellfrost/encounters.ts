import type { Encounter } from '../../enemies/enemies';
import { BELL } from './plan';

/**
 * Fights on the way to the bell: one roller by the road, three where the road meets the ice (the open lake behind them is the boss's, see FIGHT_ICE), one shield bearer alone, then both kinds
 * together. The bell's stone posts are there to be used: a Drumlin that rolls into one is dizzy for two seconds.
 */
export const ENCOUNTERS: Encounter[] = [
  { at: [-17.4, 2.2], wake: 4.5, waves: [[{ kind: 'drumlin', x: -15, z: 1.2 }]] },
  { at: [-8.6, 0.8], wake: 4.2, level: 2, waves: [[{ kind: 'drumlin', x: -6.2, z: -1.8, life: { does: 'bask', way: 1.2 } }, { kind: 'drumlin', x: -5.6, z: 3, life: { does: 'dig', way: -1.3 } }], [{ kind: 'drumlin', x: -4.8, z: 0.8 }]] },
  { at: [14, -0.8], wake: 5.4, level: 2, waves: [[{ kind: 'floeguard', x: 16.2, z: -1.4 }], [{ kind: 'drumlin', x: 12.4, z: -3.2 }, { kind: 'drumlin', x: 15.6, z: 1.6 }]] },
  // the southern loop, past two of the sealed chests
  { at: [-17.4, 10], wake: 5.4, level: 2, waves: [[{ kind: 'drumlin', x: -14.8, z: 9.2 }, { kind: 'drumlin', x: -15.6, z: 12.6 }]] },
  { at: [-0.6, 13], wake: 5.8, level: 2, waves: [[{ kind: 'floeguard', x: 0.6, z: 12.6 }, { kind: 'drumlin', x: 4.2, z: 12.4 }], [{ kind: 'drumlin', x: -3.4, z: 13.4 }, { kind: 'drumlin', x: 3.4, z: 13.6 }]] },
  // the terrace of the great bell, on its near side: the bell itself would hide whoever stands behind it
  { at: [BELL[0] - 0.8, BELL[1] + 2.8], wake: 6.6, level: 2, waves: [
    [{ kind: 'floeguard', x: 27.4, z: -0.9 }, { kind: 'drumlin', x: 25, z: 0 }],
    [{ kind: 'drumlin', x: 24, z: 3.8 }, { kind: 'drumlin', x: 29.2, z: -0.7 }, { kind: 'drumlin', x: 22.2, z: -4.1 }],
    [{ kind: 'floeguard', x: 31, z: -2.1, elite: true, power: 'drawing' }, { kind: 'drumlin', x: 23.2, z: -2.2 }],
  ] },
];
