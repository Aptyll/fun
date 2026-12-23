import { at } from '../maps/moonwater/plan';
import { type FolkLook, habit } from './folk';

/** The gardener of Moonwater Gardens: a heron who counts everything and still lays the table for guests. */
export const HESTER: FolkLook = {
  name: 'Hester', model: 'hester', scale: 1.02, height: 2.2, radius: 0.6, portrait: { up: 0.84, show: 0.56, turn: 0.75 },
  joints: { head: [0, 1.30, 0.17], lids: [0, 1.30, 0.17], arm: [-0.25, 1.26, 0.0], lantern: [0.60, 1.86, 0.56] },
  manner({ head, arm }, { t, root, wave, talk, joy, idle, breath }) {
    // counts the beds: a sharp little nod for each, moving along the row, then once more from the start
    const row = (t % 13) / 0.75, n = Math.floor(row), counting = n < 7 ? idle : 0, peck = Math.max(0, Math.sin((row - n) * Math.PI)) ** 6;
    head.rotation.y += counting * (0.42 - 0.14 * n);
    head.rotation.x += -0.12 + counting * peck * 0.17 + talk * 0.05 * Math.sign(Math.sin(t * 3.1)) + wave * 0.24 * (0.5 + 0.5 * Math.sin(t * 2.4));
    head.position.y += 0.05 * joy * Math.abs(Math.sin(t * 7));
    // greets with a bow and one wing swept wide; flaps it when she forgets herself
    const shake = habit(t, 13, 8, 1.1) * idle;
    arm.rotation.set(
      -0.35 * wave - 0.5 * joy + (1 - wave) * (0.02 * breath - talk * (0.30 + 0.14 * Math.sin(t * 3.3))),
      0.10 * shake * Math.sin(t * 26),
      -1.05 * wave - joy * (1.25 + 0.75 * Math.sin(t * 13)) - shake * (0.18 + 0.06 * Math.sin(t * 26)),
    );
    root.position.y += joy * 0.10 * Math.max(0, Math.sin(t * 6.5));
    root.rotation.x += 0.10 * wave * (0.5 + 0.5 * Math.sin(t * 2.4));
  },
};

/** On the paving by the lily pool, clear of the willow: x, z, facing. */
export const STAND: [number, number, number] = [...at(-12.2, -1.6), 0.45];
