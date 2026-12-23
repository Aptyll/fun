import { Vector3 } from 'three';
import type { FolkLook } from './folk';

const OUT = new Vector3();

/** The last hand of the sky-ship at Golden Reach: a young sailor keeping watch in her captain's coat. */
export const TAMSIN: FolkLook = {
  name: 'Tamsin', model: 'tamsin', height: 1.50, radius: 0.5, greets: 'salute',
  manner: { walk: 1.4, run: 3.6, sway: 0.05, bounce: 1.8, toes: 0.04, hip: 0.6, awake: 1.12 },
  lamp: { is: 'lamp', at: [0.42, 1.525, 0.325] },
  props: [{ is: 'signal', at: [0.42, 0, 0.21] }], grip: [0.42, 0.86, 0.15],
  habit(who, { t, idle }) {
    // something moves out there: she turns to look, and cannot leave it alone
    const k = Math.floor((t - 3) / 11);
    if (!idle || t < 3 || (t - 3) % 11 > 2.8) return;
    const a = who.heading + (Math.sin(k * 2.4) > 0 ? 0.8 : -0.8);
    who.lookAt(OUT.set(who.pos.x + Math.sin(a) * 9, who.pos.y + 2.2, who.pos.z + Math.cos(a) * 9));
  },
};

/** By the awning in the ship’s lee, out of earshot of the fights on either side: x, z, facing. */
export const STAND: [number, number, number] = [-15.5, 0.2, 0.4];
