// Everything about the Gatewarden that someone may want to change without reading the fight itself.

export const NAME = 'The Gatewarden';

/**
 * It counted every traveller through its gate: two hundred and twelve, all safe. When the mist rose Tallow, the master of the lamps, told it to hold the gate shut until
 * he came back. Forty people of Hearthwick knocked that night. It held, they walked back into the mist, and he never came. It has been counting ever since.
 */
export const LINES = {
  /** The first meeting, src/boss/story/gatewarden.ts. */
  meet: {
    count: 'Two hundred and eleven. Two hundred and twelve. All safely through.',
    hope: 'A light? Tallow, is it you? Is it over?',
    no: 'No. Only another traveller.',
    order: 'He told me: hold the gate until I come back. Forty people knocked that night. I held.',
    stand: 'I will hold it still.',
  },
  under: 'It was told to wait',
  /** When it wakes without the scene. `again` is for a hero it has turned back, one after another. */
  start: 'No one passes. It is not safe.',
  again: ['Turn around, traveller. Please.', 'I do not want to count you again.', 'You knock louder than they did.'],
  /** It slows down for someone who keeps falling here, src/boss/patience.ts. */
  slower: 'You keep knocking. I will move slower. Watch my arms.',
  phase2: 'They knocked all night. I kept it shut.',
  phase3: 'Why did he never come back?',
  /** The first time it runs into a stone. */
  dazed: 'A hundred and six, a hundred and... I have lost count!',
  /** The hero falls: one more it has turned back. After the last it stops counting. */
  fell: ['Forty-one turned back.', 'Forty-two turned back.', 'Forty-three turned back.', 'Forty-four turned back.', 'Forty-five turned back.', 'I have stopped counting you.'],
  calm: 'Is it safe now?',
  /** While it builds, src/boss/story/gatewarden.ts. */
  build: ['Forty knocked. The smallest had a wooden duck.', 'If they come again, it will be open.'],
  /** Tallow left the wick of the village lamp with it. */
  wick: 'This is the wick of their lamp. Light it, and they can find their way home.',
  end: 'Two hundred and thirteen. Safely through.',
};

/** A minute or more in the gear the road here gives, and close to three for a very careful hero without it. */
export const HEALTH = 4000;
/** Shares of health at which part 2 and part 3 begin. */
export const PARTS = [0.66, 0.33];
/** Damage it takes is multiplied by 100 / (100 + armour). `open` counts while its furnace doors stand open: half as much again. */
export const ARMOUR = { stone: 35, bare: 0, open: -33 };
/** Health handed back to the hero as each part ends: warm light that was locked up inside. */
export const MERCY = 30;

/** Item level of what it drops. */
export const REWARD = 3;

/** Before `bossHarm` in src/game/difficulty.ts. What is easy to see coming hits hardest; rings and stomps, which catch careful players too, cost little. */
export const DAMAGE = { slam: 30, sweep: 21, stone: 9, charge: 34, stomp: 11, wave: 7 };
export type MoveName = 'slam' | 'sweep' | 'toss' | 'charge' | 'stomp' | 'waves';

/** What it may do in each part, how often (weights), how fast it plays, and the rest between moves in seconds. */
export const PLAN: { moves: Partial<Record<MoveName, number>>; speed: number; rest: number }[] = [
  { moves: { slam: 3, sweep: 3, toss: 2 }, speed: 1, rest: 0.9 },
  { moves: { slam: 2, sweep: 2, toss: 2, charge: 4 }, speed: 1.12, rest: 0.68 },
  { moves: { slam: 2, sweep: 2, toss: 1, charge: 2, waves: 3 }, speed: 1.22, rest: 0.55 },
];

/** Where it stands guard, the ground it fights on, and where its gate will stand. */
export const PLACE = {
  arena: { x: -51.2, z: 8.6, r: 7.2 },
  home: { x: -54.8, z: 9.3, heading: 1.65 },
  gate: { x: -57.0, z: 9.6, heading: 1.0 },
  /** Where it settles down beside the gate. */
  rested: { x: -53.6, z: 4.9, heading: 0.55 },
  /** Metres from `home` at which it wakes, and from the arena's middle at which it gives up. */
  wake: 7.8, leash: 19,
};
