// Everything about the Thirsty Heron that someone may want to change without reading the fight itself.
import { at, COURT, TURN } from '../../maps/moonwater/plan';

export const NAME = 'The Thirsty Heron';

/** It watered every garden of Lilybank. When the mist came each terrace shut its own gate, and it was told to save the water. So it drinks and never pours. */
export const LINES = {
  /** The first meeting, src/boss/story/heron.ts. */
  meet: {
    save: 'Save it. Save every drop.',
    who: 'Are you thirsty, traveller? I am. I am always thirsty.',
    why: 'I watered every garden here. Then they shut their gates, and told me to save the water.',
    now: 'So I drink it all, and I never pour. There is none for you.',
  },
  under: 'It drinks, and never pours',
  start: 'Not a drop. I was told to save it.',
  again: ['Back again? There is still none for you.', 'Go and find your own water.', 'I could pour. I will not.'],
  /** The first time its bill sticks in a millstone. */
  stuck: 'My bill! Who left a millstone there?',
  /** The hero falls. */
  fell: ['And not one drop spilled.', 'Go and dry off, traveller.', 'Full to the brim, and still thirsty.'],
  phase2: 'Mine to keep. All of it.',
  phase3: 'Still thirsty. Why am I still thirsty?',
  calm: 'Oh. It only wanted pouring.',
  /** Tallow left the wick of the village lamp with it. */
  wick: 'Here is the wick of their lamp. Light it, and they will find their way home.',
  end: 'Water for everyone! Mind your flame, traveller.',
};

/** About two minutes for a careful hero in level 5 finds, which is what the road here gives. */
export const HEALTH = 7600;
/** Shares of health at which part 2 and part 3 begin. */
export const PARTS = [0.7, 0.36];
/** Damage it takes is multiplied by 100 / (100 + armour). `open` counts while its bill is stuck or it is drinking or choking: half as much again. */
export const ARMOUR = { usual: 0, open: -33 };
/** Health handed back to the hero as each part ends. */
export const MERCY = 30;
/** Item level of what it drops. */
export const REWARD = 8;

/** Before `bossHarm` in src/game/difficulty.ts. The long warnings hit hardest; stabs, wings and rings come often and cost less. */
export const DAMAGE = { stab: 21, beat: 17, jet: 32, dive: 45, surge: 54, wave: 11 };
export type MoveName = 'stab' | 'beat' | 'jet' | 'dive' | 'pour' | 'surge' | 'drink';

/** What it may do in each part, how often (weights), how fast it plays, and the rest between moves in seconds. */
export const PLAN: { moves: Partial<Record<MoveName, number>>; speed: number; rest: number; stabs: number; /** Dives in a row. */ dives: number; /** Sweeps of the jet. */ sweeps: number;
  /** Height of the flood. The low pair of millstones stands 0.35 m high, the tall pair 0.54. */ flood: number }[] = [
  { moves: { stab: 4, beat: 1, jet: 3 }, speed: 1, rest: 1.1, stabs: 2, dives: 1, sweeps: 1, flood: 0 },
  { moves: { stab: 3, beat: 1, jet: 3, dive: 5 }, speed: 1.08, rest: 0.65, stabs: 2, dives: 1, sweeps: 1, flood: 0.24 },
  { moves: { stab: 3, beat: 1, jet: 3, dive: 5 }, speed: 1.16, rest: 0.5, stabs: 3, dives: 2, sweeps: 2, flood: 0.4 },
];
/** Seconds: from the flood to the first blow through the water, between such blows, how long the flood stays, and how long the court is dry before the next. */
export const TIDE = { first: 3.5, every: 9.5, stay: 21, dry: 7 };
/** Seconds the hero has to reach a dry stone once the water starts to glow, in each part. */
export const SURGE = [2.3, 2.3, 2.2];
/** Drinking: share of its health it wins back each second, and the share it must lose while at it before it chokes. */
export const DRINK = { heal: 0.012, choke: 0.045, lasts: 5.2, choked: 3.4 };
/** Seconds its bill stays stuck in a millstone. */
export const STUCK = 4.6;

const spot = (u: number, v: number) => { const [x, z] = at(u, v); return { x, z }; };
export const PLACE = {
  arena: { ...spot(COURT.u, COURT.v), r: COURT.r },
  /** Asleep on one leg at the edge of the pool. */
  home: { ...spot(-49.9, -4.4), heading: TURN + 0.5 },
  /** Where it stands in the pool at the end, pouring. */
  rested: { ...spot(-46.4, -6.2), heading: TURN - 0.35 },
  /** Metres from `home` at which it wakes, and from the arena's middle at which it gives up. */
  wake: 7.6, leash: 14.5,
};
