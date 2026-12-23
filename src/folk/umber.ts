import { type FolkLook, habit } from './folk';

/** The old glassblower of Glasswood: a mole who taught Tallow, and is still fond of him. She sees little and hears everything. */
export const UMBER: FolkLook = {
  name: 'Umber', model: 'umber', scale: 1.1, height: 1.6, radius: 0.65,
  joints: { head: [0, 0.98, 0.10], lids: [0, 0.98, 0.10], arm: [-0.33, 0.85, 0.04], lantern: [0.60, 1.44, 0.50] },
  glass: [0.005, 0.15, 0.005],
  manner({ head, arm, lantern }, { t, root, wave, talk, joy, idle, breath }) {
    // a glassblower never stops turning the pipe
    lantern.rotation.set(0, t * 0.9, 0);
    // she tips her head to hear the crystals ring, and warms a hand at whoever is close
    const listen = habit(t, 12, 4, 4) * idle;
    head.rotation.z += listen * 0.30 + talk * 0.10 * Math.sin(t * 1.3);
    head.rotation.x += -0.12 * listen;
    head.rotation.y += -0.25 * listen + wave * 0.40 * Math.sin(t * 0.9); // she waves warmly, and not quite at you
    arm.rotation.set(
      -1.7 * wave * (1 - joy) - 2.2 * joy - 0.35 * listen + (1 - wave) * (0.03 * breath - talk * (0.30 + 0.12 * Math.sin(t * 1.9))),
      talk * 0.25 * Math.sin(t * 1.4),
      wave * (0.25 + 0.40 * Math.sin(t * 4.2)) + joy * (0.2 + 0.35 * Math.sin(t * 7)),
    );
    root.rotation.z += joy * 0.13 * Math.sin(t * 7);
    root.position.y += joy * 0.05 * Math.abs(Math.sin(t * 7));
  },
};

/** Beside the spring, on the way in: x, z, facing. */
export const STAND: [number, number, number] = [-1.2, 3.4, 0.45];

// She asks more than she tells, and lets a thought trail off. Light is warm or cold to her, and glass rings true or flat.
export const LINES = {
  hello: [
    'Who’s that? You’re warm. You’re not a lamp, are you? Lamps don’t shuffle.',
    'I’m Umber. I blow glass. Would you stand a little closer? Oh, now that’s a good clear heat.',
    'Can you hear the wood ringing? It used to be a chord. One note has gone flat, and I can’t think which...',
  ],
  chat: [
    'Another warm one came through. Small, in a lamp, with a kind voice beside it. Maren, was it?',
    'I had a pupil once. Tallow. Such careful hands... Was he always so afraid of breaking things? I never asked.',
    'Is it blue in here? It feels blue.',
  ],
};
