import type { FolkLook } from './folk';

/** The pedlar everybody meets first: old, round and in no hurry, with his whole shop on his back and a lantern over his shoulder. */
export const BARNABY: FolkLook = {
  name: 'Barnaby', model: 'barnaby', height: 1.62, radius: 0.68,
  manner: { walk: 0.9, sway: 0.09, bounce: 0.6, lean: 0.06, stoop: 0.06, wide: 0.06, hip: 0.2, brow: 0.1 },
  lamp: { is: 'lamp', at: [0.335, 2.03, -0.02], on: 'chest' },
  props: [{ is: 'stick', at: [0.44, 0, 0.26] }], grip: [0.44, 0.98, 0.20],
  habit(who, { idle, once }) { if (idle && once(14, 5)) who.gesture('think'); },
};
