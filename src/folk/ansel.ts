import type { FolkLook } from './folk';

/** The bell-ringer of Bellfrost: a very large and very quiet man who was told to keep the bell silent, obeyed, and wishes he had not. */
export const ANSEL: FolkLook = {
  name: 'Ansel', model: 'ansel', height: 2.38, radius: 0.75,
  manner: { walk: 0.9, sway: 0.07, bounce: 0.6, lean: 0.05, stoop: 0.10, wide: 0.06, hip: 0.2, brow: 0.15 },
  lamp: { is: 'lamp', at: [0.53, 1.12, 0.56] }, grip: [0.52, 1.15, 0.46],
  props: [{ is: 'handbell', at: [0, 1.40, 0.36], on: 'chest' }],
  habit(who, { idle, glad, once, has, t }) {
    // now and then he looks round and lifts a finger to his lips. Once the great bell rings again he has nothing to hush, and gives his own a little swing
    if (idle && once(17, 6.4)) who.gesture(glad > 0.5 ? 'heart' : 'hush');
    const bell = has.handbell;
    if (bell && who.acting === 'heart') bell.rotation.x += 0.4 * Math.sin(t * 5); // it never makes a sound
  },
};

/** By the cabin: x, z, facing. */
export const STAND: [number, number, number] = [-15.3, -3.9, 0.45];
