import { Vector3 } from 'three';
import { at } from '../maps/moonwater/plan';
import type { FolkLook } from './folk';

const ROW = new Vector3();

/** The gardener of Moonwater Gardens: tall and exact, counts everything and still lays the table for guests. */
export const HESTER: FolkLook = {
  name: 'Hester', model: 'hester', height: 1.98, radius: 0.6, greets: 'welcome',
  manner: { walk: 1.2, sway: 0.02, bounce: 0.8, lean: -0.02, hip: 0.3, skirt: true, brow: 0.05 },
  lamp: { is: 'lamp', at: [0.46, 1.905, 0.505] },
  props: [{ is: 'crook', at: [0.46, 0, 0.29] }], grip: [0.46, 1.17, 0.22],
  habit(who, { t, idle }) {
    // counts the beds: a look for each, moving along the row, then once more from the start
    const n = Math.floor((t % 13) / 0.8);
    if (!idle || n > 6) return;
    const a = who.heading + 0.75 - n * 0.25;
    who.lookAt(ROW.set(who.pos.x + Math.sin(a) * 5, who.pos.y + 0.1, who.pos.z + Math.cos(a) * 5));
  },
};

/** On the paving by the lily pool, clear of the willow: x, z, facing. */
export const STAND: [number, number, number] = [...at(-12.2, -1.6), 0.45];
