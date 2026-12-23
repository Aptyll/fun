import type { FolkLook } from './folk';

export const BARNABY: FolkLook = {
  name: 'Barnaby', model: 'barnaby', scale: 1.12, height: 1.8, radius: 0.68,
  joints: { head: [0, 1.02, 0.26], lids: [0, 1.02, 0.26], arm: [-0.34, 0.98, 0.10], lantern: [0.30, 1.96, -0.02] },
};

// Everything Barnaby says. Each entry is one bubble: a sentence or two. docs/STORY.md has the world behind it.
export const LINES = {
  ask: [
    'Easy now, little ember. Barnaby’s the name. Pots, maps and good advice, in that order.',
    'I came out of that mist following my own kettle. The folk behind me haven’t got a kettle.',
    'Light the four old lamps and the whole road wakes. Would you? You’re the only fire for miles.',
  ],
  first: ['Start with the nearest, just down the road. Stand close and share a little of what you have. And mind the bushes. Some of them bite.'],
  going: ['That’s the way! Follow the road west. Somebody out there can see that light already.'],
  last: ['Just one more. I’d come along, but you’ve seen how I walk.'],
  done: [
    'Well, look at that. It’s a road again.',
    'I met a woman in there, Maren, with one small lamp in her hand. She sent me this way, and then went back in for the others.',
    'My own lantern went cold days ago. Might I trouble you for a light?',
  ],
  thanks: ['There. And you’re no dimmer for it, are you? Brighter, if anything.'],
  after: ['They’ll find their way now. I’ll keep the kettle on.', 'Mind the mist, little ember. And come back for tea.'],
};
