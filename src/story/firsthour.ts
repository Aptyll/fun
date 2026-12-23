import type { Conversation, Page, Reply } from '../talk/conversation';

// Every word people say from waking to a lit Hearthwick. Only words: the main quest decides who stands where and when each of these is used.
// The facts behind them are in docs/STORY.md, the rules for conversations in docs/DIALOGUE.md. Names in `remember` are saved, never rename them.

/** The task that carries the hour. Whoever makes it adds what it does. */
export const LAMP = {
  id: 'lamp', title: 'Light Hearthwick’s lamp',
  why: 'Forty people can’t find their way home without it.',
  aim: 'Go west to the gate, and through it to Hearthwick.',
};

/** The guide at the edge of the screen: what to do, and who it is for. */
export const STEPS = {
  west: { aim: 'Go west to the gate', why: 'Hearthwick is behind it. Its lamp is out.' },
  gate: { aim: 'Free the Gatewarden', why: 'It holds the gate shut, and the wick of the lamp.' },
  /** For whoever came to Hearthwick first. */
  wick: { aim: 'Get the lamp’s wick', why: 'The Gatewarden has it, in the Amber Cliffs.' },
  light: { aim: 'Light the great lamp', why: 'Forty people are looking for it.' },
  oswin: { aim: 'Look for Oswin in Bellfrost', why: 'Nell’s husband took them bread, and hasn’t come home.' },
};

/** Called out once, before the hero has spoken to them. */
export const CALLS = {
  barnaby: 'You there, with the flame! Over here, if you’re not in a hurry. I never am.',
  nell: 'You’ve a light. Come and sit, love, before it blows out.',
  /** When the hero tries the lamp too early. */
  notYet: 'Not without its wick, love!',
};

/** Said in passing, one at a time. */
export const PASSING = {
  barnaby: {
    road: ['West, along the road. Mind the bushes. Some of them bite.', 'I’d take the blue door, but it only opens for folk with a flame of their own. I’ve a kettle.'],
    open: ['I heard a gate open. Do you know, I’d forgotten the sound.', 'Go on ahead. I’ll be there by supper. I didn’t say which.'],
    home: ['There. And you’re no dimmer for it, are you? Brighter, if anything.'],
  },
  posy: ['This is Duck. He waited.'],
  /** Anyone, asked whose house has the uncut board. Never explained before the ending. */
  board: ['That? That’s a shed.', 'Whose what is?', 'Lovely evening.'],
};

/** The one spoken line while the lamp is lit, by Nell, looking at the road. */
export const SEEN = 'Look at that. You can see us from the road again.';

const go: Reply = { text: 'I’ll light the lamp.', to: 'task' };
const out: Reply = { text: 'How did you get out?', to: 'out' };

/** Barnaby on the cliffs. `freed`: the gate is already open, so half of what he would ask for is done. */
export function barnaby(freed: () => boolean): Conversation {
  let met = false; // before this talk; each talk begins with `start`
  return { start: (m) => { met = m.has('barnaby.met'); return 'hello'; }, parts: {
    hello: {
      say: (): Page[] => (met ? ['Still here. So is the kettle.'] : freed()
        ? [{ text: 'I heard a gate open. That was never you?', face: 'surprised' }, 'Barnaby’s the name. I’m from Hearthwick. So is everybody I’m missing.']
        : ['Easy now, little ember. Barnaby’s the name. Pots, maps and good advice, in that order.', 'I’m from Hearthwick. So is everybody I’m missing.']),
      remember: 'barnaby.met',
      replies: [{ text: 'What happened here?', to: 'story' }, { text: 'Who are you missing?', to: 'missing' }, go],
    },
    story: {
      say: [
        'Our lamp went out. You could see it from anywhere up here. That was rather the point of it.',
        'We were forty, picking apples. The mist came up behind us, and when we got to our gate, it was shut.',
        'They’re not dead, little ember. They’re lost. The difference is about one lamp wide.',
      ],
      replies: [{ text: 'Who shut the gate?', to: 'gate' }, out, go],
    },
    gate: {
      say: ['The Gatewarden. Big fellow, end of the road. Good as gold until last week. Somebody told him to hold it, and he’s very thorough.'],
      replies: [out, go],
    },
    missing: {
      say: ['Thirty-nine neighbours, on one rope. I had the end of it. I put it down to pick up my kettle.', { text: 'I’ve thought about that kettle a good deal.', face: 'sad' }],
      replies: [out, go],
    },
    out: {
      say: [
        'I followed the kettle. It was rolling downhill, and I had nothing else on. The others haven’t got a kettle.',
        'I met one woman walking the other way. Maren. One small lamp and no hood, in that cold.',
        'That’s a good hood you’ve got.',
      ],
      replies: [go],
    },
    task: { say: ['Would you? You’re the only fire for miles.'], quest: LAMP.id, yes: 'yes', no: 'no' },
    yes: { say: ['Nell will still be in there. Badger. Bakes. Tell her forty for supper, and that we’re sorry we’re late.'] },
    no: { say: ['No hurry. Well. Some hurry.'] },
  } };
}

