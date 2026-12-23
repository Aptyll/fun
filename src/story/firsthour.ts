import type { Conversation, Memory, Page, Reply } from '../talk/conversation';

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
    road: ['West, along the road. Mind the bushes. Some of them bite.', 'I’d use the blue ring, but it only takes folk with a flame of their own.'],
    open: ['I heard a gate open. Do you know, I’d forgotten the sound.', 'Go on ahead. I’ll be there by supper. I didn’t say which.'],
    home: ['Is there soup?'],
    /** At the table, once Nell knows about Linden, and while she doesn’t. */
    told: ['Nobody knows what to say to him, so we keep passing him the butter.'],
    kept: ['Linden’s quiet. Says he’s tired. He’s had three bowls of tired.'],
  },
  /** The second comes with a short length of rope. A new home begins with rope from an old one (docs/STORY.md); she doesn’t say so, and nobody else does. */
  posy: ['This is Duck. He waited.', 'You have to keep this bit. It’s off our house.'],
  /** Anyone, asked whose house has the uncut board. Never explained before the ending. */
  board: ['That? That’s a shed.', 'Whose what is?', 'Lovely evening.'],
};

/** Before the gate, from someone out of sight: said one by one while the hero looks at what the forty left behind. The Gatewarden goes on from the last (src/boss/tuning.ts). */
export const COUNTING = ['Two hundred and eight.', 'Two hundred and nine.', 'Two hundred and ten.'];
/** For a hero who sits down beside the duck and stays, after some 12 and 28 seconds; `kept` once the Gatewarden is free. */
export const WAITING = { said: ['Somebody is waiting.', 'Not yet. He said not yet.'], kept: 'You sat with the duck. I counted that.' };
/** Remembered when the hero knocks at a house in the dark village. */
export const KNOCKED = 'hearthwick.knocked';

/** The one spoken line while the lamp is lit, by Nell, looking at the road. */
export const SEEN = 'Look at that. You can see us from the road again.';

const go: Reply = { text: 'I’ll light the lamp.', to: 'task' };
const out: Reply = { text: 'How did you get out?', to: 'out' };

/** Barnaby on the cliffs. `freed`: the gate is already open, so half of what he would ask for is done. */
export function barnaby(freed: () => boolean): Conversation {
  let met = false; // before this talk; each talk begins with `start`
  return { start: (m) => { met = m.has('barnaby.met'); return 'hello'; }, parts: {
    hello: {
      say: (): Page[] => (met ? ['Still here. I don’t do sudden.'] : freed()
        ? [{ text: 'I heard a gate open. Was that you?', face: 'surprised' }, 'Barnaby’s the name. I’m from Hearthwick. So is everybody I’m missing.']
        : ['Easy now, little ember. Barnaby’s the name. Pots, maps and good advice, in that order.', 'I’m from Hearthwick. So is everybody I’m missing.']),
      remember: 'barnaby.met',
      replies: [{ text: 'What happened here?', to: 'story' }, { text: 'Who are you missing?', to: 'missing' }, go],
    },
    story: {
      say: [
        'Our lamp went out. You could see it from anywhere up here. That was rather the point of it.',
        'We were forty, picking apples. The mist came up behind us, and when we got to our gate, it was shut.',
        'They’re not dead, little ember. They’re lost. Lost people only need something to walk toward.',
      ],
      replies: [{ text: 'Who shut the gate?', to: 'gate' }, out, go],
    },
    gate: {
      say: ['The Gatewarden. Good as gold, until Tallow told him to hold it, and gave him our wick to mind. He’s very thorough.'],
      replies: [out, go],
    },
    missing: {
      say: ['Thirty-nine neighbours, on one rope. I had the end of it. I put it down to pick up my kettle.', { text: 'I’ve thought about that kettle a good deal.', face: 'sad' }],
      replies: [out, go],
    },
    out: {
      say: [
        'I followed the kettle. It went rolling off downhill, and it was the only thing I could hear.',
        'I met one woman walking the other way. Maren. One small lamp and no hood, in that cold.',
        'That’s a good hood you’ve got.',
      ],
      replies: [go],
    },
    task: { say: ['Would you? They’ll be ever so hungry.'], quest: LAMP.id, yes: 'yes', no: 'no' },
    yes: { say: () => [...(freed() ? [] : ['You’ll want the wick first. No wick, no lamp. The Gatewarden has it, at the end of the road.']), 'Nell will still be in there. Badger. Bakes. Tell her forty for supper, and that we’re sorry we’re late.'] },
    no: { say: ['No hurry. Well. Some hurry.'] },
  } };
}

