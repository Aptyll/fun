import { type FolkLook, habit } from './folk';

/** The last hand of the sky-ship at Golden Reach: a jerboa keeping watch in her captain's coat. */
export const TAMSIN: FolkLook = {
  name: 'Tamsin', model: 'tamsin', scale: 1.05, height: 1.75, radius: 0.5,
  joints: { head: [0, 0.80, 0.04], lids: [0, 0.80, 0.04], arm: [-0.20, 0.74, 0.02], lantern: [0.575, 1.30, 0.36] },
  more: { ears: { at: [0, 1.17, -0.02], head: true }, tail: { at: [0, 0.20, -0.24] } },
  manner({ head, arm, ears, tail }, { t, root, wave, talk, joy, idle }) {
    // cannot stand still: bounces on her toes when she talks, jumps clean off the sand when she is glad
    const jump = Math.max(0, Math.sin(t * 8.5)), bob = Math.abs(Math.sin(t * 5.5));
    root.position.y += talk * 0.035 * bob + joy * 0.42 * jump;
    // something moves out there: she freezes, stretches and turns to look, ears first
    const alert = habit(t, 11, 3, 2.6) * idle, side = Math.sin(Math.floor((t - 3) / 11) * 2.4) > 0 ? 1 : -1;
    head.rotation.y += alert * 0.65 * side;
    head.position.y += alert * 0.025;
    const twitch = habit(t, 4.3, 1, 0.35) * Math.sin(t * 45);
    ears.rotation.set(-0.10 + 0.22 * alert - 0.30 * joy * Math.cos(t * 8.5) + 0.06 * Math.sin(t * 1.9) + talk * 0.08 * Math.sin(t * 7), alert * 0.25 * side, 0.05 * twitch + 0.04 * Math.sin(t * 1.3));
    tail.rotation.set(0.08 * Math.sin(t * 1.4) - 0.3 * joy * jump, 0.28 * Math.sin(t * 1.1) + (talk * 0.25 + joy * 0.5) * Math.sin(t * 6), 0.10 * Math.sin(t * 1.7));
    // a crisp salute, held, then snapped down
    const salute = wave * (1 - joy);
    arm.rotation.set(-1.55 * salute - 2.5 * joy - (1 - wave) * talk * (0.45 + 0.35 * Math.sin(t * 5.3)), 0.62 * salute + 0.3 * talk * Math.sin(t * 4.1), joy * (0.2 + 0.4 * Math.sin(t * 12)) - 0.12 * salute);
  },
};

/** By the awning in the ship’s lee, out of earshot of the fights on either side: x, z, facing. */
export const STAND: [number, number, number] = [-15.5, 0.2, 0.4];

// She talks in a rush, in ship's words, and reports to a captain who is not there.
export const LINES = {
  hello: [
    'Ahoy, small fire! Halt, state your name, mind the rope, welcome aboard!',
    'Tamsin, ship’s hand, and captain too till the captain’s back. The coat’s on loan. Log it.',
    'She’s only resting, the ship. Captain says a ship on sand is just a ship being patient.',
  ],
  chat: [
    'Lamp sighted, day ninety, one Maren aboard for tea. Gone back into the haze by noon. Log it!',
    'Captain says sleep when the watch is done. Nobody’s come to take the watch. So!',
    'These ears hear a storm two days off. The left one does. The right one’s mostly for show.',
  ],
};
