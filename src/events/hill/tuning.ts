// Everything about the Wandering Hill that someone may want to change without reading the fight itself.

export const NAME = 'The Wandering Hill';
export const LINES = {
  begin: 'The ground trembles. The Wandering Hill is walking.',
  won: 'The hill remembers where it was going.',
  passed: 'The hill walks on into the mist.',
};

/** Health of each crystal on the first map; later maps add to it as they do for enemies. The one on its back can only be reached once the four on its limbs are gone. */
export const HEALTH = { limb: 1700, back: 2900 };
/** Before `bossHarm` in src/game/difficulty.ts. */
export const DAMAGE = { stomp: 15, ring: 6, sweep: 15, boulder: 11 };
/** Health the warm light of each broken crystal gives to everyone who fights there. */
export const MERCY = 25;
/** Seconds each blow is announced before it lands. */
export const WARN = { stomp: 1.25, sweep: 1.35, boulder: 1.45 };
/** Seconds between two moves before `bossTempo`, with no crystal gone and with all but the last. */
export const REST = { first: 3.4, last: 1.5 };
/** After a crystal breaks it stumbles: so many seconds on its knees, and what it takes meanwhile is multiplied by this. */
export const STUMBLE = { time: 5.5, takes: 1.5 };
/** How bright its eyes and crystals are while it hurts. Freed, its eyes grow warm. */
export const PAIN = 0.6;

/** Metres per second, and radians per second. */
export const WALK = 0.95, TURN = 0.5;
/** Seconds it rests in a clearing, and how long it stays angry when nobody has struck it. */
export const STAY = 34, ANGER = 14;

/** One stop on its way. `room`: a clearing, where it rests and where it fights. Everywhere else it only walks. */
export interface Stop { x: number; z: number; room?: boolean }
/** Its way through each land: from below one edge, through every clearing, and back over the same edge. */
const back = (there: Stop[]): Stop[] => [...there, ...there.slice(0, -1).reverse()];
export const WAYS: Record<string, Stop[]> = {
  autumn: back([
    { x: -31.6, z: -32 }, { x: -31.6, z: -24 }, { x: -31.6, z: -18.4, room: true }, { x: -37.5, z: -14.3 }, { x: -36.9, z: -9 }, { x: -40.6, z: -4 }, { x: -40.6, z: 1 },
    { x: -40.4, z: 6 }, { x: -42, z: 13.6 }, { x: -37, z: 18, room: true },
  ]),
};