/** Nell by the cold lamp. She needs nothing that Barnaby said: a player may come here first. `wick`: the hero carries it, as most do when they meet her. */
export function nell(wick: () => boolean): Conversation {
  let met = false;
  const about: Reply[] = [
    { text: 'What happened here?', to: 'story' },
    { text: 'Barnaby says: forty for supper.', to: 'barnaby', when: (m) => m.has('barnaby.met') && !m.has('nell.barnaby'), remember: 'nell.barnaby' },
    { text: 'Who are the loaves for?', to: 'oswin' },
    { text: 'I’ve come to light the lamp.', to: 'lamp', when: () => !wick() },
    { text: 'I’ve brought the wick.', to: 'ours', when: wick },
  ];
  return { start: (m) => { met = m.has('nell.met'); return met && wick() ? 'ours' : 'hello'; }, parts: {
    hello: {
      say: (m): Page[] => (met ? ['Back? Good. Sit.']
        // she heard forty people knock all night
        : m.has(KNOCKED) ? [{ text: 'Was that you, knocking?', face: 'surprised' }, { pause: 1.6, face: 'sad' }, 'Don’t knock, love. Not here. Just come in.', 'Sit. Not the buns, they’re for the forty. They went up for apples, nine days ago.']
        : ['Sit. Not the buns, they’re for the forty. They went up for apples, nine days ago.', 'I keep the fire up. You can’t see it from the gate. I went and looked.']),
      remember: 'nell.met', replies: about,
    },
    story: {
      say: ['Tallow came and asked for our light. To keep it safe, he said. He built that lamp. You’d have given it to him too.', { text: 'I heard them knock. All night. I couldn’t shift that gate.', face: 'sad' }],
      replies: about,
    },
    barnaby: { say: [{ text: 'Barnaby? Alive?', face: 'surprised' }, { pause: 1.6, face: 'sad' }, { text: 'Right. That’s one. Thirty-nine more, and I can put the soup on.', face: 'glad' }], replies: about },
    oswin: { say: ['Oswin. My husband. He took a sack of bread up to Bellfrost, because they’d none. Two days, he said.', 'So I bake him one, every morning. He likes the crust.'], replies: about },
    lamp: { say: ['Not without its wick. A long plaited thing. It’s the part that burns.', 'Tallow gave it to the Gatewarden, so nobody could light it again. Go and get it.'], quest: LAMP.id },
    ours: { say: [{ text: 'Is that ours? Give it here.', face: 'surprised' }, { pause: 1.2, face: 'sad' }, 'No. You do it. I’m all flour.'], remember: 'nell.met' },
  } };
}

