// Everything about the Great Snuffer that someone may want to change without reading the fight itself.
import { ARENA } from '../../maps/glasswood/plan';

export const NAME = 'The Great Snuffer';

/**
 * Tallow's words, from the cabin. As a boy he was lost in the dark. He came to fear that the light would run out, so he took it from every village and
 * shut it in here. He is afraid, not cruel, and believes he is saving it. What is said once the lamp stands open belongs to the ending.
 */
export const LINES = {
  /** The first meeting, src/boss/story/snuffer.ts. */
  meet: {
    hush: 'Hush now. Nothing can blow you out in here.',
    who: 'Who is there? A light? Out there, all alone?',
    boy: 'I was lost in the dark once, as a boy. I looked for one light. There was none.',
    took: 'So I took them all, from every village, and locked them in here. Safe.',
    give: 'Give me yours too. Before it goes out.',
    take: 'Then I must take it. For its own good.',
  },
  under: 'With Tallow, master of the lamps, at the levers',
  start: 'Stay back, traveller! I am keeping the light safe.',
  again: ['You are still burning? How?', 'Please stop. You will use yourself up.', 'I am trying to save you!'],
  /** The first time the hero has lit all three lamps. */
  dazzled: 'You lit all three, and you still have your own?',
  /** The hero falls. */
  fell: ['I told you. One small flame does not last.', 'I never wanted this. Go home.', 'Why do you keep coming back?'],
  phase2: 'No more lamps! They only burn it away.',
  phase3: 'There is so little left. Please.',
  calm: 'Let me see it. Let me see that it is safe.',
};

/** About two minutes for a careful hero in the gear the four maps before give (level 5 to 9). Without that gear it is close to hopeless. */
export const HEALTH = 7500;
/** Shares of health at which part 2 and part 3 begin. */
export const PARTS = [0.68, 0.34];
/** Damage it takes is multiplied by 100 / (100 + armour). `shut` counts while the lamps are out, `open` while its shutters are flung open. */
export const ARMOUR = { usual: 0, shut: 170, open: -33 };
/** Health handed back to the hero as each part ends, and for each lamp lit. */
export const MERCY = { part: 30, lamp: 4 };

/** Item level of what it drops: above anything on the road here. */
export const REWARD = 12;

/** Before `bossHarm` in src/game/difficulty.ts. High, because the gear found on the way here makes the hero about three times as tough. */
export const DAMAGE = { snuff: 102, sweep: 82, glare: 64, spark: 46, draw: 94, wave: 34 };
export type MoveName = 'snuff' | 'sweep' | 'glare' | 'sparks' | 'draw' | 'hush';

/** What it may do in each part, how often (weights), how fast it plays, and the rest between moves in seconds. */
export const PLAN: { moves: Partial<Record<MoveName, number>>; speed: number; rest: number; /** Seconds between putting out the lamps. */ hush: number;
  /** Beams at once, and how many times. */ beams: number; volleys: number; sparks: number }[] = [
  { moves: { snuff: 3, sweep: 3, glare: 2 }, speed: 1.05, rest: 0.85, hush: Infinity, beams: 3, volleys: 1, sparks: 0 },
  { moves: { snuff: 2, sweep: 2, glare: 2, sparks: 2, draw: 1 }, speed: 1.12, rest: 0.75, hush: 15, beams: 5, volleys: 2, sparks: 6 },
  { moves: { snuff: 2, sweep: 2, glare: 2, sparks: 2, draw: 2 }, speed: 1.22, rest: 0.55, hush: 17, beams: 6, volleys: 3, sparks: 8 },
];
/** Metres from a dark lamp at which the hero lights it, and seconds the machine is dazzled once all three burn. */
export const LAMP = { reach: 1.5, dazzle: 5.2 };
/** How hard the horn pulls, in metres a second. The hero runs at 7. */
export const PULL = [2.8, 2.8, 3.4];

export const PLACE = {
  arena: ARENA,
  home: { x: -52.6, z: -4.6, heading: 0.95 },
  /** Where it stands as a lamp at the end, facing the hero's side. */
  rested: { x: -50, z: -3, heading: 0 },
  /** Metres from `home` at which it wakes, and from the arena's middle at which it gives up. */
  wake: 9.5, leash: 17,
};

/** Its name among the finds, once the hero has freed it. */
export const FREED = 'boss/snuffer';
