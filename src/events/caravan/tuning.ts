import type { Kind, Spot } from '../../enemies/enemies';

// Everything about the lamp caravan that someone may want to change without reading how it works.

export const NAME = 'The lamp caravan';
export const LINES = {
  begin: 'Wagon bells on the road. A lamp caravan is passing through.',
  won: 'They made it. There is warm soup for whoever walked with them.',
  passed: 'The caravan has arrived, and sets up its little market.',
};
/** The few words beside its name. */
export const SAYS = {
  road: 'On the road', ambush: (lamps: number) => (lamps === 1 ? 'Ambush: one lamp still burns' : `Ambush: ${lamps} of 4 lamps burn`),
  stopped: 'Dark: stand close to light its lamps', market: 'Safe',
};

/** Metres per second on the open road, and with someone walking beside it. */
export const PACE = { alone: 0.8, together: 0.98 };
/** Metres within which someone counts as walking with it, and within which an ambush is sprung. */
export const NEAR = 8.5, SPRUNG = 13;

/** How much it withstands, as for enemies on the first map; it grows with what enemies of the land deal. A lamp goes out with every quarter of it. */
export const HEALTH = 420;
/** Share of its health that comes back each second while nobody attacks it. */
export const MEND = 0.035;
/** Lighting its lamps again: seconds next to it, metres that count as next to it, how close an enemy may be, and how healthy it stands up. */
export const RAISE = { time: 3.6, reach: 3.4, foes: 4, health: 0.6 };
/** Left alone and dark, the travellers help themselves after so many seconds. */
export const PATIENCE = 24;
/** Seconds with nobody near after which attackers lose interest. */
export const BORED = 9;

/** Share of health that the light of its lamps gives each second to whoever walks beside it, away from a fight. */
export const WARMTH = 0.02;
/** Attackers go for the wagon as if it were so many times closer, and for so many seconds for whoever strikes them. */
export const LURE = 2.4, GRUDGE = 5;

export interface Ambush { /** Where on the way, 0 to 1. */ at: number; waves: { kind: Kind; elite?: boolean; /** Metres ahead of the wagon, and to its side: below 0 is to the right of the road. */ ahead: number; aside: number }[][] }
export interface Way {
  /** The road, from where it comes into the land to where it holds its market. It is walked as one smooth curve. */
  points: [number, number][];
  ambushes: Ambush[];
}
const bush = (ahead: number, aside: number) => ({ kind: 'rustling' as Spot['kind'], ahead, aside }), jaw = (ahead: number, aside: number, elite = false) => ({ kind: 'scrapjaw' as Spot['kind'], ahead, aside, elite });

/** Its road through each land. It needs free ground on either side, which tools/checks/caravan.mjs measures. */
export const WAYS: Record<string, Way> = {
  autumn: {
    points: [[-0.6, -0.5], [-2.5, 0.4], [-5.6, 1.9], [-9, 3.2], [-13, 4.35], [-17, 5.2], [-21.5, 5.4], [-26, 5.2], [-29.6, 3.9], [-33.4, 3.1]],
    ambushes: [
      { at: 0.24, waves: [[bush(6.5, 3), bush(5.6, -3.2)], [bush(-4.5, 2.6)]] },
      { at: 0.53, waves: [[bush(6.6, 2.4), bush(5.2, -3), bush(-4.8, -2.4)], [jaw(8.6, 0.6), bush(-4.6, 2.8), bush(-5.2, -2)]] },
      { at: 0.8, waves: [[bush(6, 3.4), bush(6, -3), bush(-5, 2.4), bush(-5, -2.4)], [jaw(8, -2.6, true), bush(-5.4, 0.6)], [jaw(-6.4, 2.2), bush(6.6, 3), bush(5.4, -3.4)]] },
    ],
  },
};

/** Seconds the market stands, and the longest it waits, packed up, for nobody to be looking before it moves on. */
export const MARKET = 180, LINGER = 900;
/** What a bowl of soup gives: a share of health, and embers for everyone, with more for those who helped. */
export const SOUP = { health: 0.6, embers: 6, thanks: 14 };
/** Metres between the small lights it leaves along the road. */
export const LIGHTS = 3.4;
