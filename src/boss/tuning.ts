// Everything about the Gatewarden that someone may want to change without reading the fight itself.

export const NAME = 'The Gatewarden';

export const LINES = {
  start: 'No one passes. It is not safe.',
  phase2: 'I was told to keep them safe.',
  calm: 'Is it safe now?',
  end: 'Then go, little ember. I will hold the gate open.',
};

/** About two minutes for a hero without gear who lands half of what they could (35 damage a second). */
export const HEALTH = 2200;
/** Shares of health at which part 2 and part 3 begin. */
export const PARTS = [0.66, 0.33];
/** Damage it takes is multiplied by 100 / (100 + armour). `open` counts while its furnace doors stand open: half as much again. */
export const ARMOUR = { stone: 35, bare: 0, open: -33 };
/** Health handed back to the hero as each part ends: warm light that was locked up inside. */
export const MERCY = 30;

/** Item level of what it drops. */
export const REWARD = 3;

/** Share of its full health it loses for good each time the hero falls to it, and the most that adds up to. Those who keep losing get through; nobody else notices. */
export const WORN = { each: 0.1, most: 0.3 };

export const DAMAGE = { slam: 22, sweep: 17, stone: 12, charge: 24, stomp: 15, wave: 10 };
export type MoveName = 'slam' | 'sweep' | 'toss' | 'charge' | 'stomp' | 'waves';

/** What it may do in each part, how often (weights), how fast it plays, and the rest between moves in seconds. */
export const PLAN: { moves: Partial<Record<MoveName, number>>; speed: number; rest: number }[] = [
  { moves: { slam: 3, sweep: 3, toss: 2 }, speed: 1, rest: 1.0 },
  { moves: { slam: 2, sweep: 2, toss: 2, charge: 4 }, speed: 1.12, rest: 0.75 },
  { moves: { slam: 2, sweep: 2, toss: 1, charge: 2, waves: 3 }, speed: 1.22, rest: 0.6 },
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
