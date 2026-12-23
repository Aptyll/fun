import { type FolkLook, habit } from './folk';

/** The bell-ringer of Bellfrost: a very large bear who was told to keep the bell silent, obeyed, and wishes he had not. */
export const ANSEL: FolkLook = {
  name: 'Ansel', model: 'ansel', scale: 1.12, height: 2.5, radius: 0.75,
  joints: { head: [0, 1.52, 0.06], lids: [0, 1.52, 0.06], arm: [-0.43, 1.38, 0.02], lantern: [0.56, 1.06, 0.52] },
  more: { bell: { at: [0, 1.32, 0.42] } },
  manner({ head, arm, bell }, { t, root, wave, talk, joy, idle, breath }) {
    // now and then he looks round, then lifts a mitten to his mouth: hush
    const look = habit(t, 17, 5, 3.2) * idle, hush = Math.max(habit(t, 17, 7.6, 2.6) * idle, talk * habit(t, 5.2, 1, 1.6));
    head.rotation.y += look * 0.55 * Math.sin(t * 1.6);
    head.rotation.x += -0.20 + hush * 0.10 + wave * 0.10; // chin up, or the hat hides his face from above
    // a shy wave, hand no higher than his chin; joy is the only thing that gets it above his head
    const high = joy, low = wave * (1 - joy);
    arm.rotation.set(
      -1.12 * hush - 1.15 * low - 2.5 * high + (1 - hush - low - high) * 0.03 * breath,
      0.62 * hush + low * 0.22 * Math.sin(t * 7),
      0.12 * low + high * (0.25 + 0.25 * Math.sin(t * 10)),
    );
    const hop = Math.abs(Math.sin(t * 6)) * joy;
    root.position.y += hop * 0.16;
    head.rotation.z += joy * 0.10 * Math.sin(t * 6);
    // the bell swings and never makes a sound
    bell.rotation.set(0.05 * Math.sin(t * 2.2) - 0.05 * talk * Math.sin(t * 5) - 0.45 * hop, 0, 0.05 * Math.sin(t * 1.7) + 0.35 * joy * Math.sin(t * 6));
  },
};

/** By the cabin: x, z, facing. */
export const STAND: [number, number, number] = [-15.3, -3.9, 0.45];

// He whispers, in very short sentences, and is sorry about the noise.
export const LINES = {
  hello: [
    'Oh. Hello. Sorry. Was I loud?',
    'I’m Ansel. I ring the bell. I did, I mean. They told me to stop, so I stopped.',
    'There’s wool in this little one too. Just to be safe.',
  ],
  chat: [
    'A woman came by with one small lamp. Maren. She whispered back. Nobody ever whispers back.',
    'Snow is good. It’s the only thing here quieter than me.',
    'I dream about it sometimes. One big ring. Then I wake up and say sorry.',
  ],
};
