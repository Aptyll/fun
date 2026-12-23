import { Vector3 } from 'three';
import type { FolkLook } from './folk';

const PIPE = new Vector3(0.12, 0.90, 0.42).normalize();

/** The old glassblower of Glasswood, who taught Tallow and is still fond of him. She sees little and hears everything. */
export const UMBER: FolkLook = {
  name: 'Umber', model: 'umber', height: 1.56, radius: 0.65,
  manner: { walk: 0.9, sway: 0.09, bounce: 0.6, lean: 0.06, stoop: 0.08, wide: 0.05, hip: 0.1, skirt: true, awake: 0.95 },
  lamp: { is: 'pipe', at: [0.42, 0.86, 0.36] }, grip: [0.42, 0.85, 0.28],
  habit(who, { t, idle, once, has }) {
    has.pipe?.quaternion.setFromAxisAngle(PIPE, t * 0.9); // a glassblower never stops turning the pipe
    if (idle && once(12, 4)) who.gesture('hearken'); // the crystals ring, and she tips her head to hear
  },
};

/** Beside the spring, on the way in: x, z, facing. */
export const STAND: [number, number, number] = [-1.2, 3.4, 0.45];