/** Nell once everyone is at the table. The reason to go on to the next land. */
export const NELL_AFTER: Conversation = {
  start: (m) => (!m.has('nell.oswin') ? 'count' : m.has('linden.why') && !asked(m) ? 'linden' : 'again'),
  parts: {
    count: {
      say: ['Most of them went straight to bed. Nine days on their feet. The rest are eating.', 'Except one. He’s outside the south gate, thinking I can’t see his ears.', { text: 'And nine loaves, and no Oswin. Two days, he said.', face: 'worried' }],
      replies: [{ text: 'I’ll bring him home.', to: 'bring', remember: 'nell.promise' }, { text: 'I’ll look for him.', to: 'look' }],
    },
    bring: { say: ['Don’t promise, love. Just look. Here. Take a bun.'], to: 'hare' },
    look: { say: ['Take a bun. Take two. One’s for him.'], to: 'hare' },
    hare: { say: ['And if you pass that hare, tell him his soup’s going cold.'], remember: 'nell.oswin' },
    /** The one choice of the hour. Neither answer is better: they lead to two different kindnesses. */
    linden: {
      say: ['You’ve been out to Linden. Did he say why he won’t come in?'],
      replies: [{ text: 'He saw the gate shut. He ran.', to: 'told', remember: 'linden.told' }, { text: 'Ask him.', to: 'kept', remember: 'linden.kept' }],
    },
    told: { say: ['Did he.', { pause: 1.8, face: 'sad' }, 'Pass me the big bowl.'] },
    kept: { say: ['Hm.', 'No. I’ll take him his soup, and not ask.'] },
    again: { say: ['Out by the north gate, and up into the snow. Go on.'] },
  },
};
const asked = (m: Memory) => m.has('linden.told') || m.has('linden.kept');

export const CORIN: Conversation = {
  start: (m) => (m.has('corin.said') ? 'again' : 'hello'),
  parts: {
    hello: {
      say: ['I’ve lit that lamp four thousand times, and I gave it to Tallow because he said please.'],
      remember: 'corin.said',
      replies: [{ text: 'You brought her home.', to: 'home' }, { text: 'He asked kindly.', to: 'kindly' }],
    },
    home: { say: ['We’d passed each other in there. She heard me cough, and thought I was a sheep.'] },
    kindly: { say: [{ text: 'Yes. That’s what I can’t put down.', face: 'sad' }] },
    again: { say: ['I’ve trimmed it twice since you came. It didn’t need it.'] },
  },
};

/** Outside the south gate until Nell has asked about him, then at the table. `linden.later` is remembered on a later visit. */
export const LINDEN: Conversation = {
  start: (m) => (asked(m) ? (m.has('linden.told') ? 'told' : 'kept') + (m.has('linden.later') ? 'Later' : '') : m.has('linden.said') ? 'again' : 'hello'),
  parts: {
    hello: { say: ['Don’t tell them I’m here.', 'What are they having?'], remember: 'linden.said', replies: [{ text: 'Soup. There’s a place laid.', to: 'place' }, { text: 'Why don’t you go in?', to: 'why' }] },
    place: { say: [{ text: 'Is there.', face: 'surprised' }], replies: [{ text: 'Why don’t you go in?', to: 'why' }, { text: 'It’s going cold.', to: 'cold' }] },
    cold: { say: ['I like it cold.'] },
    why: {
      say: ['I got to the gate first. I’m quick. I saw it was shut, and I kept running.', { text: 'They were all behind me, and I didn’t turn round to say so.', face: 'sad' }, 'They think I got lost, same as them.'],
      remember: 'linden.why',
      replies: [{ text: 'Come in anyway.', to: 'anyway' }, { text: 'They’d want to know.', to: 'know' }],
    },
    anyway: { say: ['And sit next to whom?'] },
    know: { say: ['Yes. I would.'] },
    again: { say: ['I’m only listening to the spoons.'], replies: [{ text: 'Why don’t you go in?', to: 'why', when: (m) => !m.has('linden.why') }, { text: 'I’ll leave you to it.' }] },
    told: { say: ['You told her. She gave me the big bowl.', { text: 'I don’t know what to do about the big bowl.', face: 'sad' }] },
    toldLater: { say: ['When it gets dark now, they send me ahead. To look, and come back and say.', 'I always come back and say.'] },
    kept: { say: ['She didn’t ask. She just moved up.', { text: 'They keep moving up. I wish they wouldn’t.', face: 'sad' }] },
    keptLater: { say: ['I told them myself, in the end. It took longer than the running.'] },
  },
};
