import type { Temper, Trade, Trait } from './cast';

// The whole state of the living world: plain values only, so it is saved with JSON and nothing else.
// One step is a "day", about three minutes of PLAY. Nothing moves while the game is closed.

export interface Person {
  id: number; name: string; she: boolean; animal: string; trade: Trade; trait: Trait;
  /** What a maker makes: they keep the skill wherever they go. */
  makes: number;
  home: number; born: number;
  at: 'home' | 'road' | 'lost' | 'dead';
  /** The wild someone lost is wandering in. */
  wild: number;
  /** Husband, daughter, brother: whoever would go looking for them. -1: nobody. */
  kin: number;
  hurt: number; // days until well
  /** What they think of the player, -3 to 3, and the event behind it. */
  bond: number; why: number;
  /** Needed by the main story: see DEAR. */
  dear: boolean;
  /** The player has been to where they live, so losing them would mean something. */
  met: boolean;
  /** Day they came into the world. */
  arrived: number;
  /** Day they came to where they are, or were lost. */
  since: number;
  /** Someone has taken up their old work. */
  followed: boolean;
  /** Day they began to pack. 0: not leaving. */
  packing: number;
}

export interface Village {
  lit: boolean;
  /** Lit at least once. */
  won: boolean;
  /** Courage, 0 to 1. Fear, not an enemy, puts a lamp out. */
  heart: number; whyHeart: number;
  stock: number[];
  /** For each of GOODS, the event that told people it is running short, or -1. */
  short: number[]; bare: number[];
  /** The event that made people keep things back, or -1. */
  hoard: number;
  /** The event that made people shut their doors, or -1, and the day. */
  shut: number;
  /** People ill, and the event it began with. */
  sick: number; whySick: number;
  /** Work is held up until this day: something was broken. */
  broken: number; whyBroken: number;
  /** How many good days in a row. */
  good: number; feast: number;
  /** Day a pack last came close: the same village is not visited again at once. */
  raided: number;
  /** Why some of its people are gone, or -1. */
  whyGone: number;
  /** What each other village did for it: above 0 is thanks, below is a grudge, with the event. */
  tie: number[]; whyTie: number[];
  /** What the player did for it, 0 to 3, and the last such thing. It fades over many hours. A village that was helped is braver, and helps others. */
  thanks: number; whyThanks: number;
}

/** A pack of hunters: it eats smaller creatures, fears what is larger, and only then thinks of people. */
export interface Pack {
  id: number; wild: number; size: number;
  hunger: number; // 0 fed, 1 starving
  nerve: number;  // 0 to 1: grows with every success
  /** How much it fears the player, 0 to 1. It keeps away from where they walk. */
  dread: number;
  name: string; wins: number;
  /** It has had enough to eat for so long that it keeps to itself, lets carts by and lets no other pack in. */
  calm: boolean;
  /** Last day it took something from people, was beaten by them, or came here. */
  stirred: number;
  why: number; // what brought it to its present state
  /** Village it waits outside of, and since when. -1: none. */
  prowl: number; since: number; whyProwl: number;
}

export interface Wild {
  /** Small creatures, which live on glowmoss and are what hunters live on. */
  small: number;
  /** How dangerous people believe the road is, 0 to 1, and why. */
  fear: number; whyFear: number;
  freed: boolean;
  /** Why the small creatures are few, or -1. */
  whySmall: number;
}

export interface Cart {
  id: number; from: number; to: number; at: number; // `at`: village last left
  left: number; // days until the next village
  good: number; load: number; gift: boolean; back: boolean;
  lead: number; guards: number[]; bots: number[]; you: boolean; why: number;
}

export interface Bot {
  id: number; name: string; temper: Temper; wild: number;
  goal: 'rest' | 'hunt' | 'guard' | 'seek' | 'stand' | 'walk'; about: number; until: number;
  hurt: number; bond: number; why: number; fame: number;
  /** The village that treated them well. -1: none yet. */
  fond: number; at: 'well' | 'lost' | 'dead';
}

export type CallKind = 'road' | 'raid' | 'guard' | 'seek' | 'bring' | 'light';
/** Someone asks for help, until a day. More of them come up than one wanderer can answer: that is the choice. */
export interface Call { id: number; kind: CallKind; village: number; who: number; about: number; day: number; until: number; why: number; told: boolean }

export interface Happening {
  id: number; day: number; kind: string; land: number;
  who: number[]; bots: number[]; what: string; n: number;
  by: number[];
  /** The pack it was, once people have a name for it. */
  pack: string;
  /** The player's part in it: something they did, or something they were asked for and left. `far` counts the steps in between. */
  you: '' | 'did' | 'left'; far: number;
  /** They were there to see it. */
  seen: boolean;
}

export interface Living {
  version: number; seed: number; day: number;
  villages: Village[]; wilds: Wild[]; people: Person[]; packs: Pack[]; carts: Cart[]; bots: Bot[]; calls: Call[]; past: Happening[];
  /** The Wandering Hill: old, gentle and enormous. Everything makes way for it. */
  hill: { wild: number; until: number; way: number };
  you: { land: number; stand: number };
  next: number; names: number; lastDeath: number;
}