const about: Reply[] = [
  { text: 'What happened here?', to: 'story' },
  { text: 'Barnaby says: forty for supper.', to: 'barnaby', when: (m) => m.has('barnaby.met') && !m.has('nell.barnaby'), remember: 'nell.barnaby' },
  { text: 'Who are the loaves for?', to: 'oswin' },
  { text: 'I’ve come to light the lamp.', to: 'lamp' },
];

/** Nell by the cold lamp. She needs nothing that Barnaby said: a player may come here first. `wick`: the hero carries it. */
export function nell(wick: () => boolean): Conversation {
  let met = false;
  return { start: (m) => { met = m.has('nell.met'); return wick() ? 'ours' : 'hello'; }, parts: {
    hello: {
      say: (): Page[] => (met ? ['Still here. So are the buns.']
        : ['Don’t touch the buns. They’re for the forty. They went up for apples, nine days ago.', 'I stayed to bake. So I’m the one who knows where everybody isn’t.']),
      remember: 'nell.met', replies: about,
    },
    story: {
      say: ['A man came and asked for our light. To keep it safe, he said. He’d built the lamp himself. You’d have given it to him too.', { text: 'Then it got dark, and nobody could see us from the road.', face: 'sad' }],
      replies: about,
    },
    barnaby: { say: [{ text: 'That old pan is alive?', face: 'surprised' }, { text: 'Right. That’s one. Thirty-nine more, and I can put the soup on.', face: 'glad' }], replies: about },
    oswin: { say: ['My husband. He walked to Bellfrost with forty loaves, because they’d none. He’ll want one when he’s back.', 'There are nine now. I’m not counting. The birds are.'], replies: about },
    lamp: { say: ['It won’t burn without its wick, love. That long plaited thing in the middle.', 'The man who took our light gave it to the Gatewarden, so nobody could light it again.'], quest: LAMP.id },
    ours: { say: [{ text: 'Is that ours? Give it here.', face: 'surprised' }, 'No. You do it. I’m all flour.'], remember: 'nell.met' },
  } };
}

/** Nell once everyone is at the table. The reason to go on to the next land. */
export const NELL_AFTER: Conversation = {
  start: (m) => (m.has('nell.oswin') ? 'again' : 'count'),
  parts: {
    count: {
      say: ['Forty plates, thirty-nine people. The last one’s outside the gate, thinking I can’t see his ears.', 'And nine loaves, and no Oswin. He’ll be up in the snow, telling somebody how to knead.'],
      replies: [{ text: 'I’ll bring him home.', to: 'bring', remember: 'nell.promise' }, { text: 'I’ll look for him.', to: 'look' }],
    },
    bring: { say: ['Don’t promise, love. Just look.'], remember: 'nell.oswin' },
    look: { say: ['That’s the right answer. Take a bun.'], remember: 'nell.oswin' },
    again: { say: ['Up the road and into the snow. You can’t miss Bellfrost. He didn’t.'] },
  },
};

export const CORIN: Conversation = {
  start: (m) => (m.has('corin.said') ? 'again' : 'hello'),
  parts: {
    hello: {
      say: ['I’ve lit that lamp four thousand times, and I gave it away because he said please.'],
      remember: 'corin.said',
      replies: [{ text: 'You brought her home.', to: 'home' }, { text: 'He asked kindly.', to: 'kindly' }],
    },
    home: { say: ['No. She brought me.'] },
    kindly: { say: [{ text: 'Yes. That’s what I can’t put down.', face: 'sad' }] },
    again: { say: ['I’ve trimmed it twice since you came. It didn’t need it.'] },
  },
};

export const LINDEN: Conversation = {
  start: (m) => (m.has('linden.said') ? 'again' : 'hello'),
  parts: {
    hello: { say: ['Don’t tell them I’m here.', 'What are they having?'], replies: [{ text: 'Soup. There’s a place laid.', to: 'place', remember: 'linden.said' }, { text: 'Why don’t you go in?', to: 'why' }] },
    place: { say: [{ text: 'Is there.', face: 'surprised' }] },
    why: { say: ['I got to the gate first. I’m quick. I saw it was shut, and I kept running.', 'There were forty people behind me, and I didn’t turn round to say so.'], to: 'hello' },
    again: { say: ['I’m only listening to the spoons.'] },
  },
};
